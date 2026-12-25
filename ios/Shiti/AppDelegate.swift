import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = LibraryController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

final class LibraryController: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    private var browser: WKWebView!
    private let files = FileManager.default

    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "shiti")
        browser = WKWebView(frame: .zero, configuration: config)
        browser.uiDelegate = self
        browser.navigationDelegate = self
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        browser.scrollView.bounces = false
        browser.translatesAutoresizingMaskIntoConstraints = false
        view.backgroundColor = .systemBackground
        view.addSubview(browser)
        NSLayoutConstraint.activate([
            browser.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            browser.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            browser.leftAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leftAnchor),
            browser.rightAnchor.constraint(equalTo: view.safeAreaLayoutGuide.rightAnchor)
        ])
        loadBundle()
    }

    private func loadBundle() {
        guard let url = Bundle.main.url(forResource: "index", withExtension: "html") else { return }
        browser.loadFileURL(url, allowingReadAccessTo: url)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { loadBundle() }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let index = Bundle.main.url(forResource: "index", withExtension: "html")?.standardizedFileURL
        let local = action.request.url?.standardizedFileURL
        decisionHandler(index != nil && local == index && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.name == "shiti",
              let payload = message.body as? [String: String], let op = payload["op"],
              let key = payload["key"], ["library","draft"].contains(key),
              let text = payload["data"] else {
            replyHandler(nil,"无效请求")
            return
        }
        do {
            var dir = try files.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            var flags = URLResourceValues()
            flags.isExcludedFromBackup = true
            try dir.setResourceValues(flags)
            let file = dir.appendingPathComponent(key + ".json")
            switch op {
            case "read":
                let value = files.fileExists(atPath: file.path) ? try String(contentsOf: file, encoding: .utf8) : ""
                replyHandler(value,nil)
            case "write":
                try Data(text.utf8).write(to: file, options: [.atomic,.completeFileProtectionUntilFirstUserAuthentication])
                replyHandler("ok",nil)
            case "export":
                let temp = files.temporaryDirectory.appendingPathComponent("拾题备份-\(Int(Date().timeIntervalSince1970)).json")
                try Data(text.utf8).write(to: temp, options: [.atomic,.completeFileProtection])
                let picker = UIDocumentPickerViewController(forExporting: [temp], asCopy: true)
                present(picker,animated:true)
                replyHandler("ok",nil)
            default: replyHandler(nil,"未知操作")
            }
        } catch { replyHandler(nil,"无法访问本机文件") }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: "拾题", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}
