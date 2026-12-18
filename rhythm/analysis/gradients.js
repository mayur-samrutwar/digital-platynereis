'use strict';
// Diagnostic clamps only in the isolated preparation.
// Do ion or ATP changes explain the loss of the early discharges?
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
const result = [];
for (const dt of [0.05, 0.025])
  for (const factor of [1, 2])
    for (const ionsFixed of [false, true])
      for (const fuelFixed of [false, true]) {
        const g = physiology(sample, {
          isolatedTest: true,
          dt,
          currents: 7,
          scaleMode: 'leak',
          factor,
          channels: false,
        });
        const spikes = indices.map(() => []);
        for (let k = 0; k < 120000; k++) {
          g.tick();
          if (ionsFixed) {
            g.nai.fill(60);
            g.ki.fill(400);
          }
          if (fuelFixed) g.atp.fill(3);
          for (let j = 0; j < 3; j++) if (g.spikes[j] > spikes[j].length) spikes[j].push(g.ms);
        }
        for (let i = 0; i < 3; i++) {
          const times = spikes[i],
            late = times.filter((t) => t > 30000);
          assert.equal(g.spikes[i], times.length);
          assert(Number.isFinite(g.v[i]));
          const row = {
            dt,
            factor,
            ionsFixed,
            fuelFixed,
            cell: sample.nodes[i].name,
            spikes: times.length,
            last30s: late.length,
            lastSpike_ms: times.at(-1) ?? '',
            end_mV: g.v[i],
            Na_mM: g.nai[i],
            K_mM: g.ki[i],
            ATP_mM: g.atp[i],
          };
          result.push(row);
        }
      }
fs.writeFileSync(
  'results/gradients.csv',
  [Object.keys(result[0]), ...result.map(Object.values)].map((x) => x.join(',')).join('\n') + '\n',
);
