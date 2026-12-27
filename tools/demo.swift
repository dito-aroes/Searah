let f = DateFormatter()
f.dateFormat = "HH:mm"
f.timeZone = TimeZone(identifier: "Asia/Singapore")
let start = ISO8601DateFormatter().date(from: "2026-12-27T09:00:00+08:00")!
for s in Planner.plan(Catalog.sample, start: start) {
    print(f.string(from: s.start), s.minutes, s.badge, s.title, "|", s.detail)
}
