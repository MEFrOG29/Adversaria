import {
  clamp,
  createSeededRng,
  quantilesP10P50P90,
  QuantitySummary,
  standartNormalRandom,
} from './stats.helpers.js';

export interface CashflowScenarioInput {
  initialCapital: number;
  monthlyIncome: number | readonly number[];
  monthlyExpenses: number | readonly number[];
  fixedMonthlyExpenses?: number | readonly number[];
  steps: number;
  stepReturnRate?: number | readonly number[];
  stepReturnVolatility?: number;
  stepInflationRate?: number | readonly number[];
  goalAmount?: number;
  indexGoalToInflation?: boolean;
  allowReachGoalAnytime?: boolean;
  minReserveBuffer?: number;
}

export interface CashflowStepPoint {
  step: number;
  capital: number;
  income: number;
  expenses: number;
  netCashflow: number;
  runwayMonths: number;
}

export interface CashflowPathResult {
  steps: number;
  goalAmount?: number;
  finalGoalAmount?: number;
  goalReached: boolean;
  reachedAtStep: number | null;
  fellBelowReserve: boolean;
  minCapital: number;
  finalCapital: number;
  finalRunwayMonths: number;
  points: CashflowStepPoint[];
}

export interface CashflowMonteCarloStep {
  step: number;
  p10: number;
  p50: number;
  p90: number;
  avgRunwayMonths: number;
}

export interface CashflowMonteCarloResult {
  steps: number;
  pathsCount: number;
  finalCapital: QuantitySummary;
  goalSuccessProbability: number | null;
  reserveBreachProbability: number;
  insolvencyProbability: number;
  byStep: CashflowMonteCarloStep[];
}

function resolveStepRate(
  rateOrSeries: number | readonly number[] | undefined,
  stepIndex: number,
  defaultValue = 0,
): number {
  if (rateOrSeries === undefined) {
    return defaultValue;
  }
  if (typeof rateOrSeries === 'number') {
    return Number.isFinite(rateOrSeries) ? rateOrSeries : defaultValue;
  }
  const val = rateOrSeries[stepIndex];
  return typeof val === 'number' && Number.isFinite(val) ? val : defaultValue;
}

function isValidNumberOrArray(
  val: number | readonly number[] | undefined,
): boolean {
  if (val === undefined) return true;
  if (typeof val === 'number') return Number.isFinite(val);
  return Array.isArray(val);
}

export function calculateRunwayMonths(
  capital: number,
  currentMonthlyExpenses: number,
): number {
  if (!Number.isFinite(capital) || capital <= 0) {
    return 0;
  }
  if (!Number.isFinite(currentMonthlyExpenses) || currentMonthlyExpenses <= 0) {
    return Number.POSITIVE_INFINITY;
  }
  return capital / currentMonthlyExpenses;
}

