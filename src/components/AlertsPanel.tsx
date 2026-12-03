import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Crosshair,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatPrice, getAssetConfig } from '../data/assets';
import { PriceAlert } from '../types/market';

interface AlertsPanelProps {
  activeSymbol: string;
  currentPrice?: number;
  alerts: PriceAlert[];
  onCreateAlert: (alert: Omit<PriceAlert, 'id' | 'createdAt' | 'triggered'>) => void;
  onToggleAlert: (id: string) => void;
  onDeleteAlert: (id: string) => void;
  onClearTriggered: () => void;
}

export const AlertsPanel: React.FC<AlertsPanelProps> = ({
  activeSymbol,
  currentPrice,
  alerts,
  onCreateAlert,
  onToggleAlert,
  onDeleteAlert,
  onClearTriggered,
}) => {
  const asset = getAssetConfig(activeSymbol);
  const refPrice = currentPrice ?? asset.basePrice;

  const [condition, setCondition] = useState<'above' | 'below'>('above');
  const [priceStr, setPriceStr] = useState<string>(() =>
    (refPrice + asset.pipSize * 10).toFixed(asset.decimals)
  );
  const [message, setMessage] = useState<string>('');

  useEffect(() => {
    const base = currentPrice ?? asset.basePrice;
    const offset =
      condition === 'above' ? asset.pipSize * 10 : -asset.pipSize * 10;
    setPriceStr((base + offset).toFixed(asset.decimals));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.symbol]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPrice = Number(priceStr);
    if (!Number.isFinite(targetPrice) || targetPrice <= 0) return;

    onCreateAlert({
      symbol: asset.symbol,
      condition,
      price: targetPrice,
      message:
        message.trim() ||
        `${asset.shortName} ${
          condition === 'above' ? 'cruzou acima de' : 'cruzou abaixo de'
        } ${formatPrice(targetPrice, asset.decimals)}`,
      active: true,
    });
    setMessage('');
  };

  const activeAlerts = alerts.filter((a) => !a.triggered);
  const triggeredAlerts = alerts.filter((a) => a.triggered);

  return (
    <div className="flex flex-col h-full overflow-y-auto text-xs">
      {/* Quick Create Form */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-b border-[#2a2e39] space-y-2.5 bg-[#131722]/40"
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-[#d1d4dc]">
            Novo Alerta · {asset.shortName}
          </span>
          {currentPrice !== undefined && (
            <button
              type="button"
              onClick={() => setPriceStr(currentPrice.toFixed(asset.decimals))}
              className="inline-flex items-center gap-1 text-[10px] text-[#2962ff] hover:underline"
            >
              <Crosshair className="w-3 h-3" />
              <span>Atual ({formatPrice(currentPrice, asset.decimals)})</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={condition}
            onChange={(e) =>
              setCondition(e.target.value as 'above' | 'below')
            }
            className="h-8 px-2 rounded bg-[#131722] border border-[#2a2e39] text-xs text-[#d1d4dc] focus:outline-none focus:border-[#2962ff]"
          >
            <option value="above">Cruzar Acima (≥)</option>
            <option value="below">Cruzar Abaixo (≤)</option>
          </select>

          <input
            type="number"
            step={asset.tickSize}
            value={priceStr}
            onChange={(e) => setPriceStr(e.target.value)}
            className="h-8 px-2.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-xs text-[#d1d4dc] focus:outline-none focus:border-[#2962ff]"
          />
        </div>

        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Nota do alerta (ex: Liquidez H4 / IFVG)..."
          className="w-full h-8 px-2.5 rounded bg-[#131722] border border-[#2a2e39] text-xs text-[#d1d4dc] placeholder-[#787b86] focus:outline-none focus:border-[#2962ff]"
        />

        <button
          type="submit"
          className="w-full h-8 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Criar Alerta Visual + Sonoro</span>
        </button>
      </form>

      {/* Active Alerts */}
      <div className="px-3 py-1.5 border-b border-[#2a2e39] text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
        Alertas Ativos ({activeAlerts.length})
      </div>

      {activeAlerts.length === 0 ? (
        <div className="p-4 text-center text-[11px] text-[#787b86]">
          Nenhum alerta ativo. Crie um alerta acima para monitorar rompimentos
          ou zonas de liquidez com aviso sonoro.
        </div>
      ) : (
        <div className="divide-y divide-[#2a2e39]/60">
          {activeAlerts.map((alert) => {
            const aCfg = getAssetConfig(alert.symbol);
            return (
              <div
                key={alert.id}
                className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#2a2e39]/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Bell
                      className={`w-3 h-3 shrink-0 ${
                        alert.active ? 'text-[#f59e0b]' : 'text-[#787b86]'
                      }`}
                    />
                    <span className="font-mono font-bold text-[#d1d4dc]">
                      {aCfg.shortName}
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        alert.condition === 'above'
                          ? 'text-[#089981]'
                          : 'text-[#f23645]'
                      }`}
                    >
                      {alert.condition === 'above' ? '≥' : '≤'}{' '}
                      {formatPrice(alert.price, aCfg.decimals)}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#787b86] truncate pl-4">
                    {alert.message}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleAlert(alert.id)}
                    className="p-1 rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#131722]"
                    title={alert.active ? 'Pausar alerta' : 'Reativar alerta'}
                  >
                    {alert.active ? (
                      <Pause className="w-3 h-3" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAlert(alert.id)}
                    className="p-1 rounded text-[#787b86] hover:text-[#f23645] hover:bg-[#f23645]/10"
                    title="Excluir alerta"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Triggered Log */}
      {triggeredAlerts.length > 0 && (
        <>
          <div className="px-3 py-1.5 border-y border-[#2a2e39] flex items-center justify-between bg-[#131722]/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
              Disparados ({triggeredAlerts.length})
            </span>
            <button
              type="button"
              onClick={onClearTriggered}
              className="text-[10px] text-[#2962ff] hover:underline"
            >
              Limpar histórico
            </button>
          </div>

          <div className="divide-y divide-[#2a2e39]/60">
            {triggeredAlerts.map((alert) => {
              const aCfg = getAssetConfig(alert.symbol);
              const timeStr = alert.triggeredAt
                ? new Date(alert.triggeredAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })
                : '';
              return (
                <div
                  key={alert.id}
                  className="px-3 py-2 flex items-center justify-between gap-2 bg-[#089981]/5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <BellRing className="w-3 h-3 text-[#089981] shrink-0" />
                      <span className="font-mono font-bold text-[#d1d4dc]">
                        {aCfg.shortName}
                      </span>
                      <span className="text-[10px] font-mono text-[#787b86]">
                        {timeStr}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#d1d4dc]/90 truncate pl-4">
                      {alert.message}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAlert(alert.id)}
                    className="p-1 rounded text-[#787b86] hover:text-[#f23645]"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
