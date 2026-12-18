'use strict';
const { physiology } = require('../src/engine'),
  data = require('../data/cells.json'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const off = process.argv.includes('off');
const cfg = { seed: 1, currents: 7, scaleMode: 'leak', factor: 2, synapses: !off };
const g = physiology(data, cfg);
const name = off ? 'strongDisconnected' : 'strongConnected';
const cells = [...g.intrinsic.ids, g.mc];
let prev = 0,
  events = [],
  rows = [
    'ms,cMNvl_mV,cMNd_mV,cMNATO_mV,MC_mV,band_mV,cMNvl_Nai,cMNd_Nai,cMNATO_Nai,cMNvl_Ki,cMNd_Ki,cMNATO_Ki,cMNvl_ATP,cMNd_ATP,cMNATO_ATP,spikes,cMNvl_spikes,cMNd_spikes,cMNATO_spikes,MC_spikes,bandEvents,axialUM',
  ];
const before = new Uint32Array(data.nodes.length);
for (let j = 0; j < 120000; j++) {
  g.tick();
  if (g.latest >= 0 && g.spikes[g.latest] > before[g.latest]) {
    for (const i of g.neurons)
      if (g.spikes[i] > before[i]) {
        events.push([g.ms, data.nodes[i].id, g.spikes[i] - before[i]]);
        before[i] = g.spikes[i];
      }
  }
  if ((j + 1) % 20 === 0) {
    const r = g.report();
    const row = [
      g.ms,
      ...cells.map((i) => g.v[i]),
      r.bandVoltage,
      ...[g.nai, g.ki, g.atp].flatMap((a) => g.intrinsic.ids.map((i) => a[i])),
      r.spikes,
      r.cMNvl,
      r.cMNd,
      r.cMNATO,
      r.MC,
      r.bandEvents,
      g.x,
    ];
    assert(row.every(Number.isFinite));
    rows.push(row.map((x) => +x.toPrecision(9)).join(','));
  }
}
const stats = g.report();
assert.equal(
  events.reduce((s, a) => s + a[2], 0),
  stats.spikes,
);
fs.writeFileSync('results/' + name + '.csv', rows.join('\n') + '\n');
fs.writeFileSync(
  'results/' + name + '.json',
  JSON.stringify({ settings: g.cfg, stats, events }, null, 2) + '\n',
);
console.log(
  name,
  stats.spikes,
  stats.cMNvl,
  stats.cMNd,
  stats.cMNATO,
  stats.MC,
  stats.bandEvents,
  stats.axialUM,
);
