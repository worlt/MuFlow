# Android navigation performance investigation

Updated 2026-12-28

## Scope and device

- Investigate bottom navigation switching in the installed Android app on Xiaomi 22041216C, Android 15. The connected device has a 1080 ? 2460 display and reports an active render rate of 60 Hz. At that rate the frame interval is 16.67 ms. This is the measured system target, not a promise that every app frame stays within it.
- The installed debug package remains `app.muflow.mobile`, version 1.2.16 / code 16. The install was performed with `adb install -r`. First-install time remained 2026-12-24 11:55:15, preserving existing app data.
- Raw diagnostic scripts, traces, and run output are under ignored `.tmp/nav-perf/`. They are local scratch evidence and are not packaged or committed. The CUA/ADB device serial is not recorded here.

## Changes and verification

- Removed the 190 ms entering/exiting overlap for cached mobile tab pages. Previously the old and new full pages remained visible together during the transition. The existing visited-page cache and scroll restoration remain. This applies to phone navigation and tablet rail navigation.
- Android Liquid Glass continues to keep its painted gradients and rims while disabling backdrop sampling. Android Settings controls also use a crisp inset rim in place of their blurred exterior shadows. Apple mobile blur and browser fixture behavior stay unchanged.
- Restored page caching after a native-Android-only single-page rendering experiment produced repeatable 215?297 ms frame intervals when revisiting the channel page. That experiment was discarded. Permanently promoting hidden pages to GPU layers also performed worse and was discarded. Content-wide shadow removal was used only as an isolated diagnostic override and was not kept as a code change.
- The focused mobile Chromium and WebKit regression selection passed 12/12 after correcting the browser test argument forwarding and distinguishing Android Settings switch styling from the iOS dock-matching assertion. `npm.cmd run typecheck` passed. `npm.cmd run build:mobile` passed. Android assets synchronized at 276 files, `:app:assembleDebug` passed, and the debug APK installed in place.

## Measurements and confidence

- The historical pre-change gfxinfo run in `.tmp/nav-perf/baseline-gfxinfo.txt` reports 134 frames, 39.55% jank, and a 121 ms p90. It predates the current measurement harness and is not a same-condition baseline for the following runs.
- A same-process four-tab diagnostic harness was added at `.tmp/nav-perf/probe.mjs`. Diagnostic overrides and results use these matching names in the `.json` and `-gfx.txt` files: `current-single-page`, `restored-cache`, `retained-layers`, `no-shadows-animation`, `no-content-animation`, `no-shadows`, `android-crisp-material`, `offscreen-layers`, `content-visibility`, and `paint-containment`. The harness taps Home, Channel, Library, and Settings in sequence and records browser animation-frame gaps, long tasks, Android gfxinfo, and the thermal-service output.
- The variants did not establish a reliable before/after performance win. The values varied substantially between runs, and repeated diagnostics heated the device. The frame-rate app displayed no trustworthy constant per-tap score. Do not cite any isolated percentage from this harness as a controlled improvement.
- The exported WebView trace at `.tmp/nav-perf/current-trace.json` shows work concentrated in `GpuChannel::ExecuteDeferredRequest`, `CommandBufferService:PutChanged`, `RasterDecoderImpl::DoEndRasterCHROMIUM::Flush`, `SharedImageStub::OnCreateSharedImage`, and `ProxyMain::BeginMainFrame`. This supports GPU-command submission and raster synchronization as investigation targets. It does not prove a GPU hardware saturation, queue-full condition, or a specific CSS declaration as the sole cause.
- `dumpsys thermalservice` exposes stale cached CPU/GPU readings of 92.771 alongside current HAL CPU/GPU readings around 26.4 and `Thermal Status: 3`. The mismatch makes thermal state ambiguous. Treat that part of the run as low-confidence until reconciled. The target is back at Settings after the final run.

## Next investigation

1. Read `HANDOFF.md`, this report, and `docs/muflow/SESSION_STATE.md`. Check `git status` and preserve the already-present Liquid Glass and test edits.
2. Recheck active display mode and thermal readings after the phone has rested. Establish a repeatable cached-tab-only baseline with identical route order and logging around each individual tap. Repeat complete runs several times and compare route-specific medians and p90 frame gaps. Keep first-visit navigation separate.
3. Use short route-specific Chrome traces and inspect the before/after GPU/renderer thread events. Reduce one Android-only painted decoration at a time only when the trace and repeated timing both implicate it. Preserve active-lens animation, page content, tab cache, scroll state, the Liquid Glass palette/rims, iPad blur, and user settings. Add a focused browser regression assertion for every retained production adjustment.
4. Rebuild, run the focused Chromium/WebKit suite, reinstall in place, and repeat on the phone. If measured behavior still depends on GPU command/raster work and no safe material-preserving change produces a repeatable improvement, report the remaining device/platform limit without claiming the issue is solved.

Do not set a refresh-mode override, force thermal status, remove the glass design, globally suppress motion, drop cached page state, or claim zero dropped frames from a short run.

## Retained React tab identity and final validation, 2026-12-27

- The production fix now reuses a cached React page when its logical `pageMemoryKey` is unchanged. This closes the gap between retaining the DOM wrapper and retaining the actual page subtree. It preserves the existing page state, scroll restoration, accessibility attributes, and four-tab bound.
- Loading and error states do not enter the retained-tab cache. This prevents a startup spinner or recovery surface from being reused as a real tab page.
- The non-Liquid-Glass bottom dock no longer applies `opacity: 0.6` during `:active`. The normal dock stays visually stable during the touch-to-hash transition. A focused browser assertion covers this behavior.
- Focused Chromium and WebKit mobile checks passed 6/6. TypeScript passed. The mobile production bundle passed. Android asset synchronization verified 276 files. Android `:app:assembleDebug` passed and the debug APK was installed in place.
- Final controlled device sampling used three warmed cycles per route after a separate warm-up. Maximum frame gaps were Home 66.6, 66.7, and 83.4 ms, Channel 164.9, 183.2, and 230.7 ms, Library 33.3, 33.4, and 49.4 ms, and Settings 33.1, 82.3, and 82.4 ms. The full run reported 314 frames, 18.15 percent janky frames, 73 ms p90, and 4 missed vsync events. The sample varies between runs and does not prove zero dropped frames.
- Diagnostic variants that kept hidden pages visible, added offscreen content containment, or removed dock animation were discarded because their results were mixed or worse. The remaining evidence implicates Android WebView GPU command and raster synchronization around route activation. The next investigation should stay route-specific and avoid broad CSS or device tuning.

## Next action

- Correlate the remaining long GPU-command waits with the first visible Channel poster tiles, then test one narrow image/raster optimization without changing page-cache or glass behavior.

## Route-specific traces and runtime check, 2026-12-27

- Rechecked the device before profiling. The active mode remains 60 Hz. Thermal HAL readings were around 24–26 °C for CPU/GPU and around 24–25 °C for skin, with all reported cooling-device values at zero. `dumpsys thermalservice` still reports cached 92.8 °C CPU/GPU values and status 3 alongside the current cool HAL values. Treat the cached status as stale or internally inconsistent, not as a trustworthy live temperature.
- Captured warmed Home → Channel and Library → Channel WebView traces at `.tmp/nav-perf/route-trace-*.json`. The renderer click event reached 21.5 ms in one trace. GPU work included shared-image creation around 19–26 ms and a GPU command task around 49 ms. The traces also contain image decode and raster tasks. These events show work on both sides of the renderer/GPU boundary, but do not prove that image decode, the dock, or one CSS rule is the sole cause.
- The active Channel page had 496 descendant nodes and 30 complete poster images, with 9 images geometrically visible in the viewport. This confirms the warm route has content and decoded image resources available. It does not confirm that their GPU textures remain resident while the page is hidden.
- Ran a 12-sample interleaved comparison with the existing lens transition and a temporary `transition:none` override. Median p90 frame gaps were 27.4 ms and 27.6 ms respectively. Median maximum gaps were 230.4 ms and 183.4 ms, with 10 and 8 samples above 50 ms across each six-sample group. That variation is too large and inconsistent to justify disabling the lens in production.
- Compared ADB taps with assigning the same hash route through the WebView runtime. The 12 route samples had p90 gaps from 18.8 to 36.8 ms and maximum gaps from 88.7 to 250 ms. Both paths retained long frames. ADB injects a tap into the same live Android input and WebView event path, and the measurement runs inside the page's `requestAnimationFrame` loop. It does not suppress dropped frames. It cannot reproduce every subjective aspect of a finger tap, including touch feel and visual perception.
- Short V8 CPU profiles did not show one dominant app JavaScript function during these taps. Combined with the trace evidence, this keeps GPU image/raster work and the old WebView runtime as investigation leads, not confirmed causes.
- The device currently selects `com.google.android.webview` 131.0.6778.260 on Android 15 with an ARM Mali-G610 MC6 GPU. Google announced Chrome 159 for Android on December 17, 2026 with stability and performance improvements. The Android System WebView Google Play listing also shows December 17, 2026 as its last update and lists bug fixes and performance improvements. These are separate product listings, so the Chrome release does not establish which WebView package is available to this device. The installed WebView is still far behind the current Chrome stable major version, which makes checking for an official WebView update a useful controlled diagnostic. No system WebView update was installed because it would change the shared runtime for other apps. Re-test MuFlow after an authorized official update before drawing a device-only conclusion.
- These route-specific traces alone did not justify a production material change. The later synchronous-layout section records a separate route-update optimization and its limited results. The existing tab cache and opt-out press-opacity fix remain in place.

## Synchronous layout work reduction, 2026-12-27

- CPU-profile inspection mapped the repeated app sample to `Topbar`'s channel-indicator synchronization. Its `useLayoutEffect` called `sync()` during the route commit, alternating layout reads and indicator-style writes before paint. Repeated traces showed layout work on the route's input path.
- Updated `Topbar` to batch all geometry reads before the two style writes and let the `ResizeObserver` initial notification perform the first measurement after layout. The observer watches the category container and links, so changing active links and font-driven item-width changes still update the indicator. The mobile visual and route behavior are covered by `phone channel indicator measures before changing its styles`.
- The focused Chromium and WebKit regression set passed 8/8. TypeScript and the mobile build passed. Android Web assets synced at 276 files, `:app:assembleDebug` passed, and the debug app was installed with `adb install -r`. First-install time remained 2026-12-24 11:55:15.
- After the change, three repeated traces each measured Home → Channel click dispatch at 18.12–18.67 ms and maximum `Layout` at 5.24–5.50 ms. Library → Channel measured click dispatch at 19.02–20.18 ms and maximum `Layout` at 5.28–5.43 ms. Earlier single traces included 21.52 ms for Home → Channel and an 83.90 ms Library → Channel outlier with a 16.60 ms `Layout`. The before sample was too small to establish a precise gain, so these figures support a narrower synchronous-layout path but not a final performance claim.
- The separate warmed `requestAnimationFrame` comparison did not show a stable end-to-end frame improvement. Its p90 median was 25.1 ms for the preceding batched-read build versus 37.7 ms after the observer change for Home → Channel, and 26.8 versus 30.0 ms for Library → Channel. Maximum gaps remained about 115–271 ms. These samples are noisy and the long tails remain unresolved. GPU `GpuChannel::ExecuteDeferredRequest` events still reached 129–198 ms in the latest traces.
- A separate temporary Android CSS override disabling only the first visible Channel filter/card entrance animations also failed to produce a consistent route-wide result. No animation was disabled in production.
- Keep the layout change as a measured reduction in synchronous input-path layout work, while recording that full frame pacing did not improve reliably. The outstanding performance issue remains visible Channel long frames during route activation. The next app-only investigation should correlate those GPU waits with the first visible poster tiles and test one narrowly scoped image/raster hypothesis at a time.
## MuFlow-only filter and poster diagnosis, 2026-12-27

- Android System WebView remained at 131.0.6778.260. The existing app package and user data were preserved. The user explicitly declined a shared WebView update.
- Corrected the temporary on-device A/B harness so each warmed Home -> Channel and Library -> Channel sample uses the production BottomNav lens transition. An earlier probe named current incorrectly disabled the lens transition, so that output is excluded as a baseline. All corrected reports stay in ignored .tmp/nav-perf/poster-ab-*.json files.
- On the connected Xiaomi Android 15 device at 60 Hz, warmed production-style Home -> Channel trials still had 99–316 ms maximum rAF gaps. Library -> Channel trials had 232–330 ms maxima. Typical p90 gaps varied from 16.6 to 28 ms and did not track a stable treatment win.
- Hiding only the active Channel filter panel reduced Home -> Channel maxima to 32.9, 66.0, and 66.2 ms in one three-trial block, and Library -> Channel maxima to 66.1, 94.2, and 94.3 ms. That is a useful localization signal, but it is not a production-acceptable treatment because it removes visible controls. Results elsewhere varied, and the trial order/device noise prevents attributing every difference to filter drawing.
- Disabling filter-chip gradients, removing chip shadows, disabling the horizontally scrolling mask, applying paint containment to filter chips, or promoting the chip row to a compositor layer did not produce a consistent same-route improvement. Hiding poster images, removing image opacity transitions, and disabling Channel entrance animations also left long outliers. Do not retain those overrides.
- Keep all filter controls, chip appearance, card posters, entry motion, bottom-nav lens motion, and accessibility behavior unchanged. No production image or filter tweak has enough repeatable evidence to ship.
- A diagnostic no-Liquid-Glass run safely restored the original enabled preference and confirmed the dock item opacity reads as 1 in the observed pointer samples. The WebView did not report :active during its pointerdown capture, and one sample aborted on that check. Therefore this does not independently verify the full finger-press state. Existing Chromium/WebKit E2E already exercises a held dock item after Liquid Glass is disabled and asserts opacity stays at 1.
- The remaining next step is to capture a short filtered trace around Home -> Channel, categorizing GPU/raster events by exact channel-filter and sort-chip nodes. Consider a production change only if a repeated, visible-preserving experiment beats the run-to-run spread. Do not update the system WebView or modify device-wide display/thermal settings.

### Final short trace and regression checks, 2026-12-27

- Two new short traces, .tmp/nav-perf/route-trace----to---channel-tv-1798373539026.json and .tmp/nav-perf/route-trace---me-to---channel-tv-1798373543498.json, measured click dispatch of 18.95 ms and 18.67 ms. The trace contained GPU command intervals up to 112.9 ms on Library -> Channel. PaintImage node mapping reached 11 card image nodes and did not map the long command interval to the filter or sort controls. This trace does not identify a specific CSS owner, so it does not justify a production change.
- Focused Android Chromium and iOS WebKit browser checks passed 6/6: Liquid Glass toggle and held dock opacity, cached phone-tab identity, and channel-indicator layout behavior.
- npm.cmd run typecheck passed. git diff --check passed with only existing line-ending conversion warnings.
- No production source changed during this continuation. The filter, poster, image-transition, and entrance-animation trials remain diagnostic-only. The exact remaining limit is reproducible long-tail frame gaps without an isolated, repeatable app-level cause.

The expanded event window for the latest Library -> Channel trace shows the 112.9 ms GPU command interval beginning 86.5 ms after the click. It overlaps a sequence of RasterDecoderImpl::DoEndRasterCHROMIUM::Flush events, many 3–19 ms, and follows 46 ms of GPU command work at 40.4 ms. Home -> Channel instead shows repeated SharedImageStub::OnCreateSharedImage events, mostly around 3–14 ms, and repeated raster flushes. The different event mix argues against attributing every route's long frame to one visible card or chip. These are overlapping trace intervals, not additive costs and not proof that GPU hardware saturation is the root cause.

## UI-wide navigation follow-up, 2026-12-27

- Kept the installed Android System WebView and 60 Hz active display mode unchanged. A same-session warmed rAF sample interleaved Home -> Me, Home -> Settings, and Home -> Channel three times each. The sample is `.tmp/nav-perf/ui-switch-samples-1798380160006.json`.
- Maximum frame gaps were 66.1, 29.3, and 33.1 ms for Me; 82.3, 82.2, and 89.0 ms for Settings; and 264.1, 300.0, and 363.4 ms for Channel. The p90 values varied independently of the maxima. This confirms that UI switching can stutter beyond Channel, while Channel has a much larger and repeatable long tail. Me's first sample is an outlier, and the short sample does not establish a stable Settings regression.
- During the first 500 ms after click, the BottomNav lens exposed 9-12 sampled transforms on Me, 6-10 on Settings, and only 3-4 on Channel. That is consistent with Channel frame stalls interrupting the visible transition. It does not establish the lens as the cause. Earlier lens-off A/B remained inconclusive.
- Added same-harness Home -> Settings and Home -> Channel traces at `.tmp/nav-perf/marked-home-to-settings-1798380196807.json` and `.tmp/nav-perf/marked-home-to-channel-followup-1798380252857.json`. Within their marked navigation windows, both included long GPU command waits, up to 129.35 ms on Settings and 180.12 ms on Channel, plus raster flush activity. The renderer-main-thread trace showed a 21.18 ms longest RunTask on Settings, including a 5.58 ms UpdateLayoutTree, and a 31.15 ms longest RunTask on Channel, including a 23.78 ms click EventDispatch, a 22.63 ms route FunctionCall, and a 13.24 ms UpdateLayoutTree. Overlapping trace slices cannot be added as separate costs.
- Current HAL CPU/GPU temperatures were about 23.3 C and skin about 22.5 C. `dumpsys thermalservice` still reported cached 92.8 C CPU/GPU values and status 3. Treat the cached status as conflicting, not as a live thermal diagnosis.
- No production source, Android settings, app data, or installed package changed in this follow-up. No experimental CSS was retained. The evidence points to GPU/raster waits shared by page switching, with additional Channel main-thread/layout work. It does not identify one exact surface or CSS declaration.
- Next, repair the trace node correlation by recording the node description while each PaintImage trace event is being delivered, then compare the exact node class and event interval for Settings and Channel. Keep any resulting visual-preserving app change diagnostic until repeated rAF samples beat the observed run-to-run spread.
## Live trace-node mapping check, 2026-12-27

- Added an ignored diagnostic harness that requests `DOM.describeNode` as `PaintImage` trace events arrive, rather than resolving every node after the navigation. This reduces the stale-layout problem but adds CDP traffic during the trace, so timings from this harness are not comparable to the rAF baseline.
- In the marked 1.1-second Channel window, the harness captured 422 `PaintImage` events across 153 unique node IDs. Immediate descriptions resolved 137 IDs and failed 16. Resolved image paints included `img hero__img` and `img card__img`; the filter chip classes were not prominent in this window. The largest GPU command interval in this instrumented trace was 99.5 ms.
- In the Settings window, 53 `PaintImage` events referenced 29 node IDs. Only 2 IDs resolved and 27 failed. The largest GPU command interval in this instrumented trace was 75.8 ms. Settings provides too little valid node attribution for a surface-level conclusion.
- The node IDs are still not fully reliable for attribution. Do not conclude that posters cause the long frame, or that filters do not contribute. The mapped trace is `.tmp/nav-perf/marked-live-map--channel-tv-1798380379581.json` and `.tmp/nav-perf/marked-live-map--settings-1798380401921.json`.
- No production files changed. Node mapping provides limited context, but the longest Channel GPU wait has no PaintImage event and the raster Flush events carry no DOM owner. Settings has one overlapping `card__media` event. This keeps raster synchronization in scope without identifying a responsible surface. Keep experimental changes out of shipped code.
- In the same instrumented traces, the longest Channel GPU interval overlapped 16 raster Flush events but no PaintImage event. Settings' longest GPU interval overlapped 14 raster Flush events and one `card__media` PaintImage event. This supports raster synchronization as a correlated path while leaving the owning surface unproven.
## Cached Library route subscription fix, 2026-12-27

- Inspection found that `LibraryPage` subscribed to the global route with `useRoute()` while retained under the phone tab cache. Every unrelated tab change rerendered the hidden Library page, changed `LibraryResults`' key to the full route key, and tore down/restarted its `usePagedLibrary` effect, including cancellation work. Removed that subscription and keyed the results by the existing Library `pageMemoryKey`, passed from `AppContent`. Navigating between `/me` and `/me/history` still changes the key and updates the correct data.
- Added a regression assertion that captures the Library results DOM node and requires it to remain the same across Settings and Channel switches. Rebuilt the old implementation and confirmed the Chromium assertion fails. Restored the fix, rebuilt the mobile bundle, and confirmed the focused Chromium/WebKit set passes 6/6. A startup race in the existing cache test was fixed by waiting for the initial cached tab before tapping.
- `npm.cmd run typecheck`, `npm.cmd run build:mobile`, Android asset sync (276 verified files), and Android `:app:assembleDebug` passed. Installed with `adb install -r`. Package remains version 1.2.16 / code 16 and `firstInstallTime` remains 2026-12-24 11:55:15, confirming an in-place update with app data retained.
- Compared the preceding three-sample warmed block with two post-fix blocks of three, using the same interleaved route order and harness. Before maxima were Me 66.1/29.3/33.1 ms, Settings 82.3/82.2/89.0 ms, and Channel 264.1/300.0/363.4 ms. Post-fix maxima were Me 49.4/49.6/82.7 and 48.4/50.0/83.2 ms, Settings 80.8/65.8/115.6 and 82.6/67.8/115.5 ms, and Channel 166.7/313.2/316.7 and 231.1/264.8/263.9 ms. Channel's combined post-fix median maximum is 264.35 ms versus 300 ms in the small preceding block. Settings and Me maximums remain noisy. This is a promising Channel median shift, not enough to claim a stable frame-pacing fix.
- The rAF p90 values were mostly at or near the 16.67 ms display interval after the fix, while long maxima remain. No Android System WebView, display, Liquid Glass, page-cache, scroll-state, or phone-data changes were made for this fix. The broader GPU/raster waits remain unresolved.
- Latest post-fix sample: `.tmp/nav-perf/ui-switch-samples-1798382347365.json`. The earlier post-fix block is `.tmp/nav-perf/ui-switch-samples-1798381598959.json`. The preceding comparison is `.tmp/nav-perf/ui-switch-samples-1798380160006.json`.
## Hidden cached-page scroll work follow-up, 2026-12-28

- Source review found that every retained `PageScroll` continued observing its viewport and content after its `.mobile-tab-page` became hidden. `sync()`, scroll events, and route-leave callbacks could measure a hidden page, update app-wide topbar state, or overwrite that page's saved scroll position with zero.
- `src/renderer/App.tsx` now checks the nearest cached tab wrapper before layout reads, shared scroll-state updates, or route-leave saves. Active page scroll and restoration behavior remain unchanged. Three focused E2E regressions cover hidden scroll events, zero hidden `scrollHeight` reads, and a Home return position after unrelated tab switches and clearing the cached pages.
- The new regressions were first run against the pre-rebuild `dist-mobile/` bundle. The hidden-layout-read and restored-position tests failed there. After rebuilding the production bundle, the focused Chromium and WebKit run passed all 6 cases. The broader navigation selection passed 12/12 across both engines.
- `npm.cmd run typecheck` and `npm.cmd run build:mobile` passed. Android sync verified 276 assets, `:app:assembleDebug` passed, and `adb install -r` succeeded. Package `app.muflow.mobile` remained version 1.2.16 / code 16 with `firstInstallTime` still 2026-12-24 11:55:15. Android System WebView stayed at 131.0.6778.260 and active display rate at 60 Hz.
- Repeated the same interleaved Home -> Me, Home -> Settings, and Home -> Channel sampler for three warmed cycles on the installed build. In the immediately preceding old-build block, maximum-gap medians were 66.1, 131.8, and 164.8 ms. On the new build they were 66.0, 99.0, and 247.7 ms. The old-build Channel trials ranged 135.7-333.3 ms and new-build trials ranged 181.4-248.1 ms. With only three trials and variable tails, this does not establish an end-to-end frame-pacing gain. Channel still has long frames, so the original stutter is not resolved.
- Route artifacts are `.tmp/nav-perf/ui-switch-samples-1798431736664.json` for the old installed build and `.tmp/nav-perf/ui-switch-samples-1798432075467.json` for the updated build. These files are ignored local diagnostics. The old bundle's two focused failing tests provide the direct regression evidence. Do not present the small rAF comparison as a stable win.
- Additional filter-window experiments using `display:none` or `visibility:hidden` for offscreen filter chips did not produce repeatable improvements and were reverted. All channel filter controls, chip appearance, posters, and switch animation remain intact. Earlier mask and paint tests also remain inconclusive.
- `git diff --check` passed with existing line-ending warnings. No user data was cleared. No system display or thermal setting was changed.

