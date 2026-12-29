# MuFlow session state

**Updated** 2026-12-26

## Current state

- Project path is `C:\D\A_code\MuFlow`.
- Upstream remote is `https://github.com/7788dev/PandaTv.git`.
- Upstream-tracking branch is `master`.
- Local customization branch is `muflow`.
- The clone is shallow at commit `47a45e0631227dd11eb33cc739ec8f1ac4fae56d`, dated 2026-12-21. The `v1.2.17` release tag points to this same commit.
- Phase 0 repository preparation and Phase 1 product identity and mobile foundation are complete.
- Phase 2 content discovery and source management is complete.
- Phase 3 playback, danmu, and review status handling is complete. The optional no-setup review provider remains unavailable until a documented provider with acceptable access terms is identified.
- Phase 4 cross-device experience and privacy review is complete. iOS/iPadOS app-private data is excluded from system backups, matching Android's existing backup-disabled setting.
- Android displays MuFlow and uses `app.muflow.mobile`. iPad displays MuFlow and uses `app.muflow.ios`.
- The root `icon.png` is a centered 993√ó993 RGBA PNG. Android, iPad, shared interface, desktop icon, and Android TV launcher/banner artwork use derivatives of it and retain alpha where supported.
- Android TV's visible app label and branding assets use MuFlow. Desktop, Android TV, and iOS package names use MuFlow while internal package identifiers remain unchanged for compatibility.
- Historical screenshots and upstream attribution are unchanged.
- Upstream attribution, license files, and third-party notices remain in place.
- App-release checks point to `worlt/MuFlow`. Separate desktop, Android, iOS/iPadOS, and TV settings compare PandaTV `master` against the saved adopted commit. Automatic checks default off, and each platform provides a manual check. `npm run upstream:adopt -- <40-character-sha>` advances the shared baseline using local Git history only. It requires the selected commit to be after the current baseline and contained in the locally saved `origin/master` history.

## Brand cleanup and upstream tracking

- Replaced the inherited root README with MuFlow Android/iPad installation and development information. The PandaTV mention remains as direct upstream attribution. Existing license and third-party notice files remain available.
- Updated mobile release links and APK/IPA naming to the MuFlow repository. Updated the Android updater's release URL validation and package tests.
- Removed PandaTV wording from visible upstream-check controls and results while retaining PandaTV as explicit upstream attribution. Added the same default-off automatic and manual upstream checking to desktop and Android TV.
- Kept the desktop, Android TV, and bridge/storage compatibility identifiers needed for existing installs and user data. Visible names, app icons, release links, and newly generated artifact names use MuFlow on Windows, macOS, Linux, Android, iOS/iPadOS, and TV.
- Aligned TV playback-rule updates with the MuFlow `muflow` branch used by desktop and mobile. Updated TV-manager branding, TV User-Agent labels, build project names, desktop recovery export naming, and desktop/mobile E2E release fixtures.
- Updated the source-release instructions in `THIRD_PARTY_NOTICES.md` to point to the corresponding MuFlow tagged source archive while retaining PandaTV upstream attribution.
- Kept `window.panda`, `__panda*`, `/__panda/*`, `X-Panda-Token`, app package namespaces, and `panda-storage` as internal compatibility identifiers. Renaming these would break the shared bridge, native proxy contract, existing app data, or package identity.
- Added `resources/upstream-baseline.json`, currently at the original cloned upstream commit `47a45e0631227dd11eb33cc739ec8f1ac4fae56d`. The settings toggle defaults off. The manual check remains available, and app-release checks stay independent.
- Added `npm run upstream:adopt -- <40-character-sha>`. It checks the candidate against the current baseline and local `origin/master`, then writes the saved baseline without network access. A MuFlow branch commit was rejected as outside the local PandaTV upstream history.
- `npm.cmd run typecheck`, all Vitest tests (486), all 24 release tests, desktop bundle build, mobile bundle build, TV web bundle build, Android `testDebugUnitTest`, and TV `testDebugUnitTest` passed. The TV suite ran 323 tests. Mobile web assets were synchronized to Android and iOS.
- The desktop fixture E2E run was interrupted after repeated application-window launches caused visible flashing. Two stored fixture cases had media-playback waits time out, so desktop E2E is incomplete. It was not rerun.
- Desktop/mobile and TV production builds retain existing large-chunk warnings. Xcode and native iPad compilation remain unavailable in this Windows environment.
- No upstream fetch/check, phone/iPad operation, signing, or Release publication was performed.

## Next action

- After reviewing a PandaTV update, the user can adopt a commit already present in local `origin/master` with `npm run upstream:adopt -- <40-character-sha>`. Every platform reads the same saved baseline. Do not fetch or check upstream unless asked.

## Local environment facts

- Node.js 24.21.0 is available.
- `JAVA21_HOME` points to `C:\E\dev-tools\jdk-21`.
- `ANDROID_HOME` points to `C:\E\dev-tools\android-sdk`.
- Xcode is not installed on this Windows computer. Android work can proceed locally. The current iPad installation route is personal self-signing and sideloading. Final iPad packaging and signing need a user-controlled Apple signing environment or another route that is explicitly authorized later. MuFlow is intended for GitHub open source and release, while signing credentials remain private.
- No dependencies were installed and no app build or test was run during repository preparation.

## Phase 1 checks

- `npm run build`, `npm run build:mobile`, `npm run sync:mobile:android`, and `npm run sync:mobile:ios` passed.
- Android `testDebugUnitTest` was up-to-date and `assembleRelease` passed. `aapt dump badging` confirmed `app.muflow.mobile` and the MuFlow label.
- `npm run build:tvbox` and TV `:app:assembleRelease` passed. `aapt dump badging` confirmed the MuFlow label and the unchanged `app.panda.tv` package ID.
- Raster checks confirmed the source icon and all Android/iPad icon derivatives retain alpha. `git diff --check` passed.
- Electron and mobile builds retain the existing non-blocking warning about the HLS chunk exceeding 500 kB.
- Xcode is unavailable on this Windows computer, so the iPad native target was not compiled.

## Phase 2 implementation and checks

- The existing shared browse, category, search, detail, episode, and automatic source-selection paths remain the content-discovery flow for movies, series, variety shows, and animation.
- Mobile source management now exposes ordinary public catalogue route read, add, edit, enable, disable, remove, and child-catalogue selection on Android and iPhone/iPad. Route configuration remains on-device, and provider requests use the existing app-internal proxy boundary.
- Apple clients keep an explicit JAR/DEX rejection. Android-only plugin and cloud-drive controls remain Android-only.
- When mobile playback has no usable source or episode and no alternate line is available, the error recovery UI keeps retry and offers a direct source-management entry. Existing source switching remains available when alternate lines exist.
- `npm.cmd run build:mobile` passed.
- `npm.cmd run sync:mobile:android` and `npm.cmd run sync:mobile:ios` passed, each verifying 276 Web assets.
- `npm.cmd run typecheck` passed.
- Focused Vitest checks passed for 9 files and 127 tests covering catalogues, mobile shared behavior, source rules, custom routes, DRPY routes, mobile custom routes, mobile playback, mobile back navigation, and playback source selection.
- `git diff --check` passed. The mobile build retains the existing non-blocking HLS chunk warning above 500 kB.
- No Android phone or iPad was connected or operated. No package was published or signed.

## Product defaults

- Product name is MuFlow.
- Initial scope covers Android phones, Android tablets, and iPad.
- No user-operated server, NAS, or gateway is required.
- Danmu is the first interactive priority. Ordinary reviews remain optional and must use a documented no-setup provider with acceptable access terms. The current mobile review panel clearly reports that no qualifying provider is configured and offers retry if a future provider request fails.
- Personal history, favorites, and settings stay on-device by default.
- Preserve upstream and third-party license notices. Review AGPL-3.0 obligations before redistributing a modified build.
- The current iPad installation target is a locally controlled, self-signed package for personal sideloading. GitHub is the planned public source and release channel. GitHub Actions is optional, while TestFlight and App Store distribution are deferred.
- Do not modify `C:\D\A_code\ReelNest`.

