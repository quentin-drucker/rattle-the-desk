// Models, painted textures and materials. Everything is drawn or turned here; nothing is imported.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BLOCK, DOMINO, MARBLE, MAT, TILES, VASE, PIN } from './sim.js';
import { COIN } from './tables.js';

export const INK = '#33203a', CREAM = '#f7ecd9', BIRCH = '#e3c193';
export const PALETTES = { // tomato, yolk, cobalt, pink, mint: the five paints every toy is made of
  toybox: ['#e2452c', '#f7b71d', '#2748c4', '#f3a7b8', '#8ccdb2'],
  sorbet: ['#ff8a75', '#ffd873', '#7ba2ea', '#ffc2d6', '#aee3c8'],
  orchard: ['#b23a22', '#dda335', '#2f6b57', '#dd936c', '#a7b765'],
  arcade: ['#ff3a6b', '#ffcf1c', '#5a34d8', '#ff86d6', '#1fcfc0'],
};
export let [TOMATO, YOLK, COBALT, PINK, MINT] = PALETTES.toybox;
let PAINTS = PALETTES.toybox;
const DISPLAY = '"Bagel Fat One", sans-serif';

let seed = 7;
export const rnd = (a = 1, b) => { // small seeded generator, so the grain is the same every visit
  seed = (seed * 16807) % 2147483647;
  const u = seed / 2147483647;
  return b === undefined ? u * a : a + u * (b - a);
};

export function paint(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const memos = [];
const once = fn => { const memo = new Map(); memos.push(memo); return (...k) => { const key = k.join('|'); if (!memo.has(key)) memo.set(key, fn(...k)); return memo.get(key); }; };
const scrap = v => { for (const x of [v].flat()) { if (x?.isMaterial) for (const m of [x.map, x.bumpMap, x.emissiveMap]) m?.dispose(); x?.dispose?.(); } };
// Change the paint set. Rebuild the scene after, then call what this returns to free the old paint.
export function setPaint(name) {
  PAINTS = PALETTES[name] ?? PALETTES.toybox;
  [TOMATO, YOLK, COBALT, PINK, MINT] = PAINTS;
  const old = memos.flatMap(memo => [...memo.values()]);
  for (const memo of memos) memo.clear();
  glow.length = 0;
  return () => old.forEach(scrap);
}

export function grain(g, w, h, base = BIRCH) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const wobble = rnd(6), drift = rnd(20, 60);
  for (let y = -20; y < h + 20; y += rnd(3, 9)) {
    g.strokeStyle = `rgba(120,70,30,${rnd(0.05, 0.2)})`;
    g.lineWidth = rnd(0.6, 2.4);
    g.beginPath();
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / drift + wobble) * 5 + Math.sin(x / 31 + y / 50) * 2);
    g.stroke();
  }
}
// Paint that has been handled: tiny nicks near the edge and faint brush lines.
function wear(g, x, y, w, h) {
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(255,255,255,${rnd(0.02, 0.07)})`;
    g.lineWidth = rnd(1, 3);
    const yy = y + rnd(h); g.beginPath(); g.moveTo(x + 4, yy); g.lineTo(x + w - 4, yy + rnd(-3, 3)); g.stroke();
  }
  g.fillStyle = BIRCH;
  for (let i = 0; i < 9; i++) {
    const side = Math.floor(rnd(4)), t = rnd(0.05, 0.95);
    const px = side < 2 ? x + t * w : side === 2 ? x + 1 : x + w - 1, py = side < 2 ? (side ? y + 1 : y + h - 1) : y + t * h;
    g.beginPath(); g.ellipse(px, py, rnd(2, 6), rnd(1.5, 4), rnd(3), 0, 7); g.fill();
  }
}

export const brushed = once(() => {
  const t = paint(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},.07)`; g.fillRect(rnd(-40, w), rnd(h), rnd(20, 120), 1); }
  }, [2, 2]);
  t.colorSpace = THREE.NoColorSpace;
  return t;
});
export const painted = once((color, rough = 0.42) => new THREE.MeshPhysicalMaterial({
  color, roughness: rough, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: brushed(), bumpScale: 0.35,
}));
const raw = once(() => new THREE.MeshStandardMaterial({ map: paint(256, 256, grain), roughness: 0.75 }));
const ink = once(() => new THREE.MeshPhysicalMaterial({ color: '#1d1222', roughness: 0.12, clearcoat: 1 }));
export const metal = once((color, rough) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough }));
const glow = []; // [material, night strength]
export const glows = (m, k) => { glow.push([m, k]); m.emissiveIntensity = 0; return m; };
export const setGlow = n => { for (const [m, k] of glow) m.emissiveIntensity = k * n; };

export const mesh = (geo, mat, x = 0, y = 0, z = 0, cast = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
};
export const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
const lathe = (pts, seg = 56) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
// A disc from the lathe with softened edges
export const turned = once((r, h, b = 0.05) => {
  const p = [[0.0001, -h / 2]];
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 12; p.push([r - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b]); }
  for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 12; p.push([r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b]); }
  p.push([0.0001, h / 2]);
  return lathe(p);
});
export const sphere = once((r, seg = 40) => new THREE.SphereGeometry(r, seg, seg * 0.7 | 0));
function extrude(shape, depth, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 28 });
  g.translate(0, 0, -depth / 2 + bevel);
  return g;
}

