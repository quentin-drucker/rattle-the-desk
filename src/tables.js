// A table is plain data: which big toys stand where, the loose toys, and how the room looks.
export const BLOCK = 0.8;
export const DOMINO = { x: 0.15, y: 0.95, z: 0.5 };
export const PLANK = { w: 2.5, h: 0.18, d: 0.75 };
export const STICK = { w: 1.5, h: 0.22, d: 0.47 };
export const COIN = { r: 0.2, h: 0.07 };

export function dice(seed) { // mulberry32
  let a = seed >>> 0;
  const next = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  next.pick = list => list[Math.floor(next() * list.length)];
  next.range = (lo, hi) => lo + next() * (hi - lo);
  next.shuffle = list => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return next;
}

function dominoes(add, path, length) {
  const n = Math.floor(length / 0.42);
  let i = 0;
  for (let t = 0; t <= 1 && i < n + 40; i++) {
    const [x, z] = path(t), [x2, z2] = path(t + 0.001);
    add('domino', x, DOMINO.y / 2, z, { index: i }, -Math.atan2(z2 - z, x2 - x));
    t += 0.42 / (Math.hypot(x2 - x, z2 - z) / 0.001);
  }
}
const words = (add, rows) => rows.forEach((row, k) => {
  const width = row.reduce((s, t) => s + (t.length > 1 ? 2 : 1), 0) * BLOCK;
  let x = -width / 2;
  for (const text of row) { const w = text.length > 1 ? 2 * BLOCK : BLOCK; add('block', x + w / 2, BLOCK / 2 + (rows.length - 1 - k) * (BLOCK + 0.004), 0, { text, w }); x += w; }
});
const SIDES = ['', '!', '&', '?', '*'];

