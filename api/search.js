export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const q = typeof req.query?.q === 'string' ? req.query.q.trim() : '';
  if (!q) {
    return res.status(200).json({ ok: true, results: [] });
  }

  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
    q
  )}&quotesCount=20&newsCount=0`;

  try {
    const upstream = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json',
      },
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        ok: false,
        error: `Yahoo Search HTTP ${upstream.status}`,
      });
    }

    const payload = await upstream.json();
    const quotes = Array.isArray(payload?.quotes) ? payload.quotes : [];
    const results = quotes
      .filter((item) => item && typeof item.symbol === 'string')
      .map((item) => ({
        symbol: item.symbol,
        yahooSymbol: item.symbol,
        instrument_name: item.longname || item.shortname || item.symbol,
        exchange: item.exchDisp || item.exchange || 'GLOBAL',
        instrument_type: item.quoteType || 'EQUITY',
      }));

    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
    return res.status(200).json({ ok: true, results });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Search fetch failed',
    });
  }
}
