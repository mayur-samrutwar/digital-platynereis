#!/bin/sh
set -eu
cd "$(dirname "$0")"
node analysis/refine.js .003125 &
pid=$!
node analysis/refine.js .025
node analysis/refine.js .0125
node analysis/refine.js .00625
wait "$pid"
