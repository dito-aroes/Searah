import MapKit
import SwiftUI

/// Cari di Apple Maps, dibatasi ke kota aktif.
func searchPlaces(_ query: String) async -> [MKMapItem] {
    let request = MKLocalSearch.Request()
    request.naturalLanguageQuery = query
    let city = City.current
    request.region = MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: city.center.lat, longitude: city.center.lon),
                                        span: MKCoordinateSpan(latitudeDelta: city.spanDegrees, longitudeDelta: city.spanDegrees))
    let items = (try? await MKLocalSearch(request: request).start())?.mapItems ?? []
    return items.filter { $0.placemark.isoCountryCode == city.countryCode }
}

func makePlace(_ item: MKMapItem, minutes: Int) -> Place {
    let c = item.placemark.coordinate
    return Place(item.name ?? "Tempat", c.latitude, c.longitude, minutes, note: item.placemark.title ?? "")
}

struct SearchView: View {
    @EnvironmentObject var store: TripStore
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    @State private var results: [MKMapItem] = []

    var body: some View {
        NavigationStack {
            List(results, id: \.self) { item in
                Button {
                    store.places.append(makePlace(item, minutes: 60))
                    dismiss()
                } label: {
                    VStack(alignment: .leading) {
                        Text(item.name ?? "-")
                        Text(item.placemark.title ?? "").font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
            .searchable(text: $query, prompt: "Nama tempat atau hotel")
            .onSubmit(of: .search) { Task { results = await searchPlaces(query) } }
            .navigationTitle("Cari tempat")
        }
    }
}

struct PasteView: View {
    @EnvironmentObject var store: TripStore
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var busy = false
    @State private var missing: [String] = []

    var body: some View {
        NavigationStack {
            Form {
                Section("Satu tempat per baris. Opsional: nama | menit") {
                    TextEditor(text: $text).frame(minHeight: 220)
                }
                if !missing.isEmpty {
                    Section("Tidak ketemu (perbaiki ejaannya)") { ForEach(missing, id: \.self) { Text($0) } }
                }
                Button(busy ? "Mencari…" : "Tambahkan") { Task { await add() } }
                    .disabled(busy || text.isEmpty)
            }
            .navigationTitle("Tempel itinerary")
            .toolbar { Button("Tutup") { dismiss() } }
        }
    }

    private func add() async {
        busy = true
        var failed: [(String, Int)] = []
        for entry in Catalog.parse(text) {
            if var p = Catalog.match(entry.name) {
                p.visitMinutes = entry.minutes
                store.places.append(p)
            } else if let item = await searchPlaces(entry.name).first {
                store.places.append(makePlace(item, minutes: entry.minutes))
            } else {
                failed.append((entry.name, entry.minutes))
            }
        }
        busy = false
        missing = failed.map { $0.0 }
        text = failed.map { "\($0.0) | \($0.1)" }.joined(separator: "\n")
        if failed.isEmpty { dismiss() }
    }
}

struct SuggestView: View {
    @EnvironmentObject var store: TripStore
    @Environment(\.dismiss) private var dismiss
    @State private var picked: Set<String> = []

    var body: some View {
        NavigationStack {
            List {
                ForEach(Catalog.suggestions, id: \.category) { group in
                    Section(group.category) {
                        ForEach(group.places, id: \.name) { p in
                            Button {
                                if picked.remove(p.name) == nil { picked.insert(p.name) }
                            } label: {
                                Label(p.name, systemImage: picked.contains(p.name) ? "checkmark.circle.fill" : "circle")
                            }
                        }
                    }
                }
            }
            .navigationTitle("Saran tempat")
            .toolbar {
                Button("Tambah & urutkan (\(picked.count))") {
                    let new = Catalog.suggestions.flatMap(\.places)
                        .filter { p in picked.contains(p.name) && !store.places.contains { $0.name == p.name } }
                    store.places = Planner.optimize(store.places + new, mode: store.mode)
                    dismiss()
                }
                .disabled(picked.isEmpty)
            }
        }
    }
}
