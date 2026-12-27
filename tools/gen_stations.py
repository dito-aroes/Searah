"""Membuat StationData.swift dari dist/data.js paket @olano/mcp-rail-sg (dibaca sebagai teks).
Pakai: python3 -I gen_stations.py path/ke/data.js path/ke/StationData.swift"""
import re, sys, collections

src = open(sys.argv[1], encoding="utf-8").read()
codes = re.findall(r"\['([A-Z]{2}\d+)', '([^']+)', '[^']*', '[^']* Line'", src)
exits = collections.defaultdict(list)
for name, label, lat, lon in re.findall(r"\['([^'\n]+?) MRT STATION', '([^']+)', ([\d.]+), ([\d.]+)\]", src):
    exits[name].append((label.replace("Exit ", ""), float(lat), float(lon)))

# Stasiun yang dibuka 26 Des 2026: belum ada di data LTA, koordinat PERKIRAAN.
approx = {"Bedok South": (1.3201, 103.9463), "Xilin": (1.3270, 103.9645), "Sungei Bedok": (1.3207, 103.9571)}
names = sorted({n for _, n in codes} | set(approx) | {"Keppel", "Cantonment", "Prince Edward Road"})
out = ["// Dibuat oleh tools/gen_stations.py. Sumber: LTA DataMall (pintu keluar, Agu 2025).",
       "// Bedok South, Xilin, Sungei Bedok: koordinat perkiraan, tanpa data pintu keluar.",
       "let stationRows: [(String, Double, Double, [(String, Double, Double)])] = ["]
missing = []
for n in names:
    ex = exits.get(n.upper(), [])
    if ex:
        lat = sum(e[1] for e in ex) / len(ex); lon = sum(e[2] for e in ex) / len(ex)
    elif n in approx:
        lat, lon = approx[n]
    else:
        missing.append(n); continue
    body = ", ".join(f'("{l}", {a:.6f}, {b:.6f})' for l, a, b in ex)
    out.append(f'    ("{n}", {lat:.6f}, {lon:.6f}, [{body}]),')
out.append("]")
open(sys.argv[2], "w").write("\n".join(out) + "\n")
print(len(names) - len(missing), "stasiun; tanpa koordinat:", missing)
