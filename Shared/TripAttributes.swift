import ActivityKit
import SwiftUI

struct TripAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var title: String
        var detail: String
        var badge: String
        var colorHex: String
        var start: Date
        var end: Date
        var position: String
        var next: String
        var delayMinutes: Int
    }
}

extension Color {
    init(hex: String) {
        let v = UInt64(hex, radix: 16) ?? 0
        self.init(red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255)
    }
}
