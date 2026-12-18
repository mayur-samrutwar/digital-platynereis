'use strict';
const el = (id) => document.getElementById(id),
  txt = (id, x) => (el(id).textContent = x);
const data = JSON.parse(el('record').textContent),
  anatomy = JSON.parse(el('geom').textContent);
const water = el('water'),
  pose = { angle: -0.27, x: 0, y: 0, bend: 0, roll: 0, lift: 0, fins: new Float32Array(6) };
const state = { nodes: data.nodes, rate: new Float64Array(data.nodes.length) };
const world = { pose, net: state, track: [] },
  lens = microscope(water, world, anatomy);
const mc = data.nodes.findIndex((a) => a.name === 'MC');
const variants = {
  open: {},
  minis: { miniHz: 0.01 },
  antagonist: { miniHz: 0.01, blockAch: true },
  silentMC: { miniHz: 0.01, silenceMC: true },
  blocked: { synapses: false },
  locked: { motors: false },
  depleted: { empty: true, feed: false },
  reserve: { feed: false },
  quiet: { channels: false, motorNoise: false },
};
let brain,
  historyRows,
  metrics,
  running = true,
  panel = '',
  selected = mc,
  mode = 'both',
  frame,
  last = 0,
  balance = 0,
  hover = -1;
const capacity = 2001,
  vTrace = new Float64Array(capacity),
  aTrace = new Float64Array(capacity),
  xTrace = new Float64Array(capacity),
  naTrace = new Float64Array(capacity),
  koTrace = new Float64Array(capacity);
// Retain one second of voltage for interactive inspection of any classified cell.
const neuralIDs = data.nodes.flatMap((x, i) =>
  x.role.includes('neuron') || (x.role === 'effector' && x.name.startsWith('prototroch_'))
    ? [i]
    : [],
);
const voltages = new Float32Array(capacity * neuralIDs.length);
let capture = null,
  stopped = '';
let index = 0,
  available = 0,
  cellCount = 0;
