"""Independent marker overlap. Characterization only, never assigns conductance."""

import csv
import json
import re
from collections import Counter
from pathlib import Path

h, *features = list(csv.reader(open("data/evidence/markers.csv")))
keys = h[6:]
assert len(keys) == 215
allrows = {}
for j, profile in enumerate(keys):
    name = re.sub("_[LR]$", "", profile)
    values = [float(x[j + 6]) for x in features]
    if name in allrows:
        assert values == allrows[name]
    allrows[name] = values
assert len(allrows) == 125
labels = list(dict.fromkeys(x[2] for x in features))
print("Transcripts", Counter(x[2] for x in features))
matrix = {}
for name, row in allrows.items():
    matrix[name] = {
        label: max(v for x, v in zip(features, row) if x[2] == label)
        for label in labels
    }
with open("results/profiles.csv", "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["profile", *labels])
    for name, row in matrix.items():
        w.writerow([name, *row.values()])
families = ["HCN", "T_type", "NaV"]
tests = {
    "cMNvl": ["pdf", "FLamide", "FVamide"],
    "cMNd_partial": ["pdf", "L11"],
    "cMNATO": ["allatotropin", "DLamide", "DBH"],
    "cMNATO_peptides": ["allatotropin", "DLamide"],
    "MC_partial": ["pdf", "VAChT"],
}
output = {}
for threshold in [0, 0.5, 1]:
    available = {
        k: [p for p, row in matrix.items() if row[k] > threshold] for k in labels
    }
    groups = {
        k: [p for p in matrix if all(p in available[tag] for tag in tags)]
        for k, tags in tests.items()
    }
    print("Threshold", threshold, "hits", groups)
    output[threshold] = {
        "nAbove": {k: len(v) for k, v in available.items()},
        "markerSets": tests,
        "hits": groups,
        "overlap": {
            k: {tag: sum(p in available[tag] for p in v) for tag in families}
            for k, v in groups.items()
        },
    }
    if threshold == 0:
        print(output[threshold]["nAbove"], output[threshold]["overlap"])
Path("results/markers.json").write_text(json.dumps(output, indent=2) + "\n")


# Generate all unique current subsets supported by partial peptide signatures,
# allowing a given profile to be used at most once in an assignment.
# A positive RNA value does not give a conductance or a cell identity.
def mask(profile, threshold):
    if not profile:
        return 0
    return 2 * int(matrix[profile]["HCN"] > threshold) + 4 * int(
        matrix[profile]["T_type"] > threshold
    )


def choices(threshold):
    groups = output[threshold]["hits"]
    return sorted(
        {
            (mask(d, threshold), mask(ato, threshold))
            for d in (groups["cMNd_partial"] or [None])
            for ato in (groups["cMNATO_peptides"] or [None])
            if d != ato or d is None
        }
    )


assert choices(0) == [(4, 6), (6, 6)]
assert choices(0.5) == [(0, 0), (4, 0)]
masks = {
    key: {"85530": 0, "1560393": d, "1302189": a}
    for key, (d, a) in zip(
        ["partialA", "partialB", "partialC"], choices(0) + [choices(0.5)[1]]
    )
}
Path("data/evidence/hypotheses.json").write_text(json.dumps(masks, indent=2) + "\n")
