// The toy box: tables, toys, room and physics. It draws its own previews from the real data.
import { TEMPLATES, table, WALLPAPERS, WALL_COLORS, TOPS, PAINT_SETS, MOODS } from './tables.js';
import { PALETTES } from './looks.js';
import { wallpaper, DESKTOPS } from './room.js';

// Inside someone else's frame the address is not one a friend could open, so share the public site.
const share = () => self === top ? location.href : `https://quentin-drucker.github.io/rattle-the-desk/${location.hash}`;
export const TOYS = { block: 'Block', drum: 'Drum', arch: 'Arch', wedge: 'Roof', plank: 'Plank', domino: 'Domino', marble: 'Marble', jelly: 'Jelly', roly: 'Roly-poly', ball: 'Bowling ball', pin: 'Pin', vase: 'Vase', plate: 'Plate', pig: 'Piggy bank', bomb: 'Bomb', balloon: 'Balloon', coin: 'Coin', magnet: 'Magnet' };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const cap = s => s[0].toUpperCase() + s.slice(1);

// A bird's-eye drawing of the table, made from the same list of toys the physics uses.
function map(plan) {
  const c = el('canvas', { width: 264, height: 172 }), g = c.getContext('2d'), paints = PALETTES[plan.look.paint];
  g.drawImage(wallpaper(plan.look.wall, plan.look.color, 128), 0, 0, 128, 128); g.drawImage(c, 0, 0, 128, 128, 128, 0, 128, 128); g.drawImage(c, 0, 0, 128, 128, 256, 0, 128, 128);
  g.fillStyle = DESKTOPS[plan.look.top][0]; g.beginPath(); g.roundRect(8, 36, 248, 128, 9); g.fill();
  g.translate(132, 100); g.scale(13.2, 12.4);
  const dot = (x, z, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  const slab = (x, z, w, d, yaw, col) => { g.save(); g.translate(x, z); g.rotate(-yaw); g.fillStyle = col; g.fillRect(-w / 2, -d / 2, w, d); g.restore(); };
  const f = plan.fixtures;
  if (f.disc) { dot(f.disc.x, f.disc.z, 1.6, '#33203a'); dot(f.disc.x, f.disc.z, 1.1, paints[1]); }
  if (f.trampoline) { dot(f.trampoline.x, f.trampoline.z, 1.2, paints[1]); dot(f.trampoline.x, f.trampoline.z, 0.9, paints[2]); }
  if (f.cradle) slab(f.cradle.x, f.cradle.z, 3.8, 1.2, 0, '#33203a');
  if (f.totem) dot(f.totem.x, f.totem.z, 0.8, paints[3]);
  if (f.mat) slab(f.mat.x, f.mat.z, 5, 1.7, 0, '#a7b765');
  if (f.stairs) for (let i = 0; i < 8; i++) slab(f.stairs.x + i * 0.62, f.stairs.z, 0.5, 1.2, 0, paints[i % 5]);
  if (f.cannon) { dot(f.cannon.x, f.cannon.z, 0.7, '#33203a'); slab(f.cannon.x + Math.sin(f.cannon.yaw) * 0.8, f.cannon.z - Math.cos(f.cannon.yaw) * 0.8, 0.5, 1.5, -f.cannon.yaw, '#33203a'); }
  for (const t of plan.toys) {
    const col = paints[t.index % 5] ?? paints[0];
    if (t.kind === 'domino') slab(t.x, t.z, 0.22, 0.55, t.yaw, col);
    else if (t.kind === 'plank') slab(t.x, t.z, t.w, t.d, t.yaw, paints[(t.index + 3) % 5]);
    else if (['block', 'arch', 'wedge'].includes(t.kind)) slab(t.x, t.z, t.kind === 'block' ? t.w * 0.92 : 1.6, 0.74, t.yaw, col);
    else dot(t.x, t.z, { marble: 0.18, coin: 0.2, pin: 0.2, meeple: 0.2, plate: 0.5 }[t.kind] ?? 0.4, { bomb: '#33203a', pin: '#fbf6ea', coin: '#eebc45', pig: paints[3] }[t.kind] ?? col);
  }
  dot(plan.button.x, plan.button.z, 0.8, '#33203a'); dot(plan.button.x, plan.button.z, 0.62, paints[0]);
  return c;
}

export function createPanel(root, { state, act, thumb }) {
  const refresh = [];
  // One row of choices, of which one (or for switches, any number) is pressed in.
  const choices = (title, list, draw, value, pick, cls = '') => {
    const row = el('div', { className: `row ${cls}` });
    row.setAttribute('role', 'group'); row.setAttribute('aria-label', title);
    for (const id of list) {
      const b = el('button', { type: 'button', onclick: () => { pick(id); update(); } });
      b.append(...[draw(id)].flat());
      if (!b.textContent) { b.setAttribute('aria-label', cap(id)); b.title = cap(id); }
      refresh.push(() => b.setAttribute('aria-pressed', value(id)));
      row.append(b);
    }
    return [el('h3', { textContent: title }), row];
  };
  const update = () => refresh.forEach(f => f());
  const look = (key, title, list, draw, cls) => choices(title, list, draw, id => state.look[key] === id, id => act.look({ [key]: id }), cls);
  const chip = color => { const s = el('i', { className: 'chip' }); s.style.background = color; return s; };
  const shrink = (id, w, h) => { const c = el('canvas', { width: 512, height: 272 }), s = el('canvas', { width: w, height: h }); DESKTOPS[id][1](c.getContext('2d'), 512, 272); s.getContext('2d').drawImage(c, 0, 0, w * 1.6, h * 1.6, 0, 0, w, h); return s; };

  const pages = {
    Tables() {
      const name = el('p', { className: 'name' }), link = el('button', { type: 'button', className: 'plain', textContent: 'Copy link' });
      link.onclick = async () => { try { await navigator.clipboard.writeText(share()); link.textContent = 'Copied'; } catch { link.textContent = 'Could not copy'; } setTimeout(() => { link.textContent = 'Copy link'; }, 1800); };
      refresh.push(() => { name.textContent = state.name; });
      return [
        el('button', { type: 'button', className: 'big', textContent: 'Surprise me', onclick: act.surprise }),
        el('div', { className: 'now' }, name, link),
        ...choices('Ready-made tables', Object.keys(TEMPLATES), id => [map(table(id)), el('span', { textContent: TEMPLATES[id][0] })], id => state.id === id, id => act.table(id), 'maps'),
      ];
    },
    Toys() {
      const row = el('div', { className: 'row toys' });
      for (const [kind, name] of Object.entries(TOYS)) {
        const pic = el('canvas', { width: 176, height: 176 });
        refresh.push(() => { if (root.dataset.page === 'Toys' && !root.hidden && pic.dataset.paint !== state.look.paint) { pic.dataset.paint = state.look.paint; thumb(kind, pic); } });
        row.append(el('button', { type: 'button', onclick: () => act.add(kind) }, pic, el('span', { textContent: name })));
      }
      return [el('p', { className: 'note', textContent: 'Tap one to drop it in. Tidy up puts them all away.' }), row];
    },
    Room() {
      const walls = {}, lamps = { desk: 'Desk lamp', lava: 'Lava lamp', string: 'String lights', disco: 'Disco ball' };
      const page = [
        ...look('mood', 'Time of day', MOODS, id => el('span', { textContent: cap(id) }), 'words two'),
        ...choices('Lamps', Object.keys(lamps), id => el('span', { textContent: lamps[id] }), id => state.look.lamps[id], id => act.look({ lamps: { ...state.look.lamps, [id]: !state.look.lamps[id] } }), 'words two'),
        ...look('wall', 'Wallpaper', WALLPAPERS, id => (walls[id] = el('canvas', { width: 160, height: 160 })), 'swatches'),
        ...look('color', 'Wall color', WALL_COLORS, chip, 'dots'),
        ...look('top', 'Desktop', TOPS, id => shrink(id, 160, 160), 'swatches'),
        ...look('paint', 'Toy paint', PAINT_SETS, id => [el('i', { className: 'strip' }, ...PALETTES[id].map(chip)), el('span', { textContent: cap(id) })], 'words two'),
      ];
      page.filter(e => e.className === 'row dots').forEach(r => r.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-label', `Wall color ${i + 1}`)));
      let drawn = '';
      refresh.push(() => { if (root.dataset.page === 'Room' && drawn !== state.look.color) { drawn = state.look.color; for (const id in walls) walls[id].getContext('2d').drawImage(wallpaper(id, drawn), 0, 0, 512, 512, 0, 0, 160, 160); } });
      return page;
    },
    Physics() {
      const rule = (key, title, names, cls = 'words two') => choices(title, Object.keys(names), id => el('span', { textContent: names[id] }), id => String(state.rules[key]) === id, id => act.rules({ [key]: id === 'true' ? true : id === 'false' ? false : id }), cls);
      return [
        ...rule('gravity', 'Gravity', { space: 'None', moon: 'Moon', earth: 'Earth', jupiter: 'Jupiter' }),
        ...rule('fragile', 'What breaks', { off: 'Nothing', china: 'China only', all: 'Everything' }, 'words'),
        ...rule('slow', 'Speed', { false: 'Normal', true: 'Slow motion' }),
        ...rule('bouncy', 'Bounce', { false: 'Normal', true: 'Super bouncy' }),
        ...rule('shake', 'Screen shake', { true: 'On', false: 'Off' }),
      ];
    },
  };

  const tabs = el('div', { className: 'tabs' }), bodies = {};
  tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Toy box');
  const names = Object.keys(pages);
  function show(name, focus) {
    root.dataset.page = name;
    if (!bodies[name].children.length) bodies[name].append(...pages[name]());
    for (const n of names) { const t = tabs.children[names.indexOf(n)], on = n === name; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; bodies[n].hidden = !on; if (on && focus) t.focus(); }
    update();
  }
  names.forEach((n, i) => {
    const t = el('button', { type: 'button', id: `tab-${n}`, textContent: n, onclick: () => show(n) });
    t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', `page-${n}`);
    t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show(names[(i + d + names.length) % names.length], true); } };
    tabs.append(t);
    bodies[n] = el('div', { className: 'page', id: `page-${n}`, hidden: true });
    bodies[n].setAttribute('role', 'tabpanel'); bodies[n].setAttribute('aria-labelledby', t.id);
  });
  const shut = el('button', { type: 'button', className: 'shut', onclick: () => act.close() });
  shut.setAttribute('aria-label', 'Close the toy box');
  shut.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
  root.append(tabs, shut, ...Object.values(bodies));
  return { update: () => root.hidden || update(), open() { root.hidden = false; show(root.dataset.page ?? 'Tables', true); }, close() { root.hidden = true; } };
}
