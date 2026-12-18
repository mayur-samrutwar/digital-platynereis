'use strict';
// Procedural cuticle, segment and parapodial textures. No prerecorded movement.
const TAU = Math.PI * 2;
function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function stop(g, values) {
  values.forEach((v, i) => g.addColorStop(i / (values.length - 1), v));
  return g;
}
function ellipse(p, x, y, w, h, fill, rot = 0, edge = null, line = 0.2) {
  p.beginPath();
  p.ellipse(x, y, w, h, rot, 0, TAU);
  if (fill) {
    p.fillStyle = fill;
    p.fill();
  }
  if (edge) {
    p.strokeStyle = edge;
    p.lineWidth = line;
    p.stroke();
  }
}
function curve(p, col, width, ...q) {
  p.strokeStyle = col;
  p.lineWidth = width;
  p.beginPath();
  p.moveTo(q[0], q[1]);
  if (q.length === 8) p.bezierCurveTo(...q.slice(2));
  else if (q.length === 6) p.quadraticCurveTo(...q.slice(2));
  else p.lineTo(q[2], q[3]);
  p.stroke();
}
function halo(p, x, y, r, rgb, power) {
  const g = p.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + power + ')');
  g.addColorStop(0.42, 'rgba(' + rgb + ',' + power * 0.31 + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  p.fillStyle = g;
  p.fillRect(x - r, y - r, r * 2, r * 2);
}
function texture(w, h, draw, seed = 17, scale = 6) {
  const img = document.createElement('canvas');
  img.width = w * scale;
  img.height = h * scale;
  const p = img.getContext('2d');
  p.scale(scale, scale);
  p.translate(w / 2, h / 2);
  p.lineCap = 'round';
  draw(p, rng(seed));
  return (ctx) => ctx.drawImage(img, -w / 2, -h / 2, w, h);
}
function droplet(p, x, y, r, cold = false) {
  const col = cold
    ? ['#c3f7f384', '#92c2bc4a', '#235e6744', '#cae8dc7a']
    : ['#ffebadcf', '#e4b75e9e', '#a2642866', '#ffcf7899'];
  ellipse(
    p,
    x,
    y,
    r,
    r,
    stop(p.createRadialGradient(x - r * 0.32, y - r * 0.28, 0, x, y, r), col),
    0,
    '#1f28283d',
    0.17,
  );
  ellipse(p, x - r * 0.34, y - r * 0.39, r * 0.31, r * 0.17, '#fffde899', -0.45);
}
function speckle(p, rng, w, h, n, glow = 1) {
  const palette = ['#ffcf82', '#e6ebbc', '#fffcea', '#97ccc8', '#112028', '#292928', '#b77637'];
  p.save();
  for (let i = 0; i < n; i++) {
    let x = (rng() - 0.5) * w,
      y = (rng() - 0.5) * h,
      r = 0.07 + Math.pow(rng(), 3) * 0.74;
    p.globalAlpha = (0.16 + rng() * 0.61) * glow;
    ellipse(
      p,
      x,
      y,
      r,
      r * (0.46 + rng() * 0.53),
      palette[Math.floor(rng() * palette.length)],
      rng() * TAU,
    );
  }
  p.restore();
}
function membrane(p, path, g) {
  p.fillStyle = g;
  p.fill(path);
  for (const [w, col] of [
    [2.2, '#cce3d21c'],
    [0.65, '#a4d7cf8a'],
    [0.21, '#f3ffeaeb'],
  ]) {
    p.strokeStyle = col;
    p.lineWidth = w;
    p.stroke(path);
  }
  p.clip(path);
}
function pupil(p, x, y, r, sign) {
  halo(p, x, y, r * 1.95, '255,113,48', 0.42);
  const g = stop(p.createRadialGradient(x, y, 0, x, y, r), [
    '#261616',
    '#261312',
    '#541e14',
    '#bc4922',
    '#eead61',
  ]);
  ellipse(p, x, y, r, r * 0.9, g, sign * 0.32, '#291a1bc7', 0.58);
  for (let i = 0; i < 15; i++) {
    const t = (i * TAU) / 15;
    ellipse(
      p,
      x + Math.cos(t) * r * 0.85,
      y + Math.sin(t) * r * 0.72,
      0.63,
      0.45,
      i % 3 ? '#953f25' : '#ef7b3c',
    );
  }
  ellipse(p, x + 0.4, y - 0.2, r * 0.62, r * 0.57, '#201816');
  ellipse(p, x + r * 0.26, y - 0.34 * r, r * 0.31, r * 0.22, '#ffd2a07a', 0.24);
  ellipse(p, x + r * 0.4, y - 0.39 * r, r * 0.11, r * 0.094, '#fff3ce');
}
function makeAnimal() {
  const head = texture(88, 122, (p, r) => {
    const outline = new Path2D(
      'M-30 -47 Q-19 -57 -7 -51 C4 -50 23 -42 30 -27 C36 -16 36 -7 35 0 C36 7 36 16 30 27 C23 42 4 50 -7 51 Q-19 57 -30 47 Q-38 27 -34 0 Q-38 -27 -30 -47Z',
    );
    p.save();
    membrane(
      p,
      outline,
      stop(p.createRadialGradient(3, -3, 0, 0, 0, 56), [
        '#c6ab72',
        '#849688',
        '#447574',
        '#174348',
        '#90b5a0',
      ]),
    );
    for (let i = 0; i < 560; i++) {
      const t = r() * TAU,
        rho = Math.sqrt(r()),
        x = Math.cos(t) * rho * 38,
        y = Math.sin(t) * rho * 56;
      ellipse(
        p,
        x,
        y,
        0.65 + r() * 2.15,
        0.9 + r() * 2,
        r() > 0.5 ? '#c3b78945' : '#14323c4d',
        t,
        '#e8f7b952',
        0.13,
      );
      if (r() > 0.3)
        ellipse(
          p,
          x - 0.2,
          y - 0.3,
          0.31 + r() * 0.75,
          0.54,
          r() > 0.57 ? '#f6d3859e' : '#d0e9df97',
        );
    }
    for (const sign of [-1, 1]) {
      halo(p, 0, sign * 21, 32, '250,197,101', 0.42);
      for (let i = 0; i < 55; i++) {
        const x = 3 + Math.sin(i * 31) * 18 * r(),
          y = sign * (11 + r() * 20);
        const col = i % 3 ? '#f3dca741' : '#9cc7b966';
        curve(
          p,
          col,
          0.2 + r() * 0.32,
          x,
          y,
          19,
          sign * 33,
          12,
          sign * 49,
          -32,
          sign * (26 + r() * 23),
        );
      }
      for (let i = 0; i < 125; i++) {
        const t = r() * Math.PI,
          dist = r();
        droplet(
          p,
          Math.cos(t) * 24 * dist - 8,
          sign * (11 + Math.sin(t) * dist * 29),
          r() * 1.47 + 0.36,
          r() > 0.56,
        );
      }
      for (let i = 0; i < 18; i++)
        curve(
          p,
          '#fffad652',
          0.24,
          -32,
          sign * (15 + i),
          14,
          sign * (20 + i),
          32,
          sign * (8 + i * 0.58),
        );
      for (let i = 0; i < 18; i++) {
        const t = r() * 1.6;
        ellipse(
          p,
          6 + Math.cos(t) * 27,
          sign * (Math.sin(t) * 38),
          r() * 1.45 + 1.1,
          r() * 1.5 + 1.23,
          '#aadccc70',
          t,
          '#dcf5dc93',
          0.23,
        );
      }
      curve(p, '#b4e8da99', 0.55, -11, sign * 50, 15, sign * 49, 30, sign * 30, 34, sign * 12);
      pupil(p, 10, sign * 29.7, 4.05, sign);
      pupil(p, -1.9, sign * 36.3, 3.48, sign);
      ellipse(p, 16, sign * 18, 2.1, 1.4, '#773528da', sign * 0.92, '#ffc575ad', 0.4);
    }
    ellipse(p, 2, 0, 19, 9, '#0b2c3152', 0, '#d1c68d4f', 0.5);
    for (let i = 0; i < 40; i++)
      droplet(p, 2 + (r() - 0.5) * 27, (r() - 0.5) * 10, 0.48 + r() * 1.6, r() > 0.41);
    for (let j = 0; j < 2; j++)
      for (let i = -17; i < 18; i++) {
        const y = i * 3.04 + 1.4 * j,
          x = -25 + j * 4.2 + 5 * (1 - (y * y) / 2740);
        ellipse(p, x, y, 2.7, 1.74, j ? '#b2c39d88' : '#4c7d748a', y * 0.002, '#eef6cc79', 0.29);
        ellipse(p, x + 1, y, 0.64, 0.48, '#fff5c28e');
      }
    speckle(p, r, 77, 110, 3900, 0.92);
    p.restore();
    curve(p, '#edeeb2b8', 0.55, 32, -16, 36, -8, 36, 8, 32, 16);
  });
  const trunk = texture(
    156,
    104,
    (p, r) => {
      const path = new Path2D(
        'M72 -45 Q49 -51 30 -44 Q18 -47 -2 -40 Q-19 -42 -34 -33 C-49 -32 -70 -23 -73 -9 Q-77 0 -73 9 C-70 23 -49 32 -34 33 Q-19 42 -2 40 Q18 47 30 44 Q49 51 72 45 Q58 0 72 -45Z',
      );
      membrane(
        p,
        path,
        stop(p.createLinearGradient(0, -49, 0, 49), [
          '#99c3b0',
          '#2a5053',
          '#78877a',
          '#9f8c5a',
          '#727d69',
          '#335952',
          '#87ac9c',
        ]),
      );
      for (let i = 0; i < 470; i++) {
        const x = r() * 150 - 75,
          y = r() * 94 - 47;
        ellipse(
          p,
          x,
          y,
          1 + r() * 4,
          1 + r() * 2.6,
          r() > 0.5 ? '#f4dda037' : '#19343e5a',
          0,
          '#ffffde4d',
          0.12,
        );
      }
      for (const sign of [-1, 1]) {
        for (let i = 0; i < 33; i++) {
          const y = sign * (18 + i * 0.59);
          curve(
            p,
            i % 4 === 0 ? '#dda75792' : '#ffe09c52',
            0.22 + r() * 0.46,
            -78,
            y * 0.21,
            -38,
            y,
            9,
            y * 1.19,
            77,
            y * 1.04,
          );
        }
      }
      // Paired yolk lobes along the digestive axis.
      for (let k = 0; k < 4; k++)
        for (const sign of [-1, 1]) {
          const x = 42 - k * 28,
            y = sign * (10 - k),
            a = 18 - k,
            b = 12 - k * 1.5;
          p.save();
          p.translate(x, y);
          p.rotate(sign * 0.1);
          ellipse(
            p,
            0,
            0,
            a,
            b,
            stop(p.createRadialGradient(3, -4, 0, 0, 0, a), [
              '#f7d987',
              '#c99147',
              '#694328',
              '#e4b468',
            ]),
            0,
            '#f8e5a898',
            0.72,
          );
          for (let i = 0; i < 48; i++) {
            const t = r() * TAU,
              v = Math.sqrt(r());
            droplet(
              p,
              v * Math.cos(t) * a * 0.93,
              v * Math.sin(t) * b * 0.9,
              0.35 + r() * 2,
              r() > 0.91,
            );
          }
          p.restore();
        }
      for (let i = 0; i < 10; i++)
        curve(
          p,
          i % 2 ? '#e4de965a' : '#204d469a',
          0.42,
          -75,
          i - 5,
          -39,
          i - 6,
          9,
          i - 3,
          72,
          i - 5,
        );
      speckle(p, r, 154, 97, 5000, 0.78);
    },
    432,
  );
  const rings = [46, 41, 33].map((d, k) =>
    texture(
      52,
      106,
      (p, r) => {
        for (const s of [-1, 1]) {
          for (let j = 0; j < 34; j++) {
            const y = s * (d * (0.41 + 0.6 * r()));
            curve(
              p,
              j % 2 ? '#ece5b48c' : '#14343e71',
              0.17 + 0.42 * r(),
              18,
              y,
              -1,
              y + s * 6,
              -21,
              y * 0.85,
            );
          }
          for (let j = 1; j < d / 2.7; j++) {
            const y = s * j * 2.7;
            ellipse(
              p,
              -12 - y * y * 0.002,
              y,
              2.4,
              1.51,
              '#8e9a8375',
              -0.03 * s,
              '#e3edbc85',
              0.22,
            );
          }
          for (let j = 0; j < 60; j++)
            droplet(p, 18 * r() - 8, s * (d * 0.69 + 7 * r()), 0.25 + r() * 0.85, r() > 0.3);
        }
        curve(p, '#e5efbf7b', 0.44, -14, -d, -9, 0, -15, d);
        curve(p, '#1d30397f', 1, -16, -d, -11, 0, -17, d);
      },
      321 + k,
    ),
  );
  const legs = Array.from({ length: 6 }, (_, idx) =>
    texture(
      60,
      34,
      (p, r) => {
        const shape = new Path2D(
          'M -24 -9 C-18 -16 -2 -12 6 -8 Q22 -7 23 -2 Q27 4 12 7 Q-2 16 -24 10 Q-30 0 -24 -9Z',
        );
        membrane(
          p,
          shape,
          stop(p.createLinearGradient(0, -13, 0, 12), [
            '#779c8f',
            '#3d665f',
            '#ab996e',
            '#465c52',
            '#a4bc9c',
          ]),
        );
        for (let i = 0; i < 42; i++) {
          let y = r() * 18 - 9;
          curve(
            p,
            i % 2 ? '#ffe4aa85' : '#54442a9c',
            r() * 0.4 + 0.12,
            -28,
            y * 1.29,
            4,
            y,
            24,
            y * 0.5,
          );
        }
        for (let j = 0; j < 64; j++)
          droplet(p, r() * 39 - 23, (r() - 0.5) * 15, r() * 1.33 + 0.24, r() > 0.48);
        speckle(p, r, 53, 24, 500);
        for (let i = 0; i < 5; i++) curve(p, '#f3da9589', 0.41, -21, i - 2, 0, i, 25, 0.8 * i);
      },
      12 + idx,
    ),
  );
  return { head, trunk, rings, legs };
}
function renderBody(p, b, art) {
  const flex = b.bend * 0.63,
    shrink = 1 - 0.17 * b.lift;
  function mount(x, y, draw) {
    const theta = (x / 104) * flex,
      px = Math.abs(flex) < 0.00001 ? x : (104 * Math.sin(theta)) / flex,
      py = Math.abs(flex) < 0.00001 ? 0 : (104 * (1 - Math.cos(theta))) / flex;
    p.save();
    p.translate(px * shrink, py);
    p.rotate(theta);
    p.translate(0, y);
    draw(p);
    p.restore();
  }
  p.lineCap = 'round';
  // Segmented chaetae, each pair attached to independently driven parapodia.
  for (let i = 0; i < 6; i++) {
    const k = i >> 1,
      side = i % 2 ? 1 : -1,
      d = b.fins[i],
      reach = [35, 30, 23][k],
      base = [18, -19, -53][k];
    mount(base, side * reach, (q) => {
      q.scale(1, side);
      q.rotate(2.52 - d * 1.09 + 0.05 * Math.cos(b.roll + 2 * k));
      q.scale(0.75 + 0.14 * d, 0.98);
      q.translate(13, 0);
      art.legs[i](q);
      for (let j = -6; j <= 6; j++) {
        const ang = 0.075 * j * (0.48 + d * 0.83) + (j % 2) * 0.02;
        const length = 49 + Math.cos(j * 8.31 + k + side) * 9 + 8 * d;
        const y = j * 0.67,
          end = y + Math.sin(ang) * length;
        const col = j % 3 ? '#ffe5a4af' : '#ffd779cd';
        curve(q, '#573e28a4', 0.75, 6, y, length * 0.54, y, length, end);
        curve(q, col, j % 3 ? 0.3 : 0.49, 6, y, length * 0.54, y, length, end);
        curve(q, '#ffefbeaf', 0.18, length, end, length + 6, end + Math.sin(ang) * 6);
      }
    });
  }
  // Pygidial cirri and apical sensory processes are passive flexible appendages.
  for (const side of [-1, 1]) {
    mount(-81, side * 8, (q) => {
      q.scale(1, side);
      const drift = 2.6 * Math.sin(b.roll + side);
      curve(q, '#a7c5a98b', 2.4, 0, 0, -19, 15, -25, 9 + drift, -33, 16 + drift);
      curve(q, '#edf2c6bc', 0.47, 0, 0, -19, 15, -25, 9 + drift, -33, 16 + drift);
      for (let j = 0; j < 7; j++)
        curve(
          q,
          '#a9e4c484',
          0.17,
          -31,
          15 + drift,
          -38,
          16 + j + drift,
          -45,
          11 + j * 1.46 + drift,
        );
    });
  }
  // Articulated cross-sections of the cuticle follow the bending midline.
  const dx = 4;
  for (let x = -96; x < 54; x += dx)
    mount(x, 0, (q) => {
      q.beginPath();
      q.rect(-dx * 0.65, -55, dx * 1.3, 110);
      q.clip();
      q.translate(-x - 20, 0);
      art.trunk(q);
    });
  [18, -19, -53].forEach((x, i) => mount(x, 0, art.rings[i]));
  mount(64, 0, art.head);
  // The two link angles come directly from the dynein calculation.
  // Several bristles illustrate each cell. No phase or wave is generated here.
  function hairs(cx, ry, len, group, count) {
    const ids = b.engine.band[group];
    mount(cx, 0, (q) => {
      for (let j = 0; j < count; j++) {
        const i = ids[Math.floor((j * ids.length) / count)];
        const t = (j / count) * TAU,
          z = Math.cos(t),
          rad = Math.sin(t);
        const x = 3.5 * z - 4 * rad * rad,
          y = ry * rad;
        const h = len * 0.5 * (0.91 + 0.08 * Math.cos(t * 17));
        const a = b.engine.angle[i],
          d = b.engine.tip[i];
        const jointX = x + h * Math.sin(a),
          jointY = y + rad * h * Math.cos(a);
        const endX = jointX + h * Math.sin(d),
          endY = jointY + rad * h * Math.cos(d);
        const old = q.globalAlpha;
        q.globalAlpha *= 0.13 + 0.37 * rad * rad + 0.16 * (z > 0);
        curve(
          q,
          j % 4 ? '#b7ebd9' : '#fff3bc',
          0.17 + 0.13 * Math.abs(rad),
          x,
          y,
          jointX,
          jointY,
          endX,
          endY,
        );
        q.globalAlpha = old;
      }
    });
  }
  hairs(44, 54, 16, 0, 380);
  hairs(4, 45, 11, 1, 175);
  hairs(-33, 39, 10, 2, 152);
  hairs(-67, 29, 9, 3, 134);
  mount(96, 0, (q) => {
    for (let i = -9; i <= 9; i++) {
      let y = i * 0.73;
      curve(
        q,
        '#d0ecdf95',
        0.19,
        0,
        y,
        6,
        y,
        11 + 4 * Math.sin(i * 4),
        2 * y + 1.5 * Math.sin(b.roll + i * 0.33),
      );
    }
  });
}
