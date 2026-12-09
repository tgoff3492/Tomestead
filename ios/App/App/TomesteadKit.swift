import Foundation
import UIKit
import Capacitor
import StoreKit
import WidgetKit
#if canImport(VisionKit)
import VisionKit
#endif
#if canImport(ActivityKit)
import ActivityKit
#endif

/// Tomestead's own native bits, called from native.js as `TomesteadKit`:
/// haptics, the iPhone's own barcode scanner, the App Store rating sheet, the phone's text size,
/// the widgets' data and the reading timer's Live Activity.
@objc(TomesteadKitPlugin)
public class TomesteadKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TomesteadKitPlugin"
    public let jsName = "TomesteadKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "canScan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "review", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "textScale", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setWidget", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveStart", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveUpdate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveEnd", returnType: CAPPluginReturnPromise),
    ]

    public override func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(textSizeChanged), name: UIContentSizeCategory.didChangeNotification, object: nil)
        // tomestead://desk and friends, from a widget or the Live Activity
        NotificationCenter.default.addObserver(self, selector: #selector(openedURL(_:)), name: .capacitorOpenURL, object: nil)
    }

    @objc private func openedURL(_ n: Notification) {
        guard let info = n.object as? [String: Any], let url = info["url"] as? URL, url.scheme == "tomestead" else { return }
        notifyListeners("openUrl", data: ["place": url.host ?? ""], retainUntilConsumed: true)
    }

    // ---------- haptics ----------
    @objc func haptic(_ call: CAPPluginCall) {
        let kind = call.getString("kind") ?? "light"
        DispatchQueue.main.async {
            switch kind {
            case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
            case "warning": UINotificationFeedbackGenerator().notificationOccurred(.warning)
            case "select": UISelectionFeedbackGenerator().selectionChanged()
            case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            case "heavy": UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
            case "soft": UIImpactFeedbackGenerator(style: .soft).impactOccurred()
            default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
            call.resolve()
        }
    }

    // ---------- the barcode scanner (VisionKit, iOS 16+, A12 chip or newer) ----------
    @objc func canScan(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            var ok = false
            #if canImport(VisionKit)
            if #available(iOS 16.0, *) { ok = DataScannerViewController.isSupported && DataScannerViewController.isAvailable }
            #endif
            call.resolve(["ok": ok])
        }
    }

    private var scanCall: CAPPluginCall?
    private var scanHost: UIViewController?

    @objc func scan(_ call: CAPPluginCall) {
        #if canImport(VisionKit)
        if #available(iOS 16.0, *) {
            DispatchQueue.main.async {
                guard DataScannerViewController.isSupported, DataScannerViewController.isAvailable else { call.reject("unavailable", "unavailable"); return }
                self.scanCall = call
                let scanner = DataScannerViewController(
                    recognizedDataTypes: [.barcode(symbologies: [.ean13, .ean8, .upce])],
                    qualityLevel: .balanced, recognizesMultipleItems: false,
                    isHighFrameRateTrackingEnabled: false, isHighlightingEnabled: true)
                scanner.delegate = self
                let host = ScanHost(scanner: scanner) { [weak self] in self?.finishScan(nil) }
                host.modalPresentationStyle = .fullScreen
                self.scanHost = host
                self.bridge?.viewController?.present(host, animated: true) { try? scanner.startScanning() }
            }
            return
        }
        #endif
        call.reject("unavailable", "unavailable")
    }

    fileprivate func finishScan(_ code: String?) {
        DispatchQueue.main.async {
            guard let call = self.scanCall else { return }
            self.scanCall = nil
            if code != nil { UINotificationFeedbackGenerator().notificationOccurred(.success) }
            self.scanHost?.dismiss(animated: true)
            self.scanHost = nil
            if let code = code { call.resolve(["code": code]) } else { call.resolve(["cancelled": true]) }
        }
    }

    // ---------- the App Store rating sheet (Apple decides whether it shows) ----------
    @objc func review(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let scene = self.bridge?.viewController?.view.window?.windowScene {
                SKStoreReviewController.requestReview(in: scene)
            }
            call.resolve()
        }
    }

    // ---------- the phone's text size (Settings → Display & Brightness → Text Size) ----------
    private func scaleNow() -> Double {
        let c = UIApplication.shared.preferredContentSizeCategory
        let steps: [UIContentSizeCategory: Double] = [
            .extraSmall: 0.88, .small: 0.92, .medium: 0.96, .large: 1.0, .extraLarge: 1.08, .extraExtraLarge: 1.16,
            .extraExtraExtraLarge: 1.24, .accessibilityMedium: 1.32, .accessibilityLarge: 1.4,
            .accessibilityExtraLarge: 1.46, .accessibilityExtraExtraLarge: 1.52, .accessibilityExtraExtraExtraLarge: 1.58,
        ]
        return steps[c] ?? 1.0
    }
    @objc func textScale(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["scale": self.scaleNow()]) }
    }
    @objc private func textSizeChanged() {
        DispatchQueue.main.async { self.notifyListeners("textScale", data: ["scale": self.scaleNow()]) }
    }

    // ---------- the widgets ----------
    /// { reading: {title, author, page, pages, cover (base64 jpeg)}, streak, goal: {done, target, year}, readThisYear }
    @objc func setWidget(_ call: CAPPluginCall) {
        var data: [String: Any] = [:]
        for (k, v) in (call.options ?? [:]) { if let k = k as? String { data[k] = v } }
        if let reading = data["reading"] as? [String: Any], let b64 = reading["cover"] as? String,
           let bytes = Data(base64Encoded: b64), let url = Shelf.coverURL {
            try? bytes.write(to: url, options: .atomic)
            var r = reading; r.removeValue(forKey: "cover"); r["hasCover"] = true; data["reading"] = r
        } else if data["reading"] == nil || data["reading"] is NSNull, let url = Shelf.coverURL {
            try? FileManager.default.removeItem(at: url)
        }
        if let json = try? JSONSerialization.data(withJSONObject: data) { Shelf.defaults?.set(json, forKey: Shelf.key) }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    // ---------- the reading timer's Live Activity ----------
    #if canImport(ActivityKit)
    @available(iOS 16.1, *)
    private var current: Activity<ReadingActivityAttributes>? { Activity<ReadingActivityAttributes>.activities.first }
    #endif

    @objc func liveStart(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(["ok": false]); return }
            let started = Date(timeIntervalSince1970: (call.getDouble("startedAt") ?? Date().timeIntervalSince1970 * 1000) / 1000)
            let state = ReadingActivityAttributes.ContentState(startedAt: started, page: call.getInt("page") ?? 0, pages: call.getInt("pages") ?? 0)
            Task {
                for a in Activity<ReadingActivityAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) }
                do {
                    _ = try Activity.request(attributes: ReadingActivityAttributes(title: call.getString("title") ?? "", author: call.getString("author") ?? ""),
                                             content: ActivityContent(state: state, staleDate: nil))
                    call.resolve(["ok": true])
                } catch { call.resolve(["ok": false]) }
            }
            return
        }
        #endif
        call.resolve(["ok": false])
    }

    @objc func liveUpdate(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *), let a = current {
            var s = a.content.state
            if let p = call.getInt("page") { s.page = p }
            if let p = call.getInt("pages") { s.pages = p }
            Task { await a.update(ActivityContent(state: s, staleDate: nil)); call.resolve() }
            return
        }
        #endif
        call.resolve()
    }

    @objc func liveEnd(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            Task {
                for a in Activity<ReadingActivityAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) }
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }
}

