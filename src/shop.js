// the only things here that cost real money
import { el, $, px } from './ui.js';
import { KINDS, packed, clean } from './pack.js';

const SKIN = { hat: '#fbd0b2', shirt: '#f1bd9c', pants: '#e6ab88' };
const DYES = ['#e23b2e', '#f28c28', '#f7cf3d', '#58b368', '#2f8f9d', '#3f6fd8', '#8a4fd0', '#f07fb4', '#f4f1ea', '#2b2a33'];
const HINTS = { hat: 'a very small sombrero', shirt: 'a hawaiian shirt', pants: 'cargo shorts' };
const ask = { hat: 'what kind of hat is it?', shirt: 'what kind of shirt is it?', pants: 'what kind of pants are they?' };
const a = (id) => (id === 'pants' ? 'pants' : `a ${id}`);
const MOST = { what: 40, by: 24 }; // letters
export const PLAN = 'a-dollar-short-plan';

export function createShop({ wardrobe, sound }) {
  const box = $('#shop');
  let closed = null, at = '';
  const show = (...kids) => { box.replaceChildren(el('div', {}, ...kids)); if (!box.open) box.showModal(); box.scrollTop = 0; box.focus(); };
  const close = () => box.close();
  box.addEventListener('close', () => { const f = closed; closed = null; f?.(); });
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  const from = (g) => (g.by ? `from ${g.by}` : 'from somebody nice');

  function list({ met = false, then } = {}) {
    if (then) closed = then;
    at = 'list';
    const all = wardrobe(), left = KINDS.filter((id) => !all[id].color);
    const rack = el('div', { className: 'rack' });
    for (const id of KINDS) {
      const g = all[id];
      rack.append(px(g.color || SKIN[id]), el('div', {}, g.color ? g.what || a(id) : a(id), g.color ? el('small', { textContent: from(g) }) : null),
        g.color ? el('span', { textContent: 'sold', style: { color: '#a9a3ba' } }) : el('button', { className: 'big', type: 'button', textContent: 'buy it', onclick: () => pick(id), 'aria-label': `buy him ${a(id)}` }));
    }
    show(
      el('h2', { textContent: left.length ? 'his clothes' : 'he’s dressed' }),
      left.length ? el('p', { textContent: `${met ? 'they won’t let him in like that, and the budget’s gone.' : `the budget was $1, so ${left.length < 3 ? 'he’s short of a few' : 'he hasn’t got any'}.`} these cost real money, ${all.price} each. that’s a dollar after the card fee.` }) : el('p', { textContent: 'three people bought him clothes, so he can go to the party now.' }),
      left.length ? el('p', { textContent: 'there’s only one hat, one shirt and one pair of pants, ever. whoever buys one picks the color and says what it is, and he wears it in everybody’s game from then on.' }) : null,
      rack,
      left.length ? el('p', { textContent: 'the last level is a party, and he needs all three to get in. the people who bought them are in there too, by name.' }) : null,
      el('div', { className: 'row' }, el('button', { className: 'plain', type: 'button', textContent: left.length ? 'back to the game' : 'back', onclick: close })),
    );
  }

  function pick(id, then) {
    if (then) closed = then;
    at = id;
    const all = wardrobe(), pay = all[id].pay;
    let color = DYES[{ hat: 2, shirt: 0, pants: 5 }[id]];
    const doll = el('div', { className: 'doll' });
    const quote = el('p', { className: 'quote' });
    const what = el('input', { maxLength: MOST.what, placeholder: HINTS[id], autocomplete: 'off', spellcheck: false, name: 'what' });
    const by = el('input', { maxLength: MOST.by, placeholder: 'you, your cat, your site', autocomplete: 'off', spellcheck: false, name: 'by' });
    const paint = (now) => {
      doll.replaceChildren(...KINDS.map((k) => px(k === id ? color : all[k].color || SKIN[k], k === id && now ? 'now' : '')));
      const name = clean(by.value, MOST.by);
      quote.textContent = `he’ll be wearing ${clean(what.value, MOST.what) || HINTS[id]}${name ? `, from ${name}` : ''}.`;
    };
    const any = el('input', { type: 'color', value: '#7bc47f', 'aria-label': 'any other color' });
    any.oninput = () => { color = any.value; form.querySelectorAll('[name="dye"]').forEach((r) => { r.checked = false; }); paint(true); };
    const form = el('form', {},
      el('fieldset', {}, el('legend', { textContent: 'color' }), el('div', { className: 'dyes' },
        ...DYES.map((d) => { const r = el('input', { type: 'radio', name: 'dye', value: d, checked: d === color, 'aria-label': d }); r.onchange = () => { color = d; sound.pixel(3); paint(true); }; return el('label', {}, r, el('span', { style: { background: d } })); }),
        el('label', { className: 'any' }, any, el('b', { textContent: 'or any' })))),
      el('label', { className: 'field' }, el('span', { textContent: `${ask[id]} it’s one pixel, so people need telling.` }), what),
      el('label', { className: 'field' }, el('span', { textContent: 'who’s it from?' }), by),
      quote,
      el('div', { className: 'row' }, pay ? el('button', { className: 'big', textContent: `pay ${all.price}` }) : el('p', { className: 'note', textContent: 'the till isn’t open yet. come back in a bit.' }), el('button', { className: 'plain', type: 'button', textContent: 'back', onclick: () => list() })),
      el('p', { className: 'small', textContent: 'you pay on stripe’s page and come straight back here. if somebody beats you to it, you don’t pay. nasty ones get changed. the money goes to cole godfrey.' }),
    );
    what.oninput = by.oninput = () => paint();
    form.onsubmit = (e) => {
      e.preventDefault();
      const plan = { id, color, what: clean(what.value, MOST.what) || HINTS[id], by: clean(by.value, MOST.by) };
      try { localStorage.setItem(PLAN, JSON.stringify(plan)); } catch { /* stripe remembers it anyway */ }
      sound.coin();
      const link = new URL(pay);
      link.searchParams.set('client_reference_id', packed(plan));
      location.href = link.href;
    };
    show(el('h2', { textContent: a(id) }), el('div', { className: 'fit' }, doll, form));
    paint();
  }

  // back from stripe
  function thanks(plan) {
    at = 'thanks';
    const left = KINDS.filter((k) => !wardrobe()[k].color);
    const share = el('button', { className: 'big', type: 'button', textContent: 'copy the link' });
    share.onclick = () => copy(share);
    show(
      el('h2', { textContent: 'thank you' }),
      el('p', { textContent: plan ? `he’s wearing ${plan.what}, and he’s very pleased with ${plan.id === 'pants' ? 'them' : 'it'}.` : 'he’s very pleased.' }),
      el('p', { textContent: 'it takes a few minutes to reach everybody else’s game. after that it’s his for good.' }),
      left.length ? el('p', { textContent: `he still needs ${left.map(a).join(' and ')} before they let him into the party. maybe you know somebody.` }) : el('p', { textContent: 'that was the last thing he needed. he can go to the party now.' }),
      el('div', { className: 'row' }, share, el('button', { className: 'plain', type: 'button', textContent: 'back to the game', onclick: close })),
    );
  }
  async function copy(button) {
    const url = 'https://cole-godfrey.github.io/a-dollar-short/';
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'a dollar short', url });
      else { await navigator.clipboard.writeText(url); button.textContent = 'copied'; }
    } catch { /* closed the share sheet */ }
  }
  return { list, pick, thanks, copy, get open() { return box.open; }, get at() { return at; } };
}
