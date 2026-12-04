import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart2,
  Bell,
  Camera,
  CandlestickChart,
  ChevronDown,
  Cloud,
  Columns2,
  FunctionSquare,
  Grid2x2,
  LayoutGrid,
  Maximize2,
  Menu,
  Minimize2,
  PlusCircle,
  Redo2,
  Rewind,
  Rows2,
  Save,
  Search,
  Settings,
  Square,
  Star,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import {
  TIMEFRAME_GROUPS,
  getAssetConfig,
  getSymbolAvatar,
} from '../data/assets';
import {
  ChartAppearanceSettings,
  ChartStyle,
  LayoutMode,
  MultiChartSyncOptions,
  OverlaySettings,
  Timeframe,
} from '../types/market';
import { APPEARANCE_PRESETS } from '../utils/appearancePresets';

interface HeaderProps {
  layout: LayoutMode;
  activeSymbol: string;
  activeTimeframe: Timeframe;
  favoriteTimeframes: Timeframe[];
  chartStyle: ChartStyle;
  syncOptions: MultiChartSyncOptions;
  compareCount: number;
  overlays: OverlaySettings;
  appearance: ChartAppearanceSettings;
  canUndo: boolean;
  canRedo: boolean;
  activeAlertsCount: number;
  isReplayActive: boolean;
  hasSavedTemplate: boolean;
  onOpenSymbolSearch: () => void;
  onOpenCompare: () => void;
  onTimeframeSelect: (tf: Timeframe) => void;
  onToggleFavoriteTimeframe: (tf: Timeframe) => void;
  onChartStyleChange: (style: ChartStyle) => void;
  onOpenIndicators: () => void;
  onOpenAlerts: () => void;
  onToggleReplay: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onLayoutChange: (layout: LayoutMode) => void;
  onToggleSyncOption: (key: keyof MultiChartSyncOptions) => void;
  onApplyPresetTemplate: (templateId: string) => void;
  onSavePersonalTemplate: () => void;
  onLoadPersonalTemplate: () => void;
  onUpdateAppearance: (next: ChartAppearanceSettings) => void;
  onOpenSettings: () => void;
  onTakeScreenshot: () => void;
  onToggleTradingPanel: () => void;
}

const CHART_STYLE_OPTIONS: {
  id: ChartStyle;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'candles', label: 'Velas', icon: CandlestickChart },
  { id: 'hollow', label: 'Velas Vazadas', icon: CandlestickChart },
  { id: 'bars', label: 'Barras (OHLC)', icon: BarChart2 },
  { id: 'heikin_ashi', label: 'Heikin Ashi', icon: CandlestickChart },
  { id: 'line', label: 'Linha', icon: TrendingUp },
  { id: 'line_markers', label: 'Linha com Marcadores', icon: Activity },
  { id: 'stepline', label: 'Linha em Degraus', icon: Activity },
  { id: 'area', label: 'Área', icon: Activity },
  { id: 'hlc_area', label: 'Área HLC', icon: Activity },
  { id: 'baseline', label: 'Linha de Base', icon: TrendingUp },
  { id: 'columns', label: 'Colunas', icon: BarChart2 },
];

const LAYOUT_OPTIONS: {
  id: LayoutMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: '1', label: '1 Gráfico', icon: Square },
  { id: '2-split', label: '2 Lado a Lado (H4 + M1)', icon: Columns2 },
  { id: '2-stack', label: '2 Empilhados', icon: Rows2 },
  { id: '3-grid', label: '3 Gráficos Assimétrico', icon: LayoutGrid },
  { id: '2x2', label: 'Grid 2x2 (4 Gráficos)', icon: Grid2x2 },
  { id: '3x2', label: 'Grid 3x2 (6 Gráficos)', icon: Grid2x2 },
  { id: '4x2', label: 'Grid 4x2 (8 Gráficos)', icon: Grid2x2 },
];

