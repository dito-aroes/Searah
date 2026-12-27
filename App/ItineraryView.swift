import SwiftUI

struct ItineraryView: View {
    @EnvironmentObject var store: TripStore
    @State private var sheet: Sheet?
    enum Sheet: String, Identifiable { case search, paste, suggest; var id: String { rawValue } }

    var body: some View {
        NavigationStack {
            List {
                DatePicker("Mulai", selection: $store.startTime)
                Picker("Transportasi pilihan", selection: $store.mode) {
                    ForEach(TransportMode.allCases) { Text($0.label).tag($0) }
                }
                Section("Urutan (baris pertama = titik awal)") {
                    ForEach($store.places) { $p in
                        Stepper(value: $p.visitMinutes, in: 0...480, step: 15) {
                            VStack(alignment: .leading) {
                                Text(p.name)
                                Text("\(p.visitMinutes) menit").font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }
                    .onDelete { store.places.remove(atOffsets: $0) }
                    .onMove { store.places.move(fromOffsets: $0, toOffset: $1) }
                }
                Section {
                    Button("Urutkan searah") { store.places = Planner.optimize(store.places, mode: store.mode) }
                        .disabled(store.places.count < 4)
                    Button("Buat jadwal & rute") { store.makePlan() }
                        .disabled(store.places.count < 2)
                    if !store.steps.isEmpty { Text("Jadwal siap. Buka tab Jalan.").font(.caption) }
                }
            }
            .navigationTitle("Searah")
            .toolbar {
                EditButton()
                Menu {
                    Button("Cari tempat") { sheet = .search }
                    Button("Tempel itinerary") { sheet = .paste }
                    Button("Minta saran") { sheet = .suggest }
                    Button("Muat contoh") { store.places = Catalog.sample }
                } label: { Image(systemName: "plus") }
            }
            .sheet(item: $sheet) { s in
                switch s {
                case .search: SearchView()
                case .paste: PasteView()
                case .suggest: SuggestView()
                }
            }
        }
    }
}
