import Foundation

public struct Place: Codable, Identifiable, Hashable {
    public var id = UUID()
    public var name: String
    public var coord: Coord
    public var visitMinutes: Int
    public var note: String
    public init(_ name: String, _ lat: Double, _ lon: Double, _ visitMinutes: Int = 60, note: String = "") {
        self.name = name; self.coord = Coord(lat, lon); self.visitMinutes = visitMinutes; self.note = note
    }
}

public enum StepKind: String, Codable { case walk, ride, bus, taxi, transfer, visit }

public enum TransportMode: String, Codable, CaseIterable, Identifiable {
    case mrt, bus, walk, taxi, fastest
    public var id: String { rawValue }
    public var label: String {
        switch self {
        case .mrt: return "MRT"
        case .bus: return "Bus"
        case .walk: return "Jalan kaki"
        case .taxi: return "Taksi / Grab"
        case .fastest: return "Tercepat (umum)"
        }
    }
}

public struct TripStep: Codable, Identifiable, Hashable {
    public var id = UUID()
    public var kind: StepKind
    public var title: String
    public var detail: String
    public var badge: String
    public var colorHex: String
    public var minutes: Int
    public var start = Date.distantPast
    public var end = Date.distantPast
    public var plannedEnd = Date.distantPast
    public var dest: Coord? = nil
}

public enum Planner {
    static let walkMetersPerMinute = 70.0
    static let detour = 1.3

    public static func walkMeters(_ a: Coord, _ b: Coord) -> Int { Int((a.distance(to: b) * detour / 10).rounded()) * 10 }
    static func walkMinutes(_ m: Int) -> Int { max(1, Int((Double(m) / walkMetersPerMinute).rounded(.up))) }

    struct Leg { let from: Station; let to: Station; let rides: [Ride]; let minutes: Double }

    /// MRT terbaik antara dua titik, atau nil bila jalan kaki lebih masuk akal.
    static func bestTransit(_ a: Coord, _ b: Coord) -> Leg? {
        let walk = Double(walkMinutes(walkMeters(a, b)))
        func near(_ c: Coord) -> [Station] {
            Array(City.current.stations.values.sorted { ($0.coord.distance(to: c), $0.name) < ($1.coord.distance(to: c), $1.name) }.prefix(4))
        }
        // Jalan kaki dibobot 1,5x (panas/hujan) saat membandingkan pilihan.
        var best: Leg?
        var bestScore = walk * 1.5
        for s in near(a) {
            for t in near(b) where s.name != t.name {
                guard let r = Router.route(from: s.name, to: t.name) else { continue }
                let onFoot = Double(walkMinutes(walkMeters(a, s.coord)) + walkMinutes(walkMeters(t.coord, b)))
                let total = r.minutes + 3 + onFoot // 3 = turun-naik peron
                let score = total + onFoot * 0.5
                if score < bestScore { bestScore = score; best = Leg(from: s, to: t, rides: r.rides, minutes: total) }
            }
        }
        return best
    }

    enum Choice {
        case walk, mrt(Leg), bus(BusRide, Double), taxi(Double)
    }

    static func taxiMinutes(_ a: Coord, _ b: Coord) -> Double { 6 + a.distance(to: b) * 1.35 / 400 }

    static func choose(_ a: Coord, _ b: Coord, _ mode: TransportMode) -> Choice {
        let walk = Double(walkMinutes(walkMeters(a, b)))
        if walk <= (mode == .walk ? 40 : 14) { return .walk }
        func mrt() -> Choice? { bestTransit(a, b).map { .mrt($0) } }
        func bus(limit: Double) -> Choice? {
            guard let r = BusData.shared?.direct(from: a, to: b), r.total < limit else { return nil }
            return .bus(r.ride, r.total)
        }
        switch mode {
        case .taxi: return .taxi(taxiMinutes(a, b))
        case .mrt, .walk: return mrt() ?? bus(limit: walk) ?? .walk
        case .bus: return bus(limit: walk + 10) ?? mrt() ?? .walk
        case .fastest:
            let options = [mrt(), bus(limit: walk)].compactMap { $0 }
            return options.min { minutes($0, a, b) < minutes($1, a, b) } ?? .walk
        }
    }

    private static func minutes(_ c: Choice, _ a: Coord, _ b: Coord) -> Double {
        switch c {
        case .walk: return Double(walkMinutes(walkMeters(a, b)))
        case .mrt(let leg): return leg.minutes
        case .bus(_, let m), .taxi(let m): return m
        }
    }

    public static func travelMinutes(_ a: Coord, _ b: Coord, mode: TransportMode = .mrt) -> Double {
        minutes(choose(a, b, mode), a, b)
    }

    static func travelSteps(from a: Place, to b: Place, mode: TransportMode) -> [TripStep] {
        rawSteps(from: a, to: b, mode: mode).map { var s = $0; s.dest = b.coord; return s }
    }

