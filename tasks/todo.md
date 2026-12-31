# MuFlow phase tracker

- [x] Phase 0 — Repository preparation
- [x] Phase 1 — Product identity and mobile foundation
- [x] Phase 2 — Content discovery and source management, including saved import names, local search mode memory, first-result ordering, playback of saved results, and cast portraits and recommendations for matched route titles
- [x] Phase 3 — Playback, danmu, and reviews
- [x] Phase 4 — Cross-device experience and privacy
- [x] Phase 5 — Build and distribution handoff (Android unsigned APK and universal iPad IPA built and verified; install/update guidance documented)
- [x] Cross-platform MuFlow branding and opt-in upstream update tracking (desktop, Android, iOS/iPadOS and TV; automatic checks default off; manual check remains available)
- [x] Standalone mobile route management, adaptive touch layout, playback recovery navigation, and verified Android in-place update (2026-12-26)
- [x] Personal route latency probes and verified 4K playback preference persistence, Android update installed (2026-12-27)
- [x] Mobile and tablet Liquid Glass design system across navigation, search, controls, switches, cards, route search and sheets with opt-out and contrast checks (2026-12-27). Phone channel sorting and filters use flat selections, verified on Android (2026-12-28). Home ranking rows use inset separators, verified in Chromium and WebKit (2026-12-28).

- [x] Liquid Glass switch feedback, Android phone lighting and tab transitions, verified with two on-device runs and an in-place debug APK update (2026-12-28). Home and Channel still have intermittent long frames.
- [x] Mobile readability pass for episode selection, route management, search, and playback overlays. Verified in Chromium and WebKit and packaged in a local Android debug APK (2026-12-28).
- [x] Selective Liquid Glass on secondary actions and current choices, with bright-video contrast checks, full mobile regression and a verified local Android debug APK (2026-12-28).
- [x] Mobile secondary buttons and icon buttons use Liquid Glass materials with solid primary actions, readable disabled states, toggle-safe transitions and cross-engine visual regression (2026-12-28).
- [x] Android in-place installation and on-device review of Liquid Glass controls, episode selection, route actions and tab transitions (2026-12-28). Home and Channel frame pacing remains open.

- [x] Android phone dock feedback alignment. Outgoing label and icon color finish with the 110 ms press release. Verified in Chromium, WebKit, an in-place Android debug APK update, and native-phone navigation checks (2026-12-29). Occasional navigation long frames remain.
- [x] Plain mobile player controls and dark playback panels, with separate landscape touch rows and a persistent danmu close button. Tested in Chromium and WebKit, installed in place and verified on Android (2026-12-29).
- [x] Mobile video details and notifications. Added glass to the synopsis and startup toast, rounded episode actions, and centered inline controls and danmu options. Verified in Chromium and WebKit and packaged locally for Android (2026-12-29).
- [x] Mobile search mode icons, episode action alignment and Liquid Glass route controls. Verified in Chromium and WebKit, then installed and tested in place on Android (2026-12-29).
- [x] Persistent mobile search labels, horizontal category and library navigation, unobstructed library cards, undo and confirmed batch removal. Verified on the compiled mobile UI and packaged locally for Android (2026-12-29).
- [x] Installed the library swipe APK in place and compared Liquid Glass on and off on the authorized Android phone. Documented the findings and remaining UI work (2026-12-29).
- [x] Fixed the Android review findings for undo, person headings, touch targets, long route names and recommendation errors. Verified the packaged UI in Chromium and WebKit, built the local debug APK, and installed it in place with an on-device fixture recheck (2026-12-29).
- [x] Restored icon-only search modes, strengthened Liquid Glass on search actions, About documents and route creation, and added interactive swipe previews and mobile Back transitions. Verified the new local Android debug package in Chromium and WebKit without installing it (2026-12-29).
- [x] Installed the updated debug package in place on the authorized Android phone. Verified data retention, swipes, Back animations and both Liquid Glass states. Recorded route return frame delays and episode focus behavior for follow-up (2026-12-29).
- [x] Mobile Back focus and layout recovery. Verified the episode trigger, Settings scroll position, dock padding and route group description in the Android WebView. The Settings fixes are local. Further Android return frame-pacing optimization was skipped at the user's request. Current behavior is accepted as usable, with intermittent long frames documented (2026-12-29).

