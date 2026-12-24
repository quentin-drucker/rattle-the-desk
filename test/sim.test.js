import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim, STAIRS, STEP, GRAVITY, CRADLE, DESK, cellPos } from '../src/sim.js';
import { table, TEMPLATES, GROUPS, BIG } from '../src/tables.js';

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

const EYE = new Vector3(0, 13, 18);
const toward = (...p) => new Vector3(...p).sub(EYE).normalize();
const hold = (sim, dir, s = 0.8, slide) => { for (let i = 0; i < s / STEP; i++) { sim.carry(EYE, dir, slide); sim.step(); } };

test('a held toy follows the cursor up, down and sideways', async () => {
  const sim = await createSim();
  run(sim, 0.3);
  const ball = of(sim, 'jelly')[0], { x, y, z } = ball.p;
  sim.grab(ball, EYE, toward(x, y, z), new Vector3(0, -0.6, -1));
  hold(sim, toward(x, 3, z));
  assert.ok(Math.abs(ball.p.y - 3) < 0.1 && Math.abs(ball.p.z - z) < 0.1 && Math.abs(ball.p.x - x) < 0.1, `up went to ${ball.p.toArray()}`);
  hold(sim, toward(x + 1.5, 3, z));
  assert.ok(Math.abs(ball.p.x - x - 1.5) < 0.1 && Math.abs(ball.p.z - z) < 0.1);
  hold(sim, toward(x, 0.6, z + 1)); // below the desk line: comes forward
  assert.ok(ball.p.z > z + 0.7 && ball.p.y < 0.75, `down went to ${ball.p.toArray()}`);
  hold(sim, toward(x, 3, z)); // and the trip is reversible
  assert.ok(Math.abs(ball.p.z - z) < 0.1);
  sim.push(1);
  hold(sim, toward(x, 3, z));
  assert.ok(ball.p.z < z - 0.7, `push went to ${ball.p.toArray()}`);
});

test('a flick upward throws into the scene', async () => {
  const sim = await createSim();
  run(sim, 0.3);
  const ball = of(sim, 'jelly')[0], { x, y, z } = ball.p;
  sim.grab(ball, EYE, toward(x, y, z), new Vector3(0, -0.6, -1));
  for (let i = 0; i < 14; i++) { sim.carry(EYE, toward(x, y + i * 0.2, z)); sim.step(); }
  sim.release();
  assert.ok(ball.body.linvel().z < -2, `z speed ${ball.body.linvel().z}`);
});

