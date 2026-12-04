import { Candle } from '../types/market';

export interface IndicatorPoint {
  time: number;
  value: number;
}

export interface MACDData {
  macd: IndicatorPoint[];
  signal: IndicatorPoint[];
  histogram: { time: number; value: number; color: string }[];
}

export interface SupertrendPoint {
  time: number;
  value: number;
  direction: 'up' | 'down';
}

export function toHeikinAshi(candles: Candle[]): Candle[] {
  if (candles.length === 0) return [];
  const result: Candle[] = [];

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen =
      i === 0
        ? (c.open + c.close) / 2
        : (result[i - 1].open + result[i - 1].close) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);

    result.push({
      time: c.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      volume: c.volume,
    });
  }

  return result;
}

export function computeEMA(candles: Candle[], period: number): IndicatorPoint[] {
  if (candles.length < period || period <= 0) return [];
  const k = 2 / (period + 1);
  const points: IndicatorPoint[] = [];

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += candles[i].close;
  }
  let ema = sum / period;
  points.push({ time: candles[period - 1].time, value: ema });

  for (let i = period; i < candles.length; i++) {
    ema = candles[i].close * k + ema * (1 - k);
    points.push({ time: candles[i].time, value: ema });
  }

  return points;
}

export function computeBollingerBands(
  candles: Candle[],
  period = 20,
  mult = 2
): {
  upper: IndicatorPoint[];
  middle: IndicatorPoint[];
  lower: IndicatorPoint[];
} {
  const upper: IndicatorPoint[] = [];
  const middle: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];
  if (candles.length < period) return { upper, middle, lower };

  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += candles[j].close;
    }
    const sma = sum / period;

    let sqDiff = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j].close - sma;
      sqDiff += diff * diff;
    }
    const stdDev = Math.sqrt(sqDiff / period);
    const t = candles[i].time;

    middle.push({ time: t, value: sma });
    upper.push({ time: t, value: sma + mult * stdDev });
    lower.push({ time: t, value: sma - mult * stdDev });
  }

  return { upper, middle, lower };
}

export function computeVWAP(candles: Candle[]): IndicatorPoint[] {
  if (candles.length === 0) return [];
  const points: IndicatorPoint[] = [];

  let currentDay = -1;
  let cumPV = 0;
  let cumVol = 0;

  for (const c of candles) {
    const dayKey = Math.floor(c.time / 86400);
    if (dayKey !== currentDay) {
      currentDay = dayKey;
      cumPV = 0;
      cumVol = 0;
    }
    const typical = (c.high + c.low + c.close) / 3;
    const vol = c.volume && c.volume > 0 ? c.volume : 1;
    cumPV += typical * vol;
    cumVol += vol;
    points.push({ time: c.time, value: cumPV / cumVol });
  }

  return points;
}

export function computeRSI(
  candles: Candle[],
  period = 14
): IndicatorPoint[] {
  if (candles.length <= period) return [];
  const points: IndicatorPoint[] = [];

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  const toRsi = (g: number, l: number) =>
    l === 0 ? 100 : 100 - 100 / (1 + g / l);

  points.push({
    time: candles[period].time,
    value: toRsi(avgGain, avgLoss),
  });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    points.push({
      time: candles[i].time,
      value: toRsi(avgGain, avgLoss),
    });
  }

  return points;
}

