export interface FrontendRuntimeConfig {
  isProd: boolean;
  isMockMode: boolean;
  isApiConfigured: boolean;
  apiBaseUrl: string | null;
  resolvedDisplayUrl: string;
  configError: string | null;
}

const LOCAL_DEV_API_BASE_URL = "http://localhost:8000/api/v1";

/**
 * Normalize VITE_API_BASE_URL so both:
 *   https://thermalbank-api.onrender.com
 *   https://thermalbank-api.onrender.com/api/v1
 * resolve cleanly to .../api/v1 without trailing slashes.
 */
export function normalizeApiBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/\/api\/v1$/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}/api/v1`;
}

export function resolveFrontendConfig(
  env: Record<string, string | boolean | undefined> = import.meta.env,
): FrontendRuntimeConfig {
  const isProd = Boolean(env.PROD);
  const rawMock = typeof env.VITE_USE_MOCK === "string" ? env.VITE_USE_MOCK.trim().toLowerCase() : "";
  // Never accidentally serve mock data in production builds.
  const isMockMode = !isProd && rawMock === "true";

  const rawApiUrl =
    typeof env.VITE_API_BASE_URL === "string" ? env.VITE_API_BASE_URL.trim() : "";
  const normalized = normalizeApiBaseUrl(rawApiUrl);

  if (normalized) {
    return {
      isProd,
      isMockMode,
      isApiConfigured: true,
      apiBaseUrl: normalized,
      resolvedDisplayUrl: normalized,
      configError: null,
    };
  }

  if (!isProd) {
    return {
      isProd: false,
      isMockMode,
      isApiConfigured: true,
      apiBaseUrl: LOCAL_DEV_API_BASE_URL,
      resolvedDisplayUrl: LOCAL_DEV_API_BASE_URL,
      configError: null,
    };
  }

  return {
    isProd: true,
    isMockMode: false,
    isApiConfigured: false,
    apiBaseUrl: null,
    resolvedDisplayUrl: "(unconfigured — set VITE_API_BASE_URL)",
    configError:
      "VITE_API_BASE_URL is not configured for this production build. Set VITE_API_BASE_URL to your Render backend URL in Vercel and redeploy.",
  };
}

export const frontendConfig = resolveFrontendConfig();
