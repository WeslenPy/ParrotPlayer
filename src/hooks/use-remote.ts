import { useCallback, useEffect, useState } from "react";
import { useOnline } from "@/stores/online";

const TTL = 10 * 60 * 1000;
const cache = new Map<string, { at: number; data: unknown }>();

interface Result<T> {
  key: string;
  data?: T;
  error?: string;
}

/** Fetches by key, cancelling stale requests and retrying when back online. */
export function useRemote<T>(key: string, fetcher: (signal: AbortSignal) => Promise<T>) {
  const online = useOnline((s) => s.online);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key });

  useEffect(() => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL) {
      setResult({ key, data: hit.data as T });
      return;
    }
    if (!online) return;
    const controller = new AbortController();
    setResult({ key });
    fetcher(controller.signal).then(
      (data) => {
        cache.set(key, { at: Date.now(), data });
        if (!controller.signal.aborted) setResult({ key, data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setResult({ key, error: error instanceof Error ? error.message : String(error) });
      },
    );
    return () => controller.abort();
    // `key` identifies what `fetcher` does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, online, attempt]);

  const current = result.key === key ? result : { key };
  return {
    data: current.data,
    error: current.error,
    retry: useCallback(() => setAttempt((n) => n + 1), []),
  };
}
