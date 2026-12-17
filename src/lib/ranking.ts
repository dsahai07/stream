import type { Query, Source } from "./types";
export function matches(s: Source, q: Query) {
  if (s.mediaType !== q.mediaType) return false;
  if (
    q.mediaType === "tv" &&
    (!q.season ||
      !q.episode ||
      s.season !== q.season ||
      s.episode !== q.episode)
  )
    return false;
  if (q.tmdbId && s.tmdbId) return q.tmdbId === s.tmdbId;
  if (q.imdbId && s.imdbId) return q.imdbId === s.imdbId;
  return (
    !!q.year &&
    q.year === s.year &&
    q.title.trim().toLocaleLowerCase() === s.title.trim().toLocaleLowerCase()
  );
}
export interface RankOptions {
  cleanOnly?: boolean;
  language?: string;
  subtitles?: boolean;
  quality?: number;
  preferred?: string[];
  successes?: Record<string, number>;
  reliability?: Record<string, number>;
}
export function rankSources(
  sources: Source[],
  query: Query,
  o: RankOptions = {},
): Source[] {
  const vector = (s: Source) => [
    s.airplay === "candidate" ? 1 : 0,
    s.validation === "reachable" ? 1 : 0,
    s.adFree ? 1 : 0,
    Math.min(s.resolution || 0, o.quality || 4320),
    o.reliability?.[s.providerId] ?? s.reliability,
    -(s.latencyMs ?? 10000),
    s.language === o.language ? 1 : 0,
    o.subtitles && s.subtitles ? 1 : 0,
    o.successes?.[s.id] || 0,
    -(o.preferred?.indexOf(s.providerId) === -1
      ? 999
      : (o.preferred?.indexOf(s.providerId) ?? 999)),
  ];
  return sources
    .filter(
      (s) =>
        matches(s, query) &&
        s.validation !== "failed" &&
        s.airplay !== "unsupported" &&
        (!o.cleanOnly || s.adFree) &&
        (!s.expiresAt || Date.parse(s.expiresAt) > Date.now()),
    )
    .sort((a, b) => {
      const av = vector(a),
        bv = vector(b);
      for (let i = 0; i < av.length; i++)
        if (av[i] !== bv[i]) return bv[i] - av[i];
      return a.id.localeCompare(b.id);
    });
}
