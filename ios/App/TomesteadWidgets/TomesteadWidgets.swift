import WidgetKit
import SwiftUI
#if canImport(ActivityKit)
import ActivityKit
#endif

// ---------- what the app left for us ----------
struct ShelfData {
    var title: String? = nil
    var author: String? = nil
    var page = 0
    var pages = 0
    var hasCover = false
    var streak = 0
    var goalDone = 0
    var goalTarget = 0
    var year = Calendar.current.component(.year, from: Date())
    var readThisYear = 0
    var night = false

    static func load() -> ShelfData {
        var d = ShelfData()
        guard let raw = Shelf.defaults?.data(forKey: Shelf.key),
              let o = (try? JSONSerialization.jsonObject(with: raw)) as? [String: Any] else { return d }
        if let r = o["reading"] as? [String: Any] {
            d.title = r["title"] as? String; d.author = r["author"] as? String
            d.page = (r["page"] as? NSNumber)?.intValue ?? 0; d.pages = (r["pages"] as? NSNumber)?.intValue ?? 0
            d.hasCover = (r["hasCover"] as? Bool) ?? false
        }
        d.streak = (o["streak"] as? NSNumber)?.intValue ?? 0
        if let g = o["goal"] as? [String: Any] {
            d.goalDone = (g["done"] as? NSNumber)?.intValue ?? 0; d.goalTarget = (g["target"] as? NSNumber)?.intValue ?? 0
            d.year = (g["year"] as? NSNumber)?.intValue ?? d.year
        }
        d.readThisYear = (o["readThisYear"] as? NSNumber)?.intValue ?? d.goalDone
        return d
    }
    var progress: Double { pages > 0 ? min(1, Double(page) / Double(pages)) : 0 }
    var cover: UIImage? { hasCover ? Shelf.coverURL.flatMap { UIImage(contentsOfFile: $0.path) } : nil }
}

struct ShelfEntry: TimelineEntry { let date: Date; let data: ShelfData }