### Next investigation

- Keep the hidden cached-page guard and its regressions. Continue profiling the remaining Channel activation path and identify a visible-preserving renderer or GPU cost that can be isolated from the run-to-run spread. Avoid further filter/window changes without stronger evidence. Do not claim navigation is smooth while the 181-248 ms sampled channel tail remains.
- One additional marked Home -> Channel trace on the updated APK, `.tmp/nav-perf/marked-home-to-channel-followup-1798432259479.json`, still shows GPU-thread `GpuChannel::ExecuteDeferredRequest` waits of 186.8 ms and 73.3 ms. Renderer-main `RunTask` samples reached 22.6 and 21.3 ms in the marked window. These intervals overlap with raster tasks and the CDP trace harness, so they keep the GPU/raster path in scope without identifying a specific DOM owner or proving a hardware bottleneck.

## Channel layer ownership follow-up, 2026-12-28

- Used the DevTools `LayerTree` protocol after Home -> Channel to resolve visible content layers against their DOM owners. The three phone `.filters__chips` rows each receive a clipped accelerated-scroll layer around 931 px wide and a second content layer 4,000, 7,560, and 10,319 px wide respectively. The page scroll viewport also reports a content layer around 1,081 x 7,744 px. Layer sizes describe compositor surfaces, not a guarantee that all pixels were rasterized at once.
- Applying `contain:paint` to filter-chip rows retained the same large content widths. An in-page windowed-chip diagnostic that mounted only controls near the visible horizontal range reduced the row content layer to about 988 px and reduced the layer count from 26 to 16. However, three interleaved route samples showed no frame-gap benefit. Home -> Channel maximum gaps were 82.6, 99.3, 99.2 ms with the existing DOM and 99.1, 66.2, 115.8 ms with the diagnostic windowing. Median maxima were 99.2 vs 99.1 ms, while the windowed p90 values were worse. This implementation also temporarily changes chip layout/scroll mechanics. It was reverted and is not a production candidate on this evidence.
- A separate marked trace on the installed build shows `GpuChannel::ExecuteDeferredRequest` intervals up to 186.8 ms and 73.3 ms after activation. Renderer main-thread tasks reached 22.6 and 21.3 ms, with a 10.9 ms `UpdateLayoutTree` in the initial route task. The long GPU interval overlaps raster flush events and has no matching large image decode. This still does not assign the wait to a specific row or poster.
- The layer map and trace support a compositor/raster investigation, not an established CSS fix. Keep filter contents, scroll controls, and material unchanged while seeking a less intrusive experiment with repeated rAF benefit. No windowing or layer treatment was left in production.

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

## Android Liquid Glass toggle and incoming tabs, 2026-12-28

The switch previously waited for the local backup and preference writes. Enabling the material also started color transitions on unrelated controls. `LiquidGlassSwitch` now updates the checked state immediately, with rollback on a failed save. `LiquidGlassDefs` applies the saved Android activation after the running thumb slide finishes or is canceled. It skips waiting when there is no slide or reduced motion is requested. A temporary root attribute suppresses unrelated color transitions for the palette paint. Normal button and dock interactions resume after that paint.

The Android phone Settings background and panel reflections now animate their opacity over 180 ms. Their gradients are static. Labels, tap targets and scroll positions stay in place. The dock retains its 78% tint and moving lens. The active tab comes from the existing router state so hidden Settings content cannot restyle another page.

| Trial | Decision |
| --- | --- |
| Removing shadows, gradients, icons or motion in isolation | Results varied between runs. Avoid global style changes. The combined lighter Settings gradients and dock shadows reduced the median maximum activation gap from 116 to 66.2 ms over four trials in `lastprobe.json`. |
| Waiting for the thumb alone | The first 180 ms improved in `holdtest.json`, but the whole screen still changed abruptly. Retain the separation and fade the lighting separately. |
| Full-screen View Transition snapshots | Rejected. The four diagnostic off trials in `styles.json` showed a median maximum gap of 201.4 ms and a worst gap of 332 ms. |
| Incoming tab translation | Rejected. Moving the viewport 5 px caused three consecutive first-swipe failures in the Android filter test. A temporary opacity-only variant passed the same test three times. |
| Incoming tab opacity | Channel and Settings fade from 0.78 to 1 over 180 ms with no change in touch coordinates. Only one tab is visible. Do not animate the bottom dock or add another entrance to Home or Library. Respect reduced motion. |

### Installed build verification

The same 60 Hz phone had four visited tabs and the Settings switch on screen. The local `.tmp/glass-perf/toggle.mjs` harness dispatched WebView touch events with a 58 ms press. Each block contained eight off/on pairs. It recorded the checked attribute mutation after click, animation-frame timestamps for the next 540 ms, and per-toggle Android `gfxinfo` counters. The checked attribute reports software state. The display can present the change later. The second final block followed the tab navigation run.

| Metric | Original | Final A | Final B |
| --- | ---: | ---: | ---: |
| Median click to checked state on activation, ms | 116.4 | 0.7 | 3.0 |
| Median click to applying the glass palette, ms | 116.4 | 156.4 | 160.2 |
| Median maximum frame gap on activation, ms | 131.2 | 49.3 | 57.7 |
| Median maximum frame gap when disabling, ms | 63.4 | 28.7 | 28.8 |
| Android activation janky frames / rendered frames | 53/106 | 28/155 | 41/148 |

The new sequence deliberately applies glass later so the thumb can finish its movement. A separate touch probe sampled the opacity of both lighting layers and the row label. The layers faded together in both directions and the label stayed at 1. The timed blocks still contain individual gaps up to 82.2 ms on activation and 116.6 ms on deactivation. The additional computed-style probe had larger intervals and is excluded from the timing comparison.

Four warmed loops through Home, Channel, Library and Settings on the installed APK had median maximum gaps of 157.7, 115.4, 57.9 and 61.0 ms respectively. Home and Channel still peaked at 266.7 and 208.4 ms. These short samples do not establish a general navigation speedup. Further work should isolate first-visible raster costs on those two pages. Local raw data lives under ignored `.tmp/glass-perf/` in `before.json`, `final.json`, `finalRepeat.json` and `finalNav.json`.

## Android button and transition acceptance, 2026-12-28

The 1.2.16 / 16 debug APK with SHA-256 prefix `4B361CFA9795` was installed in place. The device reported 60 Hz, WebView 131.0.6778.260, a 393 × 895 CSS px portrait viewport and normal motion. Liquid Glass was on. The Android dock still had a 78% tint with no backdrop sampling. The cached thermal status stayed at 3 while current HAL readings were 21.8 °C before inspection and 32.1 °C at the end. No override was used.

The first traversal and a cached traversal were instrumented separately from the timing run. In 157 WebView frame callbacks across eight switches, exactly one tab was visible. Hidden tabs were inert and had no layout boxes at rest. Channel and Settings emitted the expected 180 ms opacity animation, starting at 0.78. Home and Library had no additional full-page fade. The 210 ms dock transform finished centered on all eight destinations. These are declared animation durations and sampled layout states. Some switches exposed as few as three distinct lens positions to the sampler. Native presentation can differ. A horizontal filter swipe moved 232 CSS px, and a Home ranking scroll offset of 921.8 CSS px survived a Channel round trip.

Timing used the existing `.tmp/glass-perf/nav.mjs` algorithm with a temporary ADB port, no style overrides, no recording and no synthetic data. Starting on Settings with all tabs cached, the harness used 58 ms WebView presses and counted rAF gaps ending within 510 ms after click. It checked the destination and single visible tab after each press. Each row gives the four maxima in order. The p90 column is the median of the four per-switch p90 values using the original harness index. All values are in ms.

| Destination | Previous median max | Current four maxima | Current median max | Current median p90 |
| --- | ---: | --- | ---: | ---: |
| Home | 157.7 | 165.3, 162.5, 106.7, 116.6 | 139.6 | 78.4 |
| Channel | 115.4 | 111.4, 82.6, 49.4, 113.5 | 97.0 | 32.8 |
| Library | 57.9 | 98.8, 30.1, 33.1, 65.8 | 49.5 | 21.7 |
| Settings | 61.0 | 69.0, 33.0, 43.9, 82.4 | 56.5 | 33.0 |

The preceding block is `.tmp/glass-perf/finalNav.json`. Current files are `.tmp/accept-1228/{first,warm,nav4}.json`. The historical comparison lacks interleaved builds and identical catalogue imagery. Long gaps remain on every tab, especially Home and Channel. No performance fix is inferred. The separate review video uses empty in-memory user data and repeats frames for 60 fps playback. Use the rAF data for timing and investigate first-visible raster work next.

## Retained browse surface candidate follow-up, 2026-12-28

The candidate kept one hidden Home or Channel page laid out offscreen during direct Android phone browse-tab switches. It was measured against the preceding installed package with the same native ADB tap harness, warmed route order and 60 Hz display state.

| Block | Home before | Home candidate | Channel before | Channel candidate |
| --- | ---: | ---: | ---: | ---: |
| Home and Channel taps | 99.0 ms | 38.4 ms | 41.2 ms | 58.1 ms |
| Paired route block | 132.2 ms | 115.2 ms | 97.4 ms | 126.8 ms |
| Full route block | 165.6 ms | 166.6 ms | 114.9 ms | 132.1 ms |

Values are median maximum requestAnimationFrame gaps from the recorded route switches. The candidate's mixed results did not beat the preceding package outside the observed run spread. It also retained a larger rendered surface during navigation. The candidate was reverted from `src/renderer/App.tsx` and `src/renderer/styles/mobile.css`. The runtime experiment and raw logs remain in ignored `.tmp/revisit/` files.

## Final Android build and performance check, 2026-12-28

- The final build keeps cached React page identity, hidden-page scroll guards, scroll restoration, channel-indicator read batching and existing Liquid Glass styling. Hidden pages are inert and return to `display: none`, with no offscreen retained browse surface.
- `npm.cmd run typecheck` passed. `npm.cmd run build:mobile` passed. The focused navigation selection passed 14 checks across Chromium and WebKit. Android sync verified 276 Web assets. Offline `:app:assembleDebug`, APK v2 verification and packaged-entry verification passed for 277 Web entries.
- The final debug APK was installed in place with `adb install -r`. The device stayed at 60 Hz on Android System WebView 131.0.6778.260. Liquid Glass remained enabled. The Android dock remained at 78 percent tint with backdrop sampling disabled.
- `.tmp/revisit/finalNav.json` contains three full-route warmed cycles. The median maximum gaps were 133.3 ms on Home, 29.0 ms on Channel, 49.4 ms on Library and 49.6 ms on Settings. `.tmp/revisit/finalPair.json` contains three Home and Channel cycles. The medians were 164.9 ms on Home and 33.4 ms on Channel. Home reached 181.4 ms in the pair run. The remaining Home long tail means the requested stutter is unresolved.
- No new material, layer, WebView, display or thermal change is justified by this evidence. The next useful step is a narrow trace of Home's first-visible raster or GPU work after the device rests.

## Home first-visible raster follow-up, 2026-12-28

- Rechecked the authorized Android phone after rest. The active render rate remained 60 Hz. Current HAL CPU and GPU readings were about 24 C. The cached thermal entries remained stale at the older high values, so the thermal status remains ambiguous.
- Ran four warmed Channel to Home samples with native ADB taps and no trace recording. The rAF maximum gaps were 103.4, 132.1, 132.3 and 132.1 ms. Each gfxinfo sample had two janky frames. Slow bitmap uploads stayed at zero. The slowest frame stages varied between GPU completion and long UI or draw intervals. Evidence is in `.tmp/nav-perf/home-switch-gfx-1798447760690.json`.
- Captured three matching Channel to Home WebView traces after the same warm-up. The rAF maximum gaps were 116.1, 99.2 and 132.1 ms. Long GPU command spans reached about 74, 139 and 169 ms. The traces contained 67 `PaintImage` records per route window, including Home images below the first viewport. This supports an Android WebView raster and command-queue investigation. It does not identify one image, selector or layer as the cause. Evidence is in `.tmp/nav-perf/home-trace-loop-1798447842256.json`, `.tmp/nav-perf/home-trace-loop-1798447845234.json` and `.tmp/nav-perf/home-trace-loop-1798447848190.json`.
- Tested a runtime-only Home section `content-visibility` candidate with four interleaved repeats. Current maximum gaps were 99.0, 115.7, 80.4 and 99.5 ms. The candidate reached 115.8, 198.6, 98.9 and 82.7 ms and produced 13 janky frames across the four gfxinfo samples versus 9 for current. The candidate was removed and is not production code.
- Tested runtime-only Home hero slide `content-visibility` and removal of the hero track `will-change`. Neither candidate produced a visible-preserving repeatable gain. The hero candidate had maximum gaps of 99.0, 99.4, 99.1 and 148.5 ms. The no-layer candidate had 115.6, 115.5, 99.1 and 99.0 ms. Both overrides were removed after each run. Results are in the two `home-content-ab-*.json` files with the latest timestamps.
- No source file, APK, WebView version, display mode or app data changed during this continuation. No new production adjustment is justified. The Android navigation issue remains unresolved on this device and no zero-drop-frame claim is warranted.

### Next action

Keep the current production source and installed APK. Do not add another material, layer or content-visibility change from these samples. A future diagnostic should use an authorized official Android System WebView update or a new trace method that can attribute the GPU command wait to a compositor surface. The shared WebView update remains outside this work because the user declined it.

## SurfaceFlinger producer attribution follow-up, 2026-12-28

- Added a local Perfetto capture using `android.surfaceflinger.frame`, `android.surfaceflinger.frametimeline`, Android graphics and WebView atrace categories, and scheduler events. The capture was paired with the in-page rAF sampler and native ADB taps. It resolved the MuFlow main layer as `app.muflow.mobile/app.panda.mobile.MainActivity#84693` and recorded its `QUEUE`, `LATCH`, and `PRESENT_FENCE` events.
- Collected eight warmed interleaved samples on the installed 1.2.16 / 16 APK. Four were Channel to Home and four were Home to Channel. The phone remained at 60 Hz with WebView 131.0.6778.260. The device was not building or running browser tests during the captures.

| Destination | Page maximum rAF gaps | Main-surface maximum `QUEUE` gaps |
| --- | --- | --- |
| Home | 165.1, 198.5, 160.1, 198.4 ms. Median 181.8 ms | 84.8, 111.2, 59.7, 116.2 ms. Median 98.0 ms |
| Channel | 115.6, 115.6, 100.0, 99.3 ms. Median 107.8 ms | 27.4, 23.3, 150.9, 24.7 ms. Median 26.0 ms |

- The two Home samples with the largest page gaps also contained long main-surface queue intervals. The Channel group usually kept the main surface queue below 30 ms, while one Channel sample reached 150.9 ms. This associates part of the Home tail with the Android WebView producer and surface queue path, while the Channel outlier prevents a route-wide conclusion.
- The same traces include `WebViewFunctor::drawGl`, app `Choreographer` gaps, SurfaceFlinger `PrevFrameMissed` markers and GPU counter activity. Some GPU counter values were inconsistent across traces, so they are supporting context only. The surface queue intervals are the primary comparison in this follow-up.
- This method narrows the problem to WebView and Android surface production for some long frames. It does not identify a particular image, CSS selector, compositor layer inside WebView or material rule. No production candidate is justified by the eight samples, and the existing cache, scroll behavior, Liquid Glass appearance and shared WebView remain unchanged.
- Evidence is under ignored `.tmp/nav-perf/perfetto-nav-*.pftrace`, `.tmp/nav-perf/perfetto-surface-analysis.json` and the two Perfetto summary files. Temporary device traces, files and the ADB forward were removed. The app was returned to Home. No APK, app data, WebView version, display mode or thermal setting changed.

### Next action

Keep the current production source and APK. Do not repeat the rejected Home CSS candidates or add another material and layer change. The remaining useful diagnostic is a lower-overhead trace that links a producer queue stall to a specific WebView compositor surface or a user-authorized official WebView update followed by the same-condition sample. Do not claim smooth or dropped-frame-free navigation.

## Matching WebView raster work to Android buffers, 2026-12-28

The earlier SurfaceFlinger comparison measured gaps between queued buffers. A page can sit idle before a tap, and a switch can stall before the first buffer reaches the queue. For this comparison the origin is a capture-phase click mark on the dock. Only MuFlow main-surface buffers dequeued after that mark are counted. Match `DEQUEUE`, `QUEUE` and `PRESENT_FENCE` by layer, frame number and buffer ID. These events and the WebView trace use device monotonic time (clock 3 for the buffer events). First presentation measures a new app buffer. Its pixels may still belong to the previous page.

The local probe now collects just `android.surfaceflinger.frame` for 2.1 seconds, omitting system scheduling, atrace and GPU counters. Eight Perfetto files total 64,115 bytes. In WebView, collect `cc`, `gpu` and `blink.user_timing`. Retain transient content layer IDs from layer tree changes and resolve the corresponding node classes **after** the trace. Reading only the final layer tree missed the animated caption in the pilot. No screenshots, image URLs or title strings are needed for this mapping.

The renderer's `RasterTask` identifies a tile's layer. Find the enclosed `RasterImplementation::RasterCHROMIUM` on the same process and thread, join its ID to the decoder's `raster_id`, then count only the `Flush` inside that begin/end pair. The analysis rejects unmatched or ambiguous IDs. Never sum nested command durations. The four warmed Channel → Home traces on APK `13D584DD23F3` gave the following times in ms.

| Trial | Click to first queue | First dequeue to queue | Caption flush within that interval | Later and initial shade layer flushes combined | Hero image track flushes combined |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 125.0 | 78.7 | 23.1 | 68.2 | 0.3 |
| 2 | 364.9 | 219.9 | 43.8 | 55.8 | 0.9 |
| 3 | 145.9 | 100.6 | 26.9 | 65.6 | 0.3 |
| 4 | 175.2 | 136.6 | 26.9 | 45.4 | 0.4 |

All four caption flushes fell within the first buffer's production interval. The layer identified by `.m-hero__shade` can contain other content once the caption animation ends. A layer label alone cannot identify the paint operation or explain all the elapsed time. In the four reverse switches the dock item layers accumulated 52.1–73.9 ms in flushes. The four Home and four Channel traces resolved every sampled flush. Local evidence is in `.tmp/nav-perf/linked-1798450079259-*`, with `linked2.mjs` and `linked_stats.py`.

### Candidate screening

- Discarded the first override series (`1798450146905`). The compiled layer selectors outranked the injected text shadow. The computed style still showed a 30 px blur. Decoder and renderer IDs also disagreed in that series. Subsequent comparisons checked the effective shadow and used timing independently of raster IDs.
- Changed only the far caption shadow in a runtime trial, retaining the 2 px contact shadow. Compared the original 6 px offset and 30 px blur, a grouped drop shadow, and a 3 px offset and 8 px blur. Six interleaved warmed visits per variant used only a click mark and frame events (`linked-1798450229550-*`). Median click to first queue was 229.3, 168.8 and 174.0 ms, respectively. Median first presentation was 250.5, 194.3 and 205.4 ms. The grouped filter had two first presentations above 360 ms. The smaller blur had one at 345.4 ms. Neither eliminated long frames.
- With tracing off, compare native ADB taps in the same process after a separate warm-up. Take rAF timestamp differences for callbacks observed from click through 510 ms. Reset MuFlow's `gfxinfo` counters before each tap and read the native statistics after 705 ms. Require one active page, no hidden layout boxes, inert cached pages and the expected destination. Report medians of per-switch maxima and Android p90 values separately. Raw samples, temperature and refresh checks are under ignored `.tmp/nav-perf/ab-*.json`. Use `fast.mjs` and `group_stats.py` for this series.
- A four-way comparison (`ab-1798450357132.json`, six pairs per condition) measured median Channel → Home maxima of 98.6 ms for current, 82.4 ms for the smaller caption shadow, 99.1 ms for immediate dock text color changes, and 74.1 ms for both. In separate four-route cycles (`ab-1798450455828.json`), both changes together raised the Library median from 59.9 to 66.0 ms. Keep the existing dock color transition, lens and tint.

### Caption shadow only

On the original APK, used six warmed cycles per condition in the order Settings → Home → Channel → Home, starting at Home. The order of the two variants alternated across pairs. Each visit used the normal dock. The resulting `ab-1798450532879.json` includes the following medians in ms.

| Destination from source | Max rAF gap, original / smaller | Android p90, original / smaller | Janky frames, original / smaller |
| --- | ---: | ---: | ---: |
| Home from Channel | 107.4 / 65.8 | 117 / 83 | 12 of 74 / 12 of 94 |
| Home from Settings | 123.8 / 98.9 | 139.5 / 105 | 17 of 81 / 9 of 76 |
| Channel from Home | 33.4 / 49.6 | 52.5 / 81 | 10 of 102 / 13 of 91 |
| Settings from Home | 49.5 / 49.6 | 75 / 69 | 15 of 88 / 14 of 88 |

All six Channel → Home maxima with the smaller blur were between 49.5 and 66.4 ms. The original samples ranged from 99.0 to 132.2 ms. The reverse direction regressed in this block, so it also needs a check on the packaged build.

### Installed package and reverse comparison

The final Android debug APK has SHA-256 `DA84497A64E06DF0D09D0F422E1766A744E24B8B07EC06D5641CD446AC92C1AC`. Verified the old package hash, installed with `adb install -r`, and checked the full new hash on the phone. Version 1.2.16 / 16 and first-install time were unchanged. The Android 15 phone retained WebView 131.0.6778.260, 60 Hz and a 393 × 895 CSS px viewport. Cached thermal status remained 3, with inconsistent cached temperatures. No override was used.

Ran the same six cycles per condition on this package with the original 30 px shadow temporarily restored in alternating blocks. Verified the computed shadow and unchanged dock transition in each measured cycle. The initial cold-launch guard was adjusted to recognize Home with an empty hash. The first reverse trial failed its style guard before recording an old-style measurement. Excluded its warm-up file. The corrected temporary override used higher priority and was removed after sampling. See `.tmp/nav-perf/reverse.mjs` and `ab-1798450857707.json`.

| Destination from source | Median maximum rAF gap, old / installed (ms) | Median Android p90, old / installed (ms) | Janky frames, old / installed |
| --- | ---: | ---: | ---: |
| Home from Channel | 99.0 / 66.0 | 117 / 89 | 14 of 79 / 10 of 89 |
| Home from Settings | 132.7 / 82.5 | 139.5 / 93 | 12 of 75 / 9 of 85 |
| Channel from Home | 37.2 / 66.3 | 67 / 71 | 12 of 103 / 9 of 99 |
| Settings from Home | 33.9 / 49.5 | 65 / 69 | 12 of 91 / 12 of 89 |

The improvement on returning Home repeated from both sources. Leaving Home for Channel had larger rAF gaps in both of these short blocks. The native jank counts moved in opposite directions across the two blocks. The effect on Channel therefore needs a separate investigation.

Eight further mapped traces on the installed build (`linked-1798450935203-*`) matched all sampled flushes. Caption flushes in the first buffer interval took 1.1, 1.1, 1.7 and 1.2 ms. The shade layer accumulated 11.1–17.7 ms, down from 45.4–68.2 ms in the first block. This supports keeping the narrow caption change. Instrumented first queue times still reached 302.7 ms, showing substantial costs elsewhere. The largest accumulated flush times on the new build belonged to dock item or dock background layers in all eight traces. Timing individual layers is diagnostic, and the before and after traces were collected in separate processes. Use the interleaved blocks to judge the page-level effect.

### Checks and visual comparison

