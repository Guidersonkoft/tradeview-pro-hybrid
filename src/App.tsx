import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, ChevronDown, ChevronUp, GripVertical, X } from 'lucide-react';
import {
  ALL_TIMEFRAMES,
  ASSETS,
  DEFAULT_FAVORITE_TIMEFRAMES,
  DEFAULT_WATCHLIST_SYMBOLS,
  PRESET_WATCHLISTS,
  formatPrice,
  getAssetConfig,
} from './data/assets';
import { BottomBar } from './components/BottomBar';
import { BottomDrawer } from './components/BottomDrawer';
import { CompareModal } from './components/CompareModal';
import {
  CustomChartEngine,
  CustomChartEngineHandle,
  DEFAULT_INDICATOR_PARAMS,
} from './components/CustomChartEngine';
import { DrawingToolbar, TOOL_META_MAP } from './components/DrawingToolbar';
import { Header } from './components/Header';
import { IndicatorsModal } from './components/IndicatorsModal';
import { RightSidebar } from './components/RightSidebar';
import { SettingsModal } from './components/SettingsModal';
import { SymbolSearchModal } from './components/SymbolSearchModal';
import {
  getEffectiveApiKey,
  marketDataService,
} from './services/twelveDataService';
import {
  BottomTab,
  ChartAppearanceSettings,
  ChartDrawing,
  ChartStyle,
  DrawingTool,
  IndicatorParams,
  LayoutMode,
  MultiChartSyncOptions,
  OverlaySettings,
  PanelConfig,
  PaperClosedTrade,
  PaperPendingOrder,
  PaperPosition,
  PriceAlert,
  PriceScaleModeKey,
  RangePreset,
  RiskSetupSync,
  SidebarTab,
  TickerSnapshot,
  Timeframe,
  WatchlistGroup,
} from './types/market';
import { playAlertChime } from './utils/alertAudio';
import {
  DEFAULT_APPEARANCE,
  mergeAppearanceSettings,
} from './utils/appearancePresets';
import { calculatePaperPnl } from './utils/drawingGeometry';

const WATCHLIST_GROUPS_STORAGE_KEY = 'tradeview_watchlist_groups_v1';
const ACTIVE_WATCHLIST_STORAGE_KEY = 'tradeview_active_watchlist_v1';
const ALERTS_STORAGE_KEY = 'tradeview_price_alerts';
const TEMPLATE_STORAGE_KEY = 'tradeview_personal_workspace';
const PAPER_STORAGE_KEY = 'tradeview_paper_account_v1';
const FAV_TF_STORAGE_KEY = 'tradeview_favorite_timeframes_v3';
const FAV_TOOLS_STORAGE_KEY = 'tradeview_favorite_tools_v2';
const APPEARANCE_STORAGE_KEY = 'tradeview_appearance_v2';
const DRAWINGS_STORAGE_KEY = 'tradeview_drawings_v1';
const INDICATOR_PARAMS_STORAGE_KEY = 'tradeview_indicator_params_v1';

const DEFAULT_OVERLAYS: OverlaySettings = {
  sessions: false,
  crt: false,
  fvg: false,
  pdhl: false,
  pivots: false,
  volume: false,
  ema9: false,
  ema20: false,
  ema50: false,
  ema200: false,
  sma20: false,
  sma50: false,
  sma200: false,
  bollinger: false,
  vwap: false,
  supertrend: false,
  ichimoku: false,
  psar: false,
  donchian: false,
  keltner: false,
  rsi: false,
  macd: false,
  stoch: false,
  atr: false,
};

function resolveQuickIntervalInput(raw: string): Timeframe | null {
  const s = raw.trim();
  if (!s) return null;
  if ((ALL_TIMEFRAMES as string[]).includes(s)) return s as Timeframe;
  const low = s.toLowerCase();
  if ((ALL_TIMEFRAMES as string[]).includes(low)) return low as Timeframe;
  const map: Record<string, Timeframe> = {
    '1': '1m',
    '3': '3m',
    '5': '5m',
    '15': '15m',
    '30': '30m',
    '45': '45m',
    '60': '1h',
    '120': '2h',
    '180': '3h',
    '240': '4h',
    '1d': '1D',
    d: '1D',
    '1w': '1W',
    w: '1W',
    '1mo': '1M',
  };
  if (s === 'M' || low === 'm') return '1M';
  return map[low] ?? null;
}

const DEFAULT_FAVORITE_TOOLS: DrawingTool[] = [
  'crosshair',
  'trendline',
  'hray',
  'hline',
  'channel',
  'fib',
  'rect',
  'long',
  'short',
  'measure',
  'text',
];

const INITIAL_PANELS: PanelConfig[] = [
  { id: 'panel-1', label: 'Principal', symbol: 'OANDA:XAUUSD', timeframe: '15m' },
  { id: 'panel-2', label: 'M1 Gatilho', symbol: 'OANDA:XAUUSD', timeframe: '1m' },
  { id: 'panel-3', label: 'EUR/USD', symbol: 'FX:EURUSD', timeframe: '15m' },
  { id: 'panel-4', label: 'GBP/JPY', symbol: 'FX:GBPJPY', timeframe: '1h' },
  { id: 'panel-5', label: 'MNQ1!', symbol: 'CME_MINI:MNQ1!', timeframe: '15m' },
  { id: 'panel-6', label: 'USD/JPY', symbol: 'FX:USDJPY', timeframe: '1h' },
  { id: 'panel-7', label: 'USD/BRL', symbol: 'FX:USDBRL', timeframe: '15m' },
  { id: 'panel-8', label: 'BTC/USD', symbol: 'BINANCE:BTCUSD', timeframe: '15m' },
];

function loadJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // ignore
  }
  return fallback;
}

function buildInitialTickers(): Record<string, TickerSnapshot> {
  const map: Record<string, TickerSnapshot> = {};
  for (const asset of ASSETS) {
    map[asset.symbol] = {
      symbol: asset.symbol,
      price: asset.basePrice,
      openPrice: asset.basePrice,
      highPrice: asset.basePrice,
      lowPrice: asset.basePrice,
      changePercent: 0,
    };
  }
  return map;
}

interface SavedWorkspace {
  layout: LayoutMode;
  panels: PanelConfig[];
  chartStyle: ChartStyle;
  overlays: OverlaySettings;
  appearance?: ChartAppearanceSettings;
}

