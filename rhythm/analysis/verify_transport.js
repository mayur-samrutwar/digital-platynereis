'use strict';
const assert = require('node:assert/strict'),
  { ionTransport, annelidRates } = require('../src/transport');
const data = require('../data/cells.json'),
  { physiology } = require('../src/engine');
const near = (a, b, tol = 1e-10) => assert(Math.abs(a - b) < tol, a + ' vs ' + b);
function fixture(options = {}) {
  const s = {
    ids: [0, 1],
    area: [55, 81],
    volume: [11, 7],
    factor: [0.0005, 0.001],
    nai: [0, 0],
    ki: [0, 0],
    atp: [1.19, 0],
    ena: [0, 0],
    ek: [0, 0],
    pump: [0, 0],
    rt: 25.09,
    restPump: 2.19,
    dt: 0.5,
  };
  const t = ionTransport({ calibration: 'absolute', initial: 'annelid', ...options }, s);
  t.prepare();
  return { s, t };
}
{
  const { s, t } = fixture();
  // Native-unit conversion, K-dependent fraction, 3 Na per ATP.
  near((s.pump[0] * 3) / 0.09648533, 15.8 * 0.36);
  near(s.pump[1], 0);
  near(t.current(0, 10, 1), 0);
  near(t.current(25, 0, 1), 0);
  near(t.current(25, 10, 0), 0);
  assert(t.current(50, 10, 1) > t.current(25, 10, 1));
  assert(t.current(25, 20, 1) > t.current(25, 10, 1));
  assert(t.current(25, 10, 2) > t.current(25, 10, 1));
  const dose = s.pump[0] * s.dt * s.factor[0];
  t.advance([0, 0], [0, 0], [0, 0]);
  near(s.nai[0] - 25, -3 * dose);
  near(s.ki[0] - 280, 2 * dose);
  near(t.cycles, dose * s.volume[0]);
  near(t.error(), 0);
  assert(t.bulk.k < 10 && t.bulk.na > 400);
}
{
  const { s, t } = fixture({ capacity: 0 });
  near(s.pump[0], 0);
  // A finite amount changes sides. No forcing during the subsequent relaxation.
  t.advance([0, 0], [-1, 0], [0, 0]);
  near(s.ki[0], 280 - s.factor[0]);
  const expected = 10 + (s.factor[0] * s.volume[0]) / (t.shellV + t.bulkV);
  const z = [0, 0];
  for (let k = 0; k < 1500; k++) t.advance(z, z, z);
  near(t.ko[0], expected);
  near(t.ko[1], expected);
  near(t.bulk.k, expected);
  near(t.error(), 0);
}
{
  const { s, t } = fixture({ initial: 'axon', startNa: 13, startCl: 24 });
  near(s.nai[0], 13);
  near(t.cli[0], 24);
  near(t.ecl[0], s.rt * Math.log(24 / 560));
  const z = [0, 0];
  t.advance(z, z, [1, 0]);
  near(t.cli[0], 24 + s.factor[0]);
  assert(t.clo[0] < 560);
  near(t.error(), 0);
}
for (let v = -160; v <= 100; v += 0.5)
  assert(annelidRates(v).every((r) => Number.isFinite(r) && r >= 0));
near(annelidRates(-45)[0], 0.066 * 5.95);
near(annelidRates(-43)[0], 0.493, 0.04);
near(annelidRates(-3)[0], 2.77, 0.1);
const { plans } = require('./ions');
for (const [name, [, transport, opts]] of Object.entries(plans)) {
  const g = physiology(data, { ...opts, transport });
  assert.equal(g.neurons.length, 1627);
  const initial = g.ions.inventory();
  for (let n = 0; n < 160; n++) g.tick();
  const cleared = g.ions.cycles;
  near(g.report().pumpATP / 602214, cleared, 1e-7);
  assert(g.ions.error() < 1e-10);
  assert(
    g.ions.bulk.k !== (['extracted', 'axon', 'annelid'].includes(transport.initial) ? 10 : 18.6),
  );
  assert(g.ions.bulk.na > 0 && initial.k > 0);
  if (transport.capacity === 0) near(cleared, 0);
}
console.log('Passed stoichiometry, finite exchange, substrate, gate, ATP and mass checks.');
