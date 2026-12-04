import type { IChartApi, ISeriesApi, Logical, SeriesType, Time } from 'lightweight-charts';
import { getAssetConfig } from '../data/assets';
import { AnchorVertex, ChartDrawing } from '../types/market';

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function pointToRayDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, ((px - x1) * dx + (py - y1) * dy) / lenSq);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function pointToLineDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function resolveX(
  chart: IChartApi,
  timeSec: number,
  logicalFallback?: number
): number | null {
  const ts = chart.timeScale();
  const c = ts.timeToCoordinate(timeSec as unknown as Time);
  if (c !== null) return c;
  if (logicalFallback !== undefined) {
    const l = ts.logicalToCoordinate(logicalFallback as Logical);
    if (l !== null) return l;
  }
  return null;
}

function shiftVertices(
  points: AnchorVertex[],
  deltaPrice: number,
  deltaTime: number,
  deltaLogical: number,
  r: (v: number) => number
): AnchorVertex[] {
  return points.map((pt) => ({
    time: Math.round(pt.time + deltaTime),
    logical: pt.logical !== undefined ? pt.logical + deltaLogical : undefined,
    price: r(pt.price + deltaPrice),
  }));
}

export interface DrawingHandle {
  handleId: string;
  x: number;
  y: number;
  cursor: string;
}

