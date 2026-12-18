'use strict';
const fs = require('node:fs'),
  g = require('../data/network.json'),
  ocean = require('../src/ocean').ocean;
const csv = fs
  .readFileSync('results/replay_initial.csv', 'utf8')
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((row) => row.split(','));
const wide = csv.filter((r) => r[5] === 'WideE');
const med = (a) => {
  const b = a.slice().sort((x, y) => x - y);
  return (b[Math.floor((a.length - 1) / 2)] + b[Math.floor(a.length / 2)]) / 2;
};
const candidates = [0, 20, 35, 50, 65, 80, 95, 110, 130, 155, 185, 220, 270];
const labels = [...new Set(wide.map((r) => r[0]))].sort();
const grid = {};
for (const twitch of candidates) {
  const w = ocean(g, { twitch });
  grid[twitch] = wide.map((row) => {
    w.reset();
    w.advance(500);
    w.pulse(...w.local(row[2] === 'Head' ? 67 : -83, +row[3]), +row[4] / 30);
    let peak = 0,
      at = 0,
      onset = null;
    for (let ms = 2; ms <= 400; ms += 2) {
      w.step();
      const u = (w.pose.fins[0] + w.pose.fins[1]) / 2;
      if (u > peak) {
        peak = u;
        at = ms;
      }
      if (u >= 0.1 && onset === null) onset = ms;
    }
    return [onset, at, peak];
  });
  console.log(
    twitch,
    med(grid[twitch].map((v) => v[1])),
    med(grid[twitch].map((v) => v[0])),
    med(grid[twitch].map((v) => v[2])),
  );
}
const I = wide.map((r, i) => i);
function loss(t, idx) {
  return idx.reduce((s, i) => s + Math.abs(grid[t][i][1] - Number(wide[i][8])), 0) / idx.length;
}
function choose(idx) {
  return candidates.reduce((a, b) => (loss(a, idx) <= loss(b, idx) ? a : b));
}
const rows = [],
  fold = {};
for (const label of labels) {
  const train = I.filter((i) => wide[i][0] !== label),
    test = I.filter((i) => wide[i][0] === label);
  const t = choose(train);
  fold[label] = { twitch: t, n: test.length };
  for (const i of test) {
    const real = Number(wide[i][8]),
      orig = grid[0][i][1],
      pred = grid[t][i][1];
    rows.push([
      label,
      wide[i][1],
      t,
      real,
      orig,
      pred,
      Math.abs(orig - real),
      Math.abs(pred - real),
    ]);
  }
}
const score = (k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
const summary = {
  trials: wide.length,
  chosen_ms: choose(I),
  before_mae: score(6),
  after_mae: score(7),
  fold,
};
console.log(summary);
fs.writeFileSync('results/fit.json', JSON.stringify(summary, null, 2));
fs.writeFileSync(
  'results/held_out_peak.csv',
  [
    'larva,trial,twitch_ms,observed_peak_ms,initial_ms,fitted_ms,initial_absolute_error_ms,fitted_absolute_error_ms',
    ...rows.map((x) => x.join(',')),
  ].join('\n') + '\n',
);
