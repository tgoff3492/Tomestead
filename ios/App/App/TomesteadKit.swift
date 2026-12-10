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
        CAPPluginMethod(name: "storeProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeBuy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeOwned", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeRestore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeManage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeBuyOnce", returnType: CAPPluginReturnPromise),
    ]

    public override func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(textSizeChanged), name: UIContentSizeCategory.didChangeNotification, object: nil)
        // tomestead://desk and friends, from a widget or the Live Activity
        NotificationCenter.default.addObserver(self, selector: #selector(openedURL(_:)), name: .capacitorOpenURL, object: nil)
        // purchases made elsewhere (another device, Family Sharing, a renewal, a refund) arrive here
        updates = Task.detached { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let t) = result { await t.finish() }
                await self?.ownedChanged()
            }
        }
    }
    private var updates: Task<Void, Never>?
    deinit { updates?.cancel() }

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

    // ---------- Patron and the one-off pieces: StoreKit 2 ----------
    // Everything is checked on the device: StoreKit verifies Apple's signature on each transaction, and
    // the app only believes verified ones. (Tomestead is an app only, so there is no server to tell.)
    private var products: [String: Product] = [:]

    private func plain(_ p: Product) -> [String: Any] {
        var o: [String: Any] = ["id": p.id, "name": p.displayName, "price": p.displayPrice, "value": NSDecimalNumber(decimal: p.price).doubleValue,
                                "currency": p.priceFormatStyle.currencyCode, "family": p.isFamilyShareable]
        if let s = p.subscription {
            let u = s.subscriptionPeriod
            o["period"] = ["unit": "\(u.unit)", "value": u.value]
            if let i = s.introductoryOffer { o["intro"] = ["price": i.displayPrice, "mode": "\(i.paymentMode)", "unit": "\(i.period.unit)", "value": i.period.value] }
        }
        return o
    }

    @objc func storeProducts(_ call: CAPPluginCall) {
        let ids = (call.getArray("ids") as? [String]) ?? []
        Task {
            do {
                let ps = try await Product.products(for: ids)
                for p in ps { self.products[p.id] = p }
                call.resolve(["products": ps.map { self.plain($0) }])
            } catch { call.reject("The App Store isn't answering: \(error.localizedDescription)") }
        }
    }

    // what this Apple ID owns right now: active subscriptions (including Family Sharing) and one-off pieces
    private func owned() async -> [[String: Any]] {
        var out: [[String: Any]] = []
        for await result in Transaction.currentEntitlements {
            guard case .verified(let t) = result, t.revocationDate == nil else { continue }
            var o: [String: Any] = ["id": t.productID, "since": t.originalPurchaseDate.timeIntervalSince1970 * 1000,
                                    "family": t.ownershipType == .familyShared]
            if let e = t.expirationDate { o["until"] = e.timeIntervalSince1970 * 1000 }
            out.append(o)
        }
        return out
    }
    private func ownedChanged() async {
        let o = await owned()
        notifyListeners("storeOwned", data: ["owned": o])
    }

    @objc func storeOwned(_ call: CAPPluginCall) {
        Task { call.resolve(["owned": await self.owned()]) }
    }

    private func buy(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { return call.reject("Which one?") }
        Task {
            do {
                var p = self.products[id]
                if p == nil { p = try await Product.products(for: [id]).first }
                guard let product = p else { return call.reject("That isn't in the App Store yet.") }
                var opts: Set<Product.PurchaseOption> = []
                if let tok = call.getString("account"), let u = UUID(uuidString: tok) { opts.insert(.appAccountToken(u)) }
                let r: Product.PurchaseResult
                if #available(iOS 17.0, *), let scene = await MainActor.run(body: { self.bridge?.viewController?.view.window?.windowScene }) {
                    r = try await product.purchase(confirmIn: scene, options: opts)
                } else {
                    r = try await product.purchase(options: opts)
                }
                switch r {
                case .success(let v):
                    guard case .verified(let t) = v else { return call.resolve(["status": "unverified"]) }
                    await t.finish()
                    await self.ownedChanged()
                    call.resolve(["status": "bought", "owned": await self.owned()])
                case .pending: call.resolve(["status": "pending"])      // Ask to Buy, or the bank
                case .userCancelled: call.resolve(["status": "cancelled"])
                @unknown default: call.resolve(["status": "cancelled"])
                }
            } catch { call.reject(error.localizedDescription) }
        }
    }
    @objc func storeBuy(_ call: CAPPluginCall) { buy(call) }
    @objc func storeBuyOnce(_ call: CAPPluginCall) { buy(call) }

    // Restore purchases: asks the App Store to sync (it may ask for the Apple ID password)
    @objc func storeRestore(_ call: CAPPluginCall) {
        Task {
            do { try await AppStore.sync() } catch { }
            call.resolve(["owned": await self.owned()])
        }
    }

    // Manage subscription: Apple's own sheet (cancel, change plan)
    @objc func storeManage(_ call: CAPPluginCall) {
        Task { @MainActor in
            if let scene = self.bridge?.viewController?.view.window?.windowScene {
                do { try await AppStore.showManageSubscriptions(in: scene) } catch { }
            }
            call.resolve()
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
