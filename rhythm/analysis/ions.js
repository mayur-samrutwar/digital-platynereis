'use strict';
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const data = require('../data/cells.json'),
  { physiology } = require('../src/engine');
const strong = { currents: 7, scaleMode: 'leak', factor: 2 };
const transfer = { initial: 'annelid', calibration: 'absolute' };
const axon = { membrane: 'annelid', initial: 'axon', calibration: 'absolute' };
const upper = { ...axon, fraction: 0.65 };
const plans = {
  annelid: [60, axon],
  upper: [60, upper],
  lowerSeed2: [60, axon, { seed: 2 }],
  upperSeed2: [60, upper, { seed: 2 }],
  extractedLow: [60, { ...axon, initial: 'extracted' }],
  extractedHigh: [60, { ...upper, initial: 'extracted' }],
  axonStrong: [60, axon, strong],
  upperStrong: [60, upper, strong],
  axonCut: [60, axon, { synapses: false }],
  axonNoPump: [20, { ...axon, capacity: 0 }],
  axonLargePool: [60, { ...axon, bulkRatio: 1 }],
  baseline: [60, {}],
  stress: [60, {}, strong],
  disconnected: [60, {}, { ...strong, synapses: false }],
  oldRate: [20, { calibration: 'legacyRate' }],
  absolute: [20, { calibration: 'absolute' }],
  transfer: [20, transfer],
  pumpOff: [20, { capacity: 0 }],
};
function run(name, [seconds, transport, opts = {}]) {
  const g = physiology(data, { transport, ...opts }),
    ions = g.ions;
  const monitored = [...g.intrinsic.ids, g.mc];
  const key = ['cMNvl', 'cMNd', 'cMNATO', 'MC'];
  const columns = [
    'ms',
    'spikes',
    'neuronsFired',
    'bandEvents',
    'meanNa',
    'meanK',
    'meanATP',
    'meanPump',
    'minVoltage',
    'maxVoltage',
    'axialUM',
  ];
  const lines = [
    [
      ...columns,
      'bulkNa',
      'bulkK',
      'bulkCl',
      'maxInventoryError',
      ...key.flatMap((n) =>
        ['V', 'spikes', 'Nai', 'Ki', 'Nao', 'Ko', 'pump', 'ATP'].map((x) => n + '_' + x),
      ),
    ].join(','),
  ];
  let maxError = 0,
    peakLocal = 0,
    lowLocal = Infinity;
  const prev = new Uint32Array(data.nodes.length);
  let first = null,
    last = null,
    bySecond = Array(seconds).fill(0),
    endSpikes = 0;
  function record() {
    const r = g.report(),
      err = ions.error();
    maxError = Math.max(maxError, err);
    const row = [
      ...columns.map((k) => r[k]),
      ions.bulk.na,
      ions.bulk.k,
      ions.bulk.cl,
      err,
      ...monitored.flatMap((i) => [
        g.v[i],
        g.spikes[i],
        g.nai[i],
        g.ki[i],
        ions.nao[i],
        ions.ko[i],
        g.pump[i],
        g.atp[i],
      ]),
    ];
    assert(row.every(Number.isFinite));
    assert(err < 1e-8);
    lines.push(row.map((x) => +x.toPrecision(10)).join(','));
  }
  record();
  for (let k = 1; k <= seconds * 2000; k++) {
    g.tick();
    if (g.latest >= 0 && g.spikes[g.latest] > prev[g.latest]) {
      first ??= g.ms;
      last = g.ms;
      for (const i of g.neurons)
        if (g.spikes[i] !== prev[i]) {
          const count = g.spikes[i] - prev[i];
          prev[i] = g.spikes[i];
          bySecond[Math.floor((k - 1) / 2000)] += count;
          if (k > seconds * 1000) endSpikes += count;
        }
    }
    for (const i of monitored) {
      peakLocal = Math.max(peakLocal, ions.ko[i]);
      lowLocal = Math.min(lowLocal, ions.ko[i]);
    }
    if (k % (k <= 4000 ? 10 : 100) === 0) record();
  }
  const r = g.report();
  assert.equal(
    r.spikes,
    bySecond.reduce((a, b) => a + b, 0),
  );
  const summary = {
    name,
    seconds,
    first,
    last,
    endSpikes,
    peakMonitoredK: peakLocal,
    minMonitoredK: lowLocal,
    maxError,
    ...r,
    bulkK: ions.bulk.k,
    bulkNa: ions.bulk.na,
  };
  const base = 'results/v3/' + name;
  fs.writeFileSync(
    base + '.json',
    JSON.stringify({ summary, settings: g.cfg, transport: ions.cfg, bySecond }, null, 2) + '\n',
  );
  fs.writeFileSync(base + '.csv', lines.join('\n') + '\n');
  console.log(
    name,
    r.spikes,
    r.neuronsFired,
    r.MC,
    r.bandEvents,
    last,
    ions.bulk.k.toFixed(2),
    r.axialUM.toFixed(3),
  );
}
if (require.main === module) for (const name of process.argv.slice(2)) run(name, plans[name]);
module.exports = { plans };