export function hitTestDrawings(
  drawings: ChartDrawing[],
  px: number,
  py: number,
  chart: IChartApi,
  series: ISeriesApi<SeriesType>,
  tolerance = 8
): string | null {
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i];
    if (d.hidden) continue;
    if (d.kind === 'hline') {
      const y = series.priceToCoordinate(d.price);
      if (y !== null && Math.abs(py - y) <= tolerance) return d.id;
    } else if (d.kind === 'hray') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const y = series.priceToCoordinate(d.price);
      if (y !== null && Math.abs(py - y) <= tolerance && (x1 === null || px >= x1 - tolerance)) {
        return d.id;
      }
    } else if (d.kind === 'vline') {
      const x = resolveX(chart, d.time, d.logical);
      if (x !== null && Math.abs(px - x) <= tolerance) return d.id;
    } else if (d.kind === 'crossline') {
      const x = resolveX(chart, d.time, d.logical);
      const y = series.priceToCoordinate(d.price);
      if (
        (y !== null && Math.abs(py - y) <= tolerance) ||
        (x !== null && Math.abs(px - x) <= tolerance)
      ) {
        return d.id;
      }
    } else if (
      d.kind === 'trendline' ||
      d.kind === 'infoline' ||
      d.kind === 'trendangle' ||
      d.kind === 'arrow'
    ) {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.startPrice);
      const y2 = series.priceToCoordinate(d.endPrice);
      if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) {
        if (pointToSegmentDist(px, py, x1, y1, x2, y2) <= tolerance) return d.id;
      }
    } else if (d.kind === 'ray') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.startPrice);
      const y2 = series.priceToCoordinate(d.endPrice);
      if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) {
        if (pointToRayDist(px, py, x1, y1, x2, y2) <= tolerance) return d.id;
      }
    } else if (d.kind === 'extline') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.startPrice);
      const y2 = series.priceToCoordinate(d.endPrice);
      if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) {
        if (pointToLineDist(px, py, x1, y1, x2, y2) <= tolerance) return d.id;
      }
    } else if (d.kind === 'channel') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.startPrice);
      const y2 = series.priceToCoordinate(d.endPrice);
      const y3 = series.priceToCoordinate(d.startPrice + d.offsetPrice);
      const y4 = series.priceToCoordinate(d.endPrice + d.offsetPrice);
      if (
        x1 !== null &&
        x2 !== null &&
        y1 !== null &&
        y2 !== null &&
        y3 !== null &&
        y4 !== null
      ) {
        if (
          pointToSegmentDist(px, py, x1, y1, x2, y2) <= tolerance ||
          pointToSegmentDist(px, py, x1, y3, x2, y4) <= tolerance
        ) {
          return d.id;
        }
      }
    } else if (d.kind === 'regtrend') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.startPrice);
      const y2 = series.priceToCoordinate(d.endPrice);
      const band = d.stdDev * 2;
      const yt1 = series.priceToCoordinate(d.startPrice + band);
      const yt2 = series.priceToCoordinate(d.endPrice + band);
      const yb1 = series.priceToCoordinate(d.startPrice - band);
      const yb2 = series.priceToCoordinate(d.endPrice - band);
      if (
        x1 !== null &&
        x2 !== null &&
        y1 !== null &&
        y2 !== null &&
        yt1 !== null &&
        yt2 !== null &&
        yb1 !== null &&
        yb2 !== null
      ) {
        if (
          pointToSegmentDist(px, py, x1, y1, x2, y2) <= tolerance ||
          pointToSegmentDist(px, py, x1, yt1, x2, yt2) <= tolerance ||
          pointToSegmentDist(px, py, x1, yb1, x2, yb2) <= tolerance
        ) {
          return d.id;
        }
      }
    } else if (d.kind === 'flatchannel') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.startPrice);
      const y2 = series.priceToCoordinate(d.endPrice);
      const yf = series.priceToCoordinate(d.flatPrice);
      if (x1 !== null && x2 !== null && y1 !== null && y2 !== null && yf !== null) {
        if (
          pointToSegmentDist(px, py, x1, y1, x2, y2) <= tolerance ||
          pointToSegmentDist(px, py, x1, yf, x2, yf) <= tolerance
        ) {
          return d.id;
        }
      }
    } else if (d.kind === 'disjointchannel') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.startPrice);
      const y2 = series.priceToCoordinate(d.endPrice);
      const p3 = d.startPrice + d.offsetPrice;
      const p4 = p3 - (d.endPrice - d.startPrice);
      const y3 = series.priceToCoordinate(p3);
      const y4 = series.priceToCoordinate(p4);
      if (
        x1 !== null &&
        x2 !== null &&
        y1 !== null &&
        y2 !== null &&
        y3 !== null &&
        y4 !== null
      ) {
        if (
          pointToSegmentDist(px, py, x1, y1, x2, y2) <= tolerance ||
          pointToSegmentDist(px, py, x1, y3, x2, y4) <= tolerance
        ) {
          return d.id;
        }
      }
    } else if (
      d.kind === 'pitchfork' ||
      d.kind === 'schiff' ||
      d.kind === 'modschiff' ||
      d.kind === 'insidepitchfork'
    ) {
      const x0 = resolveX(chart, d.p0Time, d.p0Logical);
      const x1 = resolveX(chart, d.p1Time, d.p1Logical);
      const x2 = resolveX(chart, d.p2Time, d.p2Logical);
      const y0 = series.priceToCoordinate(d.p0Price);
      const y1 = series.priceToCoordinate(d.p1Price);
      const y2 = series.priceToCoordinate(d.p2Price);
      if (
        x0 !== null &&
        x1 !== null &&
        x2 !== null &&
        y0 !== null &&
        y1 !== null &&
        y2 !== null
      ) {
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
        if (
          pointToRayDist(px, py, ox, oy, mx, my) <= tolerance ||
          pointToRayDist(px, py, t1x, t1y, t1x + dx, t1y + dy) <= tolerance ||
          pointToRayDist(px, py, t2x, t2y, t2x + dx, t2y + dy) <= tolerance ||
          pointToSegmentDist(px, py, t1x, t1y, t2x, t2y) <= tolerance
        ) {
          return d.id;
        }
      }
    } else if (
      d.kind === 'fibext' ||
      d.kind === 'fibchannel' ||
      d.kind === 'rotatedrect' ||
      d.kind === 'triangle' ||
      d.kind === 'arc' ||
      d.kind === 'path' ||
      d.kind === 'xabcd' ||
      d.kind === 'headshoulders' ||
      d.kind === 'elliottimpulse' ||
      d.kind === 'elliottabc' ||
      d.kind === 'brush' ||
      d.kind === 'highlighter'
    ) {
      const pts: { x: number; y: number }[] = [];
      for (const pt of d.points) {
        const cx = resolveX(chart, pt.time, pt.logical);
        const cy = series.priceToCoordinate(pt.price);
        if (cx !== null && cy !== null) pts.push({ x: cx, y: cy });
      }
      for (let idx = 0; idx < pts.length; idx++) {
        if (Math.hypot(px - pts[idx].x, py - pts[idx].y) <= tolerance + 4) {
          return d.id;
        }
        if (idx > 0) {
          if (
            pointToSegmentDist(
              px,
              py,
              pts[idx - 1].x,
              pts[idx - 1].y,
              pts[idx].x,
              pts[idx].y
            ) <=
            tolerance + (d.kind === 'highlighter' ? 6 : 2)
          ) {
            return d.id;
          }
        }
      }
    } else if (d.kind === 'fibtime') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      if (x1 !== null && x2 !== null) {
        if (Math.abs(px - x1) <= tolerance || Math.abs(px - x2) <= tolerance) {
          return d.id;
        }
      }
    } else if (d.kind === 'rect') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.topPrice);
      const y2 = series.priceToCoordinate(d.bottomPrice);
      if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) {
        const left = Math.min(x1, x2);
        const right = Math.max(x1, x2);
        const top = Math.min(y1, y2);
        const bottom = Math.max(y1, y2);
        if (
          px >= left - tolerance &&
          px <= right + tolerance &&
          py >= top - tolerance &&
          py <= bottom + tolerance
        ) {
          return d.id;
        }
      }
    } else if (
      d.kind === 'fib' ||
      d.kind === 'fibfan' ||
      d.kind === 'fibcircles' ||
      d.kind === 'fibarcs' ||
      d.kind === 'gannbox' ||
      d.kind === 'gannsquare' ||
      d.kind === 'gannfan' ||
      d.kind === 'ellipse' ||
      d.kind === 'pricerange' ||
      d.kind === 'daterange' ||
      d.kind === 'datepricerange' ||
      d.kind === 'measure'
    ) {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.startPrice);
      const y2 = series.priceToCoordinate(d.endPrice);
      if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) {
        const left = Math.min(x1, x2);
        const right = Math.max(x1, x2);
        const top = Math.min(y1, y2);
        const bottom = Math.max(y1, y2);
        if (
          px >= left - tolerance &&
          px <= right + tolerance &&
          py >= top - tolerance &&
          py <= bottom + tolerance
        ) {
          return d.id;
        }
      }
    } else if (d.kind === 'long' || d.kind === 'short') {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const yTp = series.priceToCoordinate(d.takeProfit);
      const ySl = series.priceToCoordinate(d.stopLoss);
      if (x1 !== null && x2 !== null && yTp !== null && ySl !== null) {
        const left = Math.min(x1, x2);
        const right = Math.max(left + 68, Math.max(x1, x2));
        const top = Math.min(yTp, ySl);
        const bottom = Math.max(yTp, ySl);
        if (px >= left && px <= right && py >= top && py <= bottom) {
          return d.id;
        }
      }
    } else if (d.kind === 'text') {
      const x = resolveX(chart, d.time, d.logical);
      const y = series.priceToCoordinate(d.price);
      if (x !== null && y !== null) {
        if (px >= x - 4 && px <= x + 130 && Math.abs(py - y) <= 14) {
          return d.id;
        }
      }
    } else if (d.kind === 'callout') {
      const ax = resolveX(chart, d.anchorTime, d.anchorLogical);
      const ay = series.priceToCoordinate(d.anchorPrice);
      const bx = resolveX(chart, d.boxTime, d.boxLogical);
      const by = series.priceToCoordinate(d.boxPrice);
      if (ax !== null && ay !== null && bx !== null && by !== null) {
        if (
          pointToSegmentDist(px, py, ax, ay, bx, by) <= tolerance ||
          (Math.abs(px - bx) <= 75 && Math.abs(py - by) <= 16)
        ) {
          return d.id;
        }
      }
    } else if (d.kind === 'pricelabel' || d.kind === 'arrowup' || d.kind === 'arrowdown') {
      const x = resolveX(chart, d.time, d.logical);
      const y = series.priceToCoordinate(d.price);
      if (x !== null && y !== null) {
        const maxDx = d.kind === 'pricelabel' ? 85 : 16;
        if (px >= x - 12 && px <= x + maxDx && Math.abs(py - y) <= 22) {
          return d.id;
        }
      }
    }
  }
  return null;
}

