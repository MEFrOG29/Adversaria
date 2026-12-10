export type VarianceMode = 'sample' | 'population';

export interface QuantitySummary {
  p10: number;
  p50: number;
  p90: number;
}

/**
 * Фильтрует массив чисел, оставляя только конечные значения
 * (отсекает NaN, Infinity, -Infinity)
 */
export function filterFinite(values: readonly number[]): number[] {
  return values.filter((v) => Number.isFinite(v));
}

/**
 * Ограничивает значение диапазоном `[min, max]`
 */
export function clamp(value: number, min: number, max: number): number {
  if (min > max) {
    throw new Error(`clamp: min (${min}) не может быть больше max (${max})`);
  }
  return Math.min(max, Math.max(min, value));
}

/**
 * Линейная интерполяция между точками (x0, y0) и (x1, y1)
 */
export function linearInterpolate(
  x: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number {
  if (x1 === x0) {
    return y0;
  }
  const t = (x - x0) / (x1 - x0);
  return y0 + t * (y1 - y0);
}

/**
 * Среднее арифметическое конечных значений массива
 */
export function mean(values: readonly number[]): number {
  const clean = filterFinite(values);
  if (clean.length === 0) {
    throw new Error('mean: массив не содержит конечных чисел');
  }
  const sum = clean.reduce((acc, v) => acc + v, 0);
  return sum / clean.length;
}

/**
 * Дисперсия ряда:
 * - 'sample' (по умолчанию): деление на (n - 1), требует минимум 2 элементов
 * - 'population': деление на n, требует минимум 1 элемент
 */
export function variance(
  values: readonly number[],
  mode: VarianceMode = 'sample',
): number {
  const clean = filterFinite(values);
  const minCount = mode === 'sample' ? 2 : 1;

  if (clean.length < minCount) {
    throw new Error(
      `variance (${mode}): нужно минимум ${minCount} элементов, получено ${clean.length}`,
    );
  }

  const avg = mean(clean);
  const squaredDiffsSum = clean.reduce((acc, v) => {
    const diff = v - avg;
    return acc + diff * diff;
  }, 0);

  const denominator = mode === 'sample' ? clean.length - 1 : clean.length;
  return squaredDiffsSum / denominator;
}

export function standartDevination(
  values: readonly number[],
  mode: VarianceMode = 'sample',
): number {
  return Math.sqrt(variance(values, mode));
}

export function quantile(values: readonly number[], q: number): number {
  if (q < 0 || q > 1 || !Number.isFinite(q)) {
    throw new Error(`quantile: q должен быть в диапозоне [0, 1], итог ${q}`);
  }

  const clean = filterFinite(values);
  if (clean.length === 0) {
    throw new Error('quantile: массив не содержит конечных чисел');
  }

  const sorted = [...clean].sort((a, b) => a - b);
  if (sorted.length === 1) {
    return sorted[0];
  }

  const position = q * (sorted.length - 1);
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);

  if (lowerIndex === upperIndex) {
    return sorted[lowerIndex];
  }

  const weight = position - lowerIndex;
  return sorted[lowerIndex] * (1 - weight) + sorted[upperIndex] * weight;
}

/**
 * Удобная сводка ключевых перценталей (P10 / P50 / P90) для траекторий Монте-Карло
 */
export function quantilesP10P50P90(values: readonly number[]): QuantitySummary {
  return {
    p10: quantile(values, 0.1),
    p50: quantile(values, 0.5),
    p90: quantile(values, 0.9),
  };
}

/**
 * Простые доходности / приращения: r_t = (P_t - P_{t-1}) / P_{t-1}
 */
export function simpleReturns(prices: readonly number[]): number[] {
  const clean = filterFinite(prices);
  if (clean.length < 2) {
    return [];
  }

  const returns: number[] = [];
  for (let i = 1; i < clean.length; i++) {
    const prev = clean[i - 1];
    const curr = clean[i];
    if (prev === 0) {
      throw new Error(`simpleReturns: деление на ноль в индексе ${i - 1}`);
    }
    returns.push((curr - prev) / prev);
  }
  return returns;
}

/**
 * Логарифмические доходности: r_t = ln(P_t / P_{t-1})
 */
export function logReturns(prices: readonly number[]): number[] {
  const clean = filterFinite(prices);
  if (clean.length < 2) {
    return [];
  }

  const returns: number[] = [];
  for (let i = 1; i < clean.length; i++) {
    const prev = clean[i - 1];
    const curr = clean[i];
    if (prev <= 0 || curr <= 0) {
      throw new Error(
        `logReturns: значения должны быть > 0 (индекс ${i - 1}: ${prev}, ${i}: ${curr})`,
      );
    }
    returns.push(Math.log(curr / prev));
  }
  return returns;
}

/**
 * Ковариация двух рядов одинаковой длины
 */
export function covariance(
  xs: readonly number[],
  ys: readonly number[],
  mode: VarianceMode = 'sample',
): number {
  if (xs.length !== ys.length) {
    throw new Error(
      `covariance: длины рядов не совпадают (${xs.length} vs ${ys.length})`,
    );
  }

  const pairsX: number[] = [];
  const pairsY: number[] = [];

  for (let i = 0; i < xs.length; i++) {
    if (Number.isFinite(xs[i]) && Number.isFinite(ys[i])) {
      pairsX.push(xs[i]);
      pairsY.push(ys[i]);
    }
  }

  const minCount = mode === 'sample' ? 2 : 1;
  if (pairsX.length < minCount) {
    throw new Error(
      `covariance (${mode}): нужно минимум ${minCount} валидных пар, получено ${pairsX.length}`,
    );
  }

  const meanX = mean(pairsX);
  const meanY = mean(pairsY);

  let sumProducts = 0;
  for (let i = 0; i < pairsX.length; i++) {
    sumProducts += (pairsX[i] - meanX) * (pairsY[i] - meanY);
  }
  const denominator = mode === 'sample' ? pairsX.length - 1 : pairsX.length;
  return sumProducts / denominator;
}

/**
 * Линейная корреляция Пирсона в диапазоне [-1, 1]
 * Если дисперсия одного из рядов равна 0, возвращает 0
 */
export function correlation(
  xs: readonly number[],
  ys: readonly number[],
  mode: VarianceMode = 'sample',
): number {
  const stdX = standartDevination(xs, mode);
  const stdY = standartDevination(ys, mode);

  if (stdX === 0 || stdY === 0) {
    return 0;
  }

  const cov = covariance(xs, ys, mode);
  return clamp(cov / (stdX * stdY), -1, 1);
}

/**
 * Детерминированный псевдослучайный генератор (Mulberry32)
 * Возвращает фунцию, генерирующие числа равномерно в интервале [0, 1)
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Генерирует стандартную нормально распрделенную величину N(0, 1)
 * методом Бокса - Мюллера на базе переданного генератора [0, 1)
 */
export function standartNormalRandom(rng: () => number = Math.random): number {
  let u1 = rng();
  let u2 = rng();

  while (u1 <= Number.EPSILON) {
    u1 = rng();
  }

  const mag = Math.sqrt(-2.0 * Math.log(u1));
  return mag * Math.cos(2.0 * Math.PI * u2);
}
