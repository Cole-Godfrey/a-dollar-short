import { ITEMS } from './levels.js';
import { KINDS } from './pack.js';

export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') Object.assign(e.style, v);
    else if (k.startsWith('aria') || k === 'role' || k.startsWith('data-')) e.setAttribute(k, v);
    else e[k] = v;
  }
  e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
export const $ = (q) => document.querySelector(q);
export const money = (c) => (c === 0 ? 'free' : c < 100 ? `${c}¢` : `$${(c / 100).toFixed(2)}`);
// whoever bought it. a link only gets there after somebody has looked at the site
export const giver = (g) => (g.link ? el('a', { href: g.link, target: '_blank', rel: 'noopener sponsored', textContent: g.by }) : g.by);
export const px = (color, more = '') => el('span', { className: `px ${more}`, style: { background: color } });

export function createUI() {
  const say = $('#say'), bubble = $('#bubble'), bill = $('#bill');
  let queue = [], until = 0, stay = false, speech = null, now = 0;

  const ui = {
    // one line, or a few after each other. keep: stays until something else is said
    say(lines, { keep = false } = {}) {
      queue = [].concat(lines).filter(Boolean);
      stay = keep;
      next();
    },
    then(line) { if (until) { queue.push(line); stay = false; } else ui.say(line); },
    hush() { queue = []; until = 0; say.classList.remove('on'); },
    speak(text, x, y, secs) { bubble.textContent = text; bubble.hidden = false; speech = { x, y, until: now + secs }; },
    tick(w) {
      now = w.time;
      if (until && now > until) { if (queue.length) next(); else if (!stay) ui.hush(); }
      if (speech) {
        if (now > speech.until) { bubble.hidden = true; speech = null; } else {
          const [sx, sy] = w.toScreen(speech.x, speech.y), half = bubble.offsetWidth / 2 + 8;
          bubble.style.left = `${Math.max(half, Math.min(w.size[0] - ui.side - half, sx))}px`;
          bubble.style.top = `${Math.max(bubble.offsetHeight + 60, sy)}px`;
        }
      }
    },
    side: 0,
    unspeak() { bubble.hidden = true; speech = null; },

    // the price list
    bill({ title, rows, tap, foot }) {
      const paper = el('div', { className: 'paper new' }, el('p', { className: 'head' }, el('b', { textContent: title, style: { fontWeight: 400 } }), el('span', { textContent: 'budget $1.00' })));
      const list = el('ul');
      for (const row of rows) {
        const button = el('button', { className: 'item', type: 'button', role: 'checkbox', 'aria-checked': 'false', 'data-id': row }, el('i'), el('span'), el('em'), el('b'));
        button.onclick = (e) => { if (e.detail) button.blur(); tap(row, button); };
        list.append(el('li', {}, button));
      }
      paper.append(list, foot || el('p', { className: 'left' }, el('span', { textContent: 'left to spend' }), el('b')));
      bill.hidden = false;
      for (const old of bill.querySelectorAll('.paper:not(.old)')) { old.classList.remove('new'); old.classList.add('old'); old.inert = true; setTimeout(() => old.remove(), 520); }
      bill.append(paper);
      return paper;
    },
    // which things are in the game right now, and what that leaves
    refresh(w, wardrobe) {
      const paper = bill.querySelector('.paper:not(.old)');
      if (!paper?.querySelector('.item')) return; // the last receipt stays as it is
      const all = KINDS.every((k) => wardrobe[k].color);
      paper.querySelectorAll('.item').forEach((b) => {
        const id = b.dataset.id, [mark, name, , price] = b.children;
        if (KINDS.includes(id)) {
          const got = wardrobe[id];
          b.classList.add('real');
          b.setAttribute('aria-checked', got.color ? 'true' : 'false');
          mark.textContent = got.color ? '[x]' : '[ ]';
          name.replaceChildren(got.color ? got.what || `a ${id}` : id === 'pants' ? 'pants' : `a ${id}`);
          price.textContent = got.color ? 'paid' : wardrobe.price;
          return;
        }
        if (id === 'clothes') {
          b.classList.add('real');
          b.setAttribute('aria-checked', all ? 'true' : 'false');
          mark.textContent = all ? '[x]' : '[ ]';
          name.textContent = 'his clothes';
          price.textContent = all ? 'paid' : 'real money';
          return;
        }
        const [label, cents] = ITEMS[id], need = w.level.needs?.[id];
        const has = w.owned.has(id);
        b.parentNode.hidden = id === 'end' ? !w.mem.end : !!need && !w.owned.has(need) && !has;
        b.setAttribute('aria-checked', has ? 'true' : 'false');
        b.classList.toggle('fixed', !w.canReturn(id));
        mark.textContent = has ? '[x]' : '[ ]';
        name.textContent = label;
        price.textContent = money(cents);
      });
      const left = paper.querySelector('.left b');
      if (left) left.textContent = money(100 - w.spent()).replace('free', '0¢');
    },
    no(id) {
      for (const e of bill.querySelectorAll(`.paper:not(.old) .item[data-id="${id}"], .paper:not(.old) .left`)) { e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); setTimeout(() => e.classList.remove('no'), 420); }
    },
    point(id) { bill.querySelectorAll('.item').forEach((b) => b.classList.toggle('ask', b.dataset.id === id)); },
    stamp(text) { bill.querySelector('.paper:not(.old)')?.append(el('span', { className: 'stamp', textContent: text })); },
    score({ title, costs, minutes, buttons, lines = [] }) {
      const rows = costs.map((c, i) => el('li', {}, el('span', { textContent: `level ${i + 1}` }), el('span', { textContent: c == null ? 'skipped' : money(c) })));
      const total = costs.reduce((a, c) => a + (c || 0), 0);
      const paper = ui.bill({ title, rows: [], foot: el('div', {}, el('ul', { className: 'score' }, ...rows), el('p', { className: 'left' }, el('span', { textContent: 'your game cost' }), el('b', { textContent: money(total) })), el('p', { className: 'note', textContent: minutes }), ...lines.map((t) => el('p', { textContent: t })), el('div', { className: 'row' }, ...buttons)) });
      paper.querySelector('.head span').textContent = '';
      return paper;
    },
    clearBill() { bill.hidden = true; bill.replaceChildren(); },
  };
  function next() {
    const line = queue.shift();
    if (!line) return;
    say.textContent = line;
    say.classList.add('on');
    until = now + Math.max(2.1, 0.9 + line.length * 0.058) * (queue.length ? 1 : 1.7);
  }
  return ui;
}
