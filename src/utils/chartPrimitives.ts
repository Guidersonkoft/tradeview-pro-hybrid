import type {
  IChartApi,
  ISeriesApi,
  ISeriesPrimitive,
  ISeriesPrimitivePaneRenderer,
  ISeriesPrimitivePaneView,
  Logical,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';
import {
  ChartDrawing,
  DrawingLineStyle,
  FVGZone,
  OverlaySettings,
  SessionZone,
} from '../types/market';

type CanvasTarget = Parameters<ISeriesPrimitivePaneRenderer['draw']>[0];

export interface OverlayRenderState {
  sessions: SessionZone[];
  fvgZones: FVGZone[];
  drawings: ChartDrawing[];
  previewDrawing: ChartDrawing | null;
  selectedDrawingId: string | null;
  overlays: OverlaySettings;
  drawingsVisible: boolean;
  decimals: number;
  pipSize: number;
}

const FIB_LEVELS: { ratio: number; color: string; bg: string }[] = [
  { ratio: 0, color: '#787b86', bg: 'rgba(120, 123, 134, 0.06)' },
  { ratio: 0.236, color: '#f23645', bg: 'rgba(242, 54, 69, 0.06)' },
  { ratio: 0.382, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.06)' },
  { ratio: 0.5, color: '#089981', bg: 'rgba(8, 153, 129, 0.07)' },
  { ratio: 0.618, color: '#2962ff', bg: 'rgba(41, 98, 255, 0.08)' },
  { ratio: 0.786, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.06)' },
  { ratio: 1, color: '#787b86', bg: 'rgba(120, 123, 134, 0.05)' },
];

function getLineDash(style?: DrawingLineStyle): number[] {
  if (style === 'dashed') return [6, 4];
  if (style === 'dotted') return [2, 3];
  return [];
}

function extendRayToBounds(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  height: number
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return { x: x2, y: y2 };
  const scale = (Math.max(width, height) * 2.5) / len;
  return { x: x1 + dx * scale, y: y1 + dy * scale };
}

function extendLineToBounds(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  height: number
): { ax: number; ay: number; bx: number; by: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return { ax: x1, ay: y1, bx: x2, by: y2 };
  const scale = (Math.max(width, height) * 2.5) / len;
  return {
    ax: x1 - dx * scale,
    ay: y1 - dy * scale,
    bx: x1 + dx * scale,
    by: y1 + dy * scale,
  };
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size: number,
  color: string
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - size * Math.cos(angle - Math.PI / 6),
    y2 - size * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    x2 - size * Math.cos(angle + Math.PI / 6),
    y2 - size * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function hexToFillRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(41, 98, 255, ${alpha})`;
}

function drawAnchorHandle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accent: string
) {
  ctx.fillStyle = '#131722';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.75;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

class HybridOverlayRenderer implements ISeriesPrimitivePaneRenderer {
  private chart: IChartApi;
  private series: ISeriesApi<SeriesType>;
  private state: OverlayRenderState;

  constructor(
    chart: IChartApi,
    series: ISeriesApi<SeriesType>,
    state: OverlayRenderState
  ) {
    this.chart = chart;
    this.series = series;
    this.state = state;
  }

  private resolveX(timeSec: number, logicalFallback?: number): number | null {
    const timeScale = this.chart.timeScale();
    const coord = timeScale.timeToCoordinate(timeSec as unknown as Time);
    if (coord !== null) return coord;
    if (logicalFallback !== undefined) {
      const lCoord = timeScale.logicalToCoordinate(logicalFallback as Logical);
      if (lCoord !== null) return lCoord;
    }
    return null;
  }

  public draw(target: CanvasTarget): void {
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const { width, height } = mediaSize;
      const {
        overlays,
        sessions,
        fvgZones,
        drawings,
        previewDrawing,
        selectedDrawingId,
        drawingsVisible,
        decimals,
        pipSize,
      } = this.state;

      ctx.save();

      // 1. Session Killzones
      if (overlays.sessions && sessions.length > 0) {
        for (const zone of sessions) {
          const x1 = this.resolveX(zone.startTime);
          const x2 = this.resolveX(zone.endTime);
          if (x1 === null && x2 === null) continue;
          const left = x1 ?? 0;
          const right = Math.max(left + 6, x2 ?? width);
          if (right < 0 || left > width) continue;

          ctx.fillStyle = zone.color;
          ctx.fillRect(left, 0, right - left, height);

          ctx.strokeStyle = zone.borderColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(left, 0);
          ctx.lineTo(left, height);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.font = '600 10px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillStyle = zone.borderColor;
          ctx.fillText(zone.label, left + 4, 14);
        }
      }

      // 2. FVG / IFVG Imbalance Zones
      if (overlays.fvg && fvgZones.length > 0) {
        for (const fvg of fvgZones) {
          const x1 = this.resolveX(fvg.startTime);
          const x2 = fvg.endTime ? this.resolveX(fvg.endTime) : width;
          const yTop = this.series.priceToCoordinate(fvg.top);
          const yBottom = this.series.priceToCoordinate(fvg.bottom);

          if (yTop === null || yBottom === null) continue;

          const left = x1 ?? 0;
          const right = Math.max(left + 24, x2 ?? width);
          if (right < 0 || left > width) continue;

          const topY = Math.min(yTop, yBottom);
          const boxH = Math.max(2, Math.abs(yBottom - yTop));

          const isBullFvg = fvg.type === 'bullish';
          let fillColor = isBullFvg
            ? 'rgba(8, 153, 129, 0.14)'
            : 'rgba(242, 54, 69, 0.14)';
          let strokeColor = isBullFvg
            ? 'rgba(8, 153, 129, 0.6)'
            : 'rgba(242, 54, 69, 0.6)';
          let label = isBullFvg ? 'FVG+' : 'FVG-';

          if (fvg.isInverted) {
            fillColor = isBullFvg
              ? 'rgba(168, 85, 247, 0.16)'
              : 'rgba(56, 189, 248, 0.16)';
            strokeColor = isBullFvg
              ? 'rgba(168, 85, 247, 0.85)'
              : 'rgba(56, 189, 248, 0.85)';
            label = isBullFvg ? 'IFVG ↓' : 'IFVG ↑';
          }

          ctx.fillStyle = fillColor;
          ctx.fillRect(left, topY, right - left, boxH);

          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1;
          ctx.setLineDash(fvg.isInverted ? [4, 3] : []);
          ctx.strokeRect(left, topY, right - left, boxH);
          ctx.setLineDash([]);

          if (boxH >= 11) {
            ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
            ctx.fillStyle = strokeColor;
            ctx.fillText(label, left + 5, topY + 11);
          }
        }
      }

      // 3. User Drawings + Active Preview
      const activeList = drawingsVisible
        ? previewDrawing
          ? [...drawings, previewDrawing]
          : drawings
        : previewDrawing
          ? [previewDrawing]
          : [];

      for (const d of activeList) {
        const isSelected = d.id === selectedDrawingId;

        if (d.kind === 'hline') {
          const y = this.series.priceToCoordinate(d.price);
          if (y === null) continue;
          const color = d.color ?? '#2962ff';
          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.5;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
          const badge = `${d.price.toFixed(decimals)}`;
          const tw = ctx.measureText(badge).width;
          ctx.fillStyle = color;
          ctx.fillRect(8, y - 15, tw + 10, 14);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(badge, 13, y - 4);

          if (isSelected) {
            drawAnchorHandle(ctx, width * 0.5, y, color);
          }
        } else if (d.kind === 'hray') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const y = this.series.priceToCoordinate(d.price);
          if (x1 === null || y === null) continue;
          const color = d.color ?? '#2962ff';
          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.5;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(width, y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
          const badge = `Raio ${d.price.toFixed(decimals)}`;
          const tw = ctx.measureText(badge).width;
          ctx.fillStyle = color;
          ctx.fillRect(x1 + 8, y - 15, tw + 10, 14);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(badge, x1 + 13, y - 4);

          drawAnchorHandle(ctx, x1, y, color);
        } else if (d.kind === 'vline') {
          const x = this.resolveX(d.time, d.logical);
          if (x === null) continue;
          const color = d.color ?? '#2962ff';
          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.25;
          ctx.setLineDash(getLineDash(d.lineStyle ?? 'dashed'));
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isSelected) {
            drawAnchorHandle(ctx, x, height * 0.5, color);
          }
        } else if (d.kind === 'crossline') {
          const x = this.resolveX(d.time, d.logical);
          const y = this.series.priceToCoordinate(d.price);
          if (x === null || y === null) continue;
          const color = d.color ?? '#2962ff';
          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.5;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
          const badge = `${d.price.toFixed(decimals)}`;
          const tw = ctx.measureText(badge).width;
          ctx.fillStyle = color;
          ctx.fillRect(8, y - 15, tw + 10, 14);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(badge, 13, y - 4);

          if (isSelected) {
            drawAnchorHandle(ctx, x, y, color);
          }
        } else if (
          d.kind === 'trendline' ||
          d.kind === 'ray' ||
          d.kind === 'extline' ||
          d.kind === 'arrow' ||
          d.kind === 'trendangle' ||
          d.kind === 'infoline'
        ) {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          const y1 = this.series.priceToCoordinate(d.startPrice);
          const y2 = this.series.priceToCoordinate(d.endPrice);
          if (x1 === null || x2 === null || y1 === null || y2 === null) continue;

          const color = d.color ?? '#2962ff';
          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.75;
          ctx.setLineDash(getLineDash(d.lineStyle));

          if (d.kind === 'ray') {
            const end = extendRayToBounds(x1, y1, x2, y2, width, height);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(end.x, end.y);
            ctx.stroke();
            ctx.setLineDash([]);
          } else if (d.kind === 'extline') {
            const ext = extendLineToBounds(x1, y1, x2, y2, width, height);
            ctx.beginPath();
            ctx.moveTo(ext.ax, ext.ay);
            ctx.lineTo(ext.bx, ext.by);
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          if (d.kind === 'arrow') {
            drawArrowhead(
              ctx,
              x1,
              y1,
              x2,
              y2,
              Math.max(9, (d.lineWidth ?? 1.75) * 4.5),
              color
            );
          }

          if (d.kind === 'trendangle') {
            const rad = Math.atan2(y2 - y1, x2 - x1);
            const deg = (-rad * 180) / Math.PI;
            ctx.save();
            ctx.strokeStyle = hexToFillRgba(color, 0.55);
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 + (x2 >= x1 ? 46 : -46), y1);
            ctx.stroke();
            ctx.setLineDash([]);

            const arcR = 26;
            const startAng = x2 >= x1 ? 0 : Math.PI;
            ctx.beginPath();
            ctx.arc(x1, y1, arcR, startAng, rad, y2 < y1 ? x2 >= x1 : x2 < x1);
            ctx.stroke();

            const badgeText = `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;
            ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
            const bw = ctx.measureText(badgeText).width + 10;
            const bx = x1 + (x2 >= x1 ? 30 : -30 - bw);
            const by = y1 + (y2 <= y1 ? -20 : 8);
            ctx.fillStyle = '#131722';
            ctx.fillRect(bx, by, bw, 15);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(badgeText, bx + 5, by + 11);
            ctx.restore();
          }

          if (d.kind === 'infoline') {
            const diff = d.endPrice - d.startPrice;
            const pct = d.startPrice !== 0 ? (diff / d.startPrice) * 100 : 0;
            const pts = pipSize > 0 ? Math.abs(diff) / pipSize : Math.abs(diff);
            const bars =
              d.startLogical !== undefined && d.endLogical !== undefined
                ? Math.abs(Math.round(d.endLogical - d.startLogical))
                : 0;
            const deg = (-Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
            const l1 = `${diff >= 0 ? '+' : ''}${diff.toFixed(decimals)} (${
              pct >= 0 ? '+' : ''
            }${pct.toFixed(2)}%)`;
            const l2 = `${pts.toFixed(1)} pts · ${bars}b · ${deg.toFixed(0)}°`;

            ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
            const boxW =
              Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) +
              14;
            const boxH = 30;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const bx = Math.max(6, Math.min(width - boxW - 6, mx - boxW / 2));
            const by = Math.max(6, Math.min(height - boxH - 6, my - boxH - 8));
            ctx.fillStyle = 'rgba(19, 23, 34, 0.92)';
            ctx.fillRect(bx, by, boxW, boxH);
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.strokeRect(bx, by, boxW, boxH);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(l1, bx + 7, by + 12);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillText(l2, bx + 7, by + 24);
          }

          drawAnchorHandle(ctx, x1, y1, color);
          drawAnchorHandle(ctx, x2, y2, color);
        } else if (d.kind === 'channel') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          const y1 = this.series.priceToCoordinate(d.startPrice);
          const y2 = this.series.priceToCoordinate(d.endPrice);
          const y3 = this.series.priceToCoordinate(d.startPrice + d.offsetPrice);
          const y4 = this.series.priceToCoordinate(d.endPrice + d.offsetPrice);
          if (
            x1 === null ||
            x2 === null ||
            y1 === null ||
            y2 === null ||
            y3 === null ||
            y4 === null
          ) {
            continue;
          }

          const color = d.color ?? '#2962ff';

          ctx.fillStyle = hexToFillRgba(color, 0.11);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x2, y4);
          ctx.lineTo(x1, y3);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.5;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.moveTo(x1, y3);
          ctx.lineTo(x2, y4);
          ctx.stroke();

          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x1, (y1 + y3) / 2);
          ctx.lineTo(x2, (y2 + y4) / 2);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isSelected) {
            drawAnchorHandle(ctx, x1, y1, color);
            drawAnchorHandle(ctx, x2, y2, color);
            drawAnchorHandle(ctx, x1, y3, color);
            drawAnchorHandle(ctx, x2, y4, color);
          }
        } else if (d.kind === 'regtrend') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          const y1 = this.series.priceToCoordinate(d.startPrice);
          const y2 = this.series.priceToCoordinate(d.endPrice);
          const band = d.stdDev * 2;
          const yt1 = this.series.priceToCoordinate(d.startPrice + band);
          const yt2 = this.series.priceToCoordinate(d.endPrice + band);
          const yb1 = this.series.priceToCoordinate(d.startPrice - band);
          const yb2 = this.series.priceToCoordinate(d.endPrice - band);
          if (
            x1 === null ||
            x2 === null ||
            y1 === null ||
            y2 === null ||
            yt1 === null ||
            yt2 === null ||
            yb1 === null ||
            yb2 === null
          ) {
            continue;
          }

          const color = d.color ?? '#2962ff';

          ctx.fillStyle = 'rgba(41, 98, 255, 0.11)';
          ctx.beginPath();
          ctx.moveTo(x1, yt1);
          ctx.lineTo(x2, yt2);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x1, y1);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = 'rgba(242, 54, 69, 0.11)';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x2, yb2);
          ctx.lineTo(x1, yb1);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.5;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.beginPath();
          ctx.moveTo(x1, yt1);
          ctx.lineTo(x2, yt2);
          ctx.moveTo(x1, yb1);
          ctx.lineTo(x2, yb2);
          ctx.stroke();

          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isSelected) {
            drawAnchorHandle(ctx, x1, y1, color);
            drawAnchorHandle(ctx, x2, y2, color);
          }
        } else if (d.kind === 'flatchannel') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          const y1 = this.series.priceToCoordinate(d.startPrice);
          const y2 = this.series.priceToCoordinate(d.endPrice);
          const yFlat = this.series.priceToCoordinate(d.flatPrice);
          if (
            x1 === null ||
            x2 === null ||
            y1 === null ||
            y2 === null ||
            yFlat === null
          ) {
            continue;
          }

          const color = d.color ?? '#2962ff';

          ctx.fillStyle = hexToFillRgba(color, 0.11);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x2, yFlat);
          ctx.lineTo(x1, yFlat);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.5;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.moveTo(x1, yFlat);
          ctx.lineTo(x2, yFlat);
          ctx.stroke();

          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x1, (y1 + yFlat) / 2);
          ctx.lineTo(x2, (y2 + yFlat) / 2);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isSelected) {
            drawAnchorHandle(ctx, x1, y1, color);
            drawAnchorHandle(ctx, x2, y2, color);
            drawAnchorHandle(ctx, x1, yFlat, color);
            drawAnchorHandle(ctx, x2, yFlat, color);
          }
        } else if (d.kind === 'disjointchannel') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          const y1 = this.series.priceToCoordinate(d.startPrice);
          const y2 = this.series.priceToCoordinate(d.endPrice);
          const p3 = d.startPrice + d.offsetPrice;
          const p4 = p3 - (d.endPrice - d.startPrice);
          const y3 = this.series.priceToCoordinate(p3);
          const y4 = this.series.priceToCoordinate(p4);
          if (
            x1 === null ||
            x2 === null ||
            y1 === null ||
            y2 === null ||
            y3 === null ||
            y4 === null
          ) {
            continue;
          }

          const color = d.color ?? '#2962ff';

          ctx.fillStyle = hexToFillRgba(color, 0.11);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x2, y4);
          ctx.lineTo(x1, y3);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.5;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.moveTo(x1, y3);
          ctx.lineTo(x2, y4);
          ctx.stroke();

          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x1, (y1 + y3) / 2);
          ctx.lineTo(x2, (y2 + y4) / 2);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isSelected) {
            drawAnchorHandle(ctx, x1, y1, color);
            drawAnchorHandle(ctx, x2, y2, color);
            drawAnchorHandle(ctx, x1, y3, color);
            drawAnchorHandle(ctx, x2, y4, color);
          }
        } else if (
          d.kind === 'pitchfork' ||
          d.kind === 'schiff' ||
          d.kind === 'modschiff' ||
          d.kind === 'insidepitchfork'
        ) {
          const x0 = this.resolveX(d.p0Time, d.p0Logical);
          const x1 = this.resolveX(d.p1Time, d.p1Logical);
          const x2 = this.resolveX(d.p2Time, d.p2Logical);
          const y0 = this.series.priceToCoordinate(d.p0Price);
          const y1 = this.series.priceToCoordinate(d.p1Price);
          const y2 = this.series.priceToCoordinate(d.p2Price);
          if (
            x0 === null ||
            x1 === null ||
            x2 === null ||
            y0 === null ||
            y1 === null ||
            y2 === null
          ) {
            continue;
          }

          const color = d.color ?? '#2962ff';

          let ox: number = x0;
          let oy: number = y0;
          let mx: number = (x1 + x2) / 2;
          let my: number = (y1 + y2) / 2;
          let t1x: number = x1;
          let t1y: number = y1;
          let t2x: number = x2;
          let t2y: number = y2;

          if (d.kind === 'schiff') {
            oy = (y0 + y1) / 2;
          } else if (d.kind === 'modschiff') {
            ox = (x0 + x1) / 2;
            oy = (y0 + y1) / 2;
          } else if (d.kind === 'insidepitchfork') {
            ox = (x0 + x1) / 2;
            oy = (y0 + y1) / 2;
            mx = x2;
            my = y2;
            t1x = x0;
            t1y = y0;
            t2x = x1;
            t2y = y1;
          }

          const dx = mx - ox;
          const dy = my - oy;
          const medEnd = extendRayToBounds(ox, oy, mx, my, width, height);
          const tine1End = extendRayToBounds(
            t1x,
            t1y,
            t1x + dx,
            t1y + dy,
            width,
            height
          );
          const tine2End = extendRayToBounds(
            t2x,
            t2y,
            t2x + dx,
            t2y + dy,
            width,
            height
          );

          // Upper & Lower Pitchfork Shading
          ctx.fillStyle = hexToFillRgba(color, 0.08);
          ctx.beginPath();
          ctx.moveTo(t1x, t1y);
          ctx.lineTo(tine1End.x, tine1End.y);
          ctx.lineTo(medEnd.x, medEnd.y);
          ctx.lineTo(mx, my);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = 'rgba(8, 153, 129, 0.08)';
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(medEnd.x, medEnd.y);
          ctx.lineTo(tine2End.x, tine2End.y);
          ctx.lineTo(t2x, t2y);
          ctx.closePath();
          ctx.fill();

          // Median + Outer Tines
          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.5;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(medEnd.x, medEnd.y);
          ctx.moveTo(t1x, t1y);
          ctx.lineTo(tine1End.x, tine1End.y);
          ctx.moveTo(t2x, t2y);
          ctx.lineTo(tine2End.x, tine2End.y);
          ctx.stroke();

          // Base connector & 50% inner warning rails
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(t1x, t1y);
          ctx.lineTo(t2x, t2y);
          const m1x = (t1x + mx) / 2;
          const m1y = (t1y + my) / 2;
          const m1End = extendRayToBounds(
            m1x,
            m1y,
            m1x + dx,
            m1y + dy,
            width,
            height
          );
          ctx.moveTo(m1x, m1y);
          ctx.lineTo(m1End.x, m1End.y);
          const m2x = (t2x + mx) / 2;
          const m2y = (t2y + my) / 2;
          const m2End = extendRayToBounds(
            m2x,
            m2y,
            m2x + dx,
            m2y + dy,
            width,
            height
          );
          ctx.moveTo(m2x, m2y);
          ctx.lineTo(m2End.x, m2End.y);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isSelected) {
            drawAnchorHandle(ctx, x0, y0, color);
            drawAnchorHandle(ctx, x1, y1, color);
            drawAnchorHandle(ctx, x2, y2, color);
          }
        } else if (d.kind === 'fib') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          if (x1 === null || x2 === null) continue;

          const left = Math.min(x1, x2);
          const right = Math.max(left + 80, Math.max(x1, x2));
          const delta = d.endPrice - d.startPrice;

          const yStart = this.series.priceToCoordinate(d.startPrice);
          const yEnd = this.series.priceToCoordinate(d.endPrice);
          if (yStart !== null && yEnd !== null) {
            ctx.strokeStyle = 'rgba(120, 123, 134, 0.55)';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(x1, yStart);
            ctx.lineTo(x2, yEnd);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
          for (let idx = 0; idx < FIB_LEVELS.length; idx++) {
            const lvl = FIB_LEVELS[idx];
            const levelPrice = d.endPrice - delta * lvl.ratio;
            const y = this.series.priceToCoordinate(levelPrice);
            if (y === null) continue;

            if (idx > 0) {
              const prevPrice = d.endPrice - delta * FIB_LEVELS[idx - 1].ratio;
              const prevY = this.series.priceToCoordinate(prevPrice);
              if (prevY !== null) {
                ctx.fillStyle = lvl.bg;
                ctx.fillRect(
                  left,
                  Math.min(y, prevY),
                  right - left,
                  Math.abs(y - prevY)
                );
              }
            }

            ctx.strokeStyle = lvl.color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(left, y);
            ctx.lineTo(right, y);
            ctx.stroke();

            const tag = `${lvl.ratio} (${levelPrice.toFixed(decimals)})`;
            ctx.fillStyle = lvl.color;
            ctx.fillText(tag, left + 4, y - 3);
          }
        } else if (d.kind === 'rect') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          const y1 = this.series.priceToCoordinate(d.topPrice);
          const y2 = this.series.priceToCoordinate(d.bottomPrice);
          if (x1 === null || x2 === null || y1 === null || y2 === null) continue;

          const left = Math.min(x1, x2);
          const rectW = Math.max(8, Math.abs(x2 - x1));
          const topY = Math.min(y1, y2);
          const rectH = Math.max(4, Math.abs(y2 - y1));
          const color = d.color ?? '#2962ff';

          ctx.fillStyle = 'rgba(41, 98, 255, 0.14)';
          ctx.fillRect(left, topY, rectW, rectH);
          ctx.strokeStyle = color;
          ctx.lineWidth = d.lineWidth ?? 1.25;
          ctx.setLineDash(getLineDash(d.lineStyle));
          ctx.strokeRect(left, topY, rectW, rectH);
          ctx.setLineDash([]);

          if (isSelected) {
            drawAnchorHandle(ctx, left, topY, color);
            drawAnchorHandle(ctx, left + rectW, topY + rectH, color);
          }
        } else if (d.kind === 'long' || d.kind === 'short') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          const yEntry = this.series.priceToCoordinate(d.entry);
          const yStop = this.series.priceToCoordinate(d.stopLoss);
          const yTp = this.series.priceToCoordinate(d.takeProfit);
          if (
            x1 === null ||
            x2 === null ||
            yEntry === null ||
            yStop === null ||
            yTp === null
          ) {
            continue;
          }

          const left = Math.min(x1, x2);
          const boxW = Math.max(68, Math.abs(x2 - x1));

          const tpTop = Math.min(yEntry, yTp);
          const tpH = Math.max(2, Math.abs(yTp - yEntry));
          ctx.fillStyle = 'rgba(8, 153, 129, 0.22)';
          ctx.fillRect(left, tpTop, boxW, tpH);
          ctx.strokeStyle = '#089981';
          ctx.lineWidth = 1;
          ctx.strokeRect(left, tpTop, boxW, tpH);

          const slTop = Math.min(yEntry, yStop);
          const slH = Math.max(2, Math.abs(yStop - yEntry));
          ctx.fillStyle = 'rgba(242, 54, 69, 0.22)';
          ctx.fillRect(left, slTop, boxW, slH);
          ctx.strokeStyle = '#f23645';
          ctx.lineWidth = 1;
          ctx.strokeRect(left, slTop, boxW, slH);

          ctx.strokeStyle = '#d1d4dc';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(left, yEntry);
          ctx.lineTo(left + boxW, yEntry);
          ctx.stroke();

          ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
          const riskDist = Math.abs(d.entry - d.stopLoss);
          const rewardDist = Math.abs(d.takeProfit - d.entry);
          const rr = riskDist > 0 ? (rewardDist / riskDist).toFixed(1) : '3.0';
          const dirLabel = d.kind === 'long' ? 'LONG' : 'SHORT';

          ctx.fillStyle = '#089981';
          ctx.fillText(
            `${dirLabel} ALVO 1:${rr} (${d.takeProfit.toFixed(decimals)})`,
            left + 6,
            d.kind === 'long' ? tpTop + 13 : tpTop + tpH - 5
          );

          ctx.fillStyle = '#f23645';
          ctx.fillText(
            `STOP (${d.stopLoss.toFixed(decimals)})`,
            left + 6,
            d.kind === 'long' ? slTop + slH - 5 : slTop + 13
          );

          if (isSelected) {
            drawAnchorHandle(ctx, left, yEntry, '#2962ff');
            drawAnchorHandle(ctx, left + boxW, yEntry, '#2962ff');
          }
        } else if (d.kind === 'measure') {
          const x1 = this.resolveX(d.startTime, d.startLogical);
          const x2 = this.resolveX(d.endTime, d.endLogical);
          const y1 = this.series.priceToCoordinate(d.startPrice);
          const y2 = this.series.priceToCoordinate(d.endPrice);
          if (x1 === null || x2 === null || y1 === null || y2 === null) continue;

          const left = Math.min(x1, x2);
          const boxW = Math.max(4, Math.abs(x2 - x1));
          const topY = Math.min(y1, y2);
          const boxH = Math.max(4, Math.abs(y2 - y1));

          const isUp = d.endPrice >= d.startPrice;
          const accent = isUp ? '#2962ff' : '#f23645';
          const fill = isUp
            ? 'rgba(41, 98, 255, 0.16)'
            : 'rgba(242, 54, 69, 0.16)';

          ctx.fillStyle = fill;
          ctx.fillRect(left, topY, boxW, boxH);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1;
          ctx.strokeRect(left, topY, boxW, boxH);

          const midX = left + boxW / 2;
          const midY = topY + boxH / 2;
          ctx.strokeStyle = accent;
          ctx.beginPath();
          ctx.moveTo(left, midY);
          ctx.lineTo(left + boxW, midY);
          ctx.moveTo(midX, topY);
          ctx.lineTo(midX, topY + boxH);
          ctx.stroke();

          const diff = d.endPrice - d.startPrice;
          const pct = d.startPrice !== 0 ? (diff / d.startPrice) * 100 : 0;
          const pips = pipSize > 0 ? Math.abs(diff) / pipSize : Math.abs(diff);
          const bars =
            d.startLogical !== undefined && d.endLogical !== undefined
              ? Math.abs(Math.round(d.endLogical - d.startLogical))
              : 0;

          const line1 = `${diff >= 0 ? '+' : ''}${diff.toFixed(decimals)} (${
            pct >= 0 ? '+' : ''
          }${pct.toFixed(2)}%)`;
          const line2 = `${pips.toFixed(1)} pts · ${bars} barras`;

          ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
          const pillW =
            Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) +
            16;
          const pillH = 34;
          const pillX = Math.max(6, Math.min(width - pillW - 6, midX - pillW / 2));
          const pillY = isUp
            ? Math.max(6, topY - pillH - 6)
            : Math.min(height - pillH - 6, topY + boxH + 6);

          ctx.fillStyle = accent;
          ctx.fillRect(pillX, pillY, pillW, pillH);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(line1, pillX + 8, pillY + 13);
          ctx.fillText(line2, pillX + 8, pillY + 26);
        } else if (d.kind === 'text') {
          const x = this.resolveX(d.time, d.logical);
          const y = this.series.priceToCoordinate(d.price);
          if (x === null || y === null) continue;

          ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
          const tw = ctx.measureText(d.text).width;
          const boxW = tw + 14;
          const boxH = 20;
          ctx.fillStyle = 'rgba(30, 34, 45, 0.92)';
          ctx.fillRect(x, y - boxH / 2, boxW, boxH);
          ctx.strokeStyle = d.color ?? '#2962ff';
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.strokeRect(x, y - boxH / 2, boxW, boxH);
          ctx.fillStyle = '#d1d4dc';
          ctx.fillText(d.text, x + 7, y + 4);
        }
      }

      ctx.restore();
    });
  }
}

