import {
  AssetCategory,
  AssetConfig,
  Timeframe,
  WatchlistGroup,
} from '../types/market';

function fx(
  pair: string,
  displayName: string,
  basePrice: number,
  isJpy = false,
  decimals = isJpy ? 3 : 5
): AssetConfig {
  const clean = pair.replace('/', '').toUpperCase();
  const td = pair.includes('/')
    ? pair.toUpperCase()
    : `${clean.slice(0, 3)}/${clean.slice(3, 6)}`;
  const pipSize = isJpy ? 0.01 : decimals === 4 ? 0.0001 : 0.0001;
  const tickSize = Number((10 ** -decimals).toFixed(decimals));
  return {
    symbol: `FX:${clean}`,
    shortName: clean,
    displayName,
    exchange: 'FX',
    twelveDataSymbol: td,
    yahooSymbol: `${clean}=X`,
    category: isJpy ? 'forex_jpy' : 'forex',
    decimals,
    tickSize,
    contractSize: 100000,
    pipSize,
    unitLabel: 'Lotes Padrão (100k)',
    basePrice,
    volatility: 0.00065,
  };
}

export const ASSETS: AssetConfig[] = [
  // Metais
  {
    symbol: 'OANDA:XAUUSD',
    shortName: 'XAUUSD',
    displayName: 'Ouro Spot / Dólar Americano',
    exchange: 'COMEX / OANDA',
    twelveDataSymbol: 'XAU/USD',
    yahooSymbol: 'GC=F',
    binanceSymbol: 'PAXGUSDT',
    category: 'metal',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 100,
    pipSize: 0.1,
    unitLabel: 'Lotes (100 oz)',
    basePrice: 3750.0,
    volatility: 0.0014,
  },
  {
    symbol: 'OANDA:XAGUSD',
    shortName: 'XAGUSD',
    displayName: 'Prata Spot / Dólar Americano',
    exchange: 'COMEX / OANDA',
    twelveDataSymbol: 'XAG/USD',
    yahooSymbol: 'SI=F',
    category: 'metal',
    decimals: 3,
    tickSize: 0.001,
    contractSize: 5000,
    pipSize: 0.01,
    unitLabel: 'Lotes (5.000 oz)',
    basePrice: 38.5,
    volatility: 0.0018,
  },
  {
    symbol: 'TVC:USOIL',
    shortName: 'USOIL',
    displayName: 'Petróleo WTI Crude Futures',
    exchange: 'NYMEX',
    twelveDataSymbol: 'WTI/USD',
    yahooSymbol: 'CL=F',
    category: 'metal',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 100,
    pipSize: 0.05,
    unitLabel: 'Barris (WTI)',
    basePrice: 68.5,
    volatility: 0.0016,
  },

  // ETFs, Índices e Futuros
  {
    symbol: 'FX:NAS100',
    shortName: 'NAS100',
    displayName: 'Nasdaq 100 Futures / CFD',
    exchange: 'CME / FX',
    twelveDataSymbol: 'NDX',
    yahooSymbol: 'NQ=F',
    category: 'index',
    decimals: 2,
    tickSize: 0.25,
    contractSize: 1,
    pipSize: 1,
    unitLabel: 'Contratos CFD ($1/pt)',
    basePrice: 21250.0,
    volatility: 0.0011,
  },
  {
    symbol: 'NASDAQ:NDX',
    shortName: 'NDX',
    displayName: 'Nasdaq 100 Index',
    exchange: 'NASDAQ',
    twelveDataSymbol: 'NDX',
    yahooSymbol: '^NDX',
    category: 'index',
    decimals: 2,
    tickSize: 0.25,
    contractSize: 1,
    pipSize: 1,
    unitLabel: 'Índice ($1/pt)',
    basePrice: 21200.0,
    volatility: 0.0011,
  },
  {
    symbol: 'SP:SPX',
    shortName: 'SPX',
    displayName: 'S&P 500 Index',
    exchange: 'SP',
    twelveDataSymbol: 'SPX',
    yahooSymbol: '^GSPC',
    category: 'index',
    decimals: 2,
    tickSize: 0.25,
    contractSize: 1,
    pipSize: 1,
    unitLabel: 'Índice ($1/pt)',
    basePrice: 6040.0,
    volatility: 0.0009,
  },
  {
    symbol: 'TVC:DXY',
    shortName: 'DXY',
    displayName: 'US Dollar Index',
    exchange: 'ICE',
    twelveDataSymbol: 'DXY',
    yahooSymbol: 'DX-Y.NYB',
    category: 'index',
    decimals: 3,
    tickSize: 0.005,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Pontos DXY',
    basePrice: 105.5,
    volatility: 0.0005,
  },
  {
    symbol: 'NASDAQ:QQQ',
    shortName: 'QQQ',
    displayName: 'Invesco QQQ Trust (Nasdaq 100 ETF)',
    exchange: 'NASDAQ',
    twelveDataSymbol: 'QQQ',
    yahooSymbol: 'QQQ',
    category: 'etf',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Ações / Cotas',
    basePrice: 512.4,
    volatility: 0.0011,
  },
  {
    symbol: 'AMEX:SPY',
    shortName: 'SPY',
    displayName: 'SPDR S&P 500 ETF Trust',
    exchange: 'NYSE Arca',
    twelveDataSymbol: 'SPY',
    yahooSymbol: 'SPY',
    category: 'etf',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Ações / Cotas',
    basePrice: 598.2,
    volatility: 0.00085,
  },
  {
    symbol: 'CME_MINI:MNQ1!',
    shortName: 'MNQ1!',
    displayName: 'Micro E-mini Nasdaq-100 Futures',
    exchange: 'CME',
    twelveDataSymbol: 'MNQ',
    yahooSymbol: 'NQ=F',
    category: 'futures',
    decimals: 2,
    tickSize: 0.25,
    contractSize: 2,
    pipSize: 0.25,
    unitLabel: 'Contratos MNQ ($2/pt)',
    basePrice: 21250.0,
    volatility: 0.0012,
  },
  {
    symbol: 'CME_MINI:ES1!',
    shortName: 'ES1!',
    displayName: 'E-mini S&P 500 Futures',
    exchange: 'CME',
    twelveDataSymbol: 'ES',
    yahooSymbol: 'ES=F',
    category: 'futures',
    decimals: 2,
    tickSize: 0.25,
    contractSize: 50,
    pipSize: 0.25,
    unitLabel: 'Contratos ES ($50/pt)',
    basePrice: 6045.0,
    volatility: 0.0009,
  },

  // Ações EUA & B3 Brasil
  {
    symbol: 'NASDAQ:AAPL',
    shortName: 'AAPL',
    displayName: 'Apple Inc.',
    exchange: 'NASDAQ',
    twelveDataSymbol: 'AAPL',
    yahooSymbol: 'AAPL',
    category: 'etf',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Ações',
    basePrice: 235.0,
    volatility: 0.0014,
  },
  {
    symbol: 'NASDAQ:NVDA',
    shortName: 'NVDA',
    displayName: 'NVIDIA Corporation',
    exchange: 'NASDAQ',
    twelveDataSymbol: 'NVDA',
    yahooSymbol: 'NVDA',
    category: 'etf',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Ações',
    basePrice: 138.0,
    volatility: 0.0022,
  },
  {
    symbol: 'NASDAQ:TSLA',
    shortName: 'TSLA',
    displayName: 'Tesla Inc.',
    exchange: 'NASDAQ',
    twelveDataSymbol: 'TSLA',
    yahooSymbol: 'TSLA',
    category: 'etf',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Ações',
    basePrice: 340.0,
    volatility: 0.0028,
  },
  {
    symbol: 'BMFBOVESPA:IBOV',
    shortName: 'IBOV',
    displayName: 'Ibovespa B3 Índice',
    exchange: 'B3',
    twelveDataSymbol: 'IBOV',
    yahooSymbol: '^BVSP',
    category: 'index',
    decimals: 0,
    tickSize: 1,
    contractSize: 1,
    pipSize: 5,
    unitLabel: 'Pontos',
    basePrice: 128500,
    volatility: 0.0012,
  },
  {
    symbol: 'BMFBOVESPA:PETR4',
    shortName: 'PETR4',
    displayName: 'Petrobras PN (B3)',
    exchange: 'B3',
    twelveDataSymbol: 'PETR4',
    yahooSymbol: 'PETR4.SA',
    category: 'etf',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Ações (BRL)',
    basePrice: 36.5,
    volatility: 0.0015,
  },
  {
    symbol: 'BMFBOVESPA:VALE3',
    shortName: 'VALE3',
    displayName: 'Vale ON (B3)',
    exchange: 'B3',
    twelveDataSymbol: 'VALE3',
    yahooSymbol: 'VALE3.SA',
    category: 'etf',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Ações (BRL)',
    basePrice: 57.5,
    volatility: 0.0014,
  },
  {
    symbol: 'BMFBOVESPA:ITUB4',
    shortName: 'ITUB4',
    displayName: 'Itaú Unibanco PN (B3)',
    exchange: 'B3',
    twelveDataSymbol: 'ITUB4',
    yahooSymbol: 'ITUB4.SA',
    category: 'etf',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.01,
    unitLabel: 'Ações (BRL)',
    basePrice: 33.8,
    volatility: 0.0012,
  },

  // 28 Principais Pares de Forex + USD/BRL
  fx('EUR/USD', 'Euro / Dólar Americano', 1.0845),
  fx('GBP/USD', 'Libra Esterlina / Dólar Americano', 1.2735),
  fx('USD/JPY', 'Dólar Americano / Iene Japonês', 151.45, true),
  fx('USD/CHF', 'Dólar Americano / Franco Suíço', 0.8815),
  fx('AUD/USD', 'Dólar Australiano / Dólar Americano', 0.6542),
  fx('USD/CAD', 'Dólar Americano / Dólar Canadense', 1.3965),
  fx('NZD/USD', 'Dólar Neozelandês / Dólar Americano', 0.5918),
  fx('EUR/GBP', 'Euro / Libra Esterlina', 0.8516),
  fx('EUR/JPY', 'Euro / Iene Japonês', 164.25, true),
  fx('GBP/JPY', 'Libra Esterlina / Iene Japonês', 192.85, true),
  fx('AUD/JPY', 'Dólar Australiano / Iene Japonês', 99.08, true),
  fx('CAD/JPY', 'Dólar Canadense / Iene Japonês', 108.45, true),
  fx('CHF/JPY', 'Franco Suíço / Iene Japonês', 171.8, true),
  fx('NZD/JPY', 'Dólar Neozelandês / Iene Japonês', 89.62, true),
  fx('EUR/AUD', 'Euro / Dólar Australiano', 1.6578),
  fx('EUR/CAD', 'Euro / Dólar Canadense', 1.5145),
  fx('EUR/CHF', 'Euro / Franco Suíço', 0.9562),
  fx('EUR/NZD', 'Euro / Dólar Neozelandês', 1.8325),
  fx('GBP/AUD', 'Libra Esterlina / Dólar Australiano', 1.9465),
  fx('GBP/CAD', 'Libra Esterlina / Dólar Canadense', 1.7785),
  fx('GBP/CHF', 'Libra Esterlina / Franco Suíço', 1.1225),
  fx('GBP/NZD', 'Libra Esterlina / Dólar Neozelandês', 2.1518),
  fx('AUD/CAD', 'Dólar Australiano / Dólar Canadense', 0.9135),
  fx('AUD/CHF', 'Dólar Australiano / Franco Suíço', 0.5768),
  fx('AUD/NZD', 'Dólar Australiano / Dólar Neozelandês', 1.1055),
  fx('CAD/CHF', 'Dólar Canadense / Franco Suíço', 0.6312),
  fx('NZD/CAD', 'Dólar Neozelandês / Dólar Canadense', 0.8265),
  fx('NZD/CHF', 'Dólar Neozelandês / Franco Suíço', 0.5218),
  fx('USD/BRL', 'Dólar Americano / Real Brasileiro', 5.825, false, 4),

  // Criptomoedas
  {
    symbol: 'BINANCE:BTCUSD',
    shortName: 'BTCUSD',
    displayName: 'Bitcoin / Dólar Americano',
    exchange: 'BINANCE',
    twelveDataSymbol: 'BTC/USD',
    binanceSymbol: 'BTCUSDT',
    category: 'crypto',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 1,
    unitLabel: 'Unidades (BTC)',
    basePrice: 96400.0,
    volatility: 0.0022,
  },
  {
    symbol: 'BINANCE:ETHUSD',
    shortName: 'ETHUSD',
    displayName: 'Ethereum / Dólar Americano',
    exchange: 'BINANCE',
    twelveDataSymbol: 'ETH/USD',
    binanceSymbol: 'ETHUSDT',
    category: 'crypto',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 1,
    unitLabel: 'Unidades (ETH)',
    basePrice: 3420.0,
    volatility: 0.0025,
  },
  {
    symbol: 'BINANCE:SOLUSD',
    shortName: 'SOLUSD',
    displayName: 'Solana / Dólar Americano',
    exchange: 'BINANCE',
    twelveDataSymbol: 'SOL/USD',
    binanceSymbol: 'SOLUSDT',
    category: 'crypto',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.1,
    unitLabel: 'Unidades (SOL)',
    basePrice: 235.5,
    volatility: 0.003,
  },
  {
    symbol: 'BINANCE:XRPUSD',
    shortName: 'XRPUSD',
    displayName: 'Ripple / Dólar Americano',
    exchange: 'BINANCE',
    twelveDataSymbol: 'XRP/USD',
    binanceSymbol: 'XRPUSDT',
    category: 'crypto',
    decimals: 4,
    tickSize: 0.0001,
    contractSize: 1,
    pipSize: 0.001,
    unitLabel: 'Unidades (XRP)',
    basePrice: 2.385,
    volatility: 0.0032,
  },
  {
    symbol: 'BINANCE:BNBUSD',
    shortName: 'BNBUSD',
    displayName: 'Binance Coin / Dólar Americano',
    exchange: 'BINANCE',
    twelveDataSymbol: 'BNB/USD',
    binanceSymbol: 'BNBUSDT',
    category: 'crypto',
    decimals: 2,
    tickSize: 0.01,
    contractSize: 1,
    pipSize: 0.5,
    unitLabel: 'Unidades (BNB)',
    basePrice: 645.0,
    volatility: 0.0024,
  },
  {
    symbol: 'BINANCE:DOGEUSD',
    shortName: 'DOGEUSD',
    displayName: 'Dogecoin / Dólar Americano',
    exchange: 'BINANCE',
    twelveDataSymbol: 'DOGE/USD',
    binanceSymbol: 'DOGEUSDT',
    category: 'crypto',
    decimals: 5,
    tickSize: 0.00001,
    contractSize: 1,
    pipSize: 0.001,
    unitLabel: 'Unidades (DOGE)',
    basePrice: 0.38,
    volatility: 0.0038,
  },
];

