import { useCallback, useEffect, useState } from "react";
import { ApiClientError } from "../apiClient";
import { ApiNetworkError, ApiTimeoutError } from "./index";

export type QueryStatus = "loading" | "empty" | "unavailable" | "error" | "success";

export interface QueryState<T> {
  data: T | null;
  status: QueryStatus;
  error: string | null;
  retry: () => void;
}

export function useApiQuery<T>(
  fetcher: () => Promise<T>,
  isEmpty?: (data: T) => boolean,
): QueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<QueryStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const retry = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError(null);

    fetcher()
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setStatus(isEmpty && isEmpty(res) ? "empty" : "success");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && (err.status === 501 || err.payload.error_code === "NOT_IMPLEMENTED")) {
          setStatus("unavailable");
          setError(err.payload.message);
        } else if (err instanceof ApiNetworkError || err instanceof ApiTimeoutError) {
          setStatus("unavailable");
          setError(err.message);
        } else {
          setStatus("error");
          setError(err instanceof Error ? err.message : "Unexpected API error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fetcher, isEmpty, tick]);

  return { data, status, error, retry };
}
