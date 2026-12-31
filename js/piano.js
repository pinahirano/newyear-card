// グランドピアノ。鍵盤は左、大屋根は客席側へ開く。寸法はスタジオの単位で、床の高さ floor の上に置く。
import * as THREE from 'three';
import { PIANO, pianoOutline } from './set.js';

const { x0, len, wide, back, top } = PIANO;
/** 響板の上の金色の鉄骨と弦。大屋根の裏への映り込みにも使う */
function harp() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), X = (x) => ((x - x0) / len) * W, Z = (v) => (v / wide) * H;
  const base = g.createLinearGradient(0, 0, W, H); base.addColorStop(0, '#e2b458'); base.addColorStop(0.5, '#c48a30'); base.addColorStop(1, '#e8c070'); g.fillStyle = base; g.fillRect(0, 0, W, H);
  g.fillStyle = '#7a4a1c'; for (const [a, b] of [[0.75, 1.2], [1.28, 1.75], [1.83, 2.4]]) { g.beginPath(); g.moveTo(X(a), Z(0.12)); g.lineTo(X(b + 0.15), Z(0.12)); g.lineTo(X(b - 0.1), Z(1.38)); g.lineTo(X(a), Z(1.38)); g.fill(); }      // 骨組みの間に見える響板
  g.lineWidth = 1.6; for (let i = 0; i < 70; i++) { const v = 0.1 + (i / 70) * 1.32; g.strokeStyle = i < 22 ? '#c9793f' : '#f4f1e2'; g.beginPath(); g.moveTo(X(0.5), Z(v)); g.lineTo(X(2.85 - 1.75 * Math.pow(i / 70, 1.4)), Z(v * 0.9 + 0.04)); g.stroke(); }
  g.strokeStyle = '#f0cc7c'; g.lineWidth = 13; for (const v of [0.12, 0.5, 0.86, 1.2]) { g.beginPath(); g.moveTo(X(0.5), Z(v)); g.lineTo(X(2.8), Z(v * 0.7 + 0.06)); g.stroke(); }
  g.fillStyle = '#5a1420'; g.fillRect(X(0.66), 0, 14, H); g.fillStyle = '#efe9d8'; for (let i = 0; i < 60; i++) g.fillRect(X(0.44) + (i % 3) * 9, (i + 0.5) * (H / 60), 5, 4);      // フェルトと調律ピン
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildPiano(floor) {
  const G = new THREE.Group(), T = floor + top, line = pianoOutline(1), inner = pianoOutline(0.93);
  const black = new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, side: THREE.DoubleSide }), satin = new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: '#e0b64e', roughness: 0.22, metalness: 1 }), map = harp(), gold = new THREE.MeshStandardMaterial({ map, roughness: 0.4, metalness: 0.35, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.28 });
  const under = new THREE.MeshPhysicalMaterial({ color: '#070606', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.13 });
  const add = (geo, mat, x = 0, y = 0, z = 0, to = G) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; }, box = (w, h, d, mat, x, y, z, to) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, to), cyl = (a, b, h, mat, x, y, z) => add(new THREE.CylinderGeometry(a, b, h, 24), mat, x, y, z);
  /** 輪郭に沿って立つ、なめらかな側板 */
  const wall = (pts, y0, y1, mat) => {
    const pos = [], nor = [], idx = [];
    pts.forEach(([x, v], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; for (const y of [y0, y1]) { pos.push(x, y, back + v); nor.push(-dz / l, 0, dx / l); } if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k, k + 1, k - 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return add(g, mat);
  };
  /** 輪郭の内側を埋める水平な面。up=false なら下向き */
  const sheet = (pts, up, hole) => {
    const q = (a) => a.map(([x, v]) => new THREE.Vector2(x, up ? -v : v)), s = new THREE.Shape(q(pts)); if (hole) s.holes.push(new THREE.Path(q(hole)));
    const g = new THREE.ShapeGeometry(s); g.rotateX(up ? -Math.PI / 2 : Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x0) / len, 1 - p.getZ(i) / wide); return g;
  };
  // 胴: 側板、縁、底の見切り、鉄骨と弦
  wall(line, T - 0.4, T, black); wall(pianoOutline(1.008), T - 0.40, T - 0.375, satin); wall(inner, T - 0.1, T, black);
  add(sheet(line, true, inner), black, 0, T, back); add(sheet(inner, true), gold, 0, T - 0.055, back); add(sheet(line, false), satin, 0, T - 0.4, back); box(0.05, 0.4, wide, black, x0 + 0.02, T - 0.2, back + wide / 2);
  // 大屋根。奥の長い辺を軸にして開き、手前の部分は折り返して重ねる
  const lid = new THREE.Group(), cutAt = 0.74, big = [[cutAt, wide], ...line.filter(([x]) => x > cutAt), [cutAt, 0]]; lid.position.set(0, T + 0.02, back); lid.rotation.x = -PIANO.open; G.add(lid);
  const shape = new THREE.Shape(big.map(([x, v]) => new THREE.Vector2(x, -v))), slab = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 2 }); slab.rotateX(-Math.PI / 2);
  add(slab, black, 0, 0, 0, lid); add(sheet(big, false), under, 0, -0.009, 0, lid); box(0.6, 0.03, wide, black, cutAt + 0.32, 0.066, wide / 2, lid);
  // 突き上げ棒
  { const v = 1.36, a = new THREE.Vector3(1.0, T, back + v), r = 1.12, b = new THREE.Vector3(1.12, T + 0.02 + r * Math.sin(PIANO.open), back + r * Math.cos(PIANO.open)), m = cyl(0.014, 0.014, a.distanceTo(b), black, 0, 0, 0); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }
  // 鍵盤: 白鍵52、黒鍵36、両端の腕木、鍵盤ぶた
  const kw = 1.24, z0 = back + (wide - kw) / 2, step = kw / 52, ky = floor + 1.0, put = new THREE.Matrix4(), white = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.035, step * 0.9), new THREE.MeshStandardMaterial({ color: '#fbfaf3', roughness: 0.25 }), 52), dark = new THREE.InstancedMesh(new THREE.BoxGeometry(0.19, 0.035, step * 0.55), black, 36);
  for (let i = 0; i < 52; i++) white.setMatrixAt(i, put.makeTranslation(-0.07, ky, z0 + (i + 0.5) * step));
  let n = 0; for (let i = 0; i < 51; i++) if (![1, 4].includes(i % 7)) dark.setMatrixAt(n++, put.makeTranslation(-0.015, ky + 0.03, z0 + (i + 1) * step)); dark.count = n; G.add(white, dark);
  box(0.4, 0.13, wide, black, -0.08, ky - 0.085, back + wide / 2); box(0.03, 0.05, wide, black, -0.27, ky - 0.035, back + wide / 2); for (const z of [back + 0.065, back + wide - 0.065]) box(0.36, 0.09, 0.12, black, -0.07, ky + 0.0, z);
  const fall = box(0.025, 0.2, kw, black, x0 - 0.02, ky + 0.1, back + wide / 2); fall.rotation.z = -0.12;
  // 譜面台と楽譜
  const desk = new THREE.Group(); desk.position.set(0.36, T, back + wide / 2); desk.rotation.z = -0.3; G.add(desk); box(0.022, 0.36, 0.86, black, 0, 0.18, 0, desk); const paper = new THREE.MeshStandardMaterial({ color: '#fffdf4', roughness: 0.8 }); for (const s of [-1, 1]) box(0.01, 0.31, 0.23, paper, -0.02, 0.18, s * 0.12, desk);
  // 脚。角ばった付け根、細くなる柱、真ちゅうの車輪
  for (const [x, v] of [[0.36, 0.16], [0.36, wide - 0.16], [2.5, 0.42]]) { const z = back + v; box(0.24, 0.12, 0.24, black, x, T - 0.45, z); cyl(0.085, 0.055, 0.5, black, x, floor + 0.42, z); cyl(0.075, 0.075, 0.03, black, x, floor + 0.655, z); cyl(0.06, 0.05, 0.07, brass, x, floor + 0.135, z); const w = cyl(0.05, 0.05, 0.035, brass, x, floor + 0.05, z); w.rotation.x = Math.PI / 2; }
  // ペダル
  const pz = back + wide / 2; for (const s of [-1, 1]) cyl(0.018, 0.018, 0.55, black, 0.46, floor + 0.44, pz + s * 0.09); box(0.16, 0.1, 0.36, black, 0.46, floor + 0.16, pz); for (const s of [-1, 0, 1]) box(0.2, 0.018, 0.045, brass, 0.31, floor + 0.13, pz + s * 0.1);
  // いす。革張りの座面に鋲と、真ちゅうの足先
  const seat = new THREE.MeshStandardMaterial({ color: '#15100f', roughness: 0.42 }); box(0.54, 0.07, 0.84, black, -0.76, floor + 0.5, pz); const pad = add(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), seat, -0.76, floor + 0.53, pz); pad.scale.set(0.29, 0.07, 0.44);
  for (const x of [-0.98, -0.54]) for (const s of [-1, 1]) { cyl(0.034, 0.022, 0.46, black, x, floor + 0.25, pz + s * 0.36); cyl(0.026, 0.024, 0.05, brass, x, floor + 0.035, pz + s * 0.36); }
  return G;
}