    private static func rawSteps(from a: Place, to b: Place, mode: TransportMode) -> [TripStep] {
        func walk(_ title: String, _ meters: Int, _ extra: String) -> TripStep {
            TripStep(kind: .walk, title: title, detail: "Jalan ±\(meters) m\(extra)", badge: "🚶", colorHex: "5B6B7F",
                     minutes: walkMinutes(meters))
        }
        switch choose(a.coord, b.coord, mode) {
        case .walk:
            return [walk("Jalan ke \(b.name)", walkMeters(a.coord, b.coord), "")]
        case .taxi(let m):
            let km = String(format: "%.1f", a.coord.distance(to: b.coord) * 1.35 / 1000)
            return [TripStep(kind: .taxi, title: "Taksi/Grab ke \(b.name)", detail: "±\(km) km · tarif cek di aplikasi",
                             badge: "🚕", colorHex: "2E7D32", minutes: Int(m.rounded(.up)))]
        case .bus(let r, _):
            return [
                walk("Ke halte \(r.from.name)", walkMeters(a.coord, r.from.coord), " · kode halte \(r.from.code)"),
                TripStep(kind: .bus, title: "Bus \(r.numbers.prefix(3).joined(separator: "/")) → turun \(r.to.name)",
                         detail: "Arah \(r.towards) · \(r.stopCount) halte · turun di \(r.to.code)",
                         badge: "🚌", colorHex: "00796B", minutes: Int((r.minutes + 8).rounded(.up))),
                walk("Jalan ke \(b.name)", walkMeters(r.to.coord, b.coord), " dari halte \(r.to.name)"),
            ]
        case .mrt(let leg):
            let enter = leg.from.nearestExit(to: a.coord).map { " · masuk Exit \($0)" } ?? ""
            let exit = leg.to.nearestExit(to: b.coord).map { "Exit \($0)" }
            var out = [walk("Ke MRT \(leg.from.name)", walkMeters(a.coord, leg.from.coord), enter)]
            for (i, r) in leg.rides.enumerated() {
                if i > 0 {
                    out.append(TripStep(kind: .transfer, title: "Transit di \(r.from)",
                                        detail: "Pindah ke \(r.service.lineName) Line (\(r.fromCode))",
                                        badge: r.service.line, colorHex: r.service.colorHex, minutes: 5))
                }
                out.append(TripStep(kind: .ride, title: "Turun di \(r.to) (\(r.toCode))",
                                    detail: "\(r.service.lineName) arah \(r.towards) · \(r.stopCount) stasiun · next: \(r.nextStop)",
                                    badge: r.service.line, colorHex: r.service.colorHex,
                                    minutes: Int((r.minutes + (i == 0 ? Router.boardWait : 0)).rounded(.up))))
            }
            out.append(walk(exit.map { "Keluar \($0) → \(b.name)" } ?? "Keluar ke \(b.name)",
                            walkMeters(leg.to.coord, b.coord), " dari MRT \(leg.to.name)"))
            return out
        }
    }

    /// Susun langkah dan jam. Tempat pertama adalah titik awal.
    public static func plan(_ places: [Place], start: Date, mode: TransportMode = .mrt) -> [TripStep] {
        var steps: [TripStep] = []
        for (i, p) in places.enumerated() {
            if i > 0 { steps += travelSteps(from: places[i - 1], to: p, mode: mode) }
            if p.visitMinutes > 0 {
                steps.append(TripStep(kind: .visit, title: p.name,
                                      detail: p.note.isEmpty ? "Waktunya menikmati" : p.note,
                                      badge: "📍", colorHex: "0F9D8A", minutes: p.visitMinutes))
            }
        }
        schedule(&steps, from: 0, at: start)
        for i in steps.indices { steps[i].plannedEnd = steps[i].end }
        return steps
    }

    /// Hitung ulang jam mulai langkah ke-`index`.
    public static func schedule(_ steps: inout [TripStep], from index: Int, at date: Date) {
        var t = date
        for i in steps.indices where i >= index {
            steps[i].start = t
            t = t.addingTimeInterval(Double(steps[i].minutes) * 60)
            steps[i].end = t
        }
    }

    /// Ngaret: pangkas durasi kunjungan tersisa (paling banyak separuh) untuk mengejar jadwal.
    public static func catchUp(_ steps: inout [TripStep], from index: Int) {
        guard steps.indices.contains(index), let last = steps.last else { return }
        var late = Int((last.end.timeIntervalSince(last.plannedEnd) / 60).rounded(.up))
        let visits = steps.indices.filter { $0 > index && steps[$0].kind == .visit }
        let room = visits.reduce(0) { $0 + steps[$1].minutes / 2 }
        guard late > 0, room > 0 else { return }
        let ratio = min(1, Double(late) / Double(room))
        for i in visits {
            let cut = min(late, Int((Double(steps[i].minutes / 2) * ratio).rounded(.up)))
            steps[i].minutes -= cut
            late -= cut
        }
        schedule(&steps, from: index, at: steps[index].start)
    }

    /// Urutkan agar searah: titik awal tetap, total waktu tempuh diperkecil (nearest neighbor + 2-opt).
    public static func optimize(_ places: [Place], mode: TransportMode = .mrt) -> [Place] {
        let n = places.count
        guard n > 3 else { return places }
        var cost = Array(repeating: Array(repeating: 0.0, count: n), count: n)
        for i in 0..<n { for j in (i + 1)..<max(n, i + 1) { cost[i][j] = travelMinutes(places[i].coord, places[j].coord, mode: mode); cost[j][i] = cost[i][j] } }
        func total(_ o: [Int]) -> Double { zip(o, o.dropFirst()).reduce(0) { $0 + cost[$1.0][$1.1] } }

        var order = [0]
        var left = Set(1..<n)
        while let next = left.min(by: { (cost[order.last!][$0], $0) < (cost[order.last!][$1], $1) }) {
            order.append(next); left.remove(next)
        }
        var improved = true
        while improved {
            improved = false
            // 2-opt: balik potongan; or-opt: pindahkan satu tempat.
            for i in 1..<n {
                for j in 1..<n where i != j {
                    var a = order
                    if i < j { a[i...j].reverse() }
                    var b = order
                    b.insert(b.remove(at: i), at: j)
                    for c in [a, b] where total(c) < total(order) - 0.01 { order = c; improved = true }
                }
            }
        }
        return order.map { places[$0] }
    }
}