export function computeMACD(
  candles: Candle[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MACDData {
  const macd: IndicatorPoint[] = [];
  const signal: IndicatorPoint[] = [];
  const histogram: { time: number; value: number; color: string }[] = [];

  if (candles.length < slowPeriod + signalPeriod) {
    return { macd, signal, histogram };
  }

  const fastEma = computeEMA(candles, fastPeriod);
  const slowEma = computeEMA(candles, slowPeriod);
  const fastMap = new Map(fastEma.map((p) => [p.time, p.value]));

  const macdLine: IndicatorPoint[] = [];
  for (const s of slowEma) {
    const fVal = fastMap.get(s.time);
    if (fVal !== undefined) {
      macdLine.push({ time: s.time, value: fVal - s.value });
    }
  }

  if (macdLine.length < signalPeriod) {
    return { macd, signal, histogram };
  }

  const k = 2 / (signalPeriod + 1);
  let sum = 0;
  for (let i = 0; i < signalPeriod; i++) {
    sum += macdLine[i].value;
  }
  let sig = sum / signalPeriod;

  for (let i = signalPeriod - 1; i < macdLine.length; i++) {
    if (i >= signalPeriod) {
      sig = macdLine[i].value * k + sig * (1 - k);
    }
    const mVal = macdLine[i].value;
    const histVal = mVal - sig;
    const t = macdLine[i].time;

    macd.push({ time: t, value: mVal });
    signal.push({ time: t, value: sig });
    histogram.push({
      time: t,
      value: histVal,
      color:
        histVal >= 0
          ? 'rgba(8, 153, 129, 0.55)'
          : 'rgba(242, 54, 69, 0.55)',
    });
  }

  return { macd, signal, histogram };
}

export function computeSupertrend(
  candles: Candle[],
  period = 10,
  multiplier = 3
): SupertrendPoint[] {
  if (candles.length <= period) return [];
  const points: SupertrendPoint[] = [];

  // True Range + Wilder ATR
  const tr: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (i === 0) {
      tr.push(c.high - c.low);
    } else {
      const prevClose = candles[i - 1].close;
      tr.push(
        Math.max(
          c.high - c.low,
          Math.abs(c.high - prevClose),
          Math.abs(c.low - prevClose)
        )
      );
    }
  }

  let atrSum = 0;
  for (let i = 0; i < period; i++) atrSum += tr[i];
  let atr = atrSum / period;

  let finalUpper = 0;
  let finalLower = 0;
  let direction: 'up' | 'down' = 'up';

  for (let i = period; i < candles.length; i++) {
    atr = (atr * (period - 1) + tr[i]) / period;
    const c = candles[i];
    const prev = candles[i - 1];
    const hl2 = (c.high + c.low) / 2;
    const basicUpper = hl2 + multiplier * atr;
    const basicLower = hl2 - multiplier * atr;

    if (i === period) {
      finalUpper = basicUpper;
      finalLower = basicLower;
      direction = c.close >= hl2 ? 'up' : 'down';
    } else {
      finalUpper =
        basicUpper < finalUpper || prev.close > finalUpper
          ? basicUpper
          : finalUpper;
      finalLower =
        basicLower > finalLower || prev.close < finalLower
          ? basicLower
          : finalLower;

      if (direction === 'up' && c.close < finalLower) {
        direction = 'down';
      } else if (direction === 'down' && c.close > finalUpper) {
        direction = 'up';
      }
    }

    points.push({
      time: c.time,
      value: direction === 'up' ? finalLower : finalUpper,
      direction,
    });
  }

  return points;
}

export function computeSMA(candles: Candle[], period: number): IndicatorPoint[] {
  if (candles.length < period || period <= 0) return [];
  const points: IndicatorPoint[] = [];
  let sum = 0;
  for (let i = 0; i < period; i++) sum += candles[i].close;
  points.push({ time: candles[period - 1].time, value: sum / period });
  for (let i = period; i < candles.length; i++) {
    sum += candles[i].close - candles[i - period].close;
    points.push({ time: candles[i].time, value: sum / period });
  }
  return points;
}

export function computeIchimoku(candles: Candle[]): {
  tenkan: IndicatorPoint[];
  kijun: IndicatorPoint[];
  senkouA: IndicatorPoint[];
  senkouB: IndicatorPoint[];
} {
  const midpoint = (endIdx: number, len: number): number | null => {
    if (endIdx < len - 1) return null;
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = endIdx - len + 1; j <= endIdx; j++) {
      if (candles[j].high > hi) hi = candles[j].high;
      if (candles[j].low < lo) lo = candles[j].low;
    }
    return (hi + lo) / 2;
  };

  const tenkan: IndicatorPoint[] = [];
  const kijun: IndicatorPoint[] = [];
  const senkouA: IndicatorPoint[] = [];
  const senkouB: IndicatorPoint[] = [];

  for (let i = 0; i < candles.length; i++) {
    const t = candles[i].time;
    const tVal = midpoint(i, 9);
    const kVal = midpoint(i, 26);
    const sbVal = midpoint(i, 52);
    if (tVal !== null) tenkan.push({ time: t, value: tVal });
    if (kVal !== null) kijun.push({ time: t, value: kVal });
    if (tVal !== null && kVal !== null) {
      senkouA.push({ time: t, value: (tVal + kVal) / 2 });
    }
    if (sbVal !== null) senkouB.push({ time: t, value: sbVal });
  }

  return { tenkan, kijun, senkouA, senkouB };
}

export function computeParabolicSAR(
  candles: Candle[],
  step = 0.02,
  maxAf = 0.2
): IndicatorPoint[] {
  if (candles.length < 3) return [];
  const points: IndicatorPoint[] = [];
  let isLong = candles[1].close >= candles[0].close;
  let af = step;
  let ep = isLong ? Math.max(candles[0].high, candles[1].high) : Math.min(candles[0].low, candles[1].low);
  let sar = isLong ? Math.min(candles[0].low, candles[1].low) : Math.max(candles[0].high, candles[1].high);

  for (let i = 2; i < candles.length; i++) {
    const c = candles[i];
    const prev = candles[i - 1];
    sar = sar + af * (ep - sar);

    if (isLong) {
      sar = Math.min(sar, prev.low, candles[i - 2].low);
      if (c.low < sar) {
        isLong = false;
        sar = ep;
        ep = c.low;
        af = step;
      } else if (c.high > ep) {
        ep = c.high;
        af = Math.min(maxAf, af + step);
      }
    } else {
      sar = Math.max(sar, prev.high, candles[i - 2].high);
      if (c.high > sar) {
        isLong = true;
        sar = ep;
        ep = c.high;
        af = step;
      } else if (c.low < ep) {
        ep = c.low;
        af = Math.min(maxAf, af + step);
      }
    }
    points.push({ time: c.time, value: sar });
  }
  return points;
}