- In `src/renderer/styles/mobile.css` the smaller shadow applies only to the Android phone carousel caption. The contact shadow, text color, carousel animation, dock lens, rim, 78% tint and existing scroll behavior are preserved. The existing hidden-carousel test exposed a missing explicit pause on cached Android Home. Its timer now reports paused while hidden and running on return.
- With the old bundle the Chromium shadow assertion in `e2e/mobile.spec.ts` failed as expected. The first rebuild exposed the timer failure. After fixing the hidden timer, typecheck, mobile production build and 25 focused Chromium/WebKit checks passed. The Android-only swipe check ran in Chromium and was skipped on WebKit. Sync verified 276 assets. JDK 21 offline debug assembly, v2 signature verification and 277 packaged Web entries passed.
- Fixture screenshots on Chromium at 2.75 device scale used an identical test image and a two-line title. At widths of 320 and 393 CSS px, caption bounds were identical before and after. The average absolute channel change for the hero was 0.865 and 0.669 on a 0–255 scale, respectively. The two dock crops were pixel-identical. The far shadow is tighter. See `.tmp/nav-perf/MuFlow-caption.png` for the visual comparison.

### Four-tab check and remaining work

A second reverse comparison on the new package (`ab-1798450976003.json`) used Home → Channel → Library → Settings → Home. Six warmed cycles per condition used 60 Hz, current HAL readings of 24.4–28.0 °C, native taps and no tracing. The original column temporarily restores the old caption shadow in this process. The installed column uses the final CSS. Timing values are medians of six per-switch measurements in ms.

| Destination | Max rAF gap, original / installed | Android p90, original / installed | Janky frames, original / installed |
| --- | ---: | ---: | ---: |
| Channel | 49.5 / 66.1 | 60.5 / 81 | 17 of 98 / 10 of 88 |
| Library | 66.0 / 66.4 | 79 / 91 | 20 of 87 / 18 of 87 |
| Settings | 64.5 / 49.0 | 69 / 75 | 14 of 89 / 12 of 89 |
| Home | 149.3 / 99.5 | 150 / 117 | 13 of 76 / 18 of 88 |

The Home maximum still reached 166.7 ms. The shorter caption raster duration and repeated reduction in median Home return gaps justify retaining the localized change. The Channel direction remains a regression in the median maximum gap. The full circuit also shows a higher Home jank fraction despite the lower median maximum gap. ADB and frame counters do not establish how a finger swipe or tap feels. Navigation remains unresolved.

The phone returned to Home with Liquid Glass enabled, the tint at 78%, no backdrop sampling, the lens centered, the timer running and one visible page. There were no remaining test overrides, MuFlow forwards or temporary capture files on the phone. No shared runtime, display, thermal or data settings changed.

Next isolate the dock label and background flushes on Home → Channel. Check which overlap the first dequeue-to-queue interval and which occur later. Use both directions and the full circuit as controls, including the time to the first presented buffer and Android jank. Do not infer a cause from summed flush time alone or repeat the immediate color switch, the rejected lens-off trial or offscreen page retention.

## Android dock gradients and first presentation, 2026-12-28

### Separating production from animation

Reprocessed both matched groups with `.tmp/nav-perf/windows_dock.py 1798450079259 1798450935203`. In each of the 16 warmed switches the first buffer dequeued after the click was also the first of those buffers presented. The join uses the full surface name, frame number and buffer ID. The table shows the four Home → Channel samples on `DA84497A64E0` in milliseconds. Split each decoder flush by its overlap with the first dequeue-to-queue interval, then with queue-to-presentation and the remaining tail. The item layer can include icons and text from several buttons.

| First frame number | Dequeue / queue / present after click | Background during production | Items during production | Items between queue and present | Items after present |
| --- | --- | ---: | ---: | ---: | ---: |
| 1134 | 36.5 / 87.6 / 104.8 | 8.1 | 2.7 | 3.9 | 23.2 |
| 1165 | 39.7 / 92.6 / 121.9 | 23.3 | 7.5 | 10.2 | 20.2 |
| 1194 | 112.1 / 134.1 / 170.1 | 0 | 0 | 0 | 55.8 |
| 1218 | 45.1 / 112.7 / 178.4 | 37.9 | 5.0 | 26.2 | 27.2 |

Frame 1194 was followed by 1195 at 186 ms and 1196 at 340 ms. The first filter-row flush began at 187.2 ms. The background took 24.2 ms after the first presentation. The first new buffer can still precede drawing the destination. Counting all item work against the first frame would overstate the cost.

### Isolating the extra paint

- The first diagnostic group `1798451308835` had a renderer/decoder ID mismatch after the first sample. The mismatch persisted in `1798451388207`. Excluded both groups from flush comparisons. The lightweight runs below count WebView layer paint events directly, without joining raster IDs. Keeping the layer observer attached over warm-up avoids resetting paint counters on every sample.
- During a separate attempt to enable detailed invalidation and timeline categories the app process exited with a native SIGTRAP. Android reported a native crash with WebView library frames. The probe timed out before producing a measurement. Relaunched the same APK without clearing data. Avoid those categories on this device. A later ADB forward interruption invalidated `ab-1798451809980.json`. The next probe removed its temporary state and started over.
- With the controls unchanged, each warmed Home ↔ Channel tap repainted the 1243 × 387 px dock once and the lens twice. Scoping the index through CSS, splitting item layers, changing positioning or clipping, isolating the inset rim and declaring the shadow directly did not eliminate the background paint. See `1798451371391`, `1798451431931`, `1798451600879` and `1798451657107`. No such change was retained.
- In `1798451707835`, declared the same gradient stops directly on the dock, the lens, then both. Per-switch dock/lens paint counts were 1/2 with the original, 0/2 with the dock alone, 1/0 with the lens alone and 0/0 with both. Returning to the original restored 1/2. Checked identical computed background images, tint, backdrop and motion. This isolates a repeatable redraw in WebView 131 when the gradients use CSS variables. Settings changes the actual shadow values and still needs a repaint.

### Native tap comparisons before packaging

Used the authorized phone at 60 Hz, Liquid Glass on, portrait 393 × 895 CSS px. Current HAL values were about 24–25 °C. Thermal service still reported a conflicting cached status of 3. Used native taps after a separate warm-up, reversed condition order within alternating pairs and measured six cycles per condition. The only change between conditions was the gradient declaration. The maximum gap is the median of the maximum rAF timestamp intervals per switch over 510 ms. The Android column is the median of the per-switch gfxinfo 90th percentiles. Janky frames are totals. No CDP tracing or layer observer was active during these blocks.

The dock-only trial `1798451745268` moved Channel from 57.9 to 47.1 ms but Android p90 went from 65 to 83 ms and Home jank increased from 14/93 to 21/94. The following trials used both gradients, with identical styling and motion. See `ab-1798451981259.json` and `ab-1798452026944.json`.

| Route | Max gap old / candidate (ms) | Android p90 old / candidate (ms) | Janky frames old / candidate |
| --- | ---: | ---: | --- |
| Home → Channel, paired | 49.8 / 32.9 | 81 / 59 | 15 of 86 / 11 of 109 |
| Channel → Home, paired | 66.1 / 66.0 | 83 / 85 | 12 of 90 / 16 of 97 |
| Home → Channel, circuit | 57.8 / 29.9 | 75 / 63 | 10 of 90 / 17 of 106 |
| Channel → Library | 66.0 / 30.2 | 85 / 45 | 20 of 84 / 20 of 105 |
| Library → Settings | 47.8 / 57.9 | 73 / 73 | 12 of 90 / 13 of 88 |
| Settings → Home | 115.5 / 115.5 | 113 / 127 | 13 of 86 / 21 of 83 |

Channel had a repeatable reduction in median maximum gap and p90. All six circuit Library maxima fell from 65.9–82.3 ms to 22.8–37.2 ms. The native jank counts and Settings results were mixed. No conclusion about complete navigation smoothness follows.

Captured only SurfaceFlinger frame events and user timing marks in separate blocks. All 32 measured first queued buffers matched their first presentation. In four pairs per condition (`1798452117545`), median click to first presentation for Channel was 57.1 / 118.0 ms. Median time to the third presentation was 195.2 / 159.1 ms. Home first presentation was 187.8 / 159.1 ms. In two circuits per condition (`1798452166807`), first presentation was 154.4 / 85.4 ms for Channel, 135.4 / 74.4 ms for Library, 125.3 / 73.1 ms for Settings and 217.7 / 227.8 ms for Home. First presentation is variable and cannot establish when the destination itself became visible. These timings include instrumentation. See `present_stats.py` and `firstn.py`.

### Installed dock gradients and reverse comparison

The debug APK with direct gradients is 1.2.16 / 16, SHA-256 `F923C9F19208EDCBFB0C4BAB656A412FFBCAB546A143A54643F70A07148A4F01`. The hash on the phone matched the local build. The first-install time stayed unchanged. The two engines failed the new gradient test on the preceding bundle. The compiled direct gradients omit the default end stops. Compare them after normalizing those two optional stops. The focused run passed 29 checks with one platform skip. Repeated gradient and rapid navigation tests passed 12/12 after an initial WebKit timeout. Verified the v2 signature and all 277 packaged Web entries. Eight Chromium dock crops at widths 320 and 393 and scale 2.75 differed by at most 2/255 per channel. See `.tmp/nav-perf/MuFlow-dock.png`.

On `F923C9F19208` the layer observer again saw 0 dock and 0 lens paint events on warmed Home ↔ Channel switches. Temporarily restoring both variables brought back 1 and 2, respectively. Removing the override restored 0 and 0. See `linked-1798452470905-*`. The interrupted probe left temporary state in the WebView. The next review removed it before sampling. Native horizontal input moved a Channel filter by 271.6 CSS px. Home kept the 500 px scroll offset through the round trip. Restored the original offsets. Each route had a centered lens, a single visible page and inert hidden pages. The Home timer resumed.

The table uses only completed old/new cycles from `ab-1798452504548.json` (four pairs before interruption) and `ab-1798452825006.json` (five circuits per condition before a page or timing guard failed on the next circuit). The incomplete cycle was excluded. The app was temporarily outside the expected dock state, then returned to normal Home. Android showed no new process exit. Kept refresh at 60 Hz and WebView at 131.0.6778.260. Old restores both variables within the installed app. The timing method is the same as above.

| Switch | Max gap old / installed (ms) | Android p90 old / installed (ms) | Janky frames old / installed |
| --- | ---: | ---: | --- |
| Home → Channel, paired | 53.0 / 31.2 | 55 / 48.5 | 7 of 69 / 10 of 73 |
| Channel → Home, paired | 82.6 / 49.5 | 113.5 / 89 | 9 of 55 / 10 of 69 |
| Home → Channel, circuit | 49.9 / 31.9 | 69 / 61 | 9 of 77 / 12 of 90 |
| Channel → Library | 65.9 / 31.7 | 81 / 42 | 19 of 72 / 21 of 87 |
| Library → Settings | 49.6 / 49.4 | 77 / 65 | 10 of 72 / 11 of 82 |
| Settings → Home | 115.5 / 115.8 | 121 / 121 | 17 of 67 / 11 of 71 |

The reductions for Channel and Library replicated across builds. Channel still reached 88.9 ms in the circuit. Settings → Home retained a long gap in every sample, and native jank fractions varied. Keep the direct Android gradients and the moving lens.

## Android Settings dock shadows, 2026-12-28

### Isolating changes to the layer bounds

On the direct-gradient APK, tapping Settings still resized the dock layer from 1243 × 387 to 1103 × 248 physical pixels. The lens layer shrank from 325 × 216 to 247 × 138. Returning to Home repainted both at the larger size. The Settings-specific box shadows changed the raster bounds even though the button geometry stayed constant. Applied the exact regular dock and lens shadows temporarily and checked computed values on each tab.

- In `1798452948344`, restoring just the dock shadow kept its bounds and removed the full repaint, leaving a smaller paint region. Restoring just the lens shadow removed its repaint. With both shadows stable the dock still painted a 322 × 104 region and the lens stayed at zero. Restoring the old rules brought back both full repaints.
- In `1798453036700`, also restoring the normal icon filter, text shadows, or both increased the partial repaint area. In six paired comparisons with all four rules restored (`ab-1798453079322.json`), Home → Settings median maximum rAF gap rose from 41.5 to 74.2 ms and Android p90 from 75 to 93 ms. Across both directions native jank rose from 24/161 to 41/194. Rejected this option. Keep the lighter Settings text and icons.

### Regular dock and lens shadows only

Two untraced native tap comparisons on `F923C9F19208` used six warmed cycles per condition with alternating order. Only the two box shadows on Settings differ between conditions. See `ab-1798452984256.json` and `ab-1798453129949.json`. Measured in ms using the same method as the gradient trial.

| Switch | Max gap old / stable | Android p90 old / stable | Janky frames old / stable |
| --- | ---: | ---: | --- |
| Home → Settings, paired | 42.1 / 48.2 | 73 / 83 | 12 of 89 / 15 of 89 |
| Settings → Home, paired | 97.5 / 50.0 | 107 / 71 | 12 of 82 / 12 of 100 |
| Home → Channel, circuit | 42.3 / 44.8 | 77 / 58.5 | 18 of 94 / 16 of 111 |
| Channel → Library | 31.8 / 27.4 | 45 / 43 | 21 of 104 / 28 of 103 |
| Library → Settings | 35.2 / 54.2 | 73 / 81 | 14 of 95 / 12 of 87 |
| Settings → Home | 107.8 / 66.1 | 121 / 81 | 17 of 81 / 18 of 97 |

The return to Home improved across both trials. Entering Settings regressed by both timing measures. The nearest-rank p90 of the 24 per-switch maxima in the circuit dropped from 115.5 to 72.2 ms. The median rose from 43.0 to 49.4 ms. Overall native jank was 18.7% and 18.6%.

In a separate instrumented comparison (`1798453206121`), the first post-click queued buffer was presented first in 16/16 measured switches. With four samples per route and condition, Settings → Home median first and third presentations changed from 230.0 / 276.1 to 152.0 / 201.6 ms. Home → Settings changed from 112.8 / 145.7 to 73.8 / 115.1 ms. First presentations ranged from 48.9 to 259.9 ms for the old Home return. The sample is small and has high variance. First buffer presentation does not identify the visible pixels of the destination.

In `1798453255933`, adding `will-change: transform` to all four buttons as well as stabilizing the two shadows removed the remaining partial dock repaint. The layer count rose from 15 to 16 on Settings and from 19 to 20 on Home. In the untraced `1798453290916` block, six cycles each, Settings entry changed from 33.1 to 49.7 ms and Home return from 82.4 to 69.6 ms. This did not resolve the entry regression or establish a benefit over changing the shadows alone. Rejected the extra layers.

### Verification of the packaged change

Removed the two Settings-specific box-shadow overrides in `src/renderer/styles/liquid-glass.css`. Retained the Settings-specific icon and text rules, 78% background tint, lens, original press response, 180 ms incoming fade, page cache and scroll logic. The new `e2e/mobile.spec.ts` regression compares the compiled dock and lens shadows on Home, Library, Settings and Home again and checks the icon treatment. The old compiled CSS failed in Chromium and WebKit. Typecheck and mobile build passed. The focused mobile selection passed 31 tests with one WebKit platform skip. Sync verified 276 assets, offline JDK 21 debug assembly passed and the v2 signature and 277 packaged Web entries were verified.

At 320 and 393 CSS px and 2.75 device scale, the new dock crops on Home, Channel and Library were pixel-identical to the preceding direct-gradient build. Settings now has the same deeper outer shadow and lens rim as Home. The mean absolute RGB channel changes across the Settings crops were 4.04 and 4.09 out of 255. The largest individual channel changes were 94 and 92. See `.tmp/nav-perf/dock-diff-after-rims.png`. All eight sampled lens centers were within one CSS pixel of their target.

Installed `347E2F6945DBE46A8B3D0B7A33635F040780BBDCD4EC10670766799C56AAE293` in place over `F923C9F19208` and matched the SHA-256 on the phone. Version 1.2.16 / 16 and first-install time were unchanged. A launch dialog blocked the first guarded review. Retried after it cleared without interacting with it. A native swipe moved a Channel filter 266.2 CSS px. Home scrollTop was 500 before and after. Returned both offsets to their original positions. Each route had one active tab, hidden tabs without layout boxes, a centered dock lens and no temporary overrides. The Home carousel timer resumed.

### Reverse tests on the installed APK

On the same running app, used native Android taps, a separate warm-up and six interleaved cycles per condition. Both groups used the original 510 ms rAF analysis interval. Read gfxinfo after 805 ms in both conditions to allow time for the last callback. Each tap checked the foreground, target and single active page. Each cycle checked 60 Hz, the rendered gradients, shadow differences, lens duration and tint. HAL readings across both untraced blocks were 25.0–26.1 °C. The cached thermal status still reported 3.

- `ab-1798453515196.json` restored just the Settings-specific dock and lens shadows as `previous`. Settings → Home median maximum gap dropped from 85.65 to 49.8 ms and median Android p90 from 97 to 67 ms. Home → Settings went from 49.45 to 41.75 ms and 73 to 71 ms. Unlike the earlier blocks, this block showed no Settings entry penalty. The paired result alone is insufficient to rule out a regression.
- `ab-1798453561798.json` restored both the variable gradients and the two Settings shadow overrides as `original`. This emulates the earlier CSS on the same APK. The Home caption and other prior work stayed constant. Each row reports medians from six visits per condition and summed native counts. The peak column is the worst single rAF gap on the installed styles.

| Switch | Max gap old / installed (ms) | Android p90 old / installed (ms) | Janky frames old / installed | Installed peak (ms) |
| --- | ---: | ---: | --- | ---: |
| Home → Channel | 55.3 / 32.6 | 67 / 59 | 9 of 102 / 9 of 108 | 40.9 |
| Channel → Library | 66.0 / 28.2 | 81 / 42 | 23 of 85 / 18 of 105 | 33.0 |
| Library → Settings | 48.55 / 49.6 | 71 / 83 | 12 of 88 / 12 of 85 | 49.7 |
| Settings → Home | 115.5 / 66.35 | 111 / 69 | 18 of 93 / 17 of 94 | 98.3 |

Across 24 switches per condition the nearest-rank p90 of the per-switch maximum rAF gaps changed from 116.7 to 66.5 ms, worst gap from 132.1 to 98.3 ms and median per-switch Android p90 from 77 to 63 ms. Android counted 62/368 (16.8%) and 56/392 (14.3%) janky frames. These are short controlled samples. The improved Home median hides two old-style Home returns near 33 ms and **nine** intervals over 50 ms in the new Home samples versus six with the old styles. Settings entry remains a regression in Android p90. The decision to retain the two changes prioritizes the reproducible reduction in long Home returns and the circuit tail. This is partial progress.

### Why smoothness remains open

Separate instrumented circuit `1798453651799` used four warmed cycles per condition. Measured the first three presentations after a captured click, restricted to main-surface buffers dequeued after the click. Matched all 32 first queued buffers to their presentations by surface, frame number and buffer ID. These times include trace overhead and may include a press frame with the old page. Keep them separate from the untraced rAF and gfxinfo tables. Times in ms are medians of the individual event offsets or intervals.

| Destination | First presentation old / installed | Second old / installed | Third old / installed | First-to-second interval old / installed |
| --- | ---: | ---: | ---: | ---: |
| Channel | 155.0 / 52.4 | 179.8 / 131.7 | 196.3 / 152.7 | 24.8 / 82.6 |
| Library | 144.0 / 86.5 | 167.6 / 104.9 | 189.3 / 127.7 | 24.8 / 16.5 |
| Settings | 114.5 / 111.8 | 137.0 / 137.3 | 153.5 / 153.8 | 16.5 / 16.6 |
| Home | 226.3 / 113.1 | 244.7 / 204.9 | 269.5 / 221.3 | 16.5 / 85.4 |

The installed app presented the first three buffers earlier on Channel, Library and Home. Settings timings were nearly unchanged. A long wait sometimes moved to the second buffer. In all four Channel samples the longest post-first gap ending within 500 ms was between presentations one and two. Production of the second buffer took 54.5–67.6 ms, median 64.6 ms. On Home two first buffers took 112.7 and 121.7 ms to produce. In the two other Home samples the first buffers took under 4 ms, followed by second buffers taking 149.5 and 133.9 ms. The first-to-second intervals in those last two samples were 170.7 and 154.4 ms. None of these app surface timings alone identifies the painted page.

Reproduce locally with `python .tmp/nav-perf/group_stats.py 1798453515196 1798453561798`, `python .tmp/nav-perf/summary.py 1798453561798` and the scripts `present_stats.py`, `firstn.py` and `second_frame.py` under `.tmp/nav-perf/`, each with argument `1798453651799` from the project root. The main frame numbers of the long second production intervals were 1683, 1862, 1984 and 2051 on Channel, and 2037 and 2098 on Home.

Next, distinguish a press-only buffer from the first destination draw. Use the existing light frame probes and match raster work against **both** production intervals. Discard traces with mismatched IDs. Avoid detailed invalidation tracing on this WebView. Retest Library → Settings separately to check the p90 cost of entering Settings. Keep the current app data, WebView and refresh and thermal settings.

The phone finished on Home at the original scroll offset, with Liquid Glass enabled, 78% dock tint, a centered lens, timer running, no style overrides and no ADB forwards. WebView stayed at 131.0.6778.260 and display at 60 Hz. A broad trace-directory check encountered an unrelated protected subdirectory. A direct check of the top-level `muflow-linked-*.pftrace` output paths passed with no remaining files. The APK hash on the phone was checked again after the last trace.

## Android phone Settings fade and destination drawing, 2026-12-28

### Which buffer can contain the new page?

Reproduced the prior paired and four-tab results with `group_stats.py 1798453515196 1798453561798`, `summary.py 1798453561798`, `present_stats.py 1798453651799` and `second_frame.py 1798453651799` under `.tmp/nav-perf/`. The old light traces have only the click and active-page marks. Samples 104/116/124/128 took 54.5–67.6 ms to produce the second Channel buffer. Home 107/119 stalled in the first production window, 127/131 in the second. Those captures cannot establish the destination draw.

On APK `347E2F6945DB`, used native taps with a separate warm-up at 60 Hz. A pilot (`1798455283066`) stopped when the initial layer tree was missing. Keeping a single observer across the run fixed that guard. In `1798455322216`, captured four complete circuits with only SurfaceFlinger frame events on the system side and WebView cc, gpu and user timing on the app side. No invalidation tracing or device screenshots. Compared layer IDs before the tap to the transient layers seen during the switch. Resolved only layout labels. Matched all 16 warmed switches, including both initial presentation windows, by the full main-surface name, buffer ID and frame number on device monotonic clock 3. Checked the renderer and decoder ID sets, containment in a single RasterTask on the same thread and the decoder begin/end and flush pairing. Discard a sample on any failed join.

The table uses the **earliest plausible destination buffer**. Exclude queues preceding either the first post-activation compositor tree activation or the start of the first decoder flush for a new destination layer. Use new Home hero or scroll layers, Channel chip or scroll layers and Settings scroll layers. The Library classification uses new non-dock content and is less specific. These are timing bounds. They cannot prove exactly which pixels reached the screen. A buffer preceding the destination work can show touch feedback. Its presentation time understates the wait. Times are medians in ms with tracing enabled. Overlaps with production are measured separately and must not be added to parent spans.

| Destination | Earliest plausible buffer numbers in sample order | Production | Overlap with shared image creation | Overlap with raster flushes | Click to presentation |
| --- | --- | ---: | ---: | ---: | ---: |
| Channel | 2, 1, 2, 1 | 64.6 | 38.0 | 15.0 | 135.3 |
| Library | 1, 1, 1, 1 | 33.3 | 18.6 | 7.9 | 72.1 |
| Settings | 1, 1, 3, 3 | 44.0 | 0.0 | 27.8 | 143.5 |
| Home | 1, 1, 1, 2 | 115.7 | 79.8 | 23.6 | 178.9 |

On Channel 104 and 112 and Home 119, the first prepare-to-draw came before activation. The first buffer was queued before the first destination flush. Settings 114 and 118 had two early buffers. Home and Channel waits overlapped `SharedImageStub::OnCreateSharedImage`. No per-image owner or hardware saturation was established. Local reproduction uses `python .tmp/nav-perf/destination.py 1798455322216` and `python .tmp/nav-perf/split_stats.py 1798455322216`.

