import { ChartAppearanceSettings } from '../types/market';

export interface AppearancePreset {
  id: string;
  name: string;
  description: string;
  settings: ChartAppearanceSettings;
}

export const APPEARANCE_PRESETS: AppearancePreset[] = [
  {
    id: 'smc-clean',
    name: 'SMC Clean (Print)',
    description: 'Fundo claro limpo com candles institucionais branco/preto',
    settings: {
      presetId: 'smc-clean',
      showGrid: false,
      showSymbolWatermark: false,
      showBuySellButtons: true,
      showCountdown: true,
      bgType: 'solid',
      backgroundColor: '#eaedf2',
      bgGradientEnd: '#dfe4ec',
      upColor: '#ffffff',
      downColor: '#131722',
      drawBorder: true,
      borderUpColor: '#131722',
      borderDownColor: '#131722',
      drawWick: true,
      wickUpColor: '#131722',
      wickDownColor: '#131722',
      gridColor: '#cbd5e1',
      scaleTextColor: '#131722',
      crosshairColor: '#475569',
    },
  },
  {
    id: 'tv-dark',
    name: 'TradingView Dark',
    description: 'Tema escuro clássico do TradingView Supercharts',
    settings: {
      presetId: 'tv-dark',
      showGrid: true,
      showSymbolWatermark: false,
      showBuySellButtons: true,
      showCountdown: true,
      bgType: 'solid',
      backgroundColor: '#131722',
      bgGradientEnd: '#0b0e14',
      upColor: '#089981',
      downColor: '#f23645',
      drawBorder: true,
      borderUpColor: '#089981',
      borderDownColor: '#f23645',
      drawWick: true,
      wickUpColor: '#089981',
      wickDownColor: '#f23645',
      gridColor: '#2a2e39',
      scaleTextColor: '#d1d4dc',
      crosshairColor: '#787b86',
    },
  },
  {
    id: 'ict-dark-blue',
    name: 'ICT Dark Azul',
    description: 'Fundo degradê azul noturno com velas institucional azul/cinza',
    settings: {
      presetId: 'ict-dark-blue',
      showGrid: false,
      showSymbolWatermark: false,
      showBuySellButtons: true,
      showCountdown: true,
      bgType: 'gradient',
      backgroundColor: '#0b0f19',
      bgGradientEnd: '#151c2c',
      upColor: '#2962ff',
      downColor: '#787b86',
      drawBorder: true,
      borderUpColor: '#2962ff',
      borderDownColor: '#787b86',
      drawWick: true,
      wickUpColor: '#2962ff',
      wickDownColor: '#787b86',
      gridColor: '#1e293b',
      scaleTextColor: '#cbd5e1',
      crosshairColor: '#64748b',
    },
  },
  {
    id: 'light-classic',
    name: 'Light Clássico',
    description: 'Fundo branco clássico com velas verde e vermelho',
    settings: {
      presetId: 'light-classic',
      showGrid: true,
      showSymbolWatermark: false,
      showBuySellButtons: true,
      showCountdown: true,
      bgType: 'solid',
      backgroundColor: '#ffffff',
      bgGradientEnd: '#f1f5f9',
      upColor: '#089981',
      downColor: '#f23645',
      drawBorder: true,
      borderUpColor: '#089981',
      borderDownColor: '#f23645',
      drawWick: true,
      wickUpColor: '#089981',
      wickDownColor: '#f23645',
      gridColor: '#e2e8f0',
      scaleTextColor: '#1e293b',
      crosshairColor: '#64748b',
    },
  },
  {
    id: 'oled-pro',
    name: 'OLED Alto Contraste',
    description: 'Preto profundo OLED com contraste elevado para scalping',
    settings: {
      presetId: 'oled-pro',
      showGrid: false,
      showSymbolWatermark: false,
      showBuySellButtons: true,
      showCountdown: true,
      bgType: 'solid',
      backgroundColor: '#05070a',
      bgGradientEnd: '#0b0e14',
      upColor: '#22c55e',
      downColor: '#ef4444',
      drawBorder: true,
      borderUpColor: '#22c55e',
      borderDownColor: '#ef4444',
      drawWick: true,
      wickUpColor: '#22c55e',
      wickDownColor: '#ef4444',
      gridColor: '#1e222d',
      scaleTextColor: '#d1d4dc',
      crosshairColor: '#64748b',
    },
  },
];

export const DEFAULT_APPEARANCE: ChartAppearanceSettings = {
  ...APPEARANCE_PRESETS[0].settings,
};

export function mergeAppearanceSettings(
  raw?: Partial<ChartAppearanceSettings> | null
): ChartAppearanceSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APPEARANCE };
  }
  return {
    ...DEFAULT_APPEARANCE,
    ...raw,
  };
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

export function isLightHexColor(hex: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  const luminance = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
  return luminance > 145;
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}
