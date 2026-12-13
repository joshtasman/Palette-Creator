/* Villa Paint palette engine: colour maths + palette selection.
   Works in OKLCH (a perceptual colour space) so "lighter", "darker" and
   "same saturation" match what the eye sees. */
(function (root) {
  'use strict';

  // ---------- colour conversions ----------
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function srgbToLinear(c) {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  function hexToOklab(hex) {
    const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }
  // Light reflectance value, estimated from the on-screen colour (relative luminance x 100)
  function lrv(hex) {
    const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
    return Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) * 100);
  }

  const DEG = Math.PI / 180;
  const wrap = (h) => ((h % 360) + 360) % 360;
  const hueDiff = (a, b) => { const d = Math.abs(wrap(a) - wrap(b)); return d > 180 ? 360 - d : d; };

  function analyse(paint) {
    if (paint._lab) return paint;
    const [L, a, b] = hexToOklab(paint.h);
    paint._lab = [L, a, b];
    paint._C = Math.hypot(a, b);
    paint._hue = wrap(Math.atan2(b, a) / DEG);
    // Official LRV from the colour list when there is one (e.g. Benjamin Moore's published value),
    // otherwise estimated from the on-screen colour (this matches Sherwin-Williams' published LRVs)
    const official = typeof paint.lrv === 'number' ? paint.lrv : parseFloat(paint.lrv);
    paint._lrv = isFinite(official) && official >= 0 && official <= 100 ? Math.round(official) : lrv(paint.h);
    return paint;
  }

  // Perceptual difference between a paint and a target {L, C, h}, with weights
  function dist(p, t, w) {
    const dL = p._lab[0] - t.L;
    const dC = p._C - t.C;
    const dh = hueDiff(p._hue, t.h) * DEG;
    const dH = 2 * Math.sqrt(Math.max(p._C * t.C, 0)) * Math.sin(dh / 2);
    return Math.sqrt((w.L * dL) ** 2 + (w.C * dC) ** 2 + (w.H * dH) ** 2);
  }
  function labDist(p, q) {
    return Math.hypot(p._lab[0] - q._lab[0], p._lab[1] - q._lab[1], p._lab[2] - q._lab[2]);
  }

  // Warm (yellow/red side) or cool (blue/green side)
  function undertone(h) {
    h = wrap(h);
    return (h < 150 || h >= 330) ? 'warm' : 'cool';
  }
  // Hue for the neutrals: the chosen colour's hue pulled toward a classic warm or cool neutral axis,
  // so the whites, greys and charcoal share the chosen colour's undertone.
  function neutralHue(h) {
    const anchor = undertone(h) === 'warm' ? 80 : 235;
    let d = wrap(anchor - h); if (d > 180) d -= 360;
    return wrap(h + d * 0.5);
  }

  const SCHEMES = {
    monochromatic: 'Monochromatic',
    analogous: 'Analogous',
    complementary: 'Complementary',
    split: 'Split-Complementary',
  };

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // Two scheme targets, each a couple of shades lighter or darker than the chosen colour.
  function schemeTargets(base, scheme) {
    const L0 = base._lab[0], h0 = base._hue;
    const isNeutral = base._C < 0.03;
    // Accent colours stay at a similar saturation, toned down a little so they sit well on a wall
    const C0 = isNeutral ? 0.06 : base._C;
    const Cacc = clamp(C0 * 0.85, 0.03, 0.14);
    // "A couple of shades": shift lightness, keeping inside a usable range
    const up = (d) => clamp(L0 + d, 0.3, 0.93);
    const down = (d) => clamp(L0 - d, 0.28, 0.9);
    const lighterFirst = L0 < 0.72; // light colours get deeper partners, dark ones lighter partners
    const near1 = lighterFirst ? up(0.06) : down(0.06);
    const near2 = lighterFirst ? down(0.06) : up(0.06);
    switch (scheme) {
      case 'monochromatic': {
        let a, b;
        if (L0 > 0.86) { a = L0 - 0.1; b = L0 - 0.2; }
        else if (L0 < 0.42) { a = L0 + 0.1; b = L0 + 0.2; }
        else { a = L0 + 0.1; b = L0 - 0.12; }
        return [
          { L: clamp(a, 0.25, 0.95), C: base._C * 0.9 + (isNeutral ? 0.01 : 0), h: h0, tag: 'Lighter shade' },
          { L: clamp(b, 0.25, 0.95), C: base._C * 1.05 + (isNeutral ? 0.01 : 0), h: h0, tag: 'Deeper shade' },
        ].sort((x, y) => y.L - x.L);
      }
      case 'analogous':
        return [
          { L: near1, C: Cacc, h: wrap(h0 + 30), tag: 'Analogous' },
          { L: near2, C: Cacc, h: wrap(h0 - 30), tag: 'Analogous' },
        ];
      case 'complementary': {
        // Two colours from the opposite side of the wheel: one soft and near the chosen colour's
        // value, one clearly deeper (or lighter, for dark colours), with a slight hue shift between them
        const hc = wrap(h0 + 180);
        const soft = L0 >= 0.55 ? clamp(L0 + 0.03, 0.3, 0.86) : clamp(L0 + 0.24, 0.3, 0.86);
        const deep = L0 >= 0.55 ? clamp(Math.min(L0, 0.86) - 0.22, 0.3, 0.7) : clamp(L0 + 0.04, 0.28, 0.6);
        return [
          { L: soft, C: clamp(C0 * 0.7, 0.03, 0.11), h: wrap(hc - 8), tag: L0 >= 0.55 ? 'Complementary, soft' : 'Complementary, light' },
          { L: deep, C: clamp(C0 * 1.0, 0.04, 0.14), h: wrap(hc + 8), tag: 'Complementary, deep' },
        ];
      }
      case 'split':
      default:
        return [
          { L: near1, C: Cacc, h: wrap(h0 + 150), tag: 'Split-complementary' },
          { L: near2, C: Cacc, h: wrap(h0 + 210), tag: 'Split-complementary' },
        ];
    }
  }

  // Slot definitions: target + hard limits (relaxed if nothing fits) + weights
  function slotsFor(base, scheme, byCode) {
    const nh = neutralHue(base._hue);
    const accentW = { L: 1.2, C: 1.0, H: 2.2 };
    const neutralW = { L: 1.0, C: 2.5, H: 6.0 };
    const st = schemeTargets(base, scheme);
    // Neutrals must share the undertone (hue) unless they are almost pure grey/white
    const sameTone = (p) => p._C < 0.007 || hueDiff(p._hue, nh) < 45;
    // Greens through blues (the colours that look best against a warm, creamy white)
    const coolFamily = base._hue >= 115 && base._hue <= 300 && base._C >= 0.012;
    // Whites recommended for this colour (Benjamin Moore's own Color Combinations, or Villa Paint's
    // Sherwin-Williams pairings from the 3palette tool), in the order they're listed
    // Hue for the charcoal: mostly the colour's own hue, nudged a little toward the neutral axis
    const charcoalHue = (() => { let d = wrap(nh - base._hue); if (d > 180) d -= 360; return wrap(base._hue + d * 0.25); })();
    const recommendedDarks = (base._recDarks || []).map((c) => byCode && byCode[c])
      .filter((p) => p && analyse(p) && p._lrv >= 5 && p._lrv <= 14 && p._C < 0.03);
    const recommendedWhites = (base._recWhites || []).map((c) => byCode && byCode[c]).filter(Boolean);
    // Mid-tone greens and blues: a soft, creamy white like Gray Mist. Deep ones: a slightly brighter
    // warm white for contrast. Pale ones: in between. Everything else: a clean, creamy warm white.
    const L0w = base._lab[0];
    const offWhiteTarget = L0w > 0.9 ? { L: Math.min(L0w - 0.04, 0.915), C: 0.017, h: 92 }
      : !coolFamily ? { L: 0.95, C: 0.012, h: 90 }
      : L0w < 0.45 ? { L: 0.945, C: 0.013, h: 92 }
      : L0w <= 0.75 ? { L: 0.905, C: 0.018, h: 93 }
      : { L: 0.93, C: 0.015, h: 92 };
    // Keep the neutrals visibly different from a neutral chosen colour
    const baseIsNeutral = base._C < 0.035, L0 = base._lab[0];
    const lightL = baseIsNeutral && Math.abs(L0 - 0.84) < 0.07 ? (L0 > 0.84 ? 0.76 : 0.905) : 0.84;
    const midL = baseIsNeutral && Math.abs(L0 - 0.64) < 0.07 ? (L0 > 0.64 ? 0.56 : 0.72) : 0.64;
    return [
      { role: 'scheme', label: st[0].tag, target: st[0], w: accentW, ok: (p) => hueDiff(p._hue, st[0].h) < 28 && p._C > 0.02 },
      { role: 'neutral', label: 'Light neutral', target: { L: lightL, C: 0.018, h: nh }, w: neutralW,
        ok: (p) => sameTone(p) && p._C < 0.04 && p._lab[0] > 0.72 && p._lab[0] < 0.925 },
      { role: 'scheme', label: st[1].tag, target: st[1], w: accentW, ok: (p) => hueDiff(p._hue, st[1].h) < 28 && p._C > 0.02 },
      { role: 'neutral', label: 'Mid neutral', target: { L: midL, C: 0.02, h: nh }, w: neutralW,
        ok: (p) => sameTone(p) && p._C < 0.045 && p._lab[0] > 0.5 && p._lab[0] < 0.76 },
      // Charcoal / off-black: a complex near-neutral dark between LRV 5 and 14 rather than a flat black.
      // A dark from the colour's recommended pairings comes first; otherwise one that follows the
      // colour's own undertone, a touch lighter for deeper colours.
      { role: 'charcoal', label: 'Charcoal', target: { L: L0 > 0.75 ? 0.41 : L0 > 0.45 ? 0.44 : 0.47, C: 0.014, h: charcoalHue }, w: neutralW,
        preferred: recommendedDarks,
        ok: (p) => (p._C < 0.007 || hueDiff(p._hue, charcoalHue) < 50) && p._lrv >= 5 && p._lrv <= 14 && p._C < 0.022 },
      // Off-white: always a warm white based on ochre, yellow or brown, never pink, violet or cool.
      // Greens and blues get a softer, creamier white in the spirit of Gray Mist (CC-80).
      { role: 'offwhite', label: 'Off-white', target: offWhiteTarget, w: neutralW, preferred: recommendedWhites,
        ok: (p) => p._hue >= 75 && p._hue <= 112 && p._C >= 0.007 && p._C < 0.026 && p._lab[0] > (coolFamily ? 0.885 : 0.925) },
    ];
  }

  const TOO_CLOSE = 0.03; // two paints closer than this look like the same colour

  const SCHEME_APART = 0.08; // the two scheme colours should never look like near-twins

  // No suggested colour may be brighter than this LRV (Villa Paint rule: whites at LRV 87 or below)
  const MAX_LRV = 87;

  function rank(paints, slot, exclude, schemePicks) {
    const scored = [];
    for (const p of paints) {
      if (p._lrv > MAX_LRV) continue;
      if (exclude.some((e) => e === p || labDist(e, p) < TOO_CLOSE)) continue;
      const pref = slot.preferred ? slot.preferred.indexOf(p) : -1;
      if (pref >= 0) { scored.push({ p, s: -10 + pref * 0.01 }); continue; } // a recommended pairing always comes first
      let penalty = slot.ok(p) ? 0 : 1; // prefer paints that meet the slot's limits
      if (slot.role === 'scheme' && schemePicks && schemePicks.some((q) => labDist(q, p) < SCHEME_APART)) penalty += 0.5;
      scored.push({ p, s: dist(p, slot.target, slot.w) + penalty });
    }
    scored.sort((a, b) => a.s - b.s);
    return scored;
  }

  // Look up paints by code (and by any alternate code), built once per colour list
  function codeIndex(paints) {
    if (paints._byCode) return paints._byCode;
    const map = {};
    for (const p of paints) {
      if (p.c) map[p.c] = p;
      if (p.a) String(p.a).split(/,\s*/).forEach((a) => { if (a && !map[a]) map[a] = p; });
    }
    Object.defineProperty(paints, '_byCode', { value: map, enumerable: false });
    return map;
  }

  // Build a palette: returns [{slot, paint}] for six slots
  function buildPalette(paints, base, scheme) {
    paints.forEach(analyse); analyse(base);
    const slots = slotsFor(base, scheme, codeIndex(paints));
    const used = [base];
    const result = [];
    // Fill the most constrained slots first, so the off-white and charcoal get the best matches
    const order = [5, 4, 0, 2, 1, 3];
    const picks = new Array(slots.length);
    for (const i of order) {
      const schemePicks = picks.filter((q, j) => q && slots[j].role === 'scheme');
      const best = rank(paints, slots[i], used, schemePicks)[0];
      picks[i] = best ? best.p : null;
      if (best) used.push(best.p);
    }
    slots.forEach((slot, i) => result.push({ slot, paint: picks[i] }));
    // Complementary, analogous and split-complementary: the two scheme colours (the most saturated,
    // with the light neutral between them) go on the bottom row; mid neutral, charcoal and off-white on top.
    // Monochromatic keeps its scheme colours on the top row.
    if (scheme !== 'monochromatic') return [3, 4, 5, 0, 1, 2].map((i) => result[i]);
    return result;
  }

  // Alternatives for one slot, given the rest of the palette
  function alternatives(paints, base, palette, index, n) {
    const slot = palette[index].slot;
    const others = [base].concat(palette.filter((_, i) => i !== index).map((x) => x.paint).filter(Boolean));
    const schemePicks = palette.filter((x, i) => i !== index && x.slot.role === 'scheme').map((x) => x.paint);
    const current = palette[index].paint;
    return rank(paints, slot, others, schemePicks).filter((x) => x.p !== current).slice(0, n || 8).map((x) => x.p);
  }

  const api = { MAX_LRV, hexToOklab, lrv, analyse, buildPalette, alternatives, SCHEMES, undertone, neutralHue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaletteEngine = api;
})(this);