A temporary Home trial moved the hero play button and frame into the shade's stacking level. The play layer had covered the full 993 × 682 physical pixel frame. In six alternating paired cycles per condition (`1798455403108`) median maximum Home rAF gap went from 73.8 to 55.9 ms, but the peak rose from 82.6 to 99.9 ms. In the six-cycle four-tab comparison (`1798455456704`) Home changed from 64.0 to 66.0 ms and Android p90 from 73 to 83 ms. Removed the override.

### Settings regression and repeated work

In an independent six-pair Library ↔ Settings comparison (`1798455205639`), restoring the old variable gradients and Settings dock shadows together gave 73 ms Android p90 on entry. Current styling gave 83 ms, reproducing the earlier regression. Maximum rAF medians were 49.6 and 49.5 ms. Kept both dock improvements and isolated the incoming Settings viewport instead.

On all four Settings entries in `1798455322216`, five viewport tiles were flushed and then five more after the 180 ms fade. The second batch began at 231.9–361.8 ms. Tested `will-change: opacity` on the active Settings page with the fade intact. In the four paired traces per condition (`1798455690353`), the late viewport batch fell from 5 flushes taking a median 25.6 ms to 0 on every visit. The initial five flushes stayed, 27.3 vs 28.9 ms. The earliest plausible presentation median rose from 112.4 to 122.8 ms under tracing. This targets the extra work at the end of the fade. It does not establish faster first paint.

Untraced comparisons used native taps at 393 × 895 CSS pixels, an independent warm-up, six visits per route per condition, alternating the order within pairs. Measured rAF timestamps for callbacks arriving in the first 510 ms from click. Reset MuFlow gfxinfo before each tap, read after 805 ms. Each sample required one active tab, hidden inert cached pages without layout, zero scroll, a verified hit target and the expected computed styles. Native p90 is the median of Android's per-switch 90th percentile times. Janky frames are summed. Enabled Liquid Glass, 78% tint, dock motion, caption, page cache and swipe handling stayed constant.

| Trial | Switch | Median maximum rAF gap, old / hint (ms) | Android p90, old / hint (ms) | Janky frames, old / hint |
| --- | --- | ---: | ---: | --- |
| `1798455555574` | Library → Settings | 49.6 / 49.6 | 83 / 59 | 12 of 85 / 6 of 89 |
| Same pair | Settings → Library | 28.5 / 30.0 | 38 / 53 | 20 of 103 / 11 of 100 |
| `1798455606106` | Home → Channel | 47.5 / 54.1 | 75 / 85 | 24 of 96 / 18 of 94 |
| Same circuit | Channel → Library | 28.0 / 26.6 | 43 / 41 | 21 of 103 / 19 of 105 |
| Same circuit | Library → Settings | 43.4 / 49.5 | 77 / 65 | 12 of 89 / 7 of 94 |
| Same circuit | Settings → Home | 66.4 / 66.0 | 75 / 77 | 14 of 99 / 15 of 97 |

The first circuit test gave 71/387 vs 59/390 janky frames and 85.4 vs 71.6 ms p90 across 24 maximum gaps per condition. Intervals over 50 ms increased from 14 to 16. Only the Settings p90 and jank benefit repeated on both route orders.

### Packaged change

In `src/renderer/styles/mobile.css`, the opacity hint is scoped to the active Android phone Settings page under normal motion. The browser may retain the compositing layer for the visible page. Hiding the page releases the hint. Reduced motion skips it. No transform, change to the 180 ms fade, or change to scroll or input behavior. Extended the existing incoming-tab case in `e2e/mobile.spec.ts`. Both engines failed on the previous bundle with `auto` where the active page should have `opacity`. The regression also checks the hidden and reduced-motion states.

Typecheck, mobile build, 37 focused Chromium/WebKit tests (one platform skip), Android asset sync (276), offline JDK 21 debug build, APK v2 signature and 277 packaged entries passed. Compared eight pairs of full viewport Chromium fixture screenshots at widths 320 and 393 CSS px and scale 2.75, with and without reduced motion, at the top and bottom of Settings. All were pixel-identical after settling. Logs are under `.tmp/nav-perf/fade-*.log`.

Installed debug 1.2.16 / 16 in place with `adb install -r`. SHA-256 `474EFAFC0C28B7C236EA875DAA0439182F9E537A05FBDC58375546F579F594C5` matched the local APK. First-install time was unchanged. A native swipe moved the Channel filter 266.2 CSS px and Home retained its 500 px scroll position. Restored the original positions. Checked the centered dock lens, single visible page, inert hidden pages, carousel timer, Settings animation and release of the hint on Home.

### Installed APK, reverse comparisons

Kept WebView 131.0.6778.260 at 60 Hz. No device setting changed. Current CPU and GPU readings from the HAL ranged from 23.9 to 27.9 °C across the first two untraced blocks. Thermal service's cached status remained 3. `prior` temporarily restored `will-change: auto` on active Settings only. `live` used the packaged styles. Both groups verified the computed opacity, fade name, transform, hint and dock. Same method and six visits per condition as above.

| Trial | Switch | Median maximum rAF gap, prior / live (ms) | Android p90, prior / live (ms) | Janky frames, prior / live |
| --- | --- | ---: | ---: | --- |
| `1798455920268` | Library → Settings | 62.5 / 49.5 | 85 / 63 | 14 of 83 / 12 of 89 |
| Same pair | Settings → Library | 28.4 / 29.3 | 44 / 53 | 13 of 102 / 7 of 104 |
| `1798455977990` | Home → Channel | 47.5 / 39.3 | 79 / 71 | 20 of 93 / 13 of 100 |
| Same circuit | Channel → Library | 27.5 / 29.6 | 44 / 47 | 18 of 103 / 14 of 103 |
| Same circuit | Library → Settings | 49.7 / 48.5 | 77 / 63 | 14 of 90 / 9 of 91 |
| Same circuit | Settings → Home | 66.0 / 60.0 | 73 / 73 | 19 of 99 / 17 of 101 |

Across the 24 switches per condition, Android jank fell from 71/385 (18.4%) to 53/395 (13.4%). The median of the per-switch Android p90 values went from 73 to 59 ms. The p90 of maximum rAF gaps stayed at 66.1 ms and both conditions had nine intervals above 50 ms. The worst Home return rose from 66.7 to 81.9 ms. The isolated pair had a 99.1 ms Settings peak in both conditions. The 23 order changes the override while Settings is visible. Use the 32 order to check the exit with the condition already established on Library.

In `1798456068504`, verified all four Settings traces per condition again by layer and raster ID. Each had five viewport flushes before 180 ms. The old rule produced five more from 180 to 510 ms in every case (median 27.7 ms combined). The installed rule produced zero in every case. The initial batch medians were 26.8 and 27.6 ms. Earliest plausible presentation medians were 126.6 and 124.0 ms. Run `python .tmp/nav-perf/tail.py 1798456068504` and `python .tmp/nav-perf/destination.py 1798456068504` to review these local captures. The late dock paint is still present.

A separate `32` run (`1798456128371`, six pairs per condition) switched conditions on Library. The Settings → Library p90 values were then 52.5 and 53 ms. Maximum gap medians were 29.6 and 26.7 ms and Android counted 8/103 and 6/103 janky frames. The exit penalty in the `23` blocks did not replicate at the same size. On entry, Settings p90 improved from 67 to 57 ms and jank from 18/91 to 8/93. The installed Settings group still had three intervals over 50 ms compared with zero in this control.

The light presentation-only probe `1798456239714` ran two warmed four-page circuits per condition. All 16 first queued buffers matched the first presentation by surface, frame and buffer. Median first presentation offsets in ms for prior / live were Channel 80.1 / 85.4, Library 81.9 / 117.0, Settings 109.3 / 103.2 and Home 132.9 / 177.0. The Channel first-to-second interval went from 41.3 to 104.6 ms. The Home first-to-second interval changed from 24.8 to 16.5 ms, though its first production median increased from 13.0 to 113.1 ms. These instrumented runs vary substantially and can include a press frame. They support no general claim about faster presentation. The reproducible benefit is reduced work after Settings fades in.

### Home and Channel follow-up

- Tried holding the caption's opacity layer only on visible Home. In the six-pair Home ↔ Channel block `1798456185137` the Channel median maximum gap fell from 64.5 to 35.2 ms and Home from 59.5 to 57.8 ms. In the six-circuit block `1798456300174` the Channel median changed from 36.5 to 35.5 ms, but Settings → Home regressed from 66.0 to 99.1 ms and Android p90 there rose from 79 to 103 ms. The circuit p90 of maximum gaps increased from 66.1 to 99.1 ms. Rejected the override.
- With no override on the installed APK, `1798456384116` used two warmed Home ↔ Channel pairs to check which timing fields were available. All four renderer/decoder joins passed. Channel frames 4269 and 4302 were the second and first plausible destination frames respectively, with 26.6 and 25.3 ms of shared image creation overlapping production. Home frames 4287 and 4317 were first in each sample. Their production took 37.0 and 33.4 ms with zero shared image creation overlap, but presentation still occurred at 141.9 and 141.5 ms after click. This differs from the earlier Settings → Home captures. Do not extrapolate between routes or treat shared image creation as the only bottleneck. `SharedImageStub::OnCreateSharedImage` exposes width and height, with no resource ID shared with the raster task. Avoid assigning a layer by size or proximity alone.
- The high priority follow-up is to compare Settings → Home and Channel → Home in one interleaved block. Split production from queue-to-presentation, including the acquire fence if available, for the first plausible destination frame. Keep only MuFlow timing and safe labels. The four-page tail remains unresolved.
- At the final check the phone was on Home at scroll offset zero with the carousel running, lens centered, Liquid Glass enabled, no temporary style or sampler, no ADB forward and no matching device trace files. The package hash was checked again.

## Android navigation from buffer queue to display, 2026-12-28

### Home from two different tabs

Used the same 1.2.16 / 16 debug package (`474EFAFC0C28`), WebView 131.0.6778.260, 60 Hz and 78% dock tint. Matched the package hash and checked MuFlow foreground before sampling. Thermal service still reported status 3 despite current HAL temperatures around 24–26 °C. No temperature or display settings were changed. Treat timing differences across separate blocks with caution.

Ran `node .tmp/nav-perf/fade-split.mjs live,live,live,live 1030`. The first four native taps warmed the pages. All 16 subsequent switches passed the raster, layer, page and frame checks. The local `fence.py` analysis builds on `destination.py`, `windows_dock.py` and `linked_stats.py`. It requires one MuFlow main surface, matching renderer and decoder IDs, a new destination layer, and a unique dequeue, queue, acquire fence, latch and presentation fence for each of the first three consecutive buffers. The frame joins use the full layer, frame number, buffer ID and clock 3. Check later buffers too if the first two precede destination work.

**Acquire and latch can occur in either order.** Both delays below are measured from queue. They overlap, so adding them would overstate the wait. The last stage runs from the later of queue, acquire and latch to presentation. Times are medians in ms for the earliest buffer queued after both tree activation and the start of a new destination flush. These bounds exclude some press frames but cannot identify exact pixels. Columns are independent medians.

| Route in `1798456576171` | Eligible buffer in tap order | Click to dequeue | Production | Queue to acquire | Queue to latch | Queue to display | Last stage | Click to display |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Channel → Home | 1, 1, 1, 1 | 38.5 | 35.5 | 62.4 | 9.1 | 71.7 | 13.5 | 147.8 |
| Settings → Home | 2, 2, 1, 1 | 41.9 | 62.1 | 66.4 | 10.5 | 70.4 | 9.1 | 175.0 |
| Home → Channel | 1, 1, 1, 1 | 43.3 | 66.5 | 3.5 | 11.3 | 26.0 | 14.0 | 135.0 |
| Home → Settings | 1, 1, 1, 1 | 26.6 | 23.8 | 57.2 | 5.2 | 66.4 | 9.1 | 116.3 |

- For Channel → Home, frames 4889, 4958, 5023 and 5087 had no shared image creation during production. In every case the acquire fence arrived after latch. The earlier frames 4287 and 4317 in `1798456384116` also waited 57.3 and 62.5 ms from queue to acquire. Substantial work can remain outstanding after a quick queue.
- For Settings → Home, the first two switches produced early buffers in 3.7 and 3.0 ms, followed by eligible frames 4921 and 4992 in 47.8 and 64.1 ms. The next two produced eligible frames 5056 and 5121 first, in 61.3 and 62.9 ms. Their acquire delays reached 88.1 and 92.6 ms. The shared image creation overlap median for these four eligible buffers was only 3.1 ms. On the older APK, frames 6728, 6787, 6851 and 6916 in `1798455322216` had 79.8 ms median overlap and 4.5 ms median queue-to-acquire. The difference cannot be ascribed to a single code change.
- Home → Channel still showed 39.9 ms median shared image creation within production. The events have no common resource identifier with the raster records. Timing alone does not establish a particular CSS owner or GPU saturation. Reproduce using `python .tmp/nav-perf/fence.py 1798455322216 1798456384116 1798456576171`.

### Rejected runtime trials

All untraced comparisons used six warmed cycles per condition, alternating the order. Checked the active tab, hidden pages, scroll offsets, computed styles, item colors and lens centering. Maximum gap here means the median of the largest rAF timestamp difference for each switch within the 510 ms measurement window. Android p90 is the median of per-switch gfxinfo p90 values.

- In the split traces the item layers accumulated 45.1 ms median flush CPU time on Channel → Home over the full 510 ms. Some of it occurs after presentation. Tried two smaller shadows separately in `1798456742847`. Changing just the icon radius from 3 to 1.5 px changed the Home → Channel maximum gap from 35.2 to 28.1 ms. Halving the far label radii produced 30.1 ms. On the return, 49.8 ms became 54.0 and 58.3 ms respectively. Combined Android jank increased from 23/209 to 28/211 and 26/207. Kept the original shadows.
- Tried crossfading two fixed palettes for each selected and unselected icon and label with the existing duration, using an inaccessible second copy. Counted both temporary and original item layers in `1798456919537`. In `1798456967637`, jank for the two directions together fell from 38/198 to 21/203. In the full circuit `1798457022008` the p90 of maximum gaps rose from 66.1 to 82.7 ms and the peak from 100 to 150 ms. Library → Settings rose from 33.2 to 66.1 ms. Removed the extra DOM and styling.
- Tried sharing the last 20 px of horizontal fade across the three independently scrolling Channel filter rows. The sort row was outside the mask. The measured widths, heights and scroll extents stayed equal. The split trace `1798457107156` replaced three small row masks with two larger group layers. Without tracing, `1798457146930` moved Android p90 from 40 to 61 ms on Channel and from 69 to 77 ms on Home. Removed the group.

### Idle pagination indicator

On the visited Channel page, a 50 × 50 physical pixel spinner layer was still present while the next-page sentinel was about 1,783 CSS px below the viewport. There were no matched spinner flushes in the four Channel entries of `1798456576171`. In `1798457288454` three stationary checks per condition, each about two seconds, saw zero Android frames both with and without the animation. An animation object alone does not imply continuous offscreen rendering.

- Stopped the animation and hid the graphic, keeping the 58 px sentinel. In `1798457320227`, Android jank for the two directions of Home ↔ Channel changed from 41/207 to 26/208. In the four-page comparison `1798457374682`, the p90 of maximum gaps was 66.7 vs 66.8 ms. Jank was 60/393 vs 59/399 and the worst gap rose from 99.1 to 107.8 ms. The light trace `1798457463449` matched 16 first frames. The Home median first presentation changed from 145.5 to 143.3 ms but its median largest subsequent presentation gap rose from 33.3 to 41.3 ms. These first frames may include press feedback.
- Discarded `1798457550311` on a size guard. A span without the base spinner class had a 14 px client box instead of 18 px. Replaced it in a temporary trial with an empty sentinel reserving the full height. Checked that the scroll range stayed equal and the idle status was absent. In `1798457632484`, the four-page p90 of maximum gaps was 82.5 vs 82.7 ms with 61/385 vs 62/385 janky frames. In `1798457717021`, the paired Home → Channel maximum gap rose from 33.5 to 43.3 ms. Removed the override.
- Separate accessibility finding in `PagedGrid` in `src/renderer/pages.tsx`. When a next page exists, `Spinner` exposes a loading status even before a request starts. The local Chromium and WebKit test with a delayed second page observed one loading status after 30 items had settled, one while waiting for page two and zero after 31 items. Both engines requested offsets 0 and 30 in order. This does not establish an audible announcement or a navigation bottleneck. Left the app unchanged. Run `.\node_modules\.bin\playwright.cmd test --config=.tmp/nav-perf/sentinel.config.ts` for the offline observation.

### Matching native GPU completion and eliminating early frames

Added local timing-only probes based on the existing split and light scripts. After each switch read MuFlow `gfxinfo framestats` and keep only numeric timing and flags. Require equality in nanoseconds between a single native `GpuCompleted` and the buffer's acquire fence. The native rows had flags 32, so a pilot assumption that flags would be zero rejected every row. Use the observed flags and exact timestamps only for timing correlations. Use Android's own jank counts separately. A fence can be signaled before the queue event. A small negative queue-to-acquire delta means the fence was already signaled.

The earlier flush and activation rule can accept a press frame if the renderer begins drawing before activation and the buffer is queued afterwards. For split traces, require a completed activation followed by a prepare-to-draw and submission inside the same scheduled draw on the compositor process and thread. Require the queue to follow both that submission and the first new-layer flush start. Where native timings exist, also require command submission to be no earlier than that bound. This still cannot certify exact pixels. Rechecking `1798455322216`, `1798456384116`, `1798456576171` and `1798456068504` left the previous 52 warmed classifications unchanged.

In `1798457766383` (four alternating pairs of each Home return) this excluded frames 12518 and 12586. The first eligible buffers were 12519 and 12587, presented at 200.3 and 201.5 ms instead of 183.8 and 63.9 ms. All 16 eligible buffers and their successors matched native timing. The following medians are in ms. The next swap interval spans `SwapBuffers` to `SwapBuffersCompleted` and overlaps other work.

| Switch | Eligible frame production | Queue to GPU completion | Queue to display | Click to display | Next swap interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Channel → Home | 34.1 | 67.1 | 76.0 | 153.0 | 65.7 |
| Settings → Home | 76.9 | 44.1 | 57.4 | 190.9 | 14.0 |
| Home → Channel | 67.6 | 4.3 | 20.8 | 133.5 | 1.2 |
| Home → Settings | 24.8 | 56.5 | 61.5 | 114.0 | 55.9 |

For all four Channel → Home samples the **next** buffer was produced in 2.5–3.6 ms, yet its swap ended within 0.6 ms of the previous GPU completion. Treat this as one overlapping delay. The shared image creation overlap during the eligible frame was zero. For Home → Channel, 33.6 ms of shared image creation overlapped production. Two separate runs now show this route difference.

### Four-tab presentation check

- The light trace `1798457832310` matched all 16 first buffers and successors. It has no destination raster markers. On two Settings → Home switches, the first two buffers each took under 17 ms to produce. The third buffers, 12885 and 12945, took 247.3 and 176.7 ms and were presented at 456.9 and 400.5 ms. Their queue-to-acquire delays were just 1.4 and 0.8 ms. Restricting the analysis to the first two frames would miss both stalls.
- The separate split trace `1798457917777` had 15 complete pairs. Three valid Settings → Home pairs showed 118.8–148.3 ms production, with 84.1–85.8 ms of shared image creation overlap and 3.5–8.1 ms queue-to-acquire. Home → Channel production was 65.4 ms median with 40.1 ms overlap. Library → Settings had a median 51.5 ms queue-to-acquire. Sample 119 lacked a presentation event for the successor to frame 13370 and is excluded from paired results. These differences between route orders warrant a direct control for the previous visits before any new CSS change.
- To reproduce from the root, run `python .tmp/nav-perf/submission.py 1798457766383 1798457832310 1798457917777`. Use `python .tmp/nav-perf/bounds.py 1798455322216 1798456384116 1798456576171 1798456068504 1798457766383 1798457832310 1798457917777` for the earlier comparisons and raster overlap. For light traces the latter prints only the third window and omits the two raster columns. Use the eligibility and paired checks in `submission.py` for native comparisons.

### Visit order and time away from Home

On debug APK `474EFAFC0C28` the untraced six-circuit control `1798458053007` recorded 51/400 janky frames. The p90 of the per-switch maximum rAF gaps was 66.7 ms. All six intervals above 50 ms were on Settings → Home, where the peak was 82.7 ms. The separate native gesture review moved a Channel row 271.3 CSS px and restored a 500 px Home offset. This control precedes the next trials.

In the interrupted session's last capture, `1798458142307`, all 32 warmed taps had matched raster IDs, native GPU completion and presentation for the first eligible buffer and its successor. Replaying the submission check moved sample 111 to its second buffer. The table compares **Settings → Home** only. Each row has four samples, interleaved in the same process. The two paths start on Home. All timings are independent medians in ms.

| Path after Home | Shared image creations overlapping production | Overlap | Production | Earliest plausible presentation after click | Maximum rAF gap |
| --- | ---: | ---: | ---: | ---: | ---: |
| Channel → Home → Settings → Home | 1 | 29.8 | 100.8 | 181.1 | 82.5 |
| Channel → Library → Settings → Home | 19 | 91.3 | 126.3 | 196.0 | 106.8 |

The second path also leaves Home hidden for longer. In `1798459327469`, repeated only Home → Settings → Home, adding 0, 2.25 or 4.45 s before returning, with each delay used three times in rotated order. All 18 warmed taps passed the same timing checks. The observed click intervals were about 2.0, 4.4 and 6.6 s. The creation counts for the eligible Home buffer were 0/0/0, 4/4/4 and 25/27/25 respectively. Median overlap was 0, 45.1 and 73.6 ms. Median click-to-presentation was 251.8, 158.7 and 189.6 ms. The shortest interval included a 418.1 ms third-buffer return with 105.4 ms of raster flush overlap. Elapsed time matters even with identical paths. Creation counts alone explain neither that stall nor the full route effect. Width and height identify tile sizes but cannot assign an allocation to a particular element.

Run `python .tmp/nav-perf/orders.py 1798458142307`, `python .tmp/nav-perf/delay.py 1798459327469` and `python .tmp/nav-perf/group_stats.py 1798458053007` locally. The split traces include instrumentation overhead. Compare untraced switches only against other untraced switches in the same test block.

### Full-screen background and carousel trials

The installed build recorded four document-layer flushes on all eight Home → Channel switches in `1798458142307` and none in the opposite direction. The pilot for the CSS comparison stopped before sampling because the expected color used the non-glass palette. Corrected the guard to the glass color and accounted for the trailing empty image layer contributed by the original background shorthand. Checked all three computed radial gradients, the Settings overlay, the dock and the lens.

The following measurements compare the original with each temporary override on the same APK. Each untraced condition had six full warm circuits, alternating the order within pairs. Values are the p90 of per-switch maximum rAF gaps in ms and the total Android janky frames. All four experiments were removed.

| Single trial | Local run | p90, original → trial | Jank, original → trial |
| --- | --- | ---: | ---: |
| Separate the gradient images from the variable base color | `1798459636812` | 66.7 → 82.7 | 54/406 → 70/405 |
| Keep those gradients behind a separately composited Settings light | `1798459724765` | 71.9 → 82.5 | 61/392 → 67/394 |
| Use 2D translation without a permanent layer hint for the idle carousel | `1798459859622` | 66.1 → 82.4 | 58/408 → 63/399 |
| Lower only the carousel frame to the shade's level, keeping play above it | `1798460009975` | 66.8 → 90.8 | 54/393 → 71/396 |

- In split run `1798459501254` each background variant removed four document flushes on Channel → Library. Home → Channel had zero with either override and four then zero with the original. The separate Settings light also removed all four on Settings → Home. In `1798459580307` the first variant improved Home → Channel maximum gap medians from 41.5 to 30.1 ms, but the reverse peak rose from 66.2 to 99.0 ms. The separate light increased Settings → Home jank from 13/99 to 26/94 in its four-page block.
- In `1798459813878` removing the hint alone still left eight track flushes in both samples. Changing the resting transform as well eliminated those and the separate shade flushes, but the viewport went from five to seven. Only one paired 2D trace passed all the timing checks. Sample 109 had no unique match and was excluded. The runtime override only tested a stationary slide on tab return. The original touch, timer and carousel code stayed in place.
- In `1798459948230` the layer labeled with the play control shrank from 993 × 682 to 251 × 299 physical pixels and two flushes became one. The two eligible Settings → Home presentation medians were 214.2 and 222.4 ms. Smaller layers did not predict a faster circuit. This differs from moving both the frame and the play control together in the earlier stacking trial.

