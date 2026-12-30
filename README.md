# Rescue monitor

Read-only balance monitor for a compromised EVM wallet. No private keys, signing, gas funding or transfers. This is an alerting tool, not an automated recovery service.

## Setup

1. Install Node.js 22+, then `npm install` and `npm run check`.
2. Copy `.env.example` to `.env`, fill in the RPC URLs and verified USDT contract addresses for each network. Never commit credentials.
3. Run locally with `node --env-file=.env --import tsx src/index.ts`.
4. Deploy on Render as a background worker using render.yaml. Set environment variables in the dashboard. Telegram is only for notifications; create a bot using BotFather and obtain your chat ID.

Networks: Ethereum (1), Base (8453), Optimism (10), HyperEVM (999), BNB (56). Robinhood is disabled unless its RPC and verified chain ID are provided. Each network is disabled if its RPC is absent. Token monitoring is disabled if its USDT address is absent. Verify token contracts from official sources for each chain; do not trust symbols alone.

## Limitations

This polls balances, not individual transactions. It can miss transfers between polls, and restarts reset the baseline. It does not guarantee delivery or recovery. Check explorer history and provider health independently. Telegram errors are logged without exposing credentials. Use a reputable incident-response specialist for coordinated recovery. Do not put any private key or seed phrase in this project, Render, Telegram or GitHub.
