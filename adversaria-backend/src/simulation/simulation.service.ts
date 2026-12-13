import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '../database/drizzle/schema/schema.js';
import {
  assetQuotes,
  macroIndicators,
  marketRates,
  zcycCurves,
} from '../database/drizzle/schema/schema.js';
import {
  AmortizationSchedule,
  GoalKind,
  IncomeKind,
  PaymentFrequency,
  RunSimulationDto,
} from './dto/run-simulation.dto.js';
import {
  simulateCashflowMonteCarlo,
  type CashflowMonteCarloResult,
} from './math/cashflow-scenario.math.js';
import {
  fitMeanReversionParams,
  simulateMeanReversionPath,
} from './math/rates-inflation.math.js';
import {
  fitNelsonSiegelCurve,
  type YieldCurvePoint,
} from './math/yield-curve.math.js';
import { type QuantitySummary } from './math/stats.helpers.js';

export interface SimulationGoalEvaluation {
  kind: GoalKind;
  title: string;
  targetAmount: number;
  successProbability: number | null;
  terminalCapital: QuantitySummary;
  reserveBreachProbability: number;
  insolvencyProbability: number;
}

export interface RunSimulationResponse {
  horizonMonths: number;
  pathsCount: number;
  seed: number;
  initialCapitalRub: number;
  curveFitRmse: number | null;
  benchmarkDepositRatePercent: number | null;
  goalEvaluation: SimulationGoalEvaluation | null;
  cashflow: CashflowMonteCarloResult;
}

@Injectable()
export class SimulationService {
  constructor(
    @Inject('DRIZZLE_PROVIDER')
    private readonly db: NodePgDatabase<typeof schema>,
  ) {}

  async runSimulation(dto: RunSimulationDto): Promise<RunSimulationResponse> {
    const pathsCount = dto.pathsCount ?? 500;
    const seed = dto.seed ?? 42;

    const [inflationHistory, curvePoints, benchmarkDepositRatePercent] =
      await Promise.all([
        this.getMacroIndicatorSeries('inflation'),
        this.getLatestYieldCurvePoints(),
        this.getLatestMarketRate('deposit', 'RUB'),
      ]);

    const inflationModel = this.prepareInflationModel(inflationHistory);
    const fxRates = await this.preloadFxRates(dto);

    let curveFitRmse: number | null = null;
    if (curvePoints.length >= 3) {
      const fittedCurve = fitNelsonSiegelCurve(curvePoints);
      curveFitRmse = fittedCurve.rmse;
    }

    const { initialCapitalRub, avgSavingsMonthlyReturn } =
      this.summarizeSavings(dto, benchmarkDepositRatePercent);

    const targetAmount = this.resolveGoalTargetAmount(dto);
    const indexGoalToInflation =
      dto.goal?.kind === GoalKind.CAPITAL ||
      dto.goal?.kind === GoalKind.PURCHASE;

    const simulationDate = new Date();

    const cashflow = simulateCashflowMonteCarlo(
      (pathRng) => {
        const stepInflationRates = this.sampleMonthlyInflationTrajectory(
          inflationModel,
          dto.horizonMonths,
          pathRng,
        );

        const { monthlyIncomes, monthlyExpenses, fixedMonthlyExpenses } =
          this.buildMonthlyCashflowsSync(dto, fxRates, simulationDate, pathRng);

        return {
          initialCapital: initialCapitalRub,
          monthlyIncome: monthlyIncomes,
          monthlyExpenses: monthlyExpenses,
          fixedMonthlyExpenses: fixedMonthlyExpenses,
          steps: dto.horizonMonths,
          stepReturnRate: avgSavingsMonthlyReturn,
          stepInflationRate: stepInflationRates,
          goalAmount: targetAmount,
          indexGoalToInflation,
          allowReachGoalAnytime: dto.goal?.kind === GoalKind.PURCHASE,
        };
      },
      { pathsCount, seed },
    );

    const goalEvaluation: SimulationGoalEvaluation | null = dto.goal
      ? {
          kind: dto.goal.kind,
          title: dto.goal.title,
          targetAmount: targetAmount ?? 0,
          successProbability: cashflow.goalSuccessProbability,
          terminalCapital: cashflow.finalCapital,
          reserveBreachProbability: cashflow.reserveBreachProbability,
          insolvencyProbability: cashflow.insolvencyProbability,
        }
      : null;

    return {
      horizonMonths: dto.horizonMonths,
      pathsCount,
      seed,
      initialCapitalRub,
      curveFitRmse,
      benchmarkDepositRatePercent,
      goalEvaluation,
      cashflow,
    };
  }

