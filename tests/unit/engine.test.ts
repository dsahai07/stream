import { describe, it, expect, vi } from "vitest";
import {
  discover,
  pool,
  type DiscoveryEvent,
} from "../../src/lib/server/engine";
import { BUNNY_SOURCES } from "../../src/lib/samples";
import type { Provider } from "../../src/lib/types";
const q = {
  title: "Big Buck Bunny",
  tmdbId: 10378,
  mediaType: "movie" as const,
  year: 2008,
};
const provider = (id: string): Provider => ({
  id,
  name: id,
  baseUrl: "https://example.com",
  mediaTypes: ["movie"],
  searchCapabilities: ["TMDB"],
  status: "available",
  description: "Test fixture",
  search: async () => [{ ...BUNNY_SOURCES[0], id, providerId: id }],
  resolve: async (s) => ({ ...s, validation: "reachable" }),
  compatibility: () => "candidate",
  healthCheck: async () => ({ ok: true, message: "test" }),
});
describe("discovery lifecycle", () => {
  it("enforces concurrency and preserves task result order", async () => {
    let active = 0,
      peak = 0;
    const result = await pool([1, 2, 3, 4, 5, 6], 3, async (i) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 3));
      active--;
      return i * 2;
    });
    expect(peak).toBe(3);
    expect(result).toEqual([2, 4, 6, 8, 10, 12]);
  });
  it("continues when a provider search fails and reports only actual stages", async () => {
    const bad = {
      ...provider("bad"),
      search: vi.fn().mockRejectedValue(new Error("offline")),
    };
    const events: DiscoveryEvent[] = [];
    const result = await discover(
      q,
      [bad, provider("ok")],
      {},
      new AbortController().signal,
      (e) => events.push(e),
    );
    expect(result.map((s) => s.id)).toEqual(["ok"]);
    expect(events.at(-1)?.failures).toHaveLength(1);
    expect(events.map((e) => e.stage)).toContain("validating");
    expect(events.at(-1)?.stage).toBe("done");
  });
  it("excludes endpoints that fail validation and returns a useful failure", async () => {
    const p = {
      ...provider("broken"),
      resolve: vi
        .fn()
        .mockImplementation(async (s) => ({
          ...s,
          validation: "failed",
          validationMessage: "HTTP 403",
        })),
    };
    const events: DiscoveryEvent[] = [];
    expect(
      await discover(q, [p], {}, new AbortController().signal, (e) =>
        events.push(e),
      ),
    ).toEqual([]);
    expect(events.at(-1)?.failures?.[0]).toContain("403");
  });
  it("cancels before starting provider work", async () => {
    const c = new AbortController();
    c.abort();
    const p = provider("unused");
    p.search = vi.fn();
    await expect(discover(q, [p], {}, c.signal, () => {})).rejects.toThrow();
    expect(p.search).not.toHaveBeenCalled();
  });
  it("cancels even if a provider ignores its signal", async () => {
    const c = new AbortController();
    const p = {
      ...provider("hung"),
      search: () => new Promise<never>(() => {}),
    };
    const work = discover(q, [p], {}, c.signal, () => {});
    c.abort();
    await expect(work).rejects.toThrow();
  });
  it("uses adapter compatibility and isolates resolve exceptions", async () => {
    const unsupported = {
      ...provider("unsupported"),
      compatibility: () => "unsupported" as const,
    };
    const broken = {
      ...provider("broken"),
      resolve: vi.fn().mockRejectedValue(new Error("offline")),
    };
    const result = await discover(
      q,
      [unsupported, broken, provider("ok")],
      {},
      new AbortController().signal,
      () => {},
    );
    expect(result.map((s) => s.id)).toEqual(["ok"]);
  });
});