export function translateDrawingByDelta(
  d: ChartDrawing,
  deltaPrice: number,
  deltaTime: number,
  deltaLogical: number,
  decimals: number
): ChartDrawing {
  const r = (v: number) => Number(v.toFixed(decimals));
  switch (d.kind) {
    case 'hline':
      return { ...d, price: r(d.price + deltaPrice) };
    case 'hray':
      return {
        ...d,
        price: r(d.price + deltaPrice),
        startTime: Math.round(d.startTime + deltaTime),
        startLogical:
          d.startLogical !== undefined ? d.startLogical + deltaLogical : undefined,
      };
    case 'vline':
      return {
        ...d,
        time: Math.round(d.time + deltaTime),
        logical: d.logical !== undefined ? d.logical + deltaLogical : undefined,
      };
    case 'crossline':
      return {
        ...d,
        time: Math.round(d.time + deltaTime),
        logical: d.logical !== undefined ? d.logical + deltaLogical : undefined,
        price: r(d.price + deltaPrice),
      };
    case 'trendline':
    case 'ray':
    case 'infoline':
    case 'extline':
    case 'trendangle':
    case 'arrow':
    case 'channel':
    case 'regtrend':
    case 'disjointchannel':
    case 'fib':
    case 'fibtime':
    case 'fibfan':
    case 'fibcircles':
    case 'fibarcs':
    case 'gannbox':
    case 'gannsquare':
    case 'gannfan':
    case 'ellipse':
    case 'pricerange':
    case 'daterange':
    case 'datepricerange':
    case 'measure':
      return {
        ...d,
        startTime: Math.round(d.startTime + deltaTime),
        endTime: Math.round(d.endTime + deltaTime),
        startLogical:
          d.startLogical !== undefined ? d.startLogical + deltaLogical : undefined,
        endLogical:
          d.endLogical !== undefined ? d.endLogical + deltaLogical : undefined,
        startPrice: r(d.startPrice + deltaPrice),
        endPrice: r(d.endPrice + deltaPrice),
      };
    case 'flatchannel':
      return {
        ...d,
        startTime: Math.round(d.startTime + deltaTime),
        endTime: Math.round(d.endTime + deltaTime),
        startLogical:
          d.startLogical !== undefined ? d.startLogical + deltaLogical : undefined,
        endLogical:
          d.endLogical !== undefined ? d.endLogical + deltaLogical : undefined,
        startPrice: r(d.startPrice + deltaPrice),
        endPrice: r(d.endPrice + deltaPrice),
        flatPrice: r(d.flatPrice + deltaPrice),
      };
    case 'pitchfork':
    case 'schiff':
    case 'modschiff':
    case 'insidepitchfork':
      return {
        ...d,
        p0Time: Math.round(d.p0Time + deltaTime),
        p1Time: Math.round(d.p1Time + deltaTime),
        p2Time: Math.round(d.p2Time + deltaTime),
        p0Logical:
          d.p0Logical !== undefined ? d.p0Logical + deltaLogical : undefined,
        p1Logical:
          d.p1Logical !== undefined ? d.p1Logical + deltaLogical : undefined,
        p2Logical:
          d.p2Logical !== undefined ? d.p2Logical + deltaLogical : undefined,
        p0Price: r(d.p0Price + deltaPrice),
        p1Price: r(d.p1Price + deltaPrice),
        p2Price: r(d.p2Price + deltaPrice),
      };
    case 'fibext':
    case 'fibchannel':
    case 'rotatedrect':
    case 'triangle':
    case 'arc':
    case 'path':
    case 'xabcd':
    case 'headshoulders':
    case 'elliottimpulse':
    case 'elliottabc':
    case 'brush':
    case 'highlighter':
      return {
        ...d,
        points: shiftVertices(d.points, deltaPrice, deltaTime, deltaLogical, r),
      };
    case 'rect':
      return {
        ...d,
        startTime: Math.round(d.startTime + deltaTime),
        endTime: Math.round(d.endTime + deltaTime),
        startLogical:
          d.startLogical !== undefined ? d.startLogical + deltaLogical : undefined,
        endLogical:
          d.endLogical !== undefined ? d.endLogical + deltaLogical : undefined,
        topPrice: r(d.topPrice + deltaPrice),
        bottomPrice: r(d.bottomPrice + deltaPrice),
      };
    case 'long':
    case 'short':
      return {
        ...d,
        startTime: Math.round(d.startTime + deltaTime),
        endTime: Math.round(d.endTime + deltaTime),
        startLogical:
          d.startLogical !== undefined ? d.startLogical + deltaLogical : undefined,
        endLogical:
          d.endLogical !== undefined ? d.endLogical + deltaLogical : undefined,
        entry: r(d.entry + deltaPrice),
        stopLoss: r(d.stopLoss + deltaPrice),
        takeProfit: r(d.takeProfit + deltaPrice),
      };
    case 'text':
    case 'pricelabel':
    case 'arrowup':
    case 'arrowdown':
      return {
        ...d,
        time: Math.round(d.time + deltaTime),
        logical: d.logical !== undefined ? d.logical + deltaLogical : undefined,
        price: r(d.price + deltaPrice),
      };
    case 'callout':
      return {
        ...d,
        anchorTime: Math.round(d.anchorTime + deltaTime),
        anchorLogical:
          d.anchorLogical !== undefined ? d.anchorLogical + deltaLogical : undefined,
        anchorPrice: r(d.anchorPrice + deltaPrice),
        boxTime: Math.round(d.boxTime + deltaTime),
        boxLogical:
          d.boxLogical !== undefined ? d.boxLogical + deltaLogical : undefined,
        boxPrice: r(d.boxPrice + deltaPrice),
      };
  }
}

