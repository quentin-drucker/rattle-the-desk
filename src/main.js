import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource-variable/familjen-grotesk';
import './style.css';
import * as THREE from 'three';
import { createSim, STEP, DESK, STAIRS, TRAY, PUMP, TUBE, CRADLE, DISC, TOTEM, BUTTON, LAMP, LAVA, CANNON, TRAMPOLINE, GRAVITIES, MAT, STACK, cellPos } from './sim.js';
import { table, randomId, WALLPAPERS, WALL_COLORS, TOPS, PAINT_SETS, MOODS, BLOCK, PLANK } from './tables.js';
import * as looks from './looks.js';
import * as room from './room.js';
import { createPanel } from './panel.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (...a) => new THREE.Vector3(...a);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = THREE.MathUtils.clamp;

// Each mood: sun color, strength and place, sky above and below, reflections, how much things glow, desk lamp.
const LIGHT = {
  afternoon: { sun: '#ffe3bd', shine: 3.3, at: [-9, 14, 10], sky: '#e9f0ff', ground: '#d99582', fill: 1.1, env: 0.62, night: 0, lamp: 0 },
  sunset: { sun: '#ffa262', shine: 3.4, at: [-14, 9, 7], sky: '#ffb9a6', ground: '#8f6a9a', fill: 0.95, env: 0.38, night: 0.25, lamp: 0.3 },
  night: { sun: '#8fb0ff', shine: 0, at: [-9, 14, 10], sky: '#5b7fd6', ground: '#2a2350', fill: 0.55, env: 0.12, night: 1, lamp: 1 },
  party: { sun: '#9a7bff', shine: 0, at: [-9, 14, 10], sky: '#8a5fe0', ground: '#4a1f5c', fill: 0.6, env: 0.12, night: 1, lamp: 0.4 },
};
const RULES = { gravity: Object.keys(GRAVITIES), fragile: ['off', 'china', 'all'], bouncy: [false, true], slow: [false, true], shake: [true, false] };
// Saved choices come from outside, so keep only values that exist.
function recall() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('rattle-the-desk')) ?? {}; } catch {}
  const ok = (list, v, or) => list.includes(v) ? v : or, plan = table(typeof s.id === 'string' ? s.id : undefined), d = plan.look, l = s.look ?? {};
  return {
    id: plan.id,
    look: { wall: ok(WALLPAPERS, l.wall, d.wall), color: ok(WALL_COLORS, l.color, d.color), top: ok(TOPS, l.top, d.top), paint: ok(PAINT_SETS, l.paint, d.paint), mood: ok(MOODS, l.mood, d.mood), lamps: Object.fromEntries(Object.keys(d.lamps).map(k => [k, ok([true, false], l.lamps?.[k], d.lamps[k])])) },
    rules: { gravity: 'earth', fragile: 'china', bouncy: false, slow: false, shake: !calm, ...Object.fromEntries(Object.keys(RULES).filter(k => RULES[k].includes(s.rules?.[k])).map(k => [k, s.rules[k]])) },
  };
}

start().catch(e => { console.error(e); $('wait').textContent = 'This desk needs WebGL and WebAssembly. Try a current browser.'; });

