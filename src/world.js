// one level at a time: what's been bought, where he is, and what everything looks like right now
import { ITEMS, NEVER } from './levels.js';
import { box, clamp, mix } from './paint.js';

const SKIN = ['#e6ab88', '#f1bd9c', '#fbd0b2']; // from the bottom up
const WEARS = ['pants', 'shirt', 'hat'];
const GRAVITY = 48, RUN = 7.6, JUMP = 20.8, WIDE = 0.94, TALL = 3;
const FREE = { him: true, ground: true, walking: true, gravity: true, collisions: true, graphics: true, wall4: true };

export function createWorld({ sound, wardrobe, on }) {
  const him = { x: 0, y: 0, vx: 0, vy: 0, face: 1 };
  const w = {
    him, sound, time: 0, level: null, owned: new Set(), mem: {}, snow: true, shake: 0, big: 1,
    input: { x: 0, jump: false }, view: { x: 16, y: 7, w: 34, h: 22 }, region: null, hand: null, leaving: 0,
  };
  let springs = {}, bits = [], flakes = [], body = null, jumpAt = -9, groundAt = -9, step = 0;

  w.has = (id) => {
    const L = w.level;
    if (id === 'snow') return w.snow;
    if (L.items.includes(id)) return w.owned.has(id);
    if (id === 'ground' || id === 'walking') return L.items.includes('basics') ? w.owned.has('basics') : L.items.includes('legs') ? w.owned.has('legs') : !!FREE[id];
    return !!FREE[id];
  };
  w.k = (id) => springs[id]?.v ?? (w.has(id) ? 1 : 0);
  w.spent = () => [...w.owned].reduce((sum, id) => sum + (ITEMS[id]?.[1] || 0), 0);

  w.load = (level, { have = level.have } = {}) => {
    const look = springs.graphics?.v ?? 1;
    w.level = level;
    w.sky ||= Object.fromEntries(Object.entries(level.sky).map(([k, v]) => [k, [...v]]));
    w.mem = {};
    w.owned = new Set(have);
    if (level.items.includes('snow')) { w.snow = false; flakes = []; }
    springs = { set: { v: 0, to: 1, s: 0, wait: 0 } };
    level.items.forEach((id, i) => { springs[id] = { v: 0, to: w.owned.has(id) ? 1 : 0, s: 0, wait: 0.1 + i * 0.07 }; });
    springs.graphics ||= { v: 1, to: 1, s: 0, wait: 0 };
    springs.graphics.v = look;
    springs.graphics.wait = 0;
    bits = [];
    w.big = 1;
    w.hand = null;
    w.leaving = 0;
    w.shake = 0;
    him.lost = 0;
    w.place(0.55);
  };
  // everything goes back where it came from
  w.strike = () => { for (const id in springs) if (id !== 'graphics') springs[id].to = 0; };

  w.place = (delay = 0) => {
    const [x, y] = w.level.start;
    Object.assign(him, { x, y, vx: 0, vy: 0, ground: true, lost: 0, born: w.time + delay, spin: 0, turn: 0, stun: 0, face: 1, held: false, ticks: 0, idle: 0 });
    body = [{ x: 0, y: 0, vx: 0, vy: 0 }, { x: 0, y: 0, vx: 0, vy: 0 }];
    him.chain = null;
    if (!w.has('gravity')) drift();
  };
  const drift = () => { him.vy = 2.2; him.ground = false; him.spin = -him.face * 0.5; };

  w.set = (id, want) => {
    if (id === 'snow') w.snow = want;
    if (want) w.owned.add(id); else w.owned.delete(id);
    // some things only work on top of others
    const needs = w.level.needs || {};
    const gone = [];
    if (!want) for (const other in needs) if (needs[other] === id && w.owned.has(other)) gone.push(other);
    if (springs[id]) { springs[id].to = want ? 1 : 0; springs[id].wait = 0; }
    if (id === 'him') { if (want) w.place(); }
    if (id === 'gravity') { if (want) { him.spin = 0; } else if (him.ground) drift(); }
    if (id === 'collisions' && want) free();
    // the ground turned up while he was underneath it
    if ((id === 'ground' || id === 'legs') && want && w.has('him') && hits(him.x, him.y, w.level.solids(w))) { him.y = w.view.y + w.view.h / 2 + 1; him.vy = -14; }
    if (id === 'wall4') { him.held = false; if (!want) { w.glass = w.time; him.vy = 9; him.ground = false; } else { him.chain = null; w.hand = null; } }
    gone.forEach((other) => w.set(other, false));
  };

  // solid things around him
  const hits = (x, y, list) => list.find((r) => x + WIDE / 2 > r.x + 0.001 && x - WIDE / 2 < r.x + r.w - 0.001 && y + TALL > r.y + 0.001 && y < r.y + r.h - 0.001);
  // if he's inside something when he starts bumping into things again, put him in the nearest gap
  function free() {
    const list = w.level.solids(w);
    if (!hits(him.x, him.y, list)) return;
    for (let d = 0.25; d < 16; d += 0.25) for (const [dx, dy] of [[0, d], [0, -d], [-d, 0], [d, 0]]) if (!hits(him.x + dx, him.y + dy, list)) { him.x += dx; him.y += dy; return; }
  }

  function move(dt) {
    const L = w.level, list = L.solids(w), g = w.has('gravity');
    const ix = w.has('walking') && !him.stun ? w.input.x : 0;
    him.stun = Math.max(0, (him.stun || 0) - dt);
    if (ix) him.face = ix > 0 ? 1 : -1;
    const before = [him.vx, him.vy];
    const press = w.time - jumpAt < 0.13;
    if (g) {
      const rate = him.stun ? 6 : him.ground ? 75 : 46;
      him.vx += clamp(ix * RUN - him.vx, -rate * dt, rate * dt);
      him.vy = Math.max(-27, him.vy - GRAVITY * dt);
      if (press && w.has('jumping') && (him.ground || w.time - groundAt < 0.1)) { him.vy = JUMP; him.ground = false; jumpAt = groundAt = -9; sound.jump(); }
      if (him.ground || Math.abs(him.turn) < 0.01) him.turn = 0; else him.turn *= Math.exp(-dt * 12);
    } else {
      him.vx = clamp(him.vx + ix * 15 * dt, -5.6, 5.6) * Math.exp(-dt * (ix ? 0.1 : 0.5));
      if (press && w.has('jumping') && him.ground) { him.vy = 6; him.ground = false; jumpAt = -9; sound.jump(); }
      if (ix && him.ground) { him.vy = Math.max(him.vy, 0.7); him.ground = false; him.spin = -him.face * 0.5; }
      him.turn += (him.spin || 0) * dt;
    }

    // sideways, stepping up single blocks on the way
    let x = him.x + him.vx * dt;
    let r = hits(x, him.y, list);
    if (r) {
      const up = r.y + r.h - him.y;
      if (g && up <= 1.05 && (him.ground || w.time - groundAt < 0.1) && !hits(x, r.y + r.h + 0.002, list)) { him.y = r.y + r.h; body.forEach((b) => { b.y -= up * 0.8; }); him.lift = (him.lift || 0) - up; } else {
        x = him.vx > 0 ? r.x - WIDE / 2 : r.x + r.w + WIDE / 2;
        if (Math.abs(him.vx) > 4 && !him.ground) sound.bump();
        him.vx = g ? 0 : -him.vx * 0.3;
        if (hits(x, him.y, list)) x = him.x;
      }
    }
    const [near, far] = L.walls || [w.view.x - w.view.w / 2 + 0.6, Math.max(33, w.view.x + w.view.w / 2 - 0.6)];
    him.x = clamp(x, near, far);

    // up and down
    let y = him.y + him.vy * dt;
    r = hits(him.x, y, list);
    const was = him.ground;
    him.ground = false;
    if (r) {
      if (him.vy <= 0) {
        y = r.y + r.h;
        him.ground = true;
        groundAt = w.time;
        if (!was && him.vy < -5) { sound.land(-him.vy); if (him.vy < -9) puff(him.x, y); }
      } else { y = r.y - TALL; if (him.vy > 5) sound.bump(); }
      him.vy = g ? 0 : him.ground ? 0 : -him.vy * 0.3;
    }
    him.y = y;

    // his upper pixels lag behind a little
    const jolt = [him.vx - before[0], him.vy - before[1]];
    body.forEach((b, i) => {
      const part = 0.42 + i * 0.3;
      b.vx -= jolt[0] * part * 0.5; b.vy -= (jolt[1] + (g && !him.ground ? GRAVITY * dt : 0)) * part;
      for (let n = 0; n < 2; n++) { const h = dt / 2; b.vx += (-520 * b.x - 21 * b.vx) * h; b.vy += (-620 * b.y - 24 * b.vy) * h; b.x += b.vx * h; b.y += b.vy * h; }
      b.x = clamp(b.x, -0.3 - i * 0.3, 0.3 + i * 0.3); b.y = clamp(b.y, -0.28 - i * 0.26, 0.4 + i * 0.4);
    });
    him.lift = (him.lift || 0) * Math.exp(-dt * 22);

    const pace = him.ground ? Math.abs(him.vx) : 0;
    him.walked = (him.walked || 0) + pace * dt * 0.62;
    if (pace > 1 && Math.floor(him.walked * 2) !== step) { step = Math.floor(him.walked * 2); sound.step(step % 2); }
    him.idle = pace > 0.5 || !him.ground ? 0 : him.idle + dt;

    if (him.y < -13) {
      if (w.has('ground') && w.has('collisions')) w.lose(); else { him.y = w.view.y + w.view.h / 2 + 2; him.vy = Math.max(him.vy, -20); w.fell = (w.fell || 0) + 1; on.loop?.(); }
    }
    if (!g && him.y > w.view.y + w.view.h / 2 + 1.5) w.lose();
  }

  w.lose = () => { if (him.lost) return; him.lost = w.time; sound.lost(); on.lost?.(); };
  w.splash = (x, y) => { sound.splash(); for (let i = 0; i < 26; i++) bits.push({ x: x + (Math.random() - 0.5) * 1.4, y, vx: (Math.random() - 0.5) * 11, vy: 5 + Math.random() * 12, s: 0.18 + Math.random() * 0.24, c: '#cfe6ff', life: 1.1 }); };
  const puff = (x, y) => { for (let i = 0; i < 9; i++) bits.push({ x: x + (Math.random() - 0.5), y: y + 0.1, vx: (Math.random() - 0.5) * 7, vy: 1 + Math.random() * 3.4, s: 0.14 + Math.random() * 0.14, c: '#f3f6ff', life: 0.45 }); };
  w.confetti = (n = 90) => { const { x, y, w: vw, h } = w.view; for (let i = 0; i < n; i++) bits.push({ x: x + (Math.random() - 0.5) * vw, y: y + h / 2 + Math.random() * 8, vx: (Math.random() - 0.5) * 3, vy: -2 - Math.random() * 3, s: 0.3 + Math.random() * 0.2, c: ['#e8553d', '#f2c14e', '#4fa3d9', '#7bc47f', '#e58bc2'][i % 5], life: 9, slow: true }); };
  w.jump = () => { jumpAt = w.time; };

  // with the fourth wall gone he can be picked up
  w.canGrab = () => w.has('him') && !w.has('wall4') && !him.lost && !w.leaving;
  w.near = (x, y) => w.canGrab() && Math.abs(x - him.x) < 2.6 && Math.abs(y - him.y - 1.6 * w.big) < 3.2;
  w.grab = (x, y) => {
    if (!w.near(x, y)) return false;
    him.held = true;
    const s = w.big;
    him.chain = [2, 1, 0].map((i) => ({ x: him.x, y: him.y + (i + 0.5) * s, px: him.x, py: him.y + (i + 0.5) * s }));
    w.hand = { x, y };
    sound.grab();
    return true;
  };
  w.drag = (x, y) => { if (w.hand) { w.hand.x = x; w.hand.y = y; } };
  w.drop = () => {
    if (!him.held) return;
    him.held = false;
    const low = him.chain[2], top = him.chain[0];
    him.x = (low.x + top.x) / 2; him.y = Math.min(low.y, top.y) - w.big / 2;
    him.vx = clamp((top.x - top.px) * 20, -9, 9); him.vy = clamp((top.y - top.py) * 20, -6, 9);
    him.ground = false;
    him.chain = null;
    w.hand = null;
    if (him.y < 0) him.y = 0;
    free();
  };
  function hang(dt) {
    const c = him.chain, s = w.big;
    c[0].px = c[0].x; c[0].py = c[0].y;
    c[0].x = mix(c[0].x, w.hand.x, 1 - Math.exp(-dt * 24)); c[0].y = mix(c[0].y, w.hand.y, 1 - Math.exp(-dt * 24));
    for (const p of c.slice(1)) { const vx = (p.x - p.px) * Math.exp(-dt * 1.6), vy = (p.y - p.py) * Math.exp(-dt * 1.6); p.px = p.x; p.py = p.y; p.x += vx; p.y += vy - 60 * dt * dt; }
    for (let n = 0; n < 6; n++) for (let i = 1; i < 3; i++) {
      const a = c[i - 1], b = c[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, off = (d - s * 1.04) / d;
      if (i === 1) { b.x -= dx * off; b.y -= dy * off; } else { a.x += dx * off * 0.5; a.y += dy * off * 0.5; b.x -= dx * off * 0.5; b.y -= dy * off * 0.5; }
    }
    him.x = c[1].x; him.y = c[2].y - s / 2; him.vx = him.vy = 0;
  }

  w.update = (dt) => {
    dt = Math.min(dt, 1 / 30);
    w.time += dt;
    for (const id in springs) {
      const s = springs[id];
      if ((s.wait -= dt) > 0) continue;
      if (id === 'graphics') { s.v = clamp(s.v + Math.sign(s.to - s.v) * Math.min(Math.abs(s.to - s.v), dt * 1.5)); continue; }
      s.s += ((s.to - s.v) * 130 - s.s * (s.to ? 17 : 21)) * dt;
      s.v += s.s * dt;
      if (!s.to && s.v < 0) { s.v = 0; s.s = 0; }
    }
    w.shake = Math.max(0, w.shake - dt * 1.4);
    const L = w.level;
    for (const k in w.sky) w.sky[k] = w.sky[k].map((v, i) => mix(v, L.sky[k][i], 1 - Math.exp(-dt * 5)));
    w.big = mix(w.big, w.has('wall4') || L.party || L.inside ? 1 : 1.32, 1 - Math.exp(-dt * 7));
    L.tick?.(w, dt);

    if (w.has('him') && w.time >= him.born - 0.3) {
      if (him.lost) { if (w.time - him.lost > 0.9) { w.place(0.1); on.back?.(); } } else if (w.leaving) {
        const [dx, dy] = L.door;
        him.x = mix(him.x, dx + 1, 1 - Math.exp(-dt * 11)); him.y = mix(him.y, dy, 1 - Math.exp(-dt * 14)); him.turn *= Math.exp(-dt * 14);
      } else if (him.held) hang(dt);
      else if (w.time > him.born) move(dt);
      const pops = Math.min(3, Math.floor((w.time - him.born) / 0.11) + 1);
      if (pops > him.ticks) { him.ticks = pops; sound.pixel(pops); }
      // the way out
      if (L.door && !w.leaving && !him.lost && w.has('him') && w.time > him.born + 0.4 && !L.closed?.(w)) {
        const [dx, dy] = L.door;
        const close = him.held ? 1.9 : 0.75;
        if (Math.abs(him.x - dx - 1) < close && Math.abs(him.y - dy) < (him.held ? 2.6 : 1.9)) { w.leaving = w.time; him.held = false; him.chain = null; w.hand = null; sound.door(); on.done?.(); }
      }
    }

    const fall = w.has('gravity') ? 1 : 0;
    w.air = mix(w.air ?? 1, fall, 1 - Math.exp(-dt * 3));
    bits = bits.filter((b) => (b.life -= dt) > 0);
    for (const b of bits) { if (!b.slow) b.vy -= 30 * dt * fall; else { b.vx += Math.sin(w.time * 3 + b.y) * dt * 4; if (b.y < 0.15) { b.vx = b.vy = 0; } } b.x += b.vx * dt; b.y += b.vy * dt; }
    const { x, y, w: vw, h } = w.view;
    const cold = L.sky?.low[0] < 0.2 && !L.inside && !(L.items.includes('snow') && !w.has('snow'));
    const want = cold && w.snow ? Math.round(vw * h * 0.1) : 0;
    while (flakes.length < want) flakes.push({ x: x + (Math.random() - 0.5) * (vw + 4), y: y + h * (0.5 + Math.random()), s: 0.14 + Math.random() * 0.14, v: 1.5 + Math.random() * 1.8, p: Math.random() * 9 });
    for (const f of flakes) {
      f.y -= f.v * dt * w.air; f.x += Math.sin(w.time * 0.9 + f.p) * dt * 0.7 * w.air;
      if (f.y < -0.3) f.dead = flakes.length > want || !want;
      if (f.y < -0.3 && !f.dead) { f.y = y + h / 2 + 1; f.x = x + (Math.random() - 0.5) * (vw + 4); }
    }
    flakes = flakes.filter((f) => !f.dead);
  };

  // his three pixels, from the bottom up
  function pixels() {
    const s = w.big, out = [];
    if (him.chain) {
      const c = him.chain;
      for (let i = 0; i < 3; i++) { const p = c[2 - i], a = c[Math.max(0, 1 - i)], b = c[Math.min(2, 3 - i)]; out.push({ x: p.x, y: p.y, turn: Math.atan2(b.x - a.x, a.y - b.y) }); }
      return out;
    }
    const moving = him.ground ? clamp(Math.abs(him.vx) / RUN) : 0;
    const sway = Math.sin(him.walked * Math.PI * 2) * 0.11 * moving - him.vx * 0.011;
    const hop = Math.abs(Math.sin(him.walked * Math.PI * 2)) * 0.16 * moving;
    const breathe = Math.sin(w.time * 2.6) * 0.025;
    const cold = w.has('snow') && w.has('graphics') && him.idle > 1.2 && !w.dressed() ? Math.sin(w.time * 74) * 0.035 : 0;
    // he looks round when he has nothing to do, and at you when he can see you
    let look = him.idle > 2 ? Math.sin(Math.floor(w.time / 1.7) * 2.4) * 0.14 : 0;
    if (!w.has('wall4') && w.pointer) look = clamp((w.pointer.x - him.x) * 0.05, -0.24, 0.24);
    const cx = him.x, cy = him.y + 1.5 * s;
    for (let i = 0; i < 3; i++) {
      const b = i ? body[i - 1] : { x: 0, y: 0 };
      let x = (b.x + sway * -i * 0.9 + (i === 2 ? look : 0) + cold * (i % 2 ? 1 : -1)) * s;
      let y = (i + 0.5) * s - 1.5 * s + (b.y + hop * (1 + i * 0.35) + breathe * i) * s + (him.lift || 0);
      const c = Math.cos(him.turn), n = Math.sin(him.turn);
      [x, y] = [x * c - y * n, x * n + y * c];
      out.push({ x: cx + x, y: cy + y, turn: him.turn + sway * 0.9 });
    }
    return out;
  }

  w.colors = () => WEARS.map((id, i) => wardrobe()[id]?.color || SKIN[i]);
  w.dressed = () => WEARS.every((id) => wardrobe()[id]?.color);
  // the people who dressed him, dressed the same as he is
  w.guests = () => {
    const all = wardrobe(), one = WEARS.every((id) => all[id]?.lot);
    if (one) return [{ id: 'all', at: 1, colors: WEARS.map((id) => all[id].color), by: all.hat.by, what: 'all of it' }];
    return WEARS.map((id, i) => {
      const c = all[id]?.color;
      const others = [['#4d6fae', '#d8d2e8'], ['#39445e', '#c94f4f'], ['#6d4a7a', '#7fb58a']][i];
      const colors = [others[0], others[1], ['#8a5a3c', '#f0b48c', '#c98d66'][i]];
      colors[i] = c || colors[i];
      return { id, at: i, colors, by: all[id]?.by, what: all[id]?.what || (i ? `a ${id}` : id) };
    });
  };

  w.draw = () => {
    const out = [], L = w.level;
    L.draw(w, out);
    for (const f of flakes) out.push(box(f.x, f.y, f.s, f.s, '#ffffff', { solid: false, least: 0.03, pattern: 0, flat: 0.55 }));
    if (w.has('him') && w.time >= him.born - 0.02) {
      const colors = w.colors(), parts = pixels();
      const gone = him.lost ? 1 - clamp((w.time - him.lost) / 0.18) : w.leaving ? 1 - clamp((w.time - w.leaving - 0.16) / 0.3) : 1;
      if (gone > 0) parts.forEach((p, i) => {
        const age = (w.time - him.born - i * 0.11) / 0.13;
        if (age <= 0) return;
        const s = w.big * mix(1.7, 1, clamp(age)) * 1.001;
        out.push(box(p.x - s / 2, p.y - s / 2, s, s, colors[i], { turn: p.turn, least: L.sky.low[0] > 0.2 ? 0.1 : 0.2, flat: 1, pattern: 0, fade: gone * clamp(age * 2) }));
      });
    }
    for (const b of bits) out.push(box(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s, b.c, { solid: false, least: 0.12, pattern: 0, flat: 0.8, fade: clamp(b.life * 4) }));
    return out;
  };

  // works out which part of the world is on screen. region: the part of the canvas nothing covers, in css pixels
  w.look = (width, height, region) => {
    const L = w.level, low = Math.min(L.low ?? -4.6, region.low ?? 0), high = L.high ?? 16.8, span = L.span ?? 33;
    const s = Math.min(region.w / span, region.h / (high - low));
    const floor = region.y + region.h; // css y of the lowest line we need
    const j = w.shake > 0 ? [Math.sin(w.time * 71) * w.shake * 0.35, Math.cos(w.time * 83) * w.shake * 0.35] : [0, 0];
    w.view = { x: 16 - (region.x + region.w / 2 - width / 2) / s + j[0], y: low + (floor - height / 2) / s + j[1], w: width / s, h: height / s };
    w.scale = s;
    w.size = [width, height];
  };
  w.toScreen = (x, y) => [(x - w.view.x) * w.scale + w.size[0] / 2, w.size[1] / 2 - (y - w.view.y) * w.scale];
  w.toWorld = (x, y) => [(x - w.size[0] / 2) / w.scale + w.view.x, (w.size[1] / 2 - y) / w.scale + w.view.y];
  w.canReturn = (id) => !NEVER.has(id);
  return w;
}
