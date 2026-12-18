"""Package the simulator, neural graph and display geometry for offline use."""

import hashlib
import json
from base64 import b64decode
from pathlib import Path

root = Path(__file__).resolve().parent


def read(path):
    return (root / path).read_text(encoding="utf-8")


graph = json.loads(read("data/network.json"))
geometry = json.loads(read("data/neurons.json"))
lines = geometry["paths"]
vertices = len(b64decode(geometry["xyz"], validate=True)) // 6
assert len(lines) == 1627 and sum(a[4] == 1 for a in lines) == 1626
assert {a[0] for a in lines} == {
    i for i, n in enumerate(graph["nodes"]) if "neuron" in n["role"]
}
assert sum(sum(a[6]) for a in lines) == vertices == 59378
assert (
    len(graph["edges"]) == 19075
    and sum(w for a, b, w in graph["edges"]) == 32381
    and len(graph["nodes"]) == 6725
)
data = json.dumps(dict(graph=graph, **geometry), separators=(",", ":")).replace(
    "<", r"\u003c"
)
modules = ["circuit", "ocean", "anatomy", "scene", "ui"]
code = "\n".join(read("src/" + f + ".js") for f in modules)
html = (
    read("src/template.html")
    .replace("__STYLE__", read("src/style.css"))
    .replace("__DATA__", data)
    .replace("__CODE__", code)
)
(root / "Swimming-Lab.html").write_bytes(html.encode())
print(
    "Swimming-Lab.html",
    len(html.encode()),
    "bytes",
    hashlib.sha256(html.encode()).hexdigest(),
)
