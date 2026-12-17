"use client";
import Link from "next/link";
import { Bookmark, Check, ChevronRight, Film, Play, Star } from "lucide-react";
import { useLibrary } from "@/lib/store";
import { titleKey, type Title } from "@/lib/types";
export function Poster({
  title,
  wide = false,
}: {
  title: Title;
  wide?: boolean;
}) {
  const saved = useLibrary((s) =>
    s.watchlist.some((t) => titleKey(t) === titleKey(title)),
  );
  const toggle = useLibrary((s) => s.toggleWatch);
  return (
    <article className={`poster-card ${wide ? "wide" : ""}`}>
      <Link
        href={`/title/${title.media_type}/${title.id}`}
        className="poster-image"
        aria-label={`View ${title.title}`}
      >
        {(wide ? title.backdrop : title.poster) ? (
          <img
            src={(wide ? title.backdrop : title.poster)!}
            alt={title.title}
            loading="lazy"
          />
        ) : (
          <div className="poster-placeholder">
            <Film size={32} />
            <span>{title.title}</span>
          </div>
        )}
        <span className="poster-play">
          <Play fill="currentColor" size={24} />
        </span>
        {title.rating && (
          <span className="rating">
            <Star size={11} fill="currentColor" />
            {title.rating.toFixed(1)}
          </span>
        )}
      </Link>
      <button
        className={`save-poster ${saved ? "saved" : ""}`}
        aria-label={`${saved ? "Remove" : "Add"} ${title.title} ${saved ? "from" : "to"} watchlist`}
        onClick={() => toggle(title)}
      >
        {saved ? <Check size={17} /> : <Bookmark size={17} />}
      </button>
      <Link href={`/title/${title.media_type}/${title.id}`}>
        <h3>{title.title}</h3>
      </Link>
      <p>
        {title.year || "Year unknown"}
        <span>·</span>
        {title.media_type === "tv" ? "TV Series" : "Movie"}
      </p>
    </article>
  );
}
export function Collection({
  name,
  titles,
  href,
  wide = false,
}: {
  name: string;
  titles: Title[];
  href?: string;
  wide?: boolean;
}) {
  if (!titles.length) return null;
  return (
    <section className="collection">
      <div className="section-heading">
        <h2>{name}</h2>
        {href && (
          <Link href={href}>
            Explore <ChevronRight size={16} />
          </Link>
        )}
      </div>
      <div className="poster-row">
        {titles.map((t) => (
          <Poster key={titleKey(t)} title={t} wide={wide} />
        ))}
      </div>
    </section>
  );
}
export function Loading({
  label = "Loading your next watch…",
}: {
  label?: string;
}) {
  return (
    <div className="loading-state" role="status">
      <span className="spinner" />
      <p>{label}</p>
      <div className="skeleton-row">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="skeleton" />
        ))}
      </div>
    </div>
  );
}
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="empty-state" role="alert">
      <Film size={30} />
      <h2>Something interrupted the show</h2>
      <p>{message}</p>
      {retry && (
        <button className="button secondary" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
