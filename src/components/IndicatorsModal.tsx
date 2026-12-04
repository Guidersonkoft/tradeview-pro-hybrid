import React, { useEffect, useState } from 'react';
import { Activity, Crown, Layers, Search, Sparkles, TrendingUp, X } from 'lucide-react';
import { OverlaySettings } from '../types/market';

interface IndicatorsModalProps {
  isOpen: boolean;
  overlays: OverlaySettings;
  onToggle: (key: keyof OverlaySettings) => void;
  onClose: () => void;
}

type IndicatorGroup = 'smc' | 'trend' | 'volatility' | 'oscillators';

interface IndicatorItem {
  key: keyof OverlaySettings;
  title: string;
  description: string;
  color: string;
  group: IndicatorGroup;
}

const INDICATOR_ITEMS: IndicatorItem[] = [
  {
    key: 'sessions',
    title: 'Sessões / Killzones',
    description: 'Faixas de liquidez Ásia, Londres e Nova York (UTC)',
    color: '#f59e0b',
    group: 'smc',
  },
  {
    key: 'crt',
    title: 'CRT H4 (Candle Range Theory)',
    description: 'Máxima, Equilíbrio 50% e Mínima do candle H4 anterior',
    color: '#38bdf8',
    group: 'smc',
  },
  {
    key: 'fvg',
    title: 'FVG & IFVG Automáticos',
    description: 'Fair Value Gaps de 3 candles e inversões (IFVG)',
    color: '#a855f7',
    group: 'smc',
  },
  {
    key: 'pdhl',
    title: 'PDH / PDL (Dia Anterior)',
    description: 'Máxima e mínima da sessão diária anterior',
    color: '#eab308',
    group: 'smc',
  },
  {
    key: 'pivots',
    title: 'Pontos Pivô (Clássico P/R1/R2/S1/S2)',
    description: 'Níveis diários clássicos de suporte e resistência',
    color: '#cbd5e1',
    group: 'smc',
  },
  {
    key: 'ema9',
    title: 'Média Móvel Exponencial (EMA 9)',
    description: 'Momentum rápido de 9 períodos',
    color: '#38bdf8',
    group: 'trend',
  },
  {
    key: 'ema20',
    title: 'Média Móvel Exponencial (EMA 20)',
    description: 'Tendência curta de 20 períodos',
    color: '#2962ff',
    group: 'trend',
  },
  {
    key: 'ema50',
    title: 'Média Móvel Exponencial (EMA 50)',
    description: 'Estrutura intermediária de 50 períodos',
    color: '#f59e0b',
    group: 'trend',
  },
  {
    key: 'ema200',
    title: 'Média Móvel Exponencial (EMA 200)',
    description: 'Filtro institucional de tendência macro',
    color: '#e11d48',
    group: 'trend',
  },
  {
    key: 'sma20',
    title: 'Média Móvel Simples (SMA 20)',
    description: 'Média aritmética de 20 períodos',
    color: '#34d399',
    group: 'trend',
  },
  {
    key: 'sma50',
    title: 'Média Móvel Simples (SMA 50)',
    description: 'Média aritmética de 50 períodos',
    color: '#fb923c',
    group: 'trend',
  },
  {
    key: 'sma200',
    title: 'Média Móvel Simples (SMA 200)',
    description: 'Referência clássica institucional de 200 dias',
    color: '#f43f5e',
    group: 'trend',
  },
  {
    key: 'vwap',
    title: 'VWAP Intraday',
    description: 'Preço médio ponderado pelo volume (reset diário UTC)',
    color: '#ec4899',
    group: 'trend',
  },
  {
    key: 'supertrend',
    title: 'Supertrend (10, 3)',
    description: 'Trailing stop adaptativo baseado em ATR',
    color: '#22c55e',
    group: 'trend',
  },
  {
    key: 'ichimoku',
    title: 'Nuvem de Ichimoku (9, 26, 52)',
    description: 'Tenkan-sen, Kijun-sen, Senkou Span A e B',
    color: '#14b8a6',
    group: 'trend',
  },
  {
    key: 'psar',
    title: 'Parabolic SAR (0.02, 0.2)',
    description: 'Pontos de reversão e trailing parabólico',
    color: '#fbbf24',
    group: 'trend',
  },
  {
    key: 'bollinger',
    title: 'Bandas de Bollinger (20, 2)',
    description: 'Envelope de volatilidade ±2 desvios padrão',
    color: '#06b6d4',
    group: 'volatility',
  },
  {
    key: 'donchian',
    title: 'Canais de Donchian (20)',
    description: 'Canal de máximas e mínimas de 20 períodos',
    color: '#6366f1',
    group: 'volatility',
  },
  {
    key: 'keltner',
    title: 'Canais de Keltner (20, 1.5 ATR)',
    description: 'Envelope EMA ± múltiplo de ATR',
    color: '#8b5cf6',
    group: 'volatility',
  },
  {
    key: 'volume',
    title: 'Volume',
    description: 'Histograma de volume negociado na base do gráfico',
    color: '#089981',
    group: 'oscillators',
  },
  {
    key: 'rsi',
    title: 'Índice de Força Relativa (RSI 14)',
    description: 'Sub-painel sincronizado com zonas 70 / 30',
    color: '#a855f7',
    group: 'oscillators',
  },
  {
    key: 'macd',
    title: 'MACD (12, 26, 9)',
    description: 'Sub-painel sincronizado com Linha, Sinal e Histograma',
    color: '#3b82f6',
    group: 'oscillators',
  },
  {
    key: 'stoch',
    title: 'Estocástico (14, 3)',
    description: 'Sub-painel sincronizado %K / %D com zonas 80 / 20',
    color: '#f59e0b',
    group: 'oscillators',
  },
  {
    key: 'atr',
    title: 'Average True Range (ATR 14)',
    description: 'Sub-painel sincronizado de volatilidade em preço',
    color: '#ef4444',
    group: 'oscillators',
  },
];

