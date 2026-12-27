import Foundation

public struct BusStop {
    public let code: String
    public let coord: Coord
    public let name: String
}

public struct BusRide {
    public let numbers: [String]
    public let from: BusStop
    public let to: BusStop
    public let stopCount: Int
    public let towards: String
    public let minutes: Double
}

/// Pencari bus langsung (tanpa ganti bus). Data: github.com/cheeaun/sgbusdata.
public struct BusData {
    private struct Service: Decodable { let routes: [[String]] }
    private let stops: [String: BusStop]
    private let routes: [(number: String, stops: [String])]

    public static var shared: BusData? = {
        guard let f = City.current.busFiles,
              let a = Bundle.main.url(forResource: f.stops, withExtension: "json"),
              let b = Bundle.main.url(forResource: f.services, withExtension: "json"),
              let s = try? Data(contentsOf: a), let r = try? Data(contentsOf: b) else { return nil }
        return try? BusData(stops: s, services: r)
    }()

    public init(stops stopData: Data, services: Data) throws {
        struct Raw: Decodable {
            let lon: Double, lat: Double, name: String
            init(from d: Decoder) throws {
                var c = try d.unkeyedContainer()
                lon = try c.decode(Double.self); lat = try c.decode(Double.self); name = try c.decode(String.self)
            }
        }
        let raw = try JSONDecoder().decode([String: Raw].self, from: stopData)
        stops = Dictionary(uniqueKeysWithValues: raw.map { ($0.key, BusStop(code: $0.key, coord: Coord($0.value.lat, $0.value.lon), name: $0.value.name)) })
        routes = try JSONDecoder().decode([String: Service].self, from: services)
            .sorted { $0.key < $1.key }
            .flatMap { n, s in s.routes.map { (n, $0) } }
    }

    private func walk(_ a: Coord, _ b: Coord) -> Double { Double(Planner.walkMeters(a, b)) / Planner.walkMetersPerMinute }

    /// Bus langsung terbaik, halte naik/turun paling jauh ±500 m.
    public func direct(from a: Coord, to b: Coord) -> (ride: BusRide, total: Double)? {
        func near(_ c: Coord) -> [String: Double] {
            var out: [String: Double] = [:]
            for s in stops.values where c.distance(to: s.coord) <= 500 { out[s.code] = walk(c, s.coord) }
            return out
        }
        let start = near(a), end = near(b)
        var found: [(number: String, from: String, to: String, count: Int, towards: String, ride: Double, total: Double)] = []
        for r in routes {
            var best: (Int, Int, Double, Double)? // indeks naik, turun, waktu naik, total
            for (i, code) in r.stops.enumerated() {
                guard let w = start[code] else { continue }
                var meters = 0.0
                for j in (i + 1)..<max(r.stops.count, i + 1) {
                    if let p = stops[r.stops[j - 1]], let q = stops[r.stops[j]] { meters += p.coord.distance(to: q.coord) }
                    guard let v = end[r.stops[j]] else { continue }
                    let ride = meters * 1.2 / 330 + Double(j - i) * 0.4 // ±20 km/jam + berhenti
                    let total = w + 8 + ride + v // 8 = rata-rata tunggu
                    if total < best?.3 ?? .infinity { best = (i, j, ride, total) }
                }
            }
            if let (i, j, ride, total) = best {
                found.append((r.number, r.stops[i], r.stops[j], j - i, stops[r.stops.last!]?.name ?? "", ride, total))
            }
        }
        guard let top = found.min(by: { $0.total < $1.total }) else { return nil }
        let numbers = found.filter { $0.from == top.from && $0.to == top.to }.map(\.number)
        return (BusRide(numbers: numbers, from: stops[top.from]!, to: stops[top.to]!, stopCount: top.count,
                        towards: top.towards, minutes: top.ride), top.total)
    }
}
