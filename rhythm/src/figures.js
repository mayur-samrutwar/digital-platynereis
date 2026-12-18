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
        Number(k.toFixed(2)) +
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
    el(target).innerHTML =
      s +
      '</svg><div class="legend">' +
      lines.map((a) => '<span style="color:' + a.color + '">' + a.name + '</span>').join('') +
      '</div>';
  }
  graph('comparison', 'Change in prototroch voltage', 10.5, 'ms', 2.6, 'Δ mV', [
    { color: honey, points: e.response.map((a) => [a[0], a[1]]), name: 'Digitized' },
    { color: ink, points: e.response.map((a) => [a[0], a[2]]), name: 'Simulated', dash: true },
  ]);
  const stamps = e.conditions.map((row) => row.events.filter((ev) => e.ids.includes(ev[1])));
  function cumulative(a) {
    let n = 0;
    const points = [[0, 0]];
    for (const [ms, id, count] of a) {
      if (ms > 250) break;
      points.push([ms, n]);
      n += count;
      points.push([ms, n]);
    }
    return [...points, [250, n]];
  }
  const curves = stamps.map(cumulative);
  const limit = 20 * Math.ceil(Math.max(...curves.map((c) => c.at(-1)[1]), 1) / 20);
  graph(
    'recorded',
    'Total candidate spikes in the doubled leak ratio trials',
    250,
    'ms',
    limit,
    'Cumulative spikes · 3 cells',
    [
      { color: ink, points: curves[0], name: 'Connected' },
      { color: honey, points: curves[1], name: 'Release off', dash: true },
    ],
  );
  txt(
    'finding',
    'We tested three currents borrowed from a leech model. Neither of the two scaling methods produced a spike in 15 s. The chart shows the first 250 ms of two 60 s trials at twice the leak-scaled conductance, seed 1.',
  );
  txt('outcome', e.conclusion);
}
