// Every sound is struck from sine partials and filtered noise; there are no audio files.
let ctx, out, room, noise, rollGain;
let muted = false;
const last = {};

export function wake() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.8;
  const squeeze = ctx.createDynamicsCompressor();
  squeeze.threshold.value = -14;
  out.connect(squeeze).connect(ctx.destination);

  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // A small wooden room
  const ir = ctx.createBuffer(2, ctx.sampleRate * 0.7, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const x = ir.getChannelData(c);
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 5 * 0.5;
  }
  room = ctx.createConvolver();
  room.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  room.connect(wet).connect(out);

  const roll = ctx.createBufferSource(), low = ctx.createBiquadFilter();
  roll.buffer = noise; roll.loop = true;
  low.type = 'bandpass'; low.frequency.value = 620; low.Q.value = 1.4;
  rollGain = ctx.createGain(); rollGain.gain.value = 0;
  roll.connect(low).connect(rollGain).connect(out);
  roll.start();
}
export function mute(on) {
  muted = on;
  if (ctx) out.gain.setTargetAtTime(on ? 0 : 0.8, ctx.currentTime, 0.03);
}
export const rolling = amount => { if (ctx) rollGain.gain.setTargetAtTime(Math.min(0.09, amount * 0.007), ctx.currentTime, 0.06); };

function lane(gain, x) {
  const g = ctx.createGain(), pan = ctx.createStereoPanner();
  g.gain.value = gain;
  pan.pan.value = Math.max(-0.8, Math.min(0.8, x / 10));
  g.connect(pan); pan.connect(out); pan.connect(room);
  return g;
}
// partials: [frequency, level, decay seconds]
function strike(partials, gain, x = 0, grit = 0, gritHz = 2500) {
  const t = ctx.currentTime, to = lane(gain, x);
  for (const [f, level, decay] of partials) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + decay);
    o.connect(g).connect(to);
    o.start(t); o.stop(t + decay);
  }
  if (grit) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = 'bandpass'; f.frequency.value = gritHz; f.Q.value = 0.8;
    g.gain.setValueAtTime(grit, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.035);
    s.connect(f).connect(g).connect(to);
    s.start(t, Math.random() * 0.9, 0.05);
  }
}
// Filtered noise that fades: smoke, hiss and rubble
function gust(hz, time, gain, x = 0, to = hz, type = 'lowpass') {
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true;
  f.type = type; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
  s.connect(f).connect(g).connect(lane(gain, x));
  s.start(t, Math.random() * 0.9); s.stop(t + time);
}
function glide(from, to, time, gain, x = 0, type = 'sine') {
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(0.0005, t);
  g.gain.exponentialRampToValueAtTime(1, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0005, t + time);
  o.connect(g).connect(lane(gain, x));
  o.start(t); o.stop(t + time);
}
const wood = (f, d) => [[f, 0.8, d], [f * 2.57, 0.4, d * 0.6], [f * 4.95, 0.2, d * 0.35]];
const bell = (f, d) => [[f, 0.7, d], [f * 2.76, 0.22, d * 0.4], [f * 5.4, 0.1, d * 0.15]];
const SCALE = [1396.9, 1174.7, 1046.5, 880, 784, 698.5, 587.3, 523.3];

