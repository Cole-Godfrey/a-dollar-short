// everything that can stand, hang or lie around in a level
import { box, sprite, clamp, smooth, mix, rgb } from './paint.js';

const DECOR = { flat: 0 };

export function ground(out, k, parts, { top = '#e9effc', dirt = '#55506c', flat = 0.36, least = 0.05 } = {}) {
  const drop = (1 - k) * -11;
  for (const [a, b, h = 0] of parts) {
    out.push(box(a, h - 16 + drop, b - a, 15, dirt, { flat: flat * 0.72, least }));
    out.push(box(a, h - 1 + drop, b - a, 1, top, { flat }));
  }
}

export function hills(out, k, color, { base = 3, rise = 2, seed = 0, least = 0.05, y = 0, far = false } = {}) {
  const at = (x) => Math.round(base + rise * Math.sin(x * 0.19 + seed) + rise * 0.6 * Math.sin(x * 0.47 + seed * 2.3));
  for (let x = -36; x < 70;) {
    let n = 1;
    while (at(x + n) === at(x) && n < 12) n++;
    const h = at(x);
    if (h > 0) out.push(box(x, y - 6 - (1 - k) * 12, n, h + 6, color, { solid: false, least, pattern: far ? 0 : 0.5, flat: 0 }));
    x += n;
  }
}

export function lamp(out, k, x, { h = 7, on = 1, color = [9, 5.2, 2] } = {}) {
  const y = (1 - k) * -14;
  out.push(box(x, y, 1, h - 1, '#4a4f66', DECOR), box(x - 1, y + h, 3, 1, '#4a4f66', DECOR));
  out.push(box(x, y + h - 1, 1, 1, '#ffd9a0', { glow: color.map((v) => v * on * clamp(k)), pattern: 0, flat: 0 }));
}

const TREE = `
...w...
..ggg..
..ggg..
.ggggg.
..ggg..
.ggggg.
ggggggg
ggggggg
...t...
...t...`;
export const tree = (out, k, x, y = 0) => out.push(...sprite(TREE, x, y + (1 - k) * -14, { g: '#3f6b58', w: '#dfe9f5', t: '#6b4a3a' }, { ...DECOR, solid: false, least: 0.02 }));

// a way out. two blocks wide inside
export function door(out, k, x, y = 0, { open = 1, frame = '#a06a45', light = [3.4, 2, 0.95] } = {}) {
  const dy = y + (1 - k) * 22;
  out.push(box(x, dy, 1, 5, frame, { flat: 0.5 }), box(x + 3, dy, 1, 5, frame, { flat: 0.5 }), box(x, dy + 5, 4, 1, frame, { flat: 0.5 }));
  if (open < 0.99) out.push(box(x + 1, dy, 2, 5, '#7a4a35', { flat: 0.24 }), box(x + 2.55, dy + 2.2, 0.3, 0.3, '#ffd27a', { solid: false, least: 0.5, flat: 0.8, pattern: 0 }));
  if (open > 0.01) out.push(box(x + 1, dy, 2 * open, 5, '#ffce8a', { glow: light.map((v) => v * clamp(k)), pattern: 0, flat: 0.92 }));
}

// it was cheap, so it hangs on a string
export function moon(out, k, x, y, t) {
  const dy = y + (1 - k) * 18, sway = Math.sin(t * 0.7) * 0.25 + (1 - k) * Math.sin(t * 5) * 0.6;
  const light = [0.62, 0.68, 0.86], dim = [0.4, 0.45, 0.62];
  out.push(box(x + 2.42 + sway * 0.5, dy + 4.9, 0.16, 30, '#aab2cc', { solid: false, pattern: 0, flat: 0.4, least: 0.1 }));
  for (const [a, b, w, h] of [[1, 0, 3, 5], [0, 1, 5, 3]]) out.push(box(x + a + sway, dy + b, w, h, '#ffffff', { glow: light, pattern: 0, flat: 0.95 }));
  for (const [a, b] of [[1, 3], [3, 2], [2, 1]]) out.push(box(x + a + sway, dy + b, 1, 1, '#ffffff', { glow: dim, pattern: 0, flat: 0.8 }));
}