class HybridOverlayPaneView implements ISeriesPrimitivePaneView {
  private chart: IChartApi;
  private series: ISeriesApi<SeriesType>;
  private getState: () => OverlayRenderState;

  constructor(
    chart: IChartApi,
    series: ISeriesApi<SeriesType>,
    getState: () => OverlayRenderState
  ) {
    this.chart = chart;
    this.series = series;
    this.getState = getState;
  }

  public zOrder(): 'bottom' {
    return 'bottom';
  }

  public renderer(): ISeriesPrimitivePaneRenderer {
    return new HybridOverlayRenderer(this.chart, this.series, this.getState());
  }
}

export class HybridOverlayPrimitive implements ISeriesPrimitive<Time> {
  private paneViewsList: HybridOverlayPaneView[] = [];
  private requestUpdateCallback?: () => void;
  private state: OverlayRenderState = {
    sessions: [],
    fvgZones: [],
    drawings: [],
    previewDrawing: null,
    selectedDrawingId: null,
    overlays: {
      sessions: true,
      crt: true,
      fvg: true,
      pdhl: false,
      volume: true,
      ema20: false,
      ema50: false,
      ema200: false,
      bollinger: false,
      vwap: false,
      supertrend: false,
      rsi: false,
      macd: false,
    },
    drawingsVisible: true,
    decimals: 2,
    pipSize: 0.1,
  };

  public attached(param: SeriesAttachedParameter<Time>): void {
    this.requestUpdateCallback = param.requestUpdate;
    this.paneViewsList = [
      new HybridOverlayPaneView(
        param.chart,
        param.series as ISeriesApi<SeriesType>,
        () => this.state
      ),
    ];
  }

  public detached(): void {
    this.paneViewsList = [];
    this.requestUpdateCallback = undefined;
  }

  public updateState(next: Partial<OverlayRenderState>): void {
    this.state = { ...this.state, ...next };
    this.requestUpdateCallback?.();
  }

  public paneViews(): readonly ISeriesPrimitivePaneView[] {
    return this.paneViewsList;
  }
}
