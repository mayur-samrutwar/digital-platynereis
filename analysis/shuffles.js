'use strict';
// Keep sensory location, observed multiplicities and per-cell directed degree
// and strength. Randomize partners within each source/destination class.
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const { rewire } = require('./rewire'),
  { ocean } = require('../src/ocean');
const g = require('../data/network.json');
function signature(rows) {
  const a = g.nodes.map(() => [0, 0, 0, 0]);
  for (const [i, j, w] of rows) {
    a[i][0]++;
    a[i][1] += w;
    a[j][2]++;
    a[j][3] += w;
  }
  return a;
}
const original = signature(g.edges);
const rows = [];
for (let i = 0; i <= 30; i++) {
  const seed = i ? 173000 + i : 0,
    edges = seed ? rewire(g, seed) : g.edges;
  assert.deepEqual(signature(edges), original);
  assert.equal(new Set(edges.map(([a, b]) => a * g.nodes.length + b)).size, g.edges.length);
  const w = ocean({ ...g, edges });
  function probe(k) {
    w.reset();
    w.advance(500);
    const { pose: b } = w;
    const ref = b.angle;
    if (k === 'left' || k === 'right') w.light(...w.local(130, k === 'left' ? -430 : 430));
    if (k === 'pulse') w.pulse(...w.local(67));
    let peak = 0,
      min = Infinity;
    for (let j = 0; j < 500; j++) {
      w.step();
      peak = Math.max(peak, b.lift);
      min = Math.min(min, b.speed);
    }
    return [((b.angle - ref) * 180) / Math.PI, peak, min];
  }
  const left = probe('left'),
    right = probe('right'),
    pulse = probe('pulse'),
    control = probe('none');
  rows.push([
    seed,
    left[0],
    right[0],
    right[0] - left[0],
    pulse[1] - control[1],
    control[2] - pulse[2],
  ]);
}
console.log(
  rows[0],
  [3, 4, 5].map((k) => rows.slice(1).filter((r) => r[k] < rows[0][k]).length),
);
fs.writeFileSync(
  'results/rewires.csv',
  [
    'seed,left_deg,right_deg,turn_difference_deg,head_lift_change,head_speed_drop_um_s',
    ...rows.map((v) => v.join(',')),
  ].join('\n') + '\n',
);