const SOUNDS = {
  block: (v, x, w) => strike(wood((w > 1 ? 330 : 430) * w, 0.09), 0.5 * v, x, 0.7, 1800),
  drum: (v, x, w) => strike(wood(350 * w, 0.1), 0.5 * v, x, 0.6, 1500),
  arch: (v, x, w) => strike(wood(380 * w, 0.09), 0.5 * v, x, 0.6, 1700),
  wedge: (v, x, w) => strike(wood(520 * w, 0.07), 0.45 * v, x, 0.6, 2200),
  domino: (v, x, w) => strike(wood(980 * w, 0.045), 0.42 * v, x, 0.9, 3800),
  meeple: (v, x, w) => strike(wood(1250 * w, 0.045), 0.4 * v, x, 0.6, 3600),
  marble: (v, x, w) => strike([[2900 * w, 0.5, 0.05], [5300 * w, 0.35, 0.03]], 0.32 * v, x, 0.4, 5200),
  jelly: (v, x, w) => glide(300 * w, 95 * w, 0.17, 0.5 * v, x),
  plank: (v, x, w) => strike(wood(460 * w, 0.1), 0.45 * v, x, 0.6, 1600),
  pin: (v, x, w) => strike(wood(820 * w, 0.11), 0.5 * v, x, 0.5, 2600),
  ball: (v, x, w) => strike(wood(150 * w, 0.14), 0.6 * v, x, 0.5, 700),
  shot: (v, x, w) => strike([[620 * w, 0.5, 0.14], [1710 * w, 0.3, 0.09]], 0.4 * v, x, 0.5, 1400),
  bomb: (v, x, w) => strike([[310 * w, 0.6, 0.14], [890 * w, 0.3, 0.1]], 0.45 * v, x, 0.4, 1200),
  vase: (v, x, w) => strike([[1240 * w, 0.5, 0.16], [3110 * w, 0.3, 0.09]], 0.34 * v, x, 0.2, 5000),
  plate: (v, x, w) => strike([[1820 * w, 0.5, 0.14], [4230 * w, 0.3, 0.08]], 0.34 * v, x, 0.25, 5600),
  pig: (v, x, w) => { strike([[900 * w, 0.5, 0.12], [2300 * w, 0.3, 0.07]], 0.4 * v, x); strike(bell(3400 * w, 0.14), 0.08 * v, x); },
  coin: (v, x, w) => strike([[4100 * w, 0.4, 0.22], [6650 * w, 0.3, 0.16], [9300 * w, 0.15, 0.08]], 0.2 * v, x),
  magnet: (v, x, w) => strike([[740 * w, 0.5, 0.16], [2050 * w, 0.35, 0.12]], 0.4 * v, x, 0.4, 2200),
  balloon: (v, x, w) => glide(210 * w, 150 * w, 0.09, 0.3 * v, x),
  shard: (v, x, w) => strike([[2600 * w * w, 0.4, 0.05], [5200 * w, 0.2, 0.03]], 0.16 * v, x, 0.4, 4600),
  roly: (v, x, w) => { strike(wood(260 * w, 0.12), 0.45 * v, x, 0.4, 900); strike(bell(2093 * w, 0.5), 0.05 * v, x); },
};
export function play(name, { speed = 1, x = 0, i = 0, n = 1 } = {}) {
  if (!ctx || muted || ctx.state !== 'running') return;
  const now = performance.now();
  if (now - (last[name] ?? 0) < 14) return; // a pile landing at once is one sound, not forty
  last[name] = now;
  const w = 0.94 + Math.random() * 0.12, v = Math.min(1, speed / 7) ** 0.8;
  if (SOUNDS[name]) return v > 0.06 && SOUNDS[name](v, x, w);
  switch (name) {
    case 'chime': return strike(bell(SCALE[i], 1.5), 0.24 + 0.2 * v, x, 0.12, 4000);
    case 'clack': return strike([[2350, 0.5, 0.07], [4120, 0.4, 0.05], [6900, 0.25, 0.03]], 0.55 * Math.min(1, speed / 6), x, 0.5, 6000);
    case 'tick': return strike(wood(1500 + Math.min(speed, 20) * 25, 0.02), 0.16, x, 0.4, 4500);
    case 'land': return strike(wood(330 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5 % 3)), 0.12), 0.22, x, 0.2);
    case 'boing': return glide(170 + Math.min(speed, 12) * 16, 85, 0.42, 0.32, x, 'triangle');
    case 'whoosh': return glide(190, 900, 0.95, 0.12, x);
    case 'pop': return glide(420, 980, 0.07, 0.4, x);
    case 'pick': return strike(wood(720 * w, 0.03), 0.16, x, 0.15, 3000);
    case 'press': return strike(wood(190, 0.06), 0.45, x, 0.5, 1300);
    case 'switch': return strike(wood(1700, 0.02), 0.4, x, 0.8, 3000);
    case 'lay': return strike(wood(610 * w, 0.06), 0.5, x, 0.8, 2600);
    case 'turn': return strike(wood(860 * w, 0.045), 0.36, x, 0.6, 3300);
    case 'match': [0, 4, 7].forEach((s, k) => setTimeout(() => strike(bell(698.5 * 2 ** (s / 12), 0.9), 0.17, x), 70 + k * 70)); return;
    case 'crash': {
      strike([[2100 * w, 0.4, 0.2], [3370 * w, 0.4, 0.26], [5480 * w, 0.3, 0.16], [7900 * w, 0.2, 0.1]], 0.45, x, 1, 5200);
      gust(6500, 0.22, 0.3, x, 3000, 'highpass');
      for (let k = 0; k < 5; k++) setTimeout(() => strike([[(2400 + Math.random() * 3600), 0.5, 0.1]], 0.1, x), 60 + k * 45 + Math.random() * 40);
      return;
    }
    case 'crack': gust(2600, 0.09, 0.5, x, 500); return strike(wood(270 * w, 0.09), 0.6, x, 1, 1500);
    case 'bang': return gust(5200, 0.09, 0.8, x, 700);
    case 'sproing': return glide(120 + Math.min(speed, 12) * 14, 260 + Math.min(speed, 12) * 26, 0.24, 0.4, x, 'triangle');
    case 'fuse': return gust(5200, n, 0.1, x, 7600, 'highpass');
    case 'fire': gust(1600, 0.24, 0.6, x, 120); return glide(190, 48, 0.24, 0.8, x);
    case 'blast': gust(2400, 0.9, 1, x, 70); gust(300, 0.5, 0.8, x, 60); return glide(120, 26, 0.75, 1, x);
    case 'boom':
      glide(105, 34, 0.5, 0.95 * speed, x);
      return strike(wood(140, 0.16), 0.8 * speed, x, 1, 500);
  }
}
