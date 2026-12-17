import type { Title } from "../types";
export class MetadataError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}
export async function tmdb(
  path: string,
  params: Record<string, string> = {},
  signal?: AbortSignal,
) {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token)
    throw new MetadataError(
      "Add TMDB_READ_ACCESS_TOKEN to enable the full movie and TV catalog.",
      503,
    );
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    next: { revalidate: 1800 },
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
      : AbortSignal.timeout(8000),
  });
  if (!res.ok)
    throw new MetadataError(
      res.status === 401
        ? "The TMDB token was rejected. Check the server configuration."
        : res.status === 404
          ? "Title or season not found."
          : "Movie metadata is temporarily unavailable.",
      res.status === 404 ? 404 : 502,
    );
  return res.json();
}
export function normalize(
  t: Record<string, any>,
  type?: "movie" | "tv",
): Title {
  // TMDB's upstream response is normalized at this boundary.
  return {
    id: t.id,
    media_type: type || t.media_type || (t.title ? "movie" : "tv"),
    title: t.title || t.name,
    overview: t.overview || "",
    year: Number((t.release_date || t.first_air_date || "").slice(0, 4)) || 0,
    poster: t.poster_path
      ? `https://image.tmdb.org/t/p/w500${t.poster_path}`
      : null,
    backdrop: t.backdrop_path
      ? `https://image.tmdb.org/t/p/original${t.backdrop_path}`
      : null,
    rating: t.vote_average || undefined,
    runtime: t.runtime || t.episode_run_time?.[0],
    genres: t.genres,
    genre_ids: t.genre_ids || t.genres?.map((g: { id: number }) => g.id),
    imdb_id: t.imdb_id || t.external_ids?.imdb_id || undefined,
    original_language: t.original_language,
    tagline: t.tagline,
  };
}
