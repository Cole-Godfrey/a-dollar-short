// small helpers for putting rectangles in the world. a rectangle is { x, y, w, h, color } plus:
//   solid: false  light goes past it     glow: light it gives off     flat: its grey when graphics are off (0 = not there)
//   least: lit at least this much        pattern: how much the blocks show     turn, fade
const known = {};
export const rgb = (hex) => known[hex] ||= [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const box = (x, y, w, h, color, more) => ({ x, y, w, h, color: rgb(color), ...more });
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };

// a picture made of letters, one letter per block. '.' is nothing
const drawn = new Map();
export function sprite(map, x, y, colors, more = {}) {
  let runs = drawn.get(map);
  if (!runs) {
    runs = [];
    const rows = map.trim().split('\n').map((r) => r.trim());
    rows.forEach((row, i) => {
      for (let a = 0; a < row.length;) {
        let b = a + 1;
        while (row[b] === row[a]) b++;
        if (row[a] !== '.') runs.push([a, rows.length - 1 - i, b - a, row[a]]);
        a = b;
      }
    });
    drawn.set(map, runs);
  }
  return runs.map(([dx, dy, w, c]) => {
    const { color, ...own } = typeof colors[c] === 'string' ? { color: colors[c] } : colors[c];
    return box(x + dx, y + dy, w, 1, color, { ...more, ...own });
  });
}
