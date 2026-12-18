"""Optional digitization of the control trace in Tosches 2014 Fig 6F.
Supply the original PubMed Central gr6.jpg. No body measurements enter this analysis.
"""

import csv
import hashlib
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

d = Path(__file__).resolve().parents[1] / "data/evidence"
f = Path(sys.argv[1])
img = cv2.imread(str(f)).astype(int)
assert img.shape == (512, 726, 3)
b, g, r = img.transpose(2, 0, 1)
ref = []
for x in range(440, 533):
    ys = np.where(
        ((r[:, x] - b[:, x]) > 65)
        & (r[:, x] > 200)
        & (g[:, x] > 117)
        & (np.arange(len(g)) > 440)
    )[0]
    if len(ys):
        ref.append((x, np.median(ys)))
x, y = np.array(ref).T
# Horizontal bar 9 px/ms, vertical bar 16 px/mV. Row 495.5 is baseline.
t = (x - 440) / 9
v = (495.5 - y) / 16


# alpha-like conductance relative to leak inferred for a representative event
# from the subthreshold voltage equation. Fixed candidate membrane time.
def curve(z, tau_m):
    delay, rise, fall, height = z
    step = 0.01
    s = np.arange(0, 11, step)
    a = np.maximum(0, s - delay)
    gate = height * (np.exp(-a / fall) - np.exp(-a / rise))
    u = 0
    volts = []
    for k in gate:
        volts.append(u)
        u += (-u + k * (70.45 - u)) * step / tau_m
    return np.interp(t, s, volts)


def estimate(tm):
    res = least_squares(
        lambda z: curve(z, tm) - v,
        [1.1, 0.6, 2, 0.2],
        bounds=([0, 0.06, 1, 0.001], [2.5, 1, 10, 2]),
    )
    return [*res.x, np.sqrt(np.mean(res.fun**2))]


choices = [1.5, 2.5, 3.0, 4.0]
fits = {str(tm): estimate(tm) for tm in choices}
print(fits)
chosen = fits["3.0"]
u = curve(chosen[:4], 3.0)
with (d / "control_epsp.csv").open("w", newline="") as out:
    w = csv.writer(out, lineterminator="\n")
    w.writerow(["time_ms", "digitized_change_mV", "subthreshold_approximation_mV"])
    w.writerows(zip(t, v, u))
q = dict(
    source="https://pmc-oa-opendata.s3.amazonaws.com/PMC4182423.1/gr6.jpg",
    sha256=hashlib.sha256(f.read_bytes()).hexdigest(),
    rest=-70.45,
    observedPeak=max(v),
    tau=3,
    delay=chosen[0],
    rise=chosen[1],
    fall=chosen[2],
    scale=chosen[3],
    rmse=chosen[4],
    alternatives=fits,
)
(d / "receptor.json").write_text(json.dumps(q, indent=2) + "\n")
