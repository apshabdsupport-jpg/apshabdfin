// The huge name behind the tee, in its own script. It lives in the 3D scene so the
// lit tee really covers it (the dim ones sit behind it), and it dissolves in and out through the same dither as the curtain.
import { DataTexture, Mesh, NearestFilter, PlaneGeometry, RedFormat, ShaderMaterial, Vector2 } from 'three';
import { textSprite } from './util.js';

const vert = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const frag = `varying vec2 vUv;uniform sampler2D uMap;uniform vec2 uSize;uniform float uShow;
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float b8(vec2 a){return (b2(a*.25)*.25+b2(a*.5))*.25+b2(a);}
void main(){
  if(texture2D(uMap,vec2(vUv.x,1.-vUv.y)).r<.5)discard;
  float ink=mix(.16,1.02,smoothstep(.02,.62,vUv.y))*uShow;
  if(b8(vUv*uSize*2.)>=ink)discard;
  gl_FragColor=vec4(.984,.212,.251,1.);
}`;

export function makeWord() {
  const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, depthTest: false, uniforms: { uMap: { value: null }, uSize: { value: new Vector2(1, 1) }, uShow: { value: 0 } } }));
  const made = new Map();
  m.userData.set = (p) => {
    if (!made.has(p.slug)) {
      const s = textSprite(p.script || p.word.toUpperCase(), p.script ? p.lang : null, 44), t = new DataTexture(s.data.map((v) => v * 255), s.w, s.h, RedFormat);
      t.magFilter = t.minFilter = NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; made.set(p.slug, t);
    }
    const t = made.get(p.slug); m.material.uniforms.uMap.value = t; m.material.uniforms.uSize.value.set(t.image.width, t.image.height); m.material.uniforms.uShow.value = 0;
  };
  m.userData.fit = (w, h) => { const z = m.material.uniforms.uSize.value, k = Math.min(w / z.x, h / z.y); m.scale.set(z.x * k, z.y * k, 1); };
  return m;
}
