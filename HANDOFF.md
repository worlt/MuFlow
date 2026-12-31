# MuFlow mobile handoff

## Current delivery, 2026-12-31

- The receive-speed indicator is plain text with no badge background, border, radius, or padding. Full mobile E2E now passes 292 tests with 20 expected skips. The earlier six inline-layout assertions were corrected to measure actual control bounds and label centering. The danmu boundary assertion now checks the comment against the video viewport instead of the invisible play button. The imported-catalogue retry test passed on repeated runs.
- `npm.cmd run typecheck` passed. `npm.cmd test` passed all 538 tests. The full `npm.cmd run test:e2e:mobile -- --reporter=line` run passed 292 with 20 skipped. Android `testDebugUnitTest lintRelease assembleDebug assembleRelease` succeeded. Both Android and iOS WebBundle syncs verified 276 assets.
- Android packages are in `.tmp/packages/MuFlow-1.2.17-plain-network-rate-20261231/`. The debug APK contains 277 verified Web assets and has SHA-256 `1e647a4c1759b11155164d716c9bb910701c819b2bdf39e81c599056fce842d1`. It was installed with `adb install -r` on the authorized connected phone and launched. Package Manager confirms MuFlow 1.2.17 / code 17. Its signing certificate matches the previously installed app. `MuFlow-1.2.17-android-release-unsigned.apk` was also built and its 277 Web assets verified. It has no release keystore and is not directly installable.
- iOS GitHub Actions run `52944746516` succeeded on commit `996ea65`. The downloaded universal unsigned IPA is `.tmp/packages/MuFlow-1.2.17-plain-network-rate-20261231/ios/MuFlow-iOS-1.2.17-unsigned.ipa`, 7,317,155 bytes, SHA-256 `2971b3fa40c948da4434ba411ee4f24cd5499d3aad6d29ba9183806c9e9cf92d`. Its sidecar matched. Its embedded manifest verified all 276 Web assets. Metadata is `app.muflow.ios`, version 1.2.17 / build 24, iPhone and iPad families, and no embedded provisioning profile. It remains unsigned and was not installed.
- The local `verify-ipa` command compares against the Windows-built WebBundle and reports a content mismatch. The downloaded Mac artifact's embedded manifest and checksum were independently verified, and the GitHub workflow's own archive verification passed. Treat the local cross-platform comparison as non-reproducible. The workflow was dispatched explicitly to `worlt/MuFlow` because the default `origin` remote points to the upstream PandaTV repository. No Release was created.
- Vite still reports a large chunk over 500 kB. Android Kotlin reports the existing deprecated `onBackPressed()` use. Neither warning failed the build.

Next action is personal signing and iPad testing of the IPA. On Android, visually review the installed speed text and test reconnect playback on the phone.

## Historical handoff — Mobile paused playback recovery and receive speed, 2026-12-31

The embedded mobile player now retains its instance when refreshed availability adds an episode key for the same episode. This prevents a catalogue refresh from dropping the current recovery state and resume position. Stale mobile playback addresses trigger bounded background refresh attempts with backoff. After exhaustion, the app still exposes a manual recovery path for persistent network or provider failures.

The spinner now shows recent receive speed in KB/s or MB/s. Android and iOS loopback proxies provide an aggregate byte counter, and the renderer samples it only during buffering. It does not collect media URLs, content, or personal viewing data.

Passed all 538 Vitest tests, 91 focused mobile tests, six targeted Chromium/WebKit cases, Android `LocalProxyServerTest`, all 25 release tests, rule checks, mobile production build, both WebBundle syncs, Android debug build, and verification of all 277 packaged Web assets. Release tests used Git-bundled OpenSSL through a temporary process PATH. The full mobile E2E suite had 282 passes, 20 skips and 8 failures in inline control centering, fullscreen rotation and danmu boundary tests. The stale-URL recovery regression passed on Chromium and WebKit.

The local Android debug APK is `.tmp/packages/MuFlow-1.2.17-recovery-speed/MuFlow-Android-1.2.17-recovery-speed-debug.apk`, SHA-256 `7E8E68ED94B660212F2E3E89FE255D62A81EB47BBE7B9FBFAD165620C40990AF`. It was not installed. The Swift stats endpoint has not been compiled because this Windows computer has no Xcode. The older unsigned IPA does not include that endpoint. No device was operated, signed, pushed or published.

First next steps are to build the current iOS shell on an authorized Mac, package its synchronized WebBundle, and rerun the eight failing mobile E2E cases after reviewing their snapshots. The user should personally test pause/resume and the speed display on Android and iPad after the iOS package is available.

Resume with `阅读 HANDOFF.md 继续执行`.
Updated 2026-12-31

## Update flow inspection, 2026-12-31

The user asked how the two mobile updaters behave. This inspection left product code and packages unchanged. The recovery packages below are still the latest local ones. The MuFlow releases API returned HTTP 403 on a first request and HTTP 200 with an empty public list on a second unauthenticated request. A separate Releases HTML request timed out. No real update was published, downloaded or installed.

- `src/mobile/updates.ts` selects a higher version from public stable releases with exact filenames. Android requires a GitHub SHA-256 digest. `src/renderer/pages.tsx` shows in-page progress and an install button. `android/app/src/main/java/app/panda/mobile/MobileUpdater.kt` verifies and reuses cached packages. `MainActivity.kt` requests installation permission and hands off to the system. There is no system download notification or durable background task. The debug package requires a compatible signing key for upgrades.
- `npm.cmd test -- tests/mobile-updates.test.ts` passed 14 cases. JDK 21 `gradlew.bat --offline :app:testDebugUnitTest --tests app.panda.mobile.MobileUpdaterTest` passed four. `playwright.cmd test --config=.tmp/muflow-updater-probe.config.ts` ran two local UI probes with simulated releases and native actions. Android showed 50% and retried installation without downloading twice. WebKit showed the self-signing hint and submitted the expected IPA URL. It also displayed a misleading success notice on a simulated HTTP 502. The latter probe records existing behavior and should be inverted if fixed.
- If requested, first address the inaccurate iOS open notice in `src/mobile/native-bridge.ts`, `src/renderer/pages.tsx` and the iOS native handoff, then consider Android notification progress and restoring download state. Confirm the release signing path before testing a real in-place update. Do not publish or access devices without explicit authorization.

## Current handoff, 2026-12-31 — Mobile search and playback recovery

Use the local debug APK and unsigned IPA in `.tmp/packages/MuFlow-1.2.17-recovery/`. The IPA keeps the verified build 24 native shell with the current WebBundle. No device access, installation, personal signing or publication took place. See `docs/muflow/SESSION_STATE.md` for checksums.

- `src/mobile/douban.ts` bounds board requests and provides a labelled local fallback through `src/mobile/bridge.ts` and `src/shared/api.ts`. Both search surfaces in `src/renderer/App.tsx` use the new copy in `src/copy.extra.ts`.
- `src/mobile/playback.ts` refreshes expired catalogues, detaches stale prefetches with `src/mobile/memory-cache.ts` and releases timed-out HLS publication. `src/mobile/route-search.ts` renews search-only addresses by exact station and record. `src/renderer/Player.tsx` retains a decoded position across clock resets and handles reconnect and suspension.
- Before the fixes, retry could reuse an empty or expired catalogue, the following episode could retain its old URL, and a stuck playlist registration could block later requests. Both browsers also restarted a 9-second playback fixture at zero after a media error. Regression coverage is in `tests/mobile-hot-search.test.ts`, `tests/mobile-playback.test.ts`, `tests/mobile-route-search.test.ts` and `e2e/mobile.spec.ts`.
- Passed `npm.cmd run typecheck`, `npm.cmd run check:rules`, 168 focused Vitest tests, 38 Chromium/WebKit mobile cases, `npm.cmd run build:mobile`, both mobile syncs, JDK 21 `gradlew.bat --offline :app:assembleDebug`, APK signature and both package integrity checks. Local fixtures cannot establish live provider uptime or long-session device behavior.

Next, after explicit device authorization and personal iOS signing, test cold and cached search with connectivity changes, then interrupt an extended playback session, return from lock, retry and check the position and next episode. Resume with `阅读 HANDOFF.md 继续执行`.

## Current handoff, 2026-12-31 — Compact landscape controls and saved line names

The latest 1.2.17 test packages and the 844 px comparison image `control-spacing.png` are in `.tmp/packages/MuFlow-1.2.17-player-compact/`. The Android debug APK uses code 17. The unsigned IPA reuses the verified build 24 native shell from the previous entry with a new WebBundle. No device was accessed, no installation or release signing was performed, and nothing was published.

The mobile line menu now uses the saved search labels in both display modes. The inline speed menu centers all five rates independently of the check mark. Fullscreen puts episodes directly before lines. At 844 px the seek track grew from 356 to 423 px. The intermediate layout measured 396 px.

TypeScript, 130 focused Vitest cases, the mobile build, both bundle syncs, and JDK 21 `:app:assembleDebug` passed. Chromium and WebKit passed 25 focused cases with one expected Android-only skip. Both packages passed the 277-entry Web asset checks. The final section of `docs/muflow/SESSION_STATE.md` has checksums and implementation details.

Next, check the new packages on the target devices after approval for device access and personal iOS signing. Resume with `阅读 HANDOFF.md 继续执行`.

## Current handoff, 2026-12-31 — Left transport buttons matched

The fullscreen play/pause and next-episode controls now use 40 × 40 touch areas and 24 px icons. Their adjacent gap remains 2 px, matching the compact right-side controls. The timeline and route-label changes from the previous entry remain in place.

Typecheck and the focused mobile playback selection passed 9 Chromium/WebKit cases with one expected Android-only legacy skip. Mobile assets were rebuilt and synchronized. JDK 21 `:app:assembleDebug` passed. Packages are in `.tmp/packages/MuFlow-1.2.17-player-left-buttons/`.

Android debug APK SHA-256 is `b3c24f0076f394ccda88b1997d6c5c6645ba971d454f5d5f791c23b75d3ad3be`. Unsigned iOS IPA SHA-256 is `1d39548f04c15a7a8f38de1e9d54118dce4a41683f0aa10243cc4a8a5d152260`. Both passed the 277-entry Web asset checks. Neither package was installed or published.

Next, check the button balance and touch comfort on Android and a personally signed iPad installation. Resume with `阅读 HANDOFF.md 继续执行`.

The Android APK from this entry was installed with `adb install -r` on the previously authorized phone. Package Manager confirmed version 1.2.17 / code 17. The IPA remains unsigned and was not installed.

## Current handoff, 2026-12-31 - Vertical brightness and volume gestures

The latest source adds mobile video gestures in `src/renderer/player-gestures.ts` and `src/renderer/Player.tsx`. Touches beginning in the outer left quarter and moving vertically adjust local video brightness. Touches beginning in the outer right quarter and moving vertically adjust media volume. The center half keeps horizontal seek previews. Direction locking prevents diagonal side movement from becoming a seek, and side movement cancels the long-press speed timer. Pointer and legacy Android touch paths share the implementation.

Brightness is a player-local CSS `filter: brightness()` value from 0.35 to 1.5. It is not persisted and does not call a system brightness API. Volume reuses the existing settings and media element state. Both adjustments show a percentage status pill. This was chosen for Android and iPad compatibility without native shell changes.

`npm.cmd run typecheck` passed. The focused mobile Playwright selection passed 11 Chromium/WebKit cases with one expected WebKit legacy Android skip. `npm.cmd run build:mobile`, both 276-asset shell syncs, Android `:app:assembleDebug`, `verify-apk`, and `verify-ipa` passed. The explicit old JDK path probe failed because `C:\E\dev-tools\jdk21` does not exist. The configured path is `C:\E\dev-tools\jdk-21`, and Gradle completed successfully.

Packages are in `.tmp/packages/MuFlow-1.2.17-vertical-swipe/`.

- Android debug APK `MuFlow-Android-1.2.17-vertical-swipe-debug.apk`, SHA-256 `18583ECFB2C83C5EA02904224DCB1489A2F699C0D596EAB5A42F2AE8D827463B`
- Unsigned iOS IPA `MuFlow-iOS-1.2.17-vertical-swipe-unsigned.ipa`, SHA-256 `e160eb4a67f66e0af9525cd0b6c4e962ecb30583dc1d2cef39e4ef71328bfe9`

Neither package was installed. The IPA is a local WebBundle repack of the previously verified unsigned native shell and still requires the user's personal signing. Physical Android and iPad rendering remains unverified.

Next, install the APK only after explicit user approval, then review left/right swipes in portrait and landscape. The user will sign and sideload the IPA independently. Resume with `阅读 HANDOFF.md 继续执行`.

## Historical handoff, 2026-12-30 — Player labels centered and APK installed

Latest shared-player refinement is in `src/renderer/Player.tsx`, `src/renderer/styles/mobile.css`, and `e2e/mobile.spec.ts`. The speed, line, and episode labels are centered inside their existing buttons. The buttons themselves keep their current placement and geometry. The episode action is hidden from the phone's inline mini-player, where the episode strip is already available, and shown in fullscreen. Custom source display labels omit URL-shaped line details.

