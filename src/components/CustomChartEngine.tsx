import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ColorType,
  CrosshairMode,
  IChartApi,
  IPriceLine,
  ISeriesApi,
  LineStyle,
  PriceScaleMode,
  SeriesType,
  Time,
  UTCTimestamp,
  createChart,
} from 'lightweight-charts';
import {
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Settings,
  StepForward,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_TIMEFRAMES,
  ASSETS,
  TIMEFRAME_SECONDS,
  formatPrice,
  getAssetConfig,
  getSymbolAvatar,
  isSecondsTimeframe,
} from '../data/assets';
import { marketDataService } from '../services/twelveDataService';
import {
  CRTRange,
  Candle,
  ChartAppearanceSettings,
  ChartDrawing,
  ChartStyle,
  DataSourceStatus,
  DrawingLineStyle,
  DrawingTool,
  OverlaySettings,
  PanelConfig,
  PaperPosition,
  PriceAlert,
  PriceScaleModeKey,
  RangePreset,
  RiskSetupSync,
  Timeframe,
} from '../types/market';
import { hexToRgba, isLightHexColor } from '../utils/appearancePresets';
import { HybridOverlayPrimitive } from '../utils/chartPrimitives';
import {
  calculatePaperPnl,
  hitTestDrawings,
  translateDrawingByDelta,
} from '../utils/drawingGeometry';
import { calculateAutoTakeProfit } from '../utils/riskMath';
import {
  computeCRTRange,
  computeSessionZones,
  detectFVGAndIFVG,
} from '../utils/smcIndicators';
import {
  computeBollingerBands,
  computeEMA,
  computeMACD,
  computePreviousDayHighLow,
  computeRSI,
  computeSupertrend,
  computeVWAP,
  toHeikinAshi,
} from '../utils/technicalIndicators';
import { ChartContextMenu } from './ChartContextMenu';

export interface CustomChartEngineHandle {
  applyRangePreset: (preset: RangePreset) => void;
  takeScreenshot: () => void;
  startReplay: () => void;
  stopReplay: () => void;
  resetView: () => void;
  zoomIn: () => void;
  syncExternalCrosshair: (timeSec: number | null) => void;
}

interface CustomChartEngineProps {
  panel: PanelConfig;
  isActive: boolean;
  showMultiPaneControls: boolean;
  apiKey: string;
  chartStyle: ChartStyle;
  priceScaleMode: PriceScaleModeKey;
  autoScale: boolean;
  appearance: ChartAppearanceSettings;
  activeTool: DrawingTool;
  magnetEnabled: boolean;
  stayInDrawingMode: boolean;
  drawingsLocked: boolean;
  drawingsVisible: boolean;
  overlays: OverlaySettings;
  drawings: ChartDrawing[];
  alerts: PriceAlert[];
  compareSymbols: string[];
  paperPositions: PaperPosition[];
  orderQty: number;
  onFocus: () => void;
  onSymbolChange: (symbol: string) => void;
  onTimeframeChange: (tf: Timeframe) => void;
  onAddDrawing: (drawing: ChartDrawing) => void;
  onUpdateDrawing: (drawing: ChartDrawing) => void;
  onRemoveDrawing: (drawingId: string) => void;
  onClearDrawings: () => void;
  onToggleDrawingsVisible: () => void;
  onSelectTool: (tool: DrawingTool) => void;
  onToggleOverlay: (key: keyof OverlaySettings) => void;
  onRemoveCompareSymbol: (symbol: string) => void;
  onCreateAlertAtPrice: (symbol: string, price: number) => void;
  onPlacePaperOrder: (
    symbol: string,
    side: 'buy' | 'sell',
    qty: number,
    price: number
  ) => void;
  onOpenSettings: () => void;
  onCrosshairTimeChange: (panelId: string, timeSec: number | null) => void;
  onReplayStateChange: (active: boolean) => void;
  onSyncRiskSetup: (setup: RiskSetupSync) => void;
  onPriceUpdate: (
    symbol: string,
    price: number,
    openPrice: number,
    highPrice: number,
    lowPrice: number
  ) => void;
}

interface AnchorPoint {
  time: number;
  logical: number;
  price: number;
}

interface PendingAnchor {
  tool: DrawingTool;
  p1: AnchorPoint;
  p2?: AnchorPoint;
}

const THREE_POINT_TOOLS = new Set<DrawingTool>([
  'channel',
  'flatchannel',
  'disjointchannel',
  'pitchfork',
  'schiff',
  'modschiff',
  'insidepitchfork',
]);

function computeLinearRegressionForRange(
  candles: Candle[],
  t1: number,
  t2: number,
  fallbackStart: number,
  fallbackEnd: number,
  minStd: number
): { startPrice: number; endPrice: number; stdDev: number } {
  const minT = Math.min(t1, t2);
  const maxT = Math.max(t1, t2);
  const subset = candles.filter((c) => c.time >= minT && c.time <= maxT);
  if (subset.length < 3) {
    return {
      startPrice: fallbackStart,
      endPrice: fallbackEnd,
      stdDev: Math.max(minStd, Math.abs(fallbackEnd - fallbackStart) * 0.15),
    };
  }
  const n = subset.length;
  const meanX = (n - 1) / 2;
  let sumY = 0;
  for (let i = 0; i < n; i++) sumY += subset[i].close;
  const meanY = sumY / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    num += dx * (subset[i].close - meanY);
    den += dx * dx;
  }
  const slope = den > 0 ? num / den : 0;
  const intercept = meanY - slope * meanX;

  let sqErr = 0;
  for (let i = 0; i < n; i++) {
    const fit = intercept + slope * i;
    const diff = subset[i].close - fit;
    sqErr += diff * diff;
  }
  const stdDev = Math.max(minStd, Math.sqrt(sqErr / n));
  const fitFirst = intercept;
  const fitLast = intercept + slope * (n - 1);
  return t1 <= t2
    ? { startPrice: fitFirst, endPrice: fitLast, stdDev }
    : { startPrice: fitLast, endPrice: fitFirst, stdDev };
}

interface PendingTextInput {
  x: number;
  y: number;
  time: number;
  logical: number;
  price: number;
}

interface ContextMenuState {
  x: number;
  y: number;
  price: number;
}

type ReplayPhase = 'off' | 'selecting' | 'paused' | 'playing';

const COMPARE_COLORS = ['#f59e0b', '#ec4899', '#06b6d4'];
const STYLE_COLORS = [
  '#2962ff',
  '#131722',
  '#089981',
  '#f23645',
  '#f59e0b',
  '#a855f7',
  '#d1d4dc',
];

function toChartCandle(c: Candle) {
  return {
    time: c.time as UTCTimestamp,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  };
}

function toLinePoint(c: Candle) {
  return { time: c.time as UTCTimestamp, value: c.close };
}

function formatCountdown(stepSeconds: number): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const rem = stepSeconds - (nowSec % stepSeconds);
  const hrs = Math.floor(rem / 3600);
  const mins = Math.floor((rem % 3600) / 60);
  const secs = rem % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
      2,
      '0'
    )}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const CustomChartEngine = forwardRef<
  CustomChartEngineHandle,
  CustomChartEngineProps
