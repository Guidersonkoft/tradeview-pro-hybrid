import React, { useMemo, useState } from 'react';
import { ChevronDown, Plus, Search, X } from 'lucide-react';
import {
  formatPrice,
  getAssetConfig,
  getSymbolAvatar,
} from '../data/assets';
import { sampleContinuousSpot } from '../services/twelveDataService';
import { TickerSnapshot } from '../types/market';

interface WatchlistPanelProps {
  activeSymbol: string;
  watchlistSymbols: string[];
  tickers: Record<string, TickerSnapshot>;
  onSelectSymbol: (symbol: string) => void;
  onRemoveFromWatchlist: (symbol: string) => void;
  onOpenSymbolSearch: () => void;
}

function getGaugeRating(changePct: number): {
  label: string;
  color: string;
  angleDeg: number;
} {
  const clamped = Math.max(-2.0, Math.min(2.0, changePct));
  const angleDeg = (clamped / 2.0) * 72;
  if (changePct >= 1.0)
    return { label: 'Compra Forte', color: '#2962ff', angleDeg };
  if (changePct >= 0.25)
    return { label: 'Compra', color: '#38bdf8', angleDeg };
  if (changePct <= -1.0)
    return { label: 'Venda Forte', color: '#f23645', angleDeg };
  if (changePct <= -0.25)
    return { label: 'Venda', color: '#fb923c', angleDeg };
  return { label: 'Neutro', color: '#787b86', angleDeg };
}

function getCategoryMeta(category: string): string {
  switch (category) {
    case 'metal':
      return 'Commodity · CFD';
    case 'index':
      return 'Índice · CFD';
    case 'futures':
      return 'Futuros · CME';
    case 'crypto':
      return 'Cripto · Spot';
    case 'etf':
      return 'ETF · Bolsa';
    default:
      return 'Forex · Spot';
  }
}

