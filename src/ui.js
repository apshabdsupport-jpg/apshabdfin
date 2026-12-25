import { BRAND, bySlug, money } from './data.js';
import { clamp, coarse, drawSprite, reduced, textSprite } from './util.js';
import { mouse } from './input.js';
import { sfx } from './sound.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// text that decodes itself into place
const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*<>';
export function scramble(el, text, ms = 420) {
  if (!el) return; clearInterval(el._s); if (reduced) { el.textContent = text; return; }
  const t0 = performance.now(), n = text.length;
  const f = () => { const k = clamp((performance.now() - t0) / ms, 0, 1), done = Math.floor(k * n); let s = text.slice(0, done); for (let i = done; i < n; i++) s += text[i] === ' ' ? ' ' : CH[(Math.random() * CH.length) | 0]; el.textContent = s; if (k === 1) clearInterval(el._s); };
  f(); el._s = setInterval(f, 36);
}
export function script(el, text, lang, px = 22, color = '#F3E6D0') { if (!text) { el.hidden = true; return; } el.hidden = false; drawSprite(el, textSprite(text, lang, px), color); el.setAttribute('aria-label', text); }

// cursor: four red squares that open up into the lens frame
export function cursor() {
  const el = $('.cursor'); if (coarse) { el.remove(); return () => {}; }
  document.documentElement.classList.add('has-cursor'); let size = 0, cur = 14, x = mouse.x, y = mouse.y;
  const loop = () => { const on = mouse.inside; x += (mouse.x - x) * (size ? 1 : 0.55); y += (mouse.y - y) * (size ? 1 : 0.55); const want = size > 7 ? size * 2 : mouse.ui || document.body.classList.contains('hot') ? 26 : 14; cur += (want - cur) * (size > 7 ? 1 : 0.25); el.style.transform = `translate(${x}px,${y}px)`; el.style.setProperty('--s', cur + 'px'); el.style.opacity = on ? 1 : 0; el.classList.toggle('open', size > 7); requestAnimationFrame(loop); };
  loop(); return (s) => (size = s);
}

// CODE39 bars from the tee's own SKU
const C39 = { 0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn', 6: 'nnwwwnnnn', 7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw', D: 'nnnnwwnnw', E: 'wnnnwwnnn', L: 'nnwnnnnww', M: 'wnwnnnnwn', O: 'wnnnwnnwn', P: 'nnwnwnnwn', R: 'wnnnnnwwn', S: 'nnwnnnwwn', '-': 'nwnnnnwnw', '*': 'nwnnwnwnn' };
export function barcode(svg, text) { let x = 0, d = ''; for (const c of `*${text}*`) { [...C39[c]].forEach((b, i) => { const w = b === 'w' ? 3 : 1; if (i % 2 === 0) d += `M${x} 0h${w}v40h-${w}z`; x += w; }); x += 1; } svg.setAttribute('viewBox', `0 0 ${x - 1} 40`); svg.innerHTML = `<path d="${d}"/>`; }

export class Overlay {
  constructor() {
    this.el = $('.overlay'); this.body = $('.overlay-body'); this.main = $('#app');
    this.el.addEventListener('click', (e) => { if (e.target === this.el || e.target === this.body || e.target.closest('.close')) this.close(); });
    addEventListener('keydown', (e) => { if (!this.on) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); this.close(); } }, true);
  }
  open(html, label, cls = '') { this.last = document.activeElement; this.on = true; this.body.innerHTML = html; this.el.className = `overlay on ${cls}`; this.el.setAttribute('aria-label', label); this.main.inert = true; document.body.classList.add('has-overlay'); this.el.scrollTop = 0; $('.close', this.el).focus({ preventScroll: true }); $$('[data-t]', this.body).forEach((e) => scramble(e, e.dataset.t)); sfx.tick(); }
  close() { if (!this.on) return; this.on = false; this.el.classList.remove('on'); this.main.inert = false; document.body.classList.remove('has-overlay'); this.last?.focus?.({ preventScroll: true }); sfx.tick(); }
}
const ext = (h, l) => `<a href="${h}" target="_blank" rel="noopener">${l}</a>`;
const mail = (sub, body) => `mailto:${BRAND.email}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`;
const row = (l, v) => `<div class="row"><dt>${l}</dt><dd>${v}</dd></div>`;
const IG = `https://instagram.com/${BRAND.instagram}`;

