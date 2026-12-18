"""Render the README spike raster from the two archived release-control trials."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "rhythm" / "results"
CELLS = [
    ("85530", "cMNvl"),
    ("1560393", "cMNd"),
    ("1302189", "cMNATO"),
    ("60061", "MC"),
]
TIME_MS = 300
LEFT, RIGHT = 122, 810


def x(ms):
    return LEFT + (RIGHT - LEFT) * ms / TIME_MS


def render():
    lines = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 924 360" role="img" aria-labelledby="title desc">',
        '<title id="title">Candidate neuron spikes with synaptic release enabled and blocked</title>',
        '<desc id="desc">Each tick is one simulated spike. In both conditions all spikes occurred in the first 206 milliseconds of the 60-second run. Motor neuron MC remained silent.</desc>',
        """<style>
            svg { background:#fff; font-family:system-ui,sans-serif; font-size:15px }
            text { fill:#24333f; font-variant-numeric:tabular-nums }
            .head { font-size:17px; font-weight:600 }
            .guide { stroke:#dfe5e9; stroke-width:1 }
            .on { stroke:#00746b }
            .off { stroke:#a44716 }
            @media (prefers-color-scheme:dark) {
              svg { background:#0d1117 } text { fill:#dce6ea }
              .guide { stroke:#303b46 } .on { stroke:#63d5bf } .off { stroke:#ffb27d }
            }
        </style>""",
    ]
    for name, condition, style, top in [
        ("strongConnected", "Synaptic release enabled", "on", 26),
        ("strongDisconnected", "Synaptic release blocked", "off", 173),
    ]:
        run = json.loads((RESULTS / (name + ".json")).read_text())
        stats, events = run["stats"], run["events"]
        assert stats["ms"] == 60000 and stats["MC"] == 0 and stats["bandEvents"] == 0
        assert run["settings"]["synapses"] == (style == "on")
        assert max(t for t, _, _ in events) == 206
        assert all(n == 1 and cell in dict(CELLS) for t, cell, n in events)
        assert len(events) == stats["spikes"]
        lines.append(f'<text class="head" x="16" y="{top}">{condition}</text>')
        lines.append(
            f'<text class="head" x="906" y="{top}" text-anchor="end">{len(events)} spikes</text>'
        )
        for tick in range(0, TIME_MS + 1, 50):
            lines.append(f'<path class="guide" d="M{x(tick):.1f} {top + 16}v104"/>')
        for row, (skid, label) in enumerate(CELLS):
            y = top + 29 + row * 26
            ts = [t for t, cell, _ in events if cell == skid]
            assert len(ts) == stats[label]
            lines.append(f'<text x="16" y="{y + 5}">{label}</text>')
            lines.append(f'<path class="guide" d="M{LEFT} {y}H{RIGHT}"/>')
            if ts:
                marks = "".join(f"M{x(t):.2f} {y - 8}v16" for t in ts)
                lines.append(f'<path class="{style}" d="{marks}" stroke-width="2.2"/>')
            lines.append(
                f'<text x="906" y="{y + 5}" text-anchor="end">{len(ts)}</text>'
            )
    for tick in range(0, TIME_MS + 1, 50):
        lines.append(
            f'<text text-anchor="middle" x="{x(tick):.1f}" y="316">{tick}</text>'
        )
    lines += [
        '<text text-anchor="middle" x="466" y="346">Time since simulation start (ms)</text>',
        "</svg>",
    ]
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    (ROOT / "docs" / "spikes.svg").write_text(render())
