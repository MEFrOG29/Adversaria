import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';

export enum IncomeKind {
  FIXED = 'fixed',
  VARIABLE = 'variable',
}

export enum SavingsKind {
  ACCOUNT = 'account',
  DEPOSIT = 'deposit',
}

export enum PaymentFrequency {
  MONTHLY = 'monthly',
  QUARTERLY = 'quarterly',
  YEARLY = 'yearly',
  ONE_TIME = 'one_time',
}

export enum CreditKind {
  CONSUMER = 'consumer',
  MORTGAGE = 'mortgage',
  CAR_LOAN = 'car_loan',
  CREDIT_CARD = 'credit_card',
  STUDENT = 'student',
}

export enum AmortizationSchedule {
  ANNUITY = 'annuity',
  DIFFERENTIATED = 'differentiated',
}

export enum PenaltyType {
  ANNUAL_PERCENT = 'annual_percent',
  DAILY_PERCENT = 'daily_percent',
}

export enum GoalKind {
  CAPITAL = 'capital',
  PURCHASE = 'purchase',
  PAYOFF_ALL_CREDITS = 'payoff_all_credits',
  PAYOFF_CREDIT = 'payoff_credit',
}

export class AmountRangeDto {
  @IsNumber()
  @Min(0)
  min!: number;

  @IsNumber()
  @Min(0)
  max!: number;
}

export class DatePeriodDto {
  @IsDateString()
  startDate!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class IncomeItemDto {
  @IsString()
  title!: string;

  @IsEnum(IncomeKind)
  kind!: IncomeKind;

  @IsNumber()
  @Min(0)
  monthlyAmount!: number;

  @IsOptional()
  @IsBoolean()
  isVariableAmount?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => AmountRangeDto)
  amountRange?: AmountRangeDto;

  @IsString()
  currency!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => DatePeriodDto)
  period?: DatePeriodDto;
}

export class SavingsItemDto {
  @IsString()
  title!: string;

  @IsEnum(SavingsKind)
  kind!: SavingsKind;

  @IsNumber()
  @Min(0)
  initialAmount!: number;

  @IsNumber()
  interestRatePercent!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  termMonths?: number;
}

export class ObligatoryPaymentDto {
  @IsString()
  title!: string;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsOptional()
  @IsBoolean()
  isVariableAmount?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => AmountRangeDto)
  amountRange?: AmountRangeDto;

  @IsEnum(PaymentFrequency)
  frequency!: PaymentFrequency;
}

export class PurchaseItemDto {
  @IsString()
  title!: string;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsDateString()
  date!: string;
}

export class CreditPenaltyDto {
  @IsEnum(PenaltyType)
  type!: PenaltyType;

  @IsNumber()
  @Min(0)
  ratePercent!: number;
}

export class CreditItemDto {
  @IsString()
  title!: string;

  @IsEnum(CreditKind)
  kind!: CreditKind;

  @IsNumber()
  @Min(0)
  principal!: number;

  @IsInt()
  @Min(1)
  termMonths!: number;

  @IsNumber()
  @Min(0)
  interestRatePercent!: number;

  @IsEnum(AmortizationSchedule)
  schedule!: AmortizationSchedule;

  @IsOptional()
  @IsNumber()
  @Min(0)
  pskPercent?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreditPenaltyDto)
  penalty?: CreditPenaltyDto;

  @IsOptional()
  @IsNumber()
  @Min(0)
  downPayment?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  gracePeriodMonths?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minPaymentAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minPaymentPercent?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  remainingStudyMonths?: number;

  @IsOptional()
  @IsDateString()
  startDate?: string;
}

export class GoalItemDto {
  @IsString()
  title!: string;

  @IsEnum(GoalKind)
  kind!: GoalKind;

  @IsOptional()
  @IsNumber()
  @Min(0)
  targetAmount?: number;

  @IsOptional()
  @IsString()
  targetCreditTitle?: string;
}

export class RunSimulationDto {
  @IsInt()
  @Min(6)
  @Max(120)
  horizonMonths!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  pathsCount?: number;

  @IsOptional()
  @IsInt()
  seed?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IncomeItemDto)
  incomes!: IncomeItemDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SavingsItemDto)
  savings?: SavingsItemDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ObligatoryPaymentDto)
  obligatoryPayments?: ObligatoryPaymentDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseItemDto)
  purchases?: PurchaseItemDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreditItemDto)
  credits?: CreditItemDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => GoalItemDto)
  goal?: GoalItemDto;
}
