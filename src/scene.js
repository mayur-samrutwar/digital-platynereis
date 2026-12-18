'use strict';
function microscope(canvas, world, source) {
  const p = canvas.getContext('2d', { alpha: false }),
    b = world.pose,
    n = world.net,
    rng1 = rng(384824),
    art = makeAnimal();
  const layer = document.createElement('canvas');
  layer.width = layer.height = 1024;
  const tissue = layer.getContext('2d');
  tissue.setTransform(4, 0, 0, 4, 512, 512);
  const opt = {
    mode: 'body',
    zoom: 1,
    wide: false,
    trail: false,
    camX: 0,
    camY: 0,
    scale: 1,
    selected: -1,
  };
  const bytes = Uint8Array.from(atob(source.xyz), (s) => s.charCodeAt(0)),
    points = new Int16Array(bytes.buffer);
  const cloud = source.paths.map(([i, x, y, z, tags, start, lens]) => ({
    i,
    x: x * 0.01,
    y: y * 0.01 + 14,
    z: z * 0.01,
    tags,
    start,
    lens,
    role: n.nodes[i].role,
  }));
  const particles = Array.from({ length: 420 }, (_, i) => [
    rng1(),
    rng1(),
    rng1() ** 4,
    rng1(),
    rng1(),
    i % 19 === 0,
  ]);
  let w, h, dpi, cx, cy, back;
  function size(width, height, d = 1) {
    if (w === width && h === height && dpi === d) return;
    w = width;
    h = height;
    dpi = d;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    cx = w * 0.5;
    cy = h * 0.5;
    p.setTransform(d, 0, 0, d, 0, 0);
    back = stop(
      p.createRadialGradient(w * 0.46, h * 0.42, 0, w * 0.46, h * 0.42, Math.hypot(w, h) * 0.59),
      ['#102a32', '#0b1e26', '#08171d', '#061116', '#040b0f'],
    );
  }
  function focus(sec = 1) {
    const zoom = Math.min(w / (w < 670 ? 328 : 476), h / 316) * opt.zoom;
    opt.scale = zoom * (opt.wide ? 0.29 : 1);
    const lag = opt.wide ? 0.79 : 0.117;
    const slew = 1 - Math.exp(-sec / lag);
    opt.camX += slew * (b.x - opt.camX);
    opt.camY += slew * (b.y - opt.camY);
  }
  function position(x, y) {
    return [cx + (x - opt.camX) * opt.scale, cy + (y - opt.camY) * opt.scale];
  }
  function fromScreen(x, y) {
    return [opt.camX + (x - cx) / opt.scale, opt.camY + (y - cy) / opt.scale];
  }
  function water() {
    p.fillStyle = back;
    p.fillRect(0, 0, w, h);
    const fract = (x) => x - Math.floor(x),
      time = n.time * 0.001;
    for (const [x, y, m, u, v, blur] of particles) {
      const depth = 0.3 + 0.69 * u;
      let X =
        fract(
          x - (opt.camX * depth * opt.scale) / (w + 50) + 0.006 * Math.sin(6 * u + time * 0.3),
        ) *
          (w + 50) -
        25;
      let Y =
        fract(y - (opt.camY * depth * opt.scale) / (h + 50) + time * 0.002 * (0.5 + v)) * (h + 50) -
        25;
      if (blur) {
        halo(p, X, Y, 4 + u * 13, '110,190,175', 0.036 + 0.13 * m);
      } else {
        p.globalAlpha = (0.1 + 0.5 * v) * (0.46 + 0.41 * m);
        ellipse(
          p,
          X,
          Y,
          0.32 + 1.35 * m,
          0.32 + 0.72 * m,
          v > 0.9 ? '#f7d594' : '#acd4cf',
          TAU * u,
        );
      }
      p.globalAlpha = 1;
    }
  }
  function environment() {
    const s = opt.scale;
    if (opt.trail || opt.wide) {
      const path = world.track;
      if (path.length > 1) {
        p.strokeStyle = '#83d6c6';
        p.lineWidth = 1.05;
        p.setLineDash([2, 5]);
        for (let i = 1; i < path.length; i++) {
          p.globalAlpha = 0.07 + (0.61 * i) / path.length;
          p.beginPath();
          p.moveTo(...position(...path[i - 1]));
          p.lineTo(...position(...path[i]));
          p.stroke();
        }
        p.setLineDash([]);
        p.globalAlpha = 1;
      }
    }
    const lamp = world.field.lamp;
    if (lamp) {
      const [x, y] = position(lamp.x, lamp.y);
      halo(p, x, y, Math.min(460, 155 * s), '255,203,97', 0.27);
      halo(p, x, y, 56, '255,209,117', 0.76);
      ellipse(p, x, y, 22, 22, null, 0, '#fcebb589', 0.8);
      ellipse(p, x, y, 5.2, 5.2, '#fff7cf');
      if (x < 0 || x > w || y < 0 || y > h) {
        const a = Math.atan2(y - cy, x - cx),
          q = Math.min((cx - 26) / Math.abs(Math.cos(a)), (cy - 48) / Math.abs(Math.sin(a)));
        p.save();
        p.translate(cx + q * Math.cos(a), cy + q * Math.sin(a));
        p.rotate(a);
        p.beginPath();
        p.moveTo(5, 0);
        p.lineTo(-4, -4);
        p.lineTo(-4, 4);
        p.closePath();
        p.fillStyle = '#ffdd92';
        p.fill();
        p.restore();
      }
    }
    for (const e of world.field.waves) {
      const [x, y] = position(e.x, e.y),
        u = (n.time - e.born) / 850;
      for (let i = 0; i < 3; i++) {
        const f = u - 0.075 * i;
        if (f < 0) continue;
        const r = 9 + Math.sqrt(f) * s * 146;
        p.globalAlpha = Math.pow(1 - f, 2) * 0.71;
        ellipse(p, x, y, r, r, null, 0, '#b9ecec', 0.8 + (1 - f) * 0.64);
      }
      p.globalAlpha = 1;
      halo(p, x, y, 48, '157,235,237', 0.45 * (1 - u));
      ellipse(p, x, y, 2.6, 2.6, '#e1ffff99');
    }
  }
  function nerves() {
    // Rotate measured LR/DV coordinates and bend the longitudinal axis into
    // the body frame. This is a display transform only; identity is by graph ID.
    const shrink = 1 - 0.17 * b.lift,
      roll = 0.13 * Math.sin(b.roll),
      cr = Math.cos(roll),
      sr = Math.sin(roll),
      k = (b.bend * 0.63) / 104;
    const ca = Math.cos(b.angle),
      sa = Math.sin(b.angle),
      s = opt.scale;
    const [bx, by] = position(b.x, b.y);
    function pt(x, y, z) {
      const transverse = x * cr - z * sr,
        a = k * y;
      return [
        Math.abs(k) < 1e-6 ? y * shrink : (shrink * Math.sin(a)) / k - transverse * Math.sin(a),
        Math.abs(k) < 1e-6 ? transverse : (1 - Math.cos(a)) / k + transverse * Math.cos(a),
      ];
    }
    const pal = ['#819fa9', '#76c5c3', '#a1f1ce', '#ffd483', '#fff7ca'];
    for (const c of cloud) {
      const i = c.i,
        r = n.rate[i],
        a = Math.min(1, Math.pow(r / 0.05, 0.4));
      const [x, y] = pt(c.x, c.y, c.z);
      c.sx = bx + (ca * x - sa * y) * s;
      c.sy = by + (sa * x + ca * y) * s;
      const group = opt.members?.has(i),
        pick = opt.selected === i || group,
        fade = opt.members && !pick ? 0.104 : 1;
      p.strokeStyle = pick ? '#fff' : pal[Math.min(4, Math.floor(a * 4.9))];
      p.globalAlpha = pick ? 1 : fade * (0.11 + a * 0.7);
      p.lineWidth = (pick ? 1.6 : 0.43 + 0.9 * a) / s;
      p.beginPath();
      let j = 3 * c.start;
      for (const len of c.lens) {
        for (let h1 = 0; h1 < len; h1++, j += 3) {
          const [qx, qy] = pt(points[j] * 0.01, points[j + 1] * 0.01 + 14, points[j + 2] * 0.01);
          if (h1) p.lineTo(qx, qy);
          else p.moveTo(qx, qy);
        }
      }
      p.stroke();
      p.globalAlpha = (pick ? 1 : fade) * (0.35 + 0.64 * a);
      const radius = Math.max(1.1 / s, 0.58) + a * 1.28;
      const col = pick && !group ? '#fff' : pal[Math.min(4, Math.floor(a * 4.9))];
      if (a > 0.23) halo(p, x, y, 3 + 4 * a, a > 0.69 ? '255,193,93' : '94,236,205', 0.74 * a);
      if (c.tags === 1) ellipse(p, x, y, radius, radius, col);
      else {
        p.fillStyle = col;
        p.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
      }
      if (pick) {
        p.globalAlpha = 0.9;
        ellipse(p, x, y, 3.4, 3.4, null, 0, '#fff', 0.5);
      }
    }
    p.globalAlpha = 1;
  }
  function nearest(x, y) {
    let best = 144,
      id = -1;
    for (const c of cloud) {
      if (opt.members && !opt.members.has(c.i)) continue;
      const f = (c.sx - x) ** 2 + (c.sy - y) ** 2;
      if (f < best) {
        best = f;
        id = c.i;
      }
    }
    return id;
  }
  function draw() {
    p.setTransform(dpi, 0, 0, dpi, 0, 0);
    p.globalAlpha = 1;
    water();
    environment();
    const [x, y] = position(b.x, b.y);
    p.save();
    p.translate(x, y);
    p.rotate(b.angle);
    p.scale(opt.scale, opt.scale);
    halo(p, 0, 0, 154, '76,167,154', 0.07);
    if (opt.mode === 'body') renderBody(p, b, art);
    else {
      tissue.clearRect(-128, -128, 256, 256);
      renderBody(tissue, b, art);
      p.globalAlpha = opt.mode === 'neural' ? 0.11 : 0.4;
      p.drawImage(layer, -128, -128, 256, 256);
      p.globalAlpha = 1;
      nerves();
    }
    p.restore();
  }
  return { opt, focus, draw, size, fromScreen, position, nearest, cloud };
}
