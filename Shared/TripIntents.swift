import AppIntents

// Tombol di Live Activity. LiveActivityIntent dijalankan di proses aplikasi.
struct NextStepIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Langkah berikutnya"
    func perform() async throws -> some IntentResult {
        await TripStore.shared.advance()
        return .result()
    }
}

struct DelayIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Tambah 10 menit"
    func perform() async throws -> some IntentResult {
        await TripStore.shared.extend(10)
        return .result()
    }
}
