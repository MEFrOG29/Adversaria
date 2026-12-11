import { clamp } from "./stats.helpers.js";

export interface YieldCurvePoint {
  tenorYears: number;
  yieldPercent: number;
}

export interface NelsonSiegelParams {
  beta0: number;
  beta1: number;
  beta2: number;
  lambda: number;
}

export interface NelsonSiegelFitResult {
  params: NelsonSiegelParams;
  rmse: number;
}

function slopeFactor(tenorYears: number, lambda: number): number {
  const x = tenorYears / lambda;
  if (Math.abs(x) < 1e-6) {
    return 1 - 0.5 * x + (x * x) / 6;
  }
  return (1 - Math.exp(-x)) / x;
}

function curvatureFactor(tenorYears: number, lambda: number): number {
  const x = tenorYears / lambda;
  return slopeFactor(tenorYears, lambda) - Math.exp(-x);
}

export function evaluateNelsonSiegelYield(
  tenorYears: number,
  params: NelsonSiegelParams,
): number {
  if (!Number.isFinite(tenorYears) || tenorYears <= 0) {
    throw new Error(
      `evaluateNelsonSiegelYield: tenorYears должен быть > 0, получено ${tenorYears}`,
    );
  }
  if (!Number.isFinite(params.lambda) || params.lambda <= 0) {
    throw new Error(
      `evaluateNelsonSiegelYield: lambda должен быть > 0, получено ${params.lambda}`,
    );
  }

  const f1 = slopeFactor(tenorYears, params.lambda);
  const f2 = curvatureFactor(tenorYears, params.lambda);

  return (
    params.beta0 +
    params.beta1 * f1 +
    params.beta2 * f2
  );
}

export function buildNelsonSiegelCurve(
  tenorsYears: readonly number[],
  params: NelsonSiegelParams,
): Array<{ tenorYears: number; yieldPercent: number }> {
  return tenorsYears.map((tenor) => ({
    tenorYears: tenor,
    yieldPercent: evaluateNelsonSiegelYield(tenor, params),
  }));
}

function solveLinearSystem3x3(
  a: number[][],
  b: number[],
): [number, number, number] | null {
  const m = [
    [a[0][0], a[0][1], a[0][2], b[0]],
    [a[1][0], a[1][1], a[1][2], b[1]],
    [a[2][0], a[2][1], a[2][2], b[2]],
  ];

  for (let col = 0; col < 3; col++) {
    let pivotRow = col;
    for (let row = col + 1; row < 3; row++) {
      if (Math.abs(m[row][col]) > Math.abs(m[pivotRow][col])) {
        pivotRow = row;
      }
    }

    if (Math.abs(m[pivotRow][col]) < 1e-12) {
      return null;
    }

    if (pivotRow !== col) {
      const temp = m[col];
      m[col] = m[pivotRow];
      m[pivotRow] = temp;
    }

    const pivotVal = m[col][col];
    for (let j = col; j < 4; j++) {
      m[col][j] /= pivotVal;
    }

    for (let row = 0; row < 3; row++) {
      if (row === col) continue;
      const factor = m[row][col];
      for (let j = col; j < 4; j++) {
        m[row][j] -= factor * m[col][j];
      }
    }
  }

  return [m[0][3], m[1][3], m[2][3]];
}

function fitBetaForLambda(
  points: readonly YieldCurvePoint[],
  lambda: number,
  ridgePenalty = 1e-8,
): { params: NelsonSiegelParams; rmse: number } | null {
  const xtx: number[][] = [
    [ridgePenalty, 0, 0],
    [0, ridgePenalty, 0],
    [0, 0, ridgePenalty],
  ];
  const xty: number[] = [0, 0, 0];

  const designRows: Array<[number, number, number, number]> = [];

  for (const pt of points) {
    const f1 = slopeFactor(pt.tenorYears, lambda);
    const f2 = curvatureFactor(pt.tenorYears, lambda);
    const x = [1, f1, f2];
    designRows.push([1, f1, f2, pt.yieldPercent]);

    for (let i = 0; i < 3; i++) {
      xty[i] += x[i] * pt.yieldPercent;
      for (let j = 0; j < 3; j++) {
        xtx[i][j] += x[i] * x[j];
      }
    }
  }

  const solved = solveLinearSystem3x3(xtx, xty);
  if (!solved) {
    return null;
  }

  const [beta0, beta1, beta2] = solved;
  const params: NelsonSiegelParams = { beta0, beta1, beta2, lambda };

  let squaredErrorSum = 0;
  for (const [x0, x1, x2, yActual] of designRows) {
    const yPred = beta0 * x0 + beta1 * x1 + beta2 * x2;
    const diff = yActual - yPred;
    squaredErrorSum += diff * diff;
  }

  const rmse = Math.sqrt(squaredErrorSum / designRows.length);
  return { params, rmse };
}

export function fitNelsonSiegelCurve(
  rawPoints: readonly YieldCurvePoint[],
  options?: {
    minLambda?: number;
    maxLambda?: number;
    gridSteps?: number;
  },
): NelsonSiegelFitResult {
  const validPoints = rawPoints
    .filter(
      (p) =>
        Number.isFinite(p.tenorYears) &&
        p.tenorYears > 0 &&
        Number.isFinite(p.yieldPercent),
    )
    .sort((a, b) => a.tenorYears - b.tenorYears);

  if (validPoints.length < 3) {
    throw new Error(
      `fitNelsonSiegelCurve: нужно минимум 3 валидные точки кривой, получено ${validPoints.length}`,
    );
  }

  const minLambda = clamp(options?.minLambda ?? 0.1, 0.05, 10);
  const maxLambda = clamp(options?.maxLambda ?? 5.0, minLambda + 0.05, 20);
  const gridSteps =
    options?.gridSteps && Number.isInteger(options.gridSteps) && options.gridSteps >= 5
      ? options.gridSteps
      : 40;

  let best: NelsonSiegelFitResult | null = null;

  for (let i = 0; i < gridSteps; i++) {
    const t = gridSteps === 1 ? 0 : i / (gridSteps - 1);
    const lambda = minLambda * Math.pow(maxLambda / minLambda, t);
    const candidate = fitBetaForLambda(validPoints, lambda);
    if (!candidate) continue;

    if (!best || candidate.rmse < best.rmse) {
      best = candidate;
    }
  }

  if (!best) {
    throw new Error('fitNelsonSiegelCurve: не удалось подобрать параметры кривой');
  }

  return best;
}

export function presentValueForGoal(
  futureValue: number,
  annualYieldPercent: number,
  tenorYears: number,
): number {
  if (!Number.isFinite(futureValue) || futureValue < 0) {
    throw new Error('presentValueForGoal: futureValue должен быть >= 0');
  }
  if (!Number.isFinite(tenorYears) || tenorYears < 0) {
    throw new Error('presentValueForGoal: tenorYears должен быть >= 0');
  }
  if (tenorYears === 0) {
    return futureValue;
  }

  const rate = annualYieldPercent / 100;
  const discountFactor = Math.pow(1 + rate, tenorYears);
  if (discountFactor <= 0 || !Number.isFinite(discountFactor)) {
    throw new Error('presentValueForGoal: некорректный коэффициент дисконтирования');
  }

  return futureValue / discountFactor;
}