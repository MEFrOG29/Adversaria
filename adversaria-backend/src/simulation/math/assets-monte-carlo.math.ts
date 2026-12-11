import { clamp, createSeededRng, filterFinite, logReturns, mean, quantilesP10P50P90, QuantitySummary, standartDevination, standartNormalRandom} from "./stats.helpers.js";

export interface HoltParams {
  alpha: number;
  beta: number;
  dampingPhi?: number;
}

export interface HoltFitResult {
  level: number;
  trend: number;
  fittedValues: number[];
  rmse: number;
}

export interface HoltForecastPoint {
  step: number;
  value: number;
}

export interface AssetGbmParams {
  driftPerStep: number;
  volatilityPerStep: number;
}

export interface AssetMonteCarloStep {
  step: number;
  p10: number;
  p50: number;
  p90: number;
}

export interface AssetMonteCarloResult {
  initialPrice: number;
  steps: number;
  pathsCount: number;
  terminal: QuantitySummary;
  drawdownProbability: number;
  byStep: AssetMonteCarloStep[];
}

export interface PortfolioAssetInput {
  code: string;
  initialPrice: number;
  units: number;
  gbmParams: AssetGbmParams;
}

export interface PortfolioMonteCarloResult {
  initialTotalValue: number;
  steps: number;
  pathsCount: number;
  terminal: QuantitySummary;
  lossProbability: number;
  byStep: AssetMonteCarloStep[];
}

export function fitHoltLinearTrend(
  series: readonly number[],
  params: HoltParams = { alpha: 0.3, beta: 0.1, dampingPhi: 0.98 },
): HoltFitResult {
  const clean = filterFinite(series);
  if (clean.length < 2) {
    throw new Error(
      `fitHoltLinearTrend: нужно минимум 2 точки ряда, получено ${clean.length}`,
    );
  }

  const alpha = clamp(params.alpha, 0.001, 1);
  const beta = clamp(params.beta, 0.001, 1);
  const phi = clamp(params.dampingPhi ?? 1, 0.5, 1);

  let level = clean[0];
  let trend = clean[1] - clean[0];

  const fittedValues: number[] = [clean[0]];
  let squaredErrorSum = 0;

  for (let t = 1; t < clean.length; t++) {
    const forecast = level + phi * trend;
    fittedValues.push(forecast);

    const error = clean[t] - forecast;
    squaredErrorSum += error * error;

    const prevLevel = level;
    level = alpha * clean[t] + (1 - alpha) * (level + phi * trend);
    trend = beta * (level - prevLevel) + (1 - beta) * phi * trend;
  }

  const rmse = Math.sqrt(squaredErrorSum / (clean.length - 1));

  return {
    level,
    trend,
    fittedValues,
    rmse,
  };
}

export function forecastHoltLinearTrend(
  series: readonly number[],
  steps: number,
  params: HoltParams = { alpha: 0.3, beta: 0.1, dampingPhi: 0.98 },
): HoltForecastPoint[] {
  if (!Number.isInteger(steps) || steps < 1) {
    throw new Error(
      `forecastHoltLinearTrend: steps должен быть целым >= 1, получено ${steps}`,
    );
  }

  const { level, trend } = fitHoltLinearTrend(series, params);
  const phi = clamp(params.dampingPhi ?? 1, 0.5, 1);

  const forecast: HoltForecastPoint[] = [];
  let cumulativePhi = 0;

  for (let h = 1; h <= steps; h++) {
    cumulativePhi += Math.pow(phi, h);
    const predicted = Math.max(0, level + cumulativePhi * trend);
    forecast.push({ step: h, value: predicted });
  }

  return forecast;
}

export function fitAssetGbmParams(
  prices: readonly number[],
  options?: { blendHoltTrendWeight?: number; holtParams?: HoltParams },
): AssetGbmParams {
  const returns = logReturns(prices);
  if (returns.length < 2) {
    throw new Error(
      `fitAssetGbmParams: недостаточно ценовых точек для расчёта доходностей`,
    );
  }

  let driftPerStep = mean(returns);
  const volatilityPerStep = standartDevination(returns, 'sample');

  const holtWeight = clamp(options?.blendHoltTrendWeight ?? 0, 0, 1);
  if (holtWeight > 0) {
    const clean = filterFinite(prices);
    const { level, trend } = fitHoltLinearTrend(clean, options?.holtParams);
    if (level > 0) {
      const holtStepLogDrift = Math.log(Math.max(1e-9, (level + trend) / level));
      driftPerStep =
        (1 - holtWeight) * driftPerStep + holtWeight * holtStepLogDrift;
    }
  }

  return {
    driftPerStep,
    volatilityPerStep,
  };
}

