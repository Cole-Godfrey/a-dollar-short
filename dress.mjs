// run this after a sale: node dress.mjs <client reference id from the stripe payment> [2026-12-31]
// it writes what the buyer picked into wardrobe.json, which everybody's game reads
import fs from 'node:fs';
import { unpacked } from './src/pack.js';

const picked = unpacked(process.argv[2] || '');
if (!picked) {
  console.error('that isn’t a reference from the game');
  process.exit(1);
}
const { id, color, what, by } = picked;
const all = JSON.parse(fs.readFileSync('wardrobe.json', 'utf8'));
if (all[id].color) {
  console.error(`he already has one: ${all[id].what}`);
  process.exit(1);
}
const on = process.argv[3] || new Date().toLocaleDateString('sv'); // sweden writes dates as 2026-12-31
all[id] = { color, what, by, on };
fs.writeFileSync('wardrobe.json', JSON.stringify(all, null, 2) + '\n');
console.log(`${id}: ${what}, ${color}, from ${by || 'nobody in particular'}. now commit and push wardrobe.json`);
