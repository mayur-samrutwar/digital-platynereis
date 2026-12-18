"""Optional rebuild from a directory of CATMAID compact-detail JSON batches."""

import csv
import json
import math
import statistics
import sys
from collections import defaultdict
from pathlib import Path

D = Path(__file__).resolve().parents[1] / "data"
shared = D.parents[1] / "data"
g = json.loads((shared / "network.json").read_text())
idx = {n["skid"]: i for i, n in enumerate(g["nodes"])}
end = defaultdict(set)
links = defaultdict(list)
for r in csv.DictReader(open(shared / "contacts.csv")):
    a, b = [r[k + "_skid"] for k in ["pre", "post"]]
    s, t = [int(r[k + "_treenode"]) for k in ["pre", "post"]]
    end[a].add(s)
    end[b].add(t)
    links[(idx[a], idx[b])].append((s, t))
geom = {}
loc = {}
for f in sorted(Path(sys.argv[1]).glob("*.json")):
    for skid, rec in json.loads(f.read_bytes())["skeletons"].items():
        if skid not in idx:
            continue
        tree = {r[0]: r for r in rec[0]}
        adj = defaultdict(list)
        for i, r in tree.items():
            if r[1] is None:
                root = i
            else:
                p = r[1]
                d = math.dist(r[3:6], tree[p][3:6]) / 1000
                adj[i].append((p, d))
                adj[p].append((i, d))
        cells = rec[2].get("soma", [])
        a = cells[0] if len(cells) == 1 else root
        rad = tree[a][6] / 1000 if len(cells) == 1 and tree[a][6] > 0 else None
        dist = {a: 0}
        todo = [a]
        length = 0
        while todo:
            u = todo.pop()
            for v, d in adj[u]:
                if v not in dist:
                    dist[v] = dist[u] + d
                    length += d
                    todo.append(v)
        assert len(dist) == len(tree)
        for k in end[skid]:
            loc[k] = dist[k]
        geom[idx[skid]] = [round(length, 4), rad, len(cells) == 1]
assert len(geom) == 6725
rads = [x[1] for i, x in geom.items() if x[1] and "neuron" in g["nodes"][i]["role"]]
print(
    len(rads),
    "neuron radii available, median",
    statistics.median(rads),
    min(rads),
    max(rads),
)
distances = []
for a, b, w in g["edges"]:
    assert len(links[a, b]) == w
    distances.append(round(statistics.mean(loc[s] + loc[t] for s, t in links[a, b]), 4))
print(
    len(distances),
    "pair paths, median, max",
    statistics.median(distances),
    max(distances),
)
with open(D / "morphometry.json", "w") as f:
    json.dump(
        dict(geometry=[geom[k] for k in range(len(geom))], paths=distances),
        f,
        separators=(",", ":"),
    )
