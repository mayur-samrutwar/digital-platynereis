#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p results
python3 analysis/check_contacts.py
python3 analysis/compare.py --initial
node analysis/calibrate.js
python3 analysis/plot.py
python3 analysis/compare.py
node analysis/validate.js
node analysis/shuffles.js
python3 build.py
python3 analysis/browser_check.py
