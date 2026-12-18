"""Extract transporter-family hits from Williams et al. Fig 3 source data 2.
Only the original unmodified OOXML workbook is supported. No network access.
"""

import csv
import hashlib
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

p = Path(sys.argv[1])
digest = hashlib.sha256(p.read_bytes()).hexdigest()
if digest != "8445aea2cd0858fc4ed5b78e6e8c4fb3a018d375fbf78aa0d76504b86dcc1cf5":
    raise ValueError(
        "Use the original eLife.26349.027 workbook. Found SHA-256 " + digest
    )
families = {
    "pump_alpha": r"\|(?:AT1A[0-9]*|ATNA)_",
    "pump_beta": r"\|AT1B[0-9]*_",
    "inward_K": r"\|IRK[0-9]+_",
    "K_leak": r"\|KCNK[A-Z0-9]+_",
    "NKCC_like": r"\|S12A[12]_",
    "KCC_like": r"\|S12A[4567]_",
}
with zipfile.ZipFile(p) as z:
    ss = [
        "".join(x.itertext()).strip()
        for x in ET.fromstring(z.read("xl/sharedStrings.xml"))
    ]
    group = {}
    for i, text in enumerate(ss):
        for tag, regex in families.items():
            if re.search(regex, " ".join(text.split()), re.I):
                group[i] = tag
    out = []
    with z.open("xl/worksheets/sheet1.xml") as raw:
        buf = b""
        while block := raw.read(1048576):
            *rows, buf = (buf + block).split(b"</row>")
            for line in rows:
                row = line.split(b"<row ")[-1]
                ref = int(re.match(rb'.*?r="(\d+)"', row)[1])
                first = re.findall(rb'<c [^>]*?t="s"><v>(\d+)</v>', row[:170])
                hits = [int(i) for i in first[:2] if int(i) in group]
                if ref != 1 and not hits:
                    continue
                values = [
                    ss[int(v)] if b't="s"' in attr else v.decode()
                    for attr, v in re.findall(rb"<c ([^>]*?)><v>([^<]+)</v></c>", row)
                ]
                if ref == 1:
                    labels = values[3:]
                    print(
                        len(labels), len(set(re.sub("_[LR]$", "", x) for x in labels))
                    )
                    continue
                assert len(values) == len(labels) + 3, (ref, len(values), values[:3])
                name, desc, length, *v = values
                desc = " ".join(desc.split())
                sp = re.search(r"sp\|([^| ]+)\|([A-Z0-9_]+)", desc)
                score = re.search(r"E-value: *([^ ]+)", desc)
                out.append(
                    [
                        ref,
                        name,
                        group[hits[0]],
                        sp[1] if sp else "",
                        sp[2] if sp else "",
                        score[1] if score else "",
                        *v,
                    ]
                )
print("final row", ref)
with open("data/evidence/transport.csv", "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["row", "feature", "label", "accession", "SwissProt", "evalue", *labels])
    w.writerows(out)
