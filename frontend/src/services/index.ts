import { thermalBankApi } from "@/services/apiClient";
import { mockApi } from "@/services/mock/mockApi";

/**
 * Switches between the real backend API (`thermalBankApi`) and the contract-typed
 * mock service (`mockApi`) via `VITE_USE_MOCK`.
 * Defaults to the real backend API (`false`) so production builds never silently
 * serve mock data; set `VITE_USE_MOCK=true` explicitly for local mock testing.
 */
export const isMockMode = import.meta.env.VITE_USE_MOCK === "true";

export const api: typeof thermalBankApi = isMockMode ? mockApi : thermalBankApi;
