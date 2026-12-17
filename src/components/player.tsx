"use client";
import { useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import {
  Airplay,
  RotateCcw,
  RotateCw,
  Maximize,
  PictureInPicture2,
  Radio,
  ChevronDown,
  SkipForward,
} from "lucide-react";
import { useLibrary } from "@/lib/store";
import { progressKey, type Source, type Title } from "@/lib/types";
import { minutes } from "@/lib/client";
type SafariVideo = HTMLVideoElement & {
  webkitShowPlaybackTargetPicker?: () => void;
  webkitCurrentPlaybackTargetIsWireless?: boolean;
  webkitEnterFullscreen?: () => void;
  webkitSetPresentationMode?: (mode: string) => void;
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  audioTracks?: {
    length: number;
    [index: number]: { label: string; language: string; enabled: boolean };
  };
};
export function Player({
  sources,
  title,
  season,
  episode,
  onNext,
}: {
  sources: Source[];
  title?: Title;
  season?: number;
  episode?: number;
  onNext?: () => void;
}) {
  const videoRef = useRef<SafariVideo>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [index, setIndex] = useState(0),
    [nonce, setNonce] = useState(0);
  const source = sources[index];
  const [message, setMessage] = useState("Preparing playback…"),
    [failed, setFailed] = useState(false),
    [wireless, setWireless] = useState(false),
    [airplay, setAirplay] = useState(false),
    [available, setAvailable] = useState<boolean | null>(null),
    [pip, setPip] = useState(false);
  const [showSources, setShowSources] = useState(false),
    [position, setPosition] = useState(0),
    [duration, setDuration] = useState(0),
    [controls, setControls] = useState(true);
  const [qualities, setQualities] = useState<
      { height: number; index: number }[]
    >([]),
    [audios, setAudios] = useState<string[]>([]),
    [subs, setSubs] = useState<string[]>([]);
  const [quality, setQuality] = useState(-1),
    [audio, setAudio] = useState(0),
    [subtitle, setSubtitle] = useState(-1);
  const attempted = useRef(new Set<string>());
  const resume = useRef<{ position: number; version: string } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefs = useLibrary((s) => s.prefs);
  const nextRef = useRef(onNext);
  nextRef.current = onNext;
  const wake = () => {
    setControls(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (!videoRef.current?.paused) setControls(false);
    }, 3000);
  };
  const switchTo = (i: number) => {
    if (!sources[i]) return;
    const v = videoRef.current;
    resume.current = { position: v?.currentTime || 0, version: source.version };
    setIndex(i);
    setShowSources(false);
  };
  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !source) return;
    let disposed = false,
      successful = false,
      recovering = false,
      lastSave = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sourceId = source.id;
    setFailed(false);
    setMessage("Preparing playback…");
    setQualities([]);
    setAudios([]);
    setSubs([]);
    setQuality(-1);
    setSubtitle(-1);
    setAirplay(typeof v.webkitShowPlaybackTargetPicker === "function");
    setAvailable(null);
    setPip(
      !!document.pictureInPictureEnabled ||
        !!v.webkitSupportsPresentationMode?.("picture-in-picture"),
    );
    v.setAttribute("x-webkit-airplay", "allow");
    v.disableRemotePlayback = false;
    const save = () => {
      if (
        title &&
        v.currentTime > 0 &&
        Number.isFinite(v.duration) &&
        v.duration > 0
      )
        useLibrary
          .getState()
          .saveProgress({
            key: progressKey(title, season, episode),
            title,
            position: v.currentTime,
            duration: v.duration,
            updatedAt: Date.now(),
            season,
            episode,
            version: source.version,
          });
    };
    const fail = () => {
      if (disposed || recovering) return;
      recovering = true;
      clearTimeout(timer);
      save();
      attempted.current.add(sourceId);
      useLibrary.getState().recordPlayback(source, false);
      const next = sources.findIndex((s) => !attempted.current.has(s.id));
      if (next >= 0) {
        resume.current = {
          position: v.currentTime || 0,
          version: source.version,
        };
        setMessage("This source failed. Trying the next source…");
        setIndex(next);
      } else {
        setFailed(true);
        setMessage(
          "Playback failed for all available sources. Check your connection, retry, or choose another source.",
        );
      }
    };
    const waiting = () => {
      setMessage("Buffering…");
      clearTimeout(timer);
      if (!v.paused && !v.webkitCurrentPlaybackTargetIsWireless)
        timer = setTimeout(fail, 20000);
    };
    const playing = () => {
      clearTimeout(timer);
      setMessage("");
      recovering = false;
      if (!successful) {
        successful = true;
        useLibrary.getState().recordPlayback(source, true);
      }
      wake();
    };
    const loaded = () => {
      clearTimeout(timer);
      setDuration(v.duration);
      const saved = title
        ? useLibrary.getState().history[progressKey(title, season, episode)]
        : undefined;
      const point = resume.current || saved;
      if (
        point &&
        point.version === source.version &&
        Number.isFinite(v.duration) &&
        point.position < v.duration - 5
      )
        v.currentTime = point.position;
      resume.current = null;
      if (!hlsRef.current) {
        setSubs(
          Array.from(v.textTracks).map(
            (t) => t.label || t.language || "Subtitle",
          ),
        );
        if (v.audioTracks)
          setAudios(
            Array.from(
              { length: v.audioTracks.length },
              (_, i) =>
                v.audioTracks![i].label ||
                v.audioTracks![i].language ||
                `Audio ${i + 1}`,
            ),
          );
      }
      void v
        .play()
        .catch(() =>
          setMessage("Ready. Tap the video’s play button to begin."),
        );
    };
    const update = () => {
      setPosition(v.currentTime);
      if (Date.now() - lastSave > 5000) {
        save();
        lastSave = Date.now();
      }
    };
    const pause = () => {
      save();
      setControls(true);
      clearTimeout(timer);
    };
    const ended = () => {
      save();
      if (useLibrary.getState().prefs.autoplay) nextRef.current?.();
    };
    const wirelessChange = () =>
      setWireless(!!v.webkitCurrentPlaybackTargetIsWireless);
    const availability = (e: Event) =>
      setAvailable(
        (e as Event & { availability: string }).availability === "available",
      );
    const listeners: [string, EventListener][] = [
      ["loadedmetadata", loaded],
      ["playing", playing],
      ["waiting", waiting],
      ["stalled", waiting],
      ["error", fail],
      ["timeupdate", update],
      ["pause", pause],
      ["ended", ended],
      ["webkitcurrentplaybacktargetiswirelesschanged", wirelessChange],
      ["webkitplaybacktargetavailabilitychanged", availability],
    ];
    listeners.forEach(([name, fn]) => v.addEventListener(name, fn));
    window.addEventListener("pagehide", save);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title?.title || source.title,
        artist: source.providerName,
      });
      const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
        [
          "play",
          () => {
            void v.play().catch(() => setMessage("Tap play to continue."));
          },
        ],
        ["pause", () => v.pause()],
        [
          "seekbackward",
          () => {
            v.currentTime = Math.max(0, v.currentTime - 10);
          },
        ],
        [
          "seekforward",
          () => {
            v.currentTime = Math.min(v.duration || 0, v.currentTime + 10);
          },
        ],
        [
          "seekto",
          (d) => {
            if (d.seekTime !== undefined) v.currentTime = d.seekTime;
          },
        ],
      ];
      actions.forEach(([action, handler]) => {
        try {
          navigator.mediaSession.setActionHandler(action, handler);
        } catch {
          /* optional API */
        }
      });
    }
    async function attach() {
      timer = setTimeout(fail, 20000);
      if (
        source.format === "mp4" ||
        v!.canPlayType("application/vnd.apple.mpegurl")
      ) {
        v!.src = source.url;
        v!.load();
        return;
      }
      const { default: Hls } = await import("hls.js");
      if (disposed) return;
      if (!Hls.isSupported()) {
        setMessage(
          "This browser cannot play HLS. Open Streamline in Safari or choose MP4.",
        );
        fail();
        return;
      }
      const h = new Hls({
        maxBufferLength: 30,
        backBufferLength: 30,
        fragLoadingMaxRetry: 2,
        manifestLoadingMaxRetry: 1,
      });
      hlsRef.current = h;
      h.on(Hls.Events.MANIFEST_PARSED, () => {
        setQualities(
          h.levels
            .map((l, i) => ({ height: l.height, index: i }))
            .filter((l) => l.height > 0),
        );
        const pref = useLibrary.getState().prefs;
        let level = -1;
        let bestHeight = -1;
        h.levels.forEach((l, i) => {
          if (l.height > 0 && l.height <= pref.quality && l.height >= bestHeight) {
            bestHeight = l.height;
            level = i;
          }
        });
        h.autoLevelCapping = level;
        const a = h.audioTracks.findIndex((t) => t.lang === pref.language);
        if (a >= 0) {
          h.audioTrack = a;
          setAudio(a);
        }
        if (pref.subtitles && h.subtitleTracks.length) {
          h.subtitleTrack = 0;
          setSubtitle(0);
        }
        void v!
          .play()
          .catch(() =>
            setMessage("Ready. Tap the video’s play button to begin."),
          );
      });
      h.on(Hls.Events.AUDIO_TRACKS_UPDATED, () =>
        setAudios(h.audioTracks.map((t) => t.name || t.lang || "Audio")),
      );
      h.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () =>
        setSubs(h.subtitleTracks.map((t) => t.name || t.lang || "Subtitle")),
      );
      h.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) fail();
      });
      h.loadSource(source.url);
      h.attachMedia(v!);
    }
    void attach().catch(fail);
    return () => {
      disposed = true;
      save();
      clearTimeout(timer);
      listeners.forEach(([name, fn]) => v.removeEventListener(name, fn));
      window.removeEventListener("pagehide", save);
      hlsRef.current?.destroy();
      hlsRef.current = null;
      v.pause();
      v.removeAttribute("src");
      v.load();
      if ("mediaSession" in navigator) {
        ["play", "pause", "seekto", "seekbackward", "seekforward"].forEach(
          (a) => {
            try {
              navigator.mediaSession.setActionHandler(
                a as MediaSessionAction,
                null,
              );
            } catch {}
          },
        );
        navigator.mediaSession.metadata = null;
      }
    };
    // A source change is a new media session; state updates must not reattach it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source?.id, source?.url, nonce]);
  if (!source) return <p>No playable sources.</p>;
  function chooseAirplay() {
    const v = videoRef.current;
    if (!v?.webkitShowPlaybackTargetPicker) {
      setMessage(
        "AirPlay controls are unavailable in this browser. Open this page in Safari on your iPhone, then use AirPlay in the video controls.",
      );
      return;
    }
    try {
      v.webkitShowPlaybackTargetPicker();
    } catch {
      setMessage(
        "The AirPlay picker could not open. Try the native video controls in Safari.",
      );
    }
  }
  async function fullscreen() {
    const v = videoRef.current;
    try {
      if (v?.webkitEnterFullscreen) v.webkitEnterFullscreen();
      else await v?.requestFullscreen?.();
    } catch {
      setMessage("Use the fullscreen button in the native player.");
    }
  }
  async function pictureInPicture() {
    const v = videoRef.current;
    try {
      if (document.pictureInPictureElement)
        await document.exitPictureInPicture();
      else if (v?.requestPictureInPicture && document.pictureInPictureEnabled)
        await v.requestPictureInPicture();
      else v?.webkitSetPresentationMode?.("picture-in-picture");
    } catch {
      setMessage("Start playback before opening Picture-in-Picture.");
    }
  }
  return (
    <div className="player">
      <div
        className="video-stage"
        onPointerMove={wake}
        onPointerDown={wake}
        onFocus={wake}
      >
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          poster={title?.backdrop || undefined}
          aria-label={title?.title || source.title}
        />
        <div className={`seek-tools ${controls ? "" : "hidden-controls"}`}>
          <button
            className="icon-button"
            aria-label="Rewind 10 seconds"
            onClick={() => {
              if (videoRef.current)
                videoRef.current.currentTime = Math.max(
                  0,
                  videoRef.current.currentTime - 10,
                );
            }}
          >
            <RotateCcw size={19} />
            <small>10</small>
          </button>
          <button
            className="icon-button"
            aria-label="Forward 10 seconds"
            onClick={() => {
              if (videoRef.current)
                videoRef.current.currentTime = Math.min(
                  videoRef.current.duration || 0,
                  videoRef.current.currentTime + 10,
                );
            }}
          >
            <RotateCw size={19} />
            <small>10</small>
          </button>
        </div>
      </div>
      <div className="player-toolbar">
        <button
          className={`button ${wireless ? "connected" : "primary"}`}
          onClick={chooseAirplay}
        >
          <Airplay size={18} />
          {wireless ? "Playing on AirPlay" : "AirPlay"}
        </button>
        <button
          className="button ghost"
          onClick={() => setShowSources(!showSources)}
        >
          Sources <ChevronDown size={15} />
        </button>
        <span className="player-time">
          {minutes(position)}{" "}
          {Number.isFinite(duration) && duration > 0
            ? `/ −${minutes(Math.max(0, duration - position))}`
            : ""}
        </span>
        <button
          className="icon-button"
          onClick={fullscreen}
          aria-label="Fullscreen"
        >
          <Maximize size={19} />
        </button>
        {pip && (
          <button
            className="icon-button"
            onClick={pictureInPicture}
            aria-label="Picture in Picture"
          >
            <PictureInPicture2 size={19} />
          </button>
        )}
        {onNext && (
          <button className="button ghost" onClick={onNext}>
            <SkipForward size={17} />
            Next episode
          </button>
        )}
      </div>
      {wireless && (
        <p className="success">
          <Radio size={15} /> Wireless playback connected
        </p>
      )}
      <div role="status" className="player-status">
        {message}
        {!airplay && <span> AirPlay requires a compatible Safari device.</span>}
        {airplay && available === false && !wireless && (
          <span>
            {" "}
            No AirPlay receiver detected. Check the TV and Wi-Fi connection.
          </span>
        )}
      </div>
      {failed && (
        <button
          className="button secondary"
          onClick={() => {
            attempted.current.clear();
            setNonce((n) => n + 1);
          }}
        >
          Retry playback
        </button>
      )}
      <div className="track-controls">
        {qualities.length > 0 && (
          <label>
            Quality
            <select
              aria-label="Video quality"
              value={quality}
              onChange={(e) => {
                const n = Number(e.target.value);
                setQuality(n);
                if (hlsRef.current) hlsRef.current.currentLevel = n;
              }}
            >
              <option value={-1}>Automatic</option>
              {qualities.map((q) => (
                <option key={q.index} value={q.index}>
                  {q.height}p
                </option>
              ))}
            </select>
          </label>
        )}
        {audios.length > 1 && (
          <label>
            Audio
            <select
              value={audio}
              onChange={(e) => {
                const i = Number(e.target.value);
                setAudio(i);
                if (hlsRef.current) hlsRef.current.audioTrack = i;
                else {
                  const tracks = videoRef.current?.audioTracks;
                  if (tracks)
                    for (let n = 0; n < tracks.length; n++)
                      tracks[n].enabled = n === i;
                }
              }}
            >
              {audios.map((a, i) => (
                <option key={i} value={i}>
                  {a}
                </option>
              ))}
            </select>
          </label>
        )}
        {subs.length > 0 && (
          <label>
            Subtitles
            <select
              value={subtitle}
              onChange={(e) => {
                const i = Number(e.target.value);
                setSubtitle(i);
                if (hlsRef.current) hlsRef.current.subtitleTrack = i;
                else if (videoRef.current)
                  Array.from(videoRef.current.textTracks).forEach(
                    (t, n) => (t.mode = n === i ? "showing" : "disabled"),
                  );
              }}
            >
              <option value={-1}>Off</option>
              {subs.map((s, i) => (
                <option key={i} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {source.format === "hls" && !qualities.length && (
        <p className="fine">
          Safari manages adaptive quality. Available audio and subtitle tracks
          appear in its native controls.
        </p>
      )}
      {showSources && (
        <div className="source-list">
          {sources.map((s, i) => (
            <button
              key={s.id}
              className={`source-option ${i === index ? "selected" : ""}`}
              onClick={() => switchTo(i)}
            >
              <span>
                <strong>{s.providerName}</strong>
                <small>
                  {s.format.toUpperCase()} ·{" "}
                  {s.resolution
                    ? s.resolution >= 2160
                      ? `4K (${s.resolution}p) advertised`
                      : `${s.resolution}p advertised`
                    : "Quality not verified"}{" "}
                  · {s.language === "und" ? "Language unspecified" : s.language}
                  {s.subtitles ? " · Subtitles" : ""}
                </small>
                <small>
                  {s.validation === "reachable"
                    ? "Endpoint reachable"
                    : "Not yet validated"}{" "}
                  · {s.adFree ? "Ad-free" : "May contain ads"} ·{" "}
                  {s.airplay === "candidate"
                    ? "Direct URL · AirPlay candidate"
                    : "AirPlay not verified"}
                </small>
              </span>
              {i === index && <Radio size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
