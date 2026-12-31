// 羊の楽団。ピアノ、ギター、ベース、ドラム、コンガ、コーラス3匹が、曲の拍（beat）に合わせて演奏する。
import * as THREE from 'three';
import { CHORUS, CONGA, guitarBody, lerp, smooth } from './set.js';
import { fillAt, soloAt } from './solo.js';
import { buildHead, buildTorso } from './robot3d.js';
import { HIP, foot as stepOf, playing, walkAt } from './entrance.js';
import { closingAt } from './closing.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), tmp = V(0, 0, 0), std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
const ball = new THREE.SphereGeometry(1, 14, 10), rod = new THREE.CylinderGeometry(1, 0.8, 1, 10); rod.translate(0, -0.5, 0);
const wool = std('#fffdf4', 0.95, { emissive: '#cfe0cf', emissiveIntensity: 0.16 }), face = std('#f0c9a4', 0.75, { emissive: '#8a5a3a', emissiveIntensity: 0.4 }), pink = std('#f09a9a', 0.8), dark = std('#1b1512', 0.35), hoof = std('#3b2a22', 0.6), horn = std('#c79a4e', 0.6);
// 手足の色は、ヒューマノイドの姿になる間だけ変わる
const SKIN = ['#f0c9a4', '#f1f5f3', '#8a5a3a', '#b8d8c8'].map((c) => new THREE.Color(c)), skin = std('#f0c9a4', 0.75, { emissive: '#8a5a3a', emissiveIntensity: 0.4 }), tip = std('#3b2a22', 0.6);
function tint(k) { skin.color.lerpColors(SKIN[0], SKIN[1], k); skin.emissive.lerpColors(SKIN[2], SKIN[3], k); skin.emissiveIntensity = lerp(0.4, 0.12, k); skin.roughness = lerp(0.75, 0.24, k); skin.metalness = 0.35 * k; }
const BASS_TILT = 0.6;
const frac = (x) => x - Math.floor(x), lift = (b) => Math.abs(Math.sin(Math.PI * b));

/** 楕円体の表面に毛玉を並べる */
function fleece(n, rx, ry, rz, r, keep = () => true) {
  const at = []; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, k = Math.sqrt(1 - y * y), a = i * 2.39996; if (keep(Math.cos(a) * k, y, Math.sin(a) * k)) at.push([Math.cos(a) * k * rx, y * ry, Math.sin(a) * k * rz]); }
  const m = new THREE.InstancedMesh(ball, wool, at.length + 1), M = new THREE.Matrix4();
  at.forEach((p, i) => m.setMatrixAt(i, M.makeScale(...Array(3).fill(r * (0.88 + 0.24 * frac(i * 0.618)))).setPosition(...p))); m.setMatrixAt(at.length, M.makeScale(rx, ry, rz).setPosition(0, 0, 0)); m.frustumCulled = false; return m;
}

