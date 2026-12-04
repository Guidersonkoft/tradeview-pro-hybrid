export type AppMode = 'custom' | 'official';

export type LayoutMode =
  | '1'
  | '2-split'
  | '2-stack'
  | '3-grid'
  | '2x2'
  | '3x2'
  | '4x2';

export type Timeframe =
  | '1s'
  | '5s'
  | '10s'
  | '15s'
  | '30s'
  | '45s'
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '45m'
  | '1h'
  | '2h'
  | '3h'
  | '4h'
  | '1D'
  | '1W'
  | '1M';

export type ChartStyle =
  | 'candles'
  | 'hollow'
  | 'bars'
  | 'heikin_ashi'
  | 'line'
  | 'line_markers'
  | 'stepline'
  | 'area'
  | 'hlc_area'
  | 'baseline'
  | 'columns';

export type PriceScaleModeKey = 'normal' | 'percentage' | 'logarithmic';

export type RangePreset =
  | '1D'
  | '5D'
  | '1M'
  | '3M'
  | '6M'
  | 'YTD'
  | '1Y'
  | '5Y'
  | 'ALL';

export type AssetCategory =
  | 'metal'
  | 'index'
  | 'futures'
  | 'forex'
  | 'forex_jpy'
  | 'crypto'
  | 'etf';

export interface AssetConfig {
  symbol: string;
  shortName: string;
  displayName: string;
  exchange: string;
  twelveDataSymbol: string;
  yahooSymbol?: string;
  binanceSymbol?: string;
  category: AssetCategory;
  decimals: number;
  tickSize: number;
  contractSize: number;
  pipSize: number;
  unitLabel: string;
  basePrice: number;
  volatility: number;
}

