// the levels. x goes right, y goes up, the ground is at 0 and one block is one pixel
import * as T from './things.js';
import { box, sprite, clamp, smooth, mix } from './things.js';

const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const tapWord = touch ? 'tap' : 'click';

// name and price in cents
export const ITEMS = {
  him: ['him', 3], ground: ['the ground', 20], walking: ['walking', 10], graphics: ['graphics', 30], snow: ['snow', 0],
  basics: ['him, ground, walking', 33], jumping: ['jumping', 30], bridge: ['a bridge', 60],
  gravity: ['gravity', 10], ladder: ['a ladder', 80],
  moon: ['the moon', 25], swimming: ['swimming', 68], boat: ['a boat', 90],
  collisions: ['bumping into things', 25], key: ['a key', 70],
  enemy: ['an enemy', 15], trampoline: ['a trampoline', 40],
  music: ['music', 15], louder: ['louder music', 15], loudest: ['even louder music', 15],
  wall4: ['the fourth wall', 10], stairs: ['stairs', 90], helicopter: ['a helicopter', 999],
  legs: ['the ground, walking', 30], doorman: ['the doorman', 10], party: ['the party', 25],
  hint: ['a hint', 5], clothes: ['his clothes', 0], end: ['the end', 0],
};
export const NEVER = new Set(['basics']); // these can't go back

const night = { top: [0.0012, 0.0024, 0.018], bottom: [0.012, 0.021, 0.082], low: [0.03, 0.045, 0.1], high: [0.012, 0.018, 0.05], haze: [0.2, 0.21, 0.3] };
const dusk = { top: [0.02, 0.012, 0.065], bottom: [0.5, 0.13, 0.055], low: [0.34, 0.13, 0.1], high: [0.05, 0.04, 0.13], haze: [0.16, 0.11, 0.1] };
const grey = { top: [0.115, 0.17, 0.215], bottom: [0.27, 0.33, 0.36], low: [0.3, 0.35, 0.39], high: [0.34, 0.4, 0.46], haze: [0.1, 0.1, 0.1] };
const noon = { top: [0.055, 0.19, 0.46], bottom: [0.27, 0.47, 0.66], low: [0.42, 0.5, 0.58], high: [0.36, 0.48, 0.66], haze: [0.09, 0.09, 0.09] };
const dawn = { top: [0.09, 0.07, 0.24], bottom: [0.62, 0.27, 0.23], low: [0.55, 0.3, 0.26], high: [0.16, 0.14, 0.3], haze: [0.12, 0.09, 0.1] };
const green = { top: [0.002, 0.014, 0.016], bottom: [0.012, 0.055, 0.056], low: [0.03, 0.075, 0.075], high: [0.01, 0.03, 0.035], haze: [0.18, 0.24, 0.22] };

const base = (w, parts) => (w.has('ground') && w.has('collisions') ? parts.map(([a, b, h = 0]) => ({ x: a, y: h - 14, w: b - a, h: 14 })) : []);
const ALL = [[-40, 72]];

