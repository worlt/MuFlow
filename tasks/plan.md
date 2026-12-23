# MuFlow development plan

## Summary

Prepare a personal Android and iPad media app named MuFlow by adapting the existing PandaTV project. Android phones and tablets are the first target. iPad support remains required. The app should use internet-hosted video, danmu, and review APIs without requiring the user to run a server, NAS, or gateway.

The starting repository is `7788dev/PandaTv`, cloned on 2026-12-23 at commit `47a45e0631227dd11eb33cc739ec8f1ac4fae56d`. The local clone is shallow. The `v1.2.17` release tag points to this same commit.

## Decisions and defaults

- Product name is **MuFlow**. The app has no Chinese product name.
- Reuse the existing TypeScript shared mobile UI, Android Kotlin shell, and iOS/iPadOS Swift shell. Do not migrate to another framework during the initial adaptation.
- Keep Android support at the upstream minimum of API 24 and iPad support at iPadOS 15 or later unless a concrete compatibility issue requires a change.
- The app calls third-party APIs directly. Provider availability and content rights are not guaranteed by format compatibility. Use only sources whose terms and access rights are acceptable.
- Keep favorites, playback history, and preferences on-device by default. Do not add app accounts, telemetry, or sync in the initial version.
- Never embed private API keys or signing secrets in the client. An API that requires a private credential is excluded from the no-setup default until a safe, user-approved access path exists.
- Keep upstream license files and third-party notices. Review license obligations before sharing a modified build.
- Keep the upstream-tracking `master` branch unchanged and make MuFlow changes on the local `muflow` branch. Do not push code or builds to an external service without explicit authorization.
- Use `app.muflow.mobile` for the Android application ID and `app.muflow.ios` for the iOS/iPadOS bundle identifier. Confirm availability with the signing account before the first signed iPad build.

## Major implementation phases

### Phase 0 — Repository preparation

**Status** Complete.

- Clone the upstream repository into `C:\D\A_code\MuFlow`.
- Preserve the upstream `master` branch and create the local `muflow` work branch.
- Add MuFlow-specific agent instructions, the phase plan, copy-ready prompts, and a session handoff record.

**Acceptance** The clone points to the recorded upstream commit, the work branch is `muflow`, and the original ReelNest project remains untouched.

### Phase 1 — Product identity and mobile foundation

**Status** Not started.

- Apply the MuFlow display name and the selected Android/iPad identifiers across the mobile shells and user-facing metadata.
- Trace the existing shared mobile build and app launch path. Keep upstream functionality that already meets the product goal.
- Preserve the upstream attribution and third-party license notices.

**Acceptance** Android and iPad project metadata consistently identify MuFlow, existing launch flows remain intact, and no desktop or Android TV rebrand work is introduced.

### Phase 2 — Content discovery and source management

**Status** Not started.

- Adapt the existing catalog, category, search, detail, and source-management flows for movies, series, variety shows, and animation.
- Make remote provider setup usable inside the app. Do not require the user to host or configure a service.
- Keep source failures visible and recoverable through source switching or retry.

**Acceptance** A user can browse or search supported categories, choose a configured source, and reach an episode or playable item. Missing, slow, or incompatible providers do not crash the app.

### Phase 3 — Playback, danmu, and reviews

**Status** Not started.

- Prioritize validating and adapting the existing multi-provider danmu flow for Android and iPad.
- Add ordinary work reviews after danmu is functional, using a documented provider API with acceptable terms. If no no-setup provider is available, keep the limitation explicit and do not invent or scrape comments from an undocumented interface.
- Keep media playback and danmu usable when a review provider is unavailable.

**Acceptance** Playback controls remain usable on both targets, danmu can be enabled and adjusted, and review availability or failure is clearly represented without blocking playback.

### Phase 4 — Cross-device experience and privacy

**Status** Not started.

- Adapt the shared experience for Android phone, Android tablet, and iPad layouts, safe areas, rotation, touch controls, and platform back navigation.
- Keep local history, favorites, and settings private and on-device. Audit third-party requests and error logs for accidental disclosure.
- Make only changes that close a concrete platform or privacy gap. Preserve existing correct behavior.

**Acceptance** Core browse, playback, danmu, and local-state flows fit phone and tablet layouts. No new account, analytics, or user-operated service is required.

### Phase 5 — Build and distribution handoff

**Status** Not started.

- Produce and document the Android package using the repository's supported toolchain.
- Prepare the iPad build and signing path while keeping signing credentials out of the repository.
- Write beginner-friendly install and update instructions and retain required license disclosures.

**Acceptance** The Android package is buildable and install instructions are understandable. The iPad artifact is signed through an authorized Apple development environment, or the remaining signing requirement is clearly recorded if that environment is unavailable.

## Risks and handling

| Risk | Handling |
| --- | --- |
| Third-party APIs change, block requests, or lack rights for a title | Keep provider adapters replaceable, show failures, and avoid promising availability or authorization without evidence. |
| Some review APIs require credentials | Prefer a documented no-setup interface. Do not ship a private key in the app. Make review display optional when safe access cannot be established. |
| Imported JavaScript source rules can execute code | Treat rules as untrusted input, preserve the existing permission boundary, and do not enable an unreviewed rule automatically. |
| iPad signing requires Apple tooling unavailable on this Windows machine | Keep iPad support in scope. Do not upload code to cloud CI or use signing credentials without explicit authorization. |
| AGPL-3.0 code is included in the mobile danmu path | Preserve notices and review license obligations before any redistribution. |

## Verification approach

- Skip app builds and tests for documentation-only work.
- For a code phase, run focused checks for the changed platform and shared behavior. Avoid unrelated live API probes and full-suite runs unless a release or cross-subsystem change makes them necessary.
- Final device acceptance is separate. Ask for explicit authorization before connecting to or controlling a real Android device or iPad.
