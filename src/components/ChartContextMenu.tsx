import React, { useEffect } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BellPlus,
  Eye,
  EyeOff,
  Minus,
  MoveRight,
  RotateCcw,
  Settings,
  Trash2,
} from 'lucide-react';
import { formatPrice } from '../data/assets';

interface ChartContextMenuProps {
  x: number;
  y: number;
  price: number;
  decimals: number;
  symbolShortName: string;
  drawingsVisible: boolean;
  hasDrawings: boolean;
  onAddAlertAtPrice: (price: number) => void;
  onAddHLineAtPrice: (price: number) => void;
  onAddHRayAtPrice: (price: number) => void;
  onQuickPaperOrder: (side: 'buy' | 'sell') => void;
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
  onAddAlertAtPrice,
  onAddHLineAtPrice,
  onAddHRayAtPrice,
  onQuickPaperOrder,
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

  const menuW = 264;
  const menuH = 310;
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
