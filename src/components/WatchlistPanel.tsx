import React, { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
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
  angleDeg: number; // -75 (Venda Forte) to +75 (Compra Forte)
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

export const WatchlistPanel: React.FC<WatchlistPanelProps> = ({
  activeSymbol,
  watchlistSymbols,
  tickers,
  onSelectSymbol,
  onRemoveFromWatchlist,
  onOpenSymbolSearch,
}) => {
  const [filter, setFilter] = useState('');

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

  // Needle endpoint in SVG (center at 80, 70, radius 44)
  const rad = ((gauge.angleDeg - 90) * Math.PI) / 180;
  const needleX = 80 + Math.cos(rad) * 40;
  const needleY = 70 + Math.sin(rad) * 40;

  const performanceStats = useMemo(() => {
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
    return horizons.map((h) => {
      const refSpot =
        sampleContinuousSpot(activeAsset.symbol, h.refSec) * scaleRatio;
      const pct = refSpot > 0 ? ((spotPrice - refSpot) / refSpot) * 100 : 0;
      return {
        label: h.label,
        pct,
      };
    });
  }, [activeAsset.symbol, spotPrice]);

  return (
    <div className="flex flex-col h-full">
      <div className="p-2 border-b border-[#2a2e39] flex items-center gap-1.5">
        <div className="relative flex items-center flex-1">
          <Search className="w-3.5 h-3.5 text-[#787b86] absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrar..."
            className="w-full h-7 pl-8 pr-2 rounded bg-[#131722] border border-[#2a2e39] text-xs text-[#d1d4dc] placeholder-[#787b86] focus:outline-none focus:border-[#2962ff]"
          />
        </div>
        <button
          type="button"
          onClick={onOpenSymbolSearch}
          title="Adicionar símbolo à Watchlist"
          className="h-7 w-7 shrink-0 rounded bg-[#131722] hover:bg-[#2a2e39] border border-[#2a2e39] flex items-center justify-center text-[#d1d4dc] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4 TradingView Columns: Símbolo | Último | Var | Var% */}
      <div className="px-2.5 py-1.5 border-b border-[#2a2e39] grid grid-cols-12 text-[10px] font-medium text-[#787b86]">
        <span className="col-span-4">Símbolo</span>
        <span className="col-span-3 text-right">Último</span>
        <span className="col-span-2 text-right">Var</span>
        <span className="col-span-3 text-right">Var%</span>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#2a2e39]/40">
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
              className={`group px-2.5 py-1.5 grid grid-cols-12 items-center transition-colors hover:bg-[#2a2e39]/60 ${
                isSelected ? 'bg-[#2962ff]/12' : ''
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
                      isSelected ? 'text-[#93c5fd]' : 'text-[#d1d4dc]'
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
                  className={
                    isPositive ? 'text-[#089981]' : 'text-[#f23645]'
                  }
                >
                  {isPositive ? '+' : ''}
                  {change.toFixed(2)}%
                </span>
                {watchlistSymbols.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveFromWatchlist(asset.symbol)}
                    title="Remover da Watchlist"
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

      {/* TradingView Symbol Details + Performance + Technicals Gauge */}
      <div className="p-3 border-t border-[#2a2e39] bg-[#131722] space-y-2.5 shrink-0 max-h-[56%] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-7 h-7 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0"
              style={{ backgroundColor: activeAvatar.bg, color: activeAvatar.fg }}
            >
              {activeAvatar.code}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-[#d1d4dc]">
                  {activeAsset.shortName}
                </span>
                <span className="text-[10px] text-[#787b86]">
                  · {activeAsset.exchange}
                </span>
              </div>
              <div className="text-[10px] text-[#787b86] truncate max-w-[175px]">
                {activeAsset.displayName}
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-[10px] text-[#089981] font-medium shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#089981]" />
            <span>Aberto</span>
          </span>
        </div>

        {/* Large Spot Price Readout */}
        <div className="flex items-baseline gap-2 font-mono tabular-nums">
          <span className="text-xl font-bold text-white">
            {formatPrice(spotPrice, activeAsset.decimals)}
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

        {/* Day Range Slider */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#787b86] tabular-nums">
            <span>{formatPrice(lowPrice, activeAsset.decimals)}</span>
            <span className="text-[9px] uppercase tracking-wider">
              Range do Dia
            </span>
            <span>{formatPrice(highPrice, activeAsset.decimals)}</span>
          </div>
          <div className="h-1 rounded-full bg-[#2a2e39] relative overflow-hidden">
            <div
              className="h-full bg-[#2962ff] rounded-full"
              style={{ width: `${rangePosPct}%` }}
            />
          </div>
        </div>

        {/* Performance Tiles (1W - 1Y) matching screenshot */}
        <div className="pt-2 border-t border-[#2a2e39]/70 space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-[#787b86]">
            Desempenho
          </div>
          <div className="grid grid-cols-3 gap-1">
            {performanceStats.map((item) => {
              const pos = item.pct >= 0;
              return (
                <div
                  key={item.label}
                  className={`rounded px-1.5 py-1 text-center border ${
                    pos
                      ? 'bg-[#089981]/15 border-[#089981]/30 text-[#34d399]'
                      : 'bg-[#f23645]/15 border-[#f23645]/30 text-[#f87171]'
                  }`}
                >
                  <div className="text-[10px] font-mono font-semibold tabular-nums leading-tight">
                    {pos ? '+' : ''}
                    {item.pct.toFixed(2)}%
                  </div>
                  <div className="text-[9px] text-[#94a3b8] font-medium">
                    {item.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* TradingView Resumo Técnico Speedometer Gauge */}
        <div className="pt-2 border-t border-[#2a2e39]/70 flex items-center justify-between gap-2">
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
            width="120"
            height="64"
            viewBox="0 0 160 84"
            className="shrink-0"
            aria-label={`Resumo Técnico: ${gauge.label}`}
          >
            {/* 5 Colored Arc Segments */}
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
            {/* Needle */}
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
