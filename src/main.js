import gsap from 'gsap';
import { BRAND, PRINTS, PRODUCTS, SCRIPT, bySlug, money } from './data.js';
import { FONT, coarse, cut, isSmall, loadImage } from './util.js';
import { Stage } from './stage.js';
import { teeGeometry } from './tee.js';
import { Home } from './home.js';
import { Shop } from './shop.js';
import { Playground } from './playground.js';
import { Trailer } from './trailer.js';
import { Curtain } from './curtain.js';
import { $, $$, Overlay, barcode, cursor, panels, scramble, script } from './ui.js';
import { sfx, sound } from './sound.js';
import { cart } from './cart.js';

const body = document.body, curtain = new Curtain($('#curtain')), overlay = new Overlay(), setLens = cursor();
let stage, views, trailer, page = null, product = null, size = null, busy = false;

/* ── loading ─────────────────────────────────────────────── */
const boot = $('#boot'), pct = $('#boot b');
async function load() {
  let done = 0; const total = PRODUCTS.length * 2 + Object.keys(FONT).length;
  const one = (p) => p.then((r) => { done++; pct.textContent = String(Math.round((done / total) * 100)).padStart(3, '0'); return r; });
  const word = $('#boot span'); let i = 0; const spin = setInterval(() => { const w = 'APSHABD', k = done / total; word.textContent = [...w].map((_, n) => { const c = w[(n + i) % w.length]; return Math.random() < 0.3 + k * 0.7 ? c : '#%&*@$!'[(Math.random() * 7) | 0]; }).join(''); if (k > 0.85) i = 0; else i++; }, 70);
  const fonts = Object.values(FONT).map((f) => one(document.fonts.load(`20px "${f}"`, f === FONT.hi ? 'अ' : 'A')));
  const tees = PRODUCTS.map(async (p) => { const [f, b] = await Promise.all(['front', 'back'].map((s) => one(loadImage(`assets/tees/${p.slug}-${s}.webp`)))); return { product: p, imgF: f, imgB: b }; });
  const [out] = await Promise.all([Promise.all(tees), ...fonts]); clearInterval(spin); word.textContent = 'APSHABD'; return out;
}

