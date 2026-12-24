// Everything that moves, with no rendering: Rapier for loose toys, small exact models for the fixed ones.
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3, Quaternion, CatmullRomCurve3 } from 'three';

export const STEP = 1 / 120;
export const GRAVITY = 22;
export const DESK = { x: 9.2, z: 4.9, thick: 0.5 };
export const BLOCK = 0.8;
export const MARBLE = 0.2;
export const DOMINO = { x: 0.15, y: 0.95, z: 0.5 };
export const WALL_Z = -5.2;
export const STAIRS = { x: -7.7, y: 3.9, z: -2.7, dx: 0.62, dy: 0.4, tilt: -0.06, bounce: 0.2, count: 8 };
export const TRAY = { x: -2.85, z: -2.7, hx: 0.75, hz: 0.62, wall: 0.5, guard: 1.2 };
export const PUMP = { x: -2.85, z: -1.55 };
export const CRADLE = { x: 6.1, z: -1.9, r: 0.3, length: 1.7, pivot: 2.55, max: 1 };
export const DISC = { x: -5.6, z: 1.05, r: 1.6, h: 0.24 };
export const TOTEM = { x: 7.6, z: 1.1, height: 2.5, reach: 1.7 };
export const BUTTON = { x: 1.2, z: 3.45, r: 0.72 };
export const MAT = { x: -7.2, z: 3.36, cols: 5, rows: 2, cell: 0.84, thick: 0.05, tile: 0.1 };
export const STACK = { x: -2.85, z: 3.36 };
export const LAMP = { x: 8.1, z: -4 };
export const TUBE = new CatmullRomCurve3([
  [-3.3, 0.24, -3.2], [-5, 0.3, -3.75], [-7.6, 0.35, -3.8], [-8.6, 1.2, -3.6],
  [-8.7, 3.4, -3.2], [-8.4, 4.75, -2.85], [-7.75, 4.75, -2.7],
].map(p => new Vector3(...p)));

const UP = new Vector3(0, 1, 0);
const v1 = new Vector3(), v2 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const quat = o => new Quaternion(o.x, o.y, o.z, o.w);

// Edges run north, east, south, west: g grass, w river, t track.
export const TILES = ['wgwg', 'wwgg', 'wwwg', 'tgtg', 'ttgg', 'tttt', 'wtwt', 'gggg', 'wggg', 'tttg'];
export const cellPos = i => ({ x: MAT.x + (i % MAT.cols) * MAT.cell, z: MAT.z + Math.floor(i / MAT.cols) * MAT.cell });

// Where every loose toy lives when the desk is tidy.
export function homes() {
  const list = [];
  const add = (kind, x, y, z, extra = {}, yaw = 0) => list.push({ kind, x, y, z, yaw, ...extra });
  const wallX = 0.6, wallZ = -2.6;
  const row = (words, y) => {
    let x = wallX - 3 * BLOCK;
    for (const text of words) {
      const w = text.length > 1 ? 2 * BLOCK : BLOCK;
      add('block', x + w / 2, y, wallZ, { text, w });
      x += w;
    }
  };
  row(['the', 'D', 'E', 'S', 'K'], BLOCK / 2);
  row(['R', 'A', 'T', 'T', 'L', 'E'], BLOCK * 1.5 + 0.004);

  const path = t => [-1.7 + 6.6 * t, 1.05 + 0.95 * Math.sin(t * Math.PI * 2)];
  for (let i = 0, t = 0; t <= 1; i++) {
    const [x, z] = path(t), [x2, z2] = path(t + 0.001);
    const slope = Math.hypot(x2 - x, z2 - z) / 0.001;
    add('domino', x, DOMINO.y / 2, z, { index: i }, -Math.atan2(z2 - z, x2 - x));
    t += 0.42 / slope;
  }
  for (let i = 0; i < 7; i++) {
    add('marble', TRAY.x - 0.48 + 0.46 * (i % 3), MARBLE + 0.1 + 0.42 * Math.floor(i / 6), TRAY.z - 0.25 + 0.48 * (Math.floor(i / 3) % 2), { index: i });
  }
  add('roly', -3.1, 0.6, 0.55, { index: 0 }, 0.35);
  add('roly', 2.95, 0.6, 3.4, { index: 1 }, -0.3);
  add('jelly', -1.6, 0.5, 2.9, { index: 0 });
  add('jelly', -0.55, 0.38, 3.5, { index: 1, r: 0.38 });
  add('drum', 4.7, 0.45, 3.2, { index: 0 });
  add('drum', 5.9, 0.45, 3.2, { index: 1 });
  add('arch', 5.3, 0.9 + 0.404, 3.2, { index: 0 });
  add('wedge', 5.3, 0.9 + 0.8 + 0.258, 3.2, { index: 0 });
  for (let i = 0; i < 3; i++) add('meeple', STACK.x - 0.05 + i * 0.42, 0.29, 4.3, { index: i });
  return list;
}