struct ShelfProvider: TimelineProvider {
    func placeholder(in context: Context) -> ShelfEntry {
        ShelfEntry(date: Date(), data: ShelfData(title: "The Hobbit", author: "J.R.R. Tolkien", page: 212, pages: 310, streak: 6, goalDone: 18, goalTarget: 24, readThisYear: 18))
    }
    func getSnapshot(in context: Context, completion: @escaping (ShelfEntry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : ShelfEntry(date: Date(), data: .load()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ShelfEntry>) -> Void) {
        // the app refreshes us whenever something changes; check again after midnight for the streak
        let midnight = Calendar.current.startOfDay(for: Date().addingTimeInterval(86400)).addingTimeInterval(60)
        completion(Timeline(entries: [ShelfEntry(date: Date(), data: .load())], policy: .after(midnight)))
    }
}

// ---------- the room's colours ----------
extension Color {
    static let walnut = Color(red: 0.16, green: 0.10, blue: 0.06)
    static let walnutLight = Color(red: 0.29, green: 0.18, blue: 0.10)
    static let brass = Color(red: 0.90, green: 0.78, blue: 0.53)
    static let parchment = Color(red: 0.96, green: 0.91, blue: 0.80)
}
struct RoomBackground: View {
    var body: some View {
        LinearGradient(colors: [.walnutLight, .walnut], startPoint: .top, endPoint: .bottom)
            .overlay(RadialGradient(colors: [Color(red: 1, green: 0.8, blue: 0.5).opacity(0.22), .clear], center: .topTrailing, startRadius: 4, endRadius: 220))
    }
}
extension View {
    @ViewBuilder func roomBackground() -> some View {
        if #available(iOS 17.0, *) { containerBackground(for: .widget) { RoomBackground() } }
        else { background(RoomBackground()) }
    }
}

struct CoverView: View {
    let data: ShelfData
    var body: some View {
        Group {
            if let img = data.cover { Image(uiImage: img).resizable().aspectRatio(contentMode: .fill) }
            else {
                ZStack {
                    LinearGradient(colors: [Color(red: 0.49, green: 0.11, blue: 0.13), Color(red: 0.32, green: 0.07, blue: 0.09)], startPoint: .top, endPoint: .bottom)
                    Text(data.title ?? "").font(.system(size: 10, weight: .semibold, design: .serif)).foregroundColor(.brass).multilineTextAlignment(.center).padding(4)
                }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 3, style: .continuous))
        .shadow(color: .black.opacity(0.5), radius: 3, x: 1, y: 2)
    }
}

// ---------- Currently reading ----------
struct ReadingView: View {
    @Environment(\.widgetFamily) var family
    let data: ShelfData
    var body: some View {
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text(data.title ?? "Nothing on the desk").font(.headline).lineLimit(1)
                if data.pages > 0 { ProgressView(value: data.progress); Text("p. \(data.page) of \(data.pages)").font(.caption2) }
                else if let a = data.author { Text(a).font(.caption).lineLimit(1) }
            }
        case .accessoryCircular:
            if data.pages > 0 {
                Gauge(value: data.progress) { Image(systemName: "book.closed") } currentValueLabel: { Text("\(Int(data.progress * 100))%") }
                    .gaugeStyle(.accessoryCircularCapacity)
            } else { Image(systemName: "books.vertical") }
        case .systemMedium:
            HStack(spacing: 14) {
                if data.title != nil { CoverView(data: data).frame(width: 70, height: 104) }
                VStack(alignment: .leading, spacing: 5) {
                    Text("READING NOW").font(.system(size: 10, weight: .bold)).tracking(1.2).foregroundColor(.brass.opacity(0.85))
                    Text(data.title ?? "Pick your next book").font(.system(.title3, design: .serif)).foregroundColor(.parchment).lineLimit(2)
                    if let a = data.author { Text(a).font(.system(.subheadline, design: .serif)).italic().foregroundColor(.parchment.opacity(0.75)).lineLimit(1) }
                    Spacer(minLength: 0)
                    if data.pages > 0 {
                        ProgressView(value: data.progress).tint(.brass)
                        Text("Page \(data.page) of \(data.pages)").font(.caption).foregroundColor(.parchment.opacity(0.8))
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(2)
        default:
            VStack(alignment: .leading, spacing: 6) {
                HStack(alignment: .top) {
                    if data.title != nil { CoverView(data: data).frame(width: 44, height: 66) }
                    Spacer()
                    if data.pages > 0 { Text("\(Int(data.progress * 100))%").font(.system(.title3, design: .serif)).foregroundColor(.brass) }
                }
                Spacer(minLength: 0)
                Text(data.title ?? "Pick your next book").font(.system(.subheadline, design: .serif)).foregroundColor(.parchment).lineLimit(2)
                if data.pages > 0 { ProgressView(value: data.progress).tint(.brass) }
            }
        }
    }
}

struct ReadingWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "TomesteadReading", provider: ShelfProvider()) { e in
            ReadingView(data: e.data).roomBackground().widgetURL(URL(string: "tomestead://desk"))
        }
        .configurationDisplayName("Reading now")
        .description("The book on your desk and how far you’ve got.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular])
    }
}

// ---------- Streak and goal ----------
struct GoalRing: View {
    let done: Int, target: Int
    var body: some View {
        ZStack {
            Circle().stroke(Color.parchment.opacity(0.18), lineWidth: 7)
            Circle().trim(from: 0, to: target > 0 ? min(1, CGFloat(done) / CGFloat(target)) : 0)
                .stroke(Color.brass, style: StrokeStyle(lineWidth: 7, lineCap: .round)).rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text("\(done)").font(.system(.title2, design: .serif)).foregroundColor(.parchment)
                if target > 0 { Text("of \(target)").font(.caption2).foregroundColor(.parchment.opacity(0.7)) }
            }
        }
    }
}

