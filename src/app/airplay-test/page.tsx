"use client";
import { useState } from "react";
import { Airplay, Check, Link2, Smartphone } from "lucide-react";
import { Player } from "@/components/player";
import { TEST_SOURCES } from "@/lib/samples";
import { publicMediaUrl } from "@/lib/urls";
import type { Source } from "@/lib/types";
export default function AirplayTest() {
  const [selected, setSelected] = useState<Source | null>(null),
    [url, setUrl] = useState(""),
    [format, setFormat] = useState<"hls" | "mp4">("hls"),
    [error, setError] = useState(""),
    [authorized, setAuthorized] = useState(false),
    [checks, setChecks] = useState<string[]>([]);
  function custom(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      if (!authorized)
        throw new Error(
          "Confirm that you are authorized to access this source.",
        );
      const safe = publicMediaUrl(url);
      setSelected({
        ...TEST_SOURCES[0],
        id: "custom-test",
        providerId: "personal",
        providerName: "Your direct source",
        title: "Personal playback test",
        tmdbId: undefined,
        imdbId: undefined,
        url: safe,
        format,
        validation: "unverified",
        airplay: "unknown",
        version: crypto.randomUUID(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid URL.");
    }
  }
  return (
    <div className="page-wrap narrow">
      <p className="eyebrow">THE BIG SCREEN STARTS HERE</p>
      <div className="page-title-icon">
        <Airplay size={32} />
        <h1>Meet your screening room.</h1>
      </div>
      <p className="page-intro">
        Test real playback before movie night. Open this page in Safari on your
        iPhone, with your TV on the same Wi-Fi network.
      </p>
      <div className="test-options">
        {TEST_SOURCES.map((s, i) => (
          <button
            className={`test-option ${selected?.id === s.id ? "selected" : ""}`}
            key={s.id}
            onClick={() => setSelected(s)}
          >
            <span className="test-number">0{i + 1}</span>
            <div>
              <strong>{s.providerName}</strong>
              <small>
                {s.format === "mp4"
                  ? "MP4 · short trailer"
                  : "HLS · adaptive stream"}
                {s.id === "apple-bipbop" ? " · codec support varies" : ""}
              </small>
            </div>
            <span className="format-tag">{s.format.toUpperCase()}</span>
          </button>
        ))}
      </div>
      {selected ? (
        <div className="test-player">
          <Player key={`${selected.id}:${selected.url}`} sources={[selected]} />
        </div>
      ) : (
        <div className="test-placeholder">
          <Airplay size={42} />
          <h2>A small tap. A bigger picture.</h2>
          <p>Choose a sample above to load the player.</p>
        </div>
      )}
      <details className="settings-section">
        <summary>
          <Link2 size={18} />
          Test your own direct URL
        </summary>
        <form className="source-form" onSubmit={custom}>
          <label>
            HTTPS media URL
            <input
              required
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-media-host.com/movie.m3u8"
            />
          </label>
          <label>
            Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as "mp4" | "hls")}
            >
              <option value="hls">HLS (.m3u8)</option>
              <option value="mp4">MP4</option>
            </select>
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(e) => setAuthorized(e.target.checked)}
            />
            I am authorized to access this direct media source.
          </label>
          <p className="fine">
            Loaded directly by your browser. Your TV must also be able to access
            the URL. HLS.js requires CORS from the host. This test URL is not
            saved.
          </p>
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <button className="button primary">Load source</button>
        </form>
      </details>
      <section className="device-checklist">
        <h2>
          <Smartphone size={22} />
          Your iPhone check
        </h2>
        <p>
          These checks are manual. They aren’t marked complete by a desktop
          browser test.
        </p>
        {[
          "Play a sample in iPhone Safari",
          "Tap AirPlay and select your television",
          "Confirm video and audio play on the TV",
          "Seek forward and back while connected",
          "Lock the phone for two minutes",
          "Switch to another app, then return",
          "Repeat from the Home Screen app",
          "Disconnect Wi-Fi briefly and check recovery",
        ].map((s) => (
          <label key={s}>
            <input
              type="checkbox"
              checked={checks.includes(s)}
              onChange={() =>
                setChecks((c) =>
                  c.includes(s) ? c.filter((x) => x !== s) : [...c, s],
                )
              }
            />
            <span>{s}</span>
            {checks.includes(s) && <Check size={15} />}
          </label>
        ))}
        <p className="fine">
          Checkmarks apply only to this visit. Background playback, PiP, and
          AirPlay behavior depend on the iOS version, receiver, codecs and
          source. If standalone playback fails, retry in Safari. No connection
          is simulated.
        </p>
      </section>
    </div>
  );
}
