// 門松、富士山、花火の立体。動きと配置は fete.js で決める。
import * as THREE from 'three';
import { RISER, smooth } from './set.js';
import { buildKadomatsu } from './kadomatsu.js';
import { KUMA, kumaAt, kumaGlow, kumaImages, kumaSpot } from './kumamon.js';
import { GLINTS, VINE, glintCanvas, glints, vineImage, vineSpot } from './vineyard.js';
import { FIRE_Z, FUJI, MAX, fujiAt, fujiCanvas, fujiSpot, pineAt, pines, sparks } from './fete.js';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export class Fete {
  constructor(glow) {
    const G = this.group = new THREE.Group(), add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const body = buildKadomatsu();
    this.pines = [1, -1].map((flip) => {
      const g = new THREE.Group(), b = flip > 0 ? body : body.clone(); b.scale.x = flip; g.add(b); g.visible = false; G.add(g);
      const shade = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#000a04', transparent: true, depthWrite: false })); shade.scale.set(3.2, 0.7, 1); G.add(shade);      // 床に落ちる影
      const fire = [['#ff9a2e', 0.42, 2.0, 0.6], ['#fff3b0', 0.24, 1.25, 0.9]].map(([color, r, h, o]) => { const geo = new THREE.ConeGeometry(r, h, 24, 1, true); geo.rotateX(Math.PI); geo.translate(0, -h / 2, 0); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, opacity: o, side: THREE.DoubleSide, ...add })); m.position.y = -0.2; m.userData.o = o; g.add(m); return m; });
      const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffc46a', ...add })); light.position.y = -0.4; g.add(light);
      const puffs = Array.from({ length: 12 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#eefaf2', transparent: true, depthWrite: false })); s.visible = false; G.add(s); return [s, i * 2.399, 0.7 + (0.3 * ((i * 7) % 5)) / 4]; });
      return { g, fire, light, puffs, shade };
    });
    const t = new THREE.CanvasTexture(fujiCanvas()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.fuji = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); this.fuji.renderOrder = -4.5; this.fuji.visible = false; G.add(this.fuji);
    // くまモン。体の上に腕を重ね、肩を中心に回す。単位は絵の高さ
    const flat = (map, order, geo) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = order; return m; }, tex = (img) => { const x = new THREE.Texture(img); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; };
    { const { w, h, px, py } = KUMA, body = new THREE.PlaneGeometry(w / h, 1), arm = body.clone(), halo = new THREE.CanvasTexture(kumaGlow()); halo.colorSpace = THREE.SRGBColorSpace; body.translate(0, 0.5, 0); arm.translate((w / 2 - px) / h, 0.5 - (h - py) / h, 0);
      const K = this.kuma = { group: new THREE.Group(), glow: flat(halo, -4.55, new THREE.PlaneGeometry(1, 1)), body: flat(tex(), -4.5, body), arm: flat(tex(), -4.4, arm) }; K.arm.position.set((px - w / 2) / h, (h - py) / h, 0); K.body.material.color.set('#e9e9e9'); K.group.add(K.body, K.arm); K.group.visible = K.glow.visible = false; G.add(K.glow, K.group); }
    // 葡萄畑。絵は選ばれたときに読み込む。その上に、輝きを重ねる
    { const V = this.vine = flat(tex(), -4.5, new THREE.PlaneGeometry(VINE.w / VINE.h, 1).translate(0, 0.5, 0)), star = new THREE.CanvasTexture(glintCanvas()); star.colorSpace = THREE.SRGBColorSpace; V.material.color.set('#dedede'); V.visible = false; G.add(V);
      this.glints = Array.from({ length: GLINTS }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: star, toneMapped: false, ...add })); m.renderOrder = -4.4; m.visible = false; G.add(m); return m; }); }
    // 花火。富士山より先に描き、山の後ろから上がるように見せる
    const geo = this.geo = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['tint', 3], ['size', 1]]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage));
    this.px = { value: 1 }; this.fire = new THREE.Points(geo, new THREE.ShaderMaterial({ ...add, uniforms: { map: { value: glow }, px: this.px }, vertexShader: 'uniform float px;attribute vec3 tint;attribute float size;varying vec3 c;void main(){c=tint;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(2.,px*size/-v.z);}', fragmentShader: `uniform sampler2D map;varying vec3 c;void main(){float a=texture2D(map,gl_PointCoord).a,r=length(gl_PointCoord-.5);gl_FragColor=vec4(c*(a*2.2+smoothstep(.18,.04,r)*2.),1.);${OUT}}` })); this.fire.frustumCulled = false; this.fire.renderOrder = -4.6; this.fire.visible = false; G.add(this.fire);
  }
  /** 最後の背景を選ぶ。くまモンと葡萄畑の絵は、選ばれたときに用意する */
  setBackdrop(id) {
    this.backdrop = id; const load = (t, img) => { if (t.image) return; t.image = img; const done = () => { t.needsUpdate = true; }; if (img.complete) done(); else img.addEventListener('load', done, { once: true }); };
    if (id === 'vineyard') load(this.vine.material.map, vineImage()); if (id === 'kumamon') { const img = kumaImages(); for (const k of ['body', 'arm']) load(this.kuma[k].material.map, img[k]); }
  }
  /** t: 門松が現れてからのミリ秒 / stop: 花火を打ち上げ終える時刻。戻り値は、富士山が浮かんだ度合い */
  update(t, stop, set, calm, px) {
    pines(set).forEach((o, i) => {
      const { g, fire, light, puffs, shade } = this.pines[i], p = pineAt(t, i, set, calm); g.visible = shade.visible = !!p; const u = p ? p.dust : 0, e = 1 - (1 - u) ** 2;
      puffs.forEach(([s, a, k]) => { s.visible = u > 0 && u < 1; if (!s.visible) return; const d = (0.6 + 1.7 * e * k) * o.k; s.position.set(o.x + Math.cos(a) * d, RISER.y + 0.2 + 0.45 * e * k, o.z + Math.sin(a) * d * 0.7); s.scale.setScalar((0.9 + 1.6 * e) * k); s.material.opacity = 0.9 * Math.min(1, u / 0.12) * (1 - u); });
      if (!p) return; g.position.set(o.x, RISER.y + p.y, o.z); g.scale.setScalar(o.k); g.rotation.z = p.sway; shade.position.set(o.x, RISER.y + 0.02, o.z - 0.75 * o.k); shade.material.opacity = 0.9 * (1 - smooth(p.y, 0, 2.5));
      const f = p.flame, wave = 1 + 0.1 * Math.sin(t / 23 + i) + 0.07 * Math.sin(t / 37); fire.forEach((m, j) => { m.visible = f > 0.01; m.scale.set(0.7 + 0.3 * f, Math.max(0.01, f * (j ? 2 - wave : wave)), 0.7 + 0.3 * f); m.material.opacity = m.userData.o * f; }); light.visible = f > 0.01; light.scale.setScalar(3 * wave); light.material.opacity = 0.75 * f;
    });
    const k = fujiAt(t, calm), F = this.fuji, bear = this.backdrop === 'kumamon', vine = this.backdrop === 'vineyard'; F.visible = k > 0 && !bear && !vine; if (F.visible) { const q = fujiSpot(set), h = q.w * FUJI.tall * (q.h / (q.w * FUJI.tall * FUJI.part)); F.scale.set(q.w, h, 1); F.position.set(q.x, q.y + h / 2 - 0.9 * (1 - k), q.z); F.material.opacity = k; }
    const B = this.kuma; B.group.visible = B.glow.visible = k > 0 && bear; if (B.group.visible) { const q = kumaSpot(set), p = kumaAt(t, calm); B.group.position.set(q.x, q.y - p.drop * q.h, q.z); B.group.scale.setScalar(q.h); B.group.rotation.z = p.lean; B.arm.rotation.z = p.turn; B.body.material.opacity = B.arm.material.opacity = calm ? p.up : 1; B.glow.position.set(q.x, q.y + q.h * 0.55, q.z); B.glow.scale.setScalar(q.h * 2.1); B.glow.material.opacity = k; }
    const V = this.vine; V.visible = k > 0 && vine; for (const m of this.glints) m.visible = false; if (V.visible) { const q = vineSpot(set), y = q.y - 0.9 * (1 - k); V.position.set(q.x, y, q.z); V.scale.setScalar(q.h); V.material.opacity = k; if (!calm) glints(t, set, (i, gx, gy, s, a, turn) => { const m = this.glints[i]; m.visible = true; m.position.set(q.x + gx * q.h, y + gy * q.h, q.z + 0.02); m.scale.setScalar(s * q.h); m.rotation.z = turn; m.material.opacity = a; }); }
    let n = 0; if (!calm) { const { position: P, tint: C, size: S } = this.geo.attributes; sparks(t, stop, set.narrow, (x, y, s, c, a) => { if (n >= MAX || a < 0.01) return; P.setXYZ(n, x, y, FIRE_Z); C.setXYZ(n, (c[0] / 255) ** 2.2 * a, (c[1] / 255) ** 2.2 * a, (c[2] / 255) ** 2.2 * a); S.setX(n++, s); }); if (n) P.needsUpdate = C.needsUpdate = S.needsUpdate = true; }
    this.fire.visible = n > 0; this.geo.setDrawRange(0, n); this.px.value = px; return k;
  }
}