// ---- loose toys ----
const letters = () => ({
  the: [CREAM, INK], D: [COBALT, CREAM], E: [YOLK, INK], S: [TOMATO, CREAM], K: [MINT, INK],
  R: [TOMATO, CREAM], A: [YOLK, COBALT], T: [COBALT, PINK], L: [PINK, TOMATO],
});
const face = once((text, bg, fg, wide, variant) => paint(wide ? 512 : 256, 256, (g, w, h) => {
  grain(g, w, h);
  const m = 20;
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(m, m, w - m * 2, h - m * 2, 26); g.fill();
  g.save(); g.clip();
  g.fillStyle = fg;
  if (text) {
    g.font = `${wide ? 190 : 200}px ${DISPLAY}`;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const b = g.measureText(text);
    g.fillText(text, w / 2, h / 2 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
  } else if (variant === 0) { g.beginPath(); g.arc(w / 2, h / 2, 62, 0, 7); g.fill(); }
  else if (variant === 1) { for (let r = 200; r > 20; r -= 50) { g.lineWidth = 24; g.strokeStyle = fg; g.beginPath(); g.arc(m, h - m, r, 0, 7); g.stroke(); } }
  else if (variant === 2) { for (let x = m; x < w; x += 54) g.fillRect(x, 0, 27, h); }
  else { g.beginPath(); g.moveTo(m, h - m); g.lineTo(w / 2, 62); g.lineTo(w - m, h - m); g.fill(); }
  wear(g, m, m, w - m * 2, h - m * 2);
  g.restore();
}));
const faceMat = once((...a) => new THREE.MeshPhysicalMaterial({ map: face(...a), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 }));
const boxGeo = once((x, y, z, r) => new RoundedBoxGeometry(x, y, z, 4, r));

function marbleTex(i) {
  const [a, b, c] = [[COBALT, '#9fd8ff', CREAM], [TOMATO, YOLK, CREAM], ['#0f7f6a', '#b9f0cf', YOLK], [PINK, '#fff', TOMATO], [YOLK, '#fff2b8', COBALT], ['#6a3fa0', PINK, '#fff'], [CREAM, COBALT, TOMATO]][i % 7];
  return paint(256, 128, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = k % 3 ? b : c; g.lineWidth = rnd(3, 14); g.globalAlpha = rnd(0.55, 1);
      const y = rnd(h), p = rnd(6);
      g.beginPath(); for (let x = -8; x <= w + 8; x += 6) g.lineTo(x, y + Math.sin(x / w * Math.PI * 4 + p) * 18 + Math.sin(x / w * Math.PI * 2) * 12); g.stroke();
    }
  });
}
const marbleMat = once(i => { const map = marbleTex(i); return glows(new THREE.MeshPhysicalMaterial({ map, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, emissive: '#fff', emissiveMap: map }), 0.55); });
const jellyGeo = once(r => new THREE.SphereGeometry(r, 48, 34).rotateY(-Math.PI / 2));
const JELLY = ['#ff5d73', '#35b7a5', '#ffb02e', '#6d74e8', '#f08ac0'];
const jellyMat = once(i => {
  const color = JELLY[i % 5];
  const map = paint(512, 256, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = INK; g.lineCap = 'round'; g.lineWidth = 6;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * 36, 122, 11, 0.15, Math.PI - 0.15); g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(w / 2 + s * 54, 150, 12, 7, 0, 0, 7); g.fill(); }
    g.beginPath(); g.arc(w / 2, 142, 8, 0.2, Math.PI - 0.2); g.stroke();
  });
  const m = glows(new THREE.MeshPhysicalMaterial({ map, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#fff', emissiveMap: map }), 0.5);
  // Light bleeding through the rim is what reads as jelly rather than plastic.
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);
      outgoingLight += diffuseColor.rgb * rim * (0.25 + 0.6 * dot(outgoingLight, vec3(0.33)));
      #include <opaque_fragment>`);
  };
  return m;
});

function lerpPaint(t) {
  const stops = [COBALT, MINT, YOLK, TOMATO, PINK], k = Math.min(3.999, t * 4), i = Math.floor(k);
  return new THREE.Color(stops[i]).lerp(new THREE.Color(stops[i + 1]), k - i);
}
const pips = once((n, color) => {
  const P = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  const half = (g, k, y) => { for (const [px, py] of P[k]) { g.beginPath(); g.arc(34 + px * 30, y + 34 + py * 30, 10.5, 0, 7); g.fill(); } };
  const draw = (bg, fg) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; half(g, n, 0); g.fillRect(22, h / 2 - 2.5, w - 44, 5); half(g, n % 6 + 1, h / 2); };
  return glows(new THREE.MeshPhysicalMaterial({ map: paint(128, 256, draw(color, CREAM)), emissiveMap: paint(128, 256, draw('#000', '#d9ffe9')), emissive: '#fff', roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }), 0.9);
});

const rolyGeo = once(() => {
  const p = [[0.0001, -0.6]];
  for (let i = 1; i <= 22; i++) { const a = -Math.PI / 2 + i * 0.094; p.push([Math.cos(a) * 0.6, Math.sin(a) * 0.6]); }
  p.push([0.475, 0.4], [0.43, 0.48]);
  for (let i = 0; i <= 14; i++) { const a = -0.12 + i * (Math.PI / 2 + 0.12) / 14; p.push([Math.max(0.0001, Math.cos(a) * 0.41), 0.62 + Math.sin(a) * 0.4]); }
  const g = lathe(p);
  // Remap v to height so the painted bands land where they are drawn, and turn the seam to the back.
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) + 0.6) / 1.62);
  g.rotateY(Math.PI);
  return g;
});
const rolyMat = once(i => {
  const [coat, trim, knit] = [[COBALT, YOLK, CREAM], [TOMATO, PINK, INK], [MINT, TOMATO, CREAM]][i % 3];
  return new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15, map: paint(1024, 512, (g, w, h) => {
    g.fillStyle = coat; g.fillRect(0, 0, w, h);
    g.fillStyle = CREAM; g.beginPath(); g.ellipse(w / 2, h * 0.24, 118, 74, 0, 0, 7); g.fill();
    g.fillStyle = trim; g.fillRect(0, h * 0.44, w, 34);
    g.strokeStyle = knit; g.lineWidth = 10; g.lineJoin = 'round';
    for (const y of [0.6, 0.72]) { g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * y + (x / 32 % 2 ? 15 : -15)); g.stroke(); }
    g.fillStyle = trim; for (let x = 16; x < w; x += 64) { g.beginPath(); g.arc(x + 16, h * 0.665, 7, 0, 7); g.fill(); }
    g.fillRect(0, h * 0.8, w, h);
  }) });
});
const beakGeo = once(() => { const g = new THREE.ConeGeometry(0.1, 0.24, 24); g.rotateX(Math.PI / 2); g.scale(1.15, 0.8, 1); return g; });
function birdFace(r, y, z = 0) {
  const g = group(mesh(beakGeo(), painted(YOLK), 0, y - 0.04, z + r + 0.08));
  for (const s of [-1, 1]) g.add(mesh(sphere(0.055, 20), ink(), s * 0.16, y + 0.06, z + Math.sqrt(r * r - 0.16 ** 2 - 0.06 ** 2) + 0.005));
  return g;
}

