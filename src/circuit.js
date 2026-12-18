'use strict';
// Continuous firing rates. One state per reconstructed skeleton. All transmission
// follows a directed pair in the input graph. Contact counts do not determine signs.
function livingCircuit(data, opts = {}) {
  const nodes = data.nodes,
    n = nodes.length,
    groups = data.groups;
  const named = (re, role) =>
    nodes.flatMap((c, i) => ((!role || c.role === role) && i < 2675 && re.test(c.name) ? [i] : []));
  const one = (re) => {
    const a = named(re);
    if (a.length !== 1) throw Error('Unexpected cell count ' + re);
    return a[0];
  };
  const pdf = one(/^cMNPDF/),
    dc = one(/^cMNdc/),
    ato = one(/^cMNATO/);
  const bands = named(/^(prototroch|paratroch|akrotroch|metatroch)_/, 'effector');
  const muscles = named(/^MUS(ac|ob|chae)/, 'effector');
  const eyes = named(/^PRC_/, 'sensory neuron'),
    in1 = named(/^IN1_/, 'interneuron');
  const ventral = named(/^MUSlongV_/, 'effector'),
    dorsal = named(/^MUSlongD_/, 'effector');
  const visualMN = named(/^MN[12]_/, 'motoneuron');
  const preMotor = named(/^IN(sn|dc|vc)_/, 'interneuron');
  const ids = {
    ...groups,
    eyes,
    bands,
    muscles,
    in1,
    ventral,
    dorsal,
    visualMN,
    preMotor,
    pacers: [pdf, dc, ato],
    brake: [pdf, dc],
    ato: [ato],
    collar: groups.head.concat(groups.tail),
  };
  const dt = 2,
    rate = new Float64Array(n),
    syn = new Float64Array(n),
    input = new Float64Array(n);
  const beatInput = new Float64Array(n),
    beat = new Float64Array(n),
    fatigue = new Float64Array(n);
  const is = (g) => {
    const a = new Uint8Array(n);
    for (const i of g) a[i] = 1;
    return a;
  };
  const serotonin = is(groups.ser),
    band = is(bands),
    brake = is(ids.brake),
    cholin = is(groups.MC.concat(groups.Loop));
  const vis = is(in1),
    pr = is(eyes),
    sn = is(preMotor),
    mn = is(visualMN),
    vm = is(ventral),
    dm = is(dorsal);
  const tone = is(named(/^INton_/, 'interneuron'));
  const total = new Uint32Array(n),
    rTime = new Float64Array(n);
  for (const [a, b, w] of data.edges) total[b] += w;
  for (let i = 0; i < n; i++)
    rTime[i] = 1 - Math.exp(-dt / (nodes[i].role === 'effector' ? 13 : 8));
  rTime[dc] = rTime[pdf] = 0;
  const m = data.edges.length,
    pre = new Uint16Array(m),
    post = new Uint16Array(m),
    weight = new Float64Array(m);
  const driveEdges = [];
  // Split the opposing effects of serotonin and arrest-associated inputs at cilia.
  // Gains & signs are hypotheses; anatomy and multiplicities are held fixed.
  for (let j = 0; j < m; j++) {
    const [a, b, w] = data.edges[j];
    pre[j] = a;
    post[j] = b;
    let gain = 1;
    if (brake[b]) {
      gain = brake[a] ? (b === pdf ? 9 : 2.8) : a === ato || serotonin[a] ? -0.5 : 0.12;
    } else if (a === ato) {
      gain = serotonin[b] ? 2.8 : band[b] || cholin[b] ? -0.25 : 0.1;
    } else if (brake[a]) {
      gain = serotonin[b] ? -6 : cholin[b] ? 3 : band[b] ? 1 : 0.1;
    } else if (serotonin[a]) {
      if (band[b]) {
        driveEdges.push([a, b, w / (5 + total[b])]);
        continue;
      }
      gain = cholin[b] ? -0.11 : serotonin[b] ? 0.9 : 0.02;
    } else if (cholin[a] && serotonin[b]) gain = -1.1;
    else if (cholin[a] && band[b]) gain = 1.25;
    else if (pr[a] && vis[b]) gain = 2;
    else if (vis[a] && vis[b]) gain = -6;
    else if (vis[a] && tone[b]) gain = 2;
    else if (tone[a] && sn[b]) gain = 3;
    else if (sn[a] && mn[b]) gain = 3;
    else if (mn[a] && (vm[b] || dm[b])) gain = 2.4;
    else if (mn[a] && band[b]) gain = 0.35;
    weight[j] = (gain * w) / (5 + total[b]);
  }
  // Zero weights here belong to the separate ciliary beating channel.
  const side = (a, r) => a.filter((i) => nodes[i].side === (r ? 'right_side' : 'left_side'));
  for (const k of ['eyes', 'ventral', 'dorsal', 'muscles', 'bands', 'visualMN']) {
    ids[k + 'L'] = side(ids[k], false);
    ids[k + 'R'] = side(ids[k], true);
  }
  for (let s = 1; s <= 3; s++)
    ids['seg' + s] = muscles.filter((i) => nodes[i].region === 'segment_' + s);
  function mean(g, arr = rate) {
    let v = 0;
    for (const i of g) v += arr[i];
    return v / g.length;
  }
  const synStep = 1 - Math.exp(-dt / 4);
  const max = (a, b) => (a > b ? a : b);
  let seed = 1234,
    wander = 0,
    time = 0,
    mode = 'intact',
    mute = [],
    tonic = 1;
  function condition(k) {
    const modes = {
      intact: [],
      silent: [],
      cut: [],
      noEyes: eyes,
      noTouch: ids.collar,
      noMotor: visualMN,
      noSer: groups.ser,
      noClock: ids.pacers,
      noMC: groups.MC,
      noRope: groups.INrope,
      noCilia: bands,
    };
    if (!(k in modes)) throw Error('Unknown condition');
    mode = k;
    mute = modes[k];
    tonic = k === 'silent' ? 0 : 1;
    for (const i of mute) rate[i] = syn[i] = beat[i] = 0;
  }
  function reset(k = 'intact') {
    seed = opts.seed ?? 27485;
    wander = 0;
    time = 0;
    rate.fill(0);
    syn.fill(0);
    input.fill(0);
    beat.fill(0);
    beatInput.fill(0);
    fatigue.fill(0);
    fatigue[pdf] = fatigue[dc] = opts.initialFatigue ?? 0.157;
    condition(k);
  }
  function step(head = 0, tail = 0, left = 0, right = 0) {
    input.fill(0);
    beatInput.fill(0);
    if (mode !== 'cut') {
      for (let j = 0; j < m; j++) input[post[j]] += syn[pre[j]] * weight[j];
      for (let k = 0; k < driveEdges.length; k++) {
        const e = driveEdges[k];
        beatInput[e[1]] += syn[e[0]] * e[2];
      }
    }
    for (const i of groups.head) input[i] += head;
    for (const i of groups.tail) input[i] += tail;
    for (const i of ids.eyesL) input[i] += left;
    for (const i of ids.eyesR) input[i] += right;
    // Tonic excitability, with no direct force, pose, or behavioral commands.
    for (const i of groups.ser) input[i] += 0.15 * tonic;
    input[ato] += 0.1 * tonic;
    // Low-amplitude, seeded fluctuations in descending motor excitability.
    // A stationary AR(1) process gives reproducible variation between bouts.
    if (time % 20 === 0) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      wander = 0.974 * wander + 0.392 * ((2 * seed) / 4294967296 - 1);
    }
    const noise = (opts.noise ?? 0.00072) * tonic * wander;
    for (const i of ids.visualMNL) input[i] += max(0, noise);
    for (const i of ids.visualMNR) input[i] += max(0, -noise);
    for (let i = 0; i < n; i++) {
      const x = max(0, input[i]);
      const target = x / (1 + x);
      rate[i] += rTime[i] * (target - rate[i]);
    }
    // A slow adapting current and the measured reciprocal contacts give these
    // two cMNs bistability. Preserve their own integration state across steps.
    for (const i of ids.brake) {
      const x = (input[i] + 0.1 - fatigue[i]) / 0.011;
      const target = tonic / (1 + Math.exp(-x));
      rate[i] += 0.03921 * (target - rate[i]);
      fatigue[i] +=
        (dt * (rate[i] - fatigue[i])) / (rate[i] > 0.4 ? 5200 : (opts.recoveryMs ?? 45100));
    }
    for (const i of bands) beat[i] += 0.12 * (beatInput[i] - beat[i]);
    for (const i of mute) rate[i] = beat[i] = 0;
    for (let i = 0; i < n; i++) syn[i] += synStep * (rate[i] - syn[i]);
    time += dt;
  }
  const sample = () => Object.fromEntries(Object.keys(ids).map((k) => [k, mean(ids[k])]));
  reset();
  return {
    nodes,
    n,
    dt,
    rate,
    beat,
    ids,
    fatigue,
    sample,
    mean,
    step,
    reset,
    condition,
    get time() {
      return time;
    },
    get mode() {
      return mode;
    },
    driveEdges,
    weight,
    pre,
    post,
  };
}
if (typeof module !== 'undefined') module.exports = { livingCircuit };
