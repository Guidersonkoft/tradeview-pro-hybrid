import React, { useEffect, useState } from 'react';
import {
  AlignJustify,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  GitCommitHorizontal,
  Lock,
  Magnet,
  Minus,
  MoveRight,
  Repeat,
  Ruler,
  SeparatorVertical,
  Square,
  Star,
  Trash2,
  TrendingUp,
  Type,
  Unlock,
  ZoomIn,
} from 'lucide-react';
import { DrawingTool } from '../types/market';

interface DrawingToolbarProps {
  activeTool: DrawingTool;
  favoriteTools: DrawingTool[];
  magnetEnabled: boolean;
  stayInDrawingMode: boolean;
  drawingsLocked: boolean;
  drawingsVisible: boolean;
  drawingCount: number;
  onSelectTool: (tool: DrawingTool) => void;
  onToggleFavoriteTool: (tool: DrawingTool) => void;
  onZoomIn: () => void;
  onToggleMagnet: () => void;
  onToggleStayInDrawingMode: () => void;
  onToggleDrawingsLocked: () => void;
  onToggleDrawingsVisible: () => void;
  onClearAll: () => void;
}

interface SubTool {
  id: DrawingTool;
  label: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface ToolGroup {
  groupId: string;
  defaultTool: DrawingTool;
  items: SubTool[];
}

const TOOL_GROUPS: ToolGroup[] = [
  {
    groupId: 'cursor',
    defaultTool: 'crosshair',
    items: [
      { id: 'crosshair', label: 'Crosshair', shortcut: 'Esc', icon: Crosshair },
    ],
  },
  {
    groupId: 'lines',
    defaultTool: 'trendline',
    items: [
      {
        id: 'trendline',
        label: 'Linha de Tendência',
        shortcut: 'Alt+T',
        icon: TrendingUp,
      },
      {
        id: 'hray',
        label: 'Raio Horizontal',
        shortcut: 'Alt+J',
        icon: MoveRight,
      },
      {
        id: 'hline',
        label: 'Linha Horizontal',
        shortcut: 'Alt+H',
        icon: Minus,
      },
      {
        id: 'vline',
        label: 'Linha Vertical',
        shortcut: 'Alt+V',
        icon: SeparatorVertical,
      },
      {
        id: 'channel',
        label: 'Canal Paralelo',
        icon: GitCommitHorizontal,
      },
    ],
  },
  {
    groupId: 'fib',
    defaultTool: 'fib',
    items: [
      {
        id: 'fib',
        label: 'Retração de Fibonacci',
        shortcut: 'Alt+F',
        icon: AlignJustify,
      },
    ],
  },
  {
    groupId: 'shapes',
    defaultTool: 'rect',
    items: [{ id: 'rect', label: 'Retângulo', icon: Square }],
  },
  {
    groupId: 'text',
    defaultTool: 'text',
    items: [{ id: 'text', label: 'Texto', icon: Type }],
  },
  {
    groupId: 'positions',
    defaultTool: 'long',
    items: [
      { id: 'long', label: 'Posição Comprada (1:3)', icon: ArrowUpRight },
      { id: 'short', label: 'Posição Vendida (1:3)', icon: ArrowDownRight },
    ],
  },
  {
    groupId: 'measure',
    defaultTool: 'measure',
    items: [{ id: 'measure', label: 'Régua (Medir)', icon: Ruler }],
  },
];

export const TOOL_META_MAP: Record<DrawingTool, SubTool> = TOOL_GROUPS.reduce(
  (acc, g) => {
    for (const item of g.items) {
      acc[item.id] = item;
    }
    return acc;
  },
  {} as Record<DrawingTool, SubTool>
);

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  activeTool,
  favoriteTools,
  magnetEnabled,
  stayInDrawingMode,
  drawingsLocked,
  drawingsVisible,
  drawingCount,
  onSelectTool,
  onToggleFavoriteTool,
  onZoomIn,
  onToggleMagnet,
  onToggleStayInDrawingMode,
  onToggleDrawingsLocked,
  onToggleDrawingsVisible,
  onClearAll,
}) => {
  const [groupLastTool, setGroupLastTool] = useState<
    Record<string, DrawingTool>
  >({
    cursor: 'crosshair',
    lines: 'trendline',
    fib: 'fib',
    shapes: 'rect',
    text: 'text',
    positions: 'long',
    measure: 'measure',
  });

  const [flyout, setFlyout] = useState<{
    groupId: string;
    top: number;
  } | null>(null);

  useEffect(() => {
    const onOutside = () => setFlyout(null);
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, []);

  const handleSelectFromGroup = (groupId: string, tool: DrawingTool) => {
    setGroupLastTool((prev) => ({ ...prev, [groupId]: tool }));
    onSelectTool(tool);
    setFlyout(null);
  };

  const openFlyoutGroup = flyout
    ? TOOL_GROUPS.find((g) => g.groupId === flyout.groupId) ?? null
    : null;

  return (
    <aside className="w-[52px] shrink-0 bg-[#131722] border-r border-[#2a2e39] flex flex-col items-center justify-between py-2 select-none z-20">
      {/* Main Grouped Tool Slots */}
      <div className="flex flex-col items-center gap-1 w-full px-1.5">
        {TOOL_GROUPS.map((group) => {
          const currentToolId =
            group.items.find((i) => i.id === activeTool)?.id ??
            groupLastTool[group.groupId] ??
            group.defaultTool;
          const meta = TOOL_META_MAP[currentToolId];
          const Icon = meta.icon;
          const isActive = group.items.some((i) => i.id === activeTool);
          const hasFlyout = group.items.length > 1;
          const isLong = currentToolId === 'long';
          const isShort = currentToolId === 'short';

          return (
            <div key={group.groupId} className="relative w-full flex items-center">
              <button
                type="button"
                onClick={() => onSelectTool(currentToolId)}
                title={`${meta.label}${meta.shortcut ? ` (${meta.shortcut})` : ''}`}
                className={`w-full h-9 rounded flex items-center justify-center transition-colors ${
                  isActive
                    ? isLong
                      ? 'bg-[#089981]/20 text-[#089981]'
                      : isShort
                        ? 'bg-[#f23645]/20 text-[#f23645]'
                        : 'bg-[#2962ff]/20 text-[#2962ff]'
                    : 'text-[#d1d4dc]/80 hover:text-white hover:bg-[#2a2e39]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </button>

              {hasFlyout && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    setFlyout((prev) =>
                      prev?.groupId === group.groupId
                        ? null
                        : { groupId: group.groupId, top: rect.top }
                    );
                  }}
                  title="Mais ferramentas"
                  className="absolute right-0 top-1 bottom-1 w-2.5 flex items-center justify-center text-[#787b86] hover:text-[#d1d4dc]"
                >
                  <ChevronRight className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          );
        })}

        {/* Zoom In Tool */}
        <button
          type="button"
          onClick={onZoomIn}
          title="Ampliar (Zoom In)"
          className="w-full h-9 rounded flex items-center justify-center text-[#d1d4dc]/80 hover:text-white hover:bg-[#2a2e39] transition-colors"
        >
          <ZoomIn className="w-[18px] h-[18px]" />
        </button>
      </div>

      {/* Bottom Utility Rail */}
      <div className="flex flex-col items-center gap-1 w-full px-1.5 pt-2 border-t border-[#2a2e39]">
        <button
          type="button"
          onClick={onToggleMagnet}
          title={
            magnetEnabled
              ? 'Ímã OHLC Ativo'
              : 'Ativar Ímã OHLC (ajusta aos candles)'
          }
          className={`w-full h-8 rounded flex items-center justify-center transition-colors ${
            magnetEnabled
              ? 'bg-[#2962ff]/20 text-[#2962ff]'
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]'
          }`}
        >
          <Magnet className="w-[17px] h-[17px]" />
        </button>

        <button
          type="button"
          onClick={onToggleStayInDrawingMode}
          title={
            stayInDrawingMode
              ? 'Permanecer no Modo de Desenho (Ativo)'
              : 'Permanecer no Modo de Desenho'
          }
          className={`w-full h-8 rounded flex items-center justify-center transition-colors ${
            stayInDrawingMode
              ? 'bg-[#2962ff]/20 text-[#2962ff]'
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]'
          }`}
        >
          <Repeat className="w-[17px] h-[17px]" />
        </button>

        <button
          type="button"
          onClick={onToggleDrawingsLocked}
          title={
            drawingsLocked
              ? 'Desenhos Travados (clique para destravar)'
              : 'Travar Todas as Ferramentas de Desenho'
          }
          className={`w-full h-8 rounded flex items-center justify-center transition-colors ${
            drawingsLocked
              ? 'bg-[#f59e0b]/20 text-[#fbbf24]'
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]'
          }`}
        >
          {drawingsLocked ? (
            <Lock className="w-[17px] h-[17px]" />
          ) : (
            <Unlock className="w-[17px] h-[17px]" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleDrawingsVisible}
          title={
            drawingsVisible ? 'Ocultar desenhos' : 'Mostrar desenhos'
          }
          className={`w-full h-8 rounded flex items-center justify-center transition-colors ${
            !drawingsVisible
              ? 'bg-[#f59e0b]/15 text-[#fbbf24]'
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]'
          }`}
        >
          {drawingsVisible ? (
            <Eye className="w-[17px] h-[17px]" />
          ) : (
            <EyeOff className="w-[17px] h-[17px]" />
          )}
        </button>

        <button
          type="button"
          onClick={onClearAll}
          disabled={drawingCount === 0}
          title={`Remover desenhos (${drawingCount})`}
          className="relative w-full h-8 rounded flex items-center justify-center text-[#787b86] hover:text-[#f23645] hover:bg-[#f23645]/10 disabled:opacity-35 disabled:pointer-events-none transition-colors"
        >
          <Trash2 className="w-[17px] h-[17px]" />
          {drawingCount > 0 && (
            <span className="absolute top-0.5 right-1 min-w-[13px] h-[13px] px-0.5 rounded-full bg-[#2962ff] text-[8px] font-bold text-white flex items-center justify-center">
              {drawingCount}
            </span>
          )}
        </button>
      </div>

      {/* Fixed Flyout Sub-Menu (never clipped by overflow-hidden) */}
      {flyout && openFlyoutGroup && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{ left: 54, top: Math.max(44, flyout.top - 4) }}
          className="fixed z-50 w-56 bg-[#1e222d] border border-[#2a2e39] rounded-md shadow-2xl py-1 text-xs"
        >
          {openFlyoutGroup.items.map((item) => {
            const Icon = item.icon;
            const active = activeTool === item.id;
            const starred = favoriteTools.includes(item.id);
            return (
              <div
                key={item.id}
                className={`px-2.5 py-1.5 flex items-center justify-between hover:bg-[#2a2e39] ${
                  active ? 'bg-[#2962ff]/15' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    handleSelectFromGroup(openFlyoutGroup.groupId, item.id)
                  }
                  className="flex-1 flex items-center gap-2.5 text-left"
                >
                  <Icon
                    className={`w-4 h-4 ${
                      active ? 'text-[#2962ff]' : 'text-[#d1d4dc]'
                    }`}
                  />
                  <span
                    className={
                      active ? 'text-[#93c5fd] font-semibold' : 'text-[#d1d4dc]'
                    }
                  >
                    {item.label}
                  </span>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {item.shortcut && (
                    <span className="text-[10px] font-mono text-[#787b86]">
                      {item.shortcut}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteTool(item.id)}
                    title={
                      starred
                        ? 'Remover da barra flutuante de favoritos'
                        : 'Fixar nos favoritos'
                    }
                    className="p-0.5 rounded hover:bg-[#131722]"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        starred
                          ? 'text-[#f59e0b] fill-[#f59e0b]'
                          : 'text-[#787b86]'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
};