export const Header: React.FC<HeaderProps> = ({
  layout,
  activeSymbol,
  activeTimeframe,
  favoriteTimeframes,
  chartStyle,
  syncOptions,
  compareCount,
  overlays,
  appearance,
  canUndo,
  canRedo,
  activeAlertsCount,
  isReplayActive,
  hasSavedTemplate,
  onOpenSymbolSearch,
  onOpenCompare,
  onTimeframeSelect,
  onToggleFavoriteTimeframe,
  onChartStyleChange,
  onOpenIndicators,
  onOpenAlerts,
  onToggleReplay,
  onUndo,
  onRedo,
  onLayoutChange,
  onToggleSyncOption,
  onApplyPresetTemplate,
  onSavePersonalTemplate,
  onLoadPersonalTemplate,
  onUpdateAppearance,
  onOpenSettings,
  onTakeScreenshot,
  onToggleTradingPanel,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tfOpen, setTfOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const tfRef = useRef<HTMLDivElement>(null);
  const styleRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const cloudRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target))
        setMenuOpen(false);
      if (tfRef.current && !tfRef.current.contains(target)) setTfOpen(false);
      if (styleRef.current && !styleRef.current.contains(target))
        setStyleOpen(false);
      if (layoutRef.current && !layoutRef.current.contains(target))
        setLayoutOpen(false);
      if (cloudRef.current && !cloudRef.current.contains(target))
        setCloudOpen(false);
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const currentAsset = getAssetConfig(activeSymbol);
  const avatar = getSymbolAvatar(activeSymbol);
  const activeStyleMeta =
    CHART_STYLE_OPTIONS.find((s) => s.id === chartStyle) ??
    CHART_STYLE_OPTIONS[0];
  const StyleIcon = activeStyleMeta.icon;
  const activeLayoutMeta =
    LAYOUT_OPTIONS.find((l) => l.id === layout) ?? LAYOUT_OPTIONS[0];
  const LayoutIcon = activeLayoutMeta.icon;

  const activeIndicatorsCount = Object.values(overlays).filter(Boolean).length;

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  return (
    <header className="h-[38px] shrink-0 bg-[#000000] border-b border-[#24262b] px-1.5 flex items-center justify-between gap-1 select-none z-30">
      {/* Left TradingView Supercharts Toolbar */}
      <div className="flex items-center gap-0.5 min-w-0">
        {/* Main Menu Icon */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            title="Menu Principal"
            className="h-7 w-7 rounded-full hover:bg-[#1e2026] flex items-center justify-center text-[#d1d4dc] transition-colors"
          >
            <Menu className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute left-0 top-9 w-60 bg-[#14161c] border border-[#26282e] rounded-md shadow-2xl py-1.5 z-50 text-xs">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
                Preferências Rápidas
              </div>

              <label className="px-3 py-1.5 flex items-center justify-between hover:bg-[#2a2e39] cursor-pointer">
                <span>Linhas de Grade</span>
                <input
                  type="checkbox"
                  checked={appearance.showGrid}
                  onChange={(e) =>
                    onUpdateAppearance({
                      ...appearance,
                      showGrid: e.target.checked,
                    })
                  }
                  className="accent-[#2962ff]"
                />
              </label>

              <label className="px-3 py-1.5 flex items-center justify-between hover:bg-[#2a2e39] cursor-pointer">
                <span>Botões Comprar / Vender</span>
                <input
                  type="checkbox"
                  checked={appearance.showBuySellButtons}
                  onChange={(e) =>
                    onUpdateAppearance({
                      ...appearance,
                      showBuySellButtons: e.target.checked,
                    })
                  }
                  className="accent-[#2962ff]"
                />
              </label>

              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
                Tema do Gráfico
              </div>
              <div className="px-3 py-1 grid grid-cols-2 gap-1.5">
                {APPEARANCE_PRESETS.slice(0, 2).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onUpdateAppearance({ ...preset.settings });
                      setMenuOpen(false);
                    }}
                    className={`px-2 py-1 rounded border text-[11px] font-medium truncate ${
                      appearance.presetId === preset.id
                        ? 'bg-[#2962ff]/20 border-[#2962ff] text-[#93c5fd]'
                        : 'bg-[#131722] border-[#2a2e39] text-[#d1d4dc] hover:bg-[#2a2e39]'
                    }`}
                  >
                    {preset.id === 'smc-clean' ? 'SMC Clean' : 'Dark Clássico'}
                  </button>
                ))}
              </div>

              <div className="my-1 border-t border-[#2a2e39]" />

              <button
                type="button"
                onClick={() => {
                  onOpenSettings();
                  setMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#2a2e39] text-[#d1d4dc]"
              >
                Personalizar Cores & API...
              </button>

              <div className="my-1 border-t border-[#2a2e39]" />
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
                Atalhos do Terminal
              </div>
              <div className="px-3 py-1 space-y-0.5 text-[11px] text-[#787b86]">
                <div className="flex justify-between">
                  <span>Buscar Símbolo</span>
                  <kbd className="font-mono text-[#d1d4dc]">/</kbd>
                </div>
                <div className="flex justify-between">
                  <span>Linha Horizontal</span>
                  <kbd className="font-mono text-[#d1d4dc]">Alt+H</kbd>
                </div>
                <div className="flex justify-between">
                  <span>Raio Horizontal</span>
                  <kbd className="font-mono text-[#d1d4dc]">Alt+J</kbd>
                </div>
                <div className="flex justify-between">
                  <span>Linha Cruzada</span>
                  <kbd className="font-mono text-[#d1d4dc]">Alt+C</kbd>
                </div>
                <div className="flex justify-between">
                  <span>Alerta no Preço</span>
                  <kbd className="font-mono text-[#d1d4dc]">Alt+A</kbd>
                </div>
                <div className="flex justify-between">
                  <span>Resetar Gráfico</span>
                  <kbd className="font-mono text-[#d1d4dc]">Alt+R</kbd>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Symbol Search */}
        <button
          type="button"
          onClick={onOpenSymbolSearch}
          title="Buscar Símbolo (Atalho: /)"
          className="h-7 px-2.5 rounded-full bg-[#16181d] hover:bg-[#22252c] border border-[#2a2d35] flex items-center gap-1.5 text-xs font-bold text-white transition-colors"
        >
          <span
            className="w-4 h-4 rounded-full text-[8px] font-extrabold flex items-center justify-center shrink-0"
            style={{ backgroundColor: avatar.bg, color: avatar.fg }}
          >
            {avatar.code}
          </span>
          <Search className="w-3.5 h-3.5 text-[#787b86] hidden sm:inline" />
          <span className="tracking-wide">{currentAsset.shortName}</span>
        </button>

        {/* Compare / Add Symbol */}
        <button
          type="button"
          onClick={onOpenCompare}
          title="Comparar ou Adicionar Símbolo (SMT)"
          className={`h-7 px-1.5 rounded flex items-center gap-1 text-xs transition-colors ${
            compareCount > 0
              ? 'bg-[#26282e] text-white'
              : 'text-[#94a3b8] hover:text-white hover:bg-[#1e2026]'
          }`}
        >
          <PlusCircle className="w-4 h-4" />
          {compareCount > 0 && (
            <span className="text-[10px] font-bold">{compareCount}</span>
          )}
        </button>

        <span className="w-px h-5 bg-[#24262b] mx-0.5" />

        {/* Pinned Favorite Timeframes */}
        <div className="hidden md:flex items-center gap-0.5">
          {favoriteTimeframes.map((tf) => {
            const active = activeTimeframe === tf;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => onTimeframeSelect(tf)}
                className={`h-7 px-1.5 rounded text-[12px] font-medium transition-colors ${
                  active
                    ? 'text-[#38bdf8] bg-[#22252c] font-bold'
                    : 'text-[#d1d4dc] hover:bg-[#1e2026]'
                }`}
              >
                {tf}
              </button>
            );
          })}
          {!favoriteTimeframes.includes(activeTimeframe) && (
            <span className="h-7 px-1.5 rounded text-[12px] font-semibold text-white bg-[#26282e] flex items-center">
              {activeTimeframe}
            </span>
          )}
        </div>

        {/* Timeframe Dropdown with Star Pinning */}
        <div className="relative" ref={tfRef}>
          <button
            type="button"
            onClick={() => setTfOpen((v) => !v)}
            title="Selecionar intervalo e fixar favoritos (★)"
            className="h-7 px-1.5 rounded hover:bg-[#2a2e39] flex items-center gap-1 text-xs font-semibold text-[#787b86] hover:text-[#d1d4dc] transition-colors"
          >
            <span className="md:hidden text-[#d1d4dc]">{activeTimeframe}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {tfOpen && (
            <div className="absolute left-0 top-9 w-60 bg-[#14161c] border border-[#26282e] rounded-md shadow-2xl py-1.5 z-50 max-h-[440px] overflow-y-auto">
              {TIMEFRAME_GROUPS.map((group) => (
                <div key={group.label} className="py-1">
                  <div className="px-3 py-0.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
                    <span>{group.label}</span>
                    {group.badge && (
                      <span className="px-1.5 py-0.2 rounded bg-[#089981]/20 text-[#34d399] text-[9px] font-bold">
                        {group.badge}
                      </span>
                    )}
                  </div>
                  {group.items.map((tf) => {
                    const active = activeTimeframe === tf;
                    const starred = favoriteTimeframes.includes(tf);
                    return (
                      <div
                        key={tf}
                        className={`px-3 py-1 flex items-center justify-between hover:bg-[#2a2e39] ${
                          active ? 'bg-[#2962ff]/15' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onTimeframeSelect(tf);
                            setTfOpen(false);
                          }}
                          className={`flex-1 text-left text-xs font-medium ${
                            active ? 'text-[#93c5fd] font-bold' : 'text-[#d1d4dc]'
                          }`}
                        >
                          {tf}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteTimeframe(tf)}
                          title={
                            starred
                              ? 'Remover dos favoritos'
                              : 'Fixar na barra superior'
                          }
                          className="p-0.5 rounded hover:bg-[#131722]"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              starred
                                ? 'text-[#f59e0b] fill-[#f59e0b]'
                                : 'text-[#787b86]'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        <span className="w-px h-5 bg-[#2a2e39] mx-0.5" />

        {/* Chart Style */}
        <div className="relative" ref={styleRef}>
          <button
            type="button"
            onClick={() => setStyleOpen((v) => !v)}
            title={`Estilo do Gráfico: ${activeStyleMeta.label}`}
            className="h-7 px-1.5 rounded hover:bg-[#2a2e39] flex items-center gap-1 text-xs text-[#d1d4dc] transition-colors"
          >
            <StyleIcon className="w-4 h-4" />
            <ChevronDown className="w-3 h-3 text-[#787b86]" />
          </button>

          {styleOpen && (
            <div className="absolute left-0 top-9 w-48 bg-[#1e222d] border border-[#2a2e39] rounded-md shadow-2xl py-1 z-50">
              {CHART_STYLE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = chartStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChartStyleChange(opt.id);
                      setStyleOpen(false);
                    }}
                    className={`w-full px-3 py-1.5 flex items-center gap-2.5 text-xs text-left transition-colors ${
                      selected
                        ? 'bg-[#2962ff]/20 text-[#93c5fd] font-semibold'
                        : 'text-[#d1d4dc] hover:bg-[#2a2e39]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <span className="w-px h-5 bg-[#2a2e39] mx-0.5" />

        {/* fx Indicadores */}
        <button
          type="button"
          onClick={onOpenIndicators}
          title="Indicadores, Métricas e Estratégias"
          className="h-7 px-2 rounded hover:bg-[#2a2e39] flex items-center gap-1.5 text-xs font-medium text-[#d1d4dc] transition-colors"
        >
          <FunctionSquare className="w-4 h-4" />
          <span className="hidden md:inline">Indicadores</span>
          {activeIndicatorsCount > 1 && (
            <span className="px-1 rounded-full bg-[#2962ff]/20 text-[#93c5fd] text-[10px] font-bold tabular-nums">
              {activeIndicatorsCount}
            </span>
          )}
        </button>

        <span className="w-px h-5 bg-[#2a2e39] mx-0.5" />

        {/* Alerta & Replay */}
        <button
          type="button"
          onClick={onOpenAlerts}
          title="Criar / Gerenciar Alertas (Alt+A)"
          className="h-7 px-2 rounded hover:bg-[#2a2e39] flex items-center gap-1.5 text-xs font-medium text-[#d1d4dc] transition-colors"
        >
          <Bell className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Alerta</span>
          {activeAlertsCount > 0 && (
            <span className="px-1 rounded-full bg-[#f59e0b]/25 text-[#fbbf24] text-[10px] font-bold tabular-nums">
              {activeAlertsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleReplay}
          title="Replay de Barras"
          className={`h-7 px-2 rounded flex items-center gap-1.5 text-xs font-medium transition-colors ${
            isReplayActive
              ? 'bg-[#2962ff] text-white'
              : 'text-[#d1d4dc] hover:bg-[#2a2e39]'
          }`}
        >
          <Rewind className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Replay</span>
        </button>

        <span className="hidden md:block w-px h-5 bg-[#2a2e39] mx-0.5" />

        {/* Undo / Redo */}
        <div className="hidden md:flex items-center gap-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Desfazer (Ctrl+Z)"
            className="h-7 w-7 rounded hover:bg-[#2a2e39] flex items-center justify-center text-[#d1d4dc] disabled:opacity-30 disabled:pointer-events-none"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Refazer (Ctrl+Y)"
            className="h-7 w-7 rounded hover:bg-[#2a2e39] flex items-center justify-center text-[#d1d4dc] disabled:opacity-30 disabled:pointer-events-none"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right Toolbar: Layouts + Sync, Cloud "Meu Layout", Settings, Fullscreen, Snapshot */}
      <div className="flex items-center gap-0.5">
        {/* Layout Selector + Sync */}
        <div className="relative" ref={layoutRef}>
          <button
            type="button"
            onClick={() => setLayoutOpen((v) => !v)}
            title={`Layout: ${activeLayoutMeta.label}`}
            className="h-7 px-2 rounded hover:bg-[#2a2e39] flex items-center gap-1 text-xs text-[#d1d4dc] transition-colors"
          >
            <LayoutIcon className="w-4 h-4" />
            <ChevronDown className="w-3 h-3 text-[#787b86]" />
          </button>

          {layoutOpen && (
            <div className="absolute right-0 top-9 w-60 bg-[#1e222d] border border-[#2a2e39] rounded-md shadow-2xl py-1 z-50">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
                Selecionar Layout
              </div>
              {LAYOUT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = layout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onLayoutChange(opt.id);
                      setLayoutOpen(false);
                    }}
                    className={`w-full px-3 py-1.5 flex items-center gap-2 text-xs text-left transition-colors ${
                      active
                        ? 'bg-[#2962ff]/20 text-[#93c5fd] font-semibold'
                        : 'text-[#d1d4dc] hover:bg-[#2a2e39]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}

              <div className="my-1 border-t border-[#2a2e39]" />
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
                Sincronizar no Layout
              </div>

              {(
                [
                  { key: 'symbol', label: 'Símbolo' },
                  { key: 'crosshair', label: 'Crosshair' },
                  { key: 'interval', label: 'Intervalo' },
                ] as { key: keyof MultiChartSyncOptions; label: string }[]
              ).map((item) => (
                <label
                  key={item.key}
                  className="px-3 py-1.5 flex items-center justify-between text-xs text-[#d1d4dc] hover:bg-[#2a2e39] cursor-pointer"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={syncOptions[item.key]}
                    onChange={() => onToggleSyncOption(item.key)}
                    className="accent-[#2962ff] w-3.5 h-3.5"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Cloud Save / Layout Name */}
        <div className="relative" ref={cloudRef}>
          <button
            type="button"
            onClick={() => setCloudOpen((v) => !v)}
            title="Gerenciar Layout Salvo e Workspaces"
            className="h-7 px-2 rounded hover:bg-[#2a2e39] flex items-center gap-1.5 text-xs text-[#d1d4dc] transition-colors"
          >
            <Cloud className="w-4 h-4 text-[#787b86]" />
            <span className="hidden lg:inline font-medium">Meu Layout</span>
            <ChevronDown className="w-3 h-3 text-[#787b86]" />
          </button>

          {cloudOpen && (
            <div className="absolute right-0 top-9 w-56 bg-[#1e222d] border border-[#2a2e39] rounded-md shadow-2xl py-1 z-50 text-xs">
              <button
                type="button"
                onClick={() => {
                  onSavePersonalTemplate();
                  setCloudOpen(false);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 text-left text-[#34d399] hover:bg-[#2a2e39] font-medium"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar Layout Atual</span>
              </button>

              {hasSavedTemplate && (
                <button
                  type="button"
                  onClick={() => {
                    onLoadPersonalTemplate();
                    setCloudOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[#93c5fd] hover:bg-[#2a2e39] font-medium"
                >
                  Restaurar Meu Layout Salvo
                </button>
              )}

              <div className="my-1 border-t border-[#2a2e39]" />
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
                Workspaces Prontos
              </div>

              {[
                { id: 'superchart', label: 'Superchart 15m Limpo' },
                { id: 'scalp-sec', label: 'Scalp Segundos (5s + 1m)' },
                { id: 'smc-h4m1', label: 'Institucional SMC (H4 + M1)' },
                { id: 'forex-4x', label: 'Mesa 4x Forex Majors' },
                { id: 'desk-8x', label: 'Mesa 8 Gráficos' },
              ].map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onApplyPresetTemplate(tpl.id);
                    setCloudOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[#d1d4dc] hover:bg-[#2a2e39]"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="w-px h-5 bg-[#2a2e39] mx-0.5" />

        <button
          type="button"
          onClick={onOpenSettings}
          title="Configurações do Gráfico"
          className="h-7 w-7 rounded hover:bg-[#2a2e39] flex items-center justify-center text-[#d1d4dc]"
        >
          <Settings className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
          className="hidden sm:flex h-7 w-7 rounded hover:bg-[#2a2e39] items-center justify-center text-[#d1d4dc]"
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onTakeScreenshot}
          title="Tirar uma foto do gráfico (PNG sem marca d'água)"
          className="h-7 w-7 rounded hover:bg-[#1e2026] flex items-center justify-center text-[#d1d4dc]"
        >
          <Camera className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleTradingPanel}
          title="Abrir / Fechar Painel de Negociação, Rastreador e Diário"
          className="ml-0.5 h-7 px-3 rounded-full bg-[#16181d] hover:bg-[#242730] border border-[#2f323b] text-xs font-medium text-white transition-colors"
        >
          Trade
        </button>
      </div>
    </header>
  );
};