export const PRESET_WATCHLISTS: WatchlistGroup[] = [
  {
    id: 'principal',
    name: 'Lista Principal',
    symbols: [
      'OANDA:XAUUSD',
      'FX:NAS100',
      'FX:GBPJPY',
      'FX:EURAUD',
      'FX:USDCAD',
      'FX:EURUSD',
      'FX:GBPUSD',
      'FX:USDJPY',
      'CME_MINI:MNQ1!',
      'BINANCE:BTCUSD',
    ],
  },
  {
    id: 'forex',
    name: 'Forex Majors & Cruzados',
    symbols: [
      'FX:EURUSD',
      'FX:GBPUSD',
      'FX:USDJPY',
      'FX:USDCHF',
      'FX:USDCAD',
      'FX:AUDUSD',
      'FX:NZDUSD',
      'FX:GBPJPY',
      'FX:EURJPY',
      'FX:USDBRL',
    ],
  },
  {
    id: 'crypto',
    name: 'Criptomoedas (24/7)',
    symbols: [
      'BINANCE:BTCUSD',
      'BINANCE:ETHUSD',
      'BINANCE:SOLUSD',
      'BINANCE:XRPUSD',
      'BINANCE:BNBUSD',
      'BINANCE:DOGEUSD',
    ],
  },
  {
    id: 'b3',
    name: 'Brasil (B3)',
    symbols: [
      'BMFBOVESPA:IBOV',
      'BMFBOVESPA:PETR4',
      'BMFBOVESPA:VALE3',
      'BMFBOVESPA:ITUB4',
      'FX:USDBRL',
    ],
  },
  {
    id: 'usa',
    name: 'Índices & Ações EUA',
    symbols: [
      'SP:SPX',
      'NASDAQ:NDX',
      'TVC:DXY',
      'NASDAQ:QQQ',
      'AMEX:SPY',
      'NASDAQ:AAPL',
      'NASDAQ:NVDA',
      'NASDAQ:TSLA',
      'TVC:USOIL',
    ],
  },
];

