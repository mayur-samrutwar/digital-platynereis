'use strict';
// v3. Concentrations are state variables. The system is closed for Na, K and Cl.
// Volumes in µm³, time in ms, concentrations in mM, current density in µA/cm².
function ionTransport(options, system) {
  const { ids, area, volume, factor, nai, ki, atp, ena, ek, pump, rt, restPump, dt } = system;
  const cfg = {
    // Absolute calibration uses the K-dependent component of Myxicola efflux.
    // Matched calibration isolates kinetics from a change in baseline pump current.
    calibration: 'matched',
    initial: 'previous',
    capacity: 1,
    fraction: 0.36,
    width: 0.0177,
    permeability: 0.0014,
    bulkRatio: 0.25,
    Khalf: 10,
    NaScale: 150,
    ...options,
  };
  const marine = cfg.initial === 'annelid';
  const extracted = cfg.initial === 'extracted';
  const start = extracted
    ? [13, 280, 430, 10]
    : cfg.initial === 'axon'
      ? [25, 280, 430, 10]
      : marine
        ? [25, 280, 400, 10]
        : [60, 400, 440, 18.6];
  const [startNa, ki0, no, ko] = start;
  const ni = cfg.startNa ?? startNa;

  if (
    !(
      ni > 0 &&
      Number.isFinite(ni) &&
      (cfg.startCl === undefined || (cfg.startCl > 0 && Number.isFinite(cfg.startCl))) &&
      cfg.fraction >= 0 &&
      cfg.fraction <= 1 &&
      cfg.width > 0 &&
      cfg.bulkRatio > 0 &&
      cfg.capacity >= 0 &&
      cfg.permeability >= 0 &&
      cfg.Khalf > 0 &&
      cfg.NaScale > 0 &&
      ['matched', 'absolute', 'legacyRate'].includes(cfg.calibration) &&
      ['annelid', 'previous', 'axon', 'extracted'].includes(cfg.initial)
    )
  )
    throw Error('Invalid ion model settings');
  const vector = (value = 0) => new Float64Array(nai.length).fill(value);
  // The composition control uses measured wet-mass chloride. Otherwise start at ECl = -65 mV.
  const cl0 = cfg.initial === 'axon' || extracted ? 560 : 520,
    cli = vector(cfg.startCl ?? (extracted ? 24 : cl0 * Math.exp(-65 / rt))),
    clo = vector(cl0),
    ecl = vector(rt * Math.log(cli[0] / cl0));
  const nao = vector(no),
    koLocal = vector(ko),
    shell = vector(),
    viOverVo = vector();
  const bulk = { na: no, k: ko, cl: cl0 };
  let shellV = 0,
    cellV = 0;
  for (const i of ids) {
    nai[i] = ni;
    ki[i] = ki0;
    shell[i] = area[i] * cfg.width;
    viOverVo[i] = volume[i] / shell[i];
    shellV += shell[i];
    cellV += volume[i];
  }
  const bulkV = cfg.bulkRatio * cellV;
  const ratio = shellV / bulkV,
    rate = cfg.permeability / cfg.width;
  // Exact mixing of a star of shells with equal permeability/thickness.
  // Shell deviations from their volume-weighted mean decay at rate k.
  // Mean minus shared bulk decays at k*(1+total shell V / bulk V).
  const mix = -Math.expm1(-rate * dt);
  const rel = -Math.expm1(-rate * (1 + ratio) * dt) / (1 + ratio);
  // 1 pmol/(cm² s) = 0.09648533 µA/cm² of monovalent ion flux.
  // K-dependent Na efflux is a proxy, not a direct cycle count.
  const currentRef = (15.8 * cfg.fraction * 0.09648533) / 3;
  const naResponse = (x) => x / Math.sqrt(Math.sqrt(1 + (x / cfg.NaScale) ** 4));
  const kResponse = (x) => x / (x + cfg.Khalf);
  const fuel = (x) => x / (x + 0.5);
  const absolute = cfg.calibration === 'absolute';
  const coefficient =
    (cfg.capacity * (absolute ? currentRef : restPump)) /
    (naResponse(absolute ? 25 : ni) * kResponse(absolute ? 10 : ko) * fuel(absolute ? 1.19 : 3));
  function current(na, k, energy) {
    return cfg.calibration === 'legacyRate'
      ? cfg.capacity *
          restPump *
          ((1 + (40 / 60) ** 3) / (1 + (40 / na) ** 3)) *
          fuel(energy) *
          (3.5 / 3)
      : coefficient * naResponse(na) * kResponse(k) * fuel(energy);
  }
  function prepare() {
    for (let a = 0; a < ids.length; a++) {
      const i = ids[a];
      ena[i] = rt * Math.log(nao[i] / nai[i]);
      ek[i] = rt * Math.log(koLocal[i] / ki[i]);
      ecl[i] = rt * Math.log(cli[i] / clo[i]);
      // Cannot spend more ATP or transport more substrate than is present.
      const available = Math.min(atp[i], nai[i] / 3, koLocal[i] / (2 * viOverVo[i]));
      pump[i] = Math.min(current(nai[i], koLocal[i], atp[i]), available / (dt * factor[i]));
    }
  }
  let moved = 0;
  function advance(naFlux, kFlux, clFlux) {
    let sNa = 0,
      sK = 0,
      sCl = 0;
    for (let a = 0; a < ids.length; a++) {
      const i = ids[a],
        f = factor[i],
        cycles = pump[i] * dt,
        r = viOverVo[i];
      // The membrane integrator has already included the electrogenic current.
      const dn = (naFlux[i] - 3 * cycles) * f,
        dk = (kFlux[i] + 2 * cycles) * f,
        dc = clFlux[i] * f;
      nai[i] += dn;
      ki[i] += dk;
      cli[i] += dc;
      nao[i] -= dn * r;
      koLocal[i] -= dk * r;
      clo[i] -= dc * r;
      moved += cycles * f * volume[i];
      if (!(nai[i] > 0 && ki[i] > 0 && cli[i] > 0 && nao[i] > 0 && koLocal[i] > 0 && clo[i] > 0))
        throw Error('Ion inventory exhausted at cell ' + i + '; reduce integration step');
      sNa += shell[i] * nao[i];
      sK += shell[i] * koLocal[i];
      sCl += shell[i] * clo[i];
      clFlux[i] = 0;
    }
    const mn = sNa / shellV,
      mk = sK / shellV,
      mc = sCl / shellV;
    const n = rel * (mn - bulk.na),
      k = rel * (mk - bulk.k),
      c = rel * (mc - bulk.cl);
    bulk.na += ratio * n;
    bulk.k += ratio * k;
    bulk.cl += ratio * c;
    for (let a = 0; a < ids.length; a++) {
      const i = ids[a];
      nao[i] += mix * (mn - nao[i]) - n;
      koLocal[i] += mix * (mk - koLocal[i]) - k;
      clo[i] += mix * (mc - clo[i]) - c;
    }
  }
  function inventory() {
    let na = bulkV * bulk.na,
      k = bulkV * bulk.k,
      cl = bulkV * bulk.cl;
    for (const i of ids) {
      na += volume[i] * nai[i] + shell[i] * nao[i];
      k += volume[i] * ki[i] + shell[i] * koLocal[i];
      cl += volume[i] * cli[i] + shell[i] * clo[i];
    }
    return { na, k, cl };
  }
  const initial = inventory();
  function error() {
    const totals = inventory();
    return Math.max(...Object.keys(totals).map((key) => Math.abs(totals[key] / initial[key] - 1)));
  }
  return {
    cfg,
    prepare,
    advance,
    current,
    bulk,
    bulkV,
    shellV,
    shell,
    nao,
    ko: koLocal,
    cli,
    clo,
    ecl,
    inventory,
    error,
    get cycles() {
      return moved;
    },
  };
}
if (typeof module !== 'undefined') module.exports = { ionTransport };

// Related annelid comparator. Goldman & Schauf (1973), extended model.
// Eq. 9 printed without a minus in the exponent gives negative rates.
// The monotonic, positive form below agrees with their Table III.
function annelidRates(v) {
  const d = v + 45;
  const mOpen = Math.abs(d) < 1e-9 ? 0.066 * 5.95 : (0.066 * d) / -Math.expm1(-d / 5.95);
  return [
    mOpen,
    0.075 * Math.exp(-v / 23.8),
    v < -45 ? 0.0051 * Math.exp(-v / 31.4) : 0,
    v < -45
      ? 1 / (3 * (Math.exp(-(v + 25.5) / 9.2) + 1))
      : 1 / (0.714 * (Math.exp(-(v - 34) / 23) + 1)) + 0.4,
    1 / (2.85 * (Math.exp(-(v - 21) / 22.8) + 1)),
    0.045 * Math.exp(-v / 138),
  ];
}
if (typeof module !== 'undefined') module.exports.annelidRates = annelidRates;
