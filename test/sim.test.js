import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim, STAIRS, STEP, GRAVITY, CRADLE, DESK, cellPos } from '../src/sim.js';

const run = (sim, s) => { for (let i = 0; i < s / STEP; i++) sim.step(); };
const of = (sim, kind) => [...sim.items].filter(i => i.kind === kind);
const up = it => new Vector3(0, 1, 0).applyQuaternion(it.q).y;

test('a tidy desk stays put', async () => {
  const sim = await createSim();
  run(sim, 5);
  for (const it of sim.items) assert.ok(it.p.distanceTo(it.home.p) < (it.kind === 'marble' ? 0.8 : 0.06), `${it.kind} ${it.text ?? it.index} drifted ${it.p.distanceTo(it.home.p)}`);
});

test('one poke topples every domino', async () => {
  const sim = await createSim();
  run(sim, 0.5);
  const d = of(sim, 'domino');
  sim.poke(d[0], d[0].p.clone().setY(0.9), new Vector3(-0.3, -0.5, -0.8));
  run(sim, 5);
  const standing = d.filter(i => up(i) > 0.9).map(i => i.index);
  assert.deepEqual(standing, []);
});

test('a pumped marble plays the stairs and lands in the tray', async () => {
  const notes = [];
  const sim = await createSim((e, d) => e === 'chime' && notes.push(d.i));
  for (let k = 0; k < 4; k++) {
    notes.length = 0;
    run(sim, 0.5);
    assert.ok(sim.pump());
    run(sim, 6);
    assert.equal(new Set(notes).size, STAIRS.count, `run ${k} played ${notes}`);
    assert.ok(of(sim, 'marble').every(m => m.p.x > -3.7 && m.p.x < -2 && m.p.y < 0.9), `run ${k} lost a marble`);
  }
});

test('cradle keeps its energy and returns the same number of balls', async () => {
  const sim = await createSim();
  sim.pullBall(1, CRADLE.x - 4); // carries balls 0 and 1
  run(sim, 0.1);
  sim.dropBalls();
  const energy = () => sim.balls.reduce((e, b) => e + 0.5 * (b.w * CRADLE.length) ** 2 + GRAVITY * CRADLE.length * (1 - Math.cos(b.a)), 0);
  const e0 = energy();
  let right = 0;
  for (let i = 0; i < 1.5 / STEP; i++) { sim.step(); right = Math.max(right, sim.balls.filter(b => b.a > 0.6).length); }
  assert.equal(right, 2);
  assert.ok(energy() > e0 * 0.7 && energy() < e0 * 1.02);
});

test('roly-polies stand back up', async () => {
  const sim = await createSim();
  const r = of(sim, 'roly')[0];
  r.body.setAngvel({ x: 0, y: 0, z: 7 }, true);
  let low = 1;
  for (let i = 0; i < 9 / STEP; i++) { sim.step(); low = Math.min(low, up(r)); }
  assert.ok(low < 0.8, `barely moved ${low}`);
  assert.ok(up(r) > 0.97, `still leaning ${up(r)}`);
});

test('a carried block hovers over the wall and stacks where it is dropped', async () => {
  const sim = await createSim();
  run(sim, 0.3);
  const drum = of(sim, 'drum')[0], wedge = of(sim, 'wedge')[0];
  const block = of(sim, 'block').find(b => b.text === 'R');
  sim.grab(block);
  const from = new Vector3(0, 9, 14);
  const dir = new Vector3(3.9, 0.6, -0.3).sub(from).normalize();
  for (let i = 0; i < 1.5 / STEP; i++) { sim.carry(from, dir); sim.step(); }
  sim.release();
  run(sim, 2);
  assert.ok(up(block) > 0.99 && Math.abs(block.p.y - 0.4) < 0.05, `landed at ${block.p.toArray()}`);
  assert.ok(drum.p.distanceTo(drum.home.p) < 0.1 && wedge.p.distanceTo(wedge.home.p) < 0.1);
});

test('rattling, dropping and tidying always puts the desk back', async () => {
  const sim = await createSim();
  for (let i = 0; i < 40; i++) { sim.drop(); run(sim, 0.05); }
  sim.rattle(1);
  run(sim, 3);
  sim.tidy();
  run(sim, 4);
  assert.equal(sim.tidying, null);
  for (const it of sim.items) {
    assert.ok(!it.extra);
    assert.ok(Math.abs(it.p.x) < DESK.x && it.p.distanceTo(it.home.p) < (it.kind === 'marble' ? 0.8 : 0.06), `${it.kind} not home`);
  }
});

test('tiles lay, turn, match and clear; a meeple hops on', async () => {
  const seen = [];
  const sim = await createSim((e, d) => seen.push([e, d]));
  run(sim, 0.3);
  sim.tapCell(3);
  assert.notEqual(sim.cells[3].tile, null);
  sim.cells[3].tile = 0; // wgwg: river runs north-south
  sim.tapCell(4);
  sim.cells[4].tile = 0;
  assert.deepEqual(sim.fit(sim.cells[4]), { touching: 1, matched: 1 });
  sim.tapCell(4);
  assert.deepEqual(sim.fit(sim.cells[4]), { touching: 1, matched: 0 });
  const m = of(sim, 'meeple')[0];
  assert.ok(sim.hop(m));
  run(sim, 2);
  assert.ok(up(m) > 0.99 && Math.abs(m.p.y - 0.43) < 0.04, `meeple at ${m.p.toArray()} up ${up(m)}`);
  const c = cellPos(4);
  assert.ok(Math.hypot(m.p.x - c.x, m.p.z - c.z) < 0.15);
  sim.clearTiles();
  assert.ok(sim.cells.every(x => x.tile == null));
  run(sim, 1);
  assert.ok(m.p.y < 0.36);
});