`npm.cmd run typecheck`, `npm.cmd run build:mobile`, and `npm.cmd exec vitest -- run tests/playback-sources.test.ts` passed. The focused mobile Playwright selection passed 5 Chromium/WebKit checks with one expected WebKit legacy Android skip. It asserts centered text styles and the inline/fullscreen episode visibility.

Latest local packages are in `.tmp/packages/MuFlow-1.2.17-player-text-center/`. APK `MuFlow-Android-1.2.17-player-text-center-debug.apk` SHA-256 `b36ece5a5623f0220e918c930ff2d728062ff0ce54cb908dee75a99e458790e0`; APK verification confirmed all 277 Web assets. It was installed with `adb install -r` on the previously authorized Android phone. Package Manager reports `app.muflow.mobile` 1.2.17 / code 17. IPA `MuFlow-iOS-1.2.17-player-text-center-unsigned.ipa` SHA-256 `f787c91cf46347ced6360983495e2571a15eb5ab934033a7d902fbc3313ada55`; IPA verification confirmed 277 Web assets, iOS build 24, iOS 15 minimum, and universal iPhone/iPad family. The IPA reuses the verified unsigned native shell and replaces its WebBundle. This is a local repack, not a fresh Xcode or CI build. The user handles iPad signing and installation. No source push, release signing or publication.

Next, the user can review the installed APK and personally sign/install the IPA. The WebKit browser test cannot verify native iPad button rendering or playback-rate transitions. Resume prompt: `阅读 HANDOFF.md 继续执行`.

## Historical handoff, 2026-12-30 — Player polish APK installed

The latest Android test APK is `.tmp/packages/MuFlow-1.2.17-player-polish/MuFlow-Android-1.2.17-player-polish-debug.apk` (SHA-256 `ab69cb05a21f82c4b7aad3778f745302bb1cbdbea64c9b063b1fd4d1aaac0686`). It keeps version 1.2.17 / code 17 and was installed over the prior build on the authorized Android phone. Package Manager confirms 1.2.17 / code 17. The app was not launched. The matching unsigned IPA is `.tmp/packages/MuFlow-1.2.17-player-polish/MuFlow-iOS-1.2.17-player-polish-unsigned.ipa` (SHA-256 `eaa599c927b5301eb053979070f87cc8133b5a2e736fad1718d351bbf65c5d25`), iOS build 24. It reuses the previously verified 1.2.17 unsigned native shell and replaces its WebBundle with the latest 277 verified entries. This was a local repack, not a new Xcode or GitHub Actions build. No IPA install, source push, release signing or publication.

Shared player changes are in `src/renderer/styles/mobile.css`. Fixed quality text sits on a separate subtle line below title and episode, and stays hidden until decoded video dimensions are available. It no longer falls back to a requested or guessed 1080P/480P label. Hold feedback is lighter, and inline actions stay right-aligned in Danmu, speed, episode, line order. The episode action is shown in fullscreen and omitted from the phone's inline mini-player. The existing frame-aligned playback-rate transition remains. Browser WebKit here exposes no usable video-frame callbacks for the local profile, so iPad hardware rate-switch hitching remains unverified. No source push, release signing or publication.

## Historical handoff, 2026-12-30 — MuFlow 1.2.17 awaits iPad testing

The user paused publication and authorized just the test branch and unsigned IPA workflow. `worlt/MuFlow` branch `codex/mobile-1.2.17-test` is at `97acc2e72aab56c966ad92cfc4c9fbd96676c02a`. GitHub Actions run `52716987408` succeeded. Leave the original working tree on `codex/package-ios-unsigned-20261224` intact. It includes local diagnostics, uncommitted edits and two locally untracked renderer modules already included in the test commit. Do not push that whole working tree. The local upstream tag `v1.2.17` points to `47a45e0` and must stay separate.

Use `.tmp/packages/MuFlow-1.2.17-test/MuFlow-iOS-1.2.17-unsigned.ipa` (24) and `MuFlow-Android-1.2.17-debug.apk` (17) in the same directory. Both checksums match. The packaged Web UI passed 40 WebKit checks and 39 Chromium checks, with five platform-specific skips. No real device test or installation in this phase. See the final section of `docs/muflow/SESSION_STATE.md` for the source changes, validation commands, logs, hashes and limitations.

Next, wait for the user's personal iPad signing and test feedback. Keep Back on both platforms. Preserve the prior decision to skip further Android frame profiling. No merge, tag, release signing or publication without fresh explicit authorization.

## Historical handoff, 2026-12-29 — Back behavior accepted, frame optimization skipped

Read the last sections of `docs/muflow/ANDROID_NAV_PERF.md` and `docs/muflow/SESSION_STATE.md`. Preserve all existing uncommitted work on `codex/package-ios-unsigned-20261224`. No installation or publication is pending. The user has accepted the current Android Back behavior as usable and asked to skip further work on frame pacing. Do not continue the Android return-frame investigation unless the user explicitly reopens it. Preserve the 265 ms slide, original shadow, Liquid Glass and opt-out, 78% dock, tab fade, focus and app data.

- Finished the consecutive form analysis. The highest native span on the second return often occurs later than the largest presentation gap. Removed trial J's whole-app opacity hint from `src/renderer/App.tsx` and `src/renderer/styles/mobile.css`. It reduced late work but increased the median peak on the first subsequent Home visit from 149.6 to 197.0 ms. Do not reinstate that experiment. Kept the device and early dock style fixes.
- In `src/renderer/RouteSettings.tsx`, `RouteSettings` saves the confirmed count on departure to Settings via `PageMemory.saveRouteGroupCount` in `src/renderer/page-memory.ts`. `MobileRouteLink` in `src/renderer/MobileRouteList.tsx` uses this during the first read only. The generic hint no longer replaces the group count at focus. `e2e/mobile.spec.ts` covers changed counts, fresh results, read failure, layout and motion. Updated both documents above and `tasks/todo.md`.
- D is the saved reference in `.tmp/return-trace/dock-bundle`. N is `dist-mobile/` with `App-CZcyfNWz.js` and the same `index-i3stKQ6E.css`. Chromium and WebKit both failed the new focus check against D. On the phone all 12 N returns matched the count at focus versus zero D. The untraced scrolled Settings median peak was 199.1 → 196.4 ms. The preceding form peak rose from 136.9 to 154.9 ms. The traced Settings peak rose from 218.4 to 245.4 ms. This fixes the description. The frame-pacing effort is closed as skipped at the user's request. The behavior is accepted as usable, with intermittent long frames still present.
- Passed `npm.cmd run build:mobile`, `node scripts/mobile-bundle.mjs verify`, `npm.cmd run typecheck`, 10 unit tests and 82 focused mobile Playwright cases with two WebKit skips. See `.tmp/return-trace/verify-count.ps1` for selections. `.tmp/return-trace/count-image.ps1` compared 14 identical Chromium captures. A Home-only pilot failed to navigate back to Settings on reload and was discarded. The corrected script opens Settings first. Earlier shell warning handling and a scratch helper encoding error were fixed before the successful reruns. The three manifests for D, J and N each verified 276 assets.

Further profiling and frame optimization are skipped per the user's request. Leave the source, local bundle and installed APK as-is. Resume this investigation only if the user asks to reopen it.

## Historical handoff, 2026-12-29 — Dock padding is in place before Settings focus

Continue from the last sections of `docs/muflow/ANDROID_NAV_PERF.md` and `docs/muflow/SESSION_STATE.md`. Preserve all unrelated work on `codex/package-ios-unsigned-20261224`, including the separate device markers, episode focus, Liquid Glass and opt-out, 78% dock, fade, 265 ms View Transition and original shadow. The old light reveal, altered switch borders with an app layer and inline icon sprite are rejected. No installation or publication is pending.

In `src/renderer/App.tsx`, `AppContent` now sets the dock style attribute with `useInsertionEffect` before `PageScroll` reads layout. The regression in `e2e/mobile.spec.ts` measures padding, marker state and saved offset when the manage link receives focus. The interrupted switch experiment and its test have been removed. The final mobile stylesheet matches the pre-experiment reference. The new code is in source and `dist-mobile/`. The authorized phone still has debug 1.2.16 / 16 `832B4C7C0AA0`, which includes episode focus but neither of the two recent layout changes. The WebView samples used in-memory fixtures only.

The compiled B → D comparison lowered median peak frame spans on direct Settings returns from 246.7 to 200.7 ms. The old capture still has four document tasks. In a separate two-step return the Settings peak fell from 248.7 to 191.2 ms, but the gap to the preceding presentation was essentially unchanged and the form → list peak increased. Long frames remain. Typecheck, mobile build, bundle verification, four Liquid Glass unit checks and git diff --check passed. The final browser selection passed 80 tests with two platform skips. The session record includes commands and exclusions. The phone finished on Home with glass enabled, no ADB forwards and seven non-cache hashes unchanged.

1. Run `python .tmp/return-trace/stages.py webDraw-1798541090962` and `python .tmp/return-trace/both.py webDraw-1798541090962`. Treat D as the new baseline. Sample 1 lacks a scheduler wake for post-ready attribution. The scheduling and native frame durations overlap.
2. Run `python .tmp/return-trace/form_visits.py webPairquiet-1798541189407 webPairquiet-1798541348652`. In the second form return the median peak rose 101.7 to 129.1 ms while the longest submission was 90.9 vs 89.3 ms. Check samples 2, 3 and 5. The second return can peak three rows later. For the Settings path, compare captures 1, 4, 6 and 7 on D. Check shared-image allocation and raster flush timing during the first post-ready WebView draw and the final repaint after the transition. Compare each buffer with the preceding two rows and its actual presentation. Never assign decoder time by tile size or unmatched ID. Keep any new experiment separate until both return paths and entry are verified.
3. For further authorized device work, inspect `.tmp/return-trace/pre.ps1`, `validated.mjs`, `scrolled.mjs` and `twice.mjs` before sampling. The guards check the specific phone, build, transport, refresh, WebView, and seven stored files. Recheck the bundle names before reuse. No detailed invalidation tracing (prior WebView crash), device setting changes, private data, replacement APK, signing or publication.

## Historical handoff, 2026-12-29 — Settings return layout fixed locally, long frames remain

Read the last section of `docs/muflow/ANDROID_NAV_PERF.md` and `docs/muflow/SESSION_STATE.md` before continuing. Preserve the uncommitted work on `codex/package-ios-unsigned-20261224`, including episode focus, Liquid Glass and its opt-out, the 78% dock, tab animation, route View Transition and original shadow. The light-reveal comparison was already rejected. No installation or publication is pending.

This pass split the `data-bottom-nav` layout effect from the device markers in `src/renderer/App.tsx` (`AppContent`). The old cleanup removed `data-mobile` and `data-form-factor` while `PageScroll` measured and restored focus. Restoring them restarted opacity transitions on the app background and four Settings groups. Added the `mobile Back keeps the phone layout` regression in `e2e/mobile.spec.ts`. Other product changes in the working tree predate this pass.

The phone still runs 1.2.16 / 16 debug `832B4C7C0AA0`, including the episode fix. Only `dist-mobile/` and local test files were rebuilt. The new layout fix was sampled in memory in that WebView. Never assume the installed APK contains this new change. This session's authorization was for sampling on the same phone with fixture data, without installation or changes to user data or device settings.

Both compiled-bundle comparisons improved median peak frame spans when returning to Settings (351.0 → 279.7 ms and 353.5 → 266.2 ms). The new build still reached 336.0 ms. The diagnostic shadow removal was discarded. The missing-fence pilot and mismatched raster IDs cannot support per-layer timing. Typecheck and mobile build passed. Chromium/WebKit gave 57 passes and three platform skips, then 18 passes in the supplemental selection. See the session record for commands. Phone left on Home with glass enabled, seven non-cache hashes unchanged and no ADB forwards.

1. From the project root run `python .tmp/return-trace/webreport.py webquiet-1798538870513 webSF-1798538967611` and `python .tmp/return-trace/producer.py sf-1798538228343 sched-1798538329262`. Review `collect.mjs`, `producer.py` and `pre.ps1` under the same ignored folder. The last file checks the previous installed hash and transport. Check the current device and authorization before any new device test. The harness expects specific App chunk names.
2. Look at the remaining delay **before** the View Transition update callback, then the long WebView draw after ready. Match each native frame to the main surface and inspect the two rows before the peak. Keep unmatched decoder IDs out of per-layer CPU totals. Avoid detailed invalidation tracing, which previously crashed this WebView. No WebView, display or thermal changes.
3. Keep diagnostics separate from production edits. Require repeated native and presentation checks, stable focus and unaltered glass and animation. Do not remove the shadow or change the return motion on the strength of a single diagnostic.

## Historical handoff, 2026-12-29 — Episode focus restored, route pacing remains open

The Android phone now runs .tmp/return-focus/MuFlow-debug.apk, MuFlow 1.2.16 / 16, SHA-256 832B4C7C0AA0F4443377A3BF707C74FCA3721807B1D5CEFEA6309A0301D0FB80. Installed with adb install -r over the prior authorized build. The signing certificate matches, and firstInstallTime remains 2026-12-24 11:55:15. The phone finished on Home with Liquid Glass on and no ADB forwards. User state and its backup are unchanged. Home and metadata caches updated during normal startup. No provider or user library changes were made.

