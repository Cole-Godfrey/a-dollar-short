// what somebody picked in the shop, packed so it fits in a link.
// stripe hands it back with the payment and only allows letters, digits, - and _, 200 at most
export const KINDS = ['hat', 'shirt', 'pants'];
export function packed({ id, color, what, by = '' }) {
  const bytes = new TextEncoder().encode([id, color, what, by].join('|'));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unpacked(s) {
  try {
    const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const [id, color, what, by] = new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))).split('|');
    return KINDS.includes(id) && /^#[0-9a-f]{6}$/i.test(color) ? { id, color, what: what || '', by: by || '' } : null;
  } catch { return null; }
}
export const clean = (s, max) => {
  let out = [...s.replace(/[|\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
  while (new TextEncoder().encode(out).length > 62) out = [...out].slice(0, -1).join('');
  return out;
};