const archGeo = once(() => {
  const s = new THREE.Shape();
  s.moveTo(-0.85, -0.4); s.lineTo(-0.43, -0.4); s.absarc(0, -0.4, 0.43, Math.PI, 0, true); s.lineTo(0.85, -0.4); s.lineTo(0.85, 0.4); s.lineTo(-0.85, 0.4);
  return extrude(s, 0.7);
});
const wedgeGeo = once(() => { const s = new THREE.Shape(); s.moveTo(-0.8, -0.25); s.lineTo(0.8, -0.25); s.lineTo(0, 0.35); return extrude(s, 0.7, 0.025); });
const meepleGeo = once(() => {
  const s = new THREE.Shape();
  s.moveTo(-0.2, -0.28); s.lineTo(-0.045, -0.28); s.quadraticCurveTo(0, -0.17, 0.045, -0.28); s.lineTo(0.2, -0.28);
  s.quadraticCurveTo(0.17, -0.1, 0.11, -0.03); s.quadraticCurveTo(0.27, -0.05, 0.26, 0.03); s.quadraticCurveTo(0.2, 0.08, 0.1, 0.09);
  s.absarc(0, 0.165, 0.118, -0.6, Math.PI + 0.6);
  s.quadraticCurveTo(-0.2, 0.08, -0.26, 0.03); s.quadraticCurveTo(-0.27, -0.05, -0.11, -0.03); s.quadraticCurveTo(-0.17, -0.1, -0.2, -0.28);
  return extrude(s, 0.2, 0.025);
});

// ---- china, bombs and the rest ----
const smooth = (pts, n = 5) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(pts.length * n).map(p => [Math.max(0.0001, p.x), p.y]);
const vaseGeo = once(() => lathe([[0.0001, -0.6], ...smooth(VASE), [0.2, 0.6], [0.14, 0.42], [0.2, 0.3], [0.0001, 0.1]]));
const vaseMat = once(i => { const [bg, fg, dot] = [[CREAM, COBALT, TOMATO], [TOMATO, CREAM, YOLK], [MINT, INK, CREAM]][i % 3];
  return new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide, map: paint(1024, 512, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = fg; g.lineWidth = 9;
    for (const y of [0.3, 0.62, 0.66]) g.fillRect(0, h * y, w, 8);
    for (let k = 0; k < 10; k++) { const x = (k + 0.5) * w / 10; g.beginPath(); g.moveTo(x, h * 0.6); g.quadraticCurveTo(x - 46, h * 0.47, x, h * 0.34); g.quadraticCurveTo(x + 46, h * 0.47, x, h * 0.6); g.stroke(); g.fillStyle = dot; g.beginPath(); g.arc(x, h * 0.47, 11, 0, 7); g.fill(); g.fillStyle = fg; }
  }) }); });