src/renderer/pages.tsx now restores episode-trigger focus in a layout effect after React removes inert from the playback body. Focus, close button, Back, Escape, selected-episode changes, and reduced motion have browser regressions. The installed Android fixture review confirmed focus on 全部选集 in 3/3 Back closes while inline playback continued and the video remained stationary. Evidence is .tmp/glass-swipe/review/episode.json.

The proposed Android-phone route light reveal was removed after interleaved on-device A/B showed no consistent improvement over the existing View Transition. On Settings return, median peak rAF intervals were 198.3 ms for the current View Transition and 181.6 ms for the light reveal. Native frame maxima and over-50 ms counts were neutral or worse for the treatment. Route return stutter remains unresolved. Preserve the existing animation and Liquid Glass, and avoid claiming that navigation is smooth. A/B timing evidence is local at .tmp/return-focus/phone-ab.json.

Checks passed with npm.cmd run typecheck, npm.cmd run build:mobile, focused mobile Chromium/WebKit E2E (17 passed, one expected WebKit skip), Android asset sync (276 files), JDK 21 :app:assembleDebug, v2 certificate verification, focused native Android fixture review, and git diff --check. The existing large-chunk warning and Git line-ending notices remain. No release signing or publication occurred.

Next, pursue a new route-return trace that attributes a specific app operation before changing the animation. Keep phone data and Liquid Glass unchanged. No further device session is pending.

Resume prompt: Read HANDOFF.md and docs/muflow/SESSION_STATE.md. Continue MuFlow's Android route-return frame investigation without repeating the rejected light-reveal A/B. Keep the verified episode focus restoration, existing Liquid Glass, user data, and current uncommitted changes intact.

## Historical handoff, 2026-12-29 — Android in-place update and motion review

Installed the local MuFlow Android debug APK `.tmp/glass-swipe/MuFlow-debug.apk` (1.2.16 / 16, SHA-256 prefix `2B3E29CE26C4`) over `E6D6521D095F` on the authorized phone. Verified all nine app storage files before launch and all seven non-cache files after testing. The phone returned to normal Home with Liquid Glass enabled and no ADB forwards. No installation remains pending. No product code was changed in this review.

The focus finding and route-frame evidence in this historical review are resolved or superseded by the current handoff above. See the new session-state entry for the verified focus fix and the remaining frame-pacing limitation.

## Historical handoff, 2026-12-29 — Search, Liquid Glass and mobile transitions

The new local debug APK is `.tmp/glass-swipe/MuFlow-debug.apk` (1.2.16 / 16, SHA-256 prefix `2B3E29CE26C4`). Its v2 signature and matching debug certificate were checked. This pass did not access a device. The last verified installed package was `E6D6521D095F`. Preserve the existing uncommitted changes. The latest request restores icon-only search modes and adds glass to search actions, About sheets and route creation. Keep controls over the video plain. Home, category and library swipes now preview the real adjacent page. Back reveals the prior page, and the episode picker slides down.

See the last section of `docs/muflow/SESSION_STATE.md` for files, checks, limitations and the optional next step. The packaged UI passed 99 focused browser cases with three platform skips. The preview MP4 and overview PNG are in `.tmp/glass-swipe/`. If separately authorized for a phone update, recheck device identity, installed APK and certificate first. Preserve user data. Older install scripts reference previous builds.

## Historical handoff, 2026-12-29 — Android UI review fixes

The local Android debug build is `.tmp/phone-fixes/MuFlow-debug.apk` (1.2.16 / 16, SHA-256 prefix `E6D6521D095F`). It fixes the stale undo notice, person heading, touch targets, long route heading and recommendation error. Its signing certificate matches the previously tested build `825E940101D5`. The comparison in `.tmp/phone-fixes/MuFlow-Android-UI.png` uses Chromium and fixture data. See the final section of `docs/muflow/SESSION_STATE.md` for the checks.

The package was installed in place on the authorized Android phone with `adb install -r`, retaining the original first-install time and app data. The installed APK hash matches the local build. The on-device fixture recheck passed in both Liquid Glass states for undo recovery, person heading spacing, settings touch targets, carousel targets, route heading wrapping, recommendation retry, and plain player surfaces. Evidence is `.tmp/phone-fixes/device-review.json`. Preserve existing work and the plain player styling. A live-provider test was not performed.

## Historical handoff, 2026-12-29 — Android phone appearance review

Installed the requested `.tmp/library-swipe/MuFlow-debug.apk` (1.2.16 / 16, SHA-256 prefix `825E940101D5`) in place on the authorized phone and verified the installed hash. The phone is back on Home with Liquid Glass enabled as before. No installation or publication is pending. Local comparison report at `.tmp/phone-ui-review/MuFlow-Android-Review.html`. See the latest section of `docs/muflow/SESSION_STATE.md` for findings and limitations. No product code edits in this review.

If fixes are requested, prioritize the stale removal toast after undo, the spacing between the avatar and name on the person page, and the small settings and undo targets. Preserve the plain playback controls and the existing worktree. Use fixture records for mutation tests. Earlier device preflights reference older hashes.

## Historical handoff, 2026-12-29 — Search labels, page swipes and library editing

The local Android debug 1.2.16 / 16 package is `.tmp/library-swipe/MuFlow-debug.apk` (SHA-256 prefix `825E940101D5`). Its certificate matches the previous debug package `78CEEE1CBE73`. No device was accessed or updated in this pass. See the last entry of `docs/muflow/SESSION_STATE.md` for changes and checks. Preserve the working tree. For a separately authorized Android check, verify the installed version and signature first, keep app data and use fixtures for deletion tests.

## Historical handoff, 2026-12-29 — Search, episode alignment and route actions

Completed and verified on the authorized Android phone. MuFlow debug 1.2.16 / 16 (`78CEEE1CBE73`) replaced `64025CB0A347` in place. No install is pending. See the last section of `docs/muflow/SESSION_STATE.md` and the local phone captures at `.tmp/route-finish/MuFlow-Android.png`. Keep the existing working tree and the plain controls over video. For any separately authorized phone test, check the installed build first with `.tmp/route-finish/post.ps1` from the project root. Older checks target earlier packages.

## Historical handoff, 2026-12-29 — Detail controls and notifications

The earlier Android debug APK `.tmp/detail-glass/MuFlow-detail-debug.apk` (`64025CB0A347`) was present on the phone before the latest update. Its detail and notification changes are included in the current build. The previous verified device build `68DBCF3C3444` is preserved locally at `.tmp/detail-glass/previous.apk`.

## Historical handoff, 2026-12-29 — Plain mobile video controls

Completed and installed in place. The current Android debug build is 1.2.16 / 16, SHA-256 prefix `68DBCF3C3444`. Keep Liquid Glass outside the video. See the final section of `docs/muflow/SESSION_STATE.md` for implementation, test results and the local screenshot overview. Preserve the current working tree. No further installation is pending. Before any separately authorized phone test, verify the device and installed build using `.tmp/player-visual/installed-pre.ps1` from the project root. The older preflights and one-time installation scripts below are historical.

## Historical handoff, 2026-12-29 — Android outgoing dock color

**Completed for this pass by user acceptance.** The user considers the outgoing dock color and press-release alignment a worthwhile completed optimization. Overall frame pacing still has occasional long frames. If work resumes, the next goal is continued optional profiling on the same authorized Android phone. Keep Home, Channel, Library and Settings functional, preserve the 78% glass dock and opt-out, press and lens, fades, scrolling, focus, filter swipes, inert hidden pages, pagination, reduced motion and carousel. The current fix synchronizes the outgoing color and the release. Long frames remain. This is a follow-up within an existing phase. Read AGENTS.md, docs/muflow/DEVELOPMENT_PLAYBOOK.md, the latest docs/muflow/SESSION_STATE.md and the final sections of docs/muflow/ANDROID_NAV_PERF.md including “Control for the measurement stylesheet”. Check the existing dirty tree on codex/package-ios-unsigned-20261224. Do not discard earlier uncommitted work. All older preflight and install instructions below are historical.

### Device boundary and build

- Before **each** phone test from the project root run `$ErrorActionPreference='Stop'; & .tmp/nav-perf/color-pre.ps1` and stop on failure. Only the same authorized phone and MuFlow are in scope. Preserve app data. No system WebView upgrade, display or thermal changes, detailed invalidation tracing (previous crash), private content collection, release signing, publication, Git push or ReelNest edits. WebView 131.0.6778.260, 60 Hz, thermal status 3 conflicts with cool HAL values.
- Installed debug 1.2.16 / 16 in place, matching android/app/build/outputs/apk/debug/app-debug.apk SHA-256 `B3B0B2513CFA998109C6FA3B9C7B877B34C470ED9652E78A3334ECB4C0F08BB1`. Old APK saved at ignored .tmp/nav-perf/installed-3d08f64346cf.apk. First installation unchanged. Do not rerun the one-time installer. Final Home at zero scroll, glass enabled, lens centered, carousel running, no probe, override, dialog or ADB forwards. Four original links restored. No device files left from the last trace block.

### Changes and checks

- Updated src/renderer/styles/liquid-glass.css for unpressed, unselected Android phone glass .bottom-nav__item duration (140 → 110 ms). The motion layer keeps the instant press and reduced motion. Extended “Android bottom navigation releases a tapped item during the lens glide” in e2e/mobile.spec.ts. Updated both documents above and this handoff. No production wrapper, stacking or carousel change this pass.
- `npm.cmd run test:e2e:mobile -- --grep 'Android bottom navigation releases' --workers=2` failed on the old bundle on both engines (0.14 instead of 0.11). `npm.cmd run typecheck`, `npm.cmd run build:mobile`, focused mobile Playwright (47 passed, one Android gesture skipped on WebKit), `.tmp/nav-perf/color-checks.ps1` (276 assets, JDK 21 offline debug assembly, v2, 277 APK Web entries), repeated extracted bundle selection (40/40) and in-place install passed. Exact selections and logs in .tmp/nav-perf/color-*.log. `node .tmp/nav-perf/clock-review.mjs review` passed all four tabs, a 271.3 CSS px filter swipe, 500 px Home restoration, lens, fade, inertness, pagination and natural carousel advance. `node .tmp/nav-perf/color-clean.mjs` and `git diff --check` passed with existing Git line-ending warnings.
- In three installed reverse blocks event separation fell from 32.3 to 0.3 ms (within one nominal refresh on 9/72 vs 72/72). Android jank 141/1,137 vs 145/1,135. Sampled rAF maximum reached 140.1 ms. Native peak 209.3 ms entering Channel. Results are specific to dock feedback. The previous agent found removing even an empty stylesheet could induce extra Home paint. Keep the test sheet present from before warm-up until after the final sample. Do not repeat the discarded hero gradient, background, stacking, broad material, permanent item layers or retained offscreen page experiments.

### Optional follow-up if the user resumes profiling

1. From the root use `$ids='1798522334888','1798522422036','1798522514368'; python .tmp/nav-perf/color-report.py @ids; python .tmp/nav-perf/peak-stage.py @ids; python .tmp/nav-perf/earlier-frame.py @ids`. In all five installed switches over 100 ms, look **two rows before** the peak. Prior issue-to-submit time overlapped 74.8–120.1 ms of the next row's sync wait. Do not add overlapping times. Inspect 1798522422036 sample 12, 1798522334888 samples 28 and 51, and 1798522514368 samples 36 and 48. Zero rAF columns in the quiet block are missing data.
2. After preflight, use the steady-sheet color-raster.mjs and color-join.mjs as templates to capture a warmed series on the installed APK. Example `node .tmp/nav-perf/color-raster.mjs live,live,live,live 1030 quiet tap`. Inspect the issue interval two rows before a long frame and match its actual surface buffer, raster IDs and thread activity. In .tmp/nav-perf/tap_join.py the eligible frame is a timing bound. In tap_raster.py the current interval is the first eligible frame, which may differ from the earlier interval. Reject incomplete or unmatched samples. Keep only timings and layer labels.
3. For the independent Library problem run `python .tmp/nav-perf/row-stats.py 1798522602111` and `python .tmp/nav-perf/browse-stats.py 1798522659197 1798522745355`. The row-ab.mjs experiment kept a separate item layer on all four tabs and cleared the late dock repaint, but worsened Settings → Home jank. Do not ship it unchanged. Consider isolating the item group only while Library is active. Verify unchanged link, label and icon rectangles, Settings entry and Home returns, both directions and all four tabs in alternating untraced runs, then remove every override. Keep the installed build until a repeatable gain and regression checks justify another in-place update.

## Historical handoff, 2026-12-28 — Android dock release

**Navigation frame pacing remains open.** The goal is smooth switching between Home, Channel, Library and Settings on the authorized Android phone. Preserve app data, Liquid Glass and its opt-out, the 78% dock, press response, gliding lens, incoming fades, scroll and focus restoration, horizontal swipes, inert pages, pagination, carousel and reduced motion. Read AGENTS.md, docs/muflow/DEVELOPMENT_PLAYBOOK.md and the last sections of docs/muflow/SESSION_STATE.md and docs/muflow/ANDROID_NAV_PERF.md. Inspect Git status and diff on `codex/package-ios-unsigned-20261224`. Keep earlier uncommitted work. This is a follow-up within the existing mobile phase.

### Current device and limits

