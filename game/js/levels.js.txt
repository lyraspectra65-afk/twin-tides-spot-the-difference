// Twin Tides — level definitions and deterministic scene generation.
// Every picture is a list of drawn objects. Picture B is the same list with a
// handful of mutations applied; those mutations ARE the differences to find.
// Generation is seeded, so a level looks identical on every load and machine.

export const W = 560; // picture width  (canvas pixels)
export const H = 420; // picture height

// Small deterministic PRNG (mulberry32) — same seed, same scene, everywhere.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
const between = (r, lo, hi) => lo + r() * (hi - lo);

const ROOFS = ['#c94f30', '#8c4a8f', '#2e7d6b', '#d98a2b', '#4361a8', '#b23a5e'];
const WALLS = ['#ffe8c2', '#ffd9d2', '#d8ecd9', '#dbe7ff', '#fff3b0', '#f3e2ff'];
const LEAVES = ['#2e8b57', '#3fa34d', '#1f7a5c', '#65a30d', '#27836a'];
const BALLOONS = ['#e4572e', '#f2b234', '#128091', '#b23a5e', '#4361a8', '#1d9e75'];
const FLOWERS = ['#e4572e', '#f2b234', '#e56ba1', '#ffffff', '#8c4a8f'];
const SAILS = ['#ffffff', '#ffd166', '#7fd1c8', '#ffb3a7', '#cdb4ff'];

// A "recipe" says which kinds of objects populate each band of the picture.
// Bands keep the composition readable: sky, skyline, ground/water, foreground.
const RECIPES = {
  harbor:   { sky: ['cloud', 'bird', 'bird', 'cloud'], skyline: ['house', 'house', 'lighthouse', 'house', 'tree'],
              ground: ['boat', 'boat', 'buoy', 'boat'], fore: ['lamp', 'crate', 'lamp'] },
  market:   { sky: ['cloud', 'kite', 'bird', 'cloud'], skyline: ['stall', 'house', 'stall', 'tree', 'stall'],
              ground: ['crate', 'barrel', 'crate', 'flowerbed'], fore: ['lamp', 'balloon', 'lamp'] },
  pinewood: { sky: ['star', 'star', 'cloud', 'star'], skyline: ['pine', 'pine', 'cabin', 'pine', 'pine'],
              ground: ['mushroom', 'pine', 'mushroom', 'rock'], fore: ['lamp', 'mushroom', 'firefly'] },
  garden:   { sky: ['cloud', 'kite', 'bird', 'balloon'], skyline: ['tree', 'house', 'tree', 'tree', 'house'],
              ground: ['flowerbed', 'mushroom', 'flowerbed', 'bench'], fore: ['flower', 'lamp', 'flower'] },
  observatory: { sky: ['star', 'star', 'star', 'cloud'], skyline: ['dome', 'pine', 'house', 'pine', 'dome'],
              ground: ['pine', 'rock', 'lamp', 'pine'], fore: ['firefly', 'mushroom', 'firefly'] },
  festival: { sky: ['firework', 'balloon', 'firework', 'kite'], skyline: ['house', 'stall', 'lighthouse', 'house', 'stall'],
              ground: ['boat', 'crate', 'boat', 'barrel'], fore: ['lamp', 'balloon', 'lamp'] },
};

export const LEVELS = [
  { name: 'Harbor Dawn', theme: 'harbor', seed: 1103, diffs: 5, seconds: 150, hints: 3,
    sky: ['#ffd9a0', '#ffb37c', '#ff8f6b'], hill: '#7a5c8f', hill2: '#5d4a7a', ground: '#2a7f9e', ground2: '#1d6280',
    celestial: 'sun', celestialXY: [452, 74], blurb: 'Fishing boats, first light, and five quiet changes.' },
  { name: 'Market Morning', theme: 'market', seed: 2207, diffs: 6, seconds: 160, hints: 3,
    sky: ['#bfe9ff', '#8fd3f4', '#6fb7e8'], hill: '#8fbf7a', hill2: '#6da35c', ground: '#e8cf9f', ground2: '#d9ba7d',
    celestial: 'sun', celestialXY: [84, 66], blurb: 'Stalls are opening. Somebody rearranged the square.' },
  { name: 'Pinewood Dusk', theme: 'pinewood', seed: 3313, diffs: 7, seconds: 170, hints: 3,
    sky: ['#3b4371', '#5b4a8a', '#8a5a7d'], hill: '#2c3a55', hill2: '#22304a', ground: '#2f5d50', ground2: '#244a3f',
    celestial: 'moon', celestialXY: [470, 70], blurb: 'Fireflies out, cabin lamps lit, seven things moved.' },
  { name: 'Garden Party', theme: 'garden', seed: 4421, diffs: 8, seconds: 180, hints: 2,
    sky: ['#cdeffd', '#a5e3f7', '#7fcbe8'], hill: '#9ccc7a', hill2: '#77ad5c', ground: '#6db35f', ground2: '#57954b',
    celestial: 'sun', celestialXY: [488, 62], blurb: 'Kites, balloons and flowerbeds — eight swaps hiding.' },
  { name: 'Observatory Night', theme: 'observatory', seed: 5531, diffs: 9, seconds: 190, hints: 2,
    sky: ['#101736', '#1d2a5e', '#2c3a7a'], hill: '#1c2748', hill2: '#151f3d', ground: '#27355c', ground2: '#1e2a4a',
    celestial: 'moon', celestialXY: [92, 72], blurb: 'Two domes, a sky of stars, nine subtle edits.' },
  { name: 'Festival Finale', theme: 'festival', seed: 6649, diffs: 10, seconds: 200, hints: 2,
    sky: ['#2b2a6e', '#5b3a8e', '#9e4a7d'], hill: '#3a2f63', hill2: '#2e2552', ground: '#256d8a', ground2: '#1a546d',
    celestial: 'moon', celestialXY: [280, 58], blurb: 'Fireworks over the harbor. Ten differences. Good luck.' },
];

