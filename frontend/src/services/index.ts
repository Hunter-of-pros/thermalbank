import { frontendConfig } from "@/lib/env";
import { thermalBankApi } from "@/services/apiClient";
import { mockApi } from "@/services/mock/mockApi";

/**
 * Switches between the real backend API (`thermalBankApi`) and the contract-typed
 * mock service (`mockApi`) via `VITE_USE_MOCK`.
 * Disabled unconditionally in production builds (`import.meta.env.PROD`).
 */
export const isMockMode = frontendConfig.isMockMode;

export const api: typeof thermalBankApi = isMockMode ? mockApi : thermalBankApi;
