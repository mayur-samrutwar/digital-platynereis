'use strict';
// Three candidates in isolation, no synapses or injected current. Exchange is
// through one finite volume. No value is reset during integration.
const { physiology } = require('../src/engine'),
  data = require('../data/cells.json'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const indices = ['85530', '1560393', '1302189'].map((id) =>
  data.nodes.findIndex((n) => n.id === id),
);
const sample = {
  nodes: indices.map((i) => data.nodes[i]),
  geometry: indices.map((i) => data.geometry[i]),
  edges: [],
  paths: [],
  receptor: data.receptor,
};
const results = [];
function run(
  { fraction = 0.36, bulkRatio = 0.25, width = 0.0177, permeability = 0.0014, capacity = 1 },
  currents,
  dt = 0.05,
  seed = 1,
  noise = false,
) {
  const transport = {
    membrane: 'annelid',
    initial: 'axon',
    calibration: 'absolute',
    fraction,
    bulkRatio,
    width,
    permeability,
    capacity,
  };
  const g = physiology(sample, {
    transport,
    isolatedTest: true,
    dt,
    currents,
    scaleMode: 'leak',
    factor: 2,
    channels: noise,
    seed,
  });
  const start = [0, 0, 0],
    last = [0, 0, 0],
    late = [0, 0, 0],
    peak = [0, 0, 0];
  for (let step = 1; step <= 120000; step++) {
    g.tick();
    for (let i = 0; i < 3; i++) {
      if (start[i] < g.spikes[i]) {
        last[i] = g.ms;
        if (g.ms > 30000) late[i] += g.spikes[i] - start[i];
        start[i] = g.spikes[i];
      }
      peak[i] = Math.max(peak[i], g.ions.ko[i]);
    }
  }
  assert(g.ions.error() < 1e-8);
  for (let i = 0; i < 3; i++)
    results.push({
      fraction,
      bulkRatio,
      width,
      permeability,
      capacity,
      currents,
      dt,
      noise,
      seed,
      cell: sample.nodes[i].name,
      spikes: g.spikes[i],
      late: late[i],
      last: last[i],
      peakK: peak[i],
      endK: g.ions.ko[i],
      bulkK: g.ions.bulk.k,
      endV: g.v[i],
      Nai: g.nai[i],
      Ki: g.ki[i],
      ATP: g.atp[i],
      error: g.ions.error(),
    });
}
for (const fraction of [0.36, 0.65])
  for (const currents of [0, 7]) {
    for (const bulkRatio of [0.1, 0.25, 1, 4]) run({ fraction, bulkRatio }, currents);
    for (const change of [
      { width: 0.0118 },
      { width: 0.0236 },
      { permeability: 0.001 },
      { permeability: 0.0018 },
      { capacity: 0 },
    ])
      run({ fraction, ...change }, currents);
    for (const dt of [0.025, 0.0125]) run({ fraction }, currents, dt);
    for (const seed of [1, 2, 3]) run({ fraction }, currents, 0.05, seed, true);
  }
fs.writeFileSync(
  'results/v3/sensitivity.csv',
  [Object.keys(results[0]), ...results.map(Object.values)].map((row) => row.join(',')).join('\n') +
    '\n',
);
console.log(
  results.length,
  'cell traces;',
  results.filter((r) => r.late).length,
  'fired in last half.',
);
