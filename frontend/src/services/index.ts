import { thermalBankApi } from "@/services/apiClient";
import { mockApi } from "@/services/mock/mockApi";

/**
 * Switches between the contract-typed mock service and the real backend API
 * via `VITE_USE_MOCK`. Defaults to mock mode until the backend is running.
 */
export const isMockMode = import.meta.env.VITE_USE_MOCK !== "false";

export const api: typeof thermalBankApi = isMockMode ? mockApi : thermalBankApi;
