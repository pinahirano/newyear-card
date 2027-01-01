// 門松の立体。青竹、松、紅白の梅、南天、葉牡丹を、わらの「こも」と縄で巻いた台に生ける。1つだけ作り、右側は左右を裏返して使う。
import * as THREE from 'three';
import { clamp, lerp, rng } from './set.js';
import { PINE } from './fete.js';

const two = THREE.DoubleSide, V = (x, y, z) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c);
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...o });
function paint(w, h, draw, rx = 1, ry = 1, color = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
}
/** 三角形を集めて1つの形にする。頂点ごとに色を持つ */
class Pile {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, n, ca, cb = ca, cc = cb) { for (const v of [a, b, c]) this.p.push(v.x, v.y, v.z); for (let i = 0; i < 3; i++) this.n.push(n.x, n.y, n.z); for (const k of [ca, cb, cc]) this.c.push(k.r, k.g, k.b); }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return new THREE.Mesh(g, mat); }
}
/** 向き d に直角な2つの向き */
function across(d) { const a = Math.abs(d.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), u = a.cross(d).normalize(); return [u, d.clone().cross(u)]; }

/** 竹。節ごとに少し太り、節の下は白い粉をふく。切り口は斜めで、中は空洞 */
function bamboo(G, [x, z, r, h], i, rand) {
  const lean = 1.75, gap = 0.56 - i * 0.035, first = PINE.H - 0.35 + i * 0.13, nodes = []; for (let y = first; y < h + 0.1; y += gap) nodes.push(y);
  // 切り口の前の縁が節のすぐ上に来るように、節をずらす
  const lip = h - r * lean, near = nodes.filter((y) => y < lip).at(-1), shift = lip - 0.1 - near; for (let k = 0; k < nodes.length; k++) nodes[k] += shift;
  const swell = (y) => nodes.reduce((s, q) => s + 0.05 * Math.exp(-(((y - q - 0.012) / 0.014) ** 2)) + 0.032 * Math.exp(-(((y - q + 0.022) / 0.011) ** 2)) - 0.03 * Math.exp(-(((y - q + 0.005) / 0.007) ** 2)) + 0.018 * Math.exp(-(((y - q) / 0.07) ** 2)), 0);
  const ys = [0]; for (let y = 0.5; y < h; y += 0.07) ys.push(y); for (const q of nodes) for (const d of [-0.05, -0.034, -0.022, -0.012, -0.005, 0.003, 0.012, 0.024, 0.045]) if (q + d > 0.5 && q + d < h) ys.push(q + d); ys.push(h); ys.sort((a, b) => a - b);
  const map = paint(256, 1024, (g, W, H) => {
    const Y = (y) => H * (1 - y / h), q = g.createLinearGradient(0, 0, W, 0); for (let k = 0; k <= 8; k++) q.addColorStop(k / 8, k % 8 ? `hsl(${88 + rand() * 16},${46 + rand() * 10}%,${35 + rand() * 7}%)` : '#5c9439'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 420; k++) { const a = rand(); g.fillStyle = a < 0.5 ? `rgba(20,60,14,${0.03 + rand() * 0.1})` : `rgba(214,232,140,${0.03 + rand() * 0.1})`; g.fillRect(rand() * W, rand() * H, 0.6 + rand() * 1.8, 60 + rand() * 420); }      // 縦の筋
    for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(150,140,60,${0.06 + rand() * 0.12})`; g.beginPath(); g.ellipse(rand() * W, rand() * H, 2 + rand() * 7, 6 + rand() * 24, 0, 0, 7); g.fill(); }      // 日焼けのしみ
    for (const y of nodes) {
      const a = Y(y), p = g.createLinearGradient(0, a, 0, a + H * 0.13 / h); p.addColorStop(0, 'rgba(226,236,214,.72)'); p.addColorStop(0.35, 'rgba(214,230,200,.3)'); p.addColorStop(1, 'rgba(214,230,200,0)'); g.fillStyle = p; g.fillRect(0, a, W, H * 0.13 / h);
      g.fillStyle = 'rgba(214,214,150,.75)'; g.fillRect(0, a - H * 0.018 / h, W, H * 0.02 / h); g.fillStyle = 'rgba(48,52,20,.85)'; g.fillRect(0, a, W, Math.max(1.5, H * 0.009 / h));
    }
    const d = g.createLinearGradient(0, Y(PINE.H + 0.75), 0, Y(PINE.H)); d.addColorStop(0, 'rgba(4,20,8,0)'); d.addColorStop(1, 'rgba(4,20,8,.7)'); g.fillStyle = d; g.fillRect(0, Y(PINE.H + 0.75), W, H);      // 松に隠れる根もとの影
  });
  const cutY = (px, pz) => -pz * lean, tube = (rad, side, mat, from = 0) => { const geo = new THREE.LatheGeometry(ys.filter((y) => y >= from).map((y) => new THREE.Vector2(rad * (1 + (side ? swell(y) : 0)), y)), 36), p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k), top = h + cutY(0, p.getZ(k)); if (y > top) p.setY(k, top); if (y === h) p.setY(k, top); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.position.set(x, 0, z); G.add(m); return m; };
  // 斜めの切り口より上の輪は、切り口の線までつぶす
  tube(r, true, std({ map, roughness: 0.34, envMapIntensity: 0.8 }));
  const wall = r * 0.8, inner = paint(64, 256, (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#e9d9a2'); q.addColorStop(0.3, '#b99d5f'); q.addColorStop(1, '#3d2f17'); g.fillStyle = q; g.fillRect(0, 0, W, H); for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(90,66,26,${rand() * 0.2})`; g.fillRect(rand() * W, 0, 1, H); } });
  { const geo = new THREE.CylinderGeometry(wall, wall, 1, 36, 1, true), p = geo.attributes.position, floor = lip - 0.1; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) > 0 ? h + cutY(0, p.getZ(k)) : floor); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, std({ map: inner, side: THREE.BackSide, roughness: 0.85 })); m.position.set(x, 0, z); G.add(m); const f = new THREE.Mesh(new THREE.CircleGeometry(wall, 24), std({ color: '#5b4524' })); f.rotation.x = -Math.PI / 2; f.position.set(x, floor + 0.02, z); G.add(f); }
  const face = paint(256, 256, (g, W) => { g.fillStyle = '#f0e2b4'; g.fillRect(0, 0, W, W); for (let k = 0; k < 1500; k++) { const a = rand() * 6.283, d = W / 2 * (0.8 + 0.2 * Math.sqrt(rand())); g.fillStyle = `rgba(140,104,44,${0.15 + rand() * 0.4})`; g.fillRect(W / 2 + Math.cos(a) * d, W / 2 + Math.sin(a) * d, 1.3, 1.3); } g.lineWidth = W * 0.02; g.strokeStyle = '#5f8f36'; g.beginPath(); g.arc(W / 2, W / 2, W * 0.49, 0, 7); g.stroke(); });
  { const geo = new THREE.RingGeometry(wall, r * 1.004, 48, 1); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, h + cutY(0, p.getZ(k)) + 0.002); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, std({ map: face, roughness: 0.6, side: two })); m.position.set(x, 0, z); G.add(m); }
}

