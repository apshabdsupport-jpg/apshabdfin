// One WebGL renderer shared by every page, plus the "CRT" finishing pass:
// lens bend, speed smear, colour fringing, grain, vignette, dither, click ripple.
import { LinearFilter, LinearSRGBColorSpace, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, LinearMipmapLinearFilter } from 'three';
import gsap from 'gsap';

const post = `varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uRes,uVel;uniform float uTime,uBend,uVig,uDither,uGlitch,uPx;uniform vec3 uRip;
const vec3 RED=vec3(.984,.212,.251),CREAM=vec3(.953,.902,.816),NIGHT=vec3(0.,.059,.031);
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float b8(vec2 a){return (b2(a*.25)*.25+b2(a*.5))*.25+b2(a);}
vec2 bend(vec2 uv){vec2 p=uv-.5,s=vec2(uRes.x/uRes.y,1.);float r=dot(p*s,p*s),m=dot(.5*s,.5*s);return .5+p*(1.+uBend*r)/(1.+uBend*m);}
vec3 tap(vec2 uv,vec2 o,float ch){
  vec3 c=vec3(0.);
  for(int i=0;i<7;i++){vec2 q=uv+o*(float(i)/6.-.5);c+=vec3(texture2D(tMap,q+vec2(ch,0.)).r,texture2D(tMap,q).g,texture2D(tMap,q-vec2(ch,0.)).b);}
  return c/7.;
}
void main(){
  vec2 uv=vUv;
  if(uGlitch>.001){float row=floor(uv.y*42.);float r=hash(vec2(row,floor(uTime*24.)));uv.x+=(r-.5)*.16*uGlitch*step(.62,r);}
  float ring=0.;
  if(uRip.z>0.){
    vec2 s=vec2(uRes.x/uRes.y,1.);float d=distance(uv*s,uRip.xy*s);
    ring=smoothstep(.22,0.,abs(d-uRip.z))*(1.-smoothstep(.6,2.,uRip.z));
    uv+=normalize((uv-uRip.xy)*s+1e-5)*ring*.045;
  }
  if(uDither>.001){vec2 c=vec2(uPx*3.);uv=mix(uv,(floor(uv*uRes/c)+.5)*c/uRes,step(.5,uDither));}
  vec2 q=bend(uv);
  float edge=smoothstep(.12,.75,length((uv-.5)*vec2(1.25,1.)));
  float ch=(.0012+.006*length(uVel))*edge+ring*.006+uGlitch*.006;
  vec3 col=tap(q,uVel*(.25+edge)*.12,ch);
  col*=mix(1.,1.-smoothstep(.32,.92,length((vUv-.5)*vec2(1.1,1.05))),uVig);
  float g=hash(gl_FragCoord.xy+fract(uTime)*733.);
  col+=(g-.5)*.055+NIGHT*.55*(1.-uDither);
  col+=step(.9972,hash(floor(gl_FragCoord.xy/uPx/2.)+floor(uTime*8.)))*.09;
  col+=RED*ring*step(b8(gl_FragCoord.xy/(uPx*3.)),ring*.5)*.7;
  if(uDither>.001){
    float l=pow(clamp(dot(col,vec3(.3,.59,.11))*1.35,0.,1.),.85),t=b8(gl_FragCoord.xy/(uPx*3.));
    float redness=col.r-max(col.g,col.b);
    vec3 ink=mix(CREAM,RED,step(.16,redness));
    col=mix(col,mix(NIGHT,ink,step(t+.02,l)),uDither);
  }
  gl_FragColor=vec4(col,1.);
}`;

export class Stage {
  constructor(canvas) {
    const r = (this.r = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }));
    r.outputColorSpace = LinearSRGBColorSpace;      // textures are already display-ready; draw them untouched
    r.setClearColor(0x000000, 1);
    this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.cam = new PerspectiveCamera(45, 1, 0.1, 100);
    this.rt = new WebGLRenderTarget(4, 4, { samples: 4, minFilter: LinearFilter, magFilter: LinearFilter });
    this.u = { tMap: { value: this.rt.texture }, uRes: { value: new Vector2() }, uVel: { value: new Vector2() }, uTime: { value: 0 }, uBend: { value: 0 }, uVig: { value: 1 }, uDither: { value: 0 }, uGlitch: { value: 0 }, uPx: { value: 1 }, uRip: { value: new Vector3() } };
    this.q = new Scene(); this.qc = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.q.add(new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: post })));
    this.view = null; this.last = 0; this.slow = 0;
    this.resize(); addEventListener('resize', () => this.resize());
    this.tick = this.tick.bind(this);
  }
  texture(img) {
    const t = new Texture(img);
    t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
    return t;
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false);
    const b = this.r.getDrawingBufferSize(new Vector2());
    this.rt.setSize(b.x, b.y); this.u.uRes.value.copy(b); this.u.uPx.value = this.dpr;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.view?.resize?.();
  }
  // screen pixel → scene NDC, through the same lens bend the shader applies
  ndc(x, y) {
    const a = innerWidth / innerHeight, k = this.u.uBend.value, px = x / innerWidth - 0.5, py = 0.5 - y / innerHeight;
    const f = (1 + k * (px * px * a * a + py * py)) / (1 + k * (a * a + 1) / 4);
    return { x: px * f * 2, y: py * f * 2 };
  }
  // world size of the visible area at a given distance from the camera
  span(dist) { const h = 2 * Math.tan((this.cam.fov * Math.PI) / 360) * dist; return { w: h * this.cam.aspect, h }; }
  show(view) { this.view?.leave?.(); this.view = view; view?.enter?.(); }
  ripple(x, y) {
    const p = this.u.uRip.value; gsap.killTweensOf(p); p.set(x / innerWidth, 1 - y / innerHeight, 0.001);
    gsap.to(p, { z: 2, duration: 1.5, ease: 'power1.out', onComplete: () => (p.z = 0) });
  }
  glitch(v = 1, d = 0.5) { gsap.killTweensOf(this.u.uGlitch); gsap.fromTo(this.u.uGlitch, { value: v }, { value: 0, duration: d, ease: 'steps(6)' }); }
  toggleDither() { this.dithered = !this.dithered; this.glitch(1, 0.6); gsap.to(this.u.uDither, { value: this.dithered ? 1 : 0, duration: 0.5, ease: 'steps(5)' }); return this.dithered; }
  render() { this.r.setRenderTarget(this.rt); this.r.clear(); if (this.view) this.r.render(this.view.scene, this.cam); this.r.setRenderTarget(null); this.r.render(this.q, this.qc); }
  start() { if (!this.on) { this.on = true; this.last = performance.now(); this.r.setAnimationLoop(this.tick); } }
  stop() { this.on = false; this.r.setAnimationLoop(null); }
  tick() {
    const now = performance.now(), raw = (now - this.last) / 1000; this.last = now; const dt = Math.min(Math.max(raw, 0.001), 0.1);
    this.u.uTime.value += dt;
    // if the machine can't hold a smooth rate, trade sharpness for speed once
    this.slow = raw > 0.026 && raw < 0.5 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 50 && this.dpr > 1) { this.dpr = 1; this.slow = 0; this.resize(); }
    this.view?.update(dt, this.u.uTime.value); this.render();
  }
}