/* ── pages ───────────────────────────────────────────────── */
const parse = () => { const [a, b] = location.hash.replace(/^#\/?/, '').split('/'); return a === 'shop' ? { page: 'shop', slug: bySlug(b) ? b : null } : a === 'playground' ? { page: 'playground' } : { page: 'home' }; };
const go = (h) => { if (location.hash !== h) location.hash = h; };
const TITLES = { home: 'अPSHABD — Streetwear with a bad mouth', shop: 'Shop the tees — अPSHABD', playground: 'Playground — अPSHABD' };

function mount(r, first) {
  page = r.page; body.dataset.page = page; body.classList.remove('hot', 'focused'); document.title = TITLES[page]; closeHud(); views.shop.release(true);
  $$('.nav [data-page],.foot [data-page]').forEach((a) => (a.dataset.page === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  setLens(0); stage.show(views[page]); $$('[data-t]', $('#app')).forEach((e) => e.offsetParent && scramble(e, e.dataset.t, 700));
  if (page === 'home') views.home.spinIn(); if (r.slug) { openHud(bySlug(r.slug)); views.shop.focus(r.slug, true); }
  $('.logo').setAttribute('aria-label', isSmall() && page !== 'home' ? 'अPSHABD. Home' : 'अPSHABD. Toggle pixel mode');
  if (!first) sfx.drop();
}
async function route() {
  const r = parse(); overlay.close();
  if (busy) return;
  if (r.page === page) { if (page === 'shop') { if (r.slug) { openHud(bySlug(r.slug)); views.shop.focus(r.slug); } else if (product) { views.shop.release(); closeHud(); } } return; }
  busy = true; await curtain.shut(); mount(r); await curtain.open(); busy = false;
  const now = parse(); if (now.page !== page || (now.slug || null) !== (product?.slug || null)) route();   // address changed mid-transition
}

/* ── home read-outs ──────────────────────────────────────── */
function homeInfo(p, i) {
  const set = (k, v) => scramble($(`[data-h=${k}]`), v);
  const pull = $('.pull'); pull.href = `#/shop/${p.slug}`; scramble(pull, `[ SEE THE ${p.name.toUpperCase()} TEE ]`); set('n', `${String(i + 1).padStart(2, '0')} / ${PRODUCTS.length}`); set('name', p.name.toUpperCase());
  set('line', 'LINE     : (SLUR DESIGNS)'); set('script', `SCRIPT   : (${(SCRIPT[p.lang] || 'NONE').toUpperCase()})`); set('colour', `COLOUR   : (${p.ways.join(' / ').toUpperCase()})`);
  script($('.home-script'), p.script, p.lang, 26);
}

/* ── product panel ───────────────────────────────────────── */
function openHud(p) {
  if (product === p) return; product = p; body.classList.add('focused'); document.title = `${p.name} tee — अPSHABD`;
  scramble($('[data-p=name]'), p.name.toUpperCase()); scramble($('[data-p=sku]'), p.sku); scramble($('[data-p=price]'), money(p));
  $('[data-p=desc]').textContent = p.desc; $('[data-p=ways]').textContent = `Oversized, unisex. ${p.ways.length} colour${p.ways.length > 1 ? 's' : ''}.`;
  script($('.hud-script'), p.script, p.lang, 24); barcode($('.bars'), p.sku); $('.flip-label').textContent = '[ TAP TO SEE THE BACK ]';
  askSize(false);
  $('.thumbs').innerHTML = ['front', 'back'].map((s) => `<i style="background-image:url(assets/tees/${p.slug}-${s}.webp)"></i>`).join('') + (p.plain ? ['front'] : ['front', 'back']).map((s) => `<i class="zoom ${p.plain === 'top' ? 'top' : ''}" style="background-image:url(assets/tees/${p.slug}-${s}.webp)"></i>`).join('');
  gsap.fromTo('.hud-panel > *, .code', { opacity: 0 }, { opacity: 1, duration: 0.05, stagger: { each: 0.05, from: 'random' }, delay: 0.55, overwrite: true });
}
function closeHud() { product = null; body.classList.remove('focused'); if (page === 'shop') document.title = TITLES.shop; }
function pickSize(s) { size = s; $$('.sizes button').forEach((b) => b.setAttribute('aria-pressed', b.textContent === size)); askSize(false); sfx.tick(); }

/* ── buying ──────────────────────────────────────────────── */
function askSize(on) { $('.size-box').classList.toggle('ask', on); $('.sizes-label').textContent = on ? 'PICK A SIZE FIRST' : 'SIZES'; }
function sized() { if (size) return true; askSize(false); void $('.size-box').offsetWidth; askSize(true); sfx.bleep(0.14); $('.sizes button').focus({ preventScroll: true }); return false; }
function paintCart() {
  const n = cart.count, b = $('.bag'); b.dataset.t = `CART (${n})`; scramble(b, b.dataset.t, 260); b.setAttribute('aria-label', `Cart (${n})`);
  if (overlay.on && overlay.el.classList.contains('cart')) overlay.body.innerHTML = panels.cart();
}
const openCart = () => overlay.open(panels.cart(), 'Cart', 'cart');
// the list is redrawn after every change, so put the keyboard back where it was
function editLine(t, act) {
  const i = +t.closest('[data-line]').dataset.line, k = t.dataset.do; act(i); sfx.tick();
  const row = $(`[data-line="${i}"]`, overlay.body); ((k !== 'remove' && row && ($(`[data-do=${k}]:enabled`, row) || $('.qty button:enabled', row))) || $('.close', overlay.el)).focus({ preventScroll: true });
}

/* ── start ───────────────────────────────────────────────── */
async function runTrailer() {
  body.classList.add('has-overlay'); $('#skip').hidden = false; stage?.stop();      // the page behind ignores clicks and keys while the film plays
  const tc = $('#skip b');
  await trailer.play((t) => (tc.textContent = `00:0${Math.floor(t)}:${String(Math.floor((t % 1) * 24)).padStart(2, '0')}`)); $('#skip').hidden = true;
  await curtain.shut(true); trailer.hide(); body.classList.remove('has-overlay'); stage?.start();
}
async function replay() { if (busy) return; busy = true; overlay.close(); await curtain.shut(); await runTrailer(); mount({ page: 'home' }); go('#/'); await curtain.open(); busy = false; route(); }

function wire() {
  if (coarse) $('.hint').dataset.t = $('.hint').textContent = 'SWIPE / TAP THE TEE TO PULL IT OUT';
  $$('.sizes').forEach((el) => (el.innerHTML = BRAND.sizes.map((s) => `<button type="button" aria-pressed="false">${s}</button>`).join('')));
  const paint = () => $$('.snd').forEach((b) => { b.classList.toggle('off', !sound.on); b.setAttribute('aria-pressed', sound.on); }); paint();
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-do],[data-panel],.sizes button,[data-go]'); if (!t || t.disabled) return;
    if (t.matches('.sizes button')) return pickSize(t.textContent);
    if ('go' in t.dataset) return overlay.close();
    const k = t.dataset.panel; if (k) return overlay.open(panels[k === 'description' && isSmall() ? 'about' : k](product, size), t.textContent.replace(/[[\]+]/g, '').trim() || k);
    ({
      sound: () => { sound.toggle(); paint(); }, prev: () => views.home.step(-1), next: () => views.home.step(1),
      dither: () => { if (isSmall() && page !== 'home') return go('#/'); t.setAttribute('aria-pressed', stage.toggleDither()); sfx.drop(); }, trailer: replay, skip: () => trailer.skip?.(),
      close: () => go('#/shop'), flip: () => views.shop.turn(),
      gallery: () => overlay.open(panels.gallery(product), `${product.name} photos`, 'wide'), cols: () => { const g = $('.gal'), o = ['1', '2', '4']; g.dataset.cols = o[(o.indexOf(g.dataset.cols) + 1) % 3]; },
      buy: () => { if (!sized()) return; if (BRAND.launched && product.link && product.price != null) location.href = product.link; else overlay.open(panels.checkout([{ slug: product.slug, size, qty: 1 }]), 'Your order'); },
      add: () => { if (!sized()) return; cart.add(product.slug, size); openCart(); sfx.thump(); }, cart: openCart,
      less: () => editLine(t, (i) => cart.change(i, -1)), more: () => editLine(t, (i) => cart.change(i, 1)), remove: () => editLine(t, (i) => cart.remove(i)),
      checkout: () => overlay.open(panels.checkout(cart.lines), 'Your order'),
      mode: () => { const m = views.playground.mode === 'wheel' ? 'grid' : 'wheel'; views.playground.setMode(m); $$('.mode span').forEach((s) => s.classList.toggle('active', s.dataset.m === m)); },
    })[t.dataset.do]?.();
  });
  $$('.nav a,.nav button,.foot button,.foot a').forEach((el) => el.addEventListener('pointerenter', () => { if (coarse) return; if (el.dataset.t) scramble(el, el.dataset.t, 260); sfx.hover(); }));
  const clock = () => { $('[data-h=time]').textContent = `IST      : [${new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata' })}]`; }; clock(); setInterval(clock, 1000);
  cart.onChange(paintCart); paintCart();
  addEventListener('hashchange', route);
}

(async () => {
  let tees;
  try {
    stage = new Stage($('#gl')); tees = await load();
  } catch (err) {
    console.error(err); body.classList.add('plain'); $$('#list li').forEach((li, i) => { const im = new Image(); im.src = `assets/tees/${PRODUCTS[i].slug}-front.webp`; im.alt = ''; li.prepend(im); }); boot.remove(); $('#curtain').remove(); return;     // no WebGL: the plain product list takes over
  }
  const prints = PRINTS.map((p) => { const t = tees.find((a) => a.product.slug === p.slug); return { ...p, img: cut(p.side === 'back' ? t.imgB : t.imgF, p, 640, 800) }; });
  const assets = tees.map((t) => ({ ...t, front: stage.texture(t.imgF), back: stage.texture(t.imgB), geoF: teeGeometry(t.imgF), geoB: teeGeometry(t.imgB, true) }));
  views = {
    home: new Home(stage, assets, { onChange: homeInfo, onOpen: (p) => go(`#/shop/${p.slug}`), lens: setLens }),
    shop: new Shop(stage, assets, { onOpen: (p) => go(`#/shop/${p.slug}`), onClose: () => go('#/shop'), onTurn: (back) => { $('.flip-label').textContent = back ? '[ TAP TO SEE THE FRONT ]' : '[ TAP TO SEE THE BACK ]'; }, lens: setLens }),
    playground: new Playground(stage, prints.map((p) => ({ ...p, tex: stage.texture(p.img) })), { onTitle: (t) => scramble($('.ptitle b'), t.toUpperCase(), 260), onOpen: (p) => overlay.open(panels.print(p), p.title, 'wide') }),
  };
  trailer = new Trailer($('#trailer'), { tees: assets });
  wire(); assets.forEach((a) => { stage.r.initTexture(a.front); stage.r.initTexture(a.back); });
  const r = parse(), q = new URLSearchParams(location.search);
  if (q.has('frame')) { boot.remove(); trailer.setup(); trailer.cues = new Set(); $('#trailer').style.display = 'block'; trailer.frame(+q.get('frame')); return; }   // ?frame=2.4 freezes the film there
  const film = r.page === 'home' && !q.has('skip');   // every time the home page loads, refreshes included; moving between pages never reloads
  mount(r, true); stage.render(); busy = true;
  boot.classList.add('gone'); setTimeout(() => boot.remove(), 400);
  if (film) await runTrailer(); else { await curtain.shut(true); stage.start(); }
  mount(r, true); body.classList.add('ready'); await curtain.open(); busy = false; route();
})();
if (isSmall()) body.classList.add('small');
