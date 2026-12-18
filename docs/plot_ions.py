"""Draw the primary release-control comparison directly from the saved traces."""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "rhythm/results/v3"
ARMS = [
    ("annelid", "Lower pump estimate", "#b54d13"),
    ("upper", "Upper pump estimate", "#087467"),
    ("axonCut", "Lower, release blocked", "#5159af"),
]
LEFT, RIGHT = 88, 864


def x(t):
    return LEFT + t * (RIGHT - LEFT) / 60


def draw():
    out = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 456" role="img" aria-labelledby="title desc">',
        '<title id="title">Pump estimates and spontaneous firing over one minute</title>',
        '<desc id="desc">In the two runs using the lower estimate, extracellular potassium accumulates and neurons fire in a brief interval. Firing occurs even with synaptic release blocked. The upper estimate gives zero spikes.</desc>',
        '<rect width="100%" height="100%" fill="white"/>',
        "<style>text{font:15px system-ui,sans-serif;fill:#374451;font-variant-numeric:tabular-nums}.title{font-size:16px;font-weight:600;fill:#192d3a}.tick{fill:#556877;font-size:14px}</style>",
    ]

    def label(xx, yy, text, anchor="start", style=""):
        out.append(
            f'<text class="{style}" x="{xx:.1f}" y="{yy}" text-anchor="{anchor}">{text}</text>'
        )

    def curve(points, color, dash):
        path = " ".join(f"{a:.2f},{b:.2f}" for a, b in points)
        pattern = ' stroke-dasharray="6 5"' if dash else ""
        out.append(
            f'<polyline points="{path}" fill="none" stroke="{color}" stroke-width="2.6"{pattern} stroke-linejoin="round"/>'
        )

    for j, (key, name, color) in enumerate(ARMS):
        left = [88, 342, 602][j]
        curve([(left, 26), (left + 33, 26)], color, j == 2)
        label(left + 43, 31, name)

    for top, heading, limit in [
        (84, "Potassium in shared fluid (mM)", 40),
        (274, "Neuronal spikes per second", 80000),
    ]:
        label(LEFT, top - 16, heading, style="title")

        def y(value):
            return top + 120 * (1 - value / limit)

        for tick in range(5):
            value = limit * tick // 4
            label(LEFT - 12, y(value) + 5, f"{value:,}", "end", "tick")
            out.append(f'<path d="M{LEFT} {y(value)}H{RIGHT}" stroke="#dde4e6"/>')
        for t in range(0, 61, 10):
            label(x(t), top + 142, t, "middle", "tick")
        for key, _, color in ARMS:
            if top == 84:
                with (RESULTS / (key + ".csv")).open() as file:
                    points = [
                        (x(int(r["ms"]) / 1000), y(float(r["bulkK"])))
                        for r in csv.DictReader(file)
                        if int(r["ms"]) % 100 == 0
                    ]
            else:
                spikes = json.loads((RESULTS / (key + ".json")).read_text())["bySecond"]
                points = [
                    (x(t), y(n)) for i, n in enumerate(spikes) for t in (i, i + 1)
                ]
            curve(points, color, key == "axonCut")
    label((LEFT + RIGHT) / 2, 444, "Simulated time (s)", "middle", "tick")
    out.append("</svg>")
    (ROOT / "docs/ions.svg").write_text("\n".join(out) + "\n")


if __name__ == "__main__":
    draw()
