// 羊の楽団。ピアノ、ギター、ベース、ドラム、コンガ、コーラス3匹が、曲の拍（beat）に合わせて演奏する。
import * as THREE from 'three';
import { CHORUS, CONGA, guitarBody } from './set.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), tmp = V(0, 0, 0), std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
const ball = new THREE.SphereGeometry(1, 14, 10), rod = new THREE.CylinderGeometry(1, 0.8, 1, 10); rod.translate(0, -0.5, 0);
const wool = std('#fffdf4', 0.95, { emissive: '#cfe0cf', emissiveIntensity: 0.16 }), face = std('#f0c9a4', 0.75, { emissive: '#8a5a3a', emissiveIntensity: 0.4 }), pink = std('#f09a9a', 0.8), dark = std('#1b1512', 0.35), hoof = std('#3b2a22', 0.6), horn = std('#c79a4e', 0.6);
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
    this.at = V(...at); this.turn = turn; this.k = scale; this.look = look; this.movers = [];
    const B = this.body = this.node(this.group), H = this.head = this.node(B); H.position.set(0, 1.06, 0.14);
    const put = (parent, geo, mat, p, s, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); parent.add(m); return m; };
    const coat = fleece(38, 0.36, 0.42, 0.31, 0.16); coat.position.y = 0.42; B.add(coat);
    put(H, ball, face, [0, 0, 0.06], [0.23, 0.27, 0.25]); put(H, ball, face, [0, -0.1, 0.2], [0.155, 0.13, 0.15]);
    const cap = fleece(26, 0.23, 0.2, 0.22, 0.1, (x, y, z) => y > -0.25 && !(z > 0.45 && y < 0.55)); cap.position.set(0, 0.12, -0.03); H.add(cap);
    for (const s of [-1, 1]) {
      put(H, ball, face, [s * 0.33, 0.02, 0], [0.16, 0.07, 0.09], [0, 0, -s * 0.45]); put(H, ball, pink, [s * 0.34, 0.012, 0.045], [0.11, 0.04, 0.055], [0, 0, -s * 0.45]);
      put(H, new THREE.TorusGeometry(0.1, 0.045, 8, 20, 4.6), horn, [s * 0.27, 0.13, 0.02], [1, 1, 1], [0, s * 1.15, s > 0 ? 0.4 : 0.9]);
      put(H, ball, pink, [s * 0.15, -0.06, 0.235], [0.045, 0.03, 0.03]); put(H, ball, dark, [s * 0.04, -0.075, 0.345], [0.016, 0.022, 0.012]);
    }
    if (sings) { this.mouth = this.node(H); this.mouth.position.set(0, -0.155, 0.325); put(this.mouth, ball, std('#7a1f24', 0.6), [0, 0, 0], [0.065, 0.062, 0.03]); put(this.mouth, ball, pink, [0, -0.025, 0.012], [0.04, 0.028, 0.022]); }
    this.eyes = this.node(H); this.eyes.position.set(0, 0.055, 0.285);
    for (const s of [-1, 1]) if (shades) put(this.eyes, ball, dark, [s * 0.1, 0, 0.015], [0.095, 0.07, 0.03]); else { put(this.eyes, ball, dark, [s * 0.095, 0, 0], [0.036, 0.05, 0.024]); put(this.eyes, ball, std('#ffffff', 0.3, { emissive: '#ffffff', emissiveIntensity: 0.6 }), [s * 0.085, 0.018, 0.02], [0.012, 0.014, 0.008]); }
    if (shades) put(this.eyes, new THREE.BoxGeometry(1, 1, 1), dark, [0, 0.025, 0.01], [0.42, 0.018, 0.03]);
    const tie = std(bow, 0.5, { emissive: bow, emissiveIntensity: 0.2 }); for (const s of [-1, 1]) put(B, ball, tie, [s * 0.1, 0.78, 0.42], [0.1, 0.065, 0.04], [0, 0, s * 0.35]); put(B, ball, tie, [0, 0.78, 0.44], [0.036, 0.04, 0.036]);
    this.arms = [-1, 1].map((s) => ({ from: V(s * 0.36, 0.7, 0.14), ...this.limb(B, 0.075) }));
    for (const s of [-1, 1]) { const l = this.limb(this.group, 0.09, false); this.reach({ from: V(s * 0.17, 0.12, foot[2] ? 0.2 : 0), ...l }, V(s * foot[0], foot[1], foot[2])); }
  }
  node(parent) { const g = new THREE.Group(); parent.add(g); this.movers.push(g); return g; }
  limb(parent, r, move = true) { const bar = new THREE.Mesh(rod, face), end = new THREE.Mesh(ball, hoof); bar.scale.set(r, 1, r); end.scale.setScalar(r * 1.15); parent.add(bar, end); if (move) this.movers.push(bar, end); return { bar, end }; }
  reach({ from, bar, end }, to) { tmp.copy(from).sub(to); bar.position.copy(from); bar.scale.y = tmp.length(); bar.quaternion.setFromUnitVectors(UP, tmp.normalize()); end.position.copy(to); }
  /** 舞台の座標 → この羊の座標 */
  local(x, y, z) { return V(x, y, z).sub(this.at).applyAxisAngle(UP, -this.turn).divideScalar(this.k); }
  /** 体と頭を拍に合わせて揺らし、ときどきまばたきする */
  groove(beat, now, amount, phase = 0) {
    const w = Math.sin((Math.PI * beat) / 2 + phase), hop = lift(beat); this.body.position.y = 0.03 * hop * amount; this.body.rotation.z = 0.05 * w * amount;
    this.head.rotation.set(0.05 + 0.12 * (1 - hop) * amount, this.look + 0.12 * Math.sin(beat * 0.2 + phase) * amount, 0.1 * w * amount); const t = frac(now / 4300 + phase); this.eyes.scale.y = amount && t < 0.035 ? 0.12 : 1;
  }
}

