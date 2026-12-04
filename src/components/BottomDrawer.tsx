import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  KeyRound,
  RotateCcw,
  Wifi,
} from 'lucide-react';
import { ASSETS, formatPrice, getAssetConfig } from '../data/assets';
import {
  AssetCategory,
  BottomTab,
  PaperClosedTrade,
  PaperPendingOrder,
  PaperPosition,
  TickerSnapshot,
} from '../types/market';
import { calculatePaperPnl } from '../utils/drawingGeometry';

interface BottomDrawerProps {
  isOpen: boolean;
  activeTab: BottomTab;
  activeSymbol?: string;
  hasApiKey: boolean;
  balance: number;
  positions: PaperPosition[];
  pendingOrders?: PaperPendingOrder[];
  history: PaperClosedTrade[];
  tickers: Record<string, TickerSnapshot>;
  orderQty: number;
  onOrderQtyChange: (qty: number) => void;
  onSelectTab: (tab: BottomTab) => void;
  onToggleOpen: () => void;
  onSelectSymbol: (symbol: string) => void;
  onPlaceMarketOrder?: (
    symbol: string,
    side: 'buy' | 'sell',
    qty: number,
    price: number,
    stopLoss?: number,
    takeProfit?: number
  ) => void;
  onPlacePendingOrder?: (
    symbol: string,
    side: 'buy' | 'sell',
    type: 'limit' | 'stop',
    qty: number,
    triggerPrice: number,
    stopLoss?: number,
    takeProfit?: number
  ) => void;
  onCancelPendingOrder?: (id: string) => void;
  onClosePosition: (id: string) => void;
  onResetAccount: () => void;
  onOpenSettings: () => void;
}

const JOURNAL_STORAGE_KEY = 'tradeview_trading_journal_notes';

function getTechnicalRating(changePercent: number): {
  label: string;
  color: string;
} {
  if (changePercent >= 1.0)
    return { label: 'Compra Forte', color: 'text-[#089981]' };
  if (changePercent >= 0.2)
    return { label: 'Compra', color: 'text-[#34d399]' };
  if (changePercent <= -1.0)
    return { label: 'Venda Forte', color: 'text-[#f23645]' };
  if (changePercent <= -0.2)
    return { label: 'Venda', color: 'text-[#f87171]' };
  return { label: 'Neutro', color: 'text-[#787b86]' };
}

