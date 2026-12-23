# MuFlow session state

**Updated** 2026-12-23

## Current state

- Project path is `C:\D\A_code\MuFlow`.
- Upstream remote is `https://github.com/7788dev/PandaTv.git`.
- Upstream-tracking branch is `master`.
- Local customization branch is `muflow`.
- The clone is shallow at commit `47a45e0631227dd11eb33cc739ec8f1ac4fae56d`, dated 2026-12-21. The `v1.2.17` release tag points to this same commit.
- Phase 0 repository preparation is complete. No app source code has been changed.
- Phase 1 product identity and mobile foundation is the next phase.

## Local environment facts

- Node.js 24.21.0 is available.
- `JAVA21_HOME` points to `C:\E\dev-tools\jdk-21`.
- `ANDROID_HOME` points to `C:\E\dev-tools\android-sdk`.
- Xcode is not installed on this Windows computer. Android work can proceed locally. Final iPad packaging and signing need an authorized macOS/Xcode environment. Do not send code to hosted CI or expose signing credentials without explicit authorization.
- No dependencies were installed and no app build or test was run during repository preparation.

## Product defaults

- Product name is MuFlow.
- Initial scope covers Android phones, Android tablets, and iPad.
- No user-operated server, NAS, or gateway is required.
- Danmu is the first interactive priority. Ordinary reviews follow after danmu works.
- Personal history, favorites, and settings stay on-device by default.
- Preserve upstream and third-party license notices. Review AGPL-3.0 obligations before redistributing a modified build.
- Do not modify `C:\D\A_code\ReelNest`.

## Next action

Begin Phase 1 from `tasks/plan.md` and the matching prompt in `docs/muflow/DEVELOPMENT_PLAYBOOK.md`. Inspect the current mobile identity and launch paths, then make the identity changes together. Use the current plan's app identifiers and focused checks.

## Continuation prompt

```text
Continue MuFlow at C:\D\A_code\MuFlow. Read AGENTS.md, tasks/plan.md, tasks/todo.md, docs/muflow/DEVELOPMENT_PLAYBOOK.md, and docs/muflow/SESSION_STATE.md, then check Git status. Phase 0 is complete and Phase 1 is next. Complete the MuFlow mobile identity and foundation as one coherent module, preserving working upstream behavior and notices. Use the planned Android and iPad identifiers, leave desktop and Android TV out of scope, run only focused checks, and update the phase tracker and session state when done. Do not modify ReelNest.
```
