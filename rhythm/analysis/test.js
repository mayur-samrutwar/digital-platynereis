'use strict';
// Diagnostics only. These interventions are absent from all spontaneous runs.
const { physiology } = require('../src/engine'),
  { cholinergicBand } = require('../src/circuit');
const data = require('../data/cells.json'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const cells = physiology(data);
const band = cells.bandCells.ids;
const ids = cells.intrinsic.ids;
const r = data.receptor;
assert.equal(
  data.edges.filter((e) => e[0] === cells.mc && band.includes(e[1])).reduce((s, e) => s + e[2], 0),
  340,
);
assert.equal(band.length, 23);
assert.equal(ids.length, 3);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
function propagation(opts, excite = true) {
  const g = physiology(data, { channels: false, motorNoise: false, ...opts });
  if (excite) g.v[g.mc] = -40;
  const peaks = band.map(() => 0);
  for (let step = 0; step < 160; step++) {
    g.tick();
    band.forEach((i, k) => (peaks[k] = Math.max(peaks[k], g.v[i] - r.rest)));
  }
  const report = g.report();
  return {
    MC: report.MC,
    responders: peaks.filter((x) => x > 0.01).length,
    meanPeak_mV: mean(peaks),
    maxPeak_mV: Math.max(...peaks),
    bandEvents: report.bandEvents,
  };
}
const template = { nodes: [data.nodes[band[0]]], edges: [], receptor: r };
function assay(units, blockAch = false, dt = 0.05, receptor = r) {
  const v = [0];
  const b = cholinergicBand({ ...template, receptor }, { dt, blockAch }, v, [0], [0]);
  b.pulse(0, units);
  const response = [[0, 0]];
  for (let j = 1; j <= 160; j++) {
    b.step();
    response.push([j * 0.5, v[0] - r.rest]);
  }
  return {
    units,
    blockAch,
    peak_mV: Math.max(...response.map((a) => a[1])),
    events: b.events[0],
    response,
  };
}
const digest = ({ response, ...rest }) => rest;
const trials = [1, 2, 4, 8, 16, 32, 64].map((x) => digest(assay(x)));
const blocked = assay(1, true);
assert(blocked.peak_mV < 1e-6);
const base = assay(1),
  fine = assay(1, false, 0.025);
assert(Math.abs(base.peak_mV - r.observedPeak) < 0.2);
assert(Math.abs(base.peak_mV - fine.peak_mV) < 0.08);
const trace = fs
  .readFileSync('data/evidence/control_epsp.csv', 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((x) => x.split(',').map(Number));
const coords = trace.map(([t, obs]) => {
  const pos = Math.max(0, t - r.delay) * 2,
    j = Math.floor(pos);
  const predicted = base.response[j][1] * (1 - (pos - j)) + base.response[j + 1][1] * (pos - j);
  return [t, obs, predicted];
});
const rmse_mV = Math.sqrt(mean(coords.map((a) => (a[1] - a[2]) ** 2)));
const alternatives = Object.entries(r.alternatives).map(([tau, [delay, rise, fall, scale]]) => ({
  tau: +tau,
  ...digest(assay(1, false, 0.05, { ...r, tau: +tau, delay, rise, fall, scale })),
}));
const table = {
  noPulse: propagation({}, false),
  test: propagation({}),
  block: propagation({ blockAch: true }),
  silent: propagation({ silenceMC: true }),
  trials,
  halfStep: digest(fine),
  alternatives,
  rmse_mV,
};
assert(table.test.MC === 1 && table.test.responders > 0);
assert([table.block, table.silent, table.noPulse].every((x) => x.responders === 0));
fs.writeFileSync('results/diagnostics.json', JSON.stringify(table, null, 2) + '\n');
fs.writeFileSync(
  'results/response.csv',
  ['ms,observed_mV,simulated_mV', ...coords.map((a) => a.join(','))].join('\n') + '\n',
);
console.log(table);