/** よった縄。pts を通る管に、斜めの縞と凹凸を付ける */
function rope(G, curve, rad, mats, len, closed = false, seg = 90) {
  const g = new THREE.TubeGeometry(curve, seg, rad, 8, closed), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * Math.round(len / (rad * 2.6))); const m = new THREE.Mesh(g, mats); G.add(m); return m;
}
function ropeSkin(a, b, c) {
  const draw = (bump) => (g, W, H) => { g.fillStyle = bump ? '#000' : c; g.fillRect(0, 0, W, H); for (let s = -2; s < 4; s++) for (let k = 0; k < 16; k++) { const o = (k / 15) * 2 - 1, e = Math.sqrt(1 - o * o); g.strokeStyle = bump ? `rgb(${e * 255},${e * 255},${e * 255})` : k % 3 ? a : b; g.globalAlpha = bump ? 1 : 0.35 + 0.65 * e; g.lineWidth = W / 30; const x = (s + 0.5 + o * 0.46) * W / 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + W / 2, H); g.stroke(); } g.globalAlpha = 1; };
  return std({ map: paint(64, 64, draw(false)), bumpMap: paint(64, 64, draw(true), 1, 1, false), bumpScale: 2.5, roughness: 0.92 });
}

/** わらの「こも」を巻いた台 */
function basket(G, rand) {
  const { R, H } = PINE, W = 1024, h = 256, lines = Array.from({ length: 900 }, () => [rand() * W, rand(), 1.5 + rand() * 3]);
  const draw = (bump) => (g) => { g.fillStyle = bump ? '#222' : '#6e5226'; g.fillRect(0, 0, W, h); for (const [x, t, w] of lines) { g.fillStyle = bump ? `rgb(${90 + t * 165 | 0},${90 + t * 165 | 0},${90 + t * 165 | 0})` : `hsl(${38 + t * 7},${44 + t * 16}%,${44 + t * 28}%)`; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w + (t - 0.5) * 9, h); g.lineTo(x + (t - 0.5) * 9, h); g.fill(); if (!bump) { g.fillStyle = 'rgba(50,32,8,.35)'; g.fillRect(x + w, 0, 0.8, h); } } if (!bump) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(40,24,4,.45)'); q.addColorStop(0.16, 'rgba(40,24,4,0)'); q.addColorStop(0.75, 'rgba(40,24,4,0)'); q.addColorStop(1, 'rgba(30,18,4,.6)'); g.fillStyle = q; g.fillRect(0, 0, W, h); } };
  const at = (y) => R * (0.93 + 0.05 * Math.cos((y / H) * 9.2) * 0.5 + 0.1 * Math.pow(clamp(1 - y / 0.2), 2) + 0.07 * Math.pow(clamp((y - H + 0.16) / 0.16), 2));      // 縄の間が少しふくらみ、上下の端は開く
  G.add(new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: 26 }, (_, i) => new THREE.Vector2(at((i / 25) * H), (i / 25) * H)), 56), std({ map: paint(W, h, draw(false), 1, 1), bumpMap: paint(W, h, draw(true), 1, 1, false), bumpScale: 3, roughness: 0.95, side: two })));
  const soil = new THREE.Mesh(new THREE.CircleGeometry(R * 0.95, 32), std({ color: '#1a2413', roughness: 1 })); soil.rotation.x = -Math.PI / 2; soil.position.y = H - 0.05; G.add(soil);
  // 上と下の端からはみ出す、わらの先
  const P = new Pile(); for (let i = 0; i < 520; i++) { const a = rand() * 6.283, up = i % 5 > 1, y = up ? H - 0.02 : 0.05, r = at(y), c = Math.cos(a), s = Math.sin(a), L = up ? 0.05 + rand() * 0.11 : 0.05, o = up ? 0.02 + rand() * 0.05 : 0.03, w = 0.009, j = (rand() - 0.5) * 0.05, col = C('#e0c27c').multiplyScalar(0.55 + rand() * 0.5); P.tri(V(c * r - s * w, y, s * r + c * w), V(c * r + s * w, y, s * r - c * w), V(c * (r + o) - s * j, up ? y + L : 0, s * (r + o) + c * j), V(c, 0.4, s).normalize(), col); } G.add(P.mesh(std({ vertexColors: true, roughness: 0.9, side: two })));
  // 縄。下から3本、2本、3本と巻き、正面で結ぶ
  const straw = ropeSkin('#ecd596', '#c9a658', '#6b4d1e'), rings = [0.2, 0.262, 0.324, 0.5, 0.562, 0.74, 0.802];
  const ring = (y, r, mat, rad) => rope(G, new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.283; return V(Math.cos(a) * r, y + 0.006 * Math.sin(a * 3 + y * 9), Math.sin(a) * r); }), true), rad, mat, 6.283 * r, true, 96); for (const y of rings) ring(y, at(y) + 0.022, straw, 0.033);
  const z = R * 0.95 + 0.05, tie = (pts, rad = 0.03) => rope(G, new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), rad, straw, 0.6, false, 30);
  tie([[0.02, 0.56, z], [0.13, 0.68, z + 0.07], [0.25, 0.65, z + 0.02], [0.2, 0.54, z + 0.03], [0.02, 0.53, z + 0.05]]); tie([[-0.02, 0.56, z], [-0.13, 0.68, z + 0.07], [-0.25, 0.65, z + 0.02], [-0.2, 0.54, z + 0.03], [-0.02, 0.53, z + 0.05]]); tie([[0.02, 0.54, z + 0.05], [0.08, 0.42, z + 0.07], [0.12, 0.25, z + 0.03]], 0.026); tie([[-0.02, 0.54, z + 0.05], [-0.07, 0.41, z + 0.07], [-0.13, 0.28, z + 0.03]], 0.026); tie([[0, 0.6, z], [0.035, 0.55, z + 0.08], [0, 0.49, z]], 0.04);
}