const plateGeo = once(() => lathe([[0.0001, -0.045], [0.26, -0.045], [0.32, -0.02], [0.5, 0.03], [0.52, 0.045], [0.48, 0.04], [0.3, -0.005], [0.0001, -0.012]]));
const plateMat = once(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide }));
const pinMat = once(() => new THREE.MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 1, map: paint(64, 512, (g, w, h) => { g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, w, h); g.fillStyle = TOMATO; g.fillRect(0, h * 0.2, w, 20); g.fillRect(0, h * 0.27, w, 20); }) }));
const pinGeo = once(() => { const g = lathe([[0.0001, -0.5], ...smooth(PIN), [0.0001, 0.51]]), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) + 0.5); return g; });
const ballMat = once(i => new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, map: paint(1024, 512, (g, w, h) => {
  const [a, b] = [[COBALT, PINK], [TOMATO, YOLK], [INK, MINT]][i % 3]; g.fillStyle = a; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 26; k++) { g.strokeStyle = b; g.globalAlpha = rnd(0.1, 0.45); g.lineWidth = rnd(3, 26); const y = rnd(h), q = rnd(6); g.beginPath(); for (let x = -10; x <= w + 10; x += 16) g.lineTo(x, y + Math.sin(x / w * 6.283 * 2 + q) * 40); g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = '#120a16'; for (const [x, y] of [[490, 170], [535, 170], [512, 215]]) { g.beginPath(); g.ellipse(x, y, 13, 11, 0, 0, 7); g.fill(); }
}) }));
const balloonGeo = once(() => lathe([[0.0001, -0.62], [0.06, -0.6], [0.03, -0.55], ...smooth([[0.05, -0.53], [0.3, -0.3], [0.47, 0], [0.44, 0.28], [0.24, 0.48]]), [0.0001, 0.53]]));
const balloonMat = once(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.9 }));
const coinTop = once(() => paint(128, 128, (g, w) => { g.fillStyle = '#f0c14a'; g.fillRect(0, 0, w, w); g.strokeStyle = g.fillStyle = '#a8741a'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke(); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 15 : 34; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); }));
const coinMats = once(() => { const gold = o => new THREE.MeshStandardMaterial({ metalness: 0.75, roughness: 0.26, ...o }); return [gold({ color: '#eebc45' }), gold({ map: coinTop() }), gold({ map: coinTop() })]; });
const coinGeo = once(() => new THREE.CylinderGeometry(COIN.r, COIN.r, COIN.h, 32));
const sparkMat = once(() => new THREE.MeshBasicMaterial({ color: '#ffe27a' }));
function bomb() {
  const curve = new THREE.CatmullRomCurve3([[0, 0.38, 0], [0.02, 0.5, 0], [0.11, 0.57, 0.02], [0.2, 0.55, 0.05]].map(p => new THREE.Vector3(...p)));
  const g = group(mesh(sphere(0.36), ink()), mesh(turned(0.13, 0.1, 0.03), metal('#e3b04b', 0.25), 0, 0.36, 0), mesh(new THREE.TubeGeometry(curve, 14, 0.026, 8), painted(CREAM)));
  for (const s of [-1, 1]) { g.add(mesh(sphere(0.075, 20), painted(CREAM), s * 0.13, 0.08, 0.3), mesh(sphere(0.035, 12), ink(), s * 0.115, 0.07, 0.37)); const brow = mesh(boxGeo(0.16, 0.035, 0.03, 0.01), painted(TOMATO), s * 0.14, 0.19, 0.315); brow.rotation.z = s * 0.45; g.add(brow); }
  const spark = mesh(new THREE.OctahedronGeometry(0.09), sparkMat(), 0.2, 0.56, 0.05, false);
  spark.visible = false; g.add(spark); g.userData.spark = spark;
  return g;
}
function pig() {
  const skin = painted(PINK, 0.25), body = mesh(sphere(0.42, 48), skin, 0, 0.02, 0), g = group(body);
  body.scale.set(1.25, 1, 1);
  const snout = mesh(turned(0.15, 0.16, 0.04), skin, 0.55, 0.02, 0); snout.rotation.z = Math.PI / 2; g.add(snout);
  for (const s of [-1, 1]) {
    g.add(mesh(sphere(0.03, 10), ink(), 0.635, 0.02, s * 0.05), mesh(sphere(0.045, 14), ink(), 0.42, 0.17, s * 0.19));
    const ear = mesh(new THREE.ConeGeometry(0.1, 0.2, 20), skin, 0.26, 0.41, s * 0.2); ear.rotation.set(s * 0.45, 0, -0.35); g.add(ear);
    for (const x of [-0.24, 0.24]) g.add(mesh(turned(0.1, 0.2, 0.03), skin, x, -0.4, s * 0.17));
  }
  const tail = mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 20, 5), skin, -0.55, 0.08, 0); tail.rotation.y = 0.5;
  g.add(tail, mesh(boxGeo(0.22, 0.02, 0.04, 0.008), ink(), 0, 0.425, 0));
  return g;
}
function magnet() {
  const s = new THREE.Shape(); s.moveTo(-0.42, -0.2); s.lineTo(-0.42, 0); s.absarc(0, 0, 0.42, Math.PI, 0, true); s.lineTo(0.42, -0.2); s.lineTo(0.16, -0.2); s.lineTo(0.16, 0); s.absarc(0, 0, 0.16, 0, Math.PI); s.lineTo(-0.16, -0.2);
  const g = group(mesh(extrude(s, 0.24), painted(TOMATO, 0.25)));
  for (const k of [-1, 1]) g.add(mesh(boxGeo(0.26, 0.22, 0.24, 0.02), metal('#dfe3ea', 0.2), k * 0.29, -0.3, 0));
  return g;
}
function shardColor(of) {
  const i = of.index ?? 0;
  switch (of.kind) {
    case 'vase': return [CREAM, TOMATO, MINT][i % 3];
    case 'plate': return [CREAM, PINK, MINT, YOLK][i % 4];
    case 'pig': return PINK;
    case 'pin': return '#fbf6ea';
    case 'domino': return lerpPaint((i % 20) / 19).getStyle();
    case 'plank': return PAINTS[(i + 3) % 5];
    case 'block': return (letters()[of.text] ?? [PAINTS[i % 5]])[0];
    default: return PAINTS[(i + { drum: 2, arch: 1 }[of.kind] | 0) % 5];
  }
}
// Skin and raw inside are vertex colors, so each piece is a single draw.
const shardMat = once(fine => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: fine ? 0.25 : 0.55, clearcoat: fine ? 0.8 : 0.2, side: THREE.DoubleSide }));
// Two crumbs hidden inside the desk, so the first real break does not wait for a shader to compile.
export const warmUp = () => group(...[true, false].map(fine => {
  const geo = new THREE.BufferGeometry();
  for (const k of ['position', 'color', 'normal']) geo.setAttribute(k, new THREE.Float32BufferAttribute([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0], 3));
  return mesh(geo, shardMat(fine), 0, -0.25, 0);
}));
function shard(item) {
  const fine = ['vase', 'plate', 'pig', 'pin'].includes(item.of.kind), pos = [], col = [];
  const paints = [shardColor(item.of), fine ? '#fffaf0' : '#e8c896'].map(c => new THREE.Color(c));
  for (const f of item.faces) for (let i = 1; i + 1 < f.pts.length; i++) for (const p of [f.pts[0], f.pts[i], f.pts[i + 1]]) { const c = paints[+f.cut]; pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = mesh(geo, shardMat(fine));
  m.castShadow = item.size > 0.13; // crumbs do not need a shadow of their own
  m.userData.own = geo;
  return m;
}

export function toy(item) {
  const i = item.index ?? 0;
  switch (item.kind) {
    case 'block': {
      const [bg, fg] = letters()[item.text] ?? [PAINTS[i % 5], CREAM, i], wide = item.w > 1;
      const k = item.text ? item.text.charCodeAt(0) + i : i * 3;
      const side = n => faceMat('', PAINTS[(k + n) % 5], PAINTS[(k + n + 2) % 5], 0, (k + n) % 4);
      const front = faceMat(item.text, bg, fg, wide ? 1 : 0, i % 4);
      const flat = wide ? raw() : side(2);
      return mesh(boxGeo(item.w, BLOCK, BLOCK, 0.05), [side(0), side(1), flat, wide ? raw() : side(3), front, front]);
    }
    case 'domino': {
      const c = lerpPaint((i % 20) / 19).getStyle(), edge = painted(c, 0.32);
      const f = pips(i % 6 + 1, c);
      return mesh(boxGeo(DOMINO.x, DOMINO.y, DOMINO.z, 0.03), [f, f, edge, edge, edge, edge]);
    }
    case 'marble': return mesh(sphere(MARBLE), marbleMat(i % 7));
    case 'jelly': return mesh(jellyGeo(Math.round((item.r ?? 0.5) * 50) / 50), jellyMat(i % 5));
    case 'drum': return mesh(turned(0.45, 0.9, 0.05), painted(PAINTS[(i + 2) % 5]));
    case 'arch': return mesh(archGeo(), painted(PAINTS[(i + 1) % 5]));
    case 'wedge': return mesh(wedgeGeo(), painted(PAINTS[i % 5]));
    case 'meeple': return mesh(meepleGeo(), painted([TOMATO, YOLK, COBALT][i % 3]));
    case 'shard': return shard(item);
    case 'vase': return mesh(vaseGeo(), vaseMat(i % 3));
    case 'plate': return mesh(plateGeo(), plateMat([CREAM, PINK, MINT, YOLK][i % 4]));
    case 'pig': return pig();
    case 'pin': return mesh(pinGeo(), pinMat());
    case 'ball': return mesh(sphere(0.42, 48), ballMat(i % 3));
    case 'shot': return mesh(sphere(0.2, 32), metal('#4a4a58', 0.3));
    case 'bomb': return bomb();
    case 'coin': return mesh(coinGeo(), coinMats());
    case 'magnet': return magnet();
    case 'plank': { const c = PAINTS[(i + 3) % 5], w = raw(); return mesh(boxGeo(item.w, item.h, item.d, 0.03), [w, w, painted(c), painted(c), w, w]); }
    case 'balloon': { const c = PAINTS[i % 5]; const string = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.6, 0], [0.05, -0.95, 0], [-0.04, -1.3, 0.03], [0.02, -1.6, 0]].map(p => new THREE.Vector3(...p))), 20, 0.01, 5), painted(CREAM)); return group(mesh(balloonGeo(), balloonMat(c)), string); }
    case 'roly': return group(mesh(rolyGeo(), rolyMat(i % 3)), birdFace(0.4, 0.64));
  }
}

