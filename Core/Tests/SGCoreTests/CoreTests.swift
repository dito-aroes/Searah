import XCTest
@testable import SGCore

final class CoreTests: XCTestCase {
    func testAllServiceStationsExist() {
        for v in Network.services {
            XCTAssertEqual(v.stops.count, v.codes.count, v.line)
            for s in v.stops { XCTAssertNotNil(Network.stations[s], s) }
        }
    }
    func testDirectAndTransfer() {
        let a = Router.route(from: "Gardens by the Bay", to: "Maxwell")!.rides
        XCTAssertEqual(a.map(\.towards), ["Woodlands North"])
        XCTAssertEqual(a[0].stopCount, 3)
        let b = Router.route(from: "Dhoby Ghaut", to: "Bugis")!.rides
        XCTAssertFalse(b.isEmpty)
        XCTAssertEqual(b.last!.to, "Bugis")
    }
    func testCircleLoopClosed() {
        let r = Router.route(from: "Keppel", to: "Marina Bay")!.rides
        XCTAssertEqual(r.count, 1)
        XCTAssertEqual(r[0].service.line, "CC")
    }
    func testScheduleAndCatchUp() {
        let t = Date(timeIntervalSince1970: 0)
        var s = Planner.plan(Catalog.sample, start: t)
        XCTAssertEqual(s.first!.start, t)
        for (x, y) in zip(s, s.dropFirst()) { XCTAssertEqual(x.end, y.start) }
        Planner.schedule(&s, from: 2, at: s[2].start.addingTimeInterval(1800))
        let before = s.last!.end
        Planner.catchUp(&s, from: 2)
        XCTAssertEqual(before.timeIntervalSince(s.last!.end), 1800, accuracy: 60)
    }
    func testOptimizeKeepsStartAndAllPlaces() {
        let p = Catalog.sample
        let o = Planner.optimize([p[0]] + p.dropFirst().reversed())
        XCTAssertEqual(o.first, p[0])
        XCTAssertEqual(Set(o), Set(p))
    }
    func testTransportModes() throws {
        let dir = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../Data/Singapore")
        BusData.shared = try BusData(stops: Data(contentsOf: dir.appendingPathComponent("stops.min.json")),
                                     services: Data(contentsOf: dir.appendingPathComponent("services.min.json")))
        for mode in TransportMode.allCases {
            let s = Planner.plan(Catalog.sample, start: Date(timeIntervalSince1970: 0), mode: mode)
            print("MODE", mode.label, "total menit:", s.reduce(0) { $0 + $1.minutes },
                  "bus:", s.filter { $0.kind == .bus }.count, "mrt:", s.filter { $0.kind == .ride }.count, "taksi:", s.filter { $0.kind == .taxi }.count)
            if mode == .bus {
                XCTAssertTrue(s.contains { $0.kind == .bus })
                for x in s where x.kind == .bus { print("  BUS", x.title, "|", x.detail) }
            }
            if mode == .taxi { XCTAssertFalse(s.contains { $0.kind == .ride || $0.kind == .bus }) }
        }
    }
    func testParse() {
        let r = Catalog.parse("1. Haji Lane | 45\n- Chinatown\n\n")
        XCTAssertEqual(r.map(\.name), ["Haji Lane", "Chinatown"])
        XCTAssertEqual(r.map(\.minutes), [45, 60])
    }
}
