import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlignJustify,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  GitBranch,
  GitCommitHorizontal,
  GitFork,
  GitMerge,
  Info,
  Lock,
  Magnet,
  Maximize2,
  Minus,
  MoveRight,
  Plus,
  Repeat,
  Ruler,
  SeparatorVertical,
  SlidersHorizontal,
  Split,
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
  section?: string;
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
        section: 'LINHAS',
        icon: TrendingUp,
      },
      {
        id: 'ray',
        label: 'Raio',
        section: 'LINHAS',
        icon: ArrowUpRight,
      },
      {
        id: 'infoline',
        label: 'Linha de Informações',
        section: 'LINHAS',
        icon: Info,
      },
      {
        id: 'extline',
        label: 'Linha Estendida',
        section: 'LINHAS',
        icon: Maximize2,
      },
      {
        id: 'trendangle',
        label: 'Ângulo de Tendência',
        section: 'LINHAS',
        icon: Compass,
      },
      {
        id: 'hline',
        label: 'Linha Horizontal',
        shortcut: 'Alt+H',
        section: 'LINHAS',
        icon: Minus,
      },
      {
        id: 'hray',
        label: 'Raio Horizontal',
        shortcut: 'Alt+J',
        section: 'LINHAS',
        icon: MoveRight,
      },
      {
        id: 'vline',
        label: 'Linha Vertical',
        shortcut: 'Alt+V',
        section: 'LINHAS',
        icon: SeparatorVertical,
      },
      {
        id: 'crossline',
        label: 'Linha Cruzada',
        shortcut: 'Alt+C',
        section: 'LINHAS',
        icon: Plus,
      },
      {
        id: 'arrow',
        label: 'Seta',
        section: 'LINHAS',
        icon: ArrowUpRight,
      },
      {
        id: 'channel',
        label: 'Canal Paralelo',
        section: 'CANAIS',
        icon: GitCommitHorizontal,
      },
      {
        id: 'regtrend',
        label: 'Tendência de Regressão',
        section: 'CANAIS',
        icon: Activity,
      },
      {
        id: 'flatchannel',
        label: 'Topo / Fundo Plano',
        section: 'CANAIS',
        icon: SlidersHorizontal,
      },
      {
        id: 'disjointchannel',
        label: 'Canal Disjunto',
        section: 'CANAIS',
        icon: Split,
      },
      {
        id: 'pitchfork',
        label: 'Garfo (Pitchfork)',
        section: 'GARFOS',
        icon: GitFork,
      },
      {
        id: 'schiff',
        label: 'Garfo de Schiff',
        section: 'GARFOS',
        icon: GitBranch,
      },
      {
        id: 'modschiff',
        label: 'Garfo de Schiff Modificado',
        section: 'GARFOS',
        icon: GitMerge,
      },
      {
        id: 'insidepitchfork',
        label: 'Garfo Interno',
        section: 'GARFOS',
        icon: GitFork,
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

  const computedFlyoutTop = flyout
    ? Math.max(
        42,
        Math.min(
          flyout.top - 4,
          typeof window !== 'undefined' && openFlyoutGroup && openFlyoutGroup.items.length > 6
            ? Math.max(42, window.innerHeight - 540)
            : flyout.top - 4
        )
      )
    : 42;

  return (
    <aside className="w-[46px] shrink-0 bg-[#000000] border-r border-[#24262b] flex flex-col items-center justify-between py-2 select-none z-20">
      {/* Main Grouped Tool Slots */}
      <div className="flex flex-col items-center gap-1 w-full px-1">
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
                onClick={(e) => {
                  if (hasFlyout && isActive) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setFlyout((prev) =>
                      prev?.groupId === group.groupId
                        ? null
                        : { groupId: group.groupId, top: rect.top }
                    );
                  } else {
                    onSelectTool(currentToolId);
                  }
                }}
                onContextMenu={(e) => {
                  if (!hasFlyout) return;
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  setFlyout({ groupId: group.groupId, top: rect.top });
                }}
                title={`${meta.label}${meta.shortcut ? ` (${meta.shortcut})` : ''}`}
                className={`w-full h-8 rounded flex items-center justify-center transition-colors ${
                  isActive
                    ? isLong
                      ? 'bg-[#089981]/20 text-[#089981]'
                      : isShort
                        ? 'bg-[#f23645]/20 text-[#f23645]'
                        : 'bg-[#22252c] text-white'
                    : 'text-[#d1d4dc]/80 hover:text-white hover:bg-[#1a1c22]'
                }`}
              >
                <Icon className="w-[17px] h-[17px]" />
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
                  className="absolute right-0 top-0 bottom-0 w-3 flex items-center justify-center text-[#787b86] hover:text-white"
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
          className="w-full h-8 rounded flex items-center justify-center text-[#d1d4dc]/80 hover:text-white hover:bg-[#1a1c22] transition-colors"
        >
          <ZoomIn className="w-[17px] h-[17px]" />
        </button>
      </div>

      {/* Bottom Utility Rail */}
      <div className="flex flex-col items-center gap-1 w-full px-1 pt-2 border-t border-[#24262b]">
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
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1a1c22]'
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
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1a1c22]'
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
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1a1c22]'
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
          title={drawingsVisible ? 'Ocultar desenhos' : 'Mostrar desenhos'}
          className={`w-full h-8 rounded flex items-center justify-center transition-colors ${
            !drawingsVisible
              ? 'bg-[#f59e0b]/15 text-[#fbbf24]'
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1a1c22]'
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

      {/* Fixed Scrollable Flyout Sub-Menu with TradingView Section Headers */}
      {flyout && openFlyoutGroup && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{ left: 48, top: computedFlyoutTop }}
          className="fixed z-50 w-64 max-h-[calc(100vh-56px)] overflow-y-auto bg-[#14161c] border border-[#26282e] rounded-md shadow-2xl py-1.5 text-xs"
        >
          {openFlyoutGroup.items.map((item, idx) => {
            const Icon = item.icon;
            const active = activeTool === item.id;
            const starred = favoriteTools.includes(item.id);
            const prevSection =
              idx > 0 ? openFlyoutGroup.items[idx - 1].section : undefined;
            const showSection = item.section && item.section !== prevSection;

            return (
              <React.Fragment key={item.id}>
                {showSection && (
                  <>
                    {idx > 0 && <div className="my-1 border-t border-[#26282e]" />}
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
                      {item.section}
                    </div>
                  </>
                )}
                <div
                  className={`px-2.5 py-1.5 flex items-center justify-between hover:bg-[#22252c] ${
                    active ? 'bg-[#2962ff]/18' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectFromGroup(openFlyoutGroup.groupId, item.id)
                    }
                    className="flex-1 flex items-center gap-2.5 text-left min-w-0"
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#2962ff]' : 'text-[#d1d4dc]'
                      }`}
                    />
                    <span
                      className={`truncate ${
                        active
                          ? 'text-[#93c5fd] font-semibold'
                          : 'text-[#d1d4dc]'
                      }`}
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
              </React.Fragment>
            );
          })}
        </div>
      )}
    </aside>
  );
};
