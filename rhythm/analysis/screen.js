'use strict';
// Reduced preparation only. No injected current, synapses, stochastic forcing, or timer.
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
let results = [],
  settings = 0;
for (const scaleMode of ['capacitance', 'leak'])
  for (const factor of [0.5, 1, 2])
    for (let currents = 0; currents < 8; currents++) {
      if (!currents && settings) continue;
      settings++;
      const g = physiology(sample, {
        isolatedTest: true,
        currents,
        scaleMode,
        factor,
        seed: 1,
        channels: false,
      });
      const last = indices.map(() => []),
        max = indices.map(() => -Infinity),
        min = indices.map(() => Infinity);
      for (let step = 0; step < 120000; step++) {
        g.tick();
        for (let j = 0; j < 3; j++) {
          if (g.spikes[j] > last[j].length) last[j].push(g.ms);
          if (g.ms > 30000) {
            max[j] = Math.max(max[j], g.v[j]);
            min[j] = Math.min(min[j], g.v[j]);
          }
        }
      }
      for (let j = 0; j < 3; j++) {
        const times = last[j].filter((ms) => ms > 30000);
        const row = {
          id: sample.nodes[j].id,
          name: sample.nodes[j].name,
          scaleMode,
          factor,
          currents,
          spikes60s: last[j].length,
          spikesLast30s: times.length,
          minLast30_mV: min[j],
          maxLast30_mV: max[j],
          end_mV: g.v[j],
          ATP_mM: g.atp[j],
        };
        assert(Number.isFinite(max[j]) && Number.isFinite(g.v[j]));
        results.push(row);
      }
    }
fs.writeFileSync(
  'results/isolated.csv',
  [Object.keys(results[0]), ...results.map(Object.values)].map((x) => x.join(',')).join('\n') +
    '\n',
);
console.log(
  settings,
  'settings',
  results.length,
  'cell traces',
  results.filter((x) => x.spikes60s).length,
  'any spiking',
  results.filter((x) => x.spikesLast30s).length,
  'late spiking',
);