export const DEFAULT_WATCHLIST_SYMBOLS: string[] = [
  'OANDA:XAUUSD',
  'FX:NAS100',
  'FX:GBPJPY',
  'FX:EURAUD',
  'FX:USDCAD',
  'FX:EURUSD',
  'FX:GBPUSD',
  'FX:USDJPY',
  'CME_MINI:MNQ1!',
  'BINANCE:BTCUSD',
];

export const QUICK_TIMEFRAMES: Timeframe[] = [
  '1m',
  '5m',
  '15m',
  '1h',
  '4h',
  '1D',
];

export const DEFAULT_FAVORITE_TIMEFRAMES: Timeframe[] = [
  '5s',
  '15s',
  '30s',
  '1m',
  '5m',
  '15m',
  '1h',
  '4h',
  '1D',
];

export function getSymbolAvatar(symbol: string): {
  code: string;
  bg: string;
  fg: string;
} {
  const cfg = getAssetConfig(symbol);
  if (cfg.category === 'metal') {
    return cfg.shortName.includes('XAG')
      ? { code: 'AG', bg: '#64748b', fg: '#ffffff' }
      : { code: 'AU', bg: '#d97706', fg: '#ffffff' };
  }
  if (cfg.category === 'crypto') {
    return {
      code: cfg.shortName.slice(0, 2),
      bg: '#f59e0b',
      fg: '#131722',
    };
  }
  if (cfg.category === 'futures' || cfg.category === 'index') {
    return { code: cfg.shortName.slice(0, 2), bg: '#2962ff', fg: '#ffffff' };
  }
  if (cfg.category === 'etf') {
    return { code: cfg.shortName.slice(0, 2), bg: '#6366f1', fg: '#ffffff' };
  }
  return {
    code: cfg.shortName.slice(0, 2),
    bg: '#089981',
    fg: '#ffffff',
  };
}

