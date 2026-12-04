import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Loader2, Search, Star, X } from 'lucide-react';
import { ASSETS, normalizeToTwelveDataSymbol } from '../data/assets';
import { searchGlobalSymbols } from '../services/twelveDataService';
import { AssetCategory, TwelveDataSearchResult } from '../types/market';

interface SymbolSearchModalProps {
  isOpen: boolean;
  activeSymbol: string;
  initialQuery?: string;
  apiKey: string;
  watchlistSymbols: string[];
  onClose: () => void;
  onSelectSymbol: (symbol: string) => void;
  onToggleWatchlist: (symbol: string) => void;
}

const CATEGORIES: { id: 'all' | AssetCategory; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'forex', label: 'Forex (28+)' },
  { id: 'metal', label: 'Metais' },
  { id: 'etf', label: 'ETFs / Índices' },
  { id: 'futures', label: 'Futuros' },
  { id: 'crypto', label: 'Cripto' },
];

export const SymbolSearchModal: React.FC<SymbolSearchModalProps> = ({
  isOpen,
  activeSymbol,
  initialQuery = '',
  apiKey,
  watchlistSymbols,
  onClose,
  onSelectSymbol,
  onToggleWatchlist,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | AssetCategory>('all');
  const [remoteResults, setRemoteResults] = useState<TwelveDataSearchResult[]>(
    []
  );
  const [searchingRemote, setSearchingRemote] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery);
      setCategory('all');
      setRemoteResults([]);
      window.setTimeout(() => {
        inputRef.current?.focus();
        const len = inputRef.current?.value.length ?? 0;
        inputRef.current?.setSelectionRange(len, len);
      }, 20);
    }
  }, [isOpen, initialQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    const q = query.trim();
    if (!isOpen || q.length < 1) {
      setRemoteResults([]);
      setSearchingRemote(false);
      return;
    }

    let cancelled = false;
    setSearchingRemote(true);
    const timer = window.setTimeout(async () => {
      const list = await searchGlobalSymbols(q, apiKey);
      if (!cancelled) {
        setRemoteResults(list);
        setSearchingRemote(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, isOpen, apiKey]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qNorm = normalizeToTwelveDataSymbol(query).toLowerCase();
    return ASSETS.filter((a) => {
      const catMatch =
        category === 'all' ||
        a.category === category ||
        (category === 'forex' && a.category === 'forex_jpy') ||
        (category === 'etf' && a.category === 'index');
      if (!catMatch) return false;
      if (!q) return true;
      return (
        a.symbol.toLowerCase().includes(q) ||
        a.shortName.toLowerCase().includes(q) ||
        a.twelveDataSymbol.toLowerCase().includes(q) ||
        (qNorm && a.twelveDataSymbol.toLowerCase().includes(qNorm)) ||
        a.displayName.toLowerCase().includes(q) ||
        a.exchange.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  if (!isOpen) return null;

  const normalizedCustom = normalizeToTwelveDataSymbol(query);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (filtered.length > 0) {
      onSelectSymbol(filtered[0].symbol);
      onClose();
    } else if (remoteResults.length > 0) {
      const first = remoteResults[0];
      const fullSym = first.yahooSymbol
        ? first.yahooSymbol
        : first.exchange
          ? `${first.exchange.toUpperCase()}:${first.symbol.toUpperCase()}`
          : first.symbol.toUpperCase();
      onSelectSymbol(fullSym);
      onClose();
    } else if (normalizedCustom) {
      onSelectSymbol(normalizedCustom);
      onClose();
    }
  };

  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-start justify-center pt-14 p-4"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#1e222d] border border-[#2a2e39] rounded-lg shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 border-b border-[#2a2e39] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#d1d4dc]">
              Buscar Símbolo Global
            </h2>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#2962ff]/15 text-[#93c5fd] font-semibold">
              Forex · Metais · Ações · ETFs · Cripto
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

        <form
          onSubmit={handleSubmit}
          className="px-4 py-2.5 border-b border-[#2a2e39] flex items-center gap-2.5 bg-[#131722]"
        >
          <Search className="w-4 h-4 text-[#787b86] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Digite qualquer paridade ou ativo (ex: GBPJPY, USDBRL, XAGUSD, QQQ, AAPL)..."
            className="w-full bg-transparent text-sm text-[#d1d4dc] placeholder-[#787b86] focus:outline-none"
          />
          {searchingRemote && (
            <Loader2 className="w-4 h-4 text-[#2962ff] animate-spin shrink-0" />
          )}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[#787b86] hover:text-[#d1d4dc]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        <div className="px-4 py-2 border-b border-[#2a2e39] flex items-center gap-1.5 overflow-x-auto bg-[#1e222d]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                category === cat.id
                  ? 'bg-[#2962ff] text-white'
                  : 'bg-[#131722] text-[#787b86] hover:text-[#d1d4dc]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#2a2e39]/60">
          {filtered.map((asset) => {
            const isSelected =
              asset.symbol.toUpperCase() === activeSymbol.toUpperCase();
            const inWatchlist = watchlistSymbols.includes(asset.symbol);
            return (
              <div
                key={asset.symbol}
                className={`px-4 py-2 flex items-center justify-between hover:bg-[#2a2e39] transition-colors ${
                  isSelected ? 'bg-[#2962ff]/15' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectSymbol(asset.symbol);
                    onClose();
                  }}
                  className="flex-1 flex items-center justify-between text-left min-w-0 pr-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-20 font-mono text-xs font-bold text-[#d1d4dc] shrink-0">
                      {asset.shortName}
                    </span>
                    <span className="text-xs text-[#787b86] truncate">
                      {asset.displayName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-mono text-[#787b86]">
                      {asset.twelveDataSymbol}
                    </span>
                    <span className="text-[11px] font-semibold text-[#93c5fd] font-mono">
                      {asset.exchange}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWatchlist(asset.symbol)}
                  title={
                    inWatchlist
                      ? 'Remover da Watchlist'
                      : 'Adicionar à Watchlist'
                  }
                  className="p-1 rounded hover:bg-[#131722]"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      inWatchlist
                        ? 'text-[#f59e0b] fill-[#f59e0b]'
                        : 'text-[#787b86]'
                    }`}
                  />
                </button>
              </div>
            );
          })}

          {remoteResults.length > 0 && (
            <div>
              <div className="px-4 py-1.5 bg-[#131722] text-[10px] font-bold uppercase tracking-wider text-[#787b86] flex items-center gap-1.5">
                <Globe className="w-3 h-3 text-[#089981]" />
                <span>Resultados Globais (Bolsa, B3, Forex &amp; Índices)</span>
              </div>
              {remoteResults.map((item, idx) => {
                const fullSym = item.yahooSymbol
                  ? item.yahooSymbol
                  : item.exchange
                    ? `${item.exchange.toUpperCase()}:${item.symbol.toUpperCase()}`
                    : item.symbol.toUpperCase();
                const inWatchlist = watchlistSymbols.includes(fullSym);
                return (
                  <div
                    key={`${fullSym}-${idx}`}
                    className="px-4 py-2 flex items-center justify-between hover:bg-[#2a2e39] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSymbol(fullSym);
                        onClose();
                      }}
                      className="flex-1 flex items-center justify-between text-left min-w-0 pr-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-20 font-mono text-xs font-bold text-[#d1d4dc] shrink-0">
                          {item.symbol}
                        </span>
                        <span className="text-xs text-[#787b86] truncate">
                          {item.instrument_name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#131722] text-[#787b86]">
                          {item.instrument_type}
                        </span>
                        <span className="text-[11px] font-semibold text-[#34d399] font-mono">
                          {item.exchange}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(fullSym)}
                      title={
                        inWatchlist
                          ? 'Remover da Watchlist'
                          : 'Adicionar à Watchlist'
                      }
                      className="p-1 rounded hover:bg-[#131722]"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          inWatchlist
                            ? 'text-[#f59e0b] fill-[#f59e0b]'
                            : 'text-[#787b86]'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {normalizedCustom && (
            <button
              type="button"
              onClick={() => {
                onSelectSymbol(normalizedCustom);
                onClose();
              }}
              className="w-full px-4 py-2.5 text-left text-xs text-[#2962ff] hover:bg-[#2a2e39] font-medium"
            >
              Abrir símbolo diretamente:{' '}
              <span className="font-mono font-bold">{normalizedCustom}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