export interface Candle {
  time: number; // UTC Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export type DataSourceStatus = 'live_ws' | 'live_rest' | 'demo';

export interface PanelConfig {
  id: string;
  label: string;
  symbol: string;
  timeframe: Timeframe;
}

export interface OverlaySettings {
  sessions: boolean;
  crt: boolean;
  fvg: boolean;
  pdhl: boolean;
  volume: boolean;
  ema9: boolean;
  ema20: boolean;
  ema50: boolean;
  ema200: boolean;
  sma20: boolean;
  sma50: boolean;
  sma200: boolean;
  bollinger: boolean;
  vwap: boolean;
  supertrend: boolean;
  ichimoku: boolean;
  psar: boolean;
  donchian: boolean;
  keltner: boolean;
  pivots: boolean;
  rsi: boolean;
  macd: boolean;
  stoch: boolean;
  atr: boolean;
}

export interface IndicatorParams {
  ema9Period: number;
  ema20Period: number;
  ema50Period: number;
  ema200Period: number;
  sma20Period: number;
  sma50Period: number;
  sma200Period: number;
  bbPeriod: number;
  bbMult: number;
  rsiPeriod: number;
  stochPeriod: number;
  atrPeriod: number;
  donchianPeriod: number;
  keltnerPeriod: number;
  colors?: Partial<Record<keyof OverlaySettings, string>>;
}

export interface ChartAppearanceSettings {
  presetId?: string;
  showGrid: boolean;
  showSymbolWatermark: boolean;
  showBuySellButtons: boolean;
  showCountdown: boolean;
  bgType: 'solid' | 'gradient';
  backgroundColor: string;
  bgGradientEnd: string;
  upColor: string;
  downColor: string;
  drawBorder: boolean;
  borderUpColor: string;
  borderDownColor: string;
  drawWick: boolean;
  wickUpColor: string;
  wickDownColor: string;
  gridColor: string;
  scaleTextColor: string;
  crosshairColor: string;
}

export type DrawingLineStyle = 'solid' | 'dashed' | 'dotted';

export type DrawingTool =
  | 'crosshair'
  | 'trendline'
  | 'ray'
  | 'infoline'
  | 'extline'
  | 'trendangle'
  | 'hline'
  | 'hray'
  | 'vline'
  | 'crossline'
  | 'arrow'
  | 'channel'
  | 'regtrend'
  | 'flatchannel'
  | 'disjointchannel'
  | 'pitchfork'
  | 'schiff'
  | 'modschiff'
  | 'insidepitchfork'
  | 'fib'
  | 'fibext'
  | 'fibchannel'
  | 'fibtime'
  | 'fibfan'
  | 'fibcircles'
  | 'fibarcs'
  | 'gannbox'
  | 'gannsquare'
  | 'gannfan'
  | 'rect'
  | 'rotatedrect'
  | 'ellipse'
  | 'triangle'
  | 'arc'
  | 'path'
  | 'brush'
  | 'highlighter'
  | 'xabcd'
  | 'headshoulders'
  | 'elliottimpulse'
  | 'elliottabc'
  | 'text'
  | 'callout'
  | 'pricelabel'
  | 'arrowup'
  | 'arrowdown'
  | 'long'
  | 'short'
  | 'pricerange'
  | 'daterange'
  | 'datepricerange'
  | 'measure';

export interface HLineDrawing {
  id: string;
  kind: 'hline';
  price: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface HRayDrawing {
  id: string;
  kind: 'hray';
  startTime: number;
  startLogical?: number;
  price: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface VLineDrawing {
  id: string;
  kind: 'vline';
  time: number;
  logical?: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface CrossLineDrawing {
  id: string;
  kind: 'crossline';
  time: number;
  logical?: number;
  price: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface TrendlineDrawing {
  id: string;
  kind:
    | 'trendline'
    | 'ray'
    | 'infoline'
    | 'extline'
    | 'trendangle'
    | 'arrow';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  startPrice: number;
  endPrice: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
  extendLeft?: boolean;
  extendRight?: boolean;
}

export interface ChannelDrawing {
  id: string;
  kind: 'channel';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  startPrice: number;
  endPrice: number;
  offsetPrice: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
  extendLeft?: boolean;
  extendRight?: boolean;
  fillOpacity?: number;
}

export interface RegTrendDrawing {
  id: string;
  kind: 'regtrend';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  startPrice: number;
  endPrice: number;
  stdDev: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
  fillOpacity?: number;
}

export interface FlatChannelDrawing {
  id: string;
  kind: 'flatchannel';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  startPrice: number;
  endPrice: number;
  flatPrice: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
  fillOpacity?: number;
}

export interface DisjointChannelDrawing {
  id: string;
  kind: 'disjointchannel';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  startPrice: number;
  endPrice: number;
  offsetPrice: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
  fillOpacity?: number;
}

export interface PitchforkDrawing {
  id: string;
  kind: 'pitchfork' | 'schiff' | 'modschiff' | 'insidepitchfork';
  p0Time: number;
  p0Logical?: number;
  p0Price: number;
  p1Time: number;
  p1Logical?: number;
  p1Price: number;
  p2Time: number;
  p2Logical?: number;
  p2Price: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface AnchorVertex {
  time: number;
  logical?: number;
  price: number;
}

export interface FibDrawing {
  id: string;
  kind:
    | 'fib'
    | 'fibtime'
    | 'fibfan'
    | 'fibcircles'
    | 'fibarcs'
    | 'gannbox'
    | 'gannsquare'
    | 'gannfan'
    | 'ellipse'
    | 'pricerange'
    | 'daterange'
    | 'datepricerange';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  startPrice: number;
  endPrice: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
  extendLeft?: boolean;
  extendRight?: boolean;
  fillOpacity?: number;
  fibHiddenLevels?: number[];
  fibReversed?: boolean;
}

export interface MultiPointDrawing {
  id: string;
  kind:
    | 'fibext'
    | 'fibchannel'
    | 'rotatedrect'
    | 'triangle'
    | 'arc'
    | 'path'
    | 'xabcd'
    | 'headshoulders'
    | 'elliottimpulse'
    | 'elliottabc';
  points: AnchorVertex[];
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
  extendLeft?: boolean;
  extendRight?: boolean;
  fillOpacity?: number;
  fibHiddenLevels?: number[];
  fibReversed?: boolean;
}

export interface FreehandDrawing {
  id: string;
  kind: 'brush' | 'highlighter';
  points: AnchorVertex[];
  color?: string;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface CalloutDrawing {
  id: string;
  kind: 'callout';
  anchorTime: number;
  anchorLogical?: number;
  anchorPrice: number;
  boxTime: number;
  boxLogical?: number;
  boxPrice: number;
  text: string;
  color?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface MarkerDrawing {
  id: string;
  kind: 'pricelabel' | 'arrowup' | 'arrowdown';
  time: number;
  logical?: number;
  price: number;
  color?: string;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface RectDrawing {
  id: string;
  kind: 'rect';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  topPrice: number;
  bottomPrice: number;
  color?: string;
  lineStyle?: DrawingLineStyle;
  lineWidth?: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
  fillOpacity?: number;
}

export interface PositionDrawing {
  id: string;
  kind: 'long' | 'short';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  label?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface MeasureDrawing {
  id: string;
  kind: 'measure';
  startTime: number;
  endTime: number;
  startLogical?: number;
  endLogical?: number;
  startPrice: number;
  endPrice: number;
  locked?: boolean;
  hidden?: boolean;
}

export interface TextDrawing {
  id: string;
  kind: 'text';
  time: number;
  logical?: number;
  price: number;
  text: string;
  color?: string;
  locked?: boolean;
  hidden?: boolean;
}

export type ChartDrawing =
  | HLineDrawing
  | HRayDrawing
  | VLineDrawing
  | CrossLineDrawing
  | TrendlineDrawing
  | ChannelDrawing
  | RegTrendDrawing
  | FlatChannelDrawing
  | DisjointChannelDrawing
  | PitchforkDrawing
  | FibDrawing
  | MultiPointDrawing
  | FreehandDrawing
  | CalloutDrawing
  | MarkerDrawing
  | RectDrawing
  | PositionDrawing
  | MeasureDrawing
  | TextDrawing;

export type SessionId = 'asia' | 'london' | 'newyork';

export interface SessionStatus {
  id: SessionId;
  name: string;
  shortLabel: string;
  active: boolean;
  utcWindow: string;
  brtWindow: string;
}

export interface MarketSessionsSnapshot {
  isAsiaActive: boolean;
  sessions: SessionStatus[];
  utcTime: string;
  brtTime: string;
}

export interface SessionZone {
  id: SessionId;
  label: string;
  startTime: number;
  endTime: number;
  color: string;
  borderColor: string;
}

export interface CRTRange {
  high: number;
  low: number;
  mid: number;
  open: number;
  close: number;
  startTime: number;
  endTime: number;
  bias: 'bullish' | 'bearish';
}

export interface FVGZone {
  id: string;
  type: 'bullish' | 'bearish';
  isInverted: boolean;
  startTime: number;
  invertedAt?: number;
  endTime?: number;
  top: number;
  bottom: number;
}

export interface RiskSetupSync {
  symbol: string;
  side: 'long' | 'short';
  entry: number;
  stopLoss: number;
  takeProfit: number;
  timestamp: number;
}

export interface TickerSnapshot {
  symbol: string;
  price: number;
  openPrice: number;
  highPrice: number;
  lowPrice: number;
  changePercent: number;
  volume?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  marketState?: string;
  perf?: Record<string, number>;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  condition: 'above' | 'below';
  price: number;
  message: string;
  active: boolean;
  triggered: boolean;
  triggeredAt?: number;
  createdAt: number;
}

export interface TwelveDataSearchResult {
  symbol: string;
  instrument_name: string;
  exchange: string;
  instrument_type: string;
  country?: string;
  yahooSymbol?: string;
}

export interface PaperPosition {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  entryPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  openedAt: number;
}

export interface PaperPendingOrder {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  type: 'limit' | 'stop';
  qty: number;
  triggerPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  createdAt: number;
}

export interface WatchlistGroup {
  id: string;
  name: string;
  symbols: string[];
}

export interface PaperClosedTrade {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  openedAt: number;
  closedAt: number;
}

export interface MultiChartSyncOptions {
  symbol: boolean;
  crosshair: boolean;
  interval: boolean;
}

export type SidebarTab =
  | 'watchlist'
  | 'alerts'
  | 'risk'
  | 'objects'
  | 'calendar';

export type BottomTab = 'screener' | 'journal' | 'trading';