export const ALL_TIMEFRAMES: Timeframe[] = [
  '1s',
  '5s',
  '10s',
  '15s',
  '30s',
  '45s',
  '1m',
  '3m',
  '5m',
  '15m',
  '30m',
  '45m',
  '1h',
  '2h',
  '3h',
  '4h',
  '1D',
  '1W',
  '1M',
];

export const TIMEFRAME_GROUPS: { label: string; badge?: string; items: Timeframe[] }[] = [
  { label: 'Segundos', badge: 'LIVE', items: ['1s', '5s', '10s', '15s', '30s', '45s'] },
  { label: 'Minutos', items: ['1m', '3m', '5m', '15m', '30m', '45m'] },
  { label: 'Horas', items: ['1h', '2h', '3h', '4h'] },
  { label: 'Dias / Semanas / Meses', items: ['1D', '1W', '1M'] },
];

export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '1s': 1,
  '5s': 5,
  '10s': 10,
  '15s': 15,
  '30s': 30,
  '45s': 45,
  '1m': 60,
  '3m': 180,
  '5m': 300,
  '15m': 900,
  '30m': 1800,
  '45m': 2700,
  '1h': 3600,
  '2h': 7200,
  '3h': 10800,
  '4h': 14400,
  '1D': 86400,
  '1W': 604800,
  '1M': 2592000,
};

