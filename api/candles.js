const INTERVAL_MAP = {
  '1m': { yInt: '1m', yRange: '5d', resampleSec: 0 },
  '3m': { yInt: '1m', yRange: '5d', resampleSec: 180 },
  '5m': { yInt: '5m', yRange: '1mo', resampleSec: 0 },
  '15m': { yInt: '15m', yRange: '1mo', resampleSec: 0 },
  '30m': { yInt: '30m', yRange: '1mo', resampleSec: 0 },
  '45m': { yInt: '15m', yRange: '1mo', resampleSec: 2700 },
  '1h': { yInt: '60m', yRange: '3mo', resampleSec: 0 },
  '2h': { yInt: '60m', yRange: '6mo', resampleSec: 7200 },
  '3h': { yInt: '60m', yRange: '6mo', resampleSec: 10800 },
  '4h': { yInt: '60m', yRange: '1y', resampleSec: 14400 },
  '1D': { yInt: '1d', yRange: '5y', resampleSec: 0 },
  '1W': { yInt: '1wk', yRange: '10y', resampleSec: 0 },
  '1M': { yInt: '1mo', yRange: 'max', resampleSec: 0 },
};

function resampleCandles(candles, stepSec) {
  const buckets = new Map();
  for (const c of candles) {
    const bucket = Math.floor(c.time / stepSec) * stepSec;
    const existing = buckets.get(bucket);
    if (!existing) {
      buckets.set(bucket, { ...c, time: bucket });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.volume = (existing.volume ?? 0) + (c.volume ?? 0);
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const symbol = typeof req.query?.symbol === 'string' ? req.query.symbol.trim() : '';
  const interval = typeof req.query?.interval === 'string' ? req.query.interval.trim() : '15m';

  if (!symbol) {
    return res.status(400).json({ ok: false, error: 'Missing symbol parameter' });
  }

  const spec = INTERVAL_MAP[interval] ?? INTERVAL_MAP['15m'];
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?interval=${encodeURIComponent(spec.yInt)}&range=${encodeURIComponent(
    spec.yRange
  )}&includePrePost=true`;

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
        error: `Yahoo Finance HTTP ${upstream.status}`,
      });
    }

    const payload = await upstream.json();
    const result = payload?.chart?.result?.[0];
    if (!result || !Array.isArray(result.timestamp)) {
      return res.status(404).json({ ok: false, error: 'No chart data returned' });
    }

    const timestamps = result.timestamp;
    const quote = result.indicators?.quote?.[0] ?? {};
    const opens = quote.open ?? [];
    const highs = quote.high ?? [];
    const lows = quote.low ?? [];
    const closes = quote.close ?? [];
    const volumes = quote.volume ?? [];

    const dedup = new Map();
    for (let i = 0; i < timestamps.length; i++) {
      const t = Number(timestamps[i]);
      const o = Number(opens[i]);
      const h = Number(highs[i]);
      const l = Number(lows[i]);
      const c = Number(closes[i]);
      const v = Number(volumes[i]);
      if (
        Number.isFinite(t) &&
        t > 0 &&
        Number.isFinite(o) &&
        Number.isFinite(h) &&
        Number.isFinite(l) &&
        Number.isFinite(c) &&
        opens[i] !== null &&
        highs[i] !== null &&
        lows[i] !== null &&
        closes[i] !== null
      ) {
        dedup.set(t, {
          time: t,
          open: o,
          high: h,
          low: l,
          close: c,
          volume: Number.isFinite(v) && v >= 0 ? v : undefined,
        });
      }
    }

    let candles = Array.from(dedup.values()).sort((a, b) => a.time - b.time);
    if (spec.resampleSec > 0 && candles.length > 0) {
      candles = resampleCandles(candles, spec.resampleSec);
    }

    const m = result.meta ?? {};
    const lastClose = candles.length > 0 ? candles[candles.length - 1].close : undefined;
    const price = Number.isFinite(Number(m.regularMarketPrice))
      ? Number(m.regularMarketPrice)
      : lastClose;
    const previousClose = Number.isFinite(Number(m.chartPreviousClose))
      ? Number(m.chartPreviousClose)
      : Number.isFinite(Number(m.previousClose))
        ? Number(m.previousClose)
        : candles.length > 0
          ? candles[0].open
          : price;

    res.setHeader('Cache-Control', 's-maxage=3, stale-while-revalidate=6');
    return res.status(200).json({
      ok: true,
      symbol,
      interval,
      candles,
      meta: {
        price,
        previousClose,
        dayHigh: Number.isFinite(Number(m.regularMarketDayHigh))
          ? Number(m.regularMarketDayHigh)
          : undefined,
        dayLow: Number.isFinite(Number(m.regularMarketDayLow))
          ? Number(m.regularMarketDayLow)
          : undefined,
        volume: Number.isFinite(Number(m.regularMarketVolume))
          ? Number(m.regularMarketVolume)
          : undefined,
        fiftyTwoWeekHigh: Number.isFinite(Number(m.fiftyTwoWeekHigh))
          ? Number(m.fiftyTwoWeekHigh)
          : undefined,
        fiftyTwoWeekLow: Number.isFinite(Number(m.fiftyTwoWeekLow))
          ? Number(m.fiftyTwoWeekLow)
          : undefined,
        currency: typeof m.currency === 'string' ? m.currency : undefined,
        exchangeName: typeof m.exchangeName === 'string' ? m.exchangeName : undefined,
        marketState: typeof m.marketState === 'string' ? m.marketState : undefined,
      },
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Upstream fetch error',
    });
  }
}
