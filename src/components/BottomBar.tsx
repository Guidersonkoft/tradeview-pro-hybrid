import React, { useEffect, useState } from 'react';
import { PanelBottom } from 'lucide-react';
import {
  MarketSessionsSnapshot,
  PriceScaleModeKey,
  RangePreset,
} from '../types/market';
import { getMarketSessionsStatus } from '../utils/smcIndicators';

interface BottomBarProps {
  priceScaleMode: PriceScaleModeKey;
  autoScale: boolean;
  isDrawerOpen?: boolean;
  onSelectRange: (range: RangePreset) => void;
  onToggleScaleMode: (mode: PriceScaleModeKey) => void;
  onToggleAutoScale: () => void;
  onToggleDrawer?: () => void;
}

const RANGES: { id: RangePreset; label: string }[] = [
  { id: '1D', label: '1D' },
  { id: '5D', label: '5D' },
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '6M', label: '6M' },
  { id: 'YTD', label: 'YTD' },
  { id: '1Y', label: '1A' },
  { id: '5Y', label: '5A' },
  { id: 'ALL', label: 'Todos' },
];

export const BottomBar: React.FC<BottomBarProps> = ({
  priceScaleMode,
  autoScale,
  isDrawerOpen = false,
  onSelectRange,
  onToggleScaleMode,
  onToggleAutoScale,
  onToggleDrawer,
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
    <div className="h-[28px] shrink-0 bg-[#000000] border-t border-[#24262b] px-2.5 flex items-center justify-between gap-2 text-[11px] select-none overflow-hidden whitespace-nowrap">
      {/* Left: Range Presets + Drawer Toggle */}
      <div className="flex items-center gap-0.5 min-w-0">
        {RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onSelectRange(r.id)}
            className="px-1.5 py-0.5 rounded text-[#d1d4dc]/90 hover:text-white hover:bg-[#1e2026] font-medium transition-colors"
          >
            {r.label}
          </button>
        ))}

        {onToggleDrawer && (
          <button
            type="button"
            onClick={onToggleDrawer}
            title={
              isDrawerOpen
                ? 'Fechar Painel Inferior'
                : 'Abrir Painel de Negociação / Rastreador'
            }
            className={`ml-1 px-1.5 py-0.5 rounded flex items-center gap-1 transition-colors ${
              isDrawerOpen
                ? 'bg-[#22252c] text-white'
                : 'text-[#787b86] hover:text-white hover:bg-[#1e2026]'
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Right: Clickable Clock (UTC-3 / UTC), Session Pills, and Scale Toggles */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setUseUtc((v) => !v)}
          title="Clique para alternar entre Horário de Brasília (UTC-3) e UTC"
          className="font-mono tabular-nums text-[11px] text-[#d1d4dc] hover:text-white transition-colors"
        >
          {useUtc ? `${sessions.utcTime} UTC` : `${sessions.brtTime} UTC-3`}
        </button>

        <div className="hidden lg:flex items-center gap-1">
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

        <span className="w-px h-3.5 bg-[#24262b]" />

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
                ? 'text-white bg-[#22252c]'
                : 'text-[#94a3b8] hover:text-white hover:bg-[#1e2026]'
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
                ? 'text-white bg-[#22252c]'
                : 'text-[#94a3b8] hover:text-white hover:bg-[#1e2026]'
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
                ? 'text-white bg-[#22252c]'
                : 'text-[#94a3b8] hover:text-white hover:bg-[#1e2026]'
            }`}
          >
            auto
          </button>
        </div>
      </div>
    </div>
  );
};