function start() {
  const scheme = el('currents').value;
  const variation = {
    base: {},
    ...Object.fromEntries(
      Object.entries(JSON.parse(el('scenarios').textContent)).map(([key, byCell]) => [
        key,
        { byCell },
      ]),
    ),
    density: { currents: 7 },
    ratio: { currents: 7, scaleMode: 'leak' },
    strong: { currents: 7, scaleMode: 'leak', factor: 2 },
  };
  brain = physiology(data, {
    ...variation[scheme],
    transport: JSON.parse(el('ionPlans').textContent)[el('ionMode').value],
    ...variants[el('condition').value],
    seed: +el('seed').value,
  });
  txt(
    'rationale',
    scheme === 'base'
      ? {
          annelid: 'Lower pump estimate from Myxicola. No stimulus.',
          upper: 'Upper pump estimate from Myxicola. No stimulus.',
          axonLargePool: 'Lower estimate with 4× the shared fluid volume.',
          axonNoPump: 'Annelid channels. The sodium–potassium pump is disabled.',
          extractedLow: 'Lower pump estimate. Start with 13 mM Na⁺ and 24 mM Cl⁻ inside.',
          extractedHigh: 'Upper pump estimate. Start with 13 mM Na⁺ and 24 mM Cl⁻ inside.',
          baseline: 'Earlier squid channels with a finite fluid pool.',
          absolute: 'Squid channels with the lower pump estimate.',
          pumpOff: 'Squid channels. The sodium–potassium pump is disabled.',
        }[el('ionMode').value]
      : brain.cfg.byCell
        ? {
            partialA: 'Slow Ca in cMNd. Slow Ca and HCN in cMNATO.',
            partialB: 'Slow Ca and HCN in cMNd and cMNATO.',
            partialC: 'Slow Ca in cMNd only.',
          }[scheme] + ' Partial marker matches, leech kinetics.'
        : 'Experimental leech currents added to all three candidates. Their presence in this worm is unknown.',
  );
  if (!el('watch0')) setupWatch();
  capture = null;
  stopped = '';
  el('play').disabled = false;
  pose.engine = brain;
  pose.x = pose.y = 0;
  index = 0;
  available = 0;
  cellCount = 0;
  historyRows = [];
  world.track = [[0, 0]];
  metrics = brain.report();
  el('miniNote').hidden = !brain.cfg.miniHz;
  historyRows.push(
    [
      ...Object.keys(metrics),
      'supply',
      'seed',
      'condition',
      'currents',
      'ionMode',
      'bulkNa',
      'bulkK',
      'bulkCl',
      'inventoryError',
      ...watch
        .slice(0, 4)
        .flatMap((i) =>
          ['NaIn', 'KIn', 'NaOut', 'KOut', 'ClIn', 'ClOut', 'pump'].map(
            (k) => data.nodes[i].id + '_' + k,
          ),
        ),
      'MC_mV',
      'cMNvl_mV',
      'cMNd_mV',
      'cMNATO_mV',
      'primaryCell_mV',
    ].join(','),
  );
  save();
  sample();
  supply();
  play(true);
  render();
}
function save() {
  historyRows.push(
    [
      ...Object.values(metrics).map((x) => +x.toPrecision(9)),
      +brain.cfg.feed,
      brain.cfg.seed,
      el('condition').value,
      el('currents').value,
      el('ionMode').value,
      brain.ions.bulk.na,
      brain.ions.bulk.k,
      brain.ions.bulk.cl,
      brain.ions.error(),
      ...watch
        .slice(0, 4)
        .flatMap((i) => [
          brain.nai[i],
          brain.ki[i],
          brain.ions.nao[i],
          brain.ions.ko[i],
          brain.ions.cli[i],
          brain.ions.clo[i],
          brain.pump[i],
        ]),
      brain.v[mc],
      ...brain.intrinsic.ids.map((i) => brain.v[i]),
      brain.v[brain.bandCells.ids[0]],
    ].join(','),
  );
}
function sample() {
  let a = 0,
    na = 0;
  let k = index * neuralIDs.length;
  for (const i of neuralIDs) {
    if (!brain.bandCells.mask[i]) {
      a += brain.atp[i];
      na += brain.nai[i];
    }
    voltages[k++] = brain.v[i];
  }
  vTrace[index] = brain.v[selected];
  aTrace[index] = a / brain.neurons.length;
  xTrace[index] = brain.x;
  naTrace[index] = na / brain.neurons.length;
  koTrace[index] = brain.ions.bulk.k;
  index = (index + 1) % capacity;
  available = Math.min(available + 1, capacity);
  cellCount = Math.min(cellCount + 1, capacity);
}
function advance(steps) {
  for (let j = 0; j < steps; j++) {
    const prev = brain.latest;
    try {
      brain.tick();
    } catch (err) {
      play(false);
      stopped = err.message;
      el('play').disabled = true;
      return;
    }
    sample();
    // This breakpoint affects the viewer only. No time or event enters the solver.
    if (prev < 0 && brain.latest >= 0 && el('catch').checked) {
      capture = { i: brain.latest, at: brain.ms + 150 };
    }
    if (brain.ms % 10 === 0) {
      metrics = brain.report();
      save();
      world.track.push([brain.x * Math.cos(pose.angle), brain.x * Math.sin(pose.angle)]);
      if (world.track.length > 100) world.track.shift();
    }
    if (capture && brain.ms >= capture.at) {
      play(false);
      pin(capture.i);
      view('neural');
      capture = null;
      break;
    }
  }
}
function plot(id, series, count, lower, upper, color) {
  const c = el(id),
    ctx = c.getContext('2d'),
    w = c.clientWidth,
    h = c.clientHeight;
  if (!w || !h) return;
  const d = Math.min(2, devicePixelRatio || 1);
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
  }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const compact = w < 220,
    left = compact ? 27 : 33,
    right = w - 4,
    top = 13,
    bottom = h - 19;
  const first = index + capacity - count;
  for (let k = 0; k < count; k++) {
    const value = series[(first + k) % capacity];
    upper = Math.max(upper, Math.ceil(value));
    lower = Math.min(lower, Math.floor(value));
  }
  const y = (x) => top + ((upper - x) / (upper - lower)) * (bottom - top);
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = '#294047';
  ctx.fillStyle = '#94a7ac';
  ctx.font = '10px -apple-system,system-ui,sans-serif';
  ctx.textAlign = 'right';
  for (const val of [upper, (upper + lower) / 2, lower]) {
    ctx.beginPath();
    ctx.moveTo(left, y(val));
    ctx.lineTo(right, y(val));
    ctx.stroke();
    ctx.fillText(String(+val.toFixed(1)), left - 6, y(val) + 3);
  }
  ctx.fillText('now', right, h - 3);
  ctx.textAlign = 'left';
  ctx.fillText('−1 s', left, h - 3);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = color;
  ctx.beginPath();
  for (let k = 0; k < count; k++) {
    const xx = right - ((count - 1 - k) / (capacity - 1)) * (right - left),
      yy = y(series[(first + k) % capacity]);
    if (!k) ctx.moveTo(xx, yy);
    else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(right, y(series[(index + capacity - 1) % capacity]), 2, 0, TAU);
  ctx.fill();
}
function render() {
  if (!brain) return;
  const r = brain.report();
  for (const i of brain.neurons) state.rate[i] = Math.max(0, Math.min(1, (brain.v[i] + 80) / 80));
  pose.x = brain.x * Math.cos(pose.angle);
  pose.y = brain.x * Math.sin(pose.angle);
  lens.focus(0);
  lens.draw();
  txt('clock', (brain.ms / 1000).toFixed(3) + ' s');
  txt('activity', stopped ? 'Stopped' : running ? 'No stimulus' : 'Paused');
  txt(
    'speed',
    stopped ||
      r.spikes +
        (r.spikes === 1 ? ' spike  ·  ' : ' spikes  ·  ') +
        r.meanATP.toFixed(2) +
        ' mM ATP',
  );
  el('dot').style.background = running ? '#9ae3c8' : '#88959d';
  txt('marker', mode === 'body' ? '72 ciliated cells' : '1,627 neurons');
  const flags = [];
  if (brain.ions.cfg.capacity === 0) flags.push('Pump off');
  if (brain.cfg.byCell) flags.push('RNA hypothesis ' + el('currents').value.slice(-1));
  if (brain.cfg.currents)
    flags.push(
      'Leech ' + { density: 'density', ratio: 'ratio', strong: '2× ratio' }[el('currents').value],
    );
  if (brain.cfg.miniHz > 0) flags.push('Minis');
  if (brain.cfg.blockAch) flags.push('ACh block');
  if (brain.cfg.silenceMC) flags.push('Silent MC');
  if (!brain.cfg.feed) flags.push('ATP supply off');
  if (!brain.cfg.synapses) flags.push('Synapses blocked');
  if (!brain.cfg.motors) flags.push('Dynein disabled');
  if (!brain.cfg.channels) flags.push('No molecular noise');
  txt('flag', flags.join(' · '));
  el('flag').hidden = !flags.length;
  txt('cellLabel', data.nodes[selected].name + ' · mV');
  txt('vRead', brain.v[selected].toFixed(2));
  const showNa = el('middle').value === 'na',
    showK = el('rightTrace').value === 'k';
  txt('aRead', (showNa ? r.meanNa : r.meanATP).toFixed(3));
  txt('xRead', (showK ? brain.ions.bulk.k : r.axialUM).toFixed(3));
  const rest = brain.bandCells.mask[selected] ? data.receptor.rest : -65;
  plot('volt', vTrace, cellCount, rest - 2, rest + 2, '#95dfca');
  if (showNa)
    plot('fuel', naTrace, available, Math.floor(r.meanNa) - 1, Math.ceil(r.meanNa) + 1, '#b4c8ff');
  else plot('fuel', aTrace, available, 0, 3, '#b4c8ff');
  if (showK)
    plot(
      'travel',
      koTrace,
      available,
      Math.floor(brain.ions.bulk.k) - 1,
      Math.ceil(brain.ions.bulk.k) + 1,
      '#ffcd8d',
    );
  else plot('travel', xTrace, available, -2, 2, '#ffcd8d');
  if (panel === 'signals') {
    watch.forEach((i, k) => {
      txt('reading' + k, brain.v[i].toFixed(2));
      txt('total' + k, eventsOf(i));
      el('watch' + k).setAttribute('aria-pressed', selected === i);
    });
    txt('sharedK', brain.ions.bulk.k.toFixed(3) + ' mM');
    txt('sharedNa', brain.ions.bulk.na.toFixed(3) + ' mM');
    txt('massError', brain.ions.error().toExponential(1));
    const i = selected;
    txt(
      'selection',
      brain.bandCells.mask[i]
        ? 'This ciliated cell uses the measured receptor response. Only neuronal ion pools are modeled.'
        : data.nodes[i].name +
            ' · Inside Na⁺ ' +
            brain.nai[i].toFixed(2) +
            ', K⁺ ' +
            brain.ki[i].toFixed(2) +
            ', Cl⁻ ' +
            brain.ions.cli[i].toFixed(2) +
            ' mM. Outside Na⁺ ' +
            brain.ions.nao[i].toFixed(2) +
            ', K⁺ ' +
            brain.ions.ko[i].toFixed(2) +
            ', Cl⁻ ' +
            brain.ions.clo[i].toFixed(2) +
            ' mM.',
    );
    txt('activeCount', r.neuronsFired + ' / 1,627');
    txt('releases', r.releases);
    const fired = brain.latest;
    el('lastCell').disabled = fired < 0;
    txt('lastCell', fired < 0 ? 'None' : data.nodes[fired].name + ' ↗');
    const a = brain.cilia.reduce((total, i) => total + brain.atp[i], 0) / brain.cilia.length;
    txt('motorFuel', a.toFixed(3) + ' mM');
    txt('range', r.minVoltage.toFixed(2) + ' to ' + r.maxVoltage.toFixed(2) + ' mV');
    txt('sodium', r.meanNa.toFixed(2) + ' mM');
    txt('potassium', r.meanK.toFixed(2) + ' mM');
    txt('pump', r.meanPump.toFixed(3) + ' µA/cm²');
    txt('motion', r.ciliaRMS.toFixed(1) + ' rad/s');
    txt('tension', r.muscleTension.toFixed(4));
    txt('offset', r.axialUM.toFixed(3) + ' µm');
    const cell = data.nodes[selected];
    txt('cellTitle', cell.name);
    txt(
      'cellDesc',
      cell.role +
        ' · ' +
        (cell.tx === 'unknown' ? 'transmitter uncertain' : cell.tx) +
        ' · ' +
        brain.v[selected].toFixed(2) +
        ' mV · ' +
        brain.atp[selected].toFixed(2) +
        ' mM ATP · ' +
        eventsOf(selected) +
        (eventsOf(selected) === 1 ? ' spike' : ' spikes'),
    );
  }
  const length =
    lens.opt.scale < 0.55 ? 200 : lens.opt.scale < 1.1 ? 100 : lens.opt.scale < 3.3 ? 50 : 20;
  txt('unit', length + ' µm');
  el('bar').style.width = length * lens.opt.scale + 'px';
  if (hover >= 0) txt('tip', data.nodes[hover].name + ' · ' + brain.v[hover].toFixed(2) + ' mV');
}
function resize() {
  lens.size(water.clientWidth, water.clientHeight, Math.min(2, devicePixelRatio || 1));
  render();
}
function supply() {
  txt('supply', brain.cfg.feed ? 'Cut ATP supply' : 'Restore ATP supply');
  el('supply').setAttribute('aria-pressed', brain.cfg.feed);
}
function play(active) {
  running = active;
  last = 0;
  balance = 0;
  el('play').setAttribute('aria-label', active ? 'Pause' : 'Play');
  el('playShape').setAttribute('d', active ? 'M5 4h5v16H5ZM14 4h5v16h-5Z' : 'M6 3L21 12L6 21Z');
}
function animate(now) {
  if (last && running && !document.hidden) {
    balance = Math.min(6, balance + (now - last) * Number(el('rate').value));
    const before = performance.now();
    let done = 0;
    while (running && balance >= 0.5 && performance.now() - before < 11) {
      advance(1);
      balance -= 0.5;
      done++;
    }
    if (done) render();
  }
  last = now;
  frame = requestAnimationFrame(animate);
}
function inspect(which) {
  panel = which;
  el('drawer').hidden = !which;
  el('signals').hidden = which !== 'signals';
  el('notes').hidden = which !== 'notes';
  txt('sheet', which === 'signals' ? 'Experiment' : 'Results & methods');
  el('inspect').setAttribute('aria-expanded', which === 'signals');
  el('about').setAttribute('aria-expanded', which === 'notes');
  el('drawer').scrollTop = 0;
  resize();
}
function clearTip() {
  hover = -1;
  el('tip').hidden = true;
  lens.opt.selected = selected === mc || brain.bandCells.mask[selected] ? -1 : selected;
}
function view(next) {
  mode = next;
  lens.opt.mode = mode;
  clearTip();
  for (const b of document.querySelectorAll('[data-view]'))
    b.setAttribute('aria-pressed', b.dataset.view === mode);
  el('hint').innerHTML = mode === 'body' ? 'No external stimulus' : '−80 <i></i> 0 mV';
  render();
}
function pin(i) {
  selected = i;
  const k = neuralIDs.indexOf(i);
  for (let s = 0; s < capacity; s++) vTrace[s] = voltages[s * neuralIDs.length + k];
  cellCount = available;
  el('pin').hidden = selected === mc;
  txt('pin', data.nodes[i].name);
  clearTip();
  render();
}
water.onpointermove = (e) => {
  if (mode === 'body') return;
  const i = lens.nearest(e.offsetX, e.offsetY);
  if (i < 0) {
    clearTip();
    return;
  }
  hover = i;
  lens.opt.selected = i;
  const tip = el('tip');
  tip.hidden = false;
  txt('tip', data.nodes[i].name + ' · ' + brain.v[i].toFixed(2) + ' mV');
  tip.style.left =
    Math.max(4, Math.min(water.clientWidth - tip.offsetWidth - 6, e.offsetX + 8)) + 'px';
  tip.style.top = Math.max(8, e.offsetY - 37) + 'px';
  if (!running) render();
};
water.onclick = (e) => {
  if (mode !== 'body') {
    const i = lens.nearest(e.offsetX, e.offsetY);
    if (i >= 0) pin(i);
  }
};
water.onpointerleave = () => {
  clearTip();
  if (!running) render();
};
el('lastCell').onclick = () => {
  if (brain.latest >= 0) {
    pin(brain.latest);
    view('neural');
  }
};
el('pin').onclick = () => pin(mc);
el('plus').onclick = () => {
  lens.opt.zoom = Math.min(3.3, lens.opt.zoom * 1.25);
  render();
};
el('minus').onclick = () => {
  lens.opt.zoom = Math.max(0.4, lens.opt.zoom / 1.25);
  render();
};
el('wide').onclick = () => {
  lens.opt.wide = !lens.opt.wide;
  el('wide').setAttribute('aria-pressed', lens.opt.wide);
  render();
};
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => view(b.dataset.view);
el('inspect').onclick = () => inspect(panel === 'signals' ? '' : 'signals');
el('about').onclick = () => inspect(panel === 'notes' ? '' : 'notes');
el('resultsLink').onclick = () => inspect('notes');
el('return').onclick = () => inspect('signals');
el('close').onclick = () => inspect('');
el('play').onclick = () => {
  play(!running);
  render();
};
el('supply').onclick = () => {
  brain.cfg.feed = !brain.cfg.feed;
  supply();
  render();
};
el('middle').onchange = el('rightTrace').onchange = render;
el('ionMode').onchange =
  el('currents').onchange =
  el('condition').onchange =
  el('seed').onchange =
  el('reset').onclick =
    start;
