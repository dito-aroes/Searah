import Foundation

public struct Coord: Codable, Hashable {
    public var lat: Double
    public var lon: Double
    public init(_ lat: Double, _ lon: Double) { self.lat = lat; self.lon = lon }
    /// Jarak garis lurus dalam meter.
    public func distance(to o: Coord) -> Double {
        let dy = (o.lat - lat) * 111_320
        let dx = (o.lon - lon) * 111_320 * cos(lat * .pi / 180)
        return (dx * dx + dy * dy).squareRoot()
    }
}

public struct Station {
    public let name: String
    public let coord: Coord
    public let exits: [(label: String, coord: Coord)]
    public func nearestExit(to c: Coord) -> String? {
        exits.min { $0.coord.distance(to: c) < $1.coord.distance(to: c) }?.label
    }
}

/// Satu pola layanan kereta. `loop` berarti stasiun terakhir tersambung ke yang pertama.
public struct Service {
    public let line: String
    public let lineName: String
    public let colorHex: String
    public let stops: [String]
    public let codes: [String]
    public var loop = false
}

public enum Network {
    public static let stations: [String: Station] = Dictionary(uniqueKeysWithValues: stationRows.map { r in
        (r.0, Station(name: r.0, coord: Coord(r.1, r.2), exits: r.3.map { ($0.0, Coord($0.1, $0.2)) }))
    })

    private static func list(_ s: String) -> [String] { s.components(separatedBy: ",") }
    private static func codes(_ p: String, _ n: [Int]) -> [String] { n.map { "\(p)\($0)" } }

    private static let ccTail = "Nicoll Highway,Stadium,Mountbatten,Dakota,Paya Lebar,MacPherson,Tai Seng,Bartley,Serangoon,Lorong Chuan,Bishan,Marymount,Caldecott,Botanic Gardens,Farrer Road,Holland Village,Buona Vista,one-north,Kent Ridge,Haw Par Villa,Pasir Panjang,Labrador Park,Telok Blangah,HarbourFront,Keppel,Cantonment,Prince Edward Road"

    public static let services: [Service] = [
        Service(line: "NS", lineName: "North-South", colorHex: "D42E12",
                stops: list("Jurong East,Bukit Batok,Bukit Gombak,Choa Chu Kang,Yew Tee,Kranji,Marsiling,Woodlands,Admiralty,Sembawang,Canberra,Yishun,Khatib,Yio Chu Kang,Ang Mo Kio,Bishan,Braddell,Toa Payoh,Novena,Newton,Orchard,Somerset,Dhoby Ghaut,City Hall,Raffles Place,Marina Bay,Marina South Pier"),
                codes: codes("NS", [1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28])),
        Service(line: "EW", lineName: "East-West", colorHex: "009645",
                stops: list("Pasir Ris,Tampines,Simei,Tanah Merah,Bedok,Kembangan,Eunos,Paya Lebar,Aljunied,Kallang,Lavender,Bugis,City Hall,Raffles Place,Tanjong Pagar,Outram Park,Tiong Bahru,Redhill,Queenstown,Commonwealth,Buona Vista,Dover,Clementi,Jurong East,Chinese Garden,Lakeside,Boon Lay,Pioneer,Joo Koon,Gul Circle,Tuas Crescent,Tuas West Road,Tuas Link"),
                codes: codes("EW", Array(1...33))),
        Service(line: "CG", lineName: "Changi Airport", colorHex: "009645",
                stops: list("Tanah Merah,Expo,Changi Airport"), codes: ["EW4", "CG1", "CG2"]),
        Service(line: "NE", lineName: "North East", colorHex: "9900AA",
                stops: list("HarbourFront,Outram Park,Chinatown,Clarke Quay,Dhoby Ghaut,Little India,Farrer Park,Boon Keng,Potong Pasir,Woodleigh,Serangoon,Kovan,Hougang,Buangkok,Sengkang,Punggol,Punggol Coast"),
                codes: codes("NE", [1] + Array(3...18))),
        // Circle: layanan dari Dhoby Ghaut, dan layanan loop.
        Service(line: "CC", lineName: "Circle", colorHex: "FA9E0D",
                stops: list("Dhoby Ghaut,Bras Basah,Esplanade,Promenade," + ccTail),
                codes: codes("CC", Array(1...17) + Array(19...32))),
        Service(line: "CC", lineName: "Circle", colorHex: "FA9E0D",
                stops: list("Promenade," + ccTail + ",Marina Bay,Bayfront"),
                codes: codes("CC", Array(4...17) + Array(19...34)), loop: true),
        Service(line: "DT", lineName: "Downtown", colorHex: "005EC4",
                stops: list("Bukit Panjang,Cashew,Hillview,Hume,Beauty World,King Albert Park,Sixth Avenue,Tan Kah Kee,Botanic Gardens,Stevens,Newton,Little India,Rochor,Bugis,Promenade,Bayfront,Downtown,Telok Ayer,Chinatown,Fort Canning,Bencoolen,Jalan Besar,Bendemeer,Geylang Bahru,Mattar,MacPherson,Ubi,Kaki Bukit,Bedok North,Bedok Reservoir,Tampines West,Tampines,Tampines East,Upper Changi,Expo,Xilin,Sungei Bedok"),
                codes: codes("DT", Array(1...37))),
        Service(line: "TE", lineName: "Thomson-East Coast", colorHex: "9D5B25",
                stops: list("Woodlands North,Woodlands,Woodlands South,Springleaf,Lentor,Mayflower,Bright Hill,Upper Thomson,Caldecott,Stevens,Napier,Orchard Boulevard,Orchard,Great World,Havelock,Outram Park,Maxwell,Shenton Way,Marina Bay,Gardens by the Bay,Tanjong Rhu,Katong Park,Tanjong Katong,Marine Parade,Marine Terrace,Siglap,Bayshore,Bedok South,Sungei Bedok"),
                codes: codes("TE", Array(1...9) + Array(11...20) + Array(22...31))),
    ]
}