## Phase 3 implementation and checks

- Android and iPad retain the shared mobile playback and danmu implementation. The existing five-provider danmu service is routed through `src/mobile/danmu-http.ts` and `src/mobile/danmu-codec.ts` by the mobile build aliases. Both native loopback shells provide the authenticated `__panda/fetch` route and required binary/Brotli response handling.
- Added a typed optional review API, a mobile review boundary that validates MuFlow subject IDs and returns `no-no-setup-provider` without network access, and a shared mobile detail/watch-page panel. Provider errors show a retry action and do not participate in playback or danmu state.
- No review credentials, undocumented comment endpoint, account, analytics, server dependency, or new third-party package was added. Existing upstream and AGPL-3.0 notices remain in place.
- `npm.cmd run typecheck`, `npm.cmd run check:rules`, and focused Vitest checks passed. The final focused run covered 7 files and 112 tests across danmu service and rendering, mobile playback, and review boundary behavior.
- `npm.cmd run build:mobile`, `npm.cmd run sync:mobile:android`, and `npm.cmd run sync:mobile:ios` passed. Each native asset sync verified 276 Web assets. The existing HLS chunk-over-500-kB warning remains.
- Android `testDebugUnitTest lintRelease assembleRelease` passed. The unit-test task was up-to-date. No device was connected or operated.
- iPad native Swift/Xcode compilation was unavailable because this Windows computer has no Xcode. The iOS HTTPS fixture script was attempted and its two tests could not start because `openssl` is absent from PATH and the checked dev-tools tree. The iOS runtime command checks passed. These checks do not substitute for native iPad or final device acceptance.
- `git diff --check` passed. No package was signed or published. Upstream-source update detection remains deferred.

## Phase 4 implementation and checks

- Reviewed the existing shared responsive layouts, safe-area variables, phone/tablet form-factor selection, rotation handling, touch controls, and Android Back dispatch. Existing behavior was kept where checks found no concrete gap.
- Added `LocalProxyServer.prepareLocalStorage(at:)` and call it before the iPad/iPhone proxy starts. The app-support storage directory and every atomically written state file are excluded from system backups while retaining the existing path and contents. Swift regression tests cover directory setup and state-file replacement.
- Confirmed Android already declares `android:allowBackup="false"`. Reviewed request and error-log paths and added no telemetry, account, sync, provider call, or user-facing service.
- Kept `UIRequiresFullScreen` and the packaging assertion that preserves playback orientation behavior. iPad multitasking layouts remain unsupported in this phase.
- Focused browser E2E checks passed in installed Chrome: 6 cases for nested Back, phone search, tablet rotation/channel layout, iPad-width tablet layout, and phone landscape, plus 3 cases for Android fullscreen rotation, touch-scrolling route selection, and filter swipes.
- `npm.cmd test -- tests/mobile-back-navigation.test.ts tests/mobile-shared.test.ts` passed with 10 tests. `npm.cmd run typecheck` and `git diff --check` passed.
- The default Playwright projects could not start because their pinned Chromium and WebKit binaries are not installed. Chrome was used for the selected browser checks. Xcode/Swift are unavailable on this Windows machine, so the new Swift test and native iPad compilation were not run.
- No real device was connected or operated. No package was signed or published. Upstream-source update detection remains deferred.

## Next action

Phase 5 build and distribution handoff is complete. The Android unsigned APK and universal iPad IPA are built and verified, and beginner-friendly install/update guidance is documented. The unsigned iPad IPA and matching SHA-256 file are available in `.tmp/ios-unsigned/`. Any personal Apple signing and sideload operation remains a separate user-controlled task. No device was connected, no package was signed, no Release was published, and no upstream update check was run.

## Phase 5 local handoff, 2026-12-24

- Preserved the existing working-tree changes. No real Android device or iPad was connected or operated, and no signing, publishing, pushing, or upstream update check was performed.
- `npm.cmd run build:mobile` passed and verified the generated mobile bundle. It retained the existing warning about a minified HLS chunk exceeding 500 kB.
- `android/gradlew.bat :app:assembleRelease --rerun-tasks` passed with JDK 21 and the configured Android SDK. The release lint task passed. Kotlin reported the existing deprecated `onBackPressed()` call in `MainActivity.kt`.
- The local unsigned APK is `android/app/build/outputs/apk/release/app-release-unsigned.apk`. Package inspection confirmed `app.muflow.mobile`, MuFlow display name, version `1.2.16` / code `16`, and minimum API 24. `apksigner verify` rejected it as unsigned, as expected. SHA-256 is `4DF92F8671F519CE2FAB754E3D83F4F858D69D269F378CDB4705ED6CC76F9D30`.
- Added `docs/muflow/INSTALL_UPDATE.md` with beginner-friendly Android and iPad build, installation prerequisites, and update guidance. Reworked `docs/muflow/IPAD_SIDELOAD.md` to document the current build script, its checks, unsigned status, macOS prerequisite, personal signing boundary, and update route. Linked the shared guide from `docs/README.md`.
- iPad packaging was not run because `xcodebuild`, `xcrun`, and macOS packaging utilities are unavailable on this Windows computer. The repository script is documented for a later user-controlled macOS build. The phase remains in progress until the unsigned IPA and archive checks are completed.
- `git diff --check` and a focused check of local Markdown links in the updated guides passed. Git reported only its existing LF-to-CRLF normalization notices for edited text files.

## Continuation prompt

```text
Continue MuFlow at C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, docs/muflow/DEVELOPMENT_PLAYBOOK.md, and docs/muflow/SESSION_STATE.md. The first incremental commit `54e18e9` is pushed with Android playback responsiveness, DRPY multi-select management, and the five TypeScript fixes. The second commit is being prepared for cached mobile tab transitions on Android and iPad, with Chromium and WebKit tests. Preserve all other working-tree changes. The authorized Android phone received the debug APK without clearing data. Do not sign or publish an IPA. Resume from the remaining tab-transition push and unsigned IPA workflow dispatch.

## Phase 5 GitHub push and iPad build attempt, 2026-12-24

- Committed the existing 45-file MuFlow working-tree changes as `f886ad2` (`feat(muflow): complete mobile adaptation and build handoff`). No pre-existing changes were discarded.
- Created the public `worlt/MuFlow` repository under the authenticated `worlt` account and pushed the `muflow` branch. The existing `origin` remains pointed at `7788dev/PandaTv`. No release was created.
- The initial push exposed the shallow-clone boundary. Fetched ancestry only for the already-recorded base commit `47a45e0631227dd11eb33cc739ec8f1ac4fae56d`, then pushed successfully. No upstream branch head was fetched or compared.
- `npm.cmd run typecheck` passed. Focused tests passed for `tests/mobile-custom-routes.test.ts` and `tests/mobile-reviews.test.ts` (2 files, 4 tests). Staged `git diff --check` passed. A local scan for common private-key and access-token patterns and sensitive credential filenames found no matches.
- GitHub confirms `muflow` is the public repository's default branch, the CI workflow file is present there, and Actions permissions are enabled. The Actions API repeatedly returned `total_count: 0`, and dispatching `ci.yml` returned HTTP 404 because GitHub did not register the workflow. The IPA-only macOS job therefore did not start.
- The first workflow dispatch failed because Actions had not registered the existing workflow files. A dedicated iPad IPA workflow was pushed after explicit authorization. Its first run exposed that the generated iOS WebBundle must be synchronized before XcodeGen validates the project.

## Phase 5 completion, 2026-12-24

- Added the dedicated `.github/workflows/ios-unsigned.yml` in commit `6816755` and pushed it to `worlt/MuFlow`. GitHub then registered the workflow. Added `npm run sync:mobile:ios` before XcodeGen in commit `c30bade` after the first run reported a missing generated `ios/App/WebBundle` directory.
- GitHub Actions run `51493587052` passed on the `macos-26` runner, including the repository's `ios/ci/package.sh` archive, metadata, licensing, and unsigned-package checks.
- Downloaded `.tmp/ios-unsigned/Panda-iOS-1.2.16-unsigned.ipa` and its `.sha256` file from the earlier build. The IPA is 7,366,395 bytes and its verified SHA-256 is `7aa478df9cf265ddbfae4bad9e3c3f9f6ad4342866eb50d8e1218c903ae98102`. Local checks confirmed ZIP integrity, bundle ID `app.muflow.ios`, version `1.2.16` / build `23`, device family `[1, 2]`, and minimum OS `15.0`.
- That downloaded IPA is a historical artifact whose filename still says `Panda-iOS`. The updated packaging script produces `MuFlow-iOS-<version>-unsigned.ipa` for future builds.
- No device was connected or operated. No package was signed and no Release was published. No upstream update check was performed.

## Continuation prompt

```text
Continue MuFlow at C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, docs/muflow/DEVELOPMENT_PLAYBOOK.md, and docs/muflow/SESSION_STATE.md. The first incremental commit `54e18e9` is pushed with Android playback responsiveness, DRPY multi-select management, and the five TypeScript fixes. The second commit is being prepared for cached mobile tab transitions on Android and iPad, with Chromium and WebKit tests. Preserve all other working-tree changes. The authorized Android phone received the debug APK without clearing data. Do not sign or publish an IPA. Resume from the remaining tab-transition push and unsigned IPA workflow dispatch.

