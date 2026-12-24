# MuFlow development plan

## Summary

Prepare MuFlow by adapting the existing PandaTV project. Android phones and tablets and iPad remain the primary mobile targets. Windows, macOS, Linux, and Android TV also receive consistent MuFlow branding and release/update handling. The app should use internet-hosted video, danmu, and review APIs without requiring the user to run a server, NAS, or gateway.

The starting repository is `7788dev/PandaTv`, cloned on 2026-12-23 at commit `47a45e0631227dd11eb33cc739ec8f1ac4fae56d`. The local clone is shallow. The `v1.2.17` release tag points to this same commit.

## Decisions and defaults

- Product name is **MuFlow**. The app has no Chinese product name.
- Reuse the existing TypeScript shared mobile UI, Android Kotlin shell, and iOS/iPadOS Swift shell. Do not migrate to another framework during the initial adaptation.
- Keep Android support at the upstream minimum of API 24 and iPad support at iPadOS 15 or later unless a concrete compatibility issue requires a change.
- The app calls third-party APIs directly. Provider availability and content rights are not guaranteed by format compatibility. Use only sources whose terms and access rights are acceptable.
- Keep favorites, playback history, and preferences on-device by default. Do not add app accounts, telemetry, or sync in the initial version.
- Never embed private API keys or signing secrets in the client. An API that requires a private credential is excluded from the no-setup default until a safe, user-approved access path exists.
- Keep upstream license files and third-party notices. Review license obligations before sharing a modified build.
- Keep the upstream-tracking `master` branch unchanged and make MuFlow changes on the local `muflow` branch. GitHub is the planned public source and release channel. Perform an actual push or public release only when the current task authorizes that external action.
- Use `app.muflow.mobile` for the Android application ID and `app.muflow.ios` for the iOS/iPadOS bundle identifier. Confirm availability with the signing account before the first signed iPad build.
- Use the repository-root `icon.png` as the brand source. Keep it centered and transparent. Android, iPad, in-app marks, desktop icon resources, and Android TV launcher/banner resources use derivatives of this image with transparency preserved where the target format supports it.
- Preserve existing desktop, Android TV, and mobile package identifiers and app-data locations so installed copies retain upgrade and local-data continuity. Replace visible names, artwork, release links, and future artifact names with MuFlow.
- The initial iPad installation route is personal self-signing and sideloading. GitHub source publication and GitHub Releases are planned. GitHub Actions may build unsigned packages, while TestFlight and App Store distribution remain deferred options.
- Apple account information, certificates, private keys, provisioning profiles, cookies, and personal viewing data stay local. Non-sensitive source and release artifacts may be published through an authorized GitHub release.
- Upstream-source update detection on desktop, Android, iOS/iPadOS, and Android TV compares a user-adopted PandaTV `master` commit with the PandaTV upstream branch. Automatic checks default off, while the manual check is available. This is separate from MuFlow app-release checks. A local command advances the adopted baseline without fetching.

## Major implementation phases

### Phase 0 — Repository preparation

**Status** Complete.

- Clone the upstream repository into `C:\D\A_code\MuFlow`.
- Preserve the upstream `master` branch and create the local `muflow` work branch.
- Add MuFlow-specific agent instructions, the phase plan, copy-ready prompts, and a session handoff record.

**Acceptance** The clone points to the recorded upstream commit, the work branch is `muflow`, and the original ReelNest project remains untouched.

### Phase 1 — Product identity across platforms

**Status** Complete.

- Apply the MuFlow display name and source icon across desktop, Android, iOS/iPadOS, and Android TV.
- Set MuFlow identifiers for the supported Android/iPad shells while preserving package identities on already established desktop and Android TV installs.
- Trace the existing shared mobile build and app launch path. Keep upstream functionality that already meets the product goal.
- Preserve the upstream attribution and third-party license notices.
- Preserve package identity and existing user data across platforms. Move app-release links and future artifact names to the MuFlow repository and keep upstream-source checks separate from MuFlow release checks. Historical screenshots and upstream attribution remain intact.

**Acceptance** Visible names, icons, release links, and future artifact names identify MuFlow across desktop, mobile, and TV. Existing package identity, user data, launch flows, and required notices remain intact. Upstream checks default off and can be started manually.

### Phase 2 — Content discovery and source management

**Status** Complete.

- Adapt the existing catalog, category, search, detail, and source-management flows for movies, series, variety shows, and animation.
- Make remote provider setup usable inside the app. Do not require the user to host or configure a service.
- Keep source failures visible and recoverable through source switching or retry.

Phase 2 completion notes

- Kept the existing shared catalog, category, search, detail, episode, and automatic source-selection paths in place for the supported media categories.
- Extended the mobile source manager to Android and iPhone/iPad for ordinary public catalogue routes, with local persistence, direct provider access through the app's existing proxy boundary, enable/disable, edit, remove, and child-catalogue selection.
- Kept Android-only JAR/DEX provider handling explicit. Apple clients reject those routes with a clear message.
- Added a mobile recovery path from an unavailable episode or source to source management, while preserving retry and source switching when alternatives exist.

**Acceptance** A user can browse or search supported categories, choose a configured source, and reach an episode or playable item. Missing, slow, or incompatible providers do not crash the app.

