// Breaks convex solids into Voronoi chunks, and hollow pottery into curved pieces of its wall.
import { Vector3 } from 'three';

const V = (x, y, z) => new Vector3(x, y, z);
const face = (pts, cut = false) => ({ pts, cut }); // cut faces show the raw inside

// Solid from a stack of rings, each a list of points in the same order
function loft(rings) {
  const n = rings[0].length, faces = [face([...rings[0]]), face([...rings.at(-1)].reverse())];
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push(face([rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j]]));
  }
  return faces;
}
export const box = (w, h, d, at = V(0, 0, 0)) => {
  const ring = y => [V(-w / 2, y, -d / 2), V(w / 2, y, -d / 2), V(w / 2, y, d / 2), V(-w / 2, y, d / 2)].map(p => p.add(at));
  return loft([ring(-h / 2), ring(h / 2)]);
};
export const turnedSolid = (profile, n = 12) => loft(profile.map(([r, y]) => Array.from({ length: n }, (_, i) => V(Math.cos(i / n * 2 * Math.PI) * r, y, Math.sin(i / n * 2 * Math.PI) * r))));
export const roof = (w, y0, y1, d) => {
  const end = z => [V(-w / 2, y0, z), V(w / 2, y0, z), V(0, y1, z)];
  const [a, b] = [end(-d / 2), end(d / 2)];
  return [face([...a].reverse()), face(b), face([a[0], a[1], b[1], b[0]]), face([a[1], a[2], b[2], b[1]]), face([a[2], a[0], b[0], b[2]])];
};

// Keep the part of the solid where p·n <= d
function clip(solid, n, d) {
  const out = [], rim = [];
  for (const f of solid) {
    const pts = [];
    f.pts.forEach((a, i) => {
      const b = f.pts[(i + 1) % f.pts.length], da = a.dot(n) - d, db = b.dot(n) - d;
      if (da <= 0) pts.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); pts.push(p); rim.push(p); }
    });
    if (pts.length > 2) out.push(face(pts, f.cut));
  }
  if (rim.length > 2) {
    const c = middle(rim), u = rim[0].clone().sub(c).normalize(), v = n.clone().cross(u);
    const angle = p => { const q = p.clone().sub(c); return Math.atan2(q.dot(v), q.dot(u)); };
    const loop = rim.map(p => [angle(p), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]).filter((p, i, all) => p.distanceToSquared(all[(i + 1) % all.length]) > 1e-8);
    if (loop.length > 2) out.push(face(loop, true));
  }
  return out;
}
const middle = pts => pts.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(pts.length);
const points = solid => solid.flatMap(f => f.pts);

// Recenter on its own middle so it tumbles properly; drop slivers the solver would choke on.
function piece(solid) {
  if (solid.length < 4) return null;
  const at = middle(points(solid));
  const faces = solid.map(f => face(f.pts.map(p => p.clone().sub(at)), f.cut));
  const size = V(0, 0, 0);
  for (const p of points(faces)) size.set(Math.max(size.x, Math.abs(p.x)), Math.max(size.y, Math.abs(p.y)), Math.max(size.z, Math.abs(p.z)));
  return Math.min(size.x, size.y, size.z) < 0.012 ? null : { at, faces, size: Math.max(size.x, size.y, size.z) };
}

export function shatter(solid, count, hit = null, rnd = Math.random) {
  const all = points(solid), lo = all[0].clone(), hi = all[0].clone();
  for (const p of all) { lo.min(p); hi.max(p); }
  // Seeds crowd around the blow, so pieces are small there and large far away.
  const seeds = Array.from({ length: count }, (_, i) => {
    const p = V(lo.x + rnd() * (hi.x - lo.x), lo.y + rnd() * (hi.y - lo.y), lo.z + rnd() * (hi.z - lo.z));
    return hit && i % 2 ? p.lerp(hit, 0.45) : p;
  });
  return seeds.map(a => {
    let s = solid;
    for (const b of seeds) {
      if (a === b) continue;
      const n = b.clone().sub(a), l = n.length();
      if (l < 1e-4) continue;
      n.divideScalar(l);
      s = clip(s, n, a.clone().add(b).multiplyScalar(0.5).dot(n));
      if (s.length < 4) return null;
    }
    return piece(s);
  }).filter(Boolean);
}

// profile: [radius, height] from bottom to top. Pieces follow the wall, so a broken vase is visibly hollow.
export function shell(profile, around, thick, rnd = Math.random) {
  const out = [], turn = rnd() * 6, cuts = Array.from({ length: around }, (_, i) => turn + (i + (rnd() - 0.5) * 0.5) / around * 2 * Math.PI);
  const p = (a, [r, y], inset) => { const q = Math.max(0.012, r - inset); return V(Math.cos(a) * q, y, Math.sin(a) * q); };
  for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < around; i++) {
    const a = cuts[i], b = i + 1 < around ? cuts[i + 1] : cuts[0] + 2 * Math.PI, lo = profile[k], hi = profile[k + 1];
    const [o1, o2, o3, o4] = [p(a, lo, 0), p(a, hi, 0), p(b, hi, 0), p(b, lo, 0)], [i1, i2, i3, i4] = [p(a, lo, thick), p(a, hi, thick), p(b, hi, thick), p(b, lo, thick)];
    const s = piece([face([o1, o2, o3, o4]), face([i4, i3, i2, i1], true), face([o1, i1, i2, o2], true), face([o4, o3, i3, i4], true), face([o2, i2, i3, o3], true), face([o1, o4, i4, i1], true)]);
    if (s) out.push(s);
  }
  return out;
}
