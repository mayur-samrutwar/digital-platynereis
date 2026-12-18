"""Summarize Na/K pump and other ion-transport annotations. No tuning of conductances."""

import csv
import json
import re
from collections import Counter
from pathlib import Path

header, *rows = list(csv.reader(open("data/evidence/transport.csv")))
profiles = {}
for j, x in enumerate(header[6:]):
    k = re.sub(r"_[LR]$", "", x)
    y = [float(r[6 + j]) for r in rows]
    if k in profiles:
        assert profiles[k] == y
    profiles[k] = y
assert len(profiles) == 125
counts = Counter(row[2] for row in rows)
table = {
    label: {
        k: max(v for v, r in zip(vals, rows) if r[2] == label)
        for k, vals in profiles.items()
    }
    for label in counts
}
stats = {}
for cutoff in [0, 0.5, 1]:
    hit = {
        label: {p for p, value in vals.items() if value > cutoff}
        for label, vals in table.items()
    }
    both = hit["pump_alpha"] & hit["pump_beta"]
    stats[str(cutoff)] = {
        **{key: len(value) for key, value in hit.items()},
        "both": len(both),
    }
print(counts, stats)
Path("results/v3/expression.json").write_text(
    json.dumps(
        dict(profiles=len(profiles), features=counts, thresholds=stats), indent=2
    )
    + "\n"
)
with open("results/v3/profiles.csv", "w") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["profile", *counts])
    w.writerows([[k, *(table[label][k] for label in counts)] for k in profiles])
