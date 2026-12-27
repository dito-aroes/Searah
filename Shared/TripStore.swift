import ActivityKit
import Combine
import Foundation
import UserNotifications

@MainActor
final class TripStore: ObservableObject {
    static let shared = TripStore()

    private struct Saved: Codable {
        var places: [Place] = []
        var startTime = Date()
        var mode = TransportMode.mrt
        var steps: [TripStep] = []
        var index = 0
        var running = false
    }

    @Published var places: [Place] = [] { didSet { save() } }
    @Published var startTime = Date() { didSet { save() } }
    @Published var mode = TransportMode.mrt { didSet { save() } }
    @Published private(set) var steps: [TripStep] = [] { didSet { save() } }
    @Published private(set) var index = 0 { didSet { save() } }
    @Published private(set) var running = false { didSet { save() } }
    @Published var error: String?
    private var loading = true

    private init() {
        if let d = UserDefaults.standard.data(forKey: "trip"), let s = try? JSONDecoder().decode(Saved.self, from: d) {
            places = s.places; startTime = s.startTime; mode = s.mode; steps = s.steps; index = s.index; running = s.running
        }
        loading = false
    }

    private func save() {
        guard !loading else { return }
        let s = Saved(places: places, startTime: startTime, mode: mode, steps: steps, index: index, running: running)
        UserDefaults.standard.set(try? JSONEncoder().encode(s), forKey: "trip")
    }

    var current: TripStep? { steps.indices.contains(index) ? steps[index] : nil }

    var delayMinutes: Int {
        guard let s = current else { return 0 }
        return Int((s.end.timeIntervalSince(s.plannedEnd) / 60).rounded())
    }

    func makePlan() {
        if running { Task { await finish() } }
        steps = Planner.plan(places, start: startTime, mode: mode)
        index = 0
    }

    func startTrip() async {
        guard !steps.isEmpty else { return }
        _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
        var s = steps
        Planner.schedule(&s, from: 0, at: Date())
        steps = s
        index = 0
        running = true
        await endActivities()
        await refresh()
    }

    /// Langkah sekarang selesai. Jadwal sisanya dihitung dari jam nyata.
    func advance() async {
        guard running else { return }
        guard index + 1 < steps.count else { return await finish() }
        var s = steps
        Planner.schedule(&s, from: index + 1, at: Date())
        steps = s
        index += 1
        await refresh()
    }

    func extend(_ minutes: Int) async {
        guard running, current != nil else { return }
        var s = steps
        s[index].minutes += minutes
        Planner.schedule(&s, from: index, at: s[index].start)
        steps = s
        await refresh()
    }

    func catchUp() async {
        var s = steps
        Planner.catchUp(&s, from: index)
        steps = s
        await refresh()
    }

    func finish() async {
        running = false
        UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
        await endActivities()
    }

    private func endActivities() async {
        for a in Activity<TripAttributes>.activities {
            await a.end(nil, dismissalPolicy: .immediate)
        }
    }

    /// Buat atau perbarui Live Activity sesuai langkah sekarang.
    func refresh() async {
        guard running, let step = current else { return }
        let next = steps.indices.contains(index + 1) ? steps[index + 1].title : "Selesai"
        let state = TripAttributes.ContentState(
            title: step.title, detail: step.detail, badge: step.badge, colorHex: step.colorHex,
            start: step.start, end: max(step.end, step.start.addingTimeInterval(60)),
            position: "\(index + 1)/\(steps.count)", next: next, delayMinutes: delayMinutes)
        let content = ActivityContent(state: state, staleDate: state.end)
        if let a = Activity<TripAttributes>.activities.first(where: { $0.activityState == .active || $0.activityState == .stale }) {
            await a.update(content)
        } else {
            do { _ = try Activity.request(attributes: TripAttributes(), content: content, pushType: nil) }
            catch { self.error = "Live Activity gagal: \(error.localizedDescription). Cek Settings > Searah > Live Activities." }
        }
        notify(step, next: next)
    }

    private func notify(_ step: TripStep, next: String) {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        let wait = step.end.timeIntervalSinceNow - (step.kind == .visit ? 300 : 0)
        guard wait > 1 else { return }
        let c = UNMutableNotificationContent()
        c.title = step.kind == .visit ? "5 menit lagi berangkat" : "Sudah sampai?"
        c.body = "Berikutnya: \(next)"
        c.sound = .default
        center.add(UNNotificationRequest(identifier: "step", content: c,
                                         trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
    }
}
