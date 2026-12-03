import React, { useEffect, useState } from 'react';
import { Crown, Search, Sparkles, TrendingUp, X } from 'lucide-react';
import { OverlaySettings } from '../types/market';

interface IndicatorsModalProps {
  isOpen: boolean;
  overlays: OverlaySettings;
  onToggle: (key: keyof OverlaySettings) => void;
  onClose: () => void;
}

interface IndicatorItem {
  key: keyof OverlaySettings;
  title: string;
  description: string;
  color: string;
  group: 'smc' | 'tech';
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
    key: 'volume',
    title: 'Volume',
    description: 'Histograma de volume negociado na base do gráfico',
    color: '#089981',
    group: 'tech',
  },
  {
    key: 'ema20',
    title: 'Média Móvel Exponencial (EMA 20)',
    description: 'Tendência curta de 20 períodos',
    color: '#2962ff',
    group: 'tech',
  },
  {
    key: 'ema50',
    title: 'Média Móvel Exponencial (EMA 50)',
    description: 'Estrutura intermediária de 50 períodos',
    color: '#f59e0b',
    group: 'tech',
  },
  {
    key: 'ema200',
    title: 'Média Móvel Exponencial (EMA 200)',
    description: 'Filtro institucional de tendência macro',
    color: '#e11d48',
    group: 'tech',
  },
  {
    key: 'bollinger',
    title: 'Bandas de Bollinger (20, 2)',
    description: 'Envelope de volatilidade ±2 desvios padrão',
    color: '#06b6d4',
    group: 'tech',
  },
  {
    key: 'vwap',
    title: 'VWAP Intraday',
    description: 'Preço médio ponderado pelo volume (reset diário UTC)',
    color: '#ec4899',
    group: 'tech',
  },
  {
    key: 'supertrend',
    title: 'Supertrend (10, 3)',
    description: 'Trailing stop adaptativo baseado em ATR',
    color: '#22c55e',
    group: 'tech',
  },
  {
    key: 'rsi',
    title: 'Índice de Força Relativa (RSI 14)',
    description: 'Sub-painel sincronizado com zonas 70 / 30',
    color: '#a855f7',
    group: 'tech',
  },
  {
    key: 'macd',
    title: 'MACD (12, 26, 9)',
    description: 'Sub-painel sincronizado com Linha, Sinal e Histograma',
    color: '#3b82f6',
    group: 'tech',
  },
];

export const IndicatorsModal: React.FC<IndicatorsModalProps> = ({
  isOpen,
  overlays,
  onToggle,
  onClose,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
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
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
  );
  const smcList = matches.filter((m) => m.group === 'smc');
  const techList = matches.filter((m) => m.group === 'tech');

  const renderRow = (item: IndicatorItem) => {
    const active = overlays[item.key];
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => onToggle(item.key)}
        className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#2a2e39]/70 transition-colors ${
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
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-start justify-center pt-14 p-4"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#1e222d] border border-[#2a2e39] rounded-lg shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 border-b border-[#2a2e39] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#d1d4dc]">
              Indicadores & Overlays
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
            placeholder="Buscar indicador (MACD, Supertrend, EMA, RSI, CRT)..."
            autoFocus
            className="w-full bg-transparent text-xs text-[#d1d4dc] placeholder-[#787b86] focus:outline-none"
          />
        </div>

        <div className="max-h-[440px] overflow-y-auto divide-y divide-[#2a2e39]/60">
          {smcList.length > 0 && (
            <div>
              <div className="px-4 py-1.5 bg-[#131722]/70 text-[10px] font-bold uppercase tracking-wider text-[#787b86] flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-[#f59e0b]" />
                <span>Institucional (SMC / CRT)</span>
              </div>
              <div className="divide-y divide-[#2a2e39]/50">
                {smcList.map(renderRow)}
              </div>
            </div>
          )}

          {techList.length > 0 && (
            <div>
              <div className="px-4 py-1.5 bg-[#131722]/70 text-[10px] font-bold uppercase tracking-wider text-[#787b86] flex items-center gap-1.5">
                <TrendingUp className="w-3 h-3 text-[#2962ff]" />
                <span>Indicadores Técnicos</span>
              </div>
              <div className="divide-y divide-[#2a2e39]/50">
                {techList.map(renderRow)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
