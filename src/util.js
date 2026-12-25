export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const mod = (n, m) => ((n % m) + m) % m;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// frame-rate independent smoothing: k is "per 60fps frame"
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.pow(1 - k, dt * 60));
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarse = matchMedia('(pointer: coarse)').matches;
export const isSmall = () => innerWidth <= 768;

export function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => (im.decode ? im.decode().then(() => res(im), () => res(im)) : res(im));
    im.onerror = () => rej(new Error('Could not load ' + src));
    im.src = src;
  });
}

// A crop of a tee picture on a flat backdrop, always filling W × H. See PRINTS in data.js for x, y, w.
export function cut(img, { x, y, w, bg }, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(W, H / 1.25) / (w * iw);
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  g.drawImage(img, W / 2 - x * iw * k, H / 2 - y * ih * k, iw * k, ih * k);
  return c;
}

// 8×8 ordered-dither matrix, 0..1
export const BAYER = (() => {
  let m = [[0]];
  for (let n = 1; n < 8; n *= 2) {
    const r = Array.from({ length: n * 2 }, () => []);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = m[y][x] * 4;
      r[y][x] = v; r[y][x + n] = v + 2; r[y + n][x] = v + 3; r[y + n][x + n] = v + 1;
    }
    m = r;
  }
  return Float32Array.from(m.flat(), (v) => (v + 0.5) / 64);
})();

export const FONT = {
  latin: 'DotGothic16', hi: 'Script Deva',
};

// Renders any script onto a tiny grid and hard-thresholds it, so Hindi
// comes out in the same dot-matrix style as the Latin pixel font.
const cv = document.createElement('canvas');
const cx = cv.getContext('2d', { willReadFrequently: true });
export function textSprite(text, lang, px, cut = 120) {
  const font = `${px}px "${FONT[lang] || FONT.latin}", monospace`;
  cx.font = font;
  const w = Math.ceil(cx.measureText(text).width) + px, h = Math.ceil(px * 2.2);
  cv.width = w; cv.height = h;
  cx.font = font; cx.textBaseline = 'alphabetic'; cx.fillStyle = '#fff';
  cx.fillText(text, px / 2, px * 1.5);
  const d = cx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > cut) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < x0) return { w: 1, h: 1, data: new Uint8Array(1) };
  const W = x1 - x0 + 1, H = y1 - y0 + 1, out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = d[((y + y0) * w + x + x0) * 4 + 3] > cut ? 1 : 0;
  return { w: W, h: H, data: out };
}
export function drawSprite(canvas, s, color) {
  canvas.width = s.w; canvas.height = s.h;
  const c = canvas.getContext('2d'); c.fillStyle = color;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.data[y * s.w + x]) c.fillRect(x, y, 1, 1);
}
