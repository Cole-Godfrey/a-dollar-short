import { createLight } from './light.js';
import { createWorld } from './world.js';
import { createSound } from './sound.js';
import { createShop, PLAN } from './shop.js';
import { createUI, el, $, money, giver } from './ui.js';
import { LEVELS, TITLE, INSIDE, ITEMS, NEVER } from './levels.js';
import { KINDS, pieces } from './pack.js';

const SAVE = 'a-dollar-short', BOUGHT = 'a-dollar-short-bought';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage can be blocked */ } };

const canvas = $('#stage'), body = document.body, touch = matchMedia('(pointer: coarse)').matches;
const light = createLight(canvas), sound = createSound(), ui = createUI();
let save = { level: 0, costs: [], ms: 0, ...read(SAVE) };
let wardrobe = { price: '$1.40', hat: {}, shirt: {}, pants: {} };
let mode = 'title', plans = [], region = null, met = false;
const told = new Set();
let ease = 0; // how much to go easy on a slow machine
const EASE = [[2, 1], [1.5, 1], [1, 2], [1, 4], [1, 0]]; // most screen pixels per css pixel, new light every so many frames

const w = createWorld({ sound, wardrobe: () => wardrobe, on: { done, lost, loop } });
const shop = createShop({ wardrobe: () => wardrobe, sound, party: () => go(LEVELS.length - 1) });
Object.assign(w, { say: ui.say, also: ui.then, speak: ui.speak });
const later = (secs, run) => plans.push({ at: w.time + secs, run });
const what = (id) => wardrobe[id].what || `a ${id}`;
const join = (list, word = 'and') => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ${word} ${list.at(-1)}`;

// ---- getting through the game

function title() {
  mode = 'title';
  body.className = 'title';
  ui.clearBill(); ui.hush(); ui.unspeak();
  w.load(TITLE);
  w.him.born = w.time - 1;
  const more = $('#again');
  more.textContent = save.level < LEVELS.length - 1 ? `back to level ${save.level + 1}` : 'back to the party';
  dressing();
  layout();
}
// "a wizard hat from somebody.com and jorts from bob"
function bought(got) {
  const long = got.reduce((n, k) => n + what(k).length + (wardrobe[k].by || '').length, 0) > 110;
  const name = (k) => (long ? (k === 'pants' ? k : `a ${k}`) : what(k)), from = (k) => (wardrobe[k].by ? [' from ', giver(wardrobe[k])] : []);
  if (got.every((k) => wardrobe[k].lot)) return [join(got.map(name)), ...from(got[0])];
  return got.flatMap((k, i) => [!i ? '' : i < got.length - 1 ? ', ' : ' and ', name(k), ...from(k)]);
}
// the title says what he's got on so far
function dressing() {
  const got = KINDS.filter((k) => wardrobe[k].color), miss = KINDS.filter((k) => !wardrobe[k].color);
  $('#pitch').replaceChildren('a puzzle game with a budget of $1. ', ...(got.length ? ['people bought him ', ...bought(got)] : ['there was nothing left for his clothes']), miss.length ? `. it has to make $3, and so far it’s made $${got.length}.` : '. it had to make $3, and it did.');
  $('#again').hidden = !save.level || (!miss.length && save.level === LEVELS.length - 1); // his clothes lead to the party as well
  $('#dress').textContent = !miss.length ? 'see his clothes' : got.length ? `buy him ${miss.map((k) => (k === 'pants' ? k : `a ${k}`)).join(' or ')}` : 'buy him some clothes';
}

function go(n) {
  const L = LEVELS[n];
  mode = 'play';
  body.className = 'play';
  save.level = n;
  write(SAVE, save);
  plans = [];
  told.clear();
  met = false;
  ui.unspeak();
  w.load(L);
  ui.bill({ title: `level ${n + 1}`, rows: L.items, tap: toggle });
  sound.print(L.items.length);
  ui.refresh(w, wardrobe);
  ui.say(L.intro, { keep: true });
  if (n === 0) { later(1.6, () => point()); }
  layout();
  pads();
}
function point() { if (save.level === 0) ui.point(['him', 'ground', 'walking'].find((id) => !w.owned.has(id))); }

function toggle(id) {
  sound.start();
  if (w.leaving) return;
  if (id === 'clothes' || KINDS.includes(id)) {
    sound.pixel(2);
    if (KINDS.includes(id)) ui.point(null);
    const open = () => { if (KINDS.includes(id) && !wardrobe[id].color) shop.pick(id, stay); else shop.list({ met, then: stay }); };
    // sold everything in the level to afford a hat
    if (KINDS.includes(id) && !wardrobe[id].color && !w.spent()) { ui.say('good thinking, but you’re 40¢ short. it has to be real money, too.'); later(3.4, () => { if (!shop.open) open(); }); } else open();
    return;
  }
  if (id === 'end') { wait(); return; }
  const L = w.level, [, price] = ITEMS[id], has = w.owned.has(id);
  if (NEVER.has(id)) { sound.no(); ui.no(id); ui.say('those have to stay.'); return; }
  if (!has) {
    const short = price - (100 - w.spent());
    if (short > 0) {
      sound.no(); ui.no(id);
      ui.say(id === 'swimming' && short === 1 ? 'you’re 1¢ short. so close.' : short === 3 ? 'you’re 3¢ short. that’s what he cost.' : `you’re ${money(short)} short.`);
      return;
    }
  }
  w.set(id, !has);
  if (has) sound.back(); else sound.buy(price);
  if (id === 'graphics') has ? sound.ugly() : sound.pretty();
  if (id === 'wall4' && has) { sound.glass(); w.shake = 0.6; }
  ui.refresh(w, wardrobe);
  if (id === 'hint') { if (has) ui.hush(); else ui.say(L.hint, { keep: true }); } else {
    let line = L.lines[id]?.[has ? 1 : 0];
    if (typeof line === 'function') line = line(w);
    if (line) ui.say(line);
  }
  if (save.level === 0) point();
  pads();
}

// says so once when they try something he can't do
function cannot(id) {
  if (mode !== 'play' || w.has(id) || told.has(id) || w.leaving) return;
  told.add(id);
  if (id === 'walking') ui.say(w.has('him') ? 'he can’t walk yet. that’s 10¢.' : 'there’s nobody there yet.');
  else ui.say(w.level.items.includes('jumping') ? 'he can’t jump yet. that’s 30¢.' : 'he can’t jump. nobody paid for that here.');
}

function lost() { const l = w.level.lost; if (l) ui.say(typeof l === 'function' ? l(w) : l); }
function loop() { if (w.fell === 3 && w.level.lost) lost(); }

function done() {
  if (w.level.party) { later(0.5, inside); return; }
  save.costs[save.level] = w.spent();
  ui.stamp(`paid ${money(w.spent())}`);
  ui.hush();
  const n = save.level + 1;
  save.level = n;
  write(SAVE, save);
  later(0.75, () => { w.strike(); sound.rip(); });
  later(1.15, () => go(n));
}

// at the door of the party
w.meet = () => {
  const got = KINDS.filter((k) => wardrobe[k].color), miss = KINDS.filter((k) => !wardrobe[k].color);
  met = true;
  ui.point(null);
  if (!miss.length) {
    const all = join(got.map(what));
    ui.speak(`${all.length < 70 ? all : 'hat, shirt, pants'}. lovely. in you go.`, 21.6, 5, 5);
    sound.talk(9);
    ui.hush();
    later(1.6, () => { w.mem.welcome = true; });
    return;
  }
  ui.speak(got.length ? `very nice ${join(got)}. no ${join(miss, 'or')}, though.` : 'sorry. hat, shirt and pants only.', 21.6, 5, 4.4);
  sound.talk(got.length ? 7 : 6);
  ui.hush();
  later(1.9, () => ui.say([got.length ? 'so close.' : 'he hasn’t got any of those.', 'the red ones are for sale. for real money, though.'], { keep: true }));
  later(5, () => { if (mode === 'play' && w.mem.met && !shop.open) ui.point(miss[0]); });
  later(30, () => { if (mode === 'play' && w.mem.met && !shop.open) stay(); });
};
// nobody paid, so he stays outside. the level goes on until they've had enough
function stay() {
  if (mode !== 'play' || !w.level.party || !w.mem.met || w.mem.end || w.dressed()) return;
  w.mem.end = true;
  ui.refresh(w, wardrobe);
  ui.say('that’s all right. he can listen to the music from here.', { keep: true });
  ui.point('end');
  layout();
}
function wait() {
  mode = 'end';
  ui.unspeak();
  const got = KINDS.filter((k) => wardrobe[k].color);
  ui.say(got.length ? 'he’s used to waiting.' : 'he’ll be all right. it’s only snow.', { keep: true });
  score(got.length ? 'he’s still outside. they won’t let him in without the rest.' : 'he’s still outside, with nothing on.');
}
function inside() {
  mode = 'inside';
  plans = [];
  body.className = 'play inside';
  ui.unspeak();
  ui.clearBill();
  w.load(INSIDE);
  w.confetti(120);
  sound.fanfare();
  ui.say(['he made it.', 'whoever dressed him is in here too. go and say hello.', 'happy new year.'], { keep: true });
  later(21, () => { w.confetti(80); score('he got into the party.'); });
  layout();
  pads();
}
function score(line) {
  const mins = Math.floor(save.ms / 60000), secs = Math.round(save.ms / 1000) % 60;
  const share = el('button', { className: 'plain', type: 'button', textContent: 'copy the link' });
  share.onclick = () => shop.copy(share);
  const costs = LEVELS.slice(0, -1).map((_, i) => save.costs[i] ?? null);
  const miss = KINDS.filter((k) => !wardrobe[k].color);
  const paper = ui.score({ title: 'the end', costs, minutes: `it took ${mins ? `${mins} min ` : ''}${secs} s`, lines: [line], buttons: [
    miss.length ? el('button', { className: 'big', type: 'button', textContent: miss.length === 3 ? 'buy him some clothes' : `buy him ${join(miss.map((k) => (k === 'pants' ? k : `a ${k}`)), 'or')}`, onclick: () => shop.list({ met: true }) }) : null,
    share,
    el('button', { className: 'plain', type: 'button', textContent: 'play again', onclick: () => { save = { level: 0, costs: [], ms: 0 }; sound.quiet(); go(0); } }),
  ].filter(Boolean) });
  sound.print(8);
  layout();
  return paper;
}

// ---- what he's wearing, for everybody

async function dressUp(first) {
  let next = null;
  try { next = await (await fetch(`wardrobe.json?${Date.now()}`, { cache: 'no-store' })).json(); } catch { return; }
  const mine = read(BOUGHT) || {};
  for (const k of KINDS) if (!next[k].color && mine[k]) Object.assign(next[k], mine[k]);
  const fresh = KINDS.filter((k) => next[k].color && !wardrobe[k].color);
  wardrobe = next;
  ui.refresh(w, wardrobe);
  if (mode === 'title') dressing();
  if (first || !fresh.length) return;
  sound.fanfare();
  w.him.vy = 9; w.him.ground = false;
  w.confetti(50);
  if (mode !== 'title') ui.say(`somebody just bought him ${join(fresh.map(what))}.`);
  // don't throw away what somebody's typing unless it's sold
  if (shop.open && (shop.at === 'list' || fresh.includes(shop.at))) shop.list({ met });
  // that was the last thing he needed, and he's already at the door
  if (w.level.party && w.mem.met && w.dressed()) later(3, w.meet);
}

// ---- hands

const keys = new Set(), hold = { left: false, right: false };
let reach = 0;
const names = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump' };
const steer = () => { w.input.x = (keys.has('right') || hold.right ? 1 : 0) - (keys.has('left') || hold.left ? 1 : 0) || reach; };
addEventListener('keydown', (e) => {
  if (shop.open || $('#about').open || e.metaKey || e.ctrlKey || e.altKey) return;
  const on = e.target.closest?.('button, a');
  if (on && (e.key === ' ' || e.key === 'Enter')) return;
  if (names[e.key]) { e.preventDefault(); sound.start(); if (names[e.key] === 'jump') { if (!e.repeat) { cannot('jumping'); w.jump(); } } else { cannot('walking'); keys.add(names[e.key]); steer(); } } else if (e.key === 'm') mute();
  else if (/^[1-9]$/.test(e.key) && mode === 'play') { const b = [...document.querySelectorAll('#bill .paper:not(.old) li:not([hidden]) .item')][+e.key - 1]; b?.click(); }
});
addEventListener('keyup', (e) => { if (names[e.key]) { keys.delete(names[e.key]); steer(); } });
addEventListener('blur', () => { keys.clear(); hold.left = hold.right = false; reach = 0; steer(); });

function pads() {
  const pad = $('#pad');
  pad.hidden = !(touch || innerWidth < 800) || mode === 'title' || !w.has('walking');
  pad.querySelector('[data-go="jump"]').disabled = !w.has('jumping');
}
$('#pad').querySelectorAll('button').forEach((b) => {
  const go_ = b.dataset.go;
  const down = (e) => { e.preventDefault(); sound.start(); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); if (go_ === 'jump') w.jump(); else { hold[go_] = true; steer(); } };
  const up = () => { b.classList.remove('on'); if (go_ !== 'jump') { hold[go_] = false; steer(); } };
  b.addEventListener('pointerdown', down);
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});

const spot = (e) => { const r = canvas.getBoundingClientRect(); const [x, y] = w.toWorld(e.clientX - r.left, e.clientY - r.top); return { x, y }; };
canvas.addEventListener('pointerdown', (e) => {
  sound.start();
  const p = spot(e);
  w.pointer = p;
  if (w.grab(p.x, p.y)) { canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; e.preventDefault(); return; }
  if (mode === 'title') { if (Math.abs(p.x - w.him.x) < 1.6 && p.y < 4) { w.him.vy = 12; w.him.ground = false; sound.jump(); } return; }
  // a finger on the picture walks him towards it
  if (e.pointerType === 'touch' && w.has('wall4')) { reach = Math.abs(p.x - w.him.x) < 0.7 ? 0 : Math.sign(p.x - w.him.x); steer(); if (p.y > w.him.y + 5) w.jump(); }
});
canvas.addEventListener('pointermove', (e) => {
  const p = spot(e);
  w.pointer = p;
  if (w.hand) w.drag(p.x, p.y);
  else canvas.style.cursor = w.near(p.x, p.y) ? 'grab' : '';
});
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { w.drop(); canvas.style.cursor = ''; reach = 0; steer(); });

const speaker = 'M1 6h3l4-4v14l-4-4H1z';
function icon() {
  $('#mute').style.setProperty('--icon', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 18 18'><path d='${speaker}'/>${sound.muted ? "<path d='M11 6h2v2h-2zM13 8h2v2h-2zM15 10h2v2h-2zM15 6h2v2h-2zM11 10h2v2h-2z'/>" : "<path d='M10 7h2v4h-2zM13 5h2v8h-2z'/>"}</svg>`)}")`);
  $('#mute').setAttribute('aria-label', sound.muted ? 'turn the sound on' : 'turn the sound off');
}
function mute() { sound.start(); sound.toggle(); icon(); }
$('#mute').onclick = (e) => { if (e.detail) e.currentTarget.blur(); mute(); };
$('#play').onclick = (e) => { e.currentTarget.blur(); sound.start(); sound.rip(); save = { level: 0, costs: [], ms: 0 }; go(0); };
$('#again').onclick = (e) => { e.currentTarget.blur(); sound.start(); go(Math.min(save.level, LEVELS.length - 1)); };
$('#dress').onclick = () => { sound.start(); shop.list(); };
$('#help').onclick = () => {
  const box = $('#about'), close = () => box.close();
  const link = (href, textContent) => el('a', { href, textContent, target: '_blank', rel: 'noopener' });
  box.replaceChildren(el('div', {},
    el('h2', { textContent: 'a dollar short' }),
    el('p', { textContent: 'get him to the door. everything in the level has a price, and you have $1. tap a thing in the list to buy it, tap it again to take it back and get the money back.' }),
    el('p', { textContent: touch ? 'hold the arrows to walk. the jump button shows up once he can jump.' : 'walk with the arrow keys or a and d, jump with space. the number keys work the list too, 1 is the top line.' }),
    el('p', { textContent: 'if you’re stuck, hints are 5¢ and you can take them back afterwards.' }),
    el('p', { textContent: `his clothes are the only thing that costs real money. there’s one hat, one shirt and one pair of pants, ${wardrobe.price} each, and once somebody has bought one it’s gone.` }),
    el('p', {}, 'the code is on ', link('https://github.com/Cole-Godfrey/a-dollar-short', 'github'), '. there’s another game about a dollar, ', link('https://cole-godfrey.github.io/one-left/', 'one left'), '.'),
    el('div', { className: 'row' }, el('button', { className: 'plain', type: 'button', textContent: 'close', onclick: close }),
      mode === 'play' && !w.level.party ? el('button', { className: 'plain', type: 'button', textContent: 'skip this level', onclick: () => { close(); save.costs[save.level] = null; go(save.level + 1); } }) : null,
      mode !== 'title' ? el('button', { className: 'plain', type: 'button', textContent: 'title', onclick: () => { close(); sound.quiet(); title(); } }) : null)));
  box.showModal();
  box.focus();
};
$('#about').addEventListener('click', (e) => { if (e.target.id === 'about') e.target.close(); });

