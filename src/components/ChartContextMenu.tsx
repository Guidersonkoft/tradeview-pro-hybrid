import React, { useEffect } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BellPlus,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Minus,
  MoveRight,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Trash2,
  Unlock,
} from 'lucide-react';
import { formatPrice } from '../data/assets';
import { ChartDrawing } from '../types/market';

interface ChartContextMenuProps {
  x: number;
  y: number;
  price: number;
  decimals: number;
  symbolShortName: string;
  drawingsVisible: boolean;
  hasDrawings: boolean;
  hitDrawing?: ChartDrawing | null;
  onAddAlertAtPrice: (price: number) => void;
  onAddHLineAtPrice: (price: number) => void;
  onAddHRayAtPrice: (price: number) => void;
  onQuickPaperOrder: (side: 'buy' | 'sell') => void;
  onPlacePendingOrder?: (side: 'buy' | 'sell', type: 'limit' | 'stop', price: number) => void;
  onEditDrawing?: (d: ChartDrawing) => void;
  onCloneDrawing?: (d: ChartDrawing) => void;
  onToggleLockDrawing?: (d: ChartDrawing) => void;
  onToggleHideDrawing?: (d: ChartDrawing) => void;
  onDeleteDrawing?: (id: string) => void;
  onResetView: () => void;
  onToggleDrawingsVisible: () => void;
  onClearDrawings: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

export const ChartContextMenu: React.FC<ChartContextMenuProps> = ({
  x,
  y,
  price,
  decimals,
  symbolShortName,
  drawingsVisible,
  hasDrawings,
  hitDrawing,
  onAddAlertAtPrice,
  onAddHLineAtPrice,
  onAddHRayAtPrice,
  onQuickPaperOrder,
  onPlacePendingOrder,
  onEditDrawing,
  onCloneDrawing,
  onToggleLockDrawing,
  onToggleHideDrawing,
  onDeleteDrawing,
  onResetView,
  onToggleDrawingsVisible,
  onClearDrawings,
  onOpenSettings,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onClick = () => onClose();
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [onClose]);

  const menuW = 276;
  const menuH = hitDrawing ? 480 : 365;
  const clampedX =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(x, window.innerWidth - menuW - 12))
      : x;
  const clampedY =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(y, window.innerHeight - menuH - 12))
      : y;

  const formattedPrice = formatPrice(price, decimals);

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      style={{ left: clampedX, top: clampedY, width: menuW }}
      className="fixed z-50 bg-[#1e222d] border border-[#2a2e39] rounded-md shadow-2xl py-1 text-xs text-[#d1d4dc] select-none"
    >
      {hitDrawing && (
        <>
          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#93c5fd]">
            Objeto Selecionado
          </div>
          {onEditDrawing && (
            <button
              type="button"
              onClick={() => {
                onEditDrawing(hitDrawing);
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#2a2e39] text-left font-medium text-white"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#2962ff]" />
              <span>Configurações...</span>
            </button>
          )}
          {onCloneDrawing && (
            <button
              type="button"
              onClick={() => {
                onCloneDrawing(hitDrawing);
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#2a2e39] text-left"
            >
              <Copy className="w-3.5 h-3.5 text-[#787b86]" />
              <span>Clonar Desenho</span>
            </button>
          )}
          {onToggleLockDrawing && (
            <button
              type="button"
              onClick={() => {
                onToggleLockDrawing(hitDrawing);
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#2a2e39] text-left"
            >
              {hitDrawing.locked ? (
                <Unlock className="w-3.5 h-3.5 text-[#f59e0b]" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[#787b86]" />
              )}
              <span>{hitDrawing.locked ? 'Desbloquear Posição' : 'Bloquear Posição'}</span>
            </button>
          )}
          {onToggleHideDrawing && (
            <button
              type="button"
              onClick={() => {
                onToggleHideDrawing(hitDrawing);
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#2a2e39] text-left"
            >
              <EyeOff className="w-3.5 h-3.5 text-[#787b86]" />
              <span>Ocultar Objeto</span>
            </button>
          )}
          {onDeleteDrawing && (
            <button
              type="button"
              onClick={() => {
                onDeleteDrawing(hitDrawing.id);
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#f23645]/15 text-[#f87171] text-left"
            >
              <span className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir Objeto</span>
              </span>
              <span className="text-[10px] font-mono text-[#787b86]">Del</span>
            </button>
          )}
          <div className="my-1 border-t border-[#2a2e39]" />
        </>
      )}
      <button
        type="button"
        onClick={() => {
          onAddAlertAtPrice(price);
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#2a2e39] text-left"
      >
        <span className="flex items-center gap-2">
          <BellPlus className="w-3.5 h-3.5 text-[#f59e0b]" />
          <span>Adicionar Alerta em {formattedPrice}</span>
        </span>
        <span className="text-[10px] font-mono text-[#787b86]">Alt+A</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onAddHLineAtPrice(price);
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#2a2e39] text-left"
      >
        <span className="flex items-center gap-2">
          <Minus className="w-3.5 h-3.5 text-[#2962ff]" />
          <span>Linha Horizontal em {formattedPrice}</span>
        </span>
        <span className="text-[10px] font-mono text-[#787b86]">Alt+H</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onAddHRayAtPrice(price);
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#2a2e39] text-left"
      >
        <span className="flex items-center gap-2">
          <MoveRight className="w-3.5 h-3.5 text-[#2962ff]" />
          <span>Raio Horizontal em {formattedPrice}</span>
        </span>
        <span className="text-[10px] font-mono text-[#787b86]">Alt+J</span>
      </button>

      <div className="my-1 border-t border-[#2a2e39]" />

      <button
        type="button"
        onClick={() => {
          onQuickPaperOrder('buy');
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#089981]/15 text-[#34d399] text-left font-medium"
      >
        <ArrowUp className="w-3.5 h-3.5" />
        <span>Comprar {symbolShortName} a Mercado (Paper)</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onQuickPaperOrder('sell');
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#f23645]/15 text-[#f87171] text-left font-medium"
      >
        <ArrowDown className="w-3.5 h-3.5" />
        <span>Vender {symbolShortName} a Mercado (Paper)</span>
      </button>

      {onPlacePendingOrder && (
        <>
          <button
            type="button"
            onClick={() => {
              onPlacePendingOrder('buy', 'limit', price);
              onClose();
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#2962ff]/15 text-[#93c5fd] text-left"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>Comprar Limite @ {formattedPrice}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onPlacePendingOrder('sell', 'limit', price);
              onClose();
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#f23645]/15 text-[#fca5a5] text-left"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>Vender Limite @ {formattedPrice}</span>
          </button>
        </>
      )}

      <div className="my-1 border-t border-[#2a2e39]" />

      <button
        type="button"
        onClick={() => {
          onResetView();
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#2a2e39] text-left"
      >
        <span className="flex items-center gap-2">
          <RotateCcw className="w-3.5 h-3.5 text-[#787b86]" />
          <span>Resetar Visualização do Gráfico</span>
        </span>
        <span className="text-[10px] font-mono text-[#787b86]">Alt+R</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onToggleDrawingsVisible();
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#2a2e39] text-left"
      >
        {drawingsVisible ? (
          <EyeOff className="w-3.5 h-3.5 text-[#787b86]" />
        ) : (
          <Eye className="w-3.5 h-3.5 text-[#787b86]" />
        )}
        <span>
          {drawingsVisible ? 'Ocultar Desenhos' : 'Mostrar Desenhos'}
        </span>
      </button>

      <button
        type="button"
        disabled={!hasDrawings}
        onClick={() => {
          onClearDrawings();
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#f23645]/10 text-[#f87171] disabled:opacity-35 disabled:pointer-events-none text-left"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Remover Todos os Desenhos</span>
      </button>

      <div className="my-1 border-t border-[#2a2e39]" />

      <button
        type="button"
        onClick={() => {
          onOpenSettings();
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#2a2e39] text-left"
      >
        <Settings className="w-3.5 h-3.5 text-[#787b86]" />
        <span>Configurações do Gráfico...</span>
      </button>
    </div>
  );
};