/** 3本の竹をまとめて縛る、黒い棕櫚縄 */
function binding(G) {
  const skin = ropeSkin('#4c3c2c', '#2c2119', '#120c08'), hull = Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * 6.283, c = Math.cos(a), s = Math.sin(a); let best = null, d = -9; for (const [x, z, r] of PINE.bamboo) { const k = x * c + z * s + r; if (k > d) { d = k; best = [x + c * (r + 0.018), z + s * (r + 0.018)]; } } return best; });
  for (const y of [1.6, 1.642, 1.684]) rope(G, new THREE.CatmullRomCurve3(hull.map(([x, z]) => V(x, y, z)), true), 0.021, skin, 2.6, true, 110);
  for (const s of [-1, 1]) rope(G, new THREE.CatmullRomCurve3([V(0, 1.64, 0.3), V(s * 0.07, 1.72, 0.37), V(s * 0.12, 1.66, 0.35), V(s * 0.04, 1.62, 0.36), V(s * 0.07, 1.46, 0.36)]), 0.016, skin, 0.5, false, 26);
}

/** 松。枝先へ向かって針の葉が2本ずつ開き、先に薄茶の芽が立つ */
function pineBoughs(G, rand) {
  const P = new Pile(), B = new Pile(), wood = C('#5a4028'), { H } = PINE;
  const shoot = (a, b, len) => {
    const d = b.clone().sub(a).normalize(), [u, w] = across(d), n = Math.round(len * 300), L = a.distanceTo(b);
    for (let k = 0; k < 5; k++) { const t0 = (k / 5) * 6.283, t1 = ((k + 1) / 5) * 6.283, e = (t, r) => u.clone().multiplyScalar(Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r), nn = e(t0, 1); B.tri(a.clone().add(e(t0, 0.02)), a.clone().add(e(t1, 0.02)), b, nn, wood); }
    for (let i = 0; i < n; i++) {
      const s = Math.pow(rand(), 0.75), t = rand() * 6.283, open = lerp(1.15, 0.35, s) + (rand() - 0.5) * 0.3, o = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)), dir = d.clone().multiplyScalar(Math.cos(open)).addScaledVector(o, Math.sin(open)).normalize(), at = a.clone().addScaledVector(d, L * (0.25 + 0.75 * s)), q = 0.2 + rand() * 0.1, col = C('#1d6a31').lerp(C('#6fae45'), rand() * 0.55), tip = col.clone().lerp(C('#b9d873'), 0.35), side = dir.clone().cross(V(rand() - 0.5, rand() - 0.5, rand() - 0.5)).normalize(), nn = o.clone().add(V(0, 0.5, 0.35)).normalize();
      for (const f of [-1, 1]) { const e = dir.clone().addScaledVector(side, f * 0.08).normalize(), m = e.clone().cross(nn).normalize().multiplyScalar(0.0055); P.tri(at.clone().sub(m), at.clone().add(m), at.clone().addScaledVector(e, q), nn, col.clone().multiplyScalar(0.5), col.clone().multiplyScalar(0.5), tip); }
    }
    for (let k = 0; k < 3; k++) { const e = b.clone().add(u.clone().multiplyScalar((k - 1) * 0.018)), top = e.clone().addScaledVector(d, 0.1 - Math.abs(k - 1) * 0.03); for (let m = 0; m < 4; m++) { const t = (m / 4) * 6.283, t2 = t + 1.571, v = (q) => e.clone().addScaledVector(u, Math.cos(q) * 0.011).addScaledVector(w, Math.sin(q) * 0.011); B.tri(v(t), v(t2), top, u, C('#c79a63'), C('#c79a63'), C('#ecd3a4')); } }
  };
  // 足もとをぐるりと囲む枝と、竹の両わきに立てる若松
  for (let i = 0; i < 15; i++) { const a = (i / 15) * 6.283 + 0.1, c = Math.cos(a), s = Math.sin(a), up = 0.2 + rand() * 0.28 + (s < 0 ? 0.25 : 0); shoot(V(c * 0.3, H - 0.02, s * 0.3), V(c * (0.66 + rand() * 0.14), H + up, s * (0.62 + rand() * 0.1)), 0.42); }
  for (const [x, y, z, tx, ty, tz] of [[-0.36, 1, 0.1, -0.66, 1.86, 0.12], [-0.42, 1.3, 0.12, -0.8, 1.6, 0.25], [0.38, 1, 0.15, 0.7, 1.72, 0.2], [0.42, 1.2, 0.18, 0.84, 1.42, 0.3], [-0.12, 1, -0.2, -0.44, 2.3, -0.16], [0.1, 1, -0.25, 0.36, 2.0, -0.2]]) shoot(V(x, y, z), V(tx, ty, tz), 0.5);
  const leaf = std({ vertexColors: true, roughness: 0.55, side: two }); G.add(P.mesh(leaf), B.mesh(std({ vertexColors: true, roughness: 0.85, side: two })));
}

