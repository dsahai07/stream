import Link from "next/link";
export const metadata = { title: "About" };
export default function About() {
  return (
    <div className="page-wrap narrow prose">
      <p className="eyebrow">A SMALL APP FOR GREAT STORIES</p>
      <h1>Your own little cinema.</h1>
      <p>
        Streamline combines movie discovery, a private local library and native
        video playback. Available media comes from permitted direct sources;
        being listed in the movie catalog does not mean a title is available to
        stream.
      </p>
      <h2>Credits</h2>
      <p>
        This product uses the{" "}
        <a
          href="https://www.themoviedb.org/"
          target="_blank"
          rel="noopener noreferrer"
        >
          TMDB API
        </a>{" "}
        but is not endorsed or certified by TMDB. Movie and TV metadata and
        associated artwork are provided by TMDB when configured. Streaming
        service availability is powered by{" "}
        <a
          href="https://www.justwatch.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          JustWatch
        </a>
        .
      </p>
      <p>
        <a href="https://peach.blender.org/">Big Buck Bunny</a> © 2008 Blender
        Foundation, licensed under{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>.
        Sample artwork is a cropped still from the W3C-hosted trailer. Full-film
        test streams are supplied by{" "}
        <a href="https://test-streams.mux.dev/">Mux</a>. MP4 test trailer:{" "}
        <a href="https://media.w3.org/2010/05/bunny/trailer.mp4">W3C</a>. Bip
        Bop developer sample:{" "}
        <a href="https://developer.apple.com/streaming/examples/">Apple</a>.
      </p>
      <h2>What’s compatible?</h2>
      <p>
        The included Mux provider matches Big Buck Bunny only. Additional movies
        and exact television episodes can be matched against a deployment’s
        authorized catalog or your own permitted direct URLs. HTTPS MP4 and HLS
        are supported; codecs, CORS, URL expiration and receiver access affect
        playback.
      </p>
      <p>
        YarrList is a directory of external websites, not a documented playback
        API. Its entries are not enabled as providers. The repository’s provider
        report records the inspected pages, unknown capabilities and source
        validation evidence.
      </p>
      <h2>AirPlay, honestly</h2>
      <p>
        The AirPlay button uses Safari’s native device picker when available.
        Wireless status comes from browser events. A compatible source is only a
        candidate until tested on your iPhone and television. Lock-screen and
        background behavior vary by platform; no website can guarantee
        uninterrupted background execution.
      </p>
      <Link href="/airplay-test" className="button primary">
        Open the AirPlay test room
      </Link>
      <h2>Privacy and storage</h2>
      <p>
        No account, analytics or advertising scripts. Preferences and watch
        history use IndexedDB on this device. Search terms go to your deployment
        and TMDB. Video requests go directly to the selected media host, which
        receives your network address. Personal media URLs stay in browser
        storage; clearing site data removes them. The service worker caches app
        assets, never media or playback API responses.
      </p>
      <h2>Offline and browser limits</h2>
      <p>
        An offline fallback is available after the service worker installs.
        Movie metadata and media are not downloaded for offline use. iOS may
        evict local storage or isolate the installed app from Safari; preference
        export is available in Settings. Native controls provide the most
        reliable fullscreen, scrubbing, track and PiP behavior.
      </p>
    </div>
  );
}
