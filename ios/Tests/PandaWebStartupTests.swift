#if os(iOS)
import UIKit
import WebKit
import XCTest
@testable import MuFlow

final class PandaWebStartupTests: XCTestCase {
  #if DEBUG
  // The silent fixture has two six-second fragmented MP4 segments.
  private func writeSegments(to root: URL) throws {
    let file = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "resume", withExtension: "mp4"))
    let clip = try Data(contentsOf: file)
    let moof = Data("moof".utf8)
    let first = try XCTUnwrap(clip.range(of: moof)).lowerBound - 4
    let second = try XCTUnwrap(clip.range(of: moof, options: .backwards)).lowerBound - 4
    try clip[..<first].write(to: root.appendingPathComponent("init.mp4"))
    try clip[first..<second].write(to: root.appendingPathComponent("one.m4s"))
    try clip[second...].write(to: root.appendingPathComponent("two.m4s"))
  }

  @MainActor
  private func waitFor(_ view: WKWebView, _ predicate: String, seconds: Double = 25) async throws -> Bool {
    let deadline = Date().addingTimeInterval(seconds)
    while Date() < deadline {
      if (try? await view.evaluateJavaScript(predicate)) as? Bool == true { return true }
      try await Task.sleep(nanoseconds: 100_000_000)
    }
    return false
  }

  @MainActor
  func testBackgroundPageRecoveryAfterTermination() async throws {
    // Keep the app and its real loopback bridge. No catalogue traffic is needed.
    let controller = WebShellViewController { configuration in
      configuration.userContentController.addUserScript(WKUserScript(source: """
        const originalFetch = window.fetch.bind(window);
        window.fetch = (input, options) => {
          const url = new URL(input.url || input, location.href);
          if (url.origin !== location.origin || url.pathname === '/__panda/fetch')
            return Promise.resolve(new Response('', { status: 404 }));
          return originalFetch(input, options);
        };
        """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
    let previous = scene.windows.first(where: { $0.isKeyWindow })
    let window = UIWindow(windowScene: scene)
    let delegate = SceneDelegate()
    delegate.window = window
    window.rootViewController = controller
    window.makeKeyAndVisible()
    defer { window.isHidden = true; window.rootViewController = nil; previous?.makeKeyAndVisible() }
    let view = try XCTUnwrap(controller.view.subviews.compactMap { $0 as? WKWebView }.first)
    let app = "!!document.querySelector('.app[data-mobile]')"
    let settings = "location.hash === '#/settings' && !!document.querySelector('.settings__body .switch')"
    guard try await waitFor(view, app) else { return XCTFail("The local app did not start") }
    _ = try await view.evaluateJavaScript("window.originalPage = true; location.hash = '#/settings'")
    guard try await waitFor(view, settings) else { return XCTFail("Settings did not open") }
    let originalPort = try XCTUnwrap(view.url?.port)

    delegate.sceneWillResignActive(scene)
    delegate.sceneDidEnterBackground(scene)
    delegate.sceneDidBecomeActive(scene)
    _ = try await view.evaluateJavaScript("""
      window.MuFlowNative.ensureNetwork(window.__PANDA_NATIVE__.token).then(ok => window.checked = ok); true
      """)
    let preserved = try await waitFor(view, "window.checked && window.originalPage && \(settings)")
    XCTAssertTrue(preserved, "A normal background return must leave the document intact")

    // Inject the public delegate callback instead of killing an unrelated
    // simulator process. Lose the listening socket at the same time.
    delegate.sceneWillResignActive(scene)
    delegate.sceneDidEnterBackground(scene)
    controller.simulateSocketLoss()
    controller.webViewWebContentProcessDidTerminate(view)
    controller.webViewWebContentProcessDidTerminate(view)
    try await Task.sleep(nanoseconds: 300_000_000)
    let unchanged = try await view.evaluateJavaScript("window.originalPage === true && \(settings)")
    XCTAssertEqual(unchanged as? Bool, true, "Never rebuild a page in the background")
    delegate.sceneDidBecomeActive(scene)
    guard try await waitFor(view, "!window.originalPage && location.search === '' && \(settings)") else {
      return XCTFail("The foreground return must restore Settings after the socket has recovered")
    }
    XCTAssertEqual(view.url?.port, originalPort)
    XCTAssertTrue(controller.view.subviews.compactMap { $0 as? UIButton }.isEmpty)
    _ = try await view.evaluateJavaScript("""
      window.MuFlowNative.ensureNetwork(window.__PANDA_NATIVE__.token).then(ok => window.checked = ok); true
      """)
    let bridgeWorks = try await waitFor(view, "window.checked === true")
    XCTAssertTrue(bridgeWorks, "The restored page must still have a working native bridge")

    controller.webViewWebContentProcessDidTerminate(view)
    guard try await waitFor(view, "!window.checked && !location.hash && \(app)") else {
      return XCTFail("A second immediate process loss should open Home")
    }
    controller.webViewWebContentProcessDidTerminate(view)
    for _ in 0..<50 {
      if controller.view.subviews.contains(where: { $0 is UIButton }) { break }
      try await Task.sleep(nanoseconds: 100_000_000)
    }
    let retry = try XCTUnwrap(controller.view.subviews.compactMap { $0 as? UIButton }.first)
    retry.sendActions(for: .touchUpInside)
    let replacement = try XCTUnwrap(controller.view.subviews.compactMap { $0 as? WKWebView }.first)
    XCTAssertFalse(view === replacement)
    let ready = try await waitFor(replacement, app)
    XCTAssertTrue(ready, "Retry must work without closing the application")
    XCTAssertNil(retry.superview)
  }

  @MainActor
  func testPackagedPlayerResumesBufferedHLS() async throws {
    guard UIDevice.current.userInterfaceIdiom == .pad else { throw XCTSkip("iPad MediaSource") }
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    let bundle = try XCTUnwrap(Bundle.main.url(forResource: "WebBundle", withExtension: nil))
    try FileManager.default.copyItem(at: bundle, to: root)
    defer { try? FileManager.default.removeItem(at: root) }
    try writeSegments(to: root)
    let fixture = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "ipad-resume", withExtension: "js"))
    let script = try String(contentsOf: fixture, encoding: .utf8)
    let controller = WebShellViewController { configuration in
      configuration.userContentController.addUserScript(WKUserScript(source: script,
        injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    controller.fixtureWebRoot = root
    let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
    let previous = scene.windows.first(where: { $0.isKeyWindow })
    let window = UIWindow(windowScene: scene)
    window.rootViewController = controller
    window.makeKeyAndVisible()
    defer { window.isHidden = true; window.rootViewController = nil; previous?.makeKeyAndVisible() }
    let view = try XCTUnwrap(controller.view.subviews.compactMap { $0 as? WKWebView }.first)
    func report(_ phase: String) async {
      let status = try? await view.evaluateJavaScript("""
        (() => {
          const f = window.resumeTest, v = f?.video;
          return JSON.stringify({mse: typeof MediaSource, reads: f?.reads, loads: f?.loads, before: f?.before,
            ready: v?.readyState, mseURL: v?.currentSrc.startsWith('blob:'), paused: v?.paused,
            error: v?.error?.code, saved: f?.saved, time: v?.currentTime, duration: v?.duration,
            network: v?.networkState, spinners: f?.spinners,
            buffered: v && Array.from(v.buffered, (_, i) => [v.buffered.start(i), v.buffered.end(i)]),
            ranges: f?.source && Array.from(f.source.sourceBuffers, b =>
              Array.from(b.buffered, (_, i) => [b.buffered.start(i), b.buffered.end(i)])),
            movedAtMs: f?.movedAtMs, events: f?.events, requests: f?.requests?.map(({status, length}) => ({status, length})),
            msSinceTap: f?.tapped && Math.round(performance.now() - f.tapped)});
        })()
        """)
      print("iPad buffered HLS \(phase) \(status as? String ?? "unavailable")")
    }
    guard try await waitFor(view, """
      !!window.resumeTest && (() => {
        const v = resumeTest.video = document.querySelector('.player__video');
        return !!v && v.currentSrc.startsWith('blob:') && v.currentTime > 0.2 &&
          v.buffered.length > 0 && v.buffered.end(0) > 11;
      })()
      """) else {
      await report("startup")
      return XCTFail("The packaged iPad player did not buffer both segments through MediaSource")
    }
    _ = try await view.evaluateJavaScript("resumeTest.video.currentTime = 4.5")
    guard try await waitFor(view, "!resumeTest.video.seeking && resumeTest.video.currentTime > 4.6") else {
      return XCTFail("Could not seek before locking")
    }
    _ = try await view.evaluateJavaScript("document.querySelector('.player__play').click()")
    guard try await waitFor(view, "resumeTest.video.paused && !!document.querySelector('.player[data-paused]')") else {
      return XCTFail("The production Pause button did not pause")
    }
    _ = try await view.evaluateJavaScript("""
      resumeTest.lock();
      resumeTest.video.removeAttribute('src');
      resumeTest.video.load();
      """)
    guard try await waitFor(view, "resumeTest.video.readyState === 0") else {
      return XCTFail("The media element was not discarded")
    }
    _ = try await view.evaluateJavaScript("resumeTest.visible(true)")
    try await Task.sleep(nanoseconds: 300_000_000)
    let paused = try await view.evaluateJavaScript("""
      resumeTest.video.paused && !document.querySelector('.player__bigplay').disabled &&
        Number(document.querySelector('.player .seek').getAttribute('aria-valuenow')) === Math.floor(resumeTest.saved)
      """)
    XCTAssertEqual(paused as? Bool, true)
    // Measure in the page. An XCTest log flush between a time sample and
    // Pause can otherwise let the 12-second fixture run all the way to EOF.
    _ = try await view.evaluateJavaScript("""
      resumeTest.playAndMeasure = (advance, limitMs, pauseAtBoundary) => {
        const f = resumeTest, v = f.video;
        f.movedAtMs = null;
        f.tapped = performance.now();
        document.querySelector('.player__bigplay').click();
        const sample = () => {
          const elapsed = performance.now() - f.tapped;
          if (v.error || v.ended) return;
          if (!v.paused && !v.seeking && f.movedAtMs === null && elapsed <= limitMs &&
              v.currentTime > f.saved + advance && v.currentTime < f.saved + limitMs / 1000) {
            f.movedAtMs = elapsed;
          }
          if (pauseAtBoundary && !v.paused && !v.seeking && v.currentTime > 6.2) {
            document.querySelector('.player__play').click();
            return;
          }
          if (pauseAtBoundary || (f.movedAtMs === null && elapsed < limitMs)) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      };
      resumeTest.playAndMeasure(0.2, 1800, true);
      """)
    let moving = try await waitFor(view, "resumeTest.movedAtMs > 0 && resumeTest.movedAtMs <= 1800", seconds: 1.8)
    await report("after Play")
    XCTAssertTrue(moving, "Play must resume from memory before another lookup")
    let crossed = try await waitFor(view, """
      resumeTest.video.currentTime > 6.2 && resumeTest.video.currentTime < 10 && !resumeTest.video.error &&
        !resumeTest.video.ended && resumeTest.video.paused && !!document.querySelector('.player[data-paused]')
      """, seconds: 4)
    await report("after boundary")
    XCTAssertTrue(crossed, "Playback must cross the next segment without provider access")
    guard crossed else { return }

    // A second pause can lose the decoded ranges without closing MediaSource.
    // The loader must retain reusable bytes even after the first restoration.
    _ = try await view.evaluateJavaScript("""
      resumeTest.saved = resumeTest.video.currentTime;
      resumeTest.visible(false);
      resumeTest.evict();
      """)
    guard try await waitFor(view, "resumeTest.evicted === true", seconds: 3) else {
      return XCTFail("Could not evict the decoded ranges")
    }
    _ = try await view.evaluateJavaScript("""
      resumeTest.visible(true);
      resumeTest.playAndMeasure(0.5, 2000, false);
      """)
    let replayed = try await waitFor(view, """
      !resumeTest.video.error && resumeTest.movedAtMs > 0 && resumeTest.movedAtMs <= 2000
      """, seconds: 2)
    await report("after range eviction")
    XCTAssertTrue(replayed, "The second Play must also recover from memory")
    let uninterrupted = try await view.evaluateJavaScript("""
      resumeTest.spinners === 0 && resumeTest.reads === resumeTest.before[0] && resumeTest.loads === resumeTest.before[1]
      """)
    XCTAssertEqual(uninterrupted as? Bool, true, "No new lookup, segment load or spinner during local resume")
  }

  @MainActor
  func testNativeHLSAfterSocketLoss() async throws {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: root) }
    try writeSegments(to: root)
    try """
      <!doctype html><video muted playsinline></video>
      <script>
      const video = document.querySelector('video');
      const key = window.__PANDA_NATIVE__.token;
      const playlist = ['#EXTM3U', '#EXT-X-VERSION:7', '#EXT-X-TARGETDURATION:6',
        '#EXT-X-MAP:URI="' + location.origin + '/init.mp4"', '#EXTINF:6,', location.origin + '/one.m4s',
        '#EXTINF:6,', location.origin + '/two.m4s', '#EXT-X-ENDLIST'].join('\\n');
      fetch('/__panda/playlist', { method: 'POST', body: playlist, headers: { 'X-Panda-Token': key } })
        .then(r => r.json()).then(({id}) => {
          video.src = '/__panda/playlist/' + key + '/' + id + '.m3u8';
          video.play();
        });
      </script>
      """.write(to: root.appendingPathComponent("index.html"), atomically: true, encoding: .utf8)
    let controller = WebShellViewController()
    controller.fixtureWebRoot = root
    let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
    let previous = scene.windows.first(where: { $0.isKeyWindow })
    let window = UIWindow(windowScene: scene)
    window.rootViewController = controller
    window.makeKeyAndVisible()
    defer { window.isHidden = true; window.rootViewController = nil; previous?.makeKeyAndVisible() }
    let view = try XCTUnwrap(controller.view.subviews.compactMap { $0 as? WKWebView }.first)
    guard try await waitFor(view, "typeof video !== 'undefined' && video.videoWidth > 0 && video.currentTime > 0.2", seconds: 65) else {
      let status = try? await view.evaluateJavaScript("""
        JSON.stringify({ready: video.readyState, paused: video.paused, error: video.error?.code, time: video.currentTime})
        """)
      print("Native HLS startup \(status as? String ?? "unavailable")")
      return XCTFail("Native HLS did not start")
    }
    _ = try await view.evaluateJavaScript("video.pause(); window.saved = video.currentTime;")
    controller.simulateSocketLoss()
    _ = try await view.evaluateJavaScript("""
      window.MuFlowNative.ensureNetwork(key).then(ok => { window.ready = ok; }); true
      """)
    guard try await waitFor(view, "window.ready && video.paused && video.currentTime === saved") else {
      return XCTFail("The IPC repair did not preserve the paused HLS clock")
    }
    _ = try await view.evaluateJavaScript("""
      video.addEventListener('loadedmetadata', () => {
        video.currentTime = Math.max(saved, 5);
        video.play();
      }, { once: true });
      video.load();
      """)
    let resumed = try await waitFor(view, "video.videoWidth > 0 && video.currentTime > 6.2 && !video.paused && !video.error")
    XCTAssertTrue(resumed, "The original playlist must still play across the segment boundary")
  }
  #endif

  @MainActor
  func testProductionWebViewStartsAndFitsTheDevice() async throws {
    try await verifyStartup(profile: "current", script: nil)
  }

  @MainActor
  func testProductionWebViewStartsWithIOS15RuntimeCapabilities() async throws {
    try await verifyStartup(profile: "iOS15", script: Self.ios15Capabilities)
  }

  @MainActor
  private func verifyStartup(profile: String, script: String?) async throws {
    let controller = WebShellViewController { configuration in
      if let script { configuration.userContentController.addUserScript(WKUserScript(source: script,
        injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
    }
    let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
    let previous = scene?.windows.first(where: { $0.isKeyWindow })
    let window = scene.map { UIWindow(windowScene: $0) } ?? UIWindow(frame: UIScreen.main.bounds)
    window.rootViewController = controller
    window.makeKeyAndVisible()
    defer { window.isHidden = true; window.rootViewController = nil; previous?.makeKeyAndVisible() }
    controller.loadViewIfNeeded()
    let webView = try XCTUnwrap(controller.view.subviews.compactMap { $0 as? WKWebView }.first)
    let deadline = Date().addingTimeInterval(45)
    var ready = false
    while Date() < deadline {
      ready = (try? await webView.evaluateJavaScript("document.querySelector('.app') !== null")) as? Bool ?? false
      if ready { break }
      try await Task.sleep(nanoseconds: 100_000_000)
    }
    if !ready {
      let message = try? await webView.evaluateJavaScript("document.body.innerText")
      XCTFail("Production WebView did not start: \(message ?? "no page")")
      return
    }
    let rawGeometry = try await webView.evaluateJavaScript("""
      ({viewport: innerWidth, page: document.documentElement.scrollWidth,
        form: document.querySelector('.app').getAttribute('data-form-factor')})
      """)
    let geometry = try XCTUnwrap(rawGeometry as? [String: Any])
    let form = UIDevice.current.userInterfaceIdiom == .pad ? "tablet" : "phone"
    XCTAssertEqual(geometry["form"] as? String, form)
    XCTAssertLessThanOrEqual((geometry["page"] as? Double) ?? .infinity, ((geometry["viewport"] as? Double) ?? 0) + 1)
    let compatReady = (try? await webView.evaluateJavaScript("""
      Object.hasOwn({ok: 1}, 'ok') && [10, 20, 30].at(-1) === 30 && 'abc'.at(-1) === 'c' &&
      [1, 2, 3, 2].findLast(v => v === 2) === 2 && [1, 2, 3, 2].findLastIndex(v => v === 2) === 3
      """)) as? Bool ?? false
    XCTAssertTrue(compatReady, "Safari 15 compatibility polyfills must be installed")
    if profile == "current" { await waitForArtwork(webView, selector: ".m-hero__card .hero__img[data-loaded]") }
    let snapshot = try await captureSnapshot(webView)
    let attachment = XCTAttachment(image: snapshot)
    attachment.name = "startup-\(form)-\(profile)"
    attachment.lifetime = .keepAlways
    add(attachment)

    for (routeName, hash, readyExpr) in [
      ("channel", "#/channel/movie", "document.querySelector('.filters') !== null"),
      ("settings", "#/settings", "document.querySelector('.page__title')?.textContent === '设置' && !!document.querySelector('.settings__body .switch')"),
    ] {
      _ = try? await webView.evaluateJavaScript("location.hash = '\(hash)'")
      let routeDeadline = Date().addingTimeInterval(10)
      var routeReady = false
      while Date() < routeDeadline {
        routeReady = (try? await webView.evaluateJavaScript(readyExpr)) as? Bool ?? false
        if routeReady { break }
        try await Task.sleep(nanoseconds: 100_000_000)
      }
      XCTAssertTrue(routeReady, "Route \(routeName) did not render for \(form)-\(profile)")
      if routeName == "channel" && profile == "current" {
        await waitForArtwork(webView, selector: ".grid .card__img[data-loaded]")
      }
      try await Task.sleep(nanoseconds: 350_000_000)
      let rawRouteGeometry = try await webView.evaluateJavaScript("""
        ({viewport: innerWidth, page: document.documentElement.scrollWidth,
          form: document.querySelector('.app')?.getAttribute('data-form-factor')})
        """)
      let routeGeometry = try XCTUnwrap(rawRouteGeometry as? [String: Any])
      XCTAssertEqual(routeGeometry["form"] as? String, form)
      XCTAssertLessThanOrEqual((routeGeometry["page"] as? Double) ?? .infinity, ((routeGeometry["viewport"] as? Double) ?? 0) + 1)
      let routeShot = try await captureSnapshot(webView)
      let routeAttachment = XCTAttachment(image: routeShot)
      routeAttachment.name = "\(routeName)-\(form)-\(profile)"
      routeAttachment.lifetime = .keepAlways
      add(routeAttachment)
    }
  }

  // Capture live content when available, keeping the layout check independent of the CDN.
  @MainActor
  private func waitForArtwork(_ webView: WKWebView, selector: String) async {
    let deadline = Date().addingTimeInterval(6)
    while Date() < deadline {
      let loaded = try? await webView.evaluateJavaScript("document.querySelector('\(selector)') !== null")
      if loaded as? Bool == true { break }
      try? await Task.sleep(nanoseconds: 250_000_000)
    }
  }

  @MainActor
  private func captureSnapshot(_ webView: WKWebView) async throws -> UIImage {
    try await withCheckedThrowingContinuation { continuation in
      webView.takeSnapshot(with: nil) { image, error in
        if let error {
          continuation.resume(throwing: error)
        } else if let image {
          continuation.resume(returning: image)
        } else {
          continuation.resume(throwing: NSError(domain: "PandaWebStartupTests", code: 1))
        }
      }
    }
  }

  private static let ios15Capabilities = """
    (() => {
      Reflect.deleteProperty(Object, 'hasOwn');
      Reflect.deleteProperty(window, 'structuredClone');
      Reflect.deleteProperty(Array.prototype, 'at');
      Reflect.deleteProperty(String.prototype, 'at');
      Reflect.deleteProperty(Array.prototype, 'findLast');
      Reflect.deleteProperty(Array.prototype, 'findLastIndex');
      Reflect.deleteProperty(Crypto.prototype, 'randomUUID');
      Reflect.deleteProperty(AbortSignal.prototype, 'throwIfAborted');
      const original = RegExp;
      const check = args => { if (/\\(\\?<([=!])/.test(String(args[0]))) throw new SyntaxError('RegExp lookbehind unavailable'); };
      window.RegExp = new Proxy(original, {
        construct(target, args, newTarget) { check(args); return Reflect.construct(target, args, newTarget); },
        apply(target, thisArg, args) { check(args); return Reflect.apply(target, thisArg, args); }
      });
    })();
    """
}
#endif
