import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

@main
struct JalanWidgets: WidgetBundle {
    var body: some Widget { TripLiveActivity() }
}

struct Badge: View {
    let state: TripAttributes.ContentState
    var body: some View {
        Text(state.badge).font(.caption.bold()).foregroundStyle(.white)
            .padding(.horizontal, 7).padding(.vertical, 3)
            .background(Color(hex: state.colorHex), in: RoundedRectangle(cornerRadius: 6))
    }
}

struct Countdown: View {
    let state: TripAttributes.ContentState
    var body: some View {
        Text(timerInterval: state.start...state.end, countsDown: true)
            .monospacedDigit().multilineTextAlignment(.trailing).frame(maxWidth: 60)
    }
}

struct LockView: View {
    let state: TripAttributes.ContentState
    let stale: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Badge(state: state)
                Text(state.title).font(.subheadline.bold()).lineLimit(1)
                Spacer()
                Text(state.end, style: .time).font(.subheadline.bold()).foregroundStyle(.green)
            }
            ProgressView(timerInterval: state.start...state.end, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                .tint(Color(hex: state.colorHex))
            Text(state.detail).font(.caption).foregroundStyle(.cyan).lineLimit(2)
            HStack {
                if stale {
                    Text("Waktunya habis").foregroundStyle(.orange)
                } else {
                    Countdown(state: state)
                }
                Text(state.delayMinutes > 1 ? "telat \(state.delayMinutes)m" : "tepat waktu")
                    .foregroundStyle(state.delayMinutes > 1 ? .orange : .green)
                Spacer()
                Button(intent: DelayIntent()) { Text("+10m") }
                Button(intent: NextStepIntent()) { Text("Lanjut ▸") }.tint(.yellow)
            }
            .font(.caption.bold())
        }
        .padding(12)
        .foregroundStyle(.white)
    }
}

struct TripLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TripAttributes.self) { context in
            LockView(state: context.state, stale: context.isStale)
                .activityBackgroundTint(.black.opacity(0.85))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            let s = context.state
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Badge(state: s) }
                DynamicIslandExpandedRegion(.trailing) { Countdown(state: s) }
                DynamicIslandExpandedRegion(.center) { Text(s.title).font(.caption.bold()).lineLimit(2) }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading) {
                        Text(s.detail).font(.caption2).lineLimit(2)
                        HStack {
                            Text(s.position).font(.caption2).foregroundStyle(.secondary)
                            Spacer()
                            Button(intent: DelayIntent()) { Text("+10m") }
                            Button(intent: NextStepIntent()) { Text("Lanjut ▸") }.tint(.yellow)
                        }
                    }
                }
            } compactLeading: {
                Badge(state: s)
            } compactTrailing: {
                Countdown(state: s)
            } minimal: {
                Text(s.badge).font(.caption2.bold()).foregroundStyle(Color(hex: s.colorHex))
            }
        }
    }
}
