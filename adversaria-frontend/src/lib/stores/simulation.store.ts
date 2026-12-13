import { writable } from "svelte/store";
import type { RunSimulationResponse } from "#lib/types/simulation.types.ts";

export interface SimulationState {
  horizonMonths: number;
  isLoading: boolean;
  error: string | null;
  result: RunSimulationResponse | null;
}

export const simulationStore = writable<SimulationState>({
  horizonMonths: 12,
  isLoading: false,
  error: null,
  result: null,
});

export function setHorizonMonths(months: number): void {
  simulationStore.update((s) => ({ ...s, horizonMonths: months }));
}
