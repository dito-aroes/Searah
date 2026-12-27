import SwiftUI

struct ScheduleView: View {
    @EnvironmentObject var store: TripStore

    var body: some View {
        NavigationStack {
            List {
                if store.steps.isEmpty {
                    Text("Belum ada jadwal. Isi itinerary dulu.")
                } else {
                    Section {
                        if store.running {
                            Button("Lanjut ▸") { Task { await store.advance() } }
                            Button("Tambah 10 menit") { Task { await store.extend(10) } }
                            if store.delayMinutes > 1 {
                                Button("Kejar jadwal (telat \(store.delayMinutes)m)") { Task { await store.catchUp() } }
                            }
                            if let d = store.current?.dest,
                               let url = URL(string: "https://www.google.com/maps/dir/?api=1&destination=\(d.lat),\(d.lon)&travelmode=\(store.mode == .taxi ? "driving" : store.mode == .walk ? "walking" : "transit")") {
                                Link("Buka di Google Maps", destination: url)
                            }
                            Button("Selesai", role: .destructive) { Task { await store.finish() } }
                        } else {
                            Button("Mulai & tampilkan Live Activity") { Task { await store.startTrip() } }
                        }
                    }
                    ForEach(Array(store.steps.enumerated()), id: \.element.id) { i, s in
                        HStack(alignment: .top) {
                            Text(s.start, style: .time).font(.caption.monospacedDigit()).frame(width: 62, alignment: .leading)
                            Text(s.badge).font(.caption.bold()).foregroundStyle(Color(hex: s.colorHex)).frame(width: 26)
                            VStack(alignment: .leading) {
                                Text(s.title).bold()
                                Text("\(s.detail) · \(s.minutes)m").font(.caption).foregroundStyle(.secondary)
                            }
                        }
                        .opacity(store.running && i < store.index ? 0.35 : 1)
                        .listRowBackground(store.running && i == store.index ? Color.yellow.opacity(0.2) : nil)
                    }
                }
            }
            .navigationTitle("Jadwal")
            .alert("Perhatian", isPresented: Binding(get: { store.error != nil }, set: { if !$0 { store.error = nil } })) {
                Button("OK") {}
            } message: { Text(store.error ?? "") }
        }
    }
}
