// Tiny synth: no audio files. Off until the visitor turns SOUND on.
// Browsers only allow audio after a click, tap or key press, so everything waits for the first one.
const store = { get: () => { try { return localStorage.getItem('apshabd-sound') === '1'; } catch { return false; } }, set: (v) => { try { localStorage.setItem('apshabd-sound', v ? '1' : '0'); } catch { /* private window */ } } };
let on = store.get(), touched = false, rig = null, sleep = 0;
const last = {};

// gain shapes: 'hit' snaps in and dies away, 'hold' stays level (the censor bleep), 'swell' builds up.
// All of them start and end at silence, so nothing clicks or pops.
function shape(g, t, len, vol, kind) {
  g.setValueAtTime(0.0001, t);
  if (kind === 'swell') { g.exponentialRampToValueAtTime(vol, t + len * 0.9); g.linearRampToValueAtTime(0, t + len); return; }
  g.linearRampToValueAtTime(vol, t + 0.003);
  if (kind === 'hold') { g.setValueAtTime(vol, t + len - 0.012); g.linearRampToValueAtTime(0, t + len); } else g.exponentialRampToValueAtTime(0.0001, t + len);
}
function osc({ c, out }, type, f0, f1, len, vol, kind = 'hit') {
  const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  shape(g.gain, t, len, vol, kind); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.01);
}
function snap(r, freq, len, vol) {
  const { c, out } = r, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  if (!r.noise) { r.noise = c.createBuffer(1, c.sampleRate / 5, c.sampleRate); const d = r.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  s.buffer = r.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  shape(g.gain, t, len, vol, 'hit'); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len + 0.01);
}
// Low booms carry a layer above 250 Hz as well: phone and laptop speakers can't play the bottom end.
export const voices = {
  tick: (r) => { const k = 0.97 + Math.random() * 0.06; osc(r, 'square', 1500 * k, 750 * k, 0.045, 0.1); },
  hover: (r) => osc(r, 'square', 2100, 1700, 0.022, 0.04),
  drop: (r) => { osc(r, 'sine', 190, 50, 0.45, 0.25); osc(r, 'triangle', 430, 130, 0.26, 0.14); osc(r, 'square', 620, 110, 0.12, 0.04); },
  thump: (r) => { osc(r, 'sine', 165, 50, 0.16, 0.27); osc(r, 'triangle', 480, 170, 0.11, 0.18); snap(r, 1800, 0.03, 0.17); },
  bleep: (r, len = 0.4) => osc(r, 'sine', 1000, 1000, len, 0.1, 'hold'),
  sweep: (r) => osc(r, 'sawtooth', 90, 900, 0.76, 0.12, 'swell'),
  off: (r) => osc(r, 'square', 900, 300, 0.08, 0.08),
};
// everything runs through a limiter, so the trailer's overlapping cuts can't distort
export function build(c) {
  const out = c.createGain(), lim = c.createDynamicsCompressor();
  lim.threshold.value = -9; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.09;
  out.connect(lim).connect(c.destination); return { c, out };
}
function wake() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !touched) return null;
  try { rig ??= build(new AC()); } catch { return null; }
  clearTimeout(sleep); return rig;
}
function play(name, arg, patience = 300) {
  const n = performance.now(); if (!on || n - (last[name] ?? -1e3) < 40) return;      // the same sound twice at once is just louder, not better
  const r = wake(); if (!r) return; last[name] = n;
  if (r.c.state === 'running') return voices[name](r, arg);
  r.c.resume().then(() => { if (on && performance.now() - n < patience) voices[name](r, arg); }).catch(() => {});   // too late = drop it, don't pile up
}
const unlock = () => { touched = true; if (on) { const r = wake(); if (r && r.c.state !== 'running') r.c.resume().catch(() => {}); } };
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, unlock, { capture: true, passive: true });

export const sfx = Object.fromEntries(Object.keys(voices).map((k) => [k, (arg) => play(k, typeof arg === 'number' ? arg : undefined)]));
export const sound = {
  get on() { return on; },
  toggle() {
    if (on) { play('off'); on = false; clearTimeout(sleep); sleep = setTimeout(() => rig?.c.suspend().catch(() => {}), 160); } else { on = true; play('bleep', 0.14, 2000); }
    store.set(on); return on;
  },
};
