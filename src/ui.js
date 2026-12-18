'use strict';
const el = (id) => document.getElementById(id),
  source = JSON.parse(el('record').textContent);
const world = ocean(source.graph),
  net = world.net,
  pose = world.pose;
const water = el('water'),
  lens = microscope(water, world, source);
let pointer = null,
  run = true,
  tool = 'wave',
  last = 0,
  remainder = 0,
  drag = false,
  panel = '',
  aFrame = 0;
const traceGroups = {
  1: 'eyes',
  2: 'collar',
  3: 'ser',
  4: 'MC',
  5: 'Loop',
  10: 'in1',
  11: 'INrope',
  12: 'visualMN',
  13: 'brake',
};
const traces = [
  [2, 'Collar receptors', 0.58, '#92cbed'],
  [11, 'Rope interneurons', 0.105, '#a695ec'],
  [1, 'Eye photoreceptors', 0.26, '#9dcddc'],
  [10, 'Visual interneurons · IN1', 0.27, '#b1a4e5'],
  [13, 'cMN pair · rhythm', 1, '#a1dcd2'],
  [3, 'Serotonin cells', 0.17, '#97dfc9'],
  [4, 'MC · head cilia', 0.17, '#ffbf87'],
  [5, 'Loop · trunk cilia', 0.1, '#f5bc86'],
  [12, 'MN1 & MN2 · steering', 0.024, '#e6be9a'],
].map(([j, name, max, col]) => {
  const item = document.createElement('button'),
    label = document.createElement('span'),
    v = document.createElement('span'),
    c = document.createElement('canvas');
  label.className = 'line';
  label.append(name, v);
  v.style.color = col;
  item.append(label, c);
  el('traces').append(item);
  item.title = 'Highlight ' + name;
  item.onclick = () => {
    highlight(lens.opt.pin === j ? 0 : j);
    if (innerWidth <= 890) show('');
  };
  return { j, name, max, col, c, v, item };
});
function highlight(j) {
  const o = lens.opt;
  o.pin = j;
  o.members = j ? new Set(net.ids[traceGroups[j]]) : null;
  el('pin').hidden = !j;
  for (const t of traces) {
    t.item.setAttribute('aria-pressed', t.j === j);
    if (t.j === j) el('pin').textContent = t.name + ' · ' + o.members.size;
  }
  if (j && o.mode === 'body') mode('both');
  else display();
}
el('pin').onclick = () => highlight(0);
function signals() {
  if (panel !== 'signals') return;
  const h = world.history;
  for (const { j, c, col, v, max } of traces) {
    const d = Math.min(2, devicePixelRatio || 1),
      w = c.clientWidth,
      height = 25;
    if (!w) continue;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(height * d)) {
      c.width = Math.round(w * d);
      c.height = Math.round(height * d);
    }
    const p = c.getContext('2d');
    p.setTransform(d, 0, 0, d, 0, 0);
    p.clearRect(0, 0, w, height);
    p.lineWidth = 1.25;
    p.strokeStyle = col;
    p.beginPath();
    for (const r of h)
      p.lineTo(
        w * (1 - (net.time - r[0]) / 8000),
        height - 1 - (height - 3) * Math.min(1, r[j] / max),
      );
    p.stroke();
    v.textContent = (h.length ? h[h.length - 1][j] : 0).toFixed(4);
  }
  el('prop').textContent = (pose.cilia * 100).toFixed(1) + '%';
  el('raised').textContent = (pose.lift * 100).toFixed(1) + '%';
  const i = lens.opt.selected;
  el('detail').textContent =
    i < 0
      ? '6,725 entries · 32,381 contacts. All activity values use relative units.'
      : net.nodes[i].name +
        ' · ' +
        net.nodes[i].role +
        ' · ID ' +
        net.nodes[i].skid +
        ' · ' +
        net.rate[i].toFixed(5);
}
function stateText() {
  if (pose.lift > 0.12) return 'Bristles raised';
  if (pose.closure > 0.7) return 'Cilia paused';
  if (pose.speed < 6) return 'Still';
  if (Math.abs(pose.angular) > 1.25) return 'Turning';
  if (pose.closure > 0.18) return 'Recovering';
  return 'Swimming';
}
function display() {
  lens.draw();
  if (pointer && lens.opt.mode !== 'body') showTip(...pointer);
  signals();
  const t = net.time / 1000,
    sec = (Math.floor(t * 10) % 600) / 10;
  el('clock').textContent =
    String(Math.floor(t / 60)).padStart(2, '0') + ':' + sec.toFixed(1).padStart(4, '0');
  el('activity').textContent = run ? stateText() : 'Paused';
  el('dot').style.backgroundColor = !run ? '#b2bdc0' : pose.lift > 0.12 ? '#ffd28a' : '#a1e0cd';
  el('speed').textContent = '≈ ' + Math.round(pose.speed) + ' µm/s';
  const unit =
    lens.opt.scale < 0.42 ? 200 : lens.opt.scale < 1.25 ? 100 : lens.opt.scale < 3.3 ? 50 : 20;
  el('unit').textContent = unit + ' µm';
  el('bar').style.width = unit * lens.opt.scale + 'px';
  el('clear').hidden = !world.field.lamp;
  el('flag').hidden = net.mode === 'intact';
  el('flag').textContent = el('condition').selectedOptions[0].textContent;
  el('marker').hidden = lens.opt.mode === 'body';
  el('marker').textContent = '1,627 neurons';
}
function resize() {
  lens.size(water.clientWidth, water.clientHeight, Math.min(2, devicePixelRatio || 1));
  lens.focus(0);
  display();
}
function renderStep(ms) {
  remainder += ms;
  const steps = Math.floor((remainder + 0.000001) / net.dt);
  if (steps > 0) {
    world.advance(steps * net.dt);
    remainder -= steps * net.dt;
  }
  lens.focus(ms / 1000);
  display();
}
function loop(now) {
  if (last && run && !document.hidden)
    renderStep(Math.min(now - last, 85) * Number(el('rate').value));
  last = now;
  aFrame = requestAnimationFrame(loop);
}
function play(on) {
  run = on;
  last = 0;
  el('playShape').setAttribute('d', on ? 'M5 4h5v16H5ZM14 4h5v16h-5Z' : 'M6 3.5v17L20 12Z');
  el('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
  display();
}
function reset() {
  el('condition').value = 'intact';
  el('level').value = 100;
  el('power').textContent = '100%';
  world.reset();
  remainder = 0;
  lens.opt.camX = lens.opt.camY = 0;
  lens.opt.zoom = 1;
  lens.opt.wide = false;
  el('wide').setAttribute('aria-pressed', 'false');
  lens.opt.selected = -1;
  highlight(0);
  lens.focus(0);
  changeTool('wave');
  play(true);
}
function mode(k) {
  if (k === 'body' && lens.opt.pin) highlight(0);
  lens.opt.mode = k;
  el('tip').hidden = true;
  lens.opt.selected = -1;
  document
    .querySelectorAll('[data-view]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === k));
  display();
}
function changeTool(k) {
  tool = k;
  el('hint').textContent =
    k === 'wave' ? 'Click the water to send a ripple' : 'Click or drag to place a light';
  document
    .querySelectorAll('[data-tool]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === k));
}
function stimulus(k, x, y) {
  const strength = +el('level').value / 100;
  if (k === 'wave') world.pulse(x, y, 2.1 * strength);
  else world.light(x, y, strength);
  if (!run) play(true);
  else display();
}
function aim(e) {
  const r = water.getBoundingClientRect();
  stimulus(tool, ...lens.fromScreen(e.clientX - r.left, e.clientY - r.top));
}
function probe(k) {
  if (innerWidth <= 890 && panel) show('');
  const side = k === 'right' ? 1 : -1;
  changeTool(k === 'head' || k === 'tail' ? 'wave' : 'light');
  if (k === 'head' || k === 'tail') stimulus('wave', ...world.local(k === 'head' ? 67 : -83));
  else
    stimulus(
      'light',
      ...world.local(65, side * Math.min(326, (water.clientHeight * 0.39) / lens.opt.scale)),
    );
}
function show(k) {
  panel = k;
  el('drawer').hidden = !k;
  el('signals').hidden = k !== 'signals';
  el('notes').hidden = k !== 'notes';
  el('sheet').textContent = k === 'notes' ? 'About the model' : 'Signals';
  el('drawer').scrollTop = 0;
  el('inspect').setAttribute('aria-expanded', k === 'signals');
  el('about').setAttribute('aria-expanded', k === 'notes');
  resize();
}
function zoom(f) {
  lens.opt.zoom = Math.max(0.6, Math.min(2.4, lens.opt.zoom * f));
  lens.focus(0);
  display();
}
el('plus').onclick = () => zoom(1.2);
el('minus').onclick = () => zoom(1 / 1.2);
el('wide').onclick = () => {
  lens.opt.wide = !lens.opt.wide;
  el('wide').setAttribute('aria-pressed', lens.opt.wide);
  lens.opt.zoom = 1;
  lens.focus(1);
  display();
};
el('inspect').onclick = () => show(panel === 'signals' ? '' : 'signals');
el('about').onclick = () => show(panel === 'notes' ? '' : 'notes');
el('close').onclick = () => show('');
el('level').oninput = () => {
  el('power').textContent = el('level').value + '%';
  if (world.field.lamp) world.field.lamp.power = el('level').value / 100;
};
el('condition').onchange = () => {
  net.condition(el('condition').value);
  display();
};
el('reset').onclick = reset;
el('play').onclick = () => play(!run);
el('clear').onclick = () => {
  world.field.lamp = null;
  display();
};
el('export').onclick = () => {
  const head =
    'time_ms,eyes,collar,serotonergic,MC,Loop,appendage_muscles,cilia,lift,speed_um_s,IN1,INrope,MN12,cMN_brake';
  const text = [head, ...world.history.map((r) => r.join(','))].join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  link.download = 'signals-' + net.mode + '-' + net.time + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
for (const k of ['head', 'tail', 'left', 'right']) el(k).onclick = () => probe(k);
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => mode(b.dataset.view);
for (const b of document.querySelectorAll('[data-tool]'))
  b.onclick = () => changeTool(b.dataset.tool);
water.onpointerdown = (e) => {
  if (e.button !== 0) return;
  if (innerWidth <= 890 && panel) {
    show('');
    return;
  }
  drag = true;
  water.setPointerCapture(e.pointerId);
  aim(e);
};
water.onpointerup = water.onpointercancel = () => {
  drag = false;
};
water.onpointerleave = () => {
  el('tip').hidden = true;
  pointer = null;
  lens.opt.selected = -1;
};
water.onpointermove = (e) => {
  if (drag && tool === 'light') {
    aim(e);
    return;
  }
  if (lens.opt.mode === 'body') return;
  const box = water.getBoundingClientRect(),
    x = e.clientX - box.left,
    y = e.clientY - box.top;
  pointer = [x, y];
  showTip(x, y);
};
function showTip(x, y) {
  const box = water.getBoundingClientRect();
  const i = lens.nearest(x, y),
    tip = el('tip');
  lens.opt.selected = i;
  tip.hidden = i < 0;
  if (i >= 0) {
    tip.textContent = net.nodes[i].name + ' · ' + net.rate[i].toFixed(5);
    tip.style.left = Math.max(6, Math.min(box.width - 10 - tip.offsetWidth, x + 10)) + 'px';
    tip.style.top = Math.max(4, y - 31) + 'px';
  }
}
water.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(-0.0013 * e.deltaY));
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (panel) show('');
    else if (lens.opt.pin) highlight(0);
    else el('clear').click();
    return;
  }
  if (e.target.matches('input,select') || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ') {
    e.preventDefault();
    play(!run);
  }
  if (k === 'h' || k === 't') probe(k === 'h' ? 'head' : 'tail');
  if (k === 'arrowleft' || k === 'arrowright') {
    e.preventDefault();
    probe(k.slice(5));
  }
});
document.addEventListener('visibilitychange', () => {
  last = 0;
});
window.addEventListener('resize', resize);
el('level').oninput();
world.advance(240);
lens.focus(1);
resize();
aFrame = requestAnimationFrame(loop);
