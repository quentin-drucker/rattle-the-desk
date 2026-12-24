import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource-variable/familjen-grotesk';
import './style.css';
import * as THREE from 'three';
import { createSim, STEP, DESK, WALL_Z, STAIRS, TRAY, PUMP, TUBE, CRADLE, DISC, TOTEM, BUTTON, LAMP, MAT, STACK, cellPos } from './sim.js';
import * as looks from './looks.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (...a) => new THREE.Vector3(...a);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = THREE.MathUtils.clamp;

start().catch(e => { console.error(e); $('wait').textContent = 'This desk needs WebGL and WebAssembly. Try a current browser.'; });

async function start() {
  // Letters are painted onto the blocks, so the typeface has to arrive first.
  await Promise.all([document.fonts.load('40px "Bagel Fat One"', 'RATTLEDESKthe'), document.fonts.load('600 17px "Familjen Grotesk Variable"')]).catch(() => {});

  // ---- scene ----
  const canvas = $('desk');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#123c31');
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
  scene.add(sun, sky, bulb, bulb.target, halo);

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

  const stairs = looks.stairs(STAIRS), tray = looks.trayAndTube(TRAY, PUMP, TUBE), cradle = looks.cradle(CRADLE), disc = looks.turntable(DISC),
    wob = looks.wobbler(TOTEM), button = looks.bigButton(BUTTON), lamp = looks.lamp(LAMP), mat = looks.tileMat(MAT, STACK);
  scene.add(looks.desk(DESK), looks.wall(WALL_Z), ...[stairs, tray, cradle, disc, wob, button, lamp, mat].map(o => o.g));

  const landing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: looks.CREAM, transparent: true, opacity: 0.85, depthWrite: false }));
  landing.visible = false;
  scene.add(landing);

  // ---- paper scraps for the big moments ----
  const SCRAPS = 140, scraps = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.17), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), SCRAPS);
  scraps.frustumCulled = false;
  const bits = Array.from({ length: SCRAPS }, (_, i) => { scraps.setColorAt(i, new THREE.Color([looks.TOMATO, looks.YOLK, looks.COBALT, looks.PINK, looks.CREAM, looks.MINT][i % 6])); return { life: 0, p: V(), v: V(), r: V() }; });
  scene.add(scraps);
  let nextBit = 0;
  const burst = (x, y, z, n, k = 1) => { for (let i = 0; i < n; i++) { const b = bits[nextBit++ % SCRAPS], a = Math.random() * 6.28; b.life = 1; b.p.set(x, y, z); b.v.set(Math.cos(a) * 3 * k * Math.random(), (3 + Math.random() * 4) * k, Math.sin(a) * 3 * k * Math.random()); b.r.set(Math.random() * 6, Math.random() * 6, 0); } };

  // ---- simulation events become sound, light and motion ----
  const views = new Map();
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
    tick: d => sound.play('tick', { ...d, x: DISC.x }),
    boing: d => sound.play('boing', { ...d, x: TOTEM.x }),
    pop: ({ item }) => sound.play('pop', { x: item.p.x }),
    remove: ({ item }) => { const v = views.get(item); if (v) { views.delete(item); leaving.push({ v, t: 0 }); } },
    lay: ({ cell, ...d }) => {
      const m = looks.tileMesh(cell.tile), { x, z } = cellPos(cell.i);
      scene.add(m);
      tiles.set(cell.i, { m, turn: 0, turnV: 0 });
      flying.push({ m, t: 0, from: V(STACK.x, 0.65, STACK.z), to: V(x, hopY, z), done: () => { sound.play('lay', { x }); verdict(cell, d); } });
      showNext();
    },
    turn: ({ cell, ...d }) => { sound.play('turn', { x: cellPos(cell.i).x }); setTimeout(() => verdict(cell, d), 130); },
    lift: ({ cells }) => {
      sound.play('whoosh', { x: STACK.x });
      cells.forEach((c, i) => { const t = tiles.get(c.i); tiles.delete(c.i); flying.push({ m: t.m, t: -i * 0.03, from: t.m.position.clone(), to: V(STACK.x, 0.6, STACK.z), done: () => { scene.remove(t.m); sound.play('turn', { x: STACK.x }); } }); });
    },
  };
  const leaving = [];
  const sim = await createSim((name, d) => on[name]?.(d));
  function showNext() { mat.next.material = looks.tileMats(sim.nextTile()); mat.next.scale.setScalar(0.4); }
  showNext(); mat.next.scale.setScalar(1);
  const addView = item => { const o = looks.toy(item); o.matrixAutoUpdate = false; scene.add(o); views.set(item, o); };
  for (const it of sim.items) addView(it);

  // ---- camera ----
  const look = { yaw: 0, pitch: 0.6, zoom: 1, pan: 0, yawT: 0, pitchT: 0.6, zoomT: 1, panT: 0, dx: 0, dy: 0 };
  let reach = 20, narrow = false;
  function resize() {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setPixelRatio(quality * Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    const tan = Math.tan(THREE.MathUtils.degToRad(15));
    reach = clamp(8.9 / (tan * camera.aspect), 21.8, 30);
    narrow = 8.9 / (tan * camera.aspect) > 31;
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
    if (!calm && trauma > 0) {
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
  };
  const learned = new Set();
  const nameOf = tag => !tag ? null : tag.type === 'item' ? tag.item.kind : tag.type === 'cell' && sim.cells[tag.i].tile != null ? 'laid' : tag.type;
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
    if (act || sim.tidying) return;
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
    if (!sim.items.has(item) || item.tube || item.fly) return;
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
      else if (tap && sim.items.has(a.tag.item) && !a.tag.item.tube) {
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
    canvas.style.cursor = !tag ? '' : ['button', 'pump', 'cell', 'stack', 'lamp'].includes(tag.type) ? 'pointer' : 'grab';
    const show = name && !learned.has(name) && HINTS[name];
    el.classList.toggle('on', !!show);
    if (!show) return;
    if (el.textContent !== show) el.textContent = show;
    el.style.transform = `translate(${Math.min(e.clientX + 18, innerWidth - el.offsetWidth - 10)}px, ${Math.min(e.clientY + 22, innerHeight - 50)}px)`;
  }

  // ---- buttons and keys ----
  let night = 0, nightT = 0, muted = false;
  function lights() {
    nightT = nightT ? 0 : 1;
    sound.play('switch', { x: LAMP.x });
    $('lights').setAttribute('aria-label', nightT ? 'Lights on' : 'Lights off');
    document.querySelector('meta[name=theme-color]').content = nightT ? '#0b1f24' : '#1c5a49';
  }
  function pump() { learned.add('pump'); press = 1; if (sim.pump()) sound.play('whoosh', { x: PUMP.x }); else sound.play('press', { x: PUMP.x }); }
  const tidy = () => { if (!sim.tidying) { act = null; sim.tidy(); sound.play('whoosh'); } };
  const drop = () => { if (!sim.tidying) { addView(sim.drop()); sound.play('pop'); } };
  const bind = (id, fn) => $(id).addEventListener('click', () => { wakeUp(); fn(); });
  bind('tidy', tidy); bind('drop', drop); bind('lights', lights); bind('rattle', () => rattle(1));
  bind('sound', () => { muted = !muted; sound.mute(muted); $('sound').setAttribute('aria-pressed', muted); });
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' && e.target.tagName === 'BUTTON') return;
    const fn = { ' ': () => rattle(0.8), t: tidy, n: drop, l: lights, m: pump, q: () => sim.turn(Math.PI / 12), e: () => sim.turn(-Math.PI / 12) }[e.key.toLowerCase()];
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
  let prev = performance.now(), debt = 0, slow = 0, frames = 0, before = 0, settled = false;
  const gaze = V(0, 1, 8), gazeT = V(), tmp = V(), tmp2 = V(), headM = new THREE.Object3D();

  function frame(now) {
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
    debt += dt;
    while (debt >= STEP) { sim.step(); debt -= STEP; }
    const alpha = debt / STEP;

    for (const [item, o] of views) pose(o, mP.lerpVectors(item.pp, item.p, alpha), mQ.slerpQuaternions(item.pq, item.q, alpha), item);
    for (let i = leaving.length - 1; i >= 0; i--) { const l = leaving[i]; l.t += dt * 5; l.v.matrix.multiply(rot.makeScale(0.82, 0.82, 0.82)); l.v.matrixWorldNeedsUpdate = true; if (l.t > 1) { scene.remove(l.v); leaving.splice(i, 1); } }
    cradle.update(sim.balls, sim.ballPos);
    disc.spin.rotation.y = sim.disc.angle + sim.disc.w * debt;

    // Wobble bird: rings follow the bend, the head watches the pointer
    for (const { m, t: k } of wob.rings) {
      sim.totemAt(k, m.position); sim.totemAt(k + 0.05, tmp);
      m.quaternion.setFromUnitVectors(UP, tmp.sub(m.position).normalize());
    }
    sim.totemAt(1, wob.head.position);
    if (onPlane(caster.ray, UP, tmp.set(0, 0.8, 0))) gazeT.copy(hitAt).clampLength(0, 14);
    gaze.lerp(gazeT, 1 - Math.exp(-6 * dt));
    headM.position.copy(wob.head.position); tmp.copy(gaze); tmp.z = Math.max(tmp.z, headM.position.z + 1.2); headM.lookAt(tmp);
    wob.head.quaternion.slerp(headM.quaternion, 1 - Math.exp(-9 * dt));

    // Pressables
    const held = act?.kind === 'button' ? 0.3 + 0.7 * clamp((performance.now() - act.at) / 900, 0, 1) : 0;
    button.cap.position.y = damp(button.cap.position.y, 0.42 - held * 0.2, held ? 26 : 34, dt);
    button.cap.position.x = BUTTON.x + (held > 0.6 && !calm ? Math.sin(t * 95) * 0.012 * held : 0);
    press = Math.max(0, press - dt * 5); tray.cap.position.y = 0.29 - Math.sin(press * Math.PI) * 0.13;
    stairs.bars.forEach((b, i) => { ring[i] = Math.max(0, ring[i] - dt * 2.6); b.position.y = STAIRS.y - i * STAIRS.dy - Math.sin(ring[i] * 22) * ring[i] * 0.035; b.material.emissiveIntensity = ring[i] * (0.7 + night * 1.6) + night * 0.07; });
    mat.next.scale.setScalar(damp(mat.next.scale.x, 1, 14, dt));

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

    // Day and night
    night = Math.abs(nightT - night) < 0.002 ? nightT : damp(night, nightT, 6, dt);
    sun.intensity = 3.3 * (1 - night); sky.intensity = 1.1 - 0.55 * night; sky.color.set('#e9f0ff').lerp(tmpC.set('#5b7fd6'), night); sky.groundColor.set('#d99582').lerp(tmpC.set('#2a2350'), night);
    bulb.intensity = 62 * night; halo.intensity = 26 * night; scene.environmentIntensity = 0.62 - 0.5 * night;
    sun.shadow.autoUpdate = night < 1; bulb.shadow.autoUpdate = night > 0;
    looks.setGlow(night);
    if (!calm) sprigs.forEach((s, i) => { s.rotation.z = s.userData.z + Math.sin(t * 0.9 + i * 0.5) * 0.09; });

    sound.rolling(sim.rolling ?? 0);
    placeCamera(dt, t);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  const tmpC = new THREE.Color();

  if (!calm) sim.tidy(true);
  quietUntil = performance.now() + 300;
  placeCamera(1, 0);
  renderer.compile(scene, camera);
  $('wait').classList.add('gone');
  prev = performance.now();
  requestAnimationFrame(frame);
  if (import.meta.env.DEV) window.desk = { sim, renderer, camera, look, rattle, lights, get quality() { return quality; }, get slow() { return slow; } };
}
