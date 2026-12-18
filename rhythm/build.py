"""Assemble anatomical and phenotype data. Includes one effective receptor fit. No behavior training."""

import csv
import json
import sys
from collections import Counter
from pathlib import Path

D = Path(__file__).resolve().parent


def read(name):
    return (D / name).read_text()


def load(name):
    data_dir = (
        D.parent / "data" if name in ("network.json", "neurons.json") else D / "data"
    )
    return json.loads((data_dir / name).read_text())


def packed(obj):
    return json.dumps(
        obj, separators=(",", ":"), ensure_ascii=False, allow_nan=False
    ).replace("<", r"\u003c")


def evidence():
    # For the read-only results tab only. Never passed to the solver.
    def obj(name):
        return json.loads(read("results/" + name + ".json"))

    ids = ["85530", "1560393", "1302189"]
    runs = [obj("strongConnected"), obj("strongDisconnected")]
    rows = list(csv.reader(read("results/response.csv").splitlines()))[1:]
    counts = [sum(n for t, i, n in run["events"] if i in ids) for run in runs]
    late = [
        sum(n for t, i, n in run["events"] if t > 30000 and i in ids) for run in runs
    ]
    text = f"With release enabled the candidates fired {counts[0]} spikes. With release off they fired {counts[1]}. Both trials were silent over the final 30 seconds. Neither MC nor the primary band fired."
    assert late == [0, 0] and all(
        r["stats"]["MC"] == r["stats"]["bandEvents"] == 0 for r in runs
    )
    return dict(
        ids=ids,
        response=[[round(float(v), 5) for v in row] for row in rows],
        conditions=[dict(events=r["events"]) for r in runs],
        conclusion=text,
    )


def build():
    g = load("network.json")
    morph = load("morphometry.json")
    names = [
        "cholinergic",
        "glutamatergic",
        "serotonergic",
        "dopaminergic",
        "adrenergic",
    ]
    tx = {}
    for row in csv.reader((D / "data/neuronal_celltypes_table.csv").open()):
        if len(row) != 11:
            continue
        for k in names:
            if k in row[6].lower():
                for skid in row[10].split():
                    tx[skid] = k
    nodes = [
        dict(
            id=n["skid"],
            name=n["name"],
            role=n["role"],
            tx=tx.get(n["skid"], "unknown"),
            side=n["side"],
        )
        for n in g["nodes"]
    ]
    assert (len(nodes), len(g["edges"]), sum(e[2] for e in g["edges"])) == (
        6725,
        19075,
        32381,
    )
    assert len(morph["geometry"]) == len(nodes) and len(morph["paths"]) == len(
        g["edges"]
    )
    print(Counter(n["tx"] for n in nodes if "neuron" in n["role"]))
    assert all(nodes[i]["tx"] == "serotonergic" for i in g["groups"]["ser"])
    assert nodes[g["groups"]["MC"][0]]["tx"] == "cholinergic"
    base = packed(
        dict(
            nodes=nodes,
            edges=g["edges"],
            receptor=load("evidence/receptor.json"),
            **morph,
        )
    )
    (D / "data/cells.json").write_text(base)
    if "--data-only" in sys.argv:
        return
    version = (D.parent / "VERSION").read_text().strip()
    html = (
        read("src/template.html")
        .replace("__VERSION__", version)
        .replace("__STYLE__", read("src/style.css"))
    )
    html = html.replace("__CELLS__", base).replace(
        "__ANATOMY__", packed(load("neurons.json"))
    )
    html = html.replace("__EVIDENCE__", packed(evidence())).replace(
        "__SCENARIOS__", packed(load("evidence/hypotheses.json"))
    )
    code = "\n".join(
        read("src/" + part + ".js")
        for part in ["circuit", "engine", "anatomy", "scene", "figures", "ui"]
    )
    html = html.replace("__JS__", code)
    (D / "Rhythm Lab.html").write_text(html)
    print("Built", len(html), "characters")


if __name__ == "__main__":
    build()
