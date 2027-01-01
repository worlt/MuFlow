#if os(iOS)
import UIKit
import WebKit
import XCTest
@testable import MuFlow

final class PandaWebStartupTests: XCTestCase {
  #if DEBUG
  // Exercise the native shell and AVFoundation independently from catalogue
  // availability. The silent fixture has two six-second fragmented MP4 segments.
  @MainActor
  func testNativeHLSAfterSocketLoss() async throws {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: root) }
    let file = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "resume", withExtension: "mp4"))
    let clip = try Data(contentsOf: file)
    let moof = Data("moof".utf8)
    let first = try XCTUnwrap(clip.range(of: moof)).lowerBound - 4
    let second = try XCTUnwrap(clip.range(of: moof, options: .backwards)).lowerBound - 4
    try clip[..<first].write(to: root.appendingPathComponent("init.mp4"))
    try clip[first..<second].write(to: root.appendingPathComponent("one.m4s"))
    try clip[second...].write(to: root.appendingPathComponent("two.m4s"))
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
    func waitFor(_ predicate: String) async throws -> Bool {
      let deadline = Date().addingTimeInterval(25)
      while Date() < deadline {
        if (try? await view.evaluateJavaScript(predicate)) as? Bool == true { return true }
        try await Task.sleep(nanoseconds: 150_000_000)
      }
      return false
    }
    guard try await waitFor("video.videoWidth > 0 && video.currentTime > 0.2") else {
      return XCTFail("Native HLS did not start")
    }
    _ = try await view.evaluateJavaScript("video.pause(); window.saved = video.currentTime;")
    controller.simulateSocketLoss()
    _ = try await view.evaluateJavaScript("""
      window.MuFlowNative.ensureNetwork(key).then(ok => { window.ready = ok; }); true
      """)
    guard try await waitFor("window.ready && video.paused && video.currentTime === saved") else {
      return XCTFail("The IPC repair did not preserve the paused HLS clock")
    }
    _ = try await view.evaluateJavaScript("""
      video.addEventListener('loadedmetadata', () => {
        video.currentTime = Math.max(saved, 5);
        video.play();
      }, { once: true });
      video.load();
      """)
    let resumed = try await waitFor("video.videoWidth > 0 && video.currentTime > 6.2 && !video.paused && !video.error")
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