// ---- fixed toys ----
export function stairs(S) {
  const bars = [], g = new THREE.Group(), n = S.count - 1;
  const len = Math.hypot(n * S.dx, n * S.dy) + 0.9, a = Math.atan2(-S.dy, S.dx);
  for (let i = 0; i < S.count; i++) {
    const color = lerpPaint(1 - i / n).getStyle();
    const mat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, emissive: color, emissiveIntensity: 0 });
    const b = mesh(boxGeo(0.56, 0.09, 0.86 + i * 0.07, 0.04), mat, S.x + i * S.dx, S.y - i * S.dy, S.z);
    b.rotation.z = S.tilt;
    for (const s of [-1, 1]) b.add(mesh(sphere(0.04, 14), metal('#e9c46a', 0.3), 0, 0.05, s * (0.34 + i * 0.03)));
    bars.push(b); g.add(b);
  }
  for (const s of [-1, 1]) {
    const rail = mesh(boxGeo(len, 0.2, 0.09, 0.03), raw(), S.x + n * S.dx / 2, S.y - n * S.dy / 2 - 0.24, S.z + s * 0.3);
    rail.rotation.z = a; g.add(rail);
    for (const k of [0.3, 3.4]) { const h = S.y - k * S.dy - 0.3; g.add(mesh(new THREE.CylinderGeometry(0.075, 0.09, h, 20), painted(CREAM), S.x + k * S.dx, h / 2, S.z + s * 0.3)); }
  }
  for (const k of [0.3, 3.4]) g.add(mesh(boxGeo(0.4, 0.14, 1.1, 0.05), painted(COBALT), S.x + k * S.dx, 0.07, S.z));
  return { g, bars };
}
const glass = once(() => new THREE.MeshPhysicalMaterial({ color: '#d8f3ee', roughness: 0.05, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 }));
export function trayAndTube(T, P, curve) {
  const g = new THREE.Group(), wood = painted(YOLK);
  g.add(mesh(boxGeo(T.hx * 2 + 0.1, 0.08, T.hz * 2 + 0.1, 0.03), painted(CREAM), T.x, 0.04, T.z));
  g.add(mesh(boxGeo(0.09, T.wall, T.hz * 2 + 0.1, 0.035), wood, T.x - T.hx, T.wall / 2, T.z), mesh(boxGeo(0.09, T.wall, T.hz * 2 + 0.1, 0.035), wood, T.x + T.hx, T.wall / 2, T.z));
  for (const s of [-1, 1]) g.add(mesh(boxGeo(T.hx * 2 + 0.1, T.wall, 0.09, 0.035), wood, T.x, T.wall / 2, T.z + s * T.hz));
  g.add(mesh(boxGeo(0.05, T.guard - 0.2, T.hz * 2 - 0.1, 0.02), glass(), T.x + T.hx, T.guard / 2 + 0.1, T.z, false));
  g.add(mesh(new THREE.TubeGeometry(curve, 90, 0.26, 20), glass(), 0, 0, 0, false));
  const ringGeo = new THREE.TorusGeometry(0.275, 0.05, 12, 32);
  for (const t of [0.02, 0.2, 0.42, 0.66, 0.84, 0.99]) {
    const r = mesh(ringGeo, painted(t < 0.05 || t > 0.95 ? TOMATO : COBALT));
    curve.getPointAt(t, r.position);
    r.lookAt(r.position.clone().add(curve.getTangentAt(t)));
    g.add(r);
  }
  g.add(mesh(turned(0.42, 0.2, 0.05), painted(INK), P.x, 0.1, P.z));
  const capTex = paint(256, 256, (c, w) => {
    c.fillStyle = MINT; c.fillRect(0, 0, w, w); c.fillStyle = INK;
    c.beginPath(); c.moveTo(128, 52); c.lineTo(196, 126); c.lineTo(152, 126); c.lineTo(152, 200); c.lineTo(104, 200); c.lineTo(104, 126); c.lineTo(60, 126); c.fill();
  });
  const cap = group(mesh(turned(0.33, 0.26, 0.09), painted(MINT, 0.3)));
  cap.add(topDecal(0.24, capTex, 0.131));
  cap.position.set(P.x, 0.29, P.z);
  g.add(cap);
  return { g, cap };
}
function topDecal(r, map, y) {
  const m = mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshPhysicalMaterial({ map, roughness: 0.35, clearcoat: 0.6 }), 0, y, 0, false);
  m.rotation.x = -Math.PI / 2;
  return m;
}
export function cradle(C) {
  const g = new THREE.Group(), brass = metal('#e3b04b', 0.22);
  g.add(mesh(boxGeo(3.8, 0.2, 1.6, 0.07), painted(INK, 0.3), C.x, 0.1, C.z));
  for (const z of [-0.65, 0.65]) {
    for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, C.pivot - 0.15, 20), brass, C.x + s * 1.75, C.pivot / 2 + 0.08, C.z + z), mesh(sphere(0.085, 24), brass, C.x + s * 1.75, C.pivot, C.z + z));
    const bar = mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.5, 20), brass, C.x, C.pivot, C.z + z);
    bar.rotation.z = Math.PI / 2; g.add(bar);
  }
  const chrome = metal('#eef0f4', 0.07), balls = [], strings = [];
  const thread = new THREE.CylinderGeometry(0.011, 0.011, 1, 6), threadMat = new THREE.MeshStandardMaterial({ color: CREAM });
  for (let i = 0; i < 5; i++) {
    const b = mesh(sphere(C.r - 0.003, 56), i === 2 ? metal('#e3b04b', 0.12) : chrome);
    balls.push(b); g.add(b);
    for (const z of [-0.65, 0.65]) { const s = mesh(thread, threadMat); strings.push({ s, i, z }); g.add(s); }
  }
  const top = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const update = (states, pos) => {
    states.forEach((b, i) => pos(i, b.a, balls[i].position));
    for (const { s, i, z } of strings) {
      top.set(C.x + (i - 2) * C.r * 2, C.pivot, C.z + z);
      d.copy(top).sub(balls[i].position);
      s.scale.y = d.length(); s.position.copy(balls[i].position).addScaledVector(d, 0.5);
      s.quaternion.setFromUnitVectors(up, d.normalize());
    }
  };
  return { g, update };
}
export function turntable(D) {
  const top = paint(1024, 1024, (g, w) => {
    const c = w / 2;
    g.fillStyle = CREAM; g.fillRect(0, 0, w, w);
    g.fillStyle = COBALT;
    for (let arm = 0; arm < 6; arm++) { // six swirling petals that seem to breathe as it turns
      g.beginPath();
      for (let r = 0; r <= c; r += 6) { const a = arm * Math.PI / 3 + (r / c) ** 0.8 * 2.6; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
      for (let r = c; r >= 0; r -= 6) { const a = arm * Math.PI / 3 + 0.52 + (r / c) ** 0.8 * 2.6; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
      g.fill();
    }
    g.lineWidth = 46; g.strokeStyle = TOMATO; g.beginPath(); g.arc(c, c, c - 42, 0, 7); g.stroke();
    g.fillStyle = YOLK; g.beginPath(); g.arc(c, c, 120, 0, 7); g.fill();
  });
  const spin = group(mesh(turned(D.r, D.h, 0.06), painted(TOMATO)), topDecal(D.r - 0.05, top, D.h / 2 + 0.002), mesh(turned(0.17, 0.12, 0.05), painted(INK), 0, D.h / 2 + 0.05, 0));
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; spin.add(mesh(sphere(0.055, 16), metal('#e3b04b', 0.25), Math.cos(a) * D.r, 0, Math.sin(a) * D.r)); }
  spin.position.set(D.x, 0.16 + D.h / 2, D.z);
  return { g: group(spin, mesh(turned(1.0, 0.16, 0.04), painted(INK), D.x, 0.08, D.z)), spin };
}
export function wobbler(T) {
  const g = new THREE.Group(), rings = [];
  g.add(mesh(turned(0.8, 0.16, 0.06), painted(INK), T.x, 0.08, T.z));
  const colors = [COBALT, CREAM, TOMATO, MINT, CREAM, YOLK, PINK, COBALT];
  colors.forEach((c, i) => {
    const m = mesh(turned(0.62 - i * 0.036, 0.262, 0.125), painted(c));
    rings.push({ m, t: (i + 0.45) * 0.105 }); g.add(m);
  });
  const head = group(mesh(sphere(0.44, 48), painted(TOMATO, 0.3)), birdFace(0.44, 0.02));
  for (const [a, s] of [[-0.5, 0.8], [0, 1.1], [0.5, 0.8]]) { const f = mesh(sphere(0.1, 20), painted(YOLK), Math.sin(a) * 0.45, Math.cos(a) * 0.47, -0.04); f.scale.set(0.6, 1.7 * s, 0.45); f.rotation.z = -a; head.add(f); }
  g.add(head);
  return { g, rings, head };
}
export function bigButton(B) {
  const top = paint(512, 512, (g, w) => {
    g.fillStyle = TOMATO; g.fillRect(0, 0, w, w);
    g.translate(w / 2, w / 2); g.lineJoin = 'round'; g.strokeStyle = CREAM;
    for (const [r, lw] of [[205, 17], [140, 20]]) { g.lineWidth = lw; g.beginPath(); for (let i = 0; i <= 36; i++) { const a = i * Math.PI / 18, k = r + (i % 2 ? 13 : -13); g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath(); g.stroke(); }
    g.fillStyle = CREAM; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill();
  });
  const cap = group(mesh(turned(B.r, 0.34, 0.13), painted(TOMATO, 0.25)), topDecal(B.r - 0.12, top, 0.172));
  cap.position.set(B.x, 0.42, B.z);
  return { g: group(cap, mesh(turned(B.r + 0.14, 0.3, 0.07), painted(INK, 0.3), B.x, 0.15, B.z)), cap };
}
export function lamp(L) {
  const g = new THREE.Group(), mint = painted(MINT, 0.35);
  g.add(mesh(turned(0.75, 0.24, 0.08), mint, 0, 0.12, 0));
  const neck = new THREE.CatmullRomCurve3([[0, 0.2, 0], [0, 2.4, 0], [0, 4.1, 0], [-0.55, 4.95, 0.18], [-1.5, 5.1, 0.5], [-2.1, 4.7, 0.7]].map(p => new THREE.Vector3(...p)));
  g.add(mesh(new THREE.TubeGeometry(neck, 60, 0.085, 16), mint));
  const pts = [];
  for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI / 2; pts.push([Math.max(0.0001, Math.sin(a) * 1.15), Math.cos(a) * 0.85]); }
  const shade = mesh(lathe([...pts].reverse()), glows(new THREE.MeshStandardMaterial({ color: YOLK, roughness: 0.45, emissive: '#ff9a2e' }), 0.5)), inner = pts.map(([x, y]) => [Math.max(0.0001, x - 0.03), y - 0.035]);
  const inside = glows(new THREE.MeshStandardMaterial({ color: CREAM, emissive: '#ffcf87', roughness: 0.8 }), 1.6);
  const bulb = glows(new THREE.MeshStandardMaterial({ color: CREAM, emissive: '#fff0cf' }), 5);
  const head = group(shade, mesh(lathe(inner), inside, 0, 0, 0, false), mesh(sphere(0.3), bulb, 0, 0.2, 0, false), mesh(sphere(0.09, 20), painted(TOMATO), 0, 0.88, 0));
  head.position.set(-2.1, 3.85, 0.7); head.rotation.set(0.1, 0, -0.16);
  g.add(head);
  const cord = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), painted(CREAM), 0.55, -0.35, 0.3), pull = mesh(sphere(0.1, 20), painted(COBALT), 0.55, -0.85, 0.3);
  head.add(cord, pull);
  g.position.set(L.x, 0, L.z);
  return { g, head };
}