function shapesFor(h) {
  const C = RAPIER.ColliderDesc;
  const rounded = (x, y, z, r = 0.03) => C.roundCuboid(x / 2 - r, y / 2 - r, z / 2 - r, r);
  switch (h.kind) {
    case 'block': return [rounded(h.w, BLOCK, BLOCK).setDensity(0.8).setFriction(0.65).setRestitution(0.12)];
    case 'domino': return [rounded(DOMINO.x, DOMINO.y, DOMINO.z, 0.015).setDensity(1.6).setFriction(0.32).setRestitution(0.1)];
    case 'marble': return [C.ball(MARBLE).setDensity(3).setFriction(0.35).setRestitution(0.42)];
    case 'jelly': return [C.ball(h.r ?? 0.5).setDensity(0.7).setFriction(0.9).setRestitution(0.78)];
    case 'drum': return [C.roundCylinder(0.42, 0.3, 0.03).setDensity(0.8).setFriction(0.65).setRestitution(0.12)];
    case 'arch': return [
      rounded(1.7, 0.35, 0.7).setTranslation(0, 0.225, 0),
      rounded(0.42, 0.8, 0.7).setTranslation(-0.64, 0, 0),
      rounded(0.42, 0.8, 0.7).setTranslation(0.64, 0, 0),
    ].map(c => c.setDensity(0.6).setFriction(0.65).setRestitution(0.12));
    case 'wedge': return [C.convexHull(new Float32Array([
      -0.8, -0.25, -0.35, 0.8, -0.25, -0.35, 0, 0.35, -0.35, -0.8, -0.25, 0.35, 0.8, -0.25, 0.35, 0, 0.35, 0.35,
    ])).setDensity(0.7).setFriction(0.65).setRestitution(0.12)];
    case 'meeple': return [
      rounded(0.34, 0.3, 0.2, 0.02).setTranslation(0, -0.13, 0).setDensity(2),
      C.ball(0.13).setTranslation(0, 0.15, 0).setDensity(0.6),
    ].map(c => c.setFriction(0.7).setRestitution(0.1));
    // Weightless shell; the mass sits low in the belly, which is what makes it stand back up.
    case 'roly': return [
      C.ball(0.6).setDensity(0).setFriction(0.9).setRestitution(0.3),
      C.ball(0.4).setTranslation(0, 0.62, 0).setDensity(0).setFriction(0.5).setRestitution(0.3),
    ];
  }
}
const HALF = { block: 0.4, domino: 0.475, marble: 0.2, jelly: 0.5, drum: 0.45, arch: 0.4, wedge: 0.25, roly: 0.6, meeple: 0.28 };
const ROUND = new Set(['marble', 'jelly']);

