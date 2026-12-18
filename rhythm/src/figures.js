'use strict';
// Read-only completed runs. This scope never writes to the simulation.
function buildFigures() {
  const e = JSON.parse(el('evidence').textContent);
  const ink = '#95dfca',
    honey = '#ffcd8d';
  function graph(target, title, end, unit, limit, yunit, lines) {
    const x = (t) => 30 + (272 * t) / end,
      y = (a) => 100 - (85 * a) / limit;
    let s =
      '<svg viewBox="0 0 312 126" role="img" aria-label="' + title + '" style="font-size:11px">';
    for (const k of [0, limit / 2, limit]) {
      s +=
        '<path d="M30 ' +
        y(k) +
        'H302" stroke="#314145" stroke-width=".7"/><text x="24" y="' +
        (y(k) + 3) +
        '" text-anchor="end" fill="#b9c7c9" stroke="none">' +
        (k >= 1000 ? +(k / 1000).toFixed(1) + 'k' : Number(k.toFixed(2))) +
        '</text>';
    }
    s +=
      '<g fill="#b9c7c9" stroke="none"><text x="30" y="119">0</text><text x="302" y="119" text-anchor="end">' +
      end +
      ' ' +
      unit +
      '</text><text x="30" y="10">' +
      yunit +
      '</text></g>';
    for (const row of lines) {
      s +=
        '<polyline stroke="' +
        row.color +
        '" stroke-width="1.6" ' +
        (row.dash ? 'stroke-dasharray="4 3" ' : '') +
        'points="' +
        row.points.map(([t, n]) => x(t).toFixed(2) + ',' + y(n).toFixed(2)).join(' ') +
        '"/>';
    }
    if (target !== 'comparison')
      s +=
        '<path class="cursor" d="M0 15 V100" stroke="#d2e5ed" stroke-opacity=".7" stroke-width="1"/>';
    el(target).innerHTML =
      s +
      '</svg><div class="legend">' +
      (target === 'counts'
        ? ''
        : lines.map((a) => '<span style="color:' + a.color + '">' + a.name + '</span>').join('')) +
      '</div>';
  }
  graph('comparison', 'Change in prototroch voltage', 10.5, 'ms', 2.6, 'Δ mV', [
    { color: honey, points: e.response.map((a) => [a[0], a[1]]), name: 'Digitized' },
    { color: ink, points: e.response.map((a) => [a[0], a[2]]), name: 'Simulated', dash: true },
  ]);
  const palette = [honey, ink, '#b4c8ff'];
  const series = (fn) =>
    e.arms.map((row, k) => ({
      color: palette[k],
      points: fn(row),
      name: row.label,
      dash: k === 2,
    }));
  const kTop = Math.ceil(Math.max(...e.arms.flatMap((r) => r.points.map((p) => p[1]))) / 5) * 5;
  const spikeTop = Math.max(
    10000,
    Math.ceil(Math.max(...e.arms.flatMap((r) => r.bySecond)) / 10000) * 10000,
  );
  graph(
    'recorded',
    'Potassium concentration of the shared fluid',
    60,
    's',
    kTop,
    'K⁺ · mM',
    series((r) => r.points),
  );
  graph(
    'counts',
    'Whole-network firing in one-second bins',
    60,
    's',
    spikeTop,
    'Spikes / second',
    series((r) =>
      r.bySecond.flatMap((n, j) => [
        [j, n],
        [j + 1, n],
      ]),
    ),
  );
  const [a, b, c] = e.arms;
  const count = (n) => n.toLocaleString('en-US');
  txt(
    'finding',
    'Fluid K⁺ began at 10 mM and ended at ' +
      a.bulkK.toFixed(1) +
      ' mM with the lower estimate, ' +
      b.bulkK.toFixed(1) +
      ' mM with the upper estimate and ' +
      c.bulkK.toFixed(1) +
      ' mM with release blocked.',
  );
  txt(
    'outcome',
    'The model generated ' +
      count(a.spikes) +
      ' spikes with the lower estimate and ' +
      count(c.spikes) +
      ' with release blocked. Motor neuron MC fired ' +
      a.MC +
      ' and ' +
      c.MC +
      ' times respectively. No primary band cell fired.',
  );
  const slider = el('inspectTime');
  slider.value = a.bySecond.indexOf(Math.max(...a.bySecond)) + 1;
  slider.oninput = () => {
    const t = +slider.value;
    txt('timeLabel', t - 1 + '–' + t + ' s');
    for (const line of el('notes').querySelectorAll('.cursor'))
      line.setAttribute('transform', 'translate(' + (30 + (272 * t) / 60) + ' 0)');
    el('snapshot').querySelector('tbody').innerHTML = e.arms
      .map((row, i) => {
        const [, k, na] = row.points[t * 4];
        return (
          '<tr><th style="color:' +
          palette[i] +
          '">' +
          row.label +
          '</th><td>' +
          k.toFixed(2) +
          '</td><td>' +
          na.toFixed(2) +
          '</td><td>' +
          count(row.bySecond[t - 1]) +
          '</td></tr>'
        );
      })
      .join('');
  };
  slider.oninput();
}
