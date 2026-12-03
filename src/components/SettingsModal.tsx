import React, { useEffect, useState } from 'react';
import {
  CandlestickChart,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Layout,
  Loader2,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  clearApiKey,
  getApiKeyOrigin,
  getStoredApiKey,
  saveApiKey,
  testTwelveDataApiKey,
} from '../services/twelveDataService';
import { ChartAppearanceSettings } from '../types/market';
import {
  APPEARANCE_PRESETS,
  DEFAULT_APPEARANCE,
  hexToRgba,
} from '../utils/appearancePresets';

interface SettingsModalProps {
  isOpen: boolean;
  currentApiKey: string;
  appearance: ChartAppearanceSettings;
  onClose: () => void;
  onApiKeySaved: (nextKey: string) => void;
  onAppearanceChange: (next: ChartAppearanceSettings) => void;
}

interface ColorControlProps {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (hex: string) => void;
}

const ColorControl: React.FC<ColorControlProps> = ({
  label,
  value,
  disabled,
  onChange,
}) => (
  <label
    className={`flex items-center gap-2 px-2 py-1 rounded bg-[#131722] border border-[#2a2e39] ${
      disabled ? 'opacity-40 pointer-events-none' : 'cursor-pointer hover:border-[#3b4151]'
    }`}
  >
    <input
      type="color"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="w-5 h-5 rounded border-0 bg-transparent p-0 cursor-pointer"
    />
    <span className="text-[11px] text-[#d1d4dc] font-medium">{label}</span>
    <span className="font-mono text-[10px] text-[#787b86] uppercase ml-auto">
      {value}
    </span>
  </label>
);