#if canImport(VisionKit)
@available(iOS 16.0, *)
extension TomesteadKitPlugin: DataScannerViewControllerDelegate {
    public func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
        for item in addedItems {
            if case .barcode(let b) = item, let v = b.payloadStringValue, !v.isEmpty {
                dataScanner.stopScanning()
                finishScan(v)
                return
            }
        }
    }
    public func dataScanner(_ dataScanner: DataScannerViewController, becameUnavailableWithError error: DataScannerViewController.ScanningUnavailable) {
        finishScan(nil)
    }
}

/// The scanner full screen, with a hint and a Cancel button over it.
@available(iOS 16.0, *)
final class ScanHost: UIViewController {
    private let scanner: DataScannerViewController
    private let onCancel: () -> Void
    init(scanner: DataScannerViewController, onCancel: @escaping () -> Void) { self.scanner = scanner; self.onCancel = onCancel; super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError() }
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        addChild(scanner); scanner.view.frame = view.bounds; scanner.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(scanner.view); scanner.didMove(toParent: self)
        let hint = UILabel()
        hint.text = "Point at the barcode on the back of the book"
        hint.textColor = .white; hint.font = .preferredFont(forTextStyle: .headline); hint.adjustsFontForContentSizeCategory = true
        hint.numberOfLines = 0; hint.textAlignment = .center
        hint.backgroundColor = UIColor(white: 0, alpha: 0.45); hint.layer.cornerRadius = 12; hint.clipsToBounds = true
        hint.translatesAutoresizingMaskIntoConstraints = false
        let cancel = UIButton(type: .system)
        var cfg = UIButton.Configuration.filled(); cfg.title = "Cancel"; cfg.baseBackgroundColor = UIColor(white: 0.1, alpha: 0.8); cfg.baseForegroundColor = .white
        cfg.cornerStyle = .capsule; cfg.contentInsets = NSDirectionalEdgeInsets(top: 12, leading: 28, bottom: 12, trailing: 28)
        cancel.configuration = cfg
        cancel.addAction(UIAction { [weak self] _ in self?.onCancel() }, for: .touchUpInside)
        cancel.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(hint); view.addSubview(cancel)
        NSLayoutConstraint.activate([
            hint.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 20),
            hint.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 24),
            hint.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -24),
            hint.heightAnchor.constraint(greaterThanOrEqualToConstant: 48),
            cancel.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -24),
            cancel.centerXAnchor.constraint(equalTo: view.centerXAnchor),
        ])
    }
}
#endif
