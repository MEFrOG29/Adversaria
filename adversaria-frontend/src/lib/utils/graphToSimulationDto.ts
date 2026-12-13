import type { CanvasNode, FinancialNodeData } from "#lib/types/graph.ts";
import type {
  CreditItemDto,
  GoalItemDto,
  IncomeItemDto,
  ObligatoryPaymentDto,
  PurchaseItemDto,
  RunSimulationDto,
  SavingsItemDto,
} from "#lib/types/simulation.types.ts";

export interface BuildDtoResult {
  dto: RunSimulationDto | null;
  error: string | null;
}

function toIsoDate(raw?: string): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  const ruMatch = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(trimmed);
  if (ruMatch) {
    const [, dd, mm, yyyy] = ruMatch;
    return `${yyyy}-${mm}-${dd}`;
  }
  return trimmed;
}

export function buildSimulationDtoFromNodes(
  nodes: readonly CanvasNode[],
  horizonMonths: number,
  options?: { pathsCount?: number; seed?: number },
): BuildDtoResult {
  const incomes: IncomeItemDto[] = [];
  const savings: SavingsItemDto[] = [];
  const obligatoryPayments: ObligatoryPaymentDto[] = [];
  const purchases: PurchaseItemDto[] = [];
  const credits: CreditItemDto[] = [];
  let goal: GoalItemDto | undefined;

  for (const node of nodes) {
    if (node.type === "result") continue;
    const d = node.data as FinancialNodeData;
    const amount = Number(d.amount) || 0;

    switch (d.kind) {
      case "income": {
        const isVarAmount = Boolean(d.isVariableAmount);
        const startDate = toIsoDate(d.startDate);
        const endDate = toIsoDate(d.endDate);
        const minAmt = Number(d.minAmount) || 0;
        const maxAmt = Number(d.maxAmount) || 0;

        incomes.push({
          title: d.title || "Доход",
          kind: d.incomeKind === "variable" ? "variable" : "fixed",
          monthlyAmount: isVarAmount
            ? Math.round((minAmt + maxAmt) / 2)
            : amount,
          isVariableAmount: isVarAmount,
          amountRange: isVarAmount ? { min: minAmt, max: maxAmt } : undefined,
          currency: (d.currency || "RUB").toUpperCase(),
          period:
            d.incomeKind === "variable" && startDate
              ? { startDate, endDate }
              : undefined,
        });
        break;
      }

      case "savings": {
        const isDeposit =
          d.savingsKind === "deposit" ||
          (d.savingsKind === undefined &&
            Boolean(d.termMonths && d.termMonths > 0));

        savings.push({
          title: d.title || "Накопления",
          kind: isDeposit ? "deposit" : "account",
          initialAmount: Math.max(0, amount),
          interestRatePercent: Number(d.interestRatePercent) || 0,
          termMonths: isDeposit
            ? Math.max(1, Number(d.termMonths) || 12)
            : undefined,
        });
        break;
      }

      case "obligatory_payment": {
        const isVar = Boolean(d.isVariableAmount);
        const minAmt = Number(d.minAmount) || 0;
        const maxAmt = Number(d.maxAmount) || 0;
        obligatoryPayments.push({
          title: d.title || "Регулярные выплаты",
          amount: isVar
            ? Math.round((minAmt + maxAmt) / 2)
            : Math.max(0, amount),
          isVariableAmount: isVar,
          amountRange: isVar ? { min: minAmt, max: maxAmt } : undefined,
          frequency: d.frequency ?? "monthly",
        });
        break;
      }

      case "purchase": {
        const date =
          toIsoDate(d.eventDate) ?? new Date().toISOString().slice(0, 10);
        purchases.push({
          title: d.title || "Покупка",
          amount: Math.max(0, amount),
          date,
        });
        break;
      }

      case "credit": {
        const titleLower = (d.title || "").toLowerCase();
        const creditKind =
          d.creditKind === "mortgage" || titleLower.includes("ипотек")
            ? "mortgage"
            : d.creditKind === "car_loan" || titleLower.includes("авто")
              ? "car_loan"
              : "consumer";

        credits.push({
          title: d.title || "Кредит",
          kind: creditKind,
          principal: Math.max(0, amount),
          downPayment: d.downPayment
            ? Math.max(0, Number(d.downPayment))
            : undefined,
          termMonths: Math.max(1, Number(d.termMonths) || 12),
          interestRatePercent: Number(d.interestRatePercent) || 0,
          schedule: d.schedule ?? "annuity",
          startDate: toIsoDate(d.startDate),
        });
        break;
      }

      case "goal": {
        goal = {
          title: d.title || "Цель",
          kind: d.goalKind ?? "capital",
          targetAmount: Math.max(0, amount),
          targetCreditTitle: d.targetCreditTitle,
        };
        break;
      }
    }
  }

  if (incomes.length === 0 && savings.length === 0) {
    return {
      dto: null,
      error: "Добавьте на доску хотя бы узел «Доход» или «Накопления»",
    };
  }

  return {
    dto: {
      horizonMonths,
      pathsCount: options?.pathsCount ?? 500,
      seed: options?.seed ?? 42,
      incomes,
      savings,
      obligatoryPayments,
      purchases,
      credits,
      goal,
    },
    error: null,
  };
}