const MiniChartPreview: React.FC<{ appearance: ChartAppearanceSettings }> = ({
  appearance,
}) => {
  const sampleBars = [
    { o: 68, h: 74, l: 42, c: 46, bull: false },
    { o: 46, h: 58, l: 34, c: 54, bull: true },
    { o: 54, h: 66, l: 48, c: 62, bull: true },
    { o: 62, h: 65, l: 38, c: 41, bull: false },
    { o: 41, h: 72, l: 39, c: 69, bull: true },
    { o: 69, h: 86, l: 64, c: 82, bull: true },
    { o: 82, h: 88, l: 60, c: 64, bull: false },
  ];

  const bgStyle: React.CSSProperties =
    appearance.bgType === 'gradient'
      ? {
          background: `linear-gradient(180deg, ${appearance.backgroundColor}, ${appearance.bgGradientEnd})`,
        }
      : { backgroundColor: appearance.backgroundColor };

  return (
    <div
      style={bgStyle}
      className="h-28 rounded-md border border-[#2a2e39] relative overflow-hidden flex items-end justify-between px-4 py-3 select-none"
    >
      {appearance.showGrid && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(to right, ${hexToRgba(
              appearance.gridColor,
              0.45
            )} 1px, transparent 1px), linear-gradient(to bottom, ${hexToRgba(
              appearance.gridColor,
              0.45
            )} 1px, transparent 1px)`,
            backgroundSize: '36px 26px',
          }}
        />
      )}

      <div
        className="absolute top-1.5 left-2.5 text-[10px] font-bold tracking-wide"
        style={{ color: appearance.scaleTextColor }}
      >
        XAUUSD · 15m · Prévia ao vivo
      </div>

      {/* Crosshair sample */}
      <div
        className="absolute inset-x-0 top-1/2 border-t border-dashed pointer-events-none opacity-65"
        style={{ borderColor: appearance.crosshairColor }}
      />

      <div className="relative z-10 flex-1 h-16 flex items-end justify-around pr-10 pt-3">
        {sampleBars.map((bar, idx) => {
          const top = Math.max(bar.o, bar.c);
          const bottom = Math.min(bar.o, bar.c);
          const fill = bar.bull ? appearance.upColor : appearance.downColor;
          const border = bar.bull
            ? appearance.borderUpColor
            : appearance.borderDownColor;
          const wick = bar.bull
            ? appearance.wickUpColor
            : appearance.wickDownColor;

          return (
            <div
              key={idx}
              className="relative w-3.5 h-full flex items-center justify-center"
            >
              {appearance.drawWick && (
                <div
                  className="absolute w-[1.5px]"
                  style={{
                    bottom: `${bar.l}%`,
                    height: `${Math.max(4, bar.h - bar.l)}%`,
                    backgroundColor: wick,
                  }}
                />
              )}
              <div
                className="absolute w-3 rounded-[1px]"
                style={{
                  bottom: `${bottom}%`,
                  height: `${Math.max(8, top - bottom)}%`,
                  backgroundColor: fill,
                  border: appearance.drawBorder ? `1.2px solid ${border}` : 'none',
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Mini Price Scale */}
      <div
        className="relative z-10 flex flex-col justify-between h-full text-[9px] font-mono tabular-nums text-right pl-2 border-l"
        style={{
          color: appearance.scaleTextColor,
          borderColor: hexToRgba(appearance.scaleTextColor, 0.25),
        }}
      >
        <span>3.748,00</span>
        <span>3.732,00</span>
        <span>3.716,00</span>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  currentApiKey,
  appearance,
  onClose,
  onApiKeySaved,
  onAppearanceChange,
}) => {
  const [tab, setTab] = useState<'symbol' | 'canvas' | 'api'>('symbol');
  const [inputKey, setInputKey] = useState(currentApiKey);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setInputKey(getStoredApiKey() || currentApiKey);
      setTestResult(null);
    }
  }, [isOpen, currentApiKey]);

  if (!isOpen) return null;

  const keyOrigin = getApiKeyOrigin();

  const updateAppearance = (patch: Partial<ChartAppearanceSettings>) => {
    onAppearanceChange({
      ...appearance,
      presetId: 'custom',
      ...patch,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputKey.trim();
    saveApiKey(cleaned);
    onApiKeySaved(cleaned);
    onClose();
  };

  const handleClear = () => {
    clearApiKey();
    setInputKey('');
    setTestResult(null);
    onApiKeySaved('');
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testTwelveDataApiKey(inputKey);
    setTestResult(result);
    setTesting(false);
  };

  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#1e222d] border border-[#2a2e39] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-4 py-3 border-b border-[#2a2e39] flex items-center justify-between shrink-0">
          <h2 className="text-sm font-bold text-[#d1d4dc]">
            Configurações do Gráfico & Aparência
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[#787b86] hover:text-[#d1d4dc] p-1 rounded hover:bg-[#2a2e39]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col min-h-0 flex-1">
          <div className="flex flex-col sm:flex-row min-h-0 flex-1">
            {/* Settings Nav */}
            <nav className="sm:w-44 shrink-0 border-b sm:border-b-0 sm:border-r border-[#2a2e39] bg-[#131722]/50 p-2 flex sm:flex-col gap-1 text-xs overflow-x-auto">
              <button
                type="button"
                onClick={() => setTab('symbol')}
                className={`px-3 py-2 rounded flex items-center gap-2 text-left font-medium transition-colors shrink-0 ${
                  tab === 'symbol'
                    ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                    : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]/60'
                }`}
              >
                <CandlestickChart className="w-4 h-4" />
                <span>Símbolo & Velas</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('canvas')}
                className={`px-3 py-2 rounded flex items-center gap-2 text-left font-medium transition-colors shrink-0 ${
                  tab === 'canvas'
                    ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                    : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]/60'
                }`}
              >
                <Layout className="w-4 h-4" />
                <span>Tela & Cores</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('api')}
                className={`px-3 py-2 rounded flex items-center gap-2 text-left font-medium transition-colors shrink-0 ${
                  tab === 'api'
                    ? 'bg-[#2962ff]/20 text-[#93c5fd]'
                    : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]/60'
                }`}
              >
                <KeyRound className="w-4 h-4" />
                <span>API & Dados</span>
              </button>
            </nav>

            {/* Right Tab Content */}
            <div className="flex-1 p-4 space-y-4 text-xs overflow-y-auto">
              {tab !== 'api' && <MiniChartPreview appearance={appearance} />}

              {tab === 'symbol' && (
                <div className="space-y-4">
                  {/* 1-Click Presets */}
                  <div className="space-y-2">
                    <div className="font-semibold text-[#d1d4dc]">
                      Temas Prontos (1 clique)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {APPEARANCE_PRESETS.map((preset) => {
                        const selected = appearance.presetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              onAppearanceChange({ ...preset.settings })
                            }
                            title={preset.description}
                            className={`px-2.5 py-2 rounded border text-left transition-colors flex items-center justify-between gap-2 ${
                              selected
                                ? 'bg-[#2962ff]/15 border-[#2962ff] text-[#d1d4dc]'
                                : 'bg-[#131722] border-[#2a2e39] text-[#94a3b8] hover:text-[#d1d4dc]'
                            }`}
                          >
                            <span className="truncate font-medium text-[11px]">
                              {preset.name}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span
                                className="w-3 h-3 rounded-sm border border-[#2a2e39]"
                                style={{
                                  backgroundColor:
                                    preset.settings.backgroundColor,
                                }}
                              />
                              <span
                                className="w-2.5 h-3 rounded-sm border border-[#2a2e39]"
                                style={{
                                  backgroundColor: preset.settings.upColor,
                                }}
                              />
                              <span
                                className="w-2.5 h-3 rounded-sm border border-[#2a2e39]"
                                style={{
                                  backgroundColor: preset.settings.downColor,
                                }}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Body Colors */}
                  <div className="space-y-2 pt-2 border-t border-[#2a2e39]">
                    <div className="font-semibold text-[#d1d4dc]">Corpo</div>
                    <div className="grid grid-cols-2 gap-2">
                      <ColorControl
                        label="Alta"
                        value={appearance.upColor}
                        onChange={(upColor) => updateAppearance({ upColor })}
                      />
                      <ColorControl
                        label="Baixa"
                        value={appearance.downColor}
                        onChange={(downColor) =>
                          updateAppearance({ downColor })
                        }
                      />
                    </div>
                  </div>

                  {/* Borders */}
                  <div className="space-y-2 pt-2 border-t border-[#2a2e39]">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold text-[#d1d4dc]">
                        Bordas dos Candles
                      </span>
                      <input
                        type="checkbox"
                        checked={appearance.drawBorder}
                        onChange={(e) =>
                          updateAppearance({ drawBorder: e.target.checked })
                        }
                        className="accent-[#2962ff] w-4 h-4"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <ColorControl
                        label="Borda Alta"
                        value={appearance.borderUpColor}
                        disabled={!appearance.drawBorder}
                        onChange={(borderUpColor) =>
                          updateAppearance({ borderUpColor })
                        }
                      />
                      <ColorControl
                        label="Borda Baixa"
                        value={appearance.borderDownColor}
                        disabled={!appearance.drawBorder}
                        onChange={(borderDownColor) =>
                          updateAppearance({ borderDownColor })
                        }
                      />
                    </div>
                  </div>

                  {/* Wicks */}
                  <div className="space-y-2 pt-2 border-t border-[#2a2e39]">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold text-[#d1d4dc]">
                        Pavios (Sombras)
                      </span>
                      <input
                        type="checkbox"
                        checked={appearance.drawWick}
                        onChange={(e) =>
                          updateAppearance({ drawWick: e.target.checked })
                        }
                        className="accent-[#2962ff] w-4 h-4"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <ColorControl
                        label="Pavio Alta"
                        value={appearance.wickUpColor}
                        disabled={!appearance.drawWick}
                        onChange={(wickUpColor) =>
                          updateAppearance({ wickUpColor })
                        }
                      />
                      <ColorControl
                        label="Pavio Baixa"
                        value={appearance.wickDownColor}
                        disabled={!appearance.drawWick}
                        onChange={(wickDownColor) =>
                          updateAppearance({ wickDownColor })
                        }
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-[#2a2e39]">
                    <span className="text-[#d1d4dc]">
                      Mostrar contagem regressiva da barra (expiração da vela)
                    </span>
                    <input
                      type="checkbox"
                      checked={appearance.showCountdown}
                      onChange={(e) =>
                        updateAppearance({ showCountdown: e.target.checked })
                      }
                      className="accent-[#2962ff] w-4 h-4"
                    />
                  </label>
                </div>
              )}

              {tab === 'canvas' && (
                <div className="space-y-4">
                  {/* Background Type & Pickers */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#d1d4dc]">
                        Plano de Fundo do Gráfico
                      </span>
                      <div className="inline-flex rounded bg-[#131722] border border-[#2a2e39] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => updateAppearance({ bgType: 'solid' })}
                          className={`px-2 py-0.5 rounded ${
                            appearance.bgType === 'solid'
                              ? 'bg-[#2962ff] text-white font-semibold'
                              : 'text-[#787b86] hover:text-[#d1d4dc]'
                          }`}
                        >
                          Sólido
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateAppearance({ bgType: 'gradient' })
                          }
                          className={`px-2 py-0.5 rounded ${
                            appearance.bgType === 'gradient'
                              ? 'bg-[#2962ff] text-white font-semibold'
                              : 'text-[#787b86] hover:text-[#d1d4dc]'
                          }`}
                        >
                          Degradê
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <ColorControl
                        label={
                          appearance.bgType === 'gradient'
                            ? 'Topo'
                            : 'Fundo'
                        }
                        value={appearance.backgroundColor}
                        onChange={(backgroundColor) =>
                          updateAppearance({ backgroundColor })
                        }
                      />
                      {appearance.bgType === 'gradient' && (
                        <ColorControl
                          label="Base"
                          value={appearance.bgGradientEnd}
                          onChange={(bgGradientEnd) =>
                            updateAppearance({ bgGradientEnd })
                          }
                        />
                      )}
                    </div>
                  </div>

                  {/* Grid */}
                  <div className="space-y-2 pt-2 border-t border-[#2a2e39]">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold text-[#d1d4dc]">
                        Linhas de Grade
                      </span>
                      <input
                        type="checkbox"
                        checked={appearance.showGrid}
                        onChange={(e) =>
                          updateAppearance({ showGrid: e.target.checked })
                        }
                        className="accent-[#2962ff] w-4 h-4"
                      />
                    </label>
                    <ColorControl
                      label="Cor da Grade"
                      value={appearance.gridColor}
                      disabled={!appearance.showGrid}
                      onChange={(gridColor) => updateAppearance({ gridColor })}
                    />
                  </div>

                  {/* Scales & Crosshair */}
                  <div className="space-y-2 pt-2 border-t border-[#2a2e39]">
                    <div className="font-semibold text-[#d1d4dc]">
                      Escalas & Crosshair
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <ColorControl
                        label="Texto Escala"
                        value={appearance.scaleTextColor}
                        onChange={(scaleTextColor) =>
                          updateAppearance({ scaleTextColor })
                        }
                      />
                      <ColorControl
                        label="Crosshair"
                        value={appearance.crosshairColor}
                        onChange={(crosshairColor) =>
                          updateAppearance({ crosshairColor })
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-[#2a2e39]">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-[#d1d4dc]">
                        Botões Comprar / Vender no gráfico
                      </span>
                      <input
                        type="checkbox"
                        checked={appearance.showBuySellButtons}
                        onChange={(e) =>
                          updateAppearance({
                            showBuySellButtons: e.target.checked,
                          })
                        }
                        className="accent-[#2962ff] w-4 h-4"
                      />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-[#d1d4dc]">
                        Marca d&apos;água sutil do símbolo no fundo
                      </span>
                      <input
                        type="checkbox"
                        checked={appearance.showSymbolWatermark}
                        onChange={(e) =>
                          updateAppearance({
                            showSymbolWatermark: e.target.checked,
                          })
                        }
                        className="accent-[#2962ff] w-4 h-4"
                      />
                    </label>
                  </div>
                </div>
              )}

              {tab === 'api' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="td-api-key"
                      className="font-semibold text-[#d1d4dc]"
                    >
                      Twelve Data API Key (Forex / Ouro / Índices ao vivo)
                    </label>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#131722] border border-[#2a2e39] text-[#787b86]">
                      Origem:{' '}
                      {keyOrigin === 'localStorage'
                        ? 'Navegador'
                        : keyOrigin === 'env'
                          ? 'ENV'
                          : 'Demo / Binance'}
                    </span>
                  </div>

                  <div className="relative flex items-center">
                    <input
                      id="td-api-key"
                      type={showKey ? 'text' : 'password'}
                      value={inputKey}
                      onChange={(e) => setInputKey(e.target.value)}
                      placeholder="Cole sua API Key gratuita da Twelve Data..."
                      className="w-full h-9 pl-3 pr-9 rounded bg-[#131722] border border-[#2a2e39] text-xs font-mono text-[#d1d4dc] placeholder-[#787b86] focus:outline-none focus:border-[#2962ff]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 text-[#787b86] hover:text-[#d1d4dc]"
                    >
                      {showKey ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <a
                      href="https://twelvedata.com/register"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#2962ff] hover:underline"
                    >
                      <span>Criar conta gratuita</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>

                    <button
                      type="button"
                      onClick={handleTest}
                      disabled={testing || !inputKey.trim()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#131722] hover:bg-[#2a2e39] border border-[#2a2e39] text-[#d1d4dc] disabled:opacity-40"
                    >
                      {testing && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Testar Conexão</span>
                    </button>
                  </div>

                  {testResult && (
                    <div
                      className={`p-2 rounded border flex items-start gap-2 text-[11px] ${
                        testResult.ok
                          ? 'bg-[#089981]/10 border-[#089981]/40 text-[#34d399]'
                          : 'bg-[#f23645]/10 border-[#f23645]/40 text-[#f87171]'
                      }`}
                    >
                      {testResult.ok ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}

                  <div className="p-2.5 rounded bg-[#131722] border border-[#2a2e39] text-[11px] text-[#94a3b8] leading-relaxed">
                    Pares cripto <span className="font-mono text-[#d1d4dc]">BINANCE:*</span>{' '}
                    (como <span className="font-mono text-[#d1d4dc]">BTCUSD</span>,{' '}
                    <span className="font-mono text-[#d1d4dc]">ETHUSD</span>,{' '}
                    <span className="font-mono text-[#d1d4dc]">SOLUSD</span>) transmitem
                    candles e trades ao vivo diretamente pela API pública da Binance,
                    mesmo sem chave Twelve Data.
                  </div>

                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1.5 text-[11px] text-[#f23645] hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover chave salva</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="px-4 py-3 border-t border-[#2a2e39] flex items-center justify-between gap-2 bg-[#131722]/40 shrink-0">
            <button
              type="button"
              onClick={() => onAppearanceChange({ ...DEFAULT_APPEARANCE })}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#131722] hover:bg-[#2a2e39] border border-[#2a2e39] text-[#94a3b8] hover:text-[#d1d4dc] text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar SMC Clean</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded bg-[#131722] hover:bg-[#2a2e39] border border-[#2a2e39] text-[#d1d4dc] text-xs"
              >
                Fechar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white text-xs font-semibold"
              >
                OK / Aplicar
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
