# Adding authorized sources

## Personal, device-local sources

Settings → Streaming providers → Add personal source. Supply a public HTTPS MP4/HLS URL that you are permitted to access directly. Associate the actual title with its TMDB ID, year, and exact season/episode when applicable. Without an ID, matching requires exact case-insensitive title and release year. Give identical cuts the same version ID to preserve playback position across source changes; leave blank to use an isolated version.

Personal URLs are saved in IndexedDB and matched locally. They are never sent to the backend for validation and are not included in preference exports. The receiving TV must be able to fetch them without browser cookies. Native HLS and MP4 can work without the same CORS requirements as HLS.js; HLS.js needs CORS on manifests, segments, keys and subtitles.

## Deployment catalog

Set these server-side Vercel environment variables, then redeploy:

```dotenv
MEDIA_ALLOWED_HOSTS=media.your-domain.example
AUTHORIZED_CATALOG_JSON=[{"id":"my-film","title":"My Film","tmdbId":123456,"year":2026,"mediaType":"movie","url":"https://media.your-domain.example/my-film/master.m3u8","format":"hls","language":"en","subtitles":false,"adFree":true,"version":"my-film-original-cut"}]
```

The example is deliberately a placeholder, not a functional media integration. Replace it with your own permitted content and actual metadata identity. IMDb ID (`imdbId`, `tt` plus digits) is optional. For TV use `mediaType: "tv"`, `season: 1`, `episode: 1`. Season specials numbered zero are currently excluded. `expiresAt` may be an ISO timestamp; expired sources are excluded. Signed URLs need renewal in the catalog by the owner.

Keep the JSON under the platform's environment-variable limits (the schema permits up to 500 entries, but the platform's byte limit usually binds first). Larger catalogs should be implemented as their own supported provider API, not stuffed into an environment variable. Do not put credentials, cookies or private authorization headers in this catalog. URLs become visible to anyone able to request the matching title. Never add a hostname to the validation allowlist unless you control or trust it.

Each hostname must be explicitly allowlisted. Wildcards, IP literals, userinfo, alternate ports, local DNS names and HTTP are rejected. Server validation resolves all addresses, rejects non-public addresses, and pins the HTTPS request to the checked IP while preserving TLS hostname verification. Redirects are rejected; use the final permitted media URL. Validation reads at most 64 KiB and does not relay the video. HLS segment requests occur directly in the client; a trusted catalog must not point its playlists at internal resources.

## Provider contract

Implement `Provider` from `src/lib/types.ts` in a separate adapter, then register it in `src/lib/server/providers.ts`:

- Stable `id`, human `name`, `baseUrl`, media types, search capabilities, configuration status and description.
- `search(query, signal)` returns only permitted candidates associated with the exact requested identity. Respect cancellation and a 9-second search deadline.
- `resolve(source, signal)` validates a candidate within 8 seconds. Do not return arbitrary scraped web-player URLs. Never mislabel a trailer or test clip as a full film.
- `compatibility(source)` describes known direct-media capability without claiming a wireless connection was tested.
- `healthCheck(signal)` verifies an endpoint and reports an honest result.

The engine searches up to three providers at once, then validates up to three sources at once (20 results maximum per adapter). A request-wide deadline cancels the operation. Individual failures are returned as diagnostics. All source responses use `Cache-Control: no-store`; the service worker ignores them.

Matching is a hard eligibility filter. Ranking compares AirPlay candidacy, endpoint validation, ad-free status, known quality capped by preference, reliability, validation latency, preferred language, subtitle preference, past playback success and provider-order tie breaking. Actual browser `playing` events update local success/reliability statistics. Endpoint reachability is never recorded as playback success.

The directory refresh button reloads the registered, supported adapters and their configuration state. It does not import unaudited sites from YarrList. Add integrations only after checking documented permission, interface stability, media formats, CORS, advertising/player requirements and AirPlay restrictions.
