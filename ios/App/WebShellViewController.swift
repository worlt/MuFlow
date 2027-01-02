import UIKit
import WebKit
import MediaPlayer

final class WebShellViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  private var webView: WKWebView!
  private var proxyServer: LocalProxyServer?
  #if DEBUG
  var fixtureWebRoot: URL?
  func simulateSocketLoss() { proxyServer?.simulateSocketLoss() }
  #endif
  private var checkingNetwork = false
  private var sceneActive = true
  private var recoveryPending = false
  private var recoveryRoute = ""
  private var recoveryNavigation: WKNavigation?
  private var recentRecoveries: [Date] = []
  private var bootErrorButton: UIButton?
  private var isFullscreen = false
  private let systemVolumeView = MPVolumeView(frame: .zero)
  private var initialScreenBrightness: CGFloat = UIScreen.main.brightness
  private let configureWebView: (WKWebViewConfiguration) -> Void

  init(configureWebView: @escaping (WKWebViewConfiguration) -> Void = { _ in }) {
    self.configureWebView = configureWebView
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) {
    self.configureWebView = { _ in }
    super.init(coder: coder)
  }

  static var browsingOrientations: UIInterfaceOrientationMask {
    UIDevice.current.userInterfaceIdiom == .pad ? .all : .portrait
  }

  override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
    isFullscreen ? .landscape : Self.browsingOrientations
  }

  override var preferredStatusBarStyle: UIStatusBarStyle {
    .lightContent
  }

  override var prefersStatusBarHidden: Bool {
    isFullscreen
  }

  override var prefersHomeIndicatorAutoHidden: Bool {
    isFullscreen
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor(red: 11.0 / 255.0, green: 12.0 / 255.0, blue: 15.0 / 255.0, alpha: 1.0)
    installSystemVolumeView()
    startServerAndLoadWebView()
  }

  private func installSystemVolumeView() {
    systemVolumeView.showsRouteButton = false
    systemVolumeView.showsVolumeSlider = true
    systemVolumeView.alpha = 0.01
    systemVolumeView.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(systemVolumeView)
    NSLayoutConstraint.activate([
      systemVolumeView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      systemVolumeView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
      systemVolumeView.widthAnchor.constraint(equalToConstant: 1),
      systemVolumeView.heightAnchor.constraint(equalToConstant: 1),
    ])
  }

  private func startServerAndLoadWebView() {
    var webRoot = Bundle.main.url(forResource: "WebBundle", withExtension: nil)
      ?? Bundle.main.bundleURL.appendingPathComponent("WebBundle")
    #if DEBUG
    if let fixtureWebRoot { webRoot = fixtureWebRoot }
    #endif
    let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
      ?? FileManager.default.temporaryDirectory
    let storageRoot = appSupport.appendingPathComponent("panda-storage", isDirectory: true)
    do {
      try LocalProxyServer.prepareLocalStorage(at: storageRoot)
    } catch {
      showBootError("MuFlow 本地数据目录准备失败")
      return
    }
    let platform = UIDevice.current.userInterfaceIdiom == .pad ? "ipados" : "ios"
    let version = (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String) ?? "1.2.3"

    let server = LocalProxyServer(
      webRoot: webRoot,
      storageRoot: storageRoot,
      platformName: platform,
      appVersion: version
    )
    server.onNativeAction = { [weak self] event, completion in
      guard let self = self else { completion(false); return }
      self.handleNativeAction(event, completion: completion)
    }

    do {
      _ = try server.start()
    } catch {
      showBootError()
      return
    }
    self.proxyServer = server

    let config = WKWebViewConfiguration()
    config.allowsInlineMediaPlayback = true
    config.mediaTypesRequiringUserActionForPlayback = []
    config.allowsPictureInPictureMediaPlayback = true
    config.allowsAirPlayForMediaPlayback = true
    configureWebView(config)

    let bootstrapPayload: [String: Any] = [
      "token": server.sessionSecret,
      "platform": platform,
      "version": version,
      "arch": "arm64",
      "origin": server.origin,
    ]
    if let jsonData = try? JSONSerialization.data(withJSONObject: bootstrapPayload),
       let jsonText = String(data: jsonData, encoding: .utf8)
    {
      let controlScript = """
      window.__PANDA_NATIVE__ = \(jsonText);
      (function() {
        const native = window.__PANDA_NATIVE__;
        const token = native.token;
        let brightness = 1;
        let volume = 0.5;
        const clamp = (value) => Math.min(1, Math.max(0, Number(value) || 0));
        const post = (name, value) => {
          try { window.webkit.messageHandlers.muflowNative.postMessage({ name, token, value }); } catch (_) {}
        };
        let networkCheck;
        window.__muflowSetSystemControlsState = (nextBrightness, nextVolume) => {
          brightness = clamp(nextBrightness);
          volume = clamp(nextVolume);
        };
        window.MuFlowNative = Object.assign(window.MuFlowNative || {}, {
          ensureNetwork(requestToken) {
            if (requestToken !== token) return Promise.resolve(false);
            if (!networkCheck) {
              networkCheck = new Promise(resolve => {
                const timer = setTimeout(() => finish(false), 6000);
                const finish = ok => {
                  clearTimeout(timer);
                  networkCheck = undefined;
                  delete window.__muflowNetworkChecked;
                  resolve(ok);
                };
                window.__muflowNetworkChecked = finish;
                post('check-network', 0);
              });
            }
            return networkCheck;
          },
          getScreenBrightness(requestToken) {
            return requestToken === token ? brightness : -1;
          },
          adjustScreenBrightness(delta, requestToken) {
            if (requestToken !== token) return -1;
            brightness = clamp(brightness + Number(delta || 0));
            post('screen-brightness', brightness);
            return brightness;
          },
          resetScreenBrightness(requestToken) {
            if (requestToken !== token) return false;
            post('screen-brightness-reset', 0);
            return true;
          },
          getSystemVolume(requestToken) {
            return requestToken === token ? volume : -1;
          },
          setSystemVolume(next, requestToken) {
            if (requestToken !== token) return -1;
            volume = clamp(next);
            post('system-volume', volume);
            return volume;
          },
          adjustSystemVolume(delta, requestToken) {
            if (requestToken !== token) return -1;
            volume = clamp(volume + Number(delta || 0));
            post('system-volume', volume);
            return volume;
          }
        });
      })();
      """
      let script = WKUserScript(
        source: controlScript,
        injectionTime: .atDocumentStart,
        forMainFrameOnly: true
      )
      config.userContentController.addUserScript(script)
    }
    config.userContentController.add(self, name: "muflowNative")

    let wv = WKWebView(frame: view.bounds, configuration: config)
    wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    wv.isOpaque = false
    wv.backgroundColor = view.backgroundColor
    wv.scrollView.backgroundColor = view.backgroundColor
    wv.scrollView.contentInsetAdjustmentBehavior = .never
    wv.scrollView.bounces = false
    wv.allowsBackForwardNavigationGestures = false
    wv.navigationDelegate = self
    wv.uiDelegate = self
    view.addSubview(wv)
    self.webView = wv
    view.bringSubviewToFront(systemVolumeView)

    if let url = URL(string: "\(server.origin)/index.html") {
      wv.load(URLRequest(url: url))
    }
  }

  // Keep just the app's hash route in memory. Never navigate to a URL supplied
  // by the previous page. WebKit can clear its URL before reporting a loss.
  private func rememberRoute() {
    guard !recoveryPending, recoveryNavigation == nil, let server = proxyServer,
          let url = (webView?.url ?? webView?.backForwardList.currentItem?.url)?.absoluteString else { return }
    let index = server.origin + "/index.html"
    recoveryRoute = ""
    guard url.hasPrefix(index + "#/"), !url.hasPrefix(index + "#//"),
          url.utf8.count <= 2048 else { return }
    recoveryRoute = String(url.dropFirst(index.count))
  }

  func suspendPageRecovery() {
    if sceneActive { rememberRoute() }
    sceneActive = false
  }

  func resumePageRecovery(afterBackground: Bool) {
    sceneActive = true
    if recoveryPending || afterBackground { checkNetwork() }
  }

  // This path must work even when the HTTP bridge itself cannot receive requests.
  func checkNetwork() {
    guard !checkingNetwork, let server = proxyServer else { return }
    checkingNetwork = true
    DispatchQueue.global(qos: .userInitiated).async {
      let healthy = server.ensureListening()
      DispatchQueue.main.async { [weak self] in
        guard let self, self.proxyServer === server else { return }
        self.checkingNetwork = false
        if self.recoveryPending {
          if self.sceneActive { self.recoverPage(through: server, healthy: healthy) }
          return
        }
        self.evaluateJavascript("window.__muflowNetworkChecked?.(\(healthy ? "true" : "false"))")
      }
    }
  }

  private func recoverPage(through server: LocalProxyServer, healthy: Bool) {
    recoveryPending = false
    setFullscreen(false)
    let now = Date()
    recentRecoveries.removeAll { now.timeIntervalSince($0) >= 30 }
    // A page that immediately crashes again gets one clean Home load.
    // Further attempts require a tap, even if each navigation finished.
    guard healthy, recentRecoveries.count < 2 else {
      showBootError("页面恢复失败")
      return
    }
    let route = recentRecoveries.isEmpty ? recoveryRoute : ""
    recentRecoveries.append(now)
    guard let url = URL(string: server.origin + "/index.html?restore=1" + route),
          let navigation = webView.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData)) else {
      showBootError("页面恢复失败")
      return
    }
    recoveryNavigation = navigation
    DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self, weak navigation] in
      guard let self, let navigation, self.recoveryNavigation === navigation else { return }
      self.recoveryNavigation = nil
      self.webView.stopLoading()
      self.showBootError("页面恢复超时")
    }
  }

  func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
    guard message.name == "muflowNative",
          let body = message.body as? [String: Any],
          let token = body["token"] as? String,
          token == proxyServer?.sessionSecret,
          let name = body["name"] as? String
    else { return }

    switch name {
    case "check-network":
      guard message.frameInfo.isMainFrame, message.webView === webView,
            message.frameInfo.securityOrigin.host == "127.0.0.1",
            message.frameInfo.securityOrigin.port == Int(proxyServer?.port ?? 0) else { return }
      checkNetwork()
    case "screen-brightness":
      if let value = body["value"] as? NSNumber {
        UIScreen.main.brightness = min(1.0, max(0.05, CGFloat(truncating: value)))
      }
    case "screen-brightness-reset":
      UIScreen.main.brightness = initialScreenBrightness
    case "system-volume":
      if let value = body["value"] as? NSNumber,
         let slider = systemVolumeView.subviews.compactMap({ $0 as? UISlider }).first
      {
        slider.setValue(min(1.0, max(0.0, Float(truncating: value))), animated: false)
      }
    default:
      break
    }
  }

  private func syncSystemControlsState() {
    let volume = systemVolumeView.subviews.compactMap { ($0 as? UISlider)?.value }.first ?? 0.5
    let script = String(
      format: "window.__muflowSetSystemControlsState?.(%.4f, %.4f);",
      locale: Locale(identifier: "en_US"),
      arguments: [Double(UIScreen.main.brightness), Double(volume)]
    )
    evaluateJavascript(script)
  }

  private func evaluateJavascript(_ script: String) {
    webView?.evaluateJavaScript(script, completionHandler: nil)
  }

  private func handleNativeAction(_ event: NativeActionEvent, completion: @escaping (Bool) -> Void) {
    switch event.name {
    case "fullscreen":
      setFullscreen((event.payload["enabled"] as? Bool) ?? false)
      completion(true)

    case "open-url":
      if let raw = event.payload["url"] as? String,
         let url = URL(string: raw),
         let scheme = url.scheme?.lowercased(),
         scheme == "https" || scheme == "http"
      {
        UIApplication.shared.open(url, options: [:], completionHandler: completion)
      } else {
        completion(false)
      }

    default:
      completion(false)
    }
  }

  func setFullscreen(_ enabled: Bool) {
    guard isFullscreen != enabled else { return }
    isFullscreen = enabled
    guard let scene = viewIfLoaded?.window?.windowScene else { return }

    UIView.animate(withDuration: 0.2) {
      self.setNeedsStatusBarAppearanceUpdate()
    }
    setNeedsUpdateOfHomeIndicatorAutoHidden()

    let target: UIInterfaceOrientation?
    if enabled && !scene.interfaceOrientation.isLandscape {
      target = .landscapeRight
    } else if !enabled && Self.browsingOrientations == .portrait && scene.interfaceOrientation != .portrait {
      target = .portrait
    } else {
      target = nil
    }

    if #available(iOS 16.0, *) {
      setNeedsUpdateOfSupportedInterfaceOrientations()
      if let target {
        let mask: UIInterfaceOrientationMask = target == .landscapeRight ? .landscapeRight : .portrait
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { error in
          NSLog("MuFlow orientation request failed: %@", error.localizedDescription)
        }
      }
    } else {
      if let target {
        // UIKit pairs interface landscape values with the opposite device-orientation values.
        UIDevice.current.setValue(target.rawValue, forKey: "orientation")
      }
      UIViewController.attemptRotationToDeviceOrientation()
    }
  }

  private func showBootError(_ message: String = "MuFlow 启动失败") {
    bootErrorButton?.removeFromSuperview()
    let button = UIButton(type: .system)
    button.translatesAutoresizingMaskIntoConstraints = false
    button.setTitle("\(message)\n轻点重新加载", for: .normal)
    button.setTitleColor(.white, for: .normal)
    button.titleLabel?.numberOfLines = 0
    button.titleLabel?.textAlignment = .center
    button.backgroundColor = view.backgroundColor
    button.addTarget(self, action: #selector(retryBoot), for: .touchUpInside)
    view.addSubview(button)
    bootErrorButton = button
    NSLayoutConstraint.activate([
      button.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      button.centerYAnchor.constraint(equalTo: view.centerYAnchor),
      button.heightAnchor.constraint(greaterThanOrEqualToConstant: 56),
      button.widthAnchor.constraint(greaterThanOrEqualToConstant: 180),
    ])
  }

  @objc private func retryBoot() {
    // Also works if the original loopback port could not be reclaimed.
    bootErrorButton?.removeFromSuperview()
    bootErrorButton = nil
    recoveryNavigation = nil
    recoveryPending = false
    recoveryRoute = ""
    recentRecoveries.removeAll()
    checkingNetwork = false
    webView?.navigationDelegate = nil
    webView?.uiDelegate = nil
    webView?.configuration.userContentController.removeScriptMessageHandler(forName: "muflowNative")
    webView?.removeFromSuperview()
    webView = nil
    proxyServer?.stop()
    proxyServer = nil
    startServerAndLoadWebView()
  }

  // MARK: - WKNavigationDelegate

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard webView === self.webView, !recoveryPending,
          recoveryNavigation == nil || recoveryNavigation === navigation else { return }
    recoveryNavigation = nil
    bootErrorButton?.removeFromSuperview()
    bootErrorButton = nil
    syncSystemControlsState()
  }

  func webView(_ webView: WKWebView, didReceive challenge: URLAuthenticationChallenge,
               completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
    let space = challenge.protectionSpace
    let internalPort = proxyServer?.publicProxyPort ?? 0
    if space.isProxy(), internalPort != 0,
       ["127.0.0.1", "localhost"].contains(space.host.lowercased()),
       space.port == Int(internalPort) {
      completionHandler(.cancelAuthenticationChallenge, nil)
      return
    }
    completionHandler(.performDefaultHandling, nil)
  }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    self.webView(webView, didFail: navigation, withError: error)
  }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    guard webView === self.webView, !recoveryPending, (error as NSError).code != NSURLErrorCancelled,
          recoveryNavigation == nil || recoveryNavigation === navigation else { return }
    recoveryNavigation = nil
    showBootError()
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    guard webView === self.webView, !recoveryPending else { return }
    // WebKit may also fail an in-flight navigation before this callback.
    bootErrorButton?.removeFromSuperview()
    bootErrorButton = nil
    if sceneActive { rememberRoute() }
    recoveryNavigation = nil
    recoveryPending = true
    if sceneActive { checkNetwork() }
  }

  func webView(
    _ webView: WKWebView,
    decidePolicyFor navigationAction: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    guard let url = navigationAction.request.url else {
      decisionHandler(.allow)
      return
    }
    if url.host == "127.0.0.1" || url.host == "localhost" || url.scheme == "about" || url.scheme == "blob" {
      decisionHandler(.allow)
      return
    }
    if navigationAction.navigationType == .linkActivated,
       let scheme = url.scheme?.lowercased(),
       scheme == "http" || scheme == "https"
    {
      UIApplication.shared.open(url, options: [:], completionHandler: nil)
      decisionHandler(.cancel)
      return
    }
    decisionHandler(.allow)
  }

  func webView(
    _ webView: WKWebView,
    createWebViewWith configuration: WKWebViewConfiguration,
    for navigationAction: WKNavigationAction,
    windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    if let url = navigationAction.request.url,
       let scheme = url.scheme?.lowercased(),
       scheme == "http" || scheme == "https"
    {
      UIApplication.shared.open(url, options: [:], completionHandler: nil)
    }
    return nil
  }
}