  private async getMacroIndicatorSeries(
    indicatorType: 'key_rate' | 'inflation',
  ): Promise<number[]> {
    const rows = await this.db
      .select({ value: macroIndicators.value })
      .from(macroIndicators)
      .where(eq(macroIndicators.indicatorType, indicatorType))
      .orderBy(asc(macroIndicators.effectiveDate));

    return rows.map((r) => Number(r.value)).filter((v) => Number.isFinite(v));
  }

  private async getLatestYieldCurvePoints(): Promise<YieldCurvePoint[]> {
    const rows = await this.db
      .select({ points: zcycCurves.points })
      .from(zcycCurves)
      .orderBy(desc(zcycCurves.curveDate))
      .limit(1);

    const rawPoints = rows[0]?.points;
    if (!rawPoints || typeof rawPoints !== 'object') {
      return [];
    }

    return Object.entries(rawPoints as Record<string, unknown>)
      .map(([tenorKey, rateVal]) => ({
        tenorYears: Number(tenorKey),
        yieldPercent: Number(rateVal),
      }))
      .filter(
        (pt) =>
          Number.isFinite(pt.tenorYears) &&
          pt.tenorYears > 0 &&
          Number.isFinite(pt.yieldPercent),
      );
  }

  private async getLatestMarketRate(
    rateType: 'deposit' | 'credit',
    currency: 'RUB' | 'USD' | 'EUR' | 'CNY',
  ): Promise<number | null> {
    const rows = await this.db
      .select({ value: marketRates.value })
      .from(marketRates)
      .where(
        and(
          eq(marketRates.rateType, rateType),
          eq(marketRates.currency, currency),
        ),
      )
      .orderBy(desc(marketRates.periodDate))
      .limit(1);

    if (!rows[0]) return null;
    const val = Number(rows[0].value);
    return Number.isFinite(val) ? val : null;
  }

  private async getLatestCurrencyRateToRub(
    currencyCode: string,
  ): Promise<number> {
    const normalized = currencyCode.trim().toUpperCase();
    if (normalized === 'RUB' || normalized === 'RUR') {
      return 1;
    }

    const rows = await this.db
      .select({ value: assetQuotes.value })
      .from(assetQuotes)
      .where(
        and(
          eq(assetQuotes.assetType, 'currency'),
          eq(assetQuotes.code, normalized),
        ),
      )
      .orderBy(desc(assetQuotes.quoteDate))
      .limit(1);

    if (!rows[0]) {
      return 1;
    }

    const rate = Number(rows[0].value);
    return Number.isFinite(rate) && rate > 0 ? rate : 1;
  }

  private summarizeSavings(
    dto: RunSimulationDto,
    benchmarkDepositRatePercent: number | null,
  ): {
    initialCapitalRub: number;
    avgSavingsMonthlyReturn: number;
  } {
    const savings = dto.savings ?? [];
    if (savings.length === 0) {
      return { initialCapitalRub: 0, avgSavingsMonthlyReturn: 0 };
    }

    let totalAmount = 0;
    let weightedMonthlyRateSum = 0;

    for (const item of savings) {
      totalAmount += item.initialAmount;
      const effectiveAnnualRate =
        item.interestRatePercent > 0
          ? item.interestRatePercent
          : (benchmarkDepositRatePercent ?? 0);
      const monthlyRate = effectiveAnnualRate / 100 / 12;
      weightedMonthlyRateSum += item.initialAmount * monthlyRate;
    }

    return {
      initialCapitalRub: totalAmount,
      avgSavingsMonthlyReturn:
        totalAmount > 0 ? weightedMonthlyRateSum / totalAmount : 0,
    };
  }

