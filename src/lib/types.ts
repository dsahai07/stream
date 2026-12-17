export type MediaType = "movie" | "tv";
export interface Title {
  id: number;
  media_type: MediaType;
  title: string;
  overview: string;
  year: number;
  poster: string | null;
  backdrop: string | null;
  rating?: number;
  runtime?: number;
  genre_ids?: number[];
  original_language?: string;
  genres?: { id: number; name: string }[];
  imdb_id?: string;
  tagline?: string;
}
export interface Query {
  title: string;
  tmdbId?: number;
  imdbId?: string;
  year?: number;
  mediaType: MediaType;
  season?: number;
  episode?: number;
}
export interface Source extends Query {
  id: string;
  providerId: string;
  providerName: string;
  url: string;
  format: "hls" | "mp4";
  resolution?: number;
  language: string;
  subtitles: boolean;
  adFree: boolean;
  airplay: "candidate" | "unknown" | "unsupported";
  expiresAt?: string;
  validation: "pending" | "reachable" | "unverified" | "failed";
  validationMessage?: string;
  latencyMs?: number;
  reliability: number;
  version: string;
}
export interface ProviderInfo {
  id: string;
  name: string;
  baseUrl: string;
  mediaTypes: MediaType[];
  searchCapabilities: string[];
  status: "available" | "unconfigured";
  description: string;
}
export interface Provider extends ProviderInfo {
  search(query: Query, signal: AbortSignal): Promise<Source[]>;
  resolve(source: Source, signal: AbortSignal): Promise<Source>;
  compatibility(source: Source): Source["airplay"];
  healthCheck(signal: AbortSignal): Promise<{ ok: boolean; message: string }>;
}
export interface Episode {
  id: number;
  episode_number: number;
  season_number: number;
  name: string;
  overview: string;
  still_path: string | null;
  runtime: number | null;
}
export interface Progress {
  key: string;
  title: Title;
  position: number;
  duration: number;
  updatedAt: number;
  season?: number;
  episode?: number;
  version: string;
}
export const titleKey = (t: Pick<Title, "id" | "media_type">) =>
  `${t.media_type}:${t.id}`;
export const progressKey = (
  t: Pick<Title, "id" | "media_type">,
  season?: number,
  episode?: number,
) => `${titleKey(t)}${t.media_type === "tv" ? `:${season}:${episode}` : ""}`;
