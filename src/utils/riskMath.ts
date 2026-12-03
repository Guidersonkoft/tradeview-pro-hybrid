import { AssetConfig } from '../types/market';

export interface RiskCalculationInput {
  asset: AssetConfig;
  balance: number;
  riskPercent: number;
  entry: number;
  stopLoss: number;
  takeProfit: number;
}

export interface RiskCalculationResult {
  side: 'long' | 'short';
  riskAmount: number;
  rewardAmount: number;
  rrRatio: number;
  stopDistance: number;
  targetDistance: number;
  stopPipsOrPoints: number;
  targetPipsOrPoints: number;
  positionSize: number;
  recommendedIntegerContracts: number | null;
  unitLabel: string;
  pipOrPointLabel: string;
  validationError: string | null;
}

export function calculateAutoTakeProfit(
  entry: number,
  stopLoss: number,
  rrRatio = 3
): number {
  if (!Number.isFinite(entry) || !Number.isFinite(stopLoss)) return entry;
  return entry + (entry - stopLoss) * rrRatio;
}

export function calculateRiskMetrics(
  input: RiskCalculationInput
): RiskCalculationResult {
  const { asset, balance, riskPercent, entry, stopLoss, takeProfit } = input;
  const side: 'long' | 'short' = entry >= stopLoss ? 'long' : 'short';
  const riskAmount = Math.max(0, (balance * riskPercent) / 100);
  const stopDistance = Math.abs(entry - stopLoss);
  const targetDistance =
    side === 'long'
      ? Math.max(0, takeProfit - entry)
      : Math.max(0, entry - takeProfit);

  const pipOrPointLabel =
    asset.category === 'forex' || asset.category === 'forex_jpy'
      ? 'pips'
      : 'pts';

  const stopPipsOrPoints =
    asset.pipSize > 0 ? stopDistance / asset.pipSize : stopDistance;
  const targetPipsOrPoints =
    asset.pipSize > 0 ? targetDistance / asset.pipSize : targetDistance;

  let validationError: string | null = null;
  if (balance <= 0) {
    validationError = 'Saldo da conta deve ser maior que zero.';
  } else if (riskPercent <= 0) {
    validationError = 'Risco (%) deve ser maior que zero.';
  } else if (stopDistance <= 0) {
    validationError = 'Stop Loss não pode ser igual ao Preço de Entrada.';
  } else if (side === 'long' && takeProfit <= entry) {
    validationError = 'Em posição Long, o Alvo deve ficar acima da Entrada.';
  } else if (side === 'short' && takeProfit >= entry) {
    validationError = 'Em posição Short, o Alvo deve ficar abaixo da Entrada.';
  }

  let positionSize = 0;
  if (stopDistance > 0 && riskAmount > 0) {
    switch (asset.category) {
      case 'metal':
        // XAUUSD: 1.00 lot = 100 oz => $100 per $1.00 move
        positionSize = riskAmount / (stopDistance * 100);
        break;
      case 'forex':
        // USD-quoted pairs (EUR/USD, GBP/USD): 1.00 lot = 100,000 units => $100,000 * stopDistance
        positionSize = riskAmount / (stopDistance * 100000);
        break;
      case 'forex_jpy':
        // JPY-quoted pair (USD/JPY): pip value in USD depends on spot rate
        positionSize =
          entry > 0 ? riskAmount / ((stopDistance * 100000) / entry) : 0;
        break;
      case 'futures':
        // CME Micro Nasdaq MNQ: $2.00 per index point per contract
        positionSize = riskAmount / (stopDistance * 2);
        break;
      case 'crypto':
        // Spot/Perp Crypto (1 unit = $1 per $1 move)
        positionSize = riskAmount / stopDistance;
        break;
      case 'etf':
        // Stock / ETF shares ($1 per $1 move)
        positionSize = riskAmount / stopDistance;
        break;
      case 'index':
      default:
        // Index CFD ($1 per point per contract)
        positionSize = riskAmount / (stopDistance * 1);
        break;
    }
  }

  const rrRatio = stopDistance > 0 ? targetDistance / stopDistance : 0;
  const rewardAmount = riskAmount * rrRatio;

  const recommendedIntegerContracts =
    asset.category === 'futures' ? Math.max(0, Math.floor(positionSize)) : null;

  return {
    side,
    riskAmount,
    rewardAmount,
    rrRatio,
    stopDistance,
    targetDistance,
    stopPipsOrPoints,
    targetPipsOrPoints,
    positionSize,
    recommendedIntegerContracts,
    unitLabel: asset.unitLabel,
    pipOrPointLabel,
    validationError,
  };
}
