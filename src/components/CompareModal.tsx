import React, { useEffect, useMemo, useState } from 'react';
import { Check, GitCompareArrows, Search, X } from 'lucide-react';
import { ASSETS } from '../data/assets';

interface CompareModalProps {
  isOpen: boolean;
  activeSymbol: string;
  compareSymbols: string[];
  onToggleCompareSymbol: (symbol: string) => void;
  onClearCompare: () => void;
  onClose: () => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  isOpen,
  activeSymbol,
  compareSymbols,
  onToggleCompareSymbol,
  onClearCompare,
  onClose,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ASSETS.filter((a) => {
      if (a.symbol.toUpperCase() === activeSymbol.toUpperCase()) return false;
      if (!q) return true;
      return (
        a.shortName.toLowerCase().includes(q) ||
        a.displayName.toLowerCase().includes(q) ||
        a.twelveDataSymbol.toLowerCase().includes(q)
      );
    });
  }, [activeSymbol, query]);

  if (!isOpen) return null;

  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-start justify-center pt-16 p-4"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#1e222d] border border-[#2a2e39] rounded-lg shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 border-b border-[#2a2e39] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="w-4 h-4 text-[#2962ff]" />
            <h2 className="text-sm font-bold text-[#d1d4dc]">
              Comparar ou Adicionar Símbolo (SMT)
            </h2>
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
            placeholder="Comparar para divergência SMT (ex: XAGUSD, EURUSD, QQQ)..."
            autoFocus
            className="w-full bg-transparent text-xs text-[#d1d4dc] placeholder-[#787b86] focus:outline-none"
          />
        </div>

        <div className="px-4 py-2 bg-[#131722]/60 border-b border-[#2a2e39] flex items-center justify-between text-[11px] text-[#787b86]">
          <span>Escala alterada para % automaticamente ao comparar.</span>
          {compareSymbols.length > 0 && (
            <button
              type="button"
              onClick={onClearCompare}
              className="text-[#f23645] hover:underline font-medium"
            >
              Limpar ({compareSymbols.length})
            </button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#2a2e39]/60">
          {list.map((asset) => {
            const active = compareSymbols.includes(asset.symbol);
            return (
              <button
                key={asset.symbol}
                type="button"
                onClick={() => onToggleCompareSymbol(asset.symbol)}
                className={`w-full px-4 py-2 flex items-center justify-between text-left hover:bg-[#2a2e39] transition-colors ${
                  active ? 'bg-[#2962ff]/15' : ''
                }`}
              >
                <div className="min-w-0 pr-3">
                  <div className="text-xs font-bold text-[#d1d4dc] font-mono">
                    {asset.shortName}{' '}
                    <span className="text-[10px] font-normal text-[#787b86]">
                      · {asset.exchange}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#787b86] truncate">
                    {asset.displayName}
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#2962ff] border-[#2962ff] text-white'
                      : 'border-[#2a2e39] text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
