// 門松、富士山、花火の立体。動きと配置は fete.js で決める。
import * as THREE from 'three';
import { RISER, rng } from './set.js';
import { FIRE_Z, FUJI, MAX, PINE, fujiAt, fujiCanvas, fujiSpot, pineAt, pines, sparks } from './fete.js';

const std = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** 松の枝。細い葉を束ねて1つの形にまとめる */
function needles(tufts, seed) {
  const r = rng(seed), pos = [], a = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3();
  for (const [x, y, z, dx, dy, dz, len] of tufts) for (let i = 0; i < 46; i++) {
    d.set(dx + (r() - 0.5) * 1.5, dy + (r() - 0.5) * 1.5, dz + (r() - 0.5) * 1.5).normalize(); a.set(x, y, z); s.crossVectors(d, new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5)).normalize().multiplyScalar(0.013); const L = len * (0.7 + r() * 0.4);
    pos.push(a.x - s.x, a.y - s.y, a.z - s.z, a.x + s.x, a.y + s.y, a.z + s.z, a.x + d.x * L, a.y + d.y * L, a.z + d.z * L);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/** 門松1つ。原点は底の中央。竹の切り口は客席側を向く */
function buildPine(flip) {
  const G = new THREE.Group(), { R, H, bamboo } = PINE, put = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); G.add(m); return m; };
  const green = std('#5fae3c', 0.38, 0, { side: THREE.DoubleSide, emissive: '#1d4a12', emissiveIntensity: 0.35 }), node = std('#d5e6a4', 0.5), cut = std('#fbf3cf', 0.6, 0, { side: THREE.DoubleSide, emissive: '#5a4d24', emissiveIntensity: 0.3 }), hole = std('#b99e5c', 0.8, 0, { side: THREE.DoubleSide }), straw = std('#d9b566', 0.9), rope = std('#f3e3b0', 0.8), pine = std('#1f7a35', 0.7, 0, { side: THREE.DoubleSide, emissive: '#0c3a18', emissiveIntensity: 0.4 }), red = std('#e4242f', 0.35, 0, { emissive: '#7a0c12', emissiveIntensity: 0.4 }), white = std('#fff7f2', 0.5), gold = std('#e6b53e', 0.3, 0.8);
  // 斜めに切った竹
  for (const [bx, z, r, h] of bamboo) {
    const x = bx * flip, lean = 1.75, tilt = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) - p.getZ(i) * lean); geo.computeVertexNormals(); return geo; }, body = new THREE.CylinderGeometry(r, r * 1.03, h, 28, 1, true); put(tilt(body), green, x, h / 2, z);
    for (const [q, mat, up] of [[r * 0.99, cut, 0], [r * 0.62, hole, 0.012]]) { const c = new THREE.CircleGeometry(q, 28); c.rotateX(-Math.PI / 2); const p = c.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, -p.getZ(i) * lean); c.computeVertexNormals(); put(c, mat, x, h + up, z + up); }
    for (let y = H + 0.42; y < h - r * lean - 0.12; y += 0.62) { put(new THREE.TorusGeometry(r * 1.02, 0.022, 8, 28), node, x, y, z).rotation.x = Math.PI / 2; }
  }
  // わらを巻いた台と縄
  put(new THREE.CylinderGeometry(R * 0.94, R, H, 36), straw, 0, H / 2, 0); for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; put(new THREE.CylinderGeometry(0.022, 0.026, H, 6), i % 2 ? straw : rope, Math.cos(a) * R * 0.98, H / 2, Math.sin(a) * R * 0.98); }
  for (const y of [0.2, 0.27, 0.5, 0.57, 0.8]) put(new THREE.TorusGeometry(R * 1.02, 0.035, 8, 40), rope, 0, y, 0).rotation.x = Math.PI / 2;
  // 松、南天の実、紅白の梅、金の扇
  const tufts = []; for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); tufts.push([c * 0.42, H + 0.05, s * 0.42, c, 0.75, s, 0.58]); } for (const [x, y, z] of [[-0.5, 1.5, 0.05], [0.52, 1.4, 0.1], [-0.16, 1.35, 0.42], [0.2, 1.25, 0.45], [-0.42, 2.0, -0.1]]) tufts.push([x * flip * 0.8, y - 0.2, z, x * flip, 0.9, z, 0.55]); put(needles(tufts, 41), pine);
  const ball = new THREE.SphereGeometry(1, 12, 9), r = rng(9); for (let i = 0; i < 17; i++) put(ball, red, flip * (0.36 + (r() - 0.5) * 0.3), H + 0.32 + (r() - 0.5) * 0.36, 0.5 + r() * 0.1).scale.setScalar(0.052);
  for (const [x, y, mat] of [[-0.42, 1.2, white], [-0.18, 1.1, red], [-0.34, 1.44, red], [0.02, 1.3, white]]) { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; put(ball, mat, flip * x + Math.cos(a) * 0.065, y + Math.sin(a) * 0.065, 0.58).scale.set(0.055, 0.055, 0.025); } put(ball, gold, flip * x, y, 0.605).scale.setScalar(0.03); }
  put(new THREE.CylinderGeometry(R * 0.55, R * 0.75, 0.3, 28, 1, true), std('#23282c', 0.4, 0.7, { side: THREE.DoubleSide }), 0, -0.15, 0); return G;
}

