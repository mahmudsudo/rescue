import { createPublicClient, http, erc20Abi, isAddress, formatEther, formatUnits } from 'viem'

const env = process.env
const address = env.WATCH_ADDRESS
if (!address || !isAddress(address, { strict: false })) throw new Error('Set a valid WATCH_ADDRESS')
const owner = address.toLowerCase() as `0x${string}`
const delay = Math.max(5000, Number(env.POLL_MS || 15000))
if (!Number.isFinite(delay)) throw new Error('Invalid POLL_MS')
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const networks = [
  ['Ethereum', 'ETH', 1], ['Base', 'BASE', 8453], ['Optimism', 'OP', 10],
  ['HyperEVM', 'HYPER', 999], ['BNB Smart Chain', 'BNB', 56],
  ['Robinhood', 'ROBIN', Number(env.ROBIN_CHAIN_ID)]
] as const

async function notify(message: string) {
  if (!env.TG_TOKEN || !env.TG_CHAT_ID) { console.log(message); return }
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TG_CHAT_ID, text: message }),
      signal: AbortSignal.timeout(10000)
    })
    if (!r.ok) throw new Error('Telegram delivery failed')
  } catch { console.error('Telegram delivery failed; check configuration') }
}

async function watch(name: string, prefix: string, id: number) {
  const rpc = env[prefix + '_RPC']
  const token = env[prefix + '_USDT']
  if (!rpc) { console.log(name + ': disabled (no RPC)'); return }
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error(name + ': invalid chain ID')
  if (token && !isAddress(token, { strict: false })) throw new Error(name + ': invalid token address')
  const client = createPublicClient({ transport: http(rpc, { timeout: 10000, retryCount: 2 }) })
  let lastNative: bigint | undefined, lastToken: bigint | undefined
  let decimals: number | undefined
  let verified = false, failures = 0
  while (true) {
    try {
      if (!verified) {
        if (await client.getChainId() !== id) throw new Error('chain ID mismatch')
        verified = true
      }
      const native = await client.getBalance({ address: owner })
      if (lastNative === undefined ? native > 0n : native !== lastNative)
        await notify(`${name}: native balance ${formatEther(native)} (previous ${lastNative === undefined ? 'unknown' : formatEther(lastNative)})`)
      lastNative = native
      if (token) {
        const contract = token.toLowerCase() as `0x${string}`
        if (decimals === undefined) decimals = await client.readContract({ address: contract, abi: erc20Abi, functionName: 'decimals' })
        const balance = await client.readContract({ address: contract, abi: erc20Abi, functionName: 'balanceOf', args: [owner] })
        if (lastToken === undefined ? balance > 0n : balance !== lastToken)
          await notify(`${name}: USDT balance ${formatUnits(balance, decimals)} (previous ${lastToken === undefined ? 'unknown' : formatUnits(lastToken, decimals)})`)
        lastToken = balance
      }
      failures = 0
    } catch {
      failures++
      console.error(name + ': RPC or token read failed (attempt ' + failures + ')')
      if (failures === 3) await notify(name + ': repeated RPC or token read failures')
    }
    await sleep(Math.min(120000, delay * 2 ** Math.min(failures, 3)))
  }
}

await notify('Read-only rescue monitor starting')
await Promise.all(networks.map(([name, prefix, id]) => watch(name, prefix, id)))
