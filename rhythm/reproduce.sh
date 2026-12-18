#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p results/v3
python3 build.py --data-only
node analysis/ion_sensitivity.js
node analysis/ion_duration.js
# A fresh process per condition prevents shared state between runs.
node -e 'console.log(Object.keys(require("./analysis/ions").plans).join("\n"))' |
    xargs -n 1 -P "${JOBS:-3}" node analysis/ions.js
sh check.sh
