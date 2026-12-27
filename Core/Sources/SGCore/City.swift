import Foundation

/// Semua yang khusus satu kota. Negara lain: buat `City` baru dengan datanya, lalu set `City.current`.
public struct City {
    public let name: String
    public let countryCode: String
    public let timeZone: String
    public let center: Coord
    public let spanDegrees: Double
    public let services: [Service]
    public let stations: [String: Station]
    public let suggestions: [(category: String, places: [Place])]
    /// Nama file JSON di bundle aplikasi.
    public let busFiles: (stops: String, services: String)?

    public static let singapore = City(
        name: "Singapura", countryCode: "SG", timeZone: "Asia/Singapore",
        center: Coord(1.3521, 103.8198), spanDegrees: 0.45,
        services: Network.services, stations: Network.stations, suggestions: Catalog.singapore,
        busFiles: ("stops.min", "services.min"))

    public static var current = singapore
}