export function computeDonchian(
  candles: Candle[],
  period = 20
): {
  upper: IndicatorPoint[];
  middle: IndicatorPoint[];
  lower: IndicatorPoint[];
} {
  const upper: IndicatorPoint[] = [];
  const middle: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];
  if (candles.length < period || period <= 0) return { upper, middle, lower };

  for (let i = period - 1; i < candles.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > hi) hi = candles[j].high;
      if (candles[j].low < lo) lo = candles[j].low;
    }
    const t = candles[i].time;
    upper.push({ time: t, value: hi });
    lower.push({ time: t, value: lo });
    middle.push({ time: t, value: (hi + lo) / 2 });
  }
  return { upper, middle, lower };
}

export function computeATR(candles: Candle[], period = 14): IndicatorPoint[] {
  if (candles.length <= period || period <= 0) return [];
  const tr: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (i === 0) tr.push(c.high - c.low);
    else {
      const pc = candles[i - 1].close;
      tr.push(Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc)));
    }
  }
  let sum = 0;
  for (let i = 0; i < period; i++) sum += tr[i];
  let atr = sum / period;
  const points: IndicatorPoint[] = [{ time: candles[period - 1].time, value: atr }];
  for (let i = period; i < candles.length; i++) {
    atr = (atr * (period - 1) + tr[i]) / period;
    points.push({ time: candles[i].time, value: atr });
  }
  return points;
}

export function computeKeltner(
  candles: Candle[],
  period = 20,
  mult = 1.5
): {
  upper: IndicatorPoint[];
  middle: IndicatorPoint[];
  lower: IndicatorPoint[];
} {
  const ema = computeEMA(candles, period);
  const atr = computeATR(candles, period);
  const atrMap = new Map(atr.map((p) => [p.time, p.value]));
  const upper: IndicatorPoint[] = [];
  const middle: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];
  for (const pt of ema) {
    const a = atrMap.get(pt.time);
    if (a !== undefined) {
      middle.push(pt);
      upper.push({ time: pt.time, value: pt.value + mult * a });
      lower.push({ time: pt.time, value: pt.value - mult * a });
    }
  }
  return { upper, middle, lower };
}

export function computeStochastic(
  candles: Candle[],
  kPeriod = 14,
  dPeriod = 3
): { kLine: IndicatorPoint[]; dLine: IndicatorPoint[] } {
  const kLine: IndicatorPoint[] = [];
  const dLine: IndicatorPoint[] = [];
  if (candles.length < kPeriod) return { kLine, dLine };

  for (let i = kPeriod - 1; i < candles.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (candles[j].high > hi) hi = candles[j].high;
      if (candles[j].low < lo) lo = candles[j].low;
    }
    const span = hi - lo;
    const kVal = span > 0 ? ((candles[i].close - lo) / span) * 100 : 50;
    kLine.push({ time: candles[i].time, value: kVal });
  }

  for (let i = dPeriod - 1; i < kLine.length; i++) {
    let sum = 0;
    for (let j = i - dPeriod + 1; j <= i; j++) sum += kLine[j].value;
    dLine.push({ time: kLine[i].time, value: sum / dPeriod });
  }

  return { kLine, dLine };
}

export interface PivotLevels {
  p: number;
  r1: number;
  r2: number;
  s1: number;
  s2: number;
}

export function computePivotPoints(candles: Candle[]): PivotLevels | null {
  if (candles.length === 0) return null;
  const days = new Map<number, { high: number; low: number; close: number }>();
  for (const c of candles) {
    const dayKey = Math.floor(c.time / 86400);
    const existing = days.get(dayKey);
    if (!existing) {
      days.set(dayKey, { high: c.high, low: c.low, close: c.close });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
    }
  }
  const keys = Array.from(days.keys()).sort((a, b) => a - b);
  const target = keys.length >= 2 ? days.get(keys[keys.length - 2]) : days.get(keys[0]);
  if (!target) return null;
  const p = (target.high + target.low + target.close) / 3;
  const r1 = 2 * p - target.low;
  const s1 = 2 * p - target.high;
  const r2 = p + (target.high - target.low);
  const s2 = p - (target.high - target.low);
  return { p, r1, r2, s1, s2 };
}

export function computePreviousDayHighLow(
  candles: Candle[]
): { high: number; low: number } | null {
  if (candles.length === 0) return null;
  const days = new Map<number, { high: number; low: number }>();

  for (const c of candles) {
    const dayKey = Math.floor(c.time / 86400);
    const existing = days.get(dayKey);
    if (!existing) {
      days.set(dayKey, { high: c.high, low: c.low });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
    }
  }

  const keys = Array.from(days.keys()).sort((a, b) => a - b);
  if (keys.length < 2) return null;
  return days.get(keys[keys.length - 2]) ?? null;
}
