const YAHOO_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  Accept: 'application/json',
};

function computePerfFromDaily(timestamps, closes, currentPrice) {
  const valid = [];
  for (let i = 0; i < timestamps.length; i++) {
    const t = Number(timestamps[i]);
    const c = Number(closes[i]);
    if (Number.isFinite(t) && Number.isFinite(c) && closes[i] !== null && c > 0) {
      valid.push({ t, c });
    }
  }
  if (valid.length === 0 || !Number.isFinite(currentPrice) || currentPrice <= 0) {
    return undefined;
  }

  const nowSec = valid[valid.length - 1].t;
  const jan1Sec = Math.floor(Date.UTC(new Date().getUTCFullYear(), 0, 1) / 1000);

  const findAtOrAfter = (targetSec) => {
    for (const pt of valid) {
      if (pt.t >= targetSec) return pt.c;
    }
    return valid[0].c;
  };

  const horizons = {
    '1W': nowSec - 7 * 86400,
    '1M': nowSec - 30 * 86400,
    '3M': nowSec - 90 * 86400,
    '6M': nowSec - 180 * 86400,
    YTD: Math.min(nowSec - 86400, jan1Sec),
    '1Y': nowSec - 365 * 86400,
  };

  const perf = {};
  for (const [label, targetSec] of Object.entries(horizons)) {
    const ref = findAtOrAfter(targetSec);
    if (ref > 0) {
      perf[label] = ((currentPrice - ref) / ref) * 100;
    }
  }
  return perf;
}

async function fetchOneQuote(symbol, includePerf) {
  const range = includePerf ? '1y' : '5d';
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?interval=1d&range=${range}`;
  try {
    const res = await fetch(url, { headers: YAHOO_HEADERS });
    if (!res.ok) return null;
    const payload = await res.json();
    const result = payload?.chart?.result?.[0];
    const m = result?.meta;
    if (!m) return null;

    const quote = result.indicators?.quote?.[0] ?? {};
    const closes = quote.close ?? [];
    const highs = quote.high ?? [];
    const lows = quote.low ?? [];
    const volumes = quote.volume ?? [];
    const timestamps = result.timestamp ?? [];

    let lastValidClose = Number(m.regularMarketPrice);
    if (!Number.isFinite(lastValidClose) || lastValidClose <= 0) {
      for (let i = closes.length - 1; i >= 0; i--) {
        if (closes[i] !== null && Number.isFinite(Number(closes[i]))) {
          lastValidClose = Number(closes[i]);
          break;
        }
      }
    }
    if (!Number.isFinite(lastValidClose) || lastValidClose <= 0) return null;

    const validCloses = closes
      .filter((v) => v !== null && Number.isFinite(Number(v)))
      .map((v) => Number(v))
      .filter((v) => v > 0);

    let openPrice = Number(m.regularMarketPreviousClose);
    if (!Number.isFinite(openPrice) || openPrice <= 0) {
      openPrice =
        validCloses.length >= 2
          ? validCloses[validCloses.length - 2]
          : Number.isFinite(Number(m.chartPreviousClose)) && Number(m.chartPreviousClose) > 0
            ? Number(m.chartPreviousClose)
            : lastValidClose;
    }

    const dayHigh = Number.isFinite(Number(m.regularMarketDayHigh))
      ? Number(m.regularMarketDayHigh)
      : Number.isFinite(Number(highs[highs.length - 1]))
        ? Number(highs[highs.length - 1])
        : Math.max(lastValidClose, openPrice);

    const dayLow = Number.isFinite(Number(m.regularMarketDayLow))
      ? Number(m.regularMarketDayLow)
      : Number.isFinite(Number(lows[lows.length - 1]))
        ? Number(lows[lows.length - 1])
        : Math.min(lastValidClose, openPrice);

    const volume = Number.isFinite(Number(m.regularMarketVolume))
      ? Number(m.regularMarketVolume)
      : Number.isFinite(Number(volumes[volumes.length - 1]))
        ? Number(volumes[volumes.length - 1])
        : undefined;

    const changePercent =
      openPrice > 0 ? ((lastValidClose - openPrice) / openPrice) * 100 : 0;

    return {
      symbol,
      data: {
        price: lastValidClose,
        openPrice,
        highPrice: Math.max(lastValidClose, dayHigh),
        lowPrice: Math.min(lastValidClose, dayLow),
        volume,
        fiftyTwoWeekHigh: Number.isFinite(Number(m.fiftyTwoWeekHigh))
          ? Number(m.fiftyTwoWeekHigh)
          : undefined,
        fiftyTwoWeekLow: Number.isFinite(Number(m.fiftyTwoWeekLow))
          ? Number(m.fiftyTwoWeekLow)
          : undefined,
        changePercent,
        marketState: typeof m.marketState === 'string' ? m.marketState : undefined,
        perf: includePerf
          ? computePerfFromDaily(timestamps, closes, lastValidClose)
          : undefined,
      },
    };
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawSymbols = typeof req.query?.symbols === 'string' ? req.query.symbols : '';
  const perfSymbol =
    typeof req.query?.perfSymbol === 'string' ? req.query.perfSymbol.trim() : '';

  const list = Array.from(
    new Set(
      rawSymbols
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 40);

  if (list.length === 0 && !perfSymbol) {
    return res.status(400).json({ ok: false, error: 'Missing symbols parameter' });
  }

  if (perfSymbol && !list.includes(perfSymbol)) {
    list.unshift(perfSymbol);
  }

  const quotes = {};
  const batchSize = 8;
  for (let i = 0; i < list.length; i += batchSize) {
    const batch = list.slice(i, i + batchSize);
    const settled = await Promise.all(
      batch.map((sym) => fetchOneQuote(sym, sym === perfSymbol))
    );
    for (const item of settled) {
      if (item && item.data) {
        quotes[item.symbol] = item.data;
      }
    }
  }

  res.setHeader('Cache-Control', 's-maxage=5, stale-while-revalidate=10');
  return res.status(200).json({ ok: true, quotes });
}