## Startup update checks and settings layout, 2026-12-24

- Added separate MuFlow-release and adopted-upstream auto-check settings. Both default to enabled, run after app startup on desktop, Android, iOS/iPadOS, and Android TV, and can each be disabled. Existing saved settings without the new app-check field load with automatic app-release checks enabled, while later explicit choices persist.
- Kept manual checks available. The upstream project label/status and manual check button now share one row in the shared desktop/mobile UI and Android TV settings. The shared mobile bundle covers Android and iOS/iPadOS.
- `npm.cmd run typecheck`, focused Vitest checks (2 files, 31 tests), `npm.cmd run build:mobile`, and `npm.cmd run build` passed. The existing large HLS chunk warning remains.
- Android TV `testDebugUnitTest lintRelease` passed. Android mobile `testDebugUnitTest lintRelease assembleRelease assembleDebug` passed.
- Installed the debug APK on the connected Android phone using the existing matching debug certificate. The app launched into Home and Settings, both new automatic-check switches appeared enabled, and the manual upstream check button remained on the same line as its label. No crash appeared in the captured startup log.
- Release APK and debug test APK are in `.tmp/packages/`. The release APK remains unsigned because no release keystore is present. The debug APK is the installed test build. Android version remains `1.2.16` / code `16` because this task did not request a release-version change.
- The iOS/iPadOS and TV devices were not operated. The shared iOS/iPadOS UI compiled through the mobile bundle, and TV code passed its Android build checks.

## Mobile and tablet UI visual polish and hero carousel, 2026-12-25

- Audited all 17 phone and tablet screens (Home, Channel, Search sheet/results, Watch/Detail, Episode sheet, Library Favorites/History, Settings, Route management dialog) and refined `src/renderer/styles/mobile.css` while keeping desktop CSS untouched (all rules scoped under `.app[data-mobile]` / `:root[data-mobile]`).
- Key UI refinements:
  - Optically centered the play triangle inside circular play badges (`.m-hero__play`, `.card__play--center`, `.player__bigplay`) and refined frosted-glass play badge + discreet corner remove button proportions on Continue Watching and History cards.
  - Balanced the Tablet Settings two-column layout (`Êí≠Êîæ` + `Êï∞ÊçÆ` in column 1, `ÂÖ≥‰∫é` spanning column 2) to eliminate the empty bottom-left void, and fixed phone `‰∏äÊ∏∏È°πÁõÆÔºàPandaTVÔºâÊõ¥Êñ∞Ê£ÄÊü•` single-character orphan wrapping.
  - Improved top search pill surface contrast on dark pages, aligned poster bottom status/score baselines, centered phone cast strip items, added subtle hairline section separation in search discovery, refined Route Settings dialog spacing/buttons, aligned episode sheet header controls, tightened tablet watch episode range tabs, highlighted active tablet channel sort tab, and kept 44px touch targets on search Best Match buttons.
- Home banner dots and swipe carousel redesign (`src/renderer/pages.tsx`, `src/renderer/styles/mobile.css`):
  - Replaced the horizontal progress-pill active dot with pure round dots (`.m-hero__dot::before`: `5px` translucent inactive, `7px` bright white active with subtle glow) while preserving the reduced-motion / `.hero__timer` autoplay animation contract.
  - Replaced the stiff 14px drag jitter + opacity cross-fade with `MobileHero`, a seamless infinite horizontal slide track (`[cloneLast, ...items, cloneFirst]`) with 1:1 finger-following `translate3d` drag, vertical-scroll yield, velocity/distance commit, smooth deceleration (`380ms cubic-bezier(0.22, 1, 0.36, 1)`), and directional caption glide. Desktop `Hero` remains untouched.
- Verification and builds:
  - `npm.cmd run typecheck`, `git diff --check`, `npm.cmd run build:mobile`, `npm.cmd run sync:mobile:android` (276 assets), `npm.cmd run sync:mobile:ios` (276 assets), and focused Playwright mobile E2E in installed Chrome passed (including `mobile carousel respects reduced motion`, `phone search keeps recent terms`, and `tablet home`).
  - Built and installed the Android debug APK (`app.muflow.mobile`) on the user-authorized connected Android phone (`ZXDMIBT4D66D9DGI`), and verified round banner dots and smooth horizontal swipe switching via real-device screenshots.
  - Committed as `cbf8173` on `codex/package-ios-unsigned-20261224`, pushed to `muflow` (`worlt/MuFlow`), and ran GitHub Actions `ios-unsigned.yml` (run `51731189023`, succeeded in 2m0s on `macos-26`).
  - Downloaded `.tmp/ios-unsigned/run-51731189023/MuFlow-iOS-1.2.16-unsigned.ipa` (7,373,918 bytes) and verified SHA-256 `8a5aab4813c6a6a7ec63d1087ac29dcea2603e23bb19a569682fde392c0fc10f`.
- No signing, Release publication, or upstream update check was performed.

## Mobile and tablet Liquid Glass UI redesign, 2026-12-25

