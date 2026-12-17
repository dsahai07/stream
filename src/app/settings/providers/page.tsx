"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  RefreshCw,
  Plus,
  Trash2,
  Server,
} from "lucide-react";
import { useLibrary, personalSource } from "@/lib/store";
import { getJson } from "@/lib/client";
import type { ProviderInfo } from "@/lib/types";
const localProvider: ProviderInfo = {
  id: "personal",
  name: "Personal sources",
  baseUrl: "",
  mediaTypes: ["movie", "tv"],
  searchCapabilities: ["TMDB", "Title + year", "Season + episode"],
  status: "available",
  description:
    "Your permitted direct URLs, saved on this device. Playback is tested by the browser; URLs are never sent to the server.",
};
export default function Providers() {
  const [directory, setDirectory] = useState<ProviderInfo[]>([]),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(false),
    [testing, setTesting] = useState(""),
    [show, setShow] = useState(false);
  const {
    providerOrder,
    disabled,
    toggleProvider,
    reorder,
    health,
    setHealth,
    stats,
    customSources,
    addSource,
    removeSource,
  } = useLibrary();
  const [form, setForm] = useState({
    title: "",
    tmdbId: "",
    year: "",
    mediaType: "movie",
    season: "1",
    episode: "1",
    url: "",
    format: "hls",
    language: "und",
    version: "",
    adFree: true,
    authorized: false,
  });
  async function refresh() {
    setLoading(true);
    try {
      const d = await getJson("/api/providers");
      setDirectory([...d.providers, localProvider]);
      setMessage("Provider directory refreshed.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Directory unavailable.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void refresh();
    const q = new URLSearchParams(window.location.search);
    if (q.get("id")) {
      setShow(true);
      setForm((f) => ({
        ...f,
        title: q.get("title") || "",
        tmdbId: q.get("id") || "",
        year: q.get("year") || "",
        mediaType: q.get("type") === "tv" ? "tv" : "movie",
        season: q.get("season") || "1",
        episode: q.get("episode") || "1",
      }));
    }
  }, []);
  async function test(id: string) {
    if (id === "personal") {
      setMessage(
        "Personal URLs are tested during playback. Use the AirPlay test room for a direct URL check.",
      );
      return;
    }
    setTesting(id);
    try {
      const r = await fetch(`/api/providers?id=${id}`, { method: "POST" });
      const d = await r.json();
      const result = {
        ok: !!d.ok,
        message: d.message || d.error || "Provider check failed.",
      };
      setHealth(id, result);
      setMessage(
        result.ok ? "Provider endpoint is reachable." : result.message,
      );
    } catch {
      setHealth(id, { ok: false, message: "Connection failed." });
      setMessage("Connection failed.");
    } finally {
      setTesting("");
    }
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (!form.authorized)
        throw new Error("Confirm authorization to add this source.");
      const source = personalSource({
        id: `personal-${crypto.randomUUID()}`,
        title: form.title,
        tmdbId: form.tmdbId ? Number(form.tmdbId) : undefined,
        year: Number(form.year),
        mediaType: form.mediaType,
        season: form.mediaType === "tv" ? Number(form.season) : undefined,
        episode: form.mediaType === "tv" ? Number(form.episode) : undefined,
        url: form.url,
        format: form.format,
        language: form.language,
        adFree: form.adFree,
        subtitles: false,
        version: form.version || crypto.randomUUID(),
      });
      addSource(source);
      setMessage(
        "Source added. Watch Now will find it for this exact title and episode.",
      );
      setShow(false);
      setForm((f) => ({ ...f, url: "" }));
    } catch (e) {
      setMessage(
        e instanceof Error && e.name !== "ZodError"
          ? e.message
          : "Check the title, year, episode numbers and public HTTPS URL.",
      );
    }
  }
  return (
    <div className="page-wrap narrow">
      <Link className="back-link" href="/settings">
        <ArrowLeft size={16} />
        Settings
      </Link>
      <p className="eyebrow">A CLEAR PATH TO PLAYBACK</p>
      <h1>Your streaming sources.</h1>
      <p className="page-intro">
        Enable the sources you trust. Preferences break ties after compatibility
        and verified playback quality.
      </p>
      <div className="button-row">
        <button
          className="button secondary"
          disabled={loading}
          onClick={() => void refresh()}
        >
          <RefreshCw size={16} />
          {loading ? "Refreshing…" : "Refresh directory"}
        </button>
        <button className="button primary" onClick={() => setShow(!show)}>
          <Plus size={17} />
          Add personal source
        </button>
      </div>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      <div className="provider-list">
        {providerOrder.map((id, i) => {
          const p = directory.find((p) => p.id === id);
          if (!p) return null;
          const h = health[id];
          return (
            <section className="provider" key={id}>
              <div className="provider-heading">
                <span className="provider-icon">
                  <Server size={22} />
                </span>
                <div>
                  <h2>{p.name}</h2>
                  <small>
                    {p.status === "unconfigured"
                      ? "Setup required"
                      : disabled.includes(id)
                        ? "Disabled"
                        : "Enabled"}
                  </small>
                </div>
                <input
                  className="switch"
                  type="checkbox"
                  role="switch"
                  aria-label={`Enable ${p.name}`}
                  checked={!disabled.includes(id)}
                  onChange={() => toggleProvider(id)}
                />
              </div>
              <p>{p.description}</p>
              <div className="compatibility-tags">
                {p.searchCapabilities.map((c) => (
                  <span key={c}>{c}</span>
                ))}
                <span>HLS / MP4{p.id === "mux" ? " (HLS only)" : ""}</span>
              </div>
              <p className="fine">
                {h
                  ? `${h.ok ? "Reachable" : "Check failed"} · ${h.message}`
                  : "Not tested in this browser yet."}
              </p>
              <p className="fine">
                Last successful check:{" "}
                {h?.lastSuccess
                  ? new Date(h.lastSuccess).toLocaleString()
                  : "None recorded"}
                {stats[id]
                  ? ` · Local playback: ${stats[id].success} successful, ${stats[id].failure} failed`
                  : ""}
              </p>
              <div className="provider-actions">
                <button
                  className="button ghost"
                  disabled={!!testing}
                  onClick={() => void test(id)}
                >
                  {testing === id ? "Checking…" : "Test availability"}
                </button>
                <span />
                <button
                  className="icon-button"
                  disabled={i === 0}
                  aria-label={`Move ${p.name} up`}
                  onClick={() => reorder(id, -1)}
                >
                  <ArrowUp size={17} />
                </button>
                <button
                  className="icon-button"
                  disabled={i === providerOrder.length - 1}
                  aria-label={`Move ${p.name} down`}
                  onClick={() => reorder(id, 1)}
                >
                  <ArrowDown size={17} />
                </button>
              </div>
            </section>
          );
        })}
      </div>
      {show && (
        <section className="settings-section">
          <h2>Add a permitted direct source</h2>
          <form className="source-form" onSubmit={submit}>
            <label>
              Title
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <div className="form-grid">
              <label>
                TMDB ID (optional)
                <input
                  inputMode="numeric"
                  value={form.tmdbId}
                  onChange={(e) => setForm({ ...form, tmdbId: e.target.value })}
                />
              </label>
              <label>
                Release year
                <input
                  required
                  type="number"
                  min="1870"
                  max="2200"
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: e.target.value })}
                />
              </label>
              <label>
                Media type
                <select
                  value={form.mediaType}
                  onChange={(e) =>
                    setForm({ ...form, mediaType: e.target.value })
                  }
                >
                  <option value="movie">Movie</option>
                  <option value="tv">TV episode</option>
                </select>
              </label>
              <label>
                Format
                <select
                  value={form.format}
                  onChange={(e) => setForm({ ...form, format: e.target.value })}
                >
                  <option value="hls">HLS</option>
                  <option value="mp4">MP4</option>
                </select>
              </label>
            </div>
            {form.mediaType === "tv" && (
              <div className="form-grid">
                <label>
                  Season
                  <input
                    required
                    min="1"
                    type="number"
                    value={form.season}
                    onChange={(e) =>
                      setForm({ ...form, season: e.target.value })
                    }
                  />
                </label>
                <label>
                  Episode
                  <input
                    required
                    min="1"
                    type="number"
                    value={form.episode}
                    onChange={(e) =>
                      setForm({ ...form, episode: e.target.value })
                    }
                  />
                </label>
              </div>
            )}
            <label>
              HTTPS media URL
              <input
                required
                type="url"
                placeholder="https://media.example.com/film.m3u8"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
              />
            </label>
            <div className="form-grid">
              <label>
                Audio language
                <select
                  value={form.language}
                  onChange={(e) =>
                    setForm({ ...form, language: e.target.value })
                  }
                >
                  <option value="und">Unspecified</option>
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="hi">Hindi</option>
                  <option value="ja">Japanese</option>
                </select>
              </label>
              <label>
                Version ID (optional)
                <input
                  placeholder="Same cut = same ID"
                  value={form.version}
                  onChange={(e) =>
                    setForm({ ...form, version: e.target.value })
                  }
                />
              </label>
            </div>
            <p className="fine">
              Use the same version ID only for identical cuts and timelines.
              This lets playback position carry across sources.
            </p>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.adFree}
                onChange={(e) => setForm({ ...form, adFree: e.target.checked })}
              />
              This source natively provides ad-free playback.
            </label>
            <label className="checkbox-label">
              <input
                required
                type="checkbox"
                checked={form.authorized}
                onChange={(e) =>
                  setForm({ ...form, authorized: e.target.checked })
                }
              />
              I am authorized to access this source directly.
            </label>
            <button className="button primary">Save source</button>
          </form>
        </section>
      )}
      {customSources.length > 0 && (
        <section className="settings-section">
          <h2>Your personal media</h2>
          {customSources.map((s) => (
            <div className="setting-row" key={s.id}>
              <div>
                <strong>
                  {s.title}
                  {s.mediaType === "tv" ? ` · S${s.season} E${s.episode}` : ""}
                </strong>
                <small>
                  {s.format.toUpperCase()} · {new URL(s.url).hostname} ·{" "}
                  {s.adFree ? "Ad-free (your label)" : "May contain ads"}
                </small>
              </div>
              <button
                className="icon-button"
                aria-label={`Remove source for ${s.title}`}
                onClick={() => removeSource(s.id)}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </section>
      )}
      <p className="fine">
        No directory scrapers or third-party website players are enabled. See{" "}
        <Link href="/about">compatibility and limitations</Link>. Server
        catalogs are configured at deployment; personal sources stay local.
      </p>
    </div>
  );
}