export function simulateAssetGbmPath(
  initialPrice: number,
  steps: number,
  params: AssetGbmParams,
  rng: () => number = Math.random,
): number[] {
  if (!Number.isFinite(initialPrice) || initialPrice <= 0) {
    throw new Error('simulateAssetGbmPath: initialPrice должен быть > 0');
  }
  if (!Number.isInteger(steps) || steps < 1) {
    throw new Error('simulateAssetGbmPath: steps должен быть целым >= 1');
  }

  const path: number[] = [initialPrice];
  let current = initialPrice;

  const adjustedDrift =
    params.driftPerStep - 0.5 * params.volatilityPerStep * params.volatilityPerStep;

  for (let s = 1; s <= steps; s++) {
    const z = params.volatilityPerStep > 0 ? standartNormalRandom(rng) : 0;
    current = current * Math.exp(adjustedDrift + params.volatilityPerStep * z);
    path.push(current);
  }

  return path;
}

export function simulateAssetMonteCarlo(
  initialPrice: number,
  steps: number,
  params: AssetGbmParams,
  options?: {
    pathsCount?: number;
    seed?: number;
    drawdownThreshold?: number;
  },
): AssetMonteCarloResult {
  const pathsCount = options?.pathsCount ?? 500;
  const seed = options?.seed ?? 42;
  const drawdownThreshold = clamp(options?.drawdownThreshold ?? 0.1, 0, 0.99);

  if (!Number.isInteger(pathsCount) || pathsCount < 1) {
    throw new Error('simulateAssetMonteCarlo: pathsCount должен быть >= 1');
  }

  const rng = createSeededRng(seed);
  const paths: number[][] = [];

  for (let i = 0; i < pathsCount; i++) {
    paths.push(simulateAssetGbmPath(initialPrice, steps, params, rng));
  }

  const byStep: AssetMonteCarloStep[] = [];
  for (let s = 0; s <= steps; s++) {
    const slice = paths.map((p) => p[s]);
    const q = quantilesP10P50P90(slice);
    byStep.push({ step: s, p10: q.p10, p50: q.p50, p90: q.p90 });
  }

  const terminalPrices = paths.map((p) => p[steps]);
  const drawdownLimit = initialPrice * (1 - drawdownThreshold);
  const drawdownHits = terminalPrices.filter((p) => p < drawdownLimit).length;

  return {
    initialPrice,
    steps,
    pathsCount,
    terminal: quantilesP10P50P90(terminalPrices),
    drawdownProbability: drawdownHits / pathsCount,
    byStep,
  };
}

export function simulatePortfolioMonteCarlo(
  assets: readonly PortfolioAssetInput[],
  steps: number,
  options?: {
    pathsCount?: number;
    seed?: number;
  },
): PortfolioMonteCarloResult {
  if (assets.length === 0) {
    throw new Error('simulatePortfolioMonteCarlo: список активов пуст');
  }

  const pathsCount = options?.pathsCount ?? 500;
  const seed = options?.seed ?? 42;
  const rng = createSeededRng(seed);

  const initialTotalValue = assets.reduce(
    (sum, asset) => sum + asset.initialPrice * asset.units,
    0,
  );

  // Для каждой симуляции храним суммарную стоимость портфеля по шагам [0..steps]
  const portfolioPaths: number[][] = Array.from({ length: pathsCount }, () =>
    new Array<number>(steps + 1).fill(0),
  );

  for (const asset of assets) {
    if (asset.units === 0) continue;

    for (let i = 0; i < pathsCount; i++) {
      const pricePath = simulateAssetGbmPath(
        asset.initialPrice,
        steps,
        asset.gbmParams,
        rng,
      );
      for (let s = 0; s <= steps; s++) {
        portfolioPaths[i][s] += pricePath[s] * asset.units;
      }
    }
  }

  const byStep: AssetMonteCarloStep[] = [];
  for (let s = 0; s <= steps; s++) {
    const slice = portfolioPaths.map((p) => p[s]);
    const q = quantilesP10P50P90(slice);
    byStep.push({ step: s, p10: q.p10, p50: q.p50, p90: q.p90 });
  }

  const terminalValues = portfolioPaths.map((p) => p[steps]);
  const losses = terminalValues.filter((v) => v < initialTotalValue).length;

  return {
    initialTotalValue,
    steps,
    pathsCount,
    terminal: quantilesP10P50P90(terminalValues),
    lossProbability: losses / pathsCount,
    byStep,
  };
}