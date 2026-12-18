'use strict';
// This module contains a worm-specific postsynaptic constraint and, separately,
// optional sensitivity experiments for three unmeasured presynaptic currents.
function cholinergicBand(data, cfg, voltage, ge, gi) {
  const ids = data.nodes.flatMap((x, i) =>
    x.role === 'effector' && x.name.startsWith('prototroch_') ? [i] : [],
  );
  const receptor = data.receptor,
    rest = receptor.rest;
  const mask = new Uint8Array(data.nodes.length);
  const state = () => new Float64Array(data.nodes.length);
  const slow = state(),
    fast = state(),
    k = state(),
    events = state(),
    calcium = state();
  const mc = data.nodes.findIndex((x) => x.id === '60061');
  const contacts = data.edges
    .filter((e) => e[0] === mc && ids.includes(e[1]))
    .reduce((s, e) => s + e[2], 0);
  // At starting ATP, a mean MC -> prototroch connection has one expected
  // event-sized response. This is an assumption about quantal occupancy.
  const expected = ((contacts / Math.max(1, ids.length)) * 0.25 * 3) / 3.3;
  const wInf = (v) => 0.5 * (1 + Math.tanh((v - 2) / 30));
  const mInf = (v) => 0.5 * (1 + Math.tanh((v + 1.2) / 18));
  const dt = cfg.dt,
    gl = 1 / receptor.tau;
  const caE = 120,
    kE = -84;
  const leakE = rest - 2.2 * mInf(rest) * (caE - rest) - 4 * wInf(rest) * (kE - rest);
  const close = Math.exp(-dt / receptor.fall),
    open = Math.exp(-dt / receptor.rise);
  for (const i of ids) {
    mask[i] = 1;
    voltage[i] = rest;
    k[i] = wInf(rest);
  }
  function pulse(i, units) {
    if (!mask[i]) throw Error('Outside the prototroch');
    if (cfg.blockAch) return;
    slow[i] += units * receptor.scale;
    fast[i] += units * receptor.scale;
  }
  function step() {
    for (const i of ids) {
      let v = voltage[i],
        w = k[i],
        s = slow[i],
        f = fast[i];
      let flow = 0;
      // Two-variable excitable membrane proxy. Voltage-gated Ca and K
      // terms are Morris-Lecar assumptions, not channel IDs from the worm.
      for (let j = 0; j < Math.round(0.5 / dt); j++) {
        const gCa = gl * 2.2 * mInf(v),
          gK = gl * 4 * w;
        const gA = gl * (s - f);
        const sum = gl + gCa + gK + gA + ge[i] + gi[i];
        const current =
          gl * (leakE - v) + gCa * (caE - v) + gK * (kE - v) - (gA + ge[i]) * v + gi[i] * (-75 - v);
        const u = v + (current * -Math.expm1(-dt * sum)) / sum;
        w += (wInf(v) - w) * -Math.expm1(-dt * 0.04 * Math.cosh((v - 2) / 60));
        flow += dt * gCa * (caE - v);
        if (v < -10 && u >= -10) events[i]++;
        v = u;
        s *= close;
        f *= open;
      }
      voltage[i] = v;
      k[i] = w;
      slow[i] = s;
      fast[i] = f;
      calcium[i] = flow;
    }
  }
  return { ids, mask, expected, events, calcium, step, pulse };
}

function hypothesis(nodes, cfg, v) {
  const keys = ['85530', '1560393', '1302189'];
  const ids = keys.map((sk) => nodes.findIndex((t) => t.id === sk)).filter((i) => i >= 0);
  const arr = () => new Float64Array(nodes.length);
  const p = arr(),
    h = arr(),
    m = arr(),
    b = arr(),
    gP = arr(),
    gCa = arr(),
    gH = arr();
  const mask = cfg.currents || 0;
  const flags = new Uint8Array(nodes.length);
  const masks = ids.map((i) => (cfg.byCell ? cfg.byCell[nodes[i].id] || 0 : mask));
  const enabled = ids.filter(
    (i, k) => masks[k] && (!cfg.isolateID || nodes[i].id === cfg.isolateID),
  );
  // Published leech subthreshold kinetics in ms and mV. These are
  // counterfactuals only. No voltage pattern or firing-rate target.
  const sig = (a, d, z) => 1 / (1 + Math.exp(a * (z + d)));
  const hInf = (z) => 1 / (1 + 2 * Math.exp(0.18 * (z + 47)) + Math.exp(0.5 * (z + 47)));
  const density = cfg.scaleMode === 'leak' ? 0.3 / 9.9 : 1 / 500;
  const factor = density * (cfg.factor ?? 1);
  const pMax = 7 * factor,
    hMax = 4 * factor,
    caMax = 3.2 * factor;
  for (const i of enabled) {
    flags[i] = masks[ids.indexOf(i)];
    p[i] = sig(-0.12, 39, v[i]);
    h[i] = hInf(v[i]);
    m[i] = sig(-0.42, 47.2, v[i]);
    b[i] = sig(0.36, 55, v[i]);
  }
  const relax = (y, target, tau) => y + (target - y) * -Math.expm1(-0.5 / tau);
  function step() {
    for (const i of enabled) {
      const z = v[i];
      p[i] = relax(p[i], sig(-0.12, 39, z), 10 + 200 * sig(0.4, 57, z));
      h[i] = relax(h[i], hInf(z), 700 + 1700 * sig(-0.1, 73, z));
      m[i] = relax(m[i], sig(-0.42, 47.2, z), 5 + 134 * sig(-0.4, 48.7, z));
      b[i] = relax(b[i], sig(0.36, 55, z), 5 + 134 * sig(-0.25, 43, z));
      if (flags[i] & 1) gP[i] = pMax * p[i];
      if (flags[i] & 4) gCa[i] = caMax * m[i] * m[i] * b[i];
      if (flags[i] & 2) gH[i] = hMax * h[i] * h[i];
    }
  }
  return { ids, enabled, flags, step, gP, gCa, gH };
}
if (typeof module !== 'undefined') module.exports = { cholinergicBand, hypothesis };
