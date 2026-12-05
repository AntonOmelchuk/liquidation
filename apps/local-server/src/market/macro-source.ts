import { MACRO_RETRY_MS, PROVIDER_TIMEOUT_MS } from "./constants.ts";
import type { MacroSourceSnapshot } from "./types.ts";

export async function fetchMacroSource(
  request: typeof fetch,
  url: URL,
  accept: string,
) {
  const response = await request(url, {
    headers: { Accept: accept },
    redirect: "error",
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error("Macro data source unavailable.");
  return response;
}

export function cacheMacroSource<Value>(
  read: (timestamp: number) => Promise<Value>,
  now: () => number,
  interval: number,
) {
  let snapshot: MacroSourceSnapshot<Value> | null = null;
  let pending: Promise<MacroSourceSnapshot<Value> | null> | undefined;
  let refreshAt = 0;
  return async (timestamp: number) => {
    if (pending) return pending;
    if (timestamp < refreshAt) return snapshot;
    pending = read(timestamp)
      .then((value) => {
        const observedAt = now();
        refreshAt = observedAt + interval;
        snapshot = {
          value,
          observedAt: new Date(observedAt).toISOString(),
          stale: false,
        };
        return snapshot;
      })
      .catch(() => {
        refreshAt = now() + MACRO_RETRY_MS;
        if (snapshot) snapshot = { ...snapshot, stale: true };
        return snapshot;
      })
      .finally(() => {
        pending = undefined;
      });
    return pending;
  };
}
