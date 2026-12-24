# MuFlow development playbook

## How work is organized

Use `tasks/plan.md` as the scope and acceptance source. Use `tasks/todo.md` for the current major phase. Use `docs/muflow/SESSION_STATE.md` to resume across sessions.

Each phase is handled as one coherent module. Inspect the current implementation first, preserve working upstream behavior, complete the connected changes, run only the checks that directly reduce risk, then update the phase tracker and handoff record. Do not pause between files or routine implementation steps for a status report.

When details are not specified, follow the decisions already recorded in the plan. Ask the user only when an action requires their credentials, would send code or personal data outside the local workspace, could irreversibly change user data, or cannot proceed without information only they can provide.

## Current iPad distribution decision

- The first iPad installation is for personal use and follows the local self-signing and sideloading route.
- MuFlow is intended to be open source on GitHub, with GitHub Releases used for public release artifacts.
- Apple account information and signing material stay local. Non-sensitive source and release artifacts may be published through an authorized GitHub release.
- GitHub Actions is an optional build environment. TestFlight and App Store distribution are deferred options.
- The unsigned IPA produced by the repository is a build intermediate. A real iPad install requires a separately signed package.
- Never put Apple credentials, certificates, private keys, `.p12`, or `.mobileprovision` files in the repository, logs, chat messages, or build artifacts.

The detailed route is in [iPad 自签与侧载路线](IPAD_SIDELOAD.md).

## Phase prompts

Copy the prompt for the phase being worked on. The prompts assume the agent will read the repository rules and current state before changing code.

### Phase 1 — Product identity and mobile foundation

```text
Continue MuFlow in C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, and docs/muflow/SESSION_STATE.md first. Complete Phase 1 as one coherent change. Inspect the existing app labels, Android and iPad identifiers, launch path, icon alpha bounds, and attribution before editing. Apply the MuFlow identity to Android and iPad, apply the MuFlow label to the Android TV launcher, and replace legacy Panda icon artwork with centered icon.png derivatives across app icon surfaces. Preserve existing behavior, non-target package identifiers and update contracts, and license notices. Leave upstream-source update detection for after the MuFlow GitHub identity is configured, with its future setting defaulting off. Run focused checks for metadata, icon assets, shared UI, and native package resources. Update the phase tracker and session state, then report the result, checks run, next recommended phase, and its resume prompt.
```

### Phase 2 — Content discovery and source management

```text
Continue MuFlow in C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, and docs/muflow/SESSION_STATE.md first. Complete Phase 2 as one connected browse-to-source flow for movies, series, variety shows, and animation. Inspect existing catalog, search, details, source import, and API adapters before changing anything. Keep provider calls direct from the app, require no user-operated service, retain graceful source failure and switching, and do not promise third-party availability or rights. Run focused checks for the changed flow only. Update the phase tracker and session state, then report the result, checks run, next recommended phase, and its resume prompt.
```

### Phase 3 — Playback, danmu, and reviews

```text
Continue MuFlow in C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, and docs/muflow/SESSION_STATE.md first. Complete Phase 3 as one playback experience. Prioritize the existing danmu adapters and matching on Android and iPad. Add ordinary reviews after danmu works, using a documented provider interface and acceptable access terms. Do not embed private credentials, scrape undocumented endpoints, or block playback when reviews fail. Preserve upstream and AGPL notices. Run focused playback and danmu checks plus only the review-provider checks needed for changed behavior. Update the phase tracker and session state, then report the result, checks run, next recommended phase, and its resume prompt.
```

### Phase 4 — Cross-device experience and privacy

```text
Continue MuFlow in C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, and docs/muflow/SESSION_STATE.md first. Complete Phase 4 across Android phone, Android tablet, and iPad. Review the shared layout and native boundaries, then fix concrete layout, safe-area, rotation, touch, navigation, or privacy gaps as a connected module. Keep history and settings local, add no account or analytics, and do not operate a real device without explicit authorization. Run focused simulator, browser, or static checks that can be performed safely on this computer. Update the phase tracker and session state, then report the result, checks run, next recommended phase, and its resume prompt.
```

### Phase 5 — Build and distribution handoff

```text
Continue MuFlow in C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, and docs/muflow/SESSION_STATE.md first. Complete Phase 5 for Android and iPad only. Use the repository's pinned toolchain, create the Android package, and document installation and updates in beginner-friendly language. For iPad, prepare the unsigned package, then document the personal self-signing and sideload route using an authorized user-controlled environment. Keep certificates and profiles out of Git. Publish only non-sensitive source and release artifacts through the planned GitHub channel, and perform the actual public push or release only when the current task authorizes it. Run release-critical checks only, preserve all applicable license notices, and record any signing dependency that this Windows computer cannot satisfy. Update the phase tracker and session state, then report the result, checks run, next recommended action, and its resume prompt.
```

## New-session resume prompt

```text
Continue the existing MuFlow project at C:\D\A_code\MuFlow. First read AGENTS.md, tasks/plan.md, tasks/todo.md, docs/muflow/DEVELOPMENT_PLAYBOOK.md, and docs/muflow/SESSION_STATE.md, then check the current Git branch and working-tree changes. Resume the first unfinished major phase in tasks/todo.md. Follow the recorded product, privacy, GitHub open-source and release, and local iPad self-signing defaults. Preserve upstream licensing, keep non-target desktop and Android TV package identifiers and update contracts compatible, and do not modify ReelNest. Keep Apple credentials and signing material local. Leave upstream-source update detection deferred until the MuFlow GitHub identity is configured, then make its setting opt-in with a default-off state. Perform a public push or release only when the current task authorizes it. Run only checks needed for the changes. Update tasks/todo.md and docs/muflow/SESSION_STATE.md, then tell me what was completed, what checks ran, what you recommend next, and the prompt for the next session.
```

## Check and communication defaults

- Documentation changes get a focused diff and link check rather than app tests.
- Code changes get a focused test, build, or static check tied to the affected module.
- Run the full suite only for a multi-subsystem integration or release checkpoint.
- Do not probe third-party media providers as a routine check. Use deterministic fixtures when possible.
- Send progress only for a real blocker, a user-requested status update, or a completed major phase.
- Every completion message includes the next recommended action and a copy-ready continuation prompt.
