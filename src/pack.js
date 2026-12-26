// what somebody picked in the shop, packed so it fits in a link.
// stripe hands it back with the payment and only allows letters, digits, - and _, 200 at most
export const KINDS = ['hat', 'shirt', 'pants'];
const color = /^[0-9a-f]{6}$/i;

// one thing is { id, color, what, by }, the whole outfit is { id: 'all', hat: { color, what }, shirt, pants, by }
export function packed(plan) {
  const things = plan.id === 'all' ? KINDS.map((k) => plan[k]) : [plan];
  const bytes = new TextEncoder().encode([plan.id, ...things.flatMap((t) => [t.color.slice(1), t.what]), plan.by || ''].join('|'));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unpacked(s) {
  try {
    const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const [id, ...rest] = new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))).split('|');
    const kinds = id === 'all' ? KINDS : [id], things = kinds.map((_, i) => ({ color: `#${rest[i * 2].replace('#', '')}`, what: rest[i * 2 + 1] || '' }));
    if (!kinds.every((k) => KINDS.includes(k)) || !things.every((t) => color.test(t.color.slice(1)))) return null;
    const by = rest[kinds.length * 2] || '';
    return id === 'all' ? { id, by, ...Object.fromEntries(KINDS.map((k, i) => [k, things[i]])) } : { id, by, ...things[0] };
  } catch { return null; }
}
export const clean = (s, max, bytes = 62) => {
  let out = [...s.replace(/[|\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
  while (new TextEncoder().encode(out).length > bytes) out = [...out].slice(0, -1).join('');
  return out;
};
// what everybody is told about a purchase: [['hat', { color, what, by }], ...]
export const pieces = (plan) => (plan.id === 'all' ? KINDS.map((k) => [k, { ...plan[k], by: plan.by, lot: true }]) : [[plan.id, { color: plan.color, what: plan.what, by: plan.by }]]);