/** 同じ形をたくさん置く */
function many(G, geo, mat, list) { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach(([p, dir, s, spin = 0, color], i) => { o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 0, 1), dir); o.rotateZ(spin); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (color) m.setColorAt(i, color); }); m.frustumCulled = false; G.add(m); }

/** 紅白の梅。枝に花とつぼみを付ける */
function plum(G, rand) {
  const bark = std({ color: '#4a3226', roughness: 0.95 }), petals = [], hearts = [], buds = [], shape = new THREE.SphereGeometry(1, 10, 7); shape.scale(0.033, 0.036, 0.011);
  for (const [pts, red] of [[[[-0.3, 0.9, 0.34], [-0.46, 1.25, 0.46], [-0.4, 1.52, 0.5], [-0.62, 1.86, 0.44], [-0.6, 2.14, 0.4]], true], [[[-0.3, 0.9, 0.36], [-0.26, 1.16, 0.54], [-0.1, 1.34, 0.56], [-0.08, 1.56, 0.52]], false], [[[0.34, 0.9, 0.34], [0.5, 1.3, 0.44], [0.46, 1.56, 0.46], [0.66, 1.9, 0.4]], false]]) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), geo = new THREE.TubeGeometry(curve, 24, 0.016, 6), n = Math.round(curve.getLength() * 11); G.add(new THREE.Mesh(geo, bark));
    for (let i = 0; i < n; i++) {
      const t = 0.2 + (0.78 * i) / (n - 1), p = curve.getPoint(t), a = i * 2.4, out = V(Math.cos(a) * 0.8, Math.sin(a) * 0.5 + 0.2, 0.75).normalize(), at = p.clone().addScaledVector(out, 0.035), tint = red ? C('#d3264a').lerp(C('#f0577a'), rand() * 0.5) : C('#fff6f2').lerp(C('#ffdfe2'), rand() * 0.5);
      if (i % 3 === 2 || t > 0.93) { buds.push([at, out, 0.9 + rand() * 0.3, 0, tint]); continue; }
      const [u, w] = across(out), k = 1 + rand() * 0.3; for (let q = 0; q < 5; q++) { const b = (q / 5) * 6.283 + a, e = u.clone().multiplyScalar(Math.cos(b)).addScaledVector(w, Math.sin(b)); petals.push([at.clone().addScaledVector(e, 0.035 * k).addScaledVector(out, 0.008), out.clone().addScaledVector(e, -0.45).normalize(), k, 0, tint]); }
      hearts.push([at.clone().addScaledVector(out, 0.016), out, k]);
    }
  }
  const skin = std({ roughness: 0.6, emissive: '#402024', emissiveIntensity: 0.25 }); many(G, shape, skin, petals); many(G, new THREE.SphereGeometry(0.026, 9, 7), skin, buds); many(G, new THREE.SphereGeometry(0.0135, 8, 6), std({ color: '#f1c84a', roughness: 0.6, emissive: '#6a4a08', emissiveIntensity: 0.5 }), hearts);
}