struct StreakView: View {
    @Environment(\.widgetFamily) var family
    let data: ShelfData
    var body: some View {
        switch family {
        case .accessoryCircular:
            if data.goalTarget > 0 {
                Gauge(value: Double(min(data.goalDone, data.goalTarget)), in: 0...Double(data.goalTarget)) { Text("\(data.year)") } currentValueLabel: { Text("\(data.goalDone)") }
                    .gaugeStyle(.accessoryCircular)
            } else { VStack { Image(systemName: "flame"); Text("\(data.streak)") } }
        case .accessoryInline:
            Text("🔥 \(data.streak)-day reading streak")
        default:
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("STREAK").font(.system(size: 10, weight: .bold)).tracking(1.2).foregroundColor(.brass.opacity(0.85))
                    HStack(alignment: .firstTextBaseline, spacing: 3) {
                        Text("\(data.streak)").font(.system(size: 38, weight: .regular, design: .serif)).foregroundColor(.parchment)
                        Text(data.streak == 1 ? "day" : "days").font(.system(.subheadline, design: .serif)).italic().foregroundColor(.parchment.opacity(0.8))
                    }
                    Spacer(minLength: 0)
                    Text("\(data.readThisYear) read in \(String(data.year))").font(.caption).foregroundColor(.parchment.opacity(0.8))
                }
                if family == .systemMedium { Spacer(); GoalRing(done: data.goalDone, target: data.goalTarget).frame(width: 96, height: 96) }
            }
        }
    }
}

struct StreakWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "TomesteadStreak", provider: ShelfProvider()) { e in
            StreakView(data: e.data).roomBackground().widgetURL(URL(string: "tomestead://fireside"))
        }
        .configurationDisplayName("Streak and goal")
        .description("Your reading streak and this year’s goal.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryInline])
    }
}

// ---------- the reading timer on the Lock Screen and in the Dynamic Island ----------
#if canImport(ActivityKit)
@available(iOS 16.2, *)
struct ReadingLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: ReadingActivityAttributes.self) { ctx in
            HStack(spacing: 12) {
                Image(systemName: "book.fill").font(.title2).foregroundColor(.brass)
                VStack(alignment: .leading, spacing: 2) {
                    Text(ctx.attributes.title).font(.system(.headline, design: .serif)).foregroundColor(.parchment).lineLimit(1)
                    if ctx.state.pages > 0 { Text("Page \(ctx.state.page) of \(ctx.state.pages)").font(.caption).foregroundColor(.parchment.opacity(0.75)) }
                    else { Text(ctx.attributes.author).font(.caption).foregroundColor(.parchment.opacity(0.75)).lineLimit(1) }
                }
                Spacer()
                Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false)
                    .font(.system(.title2, design: .serif).monospacedDigit()).foregroundColor(.brass).multilineTextAlignment(.trailing).frame(width: 90)
            }
            .padding(16)
            .activityBackgroundTint(Color.walnut)
            .activitySystemActionForegroundColor(.brass)
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Image(systemName: "book.fill").foregroundColor(.brass).padding(.leading, 4) }
                DynamicIslandExpandedRegion(.center) { Text(ctx.attributes.title).font(.system(.headline, design: .serif)).lineLimit(1) }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false).monospacedDigit().foregroundColor(.brass).frame(width: 64)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    if ctx.state.pages > 0 { ProgressView(value: Double(ctx.state.page), total: Double(max(ctx.state.pages, 1))).tint(.brass) }
                }
            } compactLeading: {
                Image(systemName: "book.fill").foregroundColor(.brass)
            } compactTrailing: {
                Text(timerInterval: ctx.state.startedAt...Date.distantFuture, countsDown: false).monospacedDigit().frame(width: 44).foregroundColor(.brass)
            } minimal: {
                Image(systemName: "book.fill").foregroundColor(.brass)
            }
            .widgetURL(URL(string: "tomestead://desk"))
        }
    }
}
#endif

@main
struct TomesteadWidgets: WidgetBundle {
    var body: some Widget {
        ReadingWidget()
        StreakWidget()
        ReadingLiveActivity()
    }
}
