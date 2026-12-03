import React, { useEffect, useRef } from 'react';
import {
  ASSETS,
  QUICK_TIMEFRAMES as TIMEFRAMES,
  TIMEFRAME_TO_TV,
  getAssetConfig,
} from '../data/assets';
import { PanelConfig, Timeframe } from '../types/market';

interface TradingViewWidgetProps {
  panel: PanelConfig;
  isActive: boolean;
  showPanelHeader: boolean;
  onFocus: () => void;
  onSymbolChange: (symbol: string) => void;
  onTimeframeChange: (tf: Timeframe) => void;
}

export const TradingViewWidget: React.FC<TradingViewWidgetProps> = ({
  panel,
  isActive,
  showPanelHeader,
  onFocus,
  onSymbolChange,
  onTimeframeChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Clean any previous embed DOM before creating a fresh widget instance
    container.innerHTML = '';

    const widgetWrapper = document.createElement('div');
    widgetWrapper.className = 'tradingview-widget-container';
    widgetWrapper.style.height = '100%';
    widgetWrapper.style.width = '100%';

    const widgetHost = document.createElement('div');
    widgetHost.className = 'tradingview-widget-container__widget';
    widgetHost.style.height = '100%';
    widgetHost.style.width = '100%';

    const script = document.createElement('script');
    script.src =
      'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;

    const config = {
      autosize: true,
      symbol: panel.symbol,
      interval: TIMEFRAME_TO_TV[panel.timeframe],
      timezone: 'America/Sao_Paulo',
      theme: 'dark',
      style: '1',
      locale: 'br',
      backgroundColor: '#131722',
      gridColor: 'rgba(42, 46, 57, 0.5)',
      allow_symbol_change: true,
      calendar: false,
      hide_side_toolbar: false,
      hide_top_toolbar: false,
      save_image: true,
      support_host: 'https://www.tradingview.com',
    };

    script.innerHTML = JSON.stringify(config);
    widgetWrapper.appendChild(widgetHost);
    widgetWrapper.appendChild(script);
    container.appendChild(widgetWrapper);

    return () => {
      container.innerHTML = '';
    };
  }, [panel.symbol, panel.timeframe]);

  const asset = getAssetConfig(panel.symbol);

  return (
    <div
      onMouseDown={onFocus}
      className={`flex flex-col h-full w-full bg-[#131722] rounded-sm overflow-hidden border transition-colors ${
        isActive ? 'border-[#2962ff]/70' : 'border-[#2a2e39]'
      }`}
    >
      {showPanelHeader && (
        <div className="min-h-[32px] shrink-0 bg-[#1e222d] border-b border-[#2a2e39] px-2 py-1 flex flex-wrap items-center justify-between gap-1.5 text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                isActive
                  ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                  : 'bg-[#131722] text-[#787b86]'
              }`}
            >
              {panel.label}
            </span>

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
              className="max-w-[135px] bg-[#131722] border border-[#2a2e39] rounded px-1.5 py-0.5 text-[11px] font-mono text-[#d1d4dc] focus:outline-none focus:border-[#2962ff]"
            >
              {ASSETS.map((a) => (
                <option key={a.symbol} value={a.symbol}>
                  {a.shortName} ({a.symbol})
                </option>
              ))}
              {!ASSETS.some((a) => a.symbol === panel.symbol) && (
                <option value="__custom__">{asset.symbol}</option>
              )}
            </select>
          </div>

          <div className="flex items-center gap-0.5 bg-[#131722] border border-[#2a2e39] rounded p-0.5">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTimeframeChange(tf);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                  panel.timeframe === tf
                    ? 'bg-[#2962ff] text-white'
                    : 'text-[#787b86] hover:text-[#d1d4dc]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      )}

      <div ref={containerRef} className="flex-1 min-h-0 w-full relative" />
    </div>
  );
};