### Channel indicator and the cost of sampling

On `474EFAFC0C28` the top bar flushed once more about 330–350 ms after a tap as the channel indicator settled. In `1798460254136` two warmed round trips per condition compared the original, a transform hint on the indicator and a hint on the strip. The strip moved the flushes to the smaller layer. On Channel it still had three flushes after 275 ms at the median and the eligible presentation median rose from 119.5 to 207.4 ms. The indicator hint removed the late flush in both directions. The computed 260 ms motion and alignment were checked after each tap. Use `python .tmp/nav-perf/tops.py 1798460254136` for the layer counts.

The indicator-only comparison `1798460304140` had six untraced circuits per condition. The p90 of maximum gaps remained 66.1 ms. Android counted 58/407 vs 59/398 janky frames. The Channel median maximum gap went from 25.4 to 29.5 ms and the Home median from 49.8 to 66.0 ms. Removed both overrides.

To check whether the measurement loop changes the workload, `1798460449386` interleaved six warmed circuits per condition without a layer observer or trace. One condition ran the original requestAnimationFrame sampler, the other only recorded the click with no extra animation callbacks. Both reset MuFlow gfxinfo before each tap and read framestats after 805 ms. The quiet group has **no** rAF gap data. Both groups include native press feedback. The Android p90 column is the median of per-switch reported p90 values. The last columns use the longest IntendedVsync → GpuCompleted interval per switch, in ms. This span includes scheduling and CPU work. It does not identify the presented page or measure GPU execution alone. DisplayPresentTime contained zeroes and invalid values, so use SurfaceFlinger for actual presentation.

| Extra frame callbacks | Janky frames | Android p90 | Median longest span | p90 longest span | Peak |
| --- | ---: | ---: | ---: | ---: | ---: |
| Yes | 60/403 | 55 | 75.6 | 117.2 | 174.8 |
| No | 65/403 | 73 | 93.6 | 121.9 | 171.7 |

Without the extra callbacks, the median longest spans for Channel, Library, Settings and Home were 92.8, 55.2, 95.3 and 118.2 ms. The worst native row came third or later on 9/24 switches. The small sample does not establish a general effect of measurement on performance. It confirms long native frames without the sampler. Use `python .tmp/nav-perf/quiet.py 1798460449386` for these numbers.

## Android navigation and RenderThread scheduling, 2026-12-28

### Pagination status

In `src/renderer/pages.tsx`, `PagedGrid` now hides the next-page spinner from the accessibility tree while no request is pending. The pagination observer, visible spinner and reserved height are unchanged. The new `e2e/mobile.spec.ts` case gates the second request at the network boundary. Chromium and WebKit both exposed the idle status on the old bundle. The updated build exposed the status only during the request, held the same scroll height while pending, and rendered 31 cards from exactly two requests. Typecheck, mobile build and 37 focused mobile checks passed with one WebKit platform skip.

On the installed phone build `474EFAFC0C28`, the temporary idle attribute removed the status from the accessibility tree. Removing the attribute brought it back. All three observations gave a 58 CSS px sentinel and 2,836 px scroll height. The filter moved 269.8 px horizontally and Home restored 500 px of scroll. In `1798460561878`, six warmed circuits each without an extra rAF loop gave 63/390 janky frames with the original and 67/392 with the temporary attribute. This is an accessibility fix. There is no evidence of a speedup. The local debug build with this correction is `F6F301DEEF89`. Android sync verified 276 assets, offline JDK 21 assembly passed, and v2 verification and all 277 packaged Web entries passed. It was left off the phone during profiling.

### Following the wait into WebView

From the root, `python .tmp/nav-perf/quiet-stages.py 1798460449386 1798460561878` selects the longest IntendedVsync to GpuCompleted row per uninstrumented switch with no added rAF callbacks. On 11 of the 12 Settings → Home switches the largest component was IssueDrawCommandsStart to CommandSubmissionCompleted, median 80.8 ms across all 12. This interval includes waits.

Two separate scheduler captures used the same phone, build `474EFAFC0C28`, 60 Hz, a discarded warm-up and four native-tap circuits per block. No WebView tracing or rAF polling. The first pilot lacked WebView draw markers. Adding Android's view category alongside gfx and webview exposed `WebViewFunctor::drawGl`. Recorded scheduling switches and wakes plus main-surface frames. The extractor reads each trace in memory and keeps only timings and selected thread roles. It removes the capture from the device. Discard missing events and ambiguous matches. Use the monotonic clock aligned from trace snapshots, require a single MuFlow main layer, join events by frame number and buffer ID and require a unique matching acquire fence and native GPU completion timestamp. Each draw must fit inside both the native issue-to-submit interval and the dequeue-to-queue interval.

For each tap the table uses the **longest WebView draw**, which can be a different frame from the longest native span. It can include press feedback. The three thread states are derived from kernel switches and waking events. Time ready to run includes preemption. Each column is an independent median in ms for `1798461037331`. All 16 selected frames had a presentation fence. Presentation is measured from that frame's intended refresh, not the tap.

| Destination | Draw | RenderThread on CPU | Asleep | Ready | Longest sleep | Intended refresh to display |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Channel | 63.7 | 4.2 | 58.9 | 0.5 | 30.3 | 96.0 |
| Library | 32.0 | 1.8 | 29.6 | 0.5 | 27.5 | 64.5 |
| Settings | 27.1 | 1.3 | 25.1 | 0.5 | 24.0 | 100.7 |
| Home | 128.7 | 1.9 | 126.5 | 0.4 | 125.2 | 160.0 |

In the earlier block `1798460937159`, the four Home draws had a median of 135.9 ms with 133.8 ms asleep. Library sample 5 lacked a presentation fence for the selected draw and was excluded. In the second block all 16 longest sleeps ended with a wake from the app's WebView GPU thread (`Chrome_InProcGp`). During the longest Home sleeps that thread ran for a median 44.2 ms and slept for 68.1 ms. Its sleeping intervals ended with wakes from the Mali event thread. One Home sample instead spent 125.1 ms on CPU in the GPU thread. These events show synchronization delays, without proving GPU saturation or identifying a particular CSS owner. Tracing adds overhead and increases time away from Home. Use untraced controls to judge changes.

Reproduce the tables with `python .tmp/nav-perf/nav_sched.py 1798460937159 1798461037331`. The second block used `node .tmp/nav-perf/wake-ab.mjs quiet,quiet,quiet,quiet 1230` after `installed-pre.ps1`. The diagnostic scripts and timing records are local under the ignored `.tmp/nav-perf/` directory.

### Testing the repeated Home caption entrance

A stationary carousel caption starts its entrance again when the cached page becomes visible. A pilot stopped because a carousel slide was still moving. Waited for the track to settle and checked the actual slide, caption animation, timer, lens, page and scroll state. In `1798461208211` two warmed circuits per condition compared the installed style with a temporary override suppressing the caption entrance. On Settings → Home, shade flushes fell from four to two, the play layer from two to zero, and total flushes from a median 36.5 to 32. The earliest eligible presentation went from 221.8 to 215.7 ms.

In six untraced warmed circuits per condition (`1798461268748`), the p90 of the per-switch maximum rAF gap rose from 69.7 to 100 ms. The Home median grew from 69.0 to 91.1 ms and overall Android jank increased from 56/403 to 61/372. Removed the override. No change to carousel motion or layout.

### Which operations overlapped the GPU thread sleeps?

In `1798461394883` we combined Android scheduling and WebView cc, gpu and user timing. Use the first eligible destination buffer after a matched flush and compositor submission as defined above, then find the single WebView draw within the matching native frame. Intersect only RenderThread sleeps ended by the WebView GPU thread with that thread's CPU and sleep intervals and with non-overlapping image creation and decoder flush events on the same thread ID. Excluded Settings sample 10 for a missing wake and Home sample 11 for incomplete ordered presentation evidence. The other 14 samples passed all joins. Local analysis uses `python .tmp/nav-perf/sync_stats.py 1798461394883`.

| Destination | Valid samples | Click to eligible display | WebView draw | RenderThread sleep ended by GPU thread | GPU thread asleep | Asleep during shared image creation | CPU during decoder flushes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Channel | 4 | 133.8 | 63.7 | 56.0 | 31.1 | 31.1 | 13.1 |
| Library | 4 | 82.5 | 30.1 | 27.2 | 14.8 | 14.8 | 7.6 |
| Settings | 3 | 117.0 | 25.3 | 21.8 | 1.8 | 0.0 | 14.8 |
| Home | 3 | 232.3 | 141.2 | 136.0 | 80.6 | 80.6 | 24.7 |

The values are medians in ms. These intervals overlap. On Home and Channel nearly all measured GPU-thread sleep inside these waits occurred during `SharedImageStub::OnCreateSharedImage`. Settings had no such overlap. This isolates one expensive path under tracing. It does not map individual allocations to DOM nodes or prove a specific driver cause. The timing bounds cannot certify the exact destination pixels.

### Library tab indicator

The Library title indicator had its own short-lived 55 × 7 physical pixel layer on every warm return even though the selection had not changed. On the installed APK, `tab-check.mjs` showed that the selected tab's inline width variable went from 40 CSS px to zero when the cached page was hidden, back to 40 on return and zero again on the next departure. A ResizeObserver read the hidden tab's zero geometry. The selected label itself had not changed.

Tested a temporary CSS control on that same phone, holding the effective width at its measured 40 px. The inline variable still reset to zero underneath it. In `1798461694577`, the independent indicator layer and one decoder flush were present on both original visits and absent on both held visits. A 64 × 64 image creation also disappeared. The two median click-to-eligible-presentation times were 80.4 and 74.4 ms. Added explicit Library header and empty-state labels to the analysis for this run. In `1798461770644`, six untraced circuits per condition with no added frame callbacks gave 19/105 vs 18/103 Library janky frames and 40 vs 43 ms median Library Android p90. Overall jank went from 53/408 to 59/397. The disappearing redundant indicator motion is repeatable. A general navigation speedup is not established.

In `1798461866522` a separate temporary trial moved the identical 260 ms entrance from the header and empty state to their parent on the empty Library page only. Both groups held the indicator position. The two small allocations became two larger 704 × 640 allocations. The two-sample median GPU thread sleep during shared image creation was 13.8 vs 14.4 ms, and click to eligible presentation was 91.1 vs 95.8 ms. Removed the override.

`Tabs` in `src/renderer/components.tsx` now skips measurement while its cached page is hidden. It reads both offsets before writing the indicator styles and remeasures the visible selection on return. Plain tabs without an indicator skip the observer. No width is hardcoded. Added a Chromium and WebKit case in `e2e/mobile.spec.ts` covering the hidden width, visible alignment on return and switching to the other Library tab. Both engines failed on the previous compiled bundle with 0 instead of 40 px. A first typecheck caught an SVG element type in the test. After narrowing it to an HTML element, typecheck, mobile build and 43 focused checks passed. WebKit skipped one Android swipe test. Android sync verified 276 assets and JDK 21 offline debug assembly, v2 signature verification and all 277 packaged Web entries passed. This local build includes the pagination correction as well.

Reproduce with `python .tmp/nav-perf/lib_stats.py 1798461694577`, `python .tmp/nav-perf/frames_quiet.py 1798461770644` and `python .tmp/nav-perf/appear_stats.py 1798461866522`. The CSS control was solely a diagnostic on the installed APK. Browser tests used the actual compiled implementation.

### Home play button shadow and preceding raster work

Grouped decoder flushes between consecutive image creations on the same WebView GPU thread. Only counted creations entirely within a RenderThread sleep ended by that thread on the eligible frame, with at least one matched flush since the preceding creation. In the three valid Settings → Home samples of `1798461394883`, one flush batch labeled with the play control preceded a 12.6–13.2 ms GPU thread sleep during creation of a 192 × 128 image. The play layer includes other painted content. These timings indicate a sequence and do not establish ownership.

Tested two independent temporary changes to the Android Home play button in `1798462007500`, preserving the glass background, dimensions, opacity and contact shadow. Two visits per condition. Sharpening the inset rim produced 6.1 and 6.8 ms of play-layer flush overlap. Reducing only the wide outer shadow from 8 px offset and 22 px blur to 4 and 10 px gave 5.2 and 4.7 ms. The original measured 24.5 and 6.9 ms, including a 414.1 ms presentation outlier. Excluded Settings sample 2 for a missing wake. These samples alone cannot justify a change.

Two blocks compared the smaller outer shadow with the installed version. Each had six interleaved warmed four-tab circuits per condition at 60 Hz, without tracing. Reversed condition order for the second block.

- Without rAF sampling (`1798462063641`), Android jank went from 73/407 to 63/401. The median longest IntendedVsync to GpuCompleted on Home rose from 116.4 to 124.8 ms and the peak from 153.5 to 168.5 ms.
- With the 510 ms rAF window (`1798462150221`), the Home median maximum gap fell from 66.0 to 49.7 ms while the peak rose from 82.3 to 115.4 ms. Across 24 switches per condition, p90 of maximum gaps went from 66.1 to 66.7 ms and Android jank from 52/397 to 64/405.

Removed both changes. Kept all original shadows, animation and press feedback. Run `python .tmp/nav-perf/orb_stats.py 1798462007500`, `python .tmp/nav-perf/frames_quiet.py 1798462063641`, `python .tmp/nav-perf/group_stats.py 1798462150221` and `python .tmp/nav-perf/summary.py 1798462150221`.

The local debug APK `F0F4CCB35631` contains the pagination and indicator fixes. Extracted its 277 Web assets into `.tmp/nav-perf/tab-verified-web/` and set `PANDA_E2E_MOBILE_BUNDLE` to that folder. Five tests for pagination, indicator positioning, tab reuse, hidden scroll measurement and the incoming fade passed twice on each engine, 20/20. This exercises the packaged Web assets in browsers. The phone remained on `474EFAFC0C28`.

### Repeated timing association with dock items

Repeated the synchronized capture on Home → Channel → Home → Settings → Home, four warmed circuits in `1798462299071`. All 16 switches passed the ordered frame, scheduler and raster joins. Time from leaving Home to returning was 2.80–2.94 s here and 8.49–8.64 s in the earlier full circuits. The two orders are separate blocks. Use `python .tmp/nav-perf/sync_routes.py 1798462299071` and `python .tmp/nav-perf/image_routes.py 1798461394883 1798462299071`.

The grouping below uses the same complete-creation and preceding-flush conditions as above. For each size and route, group the operations by whether a decoder flush labeled `bottom-nav__item` occurred after the previous image creation ended and before this one began. Times are the median GPU-thread sleep inside creation, in ms. Counts refer to **creation events**, clustered within three or four switches per route. The 20 events in the comparison column are not 20 independent switches.

| Capture | Route | Dimensions | After batch with dock item | After other batches |
| --- | --- | --- | ---: | ---: |
| Four tabs | Home → Channel | 544 × 128 | 11.6 (4) | 2.8 (20) |
| Paired returns | Home → Channel | 544 × 128 | 11.9 (4) | 3.0 (20) |
| Four tabs | Settings → Home | 1088 × 640 | 18.7 (3) | 1.4 (11) |
| Paired returns | Channel → Home | 1024 × 640 | 29.3 (4) | 1.1 (4) |

The two Channel blocks reproduce the timing association. The Home comparison has additional viewport, top bar, carousel or document work in the same batches. Even on Channel, operation order, tile reuse and outstanding GPU work are potential confounders. A dock flush does not imply that the following image belongs to the dock. On the paired Settings → Home route, the two slowest eligible presentations were 317.3 and 389.4 ms after click with only 9.3 and 8.6 ms asleep in image creation. The GPU thread ran for 78.8 and 116.7 ms during the measured waits, including 51.0 and 79.4 ms of CPU time in decoder flushes. These outliers make optimizing allocation count alone an unreliable strategy.

### Creation order and the two CPU-heavy Home returns

`python .tmp/nav-perf/ordinal.py 1798461394883 1798462299071` compares operations on the same thread in the same captures. For Home → Channel the 544 × 128 creation following a dock item batch was eighth on five switches and ninth on three. At ordinal nine, the five cases without dock item work slept 1.0–2.0 ms, versus 11.2–12.2 ms with it. However, the preceding batch of flushes also took 0.3–1.4 ms vs 5.0–5.4 ms. Order alone does not explain the delay. The data cannot separate the amount of work from the kind of work.

In the paired return block, the first two Settings → Home switches stalled before any new page rasterization was possible. The following are offsets after the click in ms. The first raster task can belong to any layer. The final column uses the same timing bound as the earlier tables.

| Frame | Active page mark | First raster task | First native intended refresh | Eligible draw starts | Eligible buffer number | Presentation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 35539 | 12.0 | 106.9 | 108.7 | 176.1 | 3 | 317.3 |
| 35601 | 10.2 | 98.6 | 88.0 | 196.5 | 3 | 389.4 |
| 35660 | 2.6 | 28.1 | 30.6 | 61.9 | 2 | 201.1 |
| 35725 | 2.7 | 27.8 | 39.7 | 44.6 | 1 | 159.2 |

The two worst returns also showed more CPU time across several labels, including the play control, bottom dock, dock items and top bar. The active mark to first raster task alone took 94.9 and 88.4 ms, compared with 25.5 and 25.1 ms on the last two. Next, measure this pre-raster interval separately from RenderThread waits. Distinguish the renderer main and compositor threads running vs ready vs sleeping using only timing and thread roles. Check frequency and scheduling effects without changing device settings. Avoid detailed invalidation tracing.

The first final-review attempt used `navfinal-review.mjs`, which checks the new pagination attribute. It correctly rejected the old phone APK's missing attribute. The matching `fade-review.mjs review` on `474EFAFC0C28` passed all four tabs, a 265.5 CSS px native Channel swipe and 500 px Home scroll restoration. The phone finished on Home at zero scroll, lens centered and carousel running, Liquid Glass enabled at 78% dock tint. Verified the installed hash and first-install time, no temporary probe or override, zero ADB forwards and no matching device trace files. WebView, display settings, app data and thermal settings were preserved.

## Android phone Home layout and renderer scheduling, 2026-12-28

### Where time went before rasterization

Extended the synchronized capture to identify the renderer thread from the click mark and its compositor thread from activation in the same renderer process. The scheduler extractor keeps only selected thread timings, core numbers and the app surface. Standard timeline events supply style, layout and paint durations. Detailed invalidation tracing stayed off. Use `python .tmp/nav-perf/render-stats.py 1798465351449`. Excluded sample 5 from the scheduler analysis for a missing wake.

On two slow Settings → Home returns with the installed CSS, the first raster task followed the active mark by 96.4 and 101.2 ms. The renderer main thread ran for 89.7 and 94.6 ms, including 45.6 and 45.2 ms of style work. Ready time was 1.2 and 1.6 ms. The compositor slept for 57.4 and 59.5 ms in those same intervals. Scheduler delay alone cannot account for these returns. Core placement varied. These intervals overlap and precede much of the GPU work.

The interrupted selector change keeps `data-active-tab` for route identification, scopes the viewport fade to the active wrapper's own `data-tab`, and limits the Settings background and dock rules to `data-settings-active`. A temporary CSSOM test on the old build changed 536 style visits to 532 on one Home → Channel pair. It still had slow returns. The change separates Settings styles from unrelated routes, with no independent speedup claimed.

### Choosing which page to retain

- Keeping every page laid out with inherited visibility changes increased median style time on Home from 9.6 to 22.1 ms in `1798464690439`. A separate content-visibility trace in `1798465457169` lost raster ID parity after sample 104. Do not use the subsequent samples for GPU attribution. The first untraced attempt stopped at a native frame guard. In the completed six-circuit block `1798465589726`, zero-size hidden browse pages with `content-visibility: hidden` increased jank from 62/410 to 66/401 and p90 of the maximum rAF gap from 66.7 to 82.6 ms. Discarded.
- Keeping both browse viewports transparent when inactive improved the direct pair in `1798465733567`, but Settings → Home still peaked at 132 ms. Excluded one invalid native sample. On phones, changing to a personal tab also changes the top inset. Stabilized the browse inset and compared both pages against Home alone in `1798465824745`. Keeping only Home avoids a second retained scroll surface and leaves Channel's pagination observer behind `display: none`.
- On Android phones with inert support, `AppContent` marks only a visited Home with `data-keep-layout`. The reset-layer exception requires both `hidden` and `inert`. Its opacity goes to zero immediately, the original header inset remains, the timer pauses and scroll handlers still ignore hidden pages. Other tabs, older WebViews without inert, tablets and iOS retain normal hiding. Leaving the tab group still clears the cache. Retaining the Home layout can increase memory use. No second Home tree, snapshot, persistent data or new background work was added.

### Pre-install checks on 474EFAFC0C28

Use `python .tmp/nav-perf/browse-stats.py 1798465824745 1798465941406 1798466000459`. Here `live` means the old installed CSS and `first` means the temporary Home-only variant. All measurements used warmed native taps at 60 Hz. Each longest native frame spans IntendedVsync to GpuCompleted. It is not click-to-presentation latency.

| Block | Control | Home only |
| --- | ---: | ---: |
| Four circuits per condition, p90 of maximum rAF gap per switch | 82.9 ms | 51.7 ms |
| Same block, Android janky frames | 52/265 | 46/270 |
| Four paired circuits, Channel → Home median maximum gap | 65.9 ms | 44.1 ms |
| Same paired circuits, Settings → Home | 58.1 ms | 42.8 ms |
| Same paired circuits, Home → Settings | 28.1 ms | 73.8 ms |
| Six four-tab circuits per condition without rAF polling, median longest native frame | 93.9 ms | 73.0 ms |
| Same quiet block, Android janky frames | 59/386 | 55/400 |

The paired block had 46/263 janky frames in each condition. In the quiet block the Channel peak rose from 115.5 to 147.8 ms. These mixed results warrant separate checks of Home exits. There is no claim of eliminating dropped frames.

### Installed package C2A11DBFD9FC

The new hidden Home regression failed in both Chromium and WebKit on the previous bundle. After the change, typecheck, mobile build and 43 focused browser tests passed with one platform skip. Android sync verified 276 files. Offline JDK 21 debug assembly, APK v2 verification and the 277-entry packaged Web asset check passed. Extracted the APK assets to `.tmp/nav-perf/retained-verified-web` and ran eight navigation checks twice on each engine, 32/32 passed.

Verified the old phone hash, foreground app, 60 Hz, WebView and clean Home before installing debug 1.2.16 / 16 in place. Verified the new hash and unchanged first-install time. The initial four-tab device review passed a 272.7 CSS px filter swipe, a 500 px Home scroll round trip, idle pagination status, lens centering, Settings fade, hidden page inertness and carousel pause/resume. The build includes the earlier pagination and Library indicator corrections.

On this package `before` temporarily forces the hidden Home back to `display: none`. Both conditions include the same selector and pagination changes. `live` uses the packaged behavior. Run `python .tmp/nav-perf/browse-stats.py 1798466181845 1798466266913`. A warmup circuit preceded each block. The first block alternated six full circuits per condition and the second used four paired circuits per condition. No samples were excluded in either untraced block. The maximum rAF gap is measured separately for each switch during a 510 ms window.

| Metric | Hidden Home with display none | Installed |
| --- | ---: | ---: |
| Full circuit, p90 of maximum rAF gaps | 82.6 ms | 66.0 ms |
| Full circuit, largest rAF gap | 100.0 ms | 122.7 ms |
| Full circuit, rAF gaps over 50 ms | 9 | 6 |
| Full circuit, Android janky frames | 67/395 | 59/386 |
| Full circuit, p90 of longest native frame | 110.4 ms | 137.5 ms |
| Full circuit, Settings → Home median maximum rAF gap | 82.6 ms | 54.6 ms |
| Full circuit, Home → Channel median maximum rAF gap | 33.0 ms | 35.0 ms |
| Paired routes, Settings → Home median maximum rAF gap | 74.3 ms | 46.7 ms |
| Paired routes, Channel → Home median maximum rAF gap | 50.9 ms | 54.5 ms |
| Paired routes, Home → Channel median maximum rAF gap | 53.8 ms | 35.0 ms |
| Paired routes, Home → Settings median maximum rAF gap | 28.9 ms | 45.5 ms |
| Paired routes, Android janky frames | 39/266 | 40/268 |