### Phase 3 — Playback, danmu, and reviews

**Status** Complete.

- Prioritize validating and adapting the existing multi-provider danmu flow for Android and iPad.
- Add ordinary work reviews after danmu is functional, using a documented provider API with acceptable terms. If no no-setup provider is available, keep the limitation explicit and do not invent or scrape comments from an undocumented interface.
- Keep media playback and danmu usable when a review provider is unavailable.

Phase 3 completion notes

- Kept the shared player and five existing danmu provider adapters in place. Android and iPad use the browser-safe mobile HTTP and codec adapters through their authenticated app-internal loopback proxy.
- Verified matching, cancellation, segment parsing, rendering, lane layout, local danmu settings, and mobile playback regressions with deterministic tests. Built the shared mobile bundle and synchronized its 276 assets to both native shells.
- Added an optional review bridge and a mobile title-page status panel. The current no-setup provider boundary returns an explicit unavailable state and makes no network request because no provider meeting the documented-interface and acceptable-terms requirements was identified for this phase. Provider failure has a separate visible, retryable UI state.
- Playback and danmu do not depend on review availability. No user account, analytics, remote review credential, or server was added.
- Preserved upstream and third-party notices, including the existing AGPL-3.0 danmu notice. Redistribution obligations still need review before distributing a modified build.

**Acceptance** Playback controls remain usable on both targets, danmu can be enabled and adjusted, and review availability or failure is clearly represented without blocking playback.

### Phase 4 — Cross-device experience and privacy

**Status** Complete.

- Adapt the shared experience for Android phone, Android tablet, and iPad layouts, safe areas, rotation, touch controls, and platform back navigation.
- Keep local history, favorites, and settings private and on-device. Audit third-party requests and error logs for accidental disclosure.
- Make only changes that close a concrete platform or privacy gap. Preserve existing correct behavior.

Phase 4 completion notes

- Reviewed shared mobile layouts, safe-area handling, rotation behavior, touch controls, and Android back navigation. Existing responsive and navigation behavior was retained after focused browser checks.
- Excluded the iOS/iPadOS app-private storage directory and each atomically written state file from system backups. Android already disables app backup, so history, favorites, settings, and source configuration remain local by default on both native platforms.
- No analytics, account, sync, new provider request, or user-operated service was added. Error handling and logs were reviewed for user-state disclosure.
- Kept the existing iPad full-screen requirement because the packaging contract uses it for playback orientation behavior. iPad multitasking layouts remain outside the current verified scope.
- Browser checks passed in installed Chrome for phone back/search, phone landscape, tablet rotation and filters, touch swipes, and iPad-width layout. Playwright's pinned Chromium/WebKit binaries and Xcode are unavailable here, so native iOS tests and WebKit-specific browser checks could not run.

**Acceptance** Core browse, playback, danmu, and local-state flows fit phone and tablet layouts. No new account, analytics, or user-operated service is required.

### Phase 5 — Build and distribution handoff

**Status** Complete.

- Produce and document the Android package using the repository's supported toolchain.
- Prepare the iPad build, personal self-signing, and sideload path while keeping signing credentials out of the repository.
- Write beginner-friendly install and update instructions and retain required license disclosures.

**Acceptance** The Android package is buildable and install instructions are understandable. The iPad artifact can be generated as an unsigned package, the personal self-signing and sideload route is documented, and any environment-dependent signing step is clearly recorded. A signed install is performed only through an authorized user-controlled environment.

Phase 5 completion notes

- Built and inspected the Android unsigned APK locally. The package uses `app.muflow.mobile` and has beginner-friendly build, install, and update guidance.
- Added a dedicated GitHub Actions workflow for the unsigned universal iOS/iPadOS IPA. After registering the workflow and fixing the iOS asset-sync order, the macOS build and repository packaging assertions passed.
- Downloaded and verified the IPA archive and SHA-256 file. The IPA uses `app.muflow.ios`, supports iPhone and iPad on iOS 15.0 or later, and contains no provisioning profile or code-signature directory.
- Kept Apple signing, real-device acceptance, and public release outside this phase's completed build handoff.

## Risks and handling

| Risk | Handling |
| --- | --- |
| Third-party APIs change, block requests, or lack rights for a title | Keep provider adapters replaceable, show failures, and avoid promising availability or authorization without evidence. |
| Some review APIs require credentials | Prefer a documented no-setup interface. Do not ship a private key in the app. Make review display optional when safe access cannot be established. |
| Imported JavaScript source rules can execute code | Treat rules as untrusted input, preserve the existing permission boundary, and do not enable an unreviewed rule automatically. |
| iPad signing requires Apple tooling unavailable on this Windows machine | Keep signing in the user's controlled Apple environment. GitHub builds only the unsigned package, while signing material remains outside the repository. |
| AGPL-3.0 code is included in the mobile danmu path | Preserve notices and review license obligations before any redistribution. |

## Verification approach

- Skip app builds and tests for documentation-only work.
- For a code phase, run focused checks for the changed platform and shared behavior. Avoid unrelated live API probes and full-suite runs unless a release or cross-subsystem change makes them necessary.
- Final device acceptance is separate. Ask for explicit authorization before connecting to or controlling a real Android device or iPad.
