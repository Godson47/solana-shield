export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).json({ configured: Boolean(process.env.COINGECKO_API_KEY), provider: 'CoinGecko Pro API', network: 'solana' });
}
