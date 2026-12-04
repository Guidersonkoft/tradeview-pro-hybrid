import React, { useEffect, useState } from 'react';
import { Lock, Settings2, X } from 'lucide-react';
import { ChartDrawing, DrawingLineStyle } from '../types/market';

interface DrawingSettingsModalProps {
  drawing: ChartDrawing | null;
  decimals: number;
  onUpdate: (next: ChartDrawing) => void;
  onClose: () => void;
}

const PRESET_COLORS = [
  '#2962ff',
  '#089981',
  '#f23645',
  '#f59e0b',
  '#a855f7',
  '#ec4899',
  '#38bdf8',
  '#ffffff',
  '#94a3b8',
];

const FIB_RETRACE_RATIOS = [0, 0.236, 0.382, 0.5, 0.618, 0.705, 0.786, 1, 1.272, 1.618];
const FIB_EXT_RATIOS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618, 2.618];

export const DrawingSettingsModal: React.FC<DrawingSettingsModalProps> = ({
  drawing,
  decimals,
  onUpdate,
  onClose,
}) => {
  const [tab, setTab] = useState<'style' | 'coords' | 'text'>('style');

  useEffect(() => {
    if (!drawing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawing, onClose]);

  if (!drawing) return null;

  const hasColor = drawing.kind !== 'measure' && drawing.kind !== 'long' && drawing.kind !== 'short';
  const colorVal = hasColor && 'color' in drawing && drawing.color ? drawing.color : '#2962ff';

  const hasLine =
    drawing.kind !== 'text' &&
    drawing.kind !== 'callout' &&
    drawing.kind !== 'pricelabel' &&
    drawing.kind !== 'arrowup' &&
    drawing.kind !== 'arrowdown' &&
    drawing.kind !== 'brush' &&
    drawing.kind !== 'highlighter' &&
    drawing.kind !== 'measure' &&
    drawing.kind !== 'long' &&
    drawing.kind !== 'short';

  const lineWidthVal = hasLine && 'lineWidth' in drawing && drawing.lineWidth ? drawing.lineWidth : 1.5;
  const lineStyleVal: DrawingLineStyle =
    hasLine && 'lineStyle' in drawing && drawing.lineStyle ? drawing.lineStyle : 'solid';

  const supportsExtend =
    drawing.kind === 'trendline' ||
    drawing.kind === 'infoline' ||
    drawing.kind === 'trendangle' ||
    drawing.kind === 'channel' ||
    drawing.kind === 'fib' ||
    drawing.kind === 'fibext';

  const supportsFillOpacity =
    drawing.kind === 'rect' ||
    drawing.kind === 'channel' ||
    drawing.kind === 'regtrend' ||
    drawing.kind === 'flatchannel' ||
    drawing.kind === 'disjointchannel' ||
    drawing.kind === 'fib';

  const fillOpacityVal =
    'fillOpacity' in drawing && typeof drawing.fillOpacity === 'number'
      ? Math.round(drawing.fillOpacity * 100)
      : drawing.kind === 'rect'
        ? 14
        : 12;

  const isFib = drawing.kind === 'fib' || drawing.kind === 'fibext';
  const fibRatios = drawing.kind === 'fibext' ? FIB_EXT_RATIOS : FIB_RETRACE_RATIOS;
  const hiddenFibSet = new Set(
    isFib && 'fibHiddenLevels' in drawing && Array.isArray(drawing.fibHiddenLevels)
      ? drawing.fibHiddenLevels
      : []
  );

  const patch = (fields: Record<string, unknown>) => {
    onUpdate({ ...drawing, ...fields } as ChartDrawing);
  };

  const rPrice = (raw: string): number | null => {
    const n = Number(raw);
    return Number.isFinite(n) ? Number(n.toFixed(decimals)) : null;
  };

  const labelText =
    drawing.kind === 'text' || drawing.kind === 'callout'
      ? drawing.text
      : 'label' in drawing
        ? drawing.label ?? ''
        : '';

  const stepVal = Number((10 ** -Math.min(decimals, 5)).toFixed(Math.min(decimals, 5)));

  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#1e222d] border border-[#2a2e39] rounded-lg shadow-2xl overflow-hidden flex flex-col text-xs text-[#d1d4dc]"
      >
        <div className="px-4 py-3 border-b border-[#2a2e39] flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Settings2 className="w-4 h-4 text-[#2962ff]" />
            <span>Configurações do Desenho</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[#787b86] hover:text-white hover:bg-[#2a2e39]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-2 border-b border-[#2a2e39] flex items-center gap-4 bg-[#131722]/60">
          {(
            [
              { id: 'style', label: 'Estilo' },
              { id: 'coords', label: 'Coordenadas' },
              { id: 'text', label: 'Texto' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-[#2962ff] text-white'
                  : 'border-transparent text-[#787b86] hover:text-[#d1d4dc]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-4 max-h-[65vh] overflow-y-auto">
          {tab === 'style' && (
            <>
              {hasColor && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Cor Principal</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="color"
                      value={colorVal}
                      onChange={(e) => patch({ color: e.target.value })}
                      className="w-7 h-7 rounded bg-transparent border border-[#2a2e39] cursor-pointer"
                    />
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => patch({ color: c })}
                        className={`w-5 h-5 rounded-full border ${
                          colorVal.toLowerCase() === c.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {hasLine && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-[#94a3b8]">Espessura</div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => patch({ lineWidth: w })}
                          className={`flex-1 py-1 rounded border text-[11px] font-mono ${
                            Math.round(lineWidthVal) === w
                              ? 'bg-[#2962ff] border-[#2962ff] text-white'
                              : 'bg-[#131722] border-[#2a2e39] text-[#d1d4dc]'
                          }`}
                        >
                          {w}px
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-[#94a3b8]">Tipo de Linha</div>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'solid', label: 'Sólida' },
                          { id: 'dashed', label: 'Tracej.' },
                          { id: 'dotted', label: 'Pont.' },
                        ] as { id: DrawingLineStyle; label: string }[]
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => patch({ lineStyle: st.id })}
                          className={`flex-1 py-1 rounded border text-[11px] ${
                            lineStyleVal === st.id
                              ? 'bg-[#2962ff] border-[#2962ff] text-white'
                              : 'bg-[#131722] border-[#2a2e39] text-[#d1d4dc]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {supportsFillOpacity && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#94a3b8]">
                    <span>Opacidade do Preenchimento</span>
                    <span className="font-mono text-white">{fillOpacityVal}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={2}
                    value={fillOpacityVal}
                    onChange={(e) => patch({ fillOpacity: Number(e.target.value) / 100 })}
                    className="w-full accent-[#2962ff]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                {supportsExtend && (
                  <>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean('extendLeft' in drawing && drawing.extendLeft)}
                        onChange={(e) => patch({ extendLeft: e.target.checked })}
                        className="accent-[#2962ff]"
                      />
                      <span>Estender à esquerda</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean('extendRight' in drawing && drawing.extendRight)}
                        onChange={(e) => patch({ extendRight: e.target.checked })}
                        className="accent-[#2962ff]"
                      />
                      <span>Estender à direita</span>
                    </label>
                  </>
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(drawing.locked)}
                    onChange={(e) => patch({ locked: e.target.checked })}
                    className="accent-[#2962ff]"
                  />
                  <span className="flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Bloquear posição
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(drawing.hidden)}
                    onChange={(e) => patch({ hidden: e.target.checked })}
                    className="accent-[#2962ff]"
                  />
                  <span>Ocultar desenho</span>
                </label>
              </div>

              {isFib && (
                <div className="pt-2 border-t border-[#2a2e39] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#94a3b8]">
                      Níveis de Fibonacci
                    </span>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={Boolean('fibReversed' in drawing && drawing.fibReversed)}
                        onChange={(e) => patch({ fibReversed: e.target.checked })}
                        className="accent-[#2962ff]"
                      />
                      <span>Inverter níveis</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {fibRatios.map((ratio) => {
                      const visible = !hiddenFibSet.has(ratio);
                      return (
                        <label
                          key={ratio}
                          className={`px-2 py-1 rounded border flex items-center gap-1.5 cursor-pointer font-mono text-[10px] ${
                            visible
                              ? 'bg-[#2962ff]/15 border-[#2962ff]/50 text-white'
                              : 'bg-[#131722] border-[#2a2e39] text-[#787b86]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={visible}
                            onChange={(e) => {
                              const next = new Set(hiddenFibSet);
                              if (e.target.checked) next.delete(ratio);
                              else next.add(ratio);
                              patch({ fibHiddenLevels: Array.from(next) });
                            }}
                            className="accent-[#2962ff] w-3 h-3"
                          />
                          <span>{ratio}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'coords' && (
            <div className="space-y-3">
              {'price' in drawing && (
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#94a3b8]">Preço</span>
                  <input
                    type="number"
                    step={stepVal}
                    value={drawing.price}
                    onChange={(e) => {
                      const v = rPrice(e.target.value);
                      if (v !== null) patch({ price: v });
                    }}
                    className="w-full px-2.5 py-1.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                  />
                </label>
              )}

              {'startPrice' in drawing && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#94a3b8]">Preço Ponto 1</span>
                    <input
                      type="number"
                      step={stepVal}
                      value={drawing.startPrice}
                      onChange={(e) => {
                        const v = rPrice(e.target.value);
                        if (v !== null) patch({ startPrice: v });
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                    />
                  </label>
                  {'endPrice' in drawing && (
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#94a3b8]">Preço Ponto 2</span>
                      <input
                        type="number"
                        step={stepVal}
                        value={drawing.endPrice}
                        onChange={(e) => {
                          const v = rPrice(e.target.value);
                          if (v !== null) patch({ endPrice: v });
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                      />
                    </label>
                  )}
                </div>
              )}

              {drawing.kind === 'rect' && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#94a3b8]">Topo (Preço)</span>
                    <input
                      type="number"
                      step={stepVal}
                      value={drawing.topPrice}
                      onChange={(e) => {
                        const v = rPrice(e.target.value);
                        if (v !== null) patch({ topPrice: v });
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#94a3b8]">Fundo (Preço)</span>
                    <input
                      type="number"
                      step={stepVal}
                      value={drawing.bottomPrice}
                      onChange={(e) => {
                        const v = rPrice(e.target.value);
                        if (v !== null) patch({ bottomPrice: v });
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                    />
                  </label>
                </div>
              )}

              {(drawing.kind === 'long' || drawing.kind === 'short') && (
                <div className="grid grid-cols-3 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#94a3b8]">Entrada</span>
                    <input
                      type="number"
                      step={stepVal}
                      value={drawing.entry}
                      onChange={(e) => {
                        const v = rPrice(e.target.value);
                        if (v !== null) patch({ entry: v });
                      }}
                      className="w-full px-2 py-1.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#f87171]">Stop Loss</span>
                    <input
                      type="number"
                      step={stepVal}
                      value={drawing.stopLoss}
                      onChange={(e) => {
                        const v = rPrice(e.target.value);
                        if (v !== null) patch({ stopLoss: v });
                      }}
                      className="w-full px-2 py-1.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#34d399]">Take Profit</span>
                    <input
                      type="number"
                      step={stepVal}
                      value={drawing.takeProfit}
                      onChange={(e) => {
                        const v = rPrice(e.target.value);
                        if (v !== null) patch({ takeProfit: v });
                      }}
                      className="w-full px-2 py-1.5 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                    />
                  </label>
                </div>
              )}

              {'points' in drawing && drawing.kind !== 'brush' && drawing.kind !== 'highlighter' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-[#94a3b8]">Vértices ({drawing.points.length})</div>
                  <div className="grid grid-cols-2 gap-2">
                    {drawing.points.map((pt, idx) => (
                      <label key={idx} className="block space-y-1">
                        <span className="text-[10px] text-[#787b86]">Ponto {idx + 1}</span>
                        <input
                          type="number"
                          step={stepVal}
                          value={pt.price}
                          onChange={(e) => {
                            const v = rPrice(e.target.value);
                            if (v === null) return;
                            const nextPts = drawing.points.map((p, i) =>
                              i === idx ? { ...p, price: v } : p
                            );
                            patch({ points: nextPts });
                          }}
                          className="w-full px-2 py-1 rounded bg-[#131722] border border-[#2a2e39] font-mono text-white"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'text' && (
            <div className="space-y-2">
              <div className="text-[11px] text-[#94a3b8]">
                {drawing.kind === 'text' || drawing.kind === 'callout'
                  ? 'Conteúdo da Anotação'
                  : 'Etiqueta de Texto (exibida no gráfico)'}
              </div>
              <input
                type="text"
                value={labelText}
                onChange={(e) =>
                  drawing.kind === 'text' || drawing.kind === 'callout'
                    ? patch({ text: e.target.value })
                    : patch({ label: e.target.value })
                }
                placeholder="Ex: Order Block H4, Liquidez BSL, Suporte..."
                className="w-full px-3 py-2 rounded bg-[#131722] border border-[#2a2e39] text-white focus:outline-none focus:border-[#2962ff]"
              />
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#2a2e39] bg-[#131722]/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white font-semibold"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
