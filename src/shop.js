// the only things here that cost real money
import { el, $, px, giver } from './ui.js';
import { KINDS, packed, clean } from './pack.js';

const SKIN = { hat: '#fbd0b2', shirt: '#f1bd9c', pants: '#e6ab88' };
const DYES = ['#e23b2e', '#f28c28', '#f7cf3d', '#58b368', '#2f8f9d', '#3f6fd8', '#8a4fd0', '#f07fb4', '#f4f1ea', '#2b2a33'];
const FIRST = { hat: DYES[2], shirt: DYES[0], pants: DYES[5] };
const HINTS = { hat: 'a very small sombrero', shirt: 'a hawaiian shirt', pants: 'cargo shorts' };
const SHORT = { ...HINTS, hat: 'a tiny sombrero' };
const ask = { hat: 'what kind of hat is it?', shirt: 'what kind of shirt is it?', pants: 'what kind of pants are they?' };
const a = (id) => (id === 'pants' ? 'pants' : `a ${id}`);
const and = (list) => `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
const MOST = { what: 40, by: 24, piece: 30 }; // letters
export const PLAN = 'a-dollar-short-plan';

export function createShop({ wardrobe, sound, party }) {
  const box = $('#shop');
  let closed = null, at = '';
  const show = (...kids) => { box.replaceChildren(el('div', {}, ...kids)); if (!box.open) box.showModal(); box.scrollTop = 0; box.focus(); };
  const close = () => box.close();
  box.addEventListener('close', () => { const f = closed; closed = null; f?.(); });
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  const from = (g) => (g.by ? ['from ', giver(g)] : ['from somebody nice']);
  const button = (className, textContent, onclick, more) => el('button', { className, type: 'button', textContent, onclick, ...more });
  const field = (name, max, placeholder, more) => el('input', { maxLength: max, placeholder, autocomplete: 'off', spellcheck: false, name, ...more });
  const line = (what, price) => el('p', {}, el('span', { textContent: what }), el('em'), el('span', { textContent: price }));
  const toParty = () => button('big', 'go to the party', () => { closed = null; close(); party(); });

  function list({ met = false, then } = {}) {
    if (then) closed = then;
    at = 'list';
    const all = wardrobe(), left = KINDS.filter((id) => !all[id].color);
    const rack = el('div', { className: 'rack' });
    for (const id of KINDS) {
      const g = all[id];
      rack.append(px(g.color || SKIN[id]), el('div', {}, g.color ? g.what || a(id) : a(id), g.color ? el('small', {}, ...from(g)) : null),
        g.color ? el('span', { textContent: 'sold', style: { color: '#a9a3ba' } }) : button('big', 'buy it', () => pick(id), { 'aria-label': `buy him ${a(id)}` }));
    }
    if (left.length === 3 && all.all?.pay) rack.append(el('span'), el('div', { className: 'lot' }, 'all three', el('small', { textContent: `${all.all.price}, and they’ll let him into the party` })), button('big lot', 'buy it', () => outfit(), { 'aria-label': 'buy him all three' }));
    if (!left.length) {
      show(el('h2', { textContent: 'he’s dressed' }), el('p', { textContent: 'people bought him clothes, so they’ll let him into the party now.' }), rack, el('div', { className: 'row' }, toParty(), button('plain', 'back', close)));
      return;
    }
    show(
      el('h2', { textContent: 'his clothes' }),
      el('div', { className: 'till' }, line('this game has to make', '$3.00'), line('so far it’s made', `$${3 - left.length}.00`)),
      el('p', { textContent: `${met ? 'they won’t let him in like that.' : left.length < 3 ? `he still needs ${left.map(a).join(' and ')}.` : 'he hasn’t got any.'} these cost real money, ${all.price} each, which is a dollar after the card fee.` }),
      el('p', { textContent: 'there’s one of each for the whole internet. pick a color, say what it is and who it’s from, and he’ll wear it in everybody’s game.' }),
      rack,
      el('p', { textContent: 'he needs all three for the new year’s party in the last level. whoever bought them is in there too, by name.' }),
      el('div', { className: 'row' }, button('plain', 'back to the game', close)),
    );
  }

  const by = () => field('by', MOST.by, 'you, or your site');
  const wears = (names, who) => `he’ll be wearing ${names}${who ? `, from ${who}` : ''}.`;
  // the end of both forms: who it's from, how it'll read, and the way to stripe
  function rest(form, who, quote, price, pay, plan) {
    form.append(
      el('label', { className: 'field' }, el('span', { textContent: 'who’s it from? if it’s a site, the title screen links to it.' }), who),
      quote,
      el('div', { className: 'row' }, el('button', { className: 'big', textContent: `pay ${price}` }), button('plain', 'back', () => list())),
      el('p', { className: 'small', textContent: 'you pay on stripe’s page and come straight back here. if somebody beats you to it, you don’t pay. nasty ones get changed. the money goes to cole godfrey.' }),
    );
    form.onsubmit = (e) => {
      e.preventDefault();
      const picked = plan();
      try { localStorage.setItem(PLAN, JSON.stringify(picked)); } catch { /* stripe remembers it anyway */ }
      sound.coin();
      const link = new URL(pay);
      link.searchParams.set('client_reference_id', packed(picked));
      location.href = link.href;
    };
  }

  function pick(id, then) {
    if (then) closed = then;
    at = id;
    const all = wardrobe();
    let color = FIRST[id];
    const doll = el('div', { className: 'doll' }), quote = el('p', { className: 'quote' });
    const what = field('what', MOST.what, HINTS[id]), who = by();
    const paint = (now) => {
      doll.replaceChildren(...KINDS.map((k) => px(k === id ? color : all[k].color || SKIN[k], k === id && now ? 'now' : '')));
      quote.textContent = wears(clean(what.value, MOST.what) || HINTS[id], clean(who.value, MOST.by));
    };
    const any = el('input', { type: 'color', value: '#7bc47f', 'aria-label': 'any other color' });
    any.oninput = () => { color = any.value; form.querySelectorAll('[name="dye"]').forEach((r) => { r.checked = false; }); paint(true); };
    const form = el('form', {},
      el('fieldset', {}, el('legend', { textContent: 'color' }), el('div', { className: 'dyes' },
        ...DYES.map((d) => { const r = el('input', { type: 'radio', name: 'dye', value: d, checked: d === color, 'aria-label': d }); r.onchange = () => { color = d; sound.pixel(3); paint(true); }; return el('label', {}, r, el('span', { style: { background: d } })); }),
        el('label', { className: 'any' }, any, el('b', { textContent: 'or any' })))),
      el('label', { className: 'field' }, el('span', { textContent: `${ask[id]} it’s one pixel, so people need telling.` }), what));
    rest(form, who, quote, all.price, all[id].pay, () => ({ id, color, what: clean(what.value, MOST.what) || HINTS[id], by: clean(who.value, MOST.by) }));
    what.oninput = who.oninput = () => paint();
    show(el('h2', { textContent: a(id) }), el('div', { className: 'fit' }, doll, form));
    paint();
  }

  // all three at once
  function outfit() {
    at = 'all';
    const { all } = wardrobe(), color = { ...FIRST }, what = {};
    const doll = el('div', { className: 'doll' }), quote = el('p', { className: 'quote' }), who = by();
    const name = (k) => clean(what[k].value, MOST.piece, MOST.piece) || SHORT[k];
    const paint = (now) => {
      doll.replaceChildren(...KINDS.map((k) => px(color[k], k === now ? 'now' : '')));
      quote.textContent = wears(and(KINDS.map(name)), clean(who.value, MOST.by, MOST.by));
    };
    const rows = KINDS.map((k) => {
      const dye = el('input', { type: 'color', value: color[k], 'aria-label': `the color of the ${k}` });
      dye.oninput = () => { color[k] = dye.value; paint(k); };
      what[k] = field(k, MOST.piece, SHORT[k], { 'aria-label': ask[k] });
      what[k].oninput = () => paint();
      return el('div', { className: 'piece' }, dye, what[k]);
    });
    const form = el('form', {}, el('fieldset', { className: 'field' }, el('legend', { textContent: 'tap a color to change it, and say what everything is.' }), ...rows));
    rest(form, who, quote, all.price, all.pay, () => ({ id: 'all', by: clean(who.value, MOST.by, MOST.by), ...Object.fromEntries(KINDS.map((k) => [k, { color: color[k], what: name(k) }])) }));
    who.oninput = () => paint();
    show(el('h2', { textContent: 'all three' }), el('div', { className: 'fit' }, doll, form));
    paint();
  }

  // back from stripe
  function thanks(plan) {
    at = 'thanks';
    const left = KINDS.filter((k) => !wardrobe()[k].color);
    const share = button(left.length ? 'big' : 'plain', 'copy the link', () => copy(share));
    const got = plan?.id === 'all' ? and(KINDS.map((k) => plan[k].what)) : plan?.what;
    show(
      el('h2', { textContent: 'thank you' }),
      el('p', { textContent: plan ? `he’s wearing ${got}, and he’s very pleased with ${plan.id === 'pants' || plan.id === 'all' ? 'them' : 'it'}.` : 'he’s very pleased.' }),
      el('p', { textContent: 'it takes a few minutes to reach everybody else’s game. after that it’s his for good.' }),
      el('p', { textContent: left.length ? `he still needs ${left.map(a).join(' and ')} before they let him into the party. maybe you know somebody.` : 'that’s everything he needed, so they’ll let him into the party now. you’re in there too.' }),
      el('div', { className: 'row' }, left.length ? null : toParty(), share, button('plain', 'back to the game', close)),
    );
  }
  async function copy(b) {
    const url = 'https://cole-godfrey.github.io/a-dollar-short/';
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'a dollar short', url });
      else { await navigator.clipboard.writeText(url); b.textContent = 'copied'; }
    } catch { /* closed the share sheet */ }
  }
  return { list, pick, outfit, thanks, copy, get open() { return box.open; }, get at() { return at; } };
}