The clearest repeated benefit was returning from Settings. Home → Settings regressed in both paired blocks. The Channel direction varied with order. A single circuit contained both the 100 ms Channel and 122.7 ms Home spikes. The rAF and Android metrics measure different parts of the pipeline. Neither establishes exact presentation latency.

In a separate timeline-only block (`python .tmp/nav-perf/home-main.py 1798466327502`), excluded sample 5 for incomplete native timing. Across two Settings → Home returns per condition the median layout time before first paint dropped from 5.2 to 0.9 ms. Time from the active mark through the end of the first paint went from 19.5 to 15.4 ms. On Home → Settings the sum of the style event element counts up to first paint rose from 170 to 664 and style time from 4.9 to 12.9 ms. On Home → Channel the sum rose from 532 to 1000. These counts include repeat visits. This capture has no GPU or presentation join.

### Hidden Home experiments and renderer timing on C2A11DBFD9FC

The interrupted four-tab capture `1798466501246` stopped after five of eight post-warmup circuits. Discarded the incomplete comparison. Rechecked the installed hash, foreground, first installation, WebView 131.0.6778.260, 60 Hz and absence of overrides. Android still reported thermal status 3 while current HAL readings were around 25 °C.

- Temporarily using `content-visibility: hidden` on the entire retained Home reduced style visits before the first paint in `1798466397472` from 1,001 to 532 on Home → Channel and 664 to 170 on Home → Settings. But in the paired untraced block `1798466440467` the median maximum rAF gap rose from 35.1 to 72.0 ms on Channel → Home and from 40.3 to 60.1 ms on Settings → Home. The new four-circuit comparison per condition `1798515304051` increased Home → Channel jank from 11/74 to 16/63 with the override. Excluded two control Home returns (7 and 27) for invalid native timings. No change kept.
- Run `python .tmp/nav-perf/route_stats.py 1798515397519` for the renderer timing from native taps, without rAF polling. After warm-up and exclusions 9 and 19, the six Home → Channel samples took a median 2.0 ms from click to the active attribute mutation, 28.9 ms to the end of the task containing the click and 33.5 ms through the first paint. Style, layout and pre-paint in that task took 18.3, 5.9 and 2.0 ms respectively. The five valid Settings → Home samples took 2.6, 17.6 and 19.5 ms to those milestones. Style took 11.9 ms. These are independent medians. The first paint event does not establish when the screen changed.
- With Home now retained, tested `content-visibility: auto` on just the shelf grids and separately on their media boxes in `1798515513235`. Only 88 and 46 fewer style visits respectively on Channel → Home. The grid estimate changed the scroll extent by 2 CSS px. Both media trials took over 80 ms through the first Channel paint from activation. Dropped both trials.
- An offline Chromium fixture showed 4,858 match attempts for each of the three broad Android backdrop rules across six taps. The first local probe missed the selector statistics category. Repeated with Blink debug categories **only in local Chromium**. On the phone, a temporary rule used inherited blur variables and explicit exceptions for the remaining literal filters. Checked computed backdrop filters on active elements, both pseudo-elements and the navigation in both conditions. The timeline run `1798515692343` showed only 0.6–0.7 ms lower median style times on the two Home return routes. In six untraced circuits per condition (`1798515752033`, excluding one Home return per condition), Android counted 60/382 vs 66/399 janky frames. Median maximum rAF gap on Settings → Home improved from 49.3 to 33.2 ms, but Home → Channel rose from 33.0 to 41.1 ms with a peak of 115.9 ms. Retained the original backdrop rules.

- The compatibility build expands layers and selectors. As a diagnostic, temporarily substituted the same locally resolved source CSS with native layers in `1798515846525`. Matching scroll extents, filter and navigation checks passed, but median style time rose from 12.8 to 13.8 ms on Channel → Home and from 12.6 to 14.1 ms on Settings → Home. The other two routes had outliers in different conditions. No build pipeline change.
- Based on the earlier dock flush association, delayed just the icon and label color transition by 50 ms. The first guard expected one zero instead of the two reported delays. Corrected it before sampling. In `1798515940985` the full circuit p90 maximum gap increased from 66.1 to 82.8 ms and intervals above 50 ms increased from 4 to 10. One control Home sample failed native timing validation. Keep the immediate start of the original transition.

## Android phone carousel timing on Home return, 2026-12-28

Keeping the Home layout allows the carousel clock to survive a tab switch. It pauses while hidden but can expire just after the user returns. The previous display-none behavior started a fresh interval on return. In `1798516008897` on C2A11DBFD9FC, two unmodified Settings → Home visits reached autoplay 368 and 283 ms after click. A third at 486 ms had incomplete native timing. There were no such events in the other nine valid returns. These events do not explain long frames before the slide changes or on unrelated routes.

For a controlled edge case, set the **paused** animation to 6.8 s of its 7 s interval before a return. In the other condition a temporary hidden-page CSS rule canceled the animation, so no clock remained to seek. Alternated four warmed Channel → Home and Settings → Home pairs per condition. All 16 Home returns in `1798516063120` passed the native timing guards. Run `python .tmp/nav-perf/clock_stats.py 1798516008897 1798516063120` from the project root.

| Home return metric | Paused near expiry | Fresh interval |
| --- | ---: | ---: |
| Autoplay events in the first 805 ms | 8/8 (241–302 ms after click) | 0/8 |
| Android janky frames across the eight returns | 38/304 | 21/125 |
| Median maximum rAF gap | 37.0 ms | 40.1 ms |
| Native spans ending after FrameDeadline, later window | 23/194 | 2/38 |
| Median longest native span, later window | 66.0 ms | 35.1 ms |

The later window selects IntendedVsync 220–650 ms after the first native frame's IntendedVsync. Durations run through GpuCompleted. The deadline calculation is a diagnostic separate from official Android jank. A moving carousel produces many more frames, so the jank fraction actually increased in this block. Judge the fix by the unwanted slide changes on return and the late work they cause. It does not reduce the initial paint time.

### Installation and second controlled comparison

The only new production rule in `src/renderer/styles/mobile.css` cancels the timer animation when the retained Home wrapper is hidden. It preserves the selected slide and restarts its normal seven-second interval on return. A drag still pauses the existing timer. Reduced motion still suppresses autoplay. The rule requires the existing Android phone `data-keep-layout` guard. It does not apply to tablets, iOS, or older WebViews without inert support. With frequent tab switches the same slide can remain selected longer.

- The new Android carousel case in `e2e/mobile.spec.ts` uses the same three-item network fixture as the reduced-motion and swipe test. It puts the animation near expiry, checks for zero surviving hidden animations, verifies the same slide on return, then finishes the new clock and checks the next slide. Both engines failed against the previous compiled bundle (one hidden animation). Typecheck and production mobile build passed. The focused selection passed 45 checks with one WebKit platform skip. Android sync verified 276 assets. JDK 21 offline debug assembly, v2 verification and all 277 packaged entries passed. The repeated selection on the extracted Web assets passed 36/36.
- Replaced C2A11DBFD9FC in place with the verified debug APK `FCE446D15CADBE08E3F2E0D2E578706A0D3EFD18DAA547320FF74FAEFF62EE70`. Version 1.2.16 / 16 and first installation unchanged. In `clock-phone.log` the active timer had run for 1,228 ms when sampled and ended 5,767 ms later. The selected slide changed naturally. Hidden Home had no live timer on Channel, Library or Settings. The native Channel swipe moved 266.2 CSS px, Home kept its 500 px scroll position and returned to zero after review. Also checked lens alignment, pagination status, fade and inert pages.
- On that installed build, `previousTimer` temporarily restores the previous hidden animation. `live` has no override. In `1798516386498` the same near-expiry test with the order reversed and **no rAF polling** gave 8/8 advances at 229–281 ms vs 0/8 after the fix. No samples were excluded. For the eight Home returns, Android reported 36/310 vs 18/135 janky frames. The median longest native span in the later window dropped from 60.9 to 39.8 ms. Frames over the diagnostic deadline in that window went from 23/197 to 6/38. The absolute number of janky frames fell with the amount of animation. The overall Home jank rate did not improve. The generic summary script prints zeroes for unused rAF fields in a quiet run. Ignore them.

### Unadjusted four-tab circuit on FCE446D15CAD

The previous capture finished all 16 measured circuits and restored the app. Run `python .tmp/nav-perf/browse-stats.py 1798516456696` and `python .tmp/nav-perf/clock_stats.py 1798516456696`. This time the timer was left alone. After one warm-up, the order was four previous-timer circuits, eight installed, then four previous. Each circuit visited Channel, Library, Settings and Home. Excluded previous-timer return 15 for invalid native timestamps. Its autoplay event at 433 ms is excluded too.

| Metric | Previous timer | Installed |
| --- | ---: | ---: |
| Valid switches | 31 | 32 |
| Android janky frames | 90/507 (17.8%) | 90/522 (17.2%) |
| Median per-switch Android p90 | 53 ms | 50.5 ms |
| p90 of per-switch maximum rAF gaps | 66.0 ms | 51.6 ms |
| Largest rAF gap | 128.3 ms | 98.9 ms |
| rAF gaps above 50 ms | 5 | 5 |
| Settings → Home median maximum gap | 49.6 ms | 50.7 ms |
| Home → Channel median maximum gap | 33.2 ms | 33.2 ms |
| Autoplay within 805 ms of returning Home | 1/7 | 0/8 |

The one valid early advance came 604 ms after click, outside the 510 ms rAF window. It cannot account for the 128.3 ms peak inside that window. All five installed gaps over 50 ms occurred on Home returns. These blocks support protecting the current slide on return. They do not establish a general improvement in navigation.

## Android phone press timing, 2026-12-28

- On the same APK, `press-clock.mjs` compared Android input taps to stationary swipes requested for 95 ms, using the same dock coordinates. Checked actual pointer timestamps and the resulting click, page, scroll, inert state, lens and clock. All 32 measured switches in `1798516709656` passed. The native press lasted 0 ms for taps and 95–110 ms for stationary swipes. Android reported 39/264 vs 56/260 janky frames. The p90 of maximum rAF intervals was 83.3 ms in both groups. Press duration changes the input workload. Neither simulation measures subjective touch feel.
- Only 5/16 longer presses matched `:active` during the pointerup capture. Added transition listeners to distinguish a missed sample from missing feedback. In `1798516817316` with no rAF polling, all 24 touches produced the item's 110 ms return transition. Median pointerup timestamp to transitionrun delivery was 211.8 ms for taps, 201.2 ms for 95 ms presses and 174.4 ms for 160 ms presses. Median times through transitionend were 307.0, 299.5 and 264.9 ms. On all eight 95 ms presses, the release finished over 5 ms after the 210 ms lens ended. These are event delivery times. They include renderer scheduling and do not identify a presented frame. Reproduce with `python .tmp/nav-perf/release_stats.py 1798516817316`.
- A temporary pointer handler scaled the item on touch down and started a 110 ms animation on release. The pilot stopped at the transition-property guard. Restored both property names for the comparison. In four circuits per condition with 95 ms presses (`1798516983111`), median up to release end fell from 302.8 to 182.1 ms. But Android jank rose from 32/263 to 61/350, p90 maximum gap rose from 66.7 to 82.7 ms and the lens ended later (258.8 vs 276.9 ms median from pointerup). Removed the handler and styles.

- A CSS animation limited to `:active[aria-current=page]` lost the active state before completing in 8/16 trials in `1798517047579`. One had no release events and seven were canceled. Rejected it even though the circuit p90 of maximum rAF gaps dropped from 82.8 to 66.7 ms. Peak gap increased from 83.3 to 115.7 ms.

### Starting the return on click

Kept the original press until the click. Temporarily marked the clicked link to stop matching the lingering scale and ran the same 0.94 → 1 return over 110 ms with the existing easing. The next pointerdown rearmed the link. No second route event or deferred navigation. Compared four warm circuits per condition, with the order reversed in the second block. No samples excluded. The first used 95 ms stationary presses with rAF capture. The second used ordinary native taps without added frame callbacks. Commands are `python .tmp/nav-perf/release_stats.py 1798517139107 1798517203391` and `python .tmp/nav-perf/browse-stats.py 1798517139107 1798517203391`. Here `live` is FCE446D15CAD and `release` is the trial. All times below are medians except the last two rows.

| Metric | Press, old | Press, trial | Tap, old | Tap, trial |
| --- | ---: | ---: | ---: | ---: |
| Pointerup to release start event | 210.9 ms | 67.2 ms | 217.8 ms | 69.3 ms |
| Pointerup to release completion | 310.4 ms | 168.2 ms | 320.1 ms | 168.6 ms |
| Pointerup to lens completion | 265.8 ms | 267.6 ms | 277.3 ms | 267.6 ms |
| Per-switch Android p90 | 55 ms | 48 ms | 47 ms | 42 ms |
| Item ending over 5 ms after lens | 14/16 | 0/16 | 15/16 | 0/16 |
| Android janky frames | 45/266 | 32/263 | 44/263 | 37/253 |

The press block's p90 maximum rAF interval stayed close to 66.7 ms. Intervals over 50 ms changed from six to two. The Settings → Home peak went from 66.7 to 82.4 ms and Library → Settings jank went from 5/68 to 7/55. The quiet trial still had a 425.3 ms lens completion outlier. The consistent gain is in when press feedback finishes. Neither event order nor callback timing proves when pixels reached the panel.

### Packaged Android press release

`BottomNav` in `src/renderer/App.tsx` remembers the touched Android link on pointerdown and drops it on cancel or click. Only a touch click on the same link with the blur-tier glass appearance and normal motion sets `data-tap-released`. The next pointerdown clears that link's marker. `src/renderer/styles/liquid-glass.css` ignores stale `:active` for the marked item and plays `mobile-tab-release` once. The animation rule stays independent of the theme to avoid replaying completed taps when glass is turned on again. Native link handling, the 210 ms lens, label colors and press scale are unchanged.

The new `e2e/mobile.spec.ts` case observed only lens completion on both old bundles. The first implementation inferred touch from the click itself and failed in WebKit. Recording pointerdown instead fixed the missing event information. A typed HTMLElement check fixed the test listener types. The final `npm.cmd run typecheck`, `npm.cmd run build:mobile` and focused `npm.cmd run test:e2e:mobile` passed (47 passed, one Android gesture skipped on WebKit). `tap-checks.ps1` verified the Android sync of 276 files, JDK 21 offline debug assembly, v2 signature and 277 packaged entries. Repeated checks against the extracted APK Web assets passed 40/40.

Installed debug 1.2.16 / 16 in place over FCE446D15CAD. Device and local APK SHA-256 matched `3D08F64346CFCF9017B66F11CAF9D9C36BFA5E46DD44305BA40CE719F92A2C94`. First installation unchanged. On-device review verified a 274.5 CSS px horizontal Channel swipe, 500 px Home scroll restoration, inert pages, idle pagination, Settings fade and lens centering. A natural carousel advance followed 1,342 ms already elapsed and a further 5,647 ms. The inactive Home timer was absent on all three other pages.

### Reverse tests on 3D08F64346CF

Repeated typecheck and 40/40 extracted Web checks after adding an explicit opt-out assertion. For the phone checks, `live` now denotes the installed code. `priorTap` disables the new animation and restores the previous active transform on the same APK. Both run the same touch handlers. Verified exactly one complete 110 ms item animation or return transition, a settled transform of none and a centered lens. All 64 post-warmup samples across these two four-tab blocks passed. Each block interleaved four circuits per condition. The first used 95 ms stationary presses without added rAF callbacks. The second used native taps with rAF sampling, starting in the opposite order.

| Metric | Press, restored | Press, installed | Tap, restored | Tap, installed |
| --- | ---: | ---: | ---: | ---: |
| Median pointerup to start event | 201.6 ms | 63.0 ms | 207.8 ms | 82.2 ms |
| Median pointerup to release end | 303.7 ms | 171.9 ms | 309.7 ms | 182.2 ms |
| Median pointerup to lens end | 264.8 ms | 267.1 ms | 270.3 ms | 282.6 ms |
| Release ending over 5 ms after lens | 14/16 | 0/16 | 15/16 | 0/16 |
| Median per-switch Android p90 | 61 ms | 50.5 ms | 45 ms | 42 ms |
| All Android janky frames | 42/260 | 38/243 | 40/264 | 32/258 |
| Home → Channel janky frames | 16/63 | 10/70 | 12/72 | 5/73 |
| Library → Settings janky frames | 6/66 | 7/52 | 6/63 | 10/56 |
| Settings → Home janky frames | 7/58 | 12/51 | 9/60 | 7/62 |

All installed releases finished before the lens. The absolute fall in circuit jank came with fewer frames. Settings entry regressed on both blocks. On the tapped circuit the p90 of per-switch maximum rAF gaps increased from 66.7 to 77.4 ms, with peaks of 83.4 and 85.0 ms. The installed build had four gaps over 50 ms, all on Home returns. Keep the repeatable feedback fix. No general frame pacing improvement is established.

Run `python .tmp/nav-perf/release_stats.py 1798517588136 1798517697958`, `python .tmp/nav-perf/browse-stats.py 1798517588136 1798517697958` and `python .tmp/nav-perf/tap_stages.py 1798517588136 1798517697958`. The last script selects the frame with the longest IssueDrawCommandsStart → CommandSubmissionCompleted interval per switch. On all eight installed Home returns the selected frame was first or second. That interval lasted a median 108.3 ms with the 95 ms presses and 86.3 ms with taps. The **next** frame waited a median 93.1 and 66.2 ms from SyncQueued to SyncStart. Median overlaps with the selected interval were 88.5 and 64.7 ms respectively. These waits cannot be added as independent costs. Native timestamps alone cannot establish whether the earlier frame contained the new page or press feedback.

### Paired routes and the remaining long frames

The 95 ms press checks below used rAF sampling with the same installed and restored styles. Each group had its own warm-up. No invalid native samples. Use the three analysis commands above with IDs `1798517773563 1798517861157`. For the stage analysis only, skip samples 19, 27 and 30 of the first group because their longest issue interval belonged to the last recorded frame. There was no next SyncStart to compare.

- Four circuits of Home ? Channel ? Home ? Settings ? Home per condition in `1798517773563` gave median up to release completion of 300.1 vs 171.5 ms (restored vs installed). Android counted 33/266 vs 32/260 janky frames. Median maximum rAF gaps on Channel ? Home were 38.0 vs 42.8 ms and on Settings ? Home 42.0 vs 39.9 ms. In installed sample 28, Home ? Channel had a 153.8 ms gap. The third native frame spent 158.9 ms from issue to submission. The fourth waited 141.4 ms from SyncQueued to SyncStart. The waits overlap. There is no clock join here proving the native and rAF spikes belong to the same frame.
- Retested Home ? Channel for six warmed pairs per condition in `1798517861157`. Median release took 311.2 vs 168.2 ms. Android counted 41/201 vs 21/195 janky frames, but median per-switch Android p90 rose from 63 to 75 ms. The median maximum rAF gap entering Channel improved from 41.9 to 28.8 ms, peaking at 99.3 vs 115.6 ms. On return to Home it worsened from 41.7 to 66.2 ms, peaking at 57.8 vs 82.6 ms. Of the six installed Home frames selected by longest issue interval, five were first and one was second. Their median submission to GpuCompleted span was 58.6 ms, compared with 20.0 ms on the restored style. This is a completion timestamp interval, not proof of GPU saturation. It differs from the predominantly pre-submission wait on the Settings ? Home circuit. Neither carousel nor route direction alone accounts for the spikes.
- Pooled over the four installed comparisons, 60 switches per condition had median pointerup to item completion of 305.3 vs 172.6 ms. Only two restored releases ended before lens completion, compared with 60 installed. Of the 58 other restored releases, 56 ended over 5 ms later. These are event timings on one phone, across different input lengths and routes. Use the separate blocks for frame pacing. Occasional stutter remains.
- Final device verification with `tap-pre.ps1` and `tap-clean.mjs` confirmed the same installed hash, version, first installation, WebView and 60 Hz. Home was at scroll zero with the timer running, dock items at rest, lens centered and glass on at 78% tint. No temporary probe, style, dialog or ADB forwards. No system setting, release or publication action.

## Android dock feedback and two presented buffers, 2026-12-28

Kept the authorized phone on debug APK `3D08F64346CF`, WebView 131.0.6778.260 and 60 Hz. Replayed `release_stats.py`, `browse-stats.py` and `tap_stages.py` for the four preceding blocks. The 58.6 ms vs 2.2 and 3.5 ms submission-to-completion comparison selected the longest issue interval anywhere in a switch. It mixed different input lengths and navigation histories.

The local `tap-join.mjs` probe reads the active tab, current link and scroll offset before input. It records pointer timestamps, a click mark and a mutation mark on the active route. It uses WebView cc and user timing with only SurfaceFlinger frame events on the system side. No added rAF callbacks, layer observer, GPU tracing or invalidation tracing in these two blocks. The extractor retains timing and IDs only for the MuFlow main surface, then removes the trace from the phone.

- Require an update of the layer tree on the click thread after the active mark. On the compositor thread require a subsequent begin and finish of the commit, activation, prepare and submission. The latter two must belong to the same scheduled draw. Use the first native command submission at or after that compositor submission as a lower bound. Earlier frames could show press feedback. The join does not certify pixels.
- Match every buffer up to and including the successor by exact acquire fence and native GPU completion in nanoseconds on clock 3. Require a unique main surface, frame and buffer tuple, ordered dequeue, queue, latch and presentation, consecutive frame numbers, distinct adjacent buffers and ordered presentations. A missing third presentation before 400 ms precludes a longer tail comparison but still permits a complete pair. Gfxinfo jank counts are independent.
- Run `python .tmp/nav-perf/tap_join.py 1798520472161 1798520568236`. Set `$env:DETAIL='1'` for frame numbers and buffer IDs. All local scripts and numeric samples are in ignored `.tmp/nav-perf/`. The values below are independent medians in ms. Issue covers IssueDrawCommandsStart to CommandSubmissionCompleted. Completion covers the subsequent wait through GpuCompleted. Display runs from click to the first eligible presentation. Neither interval measures GPU execution alone.

| Input and route | Valid | Earlier buffers total | Issue 1 | Completion 1 | Display | Issue 2 | Completion 2 | Display gap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Press, Channel → Home | 3 | 2 | 54.6 | 15.6 | 111.9 | 7.4 | 11.2 | 16.5 |
| Press, Settings → Home | 4 | 0 | 22.9 | 58.2 | 120.9 | 36.4 | 28.1 | 16.5 |
| Press, Library → Settings | 3 | 1 | 54.2 | 26.1 | 115.9 | 1.6 | 27.3 | 16.5 |
| Tap, Settings → Home, previous scale | 4 | 1 | 92.4 | 4.9 | 158.3 | 2.1 | 4.4 | 16.5 |
| Tap, Settings → Home, installed | 4 | 3 | 98.8 | 4.6 | 164.1 | 2.4 | 5.6 | 16.5 |
| Tap, Library → Settings, previous scale | 4 | 1 | 54.6 | 20.0 | 118.7 | 4.3 | 22.7 | 16.5 |
| Tap, Library → Settings, installed | 4 | 2 | 57.0 | 33.1 | 133.8 | 1.9 | 34.4 | 16.5 |

The first block used four warmed `101230` circuits on installed styles, with 95–110 ms stationary presses. Excluded 7 and 28 for invalid native timestamps. In sample 13, buffers 10188 and 10189 were too early. Frames 10190 and 10191 used buffers 2 and 1. The former reached display at 244.2 ms. The second block used four warmed `1230` circuits per condition with zero-duration taps and the earlier `priorTap` override. All 32 pairs matched. In sample 23 the compositor submission was at 160.5 ms. Frames 10871 and 10872 presented at 139.2 and 155.7 ms. The next two presented at 342.9 and 359.4 ms. Measuring only the first two native rows would hide the stall.