const facts = (p) => `<dl>${row('Fit', 'Oversized, unisex')}${row('Colours', esc(p.ways.join(', ')))}${row('Code', p.sku)}${row('Fabric + care', 'Published with the drop, before you can order.')}</dl>`;
const sizes = (size) => `<div class="sizes" role="group" aria-label="Size">${BRAND.sizes.map((s) => `<button type="button" aria-pressed="${s === size}">${s}</button>`).join('')}</div>`;

export const panels = {
  description: (p) => `<h2 data-t="${esc(p.name.toUpperCase())}"></h2><p>${esc(p.desc)}</p>`,
  details: (p) => `<h2 data-t="DETAILS"></h2>${facts(p)}`,
  about: (p) => `<h2 data-t="${esc(p.name.toUpperCase())}"></h2><p>${esc(p.desc)}</p>${facts(p)}`,
  size: () => `<h2 data-t="FIND YOUR SIZE"></h2><p>Oversized, unisex cut in ${BRAND.sizes.join(' / ')}.</p><p>The measured chart (chest, length, shoulder) goes up with the drop, taken from the actual production run instead of a guess.</p><h3>Until then</h3><ol><li>Lay your best-fitting tee flat.</li><li>Measure armpit to armpit, then collar to hem.</li><li>Keep those two numbers. You’ll match them to the chart.</li></ol>`,
  want: (p, size) => `<div class="want"><h2>${esc(p.name.toUpperCase())}</h2><p>Drop 001 isn’t open yet. Pick your size and tell us you want it.</p>${sizes(size)}<p class="acts"><a class="go" href="${mail(`First dibs: ${p.name}`, `Tee: ${p.name} (${p.sku})\nSize: ${size || ''}\nCity I'm in: \n`)}">[ EMAIL US${size ? ` SIZE ${size}` : ''} ]</a>${ext(IG, `[ DM @${BRAND.instagram.toUpperCase()} ]`)}</p><p class="dim">If anyone asks you to pay for an APSHABD tee before the drop opens, it isn’t us.</p></div>`,
  contact: () => `<dl class="contact">${row('What', 'अपशब्द, a bad word. Indian streetwear that says it on the front and answers on the back.')}${row('Manifesto', 'Why should Indian streetwear borrow someone else’s street? Western silhouettes. Indian coordinates. No costume. No souvenir.')}${row('Email', `<a href="mailto:${BRAND.email}">${BRAND.email}</a>`)}${row('Instagram', ext(IG, '@' + BRAND.instagram))}</dl>`,
  print: (c) => { const p = bySlug(c.slug); return `<figure class="shot"><img src="${c.img.toDataURL('image/webp', 0.92)}" alt="${esc(p.name)} tee, ${c.side}: ${esc(c.label)}" width="640" height="800"><figcaption><span><i>//</i> ${esc(c.title)}</span><a href="#/shop/${p.slug}" data-go>[ SEE THE ${esc(p.name.toUpperCase())} TEE ]</a></figcaption></figure>`; },
  gallery: (p) => { const t = (s, z) => `<figure class="${z ? `zoom ${p.plain === 'top' ? 'top' : ''}` : ''}"><img src="assets/tees/${p.slug}-${s}.webp" alt="${esc(p.name)} tee, ${s}${z ? ', close up' : ''}"></figure>`; return `<div class="gal" data-cols="2">${t('front')}${t('back')}${t('front', 1)}${p.plain ? '' : t('back', 1)}</div>`; },
};
