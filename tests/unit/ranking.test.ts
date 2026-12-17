import { describe, it, expect } from "vitest";
import { matches, rankSources } from "../../src/lib/ranking";
import { BUNNY_SOURCES } from "../../src/lib/samples";
import type { Query, Source } from "../../src/lib/types";
const source: Source = { ...BUNNY_SOURCES[0], validation: "reachable" };
const q: Query = {
  title: source.title,
  tmdbId: source.tmdbId,
  year: source.year,
  mediaType: "movie",
};
describe("exact matching and ranking", () => {
  it("never substitutes the sample for an unrelated movie", () => {
    expect(
      rankSources([source], { ...q, tmdbId: 550, title: "Fight Club" }),
    ).toEqual([]);
  });
  it("requires exact season and episode, including when title ID matches", () => {
    const tv: Source = { ...source, mediaType: "tv", season: 1, episode: 2 };
    expect(matches(tv, { ...q, mediaType: "tv", season: 1, episode: 3 })).toBe(
      false,
    );
    expect(matches(tv, { ...q, mediaType: "tv", season: 1, episode: 2 })).toBe(
      true,
    );
    expect(matches(tv, { ...q, mediaType: "tv" })).toBe(false);
  });
  it("uses exact title and year only when identifiers are unavailable", () => {
    const s = { ...source, tmdbId: undefined, imdbId: undefined };
    expect(
      matches(s, { ...q, tmdbId: undefined, title: "  big buck bunny  " }),
    ).toBe(true);
    expect(matches(s, { ...q, tmdbId: undefined, year: 2009 })).toBe(false);
  });
  it("excludes failed, expired, unsupported, and non-clean sources", () => {
    const variants: Source[] = [
      { ...source, id: "failed", validation: "failed" },
      { ...source, id: "expired", expiresAt: "2000-01-01T00:00:00Z" },
      { ...source, id: "ads", adFree: false },
      { ...source, id: "unsupported", airplay: "unsupported" },
    ];
    expect(rankSources(variants, q, { cleanOnly: true })).toEqual([]);
    expect(
      rankSources(variants, q, { cleanOnly: false }).map((s) => s.id),
    ).toEqual(["ads"]);
  });
  it("prioritizes AirPlay and validation before quality, and preserves unknown quality", () => {
    const unknown: Source = {
      ...source,
      id: "unknown",
      airplay: "unknown",
      resolution: 2160,
    };
    const reachable: Source = { ...source, id: "reachable", resolution: 720 };
    const pending: Source = {
      ...source,
      id: "pending",
      resolution: 2160,
      validation: "unverified",
    };
    expect(
      rankSources([unknown, pending, reachable], q).map((s) => s.id),
    ).toEqual(["reachable", "pending", "unknown"]);
    expect(source.resolution).toBeUndefined();
  });
  it("uses preferences and successful playback to break appropriate ties", () => {
    const a = { ...source, id: "a", providerId: "a" },
      b = { ...source, id: "b", providerId: "b" };
    expect(rankSources([a, b], q, { preferred: ["b", "a"] })[0].id).toBe("b");
    expect(
      rankSources([a, b], q, { successes: { a: 3 }, preferred: ["b", "a"] })[0]
        .id,
    ).toBe("a");
  });
});