- Before each phone test run `$ErrorActionPreference='Stop'; & .tmp/nav-perf/tap-pre.ps1` from the repository root. Stop on failure. Older preflights expect old hashes. Only the same Android phone and MuFlow are in scope. No WebView update, display or thermal changes, private content capture, detailed invalidation tracing (prior native crash), release signing, publishing, pushing or ReelNest edits.
- Installed MuFlow debug 1.2.16 / 16 in place over FCE446D15CAD. First installation unchanged. The phone and `android/app/build/outputs/apk/debug/app-debug.apk` matched SHA-256 `3D08F64346CFCF9017B66F11CAF9D9C36BFA5E46DD44305BA40CE719F92A2C94`. Previous package saved in ignored `.tmp/nav-perf/installed-fce446d15cad.apk`. Do not rerun the one-time installer. Portrait, WebView 131.0.6778.260, 60 Hz. Thermal status 3 still conflicts with current HAL readings.

### Work and checks

- Completed the earlier timer analysis. `python .tmp/nav-perf/browse-stats.py 1798516456696` gives 90/507 vs 90/522 janky frames, previous timer vs fresh. The fresh interval fixes unwanted early slide changes. The five installed gaps over 50 ms were all on Home returns. Excluded sample 15 for invalid native timing.
- `BottomNav` in `src/renderer/App.tsx` tracks Android touch targets, clears on cancel and marks a successful normal-motion glass tap. `src/renderer/styles/liquid-glass.css` runs `mobile-tab-release` with the existing 110 ms curve from 0.94 to normal scale, avoiding WebView's delayed release of `:active`. `e2e/mobile.spec.ts` tests the release order, repeat taps, keyboard, reduced motion and glass opt-out. Updated both documents above. No page snapshot, navigation delay or extra route change.
- New regression failed on the old compiled bundle in both engines. The click event alone did not identify touch on WebKit. Used pointerdown and fixed the test listener types. `npm.cmd run typecheck`, `npm.cmd run build:mobile`, focused mobile Chromium/WebKit selection (47 passed, one platform skip), `.tmp/nav-perf/tap-checks.ps1` (276 synced files, JDK 21 offline debug build, v2 verification and 277 Web entries), extracted APK selection (40/40, repeated with opt-out coverage after another typecheck) and in-place installation passed. See ignored `.tmp/nav-perf/tap-*.log`. The phone review `node .tmp/nav-perf/clock-review.mjs review` passed all four tabs, 274.5 px swipe, 500 px scroll restoration, inertness, lens centering, Settings fade, pagination and natural carousel advance after about seven seconds.
- Do not repeat the down/up handler or CSS-only active-state animation. The former increased Android jank and the latter missed or canceled half its releases. See the measurement ledger for the before-install click trials `1798517139107` and `1798517203391`. Keep the tap feedback results separate from overall jank and presentation timing.

### Installed measurements and next steps

In `.tmp/nav-perf/tap-ab.mjs`, `live` is the installed build and `priorTap` temporarily restores the earlier scale and disables the release animation. Four post-install groups had no native exclusions. Median pointerup to item completion fell from 305.3 to 172.6 ms, with 2/60 vs 60/60 releases ending before the lens. The tapped full circuit had 40/264 vs 32/258 janky frames, but p90 maximum rAF gaps rose from 66.7 to 77.4 ms. The paired block still reached 153.8 ms on Home ? Channel. The six-pair follow-up worsened median maximum gaps on Channel ? Home from 41.7 to 66.2 ms. See the ledger before drawing conclusions. `git diff --check` passed with existing line-ending warnings. Final `tap-pre.ps1` and `node .tmp/nav-perf/tap-clean.mjs` confirmed Home at zero scroll with the timer running, lens centered, glass on, no temporary styles, no probe or dialog. Zero ADB forwards.

1. Run `python .tmp/nav-perf/release_stats.py 1798517588136 1798517697958 1798517773563 1798517861157` from the project root. Repeat with `browse-stats.py` and `tap_stages.py`. First block is quiet, so ignore its zero rAF values. The last script excludes 19, 27 and 30 in the third block for lack of a following frame. In sample 28 the third frame spent 158.9 ms issuing to submission, overlapping most of the next frame's 141.4 ms sync wait.
2. Use the existing guarded probes as templates for a low-overhead timing join with SurfaceFlinger, without detailed invalidation tracing. For the first two Home frames distinguish issue to submission vs submission to GPU completion. The latter was 58.6 ms median on selected Channel returns but only 2.2 and 3.5 ms on the two Settings return blocks. Check actual origin, input duration, press-only frames and the selected buffer IDs. Include a Library ? Settings control as jank rose on both full circuits. No unverified causal attribution.
3. Test a new narrow change only after finding the costly operation. After preflight use `node .tmp/nav-perf/tap-ab.mjs live,priorTap,priorTap,live,priorTap,live,live,priorTap 1230 quiet press` for a 95 ms press control or `1230 raf` for short taps, and check both directions with `1030 raf press`. These compare the existing tap fix only. Recheck hidden pages, restoration, horizontal swipe, press, lens, carousel and reduced motion before retaining another change. Finish on clean Home. No release action.

## Historical handoff, 2026-12-28 — Android carousel on returning Home

**Still open.** Goal is smooth Android phone bottom navigation across Home, Channel, Library and Settings. Keep the appearance, glass opt-out, moving lens, press response, fade, scroll and focus restoration, horizontal filter swipes, inert pages, pagination, carousel and reduced motion. Read AGENTS.md, the playbook, the final sections of docs/muflow/SESSION_STATE.md and docs/muflow/ANDROID_NAV_PERF.md, and check the branch and dirty tree first. Preserve previous work on `codex/package-ios-unsigned-20261224`. The previous handoff's Home layout, Settings selectors, Library indicator and pagination fixes are included in this build.

### Device and package

- Before **each** phone test, run `$ErrorActionPreference='Stop'; & .tmp/nav-perf/clock-pre.ps1` from the repository root. Stop on failure. The older preflight scripts check superseded hashes. The existing permission covers only this Android phone and MuFlow. Preserve its data. No device settings, WebView upgrade, detailed invalidation tracing (prior crash), private content capture, release signing, push, publication or ReelNest changes. Thermal status 3 differs from cool HAL readings.
- Installed MuFlow debug 1.2.16 / 16 with `adb install -r`. First installation unchanged. Both installed and local `android/app/build/outputs/apk/debug/app-debug.apk` are SHA-256 `FCE446D15CADBE08E3F2E0D2E578706A0D3EFD18DAA547320FF74FAEFF62EE70`. The previous install was saved at `.tmp/nav-perf/installed-c2a11dbfd9fc.apk`. WebView 131.0.6778.260, 60 Hz. Scratch files are under ignored `.tmp/nav-perf/`.

### Changes and checks

- The retained Home clock could expire during the first few hundred milliseconds of a return. `src/renderer/styles/mobile.css` cancels the hidden `.hero__timer` animation only on `[data-keep-layout]`, preserving the slide and giving it a new seven seconds when visible. Frequent switches can keep one slide selected longer. `e2e/mobile.spec.ts` shares `openPhoneCarousel` and checks the hidden clock, current slide and next advance. Updated both documents above. This is a follow-up within an existing phase.
- `npm.cmd run test:e2e:mobile -- --grep 'Android mobile carousel gives' --workers=2` failed on both old bundles (one surviving clock). `npm.cmd run typecheck`, `npm.cmd run build:mobile`, the focused selection in `clock-green.log` (45 passed, one platform skip), `clock-checks.ps1` (Android sync 276, JDK 21 offline :app:assembleDebug, v2 verification, 277 packaged entries), and the repeated extracted-Web selection (36/36, `clock-apk.log`) passed. `clock-install.ps1` was a one-time update for the old hash. Do not rerun it. `node .tmp/nav-perf/clock-review.mjs review` passed the swipe (266.2 CSS px), 500 px Home restoration, all four pages, idle sentinel, inertness, lens, fade and a natural advance after about seven seconds.
- Run `python .tmp/nav-perf/clock_stats.py 1798516008897 1798516063120 1798516386498`. The middle block used the previous APK and a temporary restart. The last used the installed behavior vs temporary `previousTimer`, without rAF callbacks. With 200 ms left on the paused timer, both blocks had 8/8 early advances before and 0/8 after. The later native frame peak median fell from 60.9 to 39.8 ms in the last block. Fewer frames were drawn. This does not imply lower overall jank or faster first paint.
- The interrupted whole-page lock test stopped after five circuits. A fresh comparison, shelf and poster visibility, narrower blur rules, native CSS layers and delayed dock color did not justify changes. See the ledger. Run `python .tmp/nav-perf/route_stats.py 1798515397519` for the pre-fix trace. Median click → active on Home → Channel was 2.0 ms vs 33.5 ms through the first paint. Style took 18.3 ms. This is renderer timing only.

## Historical handoff, 2026-12-28 — Android Home layout

**Open.** The installed change improves the typical Settings → Home return. Home exits and long frames remain. Preserve the four tabs, current visual design, lens and press response, scroll and focus restoration, filter swipes, hidden-page inertness, carousel, reduced motion and Liquid Glass opt-out. Check `AGENTS.md`, the development playbook, the latest sections of `docs/muflow/SESSION_STATE.md` and `docs/muflow/ANDROID_NAV_PERF.md`, and the dirty tree on `codex/package-ios-unsigned-20261224`. Preserve earlier uncommitted work. This is a follow-up within an existing phase.

### Phone and build

- Use **`.tmp/nav-perf/home-pre.ps1`** before any device test. It checks the authorized phone model, MuFlow foreground, version and first installation, the installed hash, 60 Hz and WebView 131.0.6778.260. Stop on failure. The earlier `installed-pre.ps1` checks a superseded package. The same Android phone and MuFlow are the full scope of the existing device permission. Preserve data. Do not change device settings, record private content, use detailed invalidation tracing, sign a release, publish, push or modify ReelNest. Thermal status 3 is inconsistent with the current HAL temperatures.
- Installed debug 1.2.16 / 16 by in-place replacement. SHA-256 `C2A11DBFD9FCA42314458F84D10AE35EC5E2D8AD957C9892E071F10C450CA0A2` matches `android/app/build/outputs/apk/debug/app-debug.apk`. First installation unchanged. Former install saved at `.tmp/nav-perf/installed-474efafc0c28.apk` and the earlier uninstalled local build at `.tmp/nav-perf/local-f0f4ccb35631.apk`.

### Code and verification

- `src/renderer/App.tsx` (`AppContent`) and `src/renderer/styles/mobile.css` keep only visited Android phone Home laid out when inert is available. The hidden page keeps its top inset, pauses the carousel and cannot receive focus or taps. Other pages still use display none. Kept the interrupted Settings selector changes in App, mobile CSS and `src/renderer/styles/liquid-glass.css`. No speedup attributed to those selectors. The installation also includes the earlier `PagedGrid` and `Tabs` fixes.
- Updated `e2e/mobile.spec.ts`. Both engines failed the new hidden Home assertions on the old bundle. Typecheck, mobile build, 43 focused Playwright checks with one Android-only gesture skipped on WebKit, Android asset sync (276), JDK 21 offline debug build, v2 signature check, APK Web asset verification (277) and 32/32 repeated checks using the extracted assets passed. Logs and scripts under ignored `.tmp/nav-perf/` include `home-checks.ps1`, `home-install.ps1`, `home-*.log` and `home-review.mjs`. Initial native review passed a 272.7 CSS px swipe, 500 px scroll restoration, lens, Settings fade, hidden tabs, idle pagination and carousel.
- `python .tmp/nav-perf/render-stats.py 1798465351449` shows the renderer was mostly running before raster on the slow returns. Use `python .tmp/nav-perf/browse-stats.py 1798466181845 1798466266913` for the **installed** comparisons. Here `before` hides Home with display none, `live` is packaged behavior. Four-tab p90 of the per-switch maximum rAF gaps improved 82.6 → 66.0 ms and jank 67/395 → 59/386. The peak rose to 122.7 ms. Direct Home → Settings got slower. `python .tmp/nav-perf/home-main.py 1798466327502` shows lower layout costs on returns but higher style counts on exits. Excluded one sample. See the ledger for rejected experiments and distinctions between renderer timing, Android jank and presentation.

## Historical handoff, 2026-12-28 — Android GPU waits and Library indicator

**Open.** Android phone navigation still has long Home and Channel frames. Keep the four tabs, scroll restoration, filter swipes, carousel, reduced motion, Liquid Glass and its opt-out. The target is repeatably smooth interaction on the phone. Read `AGENTS.md`, `docs/muflow/DEVELOPMENT_PLAYBOOK.md`, the last section in `docs/muflow/SESSION_STATE.md` and “Android navigation and RenderThread scheduling” at the end of `docs/muflow/ANDROID_NAV_PERF.md`. Check Git status and diff. Preserve all previous uncommitted changes. This is a follow-up within a phase.

### Packages and constraints