- [x] Prepare MuFlow 1.2.17 for Android and iPad testing. Verified shared search, on-screen Back, Liquid Glass, route management and playback resolution against the packaged Web assets. Android version code 17 and unsigned iOS build 24 are ready (2026-12-30).
- [x] Fix inline and fullscreen seeking, sustained speed, rapid double taps, Liquid Glass switch outlines and artwork loading. Verified the final 1.2.17 APK and unsigned IPA locally, including hold interruption and repeated pause and resume (2026-12-30).
- [x] Polish mobile playback quality and speed indicators, align the inline action row, hide the duplicate episode action in the inline mini-player and show it in fullscreen. Rebuilt and installed the Android debug APK. Native iPad playback-rate transition still awaits the user's own device check (2026-12-30).
- [x] Keep 2× active through a held finger leaving the video, remove empty OSD flash, and align mobile fullscreen controls in one ordered row. Verified Chromium/WebKit and installed updated Android APK. Repacked the unsigned iPad IPA for personal signing (2026-12-30).
- [x] Restore elapsed/duration labels to either side of the fullscreen timeline and keep a disabled next-episode button when there is no next episode. Verified Chromium/WebKit, rebuilt both local test packages, and installed the APK (2026-12-30).
- [x] Restore the fullscreen danmu settings action and verify its panel opens and closes in Chromium and WebKit. Rebuilt both test packages and installed the APK (2026-12-30).
- [x] Center the speed, line, and fullscreen episode button text while preserving button placement; keep episode selection out of the inline mini-player. Verified Chromium/WebKit, rebuilt and verified APK/unsigned IPA, and installed the APK (2026-12-30).
- [x] Show saved custom route names in both player menus, center the inline speed options, and put episode selection immediately before the line picker. Tightened landscape button spacing and extended the timeline. Verified the local Android debug and unsigned iOS packages (2026-12-31).
- [x] Match the fullscreen play/pause and next-episode button sizes and tighten their spacing. Rebuilt the Android debug and unsigned iOS packages (2026-12-31).
- [x] Add left/right vertical video gestures for brightness and volume in portrait and landscape, while retaining center horizontal seeking and long-press speed. Verified in Chromium and WebKit and rebuilt local Android/iPad test packages (2026-12-31).
- [x] Package native brightness and media volume gestures for Android and iPad (2026-12-31). The user confirmed the Android gestures on their phone. GitHub Actions built and uploaded the unsigned iPad IPA, and the downloaded file passed SHA-256 verification.
- [x] Allow both left and right landscape orientations during Android fullscreen playback, with the native rotation animation retained (2026-12-31).
- [x] Recover mobile hot searches and playback after timeouts, stale media links and reconnects. Verified 168 focused tests, 38 Chromium/WebKit cases and local Android/iOS recovery packages (2026-12-31).
- [ ] Check hot search, prolonged playback, network switching, lock/unlock and retry position on the target devices with the recovery build. Device access needs explicit approval.
- [ ] After personal signing, verify the compact player and system brightness and media volume gestures on the iPad in portrait and landscape.

Keep this file at major-phase level. Record phase decisions and the next action in `docs/muflow/SESSION_STATE.md`.

- [x] Restore mobile playback after paused-media URL expiry without resetting the same episode, and show native-proxy receive speed below the buffering spinner. Verified all 538 Vitest tests, focused recovery/search tests, Android proxy unit tests, and Chromium/WebKit stale-URL recovery. Full mobile E2E: 282/310 passed, 20 skipped, 8 failed in existing control-centering, danmu boundary, and fullscreen-rotation cases. Rebuilt and verified the local Android APK. iOS native build awaits Xcode (2026-12-31).
