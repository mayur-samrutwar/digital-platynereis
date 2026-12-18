#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p results
python3 analysis/markers.py
python3 build.py --data-only
node analysis/screen.js
node analysis/gradients.js
node analysis/convergence.js
sh experiment.sh
node analysis/stress.js &
first=$!
node analysis/stress.js off
wait "$first"
sh refine.sh
sh check.sh
