import UIKit
import Capacitor

/// The app's web view, with Tomestead's own native plugin registered.
class TomesteadViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(TomesteadKitPlugin())
    }
}
