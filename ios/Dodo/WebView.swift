import SwiftUI
import WebKit

/// Zeigt die Web-App (index.html, app.js …) aus dem App-Bundle an.
/// Die Web-App spricht über `window.webkit.messageHandlers.dodo` mit der nativen Seite.
struct WebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.add(context.coordinator, name: "dodo")

        let web = WKWebView(frame: .zero, configuration: config)
        web.uiDelegate = context.coordinator
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 1, green: 0.973, blue: 0.933, alpha: 1)
        web.scrollView.backgroundColor = web.backgroundColor
        // Die Seite kümmert sich selbst um Notch und Home-Indikator (env(safe-area-inset-*)).
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true // Safari → Entwickler → Simulator
        #endif
        context.coordinator.webView = web

        if let dir = Bundle.main.url(forResource: "Web", withExtension: nil) {
            web.loadFileURL(dir.appendingPathComponent("index.html"), allowingReadAccessTo: dir)
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKScriptMessageHandler, WKUIDelegate {
        weak var webView: WKWebView?

        // MARK: Nachrichten aus der Web-App
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
            switch type {
            case "requestPermission":
                Reminders.requestPermission { self.reportPermission($0, fromRequest: true) }
            case "checkPermission":
                Reminders.isAuthorized { self.reportPermission($0, fromRequest: false) }
            case "schedule":
                let items = body["items"] as? [[String: Any]] ?? []
                let badge = (body["badge"] as? NSNumber)?.intValue ?? 0
                Reminders.schedule(items, badge: badge)
            case "share":
                share(name: body["name"] as? String ?? "dodo.txt", text: body["text"] as? String ?? "")
            default:
                break
            }
        }

        private func reportPermission(_ granted: Bool, fromRequest: Bool) {
            webView?.evaluateJavaScript("window.dodoNativePermission && window.dodoNativePermission(\(granted), \(fromRequest))")
        }

        private func share(name: String, text: String) {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            try? text.write(to: url, atomically: true, encoding: .utf8)
            guard let web = webView, var top = web.window?.rootViewController else { return }
            while let presented = top.presentedViewController { top = presented }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = web
            top.present(sheet, animated: true)
        }

        // MARK: alert() und confirm() aus JavaScript als iOS-Dialoge
        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
            present(alert, from: webView, orElse: completionHandler)
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Abbrechen", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
            present(alert, from: webView) { completionHandler(false) }
        }

        private func present(_ alert: UIAlertController, from web: WKWebView, orElse fallback: @escaping () -> Void) {
            guard var top = web.window?.rootViewController else { return fallback() }
            while let presented = top.presentedViewController { top = presented }
            top.present(alert, animated: true)
        }
    }
}
