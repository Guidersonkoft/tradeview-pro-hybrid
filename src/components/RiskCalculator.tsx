import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { formatPrice, getAssetConfig } from '../data/assets';
import { RiskSetupSync } from '../types/market';
import {
  calculateAutoTakeProfit,
  calculateRiskMetrics,
} from '../utils/riskMath';

interface RiskCalculatorProps {
  activeSymbol: string;
  currentPrice?: number;
  riskSetupSync: RiskSetupSync | null;
}

const TRADES_STORAGE_KEY = 'tradeview_daily_trade_counter';
const MAX_DAILY_TRADES = 2;

function getTodayBrtKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function loadTodayTrades(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(TRADES_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date: string; count: number };
    if (parsed.date === getTodayBrtKey() && Number.isFinite(parsed.count)) {
      return Math.max(0, parsed.count);
    }
  } catch {
    // ignore storage errors
  }
  return 0;
}

function saveTodayTrades(count: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      TRADES_STORAGE_KEY,
      JSON.stringify({ date: getTodayBrtKey(), count })
    );
  } catch {
    // ignore storage errors
  }
}

export const RiskCalculator: React.FC<RiskCalculatorProps> = ({
  activeSymbol,
  currentPrice,
  riskSetupSync,
}) => {
  const asset = useMemo(() => getAssetConfig(activeSymbol), [activeSymbol]);

  const [balance, setBalance] = useState<number>(10000);
  const [riskPercent, setRiskPercent] = useState<number>(1);
  const [side, setSide] = useState<'long' | 'short'>('long');
  const [lockRR, setLockRR] = useState<boolean>(true);
  const [tradesToday, setTradesToday] = useState<number>(() =>
    loadTodayTrades()
  );

  const defaultEntry = currentPrice ?? asset.basePrice;
  const defaultStopDist = Math.max(asset.pipSize * 15, defaultEntry * 0.002);

  const [entryStr, setEntryStr] = useState<string>(() =>
    defaultEntry.toFixed(asset.decimals)
  );
  const [stopStr, setStopStr] = useState<string>(() =>
    (defaultEntry - defaultStopDist).toFixed(asset.decimals)
  );
  const [tpStr, setTpStr] = useState<string>(() =>
    (defaultEntry + defaultStopDist * 3).toFixed(asset.decimals)
  );

  // Reset levels cleanly when active symbol changes
  useEffect(() => {
    const refPrice = currentPrice ?? asset.basePrice;
    const dist = Math.max(asset.pipSize * 15, refPrice * 0.002);
    const sl = side === 'long' ? refPrice - dist : refPrice + dist;
    const tp = calculateAutoTakeProfit(refPrice, sl, 3);
    setEntryStr(refPrice.toFixed(asset.decimals));
    setStopStr(sl.toFixed(asset.decimals));
    setTpStr(tp.toFixed(asset.decimals));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.symbol]);

  // Sync automatically when user places a Long or Short 1:3 drawing on CustomChartEngine
  useEffect(() => {
    if (!riskSetupSync) return;
    const syncAsset = getAssetConfig(riskSetupSync.symbol);
    setSide(riskSetupSync.side);
    setEntryStr(riskSetupSync.entry.toFixed(syncAsset.decimals));
    setStopStr(riskSetupSync.stopLoss.toFixed(syncAsset.decimals));
    setTpStr(riskSetupSync.takeProfit.toFixed(syncAsset.decimals));
    setLockRR(true);
  }, [riskSetupSync]);

  const entry = Number(entryStr) || 0;
  const stopLoss = Number(stopStr) || 0;
  const takeProfit = Number(tpStr) || 0;

  const updateLockedTP = (nextEntry: number, nextStop: number) => {
    if (!lockRR) return;
    const autoTp = calculateAutoTakeProfit(nextEntry, nextStop, 3);
    setTpStr(autoTp.toFixed(asset.decimals));
  };

  const handleEntryChange = (val: string) => {
    setEntryStr(val);
    const nEntry = Number(val);
    const nStop = Number(stopStr);
    if (Number.isFinite(nEntry) && Number.isFinite(nStop)) {
      if (nEntry > nStop) setSide('long');
      else if (nEntry < nStop) setSide('short');
      updateLockedTP(nEntry, nStop);
    }
  };

  const handleStopChange = (val: string) => {
    setStopStr(val);
    const nEntry = Number(entryStr);
    const nStop = Number(val);
    if (Number.isFinite(nEntry) && Number.isFinite(nStop)) {
      if (nEntry > nStop) setSide('long');
      else if (nEntry < nStop) setSide('short');
      updateLockedTP(nEntry, nStop);
    }
  };

  const handleSideSwitch = (nextSide: 'long' | 'short') => {
    setSide(nextSide);
    const dist =
      Math.abs(entry - stopLoss) || Math.max(asset.pipSize * 15, entry * 0.002);
    const nextStop = nextSide === 'long' ? entry - dist : entry + dist;
    setStopStr(nextStop.toFixed(asset.decimals));
    if (lockRR) {
      setTpStr(
        calculateAutoTakeProfit(entry, nextStop, 3).toFixed(asset.decimals)
      );
    }
  };

  const handleUseCurrentPrice = () => {
    if (!currentPrice) return;
    const dist =
      Math.abs(entry - stopLoss) ||
      Math.max(asset.pipSize * 15, currentPrice * 0.002);
    const nextStop =
      side === 'long' ? currentPrice - dist : currentPrice + dist;
    setEntryStr(currentPrice.toFixed(asset.decimals));
    setStopStr(nextStop.toFixed(asset.decimals));
    if (lockRR) {
      setTpStr(
        calculateAutoTakeProfit(currentPrice, nextStop, 3).toFixed(
          asset.decimals
        )
      );
    }
  };

  const metrics = useMemo(
    () =>
      calculateRiskMetrics({
        asset,
        balance,
        riskPercent,
        entry,
        stopLoss,
        takeProfit,
      }),
    [asset, balance, riskPercent, entry, stopLoss, takeProfit]
  );

  const updateTrades = (next: number) => {
    const clamped = Math.max(0, next);
    setTradesToday(clamped);
    saveTodayTrades(clamped);
  };

  const limitReached = tradesToday >= MAX_DAILY_TRADES;

  return (
    <div className="flex flex-col h-full overflow-y-auto p-3 space-y-3 text-xs">
      {/* Daily Limit Tracker */}
      <div
        className={`p-2.5 rounded border flex items-center justify-between ${
          limitReached
            ? 'bg-[#f23645]/10 border-[#f23645]/50'
            : 'bg-[#131722] border-[#2a2e39]'
        }`}
      >
        <div className="flex items-center gap-2">
          {limitReached ? (
            <AlertTriangle className="w-4 h-4 text-[#f23645] shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-[#089981] shrink-0" />
          )}
          <div>
            <div className="font-bold text-[#d1d4dc] tabular-nums">
              Trades Hoje: {tradesToday}/{MAX_DAILY_TRADES}
            </div>
            <div className="text-[10px] text-[#787b86]">
              {limitReached
                ? 'Limite diário atingido! Proteja seu capital.'
                : 'Gestão disciplinada ativa'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateTrades(tradesToday - 1)}
            disabled={tradesToday === 0}
            className="w-6 h-6 rounded bg-[#1e222d] hover:bg-[#2a2e39] border border-[#2a2e39] flex items-center justify-center text-[#d1d4dc] disabled:opacity-40"
            title="Decrementar trade"
          >
            <Minus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => updateTrades(tradesToday + 1)}
            className="w-6 h-6 rounded bg-[#1e222d] hover:bg-[#2a2e39] border border-[#2a2e39] flex items-center justify-center text-[#d1d4dc]"
            title="Registrar trade executado"
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => updateTrades(0)}
            className="w-6 h-6 rounded bg-[#1e222d] hover:bg-[#2a2e39] border border-[#2a2e39] flex items-center justify-center text-[#787b86] hover:text-[#d1d4dc]"
            title="Zerar contador diário"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Asset Header + Side Switch */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] uppercase text-[#787b86] block">
            Ativo Selecionado
          </span>
          <span className="font-mono font-bold text-[#d1d4dc]">
            {asset.shortName}
          </span>
        </div>

        <div className="flex bg-[#131722] rounded border border-[#2a2e39] p-0.5">
          <button
            type="button"
            onClick={() => handleSideSwitch('long')}
            className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
              side === 'long'
                ? 'bg-[#089981] text-white'
                : 'text-[#787b86] hover:text-[#d1d4dc]'
            }`}
          >
            LONG
          </button>
          <button
            type="button"
            onClick={() => handleSideSwitch('short')}
            className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
              side === 'short'
                ? 'bg-[#f23645] text-white'
                : 'text-[#787b86] hover:text-[#d1d4dc]'
            }`}
          >
            SHORT
          </button>
        </div>
      </div>

      {/* Account Balance & Risk % */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="text-[11px] text-[#787b86]">Saldo ($)</label>
          <input
            type="number"
            min={0}
            step="100"
            value={balance}
            onChange={(e) => setBalance(Math.max(0, Number(e.target.value)))}
            className="w-full h-8 px-2.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-xs text-[#d1d4dc] focus:outline-none focus:border-[#2962ff]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-[#787b86]">Risco (%)</label>
          <input
            type="number"
            min={0.1}
            max={100}
            step="0.25"
            value={riskPercent}
            onChange={(e) =>
              setRiskPercent(Math.max(0, Number(e.target.value)))
            }
            className="w-full h-8 px-2.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-xs text-[#d1d4dc] focus:outline-none focus:border-[#2962ff]"
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {[0.5, 1, 1.5, 2].map((pct) => (
          <button
            key={pct}
            type="button"
            onClick={() => setRiskPercent(pct)}
            className={`flex-1 py-1 rounded border text-[10px] font-mono font-semibold transition-colors ${
              riskPercent === pct
                ? 'bg-[#2962ff]/20 border-[#2962ff] text-[#93c5fd]'
                : 'bg-[#131722] border-[#2a2e39] text-[#787b86] hover:text-[#d1d4dc]'
            }`}
          >
            {pct}%
          </button>
        ))}
      </div>

      {/* Entry / Stop Loss / Target */}
      <div className="space-y-2 pt-1 border-t border-[#2a2e39]">
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-[#787b86]">
              Preço de Entrada
            </label>
            {currentPrice !== undefined && (
              <button
                type="button"
                onClick={handleUseCurrentPrice}
                className="inline-flex items-center gap-1 text-[10px] text-[#2962ff] hover:underline"
              >
                <Crosshair className="w-3 h-3" />
                <span>Atual ({formatPrice(currentPrice, asset.decimals)})</span>
              </button>
            )}
          </div>
          <input
            type="number"
            step={asset.tickSize}
            value={entryStr}
            onChange={(e) => handleEntryChange(e.target.value)}
            className="w-full h-8 px-2.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-xs text-[#d1d4dc] focus:outline-none focus:border-[#2962ff]"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-[#f23645]">Stop Loss</label>
            <span className="text-[10px] font-mono text-[#787b86]">
              Distância: {metrics.stopPipsOrPoints.toFixed(1)}{' '}
              {metrics.pipOrPointLabel}
            </span>
          </div>
          <input
            type="number"
            step={asset.tickSize}
            value={stopStr}
            onChange={(e) => handleStopChange(e.target.value)}
            className="w-full h-8 px-2.5 rounded bg-[#131722] border border-[#f23645]/40 font-mono text-xs text-[#d1d4dc] focus:outline-none focus:border-[#f23645]"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-[#089981]">
              Alvo (Take Profit)
            </label>
            <button
              type="button"
              onClick={() => {
                const nextLock = !lockRR;
                setLockRR(nextLock);
                if (nextLock) {
                  setTpStr(
                    calculateAutoTakeProfit(entry, stopLoss, 3).toFixed(
                      asset.decimals
                    )
                  );
                }
              }}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                lockRR
                  ? 'bg-[#089981]/15 border-[#089981]/50 text-[#089981]'
                  : 'bg-[#131722] border-[#2a2e39] text-[#787b86]'
              }`}
            >
              {lockRR ? (
                <Lock className="w-2.5 h-2.5" />
              ) : (
                <Unlock className="w-2.5 h-2.5" />
              )}
              <span>Trava 1:3 R:R</span>
            </button>
          </div>
          <input
            type="number"
            step={asset.tickSize}
            value={tpStr}
            disabled={lockRR}
            onChange={(e) => setTpStr(e.target.value)}
            className="w-full h-8 px-2.5 rounded bg-[#131722] border border-[#089981]/40 font-mono text-xs text-[#d1d4dc] disabled:opacity-75 focus:outline-none focus:border-[#089981]"
          />
        </div>
      </div>

      {metrics.validationError && (
        <div className="p-2 rounded bg-[#f23645]/10 border border-[#f23645]/40 text-[#f87171] text-[11px]">
          {metrics.validationError}
        </div>
      )}

      {/* Results Card */}
      <div className="p-3 rounded bg-[#131722] border border-[#2a2e39] space-y-2.5">
        <div className="flex items-center justify-between pb-2 border-b border-[#2a2e39]">
          <span className="text-[11px] text-[#787b86]">Tamanho Sugerido</span>
          <div className="text-right">
            <div className="text-base font-bold font-mono text-[#2962ff] tabular-nums">
              {asset.category === 'futures'
                ? `${metrics.positionSize.toFixed(2)} (${metrics.recommendedIntegerContracts} inteiros)`
                : metrics.positionSize.toFixed(2)}
            </div>
            <div className="text-[10px] text-[#787b86]">{metrics.unitLabel}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="p-2 rounded bg-[#1e222d] border border-[#2a2e39]">
            <div className="text-[#787b86]">Valor Arriscado</div>
            <div className="font-mono font-bold text-[#f23645] text-sm tabular-nums">
              -${metrics.riskAmount.toFixed(2)}
            </div>
          </div>

          <div className="p-2 rounded bg-[#1e222d] border border-[#2a2e39]">
            <div className="text-[#787b86]">Lucro Projetado</div>
            <div className="font-mono font-bold text-[#089981] text-sm tabular-nums">
              +${metrics.rewardAmount.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] pt-1">
          <span className="text-[#787b86]">Relação Risco : Retorno</span>
          <span className="font-mono font-bold text-[#d1d4dc] tabular-nums">
            1 : {metrics.rrRatio.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );
};
