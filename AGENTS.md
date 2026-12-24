# Repository Guidelines

## MuFlow project instructions

- The product name is **MuFlow**. Keep the product name in English and do not add a Chinese product name.
- The supported product scope is Android phones and tablets first, plus iPad. Desktop and Android TV work are outside the MuFlow scope unless the user asks for them.
- This repository is a personal MuFlow fork of PandaTV. Reuse the existing shared mobile code and native Android/iOS shells before considering a rewrite. Do not edit `C:\D\A_code\ReelNest`.
- The app must work without a user-operated server, NAS, or gateway. Use internet-hosted provider APIs directly from the app. The existing loopback adapters are app-internal components and do not require the user to deploy anything.
- Keep personal data on-device by default. Do not add analytics, remote accounts, cross-device synchronization, or background collection without an explicit user request. Never put private API credentials, signing material, cookies, or personal viewing data in source control, logs, or a distributed app bundle.
- Treat imported source rules and all remote source responses as untrusted. Preserve network permission boundaries and validate inputs. Use documented provider interfaces and respect their access terms. Do not add DRM circumvention, credential extraction, or hidden data collection.
- Preserve upstream and third-party notices. The mobile danmu code includes AGPL-3.0 material, so review the applicable license obligations before redistributing a modified build.
- MuFlow is intended to be open source on GitHub and to use GitHub Releases for public release artifacts. The iPad installation route remains personal self-signing and sideloading. Keep Apple accounts, certificates, private keys, provisioning profiles, cookies, and personal data out of GitHub.
- Work in broad product phases listed in `tasks/plan.md`. Finish a coherent phase in one sustained pass. Do not stop for routine progress reports or ask the user to choose ordinary implementation details. Choose a conservative default and record it. Pause only for a genuine blocker, sensitive credentials, irreversible action, or an external publication/signing action that needs the user's authorization.
- Keep checks proportional to the change. Documentation-only changes need a focused document/diff check. Code changes get the smallest relevant test or build check. Save full test suites for changes that cross several subsystems or a release checkpoint. Do not connect to or operate a real phone or iPad without the user's explicit authorization.
- At the end of each completed major phase, update `tasks/todo.md` and `docs/muflow/SESSION_STATE.md`. Every completion response must state what to do next and include a short prompt that can resume the work in a new session.

Read `docs/muflow/DEVELOPMENT_PLAYBOOK.md` for phase prompts and `docs/muflow/SESSION_STATE.md` for the current handoff state.

## Project Structure & Module Organization

- `src/main/`: Electron lifecycle, data retrieval, playback, danmu, and IPC; `src/preload/`: typed bridge; `src/shared/`: shared APIs, pure playback/user-state/hash helpers; `src/renderer/`: shared React UI & responsive CSS (Desktop + Tablet + Phone).
- `src/mobile/`: browser-clean `window.panda` runtime (`vite.mobile.config.ts` → `dist-mobile/`) reused by Android Phone/Tablet and iPhone/iPad.
- `android/app/src/main/`: Kotlin thin WebView + loopback proxy shell for Android Phone & Tablet (API 24+); `ios/App/`: Swift thin WKWebView + `NWListener` loopback proxy shell for Universal iPhone & iPad (iOS/iPadOS 15.0+).
- `tv/app/src/main/`: Kotlin native Android TV client (API 22+); `resources/`: manifests, search indexes, and licenses; `scripts/`: probes, checks, and release tooling; `docs/`: plans, screenshots, and reports. Use `.tmp/` for scratch output.

**UI verification:** Use the actual `src/renderer/`, `dist-mobile/`, and `tv/app/` implementations and their compiled output. Test fixtures belong at network or IPC boundaries. Build new behavioral regressions against production code.

## Build, Test, and Development Commands

Use Node.js 24 and npm; Android/TV builds use JDK 21 and Android SDK/build-tools 37; iOS builds use macOS + Xcode 16 + XcodeGen.

- `npm ci`: install locked dependencies.
- `npm run dev`: launch Electron development mode.
- `npm run typecheck`: check strict TypeScript; `npm run check:rules`: rule literal guard.
- `npm test`: run Vitest once; `npm run test:release`: test release tooling.
- `npm run build`: compile desktop bundles into `out/`; `npm run build:mobile`: compile mobile/tablet bundle into `dist-mobile/`.
- `npm run dist -- --publish never`: create a Windows x64 NSIS installer in `release/`.
- `npm run test:e2e:fixture` / `npm run test:e2e`: offline fixture / live network desktop UI tests (build first; generate offline media once with `npm run test:media`).
- From `android/` (after copying `dist-mobile/` to `android/app/src/main/assets/web/`), run `.\gradlew.bat testDebugUnitTest lintRelease assembleRelease`.
- Run `npm run build:tvbox` from the repository root, then run `.\gradlew.bat testDebugUnitTest lintRelease assembleRelease` from `tv/`.

## Coding Style & Naming Conventions

Use two-space indentation in TypeScript/TSX/Swift and four spaces in Kotlin. Follow each file’s existing quote and semicolon style. Use PascalCase for components/classes, camelCase for functions/variables, and kebab-case for utility modules (`player-model.ts`). No ESLint or Prettier config exists; rely on `typecheck`, Android lint, and Xcode build checks.

## Testing Guidelines

Vitest discovers `tests/**/*.test.ts` and `src/**/*.test.ts`; Playwright uses `e2e/**/*.spec.ts`; JUnit 4 uses `*Test.kt` under `android/app/src/test/` and `tv/app/src/test/`; XCTest uses `ios/Tests/`. Run live Electron tests serially. Shared-rule changes require `node scripts/export-tv-vectors.mjs` and TV checks.

## Commit & Pull Request Guidelines

Follow `type(scope): summary` (e.g. `feat(mobile): unify phone and tablet client`). PRs should describe changed behavior, link related issues, and list validation results or screenshots for UI changes.

## Architecture & Configuration

Keep Electron requests, credentials, normalization, and playback resolution in `src/main/`; mobile shells keep a token-authenticated `127.0.0.1` proxy + app-private storage so `src/renderer/` always talks to `window.panda` without branching on platform internals. Keep desktop CSS untouched by scoping mobile/tablet adaptations under `.app[data-mobile]`. Preserve desktop/TV rule parity, Android API 24+ (mobile) / API 22+ (TV), and iOS/iPadOS 15.0+ compatibility. Exclude signing keys, cookies, `.env`, and machine-specific `local.properties` / `keystore.properties` from Git. Consult Context7 before using library-specific APIs.
