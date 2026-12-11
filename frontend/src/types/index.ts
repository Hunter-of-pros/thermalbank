/**
 * Frontend domain types re-exported from the single source of truth.
 * Do NOT define duplicate Factory, HeatSource, SimulationResult, etc. interfaces here.
 */
export * from "../../../shared/types/frontend-types";

export interface ApiLoadingState<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
}
