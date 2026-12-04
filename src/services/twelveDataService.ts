import {
  ASSETS,
  TIMEFRAME_SECONDS,
  TIMEFRAME_TO_TWELVEDATA,
  getAssetConfig,
  isSecondsTimeframe,
} from '../data/assets';
import {
  AssetConfig,
  Candle,
  DataSourceStatus,
  TickerSnapshot,
  Timeframe,
  TwelveDataSearchResult,
} from '../types/market';

export const API_KEY_STORAGE_KEY = 'tradeview_twelvedata_api_key';

function getEnvApiKey(): string {
  try {
    const meta = import.meta as unknown as {
      env?: Record<string, string | undefined>;
    };
    return (meta.env?.VITE_TWELVE_DATA_API_KEY ?? '').trim();
  } catch {
    return '';
  }
}

export function getStoredApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(API_KEY_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = key.trim();
  if (trimmed) {
    window.localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(API_KEY_STORAGE_KEY);
  }
}

export function clearApiKey(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(API_KEY_STORAGE_KEY);
}

export function getEffectiveApiKey(): string {
  return getStoredApiKey() || getEnvApiKey();
}

export function getApiKeyOrigin(): 'localStorage' | 'env' | 'none' {
  if (getStoredApiKey()) return 'localStorage';
  if (getEnvApiKey()) return 'env';
  return 'none';
}

export async function testTwelveDataApiKey(
  apiKey: string
): Promise<{ ok: boolean; message: string }> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    return { ok: false, message: 'Informe uma chave de API válida.' };
  }
  try {
    const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(
      'EUR/USD'
    )}&apikey=${encodeURIComponent(trimmed)}`;
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok || data.status === 'error') {
      return {
        ok: false,
        message: data.message || `Erro HTTP ${res.status} ao validar chave.`,
      };
    }
    return {
      ok: true,
      message: `Conexão validada! EUR/USD cotado em ${data.close ?? data.price ?? 'OK'}.`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Falha de rede: ${err.message}`
          : 'Erro inesperado ao testar conexão.',
    };
  }
}

