export default async function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.COINGECKO_API_KEY;
  if (!key) return res.status(503).json({ error: 'Live API access is not configured. Set COINGECKO_API_KEY in encrypted deployment environment settings.' });
  try {
    const response = await fetch('https://pro-api.coingecko.com/api/v3/ping', { headers: { 'x-cg-pro-api-key': key, accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) return res.status(response.status).json({ error: 'CoinGecko rejected the request. Check the key and API plan permissions.' });
    return res.status(200).json(await response.json());
  } catch {
    return res.status(502).json({ error: 'CoinGecko could not be reached. Retry shortly.' });
  }
}
