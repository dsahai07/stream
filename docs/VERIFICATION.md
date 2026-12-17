# Verification Report

Recorded against the current production build after all code changes.

## Automated checks

- `npm run typecheck` (`tsc --noEmit`): passed with 0 errors.
- `npm test` (`vitest run`): 4 test files, 45 tests passed:
  - `tests/unit/ranking.test.ts` (6 tests): exact title/year/ID/season/episode matching, exclusion of failed/expired/unsupported/non-clean sources, AirPlay/validation-first lexicographic ranking, unknown quality preservation, and preference/history tie-breaking.
  - `tests/unit/validation.test.ts` (4 tests): rejection of HTML pages disguised as media, reading HLS master playlist `RESOLUTION` declarations, preserving unknown resolution on media playlists, and distinguishing endpoint reachability from playback compatibility.
  - `tests/unit/engine.test.ts` (6 tests): bounded concurrency pool ordering, resilient search failure handling, validation failure exclusion, pre-start and hung-provider `AbortSignal` cancellation, and adapter compatibility isolation.
  - `tests/unit/security.test.ts` (29 tests): SSRF/URL validation (`http:`, `localhost`, loopback/private/link-local/documentation IPv4 & IPv6, credentials, custom ports, non-allowlisted hosts), TV query identity validation, catalog entry validation, and bounded JSON request parsing.
- `npm run build` (`node scripts/next.mjs build --webpack`): succeeded cleanly, producing static and dynamic App Router routes (`/`, `/about`, `/airplay-test`, `/manifest.webmanifest`, `/search`, `/settings`, `/settings/providers`, `/title/[type]/[id]`, `/watchlist`, `/api/metadata`, `/api/providers`, `/api/sources`).
- `npm run test:e2e` (`playwright test`): 16 tests passed across `chromium` (Desktop Chrome) and `mobile-chromium` (iPhone 13 viewport/device profile), running against the production server (`npm run start`) with `TMDB_READ_ACCESS_TOKEN` unset:
  - Home page renders the Big Buck Bunny open-film sample without horizontal overflow, persists watchlist additions in IndexedDB across reloads and `/watchlist`, serves a `standalone` PWA manifest and `/icon-192.png`, registers `/sw.js`, caches `/offline.html`, and excludes `/api/` and `.m3u8` URLs from the service worker cache.
  - Search page handles debounced search, empty results state, clear search, and navigation to title details.
  - Source discovery searches enabled providers, streams NDJSON progress, plays the live Mux full-film HLS stream (`currentTime > 1`), displays verified source diagnostics, reports AirPlay unavailability honestly on desktop/mobile Chromium, switches to the alternate Mux rendition while preserving playback position (`> 20s`), persists Continue Watching progress, and resumes playback when clicking the Continue Watching card on Home.
  - Disabling all providers produces an honest "No compatible source found" state with zero `<video>` elements.
  - `/airplay-test` plays the live W3C MP4 trailer and rejects unsafe private-IP custom URLs (`https://127.0.0.1/video.mp4`).
  - `/settings/providers` persists and removes personal HTTPS media sources in IndexedDB across reloads.
  - Fixture-based fallback test verifies automatic failover to the next compatible source when the primary media URL fails.
  - Fixture-based TV episode test verifies exact `{ season: 1, episode: 2, tmdbId: 999 }` identity propagation to `/api/sources`.

## Verified working features

- Real MP4 and HLS playback (`HLS.js` on Chromium; native HLS path in `Player` when `canPlayType("application/vnd.apple.mpegurl")` is supported).
- Automatic source discovery (`POST /api/sources`), concurrency pooling, per-provider timeouts, SSRF-hardened validation (`HEAD`/`GET` up to 64 KiB on allowlisted public DNS hosts), and lexicographic source ranking.
- Automatic source fallback on media errors, manual source switching with version-scoped playback position preservation, and Continue Watching resume from Home.
- Local IndexedDB persistence via Zustand for watchlist, watch history, recent searches, preferences, provider order/enablement, health check timestamps, reliability statistics, and personal sources.
- PWA manifest, icons, service worker shell caching, offline fallback page (`/offline.html`), and CSP/security headers.

## Known limitations and physical-device requirements

- **Physical iPhone + AirPlay TV required**: Desktop and mobile Chromium cannot verify `webkitShowPlaybackTargetPicker()`, wireless route selection, `webkitcurrentplaybacktargetiswirelesschanged`, native Safari HLS AirPlay handoff, iOS Home Screen standalone mode, lock-screen continuity, app switching, or Picture-in-Picture on iOS. Complete the checklist in [AIRPLAY-TESTING.md](AIRPLAY-TESTING.md) on physical hardware after deploying over HTTPS.
- **TMDB live catalog**: Unconfigured environments only expose the bundled Big Buck Bunny sample. Full movie/TV search, seasons, episodes, trailers, cast, and JustWatch availability require setting `TMDB_READ_ACCESS_TOKEN` in `.env.local` or Vercel environment variables.
- **Directory websites**: No sites from YarrList are integrated because none provide a documented, permitted playback API or verified direct media contract; see [PROVIDER-COMPATIBILITY.md](PROVIDER-COMPATIBILITY.md).
- **Rate limiting**: Server-side rate limits in `src/lib/server/http.ts` are per warm serverless instance, not globally distributed.
