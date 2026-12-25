// The cart: which tees, which size, how many. It survives a reload and drops anything no longer sold.
import { BRAND, bySlug, money } from './data.js';

const KEY = 'apshabd-cart', MAX = 10;
const same = (a, b) => a.slug === b.slug && a.size === b.size;
let lines = read(), heard = () => {};

function read() {
  let raw; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing saved, or storage is off */ }
  const out = [];
  for (const l of Array.isArray(raw) ? raw : []) {
    if (!l || !bySlug(l.slug) || !BRAND.sizes.includes(l.size) || !Number.isInteger(l.qty) || l.qty < 1 || out.some((o) => same(o, l))) continue;
    out.push({ slug: l.slug, size: l.size, qty: Math.min(l.qty, MAX) });
  }
  return out;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private window: the cart lasts until the tab closes */ } heard(); }

export const cart = {
  MAX,
  get lines() { return lines; },
  get count() { return lines.reduce((n, l) => n + l.qty, 0); },
  add(slug, size) { const l = lines.find((o) => same(o, { slug, size })); if (l) l.qty = Math.min(l.qty + 1, MAX); else lines.push({ slug, size, qty: 1 }); save(); },
  change(i, by) { const l = lines[i]; if (!l) return; l.qty = Math.min(Math.max(l.qty + by, 1), MAX); save(); },
  remove(i) { lines.splice(i, 1); save(); },
  onChange(f) { heard = f; },
};
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { lines = read(); heard(); } });      // changed in another tab

export const lineCost = (l) => { const p = bySlug(l.slug); return money({ price: p.price == null ? null : p.price * l.qty }); };
// one tee without a price means there is no honest total yet
export const total = (ls) => money({ price: ls.some((l) => bySlug(l.slug).price == null) ? null : ls.reduce((n, l) => n + bySlug(l.slug).price * l.qty, 0) });
