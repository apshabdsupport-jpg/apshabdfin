// PLAYGROUND: close-ups of the prints, as a wheel you spin or a grid you wander.
import { Mesh, PlaneGeometry, Scene, ShaderMaterial } from 'three';
import gsap from 'gsap';
import { clamp, coarse, damp, isSmall, lerp, mod, reduced, smooth } from './util.js';
import { controls, mouse } from './input.js';
import { sfx } from './sound.js';

const frag = `varying vec2 vUv;uniform sampler2D uMap;uniform float uMix,uOpacity,uPx,uHover;
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}float b8(vec2 a){return (b2(a*.25)*.25+b2(a*.5))*.25+b2(a);}
void main(){
  vec2 uv=(vUv-.5)/(1.+.07*uHover)+.5;vec3 c=texture2D(uMap,uv).rgb;
  vec2 g=vec2(96.,120.);vec2 cell=floor(vUv*g);vec3 p=texture2D(uMap,(cell+.5)/g,2.).rgb;
  float l=pow(dot(p,vec3(.3,.59,.11)),.9)*1.15;
  vec3 ink=mix(vec3(.953,.902,.816),vec3(.984,.212,.251),step(.2,p.r-max(p.g,p.b)));
  vec3 d=mix(vec3(0.,.059,.031),ink,step(b8(cell)+.03,l));
  float t=step(b8(cell*1.7+3.)*.98+.01,uMix);                 // colour arrives pixel by pixel
  gl_FragColor=vec4(mix(d*.8,c,t),uOpacity);
}`;