export function getDrawingHandles(
  d: ChartDrawing,
  chart: IChartApi,
  series: ISeriesApi<SeriesType>
): DrawingHandle[] {
  if (d.hidden) return [];
  const handles: DrawingHandle[] = [];
  const midXFallback = Math.max(120, ((chart.timeScale().width?.() ?? 600) / 2));

  const pushIfValid = (
    handleId: string,
    x: number | null,
    y: number | null,
    cursor = 'pointer'
  ) => {
    if (x !== null && y !== null && Number.isFinite(x) && Number.isFinite(y)) {
      handles.push({ handleId, x, y, cursor });
    }
  };

  switch (d.kind) {
    case 'hline':
      pushIfValid('price', midXFallback, series.priceToCoordinate(d.price), 'ns-resize');
      break;
    case 'hray':
      pushIfValid(
        'start',
        resolveX(chart, d.startTime, d.startLogical),
        series.priceToCoordinate(d.price),
        'move'
      );
      break;
    case 'vline':
      pushIfValid('time', resolveX(chart, d.time, d.logical), 140, 'ew-resize');
      break;
    case 'crossline':
      pushIfValid(
        'anchor',
        resolveX(chart, d.time, d.logical),
        series.priceToCoordinate(d.price),
        'move'
      );
      break;
    case 'trendline':
    case 'ray':
    case 'infoline':
    case 'extline':
    case 'trendangle':
    case 'arrow':
    case 'regtrend':
    case 'fib':
    case 'fibtime':
    case 'fibfan':
    case 'fibcircles':
    case 'fibarcs':
    case 'gannbox':
    case 'gannsquare':
    case 'gannfan':
    case 'ellipse':
    case 'pricerange':
    case 'daterange':
    case 'datepricerange':
    case 'measure':
      pushIfValid(
        'start',
        resolveX(chart, d.startTime, d.startLogical),
        series.priceToCoordinate(d.startPrice),
        'grab'
      );
      pushIfValid(
        'end',
        resolveX(chart, d.endTime, d.endLogical),
        series.priceToCoordinate(d.endPrice),
        'grab'
      );
      break;
    case 'channel':
    case 'disjointchannel':
      pushIfValid(
        'start',
        resolveX(chart, d.startTime, d.startLogical),
        series.priceToCoordinate(d.startPrice),
        'grab'
      );
      pushIfValid(
        'end',
        resolveX(chart, d.endTime, d.endLogical),
        series.priceToCoordinate(d.endPrice),
        'grab'
      );
      pushIfValid(
        'offset',
        resolveX(chart, d.startTime, d.startLogical),
        series.priceToCoordinate(d.startPrice + d.offsetPrice),
        'ns-resize'
      );
      break;
    case 'flatchannel':
      pushIfValid(
        'start',
        resolveX(chart, d.startTime, d.startLogical),
        series.priceToCoordinate(d.startPrice),
        'grab'
      );
      pushIfValid(
        'end',
        resolveX(chart, d.endTime, d.endLogical),
        series.priceToCoordinate(d.endPrice),
        'grab'
      );
      pushIfValid(
        'offset',
        resolveX(chart, d.endTime, d.endLogical),
        series.priceToCoordinate(d.flatPrice),
        'ns-resize'
      );
      break;
    case 'pitchfork':
    case 'schiff':
    case 'modschiff':
    case 'insidepitchfork':
      pushIfValid(
        'p0',
        resolveX(chart, d.p0Time, d.p0Logical),
        series.priceToCoordinate(d.p0Price),
        'grab'
      );
      pushIfValid(
        'p1',
        resolveX(chart, d.p1Time, d.p1Logical),
        series.priceToCoordinate(d.p1Price),
        'grab'
      );
      pushIfValid(
        'p2',
        resolveX(chart, d.p2Time, d.p2Logical),
        series.priceToCoordinate(d.p2Price),
        'grab'
      );
      break;
    case 'fibext':
    case 'fibchannel':
    case 'rotatedrect':
    case 'triangle':
    case 'arc':
    case 'path':
    case 'xabcd':
    case 'headshoulders':
    case 'elliottimpulse':
    case 'elliottabc':
      d.points.forEach((pt, idx) => {
        pushIfValid(
          `pt-${idx}`,
          resolveX(chart, pt.time, pt.logical),
          series.priceToCoordinate(pt.price),
          'grab'
        );
      });
      break;
    case 'rect': {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const x2 = resolveX(chart, d.endTime, d.endLogical);
      const y1 = series.priceToCoordinate(d.topPrice);
      const y2 = series.priceToCoordinate(d.bottomPrice);
      pushIfValid('tl', x1, y1, 'nwse-resize');
      pushIfValid('tr', x2, y1, 'nesw-resize');
      pushIfValid('bl', x1, y2, 'nesw-resize');
      pushIfValid('br', x2, y2, 'nwse-resize');
      break;
    }
    case 'long':
    case 'short': {
      const x1 = resolveX(chart, d.startTime, d.startLogical);
      const rawX2 = resolveX(chart, d.endTime, d.endLogical);
      const x2 = x1 !== null && rawX2 !== null ? Math.max(x1 + 68, rawX2) : rawX2;
      const mx = x1 !== null && x2 !== null ? (x1 + x2) / 2 : x1;
      pushIfValid('entry', x1, series.priceToCoordinate(d.entry), 'move');
      pushIfValid('right', x2, series.priceToCoordinate(d.entry), 'ew-resize');
      pushIfValid('stop', mx, series.priceToCoordinate(d.stopLoss), 'ns-resize');
      pushIfValid('target', mx, series.priceToCoordinate(d.takeProfit), 'ns-resize');
      break;
    }
    case 'text':
    case 'pricelabel':
    case 'arrowup':
    case 'arrowdown':
      pushIfValid(
        'anchor',
        resolveX(chart, d.time, d.logical),
        series.priceToCoordinate(d.price),
        'move'
      );
      break;
    case 'callout':
      pushIfValid(
        'anchor',
        resolveX(chart, d.anchorTime, d.anchorLogical),
        series.priceToCoordinate(d.anchorPrice),
        'grab'
      );
      pushIfValid(
        'box',
        resolveX(chart, d.boxTime, d.boxLogical),
        series.priceToCoordinate(d.boxPrice),
        'move'
      );
      break;
    case 'brush':
    case 'highlighter':
      break;
  }

  return handles;
}