export class Fete {
  constructor(glow) {
    const G = this.group = new THREE.Group(), add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.pines = [1, -1].map((flip) => {
      const g = buildPine(flip); g.visible = false; G.add(g);
      const fire = [['#ff9a2e', 0.42, 2.0, 0.6], ['#fff3b0', 0.24, 1.25, 0.9]].map(([color, r, h, o]) => { const geo = new THREE.ConeGeometry(r, h, 24, 1, true); geo.rotateX(Math.PI); geo.translate(0, -h / 2, 0); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, opacity: o, side: THREE.DoubleSide, ...add })); m.position.y = -0.2; m.userData.o = o; g.add(m); return m; });
      const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffc46a', ...add })); light.position.y = -0.4; g.add(light);
      const puffs = Array.from({ length: 12 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#eefaf2', transparent: true, depthWrite: false })); s.visible = false; G.add(s); return [s, i * 2.399, 0.7 + (0.3 * ((i * 7) % 5)) / 4]; });
      return { g, fire, light, puffs };
    });
    const t = new THREE.CanvasTexture(fujiCanvas()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.fuji = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); this.fuji.renderOrder = -4.5; this.fuji.visible = false; G.add(this.fuji);
    // 花火。富士山より先に描き、山の後ろから上がるように見せる
    const geo = this.geo = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['tint', 3], ['size', 1]]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage));
    this.px = { value: 1 }; this.fire = new THREE.Points(geo, new THREE.ShaderMaterial({ ...add, uniforms: { map: { value: glow }, px: this.px }, vertexShader: 'uniform float px;attribute vec3 tint;attribute float size;varying vec3 c;void main(){c=tint;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(2.,px*size/-v.z);}', fragmentShader: `uniform sampler2D map;varying vec3 c;void main(){float a=texture2D(map,gl_PointCoord).a,r=length(gl_PointCoord-.5);gl_FragColor=vec4(c*(a*2.2+smoothstep(.18,.04,r)*2.),1.);${OUT}}` })); this.fire.frustumCulled = false; this.fire.renderOrder = -4.6; this.fire.visible = false; G.add(this.fire);
  }
  /** t: 門松が現れてからのミリ秒 / stop: 花火を打ち上げ終える時刻。戻り値は、富士山が浮かんだ度合い */
  update(t, stop, set, calm, px) {
    pines(set).forEach((o, i) => {
      const { g, fire, light, puffs } = this.pines[i], p = pineAt(t, i, set, calm); g.visible = !!p; const u = p ? p.dust : 0, e = 1 - (1 - u) ** 2;
      puffs.forEach(([s, a, k]) => { s.visible = u > 0 && u < 1; if (!s.visible) return; const d = (0.6 + 1.7 * e * k) * o.k; s.position.set(o.x + Math.cos(a) * d, RISER.y + 0.2 + 0.45 * e * k, o.z + Math.sin(a) * d * 0.7); s.scale.setScalar((0.9 + 1.6 * e) * k); s.material.opacity = 0.9 * Math.min(1, u / 0.12) * (1 - u); });
      if (!p) return; g.position.set(o.x, RISER.y + p.y, o.z); g.scale.setScalar(o.k); g.rotation.z = p.sway;
      const f = p.flame, wave = 1 + 0.1 * Math.sin(t / 23 + i) + 0.07 * Math.sin(t / 37); fire.forEach((m, j) => { m.visible = f > 0.01; m.scale.set(0.7 + 0.3 * f, Math.max(0.01, f * (j ? 2 - wave : wave)), 0.7 + 0.3 * f); m.material.opacity = m.userData.o * f; }); light.visible = f > 0.01; light.scale.setScalar(3 * wave); light.material.opacity = 0.75 * f;
    });
    const k = fujiAt(t, calm), F = this.fuji; F.visible = k > 0; if (k > 0) { const q = fujiSpot(set), h = q.w * FUJI.tall * (q.h / (q.w * FUJI.tall * FUJI.part)); F.scale.set(q.w, h, 1); F.position.set(q.x, q.y + h / 2 - 0.9 * (1 - k), q.z); F.material.opacity = k; }
    let n = 0; if (!calm) { const { position: P, tint: C, size: S } = this.geo.attributes; sparks(t, stop, set.narrow, (x, y, s, c, a) => { if (n >= MAX || a < 0.01) return; P.setXYZ(n, x, y, FIRE_Z); C.setXYZ(n, (c[0] / 255) ** 2.2 * a, (c[1] / 255) ** 2.2 * a, (c[2] / 255) ** 2.2 * a); S.setX(n++, s); }); if (n) P.needsUpdate = C.needsUpdate = S.needsUpdate = true; }
    this.fire.visible = n > 0; this.geo.setDrawRange(0, n); this.px.value = px; return k;
  }
}