export class SheepBand {
  /** stage: ピアノ、ギター、ベースを置くグループ / kit: ドラム一式のグループ / chorus: コーラスの譜面台のグループ / conga: コンガのグループ / drum: ドラムの基準点 */
  constructor(stage, kit, chorus, conga, { floor, drum: [X, Y, Z] }) {
    const mesh = (parent, geo, mat, p, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); parent.add(m); return m; };
    this.piano = new Sheep({ at: [-0.98, floor + 0.7, -2.68], turn: Math.PI / 2 - 0.25, look: -0.75, foot: [0.17, -0.42, 0.5], bow: '#ffcf4a' });
    this.guitar = new Sheep({ at: [-3.0, floor + 0.62, -2.15], turn: 0.1, foot: [0.2, -0.4, 0], bow: '#1fae4b', look: 0.1 }); this.keys = floor + 1.02;
    this.bass = new Sheep({ at: [3.12, floor + 0.62, -2.0], turn: -0.1, foot: [0.2, -0.4, 0], bow: '#0b6b33', look: -0.12 });
    this.drum = new Sheep({ at: [X, Y + 0.8, Z - 0.95], foot: [0.24, -0.52, 0.42], bow: '#5ab8ff', shades: true });
    stage.add(this.piano.group, this.guitar.group, this.bass.group); kit.add(this.drum.group); mesh(kit, new THREE.CylinderGeometry(0.34, 0.3, 0.72, 20), hoof, [X, Y + 0.36, Z - 0.95]);
    // 緑色のエレキギターと、濃い緑のエレキベース。棹は右上へ。ベースは棹が長く、弦は4本で糸巻きが大きい
    const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d), neck = std('#e3b878', 0.45), steel = std('#e9efec', 0.25);
    const electric = (sheep, { at, tilt, color, glow, size = 1, long, strings, peg }) => {
      const g = sheep.node(sheep.body), paint = std(color, 0.22, { emissive: glow, emissiveIntensity: 0.35 }), shape = new THREE.Shape(), end = 0.075 + long; guitarBody(shape); g.position.set(...at); g.rotation.z = tilt;
      mesh(g, new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 3, curveSegments: 14 }), paint, [0, 0, 0]).scale.set(size, size, 1); mesh(g, cube(long, 0.075, 0.045), neck, [0.075 + long / 2, 0, 0.115]); mesh(g, cube(0.2 * size, 0.13, 0.04), paint, [end + 0.085 * size, 0.015, 0.1]);
      for (const x of [0, -0.14]) mesh(g, cube(0.055, 0.17, 0.03), dark, [x, 0, 0.11]); mesh(g, cube(0.05, 0.17, 0.035), steel, [-0.28, 0, 0.115]); for (const [x, y] of [[-0.24, -0.2], [-0.35, -0.17]]) { const k = mesh(g, ball, steel, [x, y, 0.11]); k.scale.setScalar(0.028); }
      for (let i = 0; i < strings; i++) mesh(g, cube(long + 0.41, 0.006, 0.006), steel, [(long - 0.15) / 2, 0.044 * (i / (strings - 1) - 0.5), 0.142]); for (let i = 0; i < 4; i++) mesh(g, ball, steel, [end + 0.025 + i * peg * 2.5, 0.09, 0.1]).scale.setScalar(peg);
    };
    electric(this.guitar, { at: [-0.06, 0.32, 0.5], tilt: 0.34, color: '#0fa63f', glow: '#0a8a32', long: 0.95, strings: 3, peg: 0.018 }); electric(this.bass, { at: [-0.1, 0.3, 0.5], tilt: BASS_TILT, color: '#07522a', glow: '#04391b', size: 1.12, long: 1.24, strings: 4, peg: 0.026 });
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

  update(beat, now, calm) {
    const { piano, guitar, bass, drum } = this, on = calm ? 0 : 1; if (calm) beat = 0.5;
    // ピアノ: 両手が交互に鍵盤をたたき、少しずつ場所を移る
    piano.groove(beat, now, on, 0); [0, 1].forEach((i) => { const b = beat + i * 0.5, n = Math.floor(b), slide = ((n * (i ? 5 : 3)) % 4) * 0.07; piano.reach(piano.arms[i], piano.local(-0.08, this.keys + 0.16 * lift(b), i ? -2.98 + slide : -2.5 + slide)); });
    // ギター: 右手でかき鳴らし、左手は2拍ごとに押さえる場所を変える
    guitar.groove(beat, now, on, 1.2); const down = Math.cos(Math.PI * beat * 2), pos = [0.55, 0.72, 0.62, 0.86][((Math.floor(beat / 4) % 4) + 4) % 4], c = Math.cos(0.34), s = Math.sin(0.34);
    guitar.reach(guitar.arms[0], V(-0.1, 0.33 + 0.13 * down * on, 0.72)); guitar.reach(guitar.arms[1], V(-0.06 + pos * c, 0.3 + pos * s, 0.68));
    // ベース: 右手は1拍に1回ずつ弦をはじき、左手は2拍ごとに押さえる場所を変える
    bass.groove(beat, now, on, 3.4); const reach = [0.62, 0.8, 0.7, 0.94][((Math.floor(beat / 2) % 4) + 4) % 4];
    bass.reach(bass.arms[0], V(-0.13 + 0.05 * lift(beat) * on, 0.27 + 0.07 * lift(beat) * on, 0.72)); bass.reach(bass.arms[1], V(-0.1 + reach * Math.cos(BASS_TILT), 0.28 + reach * Math.sin(BASS_TILT), 0.68));
    // コーラス: そろって左右に揺れ、2拍ごとに口を開ける。スタンドに添えていないほうの手も一緒に振る
    this.chorus.forEach((c, i) => {
      c.groove(beat, now, on, 0); if (on) c.eyes.scale.y = frac(now / 4300 + i * 0.31) < 0.035 ? 0.12 : 1;
      const w = Math.sin((Math.PI * beat) / 2); c.body.rotation.z = 0.09 * w * on; c.mouth.scale.y = on ? 0.3 + 0.8 * lift(beat / 2 + 0.5) : 0.8;
      c.reach(c.arms[0], c.grip.clone().setY(c.grip.y - c.body.position.y).applyAxisAngle(V(0, 0, 1), -c.body.rotation.z)); c.reach(c.arms[1], V(0.56 - 0.1 * w * on, 0.86 + 0.12 * lift(beat / 2) * on, 0.34));
    });
    // コンガ: 両手で交互に半拍ずつたたく。左手は左と中央、右手は中央と右の皮を行き来する
    { const c = this.conga, h = this.skins; c.groove(beat, now, on, 4.6); [0, 1].forEach((i) => { const b = beat + i * 0.5, k = ((Math.floor(b) % 4) + 4) % 4, to = h[i ? (k === 1 ? 1 : 2) : k === 2 ? 1 : 0].clone(), next = h[i ? ((k + 1) % 4 === 1 ? 1 : 2) : (k + 1) % 4 === 2 ? 1 : 0], f = frac(b); to.lerp(next, on * f * f * (3 - 2 * f)); to.y += 0.24 * lift(b) * on - c.body.position.y; c.reach(c.arms[i], to); }); }
    // ドラム: 片手はシンバルを毎拍、もう片手は太鼓を2拍に1回。16拍ごとの最後の4拍は両手で太鼓を回す
    drum.groove(beat, now, on, 2.4); const roll = ((beat % 16) + 16) % 16 >= 12, n = Math.floor(beat * 2), h = this.hits;
    const plan = roll ? [[n % 4 < 2 ? h.tomL : h.cymbal, lift(beat) * 0.22], [n % 4 < 2 ? h.tomR : h.crash, lift(beat + 0.5) * 0.22]] : [[h.cymbal, lift(beat) * 0.24], [h.tomR, lift((beat + 1) / 2) * 0.42]];
    plan.forEach(([to, up], i) => { const tip = to.clone(); tip.y += calm ? 0.2 : up; const arm = drum.arms[i], back = arm.from.clone().sub(tip).normalize().multiplyScalar(0.36), hand = tip.clone().add(back); hand.y -= up * 0.25; drum.reach(arm, hand); const st = this.sticks[i]; tmp.copy(hand).sub(tip); st.position.copy(hand); st.scale.y = tmp.length() + 0.02; st.quaternion.setFromUnitVectors(UP, tmp.normalize()); });
  }
}
