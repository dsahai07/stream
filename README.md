# Streamline

A mobile-first Next.js streaming PWA with native Safari playback, a real AirPlay picker, TMDB discovery, exact-match source discovery, and an account-free local library.

**Start here:** the included Big Buck Bunny HLS stream works without an API key. `/airplay-test` also offers a W3C MP4 trailer and Apple's HLS developer sample. The included provider does **not** offer arbitrary commercial movies. Add your own authorized direct sources or configure an authorized catalog. TMDB supplies information, not video access.

## Run locally

Use Node.js 22.13 or newer (22 LTS recommended), npm, and an internet connection. A local Node 22 development dependency is included so npm scripts also work on the original Windows machine's older global Node.

The development and build scripts use Next.js's webpack mode for compatibility with this Windows/Tailwind toolchain. A small launcher selects the local Node runtime when installed; Vercel can use its current Node 22 runtime.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

PowerShell: use `Copy-Item .env.example .env.local` instead of `cp`. Visit http://localhost:3000. Without a token, the real open-film sample remains available; no fake catalog, ratings or playback results are substituted.

For full discovery, create a [TMDB API Read Access Token](https://www.themoviedb.org/settings/api) and set it in `.env.local`:

```dotenv
TMDB_READ_ACCESS_TOKEN=your_read_access_token
```

Use the **API Read Access Token**, not an API key or a user password. Restart development after changing environment variables. Never prefix this variable with `NEXT_PUBLIC_`. The Settings page explains setup without asking you to paste credentials into the browser.

## Deploy to Vercel

1. Push this folder to a Git repository and import it in Vercel as a Next.js project, or use `npx vercel` from this folder.
2. Select Node.js 22.x (a current patch release). Default commands: `npm ci`, `npm run build`; leave output directory at the Next.js default.
3. Set `TMDB_READ_ACCESS_TOKEN` in the intended deployment environments. Optional provider variables are documented in [CATALOG.md](docs/CATALOG.md).
4. Deploy. Use the resulting HTTPS URL for the iPhone tests. Changing environment variables requires another deployment.
5. Open `/airplay-test`, then the Big Buck Bunny title, on your phone. Check both sample playback and automatic discovery.

No database, Supabase, local laptop server, media relay, or paid playback backend is required. Vercel and TMDB usage remain subject to their plans and terms; media transfer goes from the selected host directly to the browser or receiver. Costs are not guaranteed. For a publicly shared deployment, configure Vercel's firewall/rate controls to supplement the included per-instance request limits.

## Install on iPhone

Open the deployed HTTPS URL in Safari → Share → Add to Home Screen → keep Open as Web App enabled if offered → Add. Icons, standalone mode, safe areas and the offline shell are included. iOS controls its own launch screen; a universal custom splash screen cannot be promised.

Start a video, tap the prominent **AirPlay** button, and choose your TV. The button calls `webkitShowPlaybackTargetPicker()` directly from the tap when supported. The connected indicator follows Safari's actual wireless-state event. Native video controls stay available. Use the physical-device [AirPlay checklist](docs/AIRPLAY-TESTING.md); desktop Chromium does not verify AirPlay or iOS background playback.

## What is implemented

- Native MP4 and native Safari HLS; HLS.js loaded only when native HLS is unavailable.
- Real AirPlay picker and availability/state listeners; feature-detected fullscreen, PiP and Media Session controls.
- Native play/pause, scrubbing, timeline and track controls; ±10-second controls, conditional HLS.js quality/audio/subtitle selectors, source switching, retry and fallback.
- Exact movie ID or title/year matching, strict TV season/episode matching, concurrent provider search and bounded validation, live NDJSON progress, clean-source filtering and lexicographic ranking.
- Provider enable/disable, reordering, endpoint checks, last-success timestamps, directory refresh and personal HTTPS source management.
- TMDB featured title, trending, popular, recently released, top-rated, movie/TV search with debounce and recent searches, filters and pagination, details/cast/trailers/similar titles, season and episode selection, next episode and optional autoplay. Recommendations use the last saved/watched title when available.
- IndexedDB watchlist, watch history, resume position, provider preferences, quality/language/subtitle preferences, recent successful sources and reliability statistics. Remove history, clear data, validated preferences import/export.
- Installable PWA, original responsive dark interface, Motion entrance animation, reduced-motion styles, safe-area bottom navigation, loading and error states, service worker and offline fallback.
- Server-only credentials, restrictive script/frame CSP, URL validation, DNS-pinned approved-host requests, bounded responses, no redirect following, no credential forwarding, no public media proxy.

## Verify

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Browser tests start a production server on port 3000 if one is not already running. Tests default to an unconfigured TMDB environment so the included sample catalog is deterministic. Real HLS/MP4 tests need access to the public sample hosts. View results using `npx playwright show-report`. Do not interpret fixture-based failure tests as verification of a third-party service.

See [VERIFICATION.md](docs/VERIFICATION.md) for recorded results and [PROVIDER-COMPATIBILITY.md](docs/PROVIDER-COMPATIBILITY.md) for pre-integration research, source evidence and unknowns.

## Structure

```text
src/app/                     App Router pages and API routes
src/components/player.tsx    Native-first player and source fallback
src/components/title-details.tsx  Details, episodes and discovery orchestration
src/lib/server/providers.ts  Provider registry and independent adapters
src/lib/server/engine.ts     Concurrency, discovery lifecycle and validation
src/lib/server/network.ts    Approved-host, DNS-pinned, bounded HTTPS requests
src/lib/ranking.ts           Exact matching and ranking
src/lib/store.ts             Zustand + IndexedDB local library
public/sw.js                Static assets only; never video/API caching
tests/unit/                 Matching, ranking, concurrency, validation, security
tests/e2e/                  Production browser and actual media checks
docs/                       Research, provider contract and device checklist
```

## Limitations

- Arbitrary directory websites are not usable as automatic stream providers without a supported, permitted integration. None are scraped, embedded or represented as working.
- Endpoint validation is not a guarantee of playable codecs, CORS, every playlist segment, DRM status or TV compatibility. AirPlay candidates are labeled as such. Quality labels come from manifest declarations, not invented values.
- MP4 dimension/quality information is not guessed. Native Safari chooses adaptive quality; tracks are selectable only if exposed by the source/browser. IMSC caption rendering varies by engine.
- Browser autoplay policy can require a second tap after asynchronous discovery or episode changes. A website cannot choose an AirPlay receiver without the user's gesture.
- Source switching preserves timestamps only for the same explicit version ID; different cuts restart. The two bundled full-film renditions share Mux's host, so a host outage can affect both.
- Safari/PWA background playback, locked-phone playback, receiver reconnection, PiP, and media-session behavior require physical iPhone/TV testing. The app does not claim these were verified remotely.
- The full TMDB integration needs your token; live authenticated movie/TV responses cannot be verified until configured. Search-term filters apply to the fetched results page; discovery without a search term filters upstream. Empty home sections are omitted rather than filled with unrelated content.
- Personal URLs are validated syntactically, then loaded directly by the browser; they are not fetched by the server. Their authorization, ad-free status and title mappings are user-supplied. Private/authenticated URLs, cookies, DRM or short expiry may prevent receiver playback.
- The service worker provides an offline fallback and cached static bundles, not an offline media catalog or downloads. iOS can evict storage and may isolate Safari/PWA storage. Preferences export includes playback preferences and provider settings, not private media URLs, watchlists or history.
- Rate limits are per warm server instance, not a global distributed quota. No external embeds are enabled; trailers and official availability open only after an explicit link click.

## Attribution

TMDB metadata and associated artwork are used when configured. This product uses the TMDB API but is not endorsed or certified by TMDB. Service availability is powered by JustWatch. Big Buck Bunny © 2008 Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); bundled images are cropped/compressed versions of the [W3C trailer still](https://media.w3.org/2010/05/bunny/poster.png). Test stream hosting: [Mux](https://test-streams.mux.dev/), [W3C](https://media.w3.org/2010/05/bunny/trailer.mp4), and [Apple Developer](https://developer.apple.com/streaming/examples/). In-app credits are at `/about`.
