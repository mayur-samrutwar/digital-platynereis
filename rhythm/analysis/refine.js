'use strict';
// Repeat first two seconds of stress test in full network at finer resolution.
// The noise sequence is resampled at each step size.
const { physiology } = require('../src/engine'),
  data = require('../data/cells.json'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const dt = Number(process.argv[2]);
assert([0.025, 0.0125, 0.00625, 0.003125].includes(dt));
const cfg = { seed: 1, currents: 7, scaleMode: 'leak', factor: 2, dt };
const g = physiology(data, cfg);
const before = new Uint32Array(data.nodes.length);
let events = [];
for (let j = 0; j < 4000; j++) {
  g.tick();
  if (g.latest >= 0 && g.spikes[g.latest] > before[g.latest]) {
    for (const i of g.neurons)
      if (g.spikes[i] > before[i]) {
        events.push([g.ms, data.nodes[i].id, g.spikes[i] - before[i]]);
        before[i] = g.spikes[i];
      }
  }
}
const stats = g.report();
assert.equal(
  events.reduce((s, a) => s + a[2], 0),
  stats.spikes,
);
fs.writeFileSync(
  'results/refine-' + dt + '.json',
  JSON.stringify({ settings: g.cfg, stats, events }, null, 2) + '\n',
);
console.log(dt, stats.spikes, stats.MC, stats.bandEvents, events.at(-1));
