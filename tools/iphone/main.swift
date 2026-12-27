// A bare iPhone app around the game, for the simulator only (tools/iphone/run.sh). WKWebView is what the App Store build uses too.
// Runs the jobs in jobs.json one after the other, each in a fresh web view with its own storage, and prints what the page reports.
import UIKit
import WebKit
func say(_ s: String) { print("CR|" + s); fflush(stdout) }
final class Files: NSObject, WKURLSchemeHandler {
  var page = Data()
  func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
    let ok = t.request.url!.path == "/" || t.request.url!.path == ""
    t.didReceive(HTTPURLResponse(url: t.request.url!, statusCode: ok ? 200 : 404, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/html; charset=utf-8"])!); t.didReceive(ok ? page : Data()); t.didFinish()
  }
  func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}
final class VC: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
  var jobs: [[String: Any]] = [], i = -1, web: WKWebView?, files = Files(), timer: Timer?, name = ""
  func res(_ n: String) -> String { try! String(contentsOf: Bundle.main.bundleURL.appendingPathComponent(n), encoding: .utf8) }
  override var prefersStatusBarHidden: Bool { true }
  override func viewDidLoad() { super.viewDidLoad(); view.backgroundColor = .black; jobs = try! JSONSerialization.jsonObject(with: Data(res("jobs.json").utf8)) as! [[String: Any]]; next() }
  func next() {
    timer?.invalidate(); web?.configuration.userContentController.removeAllScriptMessageHandlers(); web?.removeFromSuperview(); web = nil; i += 1
    if i >= jobs.count { say("END"); return }
    let j = jobs[i]; name = j["name"] as! String; files.page = try! Data(contentsOf: Bundle.main.bundleURL.appendingPathComponent(j["page"] as! String))
    let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent(); c.allowsInlineMediaPlayback = true; c.setURLSchemeHandler(files, forURLScheme: "capacitor")
    let set = String(data: try! JSONSerialization.data(withJSONObject: j), encoding: .utf8)!
    c.userContentController.add(self, name: "cr")
    c.userContentController.addUserScript(WKUserScript(source: "window.CRJOB=\(set);" + res("drive.js"), injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let w = WKWebView(frame: view.bounds, configuration: c); w.autoresizingMask = [.flexibleWidth, .flexibleHeight]; w.navigationDelegate = self; w.scrollView.contentInsetAdjustmentBehavior = .never; w.scrollView.isScrollEnabled = false; view.addSubview(w); web = w
    say("START \(name)"); w.load(URLRequest(url: URL(string: "capacitor://localhost/")!))
    timer = Timer.scheduledTimer(withTimeInterval: 150, repeats: false) { [weak self] _ in say("TIMEOUT \(self?.name ?? "")"); self?.next() }
  }
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) { let s = "\(m.body)"; say("\(name) \(s)"); if s == "DONE" { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.next() } } }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { say("CRASH \(name): the page's process was killed"); next() }
}
@main final class App: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool { window = UIWindow(frame: UIScreen.main.bounds); window!.rootViewController = VC(); window!.makeKeyAndVisible(); a.isIdleTimerDisabled = true; return true }
  func applicationWillResignActive(_ a: UIApplication) { say("AWAY") }
  func applicationDidBecomeActive(_ a: UIApplication) { say("BACK") }
}
