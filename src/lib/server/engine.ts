import type { Provider, Query, Source } from "../types";
import { rankSources, type RankOptions } from "../ranking";
export async function pool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const i = cursor++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}
export type DiscoveryEvent = {
  stage: string;
  provider?: string;
  completed?: number;
  total?: number;
  sources?: Source[];
  failures?: string[];
};
async function abortable<T>(
  operation: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  signal.throwIfAborted();
  let onAbort: () => void = () => {};
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        onAbort = () => reject(signal.reason);
        signal.addEventListener("abort", onAbort, { once: true });
      }),
    ]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}
export async function discover(
  q: Query,
  providers: Provider[],
  options: RankOptions,
  signal: AbortSignal,
  emit: (e: DiscoveryEvent) => void,
) {
  const failures: string[] = [];
  let completed = 0;
  const groups = await pool(providers, 3, async (p) => {
    signal.throwIfAborted();
    emit({
      stage: "searching",
      provider: p.name,
      completed,
      total: providers.length,
    });
    const timeout = AbortSignal.any([signal, AbortSignal.timeout(9000)]);
    try {
      return {
        provider: p,
        sources: (await abortable(p.search(q, timeout), timeout)).slice(0, 20),
      };
    } catch {
      failures.push(
        `${p.name}: search unavailable or catalog configuration invalid.`,
      );
      return { provider: p, sources: [] };
    } finally {
      completed++;
    }
  });
  const tasks = groups.flatMap((g) =>
    g.sources.map((source) => ({ provider: g.provider, source })),
  );
  completed = 0;
  emit({ stage: "validating", completed, total: tasks.length });
  const sources = await pool(tasks, 3, async ({ provider, source }) => {
    signal.throwIfAborted();
    const timeout = AbortSignal.any([signal, AbortSignal.timeout(8000)]);
    let result: Source;
    try {
      const resolved = await abortable(
        provider.resolve(source, timeout),
        timeout,
      );
      result = { ...resolved, airplay: provider.compatibility(resolved) };
    } catch {
      result = {
        ...source,
        validation: "failed",
        validationMessage: "Source resolution failed or timed out.",
      };
    }
    if (result.validation === "failed")
      failures.push(`${provider.name}: ${result.validationMessage}`);
    emit({ stage: "validating", completed: ++completed, total: tasks.length });
    return result;
  });
  signal.throwIfAborted();
  emit({ stage: "ranking" });
  const ranked = rankSources(sources, q, options);
  emit({ stage: "done", sources: ranked, failures });
  return ranked;
}