// Arrangements, drawn around their own center. w and d are the floor they need.
export const GROUPS = {
  title: { w: 5, d: 0.9, tall: 1, make: add => words(add, [['R', 'A', 'T', 'T', 'L', 'E'], ['the', 'D', 'E', 'S', 'K']]) },
  curve: { w: 7, d: 2.6, make: add => dominoes(add, t => [-3.3 + 6.6 * t, 0.95 * Math.sin(t * Math.PI * 2)], 9) },
  spiral: { w: 4.6, d: 4.4, make: add => dominoes(add, t => { const a = t * Math.PI * 4.6, r = 2 - 1.55 * t; return [Math.cos(a) * r, Math.sin(a) * r]; }, 20) },
  ring: { w: 3.6, d: 3.4, make: add => { dominoes(add, t => [Math.cos(t * 5.95) * 1.4, Math.sin(t * 5.95) * 1.3], 9); add('jelly', 0, 0.5, 0, { index: 2 }); } },
  pyramid: { w: 4.2, d: 1, tall: 1, make: (add, r) => { for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - k; i++) add('block', (i - (3 - k) / 2) * 0.9, BLOCK / 2 + k * (BLOCK + 0.004), 0, { text: r.pick(SIDES), w: BLOCK, index: Math.floor(r() * 5) }); } },
  tower: { w: 2.8, d: 1.1, tall: 1, high: 1, make: (add, r) => {
    const step = 0.9 + PLANK.h + 0.008, floors = 3;
    for (let k = 0; k < floors; k++) {
      for (const s of [-1, 1]) add('drum', s * 0.8, 0.45 + k * step, 0, { index: Math.floor(r() * 5) });
      add('plank', 0, 0.9 + PLANK.h / 2 + 0.004 + k * step, 0, { ...PLANK, index: k });
    }
    add('wedge', 0, floors * step + 0.258, 0, { index: Math.floor(r() * 5) });
  } },
  sticks: { w: 1.8, d: 1.8, tall: 1, make: add => { for (let k = 0; k < 7; k++) for (let i = -1; i < 2; i++) add('plank', k % 2 ? i * 0.5 : 0, STICK.h / 2 + k * (STICK.h + 0.003), k % 2 ? 0 : i * 0.5, { ...STICK, index: k + i + 1 }, k % 2 ? Math.PI / 2 : 0); } },
  castle: { w: 4.4, d: 2.6, tall: 1, make: (add, r) => {
    for (const x of [-1.7, 1.7]) for (const z of [-0.8, 0.8]) { add('drum', x, 0.45, z, { index: 2 }); add('drum', x, 1.354, z, { index: 2 }); }
    for (const z of [-0.8, 0.8]) for (const x of [-0.42, 0.42]) add('block', x, 0.4, z, { text: '', w: BLOCK, index: 1 });
    add('arch', 0, 0.404 + 0.804, 0.8, { index: 3 }); add('arch', 0, 0.404 + 0.804, -0.8, { index: 3 });
    add('meeple', 0, 0.29, 0, { index: Math.floor(r() * 3) });
  } },
  pins: { w: 2.9, d: 2.4, make: add => { for (let k = 0; k < 4; k++) for (let i = 0; i <= k; i++) add('pin', (i - k / 2) * 0.68, 0.5, 0.95 - k * 0.6, { index: 0 }); } },
  bowls: { w: 2.4, d: 1.1, make: add => { add('ball', -0.55, 0.42, 0, { index: 0 }); add('ball', 0.55, 0.42, 0, { index: 1 }); } },
  tea: { w: 3.6, d: 1.7, make: add => {
    for (let k = 0; k < 5; k++) add('plate', -1.1, 0.045 + k * 0.094, 0.1, { index: k });
    add('vase', 0.1, 0.6, -0.25, { index: 0 }); add('vase', 1.2, 0.6, 0.15, { index: 1 });
  } },
  shelf: { w: 3, d: 1.1, tall: 1, make: add => {
    for (const s of [-1, 1]) add('drum', s * 0.9, 0.45, 0, { index: 0 });
    add('plank', 0, 0.9 + PLANK.h / 2 + 0.003, 0, { ...PLANK, index: 1 });
    const y = 0.9 + PLANK.h + 0.007;
    add('vase', -0.7, y + 0.6, 0, { index: 2 }); add('pig', 0.6, y + 0.5, 0, { index: 0 });
  } },
  pig: { w: 1.3, d: 1.1, make: add => add('pig', 0, 0.5, 0, { index: 0 }, 0.4) },
  bombs: { w: 2.5, d: 1.1, make: add => { for (const i of [-1, 0, 1]) add('bomb', i * 0.8, 0.36, (i & 1) * 0.15, { index: i + 1 }); } },
  bomb: { w: 1, d: 1, make: add => add('bomb', 0, 0.36, 0, { index: 0 }) },
  balloons: { w: 3, d: 1.2, make: add => { for (const i of [-1, 0, 1]) add('balloon', i * 0.95, 0.5, (i & 1) * 0.2, { index: i + 1 }); } },
  hoard: { w: 2.4, d: 1.2, make: add => { for (let s = 0; s < 3; s++) for (let k = 0; k < 6 - s; k++) add('coin', -0.8 + s * 0.45, COIN.h / 2 + k * (COIN.h + 0.002), s % 2 ? 0.2 : -0.15, { index: 0 }); add('magnet', 0.75, 0.42, 0, { index: 0 }); } },
  birds: { w: 2.6, d: 1.3, make: add => { add('roly', -0.65, 0.6, 0, { index: 0 }, 0.35); add('roly', 0.65, 0.6, 0.05, { index: 1 }, -0.3); } },
  jellies: { w: 2.8, d: 1.2, make: add => { add('jelly', -0.75, 0.5, 0, { index: 0 }); add('jelly', 0.2, 0.38, 0.1, { index: 1, r: 0.38 }); add('jelly', 0.95, 0.3, -0.1, { index: 2, r: 0.3 }); } },
  house: { w: 2.1, d: 1, tall: 1, make: (add, r) => { const i = Math.floor(r() * 5); for (const s of [-1, 1]) add('drum', s * 0.6, 0.45, 0, { index: i + (s > 0) }); add('arch', 0, 1.304, 0, { index: i }); add('wedge', 0, 1.958, 0, { index: i }); } },
};
// Big fixed toys. Position is the middle of the footprint.
export const BIG = {
  stairs: { w: 7.1, d: 3, tall: 1, dx: -2.35, dz: 0.2 }, // offset from the footprint's middle to the first bar
  cradle: { w: 5.4, d: 1.7, tall: 1 }, disc: { w: 3.4, d: 3.4 }, totem: { w: 2, d: 1.9, tall: 1 }, mat: { w: 5.4, d: 1.9 }, cannon: { w: 1.9, d: 1.9 }, trampoline: { w: 2.7, d: 2.7 },
};

export const WALLPAPERS = ['fronds', 'scallops', 'gingham', 'clouds', 'stripes', 'night sky', 'zigzag', 'cutouts'];
export const WALL_COLORS = ['#1c5a49', '#24407a', '#a8432f', '#d99a2b', '#8a4a6b', '#6fa3a0', '#e0a7a0', '#3b2b4f'];
export const TOPS = ['salmon lino', 'blue lino', 'oak', 'walnut', 'terrazzo', 'checkerboard', 'cutting mat', 'felt'];
export const PAINT_SETS = ['toybox', 'sorbet', 'orchard', 'arcade'];
export const MOODS = ['afternoon', 'sunset', 'night', 'party'];
const room = (wall, color, top, paint, mood, ...lamps) => ({ wall, color, top, paint, mood, lamps: Object.fromEntries(['desk', 'lava', 'string', 'disco'].map(k => [k, lamps.includes(k)])) });

