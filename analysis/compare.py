"""Descriptive replay against archived startle trials. No model fitting here."""

import csv
import json
import statistics
import subprocess
import sys
from collections import Counter
from pathlib import Path

with open("data/trials.csv", newline="") as f:
    fields, *near = csv.reader(f)
assert len(near) == 239 and len(set(r[0] for r in near)) == 9
cmd = """
const w=require('./src/ocean').ocean(require('./data/network.json'));
const input=JSON.parse(require('fs').readFileSync(0,'utf8'));
const replay=input.map(([offset,d,speed])=>{
 w.reset();w.advance(500);w.pulse(...w.local(offset,d),speed/30);
 let peak=0,onset=null,at=0;
 for(let ms=2;ms<=400;ms+=2){
    w.step();
    const u=(w.pose.fins[0]+w.pose.fins[1])/2;
    if(u>peak){peak=u;at=ms}
    if(u>=.1&&onset===null)onset=ms;
 }
 return [peak,onset,at];
});
console.log(JSON.stringify(replay));
"""
stim = [[67 if r[2] == "Head" else -83, float(r[3]), float(r[4])] for r in near]
initial = "--initial" in sys.argv
if initial:
    cmd = cmd.replace(
        ".ocean(require('./data/network.json'))",
        ".ocean(require('./data/network.json'),{twitch:0})",
    )
out = json.loads(
    subprocess.run(
        ["node", "-e", cmd],
        input=json.dumps(stim),
        text=True,
        capture_output=True,
        check=True,
    ).stdout
)
with open("results/replay_initial.csv" if initial else "results/replay.csv", "w") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(
        fields + ["modeled_extension", "modeled_onset_10pct_ms", "modeled_peak_ms"]
    )
    for row, prediction in zip(near, out, strict=True):
        w.writerow(row + prediction)


def rank_corr(x, y):
    def ranks(t):
        s = sorted(t)
        f = Counter(s)
        return [s.index(v) + (f[v] + 1) / 2 for v in t]

    return statistics.correlation(ranks(x), ranks(y))


report = {}
for site in ["Head", "Pygid", "All"]:
    ix = [i for i, r in enumerate(near) if r[2] == site or site == "All"]
    wide = [i for i in ix if near[i][5] == "WideE"]
    k = [i for i in wide if out[i][1] is not None]
    obs = [float(near[i][6]) for i in ix]
    med = statistics.median
    report[site] = dict(
        n=len(ix),
        observed_wide=len(wide),
        model_reaches_10pct_on_wide=len(k),
        angle_vs_model_rank=rank_corr(obs, [out[i][0] for i in ix]),
        angle_vs_speed_rank=rank_corr(obs, [stim[i][2] for i in ix]),
        wide_onset_ms=med(float(near[i][7]) for i in wide),
        model_onset_ms=med(out[i][1] for i in k),
        wide_peak_ms=med(float(near[i][8]) for i in wide),
        model_peak_ms=med(out[i][2] for i in wide),
    )
print(json.dumps(report, indent=2))
Path("results/initial.json" if initial else "results/replay.json").write_text(
    json.dumps(report, indent=2)
)
