// SHOP: an endless wall of turning tees behind a curved lens. Drag, scroll or use
// WASD/arrows to travel; click one to pull it out.
import { Group, Scene } from 'three';
import gsap from 'gsap';
import { makeTee } from './tee.js';
import { clamp, coarse, damp, isSmall, lerp, mod, reduced } from './util.js';
import { controls, mouse } from './input.js';
import { sfx } from './sound.js';

const COLS = 10, GAP = 2.62, SIZE = 1.95, TAU = Math.PI * 2;

export class Shop {
  constructor(stage, assets, { onOpen, onClose, onTurn, lens }) {
    Object.assign(this, { stage, assets, onOpen, onClose, onTurn, lensUI: lens });
    this.scene = new Scene(); this.world = new Group(); this.scene.add(this.world);
    this.to = { x: 0, y: 0 }; this.mom = { x: 0, y: 0 }; this.keys = new Set(); this.spin = 0; this.z = 10; this.item = null; this.flip = 0; this.turnAngle = 0; this.lens = 0;
    this.cells = []; this.rows = Math.max(5, Math.ceil(assets.length / 2));     // tall enough for two columns to hold every tee
    for (let c = 0; c < COLS; c++) for (let r = 0; r < this.rows; r++) {
      const t = makeTee(assets[this.order(c, r)]);
      t.scale.setScalar(SIZE); t.position.set((c - (COLS >> 1)) * GAP, (r - (this.rows >> 1)) * GAP, 0);
      Object.assign(t.userData, { off: ((c * 0.7 + r * 1.3) % 1) * 0.9, fade: 1 }); this.world.add(t); this.cells.push(t);
    }
  }
  // which tee goes where. With more than 5 tees, the two columns a phone shows hold the whole range
  order(c, r) { const n = this.assets.length, R = this.rows; return (n > 5 ? R * (c % 2) + ((r + 3 * (c >> 1)) % R) : c * 2 + r) % n; }
  // phones get a calm two-column wall: whole tees, facing you, drifting upwards
  phone() { return innerWidth <= 480; }
  depth() { const w = innerWidth, s = this.stage.span(1); return this.phone() ? Math.min(4.95 / s.w, 10.8 / s.h) : w <= 768 ? 11 : 10.4; }
  bend() { return this.phone() ? 0.25 : 0.85; }
  column() { return (Math.round(this.to.x / GAP - 0.5) + 0.5) * GAP; }
  angle(d) { return this.phone() || d.product.plain ? Math.sin((this.time || 0) * 0.6 + d.off * 4) * 0.4 : this.spin + d.off; }
  // small screens: the tee fills the gap between the header and the buying panel
  room() { const top = 60, r = document.querySelector('.shop-ui').getBoundingClientRect(), bottom = r.height ? r.top : innerHeight - 280; this.area = { mid: (top + bottom) / 2, h: Math.max(bottom - top, 120) }; }
  focusDepth() { const s = this.stage.span(1); if (!isSmall()) return Math.max((SIZE * 1.18) / s.h / 0.66, SIZE / s.w / 0.42); this.room(); return Math.max((SIZE * 1.2) / s.h / (this.area.h / innerHeight), SIZE / s.w / 0.86); }
  enter() {
    this.live = true; this.z = this.item ? this.focusDepth() : this.depth() + 9; this.stage.u.uBend.value = this.item ? 0 : this.bend(); if (this.phone() && !this.item) this.to.x = this.world.position.x = this.column(); this.look = this.lookY();
    if (!this.item) gsap.to(this, { z: this.depth(), duration: 2.2, ease: 'expo.out', overwrite: true });
    const mv = { w: [0, -1], ArrowUp: [0, -1], s: [0, 1], ArrowDown: [0, 1], a: [1, 0], ArrowLeft: [1, 0], d: [-1, 0], ArrowRight: [-1, 0] };
    this.mv = mv; this.up = (e) => this.keys.delete(e.key); this.clear = () => this.keys.clear();
    addEventListener('keyup', this.up); addEventListener('blur', this.clear);
    this.off = controls({
      enabled: () => this.live && !document.body.classList.contains('has-overlay'),
      drag: (dx, dy) => { if (this.item) { this.drag = (this.drag || 0) + dx * 0.009; return; } const k = (this.stage.span(this.z).h / innerHeight) * 1.15; this.mom = { x: dx * k, y: -dy * k }; this.to.x += dx * k; this.to.y -= dy * k; this.held = true; },
      end: () => { this.held = false; if (this.item) this.drag = 0; },
      wheel: (x, y) => { if (this.item) return; this.to.x -= x * 0.0045; this.to.y += y * 0.0045; this.mom = { x: 0, y: 0 }; },
      key: (k) => { if (k === 'Escape' && this.item) { this.onClose(); return true; } if (this.item && (k === ' ' || k === 'f')) { this.turn(); return true; } if (!this.item && mv[k]) { this.keys.add(k); return true; } },
      tap: (x, y) => {
        if (this.busy) return;
        const c = this.pick(x, y);
        if (this.item) { if (!c) this.onClose(); else this.turn(); } else if (c) { this.stage.ripple(x, y); this.pending = c; this.onOpen(c.userData.product); }
      },
    });
  }
  leave() { this.live = false; this.off?.(); removeEventListener('keyup', this.up); removeEventListener('blur', this.clear); this.keys.clear(); this.lensUI(0); gsap.killTweensOf(this.stage.u.uBend); gsap.killTweensOf(this); this.stage.u.uBend.value = 0; }
  resize() { if (this.live) gsap.to(this, { z: this.item ? this.focusDepth() : this.depth(), duration: 0.4, overwrite: 'auto' }); }
  pick(x, y) {
    const p = this.stage.ndc(x, y), s = this.stage.span(this.z), wx = (p.x * s.w) / 2 - this.world.position.x, wy = (p.y * s.h) / 2 - this.world.position.y + (this.look || 0);
    return this.cells.find((c) => c.userData.fade > 0.5 && Math.abs(c.position.x - wx) < SIZE * 0.5 && Math.abs(c.position.y - wy) < SIZE * 0.55) || null;
  }
  lookY() { return this.item && isSmall() && this.area ? (this.area.mid / innerHeight - 0.5) * this.stage.span(this.z).h : 0; }
  // pull a tee forward. `slug` may come from a click or straight from the URL.
  focus(slug, instant) {
    if (this.item?.userData.product.slug === slug) return;
    if (this.item) this.release(true);
    let c = this.pending?.userData.product.slug === slug ? this.pending : null; this.pending = null;
    if (!c) c = this.cells.filter((t) => t.userData.product.slug === slug).sort((a, b) => this.dist(a) - this.dist(b))[0];
    if (!c) return;
    this.item = c; this.busy = true; this.flip = 0; this.mom = { x: 0, y: 0 }; this.keys.clear(); sfx.drop();
    const now = c.rotation.y; let y = Math.ceil(now / TAU) * TAU; if (y - now < Math.PI) y += TAU;
    c.userData.base = y; gsap.killTweensOf(this); gsap.killTweensOf(c.userData);
    const d = instant || reduced ? 0.01 : 1.25;
    this.wind = 0; c.userData.from = now; gsap.to(this, { wind: 1, duration: instant || reduced ? 0.01 : 1.9, ease: 'power3.out' });
    this.to = { x: -c.position.x, y: -c.position.y }; this.pan = { ...this.world.position };
    this.glide = 0; gsap.to(this, { glide: 1, z: this.focusDepth(), duration: d, ease: 'expo.inOut', onComplete: () => (this.busy = false) });
    gsap.to(this.stage.u.uBend, { value: 0, duration: d, ease: 'expo.inOut', overwrite: true });
  }
  dist(t) { return Math.hypot(t.position.x + this.world.position.x, t.position.y + this.world.position.y); }
  turn() { this.flip++; sfx.tick(); gsap.to(this, { turnAngle: this.flip * Math.PI, duration: reduced ? 0.01 : 0.9, ease: 'expo.out', overwrite: 'auto' }); this.onTurn(this.flip % 2 === 1); }
  release(quick) {
    const c = this.item; if (!c) return; this.item = null; this.busy = false; gsap.killTweensOf(this); this.turnAngle = 0; this.drag = 0;
    c.userData.rest = mod(c.rotation.y - this.angle(c.userData) + Math.PI, TAU) - Math.PI; gsap.to(c.userData, { rest: 0, duration: 1.2, ease: 'power2.out' });
    c.rotation.x = 0; this.to = { x: this.world.position.x, y: this.world.position.y }; sfx.tick();
    if (quick) return;                                                 // leaving the page, or swapping straight to another tee
    gsap.to(this, { z: this.depth(), duration: 1.1, ease: 'expo.inOut' });
    gsap.to(this.stage.u.uBend, { value: this.bend(), duration: 1.1, ease: 'expo.inOut', overwrite: true });
  }
  update(dt, time) {
    const { cam, u } = this.stage, w = this.world.position, k60 = dt * 60, f = this.item; this.time = time;
    if (!f) {
      let x = 0, y = 0; this.keys.forEach((k) => { x += this.mv[k][0]; y += this.mv[k][1]; });
      if (x || y) { this.mom.x = x * 0.11; this.mom.y = y * 0.11; }
      if (!this.held) { this.to.x += this.mom.x * k60; this.to.y += this.mom.y * k60; const q = Math.pow(0.93, k60); this.mom.x *= q; this.mom.y *= q; }
      if (this.phone() && !this.held && Math.abs(this.mom.x) < 0.02) this.to.x = damp(this.to.x, this.column(), 0.1, dt);
      if (!reduced && !this.held) this.to[this.phone() ? 'y' : 'x'] += (this.phone() ? 1 : -1) * 0.0022 * k60;              // the wall never quite stands still
    }
    const ox = w.x, oy = w.y;
    if (f && this.glide < 1) { w.x = lerp(this.pan.x, this.to.x, this.glide); w.y = lerp(this.pan.y, this.to.y, this.glide); } else { w.x = damp(w.x, this.to.x, 0.12, dt); w.y = damp(w.y, this.to.y, 0.12, dt); }
    const s = this.stage.span(this.z), vx = (w.x - ox) / k60 / s.w, vy = (w.y - oy) / k60 / s.h;
    u.uVel.value.set(clamp(-vx * 14, -1, 1), clamp(-vy * 14, -1, 1)).multiplyScalar(f ? 0.5 : 1);
    if (!reduced) this.spin += 0.013 * k60;
    const mx = coarse ? Math.sin(time * 0.7) * 0.4 : (mouse.x / innerWidth) * 2 - 1, my = coarse ? 0 : (mouse.y / innerHeight) * 2 - 1;
    const gw = COLS * GAP, gh = this.rows * GAP, hover = !f && !coarse && mouse.inside && !mouse.ui && !this.held ? this.pick(mouse.x, mouse.y) : null;
    for (const c of this.cells) {
      const d = c.userData;
      if (!f) { const x = c.position.x + w.x, y = c.position.y + w.y; if (x > gw / 2) c.position.x -= gw; else if (x < -gw / 2) c.position.x += gw; if (y > gh / 2) c.position.y -= gh; else if (y < -gh / 2) c.position.y += gh; }
      if (c === f) {
        c.rotation.y = lerp(d.from, d.base, this.wind) + (this.turnAngle || 0) + (this.drag || 0) + mx * 0.3 * this.wind; c.rotation.x = damp(c.rotation.x, my * 0.13, 0.08, dt); d.fade = 1;
      } else { c.rotation.y = this.angle(d) + (d.rest || 0); d.fade = damp(d.fade, f ? 0 : 1, f ? 0.12 : 0.06, dt); }
      d.hot = damp(d.hot || 0, c === hover ? 1 : 0, 0.15, dt); c.scale.setScalar(SIZE * (1 + d.hot * 0.09));
      c.visible = d.fade > 0.01; d.u.uOpacity.value = d.fade; d.u.uLight.value = c === f ? 1.12 : 0.92 + d.hot * 0.3; d.u.uTime.value = time; d.u.uLens.value.w = 0;
    }
    document.body.classList.toggle('hot', !!hover);
    let size = 0;
    const inside = f && !coarse && this.glide === 1 && mouse.inside && !mouse.ui && !this.drag && this.pick(mouse.x, mouse.y) === f;
    this.lens = damp(this.lens, inside ? 1 : 0, 0.14, dt); if (this.lens < 0.004) this.lens = 0;
    if (f) { size = this.lens * Math.min(innerWidth, innerHeight) * 0.11; const q = this.stage.dpr; f.userData.u.uLens.value.set(mouse.x * q, (innerHeight - mouse.y) * q, size * q, this.lens); }
    this.lensUI(size);
    this.look = this.glide < 1 || !f ? damp(this.look || 0, this.lookY(), 0.14, dt) : this.lookY(); cam.position.set(0, this.look, this.z); cam.rotation.set(0, 0, 0);
  }
}
