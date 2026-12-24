# MuFlow session state

**Updated** 2026-12-24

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
- The root `icon.png` is a centered 993×993 RGBA PNG. Android, iPad, shared interface, desktop icon, and Android TV launcher/banner artwork use derivatives of it and retain alpha where supported.
- Android TV's visible app label and branding assets use MuFlow. Desktop and Android TV icon artwork has been replaced while package identifiers and update contracts remain upstream-compatible. Desktop package metadata still uses Panda, and Android TV keeps `app.panda.tv`.
- Historical screenshots and upstream attribution are unchanged.
- Upstream attribution, license files, and third-party notices remain in place.
- Existing manual app-release checking is unchanged. The MuFlow GitHub owner/repository identity has not been configured, so upstream-source update detection is deferred until then. Its future setting is expected to default off, and existing upstream URLs remain unchanged.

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

Continue Phase 5 build and distribution handoff from `tasks/plan.md` and the matching prompt in `docs/muflow/DEVELOPMENT_PLAYBOOK.md`. The Windows portion is complete for this turn. The Android unsigned APK was built locally. iPad IPA creation remains pending because this Windows computer does not have Xcode or the macOS packaging tools. Finish the IPA build and its archive checks in a user-controlled macOS/Xcode environment. Keep any later signing, device acceptance, push, and public release separately authorized. Do not run upstream-source update detection.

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
Continue MuFlow at C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, docs/muflow/DEVELOPMENT_PLAYBOOK.md, and docs/muflow/SESSION_STATE.md, then inspect Git status without overwriting existing changes. Phases 0 through 4 are complete. Resume Phase 5 by completing the unsigned iPad IPA build and archive checks in a user-controlled macOS/Xcode environment. The Android unsigned APK has already been built and checked locally, and Android/iPad install and update guidance is in docs/muflow/INSTALL_UPDATE.md and docs/muflow/IPAD_SIDELOAD.md. Preserve all existing working-tree changes and project behavior. Do not modify ReelNest, connect a real device, sign, publish, push, or run upstream-source update detection unless a later task explicitly authorizes it. Keep Apple credentials and signing material private. Update tasks/todo.md and docs/muflow/SESSION_STATE.md when Phase 5 is complete.
```
