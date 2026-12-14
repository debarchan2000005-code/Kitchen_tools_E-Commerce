import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../../../lib/adminData";

export interface Query<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useAnalyticsData<T>(fetcher: (() => Promise<T>) | null): Query<T> {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string | null }>({
    data: null,
    loading: fetcher !== null,
    error: null,
  });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!fetcher) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetcher()
      .then((data) => {
        if (live) setState({ data, loading: false, error: null });
      })
      .catch((e) => {
        if (live) setState({ data: null, loading: false, error: errorMessage(e, "Failed to load analytics.") });
      });
    return () => {
      live = false;
    };
  }, [fetcher, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}