  private resolveGoalTargetAmount(dto: RunSimulationDto): number | undefined {
    const goal = dto.goal;
    if (!goal) return undefined;

    if (goal.kind === GoalKind.CAPITAL || goal.kind === GoalKind.PURCHASE) {
      return goal.targetAmount;
    }

    const credits = dto.credits ?? [];
    if (goal.kind === GoalKind.PAYOFF_ALL_CREDITS) {
      return credits.reduce(
        (sum, c) => sum + Math.max(0, c.principal - (c.downPayment ?? 0)),
        0,
      );
    }

    if (goal.kind === GoalKind.PAYOFF_CREDIT && goal.targetCreditTitle) {
      const target = credits.find((c) => c.title === goal.targetCreditTitle);
      return target
        ? Math.max(0, target.principal - (target.downPayment ?? 0))
        : 0;
    }

    return goal.targetAmount;
  }

  private prepareInflationModel(historyPercent: readonly number[]): {
    params: ReturnType<typeof fitMeanReversionParams>;
    lastValue: number;
  } | null {
    if (historyPercent.length < 3) {
      return null;
    }

    const monthlyRates = historyPercent.map(
      (annualPercent) => Math.pow(1 + annualPercent / 100, 1 / 12) - 1,
    );

    const params = fitMeanReversionParams(monthlyRates, {
      minValue: -0.02,
      maxValue: 0.05,
    });
    const lastValue = monthlyRates[monthlyRates.length - 1];

    return { params, lastValue };
  }

  private sampleMonthlyInflationTrajectory(
    model: ReturnType<SimulationService['prepareInflationModel']>,
    steps: number,
    rng: () => number,
  ): number[] {
    if (!model) {
      return new Array<number>(steps).fill(0.005);
    }

    const trajectory = simulateMeanReversionPath(
      model.lastValue,
      steps,
      model.params,
      rng,
    );

    return trajectory.slice(1).map((pt) => pt.value);
  }

  private async preloadFxRates(
    dto: RunSimulationDto,
  ): Promise<Map<string, number>> {
    const fxMap = new Map<string, number>();
    const currencies = new Set(
      (dto.incomes ?? []).map((inc) => inc.currency.trim().toUpperCase()),
    );

    for (const code of currencies) {
      fxMap.set(code, await this.getLatestCurrencyRateToRub(code));
    }

    return fxMap;
  }

