"""Sanity checks of the exported results and data used in the notes."""

import csv
import json
import math
from pathlib import Path


def load(n):
    return json.loads(Path("results/" + n + ".json").read_text())


def table(n):
    with open("results/" + n + ".csv") as f:
        return list(csv.DictReader(f))


g = json.loads(Path("data/cells.json").read_text())
assert g["edges"] == json.loads(Path("../data/network.json").read_text())["edges"]
for name in [
    "rest",
    "density",
    "ratio",
    "partialA",
    "partialB",
    "partialC",
    "strongConnected",
    "strongDisconnected",
    "ratioCut",
    "ratioMini",
    "densityMini",
    "mcSilent",
    "antagonist",
    "release",
]:
    j = load(name)
    stats = j["stats"]
    assert all(math.isfinite(x) for k, x in stats.items() if k != "name")
    rows = table(name)
    assert (
        float(rows[-1]["ms"]) == stats["ms"]
        and float(rows[-1]["spikes"]) == stats["spikes"]
    )
    assert stats["MC"] == stats["bandEvents"] == 0
    if name in ["rest", "density", "ratio", "partialA", "partialB", "partialC"]:
        assert stats["spikes"] == 0
    if name.startswith("strong"):
        assert stats["neuronsFired"] == 3 and max(x[0] for x in j["events"]) <= 250
        assert sum(x[2] for x in j["events"]) == stats["spikes"]
    if name.startswith("partial"):
        assert (
            j["settings"]["byCell"]
            == json.loads(Path("data/evidence/hypotheses.json").read_text())[name]
        )
assert abs(load("rest")["stats"]["axialUM"] - 0.3343) < 0.001
for dt in [0.025, 0.0125, 0.00625, 0.003125]:
    j = load("refine-" + str(dt))
    assert (
        j["stats"]["ms"] == 2000 and j["stats"]["MC"] == j["stats"]["bandEvents"] == 0
    )
    assert j["events"][-1][0] < 1000
assert (
    len(table("isolated")) == 129
    and sum(int(r["spikesLast30s"]) for r in table("isolated")) == 0
)
assert len(table("gradients")) == 48
assert len(table("convergence")) == 21
assert load("diagnostics")["test"]["responders"] == 21
assert load("diagnostics")["rmse_mV"] < 0.06
assert load("benchmarks")["pairs_with_fewer_arrests"] == 9
print(
    "Verified all 14 free runs, four refinements, 43 isolated settings and independent diagnostics."
)
