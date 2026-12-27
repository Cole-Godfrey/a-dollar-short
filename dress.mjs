// run this after a sale: node dress.mjs <client reference id from the stripe payment> [2026-12-31]
// it writes what the buyer picked into wardrobe.json, which everybody's game reads
import fs from 'node:fs';
import { unpacked, pieces } from './src/pack.js';

const stop = (why) => { console.error(why); process.exit(1); };
const picked = unpacked(process.argv[2] || '');
if (!picked) stop('that isn’t a reference from the game');
const all = JSON.parse(fs.readFileSync('wardrobe.json', 'utf8'));
// if it's from a site that's really there, the name becomes a link. look at the site before pushing
const site = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?)$/i.exec(picked.by)?.[1];
let link;
if (site) {
  try {
    const page = await fetch(`https://${site}`, { signal: AbortSignal.timeout(15000) });
    if (page.ok) link = `https://${site}`;
    console.log(`${page.url}: ${page.status}, ${/<title[^>]*>([^<]*)/i.exec(await page.text())?.[1].trim() || 'no title'}`);
  } catch { console.log(`${site} didn’t answer, so no link`); }
}
const on = process.argv[3] || new Date().toLocaleDateString('sv'); // sweden writes dates as 2026-12-31
for (const [id, thing] of pieces(picked)) {
  if (all[id].color) stop(`he already has one: ${all[id].what}`);
  all[id] = { ...thing, ...(link && { link }), on };
  console.log(`${id}: ${thing.what}, ${thing.color}, from ${thing.by || 'nobody in particular'}`);
}
delete all.all; // the outfit is only for sale while he has nothing
fs.writeFileSync('wardrobe.json', JSON.stringify(all, null, 2) + '\n');
console.log('now commit and push wardrobe.json');
