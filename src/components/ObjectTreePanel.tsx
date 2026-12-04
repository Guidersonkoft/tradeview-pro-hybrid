import React from 'react';
import {
  Activity,
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpRight,
  Box,
  Calendar,
  CalendarClock,
  Circle,
  Compass,
  Eye,
  EyeOff,
  GitBranch,
  GitCommitHorizontal,
  GitFork,
  GitMerge,
  Grid,
  Highlighter,
  Info,
  Lock,
  Maximize2,
  MessageSquare,
  Minus,
  MoveRight,
  MoveVertical,
  Paintbrush,
  Percent,
  Plus,
  Orbit,
  RotateCw,
  Route,
  Ruler,
  Settings,
  SlidersHorizontal,
  Spline,
  Split,
  Square,
  Tag,
  Trash2,
  TrendingUp,
  Triangle,
  Type,
  Unlock,
  Waves,
  Waypoints,
} from 'lucide-react';
import { formatPrice, getAssetConfig } from '../data/assets';
import { ChartDrawing, OverlaySettings } from '../types/market';

interface ObjectTreePanelProps {
  activeSymbol: string;
  overlays: OverlaySettings;
  drawings: ChartDrawing[];
  onToggleOverlay: (key: keyof OverlaySettings) => void;
  onUpdateDrawing?: (drawing: ChartDrawing) => void;
  onEditDrawing?: (drawing: ChartDrawing) => void;
  onRemoveDrawing: (id: string) => void;
  onClearDrawings: () => void;
}

const INDICATOR_LABELS: { key: keyof OverlaySettings; label: string }[] = [
  { key: 'sessions', label: 'Sessões / Killzones' },
  { key: 'crt', label: 'CRT H4 (High / EQ / Low)' },
  { key: 'fvg', label: 'FVG & IFVG' },
  { key: 'pdhl', label: 'PDH / PDL (Dia Anterior)' },
  { key: 'volume', label: 'Volume' },
  { key: 'ema9', label: 'EMA 9' },
  { key: 'ema20', label: 'EMA 20' },
  { key: 'ema50', label: 'EMA 50' },
  { key: 'ema200', label: 'EMA 200' },
  { key: 'sma20', label: 'SMA 20' },
  { key: 'sma50', label: 'SMA 50' },
  { key: 'sma200', label: 'SMA 200' },
  { key: 'bollinger', label: 'Bandas de Bollinger (20, 2)' },
  { key: 'vwap', label: 'VWAP' },
  { key: 'supertrend', label: 'Supertrend (10, 3)' },
  { key: 'ichimoku', label: 'Nuvem de Ichimoku' },
  { key: 'psar', label: 'Parabolic SAR' },
  { key: 'donchian', label: 'Canais Donchian (20)' },
  { key: 'keltner', label: 'Canais Keltner (20)' },
  { key: 'pivots', label: 'Pontos Pivô (Clássico)' },
  { key: 'rsi', label: 'RSI (14)' },
  { key: 'macd', label: 'MACD (12, 26, 9)' },
  { key: 'stoch', label: 'Estocástico (14, 3)' },
  { key: 'atr', label: 'ATR (14)' },
];

