import { clamp, covariance, mean, QuantitySummary, standartDevination, standartNormalRandom, variance } from "./stats.helpers.js";

export interface MeanReversionParams {
    longTermMean: number;
    meanReversionSpeed: number;
    volatility: number;
    minValue?: number;
    maxValue?: number;
}

export interface RateTrajectoryPoint {
  step: number;
  value: number;
}

export interface MonteCarloRatesSummary {
  steps: number;
  terminal: QuantitySummary;
  byStep: Array<{
    step: number;
    p10: number;
    p50: number;
    p90: number;
  }>;
}

export function fitMeanReversionParams(
  series: readonly number[],
  bounds?: { minKappa?: number; maxKappa?: number; minValue?: number; maxValue?: number },
): MeanReversionParams {
  if (series.length < 3) {
    throw new Error(
      `fitMeanReversionParams: нужно минимум 3 точки ряда, получено ${series.length}`,
    );
  }

  const prevValues: number[] = [];
  const deltas: number[] = [];

  for (let i = 1; i < series.length; i++) {
    const prev = series[i - 1];
    const curr = series[i];
    if (Number.isFinite(prev) && Number.isFinite(curr)) {
      prevValues.push(prev);
      deltas.push(curr - prev);
    }
  }

  if (prevValues.length < 2) {
    throw new Error('fitMeanReversionParams: недостаточно валидных пар в ряду');
  }

  const varPrev = variance(prevValues, 'sample');
  const covPrevDelta = covariance(prevValues, deltas, 'sample');
  const meanPrev = mean(prevValues);
  const meanDelta = mean(deltas);

  const rawBeta = varPrev === 0 ? 0 : covPrevDelta / varPrev;
  const minKappa = bounds?.minKappa ?? 0.01;
  const maxKappa = bounds?.maxKappa ?? 1;

  const kappa = clamp(-rawBeta, minKappa, maxKappa);
  const alpha = meanDelta + kappa * meanPrev;
  const longTermMean = kappa > 0 ? alpha / kappa : mean(series);

  // Остатки регрессии как оценка шума шага
  const residuals = deltas.map((d, idx) => d - (alpha - kappa * prevValues[idx]));
  const volatility =
    residuals.length >= 2 ? standartDevination(residuals, 'sample') : 0;

  return {
    longTermMean,
    meanReversionSpeed: kappa,
    volatility,
    minValue: bounds?.minValue,
    maxValue: bounds?.maxValue,
  };
}

export function simulateMeanReversionPath(
  initialValue: number,
  steps: number,
  params: MeanReversionParams,
  rng: () => number = Math.random,
): RateTrajectoryPoint[] {
  if (!Number.isFinite(initialValue)) {
    throw new Error('simulateMeanReversionPath: некорректное начальное значение');
  }
  if (!Number.isInteger(steps) || steps < 1) {
    throw new Error(
      `simulateMeanReversionPath: steps должен быть целым >= 1, получено ${steps}`,
    );
  }

  const path: RateTrajectoryPoint[] = [{ step: 0, value: initialValue }];
  let current = initialValue;

  for (let step = 1; step <= steps; step++) {
    const shock =
      params.volatility > 0
        ? params.volatility * standartNormalRandom(rng)
        : 0;

    let next =
      current +
      params.meanReversionSpeed * (params.longTermMean - current) +
      shock;

    if (params.minValue !== undefined && next < params.minValue) {
      next = params.minValue;
    }
    if (params.maxValue !== undefined && next > params.maxValue) {
      next = params.maxValue;
    }

    current = next;
    path.push({ step, value: current });
  }

  return path;
}

export function realRateFisher(nominalRate: number, inflationRate: number): number {
  const denom = 1 + inflationRate;
  if (denom === 0) {
    throw new Error('realRateFisher: инфляция не может быть равна -100% (-1)');
  }
  return (1 + nominalRate) / denom - 1;
}

export function annuityMonthlyPayment(
  principal: number,
  annualRatePercent: number,
  months: number,
): number {
  if (principal < 0 || !Number.isFinite(principal)) {
    throw new Error('annuityMonthlyPayment: principal должен быть >= 0');
  }
  if (!Number.isInteger(months) || months < 1) {
    throw new Error('annuityMonthlyPayment: months должен быть целым >= 1');
  }

  const monthlyRate = annualRatePercent / 100 / 12;
  if (monthlyRate === 0) {
    return principal / months;
  }

  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * (monthlyRate * factor)) / (factor - 1);
}