el('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([historyRows.join('\n') + '\n'], { type: 'text/csv' }));
  a.download =
    'platynereis-' +
    el('ionMode').value +
    '-' +
    el('currents').value +
    '-' +
    el('condition').value +
    '-' +
    el('seed').value +
    '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
window.onkeydown = (e) => {
  if (e.key === 'Escape') {
    inspect('');
    pin(mc);
  }
  if (e.code === 'Space' && !/SELECT|BUTTON|INPUT/.test(e.target.tagName)) {
    e.preventDefault();
    el('play').click();
  }
};
window.onresize = resize;
document.addEventListener('visibilitychange', () => (last = 0));
let watch = [];
function eventsOf(i) {
  return brain.bandCells.mask[i] ? brain.bandCells.events[i] : brain.spikes[i];
}
function setupWatch() {
  watch = [...brain.intrinsic.ids, brain.mc, brain.bandCells.ids[0]];
  watch.forEach((i, k) => {
    const b = document.createElement('button');
    b.id = 'watch' + k;
    b.title = data.nodes[i].name + ' · ' + data.nodes[i].id;
    b.innerHTML =
      '<span class="line"><span>' +
      ['cMNvl', 'cMNd', 'cMNATO', 'MC', 'Prototroch 3P'][k] +
      '</span><span id="reading' +
      k +
      '"></span><span id="total' +
      k +
      '"></span></span>';
    b.onclick = () => {
      pin(i);
      if (k < 4) view('both');
    };
    el('traces').append(b);
  });
}
buildFigures();
resize();
start();
view('both');
frame = requestAnimationFrame(animate);