- The existing authorization covers only the same Android phone and MuFlow. Keep its data. Installed debug 1.2.16 / 16 SHA-256 `474EFAFC0C28B7C236EA875DAA0439182F9E537A05FBDC58375546F579F594C5` has the Settings fade. The saved copy is `.tmp/nav-perf/installed-474efafc0c28.apk`. Use **`.tmp/nav-perf/installed-pre.ps1`** before any phone test. The older nav-pre script compares against a local build that has changed. Stop on a preflight error. Do not upgrade WebView 131.0.6778.260, change the display from 60 Hz, change thermal settings, reset app data, record private content, sign a release, publish, push or touch ReelNest. Cached thermal status 3 conflicts with current HAL values. Do not enable detailed WebView invalidation tracing, which crashed the process previously.
- New local debug APK `android/app/build/outputs/apk/debug/app-debug.apk` SHA-256 `F0F4CCB3563133B106E30C0513B0F90AF63856D9E9E93FB95F392C26A4ECC443` includes both corrections below. It supersedes local pagination-only `F6F301DEEF89`. Neither was installed. Keep the measured baseline on the phone until a repeatable improvement justifies replacing it in place.

### Work and verification

- `src/renderer/pages.tsx` (`PagedGrid`) hides the status while idle. `src/renderer/components.tsx` (`Tabs`) preserves the measured Library indicator position across hidden resize notifications and batches both reads. `e2e/mobile.spec.ts` adds regressions for both. Each failed on both engines before its fix. First typecheck for the indicator test needed an HTMLElement type. Final `npm.cmd run typecheck`, `npm.cmd run build:mobile` and focused `npm.cmd run test:e2e:mobile` passed (43 passed, one Android-only swipe skipped on WebKit). `.tmp/nav-perf/tab-checks.ps1` ran Android sync (276), JDK 21 offline `:app:assembleDebug`, v2 signature check and `node scripts/mobile-bundle.mjs verify-apk` (277). Logs `.tmp/nav-perf/tab-*.log`. The earlier interrupted session's pagination build also passed. See the two docs above. No measured speedup claimed for these correctness fixes.
- The installed build reset the Library indicator from 40 to 0 CSS px on hide and back to 40 on return. A temporary measured-width override eliminated its transient layer and one flush in both traces. Overall jank 53/408 vs 59/397, so do not ship an override. The earlier idle spinner AX trial and this indicator trial are temporary controls, not tests of the installed new code.
- In two scheduling blocks, RenderThread spent most of the longest Home draw asleep. WebView's GPU thread woke it in all 16 selected draws in the second block. In a separate synchronized trace, nearly all GPU thread sleep within those waits on the first eligible Home and Channel buffers occurred during shared image creation (80.6 and 31.1 ms medians). Two of 16 joins were invalid. Exclude incomplete frames, unmatched raster IDs and missing wakes. Timings overlap. Never attribute an allocation to an element just by size or infer GPU saturation. The first eligible buffer is a timing bound. The view trace category is required for WebView draw markers on this phone.
- Rejected the full-screen background changes, 2D track, frame stacking, top indicator layer, suppressing the Home caption entrance, grouping the empty Library entrance and changing play-button shadows. A smaller outer shadow worsened the untraced Home peak from 82.3 to 115.4 ms and total jank from 52/397 to 64/405. The combined capture saves filtered main-surface events and selected timing data and removes the device trace. All diagnostic scripts and captures are under ignored `.tmp/nav-perf/`.
- Verified 20/20 repeated tests on the actual Web assets extracted from the local debug APK via `PANDA_E2E_MOBILE_BUNDLE=.tmp/nav-perf/tab-verified-web`. The new-build `navfinal-review.mjs` sentinel check correctly rejected the old APK. The applicable `node .tmp/nav-perf/fade-review.mjs review` passed with a 265.5 px Channel swipe, 500 px Home restoration, centered lens, inert hidden pages and running timer. Phone back on Home at zero scroll, glass on, no overrides, ADB forwards or matching trace files. Installed hash and first-install time unchanged. `git diff --check` passed with line-ending warnings.

### Next steps

1. Run `python .tmp/nav-perf/nav_sched.py 1798460937159 1798461037331` and `python .tmp/nav-perf/sync_stats.py 1798461394883` from the root. Inspect `sync-split.mjs`, `sync-extract.py`, `nav_sched.py` and `sync_stats.py`. They join the app GPU thread, RenderThread and SurfaceFlinger. Sample 10 lacked a wake and sample 11 lacked the ordered presentations. The earlier launch without the view category was discarded.
2. Run `python .tmp/nav-perf/sync_routes.py 1798462299071` and `python .tmp/nav-perf/ordinal.py 1798461394883 1798462299071`. The Channel association with preceding dock work persists at the same image size and ordinal but total preceding flush time differs. On Settings → Home frames 35539 and 35601 the active mark to first raster task took 94.9 / 88.4 ms vs 25.5 / 25.1 ms on 35660 and 35725. Investigate renderer main and compositor scheduling in that early interval. The old capture only retained app process threads, so extend the timing extractor to select the renderer threads identified by the click and compositor submission events. Repeat the 1030 route with the same guards. Do not change clock, thermal, display or WebView settings.
3. Test a narrow visible-preserving change only if the evidence supports it. Alternate order on the same APK and compare quiet native frames and untraced rAF separately in both directions and full circuits. Verify scroll, swipe, hidden pages, lens, indicator and carousel. Clean temporary state and return to Home. Keep release and device settings unchanged.

## Historical handoff, 2026-12-28 — Android Settings fade

**Open.** The goal is repeatably smooth Android phone bottom navigation on all four tabs. This section supersedes the older package, instructions and next steps below. The Settings improvement is installed and validated. Home and Channel still have long frames. Avoid a zero-drop claim.

Read `AGENTS.md`, `docs/muflow/DEVELOPMENT_PLAYBOOK.md`, the last section of `docs/muflow/SESSION_STATE.md` and the section “Android phone Settings fade and destination drawing” in `docs/muflow/ANDROID_NAV_PERF.md`. Check Git status and diff first. Preserve previous mobile work. This is a follow-up within the existing phase, so `tasks/todo.md` stays at major-phase level.

### Current state and constraints

- The authorized Android 15 phone runs MuFlow 1.2.16 / 16 debug, SHA-256 `474EFAFC0C28B7C236EA875DAA0439182F9E537A05FBDC58375546F579F594C5`. Installed with `adb install -r` over `347E2F6945DB`. First-install time unchanged. Verified against the local APK after all probes. Phone left on Home at scroll zero, carousel running, centered lens, Liquid Glass enabled with 78% dock tint, no test state, ADB forwards or matching trace files.
- Keep existing device authorization limited to the same phone and app. Preserve data. Do not update Android System WebView 131.0.6778.260, change display (60 Hz) or thermal settings, sign releases, push, publish or touch ReelNest. Check foreground, hash, version and rate before tapping. Cached thermal status 3 conflicts with cool current HAL readings. No private content, URLs, serials or credentials in evidence. Do not enable detailed invalidation tracing (prior native crash). Exclude samples with unmatched raster IDs, missing frames or ineffective overrides.

### This continuation

- `src/renderer/styles/mobile.css` adds `will-change: opacity` to the active Android phone Settings wrapper under normal motion. The rule sits next to `mobile-tab-arrive`. No hint for a hidden page or reduced motion. `e2e/mobile.spec.ts` extends “Android bottom navigation fades only the incoming channel or settings viewport”. Updated the two documents above and this file. No other production edits this pass.
- Both engines failed the new active hint check on the old compiled bundle. Ran `npm.cmd run typecheck`, `npm.cmd run build:mobile`, focused `npm.cmd run test:e2e:mobile` (37 passed, one WebKit platform skip), eight settled Settings screenshot comparisons (pixel-identical), `npm.cmd run sync:mobile:android` (276 assets), JDK 21 `.\android\gradlew.bat -p android --offline :app:assembleDebug`, `apksigner verify --verbose` (v2), `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` (277 entries), in-place install, native swipe (266.2 px), Home scroll restoration (500 px), all four tabs and `git diff --check`. All passed after rebuilding. Local scripts and logs are under ignored `.tmp/nav-perf/` including `fade-checks.ps1` and `fade-review.mjs`.
- Six warmed full circuits per condition with native taps on the installed APK, prior CSS temporarily restored vs installed. Library → Settings Android p90 77 → 63 ms and jank 14/90 → 9/91. Across the circuit 71/385 → 53/395 janky frames. The p90 of per-switch maximum rAF gaps stayed at 66.1 ms, Home peak increased from 66.7 to 81.9 ms. Both paired route orders also improved Settings entry p90. Settings exit was mixed. The separate raster trace confirmed the five late viewport flushes after the fade (median 27.7 ms) disappeared in all four installed trials. First presentation did not improve reliably. The Home stacking and caption opacity hint trials regressed on the circuit and were removed. Do not repeat these or the earlier rejected material, motion and retained-page trials.
- The first layer capture pilot stopped on a missing initial tree. Keeping the observer across switches fixed it. The split trace matches new layer IDs, raster and decoder IDs, first activation and first destination flush to SurfaceFlinger buffers by layer, frame, buffer ID and monotonic clock. This can exclude early press frames and give the earliest plausible destination presentation. It cannot prove exact pixels. Last two direct Channel → Home traces had 33–37 ms production, no overlapping shared image creation and click-to-presentation near 142 ms. Earlier Settings → Home traces showed 79.8 ms median shared image creation overlap. Width and height alone cannot identify the owner.

### Next three steps

1. From the root run `python .tmp/nav-perf/group_stats.py 1798455920268 1798455977990 1798456128371`, `python .tmp/nav-perf/summary.py 1798455977990`, `python .tmp/nav-perf/tail.py 1798456068504` and `python .tmp/nav-perf/destination.py 1798455322216 1798456384116`. Inspect `windows_dock.py` and `linked_stats.py`. Compare Home frames 4287 and 4317 against 6728, 6787, 6851 and 6916. The latter were measured on the preceding APK and from a different source page.
2. After rest and preflight, use `node .tmp/nav-perf/fade-split.mjs live,live,live,live 1030` for interleaved Channel → Home and Settings → Home on the same installed build. Keep first and second production windows separate, look beyond them when both are early, and break queue-to-presentation down by available acquire/latch/fence events. Use timing only. `image-keys.mjs` lists the safe field names. No direct resource ID was found for shared image creation. Do not infer a CSS cause from overlap alone.
3. Only if evidence supports another narrow visible-preserving change, compare untraced warmed taps in both directions and full circuits using `fade-reverse-rim-ab.mjs` and independent presentation checks via `fade-reverse-rim-present.mjs`. Order is a comma-separated list and the second argument is the route sequence. Here `prior` restores only the previous Settings hint and `live` is the installed build. Guard effective styles, lens, input, scroll and hidden page behavior. Clear temporary state and finish on Home.

## Historical handoff, 2026-12-28 — Android bottom navigation after the dock update

**Still open.** The user wants Android bottom navigation to feel smooth without dropped frames. Keep the measured gains, verify the entire four-tab circuit with repeated native taps, and preserve the design, lens and press motion, cache, scroll restoration, accessibility, swipe behavior, carousel and Liquid Glass opt-out. Do not declare this fixed while long frames remain.

This section replaces all previous package and next-step instructions below. The installed debug package is MuFlow 1.2.16 / 16, SHA-256 `347E2F6945DBE46A8B3D0B7A33635F040780BBDCD4EC10670766799C56AAE293`. The phone and local APK matched after the last trace. Replaced intermediate package `F923C9F19208` in place. The first-install time was unchanged. The authorized phone was left on normal Home at the initial scroll offset with the carousel running, the lens centered, glass enabled, no temporary style, no ADB forwards and no remaining MuFlow trace files. Preserve data. Do not update Android System WebView 131.0.6778.260 or change the 60 Hz display or thermal settings. No publication, release signing, Git push or edits to ReelNest.

Read `AGENTS.md`, `docs/muflow/DEVELOPMENT_PLAYBOOK.md`, and the final sections of `docs/muflow/SESSION_STATE.md` and `docs/muflow/ANDROID_NAV_PERF.md` first. Check the existing dirty tree. Do not revert the previous mobile work. The phase tracker stays at major-phase level.

### What changed and passed

- `src/renderer/styles/liquid-glass.css` uses direct Android gradients equal to `--lg-sheen` and `--lg-lens-bg` on `.bottom-nav` and `.bottom-nav__lens`. Removed the Settings-only box shadows that resized both layers. Settings now uses the normal deeper outer shadow and lens rim. Kept its lighter text and icons. The 78% tint, motion and shared iOS materials remain.
- `e2e/mobile.spec.ts` has new Android gradient and shadow regression tests. Both failed against the respective old bundles. Updated both documents above and this handoff. Other modified source files were already present.
- `npm.cmd run typecheck`, `npm.cmd run build:mobile`, focused `npm.cmd run test:e2e:mobile` (31 passed, one WebKit skip for an Android gesture), the 320/393 CSS px visual check, `npm.cmd run sync:mobile:android` (276 assets), JDK 21 `.\android\gradlew.bat -p android --offline :app:assembleDebug`, `apksigner verify --verbose` (v2), `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` (277 entries), `adb install -r`, hash verification and `git diff --check` passed. First launch had a transient dialog. Rechecked after it disappeared. A native swipe moved the filter 266.2 px and Home retained a 500 px scroll offset. The original positions were restored. Local scripts and logs are under ignored `.tmp/nav-perf/` including `rim-checks.ps1`, `rim-green.log`, `review.mjs` and `dock-diff-after-rims.png`.
- The previous interrupted measurement left temporary probe state, which was removed. A further intermediate four-tab run stopped at the page/timing guard. The final runs below completed. A broad cleanup check hit a protected subdirectory. Checking the exact MuFlow output pattern succeeded. Avoid detailed invalidation tracing, which triggered a native WebView crash earlier. Never accept unmatched renderer/decoder IDs or unverified overrides.

