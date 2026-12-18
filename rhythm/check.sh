#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p results
(cd .. && python3 analysis/check_contacts.py)
python3 analysis/markers.py > /dev/null
python3 analysis/benchmarks.py > /dev/null
python3 build.py --data-only
node analysis/test.js > /dev/null
node analysis/trials.js summary
python3 analysis/audit.py
python3 build.py
