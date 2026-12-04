import React from 'react';
import {
  Bell,
  Calculator,
  CalendarDays,
  Layers,
  ListOrdered,
} from 'lucide-react';
import {
  ChartDrawing,
  OverlaySettings,
  PriceAlert,
  RiskSetupSync,
  SidebarTab,
  TickerSnapshot,
  WatchlistGroup,
} from '../types/market';
import { AlertsPanel } from './AlertsPanel';
import { EconomicCalendarWidget } from './EconomicCalendarWidget';
import { ObjectTreePanel } from './ObjectTreePanel';
import { RiskCalculator } from './RiskCalculator';
import { WatchlistPanel } from './WatchlistPanel';

interface RightSidebarProps {
  isOpen: boolean;
  activeTab: SidebarTab;
  activeSymbol: string;
  watchlistSymbols: string[];
  watchlists?: WatchlistGroup[];
  activeWatchlistId?: string;
  onSelectWatchlist?: (id: string) => void;
  onCreateWatchlist?: (name: string) => void;
  onDeleteWatchlist?: (id: string) => void;
  tickers: Record<string, TickerSnapshot>;
  overlays: OverlaySettings;
  drawings: ChartDrawing[];
  alerts: PriceAlert[];
  riskSetupSync: RiskSetupSync | null;
  onTabChange: (tab: SidebarTab) => void;
  onToggleOpen: () => void;
  onSelectSymbol: (symbol: string) => void;
  onRemoveFromWatchlist: (symbol: string) => void;
  onOpenSymbolSearch: () => void;
  onToggleOverlay: (key: keyof OverlaySettings) => void;
  onUpdateDrawing?: (drawing: ChartDrawing) => void;
  onRemoveDrawing: (id: string) => void;
  onClearDrawings: () => void;
  onCreateAlert: (
    alert: Omit<PriceAlert, 'id' | 'createdAt' | 'triggered'>
  ) => void;
  onToggleAlert: (id: string) => void;
  onDeleteAlert: (id: string) => void;
  onClearTriggeredAlerts: () => void;
}

const DOCK_TABS: {
  id: SidebarTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'watchlist', label: 'Watchlist e Detalhes', icon: ListOrdered },
  { id: 'alerts', label: 'Alertas de Preço', icon: Bell },
  { id: 'risk', label: 'Calculadora de Risco', icon: Calculator },
  { id: 'objects', label: 'Árvore de Objetos', icon: Layers },
  { id: 'calendar', label: 'Calendário Econômico', icon: CalendarDays },
];

export const RightSidebar: React.FC<RightSidebarProps> = ({
  isOpen,
  activeTab,
  activeSymbol,
  watchlistSymbols,
  watchlists,
  activeWatchlistId,
  onSelectWatchlist,
  onCreateWatchlist,
  onDeleteWatchlist,
  tickers,
  overlays,
  drawings,
  alerts,
  riskSetupSync,
  onTabChange,
  onToggleOpen,
  onSelectSymbol,
  onRemoveFromWatchlist,
  onOpenSymbolSearch,
  onToggleOverlay,
  onUpdateDrawing,
  onRemoveDrawing,
  onClearDrawings,
  onCreateAlert,
  onToggleAlert,
  onDeleteAlert,
  onClearTriggeredAlerts,
}) => {
  const activePrice = tickers[activeSymbol]?.price;
  const currentTabMeta =
    DOCK_TABS.find((t) => t.id === activeTab) ?? DOCK_TABS[0];
  const activeAlertsCount = alerts.filter((a) => a.active && !a.triggered).length;

  const handleDockClick = (tabId: SidebarTab) => {
    if (isOpen && activeTab === tabId) {
      onToggleOpen();
    } else {
      onTabChange(tabId);
      if (!isOpen) onToggleOpen();
    }
  };

  return (
    <div className="flex h-full shrink-0">
      {isOpen && (
        <aside className="w-[292px] shrink-0 bg-[#000000] border-l border-[#24262b] flex flex-col h-full overflow-hidden">
          {activeTab !== 'watchlist' && (
            <div className="h-9 shrink-0 px-3 border-b border-[#24262b] flex items-center justify-between bg-[#000000]">
              <span className="text-xs font-bold text-[#d1d4dc]">
                {currentTabMeta.label}
              </span>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-hidden">
            {activeTab === 'watchlist' && (
              <WatchlistPanel
                activeSymbol={activeSymbol}
                watchlistSymbols={watchlistSymbols}
                watchlists={watchlists}
                activeWatchlistId={activeWatchlistId}
                onSelectWatchlist={onSelectWatchlist}
                onCreateWatchlist={onCreateWatchlist}
                onDeleteWatchlist={onDeleteWatchlist}
                tickers={tickers}
                onSelectSymbol={onSelectSymbol}
                onRemoveFromWatchlist={onRemoveFromWatchlist}
                onOpenSymbolSearch={onOpenSymbolSearch}
              />
            )}
            {activeTab === 'alerts' && (
              <AlertsPanel
                activeSymbol={activeSymbol}
                currentPrice={activePrice}
                alerts={alerts}
                onCreateAlert={onCreateAlert}
                onToggleAlert={onToggleAlert}
                onDeleteAlert={onDeleteAlert}
                onClearTriggered={onClearTriggeredAlerts}
              />
            )}
            {activeTab === 'risk' && (
              <RiskCalculator
                activeSymbol={activeSymbol}
                currentPrice={activePrice}
                riskSetupSync={riskSetupSync}
              />
            )}
            {activeTab === 'objects' && (
              <ObjectTreePanel
                activeSymbol={activeSymbol}
                overlays={overlays}
                drawings={drawings}
                onToggleOverlay={onToggleOverlay}
                onUpdateDrawing={onUpdateDrawing}
                onRemoveDrawing={onRemoveDrawing}
                onClearDrawings={onClearDrawings}
              />
            )}
            {activeTab === 'calendar' && <EconomicCalendarWidget />}
          </div>
        </aside>
      )}

      {/* TradingView Far-Right Vertical Icon Dock */}
      <nav className="w-10 shrink-0 bg-[#000000] border-l border-[#24262b] flex flex-col items-center py-2 gap-1.5 select-none">
        {DOCK_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = isOpen && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleDockClick(tab.id)}
              title={tab.label}
              className={`relative w-8 h-8 rounded flex items-center justify-center transition-colors ${
                active
                  ? 'bg-[#22252c] text-white'
                  : 'text-[#787b86] hover:text-white hover:bg-[#16181d]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              {tab.id === 'alerts' && activeAlertsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[13px] h-[13px] px-0.5 rounded-full bg-[#f59e0b] text-[8px] font-bold text-[#131722] flex items-center justify-center">
                  {activeAlertsCount}
                </span>
              )}
              {tab.id === 'objects' && drawings.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[13px] h-[13px] px-0.5 rounded-full bg-[#2962ff] text-[8px] font-bold text-white flex items-center justify-center">
                  {drawings.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
