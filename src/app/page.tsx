"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Airplay,
  ArrowRight,
  Bookmark,
  Check,
  Info,
  Play,
  Star,
  X,
} from "lucide-react";
import { Collection, ErrorState, Loading } from "@/components/cards";
import { useLibrary } from "@/lib/store";
import { getJson } from "@/lib/client";
import { BUNNY } from "@/lib/samples";
import { titleKey, type Title } from "@/lib/types";
interface HomeData {
  configured: boolean;
  collections: { name: string; titles: Title[] }[];
  partial?: boolean;
}
export default function Home() {
  const [data, setData] = useState<HomeData | null>(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    [recommendations, setRecommendations] = useState<Title[]>([]),
    [kind, setKind] = useState("all");
  const { watchlist, history, toggleWatch, removeProgress } = useLibrary();
  useEffect(() => {
    const c = new AbortController();
    setError("");
    getJson<HomeData>("/api/metadata", c.signal)
      .then(setData)
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      });
    return () => c.abort();
  }, [retry]);
  const seed =
    watchlist[watchlist.length - 1] ||
    Object.values(history).sort((a, b) => b.updatedAt - a.updatedAt)[0]?.title;
  useEffect(() => {
    if (!data?.configured || !seed) return;
    const c = new AbortController();
    getJson(
      `/api/metadata?action=recommendations&type=${seed.media_type}&id=${seed.id}`,
      c.signal,
    )
      .then((d) => setRecommendations(d.results))
      .catch(() => {});
    return () => c.abort();
  }, [data?.configured, seed?.id, seed?.media_type]);
  if (error)
    return <ErrorState message={error} retry={() => setRetry((r) => r + 1)} />;
  if (!data) return <Loading />;
  const filtered = data.collections.map((c) => ({
    ...c,
    titles: c.titles.filter((t) => kind === "all" || t.media_type === kind),
  }));
  const featured =
    filtered.flatMap((c) => c.titles).find((t) => t.backdrop) || BUNNY;
  const saved = watchlist.some((t) => titleKey(t) === titleKey(featured));
  const progress = Object.values(history)
    .filter((p) => p.position > 5 && p.position / p.duration < 0.95)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <div className="home">
      <section className="hero">
        <img
          className="hero-art"
          src={featured.backdrop || "/art/bunny-backdrop.jpg"}
          alt=""
          fetchPriority="high"
        />
        <div className="hero-shade" />
        <div className="hero-inner">
          <div className="category-tabs" aria-label="Browse category">
            {[
              ["all", "For you"],
              ["movie", "Movies"],
              ["tv", "TV Shows"],
            ].map(([id, label]) => (
              <button
                key={id}
                className={kind === id ? "active" : ""}
                onClick={() => setKind(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="hero-copy"
          >
            <p className="eyebrow">
              <span />
              {data.configured
                ? "IN THE SPOTLIGHT"
                : "THE OPEN CINEMA COLLECTION"}
            </p>
            <h1>{featured.title}</h1>
            <div className="hero-meta">
              {featured.rating && (
                <span className="star">
                  <Star size={14} fill="currentColor" />
                  {featured.rating.toFixed(1)}
                </span>
              )}
              <span>{featured.year}</span>
              {featured.runtime && <span>{featured.runtime} min</span>}
              <span>{featured.media_type === "tv" ? "TV Series" : "Film"}</span>
              {featured.genres?.[0] && <span>{featured.genres[0].name}</span>}
            </div>
            <p className="hero-description">{featured.overview}</p>
            <div className="hero-buttons">
              <Link
                className="button primary"
                href={`/title/${featured.media_type}/${featured.id}?watch=1`}
              >
                <Play size={17} fill="currentColor" />
                Watch now
              </Link>
              <button
                className="button glass"
                onClick={() => toggleWatch(featured)}
              >
                {saved ? <Check size={18} /> : <Bookmark size={18} />}
                <span>{saved ? "In watchlist" : "My watchlist"}</span>
              </button>
              <Link
                className="round-button"
                href={`/title/${featured.media_type}/${featured.id}`}
                aria-label="More information"
              >
                <Info size={21} />
              </Link>
            </div>
          </motion.div>
          <div className="hero-caption">
            <span className="tiny-line" />
            YOUR PHONE. YOUR SCREEN. YOUR CINEMA.
          </div>
        </div>
      </section>
      <div className="home-content">
        {!data.configured && (
          <div className="setup-strip">
            <div>
              <span className="small-label">READY TO PLAY</span>
              <p>Start with an open film. Connect TMDB to discover the rest.</p>
            </div>
            <Link href="/settings">
              Set up your catalog <ArrowRight size={17} />
            </Link>
          </div>
        )}
        {data.partial && (
          <p className="notice">
            Some collections couldn’t load.{" "}
            <button onClick={() => setRetry((r) => r + 1)}>Refresh</button>
          </p>
        )}
        {progress.length > 0 && (
          <section className="collection">
            <div className="section-heading">
              <h2>Continue watching</h2>
              <span>Pick up where you left off</span>
            </div>
            <div className="continue-row">
              {progress.map((p) => (
                <article className="continue-card" key={p.key}>
                  <Link
                    href={`/title/${p.title.media_type}/${p.title.id}?watch=1${p.season ? `&season=${p.season}&episode=${p.episode}` : ""}`}
                  >
                    <img
                      src={p.title.backdrop || "/art/bunny-backdrop.jpg"}
                      alt=""
                      loading="lazy"
                    />
                    <span className="continue-play">
                      <Play fill="currentColor" size={18} />
                    </span>
                    <div className="continue-info">
                      <h3>{p.title.title}</h3>
                      <p>
                        {p.season ? `S${p.season} · E${p.episode} · ` : ""}
                        {Math.ceil((p.duration - p.position) / 60)} min left
                      </p>
                    </div>
                    <progress max={p.duration} value={p.position} />
                  </Link>
                  <button
                    className="icon-button remove-history"
                    aria-label={`Remove ${p.title.title} from history`}
                    onClick={() => removeProgress(p.key)}
                  >
                    <X size={14} />
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}
        {filtered.map((c) => (
          <Collection
            key={c.name}
            name={c.name}
            titles={c.titles}
            href={data.configured ? "/search" : undefined}
          />
        ))}
        {kind === "tv" && !filtered.some((c) => c.titles.length > 0) && (
          <div className="empty-state">
            <h2>Your TV collection starts here</h2>
            <p>Connect TMDB in your deployment to browse shows and episodes.</p>
            <Link href="/settings" className="button secondary">
              Catalog setup
            </Link>
          </div>
        )}
        <section className="cinema-note">
          <div className="cinema-icon">
            <Airplay size={32} />
          </div>
          <div>
            <p className="eyebrow">FROM SMALL SCREEN TO SILVER SCREEN</p>
            <h2>Good stories deserve a bigger screen.</h2>
            <p>
              Find your film. Get comfortable. Let AirPlay take it from here.
            </p>
          </div>
          <Link className="button glass" href="/airplay-test">
            Try AirPlay <ArrowRight size={17} />
          </Link>
        </section>
        <Collection name="My watchlist" titles={watchlist} href="/watchlist" />
        <Collection
          name="Recommended for you"
          titles={recommendations}
          href="/search"
        />
        {!data.configured && (
          <p className="fine sample-credit">
            Big Buck Bunny © 2008 Blender Foundation · CC BY 3.0. Full film test
            stream hosted by Mux.
          </p>
        )}
      </div>
    </div>
  );
}
