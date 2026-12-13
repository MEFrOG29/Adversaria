import type {
  RunSimulationDto,
  RunSimulationResponse,
} from "#lib/types/simulation.types.ts";

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

export async function runSimulationRequest(
  dto: RunSimulationDto,
): Promise<RunSimulationResponse> {
  const response = await fetch(`${API_BASE_URL}/simulation/run`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(dto),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      errorText || `Ошибка расчёта симуляции (HTTP ${response.status})`,
    );
  }

  return (await response.json()) as RunSimulationResponse;
}
