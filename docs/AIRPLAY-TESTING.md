# Physical iPhone and television acceptance checklist

Status: **requires a physical iPhone and AirPlay receiver; not remotely certified.** `/airplay-test` includes real MP4 and HLS sources and a per-visit checklist.

Record the date, deployed URL, iPhone model, iOS version, Safari vs Home Screen mode, TV/Apple TV model and OS, network, source ID and result for each check. Do not include signed URL tokens in shared reports.

| Check                                | Safari | Home Screen PWA | Expected behavior / observation                                         |
| ------------------------------------ | ------ | --------------- | ----------------------------------------------------------------------- |
| Launch over HTTPS, icons/safe areas  | ☐      | ☐               | Layout is usable without clipping or horizontal overflow                |
| W3C MP4 trailer starts after tap     | ☐      | ☐               | Actual frames, audio and advancing timeline                             |
| Mux full-film HLS starts             | ☐      | ☐               | Native HLS on Safari; direct URL, not a blob                            |
| Apple Bip Bop starts                 | ☐      | ☐               | Check supported codec variant and audio                                 |
| Tap AirPlay button                   | ☐      | ☐               | Native route picker opens in response to tap                            |
| Select TV                            | ☐      | ☐               | TV displays video/audio; app indicator reflects wireless-state event    |
| No receiver present                  | ☐      | ☐               | Honest unavailable/undetected status; no simulated connection           |
| Seek ±10 seconds and scrub           | ☐      | ☐               | Receiver follows; timestamp saved                                       |
| Switch between matching Mux versions | ☐      | ☐               | Position approximately preserved; playback resumes or tap requested     |
| Change to another cut/version        | ☐      | ☐               | Position is not incorrectly reused                                      |
| Lock phone for 2 minutes             | ☐      | ☐               | Record whether playback continues and controls work after unlock        |
| Switch to another app for 2 minutes  | ☐      | ☐               | Record behavior; JS timers can be suspended                             |
| Start / exit fullscreen              | ☐      | ☐               | Native fullscreen works in portrait and landscape                       |
| Start / exit PiP if supported        | ☐      | ☐               | Actual system PiP; unsupported controls are not promised                |
| Disconnect/reconnect Wi-Fi           | ☐      | ☐               | Record recovery, bounded retry/fallback and AirPlay disconnect behavior |
| Expire/revoke a personal URL         | ☐      | ☐               | Failure message or next compatible source; no endless fallback loop     |
| Exit title and resume later          | ☐      | ☐               | Timestamp restored for the same explicit version                        |
| TV next episode / optional autoplay  | ☐      | ☐               | Exact next identity discovered; user gesture may be required            |
| Audio/subtitle selection             | ☐      | ☐               | Only actual source/browser-provided tracks offered                      |
| Network offline on navigation        | ☐      | ☐               | Offline fallback after service-worker install; no media cached          |
| Relaunch and clear application data  | ☐      | ☐               | Preferences persist; explicit clear removes local library               |

## Platform constraints

AirPlay requires a URL accessible by the receiver and supported codecs. It may fail for private networks, browser-cookie authentication, DRM, short-lived tokens, CORS-sensitive manifests, or device-specific encodings. The picker is a Safari extension and must be called from a user gesture. The app cannot discover, select, or connect to a TV silently.

The player always prefers native HLS where the browser advertises support. HLS.js Media Source playback is a desktop fallback. Native controls retain access to Safari's system media UI; quality is adaptive in Safari. Audio/subtitle/PiP functionality depends on the underlying player APIs and actual media tracks.

Installing a PWA does not grant continuous background execution. iOS can suspend JavaScript, change media policies, reclaim storage or stop a session. On wireless playback the receiver may continue fetching directly, but this must be tested for each source/receiver. The app does not deliberately switch sources just because a wireless receiver stops emitting local buffering progress. If standalone fails while Safari works, use Safari and record the difference.

References: [Apple picker/events](https://developer.apple.com/documentation/webkitjs/adding_an_airplay_button_to_your_safari_media_controls), [WebKit direct media URL requirement](https://webkit.org/blog/15036/how-to-use-media-source-extensions-with-airplay/), [Apple published test streams](https://developer.apple.com/streaming/examples/).