export const LEVELS = [
  {
    // 1: buy the game, one piece at a time
    start: [6, 0], door: [26, 0], sky: night,
    items: ['him', 'ground', 'walking', 'graphics', 'snow', 'clothes'], have: [],
    intro: ['this game has a budget of $1.', `${tapWord} things to buy them.`],
    hint: 'he needs the ground, and he needs to walk.',
    solids: (w) => base(w, ALL),
    lines: {
      him: [(w) => (w.has('ground') ? 'there he is. a cent per pixel.' : ['there he is. a cent per pixel.', 'he needs something to stand on.']), 'and he’s gone.'],
      ground: [(w) => (w.has('him') ? 'that’s the ground.' : ['that’s the ground.', 'it could do with somebody on it.']), 'no ground, then.'],
      walking: [touch ? 'he can walk now. hold an arrow.' : 'he can walk now. use the arrow keys.', 'he can’t walk.'],
      graphics: [(w) => (w.has('him') ? ['oh. he isn’t wearing anything.', 'it’s fine, he’s pixelated.'] : 'very nice. that’s a third of the money, though.'), 'he’ll manage without.'],
      snow: ['snow just falls. it’s free.', 'no snow.'],
    },
    tick(w) {
      const m = w.mem;
      if (!m.ready && w.has('him') && w.has('ground') && w.has('walking')) { m.ready = true; w.also('now get him to the door.'); }
    },
    draw(w, out) {
      const g = w.k('ground');
      T.hills(out, g, '#39456e', { base: 5, rise: 2, seed: 1, least: 0.1, far: true });
      T.hills(out, g, '#2f3a5c', { base: 2.4, rise: 1.6, seed: 4, least: 0.06 });
      T.tree(out, g, 17); T.tree(out, g, -8); T.tree(out, g, 36);
      T.lamp(out, g, 3);
      T.door(out, w.k('set'), 26);
      T.ground(out, g, ALL);
    },
  },
  {
    // 2: a gap. jump it, or sell the graphics and buy a bridge
    start: [5, 0], door: [26, 0], sky: dusk,
    items: ['basics', 'graphics', 'jumping', 'bridge', 'hint', 'clothes'], have: ['basics', 'graphics'],
    intro: ['nobody paid for this part of the ground.'],
    hint: 'he can jump over it. jumping is 30¢.',
    lost: 'he’s fine. he’s only three pixels.',
    solids: (w) => [...base(w, [[-40, 13], [18, 72]]), ...(w.has('bridge') ? [{ x: 13, y: -1, w: 5, h: 1 }] : [])],
    lines: {
      jumping: [touch ? 'he can jump now.' : 'he can jump now. that’s the space bar.', 'no more jumping.'],
      bridge: ['a bridge. that’s most of the money.', 'the bridge went back.'],
      graphics: ['that’s better.', 'he’ll manage without.'],
    },
    draw(w, out) {
      const g = w.k('set'), b = w.k('bridge');
      T.sun(out, g, 1, 8, 5, [1.5, 0.72, 0.3]);
      T.hills(out, g, '#7a4a6b', { base: 4, rise: 2.2, seed: 2.2, least: 0.14, far: true });
      T.hills(out, g, '#4b3357', { base: 1.8, rise: 1.4, seed: 6, least: 0.07 });
      T.tree(out, g, 20); T.tree(out, g, -7); T.tree(out, g, 33);
      T.door(out, g, 26);
      if (b > 0.01) {
        const y = (1 - b) * 22;
        for (const x of [13.4, 17.4]) out.push(box(x, y, 0.14, 30, '#c9b9a8', { solid: false, flat: 0.4, pattern: 0 }));
        out.push(box(13, y - 1, 5, 1, '#b5794a', { flat: 0.55, pattern: 1.6 }));
      }
      T.ground(out, g, [[-40, 13], [18, 72]], { top: '#f3d9c6', dirt: '#6b4a5e', least: 0.09 });
    },
  },
  {
    // 3: a wall too high to jump. without gravity he floats over it
    start: [5, 0], door: [26, 0], sky: grey,
    items: ['basics', 'graphics', 'gravity', 'jumping', 'ladder', 'hint', 'clothes'], have: ['basics', 'graphics', 'gravity'],
    intro: ['this wall came with the level.'],
    hint: 'if there was no gravity he’d float over it.',
    lost: 'he’s gone. here he is again.',
    solids: (w) => [...base(w, ALL), { x: 15, y: 0, w: 3, h: 9 }],
    lines: {
      gravity: ['gravity’s back.', 'that’s the gravity gone.'],
      jumping: ['he can jump. not that high, though.', 'no more jumping.'],
      graphics: ['that’s better.', 'he’ll manage without.'],
    },
    draw(w, out) {
      const g = w.k('set');
      T.cloud(out, g, 2, 13.5, 9, w.time); T.cloud(out, g, 21, 15, 7, w.time); T.cloud(out, g, -14, 14, 8, w.time); T.cloud(out, g, 38, 12.5, 9, w.time);
      T.hills(out, g, '#8da3ad', { base: 5, rise: 2.4, seed: 3.4, least: 0.12, far: true });
      T.hills(out, g, '#6d838e', { base: 2, rise: 1.8, seed: 7.5, least: 0.05 });
      T.tree(out, g, 7); T.tree(out, g, -9); T.tree(out, g, 34);
      T.door(out, g, 26);
      T.bricks(out, g, 15, 0, 3, 9, '#b5563f', { from: 'top', least: 0.3 });
      T.ground(out, g, ALL, { top: '#f2f6fb', dirt: '#5f6672', least: 0.22 });
    },
  },
  {
    // 4: the sea. no moon, no tide
    start: [4, 0], door: [27, 0], sky: night, low: -7,
    items: ['basics', 'graphics', 'moon', 'swimming', 'boat', 'hint', 'clothes'], have: ['basics', 'graphics', 'moon'],
    intro: ['the sea. he can’t swim.'],
    hint: 'the moon is what pulls the tide in.',
    lost: 'he really can’t swim.',
    parts: [[-40, 9], [9, 10, -1], [10, 11, -2], [11, 12, -3], [12, 13, -4], [13, 20, -5], [20, 21, -4], [21, 22, -3], [22, 23, -2], [23, 24, -1], [24, 72]],
    solids(w) { return base(w, this.parts); },
    lines: {
      moon: [(w) => (w.him.y < -0.5 ? 'the moon’s back. so is the sea.' : 'the moon’s back. so is the sea.'), ['there goes the moon.', 'and the tide goes out with it.']],
      graphics: ['that’s better.', 'he’ll manage without.'],
    },
    tick(w, dt) {
      const m = w.mem;
      m.sea ??= -0.7;
      const to = w.has('moon') ? -0.7 : -5.6;
      const was = m.sea;
      m.sea += clamp(to - m.sea, -dt * 2.6, dt * 3.4);
      if (was === -0.7 && m.sea < -0.7) w.sound.tide(false);
      if (was <= -5.6 && m.sea > -5.6) w.sound.tide(true);
      const h = w.him;
      if (w.has('him') && !h.lost && h.y + 1 < m.sea && h.x > 9 && h.x < 24) { w.splash(h.x, m.sea); w.lose(); }
      // somebody was relying on that water
      m.fish ??= { x: 16, y: -3, vy: 0, face: 1 };
      const f = m.fish;
      if (m.sea > -3.4) { f.x += f.face * dt * 1.6; if (f.x > 19 || f.x < 13.5) f.face *= -1; f.y = mix(f.y, Math.min(-2.6, m.sea - 1.4) + Math.sin(w.time * 1.4) * 0.3, dt * 4); f.vy = 0; } else {
        f.vy -= 40 * dt; f.y += f.vy * dt;
        if (f.y < -5) { f.y = -5; f.vy = 5 + Math.random() * 4; f.x = clamp(f.x + (Math.random() - 0.5) * 1.4, 13.5, 19); w.sound.flop(); }
      }
    },
    draw(w, out) {
      const g = w.k('set'), m = w.mem;
      T.hills(out, g, '#2a3560', { base: 2.2, rise: 1.2, seed: 9, least: 0.08, far: true });
      T.moon(out, w.k('moon'), 13, 11, w.time);
      T.lamp(out, g, 0); T.door(out, g, 27);
      T.tree(out, g, -8); T.tree(out, g, 34);
      const f = m.fish;
      if (f) out.push(box(f.x - 0.5, f.y - (1 - g) * 12, 1, 0.8, '#f08a3c', { least: 0.12, flat: 0.8, solid: false }), box(f.x - 0.5 - f.face * 0.45, f.y + 0.2 - (1 - g) * 12, 0.45, 0.45, '#f08a3c', { least: 0.12, flat: 0.8, solid: false }));
      T.water(out, 9, 15, -5, (m.sea ?? -0.7) - (1 - g) * 12, w.time);
      T.ground(out, g, this.parts, { top: '#d9d3c0', dirt: '#4d5270' });
    },
  },
  {
    // 5: a room with no way in. no gravity, no bumping into things, then both back
    start: [5, 0], door: [26, 0], sky: green,
    items: ['basics', 'graphics', 'gravity', 'collisions', 'key', 'hint', 'clothes'], have: ['basics', 'graphics', 'gravity', 'collisions'],
    intro: ['the door’s in there. nobody built a way in.'],
    hint: 'he could drift through the wall, if nothing pulled him down and nothing stopped him.',
    lost: (w) => (w.has('gravity') ? 'that goes for the floor too.' : 'he’s gone. here he is again.'),
    solids: (w) => (w.has('collisions') ? [...base(w, ALL), { x: 17, y: 0, w: 2, h: 10 }, { x: 17, y: 9, w: 60, h: 2 }, { x: 33, y: 0, w: 2, h: 10 }] : []),
    lines: {
      gravity: ['gravity’s back.', 'that’s the gravity gone.'],
      collisions: ['he bumps into things again.', 'he doesn’t bump into anything now.'],
      graphics: ['that’s better.', 'he’ll manage without.'],
    },
    draw(w, out) {
      const g = w.k('set'), up = (1 - g) * 24;
      T.hills(out, g, '#1f4a4a', { base: 3.5, rise: 2, seed: 11, least: 0.08, far: true });
      T.lamp(out, g, 2, { color: [5, 6.4, 3] }); T.tree(out, g, 9); T.tree(out, g, -9);
      out.push(box(19, up, 14, 9, '#a5836a', { solid: false, flat: 0.16, least: 0.06, pattern: 1.3 }));
      T.door(out, g, 26, 0, { light: [5, 3, 1.5] });
      const wall = { color: '#8fa5b2', more: { flat: 0.44, pattern: 1.8, least: 0.06 } };
      const soft = w.k('collisions') > 0.5 ? {} : { fade: 0.55 };
      for (const r of [[17, 0, 2, 9], [17, 9, 18, 2], [33, 0, 2, 9]]) out.push(box(r[0], r[1] + up, r[2], r[3], wall.color, { ...wall.more, ...soft }));
      T.ground(out, g, ALL, { top: '#dcebe6', dirt: '#46605f' });
    },
  },
  {
    // 6: a ledge. an enemy is the only trampoline he can afford
    start: [5, 0], door: [26, 7], sky: noon, high: 18,
    items: ['basics', 'graphics', 'jumping', 'enemy', 'trampoline', 'hint', 'clothes'], have: ['basics', 'graphics', 'jumping'],
    intro: ['it’s too high. he’s only three pixels.'],
    hint: 'if you land on an enemy, you bounce.',
    solids: (w) => [...base(w, ALL), { x: 20, y: 0, w: 60, h: 7 }],
    lines: {
      enemy: ['you bought an enemy.', 'it went back.'],
      trampoline: ['a trampoline. he’s never been so happy.', 'it went back.'],
      jumping: ['he can jump.', 'no more jumping.'],
      graphics: ['that’s better.', 'he’ll manage without.'],
    },
    tick(w, dt) {
      const m = w.mem, h = w.him, tramp = w.has('trampoline');
      m.sag = mix(m.sag || 0, 0, dt * 9);
      if (tramp && w.k('trampoline') > 0.9 && w.has('him') && !h.lost && h.vy <= 0 && h.y < 0.95 && Math.abs(h.x - 17) < 1.9) { h.y = 0.95; h.vy = 28.5; h.ground = false; h.boing = 1; m.sag = 1; w.sound.boing(); }
      const e = m.enemy ??= { x: 16, face: -1, wait: 0 }, [near, far] = tramp ? [9, 13.6] : [13, 18.4];
      if (!w.has('enemy')) { e.x = far - 2; e.face = -1; e.wait = 0.7; return; }
      if ((e.wait -= dt) > 0) return;
      e.x += e.face * dt * 2.6;
      if (e.x < near) e.face = 1;
      if (e.x > far) e.face = -1;
      if (h.lost || !w.has('him') || Math.abs(h.x - e.x) > 1.45 || h.y > 2 || (m.hurt ||= 0) > w.time) return;
      if (h.vy < -1 && h.y > 0.9) {
        h.y = 2; h.vy = 27.5; h.ground = false; h.boing = 1; w.sound.boing();
        if (!m.bounced) { m.bounced = true; w.say('it’s good for something, then.'); }
      } else {
        m.hurt = w.time + 0.9; h.vx = h.x < e.x ? -13 : 13; h.vy = 11; h.ground = false; h.stun = 0.5; w.shake = 0.5; w.sound.hurt();
        w.say('it did say it was an enemy.');
      }
    },
    draw(w, out) {
      const g = w.k('set'), e = w.mem.enemy;
      T.cloud(out, g, -2, 13, 8, w.time); T.cloud(out, g, 14, 15, 9, w.time); T.cloud(out, g, 36, 14, 8, w.time);
      T.hills(out, g, '#7fb0a8', { base: 5, rise: 2.4, seed: 5.2, least: 0.12, far: true });
      T.hills(out, g, '#5a9384', { base: 2.4, rise: 1.6, seed: 1.2, least: 0.05 });
      T.tree(out, g, 9); T.tree(out, g, -9); T.tree(out, g, 32, 7);
      T.door(out, g, 26, 7);
      if (w.k('trampoline') > 0.01) T.trampoline(out, w.k('trampoline'), 17, 0, w.mem.sag || 0);
      if (e && w.k('enemy') > 0.01) T.enemy(out, w.k('enemy'), e.x, 0, e.face, w.time);
      T.ground(out, g, [[-40, 20], [20, 72, 7]], { top: '#f4f9ff', dirt: '#8a705d', least: 0.3 });
    },
  },
  {
    // 7: a locked door. be loud until somebody opens it
    start: [4, 0], door: [25, 0], sky: night,
    items: ['basics', 'graphics', 'music', 'louder', 'loudest', 'key', 'hint', 'clothes'], have: ['basics', 'graphics'],
    needs: { louder: 'music', loudest: 'louder' },
    intro: ['it’s locked, and they’re all asleep.'],
    hint: 'somebody would open the door if it got loud enough.',
    solids: (w) => base(w, ALL),
    lines: {
      music: ['this was the cheapest song they had.', 'quiet again.'],
      louder: ['a light came on.', 'they went back to bed.'],
      loudest: ['', 'they shut the door again.'],
      graphics: ['that’s better.', 'he’ll manage without.'],
    },
    closed: (w) => (w.mem.open || 0) < 0.6,
    tick(w, dt) {
      const m = w.mem;
      const loud = w.has('loudest') ? 3 : w.has('louder') ? 2 : w.has('music') ? 1 : 0;
      if (loud !== m.loud) { m.loud = loud; w.sound.boombox(loud); m.since = w.time; }
      m.beat = loud ? Math.max(0, 1 - ((w.time * 2.4) % 1) * 2.2) : 0;
      m.light = mix(m.light || 0, loud >= 2 ? 1 : 0, dt * 6);
      const open = loud >= 3 && w.time - m.since > 0.7;
      m.open = clamp((m.open || 0) + (open ? dt * 4 : -dt * 4));
      if (open && !m.told) { m.told = true; w.speak('it’s three in the morning!', 23.4, 4.6, 3.4); w.sound.shout(); w.shake = 0.4; }
      if (!open) m.told = false;
      if (loud >= 3) w.shake = Math.max(w.shake, m.beat * 0.22);
    },
    draw(w, out) {
      const g = w.k('set'), m = w.mem, up = (1 - g) * -16, l = m.light || 0;
      T.hills(out, g, '#39456e', { base: 4, rise: 2, seed: 8, least: 0.08, far: true });
      T.lamp(out, g, 1);
      T.tree(out, g, -8); T.tree(out, g, 37);
      out.push(box(18, up, 17, 11, '#8a5a5e', { solid: false, flat: 0.17, least: 0.025, pattern: 1.7 }));
      for (let i = 0; i < 4; i++) out.push(box(17 + i * 2, up + 11 + i, 19 - i * 4, 1, i ? '#4b4a63' : '#dfe8f6', { flat: 0.3, pattern: 1 }));
      for (const x of [20, 31]) { T.lit(out, x, up + 6, 2, 3, x === 20 ? l : l * 0.7); out.push(box(x - 0.3, up + 5.7, 2.6, 0.3, '#e9effc', { solid: false, flat: 0.3, least: 0.03 })); }
      T.lit(out, 25.5, up + 7, 3, 2, m.open || 0);
      T.door(out, g, 25, 0, { open: m.open || 0, frame: '#c98a55' });
      if ((m.open || 0) > 0.5) T.person(out, 23.5, 0, ['#5a7fb8', '#d8d2e8', '#f0b48c'], { t: w.time, hop: w.time - m.since < 3 ? 0.35 : 0, least: 0.1 });
      for (const [id, y] of [['music', 0], ['louder', 4], ['loudest', 8]]) if (w.k(id) > 0.01) T.speaker(out, w.k(id), 10, y, w.time, m.beat || 0);
      T.ground(out, g, ALL);
    },
  },
  {
    // 8: the door is far out of reach. without the fourth wall you can pick him up
    start: [7, 0], door: [26, 12], sky: dawn, high: 20,
    items: ['basics', 'graphics', 'wall4', 'stairs', 'helicopter', 'hint', 'clothes'], have: ['basics', 'graphics', 'wall4'],
    intro: ['there was no money left for stairs.'],
    hint: 'without the fourth wall, you could just pick him up.',
    solids: (w) => [...base(w, ALL), { x: 24, y: 0, w: 8, h: 12 }],
    lines: {
      wall4: ['he’s forgotten you’re there.', 'oh. he can see you.'],
      graphics: ['that’s better.', 'he’ll manage without.'],
    },
    tick(w, dt) {
      const m = w.mem;
      if (w.him.held) m.held = true;
      m.alone = w.has('wall4') || m.held ? 0 : (m.alone || 0) + dt;
      if (m.alone > 9 && !m.told) { m.told = true; w.say('you can pick him up.'); }
    },
    draw(w, out) {
      const g = w.k('set');
      T.sun(out, g, 2, 8, 6, [1.5, 0.78, 0.5]);
      T.cloud(out, g, -9, 13, 9, w.time); T.cloud(out, g, 12, 17, 8, w.time); T.cloud(out, g, 36, 15, 8, w.time);
      T.hills(out, g, '#a8637a', { base: 4.4, rise: 2.4, seed: 12, least: 0.14, far: true });
      T.hills(out, g, '#6d4468', { base: 2, rise: 1.7, seed: 3, least: 0.07 });
      T.tree(out, g, 13); T.tree(out, g, -10); T.tree(out, g, 38);
      T.door(out, g, 26, 12);
      T.bricks(out, g, 24, 0, 8, 12, '#9c89a8', { from: 'bottom', least: 0.22 });
      T.ground(out, g, ALL, { top: '#fbe6e2', dirt: '#6d5670', least: 0.16 });
    },
  },
  {
    // 9: the party. he can't go in like that
    start: [4, 0], door: [23, 0], sky: night, party: true,
    items: ['him', 'legs', 'graphics', 'doorman', 'party', 'hat', 'shirt', 'pants', 'end'], have: ['him', 'legs', 'graphics', 'doorman', 'party'],
    intro: ['the party. he’s been looking forward to this.'],
    solids: (w) => [...base(w, ALL), ...(w.mem.welcome || !w.has('doorman') ? [] : [{ x: 21.2, y: 0, w: 1, h: 8 }])],
    lines: {
      doorman: ['he’s back.', 'he’s gone home. he took the key with him.'],
      party: ['it’s on again.', 'it’s very quiet now.'],
      graphics: ['that’s better.', 'he’ll manage without.'],
      legs: ['that’s the ground.', 'no ground, then.'],
      him: ['there he is again.', 'now there’s nobody to dress.'],
    },
    closed: (w) => (w.mem.open || 0) < 0.8,
    tick(w, dt) {
      const m = w.mem, h = w.him;
      m.on = mix(m.on ?? 0, w.has('party') ? 1 : 0, dt * 5);
      m.open = clamp((m.open || 0) + (m.welcome && w.has('doorman') ? dt * 2 : -dt * 3));
      w.sound.party(w.has('party') ? 0.4 : 0);
      if (!w.has('him') || h.lost) return;
      if (w.has('doorman')) {
        if (!m.welcome && h.x > 20.8) { Object.assign(h, { x: 20.7, vx: -11, vy: 10, ground: false, stun: 0.5 }); w.sound.bump(); } // he was standing in the doorman's place
        if (!m.met && h.x > 17.5) { m.met = true; w.meet(); }
      } else if (!m.locked && Math.abs(h.x - 24) < 1.2) { m.locked = true; w.say('locked. he really did take the key.'); }
    },
    draw(w, out) {
      const g = w.k('set') * w.k('legs'), m = w.mem, up = (1 - w.k('set')) * -18, on = m.on || 0, b = Math.max(0, 1 - ((w.time * 2) % 1) * 1.8);
      T.hills(out, g, '#39456e', { base: 5, rise: 2, seed: 1, least: 0.1, far: true });
      T.tree(out, g, 9); T.tree(out, g, -8);
      T.lamp(out, g, 1);
      out.push(box(17, up, 26, 13, '#6d5a86', { solid: false, flat: 0.17, least: 0.03, pattern: 1.7 }));
      out.push(box(16, up + 13, 28, 1, '#e9effc', { flat: 0.34 }));
      const hue = (i) => { const a = (w.time * 0.5 + i * 0.37) * 6.283; return [1 + Math.sin(a), 1 + Math.sin(a + 2.1), 1 + Math.sin(a + 4.2)].map((v) => v * (0.35 + b * 0.5) * 1.5); };
      [[18.5, 8], [23.5, 8], [28.5, 8], [28.5, 2]].forEach(([x, y], i) => { T.lit(out, x, up + y, 3, 3, on, hue(i)); });
      // somebody's dancing in there
      if (on > 0.5) for (const [x, y, s] of [[19.6, 8, 0], [29.4, 8, 2], [29.9, 2, 1]]) { const j = Math.abs(Math.sin(w.time * 6.28 + s)) * 0.5; out.push(box(x + Math.sin(w.time * 3.1 + s) * 0.5, up + y, 0.9, 1.2 + j, '#141020', { flat: 0.1, pattern: 0, least: 0 })); }
      T.door(out, w.k('set'), 23, 0, { open: m.open || 0, frame: '#d9a441', light: [2.6 * on + 0.1, 1.4, 1.9 * on] });
      const dk = w.k('doorman');
      if (dk > 0.01) { const y = (1 - dk) * 22; T.person(out, 21.6, y, ['#22202c', '#22202c', '#f4f0f0', '#c98d66'], { least: 0.12, flat: 0.55 }); }
      T.ground(out, w.k('legs'), ALL);
    },
  },
];

