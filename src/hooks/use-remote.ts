import { useCallback, useEffect, useState } from "react";
import { useOnline } from "@/stores/online";

const TTL = 10 * 60 * 1000;
const cache = new Map<string, { at: number; data: unknown }>();

function cached<T>(key: string): T | undefined {
  const hit = cache.get(key);
  return hit && Date.now() - hit.at < TTL ? (hit.data as T) : undefined;
}

interface Result<T> {
  key: string;
  data?: T;
  /** Stays during the next attempt, so that the screen does not blink. */
  error?: string;
  /** The attempt that ended like this. */
  run?: string;
}

/** `fetch` only says "Failed to fetch", in English, when there is no answer. */
function describe(error: unknown) {
  if (error instanceof TypeError && /fetch|load failed|network/i.test(error.message)) {
    return "O servidor não respondeu. Confira a internet e tente de novo.";
  }
  return error instanceof Error ? error.message : String(error);
}

/** Fetches by key, cancelling stale requests and retrying when back online. */
export function useRemote<T>(key: string, fetcher: (signal: AbortSignal) => Promise<T>) {
  const online = useOnline((s) => s.online);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key });
  const run = `${attempt}|${online}|${key}`;

  useEffect(() => {
    const hit = cached<T>(key);
    if (hit !== undefined) {
      setResult({ key, data: hit, run });
      return;
    }
    if (!online) return;
    const controller = new AbortController();
    fetcher(controller.signal).then(
      (data) => {
        cache.set(key, { at: Date.now(), data });
        if (!controller.signal.aborted) setResult({ key, data, run });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setResult({ key, error: describe(error), run });
      },
    );
    return () => controller.abort();
    // `key` identifies what `fetcher` does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, online, attempt]);

  const current = result.key === key;
  // What is remembered shows at once, without waiting for the effect.
  const data = (current ? result.data : undefined) ?? cached<T>(key);
  const error = data === undefined ? result.error : undefined;
  return {
    data,
    error,
    /** Trying again after the error. */
    retrying: error !== undefined && online && result.run !== run,
    retry: useCallback(() => setAttempt((n) => n + 1), []),
  };
}
