'use strict';
// Duration control. All three candidate neurons share the finite pool but no synapses.
// Intermediates test sensitivity to extrapolating two different efflux measurements.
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
const rows = [],
  conditions = [];

for (const bulkRatio of [0.25, 1])
  for (const fraction of [0.36, 0.41, 0.46, 0.51, 0.56, 0.61, 0.65]) {
    conditions.push({ bulkRatio, fraction });
  }
// Two-by-two starting composition test. The default pairs are already included above.
for (const fraction of [0.36, 0.65])
  for (const change of [{ startNa: 13 }, { startCl: 24 }, { startNa: 13, startCl: 24 }]) {
    conditions.push({ bulkRatio: 0.25, fraction, ...change });
  }
for (const { bulkRatio, fraction, ...changes } of conditions) {
  const transport = {
    ...changes,
    membrane: 'annelid',
    initial: 'axon',
    calibration: 'absolute',
    fraction,
    bulkRatio,
  };
  const g = physiology(sample, { transport, isolatedTest: true, channels: false });
  const initialNa = g.nai[0],
    initialCl = g.ions.cli[0];
  let last = null,
    first = null,
    total = 0,
    prev = 0;
  for (let step = 1; step <= 600000; step++) {
    g.tick();
    const n = g.spikes[0] + g.spikes[1] + g.spikes[2];
    if (n > total) {
      first ??= g.ms;
      last = g.ms;
      total = n;
    }
    if (step % 2000 === 0) {
      const error = g.ions.error();
      assert(error < 1e-8);
      const mean = (x) => (x[0] + x[1] + x[2]) / 3;
      rows.push({
        bulkRatio,
        fraction,
        seconds: g.ms / 1000,
        spikes: total - prev,
        total,
        first,
        last,
        bulkK: g.ions.bulk.k,
        bulkNa: g.ions.bulk.na,
        meanNa: mean(g.nai),
        meanK: mean(g.ki),
        meanATP: mean(g.atp),
        meanV: mean(g.v),
        initialNa,
        initialCl,
        error,
      });
      prev = total;
    }
  }
  console.log(
    bulkRatio,
    fraction,
    initialNa,
    initialCl.toFixed(2),
    total,
    first,
    last,
    g.ions.bulk.k.toFixed(2),
  );
}
fs.writeFileSync(
  'results/v3/duration.csv',
  [Object.keys(rows[0]), ...rows.map(Object.values)].map((row) => row.join(',')).join('\n') + '\n',
);