const BAND_Y = { sky: [46, 128], skyline: [196, 238], ground: [308, 352], fore: [372, 398] };
const KIND_SCALE = {
  cloud: [30, 46], bird: [13, 18], star: [7, 11], kite: [20, 26], balloon: [17, 23], firework: [30, 44],
  house: [34, 44], stall: [34, 42], lighthouse: [30, 36], tree: [30, 42], pine: [34, 48], cabin: [34, 42], dome: [36, 46],
  boat: [34, 46], buoy: [13, 17], crate: [16, 22], barrel: [15, 20], flowerbed: [30, 40], mushroom: [14, 20],
  rock: [16, 24], bench: [26, 32], lamp: [16, 20], flower: [11, 15], firefly: [6, 8],
};
const KIND_COLORS = {
  cloud: () => '#ffffff', bird: () => '#33415e', star: () => '#ffe9a3', firefly: () => '#ffe97a',
  house: (r) => pick(r, WALLS), cabin: () => '#b07a4a', stall: (r) => pick(r, BALLOONS),
  lighthouse: () => '#f4f1e8', dome: () => '#cfd8ec', tree: (r) => pick(r, LEAVES), pine: (r) => pick(r, LEAVES),
  boat: (r) => pick(r, SAILS), buoy: () => '#e4572e', crate: () => '#c08a4e', barrel: () => '#9a6a3f',
  flowerbed: (r) => pick(r, FLOWERS), mushroom: () => '#d94f4f', rock: () => '#8d99ae', bench: () => '#8a5a3b',
  lamp: () => '#ffd166', flower: (r) => pick(r, FLOWERS), balloon: (r) => pick(r, BALLOONS),
  kite: (r) => pick(r, BALLOONS), firework: (r) => pick(r, BALLOONS),
};

// Build the object list for a level: evenly spread across the width per band,
// with seeded jitter so no two levels (or bands) line up the same way.
export function buildScene(level) {
  const r = rng(level.seed);
  const recipe = RECIPES[level.theme];
  const objects = [];
  let id = 0;
  for (const band of ['sky', 'skyline', 'ground', 'fore']) {
    const kinds = recipe[band];
    kinds.forEach((kind, i) => {
      const slot = (i + 0.5) / kinds.length;
      const [sLo, sHi] = KIND_SCALE[kind];
      objects.push({
        id: id++, kind, band,
        x: Math.round(slot * W + between(r, -26, 26)),
        y: Math.round(between(r, BAND_Y[band][0], BAND_Y[band][1])),
        s: Math.round(between(r, sLo, sHi)),
        c: KIND_COLORS[kind](r),
        c2: pick(r, ROOFS),
        flip: r() < 0.5 ? -1 : 1,
        variant: Math.floor(r() * 3),
      });
    });
  }
  return objects;
}

// Mutation menu. Each returns the changed copy of an object for picture B,
// plus a human-readable label used in toasts and the level-complete recap.
const MUTATIONS = [
  { type: 'recolor', label: (o) => `the ${o.kind} changed colour`,
    apply: (o, r) => ({ ...o, c: pick(r, BALLOONS.filter((c) => c !== o.c)) }) },
  { type: 'vanish', label: (o) => `a ${o.kind} went missing`,
    apply: (o) => ({ ...o, gone: true }) },
  { type: 'grow', label: (o) => `a ${o.kind} grew`,
    apply: (o) => ({ ...o, s: Math.round(o.s * 1.45) }) },
  { type: 'shrink', label: (o) => `a ${o.kind} shrank`,
    apply: (o) => ({ ...o, s: Math.max(6, Math.round(o.s * 0.58)) }) },
  { type: 'shift', label: (o) => `a ${o.kind} slid sideways`,
    apply: (o, r) => ({ ...o, x: o.x + (r() < 0.5 ? -46 : 46) }) },
  { type: 'flip', label: (o) => `a ${o.kind} turned around`,
    apply: (o) => ({ ...o, flip: -o.flip }) },
  { type: 'roof', label: (o) => `a ${o.kind} got a new roof colour`,
    apply: (o, r) => ({ ...o, c2: pick(r, ROOFS.filter((c) => c !== o.c2)) }),
    only: ['house', 'stall', 'cabin', 'dome'] },
  { type: 'variant', label: (o) => `a ${o.kind} changed its pattern`,
    apply: (o) => ({ ...o, variant: (o.variant + 1) % 3 }),
    only: ['house', 'stall', 'boat', 'lighthouse', 'tree', 'flowerbed'] },
];
const EXTRA_KINDS = ['bird', 'star', 'flower', 'balloon', 'mushroom', 'buoy', 'firefly', 'kite'];

