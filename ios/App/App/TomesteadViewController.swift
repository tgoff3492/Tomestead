import UIKit
import Capacitor

/// The app's web view, with Tomestead's own native plugin registered.
/// The page never zooms: the layouts are drawn for a scale of 1, and a stray pinch or a field
/// zooming in on focus used to leave everything slightly enlarged until the app restarted
/// (TestFlight feedback, Dec 16). Any zoom that slips through is put straight back to 1.
class TomesteadViewController: CAPBridgeViewController {
    private var zoomWatch: NSKeyValueObservation?

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(TomesteadKitPlugin())
        guard let sv = webView?.scrollView else { return }
        sv.minimumZoomScale = 1
        sv.maximumZoomScale = 1
        sv.bouncesZoom = false
        sv.pinchGestureRecognizer?.isEnabled = false
        zoomWatch = sv.observe(\.zoomScale, options: [.new]) { sv, _ in
            if abs(sv.zoomScale - 1) > 0.001 {
                DispatchQueue.main.async { sv.setZoomScale(1, animated: false) }
            }
        }
    }

    deinit { zoomWatch?.invalidate() }
}
