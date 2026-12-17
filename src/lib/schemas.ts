import { z } from "zod";
import { publicMediaUrl } from "./urls";
const url = z
  .string()
  .max(4096)
  .refine((v) => {
    try {
      publicMediaUrl(v);
      return true;
    } catch {
      return false;
    }
  }, "A public HTTPS media URL is required.");
export const querySchema = z
  .object({
    title: z.string().min(1).max(250),
    tmdbId: z.number().int().positive().optional(),
    imdbId: z
      .string()
      .regex(/^tt\d+$/)
      .optional(),
    year: z.number().int().min(1870).max(2200).optional(),
    mediaType: z.enum(["movie", "tv"]),
    season: z.number().int().min(1).max(1000).optional(),
    episode: z.number().int().min(1).max(10000).optional(),
  })
  .refine(
    (q) => q.mediaType !== "tv" || (!!q.season && !!q.episode),
    "Select a season and episode.",
  );
export const catalogEntrySchema = z
  .object({
    id: z.string().min(1).max(100),
    title: z.string().min(1).max(250),
    tmdbId: z.number().int().positive().optional(),
    imdbId: z
      .string()
      .regex(/^tt\d+$/)
      .optional(),
    year: z.number().int().min(1870).max(2200),
    mediaType: z.enum(["movie", "tv"]),
    season: z.number().int().positive().optional(),
    episode: z.number().int().positive().optional(),
    url,
    format: z.enum(["hls", "mp4"]),
    language: z.string().max(20).default("und"),
    subtitles: z.boolean().default(false),
    adFree: z.boolean(),
    version: z.string().min(1).max(100),
    expiresAt: z.iso.datetime().optional(),
  })
  .refine(
    (q) => q.mediaType !== "tv" || (!!q.season && !!q.episode),
    "TV sources need season and episode.",
  );
