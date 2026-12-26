// the only things here that cost real money
import { el, $, px } from './ui.js';
import { KINDS, packed, clean } from './pack.js';

const SKIN = { hat: '#fbd0b2', shirt: '#f1bd9c', pants: '#e6ab88' };
const DYES = ['#e23b2e', '#f28c28', '#f7cf3d', '#58b368', '#2f8f9d', '#3f6fd8', '#8a4fd0', '#f07fb4', '#f4f1ea', '#2b2a33'];
const HINTS = { hat: 'a very small sombrero', shirt: 'a hawaiian shirt', pants: 'cargo shorts' };
const ask = { hat: 'what kind of hat is it?', shirt: 'what kind of shirt is it?', pants: 'what kind of pants are they?' };
const a = (id) => (id === 'pants' ? 'pants' : `a ${id}`);
export const PLAN = 'a-dollar-short-plan';

export function createShop({ wardrobe, sound, w, onClose }) {
  const box = $('#shop');
  let closed = null;
  const show = (...kids) => { box.replaceChildren(el('div', {}, ...kids)); if (!box.open) box.showModal(); box.scrollTop = 0; box.focus(); };
  const close = () => box.close();
  box.addEventListener('close', () => { const f = closed; closed = null; f?.(); onClose?.(); });
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  const from = (g) => (g.by ? `from ${g.by}` : 'from somebody nice');

  function list({ met = false, then } = {}) {
    if (then) closed = then;
    const all = wardrobe(), left = KINDS.filter((id) => !all[id].color);
    const rack = el('div', { className: 'rack' });
    for (const id of KINDS) {
      const g = all[id];
      rack.append(px(g.color || SKIN[id]), el('div', {}, g.color ? g.what || a(id) : a(id), g.color ? el('small', { textContent: from(g) }) : null),
        g.color ? el('span', { textContent: 'sold', style: { color: '#a9a3ba' } }) : el('button', { className: 'big', type: 'button', textContent: 'buy it', onclick: () => pick(id), 'aria-label': `buy him ${a(id)}` }));
    }
    show(
      el('h2', { textContent: left.length ? 'his clothes' : 'he’s dressed' }),
      left.length ? el('p', { textContent: met ? 'they won’t let him in like that, and the budget’s gone. so these are real.' : 'the budget was $1, so he hasn’t got any. these are real.' }) : null,
      left.length ? el('p', { textContent: `a dollar each, ${all.price} with the card fee, and each one can only be bought once. you pick the color and say what it is. he’ll wear it in everybody’s game from then on.` }) : el('p', { textContent: 'three people bought him clothes, so he can go to the party now.' }),
      rack,
      left.length ? el('p', { textContent: `when he has all three he gets into the party, and everybody can see how it ends. you’ll be at the party too.` }) : null,
      el('div', { className: 'row' }, el('button', { className: 'plain', type: 'button', textContent: left.length ? (met ? 'not me' : 'back to the game') : 'back', onclick: close })),
    );
  }

  function pick(id) {
    const all = wardrobe(), pay = all[id].pay;
    let color = DYES[{ hat: 2, shirt: 0, pants: 5 }[id]];
    const doll = el('div', { className: 'doll' });
    const quote = el('p', { className: 'quote' });
    const what = el('input', { maxLength: 28, placeholder: HINTS[id], autocomplete: 'off', spellcheck: false, name: 'what' });
    const by = el('input', { maxLength: 20, placeholder: 'if you like', autocomplete: 'off', spellcheck: false, name: 'by' });
    const paint = (now) => {
      doll.replaceChildren(...KINDS.map((k) => px(k === id ? color : all[k].color || SKIN[k], k === id && now ? 'now' : '')));
      const name = clean(by.value, 20);
      quote.textContent = `he’ll be wearing ${clean(what.value, 28) || HINTS[id]}${name ? `, from ${name}` : ''}.`;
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
      el('p', { className: 'small', textContent: 'you pay on stripe’s page and come straight back here. if somebody beats you to it, you don’t pay. nasty ones get changed. the money goes to cole godfrey, who put this online.' }),
    );
    what.oninput = by.oninput = () => paint();
    form.onsubmit = (e) => {
      e.preventDefault();
      const plan = { id, color, what: clean(what.value, 28) || HINTS[id], by: clean(by.value, 20) };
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
  void w;
  return { list, pick, thanks, copy, get open() { return box.open; }, SKIN };
}
