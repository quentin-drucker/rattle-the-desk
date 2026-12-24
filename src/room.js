// Wallpapers, desktops and lamps: everything about the room that is not a toy.
import * as THREE from 'three';
import { paint, grain, mesh, group, rnd, turned, sphere, painted, metal, glows, CREAM, INK, TOMATO, YOLK, COBALT, PINK, MINT } from './looks.js';
import { DESK, LAVA, WALL_Z } from './sim.js';

const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const S = 1024;
const speckle = g => { for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},.035)`; g.fillRect(rnd(S), rnd(S), rnd(1, 4), rnd(1, 4)); } };
// Draw a shape nine times so it carries across the seams of the repeat.
const tiled = (g, x, y, draw) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.save(); g.translate(x + dx, y + dy); draw(g); g.restore(); } };
const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

const PATTERNS = {
  fronds(g, c) {
    const frond = s => q => {
      q.scale(s, s); q.beginPath(); q.moveTo(0, 130);
      for (let k = 0; k < 5; k++) { const y = 100 - k * 48, r = 62 - k * 9; q.quadraticCurveTo(r * 1.5, y - 4, r, y - 46); q.quadraticCurveTo(r * 0.5, y - 30, 13, y - 40); }
      q.quadraticCurveTo(0, -190, -13, -130);
      for (let k = 4; k >= 0; k--) { const y = 100 - k * 48, r = 62 - k * 9; q.quadraticCurveTo(-r * 0.5, y - 30, -r, y - 46); q.quadraticCurveTo(-r * 1.5, y - 4, -10, y); }
      q.fill();
    };
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = 256 + i * 512 + j * 256, y = 256 + j * 512;
      tiled(g, x, y, q => { q.fillStyle = c.deep; q.beginPath(); q.arc(0, 30, 205, Math.PI, 0); q.lineTo(205, 215); q.quadraticCurveTo(0, 235, -205, 215); q.fill(); });
      tiled(g, x, y + 35, q => { q.fillStyle = c.light; frond(1.08)(q); });
      tiled(g, x + 256, y - 160, q => { q.fillStyle = (i + j) % 2 ? c.pop : c.pale; q.beginPath(); q.ellipse(0, 0, 21, 27, 0.4, 0, 7); q.fill(); });
    }
  },
  scallops(g, c) {
    for (let j = 16; j >= -1; j--) for (let i = -1; i < 9; i++) { // bottom row first, each one lapping over the next
      const x = i * 128 + (j & 1) * 64, y = S - j * 64;
      [[78, c.deep], [64, c.light], [46, c.base], [28, c.pale], [12, c.deep]].forEach(([r, col]) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
    }
  },
  gingham(g, c) {
    g.fillStyle = mix(c.base, '#ffffff', 0.62); g.fillRect(0, 0, S, S);
    g.globalAlpha = 0.5; g.fillStyle = c.base;
    for (let i = 0; i < 8; i++) { g.fillRect(i * 128, 0, 64, S); g.fillRect(0, i * 128, S, 64); }
    g.globalAlpha = 0.16; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
    for (let i = -S; i < S; i += 7) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); }
    g.globalAlpha = 1;
  },
  clouds(g, c) {
    for (const [x, y, s, col] of [[200, 180, 1.2, c.pale], [720, 330, 1.5, c.light], [330, 610, 1.4, c.light], [840, 800, 1.15, c.pale], [80, 900, 0.9, c.deep], [560, 80, 0.7, c.deep]])
      tiled(g, x, y, q => { q.scale(s, s); q.fillStyle = col; for (const [a, b, r] of [[-70, 10, 38], [-25, -18, 52], [35, -8, 46], [80, 16, 32]]) circle(q, a, b, r); q.beginPath(); q.roundRect(-108, 8, 220, 42, 21); q.fill(); });
    for (const [x, y] of [[470, 420], [530, 455], [150, 420], [930, 590], [610, 930]]) tiled(g, x, y, q => { q.strokeStyle = c.pop; q.lineWidth = 9; q.lineCap = 'round'; q.beginPath(); q.arc(-15, 0, 15, Math.PI * 1.1, Math.PI * 1.95); q.moveTo(1, -3); q.arc(15, 0, 15, Math.PI * 1.05, Math.PI * 1.9); q.stroke(); });
  },
  stripes(g, c) {
    for (let i = 0; i < 4; i++) { const x = i * 256; g.fillStyle = c.light; g.fillRect(x, 0, 128, S); g.fillStyle = c.deep; g.fillRect(x + 128, 0, 14, S); g.fillRect(x - 14, 0, 14, S); g.fillStyle = c.pop; g.fillRect(x + 60, 0, 8, S);
      g.fillStyle = c.pale; for (let y = 64; y < S; y += 128) { g.save(); g.translate(x + 198, y); g.rotate(Math.PI / 4); g.fillRect(-13, -13, 26, 26); g.restore(); } }
  },
  'night sky'(g, c) {
    const star = (r, col) => q => { q.fillStyle = col; q.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r; q.lineTo(Math.cos(a) * k, Math.sin(a) * k); } q.fill(); };
    for (let i = 0; i < 26; i++) { const x = (i * 377) % S, y = (i * 613 + 90) % S, big = i % 4 === 0; tiled(g, x, y, big ? star(38, i % 8 ? '#f7d774' : c.pale) : q => { q.fillStyle = i % 3 ? c.pale : c.light; circle(q, 0, 0, 5 + i % 3 * 4); }); }
    for (const [x, y] of [[540, 300], [60, 800]]) tiled(g, x, y, q => { q.fillStyle = '#f7ecd9'; q.beginPath(); q.arc(0, 0, 72, 0.6, 5.4); q.quadraticCurveTo(-2, 0, 59, 41); q.fill(); });
  },
  zigzag(g, c) {
    const cols = [c.light, c.base, c.pale, c.base, c.deep, c.base, c.pop, c.base];
    g.lineWidth = 46; g.lineJoin = 'miter';
    for (let j = -3; j < 19; j++) { g.strokeStyle = cols[(j + 16) % 8]; g.beginPath(); for (let i = -1; i <= 9; i++) g.lineTo(i * 128, j * 64 + (i & 1 ? 62 : 0)); g.stroke(); }
  },
  cutouts(g, c) {
    const bits = [
      q => { q.beginPath(); q.arc(0, 0, 105, Math.PI, 0); q.lineTo(105, 105); q.lineTo(52, 105); q.lineTo(52, 0); q.arc(0, 0, 52, 0, Math.PI, true); q.lineTo(-52, 105); q.lineTo(-105, 105); q.fill(); },
      q => { q.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 2 * Math.PI, r = 78 + 26 * Math.sin(a * 5); q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.fill(); },
      q => { q.beginPath(); q.arc(0, 0, 100, 0, Math.PI); q.fill(); },
      q => { q.beginPath(); q.moveTo(-40, 110); q.bezierCurveTo(-150, 20, 50, 10, -30, -110); q.bezierCurveTo(110, -70, -20, 40, 90, 80); q.quadraticCurveTo(30, 60, -40, 110); q.fill(); },
    ];
    const cols = [c.light, c.pop, c.deep, c.pale];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) tiled(g, 128 + i * 256, 128 + j * 256, q => { const k = i * 7 + j * 5; q.fillStyle = cols[(i + j * 3) % 4]; q.rotate((k % 4) * Math.PI / 2 + 0.1); bits[(i + j) % 4](q); });
  },
};
const POPS = { '#1c5a49': '#d98a86', '#24407a': '#f0b84a', '#a8432f': '#f3c06a', '#d99a2b': '#b5432c', '#8a4a6b': '#f0b2a0', '#6fa3a0': '#e8846a', '#e0a7a0': '#c2503f', '#3b2b4f': '#e2607a' };
export function wallpaper(id, color, size = S) {
  const c = { base: color, deep: mix(color, '#06141a', 0.24), light: mix(color, '#ffffff', 0.13), pale: mix(color, '#ffffff', 0.3), pop: POPS[color] ?? PINK };
  const full = document.createElement('canvas');
  full.width = full.height = S;
  const g = full.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, S, S);
  PATTERNS[id](g, c);
  speckle(g);
  if (size === S) return full;
  const small = document.createElement('canvas');
  small.width = small.height = size;
  small.getContext('2d').drawImage(full, 0, 0, size, size);
  return small;
}
export function wall(id, color) {
  const t = new THREE.CanvasTexture(wallpaper(id, color));
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6.8, 3.4); t.anisotropy = 8;
  const floor = mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: mix(color, '#06141a', 0.4), roughness: 1 }), 0, -6, 10, false);
  floor.rotation.x = -Math.PI / 2;
  return group(mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }), 0, 5, WALL_Z, false), floor);
}

// ---- desktops ----
const lino = (base, tones) => (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { c.fillStyle = tones[i % tones.length]; c.globalAlpha = rnd(0.08, 0.34); c.beginPath(); c.ellipse(rnd(w), rnd(h), rnd(4, 34), rnd(0.8, 3.4), rnd(-0.12, 0.12), 0, 7); c.fill(); }
  c.globalAlpha = 1;
};
const boards = (tones, line) => (c, w, h) => {
  const n = 6, b = h / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
    const part = document.createElement('canvas'), x = k ? w * (0.32 + (i * 0.37) % 0.4) : 0;
    part.width = w; part.height = b;
    grain(part.getContext('2d'), w, b, tones[(i * 2 + k) % tones.length]);
    c.drawImage(part, x, i * b);
    c.fillStyle = line; c.fillRect(x, i * b, 3, b); c.fillRect(0, i * b, w, 3);
  }
};
export const DESKTOPS = {
  'salmon lino': ['#e39a8a', lino('#e39a8a', ['#d98877', '#eeb0a1', '#cf7c6d', '#f3c0b0', '#e8a292', '#c9705f']), 0.55],
  'blue lino': ['#8fb4c9', lino('#8fb4c9', ['#7da3ba', '#a9c8d8', '#6f97b0', '#bdd6e2', '#9abdd0']), 0.55],
  oak: ['#d9ae78', boards(['#dbb27e', '#d2a56c', '#e2bd8c', '#cc9d63'], 'rgba(90,50,20,.55)'), 0.6],
  walnut: ['#7a4c33', boards(['#7b4d34', '#6d422c', '#87583d', '#734630'], 'rgba(30,12,5,.7)'), 0.5],
  terrazzo: ['#ece4d8', (c, w, h) => {
    c.fillStyle = '#ece4d8'; c.fillRect(0, 0, w, h);
    const chips = ['#d9826b', '#3f7a6b', '#e2b04f', '#4a5a8c', '#c9bfb0', '#a89f94', '#e8b7ae'];
    for (let i = 0; i < 1500; i++) { const x = rnd(w), y = rnd(h), r = rnd() ** 2.5 * 26 + 4, n = 4 + Math.floor(rnd(3)), a0 = rnd(6); c.fillStyle = chips[Math.floor(rnd(7))]; c.beginPath(); for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.28 + rnd(0.6), q = r * rnd(0.6, 1.1); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
  }, 0.28],
  checkerboard: ['#e9d9bd', (c, w, h) => {
    const s = w / 16;
    for (let j = 0; j * s < h; j++) for (let i = 0; i < 16; i++) { c.fillStyle = (i + j) % 2 ? '#efe2c9' : '#3f7f74'; c.fillRect(i * s, j * s, s + 1, s + 1); }
    for (let i = 0; i < 2600; i++) { c.strokeStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},.05)`; c.lineWidth = rnd(1, 3); const x = rnd(w), y = rnd(h); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd(20, 90), y + rnd(-4, 4)); c.stroke(); }
  }, 0.4],
  'cutting mat': ['#2e7a63', (c, w, h) => {
    c.fillStyle = '#2e7a63'; c.fillRect(0, 0, w, h);
    const s = w / 36, m = s;
    for (let i = 0; m + i * s / 2 <= w - m + 1; i++) { c.strokeStyle = `rgba(214,240,205,${i % 10 === 0 ? 0.75 : i % 2 ? 0.13 : 0.32})`; c.lineWidth = i % 10 ? 2 : 4; const x = m + i * s / 2; c.beginPath(); c.moveTo(x, m); c.lineTo(x, h - m); c.stroke(); }
    for (let i = 0; m + i * s / 2 <= h - m + 1; i++) { c.strokeStyle = `rgba(214,240,205,${i % 10 === 0 ? 0.75 : i % 2 ? 0.13 : 0.32})`; c.lineWidth = i % 10 ? 2 : 4; const y = m + i * s / 2; c.beginPath(); c.moveTo(m, y); c.lineTo(w - m, y); c.stroke(); }
    c.strokeStyle = 'rgba(247,215,116,.6)'; c.lineWidth = 4; for (const x of [0.18, 0.62]) { c.beginPath(); c.moveTo(w * x, h - m); c.lineTo(w * x + h - 2 * m, m); c.stroke(); }
    c.fillStyle = 'rgba(224,245,214,.9)'; c.font = '600 26px "Familjen Grotesk Variable", sans-serif'; for (let i = 0; i <= 34; i += 5) c.fillText(i, m + i * s + 6, h - m + 26);
    for (let i = 0; i < 90; i++) { c.strokeStyle = 'rgba(10,50,40,.35)'; c.lineWidth = 1.5; const x = rnd(w), y = rnd(h); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd(-200, 200), y + rnd(-60, 60)); c.stroke(); }
  }, 0.75],
  felt: ['#5b3563', (c, w, h) => {
    c.fillStyle = '#5b3563'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 30000; i++) { c.strokeStyle = `rgba(${rnd() > 0.5 ? '255,210,250' : '20,0,30'},.09)`; c.lineWidth = 1.2; const x = rnd(w), y = rnd(h), a = rnd(6.3); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); c.stroke(); }
  }, 1],
};
const roundRect = (w, h, r) => {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};
export function desk(id) {
  const [base, draw, rough] = DESKTOPS[id], D = DESK, g = new THREE.Group(), dark = id === 'walnut' || id === 'felt';
  const map = paint(2048, 1090, draw, [1 / (D.x * 2), 1 / (D.z * 2)]);
  map.offset.set(0.5, 0.5);
  const shape = roundRect(D.x * 2, D.z * 2, 0.7);
  const layers = ['#e9cda1', '#b98a58', '#ecd2a8', '#a97b4c', '#e6c897', '#b98a58', '#e9cda1'].map(c => dark ? mix(c, '#4a2716', 0.6) : c), t = (D.thick - 0.05) / layers.length;
  const lay = (depth, y, mat) => { const m = mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 }), mat, 0, y, 0); m.rotation.x = -Math.PI / 2; g.add(m); };
  layers.forEach((c, i) => lay(t, -D.thick + i * t, new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })));
  const gloss = rough < 0.45 ? 0.6 : rough > 0.9 ? 0 : 0.12;
  lay(0.05, -0.05, [new THREE.MeshPhysicalMaterial({ map, roughness: rough, clearcoat: gloss, clearcoatRoughness: gloss > 0.5 ? 0.18 : 0.5 }), new THREE.MeshStandardMaterial({ color: mix(base, '#000000', 0.2) })]);
  return g;
}