// Choose this level's differences. Rules that keep them fair:
//  - at most one difference per object, spread across bands where possible;
//  - 'flip' only on kinds whose silhouette actually reads flipped;
//  - exactly one "extra object" appears in picture B (a classic);
//  - click radius scales with object size but never drops below 26px.
export function buildDifferences(level, objects) {
  const r = rng(level.seed * 7 + 13);
  const flippable = new Set(['boat', 'bird', 'kite', 'house', 'stall']);
  const vanishable = new Set(['bird', 'cloud', 'star', 'flower', 'mushroom', 'crate',
    'barrel', 'buoy', 'firefly', 'rock', 'balloon', 'kite', 'tree']);
  const pool = [...objects].sort(() => r() - 0.5);
  // Prefer a spread: sort by band round-robin after the shuffle.
  const byBand = { sky: [], skyline: [], ground: [], fore: [] };
  pool.forEach((o) => byBand[o.band].push(o));
  const ordered = [];
  while (ordered.length < pool.length) {
    for (const band of ['skyline', 'ground', 'sky', 'fore']) {
      if (byBand[band].length) ordered.push(byBand[band].pop());
    }
  }
  const diffs = [];
  const usedTypes = [];
  // Two passes: first keep differences comfortably separated, then fill any
  // remaining slots from whatever is left (later levels are denser by design).
  for (const minGap of [64, 0]) {
   for (const obj of ordered) {
    if (diffs.length >= level.diffs - 1) break;
    if (diffs.some((d) => d.objectId === obj.id)) continue;
    if (diffs.some((d) => Math.hypot(d.x - obj.x, d.y - obj.y) < minGap)) continue;
    const options = MUTATIONS.filter((m) =>
      (!m.only || m.only.includes(obj.kind)) &&
      (m.type !== 'flip' || flippable.has(obj.kind)) &&
      (m.type !== 'vanish' || vanishable.has(obj.kind)) &&
      usedTypes.filter((t) => t === m.type).length < 2);
    if (!options.length) continue;
    const mut = pick(r, options);
    usedTypes.push(mut.type);
    const changed = mut.apply(obj, r);
    diffs.push({
      id: diffs.length, objectId: obj.id, type: mut.type, label: mut.label(obj),
      x: Math.round((obj.x + changed.x) / 2), y: obj.y,
      radius: Math.max(27, Math.round(obj.s * 1.05)),
      changed,
    });
   }
  }
  // The extra object: only in picture B, placed in a gap, never on top of a
  // difference that already exists.
  const EXTRA_BY_THEME = {
    harbor: ['bird', 'buoy', 'flower'], market: ['balloon', 'bird', 'flower'],
    pinewood: ['star', 'firefly', 'mushroom'], garden: ['flower', 'bird', 'balloon', 'mushroom'],
    observatory: ['star', 'firefly'], festival: ['star', 'balloon', 'bird'],
  };
  const kind = pick(r, EXTRA_BY_THEME[level.theme] || EXTRA_KINDS);
  let extra = null;
  for (let tries = 0; tries < 60 && !extra; tries++) {
    const band = kind === 'bird' || kind === 'star' || kind === 'kite' || kind === 'balloon' ? 'sky'
      : kind === 'buoy' ? 'ground' : 'fore';
    const cand = {
      id: 900 + level.seed, kind, band,
      x: Math.round(between(r, 44, W - 44)),
      y: Math.round(between(r, BAND_Y[band][0], BAND_Y[band][1])),
      s: Math.round(between(r, KIND_SCALE[kind][0], KIND_SCALE[kind][1])),
      c: KIND_COLORS[kind](r), c2: pick(r, ROOFS), flip: r() < 0.5 ? -1 : 1, variant: Math.floor(r() * 3),
    };
    if (diffs.every((d) => Math.hypot(d.x - cand.x, d.y - cand.y) > 74)) extra = cand;
  }
  if (extra) {
    diffs.push({
      id: diffs.length, objectId: extra.id, type: 'extra',
      label: `an extra ${extra.kind} appeared`, x: extra.x, y: extra.y,
      radius: Math.max(27, Math.round(extra.s * 1.1)), changed: extra, extraOnly: true,
    });
  }
  return diffs;
}

// Picture B's object list: originals with mutations swapped in, extras added,
// vanished objects removed.
export function twinObjects(objects, diffs) {
  const byId = new Map(diffs.filter((d) => !d.extraOnly).map((d) => [d.objectId, d.changed]));
  const twin = objects
    .map((o) => byId.get(o.id) || o)
    .filter((o) => !o.gone);
  diffs.filter((d) => d.extraOnly).forEach((d) => twin.push(d.changed));
  return twin;
}
