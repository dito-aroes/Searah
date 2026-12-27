import SwiftUI

@main
struct JalanSGApp: App {
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            TabView {
                ItineraryView().tabItem { Label("Itinerary", systemImage: "list.bullet") }
                ScheduleView().tabItem { Label("Jalan", systemImage: "tram.fill") }
            }
            .environmentObject(TripStore.shared)
            .onChange(of: phase) { _, p in
                if p == .active { Task { await TripStore.shared.refresh() } }
            }
        }
    }
}