test('a carried block stacks where it is let go', async () => {
  const sim = await createSim();
  run(sim, 0.3);
  const blocks = of(sim, 'block'), r = blocks.find(b => b.text === 'R'), e = blocks.find(b => b.text === 'E' && b.p.y > 1);
  sim.grab(r, EYE, toward(r.p.x, r.p.y, r.p.z), new Vector3(0, -0.6, -1));
  hold(sim, toward(r.p.x, 2.6, r.home.p.z));
  hold(sim, toward(e.p.x, 2.6, r.home.p.z), 1.2);
  assert.ok(Math.abs(sim.below() - 1.6) < 0.05);
  sim.release();
  run(sim, 2);
  assert.ok(up(r) > 0.99 && Math.abs(r.p.y - 2) < 0.05, `landed at ${r.p.toArray()}`);
  assert.ok(e.p.distanceTo(e.home.p) < 0.1);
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

const settled = (sim, slack) => {
  for (const it of sim.items) {
    if (['marble', 'balloon'].includes(it.kind)) continue;
    assert.ok(!it.broken, `${sim.plan.id}: ${it.kind} broke by itself`);
    assert.ok(it.p.distanceTo(it.home.p) < slack, `${sim.plan.id}: ${it.kind} ${it.index} drifted ${it.p.distanceTo(it.home.p).toFixed(2)} from ${it.home.p.toArray().map(n => n.toFixed(1))}`);
  }
};
const spread = t => {
  const rects = [...t.plan.map(([k, x, z]) => ({ k, x, z, ...(BIG[k] ?? GROUPS[k]) })), { k: 'button', ...t.button, w: 1.8, d: 1.8 }];
  rects.forEach((a, i) => rects.slice(i + 1).forEach(b => assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2, `${t.id}: ${a.k} ${a.x},${a.z} overlaps ${b.k} ${b.x},${b.z}`)));
};
for (const id of Object.keys(TEMPLATES)) test(`template ${id} stands still`, async () => {
  if (id !== 'toys') spread(table(id)); // the toy desk is packed closer, by hand
  const sim = await createSim(undefined, table(id));
  run(sim, 4);
  settled(sim, 0.12);
  sim.free();
});

test('random tables are repeatable, never overlap and stand still', async () => {
  for (let seed = 1; seed <= 24; seed++) {
    const t = table(`t-${seed}`);
    assert.deepEqual(table(`t-${seed}`), t);
    spread(t);
    const sim = await createSim(undefined, t);
    run(sim, 3);
    settled(sim, 0.12);
    sim.free();
  }
});

test('china breaks when dropped, coins spill, and tidying mends it', async () => {
  const seen = [];
  const sim = await createSim((e, d) => e === 'break' && seen.push(d.item.kind), table('tea'));
  run(sim, 0.5);
  const pig = of(sim, 'pig')[0];
  pig.body.setTranslation({ x: 0, y: 4, z: 2.6 }, true);
  run(sim, 1.5);
  assert.ok(seen.includes('pig'));
  assert.ok(of(sim, 'coin').length >= 9 && of(sim, 'shard').length > 12);
  sim.tidy();
  run(sim, 4);
  assert.equal(of(sim, 'shard').length, 0);
  settled(sim, 0.12);
});

test('wood only shatters when everything is breakable', async () => {
  for (const fragile of ['china', 'all']) {
    const sim = await createSim(undefined, table('siege'));
    sim.setRules({ fragile });
    run(sim, 0.5);
    sim.light(of(sim, 'bomb').at(-1), 0.1);
    run(sim, 2.5);
    assert.equal(of(sim, 'shard').length > 8, fragile === 'all', `${fragile}: ${of(sim, 'shard').length} shards`);
    assert.ok([...sim.items].every(i => i.p.toArray().every(Number.isFinite)));
    sim.free();
  }
});

test('the cannon hits, bombs chain, and gravity changes hold together', async () => {
  const sim = await createSim(undefined, table('siege'));
  run(sim, 0.3);
  assert.ok(sim.fire());
  run(sim, 2);
  assert.ok([...sim.items].some(i => i.kind === 'block' && i.p.distanceTo(i.home.p) > 0.3) || [...sim.items].some(i => i.kind === 'drum' && i.p.distanceTo(i.home.p) > 0.3), 'shot missed everything');
  sim.light(of(sim, 'bomb')[0], 0.1);
  run(sim, 2);
  assert.ok(of(sim, 'bomb').filter(b => b.broken).length >= 3);
  for (const gravity of ['space', 'moon', 'jupiter', 'earth']) { sim.setRules({ gravity, bouncy: gravity === 'moon' }); sim.rattle(1); run(sim, 1.5); }
  assert.ok([...sim.items].every(i => i.p.toArray().every(Number.isFinite)));
});

test('a held magnet gathers coins', async () => {
  const sim = await createSim(undefined, table('lounge'));
  run(sim, 0.3);
  const m = of(sim, 'magnet')[0], c = of(sim, 'coin').at(-1).home.p;
  sim.grab(m, EYE, toward(...m.p.toArray()), new Vector3(0, -0.6, -1));
  hold(sim, toward(c.x, 1.4, m.home.p.z), 1.5);
  assert.ok(of(sim, 'coin').filter(k => k.p.y > 0.7).length >= 3);
});

test('smashing far more than the desk can hold clears old pieces safely', async () => {
  const sim = await createSim(undefined, table('tea'));
  for (let i = 0; i < 24; i++) sim.add(i % 2 ? 'vase' : 'pig', { x: -3 + (i % 6), y: 5 + i * 0.4, z: 1 + (i % 3) });
  run(sim, 2);
  sim.blast(new Vector3(0, 0.3, 1.5));
  run(sim, 2);
  assert.ok([...sim.items].filter(i => i.debris).length <= 175);
});