  private buildMonthlyCashflowsSync(
    dto: RunSimulationDto,
    fxRates: ReadonlyMap<string, number>,
    now: Date,
    rng: () => number,
  ): {
    monthlyIncomes: number[];
    monthlyExpenses: number[];
    fixedMonthlyExpenses: number[];
  } {
    const months = dto.horizonMonths;
    const monthlyIncomes = new Array<number>(months).fill(0);
    const monthlyExpenses = new Array<number>(months).fill(0);
    const fixedMonthlyExpenses = new Array<number>(months).fill(0);

    for (const inc of dto.incomes ?? []) {
      const fxRate = fxRates.get(inc.currency.trim().toUpperCase()) ?? 1;
      const startMonthIdx = this.dateToMonthIndex(inc.period?.startDate, now);
      const endMonthIdx = this.dateToMonthIndex(inc.period?.endDate, now);

      for (let m = 0; m < months; m++) {
        if (inc.kind === IncomeKind.VARIABLE) {
          if (startMonthIdx !== null && m < startMonthIdx) continue;
          if (endMonthIdx !== null && m > endMonthIdx) continue;
        }

        const rawAmount =
          inc.isVariableAmount && inc.amountRange
            ? inc.amountRange.min +
              rng() * Math.max(0, inc.amountRange.max - inc.amountRange.min)
            : inc.monthlyAmount;

        monthlyIncomes[m] += rawAmount * fxRate;
      }
    }

    for (const pay of dto.obligatoryPayments ?? []) {
      for (let m = 0; m < months; m++) {
        if (!this.isPaymentDueInMonth(pay.frequency, m)) continue;

        const amount =
          pay.isVariableAmount && pay.amountRange
            ? pay.amountRange.min +
              rng() * Math.max(0, pay.amountRange.max - pay.amountRange.min)
            : pay.amount;

        monthlyExpenses[m] += amount;
      }
    }

    for (const purchase of dto.purchases ?? []) {
      const m = this.dateToMonthIndex(purchase.date, now);
      if (m !== null && m >= 0 && m < months) {
        monthlyExpenses[m] += purchase.amount;
      }
    }

    for (const credit of dto.credits ?? []) {
      let remainingPrincipal = Math.max(
        0,
        credit.principal - (credit.downPayment ?? 0),
      );
      const monthlyRate = credit.interestRatePercent / 100 / 12;
      const fixedPrincipalPart =
        credit.termMonths > 0 ? remainingPrincipal / credit.termMonths : 0;
      const annuityPayment =
        credit.termMonths > 0 && monthlyRate > 0
          ? (remainingPrincipal *
              (monthlyRate * Math.pow(1 + monthlyRate, credit.termMonths))) /
            (Math.pow(1 + monthlyRate, credit.termMonths) - 1)
          : credit.termMonths > 0
            ? remainingPrincipal / credit.termMonths
            : 0;

      const startMonthIdx = Math.max(
        0,
        this.dateToMonthIndex(credit.startDate, now) ?? 0,
      );

      for (
        let m = startMonthIdx;
        m < months && m - startMonthIdx < credit.termMonths;
        m++
      ) {
        if (remainingPrincipal <= 0) break;

        if (credit.schedule === AmortizationSchedule.DIFFERENTIATED) {
          const interestPart = remainingPrincipal * monthlyRate;
          const payment = fixedPrincipalPart + interestPart;
          remainingPrincipal = Math.max(
            0,
            remainingPrincipal - fixedPrincipalPart,
          );
          fixedMonthlyExpenses[m] += payment;
        } else {
          const interestPart = remainingPrincipal * monthlyRate;
          const principalPart = Math.min(
            remainingPrincipal,
            annuityPayment - interestPart,
          );
          const payment = Math.min(
            remainingPrincipal + interestPart,
            annuityPayment,
          );
          remainingPrincipal = Math.max(0, remainingPrincipal - principalPart);
          fixedMonthlyExpenses[m] += payment;
        }
      }
    }

    return { monthlyIncomes, monthlyExpenses, fixedMonthlyExpenses };
  }

  private isPaymentDueInMonth(
    frequency: PaymentFrequency,
    monthIndex: number,
  ): boolean {
    switch (frequency) {
      case PaymentFrequency.MONTHLY:
        return true;
      case PaymentFrequency.QUARTERLY:
        return monthIndex % 3 === 0;
      case PaymentFrequency.YEARLY:
        return monthIndex % 12 === 0;
      case PaymentFrequency.ONE_TIME:
        return monthIndex === 0;
      default:
        return false;
    }
  }

  private dateToMonthIndex(
    isoDate: string | undefined,
    baseDate: Date,
  ): number | null {
    if (!isoDate) return null;
    const target = new Date(isoDate);
    if (Number.isNaN(target.getTime())) return null;

    const yearDiff = target.getFullYear() - baseDate.getFullYear();
    const monthDiff = target.getMonth() - baseDate.getMonth();
    return yearDiff * 12 + monthDiff;
  }
}
