import type { ResultNodeData } from "#lib/types/graph.ts";
import type { RunSimulationResponse } from "#lib/types/simulation.types.ts";

export function mapSimulationResponseToResultNodeData(
  response: RunSimulationResponse,
): ResultNodeData {
  const p50 = response.cashflow.finalCapital.p50;
  const p10 = response.cashflow.finalCapital.p10;
  const p90 = response.cashflow.finalCapital.p90;

  let goalCloseLabel = "Цель не задана";
  if (response.goalEvaluation) {
    const probPct = Math.round(
      (response.goalEvaluation.successProbability ?? 0) * 100,
    );
    const target = response.goalEvaluation.targetAmount;
    const firstReachedStep = response.cashflow.byStep.find(
      (pt) => pt.step > 0 && pt.p50 >= target,
    );

    if (firstReachedStep) {
      goalCloseLabel = `${firstReachedStep.step} мес. (вероятность ${probPct}%)`;
    } else if (probPct > 0) {
      goalCloseLabel = `вероятность ${probPct}% за ${response.horizonMonths} мес.`;
    } else {
      goalCloseLabel = `цель недостижима (${probPct}%)`;
    }
  }

  const maxRisk = Math.max(
    response.cashflow.insolvencyProbability,
    response.cashflow.reserveBreachProbability,
  );
  const riskPct = Math.round(maxRisk * 100);
  const riskIndicatorLabel =
    riskPct === 0
      ? "0% (низкий риск)"
      : riskPct < 20
        ? `${riskPct}% (умеренный риск)`
        : `${riskPct}% (высокий риск)`;

  return {
    title: "Результат",
    kind: "result",
    hasResult: true,
    finalBalanceP50: p50,
    finalBalanceP10: p10,
    finalBalanceP90: p90,
    goalCloseLabel,
    riskIndicatorLabel,
  };
}
