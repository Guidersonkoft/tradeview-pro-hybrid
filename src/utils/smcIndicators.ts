import {
  CRTRange,
  Candle,
  FVGZone,
  MarketSessionsSnapshot,
  SessionId,
  SessionZone,
  Timeframe,
} from '../types/market';

function formatClock(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function getMarketSessionsStatus(
  now: Date = new Date()
): MarketSessionsSnapshot {
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();

  // UTC windows:
  // Asia (Tokyo): 00:00 - 09:00 UTC (21:00 - 06:00 BRT)
  // London:       07:00 - 16:00 UTC (04:00 - 13:00 BRT)
  // New York:     12:00 - 21:00 UTC (09:00 - 18:00 BRT)
  const isAsiaActive = utcMinutes >= 0 && utcMinutes < 9 * 60;
  const isLondonActive = utcMinutes >= 7 * 60 && utcMinutes < 16 * 60;
  const isNewYorkActive = utcMinutes >= 12 * 60 && utcMinutes < 21 * 60;

  return {
    isAsiaActive,
    utcTime: formatClock(now, 'UTC'),
    brtTime: formatClock(now, 'America/Sao_Paulo'),
    sessions: [
      {
        id: 'asia',
        name: 'Ásia (Tóquio)',
        shortLabel: 'ÁSIA',
        active: isAsiaActive,
        utcWindow: '00:00–09:00 UTC',
        brtWindow: '21:00–06:00 BRT',
      },
      {
        id: 'london',
        name: 'Londres',
        shortLabel: 'LDN',
        active: isLondonActive,
        utcWindow: '07:00–16:00 UTC',
        brtWindow: '04:00–13:00 BRT',
      },
      {
        id: 'newyork',
        name: 'Nova York',
        shortLabel: 'NY',
        active: isNewYorkActive,
        utcWindow: '12:00–21:00 UTC',
        brtWindow: '09:00–18:00 BRT',
      },
    ],
  };
}

interface SessionSpec {
  id: SessionId;
  label: string;
  startHourUtc: number;
  endHourUtc: number;
  color: string;
  borderColor: string;
}

const SESSION_SPECS: SessionSpec[] = [
  {
    id: 'asia',
    label: 'ASIA',
    startHourUtc: 0,
    endHourUtc: 9,
    color: 'rgba(245, 158, 11, 0.08)',
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  {
    id: 'london',
    label: 'LDN',
    startHourUtc: 7,
    endHourUtc: 16,
    color: 'rgba(41, 98, 255, 0.07)',
    borderColor: 'rgba(41, 98, 255, 0.40)',
  },
  {
    id: 'newyork',
    label: 'NY',
    startHourUtc: 12,
    endHourUtc: 21,
    color: 'rgba(8, 153, 129, 0.07)',
    borderColor: 'rgba(8, 153, 129, 0.40)',
  },
];

export function computeSessionZones(
  candles: Candle[],
  timeframe: Timeframe
): SessionZone[] {
  if (
    timeframe === '4h' ||
    timeframe === '1D' ||
    timeframe === '1W' ||
    candles.length === 0
  ) {
    return [];
  }

  const zones: SessionZone[] = [];

  for (const spec of SESSION_SPECS) {
    let activeStart: number | null = null;
    let activeEnd: number | null = null;

    for (const c of candles) {
      const hourUtc = new Date(c.time * 1000).getUTCHours();
      const inside = hourUtc >= spec.startHourUtc && hourUtc < spec.endHourUtc;

      if (inside) {
        if (activeStart === null) {
          activeStart = c.time;
        }
        activeEnd = c.time;
      } else if (activeStart !== null && activeEnd !== null) {
        zones.push({
          id: spec.id,
          label: spec.label,
          startTime: activeStart,
          endTime: activeEnd,
          color: spec.color,
          borderColor: spec.borderColor,
        });
        activeStart = null;
        activeEnd = null;
      }
    }

    if (activeStart !== null && activeEnd !== null) {
      zones.push({
        id: spec.id,
        label: spec.label,
        startTime: activeStart,
        endTime: activeEnd,
        color: spec.color,
        borderColor: spec.borderColor,
      });
    }
  }

  return zones
    .sort((a, b) => a.startTime - b.startTime)
    .slice(-30);
}

const H4_SECONDS = 14400;

function aggregateToH4Buckets(candles: Candle[]): CRTRange[] {
  const buckets = new Map<number, CRTRange>();

  for (const c of candles) {
    const bucketStart = Math.floor(c.time / H4_SECONDS) * H4_SECONDS;
    const existing = buckets.get(bucketStart);
    if (!existing) {
      buckets.set(bucketStart, {
        high: c.high,
        low: c.low,
        mid: (c.high + c.low) / 2,
        open: c.open,
        close: c.close,
        startTime: bucketStart,
        endTime: bucketStart + H4_SECONDS,
        bias: c.close >= c.open ? 'bullish' : 'bearish',
      });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.mid = (existing.high + existing.low) / 2;
      existing.bias = existing.close >= existing.open ? 'bullish' : 'bearish';
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.startTime - b.startTime);
}

/**
 * CRT (Candle Range Theory):
 * Projects the High, 50% Equilibrium, and Low of the previous completed H4 candle.
 * Uses h4FallbackCandles when the active chart timeframe (e.g. 1m with 300 bars = 5h)
 * may not contain a full previous completed H4 bar.
 */
export function computeCRTRange(
  candles: Candle[],
  h4FallbackCandles?: Candle[]
): CRTRange | null {
  const h4FromFallback =
    h4FallbackCandles && h4FallbackCandles.length >= 2
      ? aggregateToH4Buckets(h4FallbackCandles)
      : [];

  if (h4FromFallback.length >= 2) {
    return h4FromFallback[h4FromFallback.length - 2];
  }

  if (candles.length === 0) return null;
  const h4FromSeries = aggregateToH4Buckets(candles);
  if (h4FromSeries.length >= 2) {
    return h4FromSeries[h4FromSeries.length - 2];
  }

  return h4FromSeries[0] ?? null;
}

/**
 * Detects 3-candle Fair Value Gaps (FVG) and tracks Inversion Fair Value Gaps (IFVG)
 * when a subsequent candle closes through the opposite boundary of the imbalance.
 */
export function detectFVGAndIFVG(candles: Candle[]): FVGZone[] {
  if (candles.length < 4) return [];

  let totalRange = 0;
  for (const c of candles) {
    totalRange += c.high - c.low;
  }
  const avgRange = totalRange / candles.length;
  const minGap = avgRange * 0.08;

  const detected: FVGZone[] = [];

  for (let i = 2; i < candles.length; i++) {
    const c0 = candles[i - 2];
    const c2 = candles[i];

    // Bullish FVG: gap between candle[i-2].high and candle[i].low
    if (c2.low > c0.high && c2.low - c0.high >= minGap) {
      const zone: FVGZone = {
        id: `fvg-bull-${c0.time}`,
        type: 'bullish',
        isInverted: false,
        startTime: c0.time,
        top: c2.low,
        bottom: c0.high,
      };

      for (let j = i + 1; j < candles.length; j++) {
        if (candles[j].close < zone.bottom) {
          zone.isInverted = true;
          zone.invertedAt = candles[j].time;
          break;
        }
      }
      detected.push(zone);
    }

    // Bearish FVG: gap between candle[i].high and candle[i-2].low
    if (c2.high < c0.low && c0.low - c2.high >= minGap) {
      const zone: FVGZone = {
        id: `fvg-bear-${c0.time}`,
        type: 'bearish',
        isInverted: false,
        startTime: c0.time,
        top: c0.low,
        bottom: c2.high,
      };

      for (let j = i + 1; j < candles.length; j++) {
        if (candles[j].close > zone.top) {
          zone.isInverted = true;
          zone.invertedAt = candles[j].time;
          break;
        }
      }
      detected.push(zone);
    }
  }

  // Keep the most recent active FVGs + recent IFVGs so chart overlays stay clean
  const lastCandleTime = candles[candles.length - 1].time;
  const recentUnmitigated = detected
    .filter((z) => !z.isInverted)
    .slice(-8)
    .map((z) => ({ ...z, endTime: lastCandleTime }));

  const recentInverted = detected
    .filter((z) => z.isInverted)
    .slice(-6)
    .map((z) => ({ ...z, endTime: lastCandleTime }));

  return [...recentUnmitigated, ...recentInverted].sort(
    (a, b) => a.startTime - b.startTime
  );
}