export async function searchTwelveDataSymbols(
  query: string,
  apiKey?: string
): Promise<TwelveDataSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const effectiveKey = (apiKey ?? getEffectiveApiKey()).trim();
  const keyParam = effectiveKey
    ? `&apikey=${encodeURIComponent(effectiveKey)}`
    : '';
  try {
    const url = `https://api.twelvedata.com/symbol_search?symbol=${encodeURIComponent(
      q
    )}&outputsize=25${keyParam}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data.data)) return [];
    return data.data
      .filter(
        (item: Partial<TwelveDataSearchResult>) =>
          typeof item.symbol === 'string' &&
          typeof item.instrument_name === 'string'
      )
      .slice(0, 25);
  } catch {
    return [];
  }
}

function hashSymbol(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createSeededRandom(seed: number): () => number {
  let state = seed || 123456789;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function sampleContinuousSpot(symbol: string, unixSec: number): number {
  const asset = getAssetConfig(symbol);
  const seed = hashSymbol(asset.symbol);
  const phase1 = ((seed % 360) * Math.PI) / 180;
  const phase2 = (((seed >> 8) % 360) * Math.PI) / 180;
  const phase3 = (((seed >> 16) % 360) * Math.PI) / 180;

  const macro =
    Math.sin(unixSec / 72000 + phase1) * 0.55 +
    Math.cos(unixSec / 18400 + phase2) * 0.35;
  const meso =
    Math.sin(unixSec / 3400 + phase3) * 0.28 +
    Math.cos(unixSec / 950 + phase1) * 0.16;
  const micro =
    Math.sin(unixSec / 210 + phase2) * 0.1 +
    Math.cos(unixSec / 55 + phase3) * 0.05;
  const secMicro = Math.sin(unixSec / 11 + phase1) * 0.025;

  const impulseWave = Math.pow(Math.sin(unixSec / 2400 + phase2), 5) * 0.32;

  const amplitude = asset.basePrice * asset.volatility * 6.5;
  const raw =
    asset.basePrice +
    amplitude * (macro + meso + micro + secMicro + impulseWave);
  return Number(Math.max(asset.tickSize, raw).toFixed(asset.decimals));
}

function parseTwelveDataTimestamp(datetime: string): number {
  const normalized = datetime.includes(' ')
    ? `${datetime.replace(' ', 'T')}Z`
    : `${datetime}T00:00:00Z`;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
}

function resampleCandles(candles: Candle[], targetStepSec: number): Candle[] {
  const buckets = new Map<number, Candle>();
  for (const c of candles) {
    const bucket = Math.floor(c.time / targetStepSec) * targetStepSec;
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

interface TwelveDataValue {
  datetime: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume?: string;
}

export interface HistoricalFetchResult {
  candles: Candle[];
  source: DataSourceStatus;
  warning?: string;
}

export interface RealtimeSubscriptionOptions {
  symbol: string;
  timeframe: Timeframe;
  lastCandle: Candle;
  apiKey?: string;
  preferLive: boolean;
  onTick: (candle: Candle, isNewBar: boolean) => void;
  onStatusChange?: (status: DataSourceStatus, warning?: string) => void;
}

const TIMEFRAME_TO_BINANCE: Partial<Record<Timeframe, string>> = {
  '1s': '1s',
  '5s': '1s',
  '10s': '1s',
  '15s': '1s',
  '30s': '1s',
  '45s': '1s',
  '1m': '1m',
  '3m': '3m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '45m': '15m',
  '1h': '1h',
  '2h': '2h',
  '3h': '1h',
  '4h': '4h',
  '1D': '1d',
  '1W': '1w',
  '1M': '1M',
};

function resolveBinanceSymbolForAsset(
  asset: AssetConfig,
  timeframe?: Timeframe
): string | null {
  if (asset.symbol.trim().toUpperCase().startsWith('BINANCE:') || asset.category === 'crypto') {
    if (asset.binanceSymbol) return asset.binanceSymbol;
    const raw = (asset.symbol.split(':')[1] ?? asset.symbol).replace('/', '').toUpperCase();
    if (!raw) return null;
    if (raw.endsWith('USDT') || raw.endsWith('USDC') || raw.endsWith('BTC')) return raw;
    if (raw.endsWith('USD') && raw.length > 3) return `${raw.slice(0, -3)}USDT`;
    return raw;
  }
  if (timeframe && isSecondsTimeframe(timeframe) && asset.binanceSymbol) {
    return asset.binanceSymbol;
  }
  return null;
}

export async function searchGlobalSymbols(
  query: string,
  apiKey?: string
): Promise<TwelveDataSearchResult[]> {
  const q = query.trim();
  if (q.length < 1) return [];

  const merged: TwelveDataSearchResult[] = [];
  const seen = new Set<string>();

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.results)) {
        for (const item of data.results as Partial<TwelveDataSearchResult>[]) {
          if (typeof item.symbol === 'string' && !seen.has(item.symbol.toUpperCase())) {
            seen.add(item.symbol.toUpperCase());
            merged.push({
              symbol: item.symbol,
              yahooSymbol: item.yahooSymbol ?? item.symbol,
              instrument_name: item.instrument_name || item.symbol,
              exchange: item.exchange || 'GLOBAL',
              instrument_type: item.instrument_type || 'EQUITY',
            });
          }
        }
      }
    }
  } catch {
    // ignore local dev without /api/search
  }

  const effectiveKey = (apiKey ?? getEffectiveApiKey()).trim();
  if (effectiveKey && q.length >= 2) {
    const tdList = await searchTwelveDataSymbols(q, effectiveKey);
    for (const item of tdList) {
      if (!seen.has(item.symbol.toUpperCase())) {
        seen.add(item.symbol.toUpperCase());
        merged.push(item);
      }
    }
  }

  return merged.slice(0, 25);
}

interface LiveQuoteMeta {
  openPrice: number;
  highPrice: number;
  lowPrice: number;
  volume?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  marketState?: string;
  perf?: Record<string, number>;
  updatedAt: number;
}

class MarketDataService {
  private h4Cache = new Map<
    string,
    { fetchedAt: number; candles: Candle[]; source: DataSourceStatus }
  >();

  private sharedLiveSpot = new Map<string, number>();

  private live24hMeta = new Map<string, LiveQuoteMeta>();

  private buildWatchlistSnapshot(
    sym: string,
    spot: number,
    nowSec: number
  ): TickerSnapshot {
    const asset = getAssetConfig(sym);
    const meta = this.live24hMeta.get(asset.symbol);
    let openPrice: number;
    let highPrice: number;
    let lowPrice: number;

    if (meta) {
      openPrice = meta.openPrice;
      highPrice = Number(Math.max(spot, meta.highPrice).toFixed(asset.decimals));
      lowPrice = Number(Math.min(spot, meta.lowPrice).toFixed(asset.decimals));
    } else {
      const simNow = sampleContinuousSpot(asset.symbol, nowSec);
      const ratio = simNow > 0 ? spot / simNow : 1;
      openPrice = Number(
        (sampleContinuousSpot(asset.symbol, nowSec - 86400) * ratio).toFixed(
          asset.decimals
        )
      );
      highPrice = Number(
        Math.max(
          spot,
          openPrice,
          sampleContinuousSpot(asset.symbol, nowSec - 14400) * ratio
        ).toFixed(asset.decimals)
      );
      lowPrice = Number(
        Math.min(
          spot,
          openPrice,
          sampleContinuousSpot(asset.symbol, nowSec - 28800) * ratio
        ).toFixed(asset.decimals)
      );
    }

    const changePercent =
      openPrice > 0 ? ((spot - openPrice) / openPrice) * 100 : 0;

    return {
      symbol: sym,
      price: spot,
      openPrice,
      highPrice,
      lowPrice,
      changePercent,
      volume: meta?.volume,
      fiftyTwoWeekHigh: meta?.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: meta?.fiftyTwoWeekLow,
      marketState: meta?.marketState,
      perf: meta?.perf,
    };
  }

  public generateSimulatedCandles(
    symbol: string,
    timeframe: Timeframe,
    count = 300,
    endTimestampSec?: number,
    anchorEndPrice?: number
  ): Candle[] {
    const asset = getAssetConfig(symbol);
    const step = TIMEFRAME_SECONDS[timeframe];
    const nowSec = endTimestampSec ?? Math.floor(Date.now() / 1000);
    const currentBucket = Math.floor(nowSec / step) * step;
    const startBucket = currentBucket - (count - 1) * step;

    const symbolSeed = hashSymbol(asset.symbol);
    const round = (v: number) => Number(v.toFixed(asset.decimals));
    const wickScale =
      asset.basePrice *
      asset.volatility *
      0.16 *
      Math.max(0.25, Math.sqrt(step / 60));

    // When anchoring seconds bars to a live Twelve Data 1min spot, compute offset once
    const rawAnchor = sampleContinuousSpot(symbol, nowSec);
    const priceShift =
      anchorEndPrice !== undefined ? anchorEndPrice - rawAnchor : 0;

    const candles: Candle[] = [];

    for (let i = 0; i < count; i++) {
      const bucketStart = startBucket + i * step;
      const isLast = i === count - 1;
      const bucketEnd = isLast ? nowSec : bucketStart + step;

      const open =
        i === 0
          ? sampleContinuousSpot(symbol, bucketStart) + priceShift
          : candles[i - 1].close;

      const mid1 =
        sampleContinuousSpot(symbol, bucketStart + Math.floor(step * 0.33)) +
        priceShift;
      const mid2 =
        sampleContinuousSpot(symbol, bucketStart + Math.floor(step * 0.66)) +
        priceShift;
      let close = sampleContinuousSpot(symbol, bucketEnd) + priceShift;

      if (isLast) {
        if (anchorEndPrice !== undefined) {
          close = anchorEndPrice;
          this.sharedLiveSpot.set(asset.symbol, close);
        } else {
          const shared = this.sharedLiveSpot.get(asset.symbol);
          if (shared !== undefined) {
            close = shared;
          } else {
            this.sharedLiveSpot.set(asset.symbol, close);
          }
        }
      }

      const barRng = createSeededRandom(symbolSeed ^ (bucketStart >>> 0));
      const wickUp = barRng() * wickScale;
      const wickDown = barRng() * wickScale;

      const high = round(Math.max(open, mid1, mid2, close) + wickUp);
      const low = round(
        Math.max(asset.tickSize, Math.min(open, mid1, mid2, close) - wickDown)
      );

      candles.push({
        time: bucketStart,
        open: round(open),
        high,
        low,
        close: round(close),
        volume: Math.round(
          (isSecondsTimeframe(timeframe) ? 25 : 180) + barRng() * 1100
        ),
      });
    }

    return candles;
  }

  private async fetchBinanceKlines(
    binanceSym: string,
    timeframe: Timeframe,
    asset: AssetConfig
  ): Promise<Candle[] | null> {
    const binanceInterval = TIMEFRAME_TO_BINANCE[timeframe];
    if (!binanceInterval) return null;
    try {
      const needsResample =
        binanceInterval !== timeframe &&
        timeframe !== '1D' &&
        timeframe !== '1W' &&
        timeframe !== '1M';
      const limit = needsResample ? 1000 : 300;
      const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(
        binanceSym
      )}&interval=${encodeURIComponent(binanceInterval)}&limit=${limit}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const rows: unknown = await res.json();
      if (!Array.isArray(rows) || rows.length < 10) return null;

      let candles: Candle[] = rows
        .map((row) => {
          if (!Array.isArray(row) || row.length < 6) return null;
          const time = Math.floor(Number(row[0]) / 1000);
          const open = Number(row[1]);
          const high = Number(row[2]);
          const low = Number(row[3]);
          const close = Number(row[4]);
          const volume = Number(row[5]);
          if (
            !Number.isFinite(time) ||
            !Number.isFinite(open) ||
            !Number.isFinite(high) ||
            !Number.isFinite(low) ||
            !Number.isFinite(close)
          ) {
            return null;
          }
          return {
            time,
            open,
            high,
            low,
            close,
            volume: Number.isFinite(volume) ? volume : undefined,
          } as Candle;
        })
        .filter((c): c is Candle => c !== null)
        .sort((a, b) => a.time - b.time);

      if (needsResample && candles.length > 0) {
        candles = resampleCandles(candles, TIMEFRAME_SECONDS[timeframe]);
      }

      if (candles.length >= 8) {
        this.sharedLiveSpot.set(asset.symbol, candles[candles.length - 1].close);
        return candles;
      }
      return null;
    } catch {
      return null;
    }
  }

  private async fetchYahooCandlesApi(
    yahooSym: string,
    interval: string,
    asset: AssetConfig
  ): Promise<{ candles: Candle[]; price?: number } | null> {
    try {
      const res = await fetch(
        `/api/candles?symbol=${encodeURIComponent(
          yahooSym
        )}&interval=${encodeURIComponent(interval)}`
      );
      if (!res.ok) return null;
      const payload = await res.json();
      if (!payload?.ok || !Array.isArray(payload.candles) || payload.candles.length < 2) {
        return null;
      }
      const candles = payload.candles as Candle[];
      const meta = payload.meta ?? {};
      const spot = Number.isFinite(Number(meta.price))
        ? Number(meta.price)
        : candles[candles.length - 1].close;
      this.sharedLiveSpot.set(asset.symbol, spot);

      const prevMeta = this.live24hMeta.get(asset.symbol);
      const openPrice = Number.isFinite(Number(meta.previousClose))
        ? Number(meta.previousClose)
        : prevMeta?.openPrice ?? candles[0].open;
      this.live24hMeta.set(asset.symbol, {
        openPrice,
        highPrice: Number.isFinite(Number(meta.dayHigh))
          ? Number(meta.dayHigh)
          : prevMeta?.highPrice ?? Math.max(spot, openPrice),
        lowPrice: Number.isFinite(Number(meta.dayLow))
          ? Number(meta.dayLow)
          : prevMeta?.lowPrice ?? Math.min(spot, openPrice),
        volume: Number.isFinite(Number(meta.volume))
          ? Number(meta.volume)
          : prevMeta?.volume,
        fiftyTwoWeekHigh: Number.isFinite(Number(meta.fiftyTwoWeekHigh))
          ? Number(meta.fiftyTwoWeekHigh)
          : prevMeta?.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: Number.isFinite(Number(meta.fiftyTwoWeekLow))
          ? Number(meta.fiftyTwoWeekLow)
          : prevMeta?.fiftyTwoWeekLow,
        marketState:
          typeof meta.marketState === 'string'
            ? meta.marketState
            : prevMeta?.marketState,
        perf: prevMeta?.perf,
        updatedAt: Date.now(),
      });

      return { candles, price: spot };
    } catch {
      return null;
    }
  }

  public async fetchHistoricalCandles(
    symbol: string,
    timeframe: Timeframe,
    apiKey?: string
  ): Promise<HistoricalFetchResult> {
    const effectiveKey = (apiKey ?? getEffectiveApiKey()).trim();
    const asset = getAssetConfig(symbol);

    // 1. Optional user Twelve Data API key
    if (effectiveKey) {
      if (isSecondsTimeframe(timeframe)) {
        try {
          const quoteUrl =
            `https://api.twelvedata.com/time_series` +
            `?symbol=${encodeURIComponent(asset.twelveDataSymbol)}` +
            `&interval=1min&outputsize=5&timezone=UTC` +
            `&apikey=${encodeURIComponent(effectiveKey)}`;
          const response = await fetch(quoteUrl);
          const payload = await response.json();
          if (
            response.ok &&
            payload.status !== 'error' &&
            Array.isArray(payload.values) &&
            payload.values.length > 0
          ) {
            const liveClose = Number(payload.values[0].close);
            if (Number.isFinite(liveClose) && liveClose > 0) {
              return {
                candles: this.generateSimulatedCandles(
                  symbol,
                  timeframe,
                  240,
                  undefined,
                  liveClose
                ),
                source: 'live_ws',
              };
            }
          }
        } catch {
          // fall through to Binance / Yahoo
        }
      } else {
        const tdInterval = TIMEFRAME_TO_TWELVEDATA[timeframe];
        const url =
          `https://api.twelvedata.com/time_series` +
          `?symbol=${encodeURIComponent(asset.twelveDataSymbol)}` +
          `&interval=${encodeURIComponent(tdInterval)}` +
          `&outputsize=300` +
          `&timezone=UTC` +
          `&apikey=${encodeURIComponent(effectiveKey)}`;

        try {
          const response = await fetch(url);
          const payload = await response.json();
          if (
            response.ok &&
            payload.status !== 'error' &&
            Array.isArray(payload.values)
          ) {
            const rawValues: TwelveDataValue[] = payload.values;
            const dedup = new Map<number, Candle>();
            for (const item of rawValues) {
              const t = parseTwelveDataTimestamp(item.datetime);
              const open = Number(item.open);
              const high = Number(item.high);
              const low = Number(item.low);
              const close = Number(item.close);
              if (
                t > 0 &&
                Number.isFinite(open) &&
                Number.isFinite(high) &&
                Number.isFinite(low) &&
                Number.isFinite(close)
              ) {
                dedup.set(t, {
                  time: t,
                  open,
                  high,
                  low,
                  close,
                  volume: item.volume ? Number(item.volume) : undefined,
                });
              }
            }
            let candles = Array.from(dedup.values()).sort((a, b) => a.time - b.time);
            if (timeframe === '3m' || timeframe === '3h') {
              candles = resampleCandles(candles, TIMEFRAME_SECONDS[timeframe]);
            }
            if (candles.length >= 10) {
              this.sharedLiveSpot.set(
                asset.symbol,
                candles[candles.length - 1].close
              );
              return { candles, source: 'live_ws' };
            }
          }
        } catch {
          // fall through to Binance / Yahoo
        }
      }
    }

    // 2. Real Binance klines (all timeframes for crypto, or 24/7 seconds feed for PAXG/Gold)
    const binanceSym = resolveBinanceSymbolForAsset(asset, timeframe);
    if (binanceSym) {
      const binanceCandles = await this.fetchBinanceKlines(
        binanceSym,
        timeframe,
        asset
      );
      if (binanceCandles) {
        return {
          candles: binanceCandles,
          source: 'live_ws',
        };
      }
    }

    // 3. Real Yahoo Finance candles via Vercel serverless /api/candles
    if (asset.yahooSymbol) {
      if (isSecondsTimeframe(timeframe)) {
        const anchorData = await this.fetchYahooCandlesApi(
          asset.yahooSymbol,
          '1m',
          asset
        );
        if (anchorData?.price) {
          return {
            candles: this.generateSimulatedCandles(
              symbol,
              timeframe,
              240,
              undefined,
              anchorData.price
            ),
            source: 'live_rest',
          };
        }
      } else {
        const yahooData = await this.fetchYahooCandlesApi(
          asset.yahooSymbol,
          timeframe,
          asset
        );
        if (yahooData && yahooData.candles.length >= 2) {
          return {
            candles: yahooData.candles,
            source: 'live_rest',
          };
        }
      }
    }

    // 4. Offline demo fallback
    return {
      candles: this.generateSimulatedCandles(symbol, timeframe, 300),
      source: 'demo',
    };
  }

  public async fetchH4CandlesForCRT(
    symbol: string,
    apiKey?: string
  ): Promise<Candle[]> {
    const effectiveKey = (apiKey ?? getEffectiveApiKey()).trim();
    const cacheKey = `${symbol}::${effectiveKey ? 'live' : 'demo'}`;
    const cached = this.h4Cache.get(cacheKey);
    const now = Date.now();
    if (cached && now - cached.fetchedAt < 60_000) {
      return cached.candles;
    }

    const res = await this.fetchHistoricalCandles(symbol, '4h', effectiveKey);
    this.h4Cache.set(cacheKey, {
      fetchedAt: now,
      candles: res.candles,
      source: res.source,
    });
    return res.candles;
  }

  public subscribeRealtime(options: RealtimeSubscriptionOptions): () => void {
    const {
      symbol,
      timeframe,
      apiKey,
      preferLive,
      onTick,
      onStatusChange,
    } = options;
    const asset = getAssetConfig(symbol);
    const step = TIMEFRAME_SECONDS[timeframe];
    const effectiveKey = (apiKey ?? getEffectiveApiKey()).trim();

    let disposed = false;
    let currentCandle: Candle = { ...options.lastCandle };
    let demoIntervalId: number | null = null;
    let heartbeatId: number | null = null;
    let ws: WebSocket | null = null;
    let binanceWs: WebSocket | null = null;
    let receivedLivePrice = false;

    const round = (v: number) => Number(v.toFixed(asset.decimals));

    const applyPriceUpdate = (price: number, eventTimestampSec?: number) => {
      if (disposed || !Number.isFinite(price) || price <= 0) return;
      const roundedPrice = round(price);
      this.sharedLiveSpot.set(asset.symbol, roundedPrice);

      const nowSec = eventTimestampSec ?? Math.floor(Date.now() / 1000);
      const bucket = Math.floor(nowSec / step) * step;

      if (bucket > currentCandle.time) {
        const nextCandle: Candle = {
          time: bucket,
          open: currentCandle.close,
          high: round(Math.max(currentCandle.close, roundedPrice)),
          low: round(Math.min(currentCandle.close, roundedPrice)),
          close: roundedPrice,
          volume: isSecondsTimeframe(timeframe) ? 5 : 12,
        };
        currentCandle = nextCandle;
        onTick(nextCandle, true);
      } else {
        const updated: Candle = {
          ...currentCandle,
          high: round(Math.max(currentCandle.high, roundedPrice)),
          low: round(Math.min(currentCandle.low, roundedPrice)),
          close: roundedPrice,
          volume:
            (currentCandle.volume ?? 0) +
            (isSecondsTimeframe(timeframe) ? 5 : 12),
        };
        currentCandle = updated;
        onTick(updated, false);
      }
    };

    const startDemoLoop = (statusNote?: string) => {
      if (disposed || demoIntervalId !== null) return;
      onStatusChange?.('demo', statusNote);
      const isSec = isSecondsTimeframe(timeframe);
      const tickSigma = asset.basePrice * asset.volatility * (isSec ? 0.032 : 0.055);
      const intervalMs = isSec ? 250 : 850;

      demoIntervalId = window.setInterval(() => {
        if (disposed) return;
        const nowSec = Math.floor(Date.now() / 1000);
        const anchor = sampleContinuousSpot(symbol, nowSec);
        const currentShared =
          this.sharedLiveSpot.get(asset.symbol) ?? currentCandle.close;
        const meanPull = (anchor - currentShared) * 0.08;
        const noise = (Math.random() - 0.5) * tickSigma * 2.0;
        const nextPrice = round(
          Math.max(asset.tickSize, currentShared + meanPull + noise)
        );
        applyPriceUpdate(nextPrice, nowSec);
      }, intervalMs);
    };

    let yahooPollId: number | null = null;
    let yahooBootTimer: number | null = null;
    let disposedYahoo = false;

    const startBinanceOrYahooOrDemo = () => {
      const binanceSym = resolveBinanceSymbolForAsset(asset, timeframe);
      if (binanceSym && preferLive) {
        try {
          binanceWs = new WebSocket(
            `wss://stream.binance.com:9443/ws/${binanceSym.toLowerCase()}@trade`
          );
          binanceWs.onopen = () => {
            if (disposed) return;
            onStatusChange?.('live_ws');
          };
          binanceWs.onmessage = (event) => {
            if (disposed) return;
            try {
              const data = JSON.parse(event.data);
              const priceNum = Number(data.p);
              const ts =
                typeof data.T === 'number'
                  ? Math.floor(data.T / 1000)
                  : undefined;
              if (Number.isFinite(priceNum) && priceNum > 0) {
                receivedLivePrice = true;
                applyPriceUpdate(priceNum, ts);
              }
            } catch {
              // Ignore malformed Binance frames
            }
          };
          binanceWs.onerror = () => {
            if (disposed) return;
            if (!receivedLivePrice) startDemoLoop();
          };
          binanceWs.onclose = () => {
            if (disposed) return;
            if (!receivedLivePrice && demoIntervalId === null) {
              startDemoLoop();
            }
          };
          return;
        } catch {
          // fall through
        }
      }

      if (asset.yahooSymbol && preferLive) {
        const ySym = asset.yahooSymbol;
        const pollOnce = async () => {
          if (disposed || disposedYahoo) return;
          try {
            const res = await fetch(
              `/api/quotes?symbols=${encodeURIComponent(ySym)}`
            );
            if (!res.ok) throw new Error('HTTP error');
            const payload = await res.json();
            const q = payload?.quotes?.[ySym];
            if (q && Number.isFinite(Number(q.price)) && Number(q.price) > 0) {
              receivedLivePrice = true;
              onStatusChange?.('live_rest');
              applyPriceUpdate(Number(q.price), Math.floor(Date.now() / 1000));
            } else if (!receivedLivePrice) {
              startDemoLoop();
            }
          } catch {
            if (!receivedLivePrice) startDemoLoop();
          }
        };

        yahooBootTimer = window.setTimeout(pollOnce, 250);
        yahooPollId = window.setInterval(pollOnce, 4000);
        return;
      }

      startDemoLoop();
    };

    if (effectiveKey && preferLive) {
      try {
        ws = new WebSocket(
          `wss://ws.twelvedata.com/v1/quotes/price?apikey=${encodeURIComponent(
            effectiveKey
          )}`
        );

        ws.onopen = () => {
          if (disposed || !ws) return;
          onStatusChange?.('live_ws');
          ws.send(
            JSON.stringify({
              action: 'subscribe',
              params: { symbols: asset.twelveDataSymbol },
            })
          );
          heartbeatId = window.setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ action: 'heartbeat' }));
            }
          }, 15_000);
        };

        ws.onmessage = (event) => {
          if (disposed) return;
          try {
            const data = JSON.parse(event.data);
            if (data.event === 'subscribe-status') {
              if (
                data.status === 'error' ||
                (Array.isArray(data.fails) && data.fails.length > 0)
              ) {
                startBinanceOrYahooOrDemo();
              }
              return;
            }
            if (data.event === 'price' && data.price !== undefined) {
              receivedLivePrice = true;
              const priceNum = Number(data.price);
              const ts =
                typeof data.timestamp === 'number' ? data.timestamp : undefined;
              applyPriceUpdate(priceNum, ts);
            }
          } catch {
            // Ignore malformed frames
          }
        };

        ws.onerror = () => {
          if (disposed) return;
          if (!receivedLivePrice) {
            startBinanceOrYahooOrDemo();
          }
        };

        ws.onclose = () => {
          if (disposed) return;
          if (heartbeatId !== null) {
            window.clearInterval(heartbeatId);
            heartbeatId = null;
          }
          if (!receivedLivePrice && demoIntervalId === null && yahooPollId === null) {
            startBinanceOrYahooOrDemo();
          }
        };
      } catch {
        startBinanceOrYahooOrDemo();
      }
    } else if (preferLive) {
      startBinanceOrYahooOrDemo();
    } else {
      startDemoLoop();
    }

    return () => {
      disposed = true;
      disposedYahoo = true;
      if (yahooBootTimer !== null) {
        window.clearTimeout(yahooBootTimer);
        yahooBootTimer = null;
      }
      if (yahooPollId !== null) {
        window.clearInterval(yahooPollId);
        yahooPollId = null;
      }
      if (demoIntervalId !== null) {
        window.clearInterval(demoIntervalId);
        demoIntervalId = null;
      }
      if (heartbeatId !== null) {
        window.clearInterval(heartbeatId);
        heartbeatId = null;
      }
      if (binanceWs) {
        try {
          binanceWs.close();
        } catch {
          // Ignore close errors
        }
        binanceWs = null;
      }
      if (ws) {
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                action: 'unsubscribe',
                params: { symbols: asset.twelveDataSymbol },
              })
            );
          }
          ws.close();
        } catch {
          // Ignore close errors
        }
        ws = null;
      }
    };
  }

  public startWatchlistDemoFeed(
    symbols: string[],
    onBatchUpdate: (updates: Record<string, TickerSnapshot>) => void,
    activeSymbol?: string
  ): () => void {
    const uniqueSymbols = Array.from(
      new Set([
        ...ASSETS.map((a) => a.symbol),
        ...symbols,
        ...(activeSymbol ? [activeSymbol] : []),
      ])
    );

    const buildInitial = () => {
      const nowSec = Math.floor(Date.now() / 1000);
      const result: Record<string, TickerSnapshot> = {};

      for (const sym of uniqueSymbols) {
        const asset = getAssetConfig(sym);
        const spot =
          this.sharedLiveSpot.get(asset.symbol) ??
          sampleContinuousSpot(asset.symbol, nowSec);
        this.sharedLiveSpot.set(asset.symbol, spot);
        result[sym] = this.buildWatchlistSnapshot(sym, spot, nowSec);
      }
      return result;
    };

    onBatchUpdate(buildInitial());

    let disposed = false;
    const binancePairs = uniqueSymbols
      .map((sym) => {
        const a = getAssetConfig(sym);
        const b = a.symbol.toUpperCase().startsWith('BINANCE:') || a.category === 'crypto'
          ? resolveBinanceSymbolForAsset(a)
          : null;
        return b ? { sym, binance: b } : null;
      })
      .filter((x): x is { sym: string; binance: string } => Boolean(x));

    const yahooPairs = uniqueSymbols
      .map((sym) => {
        const a = getAssetConfig(sym);
        return a.yahooSymbol ? { sym, yahoo: a.yahooSymbol } : null;
      })
      .filter((x): x is { sym: string; yahoo: string } => Boolean(x));

    const activeYahoo = activeSymbol ? getAssetConfig(activeSymbol).yahooSymbol : undefined;

    const refreshBinance24h = async () => {
      if (binancePairs.length === 0 || disposed) return;
      try {
        const bList = Array.from(new Set(binancePairs.map((p) => p.binance)));
        const url = `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(
          JSON.stringify(bList)
        )}`;
        const res = await fetch(url);
        if (!res.ok || disposed) return;
        const rows: unknown = await res.json();
        if (!Array.isArray(rows) || disposed) return;

        const byBinance = new Map<
          string,
          { last: number; open: number; high: number; low: number; volume?: number }
        >();
        for (const row of rows) {
          if (!row || typeof row !== 'object') continue;
          const r = row as Record<string, unknown>;
          const bSym = typeof r.symbol === 'string' ? r.symbol : '';
          const last = Number(r.lastPrice);
          const open = Number(r.openPrice);
          const high = Number(r.highPrice);
          const low = Number(r.lowPrice);
          const volume = Number(r.quoteVolume ?? r.volume);
          if (
            bSym &&
            Number.isFinite(last) &&
            last > 0 &&
            Number.isFinite(open) &&
            open > 0
          ) {
            byBinance.set(bSym, {
              last,
              open,
              high: Number.isFinite(high) ? high : Math.max(last, open),
              low: Number.isFinite(low) ? low : Math.min(last, open),
              volume: Number.isFinite(volume) ? volume : undefined,
            });
          }
        }

        const nowSec = Math.floor(Date.now() / 1000);
        const liveUpdates: Record<string, TickerSnapshot> = {};
        for (const pair of binancePairs) {
          const item = byBinance.get(pair.binance);
          if (!item) continue;
          const asset = getAssetConfig(pair.sym);
          const spot = Number(item.last.toFixed(asset.decimals));
          this.sharedLiveSpot.set(asset.symbol, spot);
          this.live24hMeta.set(asset.symbol, {
            openPrice: Number(item.open.toFixed(asset.decimals)),
            highPrice: Number(item.high.toFixed(asset.decimals)),
            lowPrice: Number(item.low.toFixed(asset.decimals)),
            volume: item.volume,
            marketState: 'REGULAR',
            updatedAt: Date.now(),
          });
          liveUpdates[pair.sym] = this.buildWatchlistSnapshot(
            pair.sym,
            spot,
            nowSec
          );
        }
        if (Object.keys(liveUpdates).length > 0 && !disposed) {
          onBatchUpdate(liveUpdates);
        }
      } catch {
        // Ignore Binance 24h ticker fetch errors
      }
    };

    const refreshYahooQuotes = async () => {
      if (yahooPairs.length === 0 || disposed) return;
      try {
        const yList = Array.from(new Set(yahooPairs.map((p) => p.yahoo)));
        const perfParam = activeYahoo ? `&perfSymbol=${encodeURIComponent(activeYahoo)}` : '';
        const res = await fetch(
          `/api/quotes?symbols=${encodeURIComponent(yList.join(','))}${perfParam}`
        );
        if (!res.ok || disposed) return;
        const payload = await res.json();
        const quotesMap = payload?.quotes as Record<string, Record<string, unknown>> | undefined;
        if (!quotesMap || disposed) return;

        const nowSec = Math.floor(Date.now() / 1000);
        const liveUpdates: Record<string, TickerSnapshot> = {};

        for (const pair of yahooPairs) {
          const q = quotesMap[pair.yahoo];
          if (!q) continue;
          const last = Number(q.price);
          const open = Number(q.openPrice);
          const high = Number(q.highPrice);
          const low = Number(q.lowPrice);
          if (!Number.isFinite(last) || last <= 0) continue;

          const asset = getAssetConfig(pair.sym);
          const spot = Number(last.toFixed(asset.decimals));
          this.sharedLiveSpot.set(asset.symbol, spot);
          const prevMeta = this.live24hMeta.get(asset.symbol);
          this.live24hMeta.set(asset.symbol, {
            openPrice: Number.isFinite(open) && open > 0 ? Number(open.toFixed(asset.decimals)) : spot,
            highPrice: Number.isFinite(high) ? Number(high.toFixed(asset.decimals)) : spot,
            lowPrice: Number.isFinite(low) ? Number(low.toFixed(asset.decimals)) : spot,
            volume: Number.isFinite(Number(q.volume)) ? Number(q.volume) : prevMeta?.volume,
            fiftyTwoWeekHigh: Number.isFinite(Number(q.fiftyTwoWeekHigh))
              ? Number(q.fiftyTwoWeekHigh)
              : prevMeta?.fiftyTwoWeekHigh,
            fiftyTwoWeekLow: Number.isFinite(Number(q.fiftyTwoWeekLow))
              ? Number(q.fiftyTwoWeekLow)
              : prevMeta?.fiftyTwoWeekLow,
            marketState:
              typeof q.marketState === 'string'
                ? q.marketState
                : prevMeta?.marketState,
            perf:
              q.perf && typeof q.perf === 'object'
                ? (q.perf as Record<string, number>)
                : prevMeta?.perf,
            updatedAt: Date.now(),
          });
          liveUpdates[pair.sym] = this.buildWatchlistSnapshot(
            pair.sym,
            spot,
            nowSec
          );
        }

        if (Object.keys(liveUpdates).length > 0 && !disposed) {
          onBatchUpdate(liveUpdates);
        }
      } catch {
        // Ignore Yahoo quote polling errors (fallback stays clean)
      }
    };

    refreshBinance24h();
    refreshYahooQuotes();

    const livePollTimer = window.setInterval(() => {
      refreshBinance24h();
      refreshYahooQuotes();
    }, 8000);

    const timer = window.setInterval(() => {
      const nowSec = Math.floor(Date.now() / 1000);
      const nowMs = Date.now();
      const next: Record<string, TickerSnapshot> = {};

      for (const sym of uniqueSymbols) {
        const asset = getAssetConfig(sym);
        const meta = this.live24hMeta.get(asset.symbol);
        const hasFreshLive = meta && nowMs - meta.updatedAt < 30_000;
        const prev = this.sharedLiveSpot.get(asset.symbol) ?? asset.basePrice;
        if (hasFreshLive) {
          next[sym] = this.buildWatchlistSnapshot(sym, prev, nowSec);
          continue;
        }
        const delta =
          (Math.random() - 0.5) * prev * asset.volatility * 0.08;
        const price = Number(
          Math.max(asset.tickSize, prev + delta).toFixed(asset.decimals)
        );
        this.sharedLiveSpot.set(asset.symbol, price);
        next[sym] = this.buildWatchlistSnapshot(sym, price, nowSec);
      }
      onBatchUpdate(next);
    }, 1800);

    return () => {
      disposed = true;
      window.clearInterval(livePollTimer);
      window.clearInterval(timer);
    };
  }
}

export const marketDataService = new MarketDataService();