async function start() {
  // Letters are painted onto the blocks, so the typeface has to arrive first.
  await Promise.all([document.fonts.load('40px "Bagel Fat One"', 'RATTLEDESKthe!?&*'), document.fonts.load('600 17px "Familjen Grotesk Variable"')]).catch(() => {});

  // ---- scene ----
  const canvas = $('desk');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.environment = looks.studio(renderer);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 90);

  const sun = new THREE.DirectionalLight('#ffe3bd', 3.3);
  sun.position.set(-9, 14, 10);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -11, near: 1, far: 45 });
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3.5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.intensity = 0.8;
  const sky = new THREE.HemisphereLight('#e9f0ff', '#d99582', 1.1);
  const bulb = new THREE.SpotLight('#ffc987', 0, 0, 1.15, 0.7, 1.4);
  // Cast from above the shade, not from the bulb: a true grazing angle would bury half the desk in shadow.
  bulb.position.set(LAMP.x - 3.6, 9.5, LAMP.z + 2.6);
  bulb.target.position.set(-0.6, 0, 0.8);
  const halo = new THREE.PointLight('#ffb765', 0, 9, 1.6);
  halo.position.set(LAMP.x - 2.1, 3.5, LAMP.z + 0.9);
  bulb.castShadow = true; bulb.shadow.mapSize.set(2048, 2048); bulb.shadow.radius = 3; bulb.shadow.bias = -0.0008; bulb.shadow.normalBias = 0.05; bulb.shadow.camera.near = 2;
  const lavaGlow = new THREE.PointLight('#ff5a2e', 0, 9, 1.5), strung = [-5.5, 5.5].map(x => { const l = new THREE.PointLight('#ffd9a0', 0, 13, 1.3); l.position.set(x, 3.7, -3.6); return l; });
  lavaGlow.position.set(LAVA.x, 1.7, LAVA.z + 0.7);
  const flash = new THREE.PointLight('#ffd27a', 0, 14, 1.2);
  const disco = new THREE.SpotLight('#ffffff', 0, 0, 0.86, 0.3, 0);
  disco.position.set(0.8, 10.5, 0.5); disco.target.position.set(0.8, 0, 0.49); disco.map = room.discoSpots();
  // Never switched off, only dimmed: changing the number of lights would recompile every material.
  const lights3 = [sun, sky, bulb, halo, lavaGlow, ...strung, flash, disco];
  for (const l of lights3) l.layers.enable(1); // layer 1 is where toy portraits are taken
  scene.add(...lights3, bulb.target, disco.target);

  // An unseen window and a plant outside the frame: only their shadows reach the desk.
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  const pane = new THREE.Group();
  const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), unseen); m.position.set(x, y, 0); m.castShadow = true; pane.add(m); };
  bar(0.26, 20, -4.6, 0); bar(0.26, 20, 4.9, 0); bar(30, 0.26, 0, 4.1); bar(30, 0.26, 0, -5.2);
  const leaf = new THREE.CircleGeometry(1, 14); leaf.scale(0.3, 0.95, 1); leaf.translate(0, 0.95, 0);
  const sprigs = [];
  for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(leaf, unseen); m.castShadow = true; m.position.set(7.4 + Math.sin(i * 2.4) * 0.5 + i * 0.09, -6 + i * 0.45, 0.2); m.rotation.z = (i % 2 ? 1 : -1) * 1.05; m.userData.z = m.rotation.z; sprigs.push(m); pane.add(m); }
  pane.position.copy(sun.position).multiplyScalar(0.72); pane.lookAt(0, 0, 0);
  scene.add(pane);

  const landing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: looks.CREAM, transparent: true, opacity: 0.85, depthWrite: false }));
  landing.visible = false;
  scene.add(landing);

  // ---- paper scraps for the big moments ----
  const SCRAPS = 140, scraps = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.17), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), SCRAPS);
  scraps.frustumCulled = false;
  const bits = Array.from({ length: SCRAPS }, () => ({ life: 0, p: V(), v: V(), r: V() }));
  scene.add(scraps);
  let nextBit = 0;
  const burst = (x, y, z, n, k = 1) => { for (let i = 0; i < n; i++) { const b = bits[nextBit++ % SCRAPS], a = Math.random() * 6.28; b.life = 1; b.p.set(x, y, z); b.v.set(Math.cos(a) * 3 * k * Math.random(), (3 + Math.random() * 4) * k, Math.sin(a) * 3 * k * Math.random()); b.r.set(Math.random() * 6, Math.random() * 6, 0); } };

  // ---- bangs: a cut-paper star, then round puffs of smoke ----
  const starShape = (n, r, q) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, k = i % 2 ? q : r * (1 + 0.16 * Math.sin(i * 2.7)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } return new THREE.ShapeGeometry(s); };
  const stars = Array.from({ length: 5 }, () => { const g = new THREE.Group(); [['#e2452c', 1.9, 1.05], ['#f7b71d', 1.35, 0.75], [looks.CREAM, 0.8, 0.42]].forEach(([c, a, b], i) => { const m = new THREE.Mesh(starShape(11 - i, a, b), new THREE.MeshBasicMaterial({ color: c, depthTest: false })); m.renderOrder = 5 + i; g.add(m); }); g.visible = false; g.userData.t = 1; scene.add(g); return g; });
  const PUFFS = 70, puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshStandardMaterial({ color: '#f1e6d6', roughness: 1 }), PUFFS);
  puffs.frustumCulled = false;
  const smoke = Array.from({ length: PUFFS }, () => ({ t: 1, r: 0, p: V(), v: V() }));
  scene.add(puffs);
  let nextStar = 0, nextPuff = 0, freeze = 0;
  const puff = (at, n, k, dir) => { for (let i = 0; i < n; i++) { const b = smoke[nextPuff++ % PUFFS]; b.t = -Math.random() * 0.12; b.r = (0.16 + Math.random() * 0.3) * k; b.p.copy(at); b.v.set(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(5 * k); if (dir) b.v.addScaledVector(dir, 5 * Math.random()); } };
  // Dots along the path a cannonball would take
  const path = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: looks.CREAM }), 16);
  path.frustumCulled = false; path.visible = false;
  scene.add(path);

  // ---- simulation events become sound, light and motion ----
  let prev = performance.now(), debt = 0;
  const views = new Map(), saved = recall(), state = { ...saved, name: '' };
  let sim, plan, stage, wall, top, clean, busy = true, stairs, tray, cradle, disc, wob, button, lamp, lava, strings, mirror, mat, gun, tramp;
  let trauma = 0, quietUntil = Infinity;
  const ring = Array(STAIRS.count).fill(0), hopY = MAT.thick + MAT.tile / 2, tiles = new Map(), flying = [];
  const verdict = (cell, d) => {
    const { x, z } = cellPos(cell.i);
    if (d.touching && d.matched === d.touching) { sound.play('match', { x }); burst(x, 0.3, z, 8 + d.touching * 6, 0.65); }
  };
  const on = {
    hit: ({ item, speed }) => { if (performance.now() > quietUntil) sound.play(item.kind, { speed, x: item.p.x }); },
    land: ({ item, i, n }) => sound.play('land', { i, n, x: item.p.x }),
    chime: ({ i, speed }) => { sound.play('chime', { i, speed, x: STAIRS.x + i * STAIRS.dx }); ring[i] = 1; },
    clack: d => sound.play('clack', { ...d, x: CRADLE.x }),
    sproing: d => sound.play('sproing', { ...d, x: TRAMPOLINE.x }),
    fuse: ({ item }) => { if (item.fuse > 0.5) sound.play('fuse', { n: item.fuse / (state.rules.slow ? 0.3 : 1), x: item.p.x }); },
    fire: ({ at }) => { sound.play('fire', { x: at.x }); puff(at, 7, 0.55, sim.muzzle()); trauma = Math.max(trauma, 0.4); },
    break: ({ item, at, force }) => {
      if (item.kind === 'bomb') return;
      const kind = ['vase', 'plate', 'pig'].includes(item.kind) ? 'crash' : item.kind === 'balloon' ? 'bang' : item.kind === 'jelly' ? 'pop' : 'crack';
      sound.play(kind, { speed: force, x: at.x });
      burst(at.x, at.y, at.z, item.kind === 'balloon' ? 14 : 5, 0.6);
      if (kind !== 'pop' && kind !== 'bang') { puff(at, 2, 0.4); trauma = Math.max(trauma, 0.3); }
    },
    blast: ({ at }) => {
      sound.play('blast', { x: at.x });
      const s = stars[nextStar++ % stars.length]; s.position.copy(at); s.userData.t = 0; s.userData.spin = Math.random() * 6;
      flash.position.copy(at); flash.position.y += 0.6; flash.intensity = 160;
      puff(at, 14, 1.1); burst(at.x, at.y, at.z, 26, 1.5);
      trauma = 1; if (!calm) freeze = 0.07;
      navigator.vibrate?.(80);
    },
    tick: d => sound.play('tick', { ...d, x: DISC.x }),
    boing: d => sound.play('boing', { ...d, x: TOTEM.x }),
    pop: ({ item }) => sound.play('pop', { x: item.p.x }),
    remove: ({ item }) => { const v = views.get(item); if (v) { views.delete(item); if (v.visible) leaving.push({ v, t: 0 }); else discard(v); } },
    lay: ({ cell, ...d }) => {
      const m = looks.tileMesh(cell.tile), { x, z } = cellPos(cell.i);
      stage.add(m);
      tiles.set(cell.i, { m, turn: 0, turnV: 0 });
      flying.push({ m, t: 0, from: V(STACK.x, 0.65, STACK.z), to: V(x, hopY, z), done: () => { sound.play('lay', { x }); verdict(cell, d); } });
      showNext();
    },
    turn: ({ cell, ...d }) => { sound.play('turn', { x: cellPos(cell.i).x }); setTimeout(() => verdict(cell, d), 130); },
    lift: ({ cells }) => {
      sound.play('whoosh', { x: STACK.x });
      cells.forEach((c, i) => { const t = tiles.get(c.i); tiles.delete(c.i); flying.push({ m: t.m, t: -i * 0.03, from: t.m.position.clone(), to: V(STACK.x, 0.6, STACK.z), done: () => { stage.remove(t.m); sound.play('turn', { x: STACK.x }); } }); });
    },
  };
  const leaving = [];
  const discard = v => { v.removeFromParent(); v.userData.own?.dispose(); };
  function showNext() { mat.next.material = looks.tileMats(sim.nextTile()); mat.next.scale.setScalar(0.4); }
  const addView = item => { const o = looks.toy(item); o.matrixAutoUpdate = false; stage.add(o); views.set(item, o); };
  const scrapAll = g => g.traverse(o => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { for (const k of ['map', 'bumpMap', 'emissiveMap']) m[k]?.dispose(); m.dispose(); } });
  const swap = (old, now) => { stage.add(now); if (old) { old.removeFromParent(); scrapAll(old); } return now; };
  const sleep = ms => new Promise(done => setTimeout(done, ms));
  const save = () => { try { localStorage.setItem('rattle-the-desk', JSON.stringify({ id: state.id, look: state.look, rules: state.rules })); } catch {} };
  const paintRoom = () => {
    const c = state.look.color;
    document.documentElement.style.setProperty('--wall', c);
    document.querySelector('meta[name=theme-color]').content = c;
    scene.background.set(c).multiplyScalar(0.5);
  };

  // Clear the desk and set another table: new bodies, new models, new room.
  async function setTable(id, look, first) {
    if (busy && !first) return;
    busy = true; act = null; $('tag').classList.remove('on');
    const next = table(id);
    state.id = next.id; state.name = next.name; state.look = look ?? next.look;
    if (!first) { $('hello').classList.add('gone'); $('wait').textContent = next.name; sound.play('whoosh'); }
    paintRoom();
    $('wait').classList.remove('gone');
    await sleep(first ? 0 : calm ? 150 : 480);
    const old = stage, oldSim = sim;
    plan = next;
    sim = await createSim((name, d) => on[name]?.(d), plan);
    oldSim?.free();
    views.clear(); tiles.clear(); flying.length = leaving.length = 0; ring.fill(0); learned.delete('cannon');
    clean = looks.setPaint(state.look.paint);
    [looks.TOMATO, looks.YOLK, looks.COBALT, looks.PINK, looks.CREAM, looks.MINT].forEach((c, k) => { const col = new THREE.Color(c); for (let i = k; i < SCRAPS; i += 6) scraps.setColorAt(i, col); });
    scraps.instanceColor.needsUpdate = true;
    stage = new THREE.Group();
    const f = plan.fixtures, put = (on, o) => { if (on) stage.add(o().g); };
    stairs = tray = cradle = disc = wob = mat = gun = tramp = null;
    put(f.stairs, () => stairs = looks.stairs(STAIRS)); put(f.stairs, () => tray = looks.trayAndTube(TRAY, PUMP, TUBE));
    put(f.cradle, () => cradle = looks.cradle(CRADLE)); put(f.disc, () => disc = looks.turntable(DISC)); put(f.totem, () => wob = looks.wobbler(TOTEM));
    put(f.mat, () => mat = looks.tileMat(MAT, STACK)); put(f.cannon, () => gun = looks.cannon(CANNON)); put(f.trampoline, () => tramp = looks.trampoline(TRAMPOLINE));
    put(1, () => button = looks.bigButton(BUTTON)); put(1, () => lamp = looks.lamp(LAMP)); put(1, () => lava = room.lavaLamp()); put(1, () => strings = room.stringLights()); put(1, () => mirror = room.discoBall());
    wall = swap(null, room.wall(state.look.wall, state.look.color)); top = swap(null, room.desk(state.look.top));
    stage.add(looks.warmUp());
    if (mat) { showNext(); mat.next.scale.setScalar(1); }
    for (const it of sim.items) addView(it);
    showLamps(); sim.setRules(state.rules);
    if (old) scene.remove(old);
    scene.add(stage);
    setLight(1);
    if (!calm) sim.tidy(true);
    placeCamera(first ? 1 : 0, 0);
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    if (old) scrapAll(old); // only now, so the new table can reuse the compiled shaders
    clean();
    location.replace(`#${state.id}`);
    save(); panel.update();
    prev = performance.now(); debt = 0; busy = false;
    quietUntil = prev + 300;
    $('wait').classList.add('gone');
  }
  const showLamps = () => { const l = state.look.lamps; lamp.g.visible = l.desk; lava.g.visible = l.lava; strings.g.visible = l.string; mirror.g.visible = l.disco; sim.setLamps(l); };
  function setLook(change) {
    if (busy) return;
    const was = state.look; state.look = { ...was, ...change };
    if (change.paint && change.paint !== was.paint) return setTable(state.id, state.look);
    if (change.wall || change.color) { wall = swap(wall, room.wall(state.look.wall, state.look.color)); paintRoom(); }
    if (change.top) top = swap(top, room.desk(state.look.top));
    if (change.lamps) { showLamps(); sound.play('switch'); }
    if (change.mood) sound.play('switch');
    save(); panel.update();
  }
  function setRules(change) { Object.assign(state.rules, change); sim.setRules(state.rules); sound.play('switch'); save(); }

  // ---- light ----
  const shine = { shine: 0, fill: 0, env: 0, night: 0, lamp: 0, lava: 0, string: 0, disco: 0 }, tmpC = new THREE.Color(), sunAt = V();
  function setLight(k) { // k: how far to move toward the chosen mood this frame
    const m = LIGHT[state.look.mood], l = state.look.lamps, dark = m.night === 1;
    const goal = { ...m, shine: dark && !l.desk ? 1 : m.shine, lamp: l.desk ? m.lamp : 0, lava: l.lava ? 0.15 + 0.85 * m.night : 0, string: l.string ? 0.1 + 0.9 * m.night : 0, disco: l.disco ? 0.25 + 0.75 * m.night : 0 };
    for (const key in shine) { shine[key] += (goal[key] - shine[key]) * k; if (Math.abs(goal[key] - shine[key]) < 0.002) shine[key] = goal[key]; }
    sun.color.lerp(tmpC.set(m.sun), k); sky.color.lerp(tmpC.set(m.sky), k); sky.groundColor.lerp(tmpC.set(m.ground), k);
    sun.position.lerp(sunAt.set(...m.at), k); pane.position.copy(sun.position).multiplyScalar(0.72); pane.lookAt(0, 0, 0);
    night = shine.night;
    sun.intensity = shine.shine; sky.intensity = shine.fill; scene.environmentIntensity = shine.env;
    bulb.intensity = 62 * shine.lamp; halo.intensity = 26 * shine.lamp;
    lavaGlow.color.set(lava.color); lavaGlow.intensity = 20 * shine.lava; strung.forEach(s => { s.intensity = 13 * shine.string; });
    disco.intensity = 2.6 * shine.disco;
    sun.shadow.autoUpdate = shine.shine > 0; bulb.shadow.autoUpdate = shine.lamp > 0;
    looks.setGlow(night);
  }

  // ---- toy portraits for the toy box ----
  const eye = new THREE.PerspectiveCamera(24, 1, 0.1, 30), size = new THREE.Box3(), ball = new THREE.Sphere();
  eye.layers.set(1);
  function thumb(kind, canvas2) {
    const o = looks.toy({ kind, index: { block: 0, vase: 0, plate: 1, pin: 0 }[kind] ?? 1, text: 'R', w: kind === 'plank' ? PLANK.w : BLOCK, h: PLANK.h, d: PLANK.d }), px = canvas2.width, k = px / renderer.getPixelRatio();
    o.position.set(0, 60, 0); o.rotation.set(kind === 'coin' ? 1.1 : 0, -0.5, 0); o.traverse(c => c.layers.set(1));
    size.setFromObject(o).getBoundingSphere(ball);
    eye.position.copy(ball.center).add(V(0, 0.42, 1).normalize().multiplyScalar(ball.radius * 4.6)); eye.lookAt(ball.center);
    const was = [scene.background, sun.intensity, sky.intensity, scene.environmentIntensity, disco.intensity], tint = [sun, sky].map(l => l.color.clone()), ground = sky.groundColor.clone();
    sun.color.set('#fff1dc'); sky.color.set('#eef3ff'); sky.groundColor.set('#d9b8a5');
    scene.background = tmpC.set('#d3ebdd'); sun.intensity = 3; sky.intensity = 1.2; scene.environmentIntensity = 0.7; disco.intensity = 0;
    scene.add(o); renderer.shadowMap.autoUpdate = false;
    renderer.setViewport(0, 0, k, k); renderer.setScissor(0, 0, k, k); renderer.setScissorTest(true);
    renderer.render(scene, eye);
    canvas2.getContext('2d').drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.shadowMap.autoUpdate = true;
    scene.remove(o);
    [scene.background, sun.intensity, sky.intensity, scene.environmentIntensity, disco.intensity] = was;
    sun.color.copy(tint[0]); sky.color.copy(tint[1]); sky.groundColor.copy(ground);
  }

  // ---- camera ----
  const look = { yaw: 0, pitch: 0.6, zoom: 1, pan: 0, yawT: 0, pitchT: 0.6, zoomT: 1, panT: 0, dx: 0, dy: 0 };
  let reach = 20, narrow = false;
  const inset = { x: 0, y: 0, tx: 0, ty: 0 }; // room the open toy box takes from the view
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(quality * Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    const box = $('box').hidden ? null : $('box').getBoundingClientRect(), side = w > 760;
    inset.tx = box && side ? box.width + 16 : 0; inset.ty = box && !side ? box.height - 40 : 0;
    frameView();
  }
  function frameView() {
    const w = innerWidth, h = innerHeight, fit = 8.9 / (Math.tan(THREE.MathUtils.degToRad(15)) * (w - inset.x) / h);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, inset.x / 2, inset.y / 2, w, h);
    reach = clamp(fit, 21.8, 30);
    narrow = fit > 31;
  }
  let quality = 1;
  resize();
  if (narrow) $('hello').textContent = 'Grab anything. Swipe the desk to see more.';
  addEventListener('resize', resize);
  const aim = V();
  function placeCamera(dt, t) {
    for (const k of ['yaw', 'pitch', 'zoom', 'pan']) look[k] = damp(look[k], look[k + 'T'], 7, dt);
    const drift = calm ? 0 : 1;
    const yaw = look.yaw + look.dx * 0.035 * drift, pitch = look.pitch - look.dy * 0.02 * drift, d = reach * look.zoom;
    aim.set(look.pan, 0.75, 0.15);
    camera.position.set(aim.x + Math.sin(yaw) * Math.cos(pitch) * d, aim.y + Math.sin(pitch) * d, aim.z + Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(aim);
    if (state.rules.shake && trauma > 0) {
      const s = trauma * trauma;
      camera.position.x += Math.sin(t * 61) * 0.16 * s; camera.position.y += Math.sin(t * 73 + 1) * 0.26 * s; camera.rotateZ(Math.sin(t * 47) * 0.012 * s);
    }
    trauma = Math.max(0, trauma - dt * 1.9);
  }

  // ---- hands ----
  const HINTS = {
    block: 'Drag it. Q and E turn it', domino: 'Give it a poke', marble: 'Drop me on the stairs', jelly: 'Squishy. Throw it', drum: 'Drag it, stack it', arch: 'Drag it, stack it', wedge: 'Drag it, stack it',
    roly: 'Try knocking me down', meeple: 'Tap to hop onto your last tile', ball: 'Pull back and let go', disc: 'Give it a spin', totem: 'Bend me back and let go', button: 'Hold it down, then let go',
    pump: 'Send a marble up', cell: 'Tap a square to lay a tile', laid: 'Tap to turn the tile', stack: 'Tap to clear the tiles', lamp: 'Click for lights',
    plank: 'Build with it', pin: 'Bowl me over', bowl: 'Roll it. It is heavy', shot: 'Cannonball', bomb: 'Tap to light the fuse', vase: 'Fragile. Go on', plate: 'Fragile. Go on', pig: 'Drop it to get the coins', coin: 'Magnets like these', balloon: 'Tap to pop',
    magnet: 'Hold it over some coins', cannon: 'Drag to aim, tap to fire', trampoline: 'Drop something on it', lava: 'Click for another color',
  };
  const learned = new Set();
  const nameOf = tag => !tag ? null : tag.type === 'item' ? (tag.item.kind === 'ball' ? 'bowl' : tag.item.kind) : tag.type === 'cell' && sim.cells[tag.i].tile != null ? 'laid' : tag.type;
  const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(), flat = new THREE.Plane(), hitAt = V();
  const ray = e => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); camera.updateMatrixWorld(); caster.setFromCamera(ndc, camera); return caster.ray; };
  const onPlane = (r, normal, point) => r.intersectPlane(flat.setFromNormalAndCoplanarPoint(normal, point), hitAt);
  const UP = V(0, 1, 0), FRONT = V(0, 0, 1);
  const pointers = new Map();
  let act = null, press = 0, pinch = 0;

  const discAngle = r => onPlane(r, UP, V(DISC.x, 0.4, DISC.z)) ? Math.atan2(-(hitAt.z - DISC.z), hitAt.x - DISC.x) : null;
  function rattle(power) {
    sim.rattle(power);
    sound.play('boom', { speed: power, x: 0 });
    trauma = Math.min(1, 0.35 + power * 0.65);
    navigator.vibrate?.(30 + power * 60);
    if (power > 0.92) burst(BUTTON.x, 0.7, BUTTON.z, 60, 1.4);
    learned.add('button');
  }
  const wakeUp = () => { sound.wake(); $('hello').classList.add('gone'); };

  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    wakeUp();
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && act?.kind === 'look') { const [a, b] = pointers.values(); pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
    if (act || busy || sim.tidying) return;
    const r = ray(e), { tag, point } = sim.pick(r.origin, r.direction, e.pointerType === 'touch' ? 0.3 : 0.1);
    act = { kind: tag?.type ?? 'look', tag, point, origin: r.origin.clone(), dir: r.direction.clone(), touch: e.pointerType === 'touch', id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), moved: 0 };
    const name = nameOf(tag);
    if (tag) sound.play('pick', { x: point.x });
    if (act.kind === 'ball') sim.pullBall(tag.i, sim.ballPos(tag.i, sim.balls[tag.i].a).x);
    if (act.kind === 'disc') { act.angle = discAngle(r); sim.spin = 0; act.spinAt = act.at; }
    if (act.kind === 'button') sound.play('press', { x: BUTTON.x });
    act.name = name;
    $('tag').classList.remove('on');
    canvas.style.cursor = tag ? 'grabbing' : 'move';
  });

  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId), dx = p ? e.clientX - p.x : 0, dy = p ? e.clientY - p.y : 0;
    if (p) { p.x = e.clientX; p.y = e.clientY; }
    look.dx = e.clientX / innerWidth * 2 - 1; look.dy = e.clientY / innerHeight * 2 - 1;
    if (busy) return;
    if (!act) { hover(e); return; }
    if (pointers.size === 2 && act.kind === 'look') {
      const [a, b] = pointers.values(), d = Math.hypot(a.x - b.x, a.y - b.y);
      look.zoomT = clamp(look.zoomT * pinch / d, 0.45, 1.15); pinch = d; return;
    }
    if (sim.held && e.pointerId !== act.id) { sim.push(-dy * 0.02); learnedDepth(); return; } // second finger
    if (e.pointerId !== act.id) return;
    act.moved += Math.hypot(dx, dy);
    act.last = e;
    const r = ray(e);
    if (act.kind === 'item' && !sim.held && act.moved > 5) lift();
    if (act.kind === 'ball' && onPlane(r, FRONT, V(0, 0, CRADLE.z))) { sim.pullBall(act.tag.i, hitAt.x); learned.add('ball'); }
    else if (act.kind === 'totem' && onPlane(r, UP, V(0, clamp(act.point.y, 0.6, 2.4), 0))) { sim.leanTotem(hitAt.x, hitAt.z); learned.add('totem'); }
    else if (act.kind === 'cannon') { sim.aim(dx * 0.008, -dy * 0.007); if (act.moved > 7) learned.add('cannon'); }
    else if (act.kind === 'disc') {
      const a = discAngle(r), now = performance.now();
      if (a != null && act.angle != null) {
        let d = a - act.angle; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        const dt = Math.max(0.004, (now - act.spinAt) / 1000);
        sim.spin = THREE.MathUtils.lerp(sim.spin, d / dt, 0.6);
        learned.add('disc');
      }
      act.angle = a; act.spinAt = now;
    } else if (act.kind === 'look') {
      if (narrow) look.panT = clamp(look.panT - dx * 0.02 * look.zoom, -6.5, 6.5);
      else if (look.zoomT < 0.8) look.panT = clamp(look.panT - dx * 0.014 * look.zoom, -6, 6);
      else look.yawT = clamp(look.yawT - dx * 0.0032, -0.75, 0.75);
      look.pitchT = clamp(look.pitchT + dy * 0.0028, 0.26, 1.15);
    }
  });
  function lift() {
    const { item } = act.tag;
    if (!sim.items.has(item) || item.broken || item.tube || item.fly) return;
    sim.grab(item, act.origin, act.dir, camera.getWorldDirection(V()));
    learned.add(item.kind);
    if (!depthKnown) { $('hello').textContent = act.touch ? 'Slide a second finger to push it back or pull it closer' : 'Scroll to push it back or pull it closer'; $('hello').classList.remove('gone'); }
  }
  let depthKnown = false;
  const learnedDepth = () => { depthKnown = true; $('hello').classList.add('gone'); };
  function letGo(e, cancelled) {
    pointers.delete(e.pointerId);
    if (!act || e.pointerId !== act.id) return;
    const a = act, tap = a.moved < 7 && performance.now() - a.at < 320 && !cancelled;
    act = null;
    canvas.style.cursor = '';
    $('hello').classList.add('gone');
    if (a.kind === 'item') {
      if (sim.held) sim.release();
      else if (tap && sim.items.has(a.tag.item) && !a.tag.item.tube && !a.tag.item.broken) {
        learned.add(a.name);
        if (a.name !== 'meeple' || !sim.hop(a.tag.item)) sim.poke(a.tag.item, a.point, a.dir);
        else sound.play('pop', { x: a.point.x });
      }
    } else if (a.kind === 'ball') {
      if (a.moved < 7) sim.pullBall(a.tag.i, CRADLE.x + (a.tag.i - 2) * CRADLE.r * 2 + (a.tag.i > 2 ? 0.7 : -0.7)); // a plain tap still swings it
      sim.step(); sim.dropBalls();
    } else if (a.kind === 'disc') { if (performance.now() - a.spinAt > 90 && a.moved > 7) sim.spin = 0; else if (tap) sim.disc.w += 7; sim.spin = null; }
    else if (a.kind === 'totem') { sim.freeTotem(); if (tap) { sim.totem.vx += a.dir.x * 14; sim.totem.vz -= 14; } sound.play('boing', { speed: 3 + Math.hypot(sim.totem.x, sim.totem.z) * 5, x: TOTEM.x }); }
    else if (a.kind === 'button' && !cancelled) rattle(0.4 + 0.6 * clamp((performance.now() - a.at) / 900, 0, 1));
    else if (tap && a.kind === 'pump') pump();
    else if (tap && a.kind === 'cell') { learned.add(a.name); sim.tapCell(a.tag.i); }
    else if (tap && a.kind === 'stack') { learned.add('stack'); sim.clearTiles(); }
    else if (tap && a.kind === 'cannon') sim.fire();
    else if (tap && a.kind === 'trampoline') { sim.bed.v -= 5; sound.play('sproing', { speed: 5, x: TRAMPOLINE.x }); }
    else if (tap && a.kind === 'lava') { learned.add('lava'); lava.next(); sound.play('pop', { x: LAVA.x }); }
    else if (tap && a.kind === 'lamp') { learned.add('lamp'); lights(); }
  }
  canvas.addEventListener('pointerup', e => letGo(e, false));
  canvas.addEventListener('pointercancel', e => letGo(e, true));
  canvas.addEventListener('pointerleave', () => $('tag').classList.remove('on'));
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (sim.held) { sim.push(clamp(-(e.deltaY || e.deltaX) * 0.005, -0.6, 0.6)); learnedDepth(); return; }
    look.zoomT = clamp(look.zoomT * Math.exp(e.deltaY * 0.0011), 0.45, 1.15);
    if (look.zoomT > 0.85 && !narrow) look.panT *= 0.7;
  }, { passive: false });

  let hoverAt = 0;
  function hover(e) {
    if (e.pointerType === 'touch' || performance.now() - hoverAt < 40) return;
    hoverAt = performance.now();
    const r = ray(e), { tag } = sim.pick(r.origin, r.direction, 0.1), name = nameOf(tag), el = $('tag');
    canvas.style.cursor = !tag ? '' : ['button', 'pump', 'cell', 'stack', 'lamp', 'lava', 'trampoline'].includes(tag.type) ? 'pointer' : 'grab';
    const show = name && !learned.has(name) && HINTS[name];
    el.classList.toggle('on', !!show);
    if (!show) return;
    if (el.textContent !== show) el.textContent = show;
    el.style.transform = `translate(${Math.min(e.clientX + 18, innerWidth - el.offsetWidth - 10)}px, ${Math.min(e.clientY + 22, innerHeight - 50)}px)`;
  }

  // ---- buttons and keys ----
  let night = 0, muted = false;
  const lights = () => setLook({ mood: LIGHT[state.look.mood].night === 1 ? 'afternoon' : 'night' });
  const surprise = () => setTable(randomId());
  const add = kind => { if (!busy && !sim.tidying) { sim.add(kind, kind === 'domino' ? { yaw: 0 } : {}); sound.play('pop'); } };
  let opener = document.body;
  const close = () => { if ($('box').hidden) return; panel.close(); $('open').setAttribute('aria-expanded', false); opener.focus(); resize(); };
  const toggleBox = () => { if (!$('box').hidden) return close(); opener = document.activeElement; panel.open(); $('open').setAttribute('aria-expanded', true); resize(); };
  const panel = createPanel($('box'), { state, thumb, act: { table: setTable, surprise, look: setLook, rules: setRules, add, close } });
  $('box').addEventListener('pointerdown', () => wakeUp());
  function pump() { if (!stairs) return; learned.add('pump'); press = 1; if (sim.pump()) sound.play('whoosh', { x: PUMP.x }); else sound.play('press', { x: PUMP.x }); }
  const tidy = () => { if (!busy && !sim.tidying) { act = null; sim.tidy(); sound.play('whoosh'); } };
  const drop = () => { if (!busy && !sim.tidying) { sim.drop(); sound.play('pop'); } };
  const bind = (id, fn) => $(id).addEventListener('click', () => { wakeUp(); fn(); });
  bind('tidy', tidy); bind('drop', drop); bind('lights', lights); bind('shuffle', surprise); bind('open', toggleBox); bind('rattle', () => rattle(1));
  bind('sound', () => { muted = !muted; sound.mute(muted); $('sound').setAttribute('aria-pressed', muted); });
  // A mouse or touch click must not leave a button focused, or Space would press it again instead of rattling.
  for (const capture of [true, false]) addEventListener('click', e => { if (e.detail) document.activeElement.blur(); }, capture);
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (busy || (e.key === ' ' && e.target.tagName === 'BUTTON')) return;
    const fn = { ' ': () => rattle(0.8), t: tidy, n: drop, l: lights, m: pump, r: surprise, b: toggleBox, escape: close, f: () => { if (gun) sim.fire(); }, q: () => sim.turn(Math.PI / 12), e: () => sim.turn(-Math.PI / 12) }[e.key.toLowerCase()];
    if (fn) { e.preventDefault(); wakeUp(); fn(); }
  });

  // ---- frame ----
  const mP = V(), mQ = new THREE.Quaternion(), one = V(1, 1, 1), squash = new THREE.Matrix4(), rot = new THREE.Matrix4(), align = new THREE.Quaternion(), alignM = new THREE.Matrix4(), back = new THREE.Matrix4(), sc = V();
  function pose(o, p, q, item) {
    const s = item?.squash ?? 0;
    if (Math.abs(s) < 0.004 || (item.kind !== 'jelly' && !item.fly)) { o.matrix.compose(p, q, one); o.matrixWorldNeedsUpdate = true; return; }
    // Squash along the direction of the blow, keeping volume.
    align.setFromUnitVectors(UP, item.kind === 'jelly' ? item.axis : UP);
    alignM.makeRotationFromQuaternion(align); back.copy(alignM).transpose();
    const y = 1 - s, w = 1 / Math.sqrt(y);
    squash.makeScale(w, y, w).premultiply(alignM).multiply(back);
    o.matrix.makeTranslation(p).multiply(squash).multiply(rot.makeRotationFromQuaternion(q));
    if (item.kind === 'jelly') o.matrix.elements[13] -= Math.max(0, s) * item.half * Math.abs(item.axis.y);
    o.matrixWorldNeedsUpdate = true;
  }
  let slow = 0, frames = 0, before = 0, settled = false;
  const gaze = V(0, 1, 8), gazeT = V(), tmp = V(), tmp2 = V(), headM = new THREE.Object3D();

  function frame(now) {
    if (busy) { requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (now - prev) / 1000), t = now / 1000;
    // Step resolution down only when the machine really struggles.
    if (++frames > 90 && !document.hidden) {
      slow = slow * 0.97 + Math.min(50, now - prev) * 0.03;
      if (frames > 240 && before && slow > before * 0.9) { quality = Math.min(1, quality + 0.15); before = 0; settled = true; resize(); } // it did not help, so pixels are not the problem
      else if (frames > 240 && !settled && slow > 26 && quality > 0.55) { before = slow; quality -= 0.15; slow = 0; frames = 0; resize(); }
    }
    prev = now;

    if (act?.kind === 'item' && !sim.held && !sim.tidying && performance.now() - act.at > 170) lift();
    if (sim.held && act) {
      const r = ray(act.last ?? { clientX: act.x, clientY: act.y });
      sim.carry(r.origin, r.direction, act.last?.shiftKey);
      // A ring marks the landing spot, since height hides depth.
      const y = sim.below(), { p, half } = sim.held.item;
      landing.visible = y != null && p.y - half - y > 0.22;
      if (landing.visible) { landing.position.set(p.x, y + 0.02, p.z); landing.scale.setScalar(half * (1 + 0.04 * Math.sin(t * 6))); }
    } else landing.visible = false;
    if (act?.kind === 'disc' && performance.now() - act.spinAt > 80) sim.spin = 0;
    // A bang holds the moment for a few frames before everything flies.
    freeze = Math.max(0, freeze - dt);
    debt += dt * (freeze > 0 ? 0.06 : state.rules.slow ? 0.3 : 1);
    // If physics cannot keep up, let time run slow. Chasing it would only make the next frame later still.
    const until = performance.now() + 9;
    while (debt >= STEP) { sim.step(); debt -= STEP; if (debt >= STEP && performance.now() > until) { debt = 0; sim.ease(); } }
    const alpha = debt / STEP;

    for (const it of sim.items) if (!views.has(it)) addView(it);
    for (const [item, o] of views) {
      o.visible = !item.broken;
      if (item.broken) continue;
      pose(o, mP.lerpVectors(item.pp, item.p, alpha), mQ.slerpQuaternions(item.pq, item.q, alpha), item);
      if (item.kind === 'bomb') { const { spark } = o.userData; spark.visible = item.fuse != null; if (spark.visible) { spark.scale.setScalar(0.7 + Math.random() * 0.9); spark.rotation.set(t * 9, t * 13, 0); } }
    }
    for (let i = leaving.length - 1; i >= 0; i--) { const l = leaving[i]; l.t += dt * 5; l.v.matrix.multiply(rot.makeScale(0.82, 0.82, 0.82)); l.v.matrixWorldNeedsUpdate = true; if (l.t > 1) { discard(l.v); leaving.splice(i, 1); } }
    cradle?.update(sim.balls, sim.ballPos);
    if (disc) disc.spin.rotation.y = sim.disc.angle + sim.disc.w * debt;

    // Wobble bird: rings follow the bend, the head watches the pointer
    if (wob) {
    for (const { m, t: k } of wob.rings) {
      sim.totemAt(k, m.position); sim.totemAt(k + 0.05, tmp);
      m.quaternion.setFromUnitVectors(UP, tmp.sub(m.position).normalize());
    }
    sim.totemAt(1, wob.head.position);
    if (onPlane(caster.ray, UP, tmp.set(0, 0.8, 0))) gazeT.copy(hitAt).clampLength(0, 14);
    gaze.lerp(gazeT, 1 - Math.exp(-6 * dt));
    headM.position.copy(wob.head.position); tmp.copy(gaze); tmp.z = Math.max(tmp.z, headM.position.z + 1.2); headM.lookAt(tmp);
    wob.head.quaternion.slerp(headM.quaternion, 1 - Math.exp(-9 * dt));
    }

    // Pressables
    const held = act?.kind === 'button' ? 0.3 + 0.7 * clamp((performance.now() - act.at) / 900, 0, 1) : 0;
    button.cap.position.y = damp(button.cap.position.y, 0.42 - held * 0.2, held ? 26 : 34, dt);
    button.cap.position.x = BUTTON.x + (held > 0.6 && !calm ? Math.sin(t * 95) * 0.012 * held : 0);
    press = Math.max(0, press - dt * 5); if (tray) tray.cap.position.y = 0.29 - Math.sin(press * Math.PI) * 0.13;
    stairs?.bars.forEach((b, i) => { ring[i] = Math.max(0, ring[i] - dt * 2.6); b.position.y = STAIRS.y - i * STAIRS.dy - Math.sin(ring[i] * 22) * ring[i] * 0.035; b.material.emissiveIntensity = ring[i] * (0.7 + night * 1.6) + night * 0.07; });
    mat?.next.scale.setScalar(damp(mat.next.scale.x, 1, 14, dt));
    tramp?.sag(clamp(sim.bed.y, -0.4, 0.3));
    path.visible = act?.kind === 'cannon' && act.moved > 7;
    if (gun) {
      gun.spin.rotation.y = -sim.cannon.yaw; gun.barrel.rotation.x = sim.cannon.lift;
      sim.muzzle(tmp); gun.barrel.position.z = Math.cos(sim.cannon.lift) * sim.cannon.kick * 0.28;
      if (path.visible) for (let i = 0; i < 16; i++) {
        const s = 0.06 + i * 0.055 + (t * 0.055 * 3) % 0.055, y = CANNON.y + tmp.y * (CANNON.barrel + 21 * s) - sim.g * s * s / 2;
        path.setMatrixAt(i, squash.makeScale(1, 1, 1).scale(sc.setScalar(y > 0 ? 1 - i * 0.035 : 0)).setPosition(CANNON.x + tmp.x * (CANNON.barrel + 21 * s), y, CANNON.z + tmp.z * (CANNON.barrel + 21 * s)));
      }
      path.instanceMatrix.needsUpdate = true;
    }

    for (const s of stars) {
      const u = s.userData; if (!s.visible && u.t >= 1) continue;
      u.t += dt / 0.3; s.visible = u.t < 1;
      s.quaternion.copy(camera.quaternion); s.rotateZ(u.spin); s.scale.setScalar((1 - (1 - Math.min(1, u.t)) ** 4) * 1.25 * Math.min(1, (1 - u.t) * 4 + 0.01));
    }
    smoke.forEach((b, i) => {
      if (b.t < 1) { b.t += dt / 0.9; b.v.multiplyScalar(Math.exp(-3.5 * dt)); b.v.y += dt * 1.6; b.p.addScaledVector(b.v, dt); }
      puffs.setMatrixAt(i, squash.makeScale(1, 1, 1).scale(sc.setScalar(b.t <= 0 || b.t >= 1 ? 0 : b.r * 2.2 * Math.sin(Math.PI * Math.sqrt(b.t)))).setPosition(b.p));
    });
    puffs.instanceMatrix.needsUpdate = true;
    flash.intensity = damp(flash.intensity, 0, 14, dt); if (flash.intensity < 0.1) flash.intensity = 0;

    for (const [i, s] of tiles) {
      const target = -sim.cells[i].turns * Math.PI / 2;
      s.turnV += ((target - s.turn) * 420 - s.turnV * 24) * dt; s.turn += s.turnV * dt;
      s.m.rotation.y = s.turn;
      if (!flying.some(f => f.m === s.m)) s.m.position.y = hopY + Math.min(0.3, Math.abs(target - s.turn) * 0.2) + trauma * trauma * 0.12 * Math.abs(Math.sin(t * 40 + i));
    }
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; f.t += dt / 0.3;
      const u = clamp(f.t, 0, 1), e = u * u * (3 - 2 * u);
      f.m.position.lerpVectors(f.from, f.to, e); f.m.position.y += Math.sin(e * Math.PI) * 0.9; f.m.rotation.x = Math.sin(e * Math.PI) * -0.5;
      if (u === 1) { f.m.rotation.x = 0; flying.splice(i, 1); f.done(); }
    }

    bits.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt * 0.55; b.v.y -= 9 * dt; b.v.multiplyScalar(1 - 1.7 * dt); b.p.addScaledVector(b.v, dt); if (b.p.y < 0.02 && Math.abs(b.p.x) < DESK.x && Math.abs(b.p.z) < DESK.z) { b.p.y = 0.02; b.v.set(0, 0, 0); b.r.x = damp(b.r.x, Math.PI / 2, 9, dt); } else { b.r.x += dt * 7; b.r.y += dt * 5; } }
      squash.makeRotationFromEuler(new THREE.Euler(b.r.x, 0, b.r.y)).scale(sc.setScalar(clamp(b.life * 4, 0, 1))).setPosition(b.p);
      scraps.setMatrixAt(i, squash);
    });
    scraps.instanceMatrix.needsUpdate = true;

    setLight(1 - Math.exp(-6 * dt));
    lava.update(t, shine.lava, camera); strings.update(shine.string, t, state.look.mood === 'party');
    mirror.ball.rotation.y = t * 0.5; disco.shadow.camera.up.set(Math.cos(t * 0.16), 0, Math.sin(t * 0.16));
    if (Math.abs(inset.x - inset.tx) + Math.abs(inset.y - inset.ty) > 0.2) { inset.x = damp(inset.x, inset.tx, 9, dt); inset.y = damp(inset.y, inset.ty, 9, dt); frameView(); }
    if (!calm) sprigs.forEach((s, i) => { s.rotation.z = s.userData.z + Math.sin(t * 0.9 + i * 0.5) * 0.09; });

    sound.rolling(sim.rolling ?? 0);
    placeCamera(dt, t);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  // A shared link wins over what was on the desk last time.
  const link = location.hash.slice(1), shared = link && table(link).id === link && link !== saved.id;
  const opening = shared ? table(link).look : saved.look;
  // Every visit opens lamp-lit, whatever the light was last time. Party tables are already dark.
  await setTable(shared ? link : saved.id, opening.mood === 'party' ? opening : { ...opening, mood: 'night', lamps: { ...opening.lamps, desk: true } }, true);
  requestAnimationFrame(frame);
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id !== state.id && table(id).id === id) setTable(id); });
  if (import.meta.env.DEV) window.desk = { get sim() { return sim; }, get busy() { return busy; }, state, setTable, setLook, setRules, renderer, camera, look, rattle, lights, get quality() { return quality; }, get slow() { return slow; } };
}