// ---- fitting it on the screen

function layout() {
  const W = innerWidth, H = innerHeight, bill = $('#bill'), tall = W < 800 && W <= H, flatPhone = !tall && H <= 520;
  const shown = !bill.hidden;
  let height = H, side = 0;
  bill.classList.remove('tight');
  if (mode === 'title') region = { x: 0, y: H * 0.45, w: W, h: H * 0.55, low: TITLE.low };
  else if (tall) {
    const list = shown ? bill.querySelector('.paper:not(.old)')?.offsetHeight || 0 : 0;
    height = Math.max(H * 0.3, H - list);
    // enough ground under him for the arrows
    const arrows = H <= 640 ? 54 : 62;
    region = { x: 0, y: 0, w: W, h: height, low: -Math.max(4.6, (arrows + 4) / (W / 33), Math.min(8, (arrows * 16.8) / Math.max(1, height - arrows))) };
  } else {
    side = shown ? (flatPhone ? 276 : 408) : 0;
    region = { x: 0, y: 0, w: W - side, h: H, low: touch && flatPhone ? -7 : -4.6 };
  }
  TITLE.span = tall ? 17 : 27;
  ui.side = side;
  document.documentElement.style.setProperty('--side', `${side}px`);
  canvas.style.height = `${height}px`;
  const ratio = Math.min(devicePixelRatio || 1, EASE[ease][0]);
  const cw = Math.round(W * ratio), ch = Math.round(height * ratio);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const pad = $('#pad');
  pad.style.bottom = `${H - height + 8}px`;
  pad.style.paddingRight = `${side + 14}px`;
  w.look(W, height, region);
}
addEventListener('resize', () => { layout(); pads(); });
new ResizeObserver(() => layout()).observe($('#bill'));

