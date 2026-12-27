import Foundation

/// Daftar saran offline dan contoh itinerary. Koordinat perkiraan; cek jam buka sebelum berangkat.
public enum Catalog {
    static let singapore: [(category: String, places: [Place])] = [
        ("Ikonik", [
            Place("Merlion Park", 1.2868, 103.8545, 30),
            Place("Gardens by the Bay", 1.2816, 103.8636, 105),
            Place("Marina Barrage", 1.2806, 103.8710, 30),
            Place("Jewel Changi", 1.3601, 103.9893, 90),
        ]),
        ("Heritage", [
            Place("Chinatown", 1.2837, 103.8443, 60),
            Place("Ann Siang Hill", 1.2807, 103.8460, 30),
            Place("Haji Lane", 1.3008, 103.8590, 45),
            Place("Kampong Glam (Masjid Sultan)", 1.3023, 103.8589, 45),
            Place("Little India", 1.3066, 103.8518, 60),
        ]),
        ("Foto", [
            Place("Old Hill Street Police Station", 1.2905, 103.8480, 20),
            Place("Fort Canning Tree Tunnel", 1.2973, 103.8468, 30),
            Place("National Gallery", 1.2902, 103.8515, 75),
        ]),
        ("Belanja & Jajan", [
            Place("Takashimaya / Beyond The Vines", 1.3026, 103.8346, 60, note: "Beyond The Vines: #B1-42/46"),
            Place("Tokyo Milk Cheese Factory (Paragon)", 1.3038, 103.8358, 20, note: "Paragon #B1-37"),
            Place("Queic by Olivia", 1.2809, 103.8424, 45, note: "41 Kreta Ayer Rd, cek jam buka"),
            Place("Bugis Street", 1.3006, 103.8550, 60),
        ]),
        ("Alam", [
            Place("Singapore Botanic Gardens", 1.3138, 103.8159, 90),
            Place("Southern Ridges (Henderson Waves)", 1.2760, 103.8156, 90),
        ]),
    ]

    public static var suggestions: [(category: String, places: [Place])] { City.current.suggestions }

    private static func find(_ name: String) -> Place {
        suggestions.flatMap(\.places).first { $0.name == name }!
    }

    public static var sample: [Place] {
        [Place("MRT Bayfront (mulai)", 1.2815, 103.8592, 0)] +
        ["Gardens by the Bay", "Marina Barrage", "Ann Siang Hill", "Queic by Olivia", "Chinatown",
         "Old Hill Street Police Station", "Fort Canning Tree Tunnel", "Haji Lane",
         "Kampong Glam (Masjid Sultan)", "Tokyo Milk Cheese Factory (Paragon)",
         "Takashimaya / Beyond The Vines"].map(find)
    }

    /// Baca daftar tempel: satu tempat per baris, opsional "| menit".
    public static func parse(_ text: String) -> [(name: String, minutes: Int)] {
        text.split(whereSeparator: \.isNewline).compactMap { line in
            let parts = line.split(separator: "|", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
            guard let first = parts.first else { return nil }
            let name = first.replacingOccurrences(of: #"^(\d+[.)]|[-•*])\s*"#, with: "", options: .regularExpression)
            if name.isEmpty { return nil }
            return (name, parts.count > 1 ? Int(parts[1]) ?? 60 : 60)
        }
    }

    public static func match(_ name: String) -> Place? {
        let q = name.lowercased()
        return suggestions.flatMap(\.places).first { $0.name.lowercased() == q }
    }
}
