import { BUNNY } from "@/lib/samples";
import { tmdb, normalize, MetadataError } from "@/lib/server/tmdb";
import { jsonError, rateLimited } from "@/lib/server/http";
export async function GET(req: Request) {
  if (rateLimited(req, "metadata", 100))
    return jsonError("Too many requests. Please wait a minute.", 429);
  const p = new URL(req.url).searchParams;
  const action = p.get("action") || "home";
  const type = p.get("type") === "tv" ? "tv" : "movie";
  const id = Number(p.get("id"));
  const season = Number(p.get("season"));
  const configured = !!process.env.TMDB_READ_ACCESS_TOKEN;
  try {
    if (action === "home") {
      if (!configured)
        return Response.json({
          configured: false,
          collections: [
            { name: "The open cinema collection", titles: [BUNNY] },
          ],
        });
      const routes = [
        ["Trending Today", "trending/all/day"],
        ["Popular Movies", "movie/popular"],
        ["Recently Released", "movie/now_playing"],
        ["Popular TV Shows", "tv/popular"],
        ["Top Rated", "movie/top_rated"],
      ];
      const outcomes = await Promise.allSettled(
        routes.map(async ([name, path]) => {
          const data = await tmdb(path, {}, req.signal);
          return {
            name,
            titles: data.results
              .filter((t: { media_type?: string }) => t.media_type !== "person")
              .map((t: Record<string, any>) =>
                normalize(
                  t,
                  path.startsWith("tv/")
                    ? "tv"
                    : path.startsWith("movie/")
                      ? "movie"
                      : undefined,
                ),
              ),
          };
        }),
      );
      const collections = outcomes.flatMap((o) =>
        o.status === "fulfilled" ? [o.value] : [],
      );
      if (!collections.length)
        throw new MetadataError(
          "Could not load TMDB. Check your token and connection.",
        );
      return Response.json({
        configured,
        collections,
        partial: outcomes.some((o) => o.status === "rejected"),
      });
    }
    if (action === "search") {
      const query = (p.get("q") || "").trim().slice(0, 200);
      const page = Math.max(1, Math.min(100, Number(p.get("page")) || 1));
      if (!configured) {
        const match =
          (!query || BUNNY.title.toLowerCase().includes(query.toLowerCase())) &&
          p.get("type") !== "tv" &&
          (!p.get("year") || Number(p.get("year")) === BUNNY.year) &&
          (!p.get("genre") ||
            BUNNY.genre_ids?.includes(Number(p.get("genre")))) &&
          (!p.get("language") || p.get("language") === BUNNY.original_language);
        return Response.json({
          configured,
          results: match ? [BUNNY] : [],
          total_pages: 1,
        });
      }
      const selectedType = p.get("type");
      const filterYear = p.get("year");
      const genre = p.get("genre");
      const language = p.get("language");
      const params: Record<string, string> = {
        page: String(page),
        include_adult: "false",
      };
      if (query) params.query = query;
      else {
        if (filterYear && /^\d{4}$/.test(filterYear))
          params[
            type === "tv" ? "first_air_date_year" : "primary_release_year"
          ] = filterYear;
        if (genre && /^\d+$/.test(genre)) params.with_genres = genre;
        if (language && /^[a-z]{2}$/.test(language))
          params.with_original_language = language;
        params.sort_by = "popularity.desc";
      }
      const data = await tmdb(
        query
          ? `search/${selectedType === "movie" || selectedType === "tv" ? selectedType : "multi"}`
          : `discover/${type}`,
        params,
        req.signal,
      );
      const results = data.results
        .filter((t: { media_type?: string }) => t.media_type !== "person")
        .map((t: Record<string, any>) =>
          normalize(
            t,
            selectedType === "movie" || selectedType === "tv" || !query
              ? type
              : undefined,
          ),
        )
        .filter(
          (t: ReturnType<typeof normalize>) =>
            (!filterYear || t.year === Number(filterYear)) &&
            (!genre || t.genre_ids?.includes(Number(genre))) &&
            (!language || t.original_language === language),
        );
      return Response.json({
        configured,
        results,
        total_pages: Math.min(100, data.total_pages),
        page,
      });
    }
    if (!Number.isInteger(id) || id < 1) return jsonError("Invalid title ID.");
    if (action === "details") {
      if (!configured && type === "movie" && id === BUNNY.id)
        return Response.json({
          title: BUNNY,
          cast: [],
          similar: [],
          trailers: [],
          seasons: [],
          availability: {},
          sample: true,
        });
      const d = await tmdb(
        `${type}/${id}`,
        {
          append_to_response:
            "credits,similar,videos,external_ids,watch/providers",
        },
        req.signal,
      );
      return Response.json({
        title: normalize(d, type),
        cast: (d.credits?.cast || [])
          .slice(0, 12)
          .map((c: Record<string, any>) => ({
            id: c.id,
            name: c.name,
            character: c.character,
            profile: c.profile_path
              ? `https://image.tmdb.org/t/p/w185${c.profile_path}`
              : null,
          })),
        similar: (d.similar?.results || [])
          .slice(0, 12)
          .map((t: Record<string, any>) => normalize(t, type)),
        trailers: (d.videos?.results || [])
          .filter(
            (v: Record<string, any>) =>
              v.site === "YouTube" &&
              v.type === "Trailer" &&
              /^[\w-]+$/.test(v.key),
          )
          .slice(0, 3),
        seasons: (d.seasons || []).filter(
          (s: { season_number: number }) => s.season_number > 0,
        ),
        availability: d["watch/providers"]?.results || {},
      });
    }
    if (
      action === "season" &&
      type === "tv" &&
      Number.isInteger(season) &&
      season >= 1 &&
      season <= 1000
    )
      return Response.json(
        await tmdb(`tv/${id}/season/${season}`, {}, req.signal),
      );
    if (action === "recommendations") {
      const d = await tmdb(`${type}/${id}/recommendations`, {}, req.signal);
      return Response.json({
        results: d.results.map((t: Record<string, any>) => normalize(t, type)),
      });
    }
    return jsonError("Unknown metadata operation.");
  } catch (e) {
    return jsonError(
      e instanceof MetadataError
        ? e.message
        : "Metadata request failed. Please retry.",
      e instanceof MetadataError ? e.status : 502,
    );
  }
}