- Designed and implemented a zero-dependency **Liquid Glass UI** system for MuFlow Android phones/tablets and iPad/iPhone while keeping desktop CSS completely untouched (all rules strictly scoped under `:root[data-mobile]` / `.app[data-mobile]`).
- Three-tier progressive optical engine (`src/renderer/liquid-glass.tsx`):
  - `refract`: Capable Chromium WebViews (`Chrome/Android WebView >= 110`) mount cached sRGB SDF-bevel PNG displacement maps (`#muflow-lg-dock`, `#muflow-lg-orb`) for live `backdrop-filter: ... url(#...)` convex rim refraction on the floating bottom dock and circular play lenses.
  - `blur`: Universal hardware-accelerated frosted glass (`backdrop-filter` + `-webkit-backdrop-filter`) for iOS/iPadOS `WKWebView 15+` (avoiding WebKit's `backdrop-filter: url(#svg)` drop) and Android WebView 90‚Ä?09.
  - `solid`: High-contrast opaque fallback for legacy WebViews (`< Chrome 90`) and users with `prefers-reduced-transparency: reduce` or `prefers-contrast: more`, listening live to media query changes.
- Material system and interactions (`src/renderer/styles/liquid-glass.css`, `src/renderer/styles/index.css`, `src/renderer/App.tsx`, `src/mobile/index.html`):
  - Obsidian ambient studio light field, Fresnel specular catch-light rims, diagonal liquid sheen gradients, and grounded float shadows.
  - Floating Liquid Glass bottom dock with a spring-animated gliding active lens (`.bottom-nav__lens` via `--active-index`), luminous top-bar scrolled frost & search capsule, frosted hero pagination capsule (preserving full touch targets), convex glass play orbs, tablet glass navigation rail, dark-crystal elevated cards/settings/filters, liquid glass switches/pills/buttons, frosted sheets/dialogs/toasts, and lightweight player overlays (keeping `.danmu-pop` free of live blur over `<video>`).
- Verification and builds:
  - Visually audited 8 rendered high-DPI phone & iPad screenshots in headless Chrome (Home top/scrolled, Channel, Settings, Search sheet, iPad Home/Channel/Settings) and refined glass translucency, checked-switch contrast, and dock grid alignment.
  - `npm.cmd run typecheck`, `npm.cmd run check:rules`, `git diff --check`, and Vitest (`tests/liquid-glass.test.ts`, `tests/mobile-shared.test.ts`, `tests/mobile-back-navigation.test.ts` ‚Ä?3 files, 17 tests) passed.
  - Playwright mobile E2E regressions in installed Chrome passed (9/9 tests, including legacy Android WebView 52 fallback, reduced-motion carousel, filter swipes, narrow phone, search, tablet home/channel/search, and phone landscape detail).
  - `npm.cmd run build:mobile` (static JS 150,865 bytes), `npm.cmd run sync:mobile:android` (276 assets), and `npm.cmd run sync:mobile:ios` (276 assets) passed; Android Gradle `testDebugUnitTest lintRelease assembleRelease assembleDebug` verified.
  - Committed as `f6aea2a` (`feat(mobile): add Liquid Glass UI material system and optics engine`) on `codex/package-ios-unsigned-20261224` and pushed to `worlt/MuFlow`.
  - Installed and launched the Android debug APK (`app.muflow.mobile`) on the user-authorized connected Android phone (`ZXDMIBT4D66D9DGI`, model `22041216C`), and confirmed the floating Liquid Glass dock, gliding active lens, play lens, and translucent overlays via real-device screenshot (`.tmp/device-shots/phone-liquid-glass.png`).
  - Triggered GitHub Actions `ios-unsigned.yml` on `codex/package-ios-unsigned-20261224` (run `51735737503`, succeeded in 1m22s on `macos-26`).
  - Downloaded `.tmp/ios-unsigned/run-51735737503/MuFlow-iOS-1.2.16-unsigned.ipa` (7,383,507 bytes) and verified SHA-256 `aa556f3105b1bf3a8b82e3768fd1a00a3af3579a32a94355988ef635bfb27067`.
  - No signing, Release publication, or upstream update check was performed.

## Mobile and tablet Liquid Glass polish, performance fix, and toggle, 2026-12-25

- Increased Liquid Glass translucency across the floating bottom dock, scrolled topbar, search capsule, tablet rail, sheets, dialogs, and controls (`src/renderer/styles/liquid-glass.css`) while keeping text legibility and edge catch-light highlights crisp.
- Removed the center play badge and corner remove button overlay from mobile/tablet Home "Continue Watching" cards (`src/renderer/components.tsx`, `src/renderer/pages.tsx`, `e2e/mobile.spec.ts`) so poster artwork stays unobstructed; users can still manage/remove history entries via the "Êõ¥Â§ö" history page, and desktop hover overlays remain unchanged.
- Eliminated tab-switch and scroll frame drops (`src/renderer/liquid-glass.tsx`, `src/renderer/styles/liquid-glass.css`):
  - Replaced SVG `<feDisplacementMap>` in `backdrop-filter: url(#...)` (which triggered mobile GPU readback stalls on tab switches and scrolls) with a single-pass GPU-accelerated `blur` + `saturate` optical pipeline.
  - Promoted the gliding active lens (`.bottom-nav__lens`) and floating chrome to GPU-composited `transform`/`opacity` animations with lightweight shadows and zero layout thrash.
- Added an instant, restart-free **Ê∂≤ÊÄÅÁéªÁí?UI** toggle under **Â§ñËßÇ** in mobile/tablet Settings (`src/contract/types.ts`, `src/contract/constants.ts`, `src/shared/user-state.ts`, `src/copy.extra.ts`, `src/renderer/pages.tsx`, `src/renderer/App.tsx`, `src/renderer/styles/mobile.css`):
  - Defaults to enabled (`liquidGlass: true`), persists on-device, and toggles `:root[data-liquid-glass]` synchronously via `useLayoutEffect` in a single frame with no restart, no DOM remounts, and zero layout disruption.
  - Balanced tablet Settings two-column grid (`setgroup--appearance`, `setgroup--data`, `setgroup--about`) so all cards align cleanly.
- Verification and builds:
  - Visually audited updated phone and iPad screenshots in headless Chrome (`02-phone-home-scrolled.png`, `04-phone-settings.png`, `04c-phone-settings-off.png`, `08-ipad-settings.png`).
  - `npm.cmd run typecheck`, `npm.cmd run check:rules`, `git diff --check`, and Vitest (`tests/liquid-glass.test.ts`, `tests/mobile-shared.test.ts`, `tests/mobile-back-navigation.test.ts` ‚Ä?3 files, 16 tests) passed.
  - Playwright mobile E2E regressions in installed Chrome passed (15 passed across core mobile/tablet flows plus `phone continue target`).
  - `npm.cmd run build:mobile`, `npm.cmd run sync:mobile:android` (276 assets), `npm.cmd run sync:mobile:ios` (276 assets), and Android Gradle `testDebugUnitTest lintRelease assembleRelease assembleDebug` passed.
  - Committed as `0de90c9` (`feat(mobile): refine Liquid Glass translucency, smoothness, and settings toggle`) on `codex/package-ios-unsigned-20261224` and pushed to `worlt/MuFlow`.
  - Installed and launched the Android debug APK (`app.muflow.mobile`) on the user-authorized connected Android phone (`ZXDMIBT4D66D9DGI`, model `22041216C`), and verified unobstructed Continue Watching cards and higher-translucency Liquid Glass bottom dock via real-device screenshot (`.tmp/device-shots/phone-liquid-glass-v2.png`).
  - Triggered GitHub Actions `ios-unsigned.yml` on `codex/package-ios-unsigned-20261224` (run `51743062866`, succeeded in 2m2s on `macos-26`).
  - Downloaded `.tmp/ios-unsigned/run-51743062866/MuFlow-iOS-1.2.16-unsigned.ipa` (7,381,934 bytes) and verified SHA-256 `149489e5fd05cb59ef0859570e08aec56868d786a820e60197650f8113595e3f`.
  - No signing, Release publication, or upstream update check was performed.

## Mobile and tablet crystal-clear Liquid Glass refinement, 2026-12-25

- Tuned `src/renderer/styles/liquid-glass.css` from frosted-looking blur toward crystal-clear liquid glass:
  - Lowered backdrop blur radius (`blur(7px)` on floating dock/topbar/rail, `blur(5px)` on circular glass orbs and hero dot capsule, `blur(14px)` on sheets) with higher saturation (`2.35` / `2.2` / `2.1`) and slight contrast lift (`1.06`) so underlying posters and artwork remain visibly translucent through the glass instead of turning into milky frost.
  - Dropped chrome tint opacity (`--lg-chrome` to `0.10`, `--lg-topbar` to `0.14`, `--lg-orb` to `0.05`, `--lg-sheet` to `0.42`, tablet rail to `0.20`, phone search sheet to `0.48`), restricted specular sheen to top/bottom edges so the glass center stays clear, and strengthened multi-layer 3D Fresnel edge highlights (`--lg-rim-*`) plus subtle text/icon contrast shadows on the bottom dock.
- Verification, install, and packaging:
  - Visually audited updated headless Chrome high-DPI screenshots (`02-phone-home-scrolled.png`, `03-phone-channel.png`, `04-phone-settings.png`, `05-phone-search.png`, `06-ipad-home.png`).
  - `npm.cmd run build:mobile`, `npm.cmd run typecheck`, `npm.cmd run check:rules`, `npx.cmd vitest run tests/liquid-glass.test.ts` (4/4), `npm.cmd run sync:mobile:android` (276 assets), `npm.cmd run sync:mobile:ios` (276 assets), and Android Gradle `assembleDebug` passed.
  - Installed and launched the Android debug APK (`app.muflow.mobile`) on the user-authorized connected Android phone (`ZXDMIBT4D66D9DGI`, model `22041216C`).
  - Committed as `7ae547c` (`style(mobile): make Liquid Glass crystal clear with low-haze optics`) on `codex/package-ios-unsigned-20261224` and pushed to `worlt/MuFlow`.
  - Triggered GitHub Actions `ios-unsigned.yml` on `codex/package-ios-unsigned-20261224` (run `51745458867`, succeeded in 1m46s on `macos-26`).
  - Downloaded `.tmp/ios-unsigned/run-51745458867/MuFlow-iOS-1.2.16-unsigned.ipa` (7,382,126 bytes) and verified SHA-256 `7170b6c0585eca0205bbdb8f0d2b87d41c841c14ef9238343634191dc8394e82`.
  - No signing, Release publication, or upstream update check was performed.

## Android fullscreen rotation and transition responsiveness, 2026-12-25

- Android now uses the native rotate-and-scale window transition. Removed the extra CSS shrink/restore step that had separated the motion into a pause and a scale. Fullscreen details stay visible until the landscape viewport arrives, then hide with the page. Exit keeps them covered until portrait returns.
- Avoided repeated immersive-window work during rotation. System bars are hidden only when insets report them visible, and the Android back-gesture exclusion rectangles are updated only when their bounds change.
- On the explicitly authorized Android phone, ran six enter/exit cycles with a generated silent 4 fps test clip. The same video element stayed mounted and playback time advanced. No JavaScript long tasks were recorded during the six transitions. Animation-frame gaps of about 115‚Ä?49 ms aligned with Android orientation changes. Direct native requests without rotation took 26‚Ä?9 ms in one eight-request sample. Graphics frame statistics varied between runs under screen recording, so they do not establish a stable frame-rate improvement by themselves.
- The debug APK was installed without clearing app data. The device was returned to MuFlow Home. No global device display or animation settings were changed.
- `npm run build:mobile`, Android asset sync, `npx vitest run tests/mobile-back-navigation.test.ts` (4/4), the focused Playwright mobile rotation and double-tap regressions (7 passed), and Android Gradle `assembleDebug testDebugUnitTest lintRelease` passed. The mobile build retains its existing HLS chunk-size warning.
- At the time of this Android-only checkpoint, typecheck reported five issues in `src/main/playback/service.ts`, `src/renderer/RouteSettings.tsx`, and `src/shared/drpy-routes.ts`. They were later corrected in the working tree and verified with a clean typecheck.
- No commit, push, signing, release publication, iPad operation, or upstream check was performed.

## Android playback responsiveness follow-up, 2026-12-25

- Reduced routine playback re-render pressure in `src/renderer/Player.tsx`. `timeupdate` still runs all playback logic, while the React clock and buffered-progress state now refresh at most once per second. Metadata, seeking, waiting, and explicit user actions still update immediately.
- Moved external user-state notifications in `src/renderer/state.tsx` into React `startTransition` and removed the duplicate `setState` after `user.dispatch`. This keeps five-second playback-history persistence from competing with touch and rotation work at normal update priority.
- Added a token-checked Android `JavascriptInterface` named `MuFlowNative` in `MainActivity.kt`. Android fullscreen calls use this direct in-process path first and retain the authenticated loopback HTTP request as a fallback for older or unavailable bridges. The token is the existing app-private proxy session key.
- Added `tests/mobile-native-bridge.test.ts` and extended the Android fullscreen regression assertions. The new tests cover the direct path and the HTTP fallback.
- On the explicitly authorized phone, installed the final debug APK without clearing app data. A generated silent 1920x1080 30fps clip ran through six enter/exit cycles. The same video element remained mounted, playback advanced about 9.8 seconds, no JavaScript long task was recorded during the cycles, and the phone returned to portrait MuFlow Home. The transition still contains Android-native rotation frame gaps, which remain device/window-animation work.
- A comparison of two synthetic runs on the same device showed the click-to-orientation interval averaging about 224 ms through the loopback action and about 194 ms through the direct bridge. This is an indicative run comparison, not a stable benchmark. Frame statistics varied between runs.
- Checks passed: focused Vitest covered 4 files and 76 tests, focused Chrome mobile E2E covered 2 fullscreen tests, `npm run build:mobile`, Android asset sync, and Android `assembleDebug testDebugUnitTest lintRelease`. `git diff --check` and the current full `npm run typecheck` pass. The five issues initially found in `src/main/playback/service.ts`, `src/renderer/RouteSettings.tsx`, and `src/shared/drpy-routes.ts` were corrected in the current working tree.
- No commit, push, signing, release publication, iPad operation, global phone setting change, or upstream check was performed for the Android playback responsiveness follow-up.


## Android, route-management, and tab-transition follow-up, 2026-12-25

- First incremental commit `54e18e9` (`perf(mobile): streamline playback and route management`) was pushed to `codex/package-ios-unsigned-20261224`. It contains the Android fullscreen/bridge and playback responsiveness work, the pending DRPY built-in source multi-select behavior, related player/E2E work, and fixes for all five typecheck issues.
- The second incremental commit adds retained mobile tab pages with short opacity/translate transitions on Android and iPad, keeps outgoing pages inert during the 190 ms exit, honors reduced-motion preferences, and tests phone bottom navigation plus tablet rail page reuse and transitions.
- Focused browser tests passed in Chromium and WebKit (3 per engine), including iPad-width WebKit coverage. `npm run typecheck`, `npm run check:rules`, 3 Vitest files (13 tests), `npm run build:mobile`, Android asset sync, and Gradle `testDebugUnitTest lintRelease assembleDebug` passed.
- The debug APK was installed over the existing app on the explicitly authorized Android phone `22041216C`, preserving its app data. MuFlow launched and remained the resumed activity. No device-wide settings were changed.
- The IPA workflow is configured for pushes to `muflow` and manual dispatch. Pushes to this feature branch do not automatically start it, so after the second push the final unsigned IPA is requested by manual dispatch. No signing or Release publication is performed.
## Mobile route search acceptance, 2026-12-26

- Completed mobile route search across enabled, searchable public catalogue and DRPY stations. Each station has independent loading, retry, and pagination. Result identities remain tied to their source through detail and playback. Saved state keeps route metadata needed by favorites and history without storing provider playback URLs.
- Fixed shared catalogue normalization so empty optional metadata is omitted. DRPY latency probes now request a full public URL that passes the same address validation used for routes.
- Updated mobile browser regressions for current iOS route-add tabs, browser-normalized playlist and script line endings, retained hidden tab pages, and automatic-update isolation in a cancellation test.
- `npm.cmd test -- --reporter=dot` passed 53 files and 505 tests. `npm.cmd run test:e2e:mobile` passed 168 tests with 20 platform-conditional skips across Chromium and WebKit. One earlier full run intermittently timed out on a WebKit route-picker switch metric. The test passed three consecutive isolated runs and the final full run.
- `npm.cmd run typecheck`, `npm.cmd run check:rules`, `npm.cmd run versions:check`, and `git diff --check` passed. `npm.cmd run build:mobile` passed, and Android and iOS each verified 276 synchronized Web assets.
- Android `testDebugUnitTest lintRelease assembleRelease assembleDebug` passed with JDK 21. No real phone or iPad was operated. A native iPad build remains unverified because this Windows environment does not have Xcode.
- No commit, push, signing, or publication was performed. Existing uncommitted work was preserved.

## Latest continuation prompt

```text
Continue MuFlow at C:\D\A_code\MuFlow. Mobile route search and its located regressions are fixed and accepted with 505 Vitest tests, 168 passing mobile E2E tests and 20 platform-conditional skips, synchronized Android/iOS Web assets, and passing Android Gradle checks. Preserve all other uncommitted changes. Do not modify ReelNest, operate a real device, sign, publish, or push. The next step is to review the current diff and commit only if requested. Native iPad/Xcode validation remains outstanding.
```


## œﬂ¬∑À—À˜¥Ú∞¸”Î Android  µª˙—È ’£¨2026-12-26

- µ±«∞“∆∂Ø WebBundle “—÷ÿΩ®≤¢Õ¨≤ΩµΩ Android°¢iOS œÓƒø°£“∆∂Ø∂À Vitest 53 ∏ˆŒƒº˛°¢505 œÓ»´≤øÕ®π˝°£“∆∂Ø∂À Chromium/WebKit E2E π≤ 188 œÓ£¨168 œÓÕ®π˝°¢20 œÓ∞¥∆ΩÃ®Ãıº˛Ã¯π˝°£¿‡–ÕºÏ≤È°¢πÊ‘ÚºÏ≤È°¢∞Ê±æºÏ≤È∫Õ diff ºÏ≤Èæ˘Õ®π˝°£
- Android Gradle µƒ testDebugUnitTest°¢lintRelease°¢assembleRelease°¢assembleDebug æ˘Õ®π˝°£debug APK “—”√ adb install -r ∏≤∏«∞≤◊∞µΩ”√ªß ⁄»®µƒ Android 15  ÷ª˙£¨Œ¥«Â≥˝”¶”√ ˝æ›£¨MuFlow ±£≥÷«∞Ã®‘À––°£’Ê µœﬂ¬∑À—À˜“≥√Êø…«–ªªœﬂ¬∑∑÷◊È£¨≤¢¥”Œﬁæ°◊ ‘¥œ‘ æ 20 ÃıΩ·π˚°£¥À¥Œ≤È—Ø « Avatar£¨»Ù∏…π´ø™‘¥º”‘ÿ ß∞‹£¨∑µªÿµƒ≤ø∑÷ƒ⁄»›“≤Œ¥∆•≈‰≤È—Ø¥ °£ µª˙À—À˜¥ “—±£¡Ù‘⁄◊ÓΩ¸À—À˜º«¬º÷–°£µ±«∞ MuFlow Ω¯≥Ã√ª”–º«¬ºµΩ AndroidRuntime ±¿¿£°£
- —È ’≤˙ŒÔŒª”⁄ .tmp/packages/route-search-acceptance-20261226/°£Android debug APK SHA-256 Œ™ 640690b35ee7972bcbf953f6daaa4af6aab7bce04c438a36a1f5a495f16c2025°£Android release APK SHA-256 Œ™ 6d1953ae527e3d01e03ab649d6858793ed695777918d05061c23b35cf955edbc£¨±£≥÷Œ¥«©√˚◊¥Ã¨°£
- iOS IPA SHA-256 Œ™ bafa9a45357c09dd328481095edf410d762b5f715e819e4afd977a04b8b92d48°£±æª˙√ª”– Xcode£¨“Ú¥ÀΩ´µ±«∞ 277 ∏ˆ WebBundle Œƒº˛◊∞»Î¥À«∞ macOS CI —È÷§µƒ iOS ‘≠…˙∞¸£¨À˘”– WebBundle Õ‚µƒ IPA Ãıƒøæ˘÷◊÷Ω⁄±£≥÷≤ª±‰°£IPA ZIP ”Î bundle ‘™ ˝æ›ºÏ≤ÈÕ®π˝°£∏√∞¸Œ¥«©√˚£¨“≤Œ¥∞≤◊∞µΩ iPad°£ÕÍ’˚‘≠…˙÷ÿΩ®∫Õ∏ˆ»À«©√˚∞≤◊∞»‘–Ë macOS/Xcode ”Î”√ªßøÿ÷∆µƒ Apple «©√˚ª∑æ≥°£
- ¥À¬÷Œ¥Ã·Ωª°¢Õ∆ÀÕ°¢«©√˚ªÚ∑¢≤º°£¥À«∞Œ¥Ã·Ωªπ§◊˜«¯∏ƒ∂Øæ˘±£¡Ù°£

### ∫Û–¯

ºÃ–¯ MuFlow at C:\D\A_code\MuFlow. Preserve the existing uncommitted changes. Mobile route-search tests, Android APK builds, and Android phone smoke checks passed. Review .tmp/packages/route-search-acceptance-20261226/ for the debug APK, unsigned release APK, and unsigned IPA. Live providers had partial failures and one source returned unrelated results for Avatar. The current unsigned IPA contains the latest 277-file WebBundle, with native IPA entries reused byte-for-byte from the latest verified macOS CI package. A native Xcode rebuild and any iPad signing or installation remain outstanding.

## Mobile route search and Android installation, 2026-12-26

- Routes now appear on their first usable response. The rail and filtered cards keep arrival order after pagination and return from playback. Pending, failed, empty and rejected first pages have no row. The filter has no failure footer or retry button. If a later page fails, only that individual route offers retry and its existing results stay visible.
- A search ending without usable results and with a failed provider can be run again immediately. Ordinary search is unchanged.
- TypeScript, rule and version checks passed. The two focused Vitest suites passed all 68 tests. All six Chromium and WebKit route-search cases passed against the final mobile bundle. One earlier WebKit playback navigation timed out, then passed three isolated repeats. The final test also checks the restored first poster and page order before tapping.
- Android :app:assembleDebug passed on JDK 21. Verified the APK signature and 277 packaged web files. Installed the debug APK over the existing app.muflow.mobile 1.2.16 (16) with adb install -r on the authorized Android 15 phone. The installed base APK matched SHA-256 1c5deba6dccb5a2a1269e1f3adeccc737e22963311768d2303edbf0283dc59bf. No uninstall, data clearing or live phone search was performed.
- Local APK at .tmp/packages/route-search-order-20261226/MuFlow-Android-1.2.16-debug.apk. The previous Android and iOS artifacts are unchanged.

### Next session

Continue MuFlow in C:/D/A_code/MuFlow. Review feedback on route arrival order and filter behavior in the installed Android build. Preserve existing uncommitted changes. Only operate a device or publish if explicitly requested.

## Mobile import names and search mode, 2026-12-26

- Route search now reads saved names for regular imports, selected child catalogues and imported DRPY groups. The rail, selected heading, poster badges and detail metadata use the same label. A multi-site import adds a distinct site label or a number for ambiguous or technical names. Unnamed imports use a readable site name or the generic import label. Built-ins retain their original names.
- Search labels are separate from provider settings and playback keys. Repeating a cached search after a name-only edit updates the displayed names without refetching results or changing their order or IDs. Existing imports need no reimport.
- The mobile mode button saves the choice immediately in local user settings. New searches use it after dismissal, navigation or restart. Existing results keep the mode in their URL. Missing and invalid preferences default to regular search. Clearing keywords keeps the mode.
- TypeScript, rule and version checks, the mobile build, and 129 focused Vitest cases passed. The final Chromium/WebKit search run passed 27 cases with one Android-only keyboard test skipped on WebKit. The existing large-chunk warning remains. Both native shells have the verified Web assets.
- Android debug assembly passed with JDK 21. Verified the APK signature and 277 packaged Web files. The local APK is `.tmp/packages/route-name-mode-20261226/MuFlow-Android-1.2.16-debug.apk`, SHA-256 `5514d029db35c47a42675811421d8a4624cc82e96a3c8ede8bbf4cafce30294b`. This build is not installed. No device operation, native iPad rebuild, public release or Git push was performed.

### Next session

Continue MuFlow in C:/D/A_code/MuFlow. Preserve existing uncommitted changes. The new Android debug package is in .tmp/packages/route-name-mode-20261226/. With explicit device authorization, install over the previous debug build without clearing data, then verify existing import labels and both search modes after restart.


## Route search cast and recommendations, 2026-12-26

- The route detail path previously supplied names alone, and the recommendations path always returned an empty list for a route ID. Opening a route now shows its own synopsis and cast while the app looks up the title through the existing mobile metadata service. Search result lists trigger no per-title lookup.
- The app checks one page of candidates for a unique title and season match, respecting available year, category and region evidence. A match reuses regular credits, portrait fallback, person links and recommendations. The station ID, source selection, episode list, favorites and history remain tied to the original record. Ambiguous matches and service failures leave station playback usable.
- Reproduced the missing image in the previous mobile bundle. The new mobile regression delays the metadata response and checks the original playback URL before checking the portrait, role, person link, related card and station metadata. TypeScript, rule and version checks, the mobile build, 87 focused Vitest tests and 35 Chromium/WebKit cases passed. One Android keyboard case was skipped on WebKit. The existing large bundle warning remains. Android and iOS Web assets are synchronized.
- Built the Android debug APK with JDK 21 and verified its signature and all 277 packaged Web files. The installed previous package matched the earlier route-name-mode build and its signer matched the new package. Installed over app.muflow.mobile 1.2.16 (16) on the authorized Android 15 phone with adb install -r. Verified that the original install time remained unchanged and the installed APK matched the new file. No uninstall, data clearing or live phone search was performed.
- Local APK at `.tmp/packages/route-metadata-20261226/MuFlow-Android-1.2.16-debug.apk`, SHA-256 `a7f4b1271cb5094d0db7b0353f7ed8fc0d08a96fd76f82d6faa486ec01157746`. No native iPad build, publication or Git push.

### Next session

Continue MuFlow in C:/D/A_code/MuFlow. Review feedback on the installed Android build by comparing one title in regular and route search. For an unmatched title, check the displayed title, year, category and season before changing the matching rules. Preserve uncommitted work and operate a device only with explicit authorization.

## Route detail loading alignment, 2026-12-26

- Route details no longer expose source-provided actor or director names during the initial render. The route synopsis and playback metadata remain available immediately. Credits and portraits appear together after the same metadata match used by ordinary search.
- Updated the route regression to verify that the cast section is empty before metadata returns, then shows the real portrait, role, person link and related title after the response resumes. TypeScript, rule checks, 87 focused Vitest tests, the mobile bundle build, and six Chromium/WebKit route-detail cases passed. The existing large bundle warning remains.
- Built `.tmp/packages/route-metadata-no-initial-20261226/MuFlow-Android-1.2.16-debug.apk`. It contains 277 verified Web assets and has SHA-256 `35724a30fd82361b3714cf8f37f70aaf175a4a93a4a20c5990fd93a5a55ec036`. After matching the installed app signer, installed it over `app.muflow.mobile` on the authorized Android 15 phone with `adb install -r`. The installed hash matches the build, and the original install time remains unchanged. No uninstall, data clearing, live phone search, native iPad build, publication or Git push was performed.

### Next session

Continue MuFlow in C:/D/A_code/MuFlow. Check the installed Android build manually if needed. The intended route detail behavior is an empty cast section during metadata loading, followed by the complete real-credit section after a successful match. Preserve uncommitted work and operate a device only with explicit authorization.
## Mobile chunk warning and HLS loading optimization, 2026-12-26

- Investigated Vite's chunk warning. It reports the minified uncompressed size of an individual JavaScript chunk and does not represent an additional runtime request or a build failure. The previous warning came from the dynamically imported full hls.js build, which was about 610 KB for modern browsers and 595 KB for legacy browsers. Its compressed transfer sizes were about 188 KB and 183 KB.
- Confirmed that the mobile entry has about 151 KB of static JavaScript and that playback, route scripts, and QuickJS remain deferred. HLS is requested only when a non-native HLS source needs the browser player. The startup E2E check passed in Chromium and WebKit without requesting deferred playback or spider chunks.
- Switched the two HLS runtime imports to hls.js/light. The HLS chunk is now about 383 KB modern and 372 KB legacy, with gzip sizes about 120 KB and 117 KB. The warning no longer appears. The light build retains the APIs used by MuFlow for HLS playback, quality selection and media-error recovery.
- Passed TypeScript typecheck, the 63-test mobile playback Vitest file, the focused Chromium/WebKit HLS, route-detail and deferred-loading E2E cases, npm.cmd run build:mobile, Android Web asset verification, and Android debug assembly. The APK contains 277 verified Web assets.
- Built and installed .tmp/packages/hls-light-20261226/MuFlow-Android-1.2.16-debug.apk over the existing app.muflow.mobile with adb install -r on the explicitly authorized Android 15 phone. App data was preserved. SHA-256 is c7e6368aafd014a48f3570dcf7d58108426f14f7c5a29e2787b98a7987691561.

### Next session

Continue MuFlow in C:/D/A_code/MuFlow. The HLS chunk warning is addressed with the light HLS build, and the optimized APK is installed on the authorized Android phone. Preserve existing uncommitted changes and operate a device only with explicit authorization.

## Mobile route management usability, 2026-12-26

- Reworked the Android and iOS route manager around a readable overview of built-in and personal routes. The overview shows enabled state, route hints, an all-off warning, restore actions, long-name search, and keeps the list position and search text when returning from a route.
- Route details put the whole-route switch alongside individual source switches. Built-in sources support search, enabled-state and failed-test filters, latency sorting, and multi-select changes saved in one write. Failed saves leave the current selection available for retry.
- Import guidance explains regular-route and DRPY inputs. Regular routes retain the existing add-disabled behavior, while new DRPY groups retain their existing automatic enable behavior. Original configuration is collapsed by default. Mobile DRPY group changes retain prior source choices.
- Desktop route-list behavior remains unchanged. One desktop fixture route-settings test passed. No real phone or iPad was operated for this change.
- TypeScript, rule and version checks passed. Vitest passed 53 files and 516 tests. Mobile E2E passed 182 tests with 20 platform-conditional skips across Chromium and WebKit.
- The mobile build passed. Android and iOS each verified 276 synchronized Web assets.

### Next session

Continue MuFlow at C:/D/A_code/MuFlow. Preserve the route-management changes and all other uncommitted work. Mobile route-management checks passed. No device, signing, publication, or push was performed for this change. Native iPad compilation remains unverified because Xcode is unavailable on this Windows environment.

## Android install after mobile route management, 2026-12-26

- After the user requested installation, synchronized and verified 276 Android Web assets, then built the debug APK successfully with JDK 21.
- Installed with `adb install -r` on the authorized device `ZXDMIBT4D66D9DGI`. Android returned `Success`; `pm path` and package metadata confirmed `app.muflow.mobile`, version `1.2.16` / code `16`. The existing app data was preserved. No app launch or interactive device review was performed.
- Saved the APK at `.tmp/packages/route-management-20261226/MuFlow-Android-1.2.16-debug.apk`. SHA-256 is `a5ce58fd7abd01780f7357e0ff9de6142fd7421ee4394d8ed19c3186f82f68a4`.
- Native iPad compilation remains unverified because Xcode is unavailable. No signing, publication, or Git push was performed.

### Next session

Continue MuFlow at `C:/D/A_code/MuFlow`. Preserve the existing route-management changes and all other uncommitted work. Review the updated route manager on the installed Android build if useful. The debug APK is saved at `.tmp/packages/route-management-20261226/MuFlow-Android-1.2.16-debug.apk`. Native iPad compilation, signing, publication, and Git push remain outside this completed Android install task.

## Standalone mobile route management and Android update, 2026-12-26

- Settings opens a dedicated mobile page at `#/settings/routes`. Missing-source recovery opens the same page directly. Returning from the overview goes to the original screen, with Settings as the fallback. Android Back and the page arrow first dismiss nested views and multi-select. Returning to Settings restores focus to the entry, including after a reload.
- The overview keeps the heading, enabled count and bottom Add action visible around a scrollable list. Names and switches have distinct touch targets. Wide layouts split built-in and personal groups into columns. The empty personal list uses a short, left-aligned text hint. The decorative illustration was removed following user feedback.
- Retained the existing route data, import behavior, per-source controls, testing, batch updates, confirmation before removal and desktop dialog. No changes to native device settings, provider access or credentials.
- TypeScript, rule checks and 53 focused Vitest tests passed. The final Chromium and WebKit mobile run passed 28 cases with 2 platform-specific skips. Coverage includes system insets, phone and tablet layouts, keyboard clearance, reload and focus restoration, import, removal, group toggles and return to the player.
- Built the mobile bundle and Android debug APK with process-local JDK 21. The sync verified 276 web assets. The APK verifier confirmed all 277 packaged entries including the integrity file. APK signature verification passed.
- Installed `app.muflow.mobile` 1.2.16 (16) on the authorized Android phone using `adb install -r`. The first-install time was unchanged, and the Android package hash matched the saved build. No app launch or interactive device review was performed. No iPad operation, release publication or push was performed.
- APK saved at `.tmp/packages/route-page-20261226/MuFlow-Android-1.2.16-debug.apk`. SHA-256 is `24876a5a00d506ee1dff122f5fcc9d94c45447eb506df81557094dce2e71a9bb`.

### Next session

Continue MuFlow at C:/D/A_code/MuFlow. Preserve the uncommitted changes. The standalone route manager is installed on the Android phone. Review feedback on Settings ‚Üí Á∫øË∑ØÁÆ°ÁêÜ, touch targets and return behavior. Leave the empty list text-only. Any further real-device operation needs user authorization.

## Route management visual follow-up, 2026-12-26

- Restored the mobile route manager's liquid-glass selectors to their pre-redesign worktree state. Route pages receive no new glass treatment.
- Added a browser regression for selecting, cancelling and reselecting a local DRPY file before import.
- Rechecked typecheck, rule literals, version synchronization and diff whitespace. The mobile build passed, and Android and iOS bundles each verified 276 Web assets.
- The route-management Chromium/WebKit regression set passed 20 cases. The additional DRPY file cancellation case passed in both engines.

### Next session

Continue MuFlow at `C:/D/A_code/MuFlow`. Preserve all existing uncommitted work. The mobile route manager retains its restored glass appearance. Desktop checks, signing, publication and Git push were not part of this follow-up.

## Personal route tests and 4K preference, 2026-12-27

- Added latency probes to regular personal route details and imported/local DRPY group details. Results sort measured sites, distinguish connected sites from failures, and leave route configuration unchanged. Existing overview, default-source tests, and selection flows remain intact.
- Updated startup source selection to wait for the requested quality tier, including 4K, before accepting an early lower-quality result. The preference remains the requested ceiling and can still fall back when a source has no 4K rendition.
- Verified 4K preference save and reload, 4K HLS selection, and personal-route latency tests in Chromium and WebKit. The full Vitest suite passed 53 files and 518 tests. Fourteen route-manager Chromium/WebKit cases passed. TypeScript, rule guard and whitespace checks passed.
- Synced 276 Android Web assets. Android unit tests, release lint and debug assembly passed. APK resource and signature checks passed.
- Installed `app.muflow.mobile` version 1.2.16 (code 16) with `adb install -r` on `ZXDMIBT4D66D9DGI`. The original first-install time remained unchanged. No interactive launch or review was performed.
- APK saved at `.tmp/packages/routes-quality-20261227/MuFlow-Android-1.2.16-debug.apk`. SHA-256 is `E70E8EDAA74A7CDFACBC358AA12989AD1282D20CA87D5F6AAD7A997E6BB2EDEE`.

### Next session

Continue MuFlow at `C:/D/A_code/MuFlow` and preserve all existing worktree changes. The personal route tester and 4K preference changes are installed on Android. The 4K default remains subject to source availability, so the player can display 1080P when the selected source only supplies that rendition. Native iPad compilation remains unverified on Windows. No publication or Git push was performed.
## Android install after route manager visual follow-up, 2026-12-26

- Built the current mobile bundle into the Android debug APK with JDK 21. The APK verifier confirmed all 277 packaged WebBundle entries, and apksigner verified the APK signature.
- Updated `app.muflow.mobile` on the authorized Android device `ZXDMIBT4D66D9DGI` with `adb install -r`. Installation returned `Success`; package metadata confirmed version `1.2.16` / code `16`, and the original first-install timestamp remained unchanged.
- No app launch or interactive device review was performed.
- Saved the APK at `.tmp/packages/route-management-ui-20261226/MuFlow-Android-1.2.16-debug.apk`. SHA-256 is `AAFBDDB9348B8E4AFD341421867B4497BF0B337E39E94D9B98D90DD4CE01F7C6`.
## DRPY built-in site labels, 2026-12-26

- Replaced numbered labels in the mobile built-in DRPY site list with each site's configured name. The mobile component still receives no host or URL. Audited the other route lists changed in this phase and found they already used their route or site names, so left them unchanged.
- Typecheck, rule-literal checks, 31 DRPY unit tests, and the focused Chromium/WebKit regressions passed. The mobile build and Android debug build succeeded.
- Reinstalled the update with `adb install -r` on `ZXDMIBT4D66D9DGI`. All 277 packaged Web assets and the APK signature verified. App data was preserved, and the app was not launched.
- Saved the APK at `.tmp/packages/route-management-site-names-20261226/MuFlow-Android-1.2.16-debug.apk`. SHA-256 is `727B436FB2BDE52EAB2A8DA8464E36DA321D8E5E03C9E426ED600B1DB7C48B8C`.
## Android phone outgoing dock color, 2026-12-29

- Installed MuFlow 1.2.16 / 16 debug `B3B0B2513CFA` in place over 3D08F64346CF. Local and installed hashes match. First installation, 60 Hz and WebView 131.0.6778.260 are unchanged. Use `.tmp/nav-perf/color-pre.ps1` before each authorized phone test. Older preflights check superseded packages.
- `src/renderer/styles/liquid-glass.css` aligns the outgoing icon and label color with the 110 ms Android phone glass tap release. Kept the 210 ms lens, current and pressed styles, 78% tint, keyboard behavior without a tap animation, opt-out and reduced motion. `e2e/mobile.spec.ts` verifies both completion events before the lens. Both engines failed on the previous bundle. Typecheck, mobile build, 47 focused tests (one Android-only swipe skipped on WebKit), sync of 276 assets, offline JDK 21 debug build, APK v2 signature verification, 277 packaged Web entries and 40/40 repeated tests of the extracted assets passed. Native review verified a 271.3 px swipe, 500 px restoration, all four tabs, inert pages, lens, fades, pagination and a full carousel interval.
- The earlier investigation identified a measurement artifact. Removing a test stylesheet, even an empty one, can dirty the Home viewport. Use one stable sheet and change only a scoped attribute between conditions. See [the ledger](ANDROID_NAV_PERF.md) for the prior agent's two-buffer results and the controlled comparisons.
- On the installed APK, three alternating comparisons (72 warmed switches per condition) reduced the median absolute difference between outgoing color and release completion events from 32.3 to 0.3 ms. The median peak among frames starting 125‚Äì300 ms from the first intended vsync fell from 39.3 to 33.3 ms. Overall Android jank went from 141/1,137 to 145/1,135. Maximum sampled rAF gap reached 140.1 ms. This improves dock timing only. Smooth switching remains open.
- A temporary separate layer for all four links eliminated the repeated Library dock repaint. The last five native Library frames had a median maximum of 48.8 vs 16.8 ms, but Settings ‚Üí Home jank increased in both runs. Removed the wrapper. No further APK change. Final phone state was clean Home with no ADB forward.
- The user accepted this feedback optimization as complete for this pass and asked to submit it. Overall frame pacing still has occasional long frames. Optional future work is recorded in `HANDOFF.md`. A Library-only wrapper was measured and removed.