// the title picture
export const TITLE = {
  start: [16, 0], sky: night, items: [], have: [], low: -3.2, high: 10, span: 27,
  solids: () => [{ x: -40, y: -14, w: 112, h: 14 }],
  draw(w, out) {
    T.hills(out, 1, '#39456e', { base: 4.5, rise: 2, seed: 1, least: 0.1, far: true });
    T.hills(out, 1, '#2f3a5c', { base: 2, rise: 1.6, seed: 4, least: 0.06 });
    T.tree(out, 1, 22); T.tree(out, 1, 1); T.tree(out, 1, 33); T.tree(out, 1, -12);
    T.lamp(out, 1, 12);
    T.ground(out, 1, ALL);
  },
};

// inside, once he's dressed. the people who dressed him are there too
const PLACES = [9.5, 13, 19.2];
export const INSIDE = {
  start: [5, 0], sky: { ...night, low: [0.01, 0.008, 0.02], high: [0.01, 0.008, 0.02], haze: [0.3, 0.28, 0.36], top: [0.012, 0.006, 0.03], bottom: [0.03, 0.012, 0.055] }, items: [], have: [], inside: true, walls: [-1, 32],
  solids: () => [{ x: -40, y: -14, w: 112, h: 14 }],
  tick(w) {
    w.sound.party(1);
    // whoever bought the clothes says so when he walks up to them
    const near = w.guests().find((g, i) => Math.abs(PLACES[i] - w.him.x) < 1.3);
    if (near?.id !== w.mem.near) {
      w.mem.near = near?.id;
      if (near) { w.speak(`${near.by ? `i’m ${near.by}. ` : ''}i got you ${near.what}.`, PLACES[['pants', 'shirt', 'hat'].indexOf(near.id)], 4.8, 3); w.sound.talk(5); }
    }
  },
  draw(w, out) {
    const t = w.time, b = Math.max(0, 1 - ((t * 2) % 1) * 1.6);
    const hue = (i, s = 1) => { const a = (t * 0.35 + i * 0.29) * 6.283; return [1 + Math.sin(a), 1 + Math.sin(a + 2.1), 1 + Math.sin(a + 4.2)].map((v) => v * s); };
    out.push(box(-40, 0, 112, 80, '#584a70', { solid: false, flat: 0.12, least: 0.01, pattern: 1.4 }));
    // bunting
    for (let i = 0; i < 22; i++) out.push(box(-6 + i * 2, 12.6 - Math.abs(((i % 6) - 3)) * -0.35, 1, 1, ['#e8553d', '#f2c14e', '#4fa3d9', '#7bc47f', '#e58bc2'][i % 5], { solid: false, flat: 0.4, least: 0.06, pattern: 0 }));
    // the ball, on a string of course
    out.push(box(15.92, 13, 0.16, 20, '#aab2cc', { solid: false, pattern: 0, flat: 0.4 }));
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) out.push(box(14.5 + x, 10 + y, 1, 1, '#ffffff', { glow: hue(x * 1.3 + y * 0.7 + Math.floor(t * 4) * 0.21, 0.5 + b * 0.7), pattern: 0, flat: 0.8 }));
    for (const [x, i] of [[-4, 0], [4, 1], [27, 2], [35, 3]]) out.push(box(x, 14.5, 1, 1, '#ffffff', { glow: hue(i * 0.8, 2.2 + b * 2), pattern: 0, flat: 0.8 }));
    // the doorman does the music as well
    T.speaker(out, 1, 1, 0, t, b); T.speaker(out, 1, 27, 0, t, b); T.speaker(out, 1, 27, 4, t, b); T.speaker(out, 1, 1, 4, t, b);
    T.person(out, 24, 0, ['#22202c', '#22202c', '#f4f0f0', '#c98d66'], { t: t * 1.05, hop: 0.3, least: 0.1 });
    out.push(box(21.5, 0, 5, 2, '#3a3350', { flat: 0.3 }), box(22, 2, 1.4, 0.3, '#c9c2dc', { flat: 0.6, least: 0.1, pattern: 0 }), box(24.6, 2, 1.4, 0.3, '#c9c2dc', { flat: 0.6, least: 0.1, pattern: 0 }));
    // the three who paid for his clothes
    w.guests().forEach((g, i) => T.person(out, PLACES[i], 0, g.colors, { t: t + i * 0.4, hop: 0.7 + i * 0.2, least: 0.14 }));
    T.ground(out, 1, ALL, { top: '#8a6a4f', dirt: '#3a2c3f', least: 0.1 });
    // the floor lights up
    for (let i = 0; i < 9; i++) out.push(box(7 + i * 2, -1, 2, 1, '#ffffff', { glow: hue(((i * 7 + Math.floor(t * 2) * 5) % 9) * 0.38, 0.1 + b * 0.32), pattern: 0.6, flat: 0.6 }));
  },
};
void sprite; void smooth;