On Library → Settings, jank changed from 7/62 to 5/53 in the tapped trace. The increase in the previous untraced samples did not repeat here, although the median eligible display was 15.1 ms later. With the installed styles Settings → Home showed both predominantly pre-submission and predominantly post-submission waits in different runs. The distinction cannot be assigned to the source tab alone. Input, route history, instrumentation and time away all matter.

### Carousel paint on Home departure

Added GPU raster timing and the layer observer in separate captures. Required one-to-one renderer and decoder raster IDs, a single enclosing raster task on the same thread, matching begin/end and flush, and a known layer. `tap_raster.py` uses the compositor timing bound above. It only associates overlapping raster work with a time window. The layer may contain multiple controls. `paint_timing.py` prints layer paint rectangles. These are local scripts.

- In `1798520667610` all 18 warmed taps passed the timing and ID checks. On the three direct Channel → Home returns the layer labeled with the hero shade had two flushes per return. The three returns after the full circuit had none on this run. The slowest direct return had 40.2 ms of flush overlap on that layer. The scroll viewport also flushed three times per direct return. Examining the paint events showed work scheduled on Home departure and rasterized later.
- The initial comparison `1798520772365` stopped before the trial because the CSS background shorthand supplies a second empty image layer. Including the same trailing `none` allowed exact checks of both gradients, background colors and shadows. In `1798520819567`, literal gradients matching the play button and pager dots removed the shade paint and both associated flushes on two paired visits. With only the dots changed, a 251 × 299 px paint remained. In `1798521068297` changing only the play button left a 335 × 130 px paint and two shade flushes on both full circuits. The original rectangle measured 664 × 332 px. Removing and replacing a test stylesheet can itself affect which areas are dirty. Use consecutive switches under a stable rule to verify a candidate.
- Checked both gradients together without tracing. `gloss-ab.mjs` compared six warmed circuits per condition with alternating order. In `1798520873757`, 95–111 ms presses on `1030`, the p90 of maximum rAF gaps fell from 78.8 to 62.2 ms, and the median longest native frame on Channel → Home fell from 92.5 to 69.9 ms. Excluded control 17 for a stale native timestamp. Home → Channel median Android p90 increased from 36 to 65 ms. In `1798520971789`, taps on `1230` with reversed order, p90 of maximum gaps rose from 49.5 to 58.0 ms and jank from 47/372 to 54/377. Settings → Home median maximum gap rose from 38.5 to 54.0 ms. Rejected the play button and pager change.
- The initial scroll area comparison `1798521155001` narrowed a 1081 × 4065 px paint on the cached Home viewport to an area below the fold when the carousel card used the same fallback gradient with literal colors. The ranking panel, carousel controls and combinations sometimes varied on the first switch after removing a test sheet. Did not retain any of these combined changes.

### Control for the measurement stylesheet

In `1798521225451` each group made two consecutive Home → Channel → Home trips. Both the control and the literal card background trial could show a large paint on the first departure. Neither showed a Home viewport paint on the second departure. The first eligible Home buffers had median issue spans of 16.8 and 16.7 ms and display times of 78.9 and 85.8 ms. No production card change.

A negative control isolated a measurement artifact. The previous probes always removed the preceding test stylesheet before a circuit, even when its text was empty. Tested the same installed styles in both conditions with identical waits. `plain` appends nothing and `live` appends an empty style element. The warm-up used an empty style. Classify a circuit by **whether the previous sheet was removed at its start**, regardless of whether a new empty sheet was added.

- In `1798521297401` the warmed circuits were plain, live, live, plain, plain, live. All three departures following removal (4, 12, 16) logged a 1081 × 4065 Home viewport paint and a 664 × 332 shade-layer paint. None of the three departures without removal (8, 20, 24) logged either. All six subsequent Home returns matched both native and raster timing. The observed paint regions cannot be treated as routine application behavior.
- Repeated without tracing using `clean-ab.mjs`, taps and rAF sampling on `1230` in `1798521382555`. Nine warmed circuits involved removal and seven did not. On Settings → Home the median maximum rAF gap was 66.1 vs 40.9 ms, median longest native frame 108.1 vs 82.5 ms and Android jank 19/125 vs 9/113. Circuit p90 of maximum gaps was 81.3 vs 52.4 ms. Overall Android jank was 63/552 vs 60/441. Channel still peaked at 88.2 ms without removal. This identifies interference with Home measurement. It does not explain every long frame.
- Use `python .tmp/nav-perf/paint_timing.py 1798521225451 1798521297401` and `python .tmp/nav-perf/prev_sheet.py 1798521297401 1798521382555`. In the latter, True means removal. Ignore the first block's unused rAF columns. Treat the earlier same-APK comparisons as conditional on this harness. They can verify behavior but their absolute latency and costs attributed to Home graphics require a clean control. For subsequent comparisons insert one test stylesheet before warm-up, change only a scoped attribute between conditions and remove the sheet at the end.

## Android phone outgoing dock color, 2026-12-29

### Stable measurement conditions

Kept one test stylesheet in place from warm-up through the last tap on debug APK 3D08F64346CF. Only a dock attribute changed between conditions. Each probe checked the computed durations, outgoing color event, release animation, active link, lens, hidden tabs, scroll offset and display rate. The lens kept its 210 ms glide and the touched tab kept its 110 ms release. Only the outgoing label and icon changed from 140 to 110 ms in `align`. The incoming touched link already changes color immediately while pressed. Only completed, guarded blocks are reported.

For each untraced comparison, six warmed circuits per condition ran in alternating order at 60 Hz. There were 24 switches per condition and no native timestamp exclusions in each block. The last column is the median across switches of the longest IntendedVsync to GpuCompleted duration after the first five native rows. Its position in the animation varies with input and frame production. It describes later work and cannot identify the first visible page.

| Local capture | Route and input | Android jank, 140 → 110 ms | p90 of maximum rAF gaps (ms) | Median absolute difference between color and release end events (ms) | Later native peak (ms) |
| --- | --- | --- | --- | --- | --- |
| 1798521615606 | Four tabs, tap | 50/377 → 36/393 | 66.0 → 39.4 | 32.2 → 2.8 | 45.3 → 31.5 |
| 1798521764407 | Home ↔ Channel, Home ↔ Settings, 95–110 ms press | 53/375 → 61/397 | 115.7 → 115.5 | 29.2 → 5.9 | 41.7 → 38.5 |
| 1798521861086 | Four tabs, tap, no rAF sampler | 51/378 → 41/372 | — | 30.6 → 2.8 | 43.9 → 27.3 |

The two short-tap blocks both had fewer janky frames entering Channel. In the quiet comparison, the median longest native frame over the **whole** switch rose from 72.6 to 88.3 ms on Settings → Home and 76.1 to 89.7 ms on Library → Settings. The longer press block still had gaps up to 134 ms on the treatment. The consistent result concerns finishing the outgoing color with the press release. Do not infer that it shortens every page switch.

In the separate raster comparison `1798521552073`, the median number of flushes attributed to dock item layers fell from 10 to 9 and their total median flush CPU time from 27.0 to 23.7 ms. Excluded sample 18 for a missing presentation fence. Raising only the pressed or released current link above its neighbors in `1798521953576` increased observed item layer IDs from a median of 3.5 to 4.5 per switch and flushes from 9 to 9.5. Rejected that stacking change. Local analysis scripts in `.tmp/nav-perf/` include `dockflush.py`, `align-stats.py`, `steady_events.py` and `browse-stats.py`.

### First eligible presentation and the next six intervals

The separate timing capture `1798522016611` used four warmed four-tab circuits per condition, native taps and no rAF sampler. `tap_join.py` found two eligible frames for all 32 switches using renderer activation, submission and the matching Android acquire and presentation fences. Median click to first eligible presentation in milliseconds changed from 139.5 to 136.0 entering Channel, 81.3 to 87.9 entering Library, 133.6 to 123.5 entering Settings and 109.0 to 105.1 returning Home. This is a timing bound. The buffer contents were not recorded.

For a longer comparison `color-display.py` required seven consecutive buffers matched to the corresponding native GPU completion times. Some presentations were missing near the end of the capture. Excluded 8, 10, 19, 22, 26, 28 and 34 from that analysis. The median maximum over the first six intervals was 16.6 ms on 12 control switches and 16.5 ms on 13 treatment switches. These small samples do not establish faster initial presentation.

### Packaged change and phone checks

In `src/renderer/styles/liquid-glass.css` the 110 ms duration applies to unselected and unpressed items on Android phones with the blur-tier glass theme. The existing motion layer still governs the active press and reduced motion. The outgoing color also completes in 110 ms on keyboard navigation. The incoming item, scale, final colors, shadows, lens, and the 78% tint are unchanged.

The updated `Android bottom navigation releases a tapped item during the lens glide` test in `e2e/mobile.spec.ts` failed in Chromium and WebKit on the previous bundle at 0.14 s. It checks both completions before the lens without requiring the browser to dispatch the two events in a particular order. The same test checks keyboard navigation, reduced motion, and disabling glass.

- `npm.cmd run typecheck`, `npm.cmd run build:mobile` and the focused `npm.cmd run test:e2e:mobile` selection passed (47 passed, Android filter swipe skipped on WebKit). Android asset sync verified 276 files, JDK 21 offline `:app:assembleDebug` succeeded, v2 signature verification passed and `node scripts/mobile-bundle.mjs verify-apk android/app/build/outputs/apk/debug/app-debug.apk` verified all 277 Web entries. Repeated 10 tests twice on each engine from those extracted entries, 40/40 passed. Local logs and scripts use the `.tmp/nav-perf/color-` prefix.
- The debug APK was backed up locally and updated in place. Installed and local SHA-256 `B3B0B2513CFA998109C6FA3B9C7B877B34C470ED9652E78A3334ECB4C0F08BB1`. MuFlow 1.2.16 / 16 and first installation were unchanged. On the phone, the filter swipe moved 271.3 CSS px, Home restored 500 px and reset to zero after the review, and the timer advanced naturally about seven seconds after returning. Verified all four pages, inert hidden tabs, centered lens, incoming fades and idle pagination. WebView 131.0.6778.260 and 60 Hz remained unchanged. The cached thermal status remained 3 despite cooler current readings.

### Reverse checks on B3B0B2513CFA

Used `color-ab.mjs` on one installed APK. The only treatment difference was the outgoing duration. `priorColor` temporarily restores 140 ms, `live` uses the installed 110 ms. Both use the same sheet throughout warm-up and sampling. Each of the three untraced blocks had 24 warmed switches per condition and zero exclusions.

| Local capture | Input and route | Janky frames, previous ? installed | Median absolute event separation (ms) | p90 and peak maximum rAF gap (ms) | Median later native peak after first five rows (ms) |
| --- | --- | --- | --- | --- | --- |
| 1798522334888 | Tap, four tabs | 49/378 ? 49/371 | 32.8 ? 0.3 | 49.6 / 98.1 ? 49.5 / 120.2 | 39.0 ? 36.1 |
| 1798522422036 | Press, Home ? Channel and Home ? Settings | 56/374 ? 54/392 | 31.1 ? 0.4 | 82.5 / 123.0 ? 49.6 / 140.1 | 44.2 ? 32.5 |
| 1798522514368 | Tap, four tabs without rAF callbacks | 36/385 ? 42/372 | 31.6 ? 0.2 | ? | 34.7 ? 34.9 |

Run `python .tmp/nav-perf/color-report.py 1798522334888 1798522422036 1798522514368` for the combined results and `browse-stats.py` with the same arguments by route. The color and release completion events occurred within 16.67 ms of each other on 9/72 previous and 72/72 installed switches. Both conditions finished the release before the lens 72/72 times. Across all three blocks, median absolute event separation fell from 32.3 to 0.3 ms. The median peak among rows beginning 125?300 ms from the first recorded intended vsync fell from 39.3 to 33.3 ms, but p90 in that window rose from 56.2 to 57.3 ms. The same window in the three pre-install blocks had medians 41.9 and 30.1 ms. The window is relative to native frame production, not the click.

Retained the shorter color transition for the repeatable synchronization of the two visible effects. **Overall Android jank did not improve on the installed reverse trial** (141/1,137 vs 145/1,135). The p90 of the maximum rAF gap was 49.6 ms in both conditions with the sampler. In sample 28 of the first block, a 120.2 ms rAF gap accompanied a 159.2 ms native span. Of that span, 103.1 ms elapsed between IntendedVsync and Vsync, 20.0 ms before SyncQueued, 11.4 ms to SyncStart, 0.2 ms to issue, 20.3 ms to submission and 4.1 ms until GPU completion. In the press block the peak native span reached 209.3 ms. A label repaint cannot account for all that delay.

### Isolating a late dock repaint on Library entry

In `1798521552073`, entering Library produced a 122 ? 148 physical pixel paint at (190, 85) on the dock background layer in 4/4 visits. A previously 987 px wide item layer ended and a 740 px one remained. The dock flush started 278?313 ms after the click, overlapping a later long native frame every time. The subsequent Library page flushes occurred separately. This suggests a change in how WebView groups the leftmost item and dock as the lens moves right. It does not prove that a particular glyph was drawn there.

The runtime-only `row-raster.mjs` trial on B3B0B2513CFA placed the four existing links in one wrapper before warm-up. The control used display contents. The treatment used a four-column grid in a single translated layer. Checked the rectangles of all four links, labels and icons on each tab, color and release durations, motion, focus on MuFlow, and previous page guards. Restored the original nodes and removed the wrapper on exit. In `1798522602111` all 16 post-warm-up presentation pairs and raster joins passed. The treatment eliminated all eight measured dock background flushes. The median total dock flush count fell from 10 to 7, though total dock CPU time rose from 20.7 to 21.8 ms. With two visits per condition the Library median peak among native frames starting 185?365 ms after the click fell from 48.7 to 34.7 ms but the first eligible presentation rose from 99.9 to 148.9 ms. See `python .tmp/nav-perf/row-stats.py 1798521552073 1798522602111`.

### Untraced checks of the dock wrapper

Six warmed circuits per condition in each order on B3B0B2513CFA. No exclusions. `live` had the same unboxed links as the installed version using display contents on the temporary parent. `row` kept a separate layer on every tab. The second run reversed the order and omitted rAF callbacks. Reproduce the summaries with `python .tmp/nav-perf/browse-stats.py 1798522659197 1798522745355` and `peak-stage.py` with the same arguments.

| Capture | Channel → Library jank | Library median per-switch Android p90 | Settings → Home jank | Circuit jank |
| --- | --- | --- | --- | --- |
| 1798522659197 | 15/100 → 11/103 | 46 → 32 ms | 8/101 → 9/96 | 40/388 → 35/384 |
| 1798522745355 | 16/101 → 9/103 | 47 → 28 ms | 6/98 → 12/101 | 38/385 → 36/388 |

Across 12 visits per condition, the median longest Library frame among the last five native rows dropped from 48.8 to 16.8 ms. In the sampled block, circuit p90 of the per-switch maximum rAF gaps increased from 34.4 to 43.5 ms and the peak from 65.1 to 100.0 ms. In the quiet block, Home → Channel median longest native frame increased from 58.3 to 71.6 ms. The repeated Library result warrants a narrower experiment. Rejected the always-on wrapper because the benefits did not hold across routes. No production DOM change or second installation. All three wrapper runs restored the original four links directly under the dock.

### Looking two frames before the slowest switch

Run `python .tmp/nav-perf/peak-stage.py 1798522334888 1798522422036 1798522514368` and repeat with `previous-frame.py` and `earlier-frame.py`. These scripts use the untraced reverse comparison and native timestamps. On the installed CSS, the longest native span occurred in the first three rows on 59/72 switches. In all five switches exceeding 100 ms, the largest component of the longest span was the gap from IntendedVsync to Vsync. The immediately preceding row spent 79.7–123.7 ms from SyncQueued to SyncStart. The row **two earlier** spent 88.5–136.8 ms from IssueDrawCommandsStart through CommandSubmissionCompleted, overlapping 74.8–120.1 ms of the intervening sync wait. These concurrent intervals must not be summed. This is a timing relationship and does not identify what blocked the thread.

The four Home → Channel cases were 1798522334888 sample 28, 1798522422036 sample 12, and 1798522514368 samples 36 and 48. Settings → Home was 1798522334888 sample 51. In the worst case (sample 12), the earlier issue interval overlapped 120.1 ms of the 123.7 ms sync wait. Examine the first two production intervals when reproducing this tail, even when the reported longest native span is the fourth row.

The final preflight, `color-clean.mjs` and local hash verified B3B0B2513CFA, Home at scroll zero, centered lens, settled scale, active timer, glass enabled at 78%, no dialog, no temporary stylesheet or running probe, zero ADB forwards and no remaining files from the last trace block. No WebView, device setting or account changes.

### Android UI fixes in-place recheck, 2026-12-29

The UI-fix APK `E6D6521D095F` was installed in place with `adb install -r` and verified against the local file. The on-device fixture review covered both appearance states, undo restoration, person-heading spacing, settings and carousel touch targets, route-heading wrapping, recommendation retry, and flat player controls. This review did not collect navigation frame timings and provides no new evidence about the unresolved Home or Channel long frames. The phone returned to Home with zero ADB forwards.

## Episode focus and route return follow-up, 2026-12-29

- Fixed episode-picker focus restoration in `src/renderer/pages.tsx`. The trigger is focused in a layout effect after React removes inert from its parent. Focused mobile E2E passed 17 cases in Chromium and WebKit with one expected WebKit skip. Coverage includes close, Back, Escape, episode selection, reduced motion, restored focus, and stationary player layout.
- On the authorized Android 15 phone, the episode sheet closed with Back and focus returned to 全部选集 in 3/3 runs. Inline media remained playing and its top edge stayed at 42.2 CSS px while the sheet moved from 263.3 to 895.3 px. The test used in-memory fixtures.
- Tested a temporary Android-phone route light reveal against the existing View Transition in six interleaved native Back samples, with Liquid Glass enabled and a matched 265 ms animation. On Settings returns, median peak rAF gaps were 198.3 ms with the existing View Transition and 181.6 ms with the light reveal. Median native longest frame spans were 287.5 and 285.7 ms, and median counts over 50 ms were 5 and 6. Form-to-list medians were 66.2 and 82.6 ms. The mixed small-sample results do not establish a gain. The light reveal was removed.
- The phone remains on the original View Transition behavior. Navigation long frames remain unresolved, and the 265 ms route animation does not imply smooth frame pacing. Do not repeat this light-reveal variant. Seek producer attribution before another app change.
- Final focus-only APK is `.tmp/return-focus/MuFlow-debug.apk`, version 1.2.16 / 16, SHA-256 `832B4C7C0AA0F4443377A3BF707C74FCA3721807B1D5CEFEA6309A0301D0FB80`. It was installed in place with a matching v2 certificate. First-install time stayed `2026-12-24 11:55:15`. User state and backup hashes are unchanged. Home and metadata caches changed during app startup. The phone returned to Home with Liquid Glass enabled and zero ADB forwards.
- Local scratch evidence is in ignored `.tmp/return-focus/` and `.tmp/glass-swipe/review/episode.json`. No provider access, real library edits, display changes, WebView update, or publication occurred.

## Android route manager → Settings — root layout during return, 2026-12-29

### Where the slow frame begins

Used the authorized Android 15 phone, WebView 131.0.6778.260, 60 Hz and the installed debug package `832B4C7C0AA0`. The app served its original Web assets for diagnosis. Storage and route data came from memory. Native Back returned from the add form to the list, then from the list to Settings. Each series discarded its warm-up. The screen stayed at 393 × 895 CSS px with Liquid Glass on. Thermal status 3 still disagreed with the cool HAL readings. No system setting changed.

The probe marked the JavaScript Back handler, View Transition start, update callback, ready and finish. It read new MuFlow `gfxinfo framestats` rows by field name through 1,030 ms after the input command returned. A native span runs from IntendedVsync to FrameCompleted. The submission interval runs from IssueDrawCommandsStart to CommandSubmissionCompleted. Each SurfaceFlinger match required a unique main-surface acquire fence equal to GpuCompleted, ordered frame and buffer records, and presentation fences. For a quiet screen the last few fences came through only after further draws. Excluded the pilot with missing fences and triggered those draws after closing the sample in subsequent traces.

- With only user timing and surface tracing (`sf-1798538228343`, six warmed pairs), median peak native spans were 163.8 ms for the list and 351.1 ms for Settings. In all six Settings returns the longest submission was **two frames before** the peak. Its median duration of 231.1 ms overlapped 210.9 ms of the next frame's sync wait. The peak frame was already 214.7 ms late at Vsync. The buffer with the long submission reached GPU completion just 1.0 ms after submission and had a median 352.9 ms gap from the preceding presentation. These intervals overlap. The selected buffer gives a timing reference, without proving the exact displayed pixels.
- In `sched-1798538329262`, four of five warmed Settings traces had complete clock, buffer, WebView draw and scheduler wake matches. Excluded one Settings and one list trace for missing wakes. The longest Settings submission included a median 324.0 ms in `WebViewFunctor::drawGl`. RenderThread slept for 280.2 ms in intervals ending with a wake from the WebView GPU thread. During those waits the GPU thread spent 208.1 ms on CPU, including 116.1 ms flushing raster commands. Its 56.1 ms asleep largely coincided with shared image creation. This identifies CPU work and synchronization in WebView. It cannot establish GPU hardware saturation. Tracing changes the timings.
- In `trace-1798538131320` the five Settings callbacks spent a median 31.6 ms in the initial scroll assignment, including style recalculation and layout. The two trigger focus calls together took 3.2 ms. Renderer and decoder raster IDs did not pair exactly. Excluded layer-specific decoder times throughout. Renderer task counts below use only RasterTask layer IDs and LayerTree node labels. No ID shifting or attribution by image dimensions.
- A separate diagnostic (`edge-1798538450579`) isolated the 32 px shadow on `::view-transition-old(root)` with the same two 265 ms animations. It accounted for 15 renderer tasks on that pseudo-element. Settings still peaked at 355–369 ms in the two shadow-free returns. Excluded one list return for invalid native timing. Kept the shadow. The previously rejected light reveal was never reintroduced.

### Why the lighting restarted

`AppContent` cleaned up `data-mobile` and `data-form-factor` whenever `showBottomNav` changed. On return, `PageScroll` restored scroll and focus before the parent's next layout effect. The browser recalculated styles while both root attributes were absent. Restoring them then started five unnecessary opacity transitions on `.app::before` and the four `.setgroup::before` backgrounds. The glass preference itself never changed.

In `root-1798538559056`, an interleaved diagnostic held just those two root attributes stable on the installed bundle. Both arms used the same instrumentation, entered the manager from Settings and pressed native Back. All four controls lacked the attributes at the scroll setter and started five lighting transitions. All four treatments had the attributes and started zero. Between the update callback and the end of the longest submission, median renderer raster tasks fell from 56 to 36.5. The original outgoing shadow still accounted for 15 tasks in each arm. Separate layers for Settings groups and lighting went away, with their content still painted. Median peak native span fell from 363.8 to 249.7 ms. The callback duration rose from 83.8 to 91.6 ms, so the gain was downstream of the synchronous layout. A six-pair untraced diagnostic (`rootNative-1798538637904`) also reproduced five versus zero lighting starts and 300.1 versus 179.0 ms median peak spans.

`src/renderer/App.tsx` now updates the bottom-nav attribute in its own layout effect. The layout markers change with the device layout. No change to the Liquid Glass CSS, switch, old-frame shadow, dock, incoming tab fade, return animation or episode focus code. The new `mobile Back keeps the phone layout` regression checks the root at focus time and the final dock state. Both Chromium and WebKit observed the missing marker before the fix.

### Compiled Web bundles on the same phone

For the verification passes, the installed MuFlow WebView loaded temporary, in-memory responses for the test page and static JS/CSS. A was a local copy verified against all 277 Web entries in the installed APK. B was the rebuilt production mobile bundle. Each trial reloaded Settings, checked the actual App script filename, tapped the route manager and used native Back. A preliminary hash-only navigation failed that filename guard and produced no measurements. In both arms the dock tint, selected lens, focus, scroll position, glass tier, two 265 ms page animations and 180 ms Settings fade were checked. No script patched the root attributes in these verification passes.

