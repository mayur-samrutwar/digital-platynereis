'use strict';
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const g = require('../data/network.json'),
  { ocean } = require('../src/ocean');
const w = ocean(g),
  n = w.net,
  body = w.pose;
assert.equal(n.n, 6725);
assert.equal(g.edges.length, 19075);
assert.equal(
  g.edges.reduce((s, r) => s + r[2], 0),
  32381,
);
assert.equal(n.weight.filter((x) => x !== 0).length + n.driveEdges.length, g.edges.length);
assert(n.weight.every(Number.isFinite));
assert(g.edges.every(([a, b], i) => n.pre[i] === a && n.post[i] === b));
const sizes = {
  bands: 72,
  eyes: 22,
  head: 19,
  tail: 12,
  ventral: 41,
  dorsal: 42,
  muscles: 192,
  MC: 1,
  Loop: 2,
  ser: 4,
  INrope: 2,
};
for (const [k, len] of Object.entries(sizes)) assert.equal(n.ids[k].length, len);
const csv = [
  'intervention,stimulus,speed_before_um_s,minimum_speed_um_s,peak_extension_fraction,turn_deg_1s,speed_after_2s_um_s,peak_INrope,peak_IN1,peak_MN12',
];
function trial(mode, stim) {
  w.reset(mode);
  w.advance(500);
  const start = body.speed,
    angle = body.angle;
  let min = start,
    peak = 0,
    rope = 0,
    input = 0,
    mn = 0;
  if (['head', 'tail', 'far'].includes(stim))
    w.pulse(...w.local(stim === 'tail' ? -83 : 67, stim === 'far' ? 800 : 0));
  if (['left', 'right'].includes(stim)) w.light(...w.local(130, stim === 'left' ? -430 : 430));
  for (let t = 0; t < 1000; t += n.dt) {
    w.step();
    min = Math.min(min, body.speed);
    peak = Math.max(peak, body.lift);
    rope = Math.max(rope, n.mean(n.ids.INrope));
    input = Math.max(input, n.mean(n.ids.in1));
    mn = Math.max(mn, n.mean(n.ids.visualMN));
  }
  const turn = ((body.angle - angle) * 180) / Math.PI;
  w.advance(1000);
  const end = body.speed;
  assert(n.rate.every((v) => v >= 0 && v <= 1));
  assert(Number.isFinite(end + peak + angle));
  csv.push([mode, stim, start, min, peak, turn, end, rope, input, mn].join(','));
  return { start, min, peak, turn, end, rope, input, mn };
}
const trials = {};
for (const k of [
  'intact',
  'silent',
  'cut',
  'noTouch',
  'noEyes',
  'noMotor',
  'noSer',
  'noClock',
  'noRope',
  'noMC',
  'noCilia',
]) {
  const d = {};
  for (const s of ['rest', 'head', 'tail', 'far', 'left', 'right']) d[s] = trial(k, s);
  trials[k] = d;
}
const a = trials.intact,
  ex = trials.noEyes;
assert(a.rest.start > 100 && a.head.min < 0.1 * a.rest.start && a.head.end > 0.88 * a.rest.start);
assert(a.head.peak > 0.55 && a.tail.peak > 0.45 && a.far.peak < 0.05);
assert(a.head.rope > trials.noTouch.head.rope * 10);
assert(a.head.peak > trials.noRope.head.peak);
assert.equal(trials.noTouch.head.peak, trials.noTouch.rest.peak);
assert.equal(trials.noTouch.tail.min, trials.noTouch.rest.min);
assert(a.left.turn < -35 && a.right.turn > 35);
assert.equal(ex.left.turn, ex.rest.turn);
assert.equal(ex.right.turn, ex.rest.turn);
assert(Math.abs(trials.noMotor.right.turn - trials.noMotor.left.turn) < 15);
for (const s of Object.values(trials.cut)) assert.equal(s.end + s.start + s.peak, 0);
for (const k of ['silent', 'noSer', 'noCilia']) assert.equal(trials[k].rest.start, 0);
const intervals = [],
  timeline = ['seconds,speed_um_s,ciliary_drive,closure,MC,cMN_brake,serotonergic'];
let stopped = false;
w.reset();
for (let t = 0; t < 165000; t += 20) {
  w.advance(20);
  const close = body.closure > 0.8;
  if (close !== stopped) intervals.push({ stopped: close, ms: n.time });
  stopped = close;
  if (t % 100 === 0)
    timeline.push(
      [
        n.time / 1000,
        body.speed,
        body.cilia,
        body.closure,
        n.mean(n.ids.MC),
        n.mean(n.ids.brake),
        n.mean(n.ids.ser),
      ].join(','),
    );
}
console.log(intervals);
assert(intervals.length >= 6);
const period = (intervals[4].ms - intervals[0].ms) / 2000;
assert(period > 62 && period < 82);
w.reset('noClock');
w.advance(74000);
assert(w.history.every((row) => row[9] > 100));
fs.writeFileSync('results/controls.csv', csv.join('\n') + '\n');
fs.writeFileSync('results/autonomous.csv', timeline.join('\n') + '\n');
fs.writeFileSync('results/summary.json', JSON.stringify({ period, intervals, trials }, null, 2));
console.log(
  'All tests passed. 66 matched simulations. Modeled period in seconds',
  period,
  'Trials',
  a,
);