export const BottomDrawer: React.FC<BottomDrawerProps> = ({
  isOpen,
  activeTab,
  activeSymbol = 'OANDA:XAUUSD',
  hasApiKey,
  balance,
  positions,
  pendingOrders = [],
  history,
  tickers,
  orderQty,
  onOrderQtyChange,
  onSelectTab,
  onToggleOpen,
  onSelectSymbol,
  onPlaceMarketOrder,
  onPlacePendingOrder,
  onCancelPendingOrder,
  onClosePosition,
  onResetAccount,
  onOpenSettings,
}) => {
  const [screenerFilter, setScreenerFilter] = useState<'all' | AssetCategory>(
    'all'
  );
  const [tradingSubTab, setTradingSubTab] = useState<
    'positions' | 'pending' | 'history'
  >('positions');
  const [orderType, setOrderType] = useState<'market' | 'limit' | 'stop'>('market');
  const [limitPriceInput, setLimitPriceInput] = useState('');
  const [slInput, setSlInput] = useState('');
  const [tpInput, setTpInput] = useState('');
  const [notes, setNotes] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(JOURNAL_STORAGE_KEY) ?? '';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(JOURNAL_STORAGE_KEY, notes);
    } catch {
      // ignore
    }
  }, [notes]);

  const unrealizedPnl = positions.reduce((acc, pos) => {
    const asset = getAssetConfig(pos.symbol);
    const current = tickers[pos.symbol]?.price ?? asset.basePrice;
    return (
      acc +
      calculatePaperPnl(pos.symbol, pos.side, pos.qty, pos.entryPrice, current)
    );
  }, 0);

  const equity = balance + unrealizedPnl;
  const realizedPnl = history.reduce((acc, h) => acc + h.pnl, 0);
  const wins = history.filter((h) => h.pnl > 0).length;
  const winRate = history.length > 0 ? (wins / history.length) * 100 : 0;

  const screenerAssets = useMemo(() => {
    return ASSETS.filter((a) => {
      if (screenerFilter === 'all') return true;
      if (screenerFilter === 'forex') {
        return a.category === 'forex' || a.category === 'forex_jpy';
      }
      if (screenerFilter === 'etf') {
        return a.category === 'etf' || a.category === 'index';
      }
      return a.category === screenerFilter;
    });
  }, [screenerFilter]);

  const handleDockTabClick = (tab: BottomTab) => {
    if (isOpen && activeTab === tab) {
      onToggleOpen();
    } else {
      onSelectTab(tab);
      if (!isOpen) onToggleOpen();
    }
  };

  if (!isOpen) return null;

  return (
    <section className="shrink-0 bg-[#000000] border-t border-[#24262b] flex flex-col select-none">
      {/* Collapsible Drawer Content */}
      <div className="h-[215px] flex flex-col border-b border-[#24262b] overflow-hidden text-xs">
          {activeTab === 'screener' && (
            <div className="flex flex-col h-full">
              <div className="h-8 shrink-0 px-3 bg-[#1e222d]/60 border-b border-[#2a2e39] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: 'Todos (40)' },
                      { id: 'forex', label: 'Forex' },
                      { id: 'metal', label: 'Metais' },
                      { id: 'etf', label: 'ETFs / Índices' },
                      { id: 'futures', label: 'Futuros' },
                      { id: 'crypto', label: 'Cripto' },
                    ] as { id: 'all' | AssetCategory; label: string }[]
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setScreenerFilter(c.id)}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        screenerFilter === c.id
                          ? 'bg-[#2962ff] text-white'
                          : 'text-[#787b86] hover:text-[#d1d4dc]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <span className="hidden sm:inline text-[10px] text-[#787b86]">
                  Clique em qualquer ativo para abrir no gráfico
                </span>
              </div>

              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-[#1e222d] border-b border-[#2a2e39] text-[10px] uppercase text-[#787b86]">
                    <tr>
                      <th className="px-3 py-1.5">Símbolo</th>
                      <th className="px-3 py-1.5 hidden sm:table-cell">
                        Descrição
                      </th>
                      <th className="px-3 py-1.5 text-right">Último</th>
                      <th className="px-3 py-1.5 text-right">Var %</th>
                      <th className="px-3 py-1.5 text-right">
                        Tendência Técnica
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2a2e39]/50 font-mono text-[11px] tabular-nums">
                    {screenerAssets.map((asset) => {
                      const snap = tickers[asset.symbol];
                      const price = snap?.price ?? asset.basePrice;
                      const change = snap?.changePercent ?? 0;
                      const rating = getTechnicalRating(change);
                      return (
                        <tr
                          key={asset.symbol}
                          onClick={() => onSelectSymbol(asset.symbol)}
                          className="hover:bg-[#1e222d] cursor-pointer transition-colors"
                        >
                          <td className="px-3 py-1.5 font-bold text-[#d1d4dc]">
                            {asset.shortName}{' '}
                            <span className="text-[9px] font-normal text-[#787b86]">
                              {asset.exchange}
                            </span>
                          </td>
                          <td className="px-3 py-1.5 font-sans text-[#787b86] hidden sm:table-cell">
                            {asset.displayName}
                          </td>
                          <td className="px-3 py-1.5 text-right text-[#d1d4dc]">
                            {formatPrice(price, asset.decimals)}
                          </td>
                          <td
                            className={`px-3 py-1.5 text-right font-semibold ${
                              change >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
                            }`}
                          >
                            {change >= 0 ? '+' : ''}
                            {change.toFixed(2)}%
                          </td>
                          <td
                            className={`px-3 py-1.5 text-right font-sans font-semibold ${rating.color}`}
                          >
                            {rating.label}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'journal' && (
            <div className="p-2.5 h-full">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Diário de Trade — anote seu viés diário, níveis de CRT H4, liquidez da Sessão Asiática e plano de execução..."
                className="w-full h-full resize-none rounded bg-[#1e222d] border border-[#2a2e39] p-2.5 text-xs text-[#d1d4dc] placeholder-[#787b86] focus:outline-none focus:border-[#2962ff]"
              />
            </div>
          )}

          {activeTab === 'trading' && (
            <div className="flex flex-col h-full">
              <div className="h-8 shrink-0 px-3 bg-[#1e222d]/60 border-b border-[#2a2e39] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTradingSubTab('positions')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      tradingSubTab === 'positions'
                        ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                        : 'text-[#787b86] hover:text-[#d1d4dc]'
                    }`}
                  >
                    Posições ({positions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradingSubTab('pending')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      tradingSubTab === 'pending'
                        ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                        : 'text-[#787b86] hover:text-[#d1d4dc]'
                    }`}
                  >
                    Ordens ({pendingOrders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradingSubTab('history')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      tradingSubTab === 'history'
                        ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                        : 'text-[#787b86] hover:text-[#d1d4dc]'
                    }`}
                  >
                    Histórico ({history.length})
                  </button>

                  <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-[#2a2e39] text-[10px]">
                    <span className="text-[#787b86]">Lote:</span>
                    <select
                      value={orderQty}
                      onChange={(e) =>
                        onOrderQtyChange(Number(e.target.value))
                      }
                      className="bg-[#131722] border border-[#2a2e39] rounded px-1.5 py-0.5 font-mono text-[#d1d4dc] focus:outline-none"
                    >
                      {[0.05, 0.1, 0.25, 0.5, 1.0, 2.0].map((q) => (
                        <option key={q} value={q}>
                          {q.toFixed(2)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quick Order Ticket (Mercado / Limite / Stop + SL/TP) */}
                  {(onPlaceMarketOrder || onPlacePendingOrder) && (() => {
                    const symCfg = getAssetConfig(activeSymbol);
                    const curSpot = tickers[activeSymbol]?.price ?? symCfg.basePrice;
                    const submitTicket = (side: 'buy' | 'sell') => {
                      const sl = slInput ? Number(slInput) : undefined;
                      const tp = tpInput ? Number(tpInput) : undefined;
                      const validSl = sl && Number.isFinite(sl) ? sl : undefined;
                      const validTp = tp && Number.isFinite(tp) ? tp : undefined;
                      if (orderType === 'market') {
                        onPlaceMarketOrder?.(activeSymbol, side, orderQty, curSpot, validSl, validTp);
                      } else {
                        const trig = Number(limitPriceInput) || curSpot;
                        onPlacePendingOrder?.(activeSymbol, side, orderType, orderQty, trig, validSl, validTp);
                        setTradingSubTab('pending');
                      }
                    };
                    return (
                      <div className="hidden lg:flex items-center gap-1 pl-2 border-l border-[#2a2e39] text-[10px]">
                        <select
                          value={orderType}
                          onChange={(e) =>
                            setOrderType(e.target.value as 'market' | 'limit' | 'stop')
                          }
                          className="bg-[#131722] border border-[#2a2e39] rounded px-1.5 py-0.5 text-[#d1d4dc]"
                        >
                          <option value="market">Mercado</option>
                          <option value="limit">Limite</option>
                          <option value="stop">Stop</option>
                        </select>
                        {orderType !== 'market' && (
                          <input
                            type="number"
                            step={symCfg.tickSize}
                            placeholder={formatPrice(curSpot, symCfg.decimals)}
                            value={limitPriceInput}
                            onChange={(e) => setLimitPriceInput(e.target.value)}
                            className="w-20 px-1.5 py-0.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                          />
                        )}
                        <input
                          type="number"
                          step={symCfg.tickSize}
                          placeholder="SL (opc)"
                          value={slInput}
                          onChange={(e) => setSlInput(e.target.value)}
                          className="w-16 px-1.5 py-0.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-[#f87171]"
                        />
                        <input
                          type="number"
                          step={symCfg.tickSize}
                          placeholder="TP (opc)"
                          value={tpInput}
                          onChange={(e) => setTpInput(e.target.value)}
                          className="w-16 px-1.5 py-0.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-[#34d399]"
                        />
                        <button
                          type="button"
                          onClick={() => submitTicket('buy')}
                          className="px-2 py-0.5 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white font-bold"
                        >
                          Comprar
                        </button>
                        <button
                          type="button"
                          onClick={() => submitTicket('sell')}
                          className="px-2 py-0.5 rounded bg-[#f23645] hover:bg-[#d92638] text-white font-bold"
                        >
                          Vender
                        </button>
                      </div>
                    );
                  })()}
                </div>

                <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                  <span className="hidden md:inline text-[#787b86]">
                    Saldo:{' '}
                    <strong className="text-[#d1d4dc]">
                      ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </span>
                  <span className="hidden lg:inline text-[#787b86]">
                    Patrimônio:{' '}
                    <strong className="text-[#d1d4dc]">
                      ${equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </span>
                  <span className="text-[#787b86]">
                    L/P:{' '}
                    <strong
                      className={
                        unrealizedPnl >= 0
                          ? 'text-[#089981]'
                          : 'text-[#f23645]'
                      }
                    >
                      {unrealizedPnl >= 0 ? '+' : ''}${unrealizedPnl.toFixed(2)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={onResetAccount}
                    title="Resetar Conta Paper ($100,000)"
                    className="p-1 rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {tradingSubTab === 'pending' ? (
                  pendingOrders.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[#787b86] px-4 text-center">
                      Nenhuma ordem pendente. Use o ticket acima, o botão &quot;+&quot; na escala de preço ou o menu de contexto para criar ordens Limite / Stop.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-[#1e222d] border-b border-[#2a2e39] text-[10px] uppercase text-[#787b86]">
                        <tr>
                          <th className="px-3 py-1.5">Símbolo</th>
                          <th className="px-3 py-1.5">Tipo</th>
                          <th className="px-3 py-1.5 text-right">Qtd</th>
                          <th className="px-3 py-1.5 text-right">Preço Gatilho</th>
                          <th className="px-3 py-1.5 text-right">SL / TP</th>
                          <th className="px-3 py-1.5 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2a2e39]/60 font-mono text-[11px] tabular-nums">
                        {pendingOrders.map((ord) => {
                          const asset = getAssetConfig(ord.symbol);
                          return (
                            <tr key={ord.id} className="hover:bg-[#1e222d]/60">
                              <td className="px-3 py-1.5 font-bold text-[#d1d4dc]">
                                {asset.shortName}
                              </td>
                              <td className="px-3 py-1.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    ord.side === 'buy'
                                      ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                                      : 'bg-[#f23645]/20 text-[#f87171]'
                                  }`}
                                >
                                  {ord.side === 'buy' ? 'COMPRA' : 'VENDA'} {ord.type.toUpperCase()}
                                </span>
                              </td>
                              <td className="px-3 py-1.5 text-right text-[#d1d4dc]">
                                {ord.qty.toFixed(2)}
                              </td>
                              <td className="px-3 py-1.5 text-right text-[#38bdf8]">
                                {formatPrice(ord.triggerPrice, asset.decimals)}
                              </td>
                              <td className="px-3 py-1.5 text-right text-[#787b86]">
                                {ord.stopLoss ? formatPrice(ord.stopLoss, asset.decimals) : '—'} /{' '}
                                {ord.takeProfit ? formatPrice(ord.takeProfit, asset.decimals) : '—'}
                              </td>
                              <td className="px-3 py-1.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => onCancelPendingOrder?.(ord.id)}
                                  className="px-2 py-0.5 rounded bg-[#2a2e39] hover:bg-[#f23645] text-[#d1d4dc] hover:text-white text-[10px] font-sans font-semibold"
                                >
                                  Cancelar
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )
                ) : tradingSubTab === 'positions' ? (
                  positions.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[#787b86] px-4 text-center">
                      Nenhuma posição aberta. Clique em{' '}
                      <strong className="text-[#f23645] mx-1">VENDER</strong> ou{' '}
                      <strong className="text-[#2962ff] mx-1">COMPRAR</strong>{' '}
                      no gráfico para simular uma operação instantânea.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-[#1e222d] border-b border-[#2a2e39] text-[10px] uppercase text-[#787b86]">
                        <tr>
                          <th className="px-3 py-1.5">Símbolo</th>
                          <th className="px-3 py-1.5">Lado</th>
                          <th className="px-3 py-1.5 text-right">Qtd</th>
                          <th className="px-3 py-1.5 text-right">Entrada</th>
                          <th className="px-3 py-1.5 text-right">Último</th>
                          <th className="px-3 py-1.5 text-right">L/P Aberto</th>
                          <th className="px-3 py-1.5 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2a2e39]/60 font-mono text-[11px] tabular-nums">
                        {positions.map((pos) => {
                          const asset = getAssetConfig(pos.symbol);
                          const current =
                            tickers[pos.symbol]?.price ?? pos.entryPrice;
                          const pnl = calculatePaperPnl(
                            pos.symbol,
                            pos.side,
                            pos.qty,
                            pos.entryPrice,
                            current
                          );
                          return (
                            <tr key={pos.id} className="hover:bg-[#1e222d]/60">
                              <td className="px-3 py-1.5 font-bold text-[#d1d4dc]">
                                {asset.shortName}
                              </td>
                              <td className="px-3 py-1.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    pos.side === 'buy'
                                      ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                                      : 'bg-[#f23645]/20 text-[#f87171]'
                                  }`}
                                >
                                  {pos.side === 'buy' ? 'COMPRA' : 'VENDA'}
                                </span>
                              </td>
                              <td className="px-3 py-1.5 text-right text-[#d1d4dc]">
                                {pos.qty.toFixed(2)}
                              </td>
                              <td className="px-3 py-1.5 text-right text-[#787b86]">
                                {formatPrice(pos.entryPrice, asset.decimals)}
                              </td>
                              <td className="px-3 py-1.5 text-right text-[#d1d4dc]">
                                {formatPrice(current, asset.decimals)}
                              </td>
                              <td
                                className={`px-3 py-1.5 text-right font-bold ${
                                  pnl >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
                                }`}
                              >
                                {pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}
                              </td>
                              <td className="px-3 py-1.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => onClosePosition(pos.id)}
                                  className="px-2 py-0.5 rounded bg-[#2a2e39] hover:bg-[#f23645] text-[#d1d4dc] hover:text-white text-[10px] font-sans font-semibold"
                                >
                                  Fechar
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )
                ) : (
                  <div className="flex flex-col h-full">
                    <div className="px-3 py-1 border-b border-[#2a2e39] flex items-center gap-4 text-[11px] bg-[#1e222d]/30">
                      <span className="text-[#787b86]">
                        Trades:{' '}
                        <strong className="text-[#d1d4dc]">
                          {history.length}
                        </strong>
                      </span>
                      <span className="text-[#787b86]">
                        Acerto:{' '}
                        <strong className="text-[#d1d4dc]">
                          {winRate.toFixed(1)}%
                        </strong>
                      </span>
                      <span className="text-[#787b86]">
                        Líquido:{' '}
                        <strong
                          className={
                            realizedPnl >= 0
                              ? 'text-[#089981]'
                              : 'text-[#f23645]'
                          }
                        >
                          {realizedPnl >= 0 ? '+' : ''}${realizedPnl.toFixed(2)}
                        </strong>
                      </span>
                    </div>
                    {history.length === 0 ? (
                      <div className="flex-1 flex items-center justify-center text-[#787b86]">
                        Nenhum trade encerrado ainda.
                      </div>
                    ) : (
                      <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-[#1e222d] border-b border-[#2a2e39] text-[10px] uppercase text-[#787b86]">
                          <tr>
                            <th className="px-3 py-1.5">Símbolo</th>
                            <th className="px-3 py-1.5">Lado</th>
                            <th className="px-3 py-1.5 text-right">Qtd</th>
                            <th className="px-3 py-1.5 text-right">Entrada</th>
                            <th className="px-3 py-1.5 text-right">Saída</th>
                            <th className="px-3 py-1.5 text-right">L/P</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2a2e39]/60 font-mono text-[11px] tabular-nums">
                          {history.map((tr) => {
                            const asset = getAssetConfig(tr.symbol);
                            return (
                              <tr key={tr.id}>
                                <td className="px-3 py-1.5 font-bold text-[#d1d4dc]">
                                  {asset.shortName}
                                </td>
                                <td className="px-3 py-1.5">
                                  <span
                                    className={
                                      tr.side === 'buy'
                                        ? 'text-[#93c5fd]'
                                        : 'text-[#f87171]'
                                    }
                                  >
                                    {tr.side === 'buy' ? 'COMPRA' : 'VENDA'}
                                  </span>
                                </td>
                                <td className="px-3 py-1.5 text-right text-[#d1d4dc]">
                                  {tr.qty.toFixed(2)}
                                </td>
                                <td className="px-3 py-1.5 text-right text-[#787b86]">
                                  {formatPrice(tr.entryPrice, asset.decimals)}
                                </td>
                                <td className="px-3 py-1.5 text-right text-[#d1d4dc]">
                                  {formatPrice(tr.exitPrice, asset.decimals)}
                                </td>
                                <td
                                  className={`px-3 py-1.5 text-right font-bold ${
                                    tr.pnl >= 0
                                      ? 'text-[#089981]'
                                      : 'text-[#f23645]'
                                  }`}
                                >
                                  {tr.pnl >= 0 ? '+' : ''}${tr.pnl.toFixed(2)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
      </div>

      {/* Bottom Dock Strip when Drawer Open */}
      <div className="h-[28px] bg-[#0e1015] px-3 flex items-center justify-between gap-2 text-[11px] overflow-hidden whitespace-nowrap">
        <div className="flex items-center gap-1 min-w-0">
          {(
            [
              { id: 'screener', label: 'Rastreador' },
              { id: 'journal', label: 'Diário / Notas' },
              { id: 'trading', label: 'Painel de Negociação' },
            ] as { id: BottomTab; label: string }[]
          ).map((item) => {
            const active = isOpen && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleDockTabClick(item.id)}
                className={`px-2.5 py-1 rounded-t border-b-2 font-semibold transition-colors ${
                  active
                    ? 'border-[#2962ff] text-[#d1d4dc] bg-[#1e222d]/60'
                    : 'border-transparent text-[#787b86] hover:text-[#d1d4dc]'
                }`}
              >
                {item.label}
                {item.id === 'trading' && positions.length > 0 && (
                  <span
                    className={`ml-1.5 font-mono text-[10px] ${
                      unrealizedPnl >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
                    }`}
                  >
                    ({positions.length} · {unrealizedPnl >= 0 ? '+' : ''}$
                    {unrealizedPnl.toFixed(0)})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
              hasApiKey
                ? 'text-[#34d399] hover:bg-[#089981]/15'
                : 'text-[#fbbf24] hover:bg-[#f59e0b]/15'
            }`}
          >
            {hasApiKey ? (
              <>
                <Wifi className="w-3 h-3" />
                <span>Twelve Data Live</span>
              </>
            ) : (
              <>
                <KeyRound className="w-3 h-3" />
                <span>Demo Feed • Conectar API</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleOpen}
            title={isOpen ? 'Recolher gaveta inferior' : 'Expandir gaveta inferior'}
            className="p-1 rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]"
          >
            {isOpen ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