// ---- running

let last = 0, spent = 0, count = 0, asleep = false;
function advance(dt) {
  const n = Math.max(1, Math.ceil(dt * 90));
  for (let i = 0; i < n; i++) w.update(dt / n);
  if (mode === 'play' && !shop.open) save.ms += dt * 1000;
  for (const p of plans.filter((p) => p.at <= w.time)) { plans.splice(plans.indexOf(p), 1); p.run(); }
}
function paint() {
  w.look(innerWidth, parseFloat(canvas.style.height), region);
  light?.draw(w.draw(), w.view, w.sky, { graphics: w.k('graphics'), time: w.time, every: EASE[ease][1] });
  ui.tick(w);
}
function frame(now) {
  requestAnimationFrame(frame);
  if (asleep || game.manual) return;
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
  if (now - last < 300 && now > 3000) { spent += now - last; count++; } // starting up is always slow
  if (count === 40 || spent > 2500) { if (spent / count > (ease < 3 ? 34 : 90) && ease < 4) { ease++; layout(); } spent = count = 0; }
  last = now;
  advance(dt);
  paint();
}
document.addEventListener('visibilitychange', () => { asleep = document.hidden; sound.pause(asleep); last = performance.now(); spent = count = 0; if (asleep) write(SAVE, save); else dressUp(); });
canvas.addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 300));

const game = window.game = { w, ui, shop, go, title, toggle, advance, paint, layout, later, inside, LEVELS, manual: false, get save() { return save; }, get mode() { return mode; }, get ease() { return ease; }, set ease(v) { ease = v; layout(); }, get wardrobe() { return wardrobe; }, set wardrobe(v) { wardrobe = v; } };

if (!light) body.append(el('p', { className: 'sorry', textContent: 'this game needs webgl 2, and this browser hasn’t got it.' }));
icon();
title();
requestAnimationFrame(frame);
await dressUp(true);
dressing();
setInterval(() => { if (!document.hidden) dressUp(); }, 40000);

// back from stripe
const paid = new URLSearchParams(location.search).get('paid');
if (paid === 'all' || KINDS.includes(paid)) {
  history.replaceState(null, '', location.pathname);
  const plan = read(PLAN), mine = plan?.id === paid ? plan : null;
  if (mine) {
    const got = pieces(mine);
    write(BOUGHT, { ...read(BOUGHT), ...Object.fromEntries(got) });
    for (const [k, thing] of got) if (!wardrobe[k].color) Object.assign(wardrobe[k], thing);
    dressing();
  }
  w.confetti(120);
  shop.thanks(mine);
}
