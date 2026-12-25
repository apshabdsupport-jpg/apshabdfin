// HOME: an endless line of tees. The middle one is lit; a square lens on the
// cursor shows you what's printed on the other side of it.
import { Scene } from 'three';
import gsap from 'gsap';
import { makeTee, setTeeAsset } from './tee.js';
import { makeWord } from './word.js';
import { clamp, coarse, damp, isSmall, lerp, mod, reduced, smooth } from './util.js';
import { controls, mouse } from './input.js';
import { sfx } from './sound.js';

export class Home {
  constructor(stage, assets, { onChange, onOpen, lens }) {
    Object.assign(this, { stage, assets, onChange, onOpen, lensUI: lens });
    this.scene = new Scene(); this.pos = this.target = 0; this.vel = 0; this.active = -1; this.lens = 0; this.lift = 1;
    this.slots = Array.from({ length: 9 }, () => { const t = makeTee(assets[0]); this.scene.add(t); return t; });
    this.word = makeWord(); this.scene.add(this.word);
  }
  enter() {
    this.live = true; this.active = -1; this.lens = 0;
    this.stage.u.uBend.value = 0; this.off = controls({
      enabled: () => this.live && !this.locked(),
      drag: (dx) => { this.wake(); this.dragging = true; this.target -= dx * (isSmall() ? 0.0062 : 0.0042); },
      end: () => { this.dragging = false; this.target = Math.round(this.target + clamp(this.vel * 6, -1.4, 1.4)); },
      wheel: (x, y) => { this.wake(); this.target += (Math.abs(x) > Math.abs(y) ? x : y) * 0.0021; this.wheelAt = performance.now(); },
      key: (k) => { const s = { ArrowRight: 1, d: 1, ArrowLeft: -1, a: -1 }[k]; if (s) { this.step(s); return true; } if (k === 'Enter') { this.open(); return true; } },
      tap: (x, y) => { const h = this.hit(x, y); if (h === 0) this.open(); else if (h) { this.target = Math.round(this.pos) + h; } },
    });
  }
  leave() { this.live = false; this.dragging = false; this.off?.(); this.lensUI(0); }
  step(n) { this.wake(); this.target = Math.round(this.target) + n; }
  locked() { return document.body.classList.contains('has-overlay') ; }
  wake() { if (!this.intro) return; gsap.killTweensOf(this); this.intro = false; this.lift = 1; this.target = Math.round(this.pos); }
  open() { this.wake(); const a = this.assets[mod(Math.round(this.pos), this.assets.length)]; this.onOpen(a.product); }
  spinIn() {
    if (reduced) return;
    this.intro = true; const n = Math.round(this.target); this.pos = n - 9; this.lift = 0;
    gsap.to(this, { pos: n, duration: 2.1, ease: 'expo.out', onComplete: () => { this.intro = false; this.target = n; } });
    gsap.to(this, { lift: 1, duration: 1.5, ease: 'expo.out' });
  }
  metrics() {
    const s = this.stage.span(10), small = isSmall();
    if (!small) { const tall = s.w < s.h, size = Math.min(4.35, s.w * (tall ? 0.6 : 0.34)); return { size, gap: tall ? s.w * 0.56 : Math.min(size * 1.25, s.w * 0.385), dim: 0.6, y: 0.05, wordH: tall ? 0.36 : 0.6 }; }
    // phones: one big tee, centred between the header and the button
    const u = s.h / innerHeight, line = 80, top = line + 36, bottom = innerHeight - 170, size = Math.min(s.w * 0.88, ((bottom - top) * u) / 1.1);
    return { size, gap: s.w * 0.8, dim: 0.72, y: (innerHeight / 2 - (top + bottom) / 2) * u, wordH: 0.24, wordTop: (innerHeight / 2 - line) * u };
  }
  hit(x, y) {
    const p = this.stage.ndc(x, y), s = this.stage.span(10), m = this.metrics(), wx = (p.x * s.w) / 2, wy = (p.y * s.h) / 2 - m.y;
    if (Math.abs(wx) < m.size * 0.5 && Math.abs(wy) < m.size * 0.56) return 0;
    const n = Math.round(wx / m.gap); return n && Math.abs(wy) < m.size * 0.45 ? n : null;
  }
  update(dt, time) {
    const { cam, u } = this.stage, m = this.metrics(), n = this.assets.length;
    cam.position.set(0, 0, 10); cam.rotation.set(0, 0, 0);
    if (!this.intro) {
      if (!this.dragging && performance.now() - (this.wheelAt || 0) > 90) this.target = damp(this.target, Math.round(this.target), 0.12, dt);
      const before = this.pos; this.pos = damp(this.pos, this.target, 0.09, dt); this.vel = lerp(this.vel, (this.pos - before) / (dt * 60), 0.3);
    } else this.vel = lerp(this.vel, (this.target - this.pos) * 0.05, 0.2);
    const speed = this.vel; u.uVel.value.set(clamp(speed * 3.2, -1, 1), 0);
    const mid = Math.round(this.pos), half = (this.slots.length - 1) / 2, near = this.pos - mid;
    const px = coarse ? Math.sin(time * 0.6) * 0.5 : (mouse.x / innerWidth) * 2 - 1, py = coarse ? 0 : (mouse.y / innerHeight) * 2 - 1;
    this.slots.forEach((t, i) => {
      const k = i - half, off = k - near, f = smooth(1 - Math.min(Math.abs(off), 1)), un = t.userData.u;
      setTeeAsset(t, this.assets[mod(mid + k, n)]); t.renderOrder = k ? -1 : 1;     // dim tees, then the word, then the lit tee
      t.position.set(off * m.gap * (1 + Math.min(Math.abs(speed) * 1.5, 0.25)), Math.sin(time * 0.9 + k) * 0.05 * f - (1 - this.lift) * 7 * (1 + Math.abs(off) * 0.4) + m.y, 0);
      t.scale.setScalar(m.size * lerp(m.dim, 1, f));
      const sway = reduced ? 0 : Math.sin(time * 0.7) * 0.16;
      t.rotation.y = -off * 0.55 * (1 - f) + f * (sway * (1 - this.lens) + px * 0.32) - speed * 7;
      t.rotation.x = f * py * 0.12;
      un.uOpacity.value = 1 - smooth(Math.abs(off) - 2.6); un.uLight.value = lerp(0.34, 1.12, f); un.uTime.value = time;
      un.uLens.value.w = k === 0 ? this.lens : 0;
    });
    // lens
    const over = !coarse && mouse.inside && !mouse.ui && !this.locked() && Math.abs(speed) < 0.02 && this.hit(mouse.x, mouse.y) === 0;
    this.lens = damp(this.lens, over ? 1 : 0, 0.14, dt); if (this.lens < 0.004) this.lens = 0;
    const size = this.lens * Math.min(innerWidth, innerHeight) * 0.15, L = this.slots[half].userData.u.uLens.value, d = this.stage.dpr;
    L.x = mouse.x * d; L.y = (innerHeight - mouse.y) * d; L.z = size * d; this.lensUI(size);
    if (mid !== this.active) { if (this.active !== -1) sfx.tick(); this.active = mid;   // one tick per tee that goes by
      this.word.userData.set(this.assets[mod(mid, n)].product); this.onChange(this.assets[mod(mid, n)].product, mod(mid, n)); }
    const w = this.word, sp = this.stage.span(11.4), show = w.material.uniforms.uShow;
    w.userData.fit(sp.w * (m.wordTop ? 0.94 : 0.9), sp.h * m.wordH);
    w.position.set(-near * m.gap * 0.3 - px * 0.12, (m.wordTop ? m.wordTop * 1.14 - w.scale.y / 2 : m.y * 1.14), -1.4);
    show.value = damp(show.value, Math.abs(speed) < 0.05 ? 1 : 0, 0.13, dt);
  }
}