export function cannon(C) {
  const barrel = new THREE.Group(), iron = painted(INK, 0.25), brass = metal('#e3b04b', 0.25);
  const tube = mesh(lathe([[0.0001, -0.5], [0.2, -0.46], [0.34, -0.3], [0.36, -0.05], [0.28, 0.55], [0.27, 0.85], [0.34, 0.9], [0.34, 1.05], [0.21, 1.06], [0.2, 0.6], [0.0001, 0.6]]), iron);
  tube.rotation.x = -Math.PI / 2; // the muzzle points away from the viewer at rest
  barrel.add(tube, mesh(sphere(0.1, 20), brass, 0, 0, 0.56));
  for (const z of [-0.95, -0.3, 0.18]) barrel.add(mesh(new THREE.TorusGeometry(z < -0.9 ? 0.34 : z < 0 ? 0.325 : 0.365, 0.035, 10, 40), brass, 0, 0, z));
  barrel.position.y = C.y;
  const spin = group(barrel, mesh(boxGeo(0.62, 0.22, 1.1, 0.06), painted(TOMATO), 0, 0.36, 0.1));
  for (const s of [-1, 1]) {
    spin.add(mesh(boxGeo(0.12, 0.5, 0.62, 0.05), painted(TOMATO), s * 0.38, 0.5, 0));
    const w = mesh(turned(0.36, 0.14, 0.04), painted(YOLK), s * 0.54, 0.36, 0.05); w.rotation.z = Math.PI / 2; spin.add(w);
    const hub = mesh(turned(0.12, 0.2, 0.04), painted(CREAM), s * 0.56, 0.36, 0.05); hub.rotation.z = Math.PI / 2; spin.add(hub);
  }
  spin.position.set(C.x, 0, C.z);
  return { g: group(spin), spin, barrel };
}
export function trampoline(T) {
  const top = paint(512, 512, (g, w) => { g.fillStyle = COBALT; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); for (const [r, c] of [[205, PINK], [165, COBALT], [125, CREAM], [85, TOMATO], [40, YOLK]]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); } });
  const bed = mesh(new THREE.CircleGeometry(T.r - 0.1, 64, 0, Math.PI * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: top, roughness: 0.6 }), T.x, T.h - 0.02, T.z, false);
  // Rings of triangles, so the bed can sag in the middle rather than hinge
  const rings = 8, seg = 48, pos = [0, 0, 0], uv = [0.5, 0.5], idx = [];
  for (let k = 1; k <= rings; k++) for (let i = 0; i < seg; i++) { const a = i / seg * 2 * Math.PI, r = k / rings; pos.push(Math.cos(a) * r * (T.r - 0.08), 0, Math.sin(a) * r * (T.r - 0.08)); uv.push(0.5 + Math.cos(a) * r / 2, 0.5 - Math.sin(a) * r / 2); const n = (i + 1) % seg, b = 1 + (k - 1) * seg, c = b - seg; if (k === 1) idx.push(0, b + n, b + i); else idx.push(c + i, c + n, b + i, c + n, b + n, b + i); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  bed.geometry = geo;
  const rim = mesh(new THREE.TorusGeometry(T.r, 0.1, 16, 72).rotateX(Math.PI / 2), painted(YOLK, 0.3), T.x, T.h - 0.03, T.z), g = group(bed, rim);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.add(mesh(new THREE.CylinderGeometry(0.055, 0.07, T.h, 16), painted(INK), T.x + Math.cos(a) * T.r, T.h / 2, T.z + Math.sin(a) * T.r)); }
  const p = geo.attributes.position, base = pos.filter((_, i) => i % 3 === 0).map((x, i) => 1 - Math.min(1, (x * x + pos[i * 3 + 2] ** 2) / (T.r - 0.08) ** 2));
  return { g, sag: y => { for (let i = 0; i < p.count; i++) p.setY(i, y * base[i]); p.needsUpdate = true; } };
}

