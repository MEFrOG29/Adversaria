export type IncomeKind = "fixed" | "variable";
export type SavingsKind = "account" | "deposit";
export type PaymentFrequency = "monthly" | "quarterly" | "yearly" | "one_time";
export type CreditKind =
  | "consumer"
  | "mortgage"
  | "car_loan"
  | "credit_card"
  | "student";
export type AmortizationSchedule = "annuity" | "differentiated";
export type GoalKind =
  | "capital"
  | "purchase"
  | "payoff_all_credits"
  | "payoff_credit";

export interface AmountRangeDto {
  min: number;
  max: number;
}

export interface DatePeriodDto {
  startDate: string;
  endDate?: string;
}

export interface IncomeItemDto {
  title: string;
  kind: IncomeKind;
  monthlyAmount: number;
  isVariableAmount?: boolean;
  amountRange?: AmountRangeDto;
  currency: string;
  period?: DatePeriodDto;
}

export interface SavingsItemDto {
  title: string;
  kind: SavingsKind;
  initialAmount: number;
  interestRatePercent: number;
  termMonths?: number;
}

export interface ObligatoryPaymentDto {
  title: string;
  amount: number;
  isVariableAmount?: boolean;
  amountRange?: AmountRangeDto;
  frequency: PaymentFrequency;
}

export interface PurchaseItemDto {
  title: string;
  amount: number;
  date: string;
}

export interface CreditItemDto {
  title: string;
  kind: CreditKind;
  principal: number;
  termMonths: number;
  interestRatePercent: number;
  schedule: AmortizationSchedule;
  downPayment?: number;
  startDate?: string;
}

export interface GoalItemDto {
  title: string;
  kind: GoalKind;
  targetAmount?: number;
  targetCreditTitle?: string;
}

export interface RunSimulationDto {
  horizonMonths: number;
  pathsCount?: number;
  seed?: number;
  incomes: IncomeItemDto[];
  savings?: SavingsItemDto[];
  obligatoryPayments?: ObligatoryPaymentDto[];
  purchases?: PurchaseItemDto[];
  credits?: CreditItemDto[];
  goal?: GoalItemDto;
}

export interface QuantitySummary {
  p10: number;
  p50: number;
  p90: number;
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
