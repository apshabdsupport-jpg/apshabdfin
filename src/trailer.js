// OPENING TITLES: five seconds, drawn on a low-res pixel grid in three colours.
//   0.00  the word, its meaning, and the bleep over it
//   0.95  roll call: the prints up close, cutting faster and faster
//   2.80  the tees, spinning front to back
//   3.60  the last tee shatters into pixels, which land as the logo
//   4.35  the red bleep drops into place · 5.00 out
import { BAYER, clamp, cut, lerp, mod, reduced, smooth, textSprite } from './util.js';
import { LOGO } from './logo-grid.js';
import { sfx } from './sound.js';

const NIGHT = 0xff080f00, RED = 0xff4036fb, CREAM = 0xffd0e6f3, LEN = 5;
// Each cut: the words, their script, the tag, a crop of the tee ([slug, side, x, y, width], as in PRINTS), colour mode.
// No crop = a wall of the words instead.
const CUTS = [
  ['मार्टिनी', 'hi', 'MARTINI', ['martini', 'front', 0.52, 0.42, 0.5], 0], ['BIRYANI', null, 'AP-SLR-006', null, 2],
  ['YOU’RE HOT', null, 'AP-SLR-003', ['youre-hot', 'front', 0.66, 0.42, 0.34], 1], ['NOT YOU', null, 'AP-SLR-003', null, 0],
  ['स्लिम', 'hi', 'SLIM SHADY', ['slim-shady', 'front', 0.5, 0.3, 0.5], 2], ['EQUALITY', null, 'AP-SLR-013', null, 0],
  ['आईचा आशीर्वाद', 'hi', 'AP-SLR-008', ['aaicha-ashirwad', 'front', 0.514, 0.52, 0.5], 1], ['POLITICS KILLS', null, 'AP-SLR-007', ['politics-red', 'front', 0.4, 0.34, 0.6], 0],
  ['PETRIFY', null, 'AP-SLR-016', ['medusa', 'front', 0.5, 0.33, 0.52], 2], ['HAPPINESS', null, 'AP-SLR-014', null, 1], ['YOU’RE HOT', null, 'AP-SLR-003', ['youre-hot', 'front', 0.66, 0.42, 0.34], 1],
];
const DUR = [0.27, 0.25, 0.22, 0.2, 0.18, 0.17, 0.15, 0.13, 0.11, 0.09, 0.08];

