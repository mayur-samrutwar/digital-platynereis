"""Draw each held-out larva's mean error in peak timing. No plotting dependencies."""

import csv
import statistics
from pathlib import Path

with open("results/held_out_peak.csv", newline="") as source:
    trials = list(csv.DictReader(source))
labels = sorted({r["larva"] for r in trials})
assert len(labels) == 9 and len(trials) == 123


def timing_error(label, column):
    return statistics.mean(
        abs(float(r[column]) - float(r["observed_peak_ms"]))
        for r in trials
        if r["larva"] == label
    )


def y(error):
    return round(233 - 1.64 * error, 2)


chart = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="912" height="286" viewBox="0 0 912 286" role="img">',
    "<title>Mean absolute error in time to peak lift for each held-out larva</title>",
    '<rect width="912" height="286" fill="#08171d"/>',
    '<g font-family="Helvetica, Arial, sans-serif" font-size="15" fill="#b7c9cf">',
    '<text x="28" y="36" font-size="18" font-weight="bold" fill="#f0f5f3">Mean absolute timing error by larva (ms)</text>',
    '<circle cx="617" cy="30" r="5.5" fill="#ffc779"/>',
    '<text x="632" y="35" fill="#f0f5f3">Original</text>',
    '<rect x="727" y="24.5" width="11" height="11" fill="#85e8ce"/>',
    '<text x="748" y="35" fill="#f0f5f3">With muscle delay</text>',
]
for value in range(0, 101, 25):
    chart.append(f'<path d="M77 {y(value)}H884" stroke="#294149"/>')
    chart.append(f'<text x="59" y="{y(value) + 5}" text-anchor="end">{value}</text>')

for i, label in enumerate(labels):
    x = 119 + i * 90
    a = timing_error(label, "initial_ms")
    b = timing_error(label, "fitted_ms")
    chart.extend(
        [
            f"<g><title>{label} · Original {a:.1f} ms · With muscle delay {b:.1f} ms</title>",
            f'<path d="M{x} {y(a)}V{y(b)}" stroke="#79939a" stroke-width="2"/>',
            f'<circle cx="{x}" cy="{y(a)}" r="6" fill="#ffc779"/>',
            f'<rect x="{x - 5.5}" y="{y(b) - 5.5:.2f}" width="11" height="11" fill="#85e8ce"/>',
            f'<text x="{x}" y="261" text-anchor="middle">{label}</text></g>',
        ]
    )
chart.append("</g></svg>")
Path("docs/timing.svg").write_text("\n".join(chart) + "\n", encoding="utf-8")