const CATEGORY_TABS: { id: 'all' | IndicatorGroup; label: string }[] = [
  { id: 'all', label: 'Todos (24)' },
  { id: 'smc', label: 'SMC / CRT' },
  { id: 'trend', label: 'Médias & Tendência' },
  { id: 'volatility', label: 'Canais' },
  { id: 'oscillators', label: 'Osciladores' },
];

const GROUP_HEADERS: Record<
  IndicatorGroup,
  { title: string; icon: React.ComponentType<{ className?: string }>; color: string }
> = {
  smc: { title: 'Institucional (SMC / CRT / Pivôs)', icon: Sparkles, color: 'text-[#f59e0b]' },
  trend: { title: 'Médias Móveis & Tendência', icon: TrendingUp, color: 'text-[#2962ff]' },
  volatility: { title: 'Canais & Volatilidade', icon: Layers, color: 'text-[#06b6d4]' },
  oscillators: { title: 'Osciladores & Volume (Sub-painéis)', icon: Activity, color: 'text-[#a855f7]' },
};

export const IndicatorsModal: React.FC<IndicatorsModalProps> = ({
  isOpen,
  overlays,
  onToggle,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | IndicatorGroup>('all');

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setGroupFilter('all');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const matches = INDICATOR_ITEMS.filter(
    (item) =>
      (groupFilter === 'all' || item.group === groupFilter) &&
      (!q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q))
  );

  const renderRow = (item: IndicatorItem) => {
    const active = overlays[item.key];
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => onToggle(item.key)}
        className={`w-full px-4 py-2 flex items-center justify-between gap-3 text-left hover:bg-[#2a2e39]/70 transition-colors ${
          active ? 'bg-[#2962ff]/10' : ''
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
            style={{ backgroundColor: item.color }}
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#d1d4dc]">
              {item.title}
            </div>
            <div className="text-[11px] text-[#787b86] truncate">
              {item.description}
            </div>
          </div>
        </div>

        <span
          className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
            active ? 'bg-[#2962ff] justify-end' : 'bg-[#131722] justify-start'
          }`}
        >
          <span className="w-4 h-4 rounded-full bg-white shadow" />
        </span>
      </button>
    );
  };

  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-start justify-center pt-12 p-4"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#1e222d] border border-[#2a2e39] rounded-lg shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 border-b border-[#2a2e39] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#d1d4dc]">
              Indicadores, Métricas e Estratégias
            </h2>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#f59e0b]/15 text-[#fbbf24] text-[10px] font-bold">
              <Crown className="w-3 h-3" />
              <span>Ilimitados</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#787b86] hover:text-[#d1d4dc] p-1 rounded hover:bg-[#2a2e39]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-[#2a2e39] flex items-center gap-2 bg-[#131722]">
          <Search className="w-4 h-4 text-[#787b86] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar indicador (Ichimoku, Donchian, Keltner, SMA, Estocástico, ATR)..."
            autoFocus
            className="w-full bg-transparent text-xs text-[#d1d4dc] placeholder-[#787b86] focus:outline-none"
          />
        </div>

        <div className="px-4 py-2 border-b border-[#2a2e39] flex items-center gap-1.5 overflow-x-auto bg-[#181b24]">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setGroupFilter(cat.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
                groupFilter === cat.id
                  ? 'bg-[#2962ff] text-white'
                  : 'bg-[#131722] text-[#787b86] hover:text-[#d1d4dc]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="max-h-[430px] overflow-y-auto divide-y divide-[#2a2e39]/60">
          {(['smc', 'trend', 'volatility', 'oscillators'] as IndicatorGroup[]).map(
            (grp) => {
              const items = matches.filter((m) => m.group === grp);
              if (items.length === 0) return null;
              const meta = GROUP_HEADERS[grp];
              const Icon = meta.icon;
              return (
                <div key={grp}>
                  <div className="px-4 py-1.5 bg-[#131722]/70 text-[10px] font-bold uppercase tracking-wider text-[#787b86] flex items-center gap-1.5">
                    <Icon className={`w-3 h-3 ${meta.color}`} />
                    <span>{meta.title}</span>
                  </div>
                  <div className="divide-y divide-[#2a2e39]/50">
                    {items.map(renderRow)}
                  </div>
                </div>
              );
            }
          )}
        </div>
      </div>
    </div>
  );
};
