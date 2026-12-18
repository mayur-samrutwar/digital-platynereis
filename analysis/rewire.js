'use strict';
function rewire(data, seed) {
  const rows = data.edges.map((e) => e.slice()),
    n = data.nodes.length;
  const keys = new Set(rows.map(([a, b]) => a * n + b)),
    groups = new Map();
  function random(k) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return Math.floor(((seed >>> 0) * k) / 4294967296);
  }
  // Swap targets only between directed pairs of the same pre/post class and
  // multiplicity. This preserves every node's in/out degree AND contact totals.
  rows.forEach((e, i) => {
    const key = [data.nodes[e[0]].role, data.nodes[e[1]].role, e[2]].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  });
  for (const group of groups.values())
    for (let k = 0; k < 10 * group.length; k++) {
      const a = rows[group[random(group.length)]],
        b = rows[group[random(group.length)]];
      const u = a[0],
        v = a[1],
        x = b[0],
        y = b[1];
      if (
        u === x ||
        v === y ||
        u === y ||
        x === v ||
        u === v ||
        x === y ||
        keys.has(u * n + y) ||
        keys.has(x * n + v)
      )
        continue;
      keys.delete(u * n + v);
      keys.delete(x * n + y);
      keys.add(u * n + y);
      keys.add(x * n + v);
      a[1] = y;
      b[1] = v;
    }
  return rows;
}
module.exports = { rewire };
