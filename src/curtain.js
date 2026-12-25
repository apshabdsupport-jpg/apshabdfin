// The red dithered curtain between pages. Drawn at 1/6 size and scaled up hard-edged.
import gsap from 'gsap';
import { BAYER, reduced } from './util.js';
const CELL = 6, RED = 0xff4036fb, CREAM = 0xffd0e6f3; // ABGR
export class Curtain {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.p = 0; }
  size() { const w = Math.ceil(innerWidth / CELL), h = Math.ceil(innerHeight / CELL); if (this.c.width !== w || this.c.height !== h || !this.img) { this.c.width = w; this.c.height = h; this.img = this.g.createImageData(w, h); this.px = new Uint32Array(this.img.data.buffer); } }
  draw() {
    this.size(); const { width: w, height: h } = this.c, px = this.px, p = this.p, t = performance.now() * 0.001, a = w / h;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = (x / w - 0.5) * a, v = y / h - 0.5, d = Math.sqrt(u * u + v * v) / Math.sqrt(a * a / 4 + 0.25);
      const n = Math.sin(u * 7 + t) * Math.cos(v * 9 - t * 0.7) * 0.09 + Math.sin((u + v) * 17 + t * 1.4) * 0.04;
      const s = d + n - 1.25 + p * 1.75, b = BAYER[(y & 7) * 8 + (x & 7)];  // p 0 = open, 1 = shut, closes edge → centre
      px[i] = s * 3.2 > b ? (s * 3.2 < b + 0.16 && ((x + y) & 1) ? CREAM : RED) : 0;
    }
    this.g.putImageData(this.img, 0, 0);
  }
  to(v, d) { this.c.style.visibility = 'visible'; return new Promise((r) => gsap.to(this, { p: v, duration: reduced ? 0.01 : d, ease: v ? 'power2.in' : 'power2.out', overwrite: true, onUpdate: () => this.draw(), onComplete: () => { if (!v) this.c.style.visibility = 'hidden'; r(); } })); }
  shut(now) { if (now) { this.p = 1; this.c.style.visibility = 'visible'; this.draw(); return Promise.resolve(); } return this.to(1, 0.6); }
  open() { return this.to(0, 1.15); }
}
