"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Play,
  Radio,
  Star,
  X,
  ExternalLink,
} from "lucide-react";
import { Collection, Loading, ErrorState } from "./cards";
import { Player } from "./player";
import { useLibrary } from "@/lib/store";
import { getJson } from "@/lib/client";
import { rankSources } from "@/lib/ranking";
import {
  progressKey,
  titleKey,
  type Episode,
  type Source,
  type Title,
} from "@/lib/types";
interface Detail {
  title: Title;
  cast: {
    id: number;
    name: string;
    character: string;
    profile: string | null;
  }[];
  similar: Title[];
  trailers: { id: string; key: string; name: string }[];
  seasons: { season_number: number; name: string; episode_count: number }[];
  availability: Record<
    string,
    {
      link: string;
      flatrate?: { provider_id: number; provider_name: string }[];
      rent?: { provider_id: number; provider_name: string }[];
      buy?: { provider_id: number; provider_name: string }[];
    }
  >;
}
export function TitleDetails({
  id,
  type,
}: {
  id: number;
  type: "movie" | "tv";
}) {
  const [data, setData] = useState<Detail | null>(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    [season, setSeason] = useState(1),
    [episode, setEpisode] = useState(1),
    [episodes, setEpisodes] = useState<Episode[]>([]),
    [episodeError, setEpisodeError] = useState(""),
    [episodeLoading, setEpisodeLoading] = useState(false),
    [seasonRetry, setSeasonRetry] = useState(0),
    [sources, setSources] = useState<Source[]>([]),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [searched, setSearched] = useState(false),
    [failures, setFailures] = useState<string[]>([]),
    [panel, setPanel] = useState(false),
    [play, setPlay] = useState(false);
  const { watchlist, toggleWatch, prefs, history, hydrated } = useLibrary();
  const discovery = useRef<AbortController | null>(null);
  const auto = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setSeason(Math.max(1, Number(q.get("season")) || 1));
    setEpisode(Math.max(1, Number(q.get("episode")) || 1));
  }, []);
  useEffect(() => {
    const c = new AbortController();
    setError("");
    getJson<Detail>(
      `/api/metadata?action=details&type=${type}&id=${id}`,
      c.signal,
    )
      .then((d) => {
        setData(d);
        if (
          type === "tv" &&
          d.seasons.length &&
          !d.seasons.some(
            (s) =>
              s.season_number ===
              Number(
                new URLSearchParams(window.location.search).get("season") || 1,
              ),
          )
        )
          setSeason(d.seasons[0].season_number);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      });
    return () => {
      c.abort();
      discovery.current?.abort();
    };
  }, [id, type, retry]);
  useEffect(() => {
    if (type !== "tv" || !data) return;
    const c = new AbortController();
    setEpisodes([]);
    setEpisodeError("");
    setEpisodeLoading(true);
    getJson(
      `/api/metadata?action=season&type=tv&id=${id}&season=${season}`,
      c.signal,
    )
      .then((d) => {
        setEpisodes(d.episodes || []);
        setEpisodeLoading(false);
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          setEpisodeError(e.message);
          setEpisodeLoading(false);
        }
      });
    return () => c.abort();
  }, [season, type, id, data, seasonRetry]);
  const search = useCallback(
    async (startPlayback: boolean) => {
      if (!data) return;
      discovery.current?.abort();
      const c = new AbortController();
      discovery.current = c;
      setPanel(true);
      setBusy(true);
      setSearched(false);
      setSources([]);
      setPlay(false);
      setFailures([]);
      setStatus("Searching available providers…");
      const s = useLibrary.getState();
      const query = {
        title: data.title.title,
        tmdbId: id,
        imdbId: data.title.imdb_id,
        year: data.title.year,
        mediaType: type,
        season: type === "tv" ? season : undefined,
        episode: type === "tv" ? episode : undefined,
      };
      const local = s.disabled.includes("personal") ? [] : s.customSources;
      let remote: Source[] = [];
      try {
        const response = await fetch("/api/sources", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query,
            enabled: s.providerOrder.filter((id) => !s.disabled.includes(id)),
            cleanOnly: s.prefs.cleanOnly,
            language: s.prefs.language,
            quality: s.prefs.quality,
          }),
          signal: c.signal,
        });
        if (!response.ok) {
          const d = await response.json();
          throw new Error(d.error || "Source discovery failed.");
        }
        const reader = response.body?.getReader();
        if (!reader) throw new Error("Streaming response unavailable.");
        const decoder = new TextDecoder();
        let buffer = "",
          finished = false;
        while (true) {
          const { done, value } = await reader.read();
          buffer += decoder.decode(value, { stream: !done });
          let newline;
          while ((newline = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + 1);
            if (!line) continue;
            const event = JSON.parse(line);
            if (event.stage === "searching")
              setStatus(`Searching ${event.provider}…`);
            if (event.stage === "validating")
              setStatus(
                `Checking video compatibility… ${event.completed}/${event.total}`,
              );
            if (event.stage === "ranking")
              setStatus("Finding the best available source…");
            if (event.stage === "done") {
              remote = event.sources || [];
              setFailures(event.failures || []);
              finished = true;
            }
            if (event.stage === "error") throw new Error(event.message);
          }
          if (done) break;
        }
        if (!finished) throw new Error("Discovery ended early. Please retry.");
      } catch (e) {
        if (c.signal.aborted) return;
        setFailures([
          e instanceof Error ? e.message : "Source discovery failed.",
        ]);
      }
      if (c.signal.aborted) return;
      const reliability = Object.fromEntries(
        Object.entries(s.stats).map(([id, stat]) => [
          id,
          (stat.success + 1) / (stat.success + stat.failure + 2),
        ]),
      );
      const ranked = rankSources([...remote, ...local], query, {
        ...s.prefs,
        preferred: s.providerOrder,
        successes: s.successes,
        reliability,
      });
      setSources(ranked);
      setSearched(true);
      setBusy(false);
      setStatus("");
      setPlay(startPlayback && ranked.length > 0);
      setTimeout(
        () =>
          document
            .getElementById("playback")
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
        100,
      );
    },
    [data, id, type, season, episode],
  );
  useEffect(() => {
    if (!data || !hydrated || auto.current) return;
    const should =
      new URLSearchParams(window.location.search).get("watch") === "1";
    if (
      type === "tv" &&
      !episodes.some(
        (e) => e.season_number === season && e.episode_number === episode,
      )
    )
      return;
    if (should) {
      auto.current = true;
      void search(true);
    }
  }, [data, hydrated, episodes, season, episode, type, search]);
  function chooseEpisode(n: number) {
    discovery.current?.abort();
    setBusy(false);
    setEpisode(n);
    setSources([]);
    setPlay(false);
    setPanel(false);
    setSearched(false);
  }
  function nextEpisode() {
    const next = episodes.find((e) => e.episode_number === episode + 1);
    if (next) {
      chooseEpisode(next.episode_number);
      auto.current = false;
      window.history.replaceState(
        null,
        "",
        `?watch=1&season=${season}&episode=${next.episode_number}`,
      );
    } else {
      const nextSeason = data?.seasons.find((s) => s.season_number > season);
      if (nextSeason) {
        setSeason(nextSeason.season_number);
        chooseEpisode(1);
        auto.current = false;
        window.history.replaceState(
          null,
          "",
          `?watch=1&season=${nextSeason.season_number}&episode=1`,
        );
      }
    }
  }
  if (error)
    return <ErrorState message={error} retry={() => setRetry((r) => r + 1)} />;
  if (!data) return <Loading label="Opening the story…" />;
  const t = data.title,
    saved = watchlist.some((x) => titleKey(x) === titleKey(t)),
    availability = data.availability[prefs.country];
  const hasNext =
    type === "tv" &&
    (episodes.some((e) => e.episode_number === episode + 1) ||
      data.seasons.some((s) => s.season_number > season));
  const episodeValid =
    type === "movie" ||
    episodes.some(
      (e) => e.season_number === season && e.episode_number === episode,
    );
  return (
    <>
      <section className="detail-hero">
        <img
          className="hero-art"
          src={t.backdrop || "/art/bunny-backdrop.jpg"}
          alt=""
        />
        <div className="hero-shade" />
        <div className="detail-copy">
          <Link href="/" className="back-link">
            <ArrowLeft size={17} />
            Discover
          </Link>
          <p className="eyebrow">
            {t.media_type === "tv"
              ? "A SERIES TO GET LOST IN"
              : "MAKE A NIGHT OF IT"}
          </p>
          <h1>{t.title}</h1>
          <div className="hero-meta">
            {t.rating && (
              <span className="star">
                <Star size={14} fill="currentColor" />
                {t.rating.toFixed(1)}
              </span>
            )}
            <span>{t.year || "Release date TBA"}</span>
            {t.runtime && <span>{t.runtime} min</span>}
            {t.genres?.map((g) => (
              <span key={g.id}>{g.name}</span>
            ))}
          </div>
          {t.tagline && <p className="tagline">{t.tagline}</p>}
          <p className="hero-description">{t.overview}</p>
          <div className="hero-buttons">
            <button
              className="button primary"
              disabled={busy || !episodeValid}
              onClick={() => void search(true)}
            >
              <Play size={17} fill="currentColor" />
              Watch now
            </button>
            <button className="button glass" onClick={() => toggleWatch(t)}>
              {saved ? <Check size={18} /> : <Bookmark size={18} />}{" "}
              {saved ? "In watchlist" : "Watchlist"}
            </button>
            <button
              className="button glass"
              disabled={busy || !episodeValid}
              onClick={() => void search(false)}
            >
              <Radio size={17} />
              Available sources
            </button>
          </div>
        </div>
      </section>
      <div className="page-wrap detail-body">
        {type === "tv" && (
          <section className="episodes">
            <div className="section-heading">
              <h2>Episodes</h2>
              <select
                aria-label="Season"
                value={season}
                onChange={(e) => {
                  setSeason(Number(e.target.value));
                  chooseEpisode(1);
                }}
              >
                {data.seasons.map((s) => (
                  <option key={s.season_number} value={s.season_number}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            {episodeLoading ? (
              <p role="status">Loading episodes…</p>
            ) : episodeError ? (
              <ErrorState
                message={episodeError}
                retry={() => setSeasonRetry((r) => r + 1)}
              />
            ) : (
              <div className="episode-list">
                {episodes.map((e) => {
                  const p = history[progressKey(t, season, e.episode_number)];
                  return (
                    <button
                      className={`episode ${episode === e.episode_number ? "selected" : ""}`}
                      key={e.id}
                      onClick={() => chooseEpisode(e.episode_number)}
                    >
                      <div className="episode-art">
                        {e.still_path ? (
                          <img
                            src={`https://image.tmdb.org/t/p/w300${e.still_path}`}
                            alt=""
                            loading="lazy"
                          />
                        ) : (
                          <Play size={25} />
                        )}
                        <span>{e.episode_number}</span>
                        {p && <progress value={p.position} max={p.duration} />}
                      </div>
                      <div>
                        <h3>{e.name}</h3>
                        <p>
                          {e.overview || "No episode description available."}
                        </p>
                        <small>
                          {e.runtime
                            ? `${e.runtime} min`
                            : "Runtime unavailable"}
                          {episode === e.episode_number ? " · Selected" : ""}
                        </small>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
        {panel && (
          <section
            className="playback-panel"
            id="playback"
            aria-label="Playback"
          >
            <div className="section-heading">
              <h2>
                {type === "tv"
                  ? `Season ${season} · Episode ${episode}`
                  : "Your screening room"}
              </h2>
              <button
                className="icon-button"
                aria-label="Close playback"
                onClick={() => {
                  discovery.current?.abort();
                  setBusy(false);
                  setPlay(false);
                  setPanel(false);
                }}
              >
                <X size={19} />
              </button>
            </div>
            {busy && (
              <div className="discovery-status" role="status">
                <span className="spinner" />
                <p>{status}</p>
                <button
                  className="button ghost"
                  onClick={() => {
                    discovery.current?.abort();
                    setBusy(false);
                    setStatus("Search canceled.");
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
            {!busy && status && <p>{status}</p>}
            {play && sources.length > 0 ? (
              <Player
                key={`${id}:${season}:${episode}`}
                sources={sources}
                title={t}
                season={type === "tv" ? season : undefined}
                episode={type === "tv" ? episode : undefined}
                onNext={hasNext ? nextEpisode : undefined}
              />
            ) : (
              !busy &&
              sources.length > 0 && (
                <div className="source-list">
                  {sources.map((s, i) => (
                    <button
                      className="source-option"
                      key={s.id}
                      onClick={() => {
                        setSources([
                          s,
                          ...sources.filter((x) => x.id !== s.id),
                        ]);
                        setPlay(true);
                      }}
                    >
                      <span>
                        <strong>
                          {s.providerName}
                          {i === 0 ? " · Recommended" : ""}
                        </strong>
                        <small>
                          {s.format.toUpperCase()} ·{" "}
                          {s.resolution
                            ? s.resolution >= 2160
                              ? `4K (${s.resolution}p) advertised`
                              : `${s.resolution}p advertised`
                            : "Quality not verified"}{" "}
                          ·{" "}
                          {s.language === "und"
                            ? "Language unspecified"
                            : s.language}
                          {s.subtitles ? " · Subtitles" : ""} ·{" "}
                          {s.adFree ? "Ad-free" : "May contain ads"} ·{" "}
                          {s.validation === "reachable"
                            ? "Endpoint reachable"
                            : "Browser validation required"}{" "}
                          ·{" "}
                          {s.airplay === "candidate"
                            ? "AirPlay candidate"
                            : "AirPlay unverified"}
                        </small>
                      </span>
                      <Play size={19} />
                    </button>
                  ))}
                </div>
              )
            )}
            {searched && !busy && !sources.length && (
              <div className="empty-state compact">
                <Radio size={30} />
                <h2>No compatible source found</h2>
                <p>
                  This title is in the movie catalog, but your enabled providers
                  have no authorized direct stream for it. Add a permitted
                  source or check official availability below.
                </p>
                <Link
                  href={`/settings/providers?type=${type}&id=${id}&title=${encodeURIComponent(t.title)}&year=${t.year}${type === "tv" ? `&season=${season}&episode=${episode}` : ""}`}
                  className="button secondary"
                >
                  Add a personal source
                </Link>
                <button
                  className="button ghost"
                  onClick={() => void search(true)}
                >
                  Search again
                </button>
              </div>
            )}
            {failures.length > 0 && (
              <details className="diagnostics">
                <summary>Provider diagnostics ({failures.length})</summary>
                {failures.map((f, i) => (
                  <p key={i}>{f}</p>
                ))}
              </details>
            )}
          </section>
        )}
        {data.cast.length > 0 && (
          <section className="collection">
            <div className="section-heading">
              <h2>The people behind the story</h2>
            </div>
            <div className="cast-row">
              {data.cast.map((c) => (
                <div className="cast" key={c.id}>
                  {c.profile ? (
                    <img src={c.profile} alt={c.name} loading="lazy" />
                  ) : (
                    <div className="cast-placeholder">{c.name.slice(0, 1)}</div>
                  )}
                  <h3>{c.name}</h3>
                  <p>{c.character}</p>
                </div>
              ))}
            </div>
          </section>
        )}
        {data.trailers.length > 0 && (
          <section className="trailer-links">
            <h2>A first look</h2>
            {data.trailers.map((v) => (
              <a
                className="button glass"
                href={`https://www.youtube.com/watch?v=${v.key}`}
                target="_blank"
                rel="noopener noreferrer"
                key={v.id}
              >
                <Play size={16} />
                {v.name}
                <ExternalLink size={13} />
              </a>
            ))}
          </section>
        )}
        <section className="availability">
          <h2>Other ways to watch</h2>
          <p>
            Availability in {prefs.country}, powered by JustWatch. Services may
            require a subscription or purchase and use their own player.
          </p>
          {availability ? (
            <>
              <div className="filter-chips">
                {[
                  ...(availability.flatrate || []),
                  ...(availability.rent || []),
                  ...(availability.buy || []),
                ]
                  .filter(
                    (p, i, all) =>
                      all.findIndex((x) => x.provider_id === p.provider_id) ===
                      i,
                  )
                  .map((p) => (
                    <span key={p.provider_id}>{p.provider_name}</span>
                  ))}
              </div>
              <a
                className="text-link"
                href={`https://www.themoviedb.org/${type}/${id}/watch?locale=${prefs.country}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View official watch options <ExternalLink size={14} />
              </a>
            </>
          ) : (
            <p className="fine">
              No service availability returned for this region.
            </p>
          )}
        </section>
        <Collection name="More like this" titles={data.similar} />
      </div>
    </>
  );
}