export function simulateCashflowPath(
  input: CashflowScenarioInput,
  rng: () => number = Math.random,
): CashflowPathResult {
  if (!Number.isFinite(input.initialCapital)) {
    throw new Error('simulateCashflowPath: некорректный initialCapital');
  }
  if (
    !isValidNumberOrArray(input.monthlyIncome) ||
    !isValidNumberOrArray(input.monthlyExpenses) ||
    !isValidNumberOrArray(input.fixedMonthlyExpenses)
  ) {
    throw new Error('simulateCashflowPath: некорректные доходы или расходы');
  }
  if (!Number.isInteger(input.steps) || input.steps < 1) {
    throw new Error('simulateCashflowPath: steps должен быть целым >= 1');
  }

  const returnVol = Math.max(0, input.stepReturnVolatility ?? 0);
  const reserveThreshold = input.minReserveBuffer ?? 0;

  const initialIncome = resolveStepRate(input.monthlyIncome, 0, 0);
  const initialIndexedExp = resolveStepRate(input.monthlyExpenses, 0, 0);
  const initialFixedExp = resolveStepRate(input.fixedMonthlyExpenses, 0, 0);
  const initialTotalExpenses = initialIndexedExp + initialFixedExp;

  let capital = input.initialCapital;
  let currentIndexedExpenses = initialIndexedExp;
  let cumulativeInflationFactor = 1;
  let minCapital = capital;
  let fellBelowReserve = capital < reserveThreshold;

  let goalReached = false;
  let reachedAtStep: number | null = null;

  const checkGoalAtStep = (
    step: number,
    currentCap: number,
    inflFactor: number,
  ): void => {
    if (input.goalAmount === undefined) return;
    const target = input.indexGoalToInflation
      ? input.goalAmount * inflFactor
      : input.goalAmount;

    if (currentCap >= target) {
      if (reachedAtStep === null) {
        reachedAtStep = step;
      }
      if (input.allowReachGoalAnytime || step === input.steps) {
        goalReached = true;
      }
    }
  };

  checkGoalAtStep(0, capital, cumulativeInflationFactor);

  const points: CashflowStepPoint[] = [
    {
      step: 0,
      capital,
      income: initialIncome,
      expenses: initialTotalExpenses,
      netCashflow: initialIncome - initialTotalExpenses,
      runwayMonths: calculateRunwayMonths(capital, initialTotalExpenses),
    },
  ];

  for (let step = 1; step <= input.steps; step++) {
    const idx = step - 1;
    const stepIncome = resolveStepRate(input.monthlyIncome, idx, 0);
    const rawIndexedExp = resolveStepRate(input.monthlyExpenses, idx, 0);
    const stepFixedExp = resolveStepRate(input.fixedMonthlyExpenses, idx, 0);
    const inflationRate = resolveStepRate(input.stepInflationRate, idx, 0);

    cumulativeInflationFactor *= Math.max(0.01, 1 + inflationRate);

    currentIndexedExpenses =
      typeof input.monthlyExpenses === 'number'
        ? Math.max(0, currentIndexedExpenses * (1 + inflationRate))
        : Math.max(0, rawIndexedExp * cumulativeInflationFactor);

    const totalExpenses = currentIndexedExpenses + Math.max(0, stepFixedExp);

    const baseReturn = resolveStepRate(input.stepReturnRate, idx, 0);
    const shock = returnVol > 0 ? returnVol * standartNormalRandom(rng) : 0;
    const effectiveReturn = Math.max(-0.99, baseReturn + shock);

    const netCashflow = stepIncome - totalExpenses;

    capital = capital * (1 + effectiveReturn) + netCashflow;

    if (capital < minCapital) {
      minCapital = capital;
    }
    if (capital < reserveThreshold) {
      fellBelowReserve = true;
    }

    checkGoalAtStep(step, capital, cumulativeInflationFactor);

    points.push({
      step,
      capital,
      income: stepIncome,
      expenses: totalExpenses,
      netCashflow,
      runwayMonths: calculateRunwayMonths(capital, totalExpenses),
    });
  }

  const finalGoalAmount =
    input.goalAmount !== undefined
      ? input.indexGoalToInflation
        ? input.goalAmount * cumulativeInflationFactor
        : input.goalAmount
      : undefined;

  return {
    steps: input.steps,
    goalAmount: input.goalAmount,
    finalGoalAmount,
    goalReached,
    reachedAtStep,
    fellBelowReserve,
    minCapital,
    finalCapital: capital,
    finalRunwayMonths: points[points.length - 1].runwayMonths,
    points,
  };
}

export function simulateCashflowMonteCarlo(
  inputOrFactory:
    CashflowScenarioInput | ((rng: () => number) => CashflowScenarioInput),
  options?: {
    pathsCount?: number;
    seed?: number;
  },
): CashflowMonteCarloResult {
  const pathsCount = options?.pathsCount ?? 500;
  const seed = options?.seed ?? 42;

  if (!Number.isInteger(pathsCount) || pathsCount < 1) {
    throw new Error('simulateCashflowMonteCarlo: pathsCount должен быть >= 1');
  }

  const rng = createSeededRng(seed);
  const runs: CashflowPathResult[] = [];
  let steps = 0;
  let hasGoal = false;

  for (let i = 0; i < pathsCount; i++) {
    const scenarioInput =
      typeof inputOrFactory === 'function'
        ? inputOrFactory(rng)
        : inputOrFactory;

    if (i === 0) {
      steps = scenarioInput.steps;
      hasGoal = scenarioInput.goalAmount !== undefined;
    }

    runs.push(simulateCashflowPath(scenarioInput, rng));
  }

  const byStep: CashflowMonteCarloStep[] = [];
  for (let s = 0; s <= steps; s++) {
    const capitalsAtStep = runs.map((r) => r.points[s].capital);
    const runwaysAtStep = runs
      .map((r) => r.points[s].runwayMonths)
      .filter((v) => Number.isFinite(v));

    const q = quantilesP10P50P90(capitalsAtStep);
    const avgRunwayMonths =
      runwaysAtStep.length > 0
        ? runwaysAtStep.reduce((acc, v) => acc + v, 0) / runwaysAtStep.length
        : Number.POSITIVE_INFINITY;

    byStep.push({
      step: s,
      p10: q.p10,
      p50: q.p50,
      p90: q.p90,
      avgRunwayMonths,
    });
  }

  const terminalCapitals = runs.map((r) => r.finalCapital);
  const reserveBreaches = runs.filter((r) => r.fellBelowReserve).length;
  const insolvencies = runs.filter((r) => r.minCapital < 0).length;

  const goalSuccessProbability = hasGoal
    ? clamp(runs.filter((r) => r.goalReached).length / pathsCount, 0, 1)
    : null;

  return {
    steps,
    pathsCount,
    finalCapital: quantilesP10P50P90(terminalCapitals),
    goalSuccessProbability,
    reserveBreachProbability: reserveBreaches / pathsCount,
    insolvencyProbability: insolvencies / pathsCount,
    byStep,
  };
}