/** 南天。赤い実の房と、先のとがった細い葉 */
function nandina(G, rand) {
  const P = new Pile(), berries = []; 
  for (const [x, y, z, n] of [[0.34, 1.42, 0.56, 34], [0.12, 1.2, 0.66, 22]]) for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.4, r = 0.13 * Math.sqrt(1 - t) + 0.01; berries.push([V(x + Math.cos(a) * r, y - 0.14 + t * 0.34, z + Math.sin(a) * r * 0.7), V(0, 0, 1), 0.85 + rand() * 0.3, 0, C('#d3121f').lerp(C('#ff4a33'), rand() * 0.4)]); }
  many(G, new THREE.SphereGeometry(0.034, 12, 9), std({ roughness: 0.22, emissive: '#5a0408', emissiveIntensity: 0.3 }), berries);
  for (let i = 0; i < 30; i++) { const a = rand() * 3.3 - 0.1, b = V(Math.cos(a) * 0.9, 0.15 + rand() * 0.8, Math.sin(a) * 0.5 + 0.25).normalize(), s = V(0.24 + rand() * 0.2, 1.18 + rand() * 0.34, 0.5 + rand() * 0.06), L = 0.16 + rand() * 0.1, [u] = across(b), nn = b.clone().cross(u).add(V(0, 0.5, 0.6)).normalize(), col = C('#2c7a38').lerp(C('#a8402c'), rand() * 0.6), m = s.clone().addScaledVector(b, L * 0.42), tip = s.clone().addScaledVector(b, L), l = m.clone().addScaledVector(u, 0.03), r = m.clone().addScaledVector(u, -0.03); P.tri(s, l, tip, nn, col); P.tri(s, r, tip, nn, col.clone().multiplyScalar(0.72)); }
  G.add(P.mesh(std({ vertexColors: true, roughness: 0.4, side: two })));
}

