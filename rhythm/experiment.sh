#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p results
node analysis/trials.js rest partialA &
one=$!
node analysis/trials.js release density densityMini mcSilent partialB &
two=$!
node analysis/trials.js ratio ratioCut ratioMini antagonist partialC &
three=$!
wait "$one"
wait "$two"
wait "$three"
node analysis/trials.js summary
