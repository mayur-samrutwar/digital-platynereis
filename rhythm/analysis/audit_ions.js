'use strict';
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const { plans } = require('./ions'),
  presets = require('../data/evidence/ion_presets.json');
const dir = 'results/v3/';
const read = (name) => JSON.parse(fs.readFileSync(dir + name + '.json'));
const reports = [];
const { physiology } = require('../src/engine'),
  data = require('../data/cells.json');
for (const key of Object.keys(presets)) assert(key in plans);

for (const [name, [seconds, transport, settings = {}]] of Object.entries(plans)) {
  const { summary: r, settings: recorded, bySecond, transport: resolved } = read(name);
  assert.equal(r.name, name);
  const g = physiology(data, { transport, ...settings });
  assert.deepEqual(g.cfg, recorded);
  assert.deepEqual(g.ions.cfg, resolved);
  assert(Object.values(r).every((x) => x === null || typeof x === 'string' || Number.isFinite(x)));
  if (!recorded.synapses) assert.equal(r.releases, 0);

  assert.deepEqual(recorded.transport, transport);
  for (const [k, v] of Object.entries(settings)) assert.deepEqual(recorded[k], v);
  for (const [k, v] of Object.entries(transport)) assert.deepEqual(resolved[k], v);
  if (name in presets) assert.deepEqual(presets[name], transport);
  assert.equal(r.seconds, seconds);
  assert.equal(r.ms, seconds * 1000);
  assert(r.maxError < 1e-8 && r.maxError >= 0);
  assert.equal(bySecond.length, seconds);
  assert.equal(
    bySecond.reduce((a, b) => a + b, 0),
    r.spikes,
  );
  assert.equal(
    bySecond.slice(seconds / 2).reduce((a, b) => a + b, 0),
    r.endSpikes,
  );
  assert(bySecond.every((n) => Number.isInteger(n) && n >= 0));
  if (r.spikes) {
    assert.equal(Math.ceil(r.first / 1000), bySecond.findIndex((n) => n > 0) + 1);
    assert.equal(Math.ceil(r.last / 1000), bySecond.findLastIndex((n) => n > 0) + 1);
  } else {
    assert.equal(r.first, null);
    assert.equal(r.last, null);
  }

  const [header, ...rows] = fs
    .readFileSync(dir + name + '.csv', 'utf8')
    .trim()
    .split('\n');
  const cols = header.split(','),
    keys = [
      'ms',
      'spikes',
      'neuronsFired',
      'bandEvents',
      'MC_spikes',
      'meanNa',
      'meanK',
      'bulkNa',
      'bulkK',
      'axialUM',
    ];
  assert.equal(rows.length, 401 + (seconds - 2) * 20);
  let previous = -1,
    total = 0,
    worst = 0;

  for (const row of rows) {
    const raw = row.split(',').map(Number);
    assert(raw.every(Number.isFinite) && raw.length === cols.length);
    assert.equal(raw[0], previous < 0 ? 0 : previous + (previous < 2000 ? 5 : 50));
    previous = raw[0];
    worst = Math.max(worst, raw[cols.indexOf('maxInventoryError')]);
    if (previous % 1000 === 0) {
      if (previous) total += bySecond[previous / 1000 - 1];
      assert.equal(raw[1], total);
    }
    // Replay the opening interval against the current engine and the plan, independently of the JSON.
    if (previous <= 10) {
      while (g.ms < previous) g.tick();
      const check = {
        ...g.report(),
        bulkNa: g.ions.bulk.na,
        bulkK: g.ions.bulk.k,
        bulkCl: g.ions.bulk.cl,
      };
      for (const [j, key] of cols.entries())
        if (key in check)
          assert(Math.abs(check[key] - raw[j]) < 1e-6, name + ' ' + previous + ' ' + key);
    }

    for (const field of ['meanNa', 'meanK', 'bulkNa', 'bulkK', 'bulkCl'])
      assert(raw[cols.indexOf(field)] > 0);
  }
  assert(Math.abs(worst - r.maxError) < 1e-18);
  const last = rows.at(-1).split(',').map(Number);
  for (const k of keys) {
    const key = k === 'MC_spikes' ? 'MC' : k;
    assert(Math.abs(last[cols.indexOf(k)] - r[key]) < 1e-6);
  }
  assert.equal(r.pumpATP === 0, transport.capacity === 0);
  reports.push(r);
}
const sensitivity = fs
  .readFileSync(dir + 'sensitivity.csv', 'utf8')
  .trim()
  .split('\n')
  .slice(1);
assert.equal(sensitivity.length, 168);
assert(sensitivity.every((r) => +r.split(',').at(-1) < 1e-8));
const duration = fs
  .readFileSync(dir + 'duration.csv', 'utf8')
  .trim()
  .split('\n')
  .slice(1);
assert.equal(duration.length, 20 * 300);
const conditions = new Map();
for (const row of duration) {
  const values = row.split(',').map(Number);
  assert(values.every(Number.isFinite) && values.at(-1) < 1e-8);
  const [bulk, fraction, t, n, total] = values;
  const key = [bulk, fraction, values.at(-3), values.at(-2)].join('-');
  const prev = conditions.get(key) ?? [0, 0];
  assert.equal(prev[0] + 1, t);
  assert.equal(prev[1] + n, total);
  conditions.set(key, [t, total]);
}
assert(conditions.size === 20 && [...conditions.values()].every(([t]) => t === 300));
assert.equal(read('expression').thresholds['0'].both, 103);
const report =
  [Object.keys(reports[0]), ...reports.map(Object.values)].map((row) => row.join(',')).join('\n') +
  '\n';
fs.writeFileSync(dir + 'summary.csv', report);
console.log(
  'Verified',
  reports.length,
  'full-network runs plus 168 cell traces and 20 five-minute trials. Maximum sampled relative ion error',
  Math.max(...reports.map((r) => r.maxError)),
);