export class Trailer {
  constructor(canvas, { tees }) { this.c = canvas; this.tees = tees; this.g = canvas.getContext('2d'); this.tmp = document.createElement('canvas'); this.tg = this.tmp.getContext('2d', { willReadFrequently: true }); }
  setup() {
    const land = innerWidth > innerHeight, cell = (this.cell = Math.max(2, land ? Math.round(innerHeight / 200) : Math.round(innerWidth / 116)));
    const W = (this.W = Math.ceil(innerWidth / cell)), H = (this.H = Math.ceil(innerHeight / cell));
    this.c.width = this.tmp.width = W; this.c.height = this.tmp.height = H; this.c.style.width = W * cell + 'px'; this.c.style.height = H * cell + 'px';
    this.img = this.g.createImageData(W, H); this.px = new Uint32Array(this.img.data.buffer);
    const fit = (txt, lang, w, max) => { let s = textSprite(txt, lang, 40); const p = Math.min(max, Math.floor((40 * w) / s.w)); return textSprite(txt, lang, Math.max(10, Math.floor(p))); };   // whole pixels only: a fractional size shears the letters into stripes
    this.word = fit('अपशब्द', 'hi', W * (land ? 0.62 : 0.84), H * 0.36);
    const crop = ([slug, side, x, y, w]) => { const a = this.tees.find((e) => e.product.slug === slug); return cut(side === 'back' ? a.imgB : a.imgF, { x, y, w, bg: '#FB3640' }, W * 2, H * 2); };
    this.cuts = CUTS.map(([t, l, en, shot]) => ({ shot: shot && crop(shot), big: fit(t, l, W * 0.88, H * 0.44), tile: textSprite(t, l, Math.round(H * 0.13)), en: textSprite(en, null, 16) }));
    // captions wrap to the grid width, so phones get two short lines instead of one cut-off one
    const wrap = (t) => { const out = ['']; for (const w of t.split(' ')) { const s = (out[out.length - 1] + ' ' + w).trim(); if (s.length * 8 > W - 14) out.push(w); else out[out.length - 1] = s; } return out.map((l) => textSprite(l, null, 16)); };
    this.txt = Object.fromEntries(['/ap·shabd/ noun', 'a bad word.', 'THE FRONT SAYS IT.', 'THE BACK ANSWERS.', 'WEAR A BAD WORD.'].map((t) => [t, wrap(t)]));
    // logo placement
    const lw = LOGO[0].length, lh = LOGO.length, k = (this.k = Math.max(1, Math.floor((W * 0.82) / lw))); this.lx = Math.round((W - lw * k) / 2); this.ly = Math.round((H - lh * k) / 2 - H * 0.03);
    // tee sprites, in reduced colour
    const th = Math.round(Math.min(H * 0.84, W * 0.84)); this.sprites = this.tees.map((t) => [t.imgF, t.imgB].map((im) => this.shrink(im, Math.round((th * im.naturalHeight) / im.naturalWidth / 1.19))));   // same width for all: the boxy cut is just shorter
    this.tees.forEach((t, i) => { if (t.product.plain) this.sprites[i][1] = this.sprites[i][0]; }); this.backs = this.tees.flatMap((t, i) => (t.product.plain ? [] : [i]));   // blank backs never show; the printed ones take the middle for the punchline
    this.bits = [];
    const [last] = this.sprites[0], solid = []; for (let i = 0; i < last.a.length; i += 3) if (last.a[i]) solid.push(i);
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) if (LOGO[y][x] === '#') {
      const i = solid[(Math.random() * solid.length) | 0], a = Math.random() * 6.28, r = 20 + Math.random() * W * 0.3;
      this.bits.push({ x, y, c: [last.p[i], RED, CREAM][(Math.random() * 3) | 0], sx: W / 2 - last.w / 2 + (i % last.w), sy: H / 2 - last.h / 2 + ((i / last.w) | 0), bx: Math.cos(a) * r, by: Math.sin(a) * r * 0.7, d: (x / lw) * 0.2 + (y > 2 ? 0.1 : 0) + Math.random() * 0.08 });
    }
  }
  shrink(im, h) {
    const w = Math.round((h * im.naturalWidth) / im.naturalHeight), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, p = new Uint32Array(w * h), a = new Uint8Array(w * h), q = (v, b) => Math.min(255, Math.floor((v / 255) * 5 + b) * 51);
    for (let i = 0; i < p.length; i++) { const b = BAYER[(((i / w) | 0) & 7) * 8 + ((i % w) & 7)] * 0.98; a[i] = d[i * 4 + 3] > 127 ? 1 : 0; p[i] = 0xff000000 | (q(d[i * 4 + 2], b) << 16) | (q(d[i * 4 + 1], b) << 8) | q(d[i * 4], b); }
    return { w, h, p, a };
  }
  fill(c) { this.px.fill(c); }
  rect(x, y, w, h, c) { const { W, H, px } = this; x = Math.round(x); y = Math.round(y); const X = Math.min(W, x + Math.round(w)), Y = Math.min(H, y + Math.round(h)); for (let j = Math.max(0, y); j < Y; j++) px.fill(c, j * W + Math.max(0, x), Math.max(j * W + Math.max(0, x), j * W + X)); }
  // text: optional share of rows/cols shown, integer scale, and outline colour for legibility over photos
  stamp(s, x, y, c, { k = 1, cols = 1, rows = 1, box } = {}) {
    const { W, H, px } = this; x = Math.round(x); y = Math.round(y); const cw = Math.ceil(s.w * cols), rh = Math.ceil(s.h * rows);
    if (box !== undefined) this.rect(x - 3, y - 3, cw * k + 6, s.h * k + 6, box);
    for (let j = 0; j < rh * k; j++) { const Y = y + j; if (Y < 0 || Y >= H) continue; const r = ((j / k) | 0) * s.w; for (let i = 0; i < cw * k; i++) { const X = x + i; if (X >= 0 && X < W && s.data[r + ((i / k) | 0)]) px[Y * W + X] = c; } }
  }
  mid(s, y, c, o = {}) { this.stamp(s, (this.W - s.w * (o.k || 1)) / 2, y, c, o); }
  // types a caption out line by line; x = null centres each line
  lines(ls, x, y, c, k, box) { ls.forEach((s, i) => { const f = clamp(k * ls.length - i, 0, 1); if (f) this.stamp(s, x ?? (this.W - s.w) / 2, y + i * 20, c, { cols: f, box }); }); }
  photo(im, zoom, mode, dx) {
    const { W, H, px, tg } = this, w = W * zoom, h = H * zoom;
    tg.drawImage(im, (W - w) / 2 + dx, (H - h) / 2, w, h); const d = tg.getImageData(0, 0, W, H).data;
    const [lo, md, hi] = [[NIGHT, RED, CREAM], [NIGHT, NIGHT, RED], [RED, NIGHT, CREAM]][mode];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const o = i * 4, l = (d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 255, b = BAYER[(y & 7) * 8 + (x & 7)], v = clamp((l - 0.1) * 1.55, 0, 1) * 2; px[i] = v > 1 ? (v - 1 > b ? hi : md) : v > b ? md : lo; }
  }
  wall(s, mode, t) {
    const [bg, fg] = [[CREAM, NIGHT], [NIGHT, RED], [RED, NIGHT]][mode], sx = s.w + 10, sy = s.h + 9; this.fill(bg);
    for (let r = 0, y = -4; y < this.H; y += sy, r++) for (let x = -mod((r % 2 ? 1 : -1) * t * 150, sx) - sx; x < this.W; x += sx) this.stamp(s, x, y, fg);
  }
  shift(rows, amt) { const { W, H, px } = this; for (let n = 0; n < rows; n++) { const y = (Math.random() * H) | 0, h = 2 + ((Math.random() * 9) | 0), s = Math.round((Math.random() - 0.5) * amt); for (let j = y; j < Math.min(H, y + h); j++) { const r = px.slice(j * W, j * W + W); for (let i = 0; i < W; i++) px[j * W + i] = r[mod(i - s, W)]; } } }
  tee(s, cx, sx, sc) {
    const { W, H, px } = this, w = Math.max(2, sx * s.w * sc), h = s.h * sc, x0 = Math.round(cx - w / 2), y0 = Math.round((H - h) / 2);
    for (let y = 0; y < h; y++) { const Y = y + y0; if (Y < 0 || Y >= H) continue; const r = Math.min(s.h - 1, (y / sc) | 0) * s.w; for (let x = 0; x < w; x++) { const o = r + Math.min(s.w - 1, ((x / w) * s.w) | 0), X = x + x0; if (X >= 0 && X < W && s.a[o]) px[Y * W + X] = s.p[o]; } }
  }
  frame(t) {
    const { W, H, txt } = this; this.fill(NIGHT); let shake = 0;
    if (t < 0.95) {
      const s = this.word, y = H * 0.42 - s.h / 2, r = clamp(t / 0.2, 0, 1);
      this.mid(s, y, CREAM, { rows: r }); if (r < 1) this.rect(0, y + s.h * r, W, 2, RED);
      const p = txt['/ap·shabd/ noun'], q = txt['a bad word.'], ty = y + s.h + 12, x = Math.min((W - s.w) / 2, W - 6 - Math.max(...p.map((l) => l.w)));
      this.lines(p, x, ty, CREAM, clamp((t - 0.12) / 0.18, 0, 1)); this.lines(q, x, ty + 20 * p.length, RED, clamp((t - 0.3) / 0.16, 0, 1));
      if (t > 0.6) { this.cue('bleep', () => sfx.bleep(0.35)); const k = clamp((t - 0.6) / 0.07, 0, 1), g = smooth((t - 0.82) / 0.13), top = lerp(y - 5, 0, g), h = lerp(s.h + 10, H, g), w = lerp((s.w + 16) * k, W, g); this.rect((W - w) / 2, top, w, h, RED); shake = t < 0.78 ? 4 : 0; }
    } else if (t < 2.8) {
      let i = 0, a = 0.95; while (i < DUR.length - 1 && t >= a + DUR[i]) a += DUR[i++];
      const k = (t - a) / DUR[i], c = this.cuts[i], mode = CUTS[i][4]; this.cue('cut' + i, sfx.thump);
      if (t - a < 0.03) this.fill(i % 2 ? CREAM : RED);
      else { if (c.shot) this.photo(c.shot, 1.32 - k * 0.16, mode, (i % 2 ? 1 : -1) * k * 8); else this.wall(c.tile, mode, t); this.shift(k < 0.3 ? 7 : 1, 26); }
      const ink = mode === 0 ? RED : CREAM, y = i % 3 === 1 ? H * 0.12 : i % 3 === 2 ? H * 0.5 - c.big.h / 2 : H * 0.86 - c.big.h, x = (W - c.big.w) / 2 + (i % 2 ? -1 : 1) * (1 - k) * 10;
      if (!CUTS[i][3]) this.rect(0, y - 7, W, c.big.h + 14, mode === 0 ? RED : mode === 1 ? RED : CREAM);
      this.stamp(c.big, x + 3, y + 3, CUTS[i][3] || mode !== 2 ? NIGHT : RED); this.stamp(c.big, x, y, CUTS[i][3] ? ink : mode === 2 ? NIGHT : CREAM); this.stamp(c.en, i % 2 ? W - c.en.w - 14 : 14, i % 3 === 1 ? H - 32 : 18, NIGHT, { box: CREAM });
    } else if (t < 3.6) {
      const k = (t - 2.8) / 0.8, n = this.sprites.length, beat = (k * 15) | 0, i = k > 0.86 ? 0 : k < 0.5 ? 1 + (beat % (n - 1)) : this.backs[beat % this.backs.length], ang = k * k * 21 + 0.2, cs = k > 0.86 ? 1 : Math.cos(ang), s = this.sprites[i][cs < 0 ? 1 : 0]; this.cue('spin', sfx.sweep); this.cue('t' + ((k * 15) | 0), sfx.tick);
      for (let y = 0; y < H; y++) if (((y + ((t * 90) | 0)) % 9) === 0) this.rect(0, y, W, 1, 0xff231f0c);
      if (k <= 0.86) for (const m of W > H ? [-2, 2, -1, 1] : [-1, 1]) { const c2 = Math.cos(ang + m * 0.9), far = Math.abs(m); this.tee(this.sprites[mod(i + m, n)][c2 < 0 ? 1 : 0], W / 2 + m * W * (W > H ? 0.215 : 0.36), Math.abs(c2), 1 - far * 0.2); }
      this.tee(s, W / 2, Math.abs(cs), 1);
      const l = txt[k < 0.5 ? 'THE FRONT SAYS IT.' : 'THE BACK ANSWERS.']; this.lines(l, null, (W > H ? H - 12 : H * 0.88) - 18 * l.length, k < 0.5 ? NIGHT : CREAM, 1, k < 0.5 ? CREAM : RED); if (k > 0.93) this.fill(CREAM);
    } else {
      const { k, lx, ly } = this, q = t - 3.6; this.cue('burst', sfx.drop);
      for (const b of this.bits) {
        const out = 1 - Math.pow(1 - clamp(q / 0.3, 0, 1), 3), e = clamp((q - 0.16 - b.d) / 0.34, 0, 1), m = e === 1 ? 1 : 1 - Math.pow(2, -9 * e);
        this.rect(lerp(b.sx + b.bx * out, lx + b.x * k, m), lerp(b.sy + b.by * out + q * q * 30 * (1 - m), ly + b.y * k, m), k, k, m > 0.9 ? CREAM : b.c);
      }
      if (q > 0.72) {
        const e = clamp((q - 0.72) / 0.08, 0, 1), x = LOGO[0].indexOf('R'), w = LOGO[0].lastIndexOf('R') - x + 1, land = q > 0.8; if (land) this.cue('land', () => { sfx.thump(); sfx.bleep(0.22); }); shake = land && q < 0.92 ? 5 : 0;
        const g = smooth((t - 4.86) / 0.13), bx = lx + x * k, by = lerp(-3 * k, ly, e * e);
        this.rect(lerp(bx, 0, g), lerp(by, 0, g), lerp(w * k, W, g), lerp(3 * k, H, g), RED);
        if (g === 0) { const s = txt['WEAR A BAD WORD.']; this.lines(s, null, ly + LOGO.length * k + 14, CREAM, clamp((q - 0.84) / 0.2, 0, 1)); if (q > 0.8 && q < 0.835) for (let i = 0; i < this.px.length; i++) this.px[i] = this.px[i] === NIGHT ? CREAM : NIGHT; }
      }
    }
    if (shake) { const s = Math.round((Math.random() - 0.5) * shake * 2); this.px.copyWithin(Math.max(0, s), Math.max(0, -s), this.px.length - Math.max(0, s)); this.shift(3, 18); }
    for (const [x, y] of [[8, 8], [W - 12, 8], [8, H - 12], [W - 12, H - 12]]) this.rect(x, y, 4, 4, t > 4.86 || (t > 0.8 && t < 0.98) ? NIGHT : RED);
    this.g.putImageData(this.img, 0, 0);
  }
  cue(id, f) { if (!this.cues.has(id)) { this.cues.add(id); f(); } }
  // resolves when the film ends or is skipped; the last frame is solid red so the curtain takes over
  play(onTime) {
    this.setup(); this.cues = new Set(); this.c.style.display = 'block';
    return new Promise((done) => {
      let start = null, last = null, calm = 0, held = 0, over = false; const w0 = innerWidth, turned = () => { if (innerWidth !== w0) end(); };   // a phone's address bar changes the height only: keep playing
      const end = () => { if (over) return; over = true; cancelAnimationFrame(id); removeEventListener('keydown', key); removeEventListener('resize', turned); this.skip = null; done(); };
      const key = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); end(); } };
      const step = (n) => {
        // Setup can stall the first frames. Hold on frame 0 until two arrive on time, so the opening is never skipped.
        if (start === null) { calm = last !== null && performance.now() - last < 40 ? calm + 1 : 0; last = performance.now(); if (calm < 2 && ++held < 40) { this.frame(0); id = requestAnimationFrame(step); return; } start = n; }
        const t = (n - start) / 1000; onTime?.(Math.min(t, LEN)); if (t >= LEN) return end(); this.frame(t); id = requestAnimationFrame(step); };
      this.skip = end; addEventListener('keydown', key); addEventListener('resize', turned); let id;
      if (reduced) { this.cues.add('land'); this.frame(4.7); id = 0; setTimeout(end, 1400); } else id = requestAnimationFrame(step);
    });
  }
  hide() { this.c.style.display = 'none'; }
}
