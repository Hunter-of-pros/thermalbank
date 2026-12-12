import * as React from "react";
import type { ApiLoadingState } from "@/types";

export function useApi<T>(
  fetcher: () => Promise<T>,
  deps: React.DependencyList = [],
): ApiLoadingState<T> & { refetch: () => void } {
  const [state, setState] = React.useState<ApiLoadingState<T>>({
    data: null,
    isLoading: true,
    error: null,
  });
  const [tick, setTick] = React.useState(0);

  const refetch = React.useCallback(() => setTick((t) => t + 1), []);

  React.useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    fetcher()
      .then((data) => {
        if (active) setState({ data, isLoading: false, error: null });
      })
      .catch((err: unknown) => {
        if (active) {
          const message = err instanceof Error ? err.message : "Failed to load data";
          setState({ data: null, isLoading: false, error: message });
        }
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { ...state, refetch };
}