export const ObjectTreePanel: React.FC<ObjectTreePanelProps> = ({
  activeSymbol,
  overlays,
  drawings,
  onToggleOverlay,
  onUpdateDrawing,
  onEditDrawing,
  onRemoveDrawing,
  onClearDrawings,
}) => {
  const asset = getAssetConfig(activeSymbol);

  const describeDrawing = (d: ChartDrawing) => {
    switch (d.kind) {
      case 'hline':
        return {
          icon: Minus,
          title: 'Linha Horizontal',
          detail: formatPrice(d.price, asset.decimals),
        };
      case 'hray':
        return {
          icon: MoveRight,
          title: 'Raio Horizontal',
          detail: formatPrice(d.price, asset.decimals),
        };
      case 'channel':
        return {
          icon: GitCommitHorizontal,
          title: 'Canal Paralelo',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'vline':
        return {
          icon: SlidersHorizontal,
          title: 'Linha Vertical',
          detail: new Date(d.time * 1000).toISOString().slice(11, 16) + ' UTC',
        };
      case 'crossline':
        return {
          icon: Plus,
          title: 'Linha Cruzada',
          detail: formatPrice(d.price, asset.decimals),
        };
      case 'trendline':
        return {
          icon: TrendingUp,
          title: 'Linha de Tendência',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'ray':
        return {
          icon: ArrowUpRight,
          title: 'Raio',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'infoline':
        return {
          icon: Info,
          title: 'Linha de Informações',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'extline':
        return {
          icon: Maximize2,
          title: 'Linha Estendida',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'trendangle':
        return {
          icon: Compass,
          title: 'Ângulo de Tendência',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'arrow':
        return {
          icon: ArrowUpRight,
          title: 'Seta',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'regtrend':
        return {
          icon: Activity,
          title: 'Tendência de Regressão',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'flatchannel':
        return {
          icon: SlidersHorizontal,
          title: 'Topo / Fundo Plano',
          detail: `${formatPrice(d.startPrice, asset.decimals)} · ${formatPrice(
            d.flatPrice,
            asset.decimals
          )}`,
        };
      case 'disjointchannel':
        return {
          icon: Split,
          title: 'Canal Disjunto',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'pitchfork':
        return {
          icon: GitFork,
          title: 'Garfo (Pitchfork)',
          detail: `${formatPrice(d.p0Price, asset.decimals)} · ${formatPrice(
            d.p1Price,
            asset.decimals
          )}`,
        };
      case 'schiff':
        return {
          icon: GitBranch,
          title: 'Garfo de Schiff',
          detail: `${formatPrice(d.p0Price, asset.decimals)} · ${formatPrice(
            d.p1Price,
            asset.decimals
          )}`,
        };
      case 'modschiff':
        return {
          icon: GitMerge,
          title: 'Garfo de Schiff Modificado',
          detail: `${formatPrice(d.p0Price, asset.decimals)} · ${formatPrice(
            d.p1Price,
            asset.decimals
          )}`,
        };
      case 'insidepitchfork':
        return {
          icon: GitFork,
          title: 'Garfo Interno',
          detail: `${formatPrice(d.p0Price, asset.decimals)} · ${formatPrice(
            d.p1Price,
            asset.decimals
          )}`,
        };
      case 'fib':
        return {
          icon: SlidersHorizontal,
          title: 'Retração de Fibonacci',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'fibext':
        return {
          icon: Percent,
          title: 'Extensão Fib (Tendência)',
          detail: `${d.points.length} pivôs`,
        };
      case 'fibchannel':
        return {
          icon: SlidersHorizontal,
          title: 'Canal de Fibonacci',
          detail: `${d.points.length} pontos`,
        };
      case 'fibtime':
        return {
          icon: SlidersHorizontal,
          title: 'Fuso Horário Fib',
          detail: `${formatPrice(d.startPrice, asset.decimals)}`,
        };
      case 'fibfan':
        return {
          icon: GitBranch,
          title: 'Leque de Resistência Fib',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'fibcircles':
        return {
          icon: Circle,
          title: 'Círculos de Fibonacci',
          detail: `${formatPrice(d.startPrice, asset.decimals)}`,
        };
      case 'fibarcs':
        return {
          icon: Orbit,
          title: 'Arcos de Fibonacci',
          detail: `${formatPrice(d.endPrice, asset.decimals)}`,
        };
      case 'gannbox':
        return {
          icon: Box,
          title: 'Caixa de Gann',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'gannsquare':
        return {
          icon: Grid,
          title: 'Quadrado de Gann',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'gannfan':
        return {
          icon: GitMerge,
          title: 'Leque de Gann',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'ellipse':
        return {
          icon: Circle,
          title: 'Elipse / Círculo',
          detail: `${formatPrice(d.startPrice, asset.decimals)} – ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'rotatedrect':
        return {
          icon: RotateCw,
          title: 'Retângulo Rotacionado',
          detail: `${d.points.length} vértices`,
        };
      case 'triangle':
        return {
          icon: Triangle,
          title: 'Triângulo',
          detail: `${d.points.length} vértices`,
        };
      case 'arc':
        return {
          icon: Spline,
          title: 'Arco / Curva',
          detail: `${d.points.length} pontos`,
        };
      case 'path':
        return {
          icon: Route,
          title: 'Caminho (Path)',
          detail: `${d.points.length} pontos`,
        };
      case 'brush':
        return {
          icon: Paintbrush,
          title: 'Pincel Livre',
          detail: `${d.points.length} pts`,
        };
      case 'highlighter':
        return {
          icon: Highlighter,
          title: 'Marca-Texto',
          detail: `${d.points.length} pts`,
        };
      case 'xabcd':
        return {
          icon: Waypoints,
          title: 'Padrão XABCD',
          detail: `${d.points.length} pivôs`,
        };
      case 'headshoulders':
        return {
          icon: Activity,
          title: 'Ombro-Cabeça-Ombro',
          detail: `${d.points.length} pivôs`,
        };
      case 'elliottimpulse':
        return {
          icon: Waves,
          title: 'Impulso de Elliott (12345)',
          detail: `${d.points.length} ondas`,
        };
      case 'elliottabc':
        return {
          icon: Waves,
          title: 'Correção de Elliott (ABC)',
          detail: `${d.points.length} ondas`,
        };
      case 'callout':
        return {
          icon: MessageSquare,
          title: 'Balão de Texto',
          detail: d.text,
        };
      case 'pricelabel':
        return {
          icon: Tag,
          title: 'Etiqueta de Preço',
          detail: formatPrice(d.price, asset.decimals),
        };
      case 'arrowup':
        return {
          icon: ArrowUp,
          title: 'Seta Alta ↑',
          detail: formatPrice(d.price, asset.decimals),
        };
      case 'arrowdown':
        return {
          icon: ArrowDown,
          title: 'Seta Baixa ↓',
          detail: formatPrice(d.price, asset.decimals),
        };
      case 'pricerange':
        return {
          icon: MoveVertical,
          title: 'Intervalo de Preços',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'daterange':
        return {
          icon: Calendar,
          title: 'Intervalo de Datas',
          detail: `${Math.abs(d.endTime - d.startTime)}s`,
        };
      case 'datepricerange':
        return {
          icon: CalendarClock,
          title: 'Intervalo Data e Preço',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'rect':
        return {
          icon: Square,
          title: 'Retângulo / Zona',
          detail: `${formatPrice(d.bottomPrice, asset.decimals)} – ${formatPrice(
            d.topPrice,
            asset.decimals
          )}`,
        };
      case 'long':
        return {
          icon: ArrowUpRight,
          title: 'Posição Comprada (1:3)',
          detail: `Ent ${formatPrice(d.entry, asset.decimals)} | SL ${formatPrice(
            d.stopLoss,
            asset.decimals
          )}`,
        };
      case 'short':
        return {
          icon: ArrowDownRight,
          title: 'Posição Vendida (1:3)',
          detail: `Ent ${formatPrice(d.entry, asset.decimals)} | SL ${formatPrice(
            d.stopLoss,
            asset.decimals
          )}`,
        };
      case 'measure':
        return {
          icon: Ruler,
          title: 'Medição',
          detail: `${formatPrice(d.startPrice, asset.decimals)} → ${formatPrice(
            d.endPrice,
            asset.decimals
          )}`,
        };
      case 'text':
        return {
          icon: Type,
          title: 'Anotação',
          detail: d.text,
        };
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto text-xs">
      <div className="px-3 py-2 border-b border-[#2a2e39] text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
        Indicadores e Overlays
      </div>

      <div className="divide-y divide-[#2a2e39]/60">
        {INDICATOR_LABELS.map((item) => {
          const active = overlays[item.key];
          return (
            <div
              key={item.key}
              className="px-3 py-2 flex items-center justify-between hover:bg-[#2a2e39]/50"
            >
              <span
                className={
                  active ? 'text-[#d1d4dc] font-medium' : 'text-[#787b86]'
                }
              >
                {item.label}
              </span>
              <button
                type="button"
                onClick={() => onToggleOverlay(item.key)}
                className="p-1 rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#131722]"
                title={active ? 'Ocultar' : 'Exibir'}
              >
                {active ? (
                  <Eye className="w-3.5 h-3.5 text-[#2962ff]" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="px-3 py-2 border-y border-[#2a2e39] flex items-center justify-between bg-[#131722]/50">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#787b86]">
          Desenhos no Painel ({drawings.length})
        </span>
        {drawings.length > 0 && (
          <button
            type="button"
            onClick={onClearDrawings}
            className="text-[10px] text-[#f23645] hover:underline"
          >
            Limpar tudo
          </button>
        )}
      </div>

      {drawings.length === 0 ? (
        <div className="p-4 text-center text-[11px] text-[#787b86]">
          Nenhum desenho adicionado neste painel. Use a barra de ferramentas à
          esquerda para traçar linhas, Fibonacci, zonas ou posições Long/Short.
        </div>
      ) : (
        <div className="divide-y divide-[#2a2e39]/60">
          {drawings.map((d) => {
            const meta = describeDrawing(d);
            const Icon = meta.icon;
            return (
              <div
                key={d.id}
                className={`px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#2a2e39]/50 ${
                  d.hidden ? 'opacity-50' : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="w-3.5 h-3.5 text-[#2962ff] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#d1d4dc] truncate">
                      {meta.title}
                    </div>
                    <div className="text-[10px] font-mono text-[#787b86] truncate">
                      {meta.detail}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {onUpdateDrawing && (
                    <>
                      <button
                        type="button"
                        onClick={() => onUpdateDrawing({ ...d, hidden: !d.hidden })}
                        className="p-1 rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#131722]"
                        title={d.hidden ? 'Mostrar objeto' : 'Ocultar objeto'}
                      >
                        {d.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateDrawing({ ...d, locked: !d.locked })}
                        className={`p-1 rounded hover:bg-[#131722] ${
                          d.locked ? 'text-[#f59e0b]' : 'text-[#787b86] hover:text-[#d1d4dc]'
                        }`}
                        title={d.locked ? 'Desbloquear' : 'Bloquear'}
                      >
                        {d.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    </>
                  )}
                  {onEditDrawing && (
                    <button
                      type="button"
                      onClick={() => onEditDrawing(d)}
                      className="p-1 rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#131722]"
                      title="Configurações"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveDrawing(d.id)}
                    className="p-1 rounded text-[#787b86] hover:text-[#f23645] hover:bg-[#f23645]/10"
                    title="Remover desenho"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