export const TIMEFRAME_TO_TV: Record<Timeframe, string> = {
  '1s': '1S',
  '5s': '5S',
  '10s': '10S',
  '15s': '15S',
  '30s': '30S',
  '45s': '45S',
  '1m': '1',
  '3m': '3',
  '5m': '5',
  '15m': '15',
  '30m': '30',
  '45m': '45',
  '1h': '60',
  '2h': '120',
  '3h': '180',
  '4h': '240',
  '1D': 'D',
  '1W': 'W',
  '1M': 'M',
};

export const TIMEFRAME_TO_TWELVEDATA: Record<Timeframe, string> = {
  '1s': '1min',
  '5s': '1min',
  '10s': '1min',
  '15s': '1min',
  '30s': '1min',
  '45s': '1min',
  '1m': '1min',
  '3m': '1min',
  '5m': '5min',
  '15m': '15min',
  '30m': '30min',
  '45m': '45min',
  '1h': '1h',
  '2h': '2h',
  '3h': '1h',
  '4h': '4h',
  '1D': '1day',
  '1W': '1week',
  '1M': '1month',
};

export function isSecondsTimeframe(tf: Timeframe): boolean {
  return tf.endsWith('s');
}

const KNOWN_CURRENCIES = new Set([
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'CHF',
  'AUD',
  'CAD',
  'NZD',
  'BRL',
  'MXN',
  'ZAR',
  'TRY',
  'SGD',
  'HKD',
  'NOK',
  'SEK',
  'XAU',
  'XAG',
  'BTC',
  'ETH',
  'SOL',
  'XRP',
  'BNB',
  'ADA',
  'DOGE',
]);