/** 葉牡丹。波打つ葉を重ね、中心ほど淡い色にする */
function cabbage(G, at, tilt, size, core, mid, rand) {
  const P = new Pile(), rim = C('#3f7f45'), g = new THREE.Group(); g.position.set(...at); g.rotation.set(...tilt); g.scale.setScalar(size);
  for (let layer = 0; layer < 7; layer++) {
    const q = layer / 6, n = 5 + layer * 2, R = 0.2 + 0.8 * q, lift = 1.25 - 1.15 * q, col = q < 0.5 ? core.clone().lerp(mid, q * 2) : mid.clone().lerp(rim, (q - 0.5) * 1.7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + layer * 0.7 + rand() * 0.15, tone = 0.78 + rand() * 0.34, wide = (10 / n) * (0.9 + rand() * 0.2), M = 10, pt = (s, e) => { const b = a + s * wide, wave = e === 1 ? 0.05 * Math.sin(s * 21 + i * 2 + layer) * (0.4 + q) : 0, rr = R * [0.1, 0.62, 1][e * 2] * (1 - 0.16 * s * s * 4 * e), y = [0, 0.2, 0.34][e * 2] * lift + 0.3 * (1 - q) + wave; return V(Math.cos(b) * rr, y, Math.sin(b) * rr); };
      for (let k = 0; k < M; k++) { const s0 = k / M - 0.5, s1 = (k + 1) / M - 0.5; for (const [e0, e1] of [[0, 0.5], [0.5, 1]]) { const A = pt(s0, e0), B = pt(s1, e0), D = pt(s0, e1), E = pt(s1, e1), nn = B.clone().sub(A).cross(D.clone().sub(A)).normalize(); if (nn.y < 0) nn.negate(); nn.add(V(0, 0.5, 0)).normalize(); const inC = col.clone().lerp(core, 0.45).multiplyScalar(e0 ? 0.85 : 0.4), outC = (e1 === 1 ? col.clone().lerp(rim, q > 0.3 ? 0.22 + q * 0.4 : 0.05) : col.clone().lerp(core, 0.45).multiplyScalar(0.85)); inC.multiplyScalar(tone); outC.multiplyScalar(tone); P.tri(A, B, D, nn, inC, inC, outC); P.tri(B, E, D, nn, inC, outC, outC); } }
    }
  }
  g.add(P.mesh(std({ vertexColors: true, roughness: 0.6, side: two }))); G.add(g);
}

/** 門松1つ。原点は底の中央。竹の切り口は客席側を向く */
export function buildKadomatsu() {
  const G = new THREE.Group(), rand = rng(41); PINE.bamboo.forEach((b, i) => bamboo(G, b, i, rand)); basket(G, rand); binding(G); pineBoughs(G, rand); plum(G, rand); nandina(G, rand);
  cabbage(G, [-0.24, 1.0, 0.5], [0.85, 0, 0.18], 0.27, C('#fffbe6'), C('#e9f0c4'), rand); cabbage(G, [0.3, 0.99, 0.5], [0.85, 0, -0.18], 0.25, C('#c9307e'), C('#e48ac0'), rand);
  const { R } = PINE, nozzle = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.75, 0.3, 28, 1, true), std({ color: '#23282c', roughness: 0.4, metalness: 0.7, side: two })); nozzle.position.y = -0.15; G.add(nozzle); return G;
}