/** 原点は腰。+z が前。scale の前の寸法で、頭の上までおよそ 1.4 */
class Sheep {
  constructor({ at, turn = 0, scale = 1.35, foot, bow = '#ffcf4a', shades = false, look = 0, sings = false }) {
    this.group = new THREE.Group(); this.group.position.set(...at); this.group.rotation.y = turn; this.group.scale.setScalar(scale);
    this.at = V(...at); this.turn = turn; this.k = scale; this.look = look; this.movers = [this.group]; this.foot = foot; this.ready = 1;
    const B = this.body = this.node(this.group), H = this.head = this.node(B); H.position.set(0, 1.06, 0.14);
    // 羊の姿（毛と顔）と、3秒だけ現れるヒューマノイドの姿。骨組みと楽器は共通
    const F = this.node(B), K = this.node(H), T = this.tie = this.node(B); this.fur = [F, K]; this.metal = [this.node(B), this.node(H)]; buildTorso(this.metal[0]); buildHead(this.metal[1]); this.metal[0].position.z = 0.1; for (const m of this.metal) m.rotation.y = Math.PI / 2; this.morph(0);
    const put = (parent, geo, mat, p, s, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); parent.add(m); return m; };
    const coat = fleece(38, 0.36, 0.42, 0.31, 0.16); coat.position.y = 0.42; F.add(coat);
    put(K, ball, face, [0, 0, 0.06], [0.23, 0.27, 0.25]); put(K, ball, face, [0, -0.1, 0.2], [0.155, 0.13, 0.15]);
    const cap = fleece(26, 0.23, 0.2, 0.22, 0.1, (x, y, z) => y > -0.25 && !(z > 0.45 && y < 0.55)); cap.position.set(0, 0.12, -0.03); K.add(cap);
    for (const s of [-1, 1]) {
      put(K, ball, face, [s * 0.33, 0.02, 0], [0.16, 0.07, 0.09], [0, 0, -s * 0.45]); put(K, ball, pink, [s * 0.34, 0.012, 0.045], [0.11, 0.04, 0.055], [0, 0, -s * 0.45]);
      put(K, new THREE.TorusGeometry(0.1, 0.045, 8, 20, 4.6), horn, [s * 0.27, 0.13, 0.02], [1, 1, 1], [0, s * 1.15, s > 0 ? 0.4 : 0.9]);
      put(K, ball, pink, [s * 0.15, -0.06, 0.235], [0.045, 0.03, 0.03]); put(K, ball, dark, [s * 0.04, -0.075, 0.345], [0.016, 0.022, 0.012]);
    }
    if (sings) { this.mouth = this.node(K); this.mouth.position.set(0, -0.155, 0.325); put(this.mouth, ball, std('#7a1f24', 0.6), [0, 0, 0], [0.065, 0.062, 0.03]); put(this.mouth, ball, pink, [0, -0.025, 0.012], [0.04, 0.028, 0.022]); }
    this.eyes = this.node(K); this.eyes.position.set(0, 0.055, 0.285);
    for (const s of [-1, 1]) if (shades) put(this.eyes, ball, dark, [s * 0.1, 0, 0.015], [0.095, 0.07, 0.03]); else { put(this.eyes, ball, dark, [s * 0.095, 0, 0], [0.036, 0.05, 0.024]); put(this.eyes, ball, std('#ffffff', 0.3, { emissive: '#ffffff', emissiveIntensity: 0.6 }), [s * 0.085, 0.018, 0.02], [0.012, 0.014, 0.008]); }
    if (shades) put(this.eyes, new THREE.BoxGeometry(1, 1, 1), dark, [0, 0.025, 0.01], [0.42, 0.018, 0.03]);
    const tie = std(bow, 0.5, { emissive: bow, emissiveIntensity: 0.2 }); for (const s of [-1, 1]) put(T, ball, tie, [s * 0.1, 0.78, 0.42], [0.1, 0.065, 0.04], [0, 0, s * 0.35]); put(T, ball, tie, [0, 0.78, 0.44], [0.036, 0.04, 0.036]);
    this.arms = [-1, 1].map((s) => ({ from: V(s * 0.36, 0.7, 0.14), rest: V(s * 0.5, 0.28, 0.16), ...this.limb(B, 0.075) }));
    this.legs = [-1, 1].map((s) => ({ s, from: V(0, 0, 0), ...this.limb(this.group, 0.09) })); this.stand(1);
  }
  /** k: 羊 0 〜 ヒューマノイド 1。羊が縮んで消え、入れ替わりにヒューマノイドがふくらむ */
  morph(k) {
    if (this.shape === k) return; this.shape = k; const a = Math.max(0.001, 1 - k * 2), b = Math.max(0.001, k * 2 - 1); for (const f of this.fur) { f.visible = k < 0.5; f.scale.setScalar(a); } this.metal.forEach((m, i) => { m.visible = k >= 0.5; if (i) m.scale.setScalar(1.45 * b); else m.scale.set(1.45 * b, 1.22 * b, 1.4 * b); }); this.tie.position.z = -0.1 * k;
  }
  node(parent) { const g = new THREE.Group(); parent.add(g); this.movers.push(g); return g; }
  limb(parent, r) { const bar = new THREE.Mesh(rod, skin), end = new THREE.Mesh(ball, tip); bar.scale.set(r, 1, r); end.scale.setScalar(r * 1.15); parent.add(bar, end); this.movers.push(bar, end); return { bar, end }; }
  reach({ from, rest, bar, end }, to) { if (rest && this.ready < 1) to = rest.clone().lerp(to, this.ready); tmp.copy(from).sub(to); bar.position.copy(from); bar.scale.y = tmp.length(); bar.quaternion.setFromUnitVectors(UP, tmp.normalize()); end.position.copy(to); }
  /** 足を置く。k: 歩く足の位置 0 から、定位置での構え 1 まで / stride: 歩幅（止まっているときは 0） / rise: 左右の足の、床の高さの差 */
  stand(k, step = 0, stride = 1, rise = [0, 0]) {
    const [x, y, z] = this.foot; this.legs.forEach((l, i) => { const f = stepOf(step, i), up = 0.13 * f.y * stride + rise[i] / this.k; l.from.set(l.s * 0.17, 0.12, z ? 0.2 * k : 0); this.reach(l, V(l.s * lerp(0.17, x, k), lerp(-0.4 + up, y, k), lerp((f.z * stride) / this.k, z, k))); });
  }
  /** 入場。w: walkAt の結果 / dx: 親のグループの横のずれ / carry: 楽器を持って歩く */
  walk(w, dx, carry) {
    const g = this.group, k = smooth(w.settle); this.ready = carry ? 1 : this.play; if (k >= 1) { g.position.copy(this.at); g.rotation.y = this.turn; if (!this.home) { this.stand(1); this.home = true; } return; }
    this.home = false; const hop = Math.sin(k * Math.PI) * (this.foot[2] ? 0.22 : 0), sway = Math.sin(w.step * Math.PI * 2) * (1 - k) * (w.stride ?? 1); g.position.set(lerp(w.x - dx, this.at.x, k), lerp(w.y + HIP, this.at.y, k) + hop, lerp(w.z, this.at.z, k)); g.rotation.y = w.face + Math.atan2(Math.sin(this.turn - w.face), Math.cos(this.turn - w.face)) * k;
    this.stand(k, w.step, w.stride, w.rise); this.body.position.y += 0.05 * Math.abs(sway); this.body.rotation.z += 0.05 * sway; if (!carry) this.arms.forEach((a, i) => { this.ready = 0; const to = a.rest.clone(); to.z += (i ? 0.24 : -0.24) * sway; to.y += 0.04 * Math.abs(sway); const keep = a.rest; a.rest = null; this.reach(a, to); a.rest = keep; });
  }
  /** 手を、構えに関係なくその場所へ伸ばす */
  hand(i, to) { const a = this.arms[i], keep = a.rest; a.rest = null; this.reach(a, to); a.rest = keep; }
  /** 締めくくり。c: closingAt の結果（退場したら null） */
  close(c, dx, carry) {
    this.group.visible = !!c; if (!c) return; this.walk(c, dx, carry); const k = 1 - smooth(c.settle), B = this.body, H = this.head;
    // おじぎは腰から深く曲げ、手は膝の前へ下ろす。振る手は客席側
    H.rotation.y *= 1 - k; H.rotation.x = lerp(H.rotation.x, 0.05 + 0.35 * c.bow, k); H.rotation.z += 0.08 * c.swing * c.wave; B.rotation.x = lerp(B.rotation.x, (carry ? 0.72 : 1) * c.bow, k); B.rotation.y *= 1 - k; B.position.z = -0.12 * c.bow; B.rotation.z += 0.04 * c.swing * c.wave;
    // 楽器を持つ羊は、隣の羊に重ならないように棹を立てる
    let neck = null; if (carry) { const { axe, tilt, at, grip } = carry, z = lerp(axe.rotation.z, tilt, k); axe.rotation.z = z; neck = V(at[0] + grip * Math.cos(z), at[1] + grip * Math.sin(z), 0.68); }
    this.arms.forEach((a, i) => { const s = i ? 1 : -1, to = a.end.position.clone(); if (neck && i) to.lerp(neck, k); if (!carry) to.lerp(tmp.set(s * 0.3, 0.3, 0.5), c.bow); if (i === c.hand) to.lerp(tmp.set(s * (0.62 + 0.17 * c.swing), 1.2 - 0.04 * Math.abs(c.swing), 0.2), c.wave); this.hand(i, to); });
  }
  /** 舞台の座標 → この羊の座標 */
  local(x, y, z) { return V(x, y, z).sub(this.at).applyAxisAngle(UP, -this.turn).divideScalar(this.k); }
  /** 体と頭を拍に合わせて揺らし、ときどきまばたきする */
  groove(beat, now, amount, phase = 0) {
    const w = Math.sin((Math.PI * beat) / 2 + phase), hop = lift(beat); this.body.position.set(0, 0.03 * hop * amount, 0); this.body.rotation.x = 0; this.body.rotation.z = 0.05 * w * amount;
    this.head.rotation.set(0.05 + 0.12 * (1 - hop) * amount, this.look + 0.12 * Math.sin(beat * 0.2 + phase) * amount, 0.1 * w * amount); const t = frac(now / 4300 + phase); this.eyes.scale.y = amount && t < 0.035 ? 0.12 : 1;
  }
}

