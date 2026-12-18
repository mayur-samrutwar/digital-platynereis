"""Check the simulation's directed edge weights against individual CATMAID links."""

import csv
import json
from collections import Counter
from pathlib import Path

graph = json.loads(Path("data/network.json").read_text())
index = {node["skid"]: i for i, node in enumerate(graph["nodes"])}
assert len(index) == len(graph["nodes"]) == 6725

pairs = Counter()
published = Counter()
post_links = set()
connectors = set()
with open("data/contacts.csv", newline="") as f:
    for row in csv.DictReader(f):
        a = index[row["pre_skid"]]
        b = index[row["post_skid"]]
        assert row["post_link"] not in post_links
        post_links.add(row["post_link"])
        connectors.add(row["connector_id"])
        pairs[a, b] += 1
        if row["subset"] == "published":
            assert max(a, b) < 2675 and a != b
            published[a, b] += 1

assert len(connectors) == 32261
assert len(published) == 14066 and published.total() == 26881
assert len(post_links) == pairs.total() == graph["contacts"] == 32381
assert len(pairs) == len(graph["edges"]) == 19075
assert pairs == {(a, b): w for a, b, w in graph["edges"]}
print(f"Verified {pairs.total():,} contacts across {len(pairs):,} directed pairs.")