The direct-return block `webquiet-1798538870513` used no WebView trace, Perfetto, rAF loop or View Transition wrapper. The order after warm-up was BAAB ABBA BAAB. Six trials per build gave median longest native spans **351.0 → 279.7 ms** (ranges 229.3–392.9 and 218.8–287.7). Median longest submission fell from 236.3 to 199.9 ms. Frame spans of at least 50 ms occurred in 37/44 and 33/45 rows. These are counts of measured frame spans, separate from Android's official jank metric.

The second block `webSF-1798538967611` repeated the two-step Back path with user timing and SurfaceFlinger, order ABBA BAAB after warm-up. All 16 measured returns had ordered buffer matches. The table shows independent medians in ms, four visits per build on each path. The presentation gap ends at the buffer with the longest submission.

| Return | Peak native span A → B | Longest submission A → B | Presentation gap A → B | Spans ≥50 ms A → B |
| --- | --- | --- | --- | --- |
| Add form → list | 153.2 → 135.8 | 135.9 → 122.3 | 239.5 → 189.8 | 21/47 → 21/52 |
| List → Settings | 353.5 → 266.2 | 261.1 → 197.8 | 407.4 → 333.5 | 22/26 → 23/35 |

Across both blocks all ten A Settings returns started five lighting transitions, and all ten B returns started zero. Focus returned to the manager link every time. The form and list share one full-screen manager and do not change dock visibility. Treat the form results as a variability check. On Settings the median count of long spans in the second block remained 5.5, and the B peak still reached 336.0 ms. The change removes a repeatable render cost. Long frames remain.

For the next investigation, separate the outgoing route capture (median 168.5 ms between View Transition start and the update callback on B) from the remaining post-ready submission. The latter still overlapped 178.9 ms of the next sync wait. Inspect outgoing document raster and WebView capture work before changing motion or materials. Keep the episode trigger focus fix.

Local evidence is under ignored `.tmp/return-trace/`. Run `python .tmp/return-trace/webreport.py webquiet-1798538870513 webSF-1798538967611`, `python .tmp/return-trace/ab.py root-1798538559056 rootNative-1798538637904 edge-1798538450579` and `python .tmp/return-trace/producer.py trace-1798538131320 sf-1798538228343 sched-1798538329262`. Each device pass checked foreground, device, installed APK, WebView, refresh, transport and seven non-cache file hashes. The phone finished on normal Home with glass on, no overlay, no ADB forwards and unchanged user state and backup. No APK installation, release action or system changes.

## Android route return — old frame capture and dock padding, 2026-12-29

The reference B includes the stable phone layout markers above. D also sets the dock style attribute before child layout effects. Each trial loaded a production mobile bundle in the same Android 15 debug WebView, using the in-memory fixture and native Back. We alternated builds after a discarded warm-up. The phone remained on APK `832B4C7C0AA0`, WebView 131.0.6778.260 and 60 Hz. HAL readings were cool despite a reported thermal status of 3. All timings below are independent medians in ms. Frame spans go from intended vsync to frame completion. The submission interval runs from issue of draw commands to submission completion. Its overlap with the following sync wait is counted only once.

### Outgoing page

In `webDraw-1798540114568`, four B returns had four document raster tasks each before the update callback. Of the 160.7 ms from transition start to that callback, the request-to-copy interval was 79.4 ms and the Skia copy itself took 2.9 ms. The WebView draw took 90.2 ms. RenderThread spent 69.1 ms asleep before a wake from the app GPU thread. Raster flushes occupied 53.3 ms of GPU-thread CPU time within those waits. These intervals overlap. Renderer layer IDs identify task counts only. The decoder IDs do not justify assigning individual flushes to elements.

Isolating the app layer left two tasks. Giving the switches separate layers localized the two repaints to their decorative outlines. An experimental build R combined an app opacity hint on the list with two inset borders. The old-page tasks disappeared and capture fell to 79.4 ms, but the post-ready submission rose from 167.6 to 228.2 ms. Missing wakes excluded one post-ready scheduling breakdown per build. The untraced block `webquiet-1798540217149` confirmed a peak increase from 265.2 to 293.6 ms on six returns per build. After visiting the form, `webSF-1798540318019` also showed an increase from 252.6 to 297.4 ms with a presentation gap of 247.7 → 356.6 ms. Removed the experimental CSS and its implementation-specific test. The original switch outlines, focus, shadow and motion remain.

### Settings layout

An interrupted inline SVG probe contained only control samples. In the completed `webDraw-1798540547877` diagnostic, all four list and eleven Settings icon bounds matched between external and local references. Local references removed two dock repaint regions but left a large Settings repaint. Longest submission was 193.3 → 199.7 ms and the presentation gap was 291.8 → 319.3 ms, three visits per arm. Kept the existing sprite.

The previous layout fix kept the phone and form-factor markers present, but the parent's layout effect still applied `data-bottom-nav` after `PageScroll` set the offset and restored focus. Both browser engines observed 32 px bottom padding at focus versus 100 px before leaving Settings. In the phone diagnostic `webDraw-1798540686082`, moving just the dock style earlier removed a 14.7 ms style recalculation between the end of the update callback and `ready`. That interval fell from 17.6 to 2.7 ms. With the normal sprite, the median Settings scroll layer task count through the longest submission fell from 11 to 6. An extra arm combining the timing change with local icons also had 6. The final change in `AppContent` uses `useInsertionEffect` for that root attribute alone. It reads no component refs or geometry. The CSS file in B and D is identical (`index-i3stKQ6E.css`).

### Compiled dock timing check

The reference chunk was `App-DIEfEYEk.js`, the corrected one `App-Cc2tLsnf.js`. Checked both bundles against their integrity manifests. Native timing used no frame polling. The quiet blocks used no View Transition wrapper, WebView trace or Perfetto. SurfaceFlinger blocks matched each app frame to an ordered main-surface buffer via its acquire fence and GPU completion. “Back to present” ends at the buffer containing the longest submission. “Gap” is the interval from the preceding presentation to that buffer. These are timing bounds on what was visible.

| Path and sampling | Visits per build | Peak frame B → D | Longest submission B → D | Back to present B → D | Gap B → D |
| --- | ---: | ---: | ---: | ---: | ---: |
| List → Settings, quiet | 6 | 246.7 → 200.7 | 205.9 → 179.4 | — | — |
| Form → list, surface | 4 | 140.3 → 156.4 | 120.5 → 136.2 | 378.3 → 382.7 | 182.5 → 212.0 |
| List → Settings after form, surface | 4 | 248.7 → 191.2 | 199.2 → 162.6 | 576.6 → 526.3 | 296.7 → 299.6 |
| Form → list, quiet after scrolling Settings | 4 | 137.2 → 152.5 | 124.0 → 136.8 | — | — |
| List → Settings, quiet after scrolling Settings | 4 | 267.5 → 212.4 | 229.1 → 176.9 | — | — |
| List → Settings, full draw trace | 4 | 268.3 → 217.3 | 214.3 → 186.2 | 626.1 → 551.3 | 385.4 → 313.8 |

The direct quiet block had 33/51 → 32/62 spans of at least 50 ms. Both medians were five long spans per return. Entering the list from Settings was mixed at 130.1 → 144.3 ms in that block and 136.2 → 134.9 ms in the surface block. The form and list both hide the dock, so their Back path never changes this attribute. The slower form-to-list sample and almost unchanged Settings presentation gap in the lighter trace limit any general claim about smoothness.

On all four full D traces the dock attribute was already set at the initial scroll assignment. The post-callback style recalculation fell from 15.5 to 0 ms. From callback through the end of the longest submission, the 993 × 3046 scroll-layer repaint and two smaller dock repaints appeared in all four B and no D samples. Median renderer raster tasks were 37 → 30 overall and 11 → 6 in the scroll layer. The outgoing shadow still accounted for 15 tasks per return. One D sample lacked a scheduler wake for the post-ready draw, so the wake breakdown uses four B and three D draws. One unrelated list entry on B failed the native timestamp guard. All eight Back presentations matched.

In that breakdown the post-ready WebView draw was 211.3 → 171.9 ms and RenderThread sleep followed by a GPU-thread wake was 183.8 → 136.5 ms. Across all eight captures, four document tasks remained per return before the update. D still spent 80.9 ms between request and copy and 4.0 ms copying. The earlier dock style applies after capture, so the 181.3 → 162.3 ms difference in old capture cannot be attributed to this fix. On D the longest submission overlapped 159.6 ms of the next sync wait, with the peak one or two rows later. Do not add the waits or infer a hardware limit.

### Repeated form returns

The scrolled quiet block restored the exact 120 CSS px offset and manager link focus on all eight measured Settings returns. To recheck the slower form → list step, the last quiet block opened the form twice without leaving the same list, verifying an absent dock and attribute before and after each Back. Four list visits per build produced these medians.

| Return | Peak frame B → D | Longest submission B → D |
| --- | ---: | ---: |
| First form → list | 153.3 → 145.2 | 139.2 → 129.3 |
| Second form → list | 101.7 → 129.1 | 90.9 → 89.3 |
| List → Settings after both | 257.7 → 199.3 | 197.2 → 163.7 |

On the second return, D samples 2 and 3 peaked three rows after the longest submission, with 49.5 and 65.9 ms between intended and actual vsync. D sample 5 peaked one row later with a 101.0 ms sync wait. The difference in frame peaks cannot be explained by the longest submission alone. This control does not establish a cause. The form → list path and residual long frames remain open. A useful next capture would match the first four native rows of both consecutive form returns to surface buffers, even when the first row itself is the longest.

Across all five B/D comparisons the dock marker was present at focus on 22/22 D Settings returns and absent on 22/22 B returns. All kept the phone markers, both 265 ms page animations, 180 ms Settings fade, 78% dock, centered lens, trigger focus and no extra lighting starts. The phone returned to Home with glass on, seven non-cache file hashes unchanged, no overlay and no ADB forwards. No installation, WebView update, display or thermal change.

Reproduce the analysis from the project root using the ignored timing records. The harnesses verify the chunk names and the installed APK before comparisons.

```powershell
python .tmp/return-trace/both.py webDraw-1798540114568
python .tmp/return-trace/both.py webDraw-1798541090962
python .tmp/return-trace/stages.py webDraw-1798540547877 webDraw-1798540686082 webDraw-1798541090962
python .tmp/return-trace/dock.py webquiet-1798540847045 webSF-1798540954992 webDraw-1798541090962 webPairquiet-1798541189407 webPairquiet-1798541348652
python .tmp/return-trace/timeline.py webSF-1798540954992 webDraw-1798541090962
python .tmp/return-trace/form_visits.py webPairquiet-1798541189407 webPairquiet-1798541348652
```

## Consecutive form returns and Settings repaint, 2026-12-29

### Where the delay appeared

In the previous quiet sample `webPairquiet-1798541348652`, D visits 2 and 3 had their longest submissions in row 1 (84.4 and 94.2 ms). In row 3 the sync waits were 62.6 and 81.5 ms. Row 4 started 49.5 and 65.9 ms late and had the largest frame spans. Visit 5 peaked in row 3 after a 101.0 ms sync wait. There are no presentation fences in this quiet sample.

For a separate check, `repeat-sf.mjs` ran native Back twice from the add form on the same list, then once from the list to Settings. The two builds were the previously measured B and D. `webSF-1798542270145` matched every row of all 24 measured returns by GPU completion to a unique main-surface acquire fence. The match requires ordered dequeue, submission, queue, latch and presentation, consecutive surface frame numbers and changing buffer IDs. It accepts a longest submission in row 1. Neither form return had a dock. All eight Settings returns restored focus and both animations completed.

| Path | Visits per build | Peak native span B to D (ms) | Largest adjacent presentation gap B to D (ms) |
| --- | ---: | ---: | ---: |
| First form return | 4 | 137.3 to 146.3 | 223.2 to 224.4 |
| Second form return | 4 | 107.5 to 98.5 | 154.1 to 145.9 |
| Settings after both | 4 | 278.3 to 181.6 | 302.8 to 184.4 |

On seven of eight second returns the largest frame span was in row 4, which reached the screen only 16.5 to 33.1 ms after row 3. The largest presentation gap was before row 2 or 3 in all eight. In D visit 1 the first four surface frames 7248 through 7251 were presented at 162.9, 300.4, 316.9 and 333.5 ms from Back. A single frame span can include waits on earlier work. The previous second-visit slowdown did not repeat in this sample. The first-visit native increase remains a caveat. The gap between adjacent measured presentations excludes the time until the first buffer and cannot establish when specific pixels became visible.

### Work after the main submission

On the four D Settings captures in `webDraw-1798541090962`, shared image creation and raster flushes overlapped the longest submission for medians of 54.3 and 86.5 ms respectively. The corresponding values in the last three submissions' combined window were 1.1 and 48.0 ms. Those intervals overlap the native spans. No cost is assigned to a layer using dimensions or unmatched raster IDs. Nine of the remaining renderer tasks on every visit belonged to the document and dock layers. Four or five more belonged to the scroll viewport. The fade layer covers the viewport but excludes the background and dock.

The first diagnostic `webDraw-1798542453968` changed the capture element, a body opacity hint, or both. All three reduced final work but two increased the peak and the scope would extend beyond Settings. The narrower `webDraw-1798542570432` compared D, a Settings-only body capture (H) and a compositing hint on the active Android phone Settings app container (I). The run stopped at the pre-input page guard before visit 8. It retained two D, two H and three I returns. The specific failed predicate was unavailable. Later checks waited for transient notices and kept every foreground, route, glass and overlay guard. No results from the interrupted visit were used.

The two H samples had a median maximum presentation gap of 385.5 ms versus 278.6 ms on D. I removed all nine document and dock tasks at the end in each of three traces, though two I traces had extra viewport tasks during the main draw. On `webquiet-1798542725279`, the median longest submission among the final three rows fell from 75.8 to 35.0 ms and the peak over the whole return was 193.3 to 196.3 ms. Excluded I visit 7 for invalid native timing. Browser checks at 320 and 393 CSS px showed identical pixels for D and I before, during and after Back. Both widths showed a changed shadow with an experimental narrower outgoing box, so it was discarded before device testing.

### Why the restricted app layer was also removed

The first compiled trial (I, `App-CG_WQ-4U.js`) used the hint whenever Android phone Settings was active. After a warm-up the direct block `webquiet-1798542967123` had four visits per build. The median peak among the final three rows was 98.9 to 48.7 ms. In `webSF-1798543040112` after visiting the form, the largest of the last three presentation gaps went from 123.1 to 33.0 ms, yet the buffer with the longest submission was presented at 483.3 to 523.2 ms from Back. On the form return the peak was 138.4 to 131.3 ms and the largest presentation gap 198.2 to 189.7 ms.

In `webDraw-1798543269465` with Settings scrolled 120 px, I eliminated all nine late document and dock tasks on four returns. The scroll viewport still had work and the full peak moved from 237.6 to 242.3 ms. One unrelated I entry failed timestamp validation. In the small ordinary tab check `webTabsquiet-1798543171670` (two warmed circuits each), both the Settings and Home peak medians increased, from 119.7 to 146.3 and 132.3 to 145.0 ms. A planned reverse-order repeat did not launch due to a mistyped local script name. The samples do not establish a general tab regression. The next trial excluded ordinary tab switches.

In J (`App-DoOY4G-t.js`, `index-Dp5MTYlv.css`), `AppContent` marked the document on an Android phone when the last committed route was the manager and the new route was Settings. Leaving the path or phone layout removed the marker. The app received an opacity hint under normal motion with CSS View Transition support. This created a stacking context until departure.

The control D is the saved production bundle with the earlier padding fix. Both mobile bundles use the same installed APK and in-memory fixtures. The timing harness checks the actual loaded App and CSS asset names, source and destination, manager heading, link focus, dock marker, centered lens, glass and completed animations. Results below exclude warm-ups. The final three rows are a consistent way to sample late work without a tracing wrapper. They can include overlapping waits. Gaps are measured between actual consecutive presentations, and the last buffer can follow the animation's finish.

| Warm visits per build | Path | Median peak span D → J (ms) | Median peak over the final three rows (ms) |
| --- | --- | ---: | ---: |
| 4 | Direct Back to Settings, no trace | 207.5 → 207.1 | 96.6 → 54.5 |
| 2 | Form → list, full trace | 175.8 → 168.3 | 73.3 → 65.3 |
| 2 | List → scrolled Settings, full trace | 260.3 → 239.8 | 126.5 → 62.0 |

In `webquiet-1798543493893`, spans of at least 50 ms increased from 21/40 to 24/37. The interrupted session saved two complete pairs per build in `webDrawPair-1798543565167`. The late document and dock count fell from nine to zero in both J traces. The median largest presentation gap increased from 280.7 to 313.7 ms even though the last three gaps improved (largest gap 123.9 to 66.0 ms). The main submission still had 15 outgoing shadow tasks.

To test the cost of removing the layer, each trial first opened the manager and pressed native Back. The test waited for Settings to settle before tapping Home, which had no cached page yet. In `webTabsquiet-1798543790435`, all eight measured visits completed two four-tab circuits with a centered lens, hidden inert tabs, and the marker gone from the first tap onward. Excluded J visit 3 from first-exit timing due to invalid native timestamps. The median first Home peak rose from 160.6 to 209.8 ms. The later, warmed Home peak fell from 120.5 to 98.7 ms. Channel, Library and Settings on the warmed circuit measured 71.4 → 114.8, 87.8 → 93.3 and 93.6 → 114.3 ms. The marker was absent in both arms on that circuit, so these differences do not isolate the cost of the hint.

A pilot that only tapped Home timed out reloading the wrong route on the next visit. It contained just the warm-up. After explicitly reopening Settings before reload, `webExitquiet-1798544028324` repeated the first exit in the reverse order JDDJ DJJD JDDJ. On six visits per build the first Home peak rose from 149.6 to 197.0 ms and the longest submission from 90.6 to 147.9 ms. Counts of spans at least 50 ms fell from 48/128 to 40/143. The repeated peak increase outweighs the late improvement on Back for this trial.

In `webDraw-1798544193275`, all arms used the same J bundle with a temporary style applied before entry. The control suppressed the app hint. A background-only hint and app isolation were each tested twice. They left five and nine late document or dock tasks respectively, versus nine on the control. Their final three rows peaked at 92.2 and 82.4 ms versus 76.3 ms. Neither justified a product change. Browser tests also exposed activation of J on a forward hash change and after disabling reduced motion following a motion-free return. Removed the route marker, insertion effect and extra app hint. Kept the existing Settings viewport hint and original shadow.

### Keeping the route group description stable at focus

In both browser engines D restored the expected scroll offset, link focus and bottom inset, but the focused link's accessible description was a generic hint. The group count replaced the hint after two asynchronous reads, even after a group had just been turned off. The manager had already rendered the confirmed count.

N (`App-CZcyfNWz.js`) uses the same CSS as D (`index-i3stKQ6E.css`). On a departure to Settings, `RouteSettings` saves just the displayed count in the bounded in-memory page record. An unfinished write or incomplete snapshot supplies no count. `MobileRouteLink` uses the count during the first read and clears it from page memory on mount. A fresh result takes precedence. An error restores the generic hint. No route names or configurations are copied. All tests used the normal app code and fixture data.

The direct block `webCountquiet-1798544505468` used the order DNND NDDN after warm-up. The untraced probe checked the text at the focus event and again after settling. It also tapped Home for the same first-exit check as J. In four returns per build, the description agreed with the manager at focus on 0/4 D and 4/4 N. All eight matched after settlement. The median peak frame span on entry was 116.3 → 108.1 ms, direct Back 157.5 → 152.8 ms, last three Back rows 102.4 → 83.2 ms and first Home exit 188.8 → 176.7 ms. Spans of at least 50 ms during Back were 24/51 → 25/53. This small sample establishes a label fix. It cannot establish smooth animation.

In `webDrawPair-1798544622561` the test started 120 CSS px down Settings, opened the manager, visited Add and used native Back twice. Four visits per build after warm-up yielded all 16 ordered surface matches. All eight Settings returns restored the 120 px offset, manager link focus, dock padding marker and both 265 ms animations with the original 32 px shadow. The label again matched at focus on 0/4 D and 4/4 N. The phone also completed eight tab changes on N, with a centered lens, active destination and hidden inert siblings.

| Traced path | Median peak span D → N (ms) | Median largest adjacent presentation gap D → N (ms) | Median Back to presentation of longest submission D → N (ms) |
| --- | ---: | ---: | ---: |
| Add → list | 149.3 → 152.2 | 195.5 → 222.1 | 415.1 → 410.2 |
| List → Settings | 218.4 → 245.4 | 334.6 → 278.0 | 566.0 → 586.1 |

The Settings native peak increased in this block even though the largest adjacent presentation gap decreased. In N visits 2 and 5 the first submission starting after ready lasted about 13 and 12 ms and preceded the longest submission. The corresponding buffers reached the screen 384 and 284 ms after Back. The longest submissions reached it at 605 and 482 ms. Those intermediate presentations split the gap. An earlier buffer alone does not establish that the incoming page appeared earlier. In visits 2 and 3 an additional viewport repaint covered 993 × 3046 device pixels. N visits 5 and 8 had no such repaint. A large repaint also occurred on D visit 4. These observations do not uniquely identify the cause.

All eight old-page captures had four document raster tasks, with the capture interval at 183.7 → 184.3 ms. After ready, the longest submission measured 176.8 → 178.5 ms and overlapped the next sync wait by 158.8 → 155.9 ms. Exclude D visits 4 and 6 and N visit 8 from the post-ready scheduler breakdown due to missing wake matches. D visit 1 had 15 unresolved layer labels. Do not treat these as zero shadow tasks or as a match by size. The late dock and document work remains. No new layer, motion, opacity or outline change is retained.

`first_draw.py` matched the draw enclosing the Skia copy, the first submission starting after ready, and the longest submission to ordered main-surface presentations. In D visit 6 and N visits 2 and 5 the first post-ready WebView draw ended **before** the first mapped scroll viewport task and first recorded tree activation after the update. The main draw began after both events in every visit. Using just the first post-ready presentation gives 554.4 → 478.5 ms from Back. Using the two presentations enclosing the copy and main draws gives a 350.2 → 344.1 ms interval, including intermediate buffers. Neither interval identifies the pixels on screen. The two extra early frames in N explain why the smaller maximum gap needs a separate check.

In `webPairquiet-1798544888537`, the same scrolled path ran without WebView or system tracing, frame polling or a transition wrapper. Order after warm-up was NDDN DNND. Four visits per build gave median entry peaks of 101.4 → 95.6 ms, Add → list 136.9 → 154.9 ms and list → Settings 199.1 → 196.4 ms. Spans of at least 50 ms on Settings increased from 20/45 to 23/42. The form and list share one manager, and the Settings count is saved only when the manager is left. The slower form result and the conflicting traced peaks rule out a general speedup claim. Across the three final blocks, all 12 N Settings returns had the correct description at focus versus none of the 12 D returns. All 16 scrolled visits across both builds restored 120 CSS px. The comparison supports retaining the count for accessibility.

The user accepted the current behavior as usable and asked to skip further performance optimization. This investigation is closed unless the user explicitly reopens it. Intermittent long frames remain and are documented above. No claim of smooth or dropped-frame-free navigation is made. The installed APK is unchanged at `832B4C7C0AA0`. WebView 131.0.6778.260 and 60 Hz remained unchanged. The phone finished on Home with glass on, all seven non-cache file hashes unchanged, no overlay and no ADB forwards.

Run these local analyses from the project root. The inputs and harnesses are in the ignored scratch directory. Each timing script discards visit zero.

```powershell
python .tmp/return-trace/final_frames.py webquiet-1798543493893 webDrawPair-1798543565167 webTabsquiet-1798543790435 webExitquiet-1798544028324
python .tmp/return-trace/exit_result.py webDraw-1798544193275 webCountquiet-1798544505468
python .tmp/return-trace/final_frames.py webCountquiet-1798544505468 webDrawPair-1798544622561 webPairquiet-1798544888537
python .tmp/return-trace/count_result.py webCountquiet-1798544505468 webDrawPair-1798544622561 webPairquiet-1798544888537
python .tmp/return-trace/first_draw.py webDrawPair-1798544622561
python .tmp/return-trace/both.py webDrawPair-1798544622561
```