export async function createSim(emit = () => {}) {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = STEP;
  world.numSolverIterations = 6;
  const queue = new RAPIER.EventQueue(true);
  const C = RAPIER.ColliderDesc, B = RAPIER.RigidBodyDesc;
  const owner = new Map(); // collider handle -> what the pointer is touching
  const items = new Set();

  const fixed = world.createRigidBody(B.fixed());
  const solid = (desc, tag, x, y, z) => {
    const c = world.createCollider(desc.setTranslation(x, y, z).setFriction(desc.friction ?? 0.6), fixed);
    if (tag) owner.set(c.handle, tag);
    return c;
  };
  const kinematic = (desc, tag, x, y, z) => {
    const body = world.createRigidBody(B.kinematicPositionBased().setTranslation(x, y, z));
    const c = world.createCollider(desc, body);
    owner.set(c.handle, tag);
    return body;
  };

  solid(C.cuboid(DESK.x, DESK.thick / 2, DESK.z), null, 0, -DESK.thick / 2, 0).setFriction(0.7);
  solid(C.cuboid(20, 15, 0.5), null, 0, 5, WALL_Z - 0.5);

  // Chime stairs
  const bars = [];
  const tiltQ = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), STAIRS.tilt);
  for (let i = 0; i < STAIRS.count; i++) {
    const c = solid(C.cuboid(0.29, 0.045, 0.3).setRotation(tiltQ), { type: 'bar', i }, STAIRS.x + i * STAIRS.dx, STAIRS.y - i * STAIRS.dy, STAIRS.z);
    c.setRestitution(STAIRS.bounce);
    c.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min);
    c.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    bars.push(c);
  }
  const n = STAIRS.count - 1;
  const slope = Math.atan2(-STAIRS.dy, STAIRS.dx);
  const slopeQ = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), slope);
  for (const s of [-1, 1]) {
    // Taller than the visible rail so a lively marble never hops out sideways.
    solid(C.cuboid(2.85, 0.55, 0.03).setRotation(slopeQ), null, STAIRS.x + n * STAIRS.dx / 2, STAIRS.y - n * STAIRS.dy / 2 + 0.35, STAIRS.z + s * 0.33);
  }
  solid(C.cuboid(0.03, 0.5, 0.33), null, STAIRS.x - 0.42, STAIRS.y + 0.4, STAIRS.z);

  // Tray
  const { hx, hz, wall } = TRAY;
  solid(C.cuboid(hx, 0.04, hz), null, TRAY.x, 0.04, TRAY.z);
  for (const s of [-1, 1]) {
    solid(C.cuboid(0.04, wall / 2, hz), null, TRAY.x + s * hx, wall / 2, TRAY.z);
    solid(C.cuboid(hx, wall / 2, 0.04), null, TRAY.x, wall / 2, TRAY.z + s * hz);
  }
  solid(C.cuboid(0.03, TRAY.guard / 2, hz), null, TRAY.x + hx, TRAY.guard / 2, TRAY.z);
  solid(C.cylinder(0.2, 0.36), { type: 'pump' }, PUMP.x, 0.2, PUMP.z);
  solid(C.cylinder(0.16, BUTTON.r + 0.14), { type: 'button' }, BUTTON.x, 0.16, BUTTON.z);
  solid(C.cylinder(0.12, BUTTON.r), { type: 'button' }, BUTTON.x, 0.4, BUTTON.z);

  // Tile mat: tap a square to lay a tile, tap the tile to turn it.
  const cells = Array.from({ length: MAT.cols * MAT.rows }, (_, i) => {
    const { x, z } = cellPos(i), h = MAT.cell / 2;
    solid(C.cuboid(h, MAT.thick / 2, h), { type: 'cell', i }, x, MAT.thick / 2, z);
    const collider = solid(C.cuboid(h - 0.02, MAT.tile / 2, h - 0.02), { type: 'cell', i }, x, MAT.thick + MAT.tile / 2, z);
    collider.setEnabled(false);
    return { i, collider, tile: null, turns: 0 };
  });
  solid(C.cuboid(0.4, 0.3, 0.4), { type: 'stack' }, STACK.x, 0.3, STACK.z);

  // Lamp
  solid(C.cylinder(0.12, 0.75), { type: 'lamp' }, LAMP.x, 0.12, LAMP.z);
  solid(C.cylinder(2.3, 0.12), { type: 'lamp' }, LAMP.x, 2.4, LAMP.z);
  solid(C.ball(1.05), { type: 'lamp' }, LAMP.x - 2.1, 4.05, LAMP.z + 0.7);

  // Newton's cradle. Equal elastic balls trade velocities, which is identical to them passing
  // through each other: simulate five free pendulums and keep them sorted. No drift, ever.
  solid(C.cuboid(1.9, 0.1, 0.8), null, CRADLE.x, 0.1, CRADLE.z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid(C.cylinder(1.2, 0.05), null, CRADLE.x + sx * 1.75, 1.35, CRADLE.z + sz * 0.65);
  const balls = Array.from({ length: 5 }, (_, i) => ({ a: 0, w: 0, i }));
  const ballPos = (i, a, out = new Vector3()) => out.set(
    CRADLE.x + (i - 2) * CRADLE.r * 2 + Math.sin(a) * CRADLE.length,
    CRADLE.pivot - Math.cos(a) * CRADLE.length, CRADLE.z);
  const ballBodies = balls.map((b, i) => kinematic(C.ball(CRADLE.r).setRestitution(0.8), { type: 'ball', i }, ...ballPos(i, 0).toArray()));

  // Turntable
  const disc = { angle: 0, w: 0.5, body: null };
  disc.body = world.createRigidBody(B.kinematicVelocityBased().setTranslation(DISC.x, 0.16 + DISC.h / 2, DISC.z));
  owner.set(world.createCollider(C.cylinder(DISC.h / 2, DISC.r).setFriction(1), disc.body).handle, { type: 'disc' });
  solid(C.cylinder(0.08, 0.9), { type: 'disc' }, DISC.x, 0.08, DISC.z);

  // Wobble bird: a stack of rings on one lazy 2D spring
  const totem = { x: 0, z: 0, vx: 0, vz: 0, parts: [] };
  const totemAt = (t, out = new Vector3()) => {
    const k = t ** 1.7;
    return out.set(TOTEM.x + totem.x * k, 0.2 + t * TOTEM.height - (totem.x ** 2 + totem.z ** 2) * 0.24 * t * t, TOTEM.z + totem.z * k);
  };
  for (const [t, r] of [[0.08, 0.62], [0.35, 0.54], [0.62, 0.45], [1, 0.46]]) {
    const body = kinematic(C.ball(r).setRestitution(0.6).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), { type: 'totem' }, ...totemAt(t).toArray());
    totem.parts.push({ t, body });
  }

  const sim = { world, items, balls, ballPos, disc, totem, totemAt, bars, cells, held: null, time: 0, tidying: null };

  function spawn(h, extra = false) {
    const q = new Quaternion().setFromAxisAngle(UP, h.yaw ?? 0);
    const desc = B.dynamic().setTranslation(h.x, h.y, h.z).setRotation(q)
      .setAngularDamping(h.kind === 'marble' ? 0.5 : h.kind === 'roly' ? 0.7 : 0.35).setLinearDamping(0.04)
      .setCcdEnabled(h.kind === 'marble' || h.kind === 'domino');
    if (h.kind === 'roly') desc.setAdditionalMassProperties(1.1, { x: 0, y: -0.34, z: 0 }, { x: 0.13, y: 0.1, z: 0.13 }, { x: 0, y: 0, z: 0, w: 1 });
    const body = world.createRigidBody(desc);
    const item = {
      ...h, extra, body, home: { p: new Vector3(h.x, h.y, h.z), q },
      half: h.r ?? HALF[h.kind], p: new Vector3(h.x, h.y, h.z), q: q.clone(), pp: new Vector3(h.x, h.y, h.z), pq: q.clone(),
      v: new Vector3(), quiet: 0, squash: 0, squashV: 0, axis: UP.clone(),
    };
    for (const s of shapesFor(h)) owner.set(world.createCollider(s, body).handle, { type: 'item', item });
    items.add(item);
    return item;
  }
  function remove(item) {
    for (let i = 0; i < item.body.numColliders(); i++) owner.delete(item.body.collider(i).handle);
    world.removeRigidBody(item.body);
    items.delete(item);
    if (sim.held?.item === item) sim.held = null;
    emit('remove', { item });
  }

  // ---- pointer ----
  sim.pick = (origin, dir, radius = 0) => {
    const ray = new RAPIER.Ray(origin, dir);
    const hit = world.castRay(ray, 60, true);
    let tag = hit && owner.get(hit.collider.handle);
    let distance = hit?.timeOfImpact ?? 60;
    if (!tag && radius) {
      const fat = world.castShape(origin, { x: 0, y: 0, z: 0, w: 1 }, dir, new RAPIER.Ball(radius), 0, distance, true,
        undefined, undefined, undefined, undefined, c => owner.has(c.handle));
      if (fat) { tag = owner.get(fat.collider.handle); distance = fat.time_of_impact; }
    }
    return { tag: tag ?? null, point: new Vector3().copy(dir).multiplyScalar(distance).add(origin) };
  };

  // Pose the toy settles into while carried: upright, and square to the desk for blocks.
  function carryPose(item) {
    const q = quat(item.body.rotation());
    if (ROUND.has(item.kind)) return null;
    let best = new Vector3(0, 1, 0).applyQuaternion(q);
    if (item.kind === 'block') {
      for (const a of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const w = new Vector3(...a).applyQuaternion(q);
        if (w.y > best.y) best = w;
      }
    }
    q.premultiply(q1.setFromUnitVectors(best, UP));
    if (item.kind === 'block') {
      v1.set(1, 0, 0).applyQuaternion(q);
      if (Math.abs(v1.y) > 0.7) v1.set(0, 0, 1).applyQuaternion(q);
      const yaw = Math.atan2(-v1.z, v1.x);
      q.premultiply(q1.setFromAxisAngle(UP, Math.round(yaw / (Math.PI / 2)) * Math.PI / 2 - yaw));
    }
    return q;
  }
  // A held toy moves on an upright sheet facing the viewer, so up on screen is up in the air.
  sim.grab = (item, origin, dir, view = dir) => {
    item.hop = null;
    item.body.wakeUp();
    const face = new Vector3(view.x, 0, view.z).normalize();
    const reach = v1.copy(item.p).sub(origin).dot(face) / dir.dot(face);
    const h = { item, target: item.p.clone(), pose: carryPose(item), face, anchor: item.p.clone(), offset: new Vector3() };
    h.offset.copy(dir).multiplyScalar(-reach).sub(origin).add(item.p); // keep hold of the spot that was grabbed
    sim.held = h;
  };
  sim.carry = (origin, dir, slide = false) => {
    const h = sim.held;
    if (!h) return;
    const floor = h.item.half + 0.1, along = dir.dot(h.face);
    const level = y => (y - h.offset.y - origin.y) / dir.y;
    if (slide && dir.y < -0.05) { // keep the height, cross the desk instead
      h.anchor.copy(dir).multiplyScalar(level(h.target.y)).add(origin).add(h.offset);
      h.anchor.z = clamp(h.anchor.z, -DESK.z + 0.4, DESK.z - 0.2);
    }
    if (along < 0.05) return;
    let t = v1.copy(h.anchor).sub(h.offset).sub(origin).dot(h.face) / along;
    // Pointing below the desktop brings the toy toward you along the desk.
    if (origin.y + dir.y * t + h.offset.y < floor && dir.y < 0) t = level(floor);
    h.target.copy(dir).multiplyScalar(t).add(origin).add(h.offset);
    h.target.set(clamp(h.target.x, -DESK.x + 0.2, DESK.x - 0.2), clamp(h.target.y, floor, 7.5), clamp(h.target.z, -DESK.z + 0.4, DESK.z - 0.1));
  };
  // Positive is away from the viewer. Starts from where the toy is, not from where it was picked up.
  sim.push = distance => {
    const h = sim.held;
    if (!h) return;
    h.anchor.copy(h.target).addScaledVector(h.face, distance);
    h.anchor.z = clamp(h.anchor.z, -DESK.z + 0.4, DESK.z - 0.2);
  };
  // Height of whatever the held toy would land on
  sim.below = () => {
    const { item } = sim.held, r = Math.min(0.2, item.half * 0.6);
    const hit = world.castShape(item.p, { x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: -1, z: 0 }, new RAPIER.Ball(r), 0, 12, true, undefined, undefined, undefined, item.body);
    return hit ? item.p.y - hit.time_of_impact - r : null;
  };
  sim.turn = angle => sim.held?.pose?.premultiply(q1.setFromAxisAngle(UP, angle));
  sim.release = () => {
    const h = sim.held;
    sim.held = null;
    if (!h) return;
    const v = v1.copy(h.item.body.linvel()).clampLength(0, 17);
    // A quick flick up the screen is a throw into the scene, not just into the air.
    if (v.y > 4) { v.addScaledVector(h.face, (v.y - 4) * 0.8); v.y = 4 + (v.y - 4) * 0.6; }
    h.item.body.setLinvel(v, true);
  };
  sim.poke = (item, point, dir) => {
    const m = item.body.mass();
    v1.set(dir.x, 0, dir.z).normalize();
    if (item.kind === 'domino') {
      // Dominoes tip along their thin side, toward the rest of the row if it is only on one side.
      const axis = new Vector3(1, 0, 0).applyQuaternion(item.q);
      let ahead = 0, behind = 0;
      for (const o of items) {
        if (o === item || o.kind !== 'domino' || o.p.distanceTo(item.p) > 0.85) continue;
        if (v2.copy(o.p).sub(item.p).dot(axis) > 0) ahead++; else behind++;
      }
      const sign = !ahead !== !behind ? (ahead ? 1 : -1) : Math.sign(v1.dot(axis)) || 1;
      v1.copy(axis).multiplyScalar(sign);
    }
    v1.multiplyScalar(m * (item.kind === 'domino' ? 1.6 : 3.4));
    v1.y = m * (item.kind === 'jelly' ? 6 : 0.4);
    item.body.applyImpulseAtPoint(v1, point, true);
    emit('hit', { item, speed: 2.4 });
  };

  // ---- fixed toys ----
  sim.pullBall = (i, x) => {
    const a = Math.asin(clamp((x - (CRADLE.x + (i - 2) * CRADLE.r * 2)) / CRADLE.length, -0.84, 0.84));
    sim.pull = { i, a };
  };
  sim.dropBalls = () => { sim.pull = null; };
  sim.leanTotem = (x, z) => {
    v1.set(x - TOTEM.x, 0, z - TOTEM.z).clampLength(0, TOTEM.reach);
    sim.lean = { x: v1.x, z: v1.z };
  };
  sim.freeTotem = () => { sim.lean = null; };
  sim.rattle = power => {
    for (const it of items) {
      if (!it.body.isEnabled()) continue;
      const v = it.body.linvel(), w = it.body.angvel(), k = power * (0.75 + Math.random() * 0.5);
      it.body.setLinvel({ x: v.x + (Math.random() - 0.5) * 3 * k, y: v.y + 8.5 * k, z: v.z + (Math.random() - 0.4) * 3 * k }, true);
      it.body.setAngvel({ x: w.x + (Math.random() - 0.5) * 9 * k, y: w.y + (Math.random() - 0.5) * 6 * k, z: w.z + (Math.random() - 0.5) * 9 * k }, true);
    }
    totem.vx += (Math.random() - 0.5) * 22 * power; totem.vz += 12 * power;
    balls[0].w -= 3.2 * power;
    disc.w += 5 * power;
  };
  sim.pump = () => {
    if (sim.tidying) return false;
    const near = [...items].filter(it => it.kind === 'marble' && !it.tube && it !== sim.held?.item)
      .sort((a, b) => a.p.distanceToSquared(TUBE.points[0]) - b.p.distanceToSquared(TUBE.points[0]))[0];
    if (!near) return false;
    near.body.setEnabled(false);
    near.tube = { t: 0, from: near.p.clone() };
    return true;
  };

  // ---- tiles ----
  const edge = (c, side) => TILES[c.tile][(side - c.turns % 4 + 4) % 4];
  // How many laid neighbors this tile touches, and whether every shared edge continues.
  sim.fit = c => {
    const col = c.i % MAT.cols, row = Math.floor(c.i / MAT.cols);
    let touching = 0, matched = 0;
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dz], side) => {
      const x = col + dx, z = row + dz;
      const o = x >= 0 && x < MAT.cols && z >= 0 && z < MAT.rows ? cells[z * MAT.cols + x] : null;
      if (!o || o.tile == null) return;
      touching++;
      if (edge(c, side) === edge(o, (side + 2) % 4)) matched++;
    });
    return { touching, matched };
  };
  const shuffled = () => TILES.map((_, i) => i).sort(() => Math.random() - 0.5);
  let deck = shuffled();
  sim.nextTile = () => deck[deck.length - 1];
  sim.tapCell = i => {
    const c = cells[i];
    if (c.tile == null) {
      c.tile = deck.pop();
      c.turns = 0;
      if (!deck.length) deck = shuffled();
      c.collider.setEnabled(true);
      sim.lastCell = c;
      emit('lay', { cell: c, ...sim.fit(c) });
    } else {
      c.turns++;
      sim.lastCell = c;
      emit('turn', { cell: c, ...sim.fit(c) });
    }
    for (const it of items) it.body.wakeUp();
  };
  sim.clearTiles = () => {
    const had = cells.filter(c => c.tile != null);
    for (const c of had) { c.tile = null; c.turns = 0; c.collider.setEnabled(false); }
    sim.lastCell = null;
    for (const it of items) it.body.wakeUp();
    if (had.length) emit('lift', { cells: had });
  };
  // Tap a meeple and it hops onto the tile you touched last.
  sim.hop = item => {
    if (!sim.lastCell || item.fly) return false;
    const { x, z } = cellPos(sim.lastCell.i);
    const time = 0.52, p = item.body.translation(), y = MAT.thick + MAT.tile + item.half + 0.02;
    item.body.setRotation(carryPose(item), true);
    item.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    item.body.setLinvel({ x: (x - p.x) / time, y: (y - p.y) / time + GRAVITY * time / 2, z: (z - p.z) / time }, true);
    item.hop = { until: sim.time + time, x, y, z };
    return true;
  };

  // ---- tidy ----
  sim.tidy = (fromSky = false) => {
    if (sim.tidying) return;
    sim.release();
    sim.clearTiles();
    for (const it of [...items]) if (it.extra) remove(it);
    const order = [...items].sort((a, b) => a.home.p.y - b.home.p.y || a.home.p.x - b.home.p.x);
    order.forEach((it, i) => {
      it.body.setEnabled(false);
      it.tube = it.hop = null;
      it.fly = { delay: i * (fromSky ? 0.03 : 0.02), t: 0, landed: false, p: it.p.clone(), q: it.q.clone() };
      if (fromSky) {
        it.fly.p.copy(it.home.p).add(v1.set((Math.random() - 0.5) * 2, 9 + Math.random() * 2, 0));
        it.fly.q.setFromAxisAngle(v1.set(Math.random(), Math.random(), Math.random()).normalize(), 2.5);
        it.p.copy(it.fly.p); it.pp.copy(it.p);
      }
      it.fly.arc = fromSky ? 0 : 1.2 + it.fly.p.distanceTo(it.home.p) * 0.25;
    });
    totem.vx += 3;
    sim.tidying = order;
  };
  function stepTidy() {
    let done = true;
    for (const it of sim.tidying) {
      const f = it.fly;
      f.t += STEP;
      const u = clamp((f.t - f.delay) / 0.55, 0, 1);
      const e = 1 - (1 - u) ** 3;
      it.p.lerpVectors(f.p, it.home.p, e);
      it.p.y += Math.sin(Math.PI * e) * f.arc;
      it.q.slerpQuaternions(f.q, it.home.q, e);
      if (u < 1) done = false;
      else if (!f.landed) { f.landed = true; it.squashV = 5; emit('land', { item: it, i: sim.tidying.indexOf(it), n: sim.tidying.length }); }
    }
    if (done) {
      for (const it of sim.tidying) {
        it.body.setTranslation(it.home.p, false);
        it.body.setRotation(it.home.q, false);
        it.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
        it.body.setAngvel({ x: 0, y: 0, z: 0 }, false);
        it.v.set(0, 0, 0);
        it.quiet = sim.time + 0.3;
        it.fly = null;
        it.body.setEnabled(true);
      }
      sim.tidying = null;
      emit('tidy', {});
    }
  }

  // ---- extra toys ----
  const DROPS = ['jelly', 'block', 'marble', 'drum', 'roly', 'arch', 'wedge', 'marble'];
  let drops = 0;
  sim.drop = () => {
    const extras = [...items].filter(it => it.extra);
    if (extras.length >= 28) remove(extras[0]);
    const kind = DROPS[drops++ % DROPS.length];
    const h = { kind, x: -1 + Math.random() * 5, y: 6.5, z: 0.4 + Math.random() * 2, yaw: Math.random() * 6, index: drops };
    if (kind === 'block') Object.assign(h, { text: '!?&*'[drops % 4], w: BLOCK });
    if (kind === 'jelly') h.r = 0.34 + Math.random() * 0.3;
    const item = spawn(h, true);
    item.body.setAngvel({ x: Math.random() * 6 - 3, y: 2, z: Math.random() * 6 - 3 }, true);
    return item;
  };

  // ---- step ----
  function stepCradle() {
    const pull = sim.pull;
    for (const b of balls) {
      b.w -= (GRAVITY / CRADLE.length) * Math.sin(b.a) * STEP;
      b.w *= 1 - 0.07 * STEP;
      b.a += b.w * STEP;
    }
    let clack = 0;
    for (let i = 1; i < 5; i++) for (let j = i; j > 0 && balls[j - 1].a > balls[j].a; j--) {
      clack = Math.max(clack, Math.abs(balls[j - 1].w - balls[j].w));
      [balls[j - 1], balls[j]] = [balls[j], balls[j - 1]];
    }
    if (pull) {
      balls.forEach((b, i) => {
        if (i === pull.i || (i < pull.i ? b.a > pull.a : b.a < pull.a)) { b.a = pull.a; b.w = 0; }
      });
    }
    if (clack > 0.12) emit('clack', { speed: clack * CRADLE.length });
    balls.forEach((b, i) => ballBodies[i].setNextKinematicTranslation(ballPos(i, b.a, v1)));
  }
  function stepDisc() {
    if (sim.spin != null) disc.w += (clamp(sim.spin, -26, 26) - disc.w) * 0.25;
    else disc.w -= disc.w * 0.28 * STEP + Math.sign(disc.w) * Math.min(Math.abs(disc.w), 0.12 * STEP);
    const before = Math.floor(disc.angle / (Math.PI / 8));
    disc.angle += disc.w * STEP;
    if (Math.floor(disc.angle / (Math.PI / 8)) !== before) emit('tick', { speed: Math.abs(disc.w) });
    disc.body.setAngvel({ x: 0, y: disc.w, z: 0 }, true);
  }
  function stepTotem() {
    if (sim.lean) {
      const nx = totem.x + (sim.lean.x - totem.x) * 0.16, nz = totem.z + (sim.lean.z - totem.z) * 0.16;
      totem.vx = (nx - totem.x) / STEP; totem.vz = (nz - totem.z) / STEP;
      totem.x = nx; totem.z = nz;
    } else {
      const k = 190;
      totem.vx += (-k * totem.x - 1.7 * totem.vx) * STEP;
      totem.vz += (-k * totem.z - 1.7 * totem.vz) * STEP;
      totem.x += totem.vx * STEP; totem.z += totem.vz * STEP;
      const len = Math.hypot(totem.x, totem.z);
      if (len > TOTEM.reach) { totem.x *= TOTEM.reach / len; totem.z *= TOTEM.reach / len; totem.vx *= 0.7; totem.vz *= 0.7; }
    }
    for (const p of totem.parts) p.body.setNextKinematicTranslation(totemAt(p.t, v1));
  }
  function stepHeld() {
    const { item, target, pose } = sim.held;
    const b = item.body;
    b.wakeUp();
    v1.copy(target).sub(b.translation()).multiplyScalar(16).clampLength(0, 28);
    v2.copy(b.linvel());
    v2.y -= GRAVITY * STEP; // about to be added by the solver
    v1.sub(v2).clampLength(0, 420 * STEP); // finite strength, so toys shove instead of tunneling
    v2.add(v1);
    v2.y += 2 * GRAVITY * STEP;
    b.setLinvel(v2, true);
    if (pose) {
      q1.copy(pose).multiply(q2.copy(b.rotation()).invert());
      if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
      const s = Math.sqrt(1 - Math.min(1, q1.w * q1.w));
      const a = 2 * Math.acos(Math.min(1, q1.w));
      v1.set(q1.x, q1.y, q1.z).multiplyScalar(s > 1e-4 ? (a / s) * 13 : 0);
      b.setAngvel(v1, true);
    } else b.setAngvel(v1.copy(b.angvel()).multiplyScalar(0.985), true);
  }

  sim.step = () => {
    sim.time += STEP;
    for (const it of items) { it.pp.copy(it.p); it.pq.copy(it.q); }
    stepCradle(); stepDisc(); stepTotem();
    if (sim.held) stepHeld();
    if (sim.tidying) stepTidy();
    world.step(queue);
    queue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const a = owner.get(h1), b = owner.get(h2);
      const thing = a?.item ? a : b, other = thing === a ? b : a;
      if (!thing?.item || !other) return;
      const speed = thing.item.v.length();
      if (other.type === 'bar') emit('chime', { i: other.i, speed });
      if (other.type === 'totem' && speed > 1 && !sim.lean) {
        totem.vx += thing.item.v.x * 0.8; totem.vz += thing.item.v.z * 0.8;
        emit('boing', { speed });
      }
    });

    let rolling = 0;
    for (const it of [...items]) {
      if (it.tube) {
        const t = it.tube;
        t.t += STEP / 1.1;
        if (t.t < 0.12) it.p.lerpVectors(t.from, TUBE.points[0], t.t / 0.12);
        else TUBE.getPointAt(Math.min(1, ((t.t - 0.12) / 0.88) ** 1.3), it.p);
        if (t.t >= 1) {
          it.body.setTranslation(it.p, true);
          it.body.setLinvel({ x: 0.5, y: 0, z: 0 }, true);
          it.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
          it.body.setEnabled(true);
          it.v.set(0.5, 0, 0);
          it.tube = null;
          emit('pop', { item: it });
        }
      } else if (!it.fly && !it.body.isSleeping()) {
        it.p.copy(it.body.translation());
        it.q.copy(it.body.rotation());
        v1.copy(it.body.linvel());
        // A sudden change of velocity is a hit, whatever caused it.
        v2.copy(v1).sub(it.v);
        v2.y += GRAVITY * STEP;
        const jolt = v2.length();
        it.v.copy(v1);
        if (it.hop && sim.time >= it.hop.until) {
          it.body.setTranslation(it.hop, true);
          it.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          it.hop = null;
        }
        if (jolt > 0.55 && sim.time > it.quiet && sim.held?.item !== it) {
          it.quiet = sim.time + 0.06;
          emit('hit', { item: it, speed: jolt });
        }
        if (it.kind === 'jelly' && jolt > 0.4) {
          it.axis.copy(v2).normalize();
          it.squashV += Math.min(jolt, 12) * 0.9;
        }
        if (it.kind === 'marble' && Math.abs(v1.y) < 0.4) rolling += Math.min(6, Math.hypot(v1.x, v1.z));
        if (it.p.y < -7) {
          if (it.extra) { remove(it); continue; }
          // Fell off the desk: drop it back in from above.
          it.body.setTranslation({ x: clamp(it.home.p.x, -6, 6), y: 7, z: 2.2 }, true);
          it.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          it.p.copy(it.body.translation()); it.pp.copy(it.p); it.v.set(0, 0, 0);
        }
      }
      it.squashV += (-420 * it.squash - 9 * it.squashV) * STEP;
      it.squash = clamp(it.squash + it.squashV * STEP, -0.4, 0.45);
    }
    sim.rolling = rolling;
  };

  for (const h of homes()) spawn(h);
  return sim;
}