function assemble(id, name, look, big, groups, button, r) {
  const toys = [], fixtures = {};
  for (const [kind, x, z, yaw] of big) fixtures[kind] = kind === 'stairs' ? { x: x + BIG.stairs.dx, z: z + BIG.stairs.dz } : { x, z, yaw };
  for (const [kind, x, z] of groups) GROUPS[kind].make((k, dx, y, dz, extra = {}, yaw = 0) => toys.push({ kind: k, x: x + dx, y, z: z + dz, yaw, ...extra }), r);
  if (fixtures.stairs) {
    const { x, z } = fixtures.stairs;
    for (let i = 0; i < 7; i++) toys.push({ kind: 'marble', x: x + 4.37 + 0.46 * (i % 3), y: 0.3 + 0.42 * Math.floor(i / 6), z: z - 0.25 + 0.48 * (Math.floor(i / 3) % 2), yaw: 0, index: i });
  }
  if (fixtures.mat) for (let i = 0; i < 3; i++) toys.push({ kind: 'meeple', x: fixtures.mat.x + 1.78 + i * 0.42, y: 0.29, z: fixtures.mat.z + 0.6, yaw: 0, index: i });
  return { id, name, look, fixtures, toys, button: { x: button[0], z: button[1] }, plan: [...big, ...groups] };
}

export const TEMPLATES = {
  toys: ['Toy desk', room('fronds', WALL_COLORS[0], 'salmon lino', 'toybox', 'afternoon', 'desk'),
    [['stairs', -5.35, -2.9], ['cradle', 6.1, -1.9], ['disc', -5.6, 1.05], ['totem', 7.6, 1.1], ['mat', -4.58, 3.7]],
    [['title', 0.6, -2.6], ['curve', 1.6, 1.05], ['house', 5.3, 3.2], ['jellies', -0.7, 3.3]], [2.3, 3.45], [['roly', -3.1, 0.6, 0.55, 0], ['roly', 3.75, 0.6, 3.5, 1]]],
  siege: ['Castle siege', room('scallops', WALL_COLORS[1], 'oak', 'orchard', 'sunset', 'desk'),
    [['cannon', -6.6, 2.6, 1.13]], [['castle', 2.4, -1.5], ['tower', -1.9, -2.6], ['tower', 6.6, -1.4], ['pyramid', -6, -2.6], ['bombs', -2.4, 3.2], ['sticks', 6.6, 2.4], ['bomb', 2.4, 1.5]], [1.2, 3.45]],
  alley: ['Bowling night', room('stripes', WALL_COLORS[1], 'walnut', 'arcade', 'sunset', 'desk', 'string'),
    [['trampoline', 6.2, 1.8], ['cradle', -5.6, -2.6]], [['pins', 0.4, -2.4], ['bowls', 0.4, 2.1], ['pins', -5.4, 0.7], ['bowls', -5.4, 3.5], ['tower', 6.2, -1], ['jellies', 3.3, 3.8]], [-1.9, 3.5]],
  tea: ['Tea party', room('gingham', WALL_COLORS[6], 'blue lino', 'sorbet', 'afternoon', 'desk'),
    [['totem', 7.4, 0.6], ['disc', -5.7, 1.6]], [['shelf', -5.4, -2.6], ['tea', -0.9, -0.6], ['tea', 3.4, 1.2], ['shelf', 2.2, -2.7], ['birds', -2.4, 2.9], ['pig', 6.2, 3.4], ['balloons', 6.5, -2.2], ['bowls', -6.4, 4]], [1.5, 3.5]],
  dominoes: ['Domino day', room('zigzag', WALL_COLORS[3], 'cutting mat', 'toybox', 'afternoon', 'desk'),
    [['stairs', -5.1, -2.9]], [['spiral', 6, 1.8], ['curve', -4.9, 0.2], ['curve', 0.1, 2.9], ['ring', 1.6, -1.6], ['house', 7, -2.4], ['bowls', -6.7, 3.3], ['birds', 5.1, -1.2]], [-4.5, 3.9]],
  lounge: ['Lava lounge', room('night sky', WALL_COLORS[7], 'felt', 'arcade', 'party', 'lava', 'string', 'disco'),
    [['stairs', -5.1, -2.9], ['disc', -5.4, 1.5], ['trampoline', 6.4, 1.8], ['cradle', 6.2, -1.9]], [['jellies', -0.9, 0.6], ['balloons', 0.8, -2.6], ['hoard', -2, 3], ['birds', 3.2, 3.6], ['ring', 2.6, 0.75]], [0.6, 3.5]],
};

