// every sound is made here, there are no audio files. the tune is the entertainer (scott joplin, 1902)
const KEY = 'a-dollar-short-mute';
const semis = { c: 0, 'c#': 1, d: 2, 'd#': 3, e: 4, f: 5, 'f#': 6, g: 7, 'g#': 8, a: 9, 'a#': 10, b: 11 };
const hz = (n) => { const [, name, oct] = n.match(/([a-g]#?)(\d)/); return 440 * 2 ** ((semis[name] - 9) / 12 + (+oct - 4)); };
// note and length in sixteenths, '-' is a rest
const TUNE = 'd4 1 d#4 1 e4 1 c5 2 e4 1 c5 2 e4 1 c5 5 - 1 c5 1 d5 1 d#5 1 e5 1 c5 1 d5 1 e5 2 b4 1 d5 2 c5 4 - 2 d4 1 d#4 1 e4 1 c5 2 e4 1 c5 2 e4 1 c5 5 - 1 a4 1 g4 1 f#4 1 a4 1 c5 1 e5 2 d5 1 c5 1 a4 1 d5 5 - 2'.split(' ');
const BASS = 'c3 g3 c3 g3 f3 c4 c3 g3 c3 g3 g2 d3 c3 g3 c3 g3 c3 g3 c3 g3 c3 g3 c3 g3 d3 a3 d3 f#3 g2 d3 g2 b2'.split(' ');
const notes = [];
let total = 0;
for (let i = 0; i < TUNE.length; i += 2) { if (TUNE[i] !== '-') notes.push([total, hz(TUNE[i]), +TUNE[i + 1]]); total += +TUNE[i + 1]; }
const LOOP = total; // 64, eight bars

export function createSound() {
  let ctx = null, out, room, noise, wind, song = null, party = null, muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* storage can be blocked */ }

  const s = {
    get muted() { return muted; },
    // browsers only allow sound after a tap
    start() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = muted ? 0 : 0.85;
      const limit = ctx.createDynamicsCompressor();
      out.connect(limit); limit.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const hall = ctx.createConvolver(), ir = ctx.createBuffer(2, ctx.sampleRate * 1.4, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3.6; }
      hall.buffer = ir;
      room = ctx.createGain(); room.gain.value = 0.26;
      room.connect(hall); hall.connect(out);
      wind = air(330, 0.6);
      wind.gain.gain.setTargetAtTime(0.028, ctx.currentTime, 2);
    },
    toggle() {
      muted = !muted;
      try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* fine */ }
      if (out) out.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.04);
      return muted;
    },
    pause(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); },

    // the till
    buy(cents) {
      const up = Math.min(cents, 120) / 120;
      hiss(0, 5200, 1.2, 0.09, 0.03); beep(0.02, 'square', 1180 + up * 260, 0.05, 0.035); beep(0.075, 'square', 1580 + up * 420, 0.09, 0.035);
      ping(0.09, 2637, 0.05, 0.5);
    },
    back() { beep(0, 'square', 880, 0.05, 0.03); beep(0.06, 'square', 587, 0.09, 0.03); hiss(0.05, 1900, 0.8, 0.07, 0.09); },
    no() { beep(0, 'square', 165, 0.09, 0.055); beep(0.12, 'square', 139, 0.15, 0.055); },
    print(lines = 5) { for (let i = 0; i < lines; i++) { hiss(i * 0.085, 3400 + (i % 2) * 700, 3, 0.05, 0.055); hiss(i * 0.085 + 0.03, 2600, 4, 0.04, 0.035); } },
    rip() { hiss(0, 2200, 0.5, 0.13, 0.2, 6200); },

    pixel(n) { beep(0, 'square', [392, 523, 784][n - 1] || 784, 0.05, 0.05); },
    step(foot) { hiss(0, foot ? 1500 : 1150, 1.6, 0.05, 0.028); beep(0, 'triangle', foot ? 250 : 210, 0.03, 0.03); },
    jump() { slide(0, 'square', 300, 640, 0.13, 0.04); },
    land(v) { thud(0, 130, Math.min(0.3, 0.05 + v * 0.011)); hiss(0, 700, 0.8, Math.min(0.1, v * 0.005), 0.06); },
    bump() { thud(0, 190, 0.12); },
    boing() { slide(0, 'triangle', 190, 760, 0.3, 0.2); slide(0.03, 'square', 380, 1240, 0.2, 0.025); },
    hurt() { slide(0, 'sawtooth', 420, 110, 0.26, 0.07); thud(0, 120, 0.24); },
    lost() { slide(0, 'triangle', 720, 150, 0.5, 0.12); },
    door() { [523, 659, 784, 1047].forEach((f, i) => ping(i * 0.075, f, 0.1, 0.8)); },
    grab() { slide(0, 'square', 420, 920, 0.09, 0.035); },
    splash() { hiss(0, 1400, 0.5, 0.34, 0.35, 420); thud(0, 90, 0.25); for (let i = 0; i < 5; i++) slide(0.15 + i * 0.07, 'sine', 500 + Math.random() * 500, 1100, 0.06, 0.05); },
    tide(up) { hiss(0, up ? 300 : 900, 0.5, 0.2, 1.5, up ? 900 : 260); },
    flop() { hiss(0, 900, 1.2, 0.06, 0.04); },
    glass() { hiss(0, 5200, 0.6, 0.26, 0.16); for (let i = 0; i < 14; i++) ping(0.02 + Math.random() * 0.55, 2300 + Math.random() * 4300, 0.045, 0.3); thud(0, 160, 0.2); },
    pretty() { [262, 330, 392, 494, 587, 740].forEach((f, i) => ping(i * 0.055, f * 2, 0.055, 1.6)); },
    ugly() { [440, 330, 220].forEach((f, i) => beep(i * 0.05, 'square', f, 0.05, 0.03)); },
    shout() { [[0, 300], [0.13, 380], [0.27, 330], [0.42, 260], [0.6, 350], [0.76, 220]].forEach(([t, f]) => voice(t, f)); },
    talk(n = 5) { for (let i = 0; i < n; i++) voice(i * 0.1, 130 + (i * 37 % 60), 0.07); },
    coin() { for (const [t, f] of [[0, 2350], [0.07, 3130]]) for (const k of [1, 1.51, 2.76]) ping(t, f * k, 0.07 / k, 0.9); },
    fanfare() { [[0, 392], [0.12, 523], [0.24, 659], [0.36, 784], [0.6, 659], [0.72, 1047]].forEach(([t, f]) => { ping(t, f, 0.13, 1.1); beep(t, 'square', f, 0.1, 0.035); }); },

    // the cheapest song they had, on the cheapest thing that plays it
    boombox(level) {
      if (!ctx) return;
      if (!level) { song?.stop(); song = null; return; }
      if (!song) song = band((t, f, len, bass) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = bass ? 'triangle' : 'square'; o.frequency.value = f; g.gain.setValueAtTime(bass ? 0.5 : 0.32, t); g.gain.setTargetAtTime(0, t + len * 0.7, 0.015); o.connect(g); g.connect(song.in); o.start(t); o.stop(t + len + 0.1); });
      song.level([0, 0.07, 0.17, 0.3][level], [0, 1500, 2600, 6000][level]);
    },
    // the same song, but they could afford a band. level: how much of it gets through the wall
    party(level) {
      if (!ctx) return;
      if (!level && !party) return;
      if (!party) {
        party = band((t, f, len, bass) => {
          for (const [k, g0, type] of bass ? [[1, 0.6, 'sine'], [2, 0.2, 'triangle']] : [[1, 0.3, 'triangle'], [2, 0.12, 'sine'], [0.5, 0.1, 'square']]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f * k; g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.001, t + len + (bass ? 0.12 : 0.25)); o.connect(g); g.connect(party.in); o.start(t); o.stop(t + len + 0.4); }
        }, (t, i) => {
          if (i % 4 === 2) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.12); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(party.in); o.start(t); o.stop(t + 0.25); }
          if (i % 4 === 0) { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; f.type = 'highpass'; f.frequency.value = 6500; g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); n.connect(f); f.connect(g); g.connect(party.in); n.start(t, Math.random()); n.stop(t + 0.08); }
        });
      }
      if (party.at !== level) { party.at = level; party.level(level * 0.34, level > 0.8 ? 12000 : 420); }
    },
    quiet() { song?.stop(); song = null; party?.stop(); party = null; },
  };

  // plays the tune round and round, a little ahead of time
  function band(play, drum) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    g.gain.value = 0;
    f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = 0.9;
    f.connect(g); g.connect(out);
    const beat = 0.125, start = ctx.currentTime + 0.05;
    let upto = 0;
    const plan = () => {
      const now = (ctx.currentTime - start) / beat;
      while (upto < now + 4) {
        const at = upto % LOOP, t = start + upto * beat;
        if (t > ctx.currentTime - 0.02) {
          for (const [n, hz_, len] of notes) if (n === at) play(t, hz_, len * beat, false);
          if (at % 2 === 0) play(t, hz(BASS[((at + LOOP - 2) % LOOP) / 2]), beat * 1.4, true);
          drum?.(t, upto);
        }
        upto++;
      }
    };
    const timer = setInterval(() => { try { if (ctx.state === 'running') plan(); } catch { /* next time */ } }, 90);
    return { in: f, level(v, cut) { g.gain.setTargetAtTime(v, ctx.currentTime, 0.12); f.frequency.setTargetAtTime(cut, ctx.currentTime, 0.2); }, stop() { clearInterval(timer); g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => { try { g.disconnect(); } catch { /* gone */ } }, 900); } };
  }
  function air(freq, q) {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    n.connect(f); f.connect(g); g.connect(out); n.start();
    return { gain: g, filter: f };
  }
  function shape(node, at, level, length, attack = 0.004) {
    const g = ctx.createGain(), t = ctx.currentTime + at;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + length);
    node.connect(g); g.connect(out);
    return g;
  }
  function osc(at, type, from, to, length) {
    const o = ctx.createOscillator(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + length);
    o.start(t); o.stop(t + length + 0.2);
    return o;
  }
  function hiss(at, freq, q, level, length, to) {
    if (!ctx) return;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + at;
    n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + length);
    n.connect(f); n.start(t, Math.random()); n.stop(t + length + 0.2);
    shape(f, at, level * 1.6, length, Math.min(0.02, length / 4));
  }
  function beep(at, type, freq, length, level) { if (ctx) shape(osc(at, type, freq, freq, length), at, level, length); }
  function slide(at, type, from, to, length, level) { if (ctx) shape(osc(at, type, from, to, length), at, level, length); }
  function thud(at, freq, level) { if (ctx) shape(osc(at, 'sine', freq * 1.5, freq * 0.6, 0.12), at, level, 0.13); }
  function ping(at, freq, level, length) { if (ctx) shape(osc(at, 'sine', freq, freq, length), at, level, length, 0.002).connect(room); }
  function voice(at, freq, level = 0.16) {
    if (!ctx) return;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3.2; f.frequency.value = freq * 3.1;
    osc(at, 'sawtooth', freq * 1.1, freq * 0.86, 0.11).connect(f);
    shape(f, at, level * 2.4, 0.1, 0.012).connect(room);
  }
  // a sound that fails must never stop the game
  for (const [name, { value }] of Object.entries(Object.getOwnPropertyDescriptors(s))) if (typeof value === 'function') s[name] = (...a) => { try { return value(...a); } catch (e) { console.warn(`no ${name} sound`, e); } };
  return s;
}