export class Playground {
  constructor(stage, photos, { onTitle, onOpen }) {
    Object.assign(this, { stage, photos, onTitle, onOpen }); this.scene = new Scene(); this.mode = 'wheel'; this.mix = 0; this.a = this.at = 0; this.g = { x: 0, y: 0 }; this.gt = { x: 0, y: 0 }; this.vel = 0;
    const geo = new PlaneGeometry(1, 1.25);
    this.cards = photos.map((p, i) => {
      const m = new Mesh(geo, new ShaderMaterial({ transparent: true, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: frag, uniforms: { uMap: { value: p.tex }, uMix: { value: 0 }, uOpacity: { value: 1 }, uPx: { value: 1 }, uHover: { value: 0 } } }));
      m.material.side = 2; m.userData = { i, photo: p, c: i % 6, r: Math.floor(i / 6) }; this.scene.add(m); return m;
    });
  }
  setMode(m) { if (this.mode === m) return; this.mode = m; this.title = null; sfx.drop(); this.stage.glitch(0.6, 0.4); gsap.to(this, { mix: m === 'grid' ? 1 : 0, duration: reduced ? 0.01 : 1.3, ease: 'expo.inOut' }); }
  enter() {
    this.live = true; this.title = null; this.rise = 0; gsap.to(this, { rise: 1, duration: reduced ? 0.01 : 1.8, ease: 'expo.out' }); if (!reduced) { this.a = this.at - 2.4; }
    const step = (Math.PI * 2) / this.cards.length;
    this.off = controls({
      enabled: () => this.live && !document.body.classList.contains('has-overlay'),
      drag: (dx, dy) => { this.held = true; if (this.mode === 'wheel') this.at += dx * 0.0032; else { const k = (this.stage.span(5).h / innerHeight) * 1.1; this.gt.x += dx * k; this.gt.y -= dy * k; } },
      end: () => { this.held = false; if (this.mode === 'wheel') this.at = Math.round((this.at + this.vel * 6) / step) * step; },
      wheel: (x, y) => { if (this.mode === 'wheel') { this.at -= (Math.abs(x) > Math.abs(y) ? x : y) * 0.0011; this.wheelAt = performance.now(); } else { this.gt.x -= x * 0.003; this.gt.y += y * 0.003; } },
      key: (k) => { const s = { ArrowRight: -1, d: -1, ArrowLeft: 1, a: 1 }[k], v = { ArrowUp: -1, w: -1, ArrowDown: 1, s: 1 }[k]; if (this.mode === 'wheel' && s) { this.at = (Math.round(this.at / step) + s) * step; return true; } if (this.mode === 'grid' && (s || v)) { this.gt.x += (s || 0) * 1.15; this.gt.y += (v || 0) * 1.4; sfx.tick(); return true; } if (k === 'Enter' && this.hot) { this.onOpen(this.hot.userData.photo); return true; } },
      tap: (x, y) => { const c = this.pick(x, y); if (c) this.onOpen(c.userData.photo); },
    });
  }
  leave() { this.live = false; this.held = false; this.off?.(); }
  pick(x, y) {
    const p = this.stage.ndc(x, y), cam = this.stage.cam; let best = null, bz = -1e9;
    for (const c of this.cards) {
      const v = c.position.clone().project(cam), dist = cam.position.distanceTo(c.position), s = this.stage.span(dist), w = (Math.abs(Math.cos(c.rotation.y)) * c.scale.x) / s.w, h = (1.25 * c.scale.x) / s.h;
      if (Math.abs(v.x - p.x) < w && Math.abs(v.y - p.y) < h && c.position.z > bz && c.position.z > -1) { bz = c.position.z; best = c; }
    }
    return best;
  }
  update(dt, time) {
    const n = this.cards.length, step = (Math.PI * 2) / n, small = isSmall(), { cam, u } = this.stage, m = this.mix;
    if (this.mode === 'wheel' && !this.held && performance.now() - (this.wheelAt || 0) > 100) this.at = damp(this.at, Math.round(this.at / step) * step, 0.1, dt);
    const b = this.a, gx = this.g.x, gy = this.g.y; this.a = damp(this.a, this.at, 0.08, dt); this.vel = (this.a - b) / (dt * 60);
    if (!this.held && !reduced && this.mode === 'grid') this.gt.x -= 0.0016 * dt * 60;
    this.g.x = damp(this.g.x, this.gt.x, 0.1, dt); this.g.y = damp(this.g.y, this.gt.y, 0.1, dt);
    u.uBend.value = lerp(0.12, 0.7, m); u.uVel.value.set(clamp(-this.vel * 9 * (1 - m) - (this.g.x - gx) * 2.4 * m, -1, 1), clamp(-(this.g.y - gy) * 2.4 * m, -1, 1));
    const R = small ? 3.6 : 4.9, tilt = coarse ? 0 : ((mouse.y / innerHeight) * 2 - 1) * 0.35;
    cam.position.set(0, lerp(1.15 - tilt, 0, m), lerp(small ? 9.6 : 9.4, 5, m)); cam.lookAt(0, 0, 0);
    let front = null, fz = -9;
    for (const c of this.cards) {
      const d = c.userData, t = d.i * step + this.a, z = Math.cos(t) * R, x = Math.sin(t) * R, f = smooth(1 - Math.abs(mod(t + Math.PI, Math.PI * 2) - Math.PI) / (step * 1.05));
      const G = 1.16, H = 1.42, X = mod(d.c * G + this.g.x + 3 * G, 6 * G) - 3 * G, Y = mod(d.r * H + (d.c % 2) * 0.35 + this.g.y + 2 * H, 4 * H) - 2 * H;
      const e = smooth(clamp(this.rise * 1.9 - (d.i / n) * 0.9, 0, 1));
      c.position.set(lerp(x, X, m), lerp((1 - e) * -5 + Math.sin(time * 0.8 + d.i) * 0.03 + 0.28 + f * 0.06, Y, m), lerp(z + f * 0.55, 0, m) + Math.sin(m * Math.PI) * 1.2 * Math.sin(d.i * 2.1));
      c.rotation.y = lerp(mod(t + Math.PI, Math.PI * 2) - Math.PI, 0, m); c.scale.setScalar(lerp((small ? 0.92 : 1.12) + f * (small ? 0.42 : 0.3), 1, m));
      if (z > fz) { fz = z; front = c; } d.f = f; c.renderOrder = Math.round(lerp(z, 0, m) * 100);
      c.material.uniforms.uOpacity.value = lerp(0.38 + 0.62 * clamp((z + R) / (2 * R), 0, 1), 1, m);
    }
    const over = !coarse && mouse.inside && !mouse.ui && !this.held ? this.pick(mouse.x, mouse.y) : null;
    this.hot = m > 0.5 ? over || (coarse ? this.cards.reduce((a, c) => (Math.hypot(c.position.x, c.position.y) < Math.hypot(a.position.x, a.position.y) ? c : a)) : null) : front;
    for (const c of this.cards) { const q = c.material.uniforms, on = c === over || c === this.hot; q.uMix.value = damp(q.uMix.value, on ? 1 : 0, 0.09, dt); q.uHover.value = damp(q.uHover.value, c === over ? 1 : 0, 0.1, dt); }
    document.body.classList.toggle('hot', !!over);
    const title = this.hot?.userData.photo.title || ''; if (title !== this.title) { if (title && this.title !== null) sfx[m > 0.5 ? 'hover' : 'tick'](); this.title = title; this.onTitle(title); }
  }
}