// ---- procedural tables ----
const FIRST = ['Wobbly', 'Sunday', 'Thunder', 'Marmalade', 'Midnight', 'Upside', 'Biscuit', 'Clatter', 'Velvet', 'Tin', 'Paper', 'Rumpus', 'Lemon', 'Grand', 'Little', 'Hiccup'];
const SECOND = { siege: ['Fortress', 'Rampart', 'Showdown'], china: ['Tea Room', 'China Shop', 'Pantry'], topple: ['Parade', 'Avalanche', 'Procession'], sport: ['Alley', 'Playoffs', 'Derby'], soft: ['Playroom', 'Carnival', 'Circus'] };
const THEMES = { siege: ['castle', 'tower', 'tower', 'pyramid', 'sticks', 'bombs', 'bomb', 'house'], china: ['tea', 'tea', 'shelf', 'shelf', 'pig', 'bowls', 'bomb'], topple: ['spiral', 'curve', 'ring', 'curve', 'pyramid', 'house'], sport: ['pins', 'pins', 'bowls', 'bowls', 'tower', 'sticks'], soft: ['jellies', 'balloons', 'birds', 'hoard', 'ring', 'pig'] };
const EXTRAS = ['jellies', 'birds', 'balloons', 'bomb', 'bowls', 'pig', 'house', 'hoard', 'tea', 'sticks'];

function generate(seed) {
  const r = dice(seed), theme = r.pick(Object.keys(THEMES));
  const taken = [{ x: 8.1, z: -4.1, w: 1.8, d: 1.7 }, { x: 3.9, z: -4.3, w: 1.4, d: 1.3 }]; // lamp corners stay free
  const free = b => taken.every(o => Math.abs(o.x - b.x) > (o.w + b.w) / 2 + 0.12 || Math.abs(o.z - b.z) > (o.d + b.d) / 2 + 0.12);
  const place = (kind, size) => {
    for (let k = 0; k < 90; k++) {
      const X = 8.8 - size.w / 2, back = -4.1 + size.d / 2, front = 4.5 - size.d / 2;
      const b = { x: r.range(-X, X), z: size.tall ? r.range(back, Math.min(front, back + 2.6)) : r.range(Math.max(back, -1), Math.max(back, front)), w: size.w, d: size.d };
      if (size.high && b.x > 3.4 && b.z < -1.6) continue; // would touch the lampshade
      if (free(b)) { taken.push(b); return [kind, b.x, b.z]; }
    }
    return null;
  };
  const button = place('button', { w: 1.9, d: 1.9 }).slice(1); // first, so it always fits
  const wanted = r.shuffle(Object.keys(BIG)).slice(0, 2 + Math.floor(r() * 2));
  if (theme === 'siege' && !wanted.includes('cannon')) wanted[0] = 'cannon';
  const area = o => o.w * o.d;
  const big = wanted.sort((a, b) => area(BIG[b]) - area(BIG[a])).map(k => place(k, BIG[k])).filter(Boolean);
  const some = [...r.shuffle(THEMES[theme]).slice(0, 5), ...r.shuffle(EXTRAS).slice(0, 4)];
  const groups = some.sort((a, b) => area(GROUPS[b]) - area(GROUPS[a])).map(k => place(k, GROUPS[k])).filter(Boolean);
  // Point the cannon at whatever is most fun to knock down.
  const gun = big.find(b => b[0] === 'cannon');
  if (gun) {
    const [, x, z] = groups.filter(b => GROUPS[b[0]].tall && b[2] < gun[2]).sort((a, b) => GROUPS[b[0]].w - GROUPS[a[0]].w)[0] ?? [0, 0, -3];
    gun.push(Math.atan2(x - gun[1], Math.max(0.5, gun[2] - z)));
  }
  const mood = r.pick(['afternoon', 'afternoon', 'sunset', 'night', 'party']), dark = mood === 'night' || mood === 'party';
  const lamps = ['desk', dark || r() < 0.4 ? 'lava' : '', dark || r() < 0.35 ? 'string' : '', mood === 'party' ? 'disco' : ''];
  const name = `The ${r.pick(FIRST)} ${r.pick(SECOND[theme])}`;
  return assemble(`t-${seed}`, name, room(r.pick(WALLPAPERS), r.pick(WALL_COLORS), r.pick(TOPS), r.pick(PAINT_SETS), mood, ...lamps), big, groups, button, r);
}

export const randomId = () => `t-${Math.floor(Math.random() * 1e6)}`;
export function table(id = 'toys') {
  const seed = /^t-(\d{1,9})$/.exec(id);
  if (seed) return generate(+seed[1]);
  if (!Object.hasOwn(TEMPLATES, id)) id = 'toys';
  const [name, look, big, groups, button, loose = []] = TEMPLATES[id];
  const t = assemble(id, name, structuredClone(look), big, groups, button, dice(5));
  for (const [kind, x, y, z, index] of loose) t.toys.push({ kind, x, y, z, index, yaw: index ? -0.3 : 0.35 });
  return t;
}
