"""Recreate data/trials.csv from the archived SourceDataforR.zip."""

import csv
import hashlib
import io
import sys
from pathlib import Path
from zipfile import ZipFile

archive = Path(sys.argv[1])
assert (
    hashlib.sha256(archive.read_bytes()).hexdigest()
    == "a827c357641f3c16b9070f4c6271a6d08ad5ed348c5181008507ad1f5695b905"
)
with ZipFile(archive) as z:
    table = z.read(
        "SourceDataforR/Kynematics_measurements/Kinematics_measurementsWT.txt"
    ).decode()
rows = list(csv.reader(io.StringIO(table), delimiter="\t"))[1:]
near = [r for r in rows if r[2] in ("Head", "Pygid") and float(r[28]) < 150]
assert len(near) == 239 and len(set(r[1] for r in near)) == 9


def latency(row, index):
    if row[index] not in ("NA", ""):
        return (float(row[index]) - float(row[5])) * float(row[36])


with open("data/trials.csv", "w", newline="") as out:
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(
        "larva trial site distance_um speed_um_ms observed_grade peak_angle_deg observed_onset_ms observed_peak_ms".split()
    )
    for r in near:
        writer.writerow(
            [
                r[1],
                r[0],
                r[2],
                float(r[28]),
                float(r[15]) / float(r[36]),
                r[37],
                r[23],
                latency(r, 17),
                latency(r, 26),
            ]
        )