>(function CustomChartEngine(
  {
    panel,
    isActive,
    showMultiPaneControls,
    apiKey,
    chartStyle,
    priceScaleMode,
    autoScale,
    appearance,
    activeTool,
    magnetEnabled,
    stayInDrawingMode,
    drawingsLocked,
    drawingsVisible,
    overlays,
    drawings,
    alerts,
    compareSymbols,
    paperPositions,
    orderQty,
    onFocus,
    onSymbolChange,
    onTimeframeChange,
    onAddDrawing,
    onUpdateDrawing,
    onRemoveDrawing,
    onClearDrawings,
    onToggleDrawingsVisible,
    onSelectTool,
    onToggleOverlay,
    onRemoveCompareSymbol,
    onCreateAlertAtPrice,
    onPlacePaperOrder,
    onOpenSettings,
    onCrosshairTimeChange,
    onReplayStateChange,
    onSyncRiskSetup,
    onPriceUpdate,
  },
  ref
) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const rsiContainerRef = useRef<HTMLDivElement>(null);
  const macdContainerRef = useRef<HTMLDivElement>(null);

  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const ema20SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ema50SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ema200SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbUpperRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbMiddleRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbLowerRef = useRef<ISeriesApi<'Line'> | null>(null);
  const vwapSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const supertrendSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const compareSeriesMapRef = useRef<Map<string, ISeriesApi<'Line'>>>(
    new Map()
  );

  const rsiChartRef = useRef<IChartApi | null>(null);
  const rsiSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);

  const macdChartRef = useRef<IChartApi | null>(null);
  const macdLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdSignalRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdHistRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  const primitiveRef = useRef<HybridOverlayPrimitive | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const externalSyncLockRef = useRef<boolean>(false);

  const [fullCandles, setFullCandles] = useState<Candle[]>([]);
  const [h4Candles, setH4Candles] = useState<Candle[]>([]);
  const [hoverCandle, setHoverCandle] = useState<Candle | null>(null);
  const [, setFeedStatus] = useState<DataSourceStatus>(
    apiKey ? 'live_ws' : 'demo'
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [countdown, setCountdown] = useState<string>(() =>
    formatCountdown(TIMEFRAME_SECONDS[panel.timeframe])
  );
  const [previewDrawing, setPreviewDrawing] = useState<ChartDrawing | null>(
    null
  );
  const [pendingAnchor, setPendingAnchor] = useState<PendingAnchor | null>(null);
  const [pendingText, setPendingText] = useState<PendingTextInput | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(
    null
  );
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [livePriceY, setLivePriceY] = useState<number | null>(null);

  // Bar Replay State
  const [replayPhase, setReplayPhase] = useState<ReplayPhase>('off');
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [replaySpeed, setReplaySpeed] = useState<number>(1);

  // Drag state for moving selected drawing
  const dragStateRef = useRef<{
    drawing: ChartDrawing;
    startPrice: number;
    startTime: number;
    startLogical: number;
  } | null>(null);

  const asset = useMemo(() => getAssetConfig(panel.symbol), [panel.symbol]);

  const displayedCandles = useMemo(() => {
    if (
      (replayPhase === 'paused' || replayPhase === 'playing') &&
      fullCandles.length > 0
    ) {
      return fullCandles.slice(
        0,
        Math.max(2, Math.min(fullCandles.length, replayIndex + 1))
      );
    }
    return fullCandles;
  }, [fullCandles, replayPhase, replayIndex]);

  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const magnetRef = useRef(magnetEnabled);
  magnetRef.current = magnetEnabled;
  const stayRef = useRef(stayInDrawingMode);
  stayRef.current = stayInDrawingMode;
  const lockedRef = useRef(drawingsLocked);
  lockedRef.current = drawingsLocked;
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;
  const pendingAnchorRef = useRef(pendingAnchor);
  pendingAnchorRef.current = pendingAnchor;
  const candlesRef = useRef(displayedCandles);
  candlesRef.current = displayedCandles;
  const fullCandlesRef = useRef(fullCandles);
  fullCandlesRef.current = fullCandles;
  const replayPhaseRef = useRef(replayPhase);
  replayPhaseRef.current = replayPhase;
  const chartStyleRef = useRef(chartStyle);
  chartStyleRef.current = chartStyle;
  const assetRef = useRef(asset);
  assetRef.current = asset;
  const appearanceRef = useRef(appearance);
  appearanceRef.current = appearance;
  const timeframeRef = useRef(panel.timeframe);
  timeframeRef.current = panel.timeframe;
  const panelIdRef = useRef(panel.id);
  panelIdRef.current = panel.id;
  const onAddDrawingRef = useRef(onAddDrawing);
  onAddDrawingRef.current = onAddDrawing;
  const onUpdateDrawingRef = useRef(onUpdateDrawing);
  onUpdateDrawingRef.current = onUpdateDrawing;
  const onSelectToolRef = useRef(onSelectTool);
  onSelectToolRef.current = onSelectTool;
  const onSyncRiskSetupRef = useRef(onSyncRiskSetup);
  onSyncRiskSetupRef.current = onSyncRiskSetup;
  const onFocusRef = useRef(onFocus);
  onFocusRef.current = onFocus;
  const onReplayStateRef = useRef(onReplayStateChange);
  onReplayStateRef.current = onReplayStateChange;
  const onCrosshairTimeRef = useRef(onCrosshairTimeChange);
  onCrosshairTimeRef.current = onCrosshairTimeChange;

  const syncLivePriceCoordinate = useCallback(() => {
    const series = mainSeriesRef.current;
    const container = chartContainerRef.current;
    const list = candlesRef.current;
    const last = list[list.length - 1];
    if (!series || !container || !last) {
      setLivePriceY(null);
      return;
    }
    const rawY = series.priceToCoordinate(last.close);
    if (rawY === null || !Number.isFinite(rawY)) {
      setLivePriceY(null);
      return;
    }
    const maxH = Math.max(40, container.clientHeight - 38);
    if (rawY < 18 || rawY > maxH) {
      setLivePriceY(null);
      return;
    }
    setLivePriceY(Math.round(rawY));
  }, []);

  const syncLivePriceCoordRef = useRef(syncLivePriceCoordinate);
  syncLivePriceCoordRef.current = syncLivePriceCoordinate;

  useEffect(() => {
    setCountdown(formatCountdown(TIMEFRAME_SECONDS[panel.timeframe]));
    syncLivePriceCoordRef.current();
    const id = window.setInterval(() => {
      setCountdown(formatCountdown(TIMEFRAME_SECONDS[panel.timeframe]));
      syncLivePriceCoordRef.current();
    }, 1000);
    return () => window.clearInterval(id);
  }, [panel.timeframe]);

  useEffect(() => {
    setPendingAnchor(null);
    setPreviewDrawing(null);
    setPendingText(null);
  }, [activeTool, panel.symbol, panel.timeframe]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isInput) return;

      if (e.key === 'Escape') {
        setPendingAnchor(null);
        setPreviewDrawing(null);
        setPendingText(null);
        setSelectedDrawingId(null);
        setContextMenu(null);
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedDrawingId &&
        isActive &&
        !drawingsLocked
      ) {
        e.preventDefault();
        onRemoveDrawing(selectedDrawingId);
        setSelectedDrawingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDrawingId, isActive, drawingsLocked, onRemoveDrawing]);

  useEffect(() => {
    setReplayPhase('off');
    onReplayStateRef.current(false);
  }, [panel.symbol, panel.timeframe]);

  const populateMainSeriesData = useCallback(
    (
      series: ISeriesApi<SeriesType>,
      style: ChartStyle,
      rawCandles: Candle[]
    ) => {
      if (rawCandles.length === 0) return;
      if (style === 'line' || style === 'area') {
        series.setData(rawCandles.map(toLinePoint));
      } else if (style === 'heikin_ashi') {
        series.setData(toHeikinAshi(rawCandles).map(toChartCandle));
      } else {
        series.setData(rawCandles.map(toChartCandle));
      }
    },
    []
  );

  useImperativeHandle(
    ref,
    () => ({
      applyRangePreset: (preset: RangePreset) => {
        const chart = chartRef.current;
        const list = candlesRef.current;
        if (!chart || list.length === 0) return;
        if (preset === 'ALL') {
          chart.timeScale().fitContent();
          return;
        }
        const barsByPreset: Record<Exclude<RangePreset, 'ALL'>, number> = {
          '1D': 40,
          '5D': 85,
          '1M': 140,
          '3M': 200,
          '6M': 250,
          YTD: 270,
          '1Y': 295,
          '5Y': 300,
        };
        const count = barsByPreset[preset];
        const total = list.length;
        chart.timeScale().setVisibleLogicalRange({
          from: Math.max(0, total - count),
          to: total + 6,
        });
      },
      takeScreenshot: () => {
        const chart = chartRef.current;
        if (!chart) return;
        const canvas = chart.takeScreenshot();
        const link = document.createElement('a');
        link.download = `TradeView_${assetRef.current.shortName}_${timeframeRef.current}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      },
      startReplay: () => {
        setReplayPhase('selecting');
        onReplayStateRef.current(true);
      },
      stopReplay: () => {
        setReplayPhase('off');
        onReplayStateRef.current(false);
      },
      resetView: () => {
        const chart = chartRef.current;
        if (!chart) return;
        chart.priceScale('right').applyOptions({ autoScale: true });
        chart.timeScale().fitContent();
      },
      zoomIn: () => {
        const chart = chartRef.current;
        if (!chart) return;
        const range = chart.timeScale().getVisibleLogicalRange();
        if (!range) return;
        const span = range.to - range.from;
        if (span <= 8) return;
        const nextFrom = range.from + span * 0.3;
        chart.timeScale().setVisibleLogicalRange({
          from: nextFrom,
          to: range.to,
        });
      },
      syncExternalCrosshair: (timeSec: number | null) => {
        const chart = chartRef.current;
        const series = mainSeriesRef.current;
        const list = candlesRef.current;
        if (!chart || !series || list.length === 0) return;

        externalSyncLockRef.current = true;
        try {
          if (timeSec === null) {
            chart.clearCrosshairPosition();
          } else {
            let closest = list[0];
            let bestDist = Math.abs(list[0].time - timeSec);
            for (let i = 1; i < list.length; i++) {
              const d = Math.abs(list[i].time - timeSec);
              if (d < bestDist) {
                bestDist = d;
                closest = list[i];
              }
            }
            chart.setCrosshairPosition(
              closest.close,
              closest.time as UTCTimestamp,
              series
            );
          }
        } catch {
          // ignore out-of-range sync
        } finally {
          externalSyncLockRef.current = false;
        }
      },
    }),
    []
  );

  // Bar Replay auto-advance loop
  useEffect(() => {
    if (replayPhase !== 'playing') return;
    const ms = Math.max(100, Math.round(900 / replaySpeed));
    const timer = window.setInterval(() => {
      setReplayIndex((idx) => {
        const maxIdx = fullCandlesRef.current.length - 1;
        if (idx >= maxIdx) {
          setReplayPhase('paused');
          return maxIdx;
        }
        return idx + 1;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [replayPhase, replaySpeed]);

  // 1. Initialize main chart + interactions + ResizeObserver
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const app = appearanceRef.current;
    const isLight = isLightHexColor(app.backgroundColor);
    const scaleBorder = isLight ? '#cbd5e1' : '#2a2e39';
    const gridRgba = hexToRgba(app.gridColor, isLight ? 0.55 : 0.38);

    const chart = createChart(container, {
      layout: {
        attributionLogo: false,
        background:
          app.bgType === 'gradient'
            ? {
                type: ColorType.VerticalGradient,
                topColor: app.backgroundColor,
                bottomColor: app.bgGradientEnd,
              }
            : {
                type: ColorType.Solid,
                color: app.backgroundColor,
              },
        textColor: app.scaleTextColor,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif',
        fontSize: 11,
      },
      grid: {
        vertLines: {
          color: gridRgba,
          style: LineStyle.Solid,
          visible: app.showGrid,
        },
        horzLines: {
          color: gridRgba,
          style: LineStyle.Solid,
          visible: app.showGrid,
        },
      },
      watermark: {
        visible: app.showSymbolWatermark,
        text: `${assetRef.current.shortName} · ${timeframeRef.current}`,
        fontSize: 42,
        color: isLight ? 'rgba(19, 23, 34, 0.06)' : 'rgba(120, 123, 134, 0.08)',
        horzAlign: 'center',
        vertAlign: 'center',
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: app.crosshairColor,
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#2962ff',
        },
        horzLine: {
          color: app.crosshairColor,
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#2962ff',
        },
      },
      rightPriceScale: {
        borderColor: scaleBorder,
        scaleMargins: { top: 0.1, bottom: 0.14 },
      },
      timeScale: {
        borderColor: scaleBorder,
        timeVisible: true,
        secondsVisible: isSecondsTimeframe(timeframeRef.current),
        rightOffset: 10,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.84, bottom: 0 },
    });

    const ema20Series = chart.addLineSeries({
      color: '#2962ff',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const ema50Series = chart.addLineSeries({
      color: '#f59e0b',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const ema200Series = chart.addLineSeries({
      color: '#e11d48',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const bbUpper = chart.addLineSeries({
      color: 'rgba(6, 182, 212, 0.75)',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const bbMiddle = chart.addLineSeries({
      color: 'rgba(6, 182, 212, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const bbLower = chart.addLineSeries({
      color: 'rgba(6, 182, 212, 0.75)',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const vwapSeries = chart.addLineSeries({
      color: '#ec4899',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const supertrendSeries = chart.addLineSeries({
      color: '#22c55e',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const primitive = new HybridOverlayPrimitive();

    chartRef.current = chart;
    volumeSeriesRef.current = volumeSeries;
    ema20SeriesRef.current = ema20Series;
    ema50SeriesRef.current = ema50Series;
    ema200SeriesRef.current = ema200Series;
    bbUpperRef.current = bbUpper;
    bbMiddleRef.current = bbMiddle;
    bbLowerRef.current = bbLower;
    vwapSeriesRef.current = vwapSeries;
    supertrendSeriesRef.current = supertrendSeries;
    primitiveRef.current = primitive;

    const resolveTimeAndLogical = (
      paramTime: Time | undefined,
      pointX: number
    ): { time: number; logical: number } => {
      const timeScale = chart.timeScale();
      const logicalCoord = timeScale.coordinateToLogical(pointX);
      const list = candlesRef.current;
      const last = list[list.length - 1];
      const step = TIMEFRAME_SECONDS[timeframeRef.current];

      if (typeof paramTime === 'number') {
        return {
          time: paramTime,
          logical:
            logicalCoord !== null ? Number(logicalCoord) : list.length - 1,
        };
      }

      if (last && logicalCoord !== null) {
        const idx = Math.round(Number(logicalCoord));
        if (idx >= 0 && idx < list.length) {
          return { time: list[idx].time, logical: Number(logicalCoord) };
        }
        const diffBars = idx - (list.length - 1);
        return {
          time: last.time + diffBars * step,
          logical: Number(logicalCoord),
        };
      }

      return {
        time: last ? last.time : Math.floor(Date.now() / 1000),
        logical: list.length - 1,
      };
    };

    const snapPriceWithMagnet = (
      rawPrice: number,
      paramTime: Time | undefined
    ): number => {
      if (!magnetRef.current || typeof paramTime !== 'number') return rawPrice;
      const c = candlesRef.current.find((bar) => bar.time === paramTime);
      if (!c) return rawPrice;
      const candidates = [c.open, c.high, c.low, c.close];
      let best = rawPrice;
      let bestDist = Infinity;
      for (const p of candidates) {
        const d = Math.abs(p - rawPrice);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      return best;
    };

    const commitToolFinish = () => {
      if (!stayRef.current) {
        onSelectToolRef.current('crosshair');
      }
    };

    const handleCrosshairMove = (
      param: Parameters<Parameters<IChartApi['subscribeCrosshairMove']>[0]>[0]
    ) => {
      const mSeries = mainSeriesRef.current;
      if (!mSeries) return;

      if (!externalSyncLockRef.current) {
        if (typeof param.time === 'number') {
          onCrosshairTimeRef.current(panelIdRef.current, param.time);
        } else if (!param.point) {
          onCrosshairTimeRef.current(panelIdRef.current, null);
        }
      }

      const raw = param.seriesData.get(mSeries) as
        | {
            time: number;
            open?: number;
            high?: number;
            low?: number;
            close?: number;
            value?: number;
          }
        | undefined;
      if (raw) {
        if (typeof raw.open === 'number') {
          setHoverCandle({
            time: Number(raw.time),
            open: raw.open,
            high: raw.high ?? raw.open,
            low: raw.low ?? raw.open,
            close: raw.close ?? raw.open,
          });
        } else if (typeof raw.value === 'number') {
          const found = candlesRef.current.find(
            (bar) => bar.time === Number(raw.time)
          );
          if (found) setHoverCandle(found);
        }
      } else {
        setHoverCandle(null);
      }

      const anchor = pendingAnchorRef.current;
      if (!anchor || !param.point) return;
      const rawHoveredPrice = mSeries.coordinateToPrice(param.point.y);
      if (rawHoveredPrice === null) return;

      const hoveredPrice = snapPriceWithMagnet(rawHoveredPrice, param.time);
      const { time, logical } = resolveTimeAndLogical(
        param.time,
        param.point.x
      );
      const currentAsset = assetRef.current;
      const roundPrice = (v: number) => Number(v.toFixed(currentAsset.decimals));
      const curPrice = roundPrice(hoveredPrice);

      const buildPreviewFromAnchor = (): ChartDrawing | null => {
        const { p1, p2, tool } = anchor;

        if (THREE_POINT_TOOLS.has(tool)) {
          if (!p2) {
            return {
              id: 'preview-3pt-base',
              kind: 'trendline',
              startTime: p1.time,
              endTime: time,
              startLogical: p1.logical,
              endLogical: logical,
              startPrice: p1.price,
              endPrice: curPrice,
              lineStyle: 'dashed',
            };
          }
          if (tool === 'channel') {
            const spanL = p2.logical - p1.logical;
            const ratio =
              Math.abs(spanL) > 0.001
                ? (logical - p1.logical) / spanL
                : Math.abs(p2.time - p1.time) > 0
                  ? (time - p1.time) / (p2.time - p1.time)
                  : 0;
            const baseAtCursor = p1.price + (p2.price - p1.price) * ratio;
            return {
              id: 'preview-channel',
              kind: 'channel',
              startTime: p1.time,
              endTime: p2.time,
              startLogical: p1.logical,
              endLogical: p2.logical,
              startPrice: p1.price,
              endPrice: p2.price,
              offsetPrice: roundPrice(curPrice - baseAtCursor),
            };
          }
          if (tool === 'flatchannel') {
            return {
              id: 'preview-flatchannel',
              kind: 'flatchannel',
              startTime: p1.time,
              endTime: p2.time,
              startLogical: p1.logical,
              endLogical: p2.logical,
              startPrice: p1.price,
              endPrice: p2.price,
              flatPrice: curPrice,
            };
          }
          if (tool === 'disjointchannel') {
            const spanL = p2.logical - p1.logical;
            const ratio =
              Math.abs(spanL) > 0.001
                ? (logical - p1.logical) / spanL
                : Math.abs(p2.time - p1.time) > 0
                  ? (time - p1.time) / (p2.time - p1.time)
                  : 0;
            const offsetPrice = roundPrice(
              curPrice - p1.price + (p2.price - p1.price) * ratio
            );
            return {
              id: 'preview-disjoint',
              kind: 'disjointchannel',
              startTime: p1.time,
              endTime: p2.time,
              startLogical: p1.logical,
              endLogical: p2.logical,
              startPrice: p1.price,
              endPrice: p2.price,
              offsetPrice,
            };
          }
          if (
            tool === 'pitchfork' ||
            tool === 'schiff' ||
            tool === 'modschiff' ||
            tool === 'insidepitchfork'
          ) {
            return {
              id: `preview-${tool}`,
              kind: tool,
              p0Time: p1.time,
              p0Logical: p1.logical,
              p0Price: p1.price,
              p1Time: p2.time,
              p1Logical: p2.logical,
              p1Price: p2.price,
              p2Time: time,
              p2Logical: logical,
              p2Price: curPrice,
            };
          }
        }

        if (
          tool === 'trendline' ||
          tool === 'ray' ||
          tool === 'infoline' ||
          tool === 'extline' ||
          tool === 'trendangle' ||
          tool === 'arrow'
        ) {
          return {
            id: `preview-${tool}`,
            kind: tool,
            startTime: p1.time,
            endTime: time,
            startLogical: p1.logical,
            endLogical: logical,
            startPrice: p1.price,
            endPrice: curPrice,
          };
        }

        if (tool === 'regtrend') {
          const reg = computeLinearRegressionForRange(
            candlesRef.current,
            p1.time,
            time,
            p1.price,
            curPrice,
            currentAsset.pipSize * 4
          );
          return {
            id: 'preview-regtrend',
            kind: 'regtrend',
            startTime: p1.time,
            endTime: time,
            startLogical: p1.logical,
            endLogical: logical,
            startPrice: roundPrice(reg.startPrice),
            endPrice: roundPrice(reg.endPrice),
            stdDev: roundPrice(reg.stdDev),
          };
        }

        if (tool === 'fib') {
          return {
            id: 'preview-fib',
            kind: 'fib',
            startTime: p1.time,
            endTime: time,
            startLogical: p1.logical,
            endLogical: logical,
            startPrice: p1.price,
            endPrice: curPrice,
          };
        }

        if (tool === 'rect') {
          return {
            id: 'preview-rect',
            kind: 'rect',
            startTime: p1.time,
            endTime: time,
            startLogical: p1.logical,
            endLogical: logical,
            topPrice: roundPrice(Math.max(p1.price, hoveredPrice)),
            bottomPrice: roundPrice(Math.min(p1.price, hoveredPrice)),
          };
        }

        if (tool === 'measure') {
          return {
            id: 'preview-measure',
            kind: 'measure',
            startTime: p1.time,
            endTime: time,
            startLogical: p1.logical,
            endLogical: logical,
            startPrice: p1.price,
            endPrice: curPrice,
          };
        }

        if (tool === 'long' || tool === 'short') {
          const minStep = currentAsset.tickSize * 5;
          const sl =
            tool === 'long'
              ? Math.min(p1.price - minStep, hoveredPrice)
              : Math.max(p1.price + minStep, hoveredPrice);
          const tp = calculateAutoTakeProfit(p1.price, sl, 3);
          const endLogical = Math.max(p1.logical + 16, logical);
          const step = TIMEFRAME_SECONDS[timeframeRef.current];
          const endTime = time > p1.time ? time : p1.time + 16 * step;

          return {
            id: 'preview-pos',
            kind: tool,
            startTime: p1.time,
            endTime,
            startLogical: p1.logical,
            endLogical,
            entry: roundPrice(p1.price),
            stopLoss: roundPrice(sl),
            takeProfit: roundPrice(tp),
          };
        }

        return null;
      };

      setPreviewDrawing(buildPreviewFromAnchor());
    };

    const handleClick = (
      param: Parameters<Parameters<IChartApi['subscribeClick']>[0]>[0]
    ) => {
      onFocusRef.current();
      setContextMenu(null);

      // Bar Replay cut selection
      if (replayPhaseRef.current === 'selecting' && param.point) {
        const { time } = resolveTimeAndLogical(param.time, param.point.x);
        const full = fullCandlesRef.current;
        if (full.length > 5) {
          let cutIdx = full.findIndex((c) => c.time >= time);
          if (cutIdx === -1) cutIdx = full.length - 1;
          cutIdx = Math.max(10, Math.min(full.length - 2, cutIdx));
          setReplayIndex(cutIdx);
          setReplayPhase('paused');
        }
        return;
      }

      const tool = activeToolRef.current;
      const mSeries = mainSeriesRef.current;
      if (!param.point || !mSeries) return;

      // Crosshair mode: hit-test existing drawings for selection
      if (tool === 'crosshair') {
        if (!lockedRef.current) {
          const hitId = hitTestDrawings(
            drawingsRef.current,
            param.point.x,
            param.point.y,
            chart,
            mSeries
          );
          setSelectedDrawingId(hitId);
        }
        return;
      }

      const rawPrice = mSeries.coordinateToPrice(param.point.y);
      if (rawPrice === null) return;
      const clickedPrice = snapPriceWithMagnet(rawPrice, param.time);
      const currentAsset = assetRef.current;
      const roundPrice = (v: number) => Number(v.toFixed(currentAsset.decimals));
      const { time, logical } = resolveTimeAndLogical(
        param.time,
        param.point.x
      );
      const curPrice = roundPrice(clickedPrice);

      if (tool === 'hline') {
        const created: ChartDrawing = {
          id: `hline-${Date.now()}`,
          kind: 'hline',
          price: curPrice,
        };
        onAddDrawingRef.current(created);
        setSelectedDrawingId(created.id);
        commitToolFinish();
        return;
      }

      if (tool === 'hray') {
        const created: ChartDrawing = {
          id: `hray-${Date.now()}`,
          kind: 'hray',
          startTime: time,
          startLogical: logical,
          price: curPrice,
        };
        onAddDrawingRef.current(created);
        setSelectedDrawingId(created.id);
        commitToolFinish();
        return;
      }

      if (tool === 'vline') {
        const created: ChartDrawing = {
          id: `vline-${Date.now()}`,
          kind: 'vline',
          time,
          logical,
        };
        onAddDrawingRef.current(created);
        setSelectedDrawingId(created.id);
        commitToolFinish();
        return;
      }

      if (tool === 'crossline') {
        const created: ChartDrawing = {
          id: `crossline-${Date.now()}`,
          kind: 'crossline',
          time,
          logical,
          price: curPrice,
        };
        onAddDrawingRef.current(created);
        setSelectedDrawingId(created.id);
        commitToolFinish();
        return;
      }

      if (tool === 'text') {
        setTextDraft('');
        setPendingText({
          x: param.point.x,
          y: param.point.y,
          time,
          logical,
          price: curPrice,
        });
        return;
      }

      const anchor = pendingAnchorRef.current;
      if (!anchor || anchor.tool !== tool) {
        setPendingAnchor({
          tool,
          p1: {
            time,
            logical,
            price: curPrice,
          },
        });
        return;
      }

      if (THREE_POINT_TOOLS.has(tool) && !anchor.p2) {
        setPendingAnchor({
          ...anchor,
          p2: {
            time,
            logical,
            price: curPrice,
          },
        });
        return;
      }

      const { p1, p2 } = anchor;
      let created: ChartDrawing | null = null;

      if (
        tool === 'trendline' ||
        tool === 'ray' ||
        tool === 'infoline' ||
        tool === 'extline' ||
        tool === 'trendangle' ||
        tool === 'arrow'
      ) {
        created = {
          id: `${tool}-${Date.now()}`,
          kind: tool,
          startTime: p1.time,
          endTime: time,
          startLogical: p1.logical,
          endLogical: logical,
          startPrice: p1.price,
          endPrice: curPrice,
        };
      } else if (tool === 'regtrend') {
        const reg = computeLinearRegressionForRange(
          candlesRef.current,
          p1.time,
          time,
          p1.price,
          curPrice,
          currentAsset.pipSize * 4
        );
        created = {
          id: `regtrend-${Date.now()}`,
          kind: 'regtrend',
          startTime: p1.time,
          endTime: time,
          startLogical: p1.logical,
          endLogical: logical,
          startPrice: roundPrice(reg.startPrice),
          endPrice: roundPrice(reg.endPrice),
          stdDev: roundPrice(reg.stdDev),
        };
      } else if (tool === 'channel' && p2) {
        const spanL = p2.logical - p1.logical;
        const ratio =
          Math.abs(spanL) > 0.001
            ? (logical - p1.logical) / spanL
            : Math.abs(p2.time - p1.time) > 0
              ? (time - p1.time) / (p2.time - p1.time)
              : 0;
        const baseAtCursor = p1.price + (p2.price - p1.price) * ratio;
        created = {
          id: `channel-${Date.now()}`,
          kind: 'channel',
          startTime: p1.time,
          endTime: p2.time,
          startLogical: p1.logical,
          endLogical: p2.logical,
          startPrice: p1.price,
          endPrice: p2.price,
          offsetPrice: roundPrice(curPrice - baseAtCursor),
        };
      } else if (tool === 'flatchannel' && p2) {
        created = {
          id: `flatchannel-${Date.now()}`,
          kind: 'flatchannel',
          startTime: p1.time,
          endTime: p2.time,
          startLogical: p1.logical,
          endLogical: p2.logical,
          startPrice: p1.price,
          endPrice: p2.price,
          flatPrice: curPrice,
        };
      } else if (tool === 'disjointchannel' && p2) {
        const spanL = p2.logical - p1.logical;
        const ratio =
          Math.abs(spanL) > 0.001
            ? (logical - p1.logical) / spanL
            : Math.abs(p2.time - p1.time) > 0
              ? (time - p1.time) / (p2.time - p1.time)
              : 0;
        const offsetPrice = roundPrice(
          curPrice - p1.price + (p2.price - p1.price) * ratio
        );
        created = {
          id: `disjointchannel-${Date.now()}`,
          kind: 'disjointchannel',
          startTime: p1.time,
          endTime: p2.time,
          startLogical: p1.logical,
          endLogical: p2.logical,
          startPrice: p1.price,
          endPrice: p2.price,
          offsetPrice,
        };
      } else if (
        (tool === 'pitchfork' ||
          tool === 'schiff' ||
          tool === 'modschiff' ||
          tool === 'insidepitchfork') &&
        p2
      ) {
        created = {
          id: `${tool}-${Date.now()}`,
          kind: tool,
          p0Time: p1.time,
          p0Logical: p1.logical,
          p0Price: p1.price,
          p1Time: p2.time,
          p1Logical: p2.logical,
          p1Price: p2.price,
          p2Time: time,
          p2Logical: logical,
          p2Price: curPrice,
        };
      } else if (tool === 'fib') {
        created = {
          id: `fib-${Date.now()}`,
          kind: 'fib',
          startTime: p1.time,
          endTime: time,
          startLogical: p1.logical,
          endLogical: logical,
          startPrice: p1.price,
          endPrice: curPrice,
        };
      } else if (tool === 'rect') {
        created = {
          id: `rect-${Date.now()}`,
          kind: 'rect',
          startTime: p1.time,
          endTime: time,
          startLogical: p1.logical,
          endLogical: logical,
          topPrice: roundPrice(Math.max(p1.price, clickedPrice)),
          bottomPrice: roundPrice(Math.min(p1.price, clickedPrice)),
        };
      } else if (tool === 'measure') {
        created = {
          id: `measure-${Date.now()}`,
          kind: 'measure',
          startTime: p1.time,
          endTime: time,
          startLogical: p1.logical,
          endLogical: logical,
          startPrice: p1.price,
          endPrice: curPrice,
        };
      } else if (tool === 'long' || tool === 'short') {
        const minStep = currentAsset.tickSize * 5;
        const sl = roundPrice(
          tool === 'long'
            ? Math.min(p1.price - minStep, clickedPrice)
            : Math.max(p1.price + minStep, clickedPrice)
        );
        const entry = roundPrice(p1.price);
        const tp = roundPrice(calculateAutoTakeProfit(entry, sl, 3));
        const step = TIMEFRAME_SECONDS[timeframeRef.current];
        const endLogical = Math.max(p1.logical + 16, logical);
        const endTime = time > p1.time ? time : p1.time + 16 * step;

        created = {
          id: `${tool}-${Date.now()}`,
          kind: tool,
          startTime: p1.time,
          endTime,
          startLogical: p1.logical,
          endLogical,
          entry,
          stopLoss: sl,
          takeProfit: tp,
        };

        onSyncRiskSetupRef.current({
          symbol: currentAsset.symbol,
          side: tool,
          entry,
          stopLoss: sl,
          takeProfit: tp,
          timestamp: Date.now(),
        });
      }

      if (created) {
        onAddDrawingRef.current(created);
        setSelectedDrawingId(created.id);
      }

      setPendingAnchor(null);
      setPreviewDrawing(null);
      commitToolFinish();
    };

    chart.subscribeCrosshairMove(handleCrosshairMove);
    chart.subscribeClick(handleClick);

    // Drag-to-move selected drawing
    const onMouseDown = (e: MouseEvent) => {
      if (
        e.button !== 0 ||
        activeToolRef.current !== 'crosshair' ||
        lockedRef.current
      ) {
        return;
      }
      const mSeries = mainSeriesRef.current;
      if (!mSeries) return;
      const rect = container.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      const hitId = hitTestDrawings(
        drawingsRef.current,
        px,
        py,
        chart,
        mSeries
      );
      if (!hitId) return;

      const target = drawingsRef.current.find((d) => d.id === hitId);
      const startPrice = mSeries.coordinateToPrice(py);
      if (!target || startPrice === null) return;

      const logicalCoord = chart.timeScale().coordinateToLogical(px);
      const step = TIMEFRAME_SECONDS[timeframeRef.current];
      const list = candlesRef.current;
      const last = list[list.length - 1];
      const lNum = logicalCoord !== null ? Number(logicalCoord) : list.length - 1;
      const startTime = last
        ? last.time + Math.round(lNum - (list.length - 1)) * step
        : Math.floor(Date.now() / 1000);

      setSelectedDrawingId(hitId);
      dragStateRef.current = {
        drawing: target,
        startPrice,
        startTime,
        startLogical: lNum,
      };
      chart.applyOptions({
        handleScroll: { mouseWheel: true, pressedMouseMove: false },
      });
    };

    const onMouseMove = (e: MouseEvent) => {
      const drag = dragStateRef.current;
      const mSeries = mainSeriesRef.current;
      if (!drag || !mSeries) return;
      const rect = container.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const curPrice = mSeries.coordinateToPrice(py);
      if (curPrice === null) return;

      const logicalCoord = chart.timeScale().coordinateToLogical(px);
      const lNum = logicalCoord !== null ? Number(logicalCoord) : drag.startLogical;
      const deltaLogical = lNum - drag.startLogical;
      const deltaTime = deltaLogical * TIMEFRAME_SECONDS[timeframeRef.current];
      const deltaPrice = curPrice - drag.startPrice;

      const moved = translateDrawingByDelta(
        drag.drawing,
        deltaPrice,
        deltaTime,
        deltaLogical,
        assetRef.current.decimals
      );
      onUpdateDrawingRef.current(moved);
    };

    const onMouseUp = () => {
      if (!dragStateRef.current) return;
      dragStateRef.current = null;
      chart.applyOptions({
        handleScroll: { mouseWheel: true, pressedMouseMove: true },
      });
    };

    container.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    const onRangeOrTimeSync = () => {
      syncLivePriceCoordRef.current();
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(onRangeOrTimeSync);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        chart.applyOptions({
          width: Math.floor(width),
          height: Math.floor(height),
        });
        window.requestAnimationFrame(() => syncLivePriceCoordRef.current());
      }
    });
    resizeObserver.observe(container);

    return () => {
      container.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      resizeObserver.disconnect();
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRangeOrTimeSync);
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      chart.unsubscribeClick(handleClick);
      priceLinesRef.current = [];
      if (mainSeriesRef.current && primitiveRef.current) {
        try {
          mainSeriesRef.current.detachPrimitive(primitiveRef.current);
        } catch {
          // ignore
        }
      }
      compareSeriesMapRef.current.clear();
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      primitiveRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Recreate main price series when ChartStyle or candle colors change
  useEffect(() => {
    const chart = chartRef.current;
    const primitive = primitiveRef.current;
    if (!chart || !primitive) return;

    if (mainSeriesRef.current) {
      for (const line of priceLinesRef.current) {
        try {
          mainSeriesRef.current.removePriceLine(line);
        } catch {
          // ignore
        }
      }
      priceLinesRef.current = [];
      try {
        mainSeriesRef.current.detachPrimitive(primitive);
      } catch {
        // ignore
      }
      chart.removeSeries(mainSeriesRef.current);
      mainSeriesRef.current = null;
    }

    const priceFormat = {
      type: 'price' as const,
      precision: asset.decimals,
      minMove: asset.tickSize,
    };

    const app = appearanceRef.current;
    const isLightInit = isLightHexColor(app.backgroundColor);
    const priceLineColor = isLightInit ? '#475569' : '#787b86';
    const hideNativeLastValue = app.showCountdown && replayPhaseRef.current === 'off' && !showMultiPaneControls;
    let nextSeries: ISeriesApi<SeriesType>;
    if (chartStyle === 'hollow') {
      nextSeries = chart.addCandlestickSeries({
        upColor: 'transparent',
        downColor: app.downColor,
        borderVisible: true,
        borderUpColor: app.borderUpColor,
        borderDownColor: app.borderDownColor,
        wickVisible: app.drawWick,
        wickUpColor: app.wickUpColor,
        wickDownColor: app.wickDownColor,
        priceLineVisible: true,
        priceLineStyle: LineStyle.Dotted,
        priceLineWidth: 1,
        priceLineColor,
        lastValueVisible: !hideNativeLastValue,
        priceFormat,
      });
    } else if (chartStyle === 'bars') {
      nextSeries = chart.addBarSeries({
        upColor: app.upColor,
        downColor: app.downColor,
        thinBars: false,
        priceLineVisible: true,
        priceLineStyle: LineStyle.Dotted,
        priceLineWidth: 1,
        priceLineColor,
        lastValueVisible: !hideNativeLastValue,
        priceFormat,
      });
    } else if (chartStyle === 'line') {
      nextSeries = chart.addLineSeries({
        color: '#2962ff',
        lineWidth: 2,
        priceLineVisible: true,
        priceLineStyle: LineStyle.Dotted,
        priceLineWidth: 1,
        priceLineColor,
        lastValueVisible: !hideNativeLastValue,
        priceFormat,
      });
    } else if (chartStyle === 'area') {
      nextSeries = chart.addAreaSeries({
        lineColor: '#2962ff',
        topColor: 'rgba(41, 98, 255, 0.32)',
        bottomColor: 'rgba(41, 98, 255, 0.02)',
        lineWidth: 2,
        priceLineVisible: true,
        priceLineStyle: LineStyle.Dotted,
        priceLineWidth: 1,
        priceLineColor,
        lastValueVisible: !hideNativeLastValue,
        priceFormat,
      });
    } else {
      nextSeries = chart.addCandlestickSeries({
        upColor: app.upColor,
        downColor: app.downColor,
        borderVisible: app.drawBorder,
        borderUpColor: app.borderUpColor,
        borderDownColor: app.borderDownColor,
        wickVisible: app.drawWick,
        wickUpColor: app.wickUpColor,
        wickDownColor: app.wickDownColor,
        priceLineVisible: true,
        priceLineStyle: LineStyle.Dotted,
        priceLineWidth: 1,
        priceLineColor,
        lastValueVisible: !hideNativeLastValue,
        priceFormat,
      });
    }

    nextSeries.attachPrimitive(primitive);
    mainSeriesRef.current = nextSeries;

    if (candlesRef.current.length > 0) {
      populateMainSeriesData(nextSeries, chartStyle, candlesRef.current);
      window.requestAnimationFrame(() => syncLivePriceCoordRef.current());
    }
  }, [
    chartStyle,
    asset.decimals,
    asset.tickSize,
    showMultiPaneControls,
    populateMainSeriesData,
  ]);

  // Apply appearance, watermark, secondsVisible, and price scale mode
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const isLight = isLightHexColor(appearance.backgroundColor);
    const scaleBorder = isLight ? '#cbd5e1' : '#2a2e39';
    const gridRgba = hexToRgba(appearance.gridColor, isLight ? 0.55 : 0.38);
    const bgOption =
      appearance.bgType === 'gradient'
        ? {
            type: ColorType.VerticalGradient as const,
            topColor: appearance.backgroundColor,
            bottomColor: appearance.bgGradientEnd,
          }
        : {
            type: ColorType.Solid as const,
            color: appearance.backgroundColor,
          };

    chart.applyOptions({
      layout: {
        background: bgOption,
        textColor: appearance.scaleTextColor,
      },
      grid: {
        vertLines: {
          color: gridRgba,
          style: LineStyle.Solid,
          visible: appearance.showGrid,
        },
        horzLines: {
          color: gridRgba,
          style: LineStyle.Solid,
          visible: appearance.showGrid,
        },
      },
      crosshair: {
        vertLine: { color: appearance.crosshairColor },
        horzLine: { color: appearance.crosshairColor },
      },
      watermark: {
        visible: appearance.showSymbolWatermark,
        text: `${asset.shortName} · ${panel.timeframe}`,
        fontSize: 42,
        color: isLight ? 'rgba(19, 23, 34, 0.06)' : 'rgba(120, 123, 134, 0.08)',
        horzAlign: 'center',
        vertAlign: 'center',
      },
      rightPriceScale: {
        borderColor: scaleBorder,
      },
      timeScale: {
        borderColor: scaleBorder,
        secondsVisible: isSecondsTimeframe(panel.timeframe),
      },
    });

    if (mainSeriesRef.current) {
      const priceLineColor = isLight ? '#475569' : '#787b86';
      const showCustomAxisBadge =
        appearance.showCountdown &&
        replayPhase === 'off' &&
        livePriceY !== null &&
        !showMultiPaneControls;

      if (chartStyle === 'hollow') {
        mainSeriesRef.current.applyOptions({
          upColor: 'transparent',
          downColor: appearance.downColor,
          borderVisible: true,
          borderUpColor: appearance.borderUpColor,
          borderDownColor: appearance.borderDownColor,
          wickVisible: appearance.drawWick,
          wickUpColor: appearance.wickUpColor,
          wickDownColor: appearance.wickDownColor,
          priceLineVisible: true,
          priceLineStyle: LineStyle.Dotted,
          priceLineColor,
          lastValueVisible: !showCustomAxisBadge,
        });
      } else if (chartStyle === 'bars') {
        mainSeriesRef.current.applyOptions({
          upColor: appearance.upColor,
          downColor: appearance.downColor,
          priceLineVisible: true,
          priceLineStyle: LineStyle.Dotted,
          priceLineColor,
          lastValueVisible: !showCustomAxisBadge,
        });
      } else if (chartStyle === 'candles' || chartStyle === 'heikin_ashi') {
        mainSeriesRef.current.applyOptions({
          upColor: appearance.upColor,
          downColor: appearance.downColor,
          borderVisible: appearance.drawBorder,
          borderUpColor: appearance.borderUpColor,
          borderDownColor: appearance.borderDownColor,
          wickVisible: appearance.drawWick,
          wickUpColor: appearance.wickUpColor,
          wickDownColor: appearance.wickDownColor,
          priceLineVisible: true,
          priceLineStyle: LineStyle.Dotted,
          priceLineColor,
          lastValueVisible: !showCustomAxisBadge,
        });
      } else {
        mainSeriesRef.current.applyOptions({
          priceLineVisible: true,
          priceLineStyle: LineStyle.Dotted,
          priceLineColor,
          lastValueVisible: !showCustomAxisBadge,
        });
      }
    }

    const subPaneOptions = {
      layout: {
        background: bgOption,
        textColor: appearance.scaleTextColor,
      },
      grid: {
        vertLines: { color: gridRgba, visible: appearance.showGrid },
        horzLines: { color: gridRgba, visible: appearance.showGrid },
      },
      rightPriceScale: { borderColor: scaleBorder },
      timeScale: { borderColor: scaleBorder },
      crosshair: {
        vertLine: { color: appearance.crosshairColor },
        horzLine: { color: appearance.crosshairColor },
      },
    };
    rsiChartRef.current?.applyOptions(subPaneOptions);
    macdChartRef.current?.applyOptions(subPaneOptions);

    const effectiveMode =
      compareSymbols.length > 0 ? 'percentage' : priceScaleMode;
    const modeMap: Record<PriceScaleModeKey, PriceScaleMode> = {
      normal: PriceScaleMode.Normal,
      percentage: PriceScaleMode.Percentage,
      logarithmic: PriceScaleMode.Logarithmic,
    };

    chart.priceScale('right').applyOptions({
      mode: modeMap[effectiveMode],
      autoScale,
    });
  }, [
    appearance,
    chartStyle,
    asset.shortName,
    panel.timeframe,
    priceScaleMode,
    autoScale,
    compareSymbols.length,
    livePriceY,
    replayPhase,
    showMultiPaneControls,
  ]);

  // 3. Load historical data + subscribe to real-time updates
  useEffect(() => {
    let cancelled = false;
    let unsubscribeRealtime: (() => void) | null = null;

    const loadData = async () => {
      setLoading(true);

      const [histResult, h4Result] = await Promise.all([
        marketDataService.fetchHistoricalCandles(
          panel.symbol,
          panel.timeframe,
          apiKey
        ),
        panel.timeframe === '4h'
          ? Promise.resolve<Candle[]>([])
          : marketDataService.fetchH4CandlesForCRT(panel.symbol, apiKey),
      ]);

      if (cancelled) return;

      setFullCandles(histResult.candles);
      setH4Candles(
        panel.timeframe === '4h' ? histResult.candles : h4Result
      );
      setFeedStatus(histResult.source);
      setLoading(false);

      if (mainSeriesRef.current && histResult.candles.length > 0) {
        populateMainSeriesData(
          mainSeriesRef.current,
          chartStyleRef.current,
          histResult.candles
        );
        chartRef.current?.timeScale().fitContent();

        const first = histResult.candles[0];
        const last = histResult.candles[histResult.candles.length - 1];
        let maxH = -Infinity;
        let minL = Infinity;
        for (const bar of histResult.candles) {
          if (bar.high > maxH) maxH = bar.high;
          if (bar.low < minL) minL = bar.low;
        }
        onPriceUpdate(panel.symbol, last.close, first.open, maxH, minL);

        unsubscribeRealtime = marketDataService.subscribeRealtime({
          symbol: panel.symbol,
          timeframe: panel.timeframe,
          lastCandle: last,
          apiKey,
          preferLive: histResult.source !== 'demo',
          onStatusChange: (status) => {
            if (!cancelled) setFeedStatus(status);
          },
          onTick: (updatedCandle, isNewBar) => {
            if (cancelled) return;
            setFullCandles((prev) =>
              prev.length === 0
                ? [updatedCandle]
                : isNewBar
                  ? [...prev, updatedCandle]
                  : [...prev.slice(0, -1), updatedCandle]
            );

            onPriceUpdate(
              panel.symbol,
              updatedCandle.close,
              first.open,
              Math.max(maxH, updatedCandle.high),
              Math.min(minL, updatedCandle.low)
            );
          },
        });
      }
    };

    loadData();

    return () => {
      cancelled = true;
      unsubscribeRealtime?.();
    };
  }, [
    panel.symbol,
    panel.timeframe,
    apiKey,
    onPriceUpdate,
    populateMainSeriesData,
  ]);

  // Keep main chart series synced with displayedCandles
  useEffect(() => {
    if (!mainSeriesRef.current || displayedCandles.length === 0) return;
    populateMainSeriesData(
      mainSeriesRef.current,
      chartStyle,
      displayedCandles
    );
    window.requestAnimationFrame(() => syncLivePriceCoordRef.current());
  }, [displayedCandles, chartStyle, populateMainSeriesData]);

  // Sync Compare Symbols (SMT Divergence)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    let cancelled = false;
    const map = compareSeriesMapRef.current;

    // Remove symbols no longer in compareSymbols
    for (const [sym, series] of map.entries()) {
      if (!compareSymbols.includes(sym)) {
        try {
          chart.removeSeries(series);
        } catch {
          // ignore
        }
        map.delete(sym);
      }
    }

    const loadCompares = async () => {
      for (let i = 0; i < compareSymbols.length; i++) {
        const sym = compareSymbols[i];
        if (sym.toUpperCase() === panel.symbol.toUpperCase()) continue;

        let series = map.get(sym);
        if (!series) {
          series = chart.addLineSeries({
            color: COMPARE_COLORS[i % COMPARE_COLORS.length],
            lineWidth: 2,
            priceLineVisible: false,
          });
          map.set(sym, series);
        }

        const res = await marketDataService.fetchHistoricalCandles(
          sym,
          panel.timeframe,
          apiKey
        );
        if (cancelled) return;
        series.setData(res.candles.map(toLinePoint));
      }
    };

    loadCompares();

    return () => {
      cancelled = true;
    };
  }, [compareSymbols, panel.symbol, panel.timeframe, apiKey]);

  // 4. Sync Technical Indicators
  useEffect(() => {
    if (displayedCandles.length === 0) return;

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(
        overlays.volume
          ? displayedCandles.map((c) => ({
              time: c.time as UTCTimestamp,
              value: c.volume ?? 0,
              color:
                c.close >= c.open
                  ? 'rgba(8, 153, 129, 0.35)'
                  : 'rgba(242, 54, 69, 0.35)',
            }))
          : []
      );
    }

    ema20SeriesRef.current?.setData(
      overlays.ema20
        ? computeEMA(displayedCandles, 20).map((p) => ({
            time: p.time as UTCTimestamp,
            value: p.value,
          }))
        : []
    );

    ema50SeriesRef.current?.setData(
      overlays.ema50
        ? computeEMA(displayedCandles, 50).map((p) => ({
            time: p.time as UTCTimestamp,
            value: p.value,
          }))
        : []
    );

    ema200SeriesRef.current?.setData(
      overlays.ema200
        ? computeEMA(displayedCandles, 200).map((p) => ({
            time: p.time as UTCTimestamp,
            value: p.value,
          }))
        : []
    );

    if (overlays.bollinger) {
      const bb = computeBollingerBands(displayedCandles, 20, 2);
      bbUpperRef.current?.setData(
        bb.upper.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
      bbMiddleRef.current?.setData(
        bb.middle.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
      bbLowerRef.current?.setData(
        bb.lower.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
    } else {
      bbUpperRef.current?.setData([]);
      bbMiddleRef.current?.setData([]);
      bbLowerRef.current?.setData([]);
    }

    vwapSeriesRef.current?.setData(
      overlays.vwap
        ? computeVWAP(displayedCandles).map((p) => ({
            time: p.time as UTCTimestamp,
            value: p.value,
          }))
        : []
    );

    supertrendSeriesRef.current?.setData(
      overlays.supertrend
        ? computeSupertrend(displayedCandles, 10, 3).map((p) => ({
            time: p.time as UTCTimestamp,
            value: p.value,
            color: p.direction === 'up' ? '#22c55e' : '#f23645',
          }))
        : []
    );
  }, [displayedCandles, overlays]);

  // 5. Sync RSI (14) sub-chart
  useEffect(() => {
    const container = rsiContainerRef.current;
    const mainChart = chartRef.current;
    if (!overlays.rsi || !container || !mainChart) {
      rsiChartRef.current = null;
      rsiSeriesRef.current = null;
      return;
    }

    const app = appearanceRef.current;
    const isLight = isLightHexColor(app.backgroundColor);
    const scaleBorder = isLight ? '#cbd5e1' : '#2a2e39';
    const gridRgba = hexToRgba(app.gridColor, isLight ? 0.55 : 0.38);

    const rsiChart = createChart(container, {
      layout: {
        attributionLogo: false,
        background:
          app.bgType === 'gradient'
            ? {
                type: ColorType.VerticalGradient,
                topColor: app.backgroundColor,
                bottomColor: app.bgGradientEnd,
              }
            : {
                type: ColorType.Solid,
                color: app.backgroundColor,
              },
        textColor: app.scaleTextColor,
        fontSize: 10,
      },
      grid: {
        vertLines: {
          color: gridRgba,
          style: LineStyle.Solid,
          visible: app.showGrid,
        },
        horzLines: {
          color: gridRgba,
          style: LineStyle.Solid,
          visible: app.showGrid,
        },
      },
      rightPriceScale: {
        borderColor: scaleBorder,
        scaleMargins: { top: 0.12, bottom: 0.12 },
      },
      timeScale: {
        borderColor: scaleBorder,
        visible: false,
        rightOffset: 10,
      },
      crosshair: {
        vertLine: { color: app.crosshairColor, style: LineStyle.Dashed },
        horzLine: { color: app.crosshairColor, style: LineStyle.Dashed },
      },
    });

    const rsiSeries = rsiChart.addLineSeries({
      color: '#a855f7',
      lineWidth: 2,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
    });

    rsiSeries.createPriceLine({
      price: 70,
      color: 'rgba(242, 54, 69, 0.55)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: '70',
    });
    rsiSeries.createPriceLine({
      price: 30,
      color: 'rgba(8, 153, 129, 0.55)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: '30',
    });

    rsiChartRef.current = rsiChart;
    rsiSeriesRef.current = rsiSeries;

    let syncing = false;
    const syncMainToRsi = () => {
      if (syncing) return;
      const range = mainChart.timeScale().getVisibleLogicalRange();
      if (!range) return;
      syncing = true;
      rsiChart.timeScale().setVisibleLogicalRange(range);
      syncing = false;
    };
    const syncRsiToMain = () => {
      if (syncing) return;
      const range = rsiChart.timeScale().getVisibleLogicalRange();
      if (!range) return;
      syncing = true;
      mainChart.timeScale().setVisibleLogicalRange(range);
      syncing = false;
    };

    mainChart.timeScale().subscribeVisibleLogicalRangeChange(syncMainToRsi);
    rsiChart.timeScale().subscribeVisibleLogicalRangeChange(syncRsiToMain);

    const resizeObs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        rsiChart.applyOptions({
          width: Math.floor(width),
          height: Math.floor(height),
        });
      }
    });
    resizeObs.observe(container);

    return () => {
      resizeObs.disconnect();
      mainChart
        .timeScale()
        .unsubscribeVisibleLogicalRangeChange(syncMainToRsi);
      rsiChart.timeScale().unsubscribeVisibleLogicalRangeChange(syncRsiToMain);
      rsiChart.remove();
      rsiChartRef.current = null;
      rsiSeriesRef.current = null;
    };
  }, [overlays.rsi]);

  useEffect(() => {
    if (!overlays.rsi || !rsiSeriesRef.current || displayedCandles.length === 0)
      return;
    rsiSeriesRef.current.setData(
      computeRSI(displayedCandles, 14).map((p) => ({
        time: p.time as UTCTimestamp,
        value: p.value,
      }))
    );
    const range = chartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) {
      rsiChartRef.current?.timeScale().setVisibleLogicalRange(range);
    }
  }, [displayedCandles, overlays.rsi]);

  // 6. Sync MACD (12, 26, 9) sub-chart
  useEffect(() => {
    const container = macdContainerRef.current;
    const mainChart = chartRef.current;
    if (!overlays.macd || !container || !mainChart) {
      macdChartRef.current = null;
      macdLineRef.current = null;
      macdSignalRef.current = null;
      macdHistRef.current = null;
      return;
    }

    const app = appearanceRef.current;
    const isLight = isLightHexColor(app.backgroundColor);
    const scaleBorder = isLight ? '#cbd5e1' : '#2a2e39';
    const gridRgba = hexToRgba(app.gridColor, isLight ? 0.55 : 0.38);

    const macdChart = createChart(container, {
      layout: {
        attributionLogo: false,
        background:
          app.bgType === 'gradient'
            ? {
                type: ColorType.VerticalGradient,
                topColor: app.backgroundColor,
                bottomColor: app.bgGradientEnd,
              }
            : {
                type: ColorType.Solid,
                color: app.backgroundColor,
              },
        textColor: app.scaleTextColor,
        fontSize: 10,
      },
      grid: {
        vertLines: {
          color: gridRgba,
          style: LineStyle.Solid,
          visible: app.showGrid,
        },
        horzLines: {
          color: gridRgba,
          style: LineStyle.Solid,
          visible: app.showGrid,
        },
      },
      rightPriceScale: {
        borderColor: scaleBorder,
        scaleMargins: { top: 0.14, bottom: 0.14 },
      },
      timeScale: {
        borderColor: scaleBorder,
        visible: false,
        rightOffset: 10,
      },
      crosshair: {
        vertLine: { color: app.crosshairColor, style: LineStyle.Dashed },
        horzLine: { color: app.crosshairColor, style: LineStyle.Dashed },
      },
    });

    const macdHist = macdChart.addHistogramSeries({
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const macdLine = macdChart.addLineSeries({
      color: '#2962ff',
      lineWidth: 2,
      priceLineVisible: false,
    });
    const macdSignal = macdChart.addLineSeries({
      color: '#f59e0b',
      lineWidth: 1,
      priceLineVisible: false,
    });

    macdChartRef.current = macdChart;
    macdHistRef.current = macdHist;
    macdLineRef.current = macdLine;
    macdSignalRef.current = macdSignal;

    let syncing = false;
    const syncMainToMacd = () => {
      if (syncing) return;
      const range = mainChart.timeScale().getVisibleLogicalRange();
      if (!range) return;
      syncing = true;
      macdChart.timeScale().setVisibleLogicalRange(range);
      syncing = false;
    };
    const syncMacdToMain = () => {
      if (syncing) return;
      const range = macdChart.timeScale().getVisibleLogicalRange();
      if (!range) return;
      syncing = true;
      mainChart.timeScale().setVisibleLogicalRange(range);
      syncing = false;
    };

    mainChart.timeScale().subscribeVisibleLogicalRangeChange(syncMainToMacd);
    macdChart.timeScale().subscribeVisibleLogicalRangeChange(syncMacdToMain);

    const resizeObs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        macdChart.applyOptions({
          width: Math.floor(width),
          height: Math.floor(height),
        });
      }
    });
    resizeObs.observe(container);

    return () => {
      resizeObs.disconnect();
      mainChart
        .timeScale()
        .unsubscribeVisibleLogicalRangeChange(syncMainToMacd);
      macdChart
        .timeScale()
        .unsubscribeVisibleLogicalRangeChange(syncMacdToMain);
      macdChart.remove();
      macdChartRef.current = null;
      macdLineRef.current = null;
      macdSignalRef.current = null;
      macdHistRef.current = null;
    };
  }, [overlays.macd]);

  useEffect(() => {
    if (!overlays.macd || !macdLineRef.current || displayedCandles.length === 0)
      return;
    const res = computeMACD(displayedCandles, 12, 26, 9);
    macdHistRef.current?.setData(
      res.histogram.map((p) => ({
        time: p.time as UTCTimestamp,
        value: p.value,
        color: p.color,
      }))
    );
    macdLineRef.current?.setData(
      res.macd.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
    );
    macdSignalRef.current?.setData(
      res.signal.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
    );
    const range = chartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) {
      macdChartRef.current?.timeScale().setVisibleLogicalRange(range);
    }
  }, [displayedCandles, overlays.macd]);

  // 7. SMC / CRT / Session Overlays + Price Lines (CRT, PDH/PDL, Alerts, Paper Positions)
  const sessionZones = useMemo(
    () =>
      overlays.sessions
        ? computeSessionZones(displayedCandles, panel.timeframe)
        : [],
    [displayedCandles, panel.timeframe, overlays.sessions]
  );

  const fvgZones = useMemo(
    () => (overlays.fvg ? detectFVGAndIFVG(displayedCandles) : []),
    [displayedCandles, overlays.fvg]
  );

  const crtRange: CRTRange | null = useMemo(
    () => (overlays.crt ? computeCRTRange(displayedCandles, h4Candles) : null),
    [displayedCandles, h4Candles, overlays.crt]
  );

  const pdhl = useMemo(
    () => (overlays.pdhl ? computePreviousDayHighLow(displayedCandles) : null),
    [displayedCandles, overlays.pdhl]
  );

  useEffect(() => {
    primitiveRef.current?.updateState({
      sessions: sessionZones,
      fvgZones,
      drawings,
      previewDrawing: isActive ? previewDrawing : null,
      selectedDrawingId: isActive ? selectedDrawingId : null,
      overlays,
      drawingsVisible,
      decimals: asset.decimals,
      pipSize: asset.pipSize,
    });
  }, [
    sessionZones,
    fvgZones,
    drawings,
    previewDrawing,
    selectedDrawingId,
    overlays,
    drawingsVisible,
    asset.decimals,
    asset.pipSize,
    isActive,
  ]);

  const latestCandle = displayedCandles[displayedCandles.length - 1] ?? null;

  useEffect(() => {
    const series = mainSeriesRef.current;
    if (!series) return;

    for (const line of priceLinesRef.current) {
      try {
        series.removePriceLine(line);
      } catch {
        // ignore
      }
    }
    priceLinesRef.current = [];

    const nextLines: IPriceLine[] = [];

    if (overlays.crt && crtRange) {
      nextLines.push(
        series.createPriceLine({
          price: crtRange.high,
          color: '#f59e0b',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: 'CRT H4 High',
        }),
        series.createPriceLine({
          price: crtRange.mid,
          color: 'rgba(245, 158, 11, 0.55)',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: 'CRT EQ 50%',
        }),
        series.createPriceLine({
          price: crtRange.low,
          color: '#38bdf8',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: 'CRT H4 Low',
        })
      );
    }

    if (overlays.pdhl && pdhl) {
      nextLines.push(
        series.createPriceLine({
          price: pdhl.high,
          color: '#eab308',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: 'PDH',
        }),
        series.createPriceLine({
          price: pdhl.low,
          color: '#eab308',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: 'PDL',
        })
      );
    }

    const symbolAlerts = alerts.filter(
      (a) =>
        a.active &&
        !a.triggered &&
        a.symbol.toUpperCase() === panel.symbol.toUpperCase()
    );
    for (const alert of symbolAlerts) {
      nextLines.push(
        series.createPriceLine({
          price: alert.price,
          color: '#fbbf24',
          lineWidth: 1,
          lineStyle: LineStyle.LargeDashed,
          axisLabelVisible: true,
          title: `Alerta ${alert.condition === 'above' ? '≥' : '≤'}`,
        })
      );
    }

    // Open Paper Positions for this symbol
    const openForSymbol = paperPositions.filter(
      (p) => p.symbol.toUpperCase() === panel.symbol.toUpperCase()
    );
    const spot = latestCandle?.close ?? asset.basePrice;
    for (const pos of openForSymbol) {
      const pnl = calculatePaperPnl(
        pos.symbol,
        pos.side,
        pos.qty,
        pos.entryPrice,
        spot
      );
      nextLines.push(
        series.createPriceLine({
          price: pos.entryPrice,
          color: pos.side === 'buy' ? '#2962ff' : '#f23645',
          lineWidth: 1,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: `${pos.side === 'buy' ? 'COMPRA' : 'VENDA'} ${pos.qty} (${
            pnl >= 0 ? '+' : ''
          }$${pnl.toFixed(1)})`,
        })
      );
    }

    priceLinesRef.current = nextLines;
  }, [
    crtRange,
    pdhl,
    overlays.crt,
    overlays.pdhl,
    alerts,
    paperPositions,
    panel.symbol,
    chartStyle,
    latestCandle?.close,
    asset.basePrice,
  ]);

  const displayCandle = hoverCandle ?? latestCandle;
  const firstCandle = displayedCandles[0] ?? null;
  const changePct =
    firstCandle && latestCandle && firstCandle.open > 0
      ? ((latestCandle.close - firstCandle.open) / firstCandle.open) * 100
      : 0;
  const isUp = displayCandle ? displayCandle.close >= displayCandle.open : true;

  const activeLegendPills: {
    key: keyof OverlaySettings;
    label: string;
    color: string;
  }[] = (
    [
      { key: 'sessions', label: 'Sessões', color: '#f59e0b' },
      { key: 'crt', label: 'CRT H4', color: '#38bdf8' },
      { key: 'fvg', label: 'FVG/IFVG', color: '#a855f7' },
      { key: 'pdhl', label: 'PDH/PDL', color: '#eab308' },
      { key: 'volume', label: 'Vol', color: '#089981' },
      { key: 'ema20', label: 'EMA 20', color: '#2962ff' },
      { key: 'ema50', label: 'EMA 50', color: '#f59e0b' },
      { key: 'ema200', label: 'EMA 200', color: '#e11d48' },
      { key: 'bollinger', label: 'BB (20,2)', color: '#06b6d4' },
      { key: 'vwap', label: 'VWAP', color: '#ec4899' },
      { key: 'supertrend', label: 'Supertrend', color: '#22c55e' },
      { key: 'rsi', label: 'RSI (14)', color: '#a855f7' },
      { key: 'macd', label: 'MACD', color: '#3b82f6' },
    ] as { key: keyof OverlaySettings; label: string; color: string }[]
  ).filter((item) => overlays[item.key]);

  const selectedDrawing = useMemo(
    () => drawings.find((d) => d.id === selectedDrawingId) ?? null,
    [drawings, selectedDrawingId]
  );

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    onFocus();
    const container = chartContainerRef.current;
    const mSeries = mainSeriesRef.current;
    if (!container || !mSeries) return;
    const rect = container.getBoundingClientRect();
    const py = e.clientY - rect.top;
    const price =
      mSeries.coordinateToPrice(py) ?? latestCandle?.close ?? asset.basePrice;
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      price: Number(price.toFixed(asset.decimals)),
    });
  };

  const handleCommitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingText) return;
    const text = textDraft.trim();
    if (text) {
      onAddDrawing({
        id: `text-${Date.now()}`,
        kind: 'text',
        time: pendingText.time,
        logical: pendingText.logical,
        price: pendingText.price,
        text,
      });
    }
    setPendingText(null);
    setTextDraft('');
    if (!stayInDrawingMode) onSelectTool('crosshair');
  };

  const spotPrice = latestCandle?.close ?? asset.basePrice;
  const spread = asset.pipSize * 1.2;
  const sellPrice = spotPrice - spread / 2;
  const buyPrice = spotPrice + spread / 2;
  const isLightCanvas = isLightHexColor(appearance.backgroundColor);
  const quoteUnit =
    asset.category === 'metal' ||
    asset.category === 'index' ||
    asset.category === 'futures' ||
    asset.category === 'etf' ||
    asset.category === 'crypto' ||
    asset.shortName.endsWith('USD')
      ? 'USD'
      : asset.shortName.length >= 6
        ? asset.shortName.slice(-3)
        : 'USD';
  const showAxisCountdownBadge =
    appearance.showCountdown &&
    replayPhase === 'off' &&
    livePriceY !== null &&
    !showMultiPaneControls;
  const canvasSurfaceStyle: React.CSSProperties =
    appearance.bgType === 'gradient'
      ? {
          background: `linear-gradient(180deg, ${appearance.backgroundColor}, ${appearance.bgGradientEnd})`,
        }
      : { backgroundColor: appearance.backgroundColor };

  return (
    <div
      onMouseDown={onFocus}
      style={canvasSurfaceStyle}
      className={`flex flex-col h-full w-full overflow-hidden border transition-colors ${
        showMultiPaneControls && isActive
          ? 'border-[#2962ff]/70'
          : 'border-[#24262b]'
      }`}
    >
      {/* Main Chart Surface */}
      <div
        onContextMenu={handleContextMenu}
        className="relative flex-1 min-h-0 w-full"
      >
        <div ref={chartContainerRef} className="h-full w-full" />

        {/* TradingView-style Right-Axis Quote Currency Pill */}
        <div
          className={`absolute top-1.5 right-1.5 z-10 pointer-events-none px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide border ${
            isLightCanvas
              ? 'bg-white/90 text-[#131722] border-slate-300 shadow-sm'
              : 'bg-[#16181d]/90 text-[#d1d4dc] border-[#2a2d35]'
          }`}
        >
          {quoteUnit}
        </div>

        {/* TradingView-style Right-Axis Live Price + Countdown Badge */}
        {showAxisCountdownBadge && livePriceY !== null && (
          <div
            style={{ top: livePriceY }}
            className="absolute right-0 -translate-y-1/2 z-20 pointer-events-none flex items-start shadow-md"
          >
            <span className="bg-[#131722] text-white text-[9px] font-bold px-1.5 py-[2px] rounded-l border-r border-white/15 leading-tight tracking-wide">
              {asset.shortName}
            </span>
            <div className="min-w-[66px] bg-[#131722] text-white px-1.5 py-[2px] text-right font-mono tabular-nums leading-tight">
              <div className="text-[11px] font-semibold">
                {formatPrice(spotPrice, asset.decimals)}
              </div>
              <div className="text-[10px] text-[#cbd5e1]">{countdown}</div>
            </div>
          </div>
        )}

        {/* TradingView-style Bottom-Right Price Scale Corner Gear */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="Configurações do Gráfico & Cores"
          className={`absolute bottom-1 right-2.5 z-20 w-5 h-5 rounded flex items-center justify-center transition-colors ${
            isLightCanvas
              ? 'text-[#475569] hover:text-[#131722] hover:bg-slate-200/80'
              : 'text-[#787b86] hover:text-white hover:bg-[#22252c]'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        {/* TradingView-style Transparent Top-Left Floating Legend + Buy/Sell Buttons */}
        <div className="absolute top-2 left-3 right-16 md:right-[410px] pointer-events-none flex flex-col gap-1.5 z-10">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
            <div className="flex items-center gap-1.5 pointer-events-auto">
              {showMultiPaneControls ? (
                <>
                  <select
                    value={
                      ASSETS.some((a) => a.symbol === panel.symbol)
                        ? panel.symbol
                        : '__custom__'
                    }
                    onChange={(e) => {
                      if (e.target.value !== '__custom__') {
                        onSymbolChange(e.target.value);
                      }
                    }}
                    className={`rounded px-1.5 py-0.5 text-xs font-bold border focus:outline-none ${
                      isLightCanvas
                        ? 'bg-white/90 hover:bg-white border-slate-300 text-[#131722]'
                        : 'bg-[#131722]/85 hover:bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]'
                    }`}
                  >
                    {ASSETS.map((a) => (
                      <option key={a.symbol} value={a.symbol}>
                        {a.shortName}
                      </option>
                    ))}
                    {!ASSETS.some((a) => a.symbol === panel.symbol) && (
                      <option value="__custom__">{asset.shortName}</option>
                    )}
                  </select>

                  <select
                    value={panel.timeframe}
                    onChange={(e) =>
                      onTimeframeChange(e.target.value as Timeframe)
                    }
                    className={`rounded px-1.5 py-0.5 text-[11px] font-semibold border focus:outline-none ${
                      isLightCanvas
                        ? 'bg-white/90 hover:bg-white border-slate-300 text-[#2962ff]'
                        : 'bg-[#131722]/85 hover:bg-[#1e222d] border-[#2a2e39] text-[#93c5fd]'
                    }`}
                  >
                    {ALL_TIMEFRAMES.map((tf) => (
                      <option key={tf} value={tf}>
                        {tf}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-4 h-4 rounded-full text-[8px] font-extrabold flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: getSymbolAvatar(panel.symbol).bg,
                      color: getSymbolAvatar(panel.symbol).fg,
                    }}
                  >
                    {getSymbolAvatar(panel.symbol).code}
                  </span>
                  <span
                    className={`text-[13px] font-bold ${
                      isLightCanvas
                        ? 'text-[#131722]'
                        : 'text-[#d1d4dc] drop-shadow'
                    }`}
                  >
                    {asset.shortName} · {asset.displayName} · {panel.timeframe} ·{' '}
                    {asset.exchange}
                  </span>
                </div>
              )}

              {!showMultiPaneControls && replayPhase === 'off' ? (
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    isLightCanvas
                      ? 'bg-[#089981]/12 text-[#047857]'
                      : 'bg-[#089981]/20 text-[#34d399]'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#089981] animate-pulse" />
                  <span>Aberto</span>
                </span>
              ) : (
                <span
                  className={`w-2 h-2 rounded-full ${
                    replayPhase !== 'off'
                      ? 'bg-[#2962ff]'
                      : 'bg-[#089981] animate-pulse'
                  }`}
                />
              )}
            </div>

            {displayCandle && (
              <div
                className={`flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums ${
                  isLightCanvas ? '' : 'drop-shadow'
                }`}
              >
                <span
                  className={
                    isLightCanvas ? 'text-[#475569]' : 'text-[#787b86]'
                  }
                >
                  A{' '}
                  <span
                    className={
                      isUp
                        ? isLightCanvas
                          ? 'text-[#047857]'
                          : 'text-[#089981]'
                        : isLightCanvas
                          ? 'text-[#dc2626]'
                          : 'text-[#f23645]'
                    }
                  >
                    {formatPrice(displayCandle.open, asset.decimals)}
                  </span>
                </span>
                <span
                  className={
                    isLightCanvas ? 'text-[#475569]' : 'text-[#787b86]'
                  }
                >
                  M{' '}
                  <span
                    className={
                      isUp
                        ? isLightCanvas
                          ? 'text-[#047857]'
                          : 'text-[#089981]'
                        : isLightCanvas
                          ? 'text-[#dc2626]'
                          : 'text-[#f23645]'
                    }
                  >
                    {formatPrice(displayCandle.high, asset.decimals)}
                  </span>
                </span>
                <span
                  className={
                    isLightCanvas ? 'text-[#475569]' : 'text-[#787b86]'
                  }
                >
                  m{' '}
                  <span
                    className={
                      isUp
                        ? isLightCanvas
                          ? 'text-[#047857]'
                          : 'text-[#089981]'
                        : isLightCanvas
                          ? 'text-[#dc2626]'
                          : 'text-[#f23645]'
                    }
                  >
                    {formatPrice(displayCandle.low, asset.decimals)}
                  </span>
                </span>
                <span
                  className={
                    isLightCanvas ? 'text-[#475569]' : 'text-[#787b86]'
                  }
                >
                  F{' '}
                  <span
                    className={
                      isUp
                        ? isLightCanvas
                          ? 'text-[#047857]'
                          : 'text-[#089981]'
                        : isLightCanvas
                          ? 'text-[#dc2626]'
                          : 'text-[#f23645]'
                    }
                  >
                    {formatPrice(displayCandle.close, asset.decimals)}
                  </span>
                </span>
                <span
                  className={
                    changePct >= 0
                      ? isLightCanvas
                        ? 'text-[#047857] font-semibold'
                        : 'text-[#089981] font-semibold'
                      : isLightCanvas
                        ? 'text-[#dc2626] font-semibold'
                        : 'text-[#f23645] font-semibold'
                  }
                >
                  {changePct >= 0 ? '+' : ''}
                  {changePct.toFixed(2)}%
                </span>
                {appearance.showCountdown &&
                  replayPhase === 'off' &&
                  showMultiPaneControls && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                        isLightCanvas
                          ? 'text-white bg-[#131722]'
                          : 'text-[#d1d4dc] bg-[#131722]/80 border border-[#2a2e39]'
                      }`}
                    >
                      {countdown}
                    </span>
                  )}
              </div>
            )}
          </div>

          {/* TradingView On-Chart One-Click Buy / Sell Buttons */}
          {appearance.showBuySellButtons && !showMultiPaneControls && (
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                onClick={() =>
                  onPlacePaperOrder(panel.symbol, 'sell', orderQty, sellPrice)
                }
                title={`Vender ${orderQty.toFixed(2)} a Mercado`}
                className={`h-7 min-w-[74px] px-2.5 rounded hover:bg-[#f23645] border border-[#f23645] flex flex-col items-center justify-center leading-none text-[#f23645] hover:text-white transition-colors ${
                  isLightCanvas ? 'bg-white/95 shadow-sm' : 'bg-[#131722]/85'
                }`}
              >
                <span className="font-mono text-[11px] font-bold tabular-nums">
                  {formatPrice(sellPrice, asset.decimals)}
                </span>
                <span className="text-[8px] font-bold uppercase opacity-90">
                  VENDER
                </span>
              </button>

              <span
                className={`font-mono text-[10px] tabular-nums px-0.5 ${
                  isLightCanvas ? 'text-[#475569]' : 'text-[#787b86]'
                }`}
              >
                {spread.toFixed(Math.min(2, asset.decimals))}
              </span>

              <button
                type="button"
                onClick={() =>
                  onPlacePaperOrder(panel.symbol, 'buy', orderQty, buyPrice)
                }
                title={`Comprar ${orderQty.toFixed(2)} a Mercado`}
                className={`h-7 min-w-[74px] px-2.5 rounded hover:bg-[#2962ff] border border-[#2962ff] flex flex-col items-center justify-center leading-none text-[#2962ff] hover:text-white transition-colors ${
                  isLightCanvas ? 'bg-white/95 shadow-sm' : 'bg-[#131722]/85'
                }`}
              >
                <span className="font-mono text-[11px] font-bold tabular-nums">
                  {formatPrice(buyPrice, asset.decimals)}
                </span>
                <span className="text-[8px] font-bold uppercase opacity-90">
                  COMPRAR
                </span>
              </button>
            </div>
          )}

          {/* TradingView Vertical Indicator Status Lines */}
          {!showMultiPaneControls &&
            (activeLegendPills.length > 0 || compareSymbols.length > 0) && (
              <div className="flex flex-col items-start gap-0.5 pointer-events-auto">
                {compareSymbols.map((sym, idx) => {
                  const cfg = getAssetConfig(sym);
                  return (
                    <div
                      key={sym}
                      className={`group inline-flex items-center gap-1.5 text-[11px] ${
                        isLightCanvas ? 'text-[#1e293b]' : 'text-[#d1d4dc]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{
                          backgroundColor:
                            COMPARE_COLORS[idx % COMPARE_COLORS.length],
                        }}
                      />
                      <span className="font-semibold">vs {cfg.shortName}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveCompareSymbol(sym)}
                        className="text-[#787b86] hover:text-[#f23645]"
                        title={`Remover comparação ${cfg.shortName}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}

                {activeLegendPills.map((pill) => {
                  const volReadout =
                    pill.key === 'volume' && displayCandle?.volume !== undefined
                      ? displayCandle.volume >= 1000
                        ? `${(displayCandle.volume / 1000).toFixed(2)}K`
                        : `${displayCandle.volume}`
                      : null;
                  return (
                    <div
                      key={pill.key}
                      className={`group inline-flex items-center gap-1.5 text-[11px] ${
                        isLightCanvas
                          ? 'text-[#1e293b] hover:text-[#131722]'
                          : 'text-[#d1d4dc]/90 hover:text-white'
                      }`}
                    >
                      <span>{pill.label}</span>
                      {volReadout && (
                        <span
                          className="font-mono text-[11px] tabular-nums"
                          style={{ color: pill.color }}
                        >
                          {volReadout}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleOverlay(pill.key)}
                        className="opacity-0 group-hover:opacity-100 text-[#787b86] hover:text-[#f23645] transition-opacity"
                        title={`Remover ${pill.label}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
        </div>

        {/* Floating Drawing Style Toolbar when a drawing is selected */}
        {selectedDrawing && isActive && (() => {
          type ColorEditableDrawing = Extract<ChartDrawing, { color?: string }>;
          type LineEditableDrawing = Extract<
            ChartDrawing,
            { lineWidth?: number; lineStyle?: DrawingLineStyle }
          >;
          const colorDrawing =
            'color' in selectedDrawing ||
            (selectedDrawing.kind !== 'fib' &&
              selectedDrawing.kind !== 'measure' &&
              selectedDrawing.kind !== 'long' &&
              selectedDrawing.kind !== 'short')
              ? (selectedDrawing as ColorEditableDrawing)
              : null;
          const lineDrawing =
            colorDrawing && colorDrawing.kind !== 'text'
              ? (colorDrawing as LineEditableDrawing)
              : null;

          return (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 z-30 bg-[#1e222d]/95 border border-[#2a2e39] rounded-md shadow-2xl px-2.5 py-1 flex items-center gap-2 text-[11px]">
              <span className="text-[10px] font-semibold text-[#787b86]">
                Estilo:
              </span>

              {colorDrawing && (
                <div className="flex items-center gap-1">
                  {STYLE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        onUpdateDrawing({ ...colorDrawing, color: c })
                      }
                      className={`w-3.5 h-3.5 rounded-full border ${
                        (colorDrawing.color ?? '#2962ff') === c
                          ? 'border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              )}

              {lineDrawing && (
                <div className="flex items-center gap-0.5 border-l border-[#2a2e39] pl-2">
                  {[1, 2, 3].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() =>
                        onUpdateDrawing({ ...lineDrawing, lineWidth: w })
                      }
                      className={`px-1.5 py-0.5 rounded font-mono ${
                        (lineDrawing.lineWidth ?? 1.5) === w
                          ? 'bg-[#2962ff] text-white'
                          : 'text-[#787b86] hover:text-[#d1d4dc]'
                      }`}
                    >
                      {w}px
                    </button>
                  ))}
                </div>
              )}

              {lineDrawing && (
                <div className="flex items-center gap-0.5 border-l border-[#2a2e39] pl-2">
                  {(
                    [
                      { id: 'solid', label: '—' },
                      { id: 'dashed', label: '--' },
                      { id: 'dotted', label: '···' },
                    ] as { id: DrawingLineStyle; label: string }[]
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        onUpdateDrawing({
                          ...lineDrawing,
                          lineStyle: st.id,
                        })
                      }
                      className={`px-1.5 py-0.5 rounded font-mono ${
                        (lineDrawing.lineStyle ?? 'solid') === st.id
                          ? 'bg-[#2962ff] text-white'
                          : 'text-[#787b86] hover:text-[#d1d4dc]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onRemoveDrawing(selectedDrawing.id);
                  setSelectedDrawingId(null);
                }}
                title="Excluir desenho selecionado (Del)"
                className="p-1 rounded text-[#787b86] hover:text-[#f23645] hover:bg-[#f23645]/10 border-l border-[#2a2e39] pl-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {/* Bar Replay Floating Control Bar */}
        {replayPhase !== 'off' && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 bg-[#1e222d]/95 border border-[#2962ff]/60 rounded-md shadow-2xl px-3 py-1.5 flex items-center gap-2 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#93c5fd]">
              Bar Replay
            </span>

            {replayPhase === 'selecting' ? (
              <span className="text-xs text-[#d1d4dc] flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5 text-[#f59e0b]" />
                <span>Clique em qualquer candle para iniciar o corte...</span>
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setReplayPhase('selecting')}
                  title="Escolher outro ponto de corte"
                  className="p-1 rounded hover:bg-[#2a2e39] text-[#d1d4dc]"
                >
                  <Scissors className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setReplayPhase((p) =>
                      p === 'playing' ? 'paused' : 'playing'
                    )
                  }
                  className="h-7 px-2.5 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white font-semibold flex items-center gap-1"
                >
                  {replayPhase === 'playing' ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>{replayPhase === 'playing' ? 'Pausar' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setReplayIndex((idx) =>
                      Math.min(fullCandles.length - 1, idx + 1)
                    )
                  }
                  disabled={replayIndex >= fullCandles.length - 1}
                  title="Avançar 1 candle"
                  className="h-7 px-2 rounded bg-[#131722] hover:bg-[#2a2e39] border border-[#2a2e39] text-[#d1d4dc] disabled:opacity-40 flex items-center gap-1"
                >
                  <StepForward className="w-3.5 h-3.5" />
                  <span>+1</span>
                </button>

                <div className="flex items-center gap-0.5 bg-[#131722] border border-[#2a2e39] rounded p-0.5">
                  {[0.5, 1, 2, 5, 10].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setReplaySpeed(spd)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${
                        replaySpeed === spd
                          ? 'bg-[#2962ff] text-white'
                          : 'text-[#787b86] hover:text-[#d1d4dc]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>

                <span className="text-[10px] font-mono text-[#787b86] tabular-nums">
                  {replayIndex + 1}/{fullCandles.length}
                </span>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setReplayPhase('off');
                onReplayStateRef.current(false);
              }}
              title="Sair do Bar Replay e voltar ao tempo real"
              className="p-1 rounded text-[#787b86] hover:text-[#f23645] hover:bg-[#f23645]/10"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Inline Text Annotation Input Popover */}
        {pendingText && (
          <form
            onSubmit={handleCommitText}
            style={{
              left: Math.max(12, Math.min(pendingText.x, 420)),
              top: Math.max(48, pendingText.y),
            }}
            className="absolute z-30 bg-[#1e222d] border border-[#2962ff] rounded shadow-xl p-1.5 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              placeholder="Digite a anotação..."
              autoFocus
              className="w-44 h-7 px-2 rounded bg-[#131722] border border-[#2a2e39] text-xs text-[#d1d4dc] focus:outline-none"
            />
            <button
              type="submit"
              className="h-7 px-2.5 rounded bg-[#2962ff] text-white text-xs font-semibold"
            >
              OK
            </button>
          </form>
        )}

        {loading && (
          <div className="absolute inset-0 bg-[#131722]/70 flex items-center justify-center pointer-events-none z-20">
            <div className="px-3 py-1.5 rounded bg-[#1e222d] border border-[#2a2e39] text-xs text-[#d1d4dc]">
              Carregando {asset.shortName} ({panel.timeframe})...
            </div>
          </div>
        )}

        {activeTool !== 'crosshair' && isActive && !pendingText && (
          <div className="absolute bottom-2 left-3 px-2.5 py-1 rounded bg-[#2962ff]/90 text-white text-[11px] font-medium shadow pointer-events-none z-20">
            {activeTool === 'hline' &&
              'Clique para posicionar Linha Horizontal (S/R)'}
            {activeTool === 'hray' &&
              'Clique para posicionar Raio Horizontal'}
            {activeTool === 'vline' &&
              'Clique para posicionar Linha Vertical'}
            {activeTool === 'crossline' &&
              'Clique para posicionar Linha Cruzada (Horizontal + Vertical)'}
            {activeTool === 'text' &&
              'Clique no ponto onde deseja inserir texto'}
            {activeTool === 'trendline' &&
              (pendingAnchor
                ? 'Clique no 2º ponto da Linha de Tendência (Esc cancela)'
                : 'Clique no ponto inicial da Linha de Tendência')}
            {activeTool === 'ray' &&
              (pendingAnchor
                ? 'Clique na direção para estender o Raio (Esc cancela)'
                : 'Clique na origem do Raio')}
            {activeTool === 'infoline' &&
              (pendingAnchor
                ? 'Clique no 2º ponto para exibir variações e ângulo'
                : 'Clique no início da Linha de Informações')}
            {activeTool === 'extline' &&
              (pendingAnchor
                ? 'Clique no 2º ponto para estender infinitamente'
                : 'Clique no 1º ponto da Linha Estendida')}
            {activeTool === 'trendangle' &&
              (pendingAnchor
                ? 'Clique no 2º ponto para medir o Ângulo de Tendência'
                : 'Clique na origem do Ângulo de Tendência')}
            {activeTool === 'arrow' &&
              (pendingAnchor
                ? 'Clique na ponta da Seta (Esc cancela)'
                : 'Clique na base da Seta')}
            {activeTool === 'regtrend' &&
              (pendingAnchor
                ? 'Clique no fim do intervalo para calcular Regressão Linear (±2σ)'
                : 'Clique no início do intervalo da Tendência de Regressão')}
            {(activeTool === 'channel' ||
              activeTool === 'flatchannel' ||
              activeTool === 'disjointchannel') &&
              (!pendingAnchor
                ? 'Passo 1/3: Clique no início da linha base do Canal'
                : !pendingAnchor.p2
                  ? 'Passo 2/3: Clique no fim da linha base do Canal'
                  : 'Passo 3/3: Clique para definir a abertura / borda oposta')}
            {(activeTool === 'pitchfork' ||
              activeTool === 'schiff' ||
              activeTool === 'modschiff' ||
              activeTool === 'insidepitchfork') &&
              (!pendingAnchor
                ? 'Passo 1/3: Clique no pivô de origem (P0) do Garfo'
                : !pendingAnchor.p2
                  ? 'Passo 2/3: Clique no 2º pivô (P1) do Garfo'
                  : 'Passo 3/3: Clique no 3º pivô (P2) para projetar o Garfo')}
            {activeTool === 'fib' &&
              (pendingAnchor
                ? 'Clique no segundo extremo para traçar Fibonacci (Esc cancela)'
                : 'Clique no início da pernada para traçar Fibonacci')}
            {activeTool === 'rect' &&
              (pendingAnchor
                ? 'Clique para fechar a Zona / Retângulo (Esc cancela)'
                : 'Clique no canto inicial do Retângulo')}
            {activeTool === 'measure' &&
              (pendingAnchor
                ? 'Clique para finalizar a medição (Esc cancela)'
                : 'Clique no ponto inicial da Régua')}
            {(activeTool === 'long' || activeTool === 'short') &&
              (pendingAnchor
                ? 'Clique para definir o Stop Loss (Alvo 1:3 travado automaticamente)'
                : `Clique na Entrada da posição ${
                    activeTool === 'long' ? 'Comprada' : 'Vendida'
                  }`)}
          </div>
        )}

        {contextMenu && (
          <ChartContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            price={contextMenu.price}
            decimals={asset.decimals}
            symbolShortName={asset.shortName}
            drawingsVisible={drawingsVisible}
            hasDrawings={drawings.length > 0}
            onAddAlertAtPrice={(price) =>
              onCreateAlertAtPrice(panel.symbol, price)
            }
            onAddHLineAtPrice={(price) =>
              onAddDrawing({
                id: `hline-${Date.now()}`,
                kind: 'hline',
                price,
              })
            }
            onAddHRayAtPrice={(price) => {
              const lastTime =
                latestCandle?.time ?? Math.floor(Date.now() / 1000);
              onAddDrawing({
                id: `hray-${Date.now()}`,
                kind: 'hray',
                startTime: lastTime,
                startLogical: Math.max(0, displayedCandles.length - 15),
                price,
              });
            }}
            onQuickPaperOrder={(side) =>
              onPlacePaperOrder(
                panel.symbol,
                side,
                orderQty,
                side === 'buy' ? buyPrice : sellPrice
              )
            }
            onResetView={() => {
              chartRef.current?.priceScale('right').applyOptions({
                autoScale: true,
              });
              chartRef.current?.timeScale().fitContent();
            }}
            onToggleDrawingsVisible={onToggleDrawingsVisible}
            onClearDrawings={onClearDrawings}
            onOpenSettings={onOpenSettings}
            onClose={() => setContextMenu(null)}
          />
        )}
      </div>

      {/* Synchronized RSI (14) Sub-pane */}
      {overlays.rsi && (
        <div
          style={canvasSurfaceStyle}
          className="h-[110px] shrink-0 border-t border-[#2a2e39] relative"
        >
          <div ref={rsiContainerRef} className="h-full w-full" />
          <div className="absolute top-1 left-3 text-[10px] font-semibold text-[#c084fc] pointer-events-none">
            RSI (14) · 70 / 30
          </div>
        </div>
      )}

      {/* Synchronized MACD (12, 26, 9) Sub-pane */}
      {overlays.macd && (
        <div
          style={canvasSurfaceStyle}
          className="h-[115px] shrink-0 border-t border-[#2a2e39] relative"
        >
          <div ref={macdContainerRef} className="h-full w-full" />
          <div className="absolute top-1 left-3 text-[10px] font-semibold text-[#93c5fd] pointer-events-none">
            MACD (12, 26, 9)
          </div>
        </div>
      )}
    </div>
  );
});
