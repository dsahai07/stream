"use client";
import { useEffect, useRef, useState } from "react";
import { Search, SlidersHorizontal, X, Clock3 } from "lucide-react";
import { Poster, Loading, ErrorState } from "@/components/cards";
import { useLibrary } from "@/lib/store";
import { getJson } from "@/lib/client";
import type { Title } from "@/lib/types";
export default function SearchPage() {
  const [query, setQuery] = useState(""),
    [type, setType] = useState("all"),
    [year, setYear] = useState(""),
    [genre, setGenre] = useState(""),
    [language, setLanguage] = useState(""),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(1),
    [results, setResults] = useState<Title[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [configured, setConfigured] = useState(true),
    [filters, setFilters] = useState(false),
    [reload, setReload] = useState(0);
  const { recent, addRecent } = useLibrary();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(
      () => {
        const p = new URLSearchParams({
          action: "search",
          q: query,
          type,
          year,
          genre,
          language,
          page: String(page),
        });
        getJson(`/api/metadata?${p}`, c.signal)
          .then((d) => {
            setResults(d.results);
            setPages(d.total_pages || 1);
            setConfigured(d.configured);
            setLoading(false);
          })
          .catch((e) => {
            if (!c.signal.aborted) {
              setError(e.message);
              setLoading(false);
            }
          });
      },
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [query, type, year, genre, language, page, reload]);
  const change = (fn: (v: string) => void, v: string) => {
    fn(v);
    setPage(1);
  };
  return (
    <div className="page-wrap search-page">
      <p className="eyebrow">FIND YOUR NEXT FAVORITE</p>
      <h1>What’s on your mind?</h1>
      <form
        className="search-box"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) addRecent(query.trim());
          input.current?.blur();
        }}
      >
        <Search size={23} />
        <input
          ref={input}
          aria-label="Search movies and TV shows"
          placeholder="Movies, shows, a little inspiration…"
          value={query}
          onChange={(e) => change(setQuery, e.target.value)}
          onBlur={() => {
            if (query.trim()) addRecent(query.trim());
          }}
        />
        {query && (
          <button
            type="button"
            className="icon-button"
            aria-label="Clear search"
            onClick={() => change(setQuery, "")}
          >
            <X size={18} />
          </button>
        )}
        <button
          type="button"
          className={`icon-button ${filters ? "active" : ""}`}
          aria-label="Toggle filters"
          aria-expanded={filters}
          onClick={() => setFilters(!filters)}
        >
          <SlidersHorizontal size={19} />
        </button>
      </form>
      <div className="filter-chips">
        {[
          ["all", "Everything"],
          ["movie", "Movies"],
          ["tv", "TV shows"],
        ].map(([v, l]) => (
          <button
            key={v}
            className={type === v ? "active" : ""}
            onClick={() => change(setType, v)}
          >
            {l}
          </button>
        ))}
      </div>
      {filters && (
        <div className="filter-panel">
          <label>
            Release year
            <input
              inputMode="numeric"
              placeholder="Any year"
              aria-label="Release year"
              maxLength={4}
              value={year}
              onChange={(e) =>
                change(setYear, e.target.value.replace(/\D/g, ""))
              }
            />
          </label>
          <label>
            Genre
            <select
              value={genre}
              onChange={(e) => change(setGenre, e.target.value)}
            >
              <option value="">All genres</option>
              <option value="28">Action</option>
              <option value="12">Adventure</option>
              <option value="16">Animation</option>
              <option value="35">Comedy</option>
              <option value="80">Crime</option>
              <option value="99">Documentary</option>
              <option value="18">Drama</option>
              <option value="10751">Family</option>
              <option value="14">Fantasy</option>
              <option value="27">Horror</option>
              <option value="9648">Mystery</option>
              <option value="10749">Romance</option>
              <option value="878">Science Fiction</option>
              <option value="53">Thriller</option>
            </select>
          </label>
          <label>
            Original language
            <select
              value={language}
              onChange={(e) => change(setLanguage, e.target.value)}
            >
              <option value="">Any language</option>
              <option value="en">English</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
              <option value="ja">Japanese</option>
              <option value="ko">Korean</option>
              <option value="hi">Hindi</option>
            </select>
          </label>
        </div>
      )}
      {!query && recent.length > 0 && (
        <div className="recent-searches">
          <span>
            <Clock3 size={14} />
            Recent searches
          </span>
          {recent.map((q) => (
            <button key={q} onClick={() => change(setQuery, q)}>
              {q}
            </button>
          ))}{" "}
        </div>
      )}
      {query.trim().length > 0 && !loading && results.length > 0 && (
        <div className="recent-searches" aria-label="Search suggestions">
          <span>Suggestions</span>
          {results.slice(0, 4).map((t) => (
            <button
              key={`sug-${t.media_type}:${t.id}`}
              type="button"
              onClick={() => {
                addRecent(t.title);
                change(setQuery, t.title);
              }}
            >
              {t.title}
              {t.year ? ` (${t.year})` : ""}
            </button>
          ))}
        </div>
      )}
      {!configured && (
        <p className="notice">
          You’re searching the included open film. Add your TMDB token to unlock
          the full catalog.
        </p>
      )}
      {query && (year || genre || language) && (
        <p className="fine">
          Filters apply to each page of title search results. Browse without a
          search term for catalog-wide filters.
        </p>
      )}
      {type === "all" && !query && (
        <p className="fine">
          Browse movies below, or select TV shows. Search by name to search
          both.
        </p>
      )}
      {loading ? (
        <Loading
          label={query ? "Searching titles…" : "Finding something good…"}
        />
      ) : error ? (
        <ErrorState message={error} retry={() => setReload((r) => r + 1)} />
      ) : (
        <>
          <div className="section-heading">
            <h2>{query ? `Results for “${query}”` : "Worth a look"}</h2>
            <span>{results.length} titles on this page</span>
          </div>
          <div className="poster-grid">
            {results.map((t) => (
              <Poster key={`${t.media_type}:${t.id}`} title={t} />
            ))}
          </div>
          {!results.length && (
            <div className="empty-state">
              <Search size={30} />
              <h2>No titles found</h2>
              <p>
                Try another title, remove a filter, or check another results
                page.
              </p>
            </div>
          )}
          {pages > 1 && (
            <div className="pagination">
              <button
                className="button secondary"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button
                className="button secondary"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