export function hitTestDrawingHandle(
  d: ChartDrawing,
  px: number,
  py: number,
  chart: IChartApi,
  series: ISeriesApi<SeriesType>,
  tolerance = 9
): string | null {
  const handles = getDrawingHandles(d, chart, series);
  let bestId: string | null = null;
  let bestDist = tolerance;
  for (const h of handles) {
    const dist = Math.hypot(px - h.x, py - h.y);
    if (dist <= bestDist) {
      bestDist = dist;
      bestId = h.handleId;
    }
  }
  return bestId;
}

export function updateDrawingHandle(
  d: ChartDrawing,
  handleId: string,
  price: number,
  time: number,
  logical: number,
  decimals: number
): ChartDrawing {
  const r = (v: number) => Number(v.toFixed(decimals));
  const roundT = Math.round(time);
  const roundedP = r(price);

  switch (d.kind) {
    case 'hline':
      return { ...d, price: roundedP };
    case 'hray':
      return { ...d, startTime: roundT, startLogical: logical, price: roundedP };
    case 'vline':
      return { ...d, time: roundT, logical };
    case 'crossline':
      return { ...d, time: roundT, logical, price: roundedP };
    case 'trendline':
    case 'ray':
    case 'infoline':
    case 'extline':
    case 'trendangle':
    case 'arrow':
    case 'regtrend':
    case 'fib':
    case 'fibtime':
    case 'fibfan':
    case 'fibcircles':
    case 'fibarcs':
    case 'gannbox':
    case 'gannsquare':
    case 'gannfan':
    case 'ellipse':
    case 'pricerange':
    case 'daterange':
    case 'datepricerange':
    case 'measure':
      if (handleId === 'start') {
        return { ...d, startTime: roundT, startLogical: logical, startPrice: roundedP };
      }
      return { ...d, endTime: roundT, endLogical: logical, endPrice: roundedP };
    case 'channel':
    case 'disjointchannel':
      if (handleId === 'start') {
        return { ...d, startTime: roundT, startLogical: logical, startPrice: roundedP };
      }
      if (handleId === 'end') {
        return { ...d, endTime: roundT, endLogical: logical, endPrice: roundedP };
      }
      return { ...d, offsetPrice: r(roundedP - d.startPrice) };
    case 'flatchannel':
      if (handleId === 'start') {
        return { ...d, startTime: roundT, startLogical: logical, startPrice: roundedP };
      }
      if (handleId === 'end') {
        return { ...d, endTime: roundT, endLogical: logical, endPrice: roundedP };
      }
      return { ...d, flatPrice: roundedP };
    case 'pitchfork':
    case 'schiff':
    case 'modschiff':
    case 'insidepitchfork':
      if (handleId === 'p0') {
        return { ...d, p0Time: roundT, p0Logical: logical, p0Price: roundedP };
      }
      if (handleId === 'p1') {
        return { ...d, p1Time: roundT, p1Logical: logical, p1Price: roundedP };
      }
      return { ...d, p2Time: roundT, p2Logical: logical, p2Price: roundedP };
    case 'fibext':
    case 'fibchannel':
    case 'rotatedrect':
    case 'triangle':
    case 'arc':
    case 'path':
    case 'xabcd':
    case 'headshoulders':
    case 'elliottimpulse':
    case 'elliottabc': {
      const idx = Number(handleId.replace('pt-', ''));
      if (!Number.isInteger(idx) || idx < 0 || idx >= d.points.length) return d;
      const nextPts = d.points.map((pt, i) =>
        i === idx ? { time: roundT, logical, price: roundedP } : pt
      );
      return { ...d, points: nextPts };
    }
    case 'rect':
      if (handleId === 'tl') {
        return { ...d, startTime: roundT, startLogical: logical, topPrice: roundedP };
      }
      if (handleId === 'tr') {
        return { ...d, endTime: roundT, endLogical: logical, topPrice: roundedP };
      }
      if (handleId === 'bl') {
        return { ...d, startTime: roundT, startLogical: logical, bottomPrice: roundedP };
      }
      return { ...d, endTime: roundT, endLogical: logical, bottomPrice: roundedP };
    case 'long':
    case 'short':
      if (handleId === 'entry') {
        return { ...d, startTime: roundT, startLogical: logical, entry: roundedP };
      }
      if (handleId === 'right') {
        return { ...d, endTime: roundT, endLogical: logical };
      }
      if (handleId === 'stop') {
        return { ...d, stopLoss: roundedP };
      }
      return { ...d, takeProfit: roundedP };
    case 'text':
    case 'pricelabel':
    case 'arrowup':
    case 'arrowdown':
      return { ...d, time: roundT, logical, price: roundedP };
    case 'callout':
      if (handleId === 'anchor') {
        return {
          ...d,
          anchorTime: roundT,
          anchorLogical: logical,
          anchorPrice: roundedP,
        };
      }
      return {
        ...d,
        boxTime: roundT,
        boxLogical: logical,
        boxPrice: roundedP,
      };
    case 'brush':
    case 'highlighter':
      return d;
  }
}

export function cloneDrawing(
  d: ChartDrawing,
  priceShift: number,
  decimals: number
): ChartDrawing {
  const shifted = translateDrawingByDelta(d, priceShift, 0, 2, decimals);
  return {
    ...shifted,
    id: `${d.kind}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    locked: false,
  };
}

export function calculatePaperPnl(
  symbol: string,
  side: 'buy' | 'sell',
  qty: number,
  entryPrice: number,
  currentPrice: number
): number {
  const asset = getAssetConfig(symbol);
  const priceDiff =
    side === 'buy' ? currentPrice - entryPrice : entryPrice - currentPrice;

  switch (asset.category) {
    case 'metal':
      return priceDiff * qty * 100;
    case 'forex':
      return priceDiff * qty * 100000;
    case 'forex_jpy':
      return currentPrice > 0 ? (priceDiff * qty * 100000) / currentPrice : 0;
    case 'futures':
      return priceDiff * qty * asset.contractSize;
    default:
      return priceDiff * qty;
  }
}
