"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  Airplay,
  ArrowUpRight,
  ChevronRight,
  Download,
  Upload,
  Server,
  Smartphone,
  Trash2,
  ShieldCheck,
} from "lucide-react";
import { exportPreferences, importPreferences, useLibrary } from "@/lib/store";
export default function Settings() {
  const { prefs, preferences, clear } = useLibrary();
  const [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  function download() {
    const url = URL.createObjectURL(
      new Blob([exportPreferences()], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "streamline-preferences.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(
      "Preferences exported. Your playback URLs and watch history are not included.",
    );
  }
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      if (f.size > 100000) throw new Error("File too large.");
      importPreferences(await f.text());
      setMessage("Preferences imported.");
    } catch {
      setMessage(
        "Could not import this file. Choose a Streamline preferences export.",
      );
    }
    e.target.value = "";
  }
  return (
    <div className="page-wrap narrow">
      <p className="eyebrow">MAKE YOURSELF AT HOME</p>
      <h1>Just the way you watch.</h1>
      <p className="page-intro">
        Your preferences, saved on this device. No account needed.
      </p>
      <section className="settings-section">
        <h2>Playback</h2>
        <label className="setting-row">
          <span>
            <strong>Clean Sources Only</strong>
            <small>
              Prefer authorized, ad-free direct media. Personal source labels
              are supplied by you.
            </small>
          </span>
          <input
            className="switch"
            type="checkbox"
            role="switch"
            checked={prefs.cleanOnly}
            onChange={(e) => preferences({ cleanOnly: e.target.checked })}
          />
        </label>
        <label className="setting-row">
          <span>
            <strong>Autoplay next episode</strong>
            <small>
              Continue automatically when another episode is available.
            </small>
          </span>
          <input
            className="switch"
            type="checkbox"
            role="switch"
            checked={prefs.autoplay}
            onChange={(e) => preferences({ autoplay: e.target.checked })}
          />
        </label>
        <label className="setting-row">
          <span>
            <strong>Preferred quality</strong>
            <small>
              Caps HLS.js automatic quality. Safari chooses its own adaptive
              quality.
            </small>
          </span>
          <select
            value={prefs.quality}
            onChange={(e) => preferences({ quality: Number(e.target.value) })}
          >
            <option value={2160}>Up to 4K</option>
            <option value={1080}>Up to 1080p</option>
            <option value={720}>Up to 720p</option>
            <option value={480}>Up to 480p</option>
          </select>
        </label>
        <label className="setting-row">
          <span>
            <strong>Audio language</strong>
            <small>
              Used when ranking sources and selecting HLS.js audio tracks.
            </small>
          </span>
          <select
            value={prefs.language}
            onChange={(e) => preferences({ language: e.target.value })}
          >
            <option value="en">English</option>
            <option value="es">Spanish</option>
            <option value="fr">French</option>
            <option value="ja">Japanese</option>
            <option value="ko">Korean</option>
            <option value="hi">Hindi</option>
          </select>
        </label>
        <label className="setting-row">
          <span>
            <strong>Prefer subtitles</strong>
            <small>
              Enable when available. Safari also uses your device settings.
            </small>
          </span>
          <input
            className="switch"
            type="checkbox"
            role="switch"
            checked={prefs.subtitles}
            onChange={(e) => preferences({ subtitles: e.target.checked })}
          />
        </label>
        <label className="setting-row">
          <span>
            <strong>Availability region</strong>
            <small>For official streaming service listings.</small>
          </span>
          <select
            value={prefs.country}
            onChange={(e) => preferences({ country: e.target.value })}
          >
            <option value="US">United States</option>
            <option value="GB">United Kingdom</option>
            <option value="CA">Canada</option>
            <option value="AU">Australia</option>
            <option value="IN">India</option>
            <option value="DE">Germany</option>
            <option value="FR">France</option>
          </select>
        </label>
      </section>
      <section className="settings-section">
        <h2>Your connections</h2>
        <Link className="setting-link" href="/settings/providers">
          <Server size={20} />
          <span>
            <strong>Streaming providers</strong>
            <small>Manage, reorder and test your sources</small>
          </span>
          <ChevronRight size={18} />
        </Link>
        <Link className="setting-link" href="/airplay-test">
          <Airplay size={20} />
          <span>
            <strong>AirPlay test room</strong>
            <small>Check MP4, HLS and your television</small>
          </span>
          <ChevronRight size={18} />
        </Link>
      </section>
      <section className="settings-section">
        <h2>Connect the full catalog</h2>
        <p>
          Get a TMDB API Read Access Token, then add{" "}
          <code>TMDB_READ_ACCESS_TOKEN</code> to your Vercel environment
          variables and redeploy. For local development, put it in{" "}
          <code>.env.local</code>.
        </p>
        <p className="fine">
          The token stays on the server. TMDB supplies movie information, not
          streaming access.
        </p>
        <a
          className="text-link"
          href="https://www.themoviedb.org/settings/api"
          target="_blank"
          rel="noopener noreferrer"
        >
          Get a TMDB token <ArrowUpRight size={15} />
        </a>
      </section>
      <section className="settings-section install-guide">
        <h2>
          <Smartphone size={21} />
          At home on your Home Screen
        </h2>
        <ol>
          <li>
            Open your deployed HTTPS app in <strong>Safari</strong>.
          </li>
          <li>
            Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>
            .
          </li>
          <li>
            Keep <strong>Open as Web App</strong> enabled if offered, then tap{" "}
            <strong>Add</strong>.
          </li>
        </ol>
        <p className="fine">
          Your saved library belongs to this browser or installed app. iOS may
          keep Safari and Home Screen storage separate.
        </p>
      </section>
      <section className="settings-section">
        <h2>Your data</h2>
        <p>
          <ShieldCheck size={16} />
          Watchlists, history and preferences stay in your browser’s IndexedDB
          storage.
        </p>
        <div className="button-row">
          <button className="button secondary" onClick={download}>
            <Download size={16} />
            Export preferences
          </button>
          <button
            className="button secondary"
            onClick={() => input.current?.click()}
          >
            <Upload size={16} />
            Import preferences
          </button>
          <input
            ref={input}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={upload}
          />
        </div>
        <div className="button-row">
          <button
            className="button ghost"
            onClick={() => {
              useLibrary.setState({ history: {} });
              setMessage("Watch history removed.");
            }}
          >
            Clear watch history
          </button>
          <button className="button danger" onClick={() => setConfirm(true)}>
            <Trash2 size={16} />
            Clear application data
          </button>
        </div>
        {confirm && (
          <div className="notice">
            <p>
              Remove your watchlist, history, personal sources and settings from
              this device?
            </p>
            <div className="button-row">
              <button
                className="button danger"
                onClick={() => {
                  clear();
                  setConfirm(false);
                  setMessage("Application data cleared.");
                }}
              >
                Remove all local data
              </button>
              <button
                className="button secondary"
                onClick={() => setConfirm(false)}
              >
                Keep my data
              </button>
            </div>
          </div>
        )}
        {message && (
          <p role="status" className="notice">
            {message}
          </p>
        )}
      </section>
      <p className="fine">
        Streamline 1.0 · <Link href="/about">Credits and technical notes</Link>
      </p>
    </div>
  );
}