export function App() {
  const [layout, setLayout] = useState<LayoutMode>('1');
  const [panels, setPanels] = useState<PanelConfig[]>(INITIAL_PANELS);
  const [activePanelId, setActivePanelId] = useState<string>('panel-1');
  const [syncOptions, setSyncOptions] = useState<MultiChartSyncOptions>({
    symbol: true,
    crosshair: true,
    interval: false,
  });
  const [chartStyle, setChartStyle] = useState<ChartStyle>('candles');
  const [priceScaleMode, setPriceScaleMode] =
    useState<PriceScaleModeKey>('normal');
  const [autoScale, setAutoScale] = useState<boolean>(true);
  const [appearance, setAppearance] = useState<ChartAppearanceSettings>(() =>
    mergeAppearanceSettings(
      loadJsonStorage<Partial<ChartAppearanceSettings>>(
        APPEARANCE_STORAGE_KEY,
        DEFAULT_APPEARANCE
      )
    )
  );
  const [floatingBarCollapsed, setFloatingBarCollapsed] =
    useState<boolean>(false);
  const [floatingBarOffset, setFloatingBarOffset] = useState<{
    x: number;
    y: number;
  }>({ x: 0, y: 0 });
  const floatingDragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = floatingDragRef.current;
      if (!drag) return;
      setFloatingBarOffset({
        x: Math.max(-520, Math.min(40, drag.originX + (e.clientX - drag.startX))),
        y: Math.max(-4, Math.min(480, drag.originY + (e.clientY - drag.startY))),
      });
    };
    const onPointerUp = () => {
      floatingDragRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const [apiKey, setApiKey] = useState<string>(() => getEffectiveApiKey());
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [symbolSearchOpen, setSymbolSearchOpen] = useState<boolean>(false);
  const [symbolSearchInitialQuery, setSymbolSearchInitialQuery] = useState<string>('');
  const [quickIntervalInput, setQuickIntervalInput] = useState<string | null>(null);
  const [invertScale, setInvertScale] = useState<boolean>(false);
  const [compareOpen, setCompareOpen] = useState<boolean>(false);
  const [indicatorsOpen, setIndicatorsOpen] = useState<boolean>(false);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('watchlist');
  const [bottomDrawerOpen, setBottomDrawerOpen] = useState<boolean>(false);
  const [bottomTab, setBottomTab] = useState<BottomTab>('trading');

  const [watchlists, setWatchlists] = useState<WatchlistGroup[]>(() =>
    loadJsonStorage<WatchlistGroup[]>(WATCHLIST_GROUPS_STORAGE_KEY, PRESET_WATCHLISTS)
  );
  const [activeWatchlistId, setActiveWatchlistId] = useState<string>(() =>
    loadJsonStorage<string>(ACTIVE_WATCHLIST_STORAGE_KEY, PRESET_WATCHLISTS[0].id)
  );
  const watchlistSymbols = useMemo(
    () =>
      watchlists.find((w) => w.id === activeWatchlistId)?.symbols ??
      watchlists[0]?.symbols ??
      DEFAULT_WATCHLIST_SYMBOLS,
    [watchlists, activeWatchlistId]
  );
  const [favoriteTimeframes, setFavoriteTimeframes] = useState<Timeframe[]>(
    () => loadJsonStorage(FAV_TF_STORAGE_KEY, DEFAULT_FAVORITE_TIMEFRAMES)
  );
  const [favoriteTools, setFavoriteTools] = useState<DrawingTool[]>(() =>
    loadJsonStorage(FAV_TOOLS_STORAGE_KEY, DEFAULT_FAVORITE_TOOLS)
  );

  const [compareSymbols, setCompareSymbols] = useState<string[]>([]);
  const [alerts, setAlerts] = useState<PriceAlert[]>(() =>
    loadJsonStorage(ALERTS_STORAGE_KEY, [])
  );
  const [alertToast, setAlertToast] = useState<PriceAlert | null>(null);
  const [hasSavedTemplate, setHasSavedTemplate] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? Boolean(window.localStorage.getItem(TEMPLATE_STORAGE_KEY))
      : false
  );
  const [isReplayActive, setIsReplayActive] = useState<boolean>(false);

  const initialPaper = useMemo(
    () =>
      loadJsonStorage<{
        balance: number;
        positions: PaperPosition[];
        pendingOrders?: PaperPendingOrder[];
        history: PaperClosedTrade[];
      }>(PAPER_STORAGE_KEY, { balance: 100000, positions: [], pendingOrders: [], history: [] }),
    []
  );
  const [paperBalance, setPaperBalance] = useState<number>(
    initialPaper.balance
  );
  const [paperPositions, setPaperPositions] = useState<PaperPosition[]>(
    initialPaper.positions
  );
  const [paperPendingOrders, setPaperPendingOrders] = useState<PaperPendingOrder[]>(
    initialPaper.pendingOrders ?? []
  );
  const [paperHistory, setPaperHistory] = useState<PaperClosedTrade[]>(
    initialPaper.history
  );
  const [orderQty, setOrderQty] = useState<number>(0.1);

  const [overlays, setOverlays] = useState<OverlaySettings>(DEFAULT_OVERLAYS);
  const [indicatorParams, setIndicatorParams] = useState<IndicatorParams>(() =>
    loadJsonStorage<IndicatorParams>(INDICATOR_PARAMS_STORAGE_KEY, DEFAULT_INDICATOR_PARAMS)
  );
  const [hiddenOverlays, setHiddenOverlays] = useState<
    Partial<Record<keyof OverlaySettings, boolean>>
  >({});

  const [activeTool, setActiveTool] = useState<DrawingTool>('crosshair');
  const [magnetEnabled, setMagnetEnabled] = useState<boolean>(false);
  const [stayInDrawingMode, setStayInDrawingMode] = useState<boolean>(false);
  const [drawingsLocked, setDrawingsLocked] = useState<boolean>(false);
  const [drawingsVisible, setDrawingsVisible] = useState<boolean>(true);

  const [drawingsByPanel, setDrawingsByPanel] = useState<
    Record<string, ChartDrawing[]>
  >(() => loadJsonStorage<Record<string, ChartDrawing[]>>(DRAWINGS_STORAGE_KEY, {}));
  const [redoByPanel, setRedoByPanel] = useState<
    Record<string, ChartDrawing[]>
  >({});

  const [riskSetupSync, setRiskSetupSync] = useState<RiskSetupSync | null>(
    null
  );
  const [tickers, setTickers] = useState<Record<string, TickerSnapshot>>(() =>
    buildInitialTickers()
  );

  const panelRefs = useRef<Record<string, CustomChartEngineHandle | null>>({});

  useEffect(() => {
    try {
      window.localStorage.setItem(
        WATCHLIST_GROUPS_STORAGE_KEY,
        JSON.stringify(watchlists)
      );
      window.localStorage.setItem(
        ACTIVE_WATCHLIST_STORAGE_KEY,
        JSON.stringify(activeWatchlistId)
      );
    } catch {
      // ignore
    }
  }, [watchlists, activeWatchlistId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        INDICATOR_PARAMS_STORAGE_KEY,
        JSON.stringify(indicatorParams)
      );
    } catch {
      // ignore
    }
  }, [indicatorParams]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        FAV_TF_STORAGE_KEY,
        JSON.stringify(favoriteTimeframes)
      );
    } catch {
      // ignore
    }
  }, [favoriteTimeframes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        FAV_TOOLS_STORAGE_KEY,
        JSON.stringify(favoriteTools)
      );
    } catch {
      // ignore
    }
  }, [favoriteTools]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        APPEARANCE_STORAGE_KEY,
        JSON.stringify(appearance)
      );
    } catch {
      // ignore
    }
  }, [appearance]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DRAWINGS_STORAGE_KEY,
        JSON.stringify(drawingsByPanel)
      );
    } catch {
      // ignore
    }
  }, [drawingsByPanel]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
    } catch {
      // ignore
    }
  }, [alerts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PAPER_STORAGE_KEY,
        JSON.stringify({
          balance: paperBalance,
          positions: paperPositions,
          pendingOrders: paperPendingOrders,
          history: paperHistory,
        })
      );
    } catch {
      // ignore
    }
  }, [paperBalance, paperPositions, paperPendingOrders, paperHistory]);

  const visiblePanels = useMemo(() => {
    switch (layout) {
      case '1':
        return panels.slice(0, 1);
      case '2-split':
      case '2-stack':
        return panels.slice(0, 2);
      case '3-grid':
        return panels.slice(0, 3);
      case '2x2':
        return panels.slice(0, 4);
      case '3x2':
        return panels.slice(0, 6);
      case '4x2':
        return panels.slice(0, 8);
    }
  }, [layout, panels]);

  const activePanel =
    visiblePanels.find((p) => p.id === activePanelId) ?? visiblePanels[0];

  useEffect(() => {
    const stop = marketDataService.startWatchlistDemoFeed(
      watchlistSymbols,
      (updates) => {
        setTickers((prev) => ({ ...prev, ...updates }));
      },
      activePanel.symbol
    );
    return stop;
  }, [watchlistSymbols, activePanel.symbol]);

  const handleLayoutChange = useCallback((nextLayout: LayoutMode) => {
    setLayout(nextLayout);
    if (nextLayout === '2-split') {
      setPanels((prev) =>
        prev.map((p, idx) =>
          idx === 0
            ? { ...p, label: 'H4 Contexto', timeframe: '4h' }
            : idx === 1
              ? {
                  ...p,
                  label: 'M1 Gatilho',
                  symbol: prev[0].symbol,
                  timeframe: '1m',
                }
              : p
        )
      );
    }
  }, []);

  const handleGlobalSymbolSelect = useCallback(
    (symbol: string) => {
      setPanels((prev) =>
        prev.map((panel) => {
          if (syncOptions.symbol && layout !== '1') {
            return { ...panel, symbol };
          }
          if (panel.id === activePanel.id) {
            return { ...panel, symbol };
          }
          return panel;
        })
      );
    },
    [activePanel.id, layout, syncOptions.symbol]
  );

  const handleGlobalTimeframeSelect = useCallback(
    (timeframe: Timeframe) => {
      setPanels((prev) =>
        prev.map((panel) => {
          if (syncOptions.interval && layout !== '1') {
            return { ...panel, timeframe };
          }
          if (panel.id === activePanel.id) {
            return { ...panel, timeframe };
          }
          return panel;
        })
      );
    },
    [activePanel.id, layout, syncOptions.interval]
  );

  const handleToggleFavoriteTimeframe = useCallback((tf: Timeframe) => {
    setFavoriteTimeframes((prev) => {
      if (prev.includes(tf)) {
        return prev.length > 1 ? prev.filter((item) => item !== tf) : prev;
      }
      return [...prev, tf];
    });
  }, []);

  const handleToggleFavoriteTool = useCallback((tool: DrawingTool) => {
    setFavoriteTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  }, []);

  const handlePanelSymbolChange = useCallback(
    (panelId: string, symbol: string) => {
      setPanels((prev) =>
        prev.map((p) => (p.id === panelId ? { ...p, symbol } : p))
      );
    },
    []
  );

  const handlePanelTimeframeChange = useCallback(
    (panelId: string, timeframe: Timeframe) => {
      setPanels((prev) =>
        prev.map((p) => (p.id === panelId ? { ...p, timeframe } : p))
      );
    },
    []
  );

  const handleToggleOverlay = useCallback((key: keyof OverlaySettings) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleToggleHideOverlay = useCallback((key: keyof OverlaySettings) => {
    setHiddenOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleToggleWatchlist = useCallback(
    (symbol: string) => {
      setWatchlists((prev) =>
        prev.map((wl) => {
          if (wl.id !== activeWatchlistId) return wl;
          if (wl.symbols.includes(symbol)) {
            return wl.symbols.length > 1
              ? { ...wl, symbols: wl.symbols.filter((s) => s !== symbol) }
              : wl;
          }
          return { ...wl, symbols: [...wl.symbols, symbol] };
        })
      );
    },
    [activeWatchlistId]
  );

  const handleCreateWatchlist = useCallback((name: string) => {
    const id = `wl-${Date.now()}`;
    setWatchlists((prev) => [
      ...prev,
      { id, name, symbols: ['OANDA:XAUUSD', 'BINANCE:BTCUSD', 'FX:EURUSD'] },
    ]);
    setActiveWatchlistId(id);
  }, []);

  const handleDeleteWatchlist = useCallback(
    (id: string) => {
      setWatchlists((prev) => {
        const filtered = prev.filter((w) => w.id !== id);
        if (filtered.length === 0) return prev;
        if (activeWatchlistId === id) setActiveWatchlistId(filtered[0].id);
        return filtered;
      });
    },
    [activeWatchlistId]
  );

  const handleToggleCompareSymbol = useCallback((symbol: string) => {
    setCompareSymbols((prev) =>
      prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]
    );
  }, []);

  const handleCreateAlert = useCallback(
    (draft: Omit<PriceAlert, 'id' | 'createdAt' | 'triggered'>) => {
      const nextAlert: PriceAlert = {
        ...draft,
        id: `alert-${Date.now()}`,
        createdAt: Date.now(),
        triggered: false,
      };
      setAlerts((prev) => [nextAlert, ...prev]);
    },
    []
  );

  const handleCreateAlertAtPrice = useCallback(
    (symbol: string, price: number) => {
      const cfg = getAssetConfig(symbol);
      const current = tickers[symbol]?.price ?? cfg.basePrice;
      const condition: 'above' | 'below' = price >= current ? 'above' : 'below';
      handleCreateAlert({
        symbol,
        condition,
        price,
        message: `${cfg.shortName} ${
          condition === 'above' ? 'cruzou acima de' : 'cruzou abaixo de'
        } ${formatPrice(price, cfg.decimals)}`,
        active: true,
      });
    },
    [tickers, handleCreateAlert]
  );

  const handleToggleAlert = useCallback((id: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
  }, []);

  const handleDeleteAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const handleClearTriggeredAlerts = useCallback(() => {
    setAlerts((prev) => prev.filter((a) => !a.triggered));
  }, []);

  const handlePlacePaperOrder = useCallback(
    (
      symbol: string,
      side: 'buy' | 'sell',
      qty: number,
      price: number,
      stopLoss?: number,
      takeProfit?: number
    ) => {
      const nextPos: PaperPosition = {
        id: `pos-${Date.now()}`,
        symbol,
        side,
        qty,
        entryPrice: price,
        stopLoss,
        takeProfit,
        openedAt: Date.now(),
      };
      setPaperPositions((prev) => [nextPos, ...prev]);
      setBottomTab('trading');
      setBottomDrawerOpen(true);
    },
    []
  );

  const handlePlacePendingOrder = useCallback(
    (
      symbol: string,
      side: 'buy' | 'sell',
      type: 'limit' | 'stop',
      qty: number,
      triggerPrice: number,
      stopLoss?: number,
      takeProfit?: number
    ) => {
      const nextOrd: PaperPendingOrder = {
        id: `ord-${Date.now()}`,
        symbol,
        side,
        type,
        qty,
        triggerPrice,
        stopLoss,
        takeProfit,
        createdAt: Date.now(),
      };
      setPaperPendingOrders((prev) => [nextOrd, ...prev]);
      setBottomTab('trading');
      setBottomDrawerOpen(true);
    },
    []
  );

  const handleCancelPendingOrder = useCallback((id: string) => {
    setPaperPendingOrders((prev) => prev.filter((o) => o.id !== id));
  }, []);

  const handleClosePaperPosition = useCallback(
    (positionId: string) => {
      const pos = paperPositions.find((p) => p.id === positionId);
      if (!pos) return;
      const exitPrice =
        tickers[pos.symbol]?.price ?? getAssetConfig(pos.symbol).basePrice;
      const pnl = calculatePaperPnl(
        pos.symbol,
        pos.side,
        pos.qty,
        pos.entryPrice,
        exitPrice
      );
      setPaperBalance((b) => Number((b + pnl).toFixed(2)));
      setPaperPositions((prev) => prev.filter((p) => p.id !== positionId));
      setPaperHistory((prev) => [
        {
          id: `hist-${Date.now()}`,
          symbol: pos.symbol,
          side: pos.side,
          qty: pos.qty,
          entryPrice: pos.entryPrice,
          exitPrice,
          pnl,
          openedAt: pos.openedAt,
          closedAt: Date.now(),
        },
        ...prev,
      ]);
    },
    [paperPositions, tickers]
  );

  const handleResetPaperAccount = useCallback(() => {
    setPaperBalance(100000);
    setPaperPositions([]);
    setPaperPendingOrders([]);
    setPaperHistory([]);
  }, []);

  const handleAddDrawing = useCallback(
    (panelId: string, drawing: ChartDrawing) => {
      setDrawingsByPanel((prev) => ({
        ...prev,
        [panelId]: [...(prev[panelId] ?? []), drawing],
      }));
      setRedoByPanel((prev) => ({ ...prev, [panelId]: [] }));
    },
    []
  );

  const handleUpdateDrawing = useCallback(
    (panelId: string, updated: ChartDrawing) => {
      setDrawingsByPanel((prev) => ({
        ...prev,
        [panelId]: (prev[panelId] ?? []).map((d) =>
          d.id === updated.id ? updated : d
        ),
      }));
    },
    []
  );

  const handleRemoveDrawing = useCallback(
    (panelId: string, drawingId: string) => {
      setDrawingsByPanel((prev) => ({
        ...prev,
        [panelId]: (prev[panelId] ?? []).filter((d) => d.id !== drawingId),
      }));
    },
    []
  );

  const handleClearDrawingsForPanel = useCallback((panelId: string) => {
    setDrawingsByPanel((prev) => ({
      ...prev,
      [panelId]: [],
    }));
    setRedoByPanel((prev) => ({ ...prev, [panelId]: [] }));
  }, []);

  const handleUndoDrawing = useCallback(() => {
    const current = drawingsByPanel[activePanel.id] ?? [];
    if (current.length === 0) return;
    const removed = current[current.length - 1];
    setDrawingsByPanel((prev) => ({
      ...prev,
      [activePanel.id]: (prev[activePanel.id] ?? []).slice(0, -1),
    }));
    setRedoByPanel((prev) => ({
      ...prev,
      [activePanel.id]: [...(prev[activePanel.id] ?? []), removed],
    }));
  }, [activePanel.id, drawingsByPanel]);

  const handleRedoDrawing = useCallback(() => {
    const redoStack = redoByPanel[activePanel.id] ?? [];
    if (redoStack.length === 0) return;
    const restored = redoStack[redoStack.length - 1];
    setRedoByPanel((prev) => ({
      ...prev,
      [activePanel.id]: (prev[activePanel.id] ?? []).slice(0, -1),
    }));
    setDrawingsByPanel((prev) => ({
      ...prev,
      [activePanel.id]: [...(prev[activePanel.id] ?? []), restored],
    }));
  }, [activePanel.id, redoByPanel]);

  const handleCrosshairTimeChange = useCallback(
    (sourcePanelId: string, timeSec: number | null) => {
      if (!syncOptions.crosshair || layout === '1') return;
      for (const p of visiblePanels) {
        if (p.id !== sourcePanelId) {
          panelRefs.current[p.id]?.syncExternalCrosshair(timeSec);
        }
      }
    },
    [syncOptions.crosshair, layout, visiblePanels]
  );

  const handleApplyPresetTemplate = useCallback((templateId: string) => {
    if (templateId === 'superchart') {
      setLayout('1');
      setPanels((prev) =>
        prev.map((p, i) =>
          i === 0 ? { ...p, symbol: 'OANDA:XAUUSD', timeframe: '15m' } : p
        )
      );
      setOverlays((o) => ({
        ...o,
        sessions: false,
        crt: false,
        fvg: false,
        rsi: false,
        macd: false,
      }));
    } else if (templateId === 'scalp-sec') {
      setLayout('2-split');
      setSyncOptions((s) => ({ ...s, symbol: true }));
      setPanels((prev) =>
        prev.map((p, i) =>
          i === 0
            ? { ...p, symbol: 'OANDA:XAUUSD', timeframe: '5s' }
            : i === 1
              ? { ...p, symbol: 'OANDA:XAUUSD', timeframe: '1m' }
              : p
        )
      );
      setOverlays((o) => ({ ...o, ema20: true, vwap: true }));
    } else if (templateId === 'smc-h4m1') {
      setLayout('2-split');
      setSyncOptions((s) => ({ ...s, symbol: true }));
      setPanels((prev) =>
        prev.map((p, i) =>
          i === 0
            ? { ...p, symbol: 'OANDA:XAUUSD', timeframe: '4h' }
            : i === 1
              ? { ...p, symbol: 'OANDA:XAUUSD', timeframe: '1m' }
              : p
        )
      );
      setOverlays((o) => ({
        ...o,
        sessions: true,
        crt: true,
        fvg: true,
        pdhl: true,
      }));
    } else if (templateId === 'forex-4x') {
      setLayout('2x2');
      setSyncOptions((s) => ({ ...s, symbol: false }));
      setPanels((prev) =>
        prev.map((p, i) =>
          i === 0
            ? { ...p, symbol: 'FX:EURUSD', timeframe: '15m' }
            : i === 1
              ? { ...p, symbol: 'FX:GBPUSD', timeframe: '15m' }
              : i === 2
                ? { ...p, symbol: 'FX:USDJPY', timeframe: '15m' }
                : i === 3
                  ? { ...p, symbol: 'FX:GBPJPY', timeframe: '15m' }
                  : p
        )
      );
    } else if (templateId === 'desk-8x') {
      setLayout('4x2');
      setSyncOptions((s) => ({ ...s, symbol: false }));
      setPanels(INITIAL_PANELS);
    }
  }, []);

  const handleSavePersonalTemplate = useCallback(() => {
    const payload: SavedWorkspace = {
      layout,
      panels,
      chartStyle,
      overlays,
      appearance,
    };
    window.localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(payload));
    setHasSavedTemplate(true);
  }, [layout, panels, chartStyle, overlays, appearance]);

  const handleLoadPersonalTemplate = useCallback(() => {
    try {
      const raw = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SavedWorkspace;
      if (parsed.layout) setLayout(parsed.layout);
      if (Array.isArray(parsed.panels) && parsed.panels.length >= 4) {
        setPanels(parsed.panels);
      }
      if (parsed.chartStyle) setChartStyle(parsed.chartStyle);
      if (parsed.overlays) setOverlays(parsed.overlays);
      if (parsed.appearance) {
        setAppearance(mergeAppearanceSettings(parsed.appearance));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isInput) return;

      if (e.key === '/') {
        e.preventDefault();
        setSymbolSearchInitialQuery('');
        setSymbolSearchOpen(true);
      } else if (e.key === 'Escape') {
        setActiveTool('crosshair');
        setQuickIntervalInput(null);
      } else if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setActiveTool('trendline');
      } else if (e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setActiveTool('hline');
      } else if (e.altKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setActiveTool('hray');
      } else if (e.altKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        setActiveTool('vline');
      } else if (e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setActiveTool('crossline');
      } else if (e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setActiveTool('fib');
      } else if (e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        panelRefs.current[activePanel.id]?.resetView();
      } else if (e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setInvertScale((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setPriceScaleMode((m) => (m === 'logarithmic' ? 'normal' : 'logarithmic'));
      } else if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPriceScaleMode((m) => (m === 'percentage' ? 'normal' : 'percentage'));
      } else if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const price =
          tickers[activePanel.symbol]?.price ??
          getAssetConfig(activePanel.symbol).basePrice;
        handleCreateAlertAtPrice(activePanel.symbol, price);
        setSidebarOpen(true);
        setSidebarTab('alerts');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndoDrawing();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedoDrawing();
      } else if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !symbolSearchOpen &&
        !indicatorsOpen &&
        !settingsOpen &&
        !compareOpen &&
        quickIntervalInput === null
      ) {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          setQuickIntervalInput(e.key);
        } else if (/^[a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          setSymbolSearchInitialQuery(e.key.toUpperCase());
          setSymbolSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePanel.id,
    activePanel.symbol,
    tickers,
    handleCreateAlertAtPrice,
    handleUndoDrawing,
    handleRedoDrawing,
    symbolSearchOpen,
    indicatorsOpen,
    settingsOpen,
    compareOpen,
    quickIntervalInput,
  ]);

  const handlePriceUpdate = useCallback(
    (
      symbol: string,
      price: number,
      openPrice: number,
      highPrice: number,
      lowPrice: number
    ) => {
      setTickers((prev) => {
        const existing = prev[symbol];
        if (existing && existing.price === price) return prev;
        const refOpen =
          existing && existing.openPrice > 0 ? existing.openPrice : openPrice;
        const changePercent =
          refOpen > 0 ? ((price - refOpen) / refOpen) * 100 : 0;
        return {
          ...prev,
          [symbol]: {
            ...existing,
            symbol,
            price,
            openPrice: refOpen,
            highPrice: existing
              ? Math.max(price, existing.highPrice)
              : highPrice,
            lowPrice: existing
              ? Math.min(price, existing.lowPrice)
              : lowPrice,
            changePercent,
          },
        };
      });

      // Trigger pending Limit / Stop orders when price crosses trigger
      setPaperPendingOrders((prevPending) => {
        const remaining: PaperPendingOrder[] = [];
        const triggeredOrders: PaperPendingOrder[] = [];
        for (const ord of prevPending) {
          if (ord.symbol.toUpperCase() !== symbol.toUpperCase()) {
            remaining.push(ord);
            continue;
          }
          const hit =
            (ord.side === 'buy' && ord.type === 'limit' && price <= ord.triggerPrice) ||
            (ord.side === 'buy' && ord.type === 'stop' && price >= ord.triggerPrice) ||
            (ord.side === 'sell' && ord.type === 'limit' && price >= ord.triggerPrice) ||
            (ord.side === 'sell' && ord.type === 'stop' && price <= ord.triggerPrice);
          if (hit) triggeredOrders.push(ord);
          else remaining.push(ord);
        }
        if (triggeredOrders.length > 0) {
          setPaperPositions((prevPos) => [
            ...triggeredOrders.map((ord) => ({
              id: `pos-${ord.id}`,
              symbol: ord.symbol,
              side: ord.side,
              qty: ord.qty,
              entryPrice: ord.triggerPrice,
              stopLoss: ord.stopLoss,
              takeProfit: ord.takeProfit,
              openedAt: Date.now(),
            })),
            ...prevPos,
          ]);
        }
        return triggeredOrders.length > 0 ? remaining : prevPending;
      });

      // Trigger SL/TP auto-close on open positions
      setPaperPositions((prevPos) => {
        const remaining: PaperPosition[] = [];
        const closedTrades: PaperClosedTrade[] = [];
        let pnlDelta = 0;
        for (const pos of prevPos) {
          if (pos.symbol.toUpperCase() !== symbol.toUpperCase()) {
            remaining.push(pos);
            continue;
          }
          const hitSl =
            pos.stopLoss !== undefined &&
            ((pos.side === 'buy' && price <= pos.stopLoss) ||
              (pos.side === 'sell' && price >= pos.stopLoss));
          const hitTp =
            pos.takeProfit !== undefined &&
            ((pos.side === 'buy' && price >= pos.takeProfit) ||
              (pos.side === 'sell' && price <= pos.takeProfit));
          if (hitSl || hitTp) {
            const exitPrice = hitSl ? (pos.stopLoss as number) : (pos.takeProfit as number);
            const pnl = calculatePaperPnl(pos.symbol, pos.side, pos.qty, pos.entryPrice, exitPrice);
            pnlDelta += pnl;
            closedTrades.push({
              id: `hist-${pos.id}`,
              symbol: pos.symbol,
              side: pos.side,
              qty: pos.qty,
              entryPrice: pos.entryPrice,
              exitPrice,
              pnl,
              openedAt: pos.openedAt,
              closedAt: Date.now(),
            });
          } else {
            remaining.push(pos);
          }
        }
        if (closedTrades.length > 0) {
          setPaperBalance((b) => Number((b + pnlDelta).toFixed(2)));
          setPaperHistory((h) => [...closedTrades, ...h]);
        }
        return closedTrades.length > 0 ? remaining : prevPos;
      });

      setAlerts((prev) => {
        let changed = false;
        let newlyTriggered: PriceAlert | null = null;

        const next = prev.map((a) => {
          if (
            !a.active ||
            a.triggered ||
            a.symbol.toUpperCase() !== symbol.toUpperCase()
          ) {
            return a;
          }
          const hit =
            (a.condition === 'above' && price >= a.price) ||
            (a.condition === 'below' && price <= a.price);
          if (hit) {
            changed = true;
            const updated: PriceAlert = {
              ...a,
              triggered: true,
              active: false,
              triggeredAt: Date.now(),
            };
            newlyTriggered = updated;
            return updated;
          }
          return a;
        });

        if (newlyTriggered) {
          playAlertChime();
          setAlertToast(newlyTriggered);
        }
        return changed ? next : prev;
      });
    },
    []
  );

  useEffect(() => {
    if (!alertToast) return;
    const t = window.setTimeout(() => setAlertToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [alertToast]);

  const handleSyncRiskSetup = useCallback((setup: RiskSetupSync) => {
    setRiskSetupSync(setup);
    setSidebarOpen(true);
    setSidebarTab('risk');
  }, []);

  const gridClass =
    layout === '1'
      ? 'grid-cols-1 grid-rows-1'
      : layout === '2-split'
        ? 'grid-cols-1 md:grid-cols-2 grid-rows-1'
        : layout === '2-stack'
          ? 'grid-cols-1 grid-rows-2'
          : layout === '3-grid'
            ? 'grid-cols-1 md:grid-cols-2 grid-rows-2'
            : layout === '2x2'
              ? 'grid-cols-1 md:grid-cols-2 grid-rows-2'
              : layout === '3x2'
                ? 'grid-cols-1 md:grid-cols-3 grid-rows-2'
                : 'grid-cols-2 md:grid-cols-4 grid-rows-2';

  const activeDrawings = drawingsByPanel[activePanel.id] ?? [];
  const activeRedo = redoByPanel[activePanel.id] ?? [];
  const activeAlertsCount = alerts.filter(
    (a) => a.active && !a.triggered
  ).length;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#000000] text-[#d1d4dc] overflow-hidden">
      <Header
        layout={layout}
        activeSymbol={activePanel.symbol}
        activeTimeframe={activePanel.timeframe}
        favoriteTimeframes={favoriteTimeframes}
        chartStyle={chartStyle}
        syncOptions={syncOptions}
        compareCount={compareSymbols.length}
        overlays={overlays}
        appearance={appearance}
        canUndo={activeDrawings.length > 0}
        canRedo={activeRedo.length > 0}
        activeAlertsCount={activeAlertsCount}
        isReplayActive={isReplayActive}
        hasSavedTemplate={hasSavedTemplate}
        onOpenSymbolSearch={() => {
          setSymbolSearchInitialQuery('');
          setSymbolSearchOpen(true);
        }}
        onOpenCompare={() => setCompareOpen(true)}
        onTimeframeSelect={handleGlobalTimeframeSelect}
        onToggleFavoriteTimeframe={handleToggleFavoriteTimeframe}
        onChartStyleChange={setChartStyle}
        onOpenIndicators={() => setIndicatorsOpen(true)}
        onOpenAlerts={() => {
          setSidebarOpen(true);
          setSidebarTab('alerts');
        }}
        onToggleReplay={() => {
          const handle = panelRefs.current[activePanel.id];
          if (!handle) return;
          if (isReplayActive) handle.stopReplay();
          else handle.startReplay();
        }}
        onUndo={handleUndoDrawing}
        onRedo={handleRedoDrawing}
        onLayoutChange={handleLayoutChange}
        onToggleSyncOption={(key) =>
          setSyncOptions((prev) => ({ ...prev, [key]: !prev[key] }))
        }
        onApplyPresetTemplate={handleApplyPresetTemplate}
        onSavePersonalTemplate={handleSavePersonalTemplate}
        onLoadPersonalTemplate={handleLoadPersonalTemplate}
        onUpdateAppearance={setAppearance}
        onOpenSettings={() => setSettingsOpen(true)}
        onTakeScreenshot={() =>
          panelRefs.current[activePanel.id]?.takeScreenshot()
        }
        onToggleTradingPanel={() => {
          setBottomTab('trading');
          setBottomDrawerOpen((v) => !v);
        }}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <DrawingToolbar
          activeTool={activeTool}
          favoriteTools={favoriteTools}
          magnetEnabled={magnetEnabled}
          stayInDrawingMode={stayInDrawingMode}
          drawingsLocked={drawingsLocked}
          drawingsVisible={drawingsVisible}
          drawingCount={activeDrawings.length}
          onSelectTool={setActiveTool}
          onToggleFavoriteTool={handleToggleFavoriteTool}
          onZoomIn={() => panelRefs.current[activePanel.id]?.zoomIn()}
          onToggleMagnet={() => setMagnetEnabled((v) => !v)}
          onToggleStayInDrawingMode={() => setStayInDrawingMode((v) => !v)}
          onToggleDrawingsLocked={() => setDrawingsLocked((v) => !v)}
          onToggleDrawingsVisible={() => setDrawingsVisible((v) => !v)}
          onClearAll={() => handleClearDrawingsForPanel(activePanel.id)}
        />

        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden relative">
          <main className="flex-1 min-w-0 min-h-0 bg-[#000000]">
            <div
              className={`grid ${gridClass} gap-[2px] h-full w-full bg-[#24262b]`}
            >
              {visiblePanels.map((panel, idx) => {
                const isFocused = panel.id === activePanel.id;
                const asymmetricSpan =
                  layout === '3-grid' && idx === 0 ? 'md:row-span-2' : '';

                return (
                  <div
                    key={panel.id}
                    className={`min-h-0 min-w-0 ${asymmetricSpan}`}
                  >
                    <CustomChartEngine
                      ref={(instance) => {
                        panelRefs.current[panel.id] = instance;
                      }}
                      panel={panel}
                      isActive={isFocused}
                      showMultiPaneControls={layout !== '1'}
                      apiKey={apiKey}
                      chartStyle={chartStyle}
                      priceScaleMode={priceScaleMode}
                      autoScale={autoScale}
                      invertScale={invertScale}
                      appearance={appearance}
                      activeTool={isFocused ? activeTool : 'crosshair'}
                      magnetEnabled={magnetEnabled}
                      stayInDrawingMode={stayInDrawingMode}
                      drawingsLocked={drawingsLocked}
                      drawingsVisible={drawingsVisible}
                      overlays={overlays}
                      indicatorParams={indicatorParams}
                      hiddenOverlays={hiddenOverlays}
                      drawings={drawingsByPanel[panel.id] ?? []}
                      alerts={alerts}
                      compareSymbols={compareSymbols}
                      paperPositions={paperPositions}
                      paperPendingOrders={paperPendingOrders}
                      orderQty={orderQty}
                      onFocus={() => setActivePanelId(panel.id)}
                      onSymbolChange={(sym) =>
                        handlePanelSymbolChange(panel.id, sym)
                      }
                      onTimeframeChange={(tf) =>
                        handlePanelTimeframeChange(panel.id, tf)
                      }
                      onAddDrawing={(d) => handleAddDrawing(panel.id, d)}
                      onUpdateDrawing={(d) => handleUpdateDrawing(panel.id, d)}
                      onRemoveDrawing={(id) =>
                        handleRemoveDrawing(panel.id, id)
                      }
                      onClearDrawings={() =>
                        handleClearDrawingsForPanel(panel.id)
                      }
                      onToggleDrawingsVisible={() =>
                        setDrawingsVisible((v) => !v)
                      }
                      onSelectTool={setActiveTool}
                      onToggleOverlay={handleToggleOverlay}
                      onToggleHideOverlay={handleToggleHideOverlay}
                      onUpdateIndicatorParams={setIndicatorParams}
                      onRemoveCompareSymbol={handleToggleCompareSymbol}
                      onCreateAlertAtPrice={handleCreateAlertAtPrice}
                      onPlacePaperOrder={handlePlacePaperOrder}
                      onPlacePendingOrder={handlePlacePendingOrder}
                      onCancelPendingOrder={handleCancelPendingOrder}
                      onOpenSettings={() => setSettingsOpen(true)}
                      onCrosshairTimeChange={handleCrosshairTimeChange}
                      onReplayStateChange={setIsReplayActive}
                      onSyncRiskSetup={handleSyncRiskSetup}
                      onPriceUpdate={handlePriceUpdate}
                    />
                  </div>
                );
              })}
            </div>
          </main>

          {/* Draggable Floating Favorites Drawing Bar (below top-left legend) */}
          {favoriteTools.length > 0 && (
            <div
              style={{
                transform: `translate(${floatingBarOffset.x}px, ${floatingBarOffset.y}px)`,
              }}
              className="hidden md:flex absolute top-[42px] right-[82px] z-20 max-w-[calc(100%-96px)] bg-[#14161c]/95 border border-[#2a2d36] rounded-lg shadow-[0_8px_28px_rgba(0,0,0,0.55)] px-1.5 py-1 items-center gap-0.5 backdrop-blur-sm"
            >
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  floatingDragRef.current = {
                    startX: e.clientX,
                    startY: e.clientY,
                    originX: floatingBarOffset.x,
                    originY: floatingBarOffset.y,
                  };
                }}
                title="Arrastar barra de ferramentas"
                className="text-[#787b86] hover:text-[#d1d4dc] px-0.5 py-1 flex items-center cursor-grab active:cursor-grabbing"
              >
                <GripVertical className="w-3 h-3" />
              </button>
              {!floatingBarCollapsed && (
                <div className="flex items-center gap-0.5 overflow-x-auto">
                  {favoriteTools.map((toolId) => {
                    const meta = TOOL_META_MAP[toolId];
                    if (!meta) return null;
                    const Icon = meta.icon;
                    const active = activeTool === toolId;
                    return (
                      <button
                        key={toolId}
                        type="button"
                        onClick={() => setActiveTool(toolId)}
                        title={meta.label}
                        className={`w-6 h-6 rounded flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? 'bg-[#262830] text-white'
                            : 'text-[#d1d4dc]/85 hover:text-white hover:bg-[#22252c]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                onClick={() => setFloatingBarCollapsed((v) => !v)}
                title={
                  floatingBarCollapsed
                    ? 'Expandir barra de favoritos'
                    : 'Recolher barra de favoritos'
                }
                className="w-5 h-6 rounded flex items-center justify-center text-[#787b86] hover:text-white hover:bg-[#22252c] shrink-0"
              >
                {floatingBarCollapsed ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}

          {/* Triggered Price Alert Toast */}
          {alertToast && (
            <div className="absolute top-3 right-4 z-40 max-w-xs bg-[#1e222d] border border-[#f59e0b] rounded-md shadow-2xl p-3 flex items-start gap-2.5">
              <BellRing className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5 animate-bounce" />
              <div className="flex-1 min-w-0 text-xs">
                <div className="font-bold text-[#fbbf24]">
                  Alerta Disparado!
                </div>
                <div className="text-[#d1d4dc] mt-0.5">
                  {alertToast.message}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAlertToast(null)}
                className="text-[#787b86] hover:text-[#d1d4dc]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Clean Single-Row TradingView Bottom Strip + On-Demand Drawer */}
          <BottomBar
            priceScaleMode={priceScaleMode}
            autoScale={autoScale}
            isDrawerOpen={bottomDrawerOpen}
            onSelectRange={(range: RangePreset) =>
              panelRefs.current[activePanel.id]?.applyRangePreset(range)
            }
            onToggleScaleMode={setPriceScaleMode}
            onToggleAutoScale={() => setAutoScale((v) => !v)}
            onToggleDrawer={() => setBottomDrawerOpen((v) => !v)}
          />

          <BottomDrawer
            isOpen={bottomDrawerOpen}
            activeTab={bottomTab}
            activeSymbol={activePanel.symbol}
            hasApiKey={Boolean(apiKey)}
            balance={paperBalance}
            positions={paperPositions}
            pendingOrders={paperPendingOrders}
            history={paperHistory}
            tickers={tickers}
            orderQty={orderQty}
            onOrderQtyChange={setOrderQty}
            onSelectTab={setBottomTab}
            onToggleOpen={() => setBottomDrawerOpen((v) => !v)}
            onSelectSymbol={handleGlobalSymbolSelect}
            onPlaceMarketOrder={handlePlacePaperOrder}
            onPlacePendingOrder={handlePlacePendingOrder}
            onCancelPendingOrder={handleCancelPendingOrder}
            onClosePosition={handleClosePaperPosition}
            onResetAccount={handleResetPaperAccount}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </div>

        <RightSidebar
          isOpen={sidebarOpen}
          activeTab={sidebarTab}
          activeSymbol={activePanel.symbol}
          watchlistSymbols={watchlistSymbols}
          watchlists={watchlists}
          activeWatchlistId={activeWatchlistId}
          onSelectWatchlist={setActiveWatchlistId}
          onCreateWatchlist={handleCreateWatchlist}
          onDeleteWatchlist={handleDeleteWatchlist}
          tickers={tickers}
          overlays={overlays}
          drawings={activeDrawings}
          alerts={alerts}
          riskSetupSync={riskSetupSync}
          onTabChange={setSidebarTab}
          onToggleOpen={() => setSidebarOpen((v) => !v)}
          onSelectSymbol={handleGlobalSymbolSelect}
          onRemoveFromWatchlist={handleToggleWatchlist}
          onOpenSymbolSearch={() => {
            setSymbolSearchInitialQuery('');
            setSymbolSearchOpen(true);
          }}
          onToggleOverlay={handleToggleOverlay}
          onUpdateDrawing={(d) => handleUpdateDrawing(activePanel.id, d)}
          onRemoveDrawing={(id) => handleRemoveDrawing(activePanel.id, id)}
          onClearDrawings={() => handleClearDrawingsForPanel(activePanel.id)}
          onCreateAlert={handleCreateAlert}
          onToggleAlert={handleToggleAlert}
          onDeleteAlert={handleDeleteAlert}
          onClearTriggeredAlerts={handleClearTriggeredAlerts}
        />
      </div>

      <SymbolSearchModal
        isOpen={symbolSearchOpen}
        activeSymbol={activePanel.symbol}
        initialQuery={symbolSearchInitialQuery}
        apiKey={apiKey}
        watchlistSymbols={watchlistSymbols}
        onClose={() => {
          setSymbolSearchOpen(false);
          setSymbolSearchInitialQuery('');
        }}
        onSelectSymbol={handleGlobalSymbolSelect}
        onToggleWatchlist={handleToggleWatchlist}
      />

      {/* Quick Interval Modal (triggered by typing digits 0-9) */}
      {quickIntervalInput !== null && (
        <div
          onMouseDown={() => setQuickIntervalInput(null)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <form
            onMouseDown={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const resolved = resolveQuickIntervalInput(quickIntervalInput);
              if (resolved) {
                handleGlobalTimeframeSelect(resolved);
              }
              setQuickIntervalInput(null);
            }}
            className="w-72 bg-[#1e222d] border border-[#2a2e39] rounded-lg shadow-2xl p-4 space-y-2 text-center"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#787b86]">
              Alterar Intervalo
            </div>
            <input
              type="text"
              value={quickIntervalInput}
              onChange={(e) => setQuickIntervalInput(e.target.value)}
              autoFocus
              placeholder="Ex: 5s, 1, 5, 15, 60, 240, D..."
              className="w-full h-10 px-3 rounded bg-[#131722] border border-[#2962ff] text-center font-mono text-lg font-bold text-white focus:outline-none"
            />
            <div className="text-[11px] text-[#94a3b8]">
              {resolveQuickIntervalInput(quickIntervalInput) ? (
                <span>
                  Intervalo:{' '}
                  <strong className="text-[#38bdf8]">
                    {resolveQuickIntervalInput(quickIntervalInput)}
                  </strong>{' '}
                  (Enter)
                </span>
              ) : (
                <span>Digite 5s, 1, 5, 15, 60, 240, D, W, M</span>
              )}
            </div>
          </form>
        </div>
      )}

      <CompareModal
        isOpen={compareOpen}
        activeSymbol={activePanel.symbol}
        compareSymbols={compareSymbols}
        onToggleCompareSymbol={handleToggleCompareSymbol}
        onClearCompare={() => setCompareSymbols([])}
        onClose={() => setCompareOpen(false)}
      />

      <IndicatorsModal
        isOpen={indicatorsOpen}
        overlays={overlays}
        onToggle={handleToggleOverlay}
        onClose={() => setIndicatorsOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        currentApiKey={apiKey}
        appearance={appearance}
        onClose={() => setSettingsOpen(false)}
        onApiKeySaved={(next) => setApiKey(next)}
        onAppearanceChange={setAppearance}
      />
    </div>
  );
}

export default App;