/**
 * Normalizes user-entered tickers into Twelve Data format:
 * e.g. "GBPJPY" -> "GBP/JPY", "FX:USDBRL" -> "USD/BRL", "BTCUSDT" -> "BTC/USD"
 */
export function normalizeToTwelveDataSymbol(raw: string): string {
  const cleaned = (raw.includes(':') ? raw.split(':')[1] : raw)
    .trim()
    .toUpperCase();
  if (!cleaned) return '';
  if (cleaned.includes('/')) return cleaned;

  if (cleaned.endsWith('USDT') && cleaned.length > 4) {
    return `${cleaned.slice(0, -4)}/USD`;
  }

  if (cleaned.length === 6) {
    const base = cleaned.slice(0, 3);
    const quote = cleaned.slice(3, 6);
    if (KNOWN_CURRENCIES.has(base) && KNOWN_CURRENCIES.has(quote)) {
      return `${base}/${quote}`;
    }
  }

  return cleaned;
}

export function getAssetConfig(symbol: string): AssetConfig {
  const upper = symbol.trim().toUpperCase();
  const normalizedTd = normalizeToTwelveDataSymbol(upper);

  const found = ASSETS.find(
    (a) =>
      a.symbol.toUpperCase() === upper ||
      a.shortName.toUpperCase() === upper ||
      a.twelveDataSymbol.toUpperCase() === normalizedTd ||
      (a.yahooSymbol && a.yahooSymbol.toUpperCase() === upper) ||
      (a.binanceSymbol && a.binanceSymbol.toUpperCase() === upper)
  );
  if (found) return found;

  const [maybeExchange, maybeTicker] = upper.includes(':')
    ? upper.split(':')
    : [upper.endsWith('.SA') ? 'B3' : 'GLOBAL', upper];

  const isSlashPair = normalizedTd.includes('/');
  const isJpy = normalizedTd.endsWith('/JPY');
  const isMetal =
    normalizedTd.startsWith('XAU/') || normalizedTd.startsWith('XAG/');
  const isBinanceExplicit =
    maybeExchange === 'BINANCE' || maybeTicker.endsWith('USDT');
  const isCrypto =
    isBinanceExplicit ||
    normalizedTd.startsWith('BTC/') ||
    normalizedTd.startsWith('ETH/') ||
    normalizedTd.startsWith('SOL/') ||
    normalizedTd.startsWith('XRP/') ||
    normalizedTd.startsWith('BNB/') ||
    normalizedTd.startsWith('DOGE/');
  const isBrl = normalizedTd.endsWith('/BRL') || maybeTicker.endsWith('.SA');

  let category: AssetCategory = 'etf';
  let decimals = 2;
  let pipSize = 0.01;
  let contractSize = 1;
  let unitLabel = 'Ações / Unidades';
  let yahooSymbol: string | undefined;
  let binanceSymbol: string | undefined;

  if (isMetal) {
    category = 'metal';
    decimals = 2;
    pipSize = 0.1;
    contractSize = 100;
    unitLabel = 'Lotes (100 oz)';
    yahooSymbol = normalizedTd.startsWith('XAU/') ? 'GC=F' : 'SI=F';
  } else if (isCrypto) {
    category = 'crypto';
    decimals = maybeTicker.includes('DOGE') || maybeTicker.includes('XRP') ? 4 : 2;
    pipSize = 1;
    contractSize = 1;
    unitLabel = 'Unidades';
    const baseCrypto = maybeTicker.replace('/USD', '').replace('USDT', '').replace('USD', '');
    binanceSymbol = maybeTicker.endsWith('USDT') ? maybeTicker : `${baseCrypto}USDT`;
  } else if (isSlashPair) {
    category = isJpy ? 'forex_jpy' : 'forex';
    decimals = isJpy ? 3 : isBrl ? 4 : 5;
    pipSize = isJpy ? 0.01 : 0.0001;
    contractSize = 100000;
    unitLabel = 'Lotes Padrão (100k)';
    yahooSymbol = `${normalizedTd.replace('/', '')}=X`;
  } else {
    yahooSymbol =
      maybeExchange === 'SAO' || maybeExchange === 'BMFBOVESPA' || maybeExchange === 'B3'
        ? maybeTicker.endsWith('.SA')
          ? maybeTicker
          : `${maybeTicker}.SA`
        : maybeTicker;
  }

  return {
    symbol: upper,
    shortName: maybeTicker.replace('/', '').replace('.SA', ''),
    displayName: normalizedTd,
    exchange: maybeExchange,
    twelveDataSymbol: normalizedTd,
    yahooSymbol,
    binanceSymbol,
    category,
    decimals,
    tickSize: Number((10 ** -decimals).toFixed(decimals)),
    contractSize,
    pipSize,
    unitLabel,
    basePrice: isJpy ? 150.0 : isSlashPair ? (isBrl ? 5.8 : 1.1) : 100.0,
    volatility: isSlashPair ? 0.0007 : 0.0014,
  };
}

export function formatPrice(price: number, decimals: number): string {
  if (!Number.isFinite(price)) return '—';
  return price.toFixed(decimals);
}