### Evidence and limits

- On the final APK, six warmed circuits per condition (24 switches each), `original` temporarily restored the old gradient variables and Settings shadows and `live` used the installed CSS. Median maximum rAF gaps in ms were Channel 55.3 → 32.6, Library 66.0 → 28.2, Settings 48.55 → 49.6, Home 115.5 → 66.35. Android p90 rose from 71 to 83 ms on Settings. Across all routes p90 of the per-switch maximum gaps fell from 116.7 to 66.5 ms. Android counted 62/368 → 56/392 janky frames. The final Home peak was 98.3 ms with nine Home intervals over 50 ms. In a different six-pair test `previous` restored just the prior Settings shadows. Home returns improved from 85.65 to 49.8 ms.
- A separate light trace matched all 32 first queued buffers to their first presentation. The first three presentations were earlier on Home, Channel and Library, but the first frame can be press feedback. The next Channel buffer took 54.5–67.6 ms to produce in all four traces. Two Home samples had first-to-second presentation gaps of 170.7 and 154.4 ms. The other two stalled during first production.
- Do not repeat the failed all-shadow restoration, permanent item layers, offscreen page retention, broad material removal, immediate label colors, grouped caption shadow or lens-off trials. See the full ledger for caveats.

### Next three steps

1. From the root run `python .tmp/nav-perf/group_stats.py 1798453515196 1798453561798`, `python .tmp/nav-perf/summary.py 1798453561798`, `python .tmp/nav-perf/present_stats.py 1798453651799` and `python .tmp/nav-perf/second_frame.py 1798453651799`. Inspect Channel samples 104, 116, 124, 128 and Home samples 107, 119, 127, 131. Use the two production windows separately.
2. After rest and a foreground, package and refresh check, use the existing light probe as the starting point. Correlate the first destination raster with the first and second presented frames using device monotonic time and matched layer/frame/buffer IDs. Keep only timing and layer labels. Check the Library → Settings p90 regression independently before another CSS change. Do not use real viewing data or record private content.
3. Use `reverse-rim-ab.mjs` for untraced native taps and `reverse-rim-present.mjs` for the separate light trace. The order argument is a comma-separated list of conditions and the second argument is the route sequence, e.g. `1230`. Check both directions and the full circuit. Keep a change only if it repeatedly improves timing and preserves behavior. Remove temporary state and return to Home.

## Historical notes — Android Home caption, prior package DA84497A64E0

- This pass changed `src/renderer/styles/mobile.css` (Android phone `.m-hero__caption` has a 3 px offset and 8 px far shadow plus the original contact shadow, and the hidden cached Home timer explicitly pauses) and `e2e/mobile.spec.ts` (mobile carousel shadow, caption animation and timer resumption). Updated both documents above and this handoff. The major-phase tracker stays unchanged.
- Captures matched WebView `RasterTask` layer IDs to decoder flushes during Perfetto main-surface buffer production. Four Home caption flushes dropped from 23.1–43.8 to 1.1–1.7 ms across builds. The dock item or dock background layers now have the highest accumulated flush time on all eight new traces. That time may extend past first presentation.
- On the installed package with temporary old shadow vs normal CSS, six warmed cycles each gave median maximum gaps of 99.0 vs 66.0 ms for Channel → Home and 132.7 vs 82.5 ms for Settings → Home. Home → Channel worsened from 37.2 to 66.3 ms. The second, full four-tab block gave 149.3 vs 99.5 ms for the Home return but still peaked at 166.7 ms, with an increased Home jank fraction. Channel worsened from 49.5 to 66.1 ms. No claim of smooth navigation is supported.
- `npm.cmd run typecheck`, `npm.cmd run build:mobile`, the focused `playwright.mobile.config.ts` run (25 passed, 1 WebKit platform skip), `npm.cmd run sync:mobile:android` (276 assets), JDK 21 `.\android\gradlew.bat -p android --offline :app:assembleDebug`, `apksigner verify --verbose`, `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` (277 entries), `adb install -r` and APK hash comparison passed. The first Chromium run caught the old shadow, the next exposed a hidden timer reporting running, and both passed after the final build. The phone ended on Home with Liquid Glass enabled, no temporary style, forwards or device trace files. WebView 131.0.6778.260, 60 Hz and first-install time were unchanged.
- Local ignored evidence lives in `.tmp/nav-perf/`. Use `python .tmp/nav-perf/linked_stats.py 1798450079259 1798450935203` and `python .tmp/nav-perf/group_stats.py 1798450532879 1798450857707 1798450976003` from the root. In the linked reports, `orig` means no override on the APK under test. The earlier trace group used the old package and the later group used the installed package. See `MuFlow-caption.png` for the fixture comparison. Discarded series 1798450146905 and 1798450838395 failed override checks. Never rely on injected CSS without a computed-style assertion. Do not ship the grouped drop shadow, immediate color swap or previous offscreen/lens experiments.

### First three steps

1. Review the last two sections of the measurement ledger. Run the local analysis commands above. Compare dock item and background flushes within the actual first dequeue/queue window vs the later animation tail for Home → Channel. Check which frames were presented by buffer and frame number. Exclude traces with mismatched raster IDs.
2. After rest and a foreground/60 Hz check, use the local `linked2.mjs` probe on the same authorized phone to narrow dock invalidations during the first draw. Only try one visible-preserving change at a time. Keep all controls, press feedback, colors and gliding lens. Preserve the current shared WebView.
3. Use `reverse.mjs` as the template for paired and full-route native tap checks. Verify both directions, Android p90 and janky frames, plus first presentation. Clear any temporary overrides and return to Home. Rebuild and reinstall only for a repeatable improvement, with focused carousel, hidden-page, navigation and swipe checks.

## Latest completed work

### Android device acceptance, 2026-12-28

The authorized in-place installation and page review are complete. This supersedes the earlier pending-install notes below. The installed 1.2.16 / 16 debug APK matches the latest local APK (SHA-256 prefix `4B361CFA9795`). First-install time is unchanged. The phone is back on the normal Home page, with Liquid Glass enabled and no test overrides active. No runtime or display setting was changed.

Read the last sections of `docs/muflow/SESSION_STATE.md` and `docs/muflow/ANDROID_NAV_PERF.md`. The local review is `.tmp/accept-1228/MuFlow-review.html` and the separate recording is `.tmp/accept-1228/MuFlow-Android.mp4`. Test media, library entries, search and batch operations used in-memory data. The regular and DRPY forms were tested without submitting. No production change was made in this pass.

That acceptance left frame pacing unresolved. The later retained-surface comparison and reversion are recorded in the final performance follow-up below. Keep the current appearance, scroll restoration, swipe behavior and shared WebView.

### Final performance follow-up, 2026-12-28

The Android-only retained browse-surface candidate was measured and removed. It kept the previous Home or Channel page displayed offscreen for direct browse-tab switches. The preceding package and candidate package were compared with the native ADB tap harness at 60 Hz. Candidate results did not beat the preceding package consistently. Full-cycle Channel median maximum gaps were 114.9 ms before and 132.1 ms with the candidate. Home was 165.6 ms before and 166.6 ms with the candidate. The candidate also added a longer-lived rendered surface, so it was reverted.

The final source keeps the bounded cached tab identity, inert hidden pages, hidden-page `PageScroll` guards, batched channel-indicator reads, and the existing Liquid Glass materials. It no longer keeps a hidden browse page laid out offscreen. The final build passed typecheck, mobile build, 14 focused Chromium/WebKit navigation checks, Android sync of 276 assets, offline debug assembly, APK v2 verification and 277 packaged Web entries. It was installed in place with SHA-256 `13D584DD23F36002D2FD517B9A7AE632034D068083E7D76398F65E6C5021084E`. Version 1.2.16 / code 16 and first-install time remained unchanged.

The final three-cycle full-route sample reached Home 181.5 ms, Channel 33.3 ms, Library 65.9 ms and Settings 65.9 ms maximum gaps by route. A separate three-cycle Home and Channel sample reached Home 181.4 ms and Channel 49.6 ms. Home still has a long tail, so the navigation is not fixed. The device stayed on WebView 131.0.6778.260 and 60 Hz. Liquid Glass stayed enabled with the Android dock at 78 percent tint and no backdrop sampling.

The next step is a narrow Home first-visible raster or GPU trace after device rest. Do not add another material or layer change without a repeated visible-preserving gain. Read the latest sections of `docs/muflow/SESSION_STATE.md` and `docs/muflow/ANDROID_NAV_PERF.md` before continuing.

### Earlier build notes

The button Liquid Glass follow-up is complete. Secondary `.btn` and `.icon-btn` controls receive painted crystal material on mobile, selected and pressed states use the mint lens, primary actions remain solid, and disabled actions remain opaque and readable. The episode jump submit action is explicitly marked primary after a cascade regression was found and fixed. The newest local APK has not been installed. The full mobile suite passed 220 checks, with 20 platform skips. Typecheck, mobile build, focused button checks, screenshot gallery checks, Android debug assembly, APK v2 verification and all 277 Web entries passed. See the final section of `docs/muflow/SESSION_STATE.md`, `.tmp/selective/buttons-final-board.png` and `.tmp/selective/mobile-buttons-final.log`. Next, check the paused player, inline episodes and both route add states on Android only with explicit authorization.

## Previous readability and navigation work

The 2026-12-28 readability pass is complete in the workspace and local debug APK. It has not been installed. See the final section of `docs/muflow/SESSION_STATE.md` and the major-phase entry in `tasks/todo.md`. Keep the changes to `src/renderer/styles/liquid-glass.css` and `e2e/mobile.spec.ts` when resuming the separate performance work below. Generic button glass had overridden the primary fill. The add form's local accent also turned the submit button white. Preserve the paired mint fill and dark text, flat episode viewport, opaque episode sheet and distinct unchecked state.

Verified with `npm.cmd run typecheck`, `npm.cmd test -- tests/liquid-glass.test.ts` (4 passed), `npm.cmd run build:mobile`, the focused `playwright.mobile.config.ts` selection (67 passed, 3 WebKit skips), `npm.cmd run sync:mobile:android`, offline `:app:assembleDebug`, `apksigner verify --verbose` and `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` (277 entries). The screenshot comparison is `.tmp/clarity/MuFlow-comparison.png`. For on-device visual acceptance, confirm explicit authorization covers the new build, then check the inline episode preview and both add buttons. The device install mentioned below predates this pass.

The Liquid Glass switch and incoming Android phone tab transitions were updated, tested and installed in place. See the final sections of `docs/muflow/SESSION_STATE.md` and `docs/muflow/ANDROID_NAV_PERF.md` for changed files, commands, results, and the phone measurements. The switch was restored to enabled. The older general navigation investigation below remains open. Avoid viewport translations that break horizontal swipes, simultaneous outgoing and incoming pages, full-screen transition snapshots and shared WebView changes. Next, compare first-visible raster work on Home and Channel against the four-route run in `.tmp/glass-perf/finalNav.json`. Retain the current cache, dock and scroll behavior.

## Goal and acceptance

The user asked to diagnose, record, optimize, and repeatedly retry until Android phone bottom-navigation switching has no perceived stutter or dropped frames. This is unfinished. Continue using the connected Android phone, preserve its app data, keep the switch and page behavior correct, and do not call it fixed without repeatable same-condition measurements and an on-device check. Do not ask the user to operate the phone as a substitute for the authorized ADB work.

## Current checkout and changes

Project root is `C:\D\A_code\MuFlow`. Read the repository instructions and current state first. Current uncommitted files observed at handoff time are:

- `src/renderer/App.tsx`: removed the 190 ms overlapping entering/exiting tab-page transition. The visited page cache remains. No Android-only uncached branch remains.
- `src/renderer/styles/liquid-glass.css`: ongoing existing mobile Liquid Glass work plus Android backdrop-sampling overrides and a selective Settings-control inset-rim override. Preserve the existing gradients, rims, motion preference, iPad blur, and user opt-out. Do not add broad visual reductions based on an unisolated metric.
- `src/renderer/styles/mobile.css`: existing mobile UI changes. Do not discard or rewrite them.
- `e2e/mobile.spec.ts`: existing mobile tests plus transition assertions, a repaired `evaluateAll` argument, and platform-specific switch style checks.
- `docs/muflow/SESSION_STATE.md`: existing work and the new investigation note.
- `tasks/todo.md`: existing phase status. This performance follow-up is not a new major product phase.
- `docs/muflow/ANDROID_NAV_PERF.md`: durable measurement ledger and uncertainty notes.

Do not revert unrelated Liquid Glass changes. Inspect `git diff` before editing. Keep `.tmp/nav-perf/` scratch files local. Do not record the phone serial, secrets, viewing history, or personal data.

## Device and validation facts