export function sun(out, k, x, y, size, glow) {
  const dy = y - (1 - k) * 16, s = size;
  out.push(box(x + 1, dy, s - 2, s, '#ffffff', { glow, pattern: 0, flat: 0 }), box(x, dy + 1, s, s - 2, '#ffffff', { glow, pattern: 0, flat: 0 }));
}

export function cloud(out, k, x, y, w, t) {
  const dx = Math.sin(t * 0.13 + x) * 1.5, dy = y + (1 - k) * 16;
  const c = { solid: false, least: 0.1, flat: 0, pattern: 0.3 };
  out.push(box(x + dx, dy, w, 1, '#f4f6ff', c), box(x + dx + 1, dy + 1, w - 3, 1, '#ffffff', c), box(x + dx + 2, dy + 2, Math.max(1, w - 6), 1, '#ffffff', c));
}

// everybody here is three pixels tall
export function person(out, x, y, colors, { t = 0, hop = 0, least = 0.05, flat = 0.6 } = {}) {
  const up = Math.abs(Math.sin(t * 6)) * hop;
  colors.forEach((c, i) => out.push(box(x - 0.5, y + i + up * (1 + i * 0.25), 1, 1, c, { least, flat })));
}

export function bricks(out, k, x, y, w, h, color, { flat = 0.42, from = 'top', least = 0.1 } = {}) {
  const dy = from === 'top' ? (1 - k) * 26 : (1 - k) * -(h + 14);
  out.push(box(x, y + dy, w, h, color, { flat, least, pattern: 1.8 }));
}

export function water(out, x, w, floor, level, t, { color = '#3a6ea8' } = {}) {
  if (level <= floor + 0.1) return;
  for (let i = 0; i < w; i++) {
    const top = level + Math.sin(t * 1.7 + i * 0.7) * 0.14 + Math.sin(t * 2.6 + i * 1.9) * 0.08;
    out.push(box(x + i, floor, 1, Math.max(0, top - floor), color, { solid: false, fade: 0.82, least: 0.045, pattern: 0.3, flat: 0.26 }));
    out.push(box(x + i, top - 0.22, 1, 0.22, '#cfe6ff', { solid: false, fade: 0.8, least: 0.1, pattern: 0, flat: 0.5 }));
  }
}

const SPEAKER = `
kkkk
kook
kook
kkkk`;
export function speaker(out, k, x, y, t, beat) {
  const b = beat * 0.12;
  out.push(...sprite(SPEAKER, x, y + (1 - k) * 24, { k: { color: '#46414f', flat: 0.4, least: 0.07 }, o: { color: '#8f86a8', flat: 0.7, least: 0.05 } }));
  out.push(box(x + 1.5 - b, y + 1.5 - b + (1 - k) * 24, 1 + b * 2, 1 + b * 2, '#e8553d', { least: 0.2, flat: 0.95, pattern: 0 }));
}

export function enemy(out, k, x, y, face, t) {
  const dy = y + (1 - k) * 22, hop = Math.abs(Math.sin(t * 7)) * 0.16;
  out.push(box(x - 1, dy + hop, 2, 2, '#d8392f', { least: 0.16, flat: 0.72 }));
  for (const e of [-0.45, 0.35]) out.push(box(x + e + face * 0.28 - 0.14, dy + hop + 1.1, 0.3, 0.42, '#20060a', { solid: false, pattern: 0, flat: 0.05, turn: 0 }));
}

export function trampoline(out, k, x, y, sag) {
  const dy = y + (1 - k) * 22;
  for (const side of [-1, 1]) out.push(box(x + side * 1.5 - 0.15, dy, 0.3, 0.7, '#4a4f63', { solid: false, flat: 0.4, pattern: 0 }));
  out.push(box(x - 1.9, dy + 0.62 - sag * 0.4, 3.8, 0.32, '#3f6fd8', { flat: 0.62, pattern: 0 }));
}

export function lit(out, x, y, w, h, on, color = [1.7, 1.05, 0.5]) {
  if (on > 0.02) out.push(box(x, y, w, h, '#ffd08a', { glow: color.map((v) => v * on), pattern: 0, flat: 0.75 }));
  else out.push(box(x, y, w, h, '#1c2233', { solid: false, flat: 0.16, pattern: 0.4 }));
}

export { box, sprite, clamp, smooth, mix, rgb };
