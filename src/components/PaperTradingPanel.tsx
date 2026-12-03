import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { formatPrice, getAssetConfig } from '../data/assets';
import {
  PaperClosedTrade,
  PaperPosition,
  TickerSnapshot,
} from '../types/market';
import { calculatePaperPnl } from '../utils/drawingGeometry';

interface PaperTradingPanelProps {
  isOpen: boolean;
  balance: number;
  positions: PaperPosition[];
  history: PaperClosedTrade[];
  tickers: Record<string, TickerSnapshot>;
  onClosePosition: (id: string) => void;
  onResetAccount: () => void;
  onClosePanel: () => void;
}

const JOURNAL_STORAGE_KEY = 'tradeview_trading_journal_notes';

export const PaperTradingPanel: React.FC<PaperTradingPanelProps> = ({
  isOpen,
  balance,
  positions,
  history,
  tickers,
  onClosePosition,
  onResetAccount,
  onClosePanel,
}) => {
  const [tab, setTab] = useState<'positions' | 'history' | 'journal'>(
    'positions'
  );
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

  if (!isOpen) return null;

  const unrealizedPnl = positions.reduce((acc, pos) => {
    const asset = getAssetConfig(pos.symbol);
    const current = tickers[pos.symbol]?.price ?? asset.basePrice;
    return (
      acc + calculatePaperPnl(pos.symbol, pos.side, pos.qty, pos.entryPrice, current)
    );
  }, 0);

  const equity = balance + unrealizedPnl;
  const realizedPnl = history.reduce((acc, h) => acc + h.pnl, 0);
  const wins = history.filter((h) => h.pnl > 0).length;
  const winRate = history.length > 0 ? (wins / history.length) * 100 : 0;

  return (
    <section className="h-[210px] shrink-0 bg-[#131722] border-t border-[#2a2e39] flex flex-col overflow-hidden text-xs select-none">
      {/* Drawer Header */}
      <div className="h-9 shrink-0 px-3 bg-[#1e222d] border-b border-[#2a2e39] flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('positions')}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
              tab === 'positions'
                ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                : 'text-[#787b86] hover:text-[#d1d4dc]'
            }`}
          >
            Posições ({positions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
              tab === 'history'
                ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                : 'text-[#787b86] hover:text-[#d1d4dc]'
            }`}
          >
            Histórico ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('journal')}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
              tab === 'journal'
                ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                : 'text-[#787b86] hover:text-[#d1d4dc]'
            }`}
          >
            Diário de Trade
          </button>
        </div>

        {/* Account Telemetry */}
        <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums">
          <span className="hidden sm:inline text-[#787b86]">
            Saldo:{' '}
            <strong className="text-[#d1d4dc]">
              ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </strong>
          </span>
          <span className="hidden md:inline text-[#787b86]">
            Patrimônio:{' '}
            <strong className="text-[#d1d4dc]">
              ${equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </strong>
          </span>
          <span className="text-[#787b86]">
            L/P Aberto:{' '}
            <strong
              className={
                unrealizedPnl >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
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

          <button
            type="button"
            onClick={onClosePanel}
            title="Recolher Painel de Negociação"
            className="p-1 rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {tab === 'positions' &&
          (positions.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[#787b86] text-xs px-4 text-center">
              Nenhuma posição aberta no Paper Trading. Use os botões{' '}
              <strong className="text-[#f23645] mx-1">VENDER</strong> /{' '}
              <strong className="text-[#2962ff] mx-1">COMPRAR</strong> no
              gráfico ou clique com o botão direito para simular uma ordem.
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
                  const current = tickers[pos.symbol]?.price ?? pos.entryPrice;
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
                          className="px-2 py-0.5 rounded bg-[#2a2e39] hover:bg-[#f23645] text-[#d1d4dc] hover:text-white text-[10px] font-sans font-semibold transition-colors"
                        >
                          Fechar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}

        {tab === 'history' && (
          <div className="flex flex-col h-full">
            <div className="px-3 py-1.5 border-b border-[#2a2e39] flex items-center gap-4 text-[11px] bg-[#1e222d]/40">
              <span className="text-[#787b86]">
                Trades: <strong className="text-[#d1d4dc]">{history.length}</strong>
              </span>
              <span className="text-[#787b86]">
                Acerto:{' '}
                <strong className="text-[#d1d4dc]">{winRate.toFixed(1)}%</strong>
              </span>
              <span className="text-[#787b86]">
                Resultado Líquido:{' '}
                <strong
                  className={
                    realizedPnl >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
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
                            tr.pnl >= 0 ? 'text-[#089981]' : 'text-[#f23645]'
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

        {tab === 'journal' && (
          <div className="p-2.5 h-full">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anote aqui seu viés diário, níveis de CRT H4, liquidez da Sessão Asiática e plano de execução..."
              className="w-full h-full resize-none rounded bg-[#1e222d] border border-[#2a2e39] p-2.5 text-xs text-[#d1d4dc] placeholder-[#787b86] focus:outline-none focus:border-[#2962ff]"
            />
          </div>
        )}
      </div>
    </section>
  );
};