export const WatchlistPanel: React.FC<WatchlistPanelProps> = ({
  activeSymbol,
  watchlistSymbols,
  tickers,
  onSelectSymbol,
  onRemoveFromWatchlist,
  onOpenSymbolSearch,
}) => {
  const [filter, setFilter] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const items = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return watchlistSymbols
      .map((sym) => getAssetConfig(sym))
      .filter((a) => {
        if (!q) return true;
        return (
          a.symbol.toLowerCase().includes(q) ||
          a.shortName.toLowerCase().includes(q) ||
          a.displayName.toLowerCase().includes(q)
        );
      });
  }, [watchlistSymbols, filter]);

  const activeAsset = getAssetConfig(activeSymbol);
  const activeAvatar = getSymbolAvatar(activeSymbol);
  const activeSnap = tickers[activeAsset.symbol];
  const spotPrice = activeSnap?.price ?? activeAsset.basePrice;
  const openPrice = activeSnap?.openPrice ?? activeAsset.basePrice;
  const highPrice = activeSnap?.highPrice ?? Math.max(spotPrice, openPrice);
  const lowPrice = activeSnap?.lowPrice ?? Math.min(spotPrice, openPrice);
  const changePct = activeSnap?.changePercent ?? 0;
  const priceDiff = spotPrice - openPrice;
  const rangeSpan = Math.max(activeAsset.tickSize, highPrice - lowPrice);
  const rangePosPct = Math.min(
    100,
    Math.max(0, ((spotPrice - lowPrice) / rangeSpan) * 100)
  );
  const gauge = getGaugeRating(changePct);

  const quoteUnit =
    activeAsset.category === 'metal' ||
    activeAsset.category === 'index' ||
    activeAsset.category === 'futures' ||
    activeAsset.category === 'etf' ||
    activeAsset.category === 'crypto' ||
    activeAsset.shortName.endsWith('USD')
      ? 'USD'
      : activeAsset.shortName.length >= 6
        ? activeAsset.shortName.slice(-3)
        : 'USD';

  const rad = ((gauge.angleDeg - 90) * Math.PI) / 180;
  const needleX = 80 + Math.cos(rad) * 40;
  const needleY = 70 + Math.sin(rad) * 40;

  const { performanceStats, low52, high52, range52Pct } = useMemo(() => {
    const nowSec = Math.floor(Date.now() / 1000);
    const jan1Sec = Math.floor(
      Date.UTC(new Date().getUTCFullYear(), 0, 1) / 1000
    );
    const horizons: { label: string; refSec: number }[] = [
      { label: '1W', refSec: nowSec - 7 * 86400 },
      { label: '1M', refSec: nowSec - 30 * 86400 },
      { label: '3M', refSec: nowSec - 90 * 86400 },
      { label: '6M', refSec: nowSec - 180 * 86400 },
      { label: 'YTD', refSec: Math.min(nowSec - 86400, jan1Sec) },
      { label: '1Y', refSec: nowSec - 365 * 86400 },
    ];
    const anchorNow = sampleContinuousSpot(activeAsset.symbol, nowSec);
    const scaleRatio = anchorNow > 0 ? spotPrice / anchorNow : 1;

    let minYr = Math.min(lowPrice, spotPrice);
    let maxYr = Math.max(highPrice, spotPrice);
    const stats = horizons.map((h) => {
      const refSpot =
        sampleContinuousSpot(activeAsset.symbol, h.refSec) * scaleRatio;
      minYr = Math.min(minYr, refSpot * 0.96);
      maxYr = Math.max(maxYr, refSpot * 1.04);
      const pct = refSpot > 0 ? ((spotPrice - refSpot) / refSpot) * 100 : 0;
      return {
        label: h.label,
        pct,
      };
    });

    const span52 = Math.max(activeAsset.tickSize, maxYr - minYr);
    const pct52 = Math.min(100, Math.max(0, ((spotPrice - minYr) / span52) * 100));

    return {
      performanceStats: stats,
      low52: minYr,
      high52: maxYr,
      range52Pct: pct52,
    };
  }, [activeAsset.symbol, activeAsset.tickSize, spotPrice, lowPrice, highPrice]);

  return (
    <div className="flex flex-col h-full bg-[#000000]">
      {/* TradingView "Lista v  +  🔍" Header */}
      <div className="h-9 px-3 border-b border-[#24262b] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 text-xs font-semibold text-white">
          <span>Lista</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#787b86]" />
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSymbolSearch}
            title="Adicionar símbolo à Lista"
            className="w-6 h-6 rounded hover:bg-[#1a1c22] flex items-center justify-center text-[#d1d4dc] transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              if (searchOpen) setFilter('');
            }}
            title="Filtrar símbolos na Lista"
            className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
              searchOpen || filter
                ? 'bg-[#22252c] text-white'
                : 'text-[#d1d4dc] hover:bg-[#1a1c22]'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {(searchOpen || filter.length > 0) && (
        <div className="px-2.5 py-1.5 border-b border-[#24262b] shrink-0">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#787b86] absolute left-2 pointer-events-none" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filtrar..."
              autoFocus
              className="w-full h-7 pl-7 pr-6 rounded bg-[#14161c] border border-[#2a2d35] text-xs text-white placeholder-[#787b86] focus:outline-none focus:border-[#4b5563]"
            />
            {filter && (
              <button
                type="button"
                onClick={() => setFilter('')}
                className="absolute right-1.5 text-[#787b86] hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4 TradingView Columns: Símbolo | Preço | Var | Var% */}
      <div className="px-3 py-1.5 border-b border-[#24262b] grid grid-cols-12 text-[10px] font-medium text-[#787b86] shrink-0">
        <span className="col-span-4">Símbolo</span>
        <span className="col-span-3 text-right">Preço</span>
        <span className="col-span-2 text-right">Var</span>
        <span className="col-span-3 text-right">Var%</span>
      </div>

      {/* Watchlist Symbol Rows */}
      <div className="flex-1 overflow-y-auto py-1 space-y-0.5">
        {items.map((asset) => {
          const snap = tickers[asset.symbol];
          const price = snap?.price ?? asset.basePrice;
          const open = snap?.openPrice ?? asset.basePrice;
          const diff = price - open;
          const change = snap?.changePercent ?? 0;
          const isPositive = change >= 0;
          const isSelected =
            asset.symbol.toUpperCase() === activeSymbol.toUpperCase();
          const av = getSymbolAvatar(asset.symbol);

          return (
            <div
              key={asset.symbol}
              className={`group mx-1.5 px-2 py-1.5 rounded-md grid grid-cols-12 items-center transition-colors ${
                isSelected
                  ? 'bg-[#14161c] border border-[#d1d4dc]/55'
                  : 'border border-transparent hover:bg-[#14161c]/70'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectSymbol(asset.symbol)}
                className="col-span-9 grid grid-cols-9 items-center text-left min-w-0"
              >
                <div className="col-span-4 flex items-center gap-1.5 min-w-0 pr-1">
                  <span
                    className="w-4 h-4 rounded-full text-[8px] font-extrabold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: av.bg, color: av.fg }}
                  >
                    {av.code}
                  </span>
                  <span
                    className={`text-[11px] font-bold truncate ${
                      isSelected ? 'text-white' : 'text-[#d1d4dc]'
                    }`}
                  >
                    {asset.shortName}
                  </span>
                </div>

                <div className="col-span-3 text-right font-mono text-[11px] text-[#d1d4dc] tabular-nums">
                  {formatPrice(price, asset.decimals)}
                </div>

                <div
                  className={`col-span-2 text-right font-mono text-[10px] tabular-nums ${
                    isPositive ? 'text-[#089981]' : 'text-[#f23645]'
                  }`}
                >
                  {diff >= 0 ? '+' : ''}
                  {diff.toFixed(Math.min(2, asset.decimals))}
                </div>
              </button>

              <div className="col-span-3 flex items-center justify-end gap-1 font-mono text-[11px] font-semibold tabular-nums">
                <span
                  className={isPositive ? 'text-[#089981]' : 'text-[#f23645]'}
                >
                  {isPositive ? '+' : ''}
                  {change.toFixed(2)}%
                </span>
                {watchlistSymbols.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveFromWatchlist(asset.symbol)}
                    title="Remover da Lista"
                    className="hidden group-hover:flex p-0.5 rounded text-[#787b86] hover:text-[#f23645]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* TradingView Symbol Details + Volume + Ranges + Performance + Gauge */}
      <div className="p-3 border-t border-[#24262b] bg-[#000000] space-y-2.5 shrink-0 max-h-[60%] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-7 h-7 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0"
              style={{ backgroundColor: activeAvatar.bg, color: activeAvatar.fg }}
            >
              {activeAvatar.code}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white leading-tight">
                {activeAsset.shortName}
              </div>
              <div className="text-[10px] text-[#94a3b8] truncate max-w-[195px]">
                {activeAsset.displayName} · {activeAsset.exchange}
              </div>
              <div className="text-[10px] text-[#64748b]">
                {getCategoryMeta(activeAsset.category)}
              </div>
            </div>
          </div>
        </div>

        {/* Large Spot Price Readout */}
        <div>
          <div className="flex items-baseline gap-1.5 font-mono tabular-nums flex-wrap">
            <span className="text-[22px] font-bold text-white leading-none">
              {formatPrice(spotPrice, activeAsset.decimals)}
            </span>
            <span className="text-[10px] text-[#94a3b8] font-sans font-semibold">
              {quoteUnit}
            </span>
            <span
              className={`text-xs font-semibold ${
                changePct >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
              }`}
            >
              {priceDiff >= 0 ? '+' : ''}
              {formatPrice(priceDiff, activeAsset.decimals)} (
              {changePct >= 0 ? '+' : ''}
              {changePct.toFixed(2)}%)
            </span>
          </div>
          <div className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#089981] font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[#089981]" />
            <span>Mercado aberto</span>
          </div>
        </div>

        {/* Volume Split Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[#787b86]">
            <span>Volume</span>
            <span>Volume médio (10D)</span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-[#d1d4dc] tabular-nums">
            <span>524,85 K</span>
            <span>803,31 K</span>
          </div>
          <div className="h-1 rounded-full bg-[#24262b] overflow-hidden flex">
            <div className="h-full bg-[#f23645]" style={{ width: '42%' }} />
            <div className="h-full bg-[#2962ff]" style={{ width: '58%' }} />
          </div>
        </div>

        {/* Intervalo do Dia + Intervalo de 52 Semanas */}
        <div className="space-y-2">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#d1d4dc] tabular-nums">
              <span>{formatPrice(lowPrice, activeAsset.decimals)}</span>
              <span className="font-sans text-[10px] text-[#787b86]">
                Intervalo do Dia
              </span>
              <span>{formatPrice(highPrice, activeAsset.decimals)}</span>
            </div>
            <div className="h-1 rounded-full bg-[#24262b] relative">
              <div
                className="h-full bg-[#089981]/60 rounded-full"
                style={{ width: `${rangePosPct}%` }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#34d399]"
                style={{ left: `${rangePosPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#d1d4dc] tabular-nums">
              <span>{formatPrice(low52, activeAsset.decimals)}</span>
              <span className="font-sans text-[10px] text-[#787b86]">
                Intervalo de 52 semanas
              </span>
              <span>{formatPrice(high52, activeAsset.decimals)}</span>
            </div>
            <div className="h-1 rounded-full bg-[#24262b] relative">
              <div
                className="h-full bg-[#2962ff]/70 rounded-full"
                style={{ width: `${range52Pct}%` }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#93c5fd]"
                style={{ left: `${range52Pct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Desempenho (1W - 1Y) matching screenshot */}
        <div className="pt-2 border-t border-[#24262b] space-y-1.5">
          <div className="text-[11px] font-medium text-[#d1d4dc]">
            Desempenho
          </div>
          <div className="grid grid-cols-3 gap-1">
            {performanceStats.map((item) => {
              const pos = item.pct >= 0;
              return (
                <div
                  key={item.label}
                  className={`rounded px-1.5 py-1.5 text-center border ${
                    pos
                      ? 'bg-[#10332a] border-[#184c3e] text-[#34d399]'
                      : 'bg-[#3e161b] border-[#571f26] text-[#f87171]'
                  }`}
                >
                  <div className="text-[10px] font-mono font-semibold tabular-nums leading-tight">
                    {pos ? '+' : ''}
                    {item.pct.toFixed(2)}%
                  </div>
                  <div className="text-[9px] text-[#cbd5e1] font-medium mt-0.5">
                    {item.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* TradingView Resumo Técnico Speedometer Gauge */}
        <div className="pt-2 border-t border-[#24262b] flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#787b86]">
              Resumo Técnico
            </div>
            <div
              className="text-xs font-bold mt-0.5"
              style={{ color: gauge.color }}
            >
              {gauge.label}
            </div>
          </div>

          <svg
            width="110"
            height="58"
            viewBox="0 0 160 84"
            className="shrink-0"
            aria-label={`Resumo Técnico: ${gauge.label}`}
          >
            <path
              d="M 22 70 A 58 58 0 0 1 39 29"
              fill="none"
              stroke="#f23645"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 43 25 A 58 58 0 0 1 68 13"
              fill="none"
              stroke="#fb923c"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 72 12 A 58 58 0 0 1 88 12"
              fill="none"
              stroke="#787b86"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 92 13 A 58 58 0 0 1 117 25"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 121 29 A 58 58 0 0 1 138 70"
              fill="none"
              stroke="#2962ff"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <line
              x1="80"
              y1="70"
              x2={needleX}
              y2={needleY}
              stroke="#d1d4dc"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="80" cy="70" r="4.5" fill="#d1d4dc" />
          </svg>
        </div>
      </div>
    </div>
  );
};
