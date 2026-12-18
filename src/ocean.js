'use strict';
// Planar, overdamped movement. Coordinates are in nominal µm, angles are clockwise.
// Only the sensory sampler knows the stimulus. The body reads effector states.
function ocean(data, opts = {}) {
  const make = typeof require === 'function' ? require('./circuit').livingCircuit : livingCircuit;
  const net = make(data, opts),
    { ids, rate, beat, mean, dt } = net;
  const sides = [];
  for (const key of ['seg1', 'seg2', 'seg3'])
    for (const side of ['left_side', 'right_side'])
      sides.push(ids[key].filter((i) => net.nodes[i].side === side));
  const pose = {},
    field = { lamp: null, waves: [] },
    sensors = new Float64Array(4);
  const history = [],
    track = [];
  const relax = (t) => 1 - Math.exp(-dt / t);
  const twitch = opts.twitch ?? 110;
  const sat = (x, k) => (x * x) / (x * x + k * k);
  const waveDrive = (d2, p) => p / (1 + d2 / 7300);
  function reset(mode = 'intact') {
    net.reset(mode);
    sensors.fill(0);
    history.length = track.length = 0;
    field.waves = [];
    field.lamp = null;
    Object.assign(pose, {
      x: 0,
      y: 0,
      angle: -0.27,
      angular: 0,
      speed: 0,
      bend: 0,
      lift: 0,
      fins: new Float64Array(6),
      force: new Float64Array(6),
      cilia: 0,
      closure: 0,
      beatPhase: 0,
      roll: 0,
      drive: 0,
      brake: 0,
      distance: 0,
    });
  }
  function pulse(x, y, amplitude = 2.1) {
    field.waves.push({ x, y, born: net.time, amplitude });
  }
  function light(x, y, power = 1) {
    field.lamp = { x, y, power };
  }
  function sense() {
    const c = Math.cos(pose.angle),
      s = Math.sin(pose.angle);
    let h = 0,
      t = 0,
      l = 0,
      r = 0;
    while (field.waves.length && net.time - field.waves[0].born >= 850) field.waves.shift();
    for (const e of field.waves) {
      const age = net.time - e.born;
      if (age >= 36) continue;
      const dx = e.x - pose.x,
        dy = e.y - pose.y;
      const f = dx * c + dy * s,
        side = dy * c - dx * s;
      h += waveDrive((f - 67) ** 2 + side * side, e.amplitude);
      t += waveDrive((f + 83) ** 2 + side * side, e.amplitude);
    }
    if (field.lamp) {
      const dx = field.lamp.x - pose.x - 70 * c,
        dy = field.lamp.y - pose.y - 70 * s;
      const d2 = dx * dx + dy * dy;
      // Rectified bilateral contrast, attenuated with distance. Both sides are
      // evaluated again from the new pose on every network update.
      const contrast =
        (((dy * c - dx * s) / Math.sqrt(100 + d2)) * field.lamp.power) / (1 + d2 / 810000);
      l = Math.max(0, -contrast);
      r = Math.max(0, contrast);
    }
    sensors[0] = h;
    sensors[1] = t;
    sensors[2] = l;
    sensors[3] = r;
  }
  function motion() {
    const b = pose,
      sec = dt / 1000;
    const drive = mean(ids.bands, beat),
      arrest = mean(ids.bands);
    b.drive = drive;
    b.brake = arrest;
    const closed = sat(arrest, 0.0046);
    b.closure += (closed - b.closure) * relax(closed > b.closure ? 12 : 265);
    const beating = (drive / (drive + 0.009)) * (1 - b.closure);
    b.cilia += (beating - b.cilia) * relax(17);
    let extensions = 0;
    for (let i = 0; i < 6; i++) {
      const x = mean(sides[i]);
      const target = sat(Math.max(0, x - 0.00038), 0.00225);
      // Contractile tension builds quickly, then releases more slowly.
      b.force[i] += twitch
        ? (target - b.force[i]) * relax(target > b.force[i] ? 5 : twitch)
        : target - b.force[i];
      b.fins[i] +=
        (b.force[i] - b.fins[i]) * relax(b.force[i] > b.fins[i] ? (twitch ? 32 : 15) : 380);
      extensions += b.fins[i];
    }
    b.lift = extensions / 6;
    // Difference in bilateral longitudinal tension gives a bending moment.
    const lateral =
      mean(ids.dorsalR) - mean(ids.dorsalL) + 0.72 * (mean(ids.ventralR) - mean(ids.ventralL));
    const targetBend = Math.tanh(356 * lateral);
    b.bend += (targetBend - b.bend) * relax(68);
    // Effective ciliary thrust, drag from lifted parapodia, and mild asymmetric
    // torque. No light position, tap, desired heading, trial outcome or timer here.
    const speed = (330 * b.cilia) / (1 + 6 * b.lift);
    b.speed += (speed - b.speed) * relax(12);
    const bias = mean(ids.bandsL, beat) - mean(ids.bandsR, beat);
    b.angular += ((b.speed / 245) * (3.35 * b.bend + 14 * bias) - b.angular) * relax(28);
    b.angle += b.angular * sec;
    b.x += Math.cos(b.angle) * b.speed * sec;
    b.y += Math.sin(b.angle) * b.speed * sec;
    b.distance += b.speed * sec;
    b.beatPhase = (b.beatPhase + sec * 2 * Math.PI * 13 * b.cilia) % (Math.PI * 2);
    b.roll += sec * b.speed * 0.013;
  }
  function step() {
    sense();
    net.step(sensors[0], sensors[1], sensors[2], sensors[3]);
    motion();
    if (net.time % 20 === 0) {
      history.push([
        net.time,
        mean(ids.eyes),
        mean(ids.collar),
        mean(ids.ser),
        mean(ids.MC),
        mean(ids.Loop),
        mean(ids.muscles),
        pose.cilia,
        pose.lift,
        pose.speed,
        mean(ids.in1),
        mean(ids.INrope),
        mean(ids.visualMN),
        mean(ids.brake),
      ]);
      if (history.length > 401) history.shift();
    }
    if (net.time % 40 === 0) {
      track.push([pose.x, pose.y]);
      if (track.length > 380) track.shift();
    }
  }
  function advance(ms) {
    for (let i = 0; i < ms; i += dt) step();
  }
  function local(fwd, right = 0) {
    const c = Math.cos(pose.angle),
      s = Math.sin(pose.angle);
    return [pose.x + fwd * c - right * s, pose.y + fwd * s + right * c];
  }
  reset(opts.mode || 'intact');
  return { net, pose, field, sensors, history, track, reset, pulse, light, advance, step, local };
}
if (typeof module !== 'undefined') module.exports = { ocean };
