# MuFlow session state

**Updated** 2026-12-31

## Current state

The latest local MuFlow 1.2.17 Android debug APK and unsigned iOS/iPadOS IPA are in `.tmp/packages/MuFlow-1.2.17-recovery/`. These include the 2026-12-31 search and playback recovery changes. Both packages are local only. Check them on the target devices after authorization and personal iOS signing.

The iPad native shell is from [GitHub Actions run 52925096737](https://github.com/worlt/MuFlow/actions/runs/52925096737). It includes the compact player and native brightness and media volume gesture changes. The user confirmed the Android gestures on their phone. The iPad gestures still need a device check after personal signing. The original verification copy is `.tmp/ios-unsigned/52925096737/MuFlow-iOS-1.2.17-unsigned.ipa`.

Android fullscreen now uses `SCREEN_ORIENTATION_USER_LANDSCAPE`, so the system can animate between both landscape sides while keeping playback out of portrait. The focused native orientation regression passed, and `android/app:assembleDebug` produced a new APK. The connected phone was not operated during this change.

The 2026-12-31 mobile player shows saved route labels in the inline and fullscreen line menus, centers the speed menu text, and keeps the fullscreen controls in one row. The order is play/pause, next, elapsed time, seek, duration, danmu toggle, danmu settings, speed, episodes when available, line, and exit fullscreen. The earlier compact packages are in `.tmp/packages/MuFlow-1.2.17-player-compact/`. See the first section of `HANDOFF.md` for the current checks and next step.

- Project path is `C:\D\A_code\MuFlow`.
- Upstream remote is `https://github.com/7788dev/PandaTv.git`.
- Upstream-tracking branch is `master`.
- Local customization branch is `muflow`.
- The clone is shallow at commit `47a45e0631227dd11eb33cc739ec8f1ac4fae56d`, dated 2026-12-21. The local `v1.2.17` tag belongs to upstream at that commit. Never push it as the MuFlow test build.
- The local MuFlow 1.2.17 gesture packages address mobile test feedback. See the final entry for checks, pending device validation and the publication hold. The earlier GitHub test branch and unsigned IPA workflow still reflect the previous build.
- Phase 0 repository preparation and Phase 1 product identity and mobile foundation are complete.
- Phase 2 content discovery and source management is complete.
- Phase 3 playback, danmu, and review status handling is complete. The optional no-setup review provider remains unavailable until a documented provider with acceptable access terms is identified.
- Phase 4 cross-device experience and privacy review is complete. iOS/iPadOS app-private data is excluded from system backups, matching Android's existing backup-disabled setting.
- Android displays MuFlow and uses `app.muflow.mobile`. iPad displays MuFlow and uses `app.muflow.ios`.
- The root `icon.png` is a centered 993×993 RGBA PNG. Android, iPad, shared interface, desktop icon, and Android TV launcher/banner artwork use derivatives of it and retain alpha where supported.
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
  - Balanced the Tablet Settings two-column layout (`播放` + `数据` in column 1, `关于` spanning column 2) to eliminate the empty bottom-left void, and fixed phone `上游项目（PandaTV）更新检查` single-character orphan wrapping.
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
  - `blur`: Universal hardware-accelerated frosted glass (`backdrop-filter` + `-webkit-backdrop-filter`) for iOS/iPadOS `WKWebView 15+` (avoiding WebKit's `backdrop-filter: url(#svg)` drop) and Android WebView 90�?09.
  - `solid`: High-contrast opaque fallback for legacy WebViews (`< Chrome 90`) and users with `prefers-reduced-transparency: reduce` or `prefers-contrast: more`, listening live to media query changes.
- Material system and interactions (`src/renderer/styles/liquid-glass.css`, `src/renderer/styles/index.css`, `src/renderer/App.tsx`, `src/mobile/index.html`):
  - Obsidian ambient studio light field, Fresnel specular catch-light rims, diagonal liquid sheen gradients, and grounded float shadows.
  - Floating Liquid Glass bottom dock with a spring-animated gliding active lens (`.bottom-nav__lens` via `--active-index`), luminous top-bar scrolled frost & search capsule, frosted hero pagination capsule (preserving full touch targets), convex glass play orbs, tablet glass navigation rail, dark-crystal elevated cards/settings/filters, liquid glass switches/pills/buttons, frosted sheets/dialogs/toasts, and lightweight player overlays (keeping `.danmu-pop` free of live blur over `<video>`).
- Verification and builds:
  - Visually audited 8 rendered high-DPI phone & iPad screenshots in headless Chrome (Home top/scrolled, Channel, Settings, Search sheet, iPad Home/Channel/Settings) and refined glass translucency, checked-switch contrast, and dock grid alignment.
  - `npm.cmd run typecheck`, `npm.cmd run check:rules`, `git diff --check`, and Vitest (`tests/liquid-glass.test.ts`, `tests/mobile-shared.test.ts`, `tests/mobile-back-navigation.test.ts` �?3 files, 17 tests) passed.
  - Playwright mobile E2E regressions in installed Chrome passed (9/9 tests, including legacy Android WebView 52 fallback, reduced-motion carousel, filter swipes, narrow phone, search, tablet home/channel/search, and phone landscape detail).
  - `npm.cmd run build:mobile` (static JS 150,865 bytes), `npm.cmd run sync:mobile:android` (276 assets), and `npm.cmd run sync:mobile:ios` (276 assets) passed; Android Gradle `testDebugUnitTest lintRelease assembleRelease assembleDebug` verified.
  - Committed as `f6aea2a` (`feat(mobile): add Liquid Glass UI material system and optics engine`) on `codex/package-ios-unsigned-20261224` and pushed to `worlt/MuFlow`.
  - Installed and launched the Android debug APK (`app.muflow.mobile`) on the user-authorized connected Android phone (`ZXDMIBT4D66D9DGI`, model `22041216C`), and confirmed the floating Liquid Glass dock, gliding active lens, play lens, and translucent overlays via real-device screenshot (`.tmp/device-shots/phone-liquid-glass.png`).
  - Triggered GitHub Actions `ios-unsigned.yml` on `codex/package-ios-unsigned-20261224` (run `51735737503`, succeeded in 1m22s on `macos-26`).
  - Downloaded `.tmp/ios-unsigned/run-51735737503/MuFlow-iOS-1.2.16-unsigned.ipa` (7,383,507 bytes) and verified SHA-256 `aa556f3105b1bf3a8b82e3768fd1a00a3af3579a32a94355988ef635bfb27067`.
  - No signing, Release publication, or upstream update check was performed.

## Mobile and tablet Liquid Glass polish, performance fix, and toggle, 2026-12-25

- Increased Liquid Glass translucency across the floating bottom dock, scrolled topbar, search capsule, tablet rail, sheets, dialogs, and controls (`src/renderer/styles/liquid-glass.css`) while keeping text legibility and edge catch-light highlights crisp.
- Removed the center play badge and corner remove button overlay from mobile/tablet Home "Continue Watching" cards (`src/renderer/components.tsx`, `src/renderer/pages.tsx`, `e2e/mobile.spec.ts`) so poster artwork stays unobstructed; users can still manage/remove history entries via the "更多" history page, and desktop hover overlays remain unchanged.
- Eliminated tab-switch and scroll frame drops (`src/renderer/liquid-glass.tsx`, `src/renderer/styles/liquid-glass.css`):
  - Replaced SVG `<feDisplacementMap>` in `backdrop-filter: url(#...)` (which triggered mobile GPU readback stalls on tab switches and scrolls) with a single-pass GPU-accelerated `blur` + `saturate` optical pipeline.
  - Promoted the gliding active lens (`.bottom-nav__lens`) and floating chrome to GPU-composited `transform`/`opacity` animations with lightweight shadows and zero layout thrash.
- Added an instant, restart-free **液态玻�?UI** toggle under **外观** in mobile/tablet Settings (`src/contract/types.ts`, `src/contract/constants.ts`, `src/shared/user-state.ts`, `src/copy.extra.ts`, `src/renderer/pages.tsx`, `src/renderer/App.tsx`, `src/renderer/styles/mobile.css`):
  - Defaults to enabled (`liquidGlass: true`), persists on-device, and toggles `:root[data-liquid-glass]` synchronously via `useLayoutEffect` in a single frame with no restart, no DOM remounts, and zero layout disruption.
  - Balanced tablet Settings two-column grid (`setgroup--appearance`, `setgroup--data`, `setgroup--about`) so all cards align cleanly.
- Verification and builds:
  - Visually audited updated phone and iPad screenshots in headless Chrome (`02-phone-home-scrolled.png`, `04-phone-settings.png`, `04c-phone-settings-off.png`, `08-ipad-settings.png`).
  - `npm.cmd run typecheck`, `npm.cmd run check:rules`, `git diff --check`, and Vitest (`tests/liquid-glass.test.ts`, `tests/mobile-shared.test.ts`, `tests/mobile-back-navigation.test.ts` �?3 files, 16 tests) passed.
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
- On the explicitly authorized Android phone, ran six enter/exit cycles with a generated silent 4 fps test clip. The same video element stayed mounted and playback time advanced. No JavaScript long tasks were recorded during the six transitions. Animation-frame gaps of about 115�?49 ms aligned with Android orientation changes. Direct native requests without rotation took 26�?9 ms in one eight-request sample. Graphics frame statistics varied between runs under screen recording, so they do not establish a stable frame-rate improvement by themselves.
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


## ��·��������� Android ʵ�����գ�2026-12-26

- ��ǰ�ƶ� WebBundle ���ؽ���ͬ���� Android��iOS ��Ŀ���ƶ��� Vitest 53 ���ļ���505 ��ȫ��ͨ�����ƶ��� Chromium/WebKit E2E �� 188 �168 ��ͨ����20 �ƽ̨�������������ͼ�顢�����顢�汾���� diff ����ͨ����
- Android Gradle �� testDebugUnitTest��lintRelease��assembleRelease��assembleDebug ��ͨ����debug APK ���� adb install -r ���ǰ�װ���û���Ȩ�� Android 15 �ֻ���δ���Ӧ�����ݣ�MuFlow ����ǰ̨���С���ʵ��·����ҳ����л���·���飬�����޾���Դ��ʾ 20 ��������˴β�ѯ�� Avatar����ɹ���Դ����ʧ�ܣ����صĲ�������Ҳδƥ���ѯ�ʡ�ʵ���������ѱ��������������¼�С���ǰ MuFlow ����û�м�¼�� AndroidRuntime ������
- ���ղ���λ�� .tmp/packages/route-search-acceptance-20261226/��Android debug APK SHA-256 Ϊ 640690b35ee7972bcbf953f6daaa4af6aab7bce04c438a36a1f5a495f16c2025��Android release APK SHA-256 Ϊ 6d1953ae527e3d01e03ab649d6858793ed695777918d05061c23b35cf955edbc������δǩ��״̬��
- iOS IPA SHA-256 Ϊ bafa9a45357c09dd328481095edf410d762b5f715e819e4afd977a04b8b92d48������û�� Xcode����˽���ǰ 277 �� WebBundle �ļ�װ���ǰ macOS CI ��֤�� iOS ԭ���������� WebBundle ��� IPA ��Ŀ�����ֽڱ��ֲ��䡣IPA ZIP �� bundle Ԫ���ݼ��ͨ�����ð�δǩ����Ҳδ��װ�� iPad������ԭ���ؽ��͸���ǩ����װ���� macOS/Xcode ���û����Ƶ� Apple ǩ��������
- ����δ�ύ�����͡�ǩ���򷢲�����ǰδ�ύ�������Ķ��������

### ����

���� MuFlow at C:\D\A_code\MuFlow. Preserve the existing uncommitted changes. Mobile route-search tests, Android APK builds, and Android phone smoke checks passed. Review .tmp/packages/route-search-acceptance-20261226/ for the debug APK, unsigned release APK, and unsigned IPA. Live providers had partial failures and one source returned unrelated results for Avatar. The current unsigned IPA contains the latest 277-file WebBundle, with native IPA entries reused byte-for-byte from the latest verified macOS CI package. A native Xcode rebuild and any iPad signing or installation remain outstanding.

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

Continue MuFlow at C:/D/A_code/MuFlow. Preserve the uncommitted changes. The standalone route manager is installed on the Android phone. Review feedback on Settings → 线路管理, touch targets and return behavior. Leave the empty list text-only. Any further real-device operation needs user authorization.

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

## Mobile and tablet Liquid Glass controls

- Fixed a cascade conflict in `src/renderer/styles/liquid-glass.css`. The ordinary mobile page styles had been overriding the glass backgrounds on settings, filters and watch controls. Page materials now share the pages layer and preserve the original border widths and touch targets.
- The first visual pass had hard perimeter reflections and an overly bright convex switch thumb. On 2026-12-27, removed panel-sized radial highlights, softened the contour to a single inset edge, restored a discreet poster-card edge, and reduced the switch-thumb specular surface. Card labels keep a small local blur. Interactive controls use a restrained edge highlight.
- Added compiled-style checks in `e2e/mobile.spec.ts` for phones and tablets, including opt-out, stable sizes, high contrast, filter selection and history card playback. The return test now distinguishes the route page from settings and waits for the list between Back actions. The size test waits for the asynchronous version label.
- The final mobile build passed. Typecheck, rule guard, four glass unit tests and 24 focused Chromium/WebKit cases passed after the softer material revision. Android and iOS sync each verified 276 Web assets. Updated phone and tablet fixture comparisons are under `.tmp/glass-check/`. Real-device appearance has not been tested.
- Next step is to review settings, filters and history on a real Android screen once the user authorizes device access. No real device, native package, signing or publication was involved in this change.


## Unified mobile Liquid Glass and Android review, 2026-12-27

- Unified switch track and thumb materials across the mobile app. Shared mobile surface and button materials now include route-management pages, with all overrides gated by the global Liquid Glass preference so turning it off restores the original styles.
- Added Chromium and WebKit coverage for Settings and route management. Verified the enabled material, off-state restoration, unchanged switch dimensions and panel layout properties. Six focused E2E cases, four Liquid Glass unit tests, typecheck, rule guard and diff checks passed.
- Synced and built the Android debug app. The APK contains 277 verified Web assets and passed signature verification. Installed with adb install -r on the previously authorized Android phone. Version remains 1.2.16, first-install time is unchanged, and app data was preserved.
- Reviewed Settings, route overview and route detail on the phone. Also disabled Liquid Glass and confirmed route management returned to its original opaque surfaces, then restored the preference. Screenshots are in `.tmp/glass-check/device-unified-settings.png`, `.tmp/glass-check/device-unified-routes.png`, `.tmp/glass-check/device-unified-route-detail.png`, and `.tmp/glass-check/device-glass-disabled-routes.png`.
- APK SHA-256: A7F9EBCD3C2662D2CE368C60D49A33975689CCED9A615C6C062183D57A615D16. No signing release, publication or Git push was performed.

## Switch specular highlight refinement, 2026-12-27

- Reworked the shared mobile switch to use the bottom-nav lens rim, with a sharper upper catch-light and clearer specular bands on the thumb. Removed backdrop blur from both track and thumb to avoid the frosted appearance. The global preference still gates the material.
- Added Chromium/WebKit regression assertions that the switch track and thumb have no backdrop filter. Four focused E2E cases passed. Mobile build, typecheck, rule guard, and `git diff --check` passed.
- Rebuilt and installed Android debug APK with `adb install -r` on the previously authorized phone. Opened Settings and visually reviewed the enabled switches. Screenshot: `.tmp/glass-check/glass-settings-polished.png`.
- App data was preserved. The new APK is the standard debug output at `android/app/build/outputs/apk/debug/app-debug.apk`. No release signing or publication was done.

## Switch color correction, 2026-12-27

- Replaced the muddy translucent checked track with a vivid mint-green glass gradient and stronger green edge glow. Shifted the thumb reflection from gray-blue to bright mint while keeping a sharp white specular edge. Shared selectors continue to cover settings and route-management switches.
- Verified the installed Settings screen on Android. Screenshot: `.tmp/glass-check/glass-settings-vivid.png`.
- Mobile production build, typecheck, rule-literal guard and four Chromium/WebKit liquid-glass regressions passed. Android debug build succeeded and was installed in place with `adb install -r`.

## Switch glass material balance, 2026-12-27

- Removed the opaque checked-state green gradient and strong outer glow after on-device review showed a lit-plastic appearance. The switch now uses a lower-opacity mint tint over the existing surface, directional lens reflection, and a restrained bright rim. The thumb uses a translucent mint cast with a narrow specular highlight.
- Kept backdrop filters disabled on the switch and thumb. This avoids haze on the small control while making the underlying surface visible through its tint.
- Focused Chromium/WebKit tests passed (4/4), including Liquid Glass opt-out restoration. Typecheck and diff checks passed. Rebuilt and installed the Android debug app in place, then reviewed `.tmp/glass-check/glass-settings-lens.png` on device.

## Switch highlight and brightness refinement, 2026-12-27

- Increased checked-track mint transmission and sharpened its upper specular reflection and rim while keeping the low-opacity tint and restrained outer reflection. Increased the thumb's clear white highlight and lower-edge reflection for a more glossy surface.
- Verified on the Android Settings screen. Screenshot: `.tmp/glass-check/glass-settings-highlight.png`.
- Four focused Chromium/WebKit tests, typecheck, mobile production build, Android debug build and in-place installation passed. No app data reset.

## Unified Liquid Glass surface pass, 2026-12-27

- Extended the existing mobile-only Liquid Glass material system so regular icon buttons, selects, filter pills, tabs, episode controls, search suggestions, route-search rails and cards, rank rows, cast portraits, settings, search sheets and mobile watch panels follow the bottom navigation lens and rim.
- Kept primary and danger actions semantically distinct. Small switches keep their sharp directional reflections without backdrop blur so they stay clear on Android WebView. The solid capability tier retains painted reflections and the same hierarchy, while the existing preference still removes every override in one frame.
- Added regression assertions for route-search cards and rail buttons, search suggestions, line sheets and route switches. Updated the route-manager material assertion to reflect the intentional no-blur switch treatment.
- npm.cmd run typecheck passed. npm.cmd run build:mobile passed with the existing HLS chunk-size warning. The focused Liquid Glass, search, route-search, route-manager, player-card and tablet tests passed in Chromium and WebKit, 26 cases total. git diff --check passed.
- Browser visual inspection through the CUA channel was unavailable because the browser access host was unavailable. This pass has no new real-device review, package installation, signing, publication or Git push.

### Next session

Continue MuFlow at C:/D/A_code/MuFlow and preserve the existing uncommitted changes. Review the updated search, cards and sheets on a real Android screen after the user authorizes device access. No desktop styling was changed because the Liquid Glass scope remains Android phone, Android tablet and iPhone/iPad mobile UI.
## Liquid Glass re-review, 2026-12-27

- Rechecked the mobile-only stylesheet and compiled behavior. All 106 root-level selector rules include the mobile gate, and the Liquid Glass opt-out remains covered.
- Chromium and WebKit passed 14 focused cases for cards, route picker, Settings, route management, channel filters, route-search cards and phone suggestions. The four Liquid Glass unit tests passed. TypeScript typecheck and the mobile production build passed.
- `git diff --check` passed. No phone or iPad was operated, so the latest search/card/sheet appearance still lacks a new real-device visual review.
- The current checkout is on `codex/package-ios-unsigned-20261224`, while the older session-state summary says `muflow`. The branch was left unchanged.

## Liquid Glass correction after user review, 2026-12-27

- Restored the original Liquid Glass capsule and focus rim on the mobile search field, and restored the glass finish on recent-search chips. Hot-search rows remain unframed and plain. This corrects the previous pass, which removed styling from more of search than requested.
- Restored Liquid Glass to each route-search rail button while leaving the rail container transparent and without an outer frame. Kept the active button treatment distinct. A first browser run caught a CSS layer-order conflict, which was fixed by placing the rail rule in the mobile pages layer.
- Increased checked-switch track brightness and the upper specular reflection, without reintroducing the diagonal stripe or backdrop blur.
- `npm.cmd run build:mobile`, `npm.cmd run typecheck`, and `git diff --check` passed. The focused mobile E2E set passed 8/8 across Chromium and WebKit for switch appearance and opt-out, route-search rail/buttons, search-field and hot-search appearance, and recent-search chips.
- Synced Android assets and ran `testDebugUnitTest lintRelease assembleDebug` successfully. Installed the debug APK in place on the previously authorized Android phone. Version remains 1.2.16 / code 16, the first-install timestamp is unchanged, and app data was preserved. APK SHA-256: `0EB6826E3AB46F06ABBB1A21A60F04AE75299067D843E86696AD96CC368CC9F5`.
- Reviewed enabled Liquid Glass on-device. Screenshots: `.tmp/glass-check/muflow-settings-final.png`, `.tmp/glass-check/muflow-search-final.png`, and `.tmp/glass-check/muflow-route-search-final.png`. Search field and recent chips retain their glass treatment, hot-search rows have no added frames, the route-search rail has glass buttons with no outside frame, and the switches are visibly brighter. The preference remains on.
- No release signing, publication, or Git push was performed.


## Switch brightness follow-up, 2026-12-27

- Responded to the user's report that the switch was still too dim. Increased the checked track tint to `rgb(92 220 160 / 0.9)` and raised the upper and lower specular reflections while preserving the no-diagonal-stripe treatment and fixed dimensions.
- Mobile production build, focused switch E2E in Chromium and WebKit (2/2), typecheck, and diff whitespace check passed. Synced Android assets, built the debug APK, and installed it in place. The first-install timestamp remains `2026-12-24 11:55:15`.
- Reviewed the enabled switch on the phone. Screenshot: `.tmp/glass-check/muflow-switch-brighter.png`. App data was preserved. No signing or publication was performed.


## Switch material softened after plastic appearance feedback, 2026-12-27

- Reduced the checked track fill from the high-opacity bright revision to `rgb(96 215 160 / 0.68)`, restored the shared accent rim, and softened the interior reflections. This keeps the brighter mint cast while allowing more of the dark surface through.
- Mobile build, switch E2E on Chromium and WebKit (2/2), typecheck, and `git diff --check` passed. Rebuilt and installed Android debug APK in place. Screenshot: `.tmp/glass-check/muflow-switch-glass-balanced.png`. First-install time remains `2026-12-24 11:55:15`. APK SHA-256: `47B96B3D4BF3E28D971090E5FD52BE2B19203AC834E60A4495A5FAA1938DA731`.


## Switch transparency follow-up, 2026-12-27

- Reduced the checked track tint opacity to `0.42` so more of the Settings surface shows through. Kept the soft lens reflection and shared rim. No added blur or striped reflection.
- Mobile build, Chromium and WebKit switch E2E (2/2), typecheck, and `git diff --check` passed. Synced and rebuilt the Android debug APK, then installed it in place on the authorized phone. Screenshot: `.tmp/glass-check/muflow-switch-more-transparent.png`. App data and first-install time were preserved. APK SHA-256: `FA99F9F573655777F5EEAA59FC4673A5DC71450A02EB04E8A6B2C9D85640D54D`.


## Switch saturation and transparency follow-up, 2026-12-27

- Raised the checked-track mint saturation to rgb(0 238 145 / 0.56) and removed the extra pale overlay, retaining the existing lens rim and directional highlight. The switch and thumb keep backdrop blur disabled.
- Recovered e2e/mobile.spec.ts from ordered local session patches after an accidental encoding write, preserving the existing test changes. Updated the track-alpha assertion to 0.56.
- npm.cmd run typecheck passed. Focused Liquid Glass E2E passed 4/4 in Chromium and WebKit. npm.cmd run build:mobile and Android testDebugUnitTest lintRelease assembleDebug passed. Android assets verified 276 files.
- Installed the debug APK in place on the previously authorized Android phone. The package remains version 1.2.16 / code 16, and first-install time remains 2026-12-24 11:55:15. Settings screenshot: .tmp/glass-check/muflow-switch-saturated-transparent.png. App data was preserved.
- No release signing or publication was performed.


## Switch opacity adjustment, 2026-12-27

- Raised checked-track tint opacity from 0.56 to 0.62 so the switch reads more solid than the bottom dock while retaining the saturated mint tint and lens reflection. The dock itself is unchanged.
- Typecheck passed, and focused Liquid Glass E2E passed 4/4 in Chromium and WebKit after rebuilding the mobile bundle.
- Android testDebugUnitTest, lintRelease, and assembleDebug passed. Installed the APK in place and reviewed the Settings screen. Screenshot: .tmp/glass-check/muflow-switch-less-clear-than-dock.png. First-install time remains 2026-12-24 11:55:15.


## Switch dock-reference refinement, 2026-12-27

- Reworked the checked switch into a deeper emerald lens with a restrained top catch-light, darker lower reflection, and a softer thumb rim. Kept the switch more solid than the dock and left dock/search styling unchanged.
- Fixed the final unlayered blur-mode switch tint override that had been restoring the earlier color over the layered component rule.
- Chromium and WebKit Liquid Glass switch tests passed (2/2). Mobile build and typecheck passed. Android testDebugUnitTest, lintRelease, and assembleDebug passed. Reinstalled the debug app in place on the authorized phone and reviewed Settings. Screenshot: .tmp/glass-check/muflow-switch-dock-reference.png.
- Liquid Glass opt-out and switch dimensions remain covered by the focused browser test. No release signing, publication, or Git push was performed.


## Switch transparency follow-up, 2026-12-27

- Reduced the checked track tint to rgb(0 202 138 / 0.5) and the thumb tint to rgb(116 225 178 / 0.24). Lowered the thumb's pale gradient and edge reflections so the dark surface and track color read through while preserving the top catch-light.
- Chromium and WebKit focused Liquid Glass tests passed (2/2), including opt-out restoration and unchanged dimensions. Mobile build and typecheck passed. Android testDebugUnitTest, lintRelease, and assembleDebug passed. Installed in place on the authorized phone and reviewed Settings. Screenshot: .tmp/glass-check/muflow-switch-more-transparent.png.
- No release signing, publication, or Git push was performed.


## Switch mint and white-glass thumb refinement, 2026-12-27

- Reduced the checked-track mint tint to 0.52 opacity to keep the active state easy to see while lowering the uniform, plastic-looking fill. The track retains the same bottom-navigation lens gradient and rim.
- Changed the thumb to a translucent cool-white lens with the existing directional highlight and rim, so it reads clearly against the mint track. Dimensions and Liquid Glass opt-out behavior are unchanged.
- Mobile production build and focused Chromium/WebKit Liquid Glass test passed (2/2). Typecheck and git diff --check passed. Synced Android assets, assembled and installed the debug APK in place on the previously authorized phone. First-install time stayed 2026-12-24 11:55:15.
- On-device Settings screenshot: .tmp/glass-check/muflow-switch-white-glass.png. App data was preserved. No release signing, publication, or Git push was performed.


## Switch track matched to mobile dock accent, 2026-12-27

- Replaced the switch track?s saturated cyan-green with the mobile bamboo accent token (122 225 177) at 0.58 opacity. This aligns its hue with the bottom navigation and keeps the white translucent-glass thumb.
- Mobile build, Chromium/WebKit switch regression (2/2), typecheck, and git diff --check passed. Synced Android assets, assembled and installed the debug APK in place on the authorized phone. First-install time remains 2026-12-24 11:55:15.
- Reviewed the Settings screen on-device. Screenshot: .tmp/glass-check/muflow-switch-bottom-color.png. App data was preserved. No release signing, publication, or Git push was performed.


## Switch brighter mint and crystal rim, 2026-12-27

- Raised the checked track?s mobile bamboo tint opacity from 0.58 to 0.68, increased the cool-white thumb tint to 0.9, and added inset-offset hairline white outlines for a clearer glass edge. The same styling applies in solid-contrast mode and preserves control dimensions.
- Mobile build, focused Chromium/WebKit switch regression (2/2), typecheck, and git diff --check passed. Synced Android assets, assembled and installed the debug APK in place on the authorized phone. First-install time remains 2026-12-24 11:55:15.
- Reviewed Settings on-device. Screenshot: .tmp/glass-check/muflow-switch-brighter-edged.png. App data was preserved. No release signing, publication, or Git push was performed.


## Android bottom-navigation performance investigation, 2026-12-27

- Continued on the connected Xiaomi 22041216C / Android 15 phone. Android display diagnostics report 1080 ? 2460 and a 60 Hz active render rate. The existing debug app was installed in place. First-install time and app data were preserved.
- Kept the mobile and tablet no-overlap page switch, bounded tab-page cache, page scroll restoration, and Android painted-glass settings overrides. Reverted a native-Android-only uncached rendering experiment because warmed channel revisits reached 215?297 ms frame gaps. Kept no permanent GPU-layer promotion or global animation/shadow removal from diagnostic CSS overrides.
- Added `docs/muflow/ANDROID_NAV_PERF.md` as the durable measurement ledger. It identifies `.tmp/nav-perf/` as local ignored scratch and describes the harness, trace findings, and uncertainty.
- Focused mobile Chromium/WebKit regression selection passed 12/12 after correcting `evaluateAll` argument forwarding and the platform-specific switch-style assertion. `npm.cmd run typecheck` passed. `npm.cmd run build:mobile`, Android sync (276 verified Web assets), Android `:app:assembleDebug`, and in-place install passed. `git diff --check` passed.
- Same-process measurements varied between runs, and thermal-service cached CPU/GPU readings conflict with current HAL readings. Trace events point toward GPU-command and raster synchronization costs but do not identify a single proven CSS culprit. No zero-dropped-frame or stable performance claim is made.
- Next, use `HANDOFF.md` to continue with rested-device repeated per-route baselines and short route-specific traces, then test only one measured Android material/compositor adjustment at a time. Preserve the mobile cache, scroll state, iPad materials, user data, and the existing desktop/TV boundaries.

## Bottom-navigation cache identity and opt-out feedback, 2026-12-27

- Fixed the warm mobile tab cache so a route with the same logical `pageMemoryKey` keeps its original React element identity. The previous code retained the tab wrapper but replaced the active page element on every `AppContent` render, which still drove `MemoPageScroll` and the page subtree on revisits. Loading and error states are excluded from the retained-tab path so a spinner or recovery page cannot become the permanent cached page.
- Kept the no-overlap page switch and bounded four-tab cache. Removed the bottom-dock press opacity reduction in the non-Liquid-Glass path, so a tapped item no longer flashes to 60 percent opacity before returning to its normal navigation appearance. The browser regression test holds the item during `:active` and checks opacity remains 1.
- `npm.cmd run typecheck` passed. The focused mobile Chromium and WebKit selection passed 6/6, covering cached navigation, Liquid Glass opt-out restoration, control dimensions, and the no-darkening dock press state.
- `npm.cmd run build:mobile` passed. Android sync verified 276 Web assets. Android `:app:assembleDebug` passed and the debug APK was installed in place without clearing app data.
- The final controlled Android run used three warmed Home, Channel, Library, and Settings cycles after a separate warm-up. The maximum frame gaps by route were Home 66.6, 66.7, and 83.4 ms, Channel 164.9, 183.2, and 230.7 ms, Library 33.3, 33.4, and 49.4 ms, and Settings 33.1, 82.3, and 82.4 ms. `gfxinfo` recorded 314 frames, 18.15 percent janky frames, a 73 ms 90th percentile, and 4 missed vsync events. This is a final device sample, not a controlled before-and-after claim.
- The short WebView trace and diagnostic material variants still point to GPU command submission and raster synchronization. Keeping hidden pages visible, adding grid `content-visibility`, disabling dock animation, and keeping hidden pages in permanent visibility all failed to produce a repeatable improvement, so none of those experiments were retained.
- The remaining Channel spikes are unresolved on this 60 Hz Android WebView and need route-specific trace work or a rested-device repeated run before another production material change. No refresh-rate override, thermal override, global motion suppression, signing, publication, or Git push was performed.


### Route-specific continuation, 2026-12-27

- Captured warmed Home -> Channel and Library -> Channel traces. One click dispatch reached 21.5 ms. GPU traces contained shared-image creation around 19-26 ms and a command task around 49 ms, alongside raster and image-decode work. No single cause is proven.
- Channel exposed 496 descendants, 30 complete poster images, and 9 images in the viewport. The cached DOM and image resources do not guarantee resident GPU textures while the page is hidden.
- A temporary no-lens-transition comparison showed overlapping p90 values at 27.4 and 27.6 ms. No CSS change was retained. ADB-tap and WebView hash-route samples both continued to show long frames. ADB input uses the live WebView event path and frame gaps are observed in-page.
- The Android 15 device selects Android System WebView 131.0.6778.260 and an ARM Mali-G610 MC6. Chrome Android stable 159 was announced on December 17, 2026 with stability and performance improvements. No system WebView update was performed because it affects other apps. A same-condition re-test after an authorized official update is the next strongest diagnostic.
- Current thermal HAL readings remain around 24-26 C while cached service entries still show old high values and status 3. Continue to report these separately.


### Channel indicator layout follow-up, 2026-12-27

- The user declined an Android System WebView update. Keep system WebView unchanged and continue MuFlow-only work.
- `Topbar` in `src/renderer/App.tsx` now batches indicator geometry reads before style writes. Its initial sync is scheduled from `ResizeObserver` after layout, and the observer watches both the category container and its links.
- Focused Chromium/WebKit mobile regression tests passed 8/8. TypeScript and mobile build passed. Android sync verified 276 assets, debug assembly passed, and the APK was installed in place. First-install timestamp remained 2026-12-24 11:55:15.
- Six post-change route traces measured Home -> Channel click dispatch at 18.12-18.67 ms and maximum Layout at 5.24-5.50 ms. Library -> Channel measured 19.02-20.18 ms and 5.28-5.43 ms. Earlier reference traces are too few for a precise before/after estimate.
- End-to-end frame samples remain noisy and show no stable improvement. p90 medians were 25.1 -> 37.7 ms for Home -> Channel and 26.8 -> 30.0 ms for Library -> Channel across the latest comparison. Maximum gaps remained about 115-271 ms, and GPU command waits reached large values. Do not report the navigation as fixed.
- Temporary no-lens and page-entrance-animation overrides did not support a production animation change. The bottom dock opt-out no-dimming behavior remains covered.

### Android navigation poster/filter continuation, 2026-12-27

- User declined Android System WebView update. Continued only inside MuFlow and retained phone data.
- Corrected temporary A/B probes kept the production BottomNav lens animation. Home -> Channel still showed 99-316 ms maximum requestAnimationFrame gaps and Library -> Channel 232-330 ms. No image, mask, gradient, shadow, entrance-animation, or containment treatment reliably beat run variance.
- Hiding only the channel filter panel reduced one block to Home -> Channel 32.9-66.2 ms and Library -> Channel 66.1-94.3 ms maxima. It removes needed controls, so this is a localization clue and not a production candidate.
- New short traces recorded click dispatch at 18.95/18.67 ms and one GPU command wait at 112.9 ms. The trace did not tie that wait to a filter/sort control. The GPU/raster long-tail cause remains unresolved.
- Focused Chromium/WebKit regressions passed 6/6, including cached tab page reuse and dock opacity after disabling Liquid Glass. Typecheck and diff check passed. No new production code or APK install in this continuation.
- A direct device no-glass probe restored the original preference and observed opacity 1. Android WebView did not report :active in the pointerdown handler, so the physical held-touch comparison remains incomplete.
- Continue with filtered trace ownership analysis. Do not claim the navigation is smooth or update shared WebView.

## UI-wide navigation follow-up, 2026-12-27

- Three warmed, interleaved Home -> Me, Home -> Settings, and Home -> Channel samples show 29.3-66.1 ms maxima for Me, 82.2-89.0 ms for Settings, and 264.1-363.4 ms for Channel. Me's first sample is an outlier. Channel remains the strongest repeatable long-frame case, while the user's broader UI-switch stutter is supported by Settings samples.
- Same-harness route traces show GPU command waits up to 129.35 ms on Settings and 180.12 ms on Channel. Renderer-main-thread longest RunTask values were 21.18 ms and 31.15 ms respectively. Channel included a 23.78 ms click EventDispatch and 13.24 ms UpdateLayoutTree. These events overlap and do not establish a single cause.
- Android System WebView, display mode, app data, installed package, and production source were unchanged. No experimental CSS was retained. Full values and artifact names are recorded in `docs/muflow/ANDROID_NAV_PERF.md`.
- Next, investigate whether a lower-overhead compositor or raster trace can attribute the waits to a stable layer. Retain no visual change without repeated, visible-preserving gains outside measurement noise.
## Time-valid trace mapping check, 2026-12-27

- A diagnostic CDP harness requested node descriptions as PaintImage trace events arrived. Channel had 422 PaintImage events across 153 node IDs, with 137 IDs resolved and 16 failures. The visible mappings included hero and card images, while filter-chip classes were not prominent in that marked window.
- Settings had 53 PaintImage events over 29 IDs, with only 2 IDs resolved and 27 failures. Its surface attribution remains insufficient. This harness adds CDP work during tracing, so its GPU maxima (99.5 ms Channel, 75.8 ms Settings) are diagnostic and not comparable to the rAF baseline.
- No production edits were made. The mapping does not prove a poster cause or rule out filters. Details and limitations are in `docs/muflow/ANDROID_NAV_PERF.md`.
- Next, correlate valid Channel image mappings with the exact GPU-wait time range and seek less intrusive layer ownership for Settings. Keep any experimental optimization out of production unless controlled visible-preserving reruns beat measurement noise.
- The instrumented longest GPU interval overlapped 16 raster Flush events and no PaintImage event on Channel. Settings overlapped 14 raster Flush events and one `card__media` PaintImage. This supports raster synchronization, but the rendering owner remains unproven.
## Hidden Library tab route work fix, 2026-12-27

- Removed `LibraryPage`'s subscription to the global route. The hidden cached Library page no longer rerenders for unrelated tab switches or remounts `LibraryResults` under an unrelated route key. Results now use the same `pageMemoryKey` already used for the tab cache. Switching between favorites and history still updates the key.
- A focused DOM-identity regression fails on the rebuilt old implementation and passes on the fix. Chromium/WebKit focused navigation checks passed 6/6 after adding an initial-cache-ready wait to stabilize the existing test.
- Typecheck, mobile build, Android 276-asset sync, debug assembly, and in-place install passed. `firstInstallTime` is unchanged at 2026-12-24 11:55:15.
- Two post-fix three-sample phone blocks have Channel median maximum frame gap 264.35 ms versus 300 ms in the preceding three-sample block. Settings and Me results are noisy and Channel still reached 316.7 ms. Keep the fix as removal of confirmed redundant hidden-page work, while treating the frame-pacing impact as promising but unconfirmed. Details are in `docs/muflow/ANDROID_NAV_PERF.md`.
- Next, repeat identical route-order sampling after the device rests, then inspect the remaining Channel GPU/raster wait. Do not claim UI stutter is resolved.
## Hidden cached-page scroll work fix, 2026-12-28

- Fixed `PageScroll` callbacks in `src/renderer/App.tsx` so a hidden cached page does not perform scroll-layout reads, update the active page's shared topbar state, or overwrite its saved route-leave position.
- Added three production-fixture E2E regressions in `e2e/mobile.spec.ts`. Before rebuilding `dist-mobile/`, the hidden layout-read and position-restoration checks failed against the old bundle. After the mobile build, focused Chromium/WebKit checks passed 6/6 and the wider phone-navigation selection passed 12/12.
- Typecheck, mobile build, 276-file Android asset sync, Android debug assembly, and in-place `adb install -r` passed. First install remains 2026-12-24 11:55:15, confirming retained app data. WebView remains 131.0.6778.260 and the display remains at 60 Hz.
- Interleaved three-cycle phone measurements remain noisy. Old/new median maximum frame gaps were Me 66.1/66.0 ms, Settings 131.8/99.0 ms, and Channel 164.8/247.7 ms. The new Channel samples ranged 181.4-248.1 ms. No stable end-to-end gain is established, and the reported stutter remains unresolved.
- Offscreen chip `display:none` and `visibility:hidden` diagnostic variants did not beat run noise and were removed. Keep all filter controls and visual treatments.
- Next, continue investigating visible-preserving Channel renderer/GPU activation cost with narrow traces. Keep System WebView, display state, and device data unchanged. Do not claim the issue is fixed.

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

## Phone channel sort and filters, 2026-12-28

- The phone layout in `src/renderer/styles/mobile.css` uses one dark track for 最热 / 最新 / 高分 and plain text for inactive choices in 类型 / 地区 / 年份. Each current choice has a mint fill and stronger type. Hit areas are 40 CSS px tall, up from 34. The phone filters no longer receive the shared panel, chip highlights or backdrop blur from `liquid-glass.css`. The tablet controls, channel navigation and bottom dock keep their materials.
- `FilterRows` in `src/renderer/pages.tsx` uses `extra.channelSort` for the sort group's accessible name. `e2e/mobile.spec.ts` checks the compiled phone styles and selection changes. The new check failed against the old glass panel. After the rebuild, the focused Chromium/WebKit run had 15 passes and one Android-only swipe test skipped on WebKit. That test passed in Chromium. After correcting the test's element type handling, typecheck and both phone filter tests passed.
- Mobile build, sync of 276 Android assets, debug assembly and in-place installation passed. The original first-install time was unchanged. Verified all four selections together on the phone and restored 最热 and 全部. The local comparison is `.tmp/channel-design/channel-comparison.png`.
- Keep the phone filter styling when resuming the separate navigation investigation. No frame pacing measurements were taken for this visual change.

## Home rankings, 2026-12-28

- In `src/renderer/styles/liquid-glass.css`, mobile ranking lists keep the phone panel and selected tab materials. Rows use a separator from the title column through the score and a mint fill on press. Ranks below the top three use the secondary text color. The same rules apply to the tablet columns and the shared anime list. Liquid Glass off, desktop and the tablet hero sidebar are unchanged.
- In `e2e/mobile.spec.ts`, the phone and tablet checks reproduced the old row gradients and shadows. A WebKit return from the movie detail page also left a hover fill on a different row. Touch-only layouts now suppress that fill. The rebuilt mobile bundle passed the eight focused Chromium/WebKit checks, including narrow titles, missing scores, board switching, detail return, tablet rotation and the glass preference.
- Typecheck, mobile build, Android sync (276 assets) and offline debug assembly passed. Local fixture previews at 320, 390, 686 and 1143 CSS px are in `.tmp/rank-design/`. See `.tmp/rank-design/ranking-comparison.png` for the phone comparison. No physical device was accessed. Next, review on Android if authorized.

## Liquid Glass switch and Android phone transitions, 2026-12-28

- `LiquidGlassSwitch` in `src/renderer/pages.tsx` responds during the local write and rolls back on failure. `LiquidGlassDefs` in `src/renderer/liquid-glass.tsx` defers Android activation until the thumb finishes or cancels, and suppresses simultaneous unrelated color transitions. `App.tsx` exposes the active tab. `styles/liquid-glass.css` fades only Settings lighting. `styles/mobile.css` adds a short incoming fade for Android phone Channel and Settings. Keep the previous page hidden. A translated viewport interfered with horizontal filter swipes.
- Passed typecheck, four Liquid Glass unit checks, the mobile build, Android sync of 276 Web assets, offline `:app:assembleDebug`, verification of all 277 packaged entries including integrity metadata, and APK v2 signature verification. The focused `e2e/mobile.spec.ts` selection passed 39 checks. The Chromium-only touch swipe check passed and was skipped in WebKit. Coverage includes storage failure, rapid inputs, leaving mid-slide, reduced motion, hidden cached tabs, scrolling, and tablet layout.
- Installed `android/app/build/outputs/apk/debug/app-debug.apk` with `adb install -r`. The phone APK hash matched the build, version 1.2.16/code 16 and original first-install time were preserved, and Liquid Glass was restored to on. No system WebView or display changes.
- See [Android navigation performance](ANDROID_NAV_PERF.md) for the two final eight-pair runs. Median maximum frame gaps on activation went from 131.2 ms to 49.3 and 57.7 ms. Closing changed from 63.4 ms to 28.7 and 28.8 ms. Individual long frames remain. Next, investigate raster work when showing Home and Channel, retaining the swipe and reduced-motion checks.

## Mobile readability and episode selection, 2026-12-28

- In `src/renderer/styles/liquid-glass.css`, removed the shared reflections on generic buttons, icon buttons, tabs and content wrappers. The dock, switches, search field, route search rail, phone filters and home rankings retain their dedicated treatments. The user preference remains available.
- The detail preview and picker have no outer glass frame. The current episode uses dark text on solid mint, including both spans in a titled episode. The full list has an opaque background. Credits, review status, search results, library tabs and route lists use simpler surfaces. Dark backgrounds behind menus, playback messages and toasts improve contrast over moving content.
- The old generic button selector overrode the fill for 添加线路, 添加, 播放 and 重试. The form also redefines `--c-accent` for its tabs. Primary actions now use the route footer's `--bamboo-400` with `--c-on-accent`. Disabled submit buttons have a separate slate fill. Batch checkmarks follow the native checkbox state again.
- `e2e/mobile.spec.ts` covers the compiled cascade, numbered and titled episodes, jump, fullscreen, tablet, selection state, enabled and disabled actions, and overlay readability. The original build failed four focused Chromium checks. An intermediate build produced white instead of mint on the enabled form in both engines. After fixing the color source, the final focused run passed 67 tests with three Android-only cases skipped in WebKit and passed in Chromium.
- Passed typecheck, four Liquid Glass unit checks, mobile build, Android asset sync (276), offline debug assembly, APK v2 verification, and verification of all 277 packaged Web entries. Local fixture previews cover 320, 390 and 820 CSS px in both engines. The 390 px Chromium sample for 添加线路 changed from approximately 1.09 to 12.40 contrast, using the text and dominant local background pixels. See `.tmp/clarity/MuFlow-comparison.png`.
- The local APK is `android/app/build/outputs/apk/debug/app-debug.apk`. No physical device was accessed for this pass. Next, with explicit device authorization, check the inline episode row, the full list and route actions on Android. Navigation performance remains a separate investigation.

## Mobile button Liquid Glass follow-up, 2026-12-28

- `src/renderer/styles/liquid-glass.css` now gives mobile secondary `.btn` and `.icon-btn` controls the painted Liquid Glass material. Primary actions remain solid bamboo, danger actions retain their warning fill, and disabled actions keep an opaque slate surface with readable text. Selected and pressed secondary controls use the mint lens state. The poster-specific `.btn--glass` treatment remains separate.
- The route page receives a final scoped override because `mobile-routes.css` loads after the shared glass layer. The Android preference-change state suppresses unrelated button color interpolation so the switch and dock can finish their own motion without a page-wide flash. The glass-off and increased-contrast tiers remain free of the new blur-tier material.
- `src/renderer/MobileEpisodes.tsx` marks the episode-jump submit action as `btn--primary`. The first full run found that its old generic class let the new secondary selector override its mint fill. The corrected long-series tests pass on Chromium and WebKit, with the legacy WebKit case skipped by its existing platform condition.
- Added button material assertions to `e2e/mobile.spec.ts`, including Settings secondary actions, the route-page back button, primary add actions and the glass preference toggle. The full mobile suite passed 220 tests with 20 platform skips and zero failures. The focused route and glass selection passed 6 tests. The screenshot gallery passed 8 configurations across 320, 390, 820 and 1180 CSS px in Chromium and WebKit. Final captures show zero document overflow and preserve the sampled primary-action contrast at 12.40.
- `npm.cmd run typecheck`, `npm.cmd test -- tests/liquid-glass.test.ts` with 4 passing tests, `npm.cmd run build:mobile`, `npm.cmd run sync:mobile:android`, offline Android `:app:assembleDebug`, APK v2 verification and `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` passed. The bundle contains 277 verified Web entries. The APK was built locally and was not installed or tested on a physical device. Android navigation performance remains a separate unresolved investigation.
- Review artifacts are `.tmp/selective/buttons-final-board.png`, `.tmp/selective/mobile-buttons-final.log` and `.tmp/selective/buttons-final-*`. The next authorized visual check is the paused player, inline episode controls and both route-add states on Android. Do not update the shared WebView or change the existing navigation performance experiments while doing that check.

## Selective Liquid Glass and bright video, 2026-12-28

- In `src/renderer/styles/liquid-glass.css`, added low-contrast inset reflections to 收藏, 全部选集, 跳集, the active episode range, the selected route filter and import mode, and the search result's 详情 link. These controls use painted highlights without backdrop sampling. The 32 px visual treatment for 全部选集 and 跳集 retains a 44 px touch target. Only the normal glass tier receives these highlights.
- Kept the episode strip and list containers free of glass, the full sheet opaque, and the current episode and primary actions solid mint. Disabled batch actions now have a readable secondary label. Play and remove icons use a dark tint over artwork. The inline player uses a control-height gradient with brighter episode and duration text while controls are visible. No navigation, filter layout, persistence, player logic or native-shell changes.
- Four focused Chromium checks in `e2e/mobile.spec.ts` failed against the previous bundle. After the changes, `npm.cmd run typecheck`, `npm.cmd test -- tests/liquid-glass.test.ts` (4 passed), `npm.cmd run build:mobile` and the full `node node_modules/@playwright/test/cli.js test -c playwright.mobile.config.ts --reporter=list --workers=2` passed. Of 240 cases, 220 passed and 20 were skipped on the non-target engine. No failures.
- The local fixture gallery at `.tmp/selective/MuFlow-preview.html` contains 20 states for each of eight Chromium and WebKit configurations, with widths of 320, 390, 820 and 1180 CSS px. Both engines passed gallery navigation and sizing checks. Separate captures cover glass off (80), Chromium increased contrast (40) and a silent white video (24). The 304 final captures showed no document overflow or horizontal clipping of the sampled actions. See `.tmp/selective/MuFlow-comparison.png`. For the paused white clip at 390 px in Chromium, sampling the play glyph center and its immediate backing at the same coordinates before and after gave about 1.07 and 5.51 contrast. The primary route action and current episode retained 12.40 contrast. These measurements apply only to the sampled pixels.
- `npm.cmd run sync:mobile:android` verified 276 assets. An initial Gradle log path was relative to the wrong directory and the previous APK failed the Web asset check. Rerunning from the repository root with JDK 21 and `.\android\gradlew.bat -p android --offline :app:assembleDebug` succeeded. APK v2 verification and `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` passed for all 277 packaged entries. No device was connected or operated. Next, with explicit authorization, review the local APK on Android with a bright paused video, long series and both route add states. Navigation performance remains separate.

## Android on-device Liquid Glass acceptance, 2026-12-28

- Installed the authorized latest local debug build with `adb install -r` after `apksigner verify --verbose` passed APK v2 and `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` verified 277 entries. The installed SHA-256 matched the local APK before and after inspection. Version 1.2.16 / 16 and the original first-install timestamp stayed unchanged.
- On Android 15, checked Home and rankings, Channel and horizontal filters, Library, Settings, switch feedback, menus, both search modes, actor detail, route management and the player. Secondary actions had painted highlights and inset rims. Android native long press confirmed the mint back-button state. The regular and DRPY add forms kept distinct disabled and enabled actions. Neither address was submitted.
- For privacy, used temporary storage and media responses at the network and bridge boundaries in the installed WebView for the playback, search, library and batch cases. The actual renderer and player decoded a silent white clip. Checked the favorite state, line and speed menus, danmu settings, a numbered strip and the opaque full picker. Missing episode 421 disabled playback. Jumping to 309 succeeded and the selection survived returning from actor details and entering and exiting landscape fullscreen. Sampled contrast was 5.45 to 1 for the central play glyph, 12.40 to 1 for the current episode and enabled primary actions, and 8.47 to 1 for disabled add and jump actions.
- See [Android navigation performance](ANDROID_NAV_PERF.md) for the four warmed loops without recording, the two separately instrumented traversals and the limitations of the historical comparison. Page visibility and lens placement passed. Home and Channel still reached 165.3 and 113.5 ms between rAF callbacks. Investigate first-visible raster work next.
- Local evidence is in `.tmp/accept-1228/MuFlow-review.html` (37 screenshots and embedded video) and `.tmp/accept-1228/MuFlow-Android.mp4`. The separate recording used empty in-memory personal data. The final recording decoded and played successfully. The report passed local Chromium layout and image checks at 320, 393, 820 and 1360 px. Cold restart confirmed normal Home, no fixture, no playback and the saved Liquid Glass preference on. Temporary device recordings and ADB forwards were removed. No production code, WebView or display setting changed.

## Android navigation performance follow-up, 2026-12-28

- Repeated the installed Android build with native ADB taps at the device's unchanged 60 Hz rate. The candidate retained the previous Home or Channel surface as an offscreen laid-out page during direct browse-tab switches. The preceding package and candidate package were measured with the same warmed route harness.
- The candidate did not produce a stable gain. In the full-route blocks, Home median maximum gaps were 165.6 ms before and 166.6 ms with the candidate. Channel medians were 114.9 ms before and 132.1 ms with the candidate. In separate Home and Channel blocks, Home changed from 99.0 to 38.4 ms in one block and from 132.2 to 115.2 ms in another, while Channel changed from 41.2 to 58.1 ms and from 97.4 to 126.8 ms. The mixed results are within the observed run spread, and the retained surface has a higher memory and raster cost. The candidate was removed from `src/renderer/App.tsx` and `src/renderer/styles/mobile.css`.
- The final source still retains the bounded mobile tab cache, React page identity on warm revisits, inert hidden tabs, hidden-page `PageScroll` guards, scroll restoration, channel-indicator read batching and all current Liquid Glass materials. Hidden cached pages return to `display: none` and remain outside layout and focus.
- After the removal, `npm.cmd run typecheck`, `npm.cmd run build:mobile`, the focused navigation selection in `e2e/mobile.spec.ts` with 14 Chromium/WebKit passes, `npm.cmd run sync:mobile:android`, offline Android `:app:assembleDebug`, APK v2 verification and `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` passed. The APK contained 277 verified Web entries.
- The final APK was installed in place with `adb install -r`. It is version 1.2.16 / code 16. `firstInstallTime` remains 2026-12-24 11:55:15. The device remains on Android System WebView 131.0.6778.260 and 60 Hz. The saved Liquid Glass preference remained enabled. The dock computed to `rgba(20, 23, 30, 0.78)` with `backdrop-filter: none`.
- The final three-cycle full-route sample is `.tmp/revisit/finalNav.json`. Route median maximum gaps were Home 133.3 ms, Channel 29.0 ms, Library 49.4 ms and Settings 49.6 ms. Route maxima were 181.5, 33.3, 65.9 and 65.9 ms. The separate Home and Channel sample is `.tmp/revisit/finalPair.json`. Its medians were Home 164.9 ms and Channel 33.4 ms, with Home reaching 181.4 ms. These short samples show that Channel was quiet in this run while Home retained a long tail. They do not establish a fixed or dropped-frame-free navigation path.
- No Android System WebView update, refresh-rate change, thermal override, app-data reset, signing, publication or Git push was performed. The next investigation is a narrow Home first-visible raster or GPU trace after device rest. Keep new material and layer changes diagnostic until repeated measurements show a visible-preserving gain.

## Home raster follow-up, 2026-12-28

- Continued from the retained-surface reversion without changing production code. The phone stayed at 60 Hz and current HAL CPU and GPU readings were cool at about 24 C. Cached thermal readings remain internally inconsistent.
- Four warmed Channel to Home runs reached 103.4, 132.1, 132.3 and 132.1 ms maximum rAF gaps. Gfxinfo reported two janky frames in every run and zero slow bitmap uploads. Three short traces reached 116.1, 99.2 and 132.1 ms and showed GPU command spans of about 74, 139 and 169 ms. The trace recorded 67 Home `PaintImage` records, including images below the first viewport, but it did not prove a unique image or CSS owner.
- Interleaved runtime A/B tests for Home section `content-visibility`, hero slide `content-visibility` and removal of hero track `will-change` did not produce a stable visible-preserving gain. All overrides were removed. No APK was rebuilt or installed in this continuation.
- The current source remains the conservative version with bounded tab caching, inert hidden pages, scroll restoration, batched channel indicator reads and the existing Liquid Glass materials. The navigation issue is still open. See `docs/muflow/ANDROID_NAV_PERF.md` for the detailed numbers and scratch evidence paths.

### Next session

Do not repeat the three rejected Home CSS candidates. Keep the current source and APK. Continue only with a new trace attribution method or an explicitly authorized official Android System WebView update. Do not claim the navigation is fixed or dropped-frame-free.

## SurfaceFlinger producer attribution follow-up, 2026-12-28

- Captured eight warmed interleaved Home and Channel navigation samples with local Perfetto frame and frame-timeline data paired with the in-page rAF sampler. The installed APK, app data, 60 Hz display mode and WebView 131.0.6778.260 stayed unchanged.
- Home page maximum rAF gaps were 165.1, 198.5, 160.1 and 198.4 ms, with main MuFlow surface `QUEUE` maximum gaps of 84.8, 111.2, 59.7 and 116.2 ms. Their medians were 181.8 and 98.0 ms.
- Channel page maximum rAF gaps were 115.6, 115.6, 100.0 and 99.3 ms, with main surface `QUEUE` maximum gaps of 27.4, 23.3, 150.9 and 24.7 ms. Their medians were 107.8 and 26.0 ms. The 150.9 ms Channel queue interval is an outlier, so the route distinction is incomplete.
- The SurfaceFlinger main layer, app `Choreographer`, `WebViewFunctor::drawGl` and missed-frame markers show that some long frames reach the Android WebView producer and surface queue. They do not assign the cost to one image or CSS owner. No source optimization was retained.
- Temporary device files and the ADB forward were removed. The app was returned to Home. No build, installation, WebView update, app-data reset, display change or thermal override occurred during this continuation.

### Next action

Keep the current source and APK. Avoid more speculative material, layer or content-visibility changes. Continue only with a lower-overhead WebView compositor attribution trace or an explicitly authorized official WebView update. The Android navigation issue remains unresolved and no zero-drop-frame claim is warranted.

## Android Home caption raster and return timing, 2026-12-28

- The current installed debug APK is 1.2.16 / 16, SHA-256 prefix `DA84497A64E0`. Replaced the preceding `13D584DD23F3` package in place. The first-install timestamp stayed unchanged. WebView 131.0.6778.260 and 60 Hz were preserved. The final phone check showed normal Home, Liquid Glass enabled, no diagnostic override and no remaining capture files or forwards.
- Matched transient WebView content layers to raster tasks and decoder flushes during the first MuFlow buffer production interval. The animated Home caption took 23.1–43.8 ms in the original four traces and 1.1–1.7 ms in the final four. The Android phone rule for `.m-hero__caption` in `src/renderer/styles/mobile.css` keeps the contact shadow and tightens the far shadow. The same file explicitly pauses the cached Home carousel timer while hidden. No dock, page-cache or scroll changes.
- Extended the mobile carousel case in `e2e/mobile.spec.ts` for the Android and iOS shadow styles, direction animation and timer restart. The old Android bundle failed the shadow check. The first rebuild exposed the existing hidden-timer failure. Final typecheck, mobile build, 25 focused Chromium/WebKit tests (one platform skip), sync of 276 assets, offline debug assembly, APK v2 and all 277 packaged entries passed. See `.tmp/nav-perf/MuFlow-caption.png` for the fixture comparison.
- On the installed package, temporarily restoring the old shadow in six interleaved cycles per condition gave median maximum frame gaps of 99.0 → 66.0 ms from Channel to Home and 132.7 → 82.5 ms from Settings to Home. Home → Channel regressed from 37.2 to 66.3 ms. A second four-tab run confirmed the direction of both effects. Home still reached 166.7 ms. See [the measurement ledger](ANDROID_NAV_PERF.md) for the control runs and the conflicting Android jank counts.

### Next action

Keep the caption change and check Home → Channel first-buffer stalls against the dock label and background layers. Use the matched trace technique and verify any candidate in both directions and the four-tab cycle. Preserve the lens, tint, scroll restoration, swipe behavior and the user's decision to keep the current WebView. The navigation issue remains open.

## Android bottom navigation, direct gradients and stable shadows, 2026-12-28

The authorized phone now runs MuFlow 1.2.16 / 16 debug, SHA-256 prefix `347E2F6945DB`. It replaced the intermediate direct-gradient package `F923C9F19208` in place. Both builds retained app data and first-install time. The final hash matched the local APK. System WebView 131.0.6778.260, 60 Hz and thermal settings are unchanged. Finished on Home with the original scroll offset and Liquid Glass enabled. No temporary override, capture file from the probes or ADB forward remains.

- In `src/renderer/styles/liquid-glass.css` the Android dock and lens use the same gradient stops as their shared tokens, declared directly to avoid rerasterizing both on a tab change. Removed the two Settings-only box shadows that resized the layers. Settings now uses the normal deeper dock and lens shadows. Kept its lighter icon and text styling, 78% tint, motion, press response and opt-out.
- In `e2e/mobile.spec.ts` the two new cases check gradient equivalence, resistance to token changes, lens alignment, stable shadow geometry and the lighter Settings icon treatment. Both cases failed as expected on their respective old bundles. Final typecheck, mobile build, 31 focused Chromium/WebKit checks with one platform skip, fixture comparison at widths 320 and 393, Android sync (276 assets), JDK 21 offline debug assembly, v2 verification and 277 packaged entries passed. A native swipe moved the Channel filter by 266.2 CSS px. Home preserved its 500 px scroll position. All four tabs had one visible page, inert hidden pages and a centered lens.
- In six warmed native-tap circuits per condition on the final APK, temporarily restoring the previous variable gradients and Settings shadows produced a p90 of 116.7 ms for the per-switch maximum rAF gaps. The installed styling measured 66.5 ms. The single largest gap fell from 132.1 to 98.3 ms and Android jank from 62/368 to 56/392 frames. Median Android p90 for Library → Settings rose from 71 to 83 ms. The Home return still had nine intervals over 50 ms. Controlled measurements show partial improvement. Smooth navigation remains open.
- In separate traces the first three buffers arrived earlier on Home, Channel and Library. In all four Channel samples and two Home samples, the second buffer took much longer to produce than the first. These traces cannot tell whether the first frame showed the destination. See [the measurement ledger](ANDROID_NAV_PERF.md) for the controls, adverse results and reproducible local analyses. No broad visual simplification, permanent item layers, remote tracking, release action or shared runtime change was introduced.

### Next action

Read the latest section of `HANDOFF.md` at the top. Attribute the first two production windows separately with low-overhead tracing and verify whether the destination itself is visible in the first frame. Check Library → Settings p90 with a warmed same-condition control. Keep the current build until there is a measured improvement that preserves appearance and behavior.

## Android Settings fade, 2026-12-28

- The current Android debug build is MuFlow 1.2.16 / 16, SHA-256 prefix `474EFAFC0C28`. Installed in place over `347E2F6945DB` on the authorized phone. The package hash matched, first-install time stayed unchanged and app data was preserved. WebView 131.0.6778.260, 60 Hz and thermal settings were unchanged.
- In `src/renderer/styles/mobile.css` the active Android phone Settings page keeps its opacity layer hint during and after the existing 180 ms fade. Hidden and reduced-motion pages have no hint. In `e2e/mobile.spec.ts` the incoming-page regression checks all three states. Both engines caught the previous behavior. Typecheck, mobile build, focused Chromium/WebKit (37 passed, one platform skip), eight pixel-identical Settings fixture comparisons, sync of 276 Android assets, JDK 21 offline debug assembly, v2 verification and 277 packaged entries passed. The phone passed a 266.2 px horizontal filter swipe, 500 px Home scroll restoration, carousel resumption, lens alignment and hidden-page checks.
- In matched traces after installing, Settings had five early viewport flushes in either condition. The second batch of five flushes (27.7 ms median combined) disappeared in all four installed samples. Temporarily restoring the old CSS in six warmed native-tap circuits per condition gave 77 vs 63 ms median Android p90 on Library → Settings and 14/90 vs 9/91 janky frames there. Across the circuit Android counted 71/385 vs 53/395 janky frames. The p90 of maximum rAF gaps stayed 66.1 ms and the Home peak rose from 66.7 to 81.9 ms. The separate Settings → Library p90 regression was sensitive to the order of the comparison. See [the measurement ledger](ANDROID_NAV_PERF.md) for the reverse order, first presentation limits and rejected trials.
- Some first presentations precede destination raster work. On the previous APK, matching the first two production windows and later frames to new content layers showed shared image creation overlapping a median 79.8 ms on Home and 38.0 ms on Channel. The first eligible buffer is a timing bound. It cannot certify which pixels were displayed. Smooth navigation remains open.

### Next action

Read the current section at the top of `HANDOFF.md`. Compare the first eligible Home buffer after Channel vs Settings under the same conditions. In two final Channel → Home samples, production was short with no shared image creation overlap, but presentation still took about 142 ms from click. Split queue-to-presentation from production before another change. Both the Home stacking and caption layer trials have been discarded. The phone is on normal Home at zero scroll with Liquid Glass on, the timer running, the lens centered and no probe or forward left behind. Keep the current WebView and all user data.

## Android navigation, scheduling and cached tab indicators, 2026-12-28

- Local debug 1.2.16 / 16 APK `F0F4CCB35631` includes two corrections. `PagedGrid` in `src/renderer/pages.tsx` exposes loading status only during pagination. `Tabs` in `src/renderer/components.tsx` skips hidden geometry reads and preserves the selected indicator position. On the installed original, hiding Library reset the measured width from 40 px to zero. Holding that width in a temporary trial removed a transient layer on both returns. This did not measurably improve overall navigation. No fixed width or performance override shipped in the local build.
- Regressions in `e2e/mobile.spec.ts` failed on the preceding bundles in Chromium and WebKit. Typecheck, mobile build, 43 focused checks with one WebKit platform skip, Android asset sync (276), offline JDK 21 debug assembly, v2 signature and 277 packaged assets passed. Five checks against the extracted APK Web assets passed twice per engine (20/20). The actual new APK has not been installed.
- The authorized phone stays on `474EFAFC0C28` with WebView 131.0.6778.260 and 60 Hz. Use `.tmp/nav-perf/installed-pre.ps1` for that hash. The new-build sentinel check correctly failed on the old phone package. The original build's four-tab review then passed a 265.5 px filter swipe, 500 px scroll restoration, single visible page, hidden inert pages and centered lens. Home was restored to zero scroll with the carousel running, glass on, no temporary overrides, forwards or matching traces.
- The matched Android scheduling and WebView evidence is in [the navigation ledger](ANDROID_NAV_PERF.md). On four warmed circuits the longest Home WebView draw took a median 128.7 ms with only 1.9 ms of RenderThread CPU. The GPU thread woke RenderThread after its longest sleep in all 16 selected draws. The combined traces locate substantial waits inside shared image creation and separate CPU-heavy raster outliers. Two independent Home → Channel blocks show longer sleeps after dock item flushes for equal-sized images. This association does not establish a cause. Discarded the repeated caption, grouped Library entrance and play-button shadow changes. The final untraced rAF control still peaked at 82.3 ms on Home.

### Next action

Read the top of `HANDOFF.md`. In trace `1798462299071` the two slowest Settings → Home returns already took 94.9 and 88.4 ms from the active-page mark to the first raster task. The other two took 25.5 and 25.1 ms. Separate renderer scheduling from rendering work during this interval. Keep the current materials and device baseline until a targeted improvement repeats across both directions and full circuits. Frame pacing remains open.

## Android Home layout and carousel, 2026-12-28

The preceding scheduling investigation and the interrupted timer comparison are complete. See [the navigation ledger](ANDROID_NAV_PERF.md) for the two controlled timer tests and the full 16-circuit block.

- On Android phones with native inert support, `AppContent` and `mobile.css` keep only Home laid out while hidden. The wrapper is transparent, inert and inaccessible, and keeps the browse header inset. The extra retained layout can use more memory. The temporary display-none control vs the installed layout on C2A11DBFD9FC gave 82.6 vs 66.0 ms p90 of per-switch maximum rAF gaps, but the peak rose to 122.7 ms. The separate Settings selector change has no demonstrated speedup. Both the Library indicator and idle pagination status corrections reached the phone with this package.
- In FCE446D15CAD, `mobile.css` cancels the hidden Home carousel clock. The same slide gets its full seven seconds on return, which can keep it selected longer during rapid switching. `openPhoneCarousel` in `e2e/mobile.spec.ts` covers this alongside swipe and reduced motion. Typecheck, mobile build, focused tests (45 passed, one platform skip), Android sync and debug assembly, v2 verification, all 277 Web entries and 36/36 checks of the extracted bundle passed. The in-place install preserved the original installation time. The phone passed a natural advance at about seven seconds, a 266.2 CSS px filter swipe and 500 px scroll restoration.
- In each near-expiry comparison all eight old returns advanced early and none of the eight fresh intervals did. The second block used no added rAF callbacks. Median longest native span in the later window fell from 60.9 to 39.8 ms. The normal four-tab block measured 90/507 vs 90/522 Android janky frames, excluding one previous-timer Home sample with invalid timestamps. There were five rAF gaps over 50 ms in each condition. This fixes early autoplay, with no general frame pacing claim.

## Android phone dock release, 2026-12-28

- Installed MuFlow 1.2.16 / 16 debug `3D08F64346CF` over FCE446D15CAD on the authorized phone. The local and installed hashes match. First installation, WebView 131.0.6778.260 and 60 Hz stayed unchanged. Final checks confirmed Home at scroll zero, normal carousel and lens, glass on at 78%, no temporary override or ADB forward.
- Android WebView held the dock's active scale after the click. In `src/renderer/App.tsx`, `BottomNav` records the touched link on pointerdown and handles a matching click when normal motion and the blur-tier glass theme are enabled. `src/renderer/styles/liquid-glass.css` starts the original 110 ms scale return with the click. Canceled touches and keyboard activation do not start this animation. Kept the native link, lens and press scale.
- The test in `e2e/mobile.spec.ts` failed on both engines before the fix. Typecheck, mobile build and 47 focused Chromium/WebKit checks passed with one platform skip. Android sync (276), JDK 21 offline debug assembly, v2 verification and all 277 packaged entries passed. Extracted APK checks passed 40/40, repeated after adding the explicit opt-out assertion. Device review verified all four pages, a 274.5 px horizontal swipe, 500 px scroll restoration, fade, hidden pages, idle pagination, lens and natural carousel advance.
- Across four warmed same-APK comparisons (60 switches per condition), median pointerup to release completion fell from 305.3 to 172.6 ms. The release finished before the lens on 60/60 installed switches vs 2/60 with previous styles. These are event times, not presentation times. The tapped full circuit gave Android jank of 40/264 vs 32/258 with p90 of maximum rAF gaps of 66.7 vs 77.4 ms. The paired route test still reached 153.8 ms entering Channel. A separate repeat showed longer Channel ? Home gaps. See [the ledger](ANDROID_NAV_PERF.md) for the trials, adverse results and exact commands. General smoothness remains open.

### Next action

Follow the current section at the top of `HANDOFF.md`. Distinguish long issue-to-submit work from the later GPU completion wait on the first two Home frames. Compare Channel and Settings origins on the installed build and verify the Library ? Settings regression. Keep the current press behavior, slide interval, device settings and data.

## Android phone outgoing dock color, 2026-12-29

- Installed MuFlow 1.2.16 / 16 debug `B3B0B2513CFA` in place over 3D08F64346CF. Local and installed hashes match. First installation, 60 Hz and WebView 131.0.6778.260 are unchanged. Use `.tmp/nav-perf/color-pre.ps1` before each authorized phone test. Older preflights check superseded packages.
- `src/renderer/styles/liquid-glass.css` aligns the outgoing icon and label color with the 110 ms Android phone glass tap release. Kept the 210 ms lens, current and pressed styles, 78% tint, keyboard behavior without a tap animation, opt-out and reduced motion. `e2e/mobile.spec.ts` verifies both completion events before the lens. Both engines failed on the previous bundle. Typecheck, mobile build, 47 focused tests (one Android-only swipe skipped on WebKit), sync of 276 assets, offline JDK 21 debug build, APK v2 signature verification, 277 packaged Web entries and 40/40 repeated tests of the extracted assets passed. Native review verified a 271.3 px swipe, 500 px restoration, all four tabs, inert pages, lens, fades, pagination and a full carousel interval.
- The earlier investigation identified a measurement artifact. Removing a test stylesheet, even an empty one, can dirty the Home viewport. Use one stable sheet and change only a scoped attribute between conditions. See [the ledger](ANDROID_NAV_PERF.md) for the prior agent's two-buffer results and the controlled comparisons.
- On the installed APK, three alternating comparisons (72 warmed switches per condition) reduced the median absolute difference between outgoing color and release completion events from 32.3 to 0.3 ms. The median peak among frames starting 125–300 ms from the first intended vsync fell from 39.3 to 33.3 ms. Overall Android jank went from 141/1,137 to 145/1,135. Maximum sampled rAF gap reached 140.1 ms. This improves dock timing only. Smooth switching remains open.
- A temporary separate layer for all four links eliminated the repeated Library dock repaint. The last five native Library frames had a median maximum of 48.8 vs 16.8 ms, but Settings → Home jank increased in both runs. Removed the wrapper. No further APK change. Final phone state was clean Home with no ADB forward.
- The user accepted this feedback optimization as complete for this pass and asked to submit it. Overall frame pacing still has occasional long frames. Optional future work is recorded in `HANDOFF.md`. A Library-only wrapper was measured and removed.

## Plain mobile video controls, 2026-12-29

- The user wants ordinary playback controls even when the rest of the app uses Liquid Glass. Keep the controls over video transparent, with the standard top and bottom shading for contrast. The player drawers use solid dark surfaces. The detail page retains its existing glass styling outside the video.
- The incoming glass bar positioned the phone transport row 45 CSS pixels too low and put Pause under the danmu toggle. Four rotation checks failed on the displaced exit button and one gesture check timed out. `src/renderer/Player.tsx` and `src/renderer/styles/mobile.css` use the transport and action groups to align playback with the seek track and separate the two 44 px rows. Danmu and line drawers share a width on landscape phones. The danmu header stays visible while scrolling. `src/renderer/styles/liquid-glass.css` excludes playback controls, portaled panels and the fullscreen episode picker from decorative effects.
- `e2e/mobile.spec.ts` now checks the flat controls and panels, short-screen alignment, reachability after scrolling, and pause/resume. The new short-screen and inline checks failed against the incoming bundle on both engines. Typecheck, mobile build, 276 Android assets, offline JDK 21 debug assembly, v2 signature and certificate comparison, and 277 packaged Web entries passed. The focused Chromium/WebKit run against the extracted APK passed 47 tests with 15 platform skips. Additional checks covered short and wide phones, tablets, bright frames and the glass opt-out.
- Installed Android 1.2.16 / 16 debug `68DBCF3C3444` over `B3B0B2513CFA` with `adb install -r`. The installed hash and original first-install time were verified. Two isolated media fixtures exercised the installed WebView at 895 × 393 CSS pixels. Playback, pause, a seek to 12 s, danmu font selection and scrolling, 15 line options, episode drawer, resume and portrait return passed. The final run used a generated landscape clip and captured the device display during playback. Test storage stayed in memory. Returned to Home and removed the test forward. Local preview is `.tmp/player-visual/MuFlow-Android.png`. No live provider or physical iPad was tested.
- This pass is complete. Keep the plain player treatment in future UI work. If another phone check is authorized, the matching local preflight is `.tmp/player-visual/installed-pre.ps1`. Older navigation preflights refer to superseded APKs.

## Mobile detail controls and notifications, 2026-12-29

- In `src/renderer/styles/liquid-glass.css`, the synopsis arrow and expanded credits use the existing glass highlights. The shared toast, including the automatic upstream notice, now has a translucent dark tint and illuminated edges. The opt-out and solid tier remain available. The episode actions and selected range have semicircular ends inside the existing touch areas. Player controls and fullscreen drawers stay plain.
- `src/renderer/styles/mobile.css` centers the inline speed, resolution, line and danmu controls between Play and Fullscreen. In the narrowest phone landscape split view the pickers occupy their own centered row. The shade extends behind that row. Danmu options share each row and center their labels. The original view clipped 16 px of the line picker at 320 px with a 1280×576 clip and shifted some font labels left by up to 5.8 px.
- `e2e/mobile.spec.ts` covers the startup toast using a local comparison response, the glass preference, synopsis, episode radii, inline controls and danmu text. Typecheck, mobile build, Android and iOS sync (276 assets each), offline JDK 21 debug assembly, v2 signature verification, and 277 packaged Web entries passed. The focused mobile run passed 38 Chromium/WebKit cases with 10 platform skips. A separate check of the extracted APK exercised 12 phone/tablet layouts and 16 bright 1080p cases at 1.25×. Maximum group midpoint error was 0.5 CSS px with no picker overflow. The build retains the existing chunk size warning.
- Local Android debug 1.2.16 / 16 is `.tmp/detail-glass/MuFlow-detail-debug.apk`, SHA-256 prefix `64025CB0A347`. Preview at `.tmp/detail-glass/MuFlow-detail.png`. No device access, live upstream check, Xcode build or publication. The last verified phone build was `68DBCF3C3444`. The next optional step is an authorized Android in-place install and visual check of this new package.

## Mobile search, episode alignment and route actions, 2026-12-29

- In `src/renderer/App.tsx`, `src/copy.extra.ts` and `src/renderer/styles/mobile.css`, the search toggle and title suggestions use a magnifier for ordinary search and a TV for route search. Removed the visible mode prefix and the route wording from the placeholder. Kept the accessible switch labels, mode persistence and 44 px target. The text starts 41 CSS px inside the field in both modes on the phone.
- `src/renderer/styles/mobile.css` and `src/renderer/styles/liquid-glass.css` move the episode label and chevron 2 CSS px to the right. The 90 × 44 CSS px target stayed intact. The visible bounds of both elements together measured 0.18 CSS px left of center in the captured phone image.
- In `src/renderer/styles/mobile-routes.css` and `src/renderer/styles/liquid-glass.css`, the route detail edit button uses the mint glass treatment. The TVBox and edit buttons share the row equally with a 12 px gap and 48 px height. A single edit button fills the row. The latency, multi-select and select-all buttons use separate inset highlights. Disabled actions keep flat surfaces. The first regression run exposed a disabled batch action receiving the enabled styling. The final selectors exclude disabled buttons. Other primary actions and the plain video controls are unchanged.
- Extended `e2e/mobile.spec.ts`. Typecheck and mobile bundle verification passed. The focused Chromium/WebKit selection passed 32 with two platform skips. Running a subset against the Web assets extracted from the APK passed 15 with one platform skip. Android sync verified 276 assets. Offline JDK 21 `:app:testDebugUnitTest :app:lintRelease :app:assembleDebug` passed with 28 tests, zero lint errors and 11 warnings. Verified the v2 signature, same signing certificate and all 277 packaged Web files.
- The phone and the local debug APK initially matched `64025CB0A347`. Installed `.tmp/route-finish/MuFlow-debug.apk` with `adb install -r`. Verified the installed SHA-256 against the new debug build `78CEEE1CBE73`, version 1.2.16 / 16 and unchanged first-install time. Tested the installed Android WebView with fixture storage in memory. Verified search switching, playback, both episode ranges (1–20 and 21–24), opening and leaving the edit form, multi-select, select-all and the disabled batch action. Returned to normal Home and removed the test forward. Only the browser fixtures exercised a latency request and plugin management. No live provider, physical iPad or publication test.
- Phone crops are in `.tmp/route-finish/MuFlow-Android.png` and measurements in `.tmp/route-finish/review.json`. This pass is complete. The next optional step is visual feedback on these controls. Recheck the package with `.tmp/route-finish/post.ps1` if another phone session is authorized.

## Mobile search labels, page swipes and library editing, 2026-12-29

- `src/renderer/App.tsx`, `src/copy.extra.ts` and `src/renderer/styles/mobile.css` keep 普通搜索 or 线路搜索 beside the mode icon when the search is empty, filled or showing results. The existing button switches modes and remembers the choice. Verified hint and input space at 320, 390, 600, 768, 1024 and 1440 CSS px.
- `usePageSwipe` follows the visible category order and switches 收藏 and 历史 in either direction. It ignores short, vertical, multi-touch and cancelled gestures. The carousel, horizontal shelves, ranking tabs, filter chips and overflowing category strips retain their gestures. Taps and the existing router still drive navigation and scroll restoration.
- `src/renderer/pages.tsx`, `src/renderer/components.tsx` and mobile and Liquid Glass styles remove library play overlays, keep tap-to-open and history progress, and provide corner removal with undo. The sticky header offers 多选, 全选, 取消全选 and a count before confirming removal. Select all covers the entire active list, including unloaded and failed items. Leaving a tab drops its selection. Back exits selection. A failed save leaves the selection available to retry.
- `src/shared/api.ts` and `src/shared/user-state.ts` validate the complete batch before one user-state update and restore a removed favorite at its old position. A route record remains available while either list still references it. No storage-format or native code changes.
- Typecheck, 35 focused Vitest cases across five files, the mobile build and both native asset syncs passed (276 assets per platform). The existing large-chunk warning remains. JDK 21 offline `:app:assembleDebug` passed. Verified all 277 APK Web files, the v2 signature and certificate match to the last tested debug package. The focused `e2e/mobile.spec.ts` run on the extracted APK Web files passed 69 tests in Chromium and WebKit. One Android-only filter test skipped on WebKit. Chromium used touch input and WebKit used synthetic touch events for page swipes.
- Android debug 1.2.16 / 16 is at `.tmp/library-swipe/MuFlow-debug.apk` (SHA-256 prefix `825E940101D5`). No device operation, native iPad build, live provider check or publication. The last tested phone package was `78CEEE1CBE73`. The optional next step is an authorized in-place Android installation and touch review using fixture records.

## Android phone appearance review, 2026-12-29

- Installed the requested `.tmp/library-swipe/MuFlow-debug.apk` over `78CEEE1CBE73` with `adb install -r` after validating v2 signatures and the certificate match. Verified the entire installed SHA-256 against the file (prefix `825E940101D5`), version 1.2.16 / 16 and unchanged first-install time. No product code edits or new build. Finished on the normal portrait Home screen with Liquid Glass restored to on, no dialog or playing video, and no ADB forwards.
- The installed Android WebView ran at 393 × 895 and 895 × 393 CSS px. Toggled the actual appearance switch and exercised category and library swipes. The horizontal shelf retained its gesture, the anime type row moved about 199 px without changing channel, and swiping on ordinary posters changed channels. Tested both search modes, 18-item library edits, undo, confirmation, details, both episode ranges, fullscreen return, playback drawers, settings, notices and route screens. The original app supplied Home, channels and main settings. Other checks used temporary network and storage fixtures, including simulated casting, plugin, cloud, recovery and error states. No real account, plugin approval, casting, iPad or live playback-source check.
- Local offline report `.tmp/phone-ui-review/MuFlow-Android-Review.html` contains 66 pairs plus one default recovery state. The preview tool returned placeholders. Review used on-device touch events, layout and hit measurements and screenshot pixel analysis. There was no document-wide horizontal overflow in the captures. The report check `node .tmp/phone-ui-review/verify.mjs` decoded 133 images, checked navigation, zoom and switching, and tested six viewport widths. Keep the phone captures local.
- Follow-up if requested. Both lists in both modes restored the original 18 entries in order, yet the old removal toast and undo action were still visible after switching tabs about 2.4–2.7 seconds later. Review `useNotify` and `ToastViewport` in `src/renderer/state.tsx`, with the restore callbacks in `pages.tsx` and `components.tsx`. On the person page the 54 px avatar ends at x=188 but the heading starts at x=325. Scope the auto margins in `src/renderer/styles/mobile.css` to the cast strip or override them in `.page__head--person`. Settings selects and clear buttons have 34 px hit height, undo about 29 px hit width, and carousel dots 14 × 32 px. Consider larger touch areas and keep the plain player controls.

## Android UI review fixes, 2026-12-29

- In `src/renderer/state.tsx`, `useNotify` closes the specific toast when its action runs. Undo restores the favorite or history record without leaving a stale removal message on the next tab. A failed restore shows the save error. In `src/renderer/pages.tsx` and `src/copy.extra.ts`, a failed mobile recommendation request shows 相关推荐暂时无法加载 with the existing retry action.
- In `src/renderer/styles/mobile.css`, the person heading keeps the photo or initial beside the name. Settings controls have larger invisible tap areas. Undo and carousel dots have wider buttons. Selecting a route reveals its full name in the wrapping results heading. Kept the two appearance modes and plain player controls. The existing player drawer already wrapped the long fixture name.
- Used the Web files from both APKs with local fixtures. Six checks failed on the old Chromium run. At 393 × 895 CSS px with Liquid Glass on and off, the avatar gap went from 137 to 12 px, four settings hit heights from 34 to 44 px, undo from 28 × 44 to 44 × 44 px and the carousel targets from 14 × 32 to 24 × 32 px. The toast remained 12 px above the dock. The glass playback-settings crops were pixel-identical. The local comparison is `.tmp/phone-fixes/MuFlow-Android-UI.png`.
- Typecheck, 31 focused Vitest tests, mobile build and both asset syncs passed (276 assets each). The existing chunk-size warning remains. JDK 21 offline `:app:assembleDebug` passed. Verified the v2 signature, matching previous certificate, package metadata and all 277 packaged Web files. The focused `e2e/mobile.spec.ts` run against the extracted APK passed 65 cases in Chromium and WebKit with one Android-only rotation case skipped on WebKit.
- Local Android debug 1.2.16 / 16 is `.tmp/phone-fixes/MuFlow-debug.apk`, SHA-256 prefix `E6D6521D095F`. No device access, live provider test, Xcode build or publication. Last verified phone package was `825E940101D5`. Optional next step with explicit authorization is an in-place Android install and touch review in both appearance modes using fixture records.

## Android UI fixes in-place recheck, 2026-12-29

- Installed `.tmp/phone-fixes/MuFlow-debug.apk` over the existing `app.muflow.mobile` installation with `adb install -r`. The package is MuFlow 1.2.16 / version code 16, the installed APK SHA-256 matches `E6D6521D095F`, and `firstInstallTime` remains `2026-12-24 11:55:15`. No app-data clear, uninstall, or device-setting change was performed.
- Rechecked the installed WebView at 393 × 895 CSS px with Liquid Glass enabled and disabled. The person heading gap measured 12 px, the four settings controls kept 34 px visual bounds with 44 px touch probes, undo measured 44 × 44 px, carousel targets measured 24 × 32 px, and the route heading had zero horizontal overflow.
- With temporary in-memory fixture storage, removing and undoing a favorite restored the record and left zero stale toasts after switching to History. The recommendation failure state showed `相关推荐暂时无法加载`, and its retry recovered the recommendation card. The plain player bar remained flat with a transparent background and no backdrop filter.
- The fixture harness attached to the installed Android WebView through the debug CDP socket and intercepted only the test requests. It did not write the real native storage or contact live providers. The final page returned to Home, the app remained running, and the temporary ADB forward was removed. Evidence is `.tmp/phone-fixes/device-review.json`.

## Mobile search, Liquid Glass and navigation motion, 2026-12-29

- The latest request supersedes the visible labels on the search mode switch. `SearchBox` in `src/renderer/App.tsx` keeps the magnifier and TV icons, 44 px targets, spoken labels, placeholders and saved mode. Removed the unused regular mode copy in `src/copy.extra.ts`. In `src/renderer/styles/liquid-glass.css`, search Play and enabled route Add actions share the accent lens with route Edit. Search Details has a stronger neutral rim. The two About documents use a translucent sheet, one backdrop blur and a raised close button. The mobile route form is a full page with inset fields. Preserved disabled controls, the appearance switch, solid tier and plain controls over video.
- `src/renderer/mobile-swipe.ts`, `App.tsx`, `pages.tsx` and `styles/mobile.css` move the current page, the actual adjacent content and the category indicator with a horizontal drag. A preview can request its first screen. It is inert and cannot claim focus, change the header or auto-page. The current URL stays in place until the slide finishes. Short or canceled drags return to the original page. The existing 48 px threshold and category order remain. Favorites and History replace their history entry. The tablet rail, carousel, shelves and filter rows keep their own behavior.
- `src/renderer/mobile-return.ts`, `router.ts` and `RouteSettings.tsx` use the View Transition API to reveal the previous page as the current frame moves right. Older engines get a shorter reveal. The episode picker exits downward independently of the inline video. Mobile dialog exits also move down. Reduced motion skips the page animations. Timing and swipe previews are app-level behavior. Native fullscreen rotation and system gesture handling are unchanged.
- `npm.cmd run typecheck`, 33 focused Vitest tests, `npm.cmd run build:mobile`, Android and iOS asset syncs (276 each) and JDK 21 offline `:app:assembleDebug` passed. The existing large-chunk advisory remains. Verified v2 signing, the same debug certificate as the previous APK, and byte equality for all 277 packaged Web files. The focused `e2e/mobile.spec.ts` run against the extracted files had 99 passes and three Android-only cases skipped on WebKit. Initial opt-out assertions wrongly used the enabled theme's text color. Updated them to check the original solid button surface. The final run covered mid-drag geometry, direction reversal, cancellation, library history, tablet rail alignment, Back, reduced motion, legacy fallback, glass controls, scroll restoration, accessibility and player checks.
- The local MuFlow Android debug APK 1.2.16 / 16 is `.tmp/glass-swipe/MuFlow-debug.apk` with SHA-256 prefix `2B3E29CE26C4`. See `.tmp/glass-swipe/MuFlow-preview.mp4` and `.tmp/glass-swipe/MuFlow-overview.png` for a Chromium recording and captures with offline fixture titles and illustrations. No live provider, phone, iPad, Xcode or publication step was used. The previous verified device APK remains `E6D6521D095F`. Next, only with explicit authorization, check device identity and signing compatibility before an in-place update and review native swipe pacing, Back and glass on/off.

## In-place Android update and device review, 2026-12-29

- Verified one authorized Android 15 phone, the installed APK against the previous local build, the package ID and both v2 signing certificates. Used `adb install -r` for `.tmp/glass-swipe/MuFlow-debug.apk`. The installed file matches the complete new SHA-256 (prefix `2B3E29CE26C4`, previously `E6D6521D095F`). The version label remains 1.2.16 / 16. First-install time and all nine JSON files under app storage were unchanged immediately after installation. After launch and testing, only the normal Home and metadata caches changed. The other seven files, including user state and its backup, matched exactly. No uninstall, data clear or device settings changes.
- Used the installed WebView 131 at 393 × 895 CSS px. The test harness let the app serve its own bundled assets and supplied fixture requests, in-memory storage and silent local media. No real library edits or live playback-provider checks. The final page was normal Home with Liquid Glass on, no remaining dialog, preview or video, and no ADB forwards.
- Android touchscreen swipes passed nine category and library changes. Short release and a canceled half drag returned to the original tab. At half width the two pages met at x=196.5 with a 0.26 px indicator error. The preview was inert. Favorites and History kept the same history depth. The anime filter strip moved 284 px without switching category when dragged from inside. Starting about 18 CSS px from the right edge triggered Android Back on this phone. A separate edge gesture confirmed the return to the previous category.
- Android Back, edge gestures and the in-app arrow reached all five expected destinations. Both page animations ended with 265 ms of animation time. In a second, lighter run alternating appearance modes in pairs, all eight route returns reached their targets. Android frame completion took over 50 ms on 28 of 56 sampled frames with glass and 14 of 61 without. The longest measured WebView animation-frame intervals were 148.5 and 99.4 ms respectively. These short instrumented return windows include transition setup and vary between runs. They do not establish a single cause. The two About sheets also moved down on Back.
- The real appearance switch changed the search buttons, both About documents, route actions, fields and dock. The About surface used one 20 px blur when enabled. The initial comparison assumed identical search button widths, but the glass style removes 12 px of padding on each side of the result card. Each button measured 116.64 × 44 px with glass and 104.64 × 44 px without, with no overflow. Checked screenshots and dimensions against the two layouts. Controls over video stayed plain.
- The episode sheet slid from y=263 to y=895 while the inline video stayed at y=42.2 and continued playing. Three repeated Android Back checks confirmed that focus ended on the document body instead of the 全部选集 button. It remained tappable. If further development is requested, prioritize route return pacing and focus restoration after the episode picker unmounts in `src/renderer/pages.tsx`. No product code change or build was made during this review.
- Local evidence in `.tmp/glass-swipe/review/` includes `install.json`, `final.json`, `swipes.json`, `held.png`, `back.json`, `pace.json`, `episode.json`, `glass.json`, `pixel-review.json` and `MuFlow-Android-glass.png`. Keep the captures local.

## Episode focus restored, route pacing remains unresolved, 2026-12-29

- In `src/renderer/pages.tsx`, episode trigger focus now returns from a layout effect after React removes `inert` from the trigger's parent. Browser regressions cover close, Back, Escape, episode changes, reduced motion, stationary player layout, and focus. Typecheck, mobile build, and the focused Chromium/WebKit mobile E2E selection passed 17 tests with one expected WebKit skip.
- The installed Android fixture review passed episode focus in 3/3 Back closes. The inline video continued playing at a fixed top coordinate. No real playback provider or library mutation was used.
- A six-sample interleaved native Back comparison of the Android phone light reveal and existing View Transition did not show a stable improvement. Median Settings-return peak rAF interval moved from 198.3 to 181.6 ms while median native peak was effectively unchanged at 287.5 to 285.7 ms and native over-50 ms count rose from 5 to 6. Form-to-list peak median worsened from 66.2 to 82.6 ms. Removed the speculative animation change. Route-return frame pacing remains unresolved. Full details are in `docs/muflow/ANDROID_NAV_PERF.md`.
- Synced 276 Android web assets and assembled the debug APK with JDK 21. The final APK at `.tmp/return-focus/MuFlow-debug.apk` is 1.2.16 / 16 with SHA-256 prefix `832B4C7C0AA0`. V2 certificate matches the prior install. Installed in place. First-install time remains `2026-12-24 11:55:15`. User state and its backup are unchanged. Normal Home and metadata caches changed. Finished on Home with Liquid Glass enabled and no ADB forwards.
- Continue with a new route-return producer trace before attempting a performance change. Preserve current edits, user data, Liquid Glass, and the verified focus fix. Do not repeat the light-reveal A/B.

## Android Settings return — stable mobile layout markers, 2026-12-29

- `AppContent` in `src/renderer/App.tsx` now manages the dock attribute separately from the device layout. With the old shared cleanup, `PageScroll` restored scroll and focus while the document temporarily lacked its mobile styles. Restoring the markers restarted lighting transitions on the app background and four Settings groups. The new regression in `e2e/mobile.spec.ts` failed on both old engines' runs and passes after rebuilding. The episode focus fix, glass controls, original shadow and both 265 ms page animations remain intact.
- Native Back on the authorized Android 15 phone showed a long WebView draw and overlapping waits across consecutive native frames. Holding the two markers stable in a diagnostic removed all five extra opacity transitions. With the actual before/after mobile bundles, zero extra starts on 10/10 fixed Settings returns, versus five starts on 10/10 controls. Direct Settings return median peak frame span was 351.0 → 279.7 ms (six per build). After form → list it was 353.5 → 266.2 ms (four per build), with associated presentation gap 407.4 → 333.5 ms. The fixed build still reached 336.0 ms. See `docs/muflow/ANDROID_NAV_PERF.md` for timings, exclusions and local analysis commands.
- `node scripts/mobile-bundle.mjs verify-apk .tmp/return-focus/MuFlow-debug.apk` verified 277 pre-change assets. `npm.cmd run typecheck`, `npm.cmd run build:mobile`, focused Chromium/WebKit `npm.cmd run test:e2e:mobile` (57 passed, three platform skips), supplemental search and scroll selection (18 passed including two repeated focus tests) and `git diff --check` passed. Existing chunk-size and line-ending warnings remain. Logs in ignored `.tmp/return-trace/`.
- The phone still has APK `832B4C7C0AA0`. The WebView loaded both production bundles in memory with fixture data. The local fix is in source and `dist-mobile/` only. No package build, installation, WebView change or system settings change. Seven non-cache files matched the prior handoff. Home restored, glass enabled, no forwards. This is a follow-up within the mobile phase.
- Next, attribute the remaining 168.5 ms median before the update callback on the fixed Web bundle, separately from the post-ready WebView draw. Keep the existing View Transition and the verified fixes. Do not rerun the light reveal.

## Dock padding during focus restoration, 2026-12-29

- `src/renderer/App.tsx` now applies the independent `data-bottom-nav` style attribute in `useInsertionEffect`. This gives `PageScroll` the correct bottom padding before it measures and restores focus. Kept the separate phone and form-factor markers, episode focus restoration, Liquid Glass, opt-out, 78% dock, existing slide, shadow and fade. Removed the interrupted route-switch CSS experiment and its test after both native comparisons showed a slower return. The inline SVG diagnostic also failed to improve delivery consistently. The original sprite remains.
- In `e2e/mobile.spec.ts`, `mobile Back keeps the phone layout` now checks the saved 120 px scroll offset, bottom padding and phone and dock attributes at link focus. Both Chromium and WebKit exposed 32 px in place of 100 px on the reference mobile bundle, including with a saved scroll offset. The corrected bundle passed the expanded test twice per engine.
- On the authorized Android 15 phone the untraced direct-return median peak fell from 246.7 to 200.7 ms across six visits per build. Starting 120 px down Settings and visiting the form gave 267.5 → 212.4 ms over four visits per build. A separate main-surface check after visiting the form gave 248.7 → 191.2 ms. The gap to the previous presentation in that check was 296.7 → 299.6 ms. The two-step path also showed a slower form → list return. See the final section of `docs/muflow/ANDROID_NAV_PERF.md` for the repeat control and data exclusions.
- The full trace observed the extra scroll and dock repaints on four of four B returns and zero of four D returns. Median raster task count before completion of the longest post-ready submission fell from 37 to 30. The old capture still had four document raster tasks, with 80.9 ms waiting for copy and only 4.0 ms spent in the copy on D. Long frames remain. This is a follow-up within the existing mobile phase.
- Across the five interleaved blocks, the dock marker was present at focus in all 22 corrected returns and in none of the 22 references. In the final untraced control, two consecutive visits to the form on each list gave 153.3 → 145.2 and 101.7 → 129.1 ms median peaks. Neither form return changed the dock attribute. The final return to Settings improved from 257.7 to 199.3 ms. Next, match the first four buffers on the repeated form return, including late vsync and sync waits. Samples 2 and 3 in `webPairquiet-1798541348652` peaked three rows after the longest submission. Avoid repeating the light reveal, switch border or sprite tests.
- Passed `npm.cmd run typecheck`, `npm.cmd run build:mobile`, `node scripts/mobile-bundle.mjs verify`, `npm.cmd test -- tests/liquid-glass.test.ts` (4/4) and `git diff --check`. The final `npm.cmd run test:e2e:mobile` selection passed 80 tests with two WebKit skips for the legacy episode and Android touch scenarios. The exact selection is in `.tmp/return-trace/inset-suite.log`. See `inset-scrolled-red.log` and `inset-scrolled-green.log` in that folder for the failing reference and repeated fix. Existing bundle size and Git line-ending warnings remain.
- Only source and the local `dist-mobile/` were updated for this fix. The existing Android 1.2.16 / 16 debug APK `832B4C7C0AA0` includes the earlier episode focus fix but neither recent layout fix. No APK build, installation, OS setting change or publication. The phone ended on normal Home with Liquid Glass enabled, no overlays or ADB forwards, and all seven non-cache files unchanged.

## Android manager return and the Settings route count, 2026-12-29

- Finished the pending repeated-form and four-tab checks. On seven of eight second form returns the largest native frame span occurred in the fourth row. All eight largest adjacent presentation gaps were earlier. The prior repeat slowdown did not reproduce. Keep native spans and actual presentation intervals separate.
- Removed the interrupted whole-app opacity hint from `AppContent` and `styles/mobile.css`. The scope limited to manager returns reduced late work but repeatedly increased the first uncached Home peak. On six visits per build, 149.6 → 197.0 ms. Neither promoting just the background nor adding isolation justified retention. Preserved the original Settings tab hint, 180 ms fade, 265 ms View Transition, shadow, 78% dock, glass opt-out and episode focus.
- Fixed the accessible description at focus. `RouteSettings` in `src/renderer/RouteSettings.tsx` saves its last confirmed group count on departure to Settings through `PageMemory.saveRouteGroupCount` in `src/renderer/page-memory.ts`. `MobileRouteLink` in `src/renderer/MobileRouteList.tsx` consumes the count for the loading state only. It still reads both current snapshots and falls back to the normal hint if a read fails. No new persistence. The focus-time assertion in `e2e/mobile.spec.ts` failed in Chromium and WebKit on the prior bundle. The tests cover a changed switch, refreshed count, failed read, ordinary navigation, reduced motion and no View Transition API.
- The rebuilt bundle N (`App-CZcyfNWz.js`) and baseline D (`App-Cc2tLsnf.js`) share `index-i3stKQ6E.css`. Passed `npm.cmd run build:mobile`, `node scripts/mobile-bundle.mjs verify`, `npm.cmd run typecheck`, 10 Vitest cases in the mobile Back, custom routes and Liquid Glass files and 82 focused Chromium/WebKit checks. Two WebKit scenarios for legacy episodes and Android filter gestures were skipped. The script with the exact selection is `.tmp/return-trace/verify-count.ps1`. Compared 14 Chromium animation and settled captures across 320 and 393 CSS px in `count-image.ps1`, all pixel-identical. An initial PowerShell run stopped on a build warning, and the image helper initially had a corrupted UTF-8 import. Both were corrected and the checks rerun. The existing chunk-size advisory remains.
- In three interleaved comparisons on the authorized Android 15 phone the link matched the manager at focus on 12/12 N Settings returns and 0/12 D. Both builds restored the 120 px offset on all scrolled returns. In the two quiet blocks the direct Settings median peak went from 157.5 to 152.8 ms and the scrolled return from 199.1 to 196.4 ms. The preceding form return rose from 136.9 to 154.9 ms. In the traced block the scrolled Settings peak went from 218.4 to 245.4 ms, with a 283.1 ms maximum on N. Timings remain mixed. Verified all four tabs twice after Back. See the last section of `docs/muflow/ANDROID_NAV_PERF.md` for exclusions and reproduction commands.
- The installed 1.2.16 / 16 APK `832B4C7C0AA0` still has the episode focus fix. The subsequent layout and label fixes are in source and `dist-mobile/` only. The existing debug WebView used those bundles in memory with fixtures. The foreground check initially stopped the trial. It resumed after the user reopened MuFlow. The last check found normal Home, glass enabled, no overlay or forwards and all seven non-cache hashes unchanged. No installation, publication or system change.
- The user accepted the current Back behavior as usable and asked to skip further frame optimization. This investigation is closed for now. Do not continue profiling or change the navigation animation unless the user reopens the request. Intermittent long frames remain. The diagnostic next steps and detailed results are preserved in `docs/muflow/ANDROID_NAV_PERF.md`.

## Android and iPad 1.2.17 test packages, 2026-12-30

- Only `worlt/MuFlow` branch [codex/mobile-1.2.17-test](https://github.com/worlt/MuFlow/tree/codex/mobile-1.2.17-test) was pushed at `97acc2e72aab56c966ad92cfc4c9fbd96676c02a`. [GitHub Actions run 52716987408](https://github.com/worlt/MuFlow/actions/runs/52716987408) succeeded on macOS. Verified the head, downloaded the artifact again and matched its SHA-256 to the local IPA. The main branch was left alone. No MuFlow tag or Release was created. Keep local diagnostics and device captures out of the public branch.
- The earlier 1.2.16 IPA lacked the current route search, route management and resolution UI. The test packages use the same shared mobile source. `SearchBox` in `src/renderer/App.tsx` keeps on-screen Back on phones and tablets. Dismiss editing first, then return through the search landing page. Search results retain the selected station after playback. `styles/mobile.css` and `styles/mobile-routes.css` handle the full tablet search row, 44 px targets, equal Play and Details buttons, the glass preference and keyboard clearance. `PlayerMedia` in `src/renderer/Player.tsx` retries missing dimensions after media data arrives. AirPlay remains available on Apple devices.
- `versions.json` and `ios/project.yml` set Android code 17 and iOS build 24. `ios/ci/package.sh` calls `verify-ipa` in `scripts/mobile-bundle.mjs` to compare every IPA WebBundle entry with that run's mobile build. Each package contains 276 Web assets and its integrity manifest. Windows and macOS produced different hashes for some chunks. The CSS matched byte-for-byte and the App and Player chunks matched after normalizing generated asset references and line endings.
- Use `.tmp/packages/MuFlow-1.2.17-test/` for both files and their SHA-256 sidecars. `MuFlow-iOS-1.2.17-unsigned.ipa` has SHA-256 `219d1f74a2afb7e3b3d02a5eb10595ef77c0e8bff1f49a10a6a30d296f2580a8` and supports iPadOS 15+. `MuFlow-Android-1.2.17-debug.apk` has SHA-256 `04599cbbd338a39168ea7c43a49aedd2c876c0983904a6a7737da09fe942d5f6`. Its v2 signing certificate matches the saved 1.2.16 debug package `832B4C7C0AA0`. The separate unsigned release APK stays under `.tmp/ipad-parity/` and requires release signing.
- Passed `npm.cmd run versions:check`, typecheck, mobile build, asset sync, 105 focused Vitest cases, 5 mobile-bundle tests, 12 core Playwright checks and Android Gradle debug unit checks, debug and unsigned release assembly. Both APKs passed `verify-apk`. Checked the IPA metadata, absence of signing files, ZIP integrity and manifest. Rechecked the CI artifact against its checksum. `git diff --check` passed. Existing build size and line-ending warnings remain.
- `e2e/mobile.spec.ts` originally reproduced the narrow search row and the keyboard overlap. Ran `npm.cmd run test:e2e:mobile` with `PANDA_E2E_MOBILE_BUNDLE` set to each extracted bundle. See `.tmp/ipad-parity/apk-tests.log` (Chromium, 39 passed and 3 Apple-only skips) and `ipa-tests.log` (WebKit, 40 passed and 2 Android-only skips). Coverage includes search and Back, rotation, route filtering and editing, glass opt-out, a 160×90 clip in inline and fullscreen playback and simulated AirPlay. Native APIs and providers used fixtures. No device was accessed or updated.
- Next, the user will [sign and sideload the IPA](IPAD_SIDELOAD.md) and check behavior on iPad. Wait for feedback. Do not merge, create or push a tag, sign a release, or publish without explicit approval. Preserve the original working tree and local-only history.

## Mobile playback gestures and artwork, 2026-12-30

- `usePlayerGestures` in `src/renderer/player-gestures.ts` now shares preview, release and cancellation between inline and fullscreen playback. Retained the 12 px direction threshold, 120 second maximum per full width and 400 ms activation. In `src/renderer/Player.tsx`, the 2× indicator follows the live temporary speed until release or interruption. Removed the 500 ms hint timer. Legacy Android touch events use the same logic as pointer input.
- In `src/renderer/styles/mobile.css` native panning is disabled on the video only. Vertical drift cancelled an active hold in Chromium with the previous pan setting. Details remain independently scrollable. Moved the small preview clear of the timeline. Loading images, fallback artwork, shading and player layers follow the outer corners. In `src/renderer/styles/liquid-glass.css`, removed the two decorative switch outlines. Retained inset highlights and keyboard focus.
- `e2e/mobile.spec.ts` covers playback and pause, drift, idle controls, restoring 1.25×, double taps, Back, the legacy bundle, a 320 px layout, rotated video, switch outlines and delayed poster loading. Old packaged bundles failed inline hold and swipe checks. Both had 0 px image corners inside 12 px frames. The initial WebKit shorthand radius assertion returned an empty string, so the test measures all four corners individually.
- Stress testing exposed a queued `pause` event arriving between the two taps to resume. In `usePlayerGestures`, `onPause` now checks whether the current contact or pending first tap began while paused. This preserves the next double tap and still cancels a hold interrupted by a pause. The inline tablet and legacy tests exercise consecutive double taps. On Chromium the recorded phone sequence failed three times before the change and resumed playback three times afterward with the same event order. Compare `.tmp/mobile-gestures/taps.log` and `taps-recheck.log`.
- Passed `npm.cmd run typecheck`, `npm.cmd run build:mobile`, bundle verification and both shell syncs. Six focused Vitest files passed 92 tests. JDK 21 `.\gradlew.bat --offline :app:assembleDebug` succeeded. Existing bundle size and Git line-ending warnings remain.
- The final local packages and SHA-256 sidecars are in `.tmp/packages/MuFlow-1.2.17-gestures/`. Use `MuFlow-Android-1.2.17-gestures-debug.apk` (code 17, `d378dba92599de87c9387efcfa41f76b3a425077b94de8668642e2be033362be`) and `MuFlow-iOS-1.2.17-gestures-unsigned.ipa` (build 24, `8f8af545cfdf7bac51802149a21ae04201d4f11dc037825dd49bfab08889a226`). The new APK passed v2 verification and its signer matches the previous debug build. Windows reused the unsigned IPA from run 52716987408 via `.tmp/mobile-gestures/repack.py`, replacing only WebBundle. Rechecked ZIP integrity, unchanged native bytes, permissions, plist and unsigned status. No new Xcode build. `node scripts/mobile-bundle.mjs verify`, `verify-apk` and `verify-ipa` passed. All 277 Web entries per package including the integrity manifest matched the build, native shell assets and extracted test directories.
- Ran `npm.cmd run test:e2e:mobile` with `PANDA_E2E_MOBILE_BUNDLE` set to `.tmp/mobile-gestures/apk-updated` and `.tmp/mobile-gestures/ipa-updated`. See `apk-verified.log` (28 Chromium passes, two platform skips) and `ipa-verified.log` (25 WebKit passes, five platform skips). An earlier parallel WebKit run left the history list visible after a tap. Both baseline and updated packages passed three isolated repeats each and the full WebKit selection passed serially. The transient history failure remains unexplained.
- Additional Playwright checks on the final packages passed. In `*-recheck-hold.log`, the phone, legacy Android and WebKit runs sampled six inline and fullscreen holds at about 100 ms intervals for 3.3 seconds each. Playback advanced 6.65–6.96 seconds, the 2× label and rate persisted and release or cancellation restored 1.25×. In `*-recheck-frames.log`, eight Home and Search cases sampled 503 animation frames across phone and tablet layouts with glass on and off. The poster corners matched during loading and fades. Settings switches and thumbs retained rounded corners without decorative outlines.
- At the user's explicit request, installed the final APK from `.tmp/packages/MuFlow-1.2.17-gestures/MuFlow-Android-1.2.17-gestures-debug.apk` on the one connected Android phone on 2026-12-30. `adb install -r` returned `Success`. Package Manager reports `app.muflow.mobile`, version 1.2.17 and code 17. The IPA was left for the user. The install did not launch or visually test the app.
- Next, check seeking, touch drift during long press, quick pause and resume, Liquid Glass switch edges and first visible poster frames on the installed Android phone. The user will sign and install the iPad IPA independently. Browser tests used local fixtures and a silent clip. WebKit used mouse drags and touch taps. CSS measurements cannot establish native GPU output. No GitHub changes, distribution signing or publication.

## Mobile player polish, 2026-12-30

- In `src/renderer/styles/mobile.css`, moved the fixed quality readout to a distinct line under the title and episode, with no border or fill and softer text. Removed it from the later high-contrast selector that overrode the intended alpha. Reduced the long-press and seek feedback pill to a 24% ink fill and 64% text, softened the accent and removed the shadow. This reduces obstruction while keeping the status readable.
- The mobile inline action row remains right-aligned in Danmu, speed, episode, line order. `Player.tsx` already omits the episode action when `mobileFullscreen` is true. The long-series test now explicitly verifies that state after fullscreen orientation settles. In the already-2× regression, holding still displays the 2× badge and does not dispatch redundant rate changes.
- Focused checks: `npm.cmd run typecheck`, `npm.cmd run build:mobile`, `node scripts/mobile-bundle.mjs verify`, `git diff --check`; `npm.cmd run test:e2e:mobile -- -g "mobile 2x holds|inline video seeks|mobile video supports" --reporter=list` passed 7 with one expected WebKit legacy skip. `npm.cmd run test:e2e:mobile -- -g "long mobile series keep" --reporter=list` passed 3 with one expected WebKit legacy skip. The first attempt used stale `dist-mobile` output and exposed the pre-build high-contrast color override. After rebuild, the selector was corrected. A fixture without episodes also required testing order among controls that are present.
- Fixed-quality resolution text now waits for `actualResolution`, populated from decoded video dimensions. The prior requested-quality fallback could show 1080P/480P before dimensions arrived. `e2e/mobile.spec.ts` verifies the label stays absent while media is held and, in Chromium where the fixture decodes, matches the reported video width and height. After rebuilding `dist-mobile`, typecheck passed and the focused Chromium/WebKit run passed 4 tests. The first run used stale `dist-mobile` and failed as expected against the old bundle. WebKit's fixture does not expose decoded dimensions, so it only asserts that no guessed label appears.
- Rebuilt the mobile bundle and verified it. Synced 276 assets to each native shell. JDK 21 `:app:assembleDebug` succeeded. `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` verified 277 assets. Copied the APK to `.tmp/packages/MuFlow-1.2.17-player-polish/MuFlow-Android-1.2.17-player-polish-debug.apk` (SHA-256 `ab69cb05a21f82c4b7aad3778f745302bb1cbdbea64c9b063b1fd4d1aaac0686`). Installed it over the prior build on the authorized Android phone with `adb install -r`. Package Manager reports 1.2.17, code 17. No app launch or visual device review.
- iOS speed switching remains a device-level uncertainty. `usePlayerGestures` still schedules a playback-rate change at a video-frame callback when available and falls back after 120 ms. A temporary Chromium/WebKit frame profile found no video-frame callbacks in this desktop WebKit runtime and did not establish an iPad improvement. It was removed. Do not claim native iOS hitches are fixed without the user's iPad test. The matching unsigned IPA was locally repacked at `.tmp/packages/MuFlow-1.2.17-player-polish/MuFlow-iOS-1.2.17-player-polish-unsigned.ipa` (SHA-256 `eaa599c927b5301eb053979070f87cc8133b5a2e736fad1718d351bbf65c5d25`). It reuses the verified 1.2.17 native shell and contains the synchronized mobile WebBundle. `verify-ipa` passed for all 277 Web assets. It was not rebuilt by Xcode/CI or installed. No source push, release signing or publication.
- Next, await the user's own iPad installation feedback for speed-change pauses, the softer overlay and quality line. Android APK is already installed. If native iOS stutter remains, assess it on the user's device before changing playback-rate timing.

## Player button text alignment and episode action, 2026-12-30

- The user clarified that only the visible labels should be centered. Kept the existing action-row layout and applied centered text/content alignment within the speed, line, and episode buttons. The button containers were not given new centering or positioning rules. `e2e/mobile.spec.ts` now checks `text-align` and `justify-content` on the controls, retains their order and right-edge checks, and verifies the episode action is absent from the inline mini-player and present in fullscreen.
- `src/renderer/Player.tsx` keeps the episode action conditional on `!mobile || mobileFullscreen`. `src/shared/playback-sources.ts` avoids rendering URL-shaped line details, and `tests/playback-sources.test.ts` covers that case.
- Passed `npm.cmd run typecheck`, `npm.cmd exec vitest -- run tests/playback-sources.test.ts` (3 tests), and `npm.cmd run build:mobile`. Focused Playwright passed 5 cases across Chromium and WebKit. One WebKit-only legacy Android WebView case was skipped. Command: `npm.cmd run test:e2e:mobile -- -g "long mobile series|mobile 2x holds" --reporter=list`.
- Synced 276 mobile assets into both native shells. JDK 21 `:app:assembleDebug` succeeded. `node scripts/mobile-bundle.mjs verify-apk` and `verify-ipa` each confirmed 277 packaged Web assets. APK `.tmp/packages/MuFlow-1.2.17-player-text-center/MuFlow-Android-1.2.17-player-text-center-debug.apk` SHA-256 `b36ece5a5623f0220e918c930ff2d728062ff0ce54cb908dee75a99e458790e` was installed with `adb install -r` on the previously authorized phone. Package Manager reports 1.2.17 / code 17. IPA `.tmp/packages/MuFlow-1.2.17-player-text-center/MuFlow-iOS-1.2.17-player-text-center-unsigned.ipa` SHA-256 `f787c91cf46347ced6360983495e2571a15eb5ab934033a7d902fbc3313ada55` reuses the verified unsigned native shell and is a local WebBundle repack, not a fresh Xcode or CI build. It remains unsigned for the user's personal iPad signing and installation.
- No iPad hardware rendering or playback-rate hitch validation was performed. No GitHub push, publication, or release signing was done.

## Compact landscape player and saved route names, 2026-12-31

- `MobilePlaybackService.sources` passes the route pool's current name lookup to `playbackSourceChoices`. The picker and its automatic choice use the same import names as search. Multi-site imports keep a site suffix or number. `displayRouteLabel` in `src/shared/custom-route-address.ts` filters addresses from station and flag labels. A missing usable name falls back to “导入的线路”. Source keys, line selection and request URLs are unchanged.
- `src/renderer/Player.tsx` and `src/renderer/components.tsx` scope the inline speed popup through `menu--player-speed`. Mobile CSS centers each option and positions the check separately. Fullscreen now orders the episode action before the line picker. The final spacing uses 2 px gaps, text controls at least 36 px wide and 40 px high, and 6 px horizontal track margins to clear the clocks. The 844 px fixture showed about 14 px of visible space between labels. At 568, 844 and 1180 px, the timeline measured 147, 423 and 759 px respectively in Chromium and WebKit.
- `npm.cmd run typecheck`, 130 Vitest cases in six playback and route suites, and `npm.cmd run build:mobile` passed. Vite retained its chunk-size warning. The final focused `npm.cmd run test:e2e:mobile` selection passed 25 cases with one Android-only legacy case skipped on WebKit. Initial tests reproduced the raw source label, the misplaced episode action, and a speed option about 50 px off center. The final layout test measures button layout independently of the transient press animation.
- Both shell syncs verified 276 assets. JDK 21 `:app:assembleDebug` passed. `node scripts/mobile-bundle.mjs verify-apk` and `verify-ipa` each verified 277 packaged entries. Output folder is `.tmp/packages/MuFlow-1.2.17-player-compact/`. Android debug APK SHA-256 `227d07f8836501668b055bf770dd0bf9366602719fdcff2ef972865719b976be`. Unsigned IPA SHA-256 `a75df5853804209ab3ef1bb166d98cfbeb7dc91fb3c4cbf5d9187b6995284fd9`. The IPA uses the previously verified build 24 native shell with its WebBundle replaced locally. All non-WebBundle files matched the previous IPA byte for byte.
- Next, check tap comfort, route labels and playback on Android and a personally signed iPad installation. Neither package was installed. No physical device, release signing, Xcode build, source push or publication was involved.

## Left transport button sizing, 2026-12-31

- Fullscreen play/pause and next-episode controls retain 40 × 40 px hit areas and now use matching 24 px icons. Their neighboring gap is 2 px, in line with the compact action group. The change is scoped to mobile fullscreen playback.
- After rebuilding `dist-mobile`, focused Playwright checks passed 9 Chromium/WebKit cases with one expected Android-only legacy skip. TypeScript typecheck passed. The mobile bundle was synchronized to Android and iOS. JDK 21 `:app:assembleDebug` passed.
- Packages are in `.tmp/packages/MuFlow-1.2.17-player-left-buttons/`. Android APK SHA-256 `b3c24f0076f394ccda88b1997d6c5c6645ba971d454f5d5f791c23b75d3ad3be`. Unsigned IPA SHA-256 `1d39548f04c15a7a8f38de1e9d54118dce4a41683f0aa10243cc4a8a5d152260`. Both passed APK/IPA verification for 277 Web assets. Neither package was installed. No device operation, signing, push or publication occurred.
- The Android APK was subsequently installed with `adb install -r` on the previously authorized phone. Package Manager confirmed version 1.2.17 / code 17. The unsigned IPA was left untouched for the user's later personal signing and installation.

## Vertical brightness and volume gestures, 2026-12-31

- `src/renderer/player-gestures.ts` now assigns the outer video quarters to vertical adjustments and keeps the center half for horizontal seeking. A direction threshold locks the gesture before changing state. Side swipes cancel the seek preview and the long-press timer, while stationary long press and double tap behavior remain unchanged. The same path serves pointer events and legacy Android touch events.
- `src/renderer/Player.tsx` maps upward movement to higher brightness on the left and higher volume on the right. Brightness uses a local `0.35` to `1.5` CSS video filter and is intentionally kept inside the player for Android/iPad compatibility. Volume uses the existing media volume state, unmutes while adjusting, saves through the existing settings path, and shows a percentage feedback pill. No system brightness API or native shell change was added.
- `e2e/mobile.spec.ts` covers portrait and landscape side swipes plus the existing center seek, hold-speed, double-tap and legacy touch cases. `npm.cmd run typecheck` passed. The focused mobile Playwright selection passed 11 Chromium/WebKit cases with one expected WebKit legacy Android skip. `npm.cmd run build:mobile` passed with the existing Vite chunk-size advisory.
- The mobile WebBundle was synchronized to Android and iOS. `android\gradlew.bat --offline :app:assembleDebug` passed under the configured Gradle Java environment. `node scripts/mobile-bundle.mjs verify-apk` and `verify-ipa` each verified 277 packaged Web assets. The explicit probe of `C:\E\dev-tools\jdk21\bin\java.exe` was invalid because the persistent JDK path is `C:\E\dev-tools\jdk-21`, and the failed probe did not affect the successful Gradle build.
- Packages are in `.tmp/packages/MuFlow-1.2.17-vertical-swipe/`. Android debug APK SHA-256 is `18583ECFB2C83C5EA02904224DCB1489A2F699C0D596EAB5A42F2AE8D827463B`. Unsigned iOS IPA SHA-256 is `e160eb4a67f66e0af9525cd0b6c4e962ecb30583dc1d2cef39e4ef71328bfe9e`. The IPA reuses the previously verified unsigned native shell and replaces only its WebBundle. Neither package was installed, signed, published or pushed.
- Physical Android and iPad rendering of brightness and volume changes remains unverified. The next action is to review the APK on the authorized Android phone if the user explicitly asks for installation, and to review the unsigned IPA after the user's personal signing and sideloading.

## Native playback controls and iPad IPA, 2026-12-31

- The user manually confirmed the Android screen brightness and system media volume gestures. The iPad build uses the shared gestures and a Swift bridge to screen brightness and the system volume view. The build was neither signed nor installed on an iPad.
- The older iPad build succeeded in run `52716987408`. The new Swift bridge failed in runs `52924176763` and `52924712911` while formatting the initial brightness and volume for JavaScript. Commit `c0e8a88` corrected the Swift initializer arguments. The workflow and packaging script match the earlier successful run.
- Run `52925096737` completed the Xcode device build and uploaded `MuFlow-iOS-unsigned`. The downloaded IPA passed archive and SHA-256 checks. Its bundle ID is `app.muflow.ios`, version 1.2.17, build 24, with iPhone and iPad support and minimum OS 15.0. SHA-256 is `cfbce7488f2151a36a8a46b0a0c4dee1cb8d79f1df57182eeb9309153f56ac23`.
- After personal signing, test the left brightness swipe and right system media volume swipe on the iPad in portrait and landscape.

## Mobile hot search and playback recovery, 2026-12-31

- The Baidu movie and series boards use a separate JSON header, a seven-second overall deadline and up to 1.2 seconds for the other board after the first succeeds. Both mobile search surfaces offer retry and refresh failed results when visible after reconnect or foregrounding. A fallback shows up to ten public titles from the last verified chart or the existing home feed for at most 24 hours. The labels distinguish these from live results. The local `hot-search-v1` file holds only the chart time and titles.
- Explicit retry and the first reconnect after a stall refresh the catalogue and invalidate prefetched addresses for that work. Search-only stations can renew the exact record using its original in-memory query and page. Timed-out catalogue and HLS publication requests release later attempts. The player keeps the last valid position when a WebView error resets its clock, ignores suspended time in the mobile stall watchdog, and can retry interrupted playback when connectivity returns in the foreground.
- Typecheck, rule literal guard, 168 focused Vitest cases across 15 files, 38 headless mobile Chromium/WebKit fixture cases, the mobile build, both 276-asset syncs, JDK 21 offline Android debug build and APK signature check passed. Vite retained its large-chunk warning. Each package passed 277 Web asset checks including the integrity manifest. The verified unsigned build 24 IPA was repacked locally with the new WebBundle. All other entries matched the original bytes and file attributes. Windows has no Xcode.
- SHA-256 for `MuFlow-Android-1.2.17-recovery-debug.apk` is `04fc576b16f444241a69a810f53bb13f118479724e7da525bde4d0dd7dac3294`. SHA-256 for `MuFlow-iOS-1.2.17-recovery-unsigned.ipa` is `4c55a655c3898f1b721c0fec4531a5d340f17d30fc95a0882b135b352581845e`.
- Network faults and media errors were reproduced with local fixtures. Live provider availability, real long sessions and OS suspension on physical devices remain unverified. No device operation, iOS signing, push or publication took place.

## Mobile playback resume and receive-speed indicator, 2026-12-31

- The inline mobile player used an episode key in its React remount key. A later availability refresh could add that key to the same episode, remount the media player, and discard active recovery state while an expired address was being replaced. The embedded player now keeps its instance for the same work and episode while accepting refreshed episode metadata.
- Mobile playback failures caused by stale URLs now continue with bounded background catalogue refreshes and exponential delays. The last decoded position is retained. A manual recovery action remains after the background attempts are exhausted or where a source requires viewer intervention.
- Android and iOS native loopback proxies expose an aggregate received-byte counter scoped to the app's existing session token. The player samples it only while buffering and displays the recent rate in KB/s or MB/s. It stores no URL, media data, account information or viewing history. Browser fixtures can provide a test counter.
- Validation passed `npm.cmd run typecheck`, all 538 Vitest tests, 91 focused mobile tests, six targeted Chromium/WebKit recovery and search cases, Android `LocalProxyServerTest`, `npm.cmd run check:rules`, all 25 `npm.cmd run test:release` tests, `npm.cmd run build:mobile`, both mobile asset syncs, and Android `:app:assembleDebug`. The APK contains 277 verified Web assets. `test:release` used the existing Git-bundled OpenSSL via a temporary process PATH because OpenSSL is not in the inherited PATH.
- The complete mobile E2E run reported 282 passed, 20 skipped and 8 failed. Failures were the existing inline control-centering assertion in Chromium and WebKit, Android/iPhone/iPad fullscreen-rotation element checks, and the danmu/player vertical-boundary assertion in Chromium and WebKit. The targeted playback renewal case passed in both engines. Preserve the full-suite failures for follow-up rather than reporting the suite as green.
- Local APK: `.tmp/packages/MuFlow-1.2.17-recovery-speed/MuFlow-Android-1.2.17-recovery-speed-debug.apk`, SHA-256 `7E8E68ED94B660212F2E3E89FE255D62A81EB47BBE7B9FBFAD165620C40990AF`. It was not installed.
- The iOS Swift proxy counter is source-edited but was not compiled or packaged. This Windows environment has no Xcode. The existing unsigned IPA does not contain the new native endpoint, so do not claim it includes the iPad speed indicator. No phone or iPad was operated, and there was no signing, push or publication.

## Android install and iOS build dispatch, 2026-12-31

- Rebuilt the mobile WebBundle and Android debug APK from the current source. `npm.cmd run typecheck`, `npm.cmd test` (538 tests), Android `:app:testDebugUnitTest`, and `node scripts/mobile-bundle.mjs verify-apk` all passed. The APK contains 277 verified Web assets and has SHA-256 `7E8E68ED94B660212F2E3E89FE255D62A81EB47BBE7B9FBFAD165620C40990AF`.
- Installed with `adb install -r` on the connected Android phone. Package Manager reports MuFlow 1.2.17 / code 17. The APK signer matches the installed app. The app was not launched and live provider behavior was not checked.
- Focused mobile E2E rerun: Android fullscreen danmu boundary passed. Six tests still fail in inline layout centering and decoded-resolution-label visibility checks across Chromium and WebKit. Recovery and reconnect regression cases passed in earlier focused runs. Preserve these failures in any overall status.
- Pushed commit `820dece` to `codex/package-ios-unsigned-20261224`. GitHub Actions run `52937881418` completed successfully in 2m06s. Downloaded artifact: `.tmp/packages/MuFlow-1.2.17-recovery-speed-ios-ci/MuFlow-iOS-1.2.17-unsigned.ipa`, SHA-256 `1811EB2DCFBBBD1380FFB4E43777204425092471CB10AC2F1F7796D9D7CEAADA`. Its sidecar checksum matches. Independently checked the embedded integrity manifest for all 276 Web assets and metadata `app.muflow.ios`, version 1.2.17 / build 24, universal iPhone+iPad, minimum iOS 15.0, unsigned. The workflow's package verification passed. The local `verify-ipa` check compares against the Windows-produced WebBundle and reports a hash mismatch on one generated JS asset, so do not claim that cross-platform comparison passed. No GitHub Release was created. The IPA was not signed or installed.


## Receive-speed text and mobile test cleanup, 2026-12-31

- Removed the receive-speed badge padding and surface treatment. It renders as text only.
- Corrected six focused mobile E2E expectations for the real inline controls, quality label, and fullscreen action edge. Replaced a danmu assertion against the invisible center play button with a video-viewport boundary assertion. The imported-catalogue retry failure was intermittent and passed four repeated focused runs without a production playback change.
- `npm.cmd run typecheck` and all 538 Vitest tests passed. Full mobile E2E passed 292 tests with 20 skipped. Android `testDebugUnitTest lintRelease assembleDebug assembleRelease` passed. `build:mobile` and Android/iOS sync passed, each sync verifying 276 Web assets.
- Android debug APK `.tmp/packages/MuFlow-1.2.17-plain-network-rate-20261231/MuFlow-1.2.17-android-debug.apk` contains 277 verified Web assets. SHA-256 `1e647a4c1759b11155164d716c9bb910701c819b2bdf39e81c599056fce842d1`. Installed and launched on the authorized phone. Package Manager reports 1.2.17 / code 17. The certificate matched the installed package. The release APK is unsigned because there is no release keystore.
- GitHub Actions run `52944746516` built the unsigned universal IPA from commit `996ea65`. Artifact `.tmp/packages/MuFlow-1.2.17-plain-network-rate-20261231/ios/MuFlow-iOS-1.2.17-unsigned.ipa`, 7,317,155 bytes, SHA-256 `2971b3fa40c948da4434ba411ee4f24cd5499d3aad6d29ba9183806c9e9cf92d`. Sidecar matched. The archive's own integrity manifest verified 276 Web assets. Metadata: `app.muflow.ios`, version 1.2.17 / build 24, iPhone+iPad, no provisioning profile. The IPA remains unsigned and was not installed.
- Comparing this macOS IPA against the separately built Windows WebBundle with the local `verify-ipa` command reports mismatched asset contents. The workflow package check, embedded manifest validation, and SHA-256 all passed. Do not treat the cross-platform comparison as a package failure or claim the separate bundle comparison passed.
- Commit `996ea65` was pushed to `muflow/codex/package-ios-unsigned-20261224`. No Release was created. The app was launched on Android, but no visual or live-provider device review was done. Personal iOS signing and iPad testing remain outstanding.
