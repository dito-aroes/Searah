import Foundation

public struct Ride {
    public let service: Service
    public let from: String
    public let to: String
    public let stopCount: Int
    public let minutes: Double
    /// Terminus sesuai arah, untuk dicocokkan dengan layar peron.
    public let towards: String
    public let nextStop: String
    public var fromCode: String { service.codes[service.stops.firstIndex(of: from)!] }
    public var toCode: String { service.codes[service.stops.firstIndex(of: to)!] }
}

public enum Router {
    static let boardWait = 3.0
    static let transferTime = 5.0

    static func hopMinutes(_ a: String, _ b: String) -> Double {
        let d = City.current.stations[a]!.coord.distance(to: City.current.stations[b]!.coord)
        return max(1.5, d / 600 + 0.7)
    }

    private struct State: Hashable { let station: String; let service: Int; let dir: Int }

    /// Dijkstra atas (stasiun, layanan, arah). Ganti layanan atau arah dihitung transit.
    public static func route(from: String, to: String) -> (rides: [Ride], minutes: Double)? {
        if from == to { return ([], 0) }
        var best: [State: Double] = [:]
        var prev: [State: State] = [:]
        var open: Set<State> = []

        func neighbours(_ s: Int, _ station: String) -> [(String, Int)] {
            let v = City.current.services[s]
            guard let i = v.stops.firstIndex(of: station) else { return [] }
            var out: [(String, Int)] = []
            for d in [1, -1] {
                var j = i + d
                if v.loop { j = (j + v.stops.count) % v.stops.count }
                if v.stops.indices.contains(j) { out.append((v.stops[j], d)) }
            }
            return out
        }

        for s in City.current.services.indices where City.current.services[s].stops.contains(from) {
            let st = State(station: from, service: s, dir: 0)
            best[st] = boardWait
            open.insert(st)
        }
        while let cur = open.min(by: { best[$0]! < best[$1]! }) {
            open.remove(cur)
            if cur.station == to { return (build(cur, prev), best[cur]!) }
            for s in City.current.services.indices {
                for (next, d) in neighbours(s, cur.station) {
                    let same = cur.dir == 0 ? s == cur.service : (s == cur.service && d == cur.dir)
                    if cur.dir == 0 && !same { continue }
                    var cost = best[cur]! + hopMinutes(cur.station, next)
                    if !same {
                        cost += transferTime
                    }
                    let st = State(station: next, service: s, dir: d)
                    if cost < best[st] ?? .infinity {
                        best[st] = cost
                        prev[st] = cur
                        open.insert(st)
                    }
                }
            }
        }
        return nil
    }

    private static func build(_ end: State, _ prev: [State: State]) -> [Ride] {
        var path = [end]
        while let p = prev[path[0]] { path.insert(p, at: 0) }
        var rides: [Ride] = []
        var start = 0
        for i in 1..<path.count {
            if i + 1 < path.count && path[i + 1].service == path[i].service { continue }
            let seg = Array(path[start...i])
            let v = City.current.services[path[i].service]
            let minutes = zip(seg, seg.dropFirst()).reduce(0) { $0 + hopMinutes($1.0.station, $1.1.station) }
            rides.append(Ride(service: v, from: seg[0].station, to: seg.last!.station,
                              stopCount: seg.count - 1, minutes: minutes,
                              towards: towards(v, path[i].dir), nextStop: seg[1].station))
            start = i
        }
        return rides
    }

    static func towards(_ v: Service, _ dir: Int) -> String {
        if v.loop { return dir > 0 ? "Anticlockwise (loop)" : "Clockwise (loop)" }
        return dir > 0 ? v.stops.last! : v.stops.first!
    }
}
