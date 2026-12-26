// run this after a sale: node dress.mjs <client reference id from the stripe payment> [2026-12-31]
// it writes what the buyer picked into wardrobe.json, which everybody's game reads
import fs from 'node:fs';
import { unpacked, pieces } from './src/pack.js';

const stop = (why) => { console.error(why); process.exit(1); };
const picked = unpacked(process.argv[2] || '');
if (!picked) stop('that isn’t a reference from the game');
const all = JSON.parse(fs.readFileSync('wardrobe.json', 'utf8'));
const on = process.argv[3] || new Date().toLocaleDateString('sv'); // sweden writes dates as 2026-12-31
for (const [id, thing] of pieces(picked)) {
  if (all[id].color) stop(`he already has one: ${all[id].what}`);
  all[id] = { ...thing, on };
  console.log(`${id}: ${thing.what}, ${thing.color}, from ${thing.by || 'nobody in particular'}`);
}
delete all.all; // the outfit is only for sale while he has nothing
fs.writeFileSync('wardrobe.json', JSON.stringify(all, null, 2) + '\n');
console.log('now commit and push wardrobe.json');
