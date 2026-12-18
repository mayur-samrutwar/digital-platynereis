'use strict';
const { physiology } = require('../src/engine'),
  data = require('../data/cells.json'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const plans = [
  ...Object.entries(require('../data/evidence/hypotheses.json')).map(([name, byCell]) => [
    name,
    15,
    { byCell },
  ]),
  ['rest', 60, {}],
  ['release', 20, { seed: 2, miniHz: 0.01 }],
  ['antagonist', 20, { seed: 2, miniHz: 0.01, blockAch: true }],
  ['density', 15, { currents: 7 }],
  ['ratio', 15, { currents: 7, scaleMode: 'leak' }],
  ['ratioMini', 15, { currents: 7, scaleMode: 'leak', seed: 2, miniHz: 0.01 }],
  ['ratioCut', 15, { currents: 7, scaleMode: 'leak', synapses: false }],
  ['densityMini', 15, { currents: 7, seed: 2, miniHz: 0.01 }],
  ['mcSilent', 15, { seed: 2, miniHz: 0.01, silenceMC: true }],
];
function trial([name, seconds, opts]) {
  const g = physiology(data, opts);
  const keys = [...g.intrinsic.ids, g.mc];
  let lines = [],
    events = [],
    prev = 0,
    peak = -1e6,
    peakBand = -1e6,
    peakMC = -1e6,
    range = 0,
    active = 0;
  const log = () => {
    let r = g.report();
    const x = {
      ...r,
      ...Object.fromEntries(keys.map((q, k) => [['vl_mV', 'd_mV', 'ato_mV', 'MC_mV'][k], g.v[q]])),
    };
    if (!lines.length) lines.push(Object.keys(x).join(','));
    if (r.spikes !== prev) {
      events.push([g.ms, g.latest, data.nodes[g.latest].id, r.spikes]);
      prev = r.spikes;
    }
    lines.push(
      Object.values(x)
        .map((y) => +y.toPrecision(9))
        .join(','),
    );
    assert(Object.values(x).every(Number.isFinite));
    peak = Math.max(peak, ...g.intrinsic.ids.map((i) => g.v[i]));
    peakMC = Math.max(peakMC, g.v[g.mc]);
    peakBand = Math.max(peakBand, ...g.bandCells.ids.map((i) => g.v[i]));
    range = Math.max(range, Math.abs(g.x));
  };
  log();
  for (let k = 1; k <= seconds * 2000; k++) {
    g.tick();
    if (k % 20 === 0) log();
  }
  let stats = {
    name,
    seconds,
    ...g.report(),
    peakCandidateSample: peak,
    peakMCSample: peakMC,
    peakBandSample: peakBand,
    excursionSample: range,
  };
  fs.writeFileSync('results/' + name + '.csv', lines.join('\n') + '\n');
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
    stats.peakCandidateSample.toFixed(3),
    peakBand.toFixed(2),
    stats.axialUM.toFixed(2),
  );
}
function summary() {
  const rows = plans.map(
    ([name]) => JSON.parse(fs.readFileSync('results/' + name + '.json')).stats,
  );
  fs.writeFileSync(
    'results/summary.csv',
    [Object.keys(rows[0]), ...rows.map((x) => Object.values(x))]
      .map((r) => r.join(','))
      .join('\n') + '\n',
  );
}
if (require.main === module) {
  if (process.argv[2] === 'summary') summary();
  else for (const t of plans) if (process.argv.slice(2).includes(t[0])) trial(t);
}
