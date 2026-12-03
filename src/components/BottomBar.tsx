import React, { useEffect, useState } from 'react';
import {
  MarketSessionsSnapshot,
  PriceScaleModeKey,
  RangePreset,
} from '../types/market';
import { getMarketSessionsStatus } from '../utils/smcIndicators';

interface BottomBarProps {
  priceScaleMode: PriceScaleModeKey;
  autoScale: boolean;
  onSelectRange: (range: RangePreset) => void;
  onToggleScaleMode: (mode: PriceScaleModeKey) => void;
  onToggleAutoScale: () => void;
}

const RANGES: { id: RangePreset; label: string }[] = [
  { id: '1D', label: '1D' },
  { id: '5D', label: '5D' },
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '6M', label: '6M' },
  { id: '1Y', label: '1A' },
  { id: 'ALL', label: 'Tudo' },
];

export const BottomBar: React.FC<BottomBarProps> = ({
  priceScaleMode,
  autoScale,
  onSelectRange,
  onToggleScaleMode,
  onToggleAutoScale,
}) => {
  const [useUtc, setUseUtc] = useState(false);
  const [sessions, setSessions] = useState<MarketSessionsSnapshot>(() =>
    getMarketSessionsStatus()
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setSessions(getMarketSessionsStatus());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="h-[30px] shrink-0 bg-[#131722] border-t border-[#2a2e39] px-3 flex items-center justify-between gap-2 text-[11px] select-none overflow-hidden whitespace-nowrap">
      {/* Left: Range Presets */}
      <div className="flex items-center gap-0.5 min-w-0">
        {RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onSelectRange(r.id)}
            className="px-2 py-0.5 rounded text-[#d1d4dc]/85 hover:text-white hover:bg-[#2a2e39]/70 font-medium transition-colors"
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Right: Clickable Clock (UTC-3 / UTC), Session Pills, and Scale Toggles */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setUseUtc((v) => !v)}
          title="Clique para alternar entre Horário de Brasília (UTC-3) e UTC"
          className="font-mono tabular-nums text-[11px] text-[#d1d4dc] hover:text-white transition-colors"
        >
          {useUtc
            ? `${sessions.utcTime} (UTC)`
            : `${sessions.brtTime} (UTC-3)`}
        </button>

        <div className="hidden sm:flex items-center gap-1">
          {sessions.sessions.map((s) => {
            const isAsia = s.id === 'asia';
            return (
              <span
                key={s.id}
                title={`${s.name}: ${s.utcWindow} (${s.brtWindow})`}
                className={`px-1 py-0.2 rounded text-[9px] font-bold flex items-center gap-1 ${
                  s.active
                    ? isAsia
                      ? 'bg-[#f59e0b]/20 text-[#fbbf24]'
                      : s.id === 'london'
                        ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                        : 'bg-[#089981]/20 text-[#34d399]'
                    : 'text-[#787b86]/55'
                }`}
              >
                {s.active && isAsia && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#fbbf24] animate-pulse" />
                )}
                {s.shortLabel}
              </span>
            );
          })}
        </div>

        <span className="w-px h-3.5 bg-[#2a2e39]" />

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() =>
              onToggleScaleMode(
                priceScaleMode === 'percentage' ? 'normal' : 'percentage'
              )
            }
            title="Porcentagem (%)"
            className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
              priceScaleMode === 'percentage'
                ? 'text-[#2962ff] bg-[#2962ff]/15'
                : 'text-[#d1d4dc]/80 hover:bg-[#2a2e39]'
            }`}
          >
            %
          </button>
          <button
            type="button"
            onClick={() =>
              onToggleScaleMode(
                priceScaleMode === 'logarithmic' ? 'normal' : 'logarithmic'
              )
            }
            title="Logarítmica"
            className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
              priceScaleMode === 'logarithmic'
                ? 'text-[#2962ff] bg-[#2962ff]/15'
                : 'text-[#d1d4dc]/80 hover:bg-[#2a2e39]'
            }`}
          >
            log
          </button>
          <button
            type="button"
            onClick={onToggleAutoScale}
            title="Automático (ajusta dados na tela)"
            className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
              autoScale
                ? 'text-[#2962ff] bg-[#2962ff]/15'
                : 'text-[#d1d4dc]/80 hover:bg-[#2a2e39]'
            }`}
          >
            auto
          </button>
        </div>
      </div>
    </div>
  );
};
