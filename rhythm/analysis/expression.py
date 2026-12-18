"""Extract a small, auditable expression table from Williams et al. Fig 3 source data 2.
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
print(hashlib.sha256(p.read_bytes()).hexdigest())
families = {
    "HCN": "HCN[1-4]_",
    "T_type": "CAC1[GHI]_",
    "NaV": "SCNA_DROME",
    "AChR9_10": "ACHA[9A]_",
    "DBH": "DOPO_",
    "VAChT": "VACHT_|S18A3_",
    "TH": r"TY3H_|TY3H2_|TY3H1_|tyrosine (?:hydroxylase|3-monooxygenase)",
}
named = ["allatotropin", "pdf", "DLamide", "FLamide", "FVamide", "L11", "LYamide"]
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
        for tag in named:
            if text.lower() == "pdu_" + tag.lower():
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
with open("data/evidence/markers.csv", "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["row", "feature", "label", "accession", "SwissProt", "evalue", *labels])
    w.writerows(out)
