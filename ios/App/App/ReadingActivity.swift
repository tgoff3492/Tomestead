import Foundation
#if canImport(ActivityKit)
import ActivityKit

/// The reading timer on the Lock Screen and in the Dynamic Island.
/// (This file is in both the app and the widget extension.)
@available(iOS 16.1, *)
public struct ReadingActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        /// when this stretch of reading began (the timer counts up from here)
        public var startedAt: Date
        public var page: Int
        public var pages: Int
        public init(startedAt: Date, page: Int, pages: Int) { self.startedAt = startedAt; self.page = page; self.pages = pages }
    }
    public var title: String
    public var author: String
    public init(title: String, author: String) { self.title = title; self.author = author }
}
#endif

/// Where the app leaves what the widgets show (the shared App Group).
enum Shelf {
    static let group = "group.com.tomestead.tomestead"
    static let key = "tomestead.widget.v1"
    static var defaults: UserDefaults? { UserDefaults(suiteName: group) }
    static var coverURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("reading-cover.jpg")
    }
}