- Connected device: Xiaomi 22041216C, Android 15, 1080 × 2460. `adb` is `C:/E/dev-tools/android-sdk/platform-tools/adb.exe`.
- `dumpsys display` shows an active render rate of 60 Hz, so its nominal frame interval is 16.67 ms. Recheck this at the start of each controlled run.
- Installed debug package is `app.muflow.mobile`, version 1.2.16 / code 16. It was updated with `adb install -r`. First-install time remained 2026-12-24 11:55:15. Existing app data was preserved.
- `npm.cmd run typecheck` passed.
- `npm.cmd run build:mobile` passed.
- `npm.cmd run sync:mobile:android` verified 276 Web assets.
- From `android/`, JDK 21 was selected with `JAVA_HOME=C:/E/dev-tools/jdk-21`, `:app:assembleDebug` passed, and APK install succeeded.
- Focused mobile Chromium and WebKit E2E selection passed 12/12. The retained test log is `.tmp/nav-perf/e2e-rerun.log`.
- `git diff --check` passed.

## Evidence and discarded approaches

Read `docs/muflow/ANDROID_NAV_PERF.md` before further profiling. Tool and trace files are under `.tmp/nav-perf/`.

- Historical baseline file `.tmp/nav-perf/baseline-gfxinfo.txt` reports 39.55% janky frames and 121 ms p90. It was not collected with the later harness and is not a controlled comparison.
- The four-tab harness is `.tmp/nav-perf/probe.mjs`. It taps Home, Channel, Library, and Settings. It records frame-gap samples, long tasks, gfxinfo, and thermal output. Several `.json` and `-gfx.txt` files contain separate trial names.
- The native-Android-only uncached experiment was reverted. Channel revisits produced 215–297 ms frame gaps.
- Keeping hidden pages in GPU layers and `content-visibility`/containment variants were also inconclusive or worse. Global shadow removal and animation suppression are diagnostic overrides only and were not kept as production edits.
- A short WebView trace, `.tmp/nav-perf/current-trace.json`, contains concentrated GPU command submission and raster synchronization events. This does not identify one proven CSS cause or establish that the GPU is saturated.
- `dumpsys thermalservice` reports stale cached CPU/GPU temperatures around 92.8 and Thermal Status 3, while its current HAL CPU/GPU readings are around 26.4. Treat thermal data as conflicting. Several variants differed materially between runs. No tuning outcome has a trustworthy controlled win yet.
- No dropped-frame-free claim is warranted. Do not silently change screen refresh rate or force a thermal override to make a benchmark look better.

## First steps for the next session

1. Read `AGENTS.md`, `docs/muflow/DEVELOPMENT_PLAYBOOK.md`, `docs/muflow/SESSION_STATE.md`, `docs/muflow/ANDROID_NAV_PERF.md`, and the current `git status`/diff. Check that the phone is still connected. Recheck active refresh mode and current thermal readings. Preserve all current edits.
2. Rework the harness to clearly separate first visit and warmed cached switching, mark each tap with its own timestamps, include route identity, and write refresh/thermal state for each trial. Rest the phone and collect at least three identical warmed runs. Compare per-route medians and p90 frame gaps instead of one whole-session gfxinfo percentage. Avoid benchmarking while the browser E2E suite or an Android build is stressing the device.
3. Inspect short traces around only the slow routes. Choose one narrow, Android-only material/compositor adjustment only if evidence and repeated measurements support it. Keep the tab cache, scroll restoration, BottomNav lens behavior, content, accessibility, iPad look, and all desktop/TV behavior. Add a focused regression assertion, run relevant checks, rebuild/install in place, and repeat the on-device trial. If no safe material-preserving change has a stable gain, report the limitation accurately.

## Continuation findings, 2026-12-27

- The requested Home → Channel and Library → Channel traces are in `.tmp/nav-perf/route-trace-*.json`. One click dispatch was 21.5 ms. GPU tasks included shared-image creation around 19–26 ms and a command task around 49 ms, plus raster and image-decode activity. These are correlated costs, not a proven unique root cause.
- The Channel page has 496 descendants, 30 complete images, and 9 geometrically visible images. The GPU may recreate texture resources when a hidden page is shown even if its DOM and image resources remain cached.
- A 12-sample current-vs-lens-transition-off run did not establish a reliable win. Median p90 gaps were 27.4 vs 27.6 ms. Maxima and counts over 50 ms were noisy. Keep the production lens behavior unchanged.
- ADB taps go through the same Android and WebView click route as finger input. The sampler records in-page animation-frame gaps while the tap-triggered route runs. It does not mask frame drops, though it does not measure tactile perception.
- The device currently uses WebView 131.0.6778.260, Android 15, and Mali-G610 MC6. Chrome Android stable 159 was released December 17, 2026. The Google Play listing for Android System WebView also shows December 17, 2026 as its latest update date and lists bug fixes and performance improvements. Chrome and WebView are separate listings, so Chrome's release does not establish the package available to this device. An official WebView update is a strong next diagnostic, but it has not been installed because it changes the shared runtime used by other apps. The user was asked whether to authorize that update.
- Live thermal HAL readings are cool at roughly 24–26 °C. Cached `dumpsys thermalservice` entries still show old high temperatures and status 3, so keep them distinguished.

## Updated first steps

1. Leave Android System WebView at its current version. The user declined a system update.
2. Correlate the latest GPU command waits with first-visible Channel posters using route-specific trace slices. Keep the already completed lens and page-entrance animation comparisons as diagnostics, and avoid broad overrides.
3. Test one narrowly scoped image/raster optimization only if the trace supports it, then run browser regression checks and a same-condition on-device sample. Do not claim resolution while long Channel frames remain.

## MuFlow-only continuation, 2026-12-27

- The user declined a shared Android System WebView update. Do not update it. Continue within MuFlow.
- In `src/renderer/App.tsx`, the channel indicator now batches `offsetLeft`/`offsetWidth` and scroll geometry reads before style writes. Its initial sync now comes from `ResizeObserver` after layout instead of a synchronous call in `useLayoutEffect`. The observer watches the navigation and its links. A focused Playwright assertion covers read/write ordering and indicator alignment.
- Focused Chromium and WebKit tests passed 8/8. Typecheck, mobile build, Android sync (276 assets), Android debug assembly, and in-place install passed. First-install timestamp is still 2026-12-24 11:55:15.
- Six post-change route traces measured Home -> Channel click dispatch 18.12–18.67 ms and max Layout 5.24–5.50 ms, and Library -> Channel 19.02–20.18 ms and max Layout 5.28–5.43 ms. One earlier Library trace was an 83.90 ms click outlier and 16.60 ms max Layout, so the original sample is too small for a precise gain claim.
- End-to-end rAF sampling did not improve reliably. Compared with the immediately preceding batched-read version, p90 medians changed from 25.1 to 37.7 ms for Home -> Channel and from 26.8 to 30.0 ms for Library -> Channel. Frame maxima still reached 115–271 ms. Keep the synchronous-layout reduction documented as partial, and do not claim the navigation is smooth.
- Latest traces still show large GPU command waits up to about 198 ms. The next step is to trace and test the first visible Channel poster/image raster path inside the app. Avoid more broad animation overrides. Preserve the bottom-nav cache, scroll restoration, Liquid Glass appearance, opt-out no-dimming behavior, app data, and all non-mobile product behavior.

## Known failures and constraints

- Earlier Playwright failures were fixed. They came from passing a variable inside the page-evaluation closure rather than as its second argument, and from expecting Android's custom Settings switch rim to exactly match the iOS dock lens. The focused suite now passes 12/12.
- No repeatable improvement has been established for a particular CSS change. The prior 39.55% figure and later numbers are not an equivalent before/after pair.
- Do not reintroduce animated overlap or uncached native Android tab pages. Do not modify `C:\D\A_code\ReelNest`.
- Preserve the user-authorized device app and its local data. No signing, release publication, or Git push was authorized.

## Completion response needed

Once the requested work is genuinely done, update `docs/muflow/SESSION_STATE.md`, `docs/muflow/ANDROID_NAV_PERF.md`, and only then the phase tracker if the change is a major phase. The response must state actual before/after methodology, residual limitations, commands and results, recommend the next action, and include a copy-ready session continuation prompt. Do not state “zero dropped frames” from an inconclusive short sample.

## Latest implementation and validation, 2026-12-27

- `src/renderer/App.tsx` now preserves a cached tab's React page element when its logical `pageMemoryKey` is unchanged. It only replaces the entry when the route key changes, and it excludes loading and error states from the retained-tab mode.
- `src/renderer/styles/mobile.css` no longer dims `.bottom-nav__item` to opacity 0.6 during a touch. `e2e/mobile.spec.ts` checks the no-darkening behavior while the item is held.
- Typecheck passed. Focused mobile Chromium and WebKit checks passed 6/6. Mobile build passed. Android sync verified 276 assets. Android debug assembly and in-place installation passed.
- The final controlled warmed run is `.tmp/nav-perf/controlled-cache-final.json` with gfxinfo in `.tmp/nav-perf/controlled-cache-final-gfx.txt`. Route maximum frame gaps were Home 66.6, 66.7, 83.4 ms, Channel 164.9, 183.2, 230.7 ms, Library 33.3, 33.4, 49.4 ms, and Settings 33.1, 82.3, 82.4 ms. Do not claim the navigation is fully smooth. Channel still has unresolved long-frame spikes on this device.
- The final app data was preserved. No release signing, publication, Git push, phone reset, refresh-rate change, or thermal override was performed.

## First steps after handoff

1. Read the updated `docs/muflow/ANDROID_NAV_PERF.md` and verify the device has rested.
2. Capture short route-specific traces for Home to Channel and Library to Channel with the final build.
3. Inspect one measured Android-only decoration or image/raster path at a time. Keep the cache, scroll restoration, Liquid Glass palette, iPad blur, and desktop/TV behavior unchanged.

## Continued app-only diagnostics, December 27, 2026

- Do not upgrade Android System WebView. The user declined. The device preference for Liquid Glass was restored to enabled after the no-glass probe, and existing app data stayed in place.
- Corrected warmed A/B probes keep the production BottomNav lens transition. Diagnostic traces are under ignored .tmp/nav-perf/. Home -> Channel still shows 99–316 ms maximum rAF gaps and Library -> Channel 232–330 ms on this 60 Hz device.
- Hiding the Channel filter panel reduced one Home -> Channel block to 32.9–66.2 ms maximum gaps and one Library -> Channel block to 66.1–94.3 ms. This is localization evidence only. It removes necessary controls and is not a valid shipped fix. Gradients off, crisp-only chip rims, mask removal, paint containment, row-layer promotion, poster hiding, image transition removal, and entrance-animation removal did not beat run variance consistently.
- Latest short traces report click dispatch at 18.95 and 18.67 ms, and a GPU command interval up to 112.9 ms on Library -> Channel. Correlating PaintImage node IDs identified 11 card image nodes but no filter/sort control owner for the long wait. Root cause remains unisolated.
- Validation this continuation: npm.cmd run typecheck passed; focused mobile Playwright suite passed 6/6 across Chromium and WebKit; git diff --check passed with only existing LF/CRLF warnings. No production source was changed or APK installed.
- The no-glass device probe restored the original enabled preference and read dock opacity as 1. WebView did not report :active during captured pointerdown, so the physical finger-state comparison is incomplete. The browser held-button regression passed on both engines.
- Next steps: run more narrowly filtered trace slices and identify exact renderer/GPU frame ownership if possible; keep changes out of production until a visible-preserving variant clears repeated run noise. Preserve the phone data and no-glass opt-out regression.

- Expanded trace review found the Library -> Channel 112.9 ms GPU command interval starting about 86.5 ms after click, overlapping repeated raster Flush events. Home -> Channel showed repeated shared-image creation around 3-14 ms and raster flush activity. Different traces have different event mixes. These overlapping events identify the renderer/GPU synchronization path as a target but do not prove GPU saturation or one CSS owner.

## UI-wide navigation follow-up, 2026-12-27

- Three warmed, interleaved Home -> Me, Home -> Settings, and Home -> Channel samples show maximum frame gaps of 29.3-66.1 ms for Me, 82.2-89.0 ms for Settings, and 264.1-363.4 ms for Channel. Me's first sample is an outlier. Channel has the largest repeatable long tail, and Settings confirms the reported stutter also affects another UI page.
- Same-harness marked traces show GPU command intervals up to 129.35 ms on Settings and 180.12 ms on Channel. Longest renderer-main RunTask values were 21.18 ms and 31.15 ms. Channel also had a 23.78 ms click EventDispatch and 13.24 ms UpdateLayoutTree. These overlapping intervals do not identify one root cause.
- Artifacts: `.tmp/nav-perf/ui-switch-samples-1798380160006.json`, `.tmp/nav-perf/marked-home-to-settings-1798380196807.json`, and `.tmp/nav-perf/marked-home-to-channel-followup-1798380252857.json`. Full details are in `docs/muflow/ANDROID_NAV_PERF.md`.
- No production source changed. WebView 131.0.6778.260, 60 Hz mode, app data, and installed package were left unchanged. HAL temperatures were cool while thermalservice's cached CPU/GPU temperatures and status remained inconsistent.
- Next, investigate whether a lower-overhead compositor or raster trace can attribute the waits to a stable layer. Keep all optimizations diagnostic until they beat repeated run noise and preserve the visible UI.
## Time-valid trace mapping follow-up, 2026-12-27

