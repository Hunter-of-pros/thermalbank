/**
 * Local browser-only UI preferences helper (pure TypeScript, no React hooks).
 * Stored under localStorage key `thermalbank.ui_preferences.v1` with safe
 * in-memory fallback when browser storage is unavailable.
 */

export const UI_PREFERENCES_STORAGE_KEY = "thermalbank.ui_preferences.v1";
const UI_PREFERENCES_EVENT = "thermalbank:ui-preferences-changed";

export interface UiPreferences {
  sidebarCollapsedByDefault: boolean;
  showRejectedHeatByDefault: boolean;
}

export const DEFAULT_UI_PREFERENCES: Readonly<UiPreferences> = {
  sidebarCollapsedByDefault: false,
  showRejectedHeatByDefault: true,
};

let memoryPreferences: UiPreferences = { ...DEFAULT_UI_PREFERENCES };

function sanitizePreferences(raw: unknown): UiPreferences {
  if (typeof raw !== "object" || raw === null) {
    return { ...DEFAULT_UI_PREFERENCES };
  }
  const record = raw as Record<string, unknown>;
  return {
    sidebarCollapsedByDefault:
      typeof record.sidebarCollapsedByDefault === "boolean"
        ? record.sidebarCollapsedByDefault
        : DEFAULT_UI_PREFERENCES.sidebarCollapsedByDefault,
    showRejectedHeatByDefault:
      typeof record.showRejectedHeatByDefault === "boolean"
        ? record.showRejectedHeatByDefault
        : DEFAULT_UI_PREFERENCES.showRejectedHeatByDefault,
  };
}

export function loadUiPreferences(): UiPreferences {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return { ...memoryPreferences };
    }
    const raw = window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return { ...memoryPreferences };
    }
    const parsed: unknown = JSON.parse(raw);
    const valid = sanitizePreferences(parsed);
    memoryPreferences = valid;
    return { ...valid };
  } catch {
    return { ...memoryPreferences };
  }
}

function broadcastPreferences(next: UiPreferences): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<UiPreferences>(UI_PREFERENCES_EVENT, { detail: { ...next } }),
  );
}

export function saveUiPreferences(partial: Partial<UiPreferences>): UiPreferences {
  const current = loadUiPreferences();
  const next = sanitizePreferences({ ...current, ...partial });
  memoryPreferences = next;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Keep updated in-memory fallback when localStorage writes are blocked.
  }
  broadcastPreferences(next);
  return { ...next };
}

export function resetUiPreferences(): UiPreferences {
  const defaults: UiPreferences = { ...DEFAULT_UI_PREFERENCES };
  memoryPreferences = defaults;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(UI_PREFERENCES_STORAGE_KEY);
    }
  } catch {
    // Ignore storage removal errors in restricted environments.
  }
  broadcastPreferences(defaults);
  return { ...defaults };
}

export function subscribeUiPreferences(
  listener: (prefs: UiPreferences) => void,
): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleCustom = (event: Event) => {
    const custom = event as CustomEvent<UiPreferences>;
    listener(sanitizePreferences(custom.detail));
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === UI_PREFERENCES_STORAGE_KEY) {
      listener(loadUiPreferences());
    }
  };

  window.addEventListener(UI_PREFERENCES_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener(UI_PREFERENCES_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}
