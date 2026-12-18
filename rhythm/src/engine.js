'use strict';
// Units: ms, mV, mS/cm², µA/cm², µm, mM. One engine for Node and the browser.
// There is no stimulus input, target trajectory or periodic drive.
function physiology(data, opts = {}) {
  const cfg = Object.assign(
    {
      seed: 1,
      dt: 0.05,
      feed: true,
      empty: false,
      synapses: true,
      channels: true,
      motors: true,
      motorNoise: true,
      gContact: 0.08,
      excitatory: 0.5,
      diameter: 0.25,
      gateDensity: 1,
      release: 0.25,
      miniHz: 0,
      blockAch: false,
      currents: 0,
      scaleMode: 'capacitance',
      factor: 1,
      silenceMC: false,
    },
    opts,
  );
  const { nodes, edges, geometry, paths } = data;
  const circuits =
    typeof module !== 'undefined' ? require('./circuit') : { cholinergicBand, hypothesis };
  const size = nodes.length,
    tickMS = 0.5,
    dt = cfg.dt,
    steps = Math.round(tickMS / dt);
  if (Math.abs(steps * dt - tickMS) > 1e-9) throw Error('dt must divide 0.5 ms');
  function array(value = 0) {
    return new Float64Array(size).fill(value);
  }
  function random(seed) {
    let s = seed | 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Independent streams. Blocking transmission does not change the channel noise sequence.
  const phenotype = random(cfg.seed + 5011),
    vesicle = random(cfg.seed + 9031);
  const gaussian = new Float64Array(65536);
  const fill = random(91827);
  for (let i = 0; i < 32768; i++) {
    const z = Math.sqrt(-2 * Math.log(1 - fill())) * Math.cos(2 * Math.PI * fill());
    gaussian[i] = z;
    gaussian[65535 - i] = -z;
  }
  function normal(seed) {
    let x = seed | 0;
    return function () {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      return gaussian[x & 65535];
    };
  }
  const noise = normal(0x0617b91 ^ cfg.seed),
    motorRand = normal(0x39e39a7 ^ cfg.seed);
  const neurons = [],
    passive = [],
    muscle = [],
    cilia = [],
    band = [[], [], [], []];
  const isCilium = new Uint8Array(size);
  const radius = array(),
    area = array(),
    volume = array(),
    concentration = array();
  const v = array(-65),
    m = array(),
    h = array(),
    n = array(),
    gi = array(),
    ge = array(),
    ser = array();
  const atp = array(cfg.empty ? 0 : 3),
    nai = array(60),
    ki = array(400),
    ena = array(),
    ek = array();
  const naFlow = array(),
    kFlow = array(),
    pump = array(),
    cost = array(),
    gain = array();
  const synType = new Uint8Array(size),
    activity = array(),
    spikes = new Uint32Array(size);
  const ca = array(),
    tension = array(),
    angle = array(),
    tip = array(),
    plus = array(),
    minus = array();
  const out = Array.from({ length: size }, () => []),
    buffer = Array.from({ length: 128 }, () => []);
  const T = 291.15,
    RT = (8.314462618 * T) / 96.48533,
    Kout = 18.6,
    Naout = 440;
  const E0 = -65,
    Na0 = RT * Math.log(Naout / 60),
    K0 = RT * Math.log(Kout / 400);
  const annelid = cfg.transport?.membrane === 'annelid';
  const cap = annelid ? 0.75 : 1;
  const rates = annelid
    ? typeof module !== 'undefined'
      ? require('./transport').annelidRates
      : annelidRates
    : null;
  const temp = Math.pow(3, (T - 273.15 - (annelid ? 5 : 6.3)) / 10);
  // Transition table for independent subunit samples conditioned on a frozen V.
  const stride = 12,
    gates = new Float64Array(2601 * stride);
  function trap(x) {
    return Math.abs(x) < 1e-9 ? 10 : x / -Math.expm1(-x / 10);
  }
  for (let j = 0; j <= 2600; j++) {
    const u = -160 + j / 10;
    const ab = annelid
      ? rates(u)
      : [
          0.1 * trap(u + 40),
          4 * Math.exp(-(u + 65) / 18),
          0.07 * Math.exp(-(u + 65) / 20),
          1 / (Math.exp(-(u + 35) / 10) + 1),
          0.01 * trap(u + 55),
          0.125 * Math.exp(-(u + 65) / 80),
        ];
    for (let q = 0; q < 3; q++) {
      const a = ab[2 * q],
        b = ab[2 * q + 1],
        off = j * stride + 4 * q;
      const inf = a / (a + b),
        d = -Math.expm1(-dt * temp * (a + b));
      const po = inf * d,
        pc = (1 - inf) * d;
      gates[off] = inf;
      gates[off + 1] = d;
      gates[off + 2] = po * (1 - po);
      gates[off + 3] = pc * (1 - pc);
    }
  }
  const rest = 950 * stride,
    gK0 = 36 * gates[rest + 8] ** 4,
    gNa0 = 120 * gates[rest] ** 3 * gates[rest + 4];
  // Only the historical squid control uses a resting pump balance to set the leak.
  const gNaMax = annelid ? 40 : 120,
    gKMax = annelid ? 8 : 36;
  const pumpRest = (gK0 * (E0 - K0)) / 2,
    leakNa = annelid
      ? (0.6 * 1.253) / (RT * Math.log(430 / 25) - E0)
      : (3 * pumpRest) / (Na0 - E0) - gNa0,
    leakCl = (annelid ? 0.6 : 0.3) - leakNa;
  const clip = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  for (let i = 0; i < size; i++) {
    const cell = nodes[i],
      [length, r] = geometry[i];
    radius[i] = r || 2.037;
    area[i] = 4 * Math.PI * radius[i] ** 2 + Math.PI * cfg.diameter * length;
    volume[i] = (4 * Math.PI * radius[i] ** 3) / 3 + (Math.PI * cfg.diameter ** 2 * length) / 4;
    concentration[i] = ((1e-2 / 96.48533) * area[i]) / volume[i];
    gain[i] = cfg.channels ? 1 / Math.sqrt(area[i] * cfg.gateDensity) : 0;
    if (cell.role.includes('neuron')) {
      neurons.push(i);
      m[i] = gates[rest];
      h[i] = gates[rest + 4];
      n[i] = gates[rest + 8];
    } else {
      passive.push(i);
      if (cell.role === 'effector' && cell.name.startsWith('MUS')) muscle.push(i);
      if (
        cell.role === 'effector' &&
        /^(prototroch|akrotroch|metatroch|paratroch)_/.test(cell.name)
      ) {
        cilia.push(i);
        isCilium[i] = 1;
        let group = cell.name.startsWith('paratroch_III')
          ? 3
          : cell.name.startsWith('paratroch_II')
            ? 2
            : cell.name.startsWith('paratroch_I')
              ? 1
              : 0;
        band[group].push(i);
      }
    }
    // Transmitter evidence alone does not give receptor polarity.
    const prior = phenotype();
    synType[i] =
      cell.tx === 'serotonergic'
        ? 2
        : cell.tx === 'cholinergic' || cell.tx === 'glutamatergic'
          ? 0
          : prior < cfg.excitatory
            ? 0
            : 1;
  }
  for (let j = 0; j < edges.length; j++) {
    const [a, b, w] = edges[j],
      lag = Math.max(1, Math.round((1 + paths[j] / 200) / tickMS));
    if (lag >= buffer.length) throw Error('delay out of range');
    out[a].push([b, w, lag]);
  }
  const bandCells = circuits.cholinergicBand(data, cfg, v, ge, gi);
  const intrinsic = circuits.hypothesis(nodes, cfg, v);
  const nicotinic = nodes.map((a) => a.tx === 'cholinergic');
  const mc = nodes.findIndex((a) => a.id === '60061');
  if (
    !cfg.isolatedTest &&
    (neurons.length !== 1627 ||
      cilia.length !== 72 ||
      edges.length !== 19075 ||
      bandCells.ids.length !== 23)
  )
    throw Error('unexpected graph');
  const indices = Int32Array.from(neurons);
  // The archived v2 analyses omit transport. All v3 experiments provide it.
  const clFlow = array();
  const ions = cfg.transport
    ? (typeof module !== 'undefined' ? require('./transport').ionTransport : ionTransport)(
        cfg.transport,
        {
          ids: indices,
          area,
          volume,
          factor: concentration,
          nai,
          ki,
          atp,
          ena,
          ek,
          pump,
          rt: RT,
          restPump: pumpRest,
          dt: tickMS,
        },
      )
    : null;
  const ecl = ions ? ions.ecl : null;
  const initNa = ions ? RT * Math.log(ions.bulk.na / nai[indices[0]]) : Na0;
  const initK = ions ? RT * Math.log(ions.bulk.k / ki[indices[0]]) : K0;
  const synNa = -initK / (initNa - initK),
    synK = initNa / (initNa - initK),
    hNa = (-21 - initK) / (initNa - initK);
  let ticks = 0,
    totalSpikes = 0,
    lastSource = -1,
    released = 0,
    axial = 0,
    velocity = 0,
    trav = 0;
  let bendPower = 0,
    totalATP = 0,
    pumpATP = 0,
    motorATP = 0,
    refilled = 0;
  function transmit(i) {
    if (!cfg.synapses || atp[i] <= 0 || (cfg.silenceMC && i === mc)) return;
    const prob = (cfg.release * atp[i]) / (0.3 + atp[i]);
    for (const [b, count, delay] of out[i]) {
      let k = 0;
      for (let q = 0; q < count; q++) if (vesicle() < prob) k++;
      if (k) {
        buffer[(ticks + delay) & 127].push(
          b,
          k,
          nicotinic[i] && bandCells.mask[b] ? 3 : synType[i],
        );
        released += k;
        cost[i] += (k * 1e4) / (602214 * volume[i]);
      }
    }
  }
  // Optional miniature release control. Poisson candidates at presynaptic
  // terminals, restricted to reconstructed contacts from classified neurons.
  // Thinning reflects the presynaptic ATP fraction. Nothing monitors behavior.
  const miniRandom = random(cfg.seed + 13481),
    terminals = [];
  if (cfg.miniHz > 0)
    for (const i of neurons) {
      for (const [target, count] of out[i])
        for (let k = 0; k < count; k++) terminals.push([i, target]);
    }
  const lambda = (terminals.length * cfg.miniHz * tickMS) / 1000;
  const wait = () => -Math.log(1 - miniRandom()) / lambda;
  let until = lambda ? wait() : Infinity;
  function miniature(arriving) {
    until -= 1;
    while (until <= 0) {
      const [i, b] = terminals[Math.floor(miniRandom() * terminals.length)];
      if (miniRandom() < atp[i] / (0.3 + atp[i]) && !(cfg.silenceMC && i === mc)) {
        arriving.push(b, 1, nicotinic[i] && bandCells.mask[b] ? 3 : synType[i]);
        released++;
        cost[i] += 1e4 / (602214 * volume[i]);
      }
      until += wait();
    }
  }
  function pumpState() {
    if (ions) return ions.prepare();
    for (let a = 0; a < indices.length; a++) {
      const i = indices[a];
      ena[i] = RT * Math.log(Naout / nai[i]);
      ek[i] = RT * Math.log(Kout / ki[i]);
      const sat = (1 + (40 / 60) ** 3) / (1 + (40 / nai[i]) ** 3);
      const drive = pumpRest * sat * (atp[i] / (0.5 + atp[i])) * (3.5 / 3);
      pump[i] = Math.min(drive, atp[i] / (tickMS * concentration[i]));
    }
  }
  function integrate() {
    // Frozen conductances over one substep. Membrane capacitance is 1 µF/cm².
    for (let a = 0; a < indices.length; a++) {
      const i = indices[a],
        old = v[i];
      const j = Math.max(0, Math.min(2600, Math.round((old + 160) * 10))) * stride;
      const M = m[i],
        H = h[i],
        K = n[i],
        sigma = gain[i];
      const sodium = gNaMax * M * M * M * H + leakNa,
        potassium = annelid ? gKMax * K * K : gKMax * K * K * K * K;
      // Split the nonselective cation conductance for a reversal near 0 mV.
      const cation = ge[i] + (0.01 * ser[i]) / (0.1 + ser[i]);
      let ns = sodium + cation * synNa,
        ks = potassium + cation * synK;
      let extra = 0;
      if (intrinsic.flags[i]) {
        // Decompose Ih into Na and K currents to give initial reversal -21 mV.
        const ratio = hNa;
        ns += intrinsic.gP[i] + intrinsic.gH[i] * ratio;
        ks += intrinsic.gH[i] * (1 - ratio);
        extra = intrinsic.gCa[i];
      }
      const sum = ns + ks + gi[i] + leakCl + extra;
      const current =
        extra * (135 - old) +
        ns * (ena[i] - old) +
        ks * (ek[i] - old) +
        gi[i] * ((ions ? ecl[i] : -75) - old) +
        leakCl * ((ions ? ecl[i] : E0) - old) -
        pump[i];
      const u = old + (current * -Math.expm1((-dt * sum) / cap)) / sum;
      v[i] = u;
      // Average voltage from charge balance under these same frozen conductances.
      const mid = old + (current - (cap * (u - old)) / dt) / sum;
      if (extra) cost[i] += Math.max(0, extra * (135 - mid)) * dt * concentration[i] * 0.5;
      if (ions) clFlow[i] += (leakCl + gi[i]) * (mid - ecl[i]) * dt;
      naFlow[i] += ns * (ena[i] - mid) * dt;
      kFlow[i] += ks * (ek[i] - mid) * dt;
      let A = M + (gates[j] - M) * gates[j + 1];
      let B = H + (gates[j + 4] - H) * gates[j + 5];
      let C = K + (gates[j + 8] - K) * gates[j + 9];
      if (sigma) {
        A += sigma * noise() * Math.sqrt(((1 - M) * gates[j + 2] + M * gates[j + 3]) / 180);
        B += sigma * noise() * Math.sqrt(((1 - H) * gates[j + 6] + H * gates[j + 7]) / 60);
        C +=
          sigma *
          noise() *
          Math.sqrt(((1 - K) * gates[j + 10] + K * gates[j + 11]) / (annelid ? 36 : 72));
      }
      m[i] = clip(A);
      h[i] = clip(B);
      n[i] = clip(C);
      if (old < -10 && u >= -10) {
        spikes[i]++;
        totalSpikes++;
        lastSource = i;
        activity[i] = 1;
        transmit(i);
      }
    }
  }
  // Antagonistic dynein populations with slip-bond detachment, elastic base
  // and compliant distal link. Equal resting occupancy, no supplied phases.
  const nMot = 100,
    copies = 32,
    load = 3,
    kon = 0.08,
    koff = 0.008;
  const bound0 = kon / (kon + koff * Math.exp(load));
  for (const i of cilia) plus[i] = minus[i] = bound0;
  function occupancy(x, speed, attachment) {
    const off = koff * Math.exp(load * (1 - speed)),
      rate = attachment + off;
    const change = -Math.expm1(-rate * tickMS);
    const p = (attachment / rate) * change,
      q = (off / rate) * change;
    const variance = ((1 - x) * p * (1 - p) + x * q * (1 - q)) / nMot;
    return clip(x + (1 - x) * p - x * q + (cfg.motorNoise ? motorRand() * Math.sqrt(variance) : 0));
  }
  function effectors() {
    let resistance = 6 * Math.PI * 50,
      force = 0,
      power = 0;
    for (const i of muscle) {
      const fuel = atp[i] / (0.3 + atp[i]),
        x = ca[i] * ca[i];
      tension[i] += ((fuel * x) / (0.04 + x) - tension[i]) * (tickMS / 45);
      cost[i] += tension[i] * 0.0004 * tickMS;
    }
    for (const i of cilia) {
      const prot = nodes[i].name.startsWith('prototroch_'),
        L = prot ? 16 : 10,
        half = L * 0.5;
      const fuel = cfg.motors ? atp[i] / (0.3 + atp[i]) : 0;
      const availability = fuel / (1 + 25 * ca[i] * ca[i]);
      const vmax = 0.12 * (1 + (0.5 * ser[i]) / (ser[i] + 0.1));
      const a = angle[i],
        b = tip[i],
        p = plus[i],
        q = minus[i];
      const speed = (availability * (p - q) - 0.21 * a) / (0.12 + availability * (p + q));
      const slip = Math.max(-1, Math.min(1, speed));
      plus[i] = occupancy(p, slip, kon * availability);
      minus[i] = occupancy(q, -slip, kon * availability);
      const da = vmax * speed,
        db = (a - b) / 5;
      angle[i] += da * tickMS;
      tip[i] += db * tickMS;
      const usage = ((p + q) * nMot * copies * availability * 0.15 * tickMS) / (602214 * volume[i]);
      cost[i] += usage;
      motorATP += Math.min(usage, atp[i]) * volume[i] * 602214;
      power += da * da;
      // Low Reynolds number axial force balance at link midpoints.
      // Drag per length perpendicular to a link is twice longitudinal drag.
      const A = a + 0.5 * tickMS * da,
        B = b + 0.5 * tickMS * db;
      const s = Math.sin(A),
        c = Math.cos(A),
        t = Math.sin(B),
        d = Math.cos(B);
      const drag = (copies * half * 2 * Math.PI) / (Math.log((2 * L) / 0.12) - 0.5);
      const vx = half * (da * c + 0.5 * db * d),
        vy = -half * (da * s + 0.5 * db * t);
      force -= drag * (half * da * c + (2 - t * t) * vx - t * d * vy);
      resistance += drag * (4 - s * s - t * t);
    }
    velocity = force / resistance;
    axial += velocity * tickMS;
    trav += Math.abs(velocity) * tickMS;
    bendPower = Math.sqrt(power / Math.max(1, cilia.length));
  }
  function energy() {
    if (ions) ions.advance(naFlow, kFlow, clFlow);
    for (let a = 0; a < indices.length; a++) {
      const i = indices[a],
        factor = concentration[i],
        cycles = pump[i] * tickMS;
      if (!ions) {
        nai[i] += (naFlow[i] - 3 * cycles) * factor;
        ki[i] += (kFlow[i] + 2 * cycles) * factor;
      }
      naFlow[i] = kFlow[i] = 0;
      cost[i] += cycles * factor;
      pumpATP += cycles * factor * volume[i] * 602214;
    }
    for (let i = 0; i < size; i++) {
      const used = Math.min(atp[i], cost[i] + 0.0002 * tickMS);
      const production = cfg.feed ? ((3 - atp[i]) * tickMS) / 500 : 0;
      totalATP += used * volume[i] * 602214;
      refilled += production * volume[i] * 602214;
      atp[i] += production - used;
      cost[i] = 0;
    }
  }
  const fast = Math.exp(-tickMS / 4),
    slow = Math.exp(-tickMS / 9),
    diff = Math.exp(-tickMS / 300);
  const glow = Math.exp(-tickMS / 35);
  function tick() {
    const arriving = buffer[ticks & 127];
    if (lambda && cfg.synapses) miniature(arriving);
    for (let j = 0; j < arriving.length; j += 3) {
      const i = arriving[j],
        amount = arriving[j + 1],
        kind = arriving[j + 2];
      if (kind === 3) bandCells.pulse(i, amount / bandCells.expected);
      else if (kind === 2) ser[i] += 0.02 * amount;
      else (kind === 0 ? ge : gi)[i] += (amount * cfg.gContact * 100) / area[i];
    }
    arriving.length = 0;
    pumpState();
    intrinsic.step();
    bandCells.step();
    for (let q = 0; q < steps; q++) integrate();
    for (let a = 0; a < passive.length; a++) {
      if (bandCells.mask[passive[a]]) continue;
      const i = passive[a],
        old = v[i],
        cation = ge[i] + (isCilium[i] ? 0 : (0.01 * ser[i]) / (0.1 + ser[i])),
        sum = 0.1 + cation + gi[i];
      v[i] =
        old +
        ((0.1 * (E0 - old) - cation * old + gi[i] * (-75 - old)) * -Math.expm1(-sum * tickMS)) /
          sum;
      // Passive reconstructions only relay a large threshold crossing.
      if (old < -30 && v[i] >= -30) transmit(i);
    }
    for (let i = 0; i < size; i++) {
      ge[i] *= fast;
      gi[i] *= slow;
      ser[i] *= diff;
      activity[i] *= glow;
    }
    for (const group of [cilia, muscle])
      for (const i of group) {
        const f = 1 / (1 + Math.exp(-(v[i] + 30) / 5)),
          ratio = atp[i] / (0.3 + atp[i]);
        ca[i] += tickMS * ((f * (1 - ca[i])) / 3 - (ca[i] * ratio) / 80);
        cost[i] += ca[i] * ratio * 0.00004 * tickMS;
      }
    effectors();
    energy();
    ticks++;
  }
  const mean = (arr, set) => {
    let s = 0;
    for (const i of set) s += arr[i];
    return s / set.length;
  };
  function report() {
    let active = 0,
      lo = Infinity,
      hi = -Infinity;
    for (let j = 0; j < indices.length; j++) {
      const i = indices[j];
      if (spikes[i]) active++;
      lo = Math.min(lo, v[i]);
      hi = Math.max(hi, v[i]);
    }
    return {
      ms: ticks * tickMS,
      spikes: totalSpikes,
      cMNvl: spikes[intrinsic.ids[0]],
      cMNd: spikes[intrinsic.ids[1]],
      cMNATO: spikes[intrinsic.ids[2]],
      MC: spikes[mc],
      bandEvents: bandCells.ids.reduce((s, i) => s + bandCells.events[i], 0),
      bandVoltage: mean(v, bandCells.ids),
      neuronsFired: active,
      releases: released,
      meanVoltage: mean(v, indices),
      minVoltage: lo,
      maxVoltage: hi,
      meanATP: mean(atp, indices),
      meanNa: mean(nai, indices),
      meanK: mean(ki, indices),
      meanPump: mean(pump, indices),
      ciliaRMS: bendPower * 1000,
      muscleTension: mean(tension, muscle),
      axialUM: axial,
      axialUMperMS: velocity,
      absoluteTravelUM: trav,
      usedATP: totalATP,
      suppliedATP: refilled,
      pumpATP,
      motorATP,
    };
  }
  pumpState();
  return {
    cfg,
    bandCells,
    ions,
    intrinsic,
    mc,
    tick,
    report,
    v,
    atp,
    m,
    h,
    n,
    ki,
    nai,
    spikes,
    activity,
    neurons,
    passive,
    muscle,
    cilia,
    angle,
    tip,
    band,
    ca,
    tension,
    volume,
    area,
    ge,
    gi,
    ser,
    synType,
    pump,
    transmit,
    get latest() {
      return lastSource;
    },
    get ms() {
      return ticks * tickMS;
    },
    get x() {
      return axial;
    },
  };
}
if (typeof module !== 'undefined') module.exports = { physiology };