// ---- landscape tiles ----
const tileTex = once(id => paint(256, 256, (g, w) => {
  const edges = TILES[id], c = w / 2, mid = [[c, -6], [w + 6, c], [c, w + 6], [-6, c]];
  g.fillStyle = '#7db35a'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 90; i++) { g.strokeStyle = rnd() > 0.5 ? '#6aa04b' : '#93c66d'; g.lineWidth = 3; const x = rnd(w), y = rnd(w); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-3, 3), y - rnd(6, 12)); g.stroke(); }
  g.lineCap = 'round';
  const strands = (kind, coats) => {
    const at = [0, 1, 2, 3].filter(i => edges[i] === kind);
    if (!at.length) return;
    for (const [color, lw, dash] of coats) {
      g.strokeStyle = g.fillStyle = color; g.lineWidth = lw; g.setLineDash(dash ?? []);
      if (at.length === 2) { g.beginPath(); g.moveTo(...mid[at[0]]); g.quadraticCurveTo(c, c, ...mid[at[1]]); g.stroke(); }
      else {
        for (const i of at) { g.beginPath(); g.moveTo(...mid[i]); g.lineTo(c, c); g.stroke(); }
        if (kind === 'w' && !dash) { g.beginPath(); g.ellipse(c, c, lw * 0.9 + 6, lw * 0.75 + 4, 0, 0, 7); g.fill(); }
      }
    }
    g.setLineDash([]);
  };
  strands('w', [['#e8d9a4', 66], ['#3f86cf', 52], ['#8cc3ee', 4, [16, 26]]]);
  strands('t', [['#8a5a35', 40], ['#efd9ad', 30], ['#c79a63', 4, [12, 14]]]);
  const tree = (x, y, s = 1) => { g.fillStyle = '#4b3524'; g.fillRect(x - 3, y, 6, 14 * s); g.fillStyle = '#2d6b45'; g.beginPath(); g.moveTo(x - 17 * s, y + 5); g.lineTo(x, y - 34 * s); g.lineTo(x + 17 * s, y + 5); g.fill(); g.fillStyle = '#3f8759'; g.beginPath(); g.moveTo(x - 12 * s, y - 9); g.lineTo(x, y - 34 * s); g.lineTo(x + 3, y - 9); g.fill(); };
  const house = (x, y) => { g.fillStyle = CREAM; g.fillRect(x - 17, y - 10, 34, 24); g.fillStyle = TOMATO; g.beginPath(); g.moveTo(x - 24, y - 8); g.lineTo(x, y - 32); g.lineTo(x + 24, y - 8); g.fill(); g.fillStyle = INK; g.fillRect(x - 5, y - 1, 10, 15); };
  const spots = [[48, 56], [208, 60], [206, 210], [50, 212]];
  spots.forEach(([x, y], i) => { if ((i + id) % 4 === 0) house(x, y); else if ((i + id) % 4 !== 2) { tree(x, y); tree(x + 22, y + 14, 0.8); } });
  if (id === 7) { house(c, c); tree(c - 46, c + 6); tree(c + 46, c + 10, 1.1); }
}));
export const tileMats = once(id => { const side = raw(); return [side, side, new THREE.MeshStandardMaterial({ map: tileTex(id), roughness: 0.6 }), side, side, side]; });
export const tileMesh = id => mesh(boxGeo(0.79, MAT.tile, 0.79, 0.025), tileMats(id));
export function tileMat(M, S) {
  const W = M.cols * M.cell + 0.14, H = M.rows * M.cell + 0.14, k = 256;
  const tex = paint(W * k, H * k, (g, w, h) => {
    g.fillStyle = '#6b2f4f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) { g.strokeStyle = `rgba(${rnd() > 0.5 ? '255,220,235' : '20,0,20'},.09)`; g.lineWidth = 1; const x = rnd(w), y = rnd(h), a = rnd(6.3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); g.stroke(); }
    g.strokeStyle = PINK; g.lineWidth = 5; g.setLineDash([15, 11]); g.lineCap = 'round';
    for (let r = 0; r < M.rows; r++) for (let c = 0; c < M.cols; c++) { const p = 0.13 * k, s = M.cell * k; g.beginPath(); g.roundRect(0.07 * k + c * s + p / 2, 0.07 * k + r * s + p / 2, s - p, s - p, 20); g.stroke(); }
  });
  const felt = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), edge = new THREE.MeshStandardMaterial({ color: '#57243f', roughness: 1 });
  const g = group(mesh(boxGeo(W, M.thick, H, 0.02), [edge, edge, felt, edge, edge, edge], M.x + (M.cols - 1) * M.cell / 2, M.thick / 2, M.z + (M.rows - 1) * M.cell / 2));
  for (let i = 0; i < 5; i++) { const t = mesh(boxGeo(0.79, MAT.tile, 0.79, 0.025), raw(), S.x + rnd(-0.03, 0.03), 0.055 + i * 0.105, S.z); t.rotation.y = rnd(-0.09, 0.09); g.add(t); }
  const next = tileMesh(0);
  next.position.set(S.x, 0.055 + 5 * 0.105, S.z);
  g.add(next);
  return { g, next };
}

// Soft boxes around the desk, for the reflections in glass, chrome and lacquer
export function studio(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#5f6d66');
  const card = (w, h, x, y, z, color, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  card(5, 7, -9, 6, 5, '#fff1da', 9); card(0.35, 7.2, -8.8, 5.9, 4.9, '#40524a', 1); card(5.2, 0.35, -8.8, 5.9, 4.9, '#40524a', 1);
  card(9, 3, 7, 9, 3, '#dfeaff', 3); card(30, 14, 0, -8, 0, '#d99a86', 0.8); card(30, 12, 0, 4, -14, '#3c5a55', 1);
  const p = new THREE.PMREMGenerator(renderer), env = p.fromScene(s, 0.02).texture;
  p.dispose();
  return env;
}