- A diagnostic harness now requests `DOM.describeNode` when `PaintImage` events arrive. Channel trace `.tmp/nav-perf/marked-live-map--channel-tv-1798380379581.json` contains 422 PaintImage events / 153 unique IDs, with 137 IDs resolved and 16 failures. Some resolved nodes are hero and card images. Filter chips were not prominent in this time window.
- Settings trace `.tmp/nav-perf/marked-live-map--settings-1798380401921.json` contains 53 PaintImage events / 29 IDs, with 2 IDs resolved and 27 failures. It cannot support surface attribution. The harness adds CDP work during trace capture, so its 99.5 ms Channel and 75.8 ms Settings GPU maxima are diagnostic only and do not compare against the rAF measurements.
- No production code changed. The mapping neither proves a poster cause nor excludes filters. Keep Android System WebView, user data, package, and display state unchanged.
- Next, investigate whether a lower-overhead compositor or raster trace can attribute the waits to a stable layer. If it cannot, keep the result unresolved and retain no speculative optimization.
- During the longest instrumented GPU wait, Channel overlapped 16 raster Flush events and no PaintImage event. Settings overlapped 14 raster Flush events and one `card__media` PaintImage. This keeps raster synchronization in scope without proving any particular image or control is the cause.
## Hidden Library tab route work fix, 2026-12-27

- In `src/renderer/pages.tsx`, removed the cached `LibraryPage`'s `useRoute()` subscription. It used to rerender on every unrelated tab switch and re-key/remount `LibraryResults` with the global route key. `AppContent` now passes its existing `scrollKey` to `LibraryPage`, and `LibraryResults` uses that stable Library page key. `/me` vs `/me/history` still gets separate keys.
- `e2e/mobile.spec.ts` captures the Library result DOM identity through Settings and Channel switches. Rebuilding the old behavior makes the Chromium assertion fail. The fixed bundle passes focused Chromium/WebKit navigation checks 6/6. The cache test now waits for the initial tab cache before tapping to avoid its startup race.
- Typecheck, mobile build, Android sync (276 assets), Android debug assembly, and `adb install -r` passed. Installed version is 1.2.16 / code 16, with firstInstallTime still 2026-12-24 11:55:15. User app data was retained. Android WebView and display mode were unchanged.
- Two post-fix warmed phone blocks show Channel maximum frame-gap median 264.35 ms vs 300 ms in the preceding three-sample block. Post-fix Channel still reached 316.7 ms, and Settings/Me maxima were noisy. This removes confirmed redundant hidden-page work but does not prove overall UI switching smooth.
- Artifacts: `.tmp/nav-perf/ui-switch-samples-1798380160006.json` before, `.tmp/nav-perf/ui-switch-samples-1798381598959.json` and `.tmp/nav-perf/ui-switch-samples-1798382347365.json` after. Full comparisons are in `docs/muflow/ANDROID_NAV_PERF.md`.
- Next, rerun identical warmed route-order samples after device rest, then continue with the remaining Channel GPU/raster wait. Preserve System WebView, phone data, and visual behavior. Do not retain speculative CSS experiments.
## Hidden cached-page scroll work fix, 2026-12-28

- Read `docs/muflow/ANDROID_NAV_PERF.md` for the full evidence ledger. Workspace contains pre-existing Liquid Glass and navigation changes. Preserve them.
- `src/renderer/App.tsx` now checks the nearest `.mobile-tab-page` wrapper before `PageScroll` performs scroll geometry reads, reports scroll state to `AppContent`, or saves position during route departure. Hidden page callbacks were doing unnecessary work and could replace the visible page's topbar state or saved scroll anchor.
- `e2e/mobile.spec.ts` contains three added tests. Two fail against the old `dist-mobile/` bundle and all three pass after rebuilding. Focused Chromium/WebKit page-switch selection passed 12/12.
- Passed `npm.cmd run typecheck`, `npm.cmd run build:mobile`, `npm.cmd run sync:mobile:android` (276 assets), Android `:app:assembleDebug`, and `adb install -r`. Current device remains on WebView 131.0.6778.260 and 60 Hz. First-install time remains 2026-12-24 11:55:15, preserving user data.
- Three warmed interleaved samples before/after this fix show median maximum gaps Me 66.1/66.0 ms, Settings 131.8/99.0 ms, Channel 164.8/247.7 ms. Samples are small/noisy. Channel still reached 181.4-248.1 ms after the fix, so do not claim the UI stutter is resolved.
- Filter offscreen display and visibility experiments showed no repeatable win. No production CSS override remains from those probes. Keep the full channel filters, posters, glass styling, cache behavior, and lens animation.
- Next: continue tracing visible-preserving Channel activation work and seek a repeated improvement outside run noise. Check `git status` and local diff first. Do not update System WebView, reset device data, or change display/thermal settings.
- A fresh marked trace on the updated APK still has GPU command intervals of 186.8 and 73.3 ms, with renderer-main RunTask samples at 22.6 and 21.3 ms. Trace windows overlap raster work and include instrumentation. It does not isolate a CSS owner or prove hardware saturation. Artifact `.tmp/nav-perf/marked-home-to-channel-followup-1798432259479.json`.
- Layer-tree inspection resolves separate content layers for the three `.filters__chips` rows at 4,000/7,560/10,319 px wide, plus approximately 931 px scroll layers. A diagnostic windowed DOM lowered each row content layer to ~988 px and total layers from 26 to 16, yet same-harness median max frame gaps were neutral at 99.2 vs 99.1 ms, with worse treatment p90. Reverted. The app trace still has 186.8 ms GPU command wait, overlapping raster work. This remains unassigned compositor/raster cost, not a proven filter fix.

## Android frame-stage and shared navigation animation check, 2026-12-28

- Completed nine warmed, interleaved Home-to-Me, Home-to-Settings, and Home-to-Channel captures with Android `gfxinfo framestats`. Official median janky-frame rates were 28.00% for Me (range 21.43-32.26%), 23.81% for Settings (20.83-32.00%), and 25.93% for Channel (17.86-29.17%). Median p90 frame times were 93 ms, 150 ms, and 109 ms. These short samples show stutter across destinations, with broad variance and no single app cause identified. Data: `.tmp/nav-perf/ui-framestats-stages-1798433200814.json`.
- `Number Slow issue draw commands` ranged from 5-10 for Me, 5-8 for Settings, and 5-7 for Channel. Sampled draw, GPU, and UI intervals vary and can overlap. The helper's `jankyByTimestamp` field is a raw timestamp-delta count, not Android's official jank count.
- Ran three interleaved samples per destination with the production bottom-nav lens transition and three with a temporary runtime-only `transition:none` override. Median official jank changed from 13.33% to 26.67% on Me, 28.57% to 31.25% on Settings, and 33.33% to 45.45% on Channel. Median p90 also worsened with the override on Settings and Channel. Samples are noisy and do not justify altering the production lens. The override was removed after the run. Data: `.tmp/nav-perf/gfx-lens-ab-latest.json`.
- Rechecked the installed package after sampling. MuFlow remains version 1.2.16/code 16, first-install timestamp 2026-12-24 11:55:15. Android System WebView remains 131.0.6778.260 and the device peak refresh preference remains 60 Hz. App data was preserved.
- `npm.cmd run typecheck` passed. Focused mobile Chromium/WebKit navigation and cached-scroll checks passed 10/10. `git diff --check` passed with existing LF/CRLF warnings.
- No new production optimization is justified by this evidence. Keep the verified hidden-page callback, retained Library page identity, and layout-read ordering fixes. UI switching long frames remain unresolved.

## Bottom dock transparency restored, 2026-12-28

- Restored the translucent Android Liquid Glass dock tint after the opaque fallback showed no repeatable navigation gain. Android backdrop sampling remains disabled. The installed WebView reports `rgba(10, 14, 22, 0.1)` for the dock background and `backdrop-filter: none`.
- Typecheck and mobile production build passed. Focused Chromium/WebKit navigation checks passed 6/6. Android assets synced (276), debug APK assembled and installed in place. First-install timestamp stayed 2026-12-24 11:55:15, preserving app data. WebView and 60 Hz display mode are unchanged.

## Bottom dock readability adjustment, 2026-12-28

- The fully transparent trial was difficult to read, so the final Android Liquid Glass dock uses a readable translucent background `rgb(20 23 30 / 0.62)`. The moving lens and rim remain. Android backdrop sampling remains disabled.
- Rebuilt, synced 276 Android Web assets, assembled and installed the debug APK in place. Device verification reports computed dock color `rgba(20, 23, 30, 0.62)` and `backdrop-filter: none`. First-install timestamp remains 2026-12-24 11:55:15.

## Bottom dock contrast increase, 2026-12-28

- User feedback found the 62% translucent background still too faint. Increased the Android Liquid Glass dock background to `rgb(20 23 30 / 0.78)` while keeping the lens, rim, and disabled backdrop blur.
- Rebuilt and installed on the phone. The computed style is `rgba(20, 23, 30, 0.78)` with `backdrop-filter: none`. Android app first-install timestamp is unchanged. Mobile Chromium/WebKit bottom-navigation checks passed 6/6 and `git diff --check` passed.

## Home raster follow-up, 2026-12-28

The next narrow Home investigation is complete. The authorized phone stayed on Android 15, WebView 131.0.6778.260 and 60 Hz. Current HAL CPU and GPU readings were cool at about 24 C. The cached thermal values remain stale. No device-wide setting, WebView update or app-data change was made.

### Evidence collected

- Four warmed native ADB Channel to Home runs in `.tmp/nav-perf/home-switch-gfx-1798447760690.json` reached maximum rAF gaps of 103.4, 132.1, 132.3 and 132.1 ms. Each gfxinfo sample had two janky frames and zero slow bitmap uploads.
- Three short WebView traces in `home-trace-loop-1798447842256.json`, `home-trace-loop-1798447845234.json` and `home-trace-loop-1798447848190.json` reached maximum rAF gaps of 116.1, 99.2 and 132.1 ms. GPU command spans reached about 74, 139 and 169 ms. Each trace contained 67 `PaintImage` records, including below-fold Home images. This is correlation evidence for WebView raster and compositor queue work. It does not identify a unique production owner.
- Four-repeat runtime A/B tests rejected Home section `content-visibility`, Home hero slide `content-visibility` and removal of the hero track `will-change`. The overrides were removed after each run. The latest A/B results are in the two `home-content-ab-*.json` files.

### Current state

Production source is unchanged during this continuation. No APK was rebuilt or installed. The current installed build and app data remain as recorded in the earlier handoff. The Android navigation issue remains unresolved. Do not claim zero dropped frames.

### First steps after this handoff

1. Read the final sections of `docs/muflow/SESSION_STATE.md` and `docs/muflow/ANDROID_NAV_PERF.md`.
2. Keep the current source and avoid repeating the three rejected Home CSS candidates.
3. Continue only with a new compositor attribution method or an explicitly authorized official Android System WebView update. Run a fresh controlled device sample before any production edit.

## SurfaceFlinger producer attribution follow-up, 2026-12-28

- Used local Perfetto `android.surfaceflinger.frame` and `android.surfaceflinger.frametimeline` data with Android graphics, WebView and scheduler trace categories. The capture was paired with the existing in-page rAF sampler and native ADB taps.
- Collected eight warmed interleaved samples on the installed 1.2.16 / 16 APK. Home page maximum rAF gaps were 165.1, 198.5, 160.1 and 198.4 ms. The MuFlow main surface maximum `QUEUE` gaps were 84.8, 111.2, 59.7 and 116.2 ms. Medians were 181.8 and 98.0 ms.
- Channel page maximum rAF gaps were 115.6, 115.6, 100.0 and 99.3 ms. Main surface maximum `QUEUE` gaps were 27.4, 23.3, 150.9 and 24.7 ms. Medians were 107.8 and 26.0 ms. The single 150.9 ms Channel queue outlier keeps the route distinction uncertain.
- This narrows some long frames to WebView and Android surface production. `WebViewFunctor::drawGl`, app Choreographer gaps and SurfaceFlinger missed-frame markers are present. The trace does not identify one CSS selector, image or WebView compositor layer. No production change is justified.
- The raw evidence is `.tmp/nav-perf/perfetto-nav-*.pftrace`, `.tmp/nav-perf/perfetto-surface-analysis.json`, `perfetto-nav-summary.json` and `perfetto-nav-summary-latest.json`. All are local ignored scratch. Temporary device files and the ADB forward were removed, and the app was returned to Home.
- No APK, app data, WebView version, display mode or thermal setting changed during this continuation. The cached thermal values remain stale and conflict with current HAL readings.

### First steps for the next session

1. Read the new `SurfaceFlinger producer attribution follow-up` sections in `docs/muflow/SESSION_STATE.md` and `docs/muflow/ANDROID_NAV_PERF.md`.
2. Keep the current production source and APK. Do not repeat the rejected Home CSS candidates or add speculative material and layer changes.
3. Continue only with a lower-overhead trace that maps a producer queue stall to a specific WebView compositor surface, or with an explicitly authorized official Android System WebView update and a same-condition retest.

**Superseded.** The matching trace and Home caption work are complete. Resume from the current handoff at the top of this file and the final checks in `docs/muflow/ANDROID_NAV_PERF.md`.
