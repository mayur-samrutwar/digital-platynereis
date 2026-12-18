"""Independent observations from Verasztó et al., 2017. No model inputs."""

import csv
import json
import statistics as stats
from pathlib import Path


def samples(name):
    with open("data/evidence/" + name + ".csv", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f, delimiter=";"))
    return {
        key: [
            float(row[i].replace(",", "."))
            for row in rows[1:]
            if len(row) > i and row[i].strip()
        ]
        for i, key in enumerate(rows[0])
        if key.strip()
    }


r = samples("fig6-data1")
r["MC"] = samples("fig7")["MC"]
a = samples("fig7-data2")
print("correlations", r)
print("arrests", a)
s = {k: {"n": len(x), "median": stats.median(x)} for k, x in {**r, **a}.items()}
assert len(a["preablation"]) == len(a["postablation"])
s["pairs_with_fewer_arrests"] = sum(
    x > y for x, y in zip(a["preablation"], a["postablation"])
)
print(s)
Path("results/benchmarks.json").write_text(json.dumps(s, indent=2) + "\n")
