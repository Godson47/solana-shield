# Solana Shield

Evidence-first pre-swap token research for Solana, built for the Long Tail: A Solana Hackathon Consumer Apps track.

Solana Shield surfaces observable market and on-chain signals with source context. It is a research tool, not financial advice, and never guarantees that a token is safe or malicious.

## Features

- Responsive React/Vite interface optimized for mobile.
- Solana mint address validation.
- Server-side CoinGecko Pro API calls; credentials never enter browser code.
- Token metadata, pool, top-holder and recent-trade lookups where endpoints return data.
- Explainable risk signals with evidence, severity, source, and timestamps.
- Missing data stays unknown rather than being interpreted as safe.
- Local recent-scan history and an explicit demo fixture marked **DEMO DATA — not live**.
- No wallet connection, transaction signing, trading, or private-key collection.

## Security

**Never commit API credentials.** The key visible in the original setup screenshot should be considered compromised; revoke it and create a replacement. Configure COINGECKO_API_KEY only as an encrypted environment variable in your deployment provider or in a private local .env file. Never paste a key into source code, chat, or a browser form.

The repository intentionally contains .env.example, not .env. The .gitignore excludes .env* except .env.example.

## Run locally

Requirements: Node.js 20+ (Node 22 LTS recommended).

```bash
npm install
cp .env.example .env
# Edit .env privately and set COINGECKO_API_KEY to your rotated key.
npm run dev
```

Vite normally runs at http://localhost:5173 and proxies API calls to the Express server at port 8787. Run npm test for address-validation tests. npm run build creates the static frontend.

## Deploy to Vercel

1. Import this repository into Vercel.
2. Keep the build command as npm run build and output directory as dist.
3. In Project Settings → Environment Variables, add COINGECKO_API_KEY with type Sensitive/Encrypted, targeting Production and Preview as needed.
4. Redeploy after setting the key.
5. Verify /api/status reports only whether a key is configured, and /api/ping confirms API connectivity. Neither endpoint returns the key.

The serverless API uses the documented CoinGecko Pro base URL https://pro-api.coingecko.com/api/v3 and header x-cg-pro-api-key. Endpoint access depends on the account plan and provider coverage.

## Signal methodology and limitations

- Liquidity below $10k is flagged high concern; $10k–$50k is flagged for review.
- Pools younger than one day are flagged high concern; younger than seven days are flagged for review.
- Holder concentration is calculated only from percentage fields actually returned for the top-holder set.
- Recent trade record counts indicate observed activity, not guaranteed exit liquidity.
- Price data may be volatile, delayed, or pool-specific.

These are disclosed heuristics, not an audited security model. No single metric proves fraud or safety. This project does not claim to verify mint/freeze authority, audits, liquidity locks, honeypot status, or malicious ownership without an appropriate source for those exact claims. Unknown means unknown.

## Hackathon readiness checklist

- [ ] Rotate the exposed API key and configure the replacement only as a server-side secret.
- [ ] Confirm live API access and plan permissions.
- [ ] Test known tokens and sparse-data tokens; verify unknown/error states.
- [ ] Run the production build and tests.
- [ ] Check the public repository for accidental secrets before submission.
- [ ] Prepare a short demo video and submit through Superteam Earn.

## License

MIT. See LICENSE.
