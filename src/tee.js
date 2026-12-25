// Turns a flat front/back product photo into a solid, rotating garment.
// The photo's outline is measured, then "inflated": the further a point is from
// the edge of the fabric, the further it is pushed out from the middle.
import { BufferAttribute, BufferGeometry, FrontSide, Group, Mesh, ShaderMaterial, Vector4 } from 'three';

const NX = 72, NY = 78, DEPTH = 0.155, RADIUS = 0.2;

function heightField(img) {
  const W = 108, H = Math.round((W * img.naturalHeight) / img.naturalWidth);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data, d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = px[i * 4 + 3] > 127 ? 1e4 : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[y * W + x]);
  const D = Math.SQRT2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[y * W + x]) d[y * W + x] = Math.min(at(x, y), at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + D, at(x + 1, y - 1) + D);
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) if (d[y * W + x]) d[y * W + x] = Math.min(at(x, y), at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + D, at(x - 1, y + 1) + D);
  let z = new Float32Array(W * H);
  for (let i = 0; i < z.length; i++) { const t = Math.min(Math.max(0, d[i] - 2.4) / W / RADIUS, 1); /* the rim lies flat so front and back meet */ z[i] = DEPTH * Math.sqrt(1 - (1 - t) * (1 - t)); }
  for (let pass = 0; pass < 2; pass++) {           // soften the ridge the distance field leaves behind
    const o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (d[y * W + x] <= 2.4) continue;
      let s = 0, n = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) { s += z[Y * W + X]; n++; } }
      o[y * W + x] = s / n;
    }
    z = o;
  }
  return (u, v) => {
    const x = u * (W - 1), y = v * (H - 1), a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b;
    const q = (i, j) => z[Math.min(j, H - 1) * W + Math.min(i, W - 1)];
    return (q(a, b) * (1 - fx) + q(a + 1, b) * fx) * (1 - fy) + (q(a, b + 1) * (1 - fx) + q(a + 1, b + 1) * fx) * fy;
  };
}

export function teeGeometry(img, back) {
  const h = heightField(img), a = img.naturalHeight / img.naturalWidth, s = back ? -1 : 1;
  const pos = new Float32Array((NX + 1) * (NY + 1) * 3), uv = new Float32Array((NX + 1) * (NY + 1) * 2), idx = [];
  for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) {
    const u = i / NX, v = j / NY;
    pos.set([(u - 0.5) * s, (0.5 - v) * a, h(u, v) * s], k * 3); uv.set([u, 1 - v], k * 2);
    if (i < NX && j < NY) { const p = k, q = k + 1, r = k + NX + 1, t = r + 1; idx.push(p, r, q, q, r, t); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

const vert = `varying vec2 vUv;varying vec3 vN;
void main(){vUv=uv;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
// uLens: x,y centre and z half-size in device pixels, w = 0..1 strength.
const frag = `varying vec2 vUv;varying vec3 vN;uniform sampler2D uMap,uAlt;uniform float uOpacity,uLight,uTime;uniform vec4 uLens;
const vec3 RED=vec3(.984,.212,.251);
void main(){
  vec4 t=texture2D(uMap,vUv);
  vec3 n=normalize(vN);
  float key=max(dot(n,normalize(vec3(-.42,.62,.66))),0.),fill=max(dot(n,normalize(vec3(.8,-.1,.35))),0.),edge=pow(1.-abs(n.z),3.);
  vec3 col=t.rgb*(.2+.82*key+.16*fill)*uLight+edge*vec3(.95,.9,.82)*.22*uLight;
  float a=t.a;
  vec2 d=abs(gl_FragCoord.xy-uLens.xy);
  if(uLens.w>.01&&max(d.x,d.y)<uLens.z){
    vec4 b=texture2D(uAlt,vUv);
    vec2 g=abs(fract(vUv*vec2(30.,34.))-.5),w=fwidth(vUv*vec2(30.,34.));
    float wire=1.-min(smoothstep(0.,w.x*1.2,.5-g.x),smoothstep(0.,w.y*1.2,.5-g.y));
    float scan=smoothstep(.06,0.,abs(fract(uTime*.35)-(gl_FragCoord.y-uLens.y+uLens.z)/(2.*uLens.z)));
    vec3 c=b.rgb*(.55+.6*key)+RED*(wire*.2+scan*.35);
    col=mix(col,c,uLens.w);a=mix(a,b.a,uLens.w);
  }
  if(a<.02)discard;
  gl_FragColor=vec4(col,a*uOpacity);
}`;

export function makeTee(asset) {
  const g = new Group(), shared = { uOpacity: { value: 1 }, uLight: { value: 1 }, uTime: { value: 0 }, uLens: { value: new Vector4() } };
  const mat = (map, alt) => new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, side: FrontSide, uniforms: { ...shared, uMap: { value: map }, uAlt: { value: alt } } });
  g.add(new Mesh(asset.geoF, mat(asset.front, asset.back)), new Mesh(asset.geoB, mat(asset.back, asset.front)));
  g.userData = { u: shared, asset, product: asset.product };
  return g;
}
export const setTeeAsset = (g, a) => {
  if (g.userData.asset === a) return;
  const [f, b] = g.children;
  f.geometry = a.geoF; b.geometry = a.geoB;
  f.material.uniforms.uMap.value = a.front; f.material.uniforms.uAlt.value = a.back;
  b.material.uniforms.uMap.value = a.back; b.material.uniforms.uAlt.value = a.front;
  g.userData.asset = a; g.userData.product = a.product;
};