export class SheepBand {
  /** stage: ピアノ、ギター、ベースを置くグループ / kit: ドラム一式のグループ / chorus: コーラスの譜面台のグループ / conga: コンガのグループ / drum: ドラムの基準点 */
  constructor(stage, kit, chorus, conga, { floor, drum: [X, Y, Z] }) {
    const mesh = (parent, geo, mat, p, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); parent.add(m); return m; };
    this.piano = new Sheep({ at: [-0.98, floor + 0.7, -2.68], turn: Math.PI / 2 - 0.25, look: -0.75, foot: [0.17, -0.42, 0.5], bow: '#ffcf4a' });
    this.guitar = new Sheep({ at: [-3.0, floor + 0.62, -2.15], turn: 0.1, foot: [0.2, -0.4, 0], bow: '#1fae4b', look: 0.1 }); this.keys = floor + 1.02;
    this.bass = new Sheep({ at: [3.12, floor + 0.62, -2.0], turn: -0.1, foot: [0.2, -0.4, 0], bow: '#a8683c', look: -0.12 });
    this.drum = new Sheep({ at: [X, Y + 0.8, Z - 0.95], foot: [0.24, -0.52, 0.42], bow: '#5ab8ff', shades: true });
    stage.add(this.piano.group, this.guitar.group, this.bass.group); kit.add(this.drum.group); mesh(kit, new THREE.CylinderGeometry(0.34, 0.3, 0.72, 20), hoof, [X, Y + 0.36, Z - 0.95]);
    // 緑色のエレキギターと、薄い茶色のエレキベース。棹は右上へ。ベースは棹が長く、弦は4本で糸巻きが大きい
    const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d), neck = std('#e3b878', 0.45), steel = std('#e9efec', 0.25);
    const electric = (sheep, { at, tilt, color, glow, size = 1, long, strings, peg }) => {
      const g = sheep.node(sheep.body), paint = std(color, 0.22, { emissive: glow, emissiveIntensity: 0.35 }), shape = new THREE.Shape(), end = 0.075 + long; guitarBody(shape); g.position.set(...at); g.rotation.z = tilt;
      mesh(g, new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 3, curveSegments: 14 }), paint, [0, 0, 0]).scale.set(size, size, 1); mesh(g, cube(long, 0.075, 0.045), neck, [0.075 + long / 2, 0, 0.115]); mesh(g, cube(0.2 * size, 0.13, 0.04), paint, [end + 0.085 * size, 0.015, 0.1]);
      for (const x of [0, -0.14]) mesh(g, cube(0.055, 0.17, 0.03), dark, [x, 0, 0.11]); mesh(g, cube(0.05, 0.17, 0.035), steel, [-0.28, 0, 0.115]); for (const [x, y] of [[-0.24, -0.2], [-0.35, -0.17]]) { const k = mesh(g, ball, steel, [x, y, 0.11]); k.scale.setScalar(0.028); }
      for (let i = 0; i < strings; i++) mesh(g, cube(long + 0.41, 0.006, 0.006), steel, [(long - 0.15) / 2, 0.044 * (i / (strings - 1) - 0.5), 0.142]); for (let i = 0; i < 4; i++) mesh(g, ball, steel, [end + 0.025 + i * peg * 2.5, 0.09, 0.1]).scale.setScalar(peg); return g;
    };
    this.axe = electric(this.guitar, { at: [-0.06, 0.32, 0.5], tilt: 0.34, color: '#0fa63f', glow: '#0a8a32', long: 0.95, strings: 3, peg: 0.018 }); this.bassAxe = electric(this.bass, { at: [-0.1, 0.3, 0.5], tilt: BASS_TILT, color: '#c07c4c', glow: '#74401e', size: 1.12, long: 1.24, strings: 4, peg: 0.026 });
    // コーラス。譜面台の後ろに並び、1匹に1本ずつスタンドマイクを置く。片手はスタンドに添える
    const pole = (a, b, r, mat) => { const d = b.clone().sub(a), m = mesh(chorus, new THREE.CylinderGeometry(r, r, d.length(), 12), mat, a.clone().lerp(b, 0.5).toArray()); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m; };
    this.chorus = ['#ff8fb8', '#ffa53a', '#b48cff'].map((bow, i) => {
      const c = new Sheep({ at: [CHORUS.x + (i - 1) * CHORUS.gap, Y + 0.62, -7.35], turn: 0.12, foot: [0.2, -0.4, 0], bow, sings: true }); chorus.add(c.group);
      const x = CHORUS.x + (i - 1) * CHORUS.gap - 0.47, z = -6.62, top = V(x, Y + 1.5, z), head = V(x + 0.47, Y + 1.66, -6.48), back = head.clone().lerp(top, 0.36);
      mesh(chorus, new THREE.CylinderGeometry(0.19, 0.21, 0.04, 24), dark, [x, Y + 0.02, z]); pole(V(x, Y, z), top, 0.02, steel); pole(top.clone().lerp(head, -0.25), back, 0.016, steel); mesh(chorus, ball, dark, top.toArray()).scale.setScalar(0.04);
      pole(back, head, 0.034, dark); mesh(chorus, ball, steel, head.toArray()).scale.setScalar(0.068); c.grip = c.local(x, Y + 1.3, z + 0.02); return c;
    });
    // コンガ。3本の後ろに立ち、両手で皮をたたく
    this.conga = new Sheep({ at: [CONGA, Y + 0.66, -7.32], foot: [0.2, -0.42, 0], bow: '#e0312f', look: 0.08 }); conga.add(this.conga.group); this.skins = [[5.5, -6.45], [6.1, -6.35], [6.65, -6.75]].map(([x, z]) => this.conga.local(x, Y + 1.36, z));
    // ばち
    const wood = std('#f0cf98', 0.5); this.sticks = [0, 1].map(() => { const m = new THREE.Mesh(rod, wood); m.scale.set(0.03, 1, 0.03); this.drum.body.add(m); this.drum.movers.push(m); return m; });
    this.hits = { cymbal: this.drum.local(X - 0.95, Y + 1.72, Z - 0.05), tomL: this.drum.local(X - 0.3, Y + 1.38, Z), tomR: this.drum.local(X + 0.25, Y + 1.39, Z), crash: this.drum.local(X + 0.9, Y + 1.79, Z - 0.05) };
    this.movers = [this.piano, this.guitar, this.bass, this.drum, this.conga, ...this.chorus].flatMap((s) => s.movers);
  }

  /** S: 「スタート」からの時間 / set: 画面に合わせた配置 / hush: 演奏をやめる度合い 0〜1 / O: 締めくくりが始まってからの時間 */
  update(beat, now, calm, S, set, tm, shape = 0, solo = 0, hush = 0, O = -1) {
    tint(shape); for (const s of [this.piano, this.guitar, this.bass, this.drum, this.conga, ...this.chorus]) s.morph(shape);
    const begun = playing(S, tm, calm), first = playing(S, tm, calm, 'drum'), all = [['piano', this.piano, 0], ['guitar', this.guitar, 0], ['bass', this.bass, 0], ['drum', this.drum, this.drum.group.parent.position.x], ['conga', this.conga, this.conga.group.parent.position.x], ...this.chorus.map((c, i) => ['chorus' + i, c, c.group.parent.position.x])];
    // 構えるのは、音楽の始まる直前
    for (const [who, s] of all) { s.play = calm ? 1 : smooth(S, tm.start.music - 420, tm.start.music) * (O >= 0 ? 1 - smooth(O, 0, 700) : 1); s.ready = who === 'guitar' || who === 'bass' ? 1 : s.play; }
    this.perform(begun > 0 ? lerp(Math.floor(beat) + 0.5, beat, begun) : 0.5, now, calm, begun * (1 - hush), solo * begun, first > 0 ? beat : 0.5, first * (1 - hush), fillAt(calm ? 1e9 : S - tm.start.music));
    for (const s of this.sticks) s.visible = O < 0;      // ばちは置いていく
    for (const [who, s, dx] of all) { const carry = who === 'guitar' || who === 'bass'; if (O >= 0) s.close(closingAt(who, O, set), dx, carry && (s === this.guitar ? { axe: this.axe, tilt: 0.85, at: [-0.06, 0.32], grip: 0.6 } : { axe: this.bassAxe, tilt: 1, at: [-0.1, 0.3], grip: 0.74 })); else { s.group.visible = true; s.walk(walkAt(who, S, set, tm, calm), dx, carry); } }
  }
  perform(beat, now, calm, begun, solo, drumBeat, first, fill) {
    const { piano, guitar, bass, drum } = this, on = calm ? 0 : begun; if (calm) beat = 0.5;
    // ピアノ: 両手が交互に鍵盤をたたき、少しずつ場所を移る
    piano.groove(beat, now, on, 0); [0, 1].forEach((i) => { const b = beat + i * 0.5, n = Math.floor(b), slide = ((n * (i ? 5 : 3)) % 4) * 0.07; piano.reach(piano.arms[i], piano.local(-0.08, this.keys + 0.16 * lift(b), i ? -2.98 + slide : -2.5 + slide)); });
    // ギター: 右手でかき鳴らし、左手は2拍ごとに押さえる場所を変える
    guitar.groove(beat, now, on, 1.2); const down = Math.cos(Math.PI * beat * 2), pos = [0.55, 0.72, 0.62, 0.86][((Math.floor(beat / 4) % 4) + 4) % 4], q = calm ? 0 : solo, lead = soloAt(beat), tilt = 0.34 + 0.5 * q * lead.arch, held = lerp(pos, lead.fret, q);
    // ソロの間は、棹を立てて体を反らし、左手が棹の上を動き回る。音を伸ばすところでは顔を上げて弦を揺らす
    this.axe.rotation.z = tilt; guitar.body.rotation.x = -0.36 * q * lead.arch; guitar.body.rotation.y = q * (0.16 + 0.22 * Math.sin((Math.PI * beat) / 4)); guitar.body.rotation.z += q * (0.1 * lead.arch + 0.07 * Math.sin((Math.PI * beat) / 4)); guitar.body.position.y += 0.05 * q * lift(beat); guitar.head.rotation.x = lerp(guitar.head.rotation.x, 0.22 * lift(beat) - 0.5 * lead.bend, q); guitar.head.rotation.y = lerp(guitar.head.rotation.y, 0.45 * (1 - lead.bend), q);
    guitar.reach(guitar.arms[0], V(-0.1, 0.33 + lerp(0.13 * down * on, 0.055 * lead.pick, q), 0.72)); guitar.reach(guitar.arms[1], V(-0.06 + held * Math.cos(tilt) - 0.05 * q * lead.bend * Math.sin(tilt), 0.3 + held * Math.sin(tilt) + 0.05 * q * lead.bend, 0.68));
    this.bassAxe.rotation.z = BASS_TILT;
    // ベース: 右手は1拍に1回ずつ弦をはじき、左手は2拍ごとに押さえる場所を変える
    bass.groove(beat, now, on, 3.4); const reach = [0.62, 0.8, 0.7, 0.94][((Math.floor(beat / 2) % 4) + 4) % 4];
    bass.reach(bass.arms[0], V(-0.13 + 0.05 * lift(beat) * on, 0.27 + 0.07 * lift(beat) * on, 0.72)); bass.reach(bass.arms[1], V(-0.1 + reach * Math.cos(BASS_TILT), 0.28 + reach * Math.sin(BASS_TILT), 0.68));
    // コーラス: そろって左右に揺れ、2拍ごとに口を開ける。スタンドに添えていないほうの手も一緒に振る
    this.chorus.forEach((c, i) => {
      c.groove(beat, now, on, 0); if (on) c.eyes.scale.y = frac(now / 4300 + i * 0.31) < 0.035 ? 0.12 : 1;
      const w = Math.sin((Math.PI * beat) / 2); c.body.rotation.z = 0.09 * w * on; c.mouth.scale.y = calm ? 0.8 : lerp(0.25, 0.3 + 0.8 * lift(beat / 2 + 0.5), on);
      c.reach(c.arms[0], c.grip.clone().setY(c.grip.y - c.body.position.y).applyAxisAngle(V(0, 0, 1), -c.body.rotation.z)); c.reach(c.arms[1], V(0.56 - 0.1 * w * on, 0.86 + 0.12 * lift(beat / 2) * on, 0.34));
    });
    // コンガ: 両手で交互に半拍ずつたたく。左手は左と中央、右手は中央と右の皮を行き来する
    { const c = this.conga, h = this.skins; c.groove(beat, now, on, 4.6); [0, 1].forEach((i) => { const b = beat + i * 0.5, k = ((Math.floor(b) % 4) + 4) % 4, to = h[i ? (k === 1 ? 1 : 2) : k === 2 ? 1 : 0].clone(), next = h[i ? ((k + 1) % 4 === 1 ? 1 : 2) : (k + 1) % 4 === 2 ? 1 : 0], f = frac(b); to.lerp(next, on * f * f * (3 - 2 * f)); to.lerpVectors(h[i ? 1 : 0], to, on); to.y += 0.24 * lift(b) * on - c.body.position.y; c.reach(c.arms[i], to); }); }
    // ドラム: 片手はシンバルを毎拍、もう片手は太鼓を2拍に1回。16拍ごとの最後の4拍は両手で太鼓を回す
    if (!calm) beat = drumBeat; drum.groove(beat, now, calm ? 0 : first, 2.4); const roll = ((beat % 16) + 16) % 16 >= 12, n = Math.floor(beat * 2), h = this.hits;
    const plan = roll ? [[n % 4 < 2 ? h.tomL : h.cymbal, lift(beat) * 0.22], [n % 4 < 2 ? h.tomR : h.crash, lift(beat + 0.5) * 0.22]] : [[h.cymbal, lift(beat) * 0.24], [h.tomR, lift((beat + 1) / 2) * 0.42]];
    // 出だしの1秒は、体ごと大きく叩く
    drum.body.rotation.x = fill.power * (0.2 * fill.hit - 0.16); drum.body.position.y += 0.09 * fill.power * (1 - fill.hit); drum.head.rotation.x += fill.power * (0.34 * fill.hit - 0.2);
    plan.forEach(([to, up], i) => { const tip = to.clone(); tip.y += calm ? 0.2 : up; if (fill.power) { const a = fill.arms[i], b = h[a.from].clone().lerp(h[a.to], a.k); b.y += a.up; tip.lerp(b, fill.power); } const arm = drum.arms[i], back = arm.from.clone().sub(tip).normalize().multiplyScalar(0.36), hand = tip.clone().add(back); hand.y -= up * 0.25; drum.reach(arm, hand); const st = this.sticks[i]; tmp.copy(hand).sub(tip); st.position.copy(arm.end.position); st.scale.y = tmp.length() + 0.02; st.quaternion.setFromUnitVectors(UP, tmp.normalize()); });
  }
}