// ---- lamps ----
export const LAVAS = [['#ff5a2e', '#5b1a4e'], ['#7dff9a', '#0c4a6b'], ['#ffd23d', '#a8233f'], ['#6ec8ff', '#3a1d8a']];
export function lavaLamp() {
  const metalPart = metal('#d9b06a', 0.24), P = LAVA;
  const cone = (r0, r1, h, y) => mesh(new THREE.CylinderGeometry(r1, r0, h, 48), metalPart, P.x, y, P.z);
  const radius = [[0.4, 0.72], [0.43, 0.95], [0.36, 1.6], [0.22, 2.42]];
  // Marches through a field of rising blobs inside the glass, so they merge and split like wax.
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, wax: { value: new THREE.Color() }, oil: { value: new THREE.Color() }, on: { value: 0.4 }, eye: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float time, on; uniform vec3 wax, oil, eye; varying vec3 p;
      float wall(float y){ return y < 0.95 ? mix(0.4, 0.43, (y - 0.72) / 0.23) : y < 1.6 ? mix(0.43, 0.36, (y - 0.95) / 0.65) : mix(0.36, 0.22, (y - 1.6) / 0.82); }
      float field(vec3 q){
        float f = 0.05 / (0.02 + max(0.0, q.y - 0.74) * 0.9) * 0.55;
        for (int i = 0; i < 6; i++) {
          float k = float(i), s = time * (0.1 + 0.023 * k) + k * 1.7;
          float h = 0.5 - 0.5 * cos(s + 0.5 * sin(s * 0.7));
          float r = mix(0.17, 0.1, h) * (0.8 + 0.3 * sin(k * 2.3));
          vec3 c = vec3(0.14 * sin(s * 1.3 + k * 2.0) * (1.0 - 0.5 * h), 0.82 + 1.42 * h, 0.12 * cos(s * 1.1 + k));
          vec3 d = q - c; d.y *= 0.8;
          f += r * r / (dot(d, d) + 0.002);
        }
        return f;
      }
      void main(){
        vec3 dir = normalize(p - eye), q = p; float t = 0.0, hit = 0.0;
        for (int i = 0; i < 30; i++) { q = p + dir * t; if (q.y < 0.72 || q.y > 2.42 || length(q.xz) > wall(q.y) + 0.012) break; if (field(q) > 1.25) { hit = 1.0; break; } t += 0.03; }
        float up = clamp((q.y - 0.72) / 1.7, 0.0, 1.0);
        vec3 col = oil * (0.55 + 0.9 * (1.0 - up)) + wax * 0.12;
        if (hit > 0.5) {
          vec2 e = vec2(0.012, 0.0);
          vec3 n = -normalize(vec3(field(q + e.xyy) - field(q - e.xyy), field(q + e.yxy) - field(q - e.yxy), field(q + e.yyx) - field(q - e.yyx)));
          col = wax * (0.5 + 0.55 * (1.0 - up) + 0.35 * max(0.0, -n.y) + 0.25 * max(0.0, dot(n, -dir)));
        }
        float edge = pow(1.0 - abs(dot(normalize(vec3(p.x, 0.1, p.z)), -dir)), 3.0);
        col = col * (0.55 + 0.75 * on) + vec3(1.0, 0.95, 0.9) * edge * 0.3;
        float shine = smoothstep(0.06, 0.0, abs(atan(p.x, p.z) + 0.75)) * 0.4; col += shine;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const jar = mesh(new THREE.LatheGeometry(radius.map(p => new THREE.Vector2(...p)), 48), mat, P.x, 0, P.z);
  const g = group(cone(0.72, 0.4, 0.72, 0.36), jar, cone(0.23, 0.12, 0.34, 2.59));
  let k = 0;
  const lamp = { g, get color() { return LAVAS[k][0]; }, next() { k = (k + 1) % LAVAS.length; lamp.set(); }, set() { mat.uniforms.wax.value.set(LAVAS[k][0]); mat.uniforms.oil.value.set(LAVAS[k][1]); }, update(t, on, camera) { mat.uniforms.time.value = t; mat.uniforms.on.value = on; mat.uniforms.eye.value.copy(camera.position).sub(jar.position); } };
  lamp.set();
  return lamp;
}
const haloTex = () => paint(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
export function stringLights() {
  const g = new THREE.Group(), hooks = [-11.5, -5.8, 0, 5.8, 11.5], pts = [], n = 9;
  for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) { const u = i / n; pts.push(new THREE.Vector3(hooks[s] + (hooks[s + 1] - hooks[s]) * u, 4.75 - 4 * 0.85 * u * (1 - u), WALL_Z + 0.22)); }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.018, 6), painted(INK), 0, 0, 0, false));
  const cols = [YOLK, TOMATO, MINT, PINK, COBALT], bulb = new THREE.SphereGeometry(0.1, 16, 12).scale(1, 1.35, 1);
  const mats = cols.map(c => glows(new THREE.MeshPhysicalMaterial({ color: c, emissive: c, roughness: 0.2, clearcoat: 1 }), 2.4));
  const pos = [], col = [];
  pts.forEach((p, i) => { if (i % 9 === 0) return; g.add(mesh(bulb, mats[i % 5], p.x, p.y - 0.15, p.z, false)); pos.push(p.x, p.y - 0.15, p.z + 0.12); col.push(...new THREE.Color(cols[i % 5]).toArray()); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const halo = new THREE.Points(geo, new THREE.PointsMaterial({ map: haloTex(), size: 1.7, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  g.add(halo);
  return { g, update: (night, t, party) => { halo.material.opacity = night * (party ? 0.5 + 0.2 * Math.sin(t * 7) : 0.6); } };
}
export function discoBall() {
  const geo = new THREE.SphereGeometry(0.72, 26, 18).toNonIndexed();
  geo.computeVertexNormals(); // one flat mirror per facet
  const ball = mesh(geo, metal('#f4f1ff', 0.08), 0.8, 4.35, -2.9);
  ball.material.flatShading = true; ball.material.envMapIntensity = 3;
  return { g: group(ball, mesh(new THREE.CylinderGeometry(0.02, 0.02, 4), painted(INK), 0.8, 7, -2.9), mesh(turned(0.16, 0.14, 0.04), painted(YOLK), 0.8, 5.1, -2.9)), ball };
}
export const discoSpots = () => paint(1024, 1024, (g, w) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
  const cols = ['#ff4d8d', '#ffd23d', '#38e0c8', '#7a6bff', '#ff8a3d', '#ffffff'];
  for (let ring = 1; ring < 9; ring++) for (let i = 0; i < ring * 5; i++) { const a = i / (ring * 5) * 6.283 + ring, r = ring * 58; g.save(); g.translate(512 + Math.cos(a) * r, 512 + Math.sin(a) * r); g.rotate(a); g.fillStyle = cols[(i + ring) % 6]; g.fillRect(-13, -13, 26, 26); g.restore(); }
});
