// ロボット2体とロケットの立体。関節の位置（robot.js）に合わせて部品を並べる。
import * as THREE from 'three';
import { DECK, PASS, RISER, WALK } from './set.js';
import { DOG, dogAt } from './dog.js';
import { ARM, robotAt } from './robot.js';
import { ROCKET, girth, rocketAt } from './rocket.js';

const std = (color, roughness, metalness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }), shell = std('#f1f5f3', 0.24, 0.35, { emissive: '#b8d8c8', emissiveIntensity: 0.12 }), joint = std('#23282c', 0.4, 0.7), light = std('#7dffd8', 0.3, 0, { emissive: '#3dffc4', emissiveIntensity: 1.6 }), chest = std('#04701f', 0.5, 0, { emissive: '#009a1e', emissiveIntensity: 0.7 }), visor = std('#050a0c', 0.08, 0.4), ball = new THREE.SphereGeometry(1, 20, 14);
const put = (to, geo, mat, x = 0, y = 0, z = 0, s = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(...s); to.add(m); return m; };
/** 胴。原点は腰で、顔の向きは -x */
export function buildTorso(T) { put(T, new THREE.CapsuleGeometry(0.15, 0.2, 6, 18), shell, 0, 0.42, 0, [0.88, 1, 1.42]); put(T, new THREE.CapsuleGeometry(0.095, 0.16, 5, 14), joint, 0, 0.17, 0, [1, 1, 1.25]); put(T, new THREE.CapsuleGeometry(0.11, 0.05, 5, 14), shell, 0, 0.0, 0, [1, 0.85, 1.5]); put(T, ball, chest, -0.128, 0.47, 0, [0.022, 0.05, 0.05]); put(T, new THREE.CylinderGeometry(0.05, 0.05, 0.14, 12), joint, 0, 0.66, 0); }
/** 頭。原点は頭の中心 */
export function buildHead(H) { put(H, ball, shell, 0, 0.02, 0, [0.15, 0.175, 0.145]); put(H, ball, visor, -0.05, 0.025, 0, [0.115, 0.1, 0.122]); for (const s of [-1, 1]) { put(H, ball, light, -0.157, 0.035, s * 0.045, [0.012, 0.024, 0.02]); put(H, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), joint, 0.01, 0.02, s * 0.145).rotation.x = Math.PI / 2; } }

export class Robot {
  constructor() {
    const G = this.group = new THREE.Group(); G.visible = false; G.scale.setScalar(PASS.SIZE); this.movers = [G]; this.a = new THREE.Vector3(0, 1, 0); this.d = new THREE.Vector3();
    const node = () => { const g = new THREE.Group(); G.add(g); this.movers.push(g); return g; };
    buildTorso(this.torso = node()); buildHead(this.head = node());
    /** 2点をつなぐ部品。根元側に関節の玉を付ける */
    const bone = (r, len) => { const g = node(); put(g, new THREE.CapsuleGeometry(r, len - r * 1.7, 5, 14), shell, 0, len / 2, 0); put(g, ball, joint, 0, 0, 0, [r * 1.12, r * 1.12, r * 1.12]); return g; };
    this.sides = [-1, 1].map((s) => {
      const thigh = bone(0.088, 0.47), shin = bone(0.07, 0.47), upper = bone(0.06, ARM), fore = bone(0.05, ARM), foot = node(), hand = node();
      put(foot, new THREE.CapsuleGeometry(0.05, 0.13, 4, 12), joint, -0.05, 0.03, 0).rotation.z = Math.PI / 2; put(hand, ball, joint, 0, 0.03, 0, [0.05, 0.065, 0.045]);
      return { leg: s * 0.11, arm: s * 0.25, thigh, shin, upper, fore, foot, hand };
    });
  }
  update(run, set) {
    const p = robotAt(run, set); this.group.visible = !!p; if (!p) return; this.group.position.set(...p.pos); this.group.rotation.y = p.yaw;
    const a = this.a, d = this.d, link = (g, from, to) => { g.position.set(...from); g.quaternion.setFromUnitVectors(a, d.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize()); };
    this.torso.position.set(...p.hip, 0); this.torso.rotation.z = -p.spine; this.head.position.set(...p.head, 0); this.head.rotation.z = -p.tilt;
    this.sides.forEach((s, i) => {
      const q = p.sides[i]; link(s.thigh, [...p.hip, s.leg], q.knee); link(s.shin, q.knee, q.foot); link(s.upper, [...p.neck, s.arm], q.elbow); link(s.fore, q.elbow, q.hand);
      // 足の裏は、すねに対して直角。床に着いている間は床と平らにする
      const shin = -Math.atan2(q.foot[0] - q.knee[0], q.foot[1] - q.knee[1]), flat = p.flip ? Math.min(1, Math.max(0, q.foot[1] / 0.25)) : 0; s.foot.position.set(...q.foot); s.foot.rotation.z = Math.atan2(Math.sin(shin + Math.PI), Math.cos(shin + Math.PI)) * flat;
      s.hand.position.set(...q.hand); s.hand.rotation.z = -Math.atan2(q.hand[0] - q.elbow[0], q.hand[1] - q.elbow[1]);
    });
  }
}
/** 2体を運ぶロケット。原点は底の中央で、扉は客席側 */
export class Rocket {
  constructor(glow) {
    const G = this.group = new THREE.Group(), { R, BODY, TALL, DOOR, DOOR_H } = ROCKET, a = Math.asin(DOOR / R), two = THREE.DoubleSide; G.visible = false;
    const white = std('#f3f7f4', 0.28, 0.25, { side: two, emissive: '#b8d8c8', emissiveIntensity: 0.1 }), green = std('#0b7a3b', 0.35, 0.2, { side: two, emissive: '#0a5a2c', emissiveIntensity: 0.25 }), inside = new THREE.MeshBasicMaterial({ color: '#0c3a26', side: THREE.BackSide });
    const tube = (r, h, from, len, mat, y, to = G) => put(to, new THREE.CylinderGeometry(r, r, h, 48, 1, true, from, len), mat, 0, y + h / 2, 0), lathe = (y0, y1, mat) => put(G, new THREE.LatheGeometry(Array.from({ length: 25 }, (_, i) => { const y = y0 + ((y1 - y0) * i) / 24; return new THREE.Vector2(Math.max(0.001, girth(y)), y); }), 48), mat);
    tube(R, DOOR_H, a, Math.PI * 2 - a * 2, white, 0); tube(R, BODY - DOOR_H, 0, Math.PI * 2, white, DOOR_H); lathe(BODY, 4.35, white); lathe(4.35, TALL, green);
    tube(R - 0.05, BODY, 0, Math.PI * 2, inside, 0); for (const y of [0.01, BODY - 0.02]) put(G, new THREE.CylinderGeometry(R - 0.03, R - 0.03, 0.02, 40), joint, 0, y, 0);
    for (const [y, r] of [[BODY + 0.02, 0.05], [4.35, 0.03]]) put(G, new THREE.TorusGeometry(girth(y), r, 10, 48), green, 0, y, 0).rotation.x = Math.PI / 2;
    // 扉は左右に分かれ、胴に沿って横へ動く
    this.doors = [-1, 1].map((s) => { const g = new THREE.Group(); G.add(g); tube(R + 0.025, DOOR_H, s < 0 ? -a - 0.02 : 0.006, a + 0.014, white, 0, g); return [g, s * (a + 0.03)]; });
    for (const s of [-1, 1]) put(G, new THREE.BoxGeometry(0.05, DOOR_H, 0.05), light, s * DOOR, DOOR_H / 2, Math.sqrt(R * R - DOOR * DOOR) + 0.03);
    // 丸い窓
    { const y = 3.6, w = new THREE.Group(); w.position.set(0, y, girth(y) + 0.01); w.rotation.x = -Math.atan2(girth(y - 0.1) - girth(y + 0.1), 0.2); G.add(w); put(w, new THREE.CylinderGeometry(0.27, 0.27, 0.06, 32), visor).rotation.x = Math.PI / 2; put(w, new THREE.TorusGeometry(0.29, 0.055, 12, 36), green); }
    // 尾翼と噴射口
    const fin = new THREE.Shape(); fin.moveTo(0, 1.7); fin.quadraticCurveTo(0.5, 1.2, 0.62, 0.02); fin.lineTo(0.3, 0.02); fin.quadraticCurveTo(0.2, 0.35, 0, 0.42); fin.closePath(); const finGeo = new THREE.ExtrudeGeometry(fin, { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); finGeo.translate(R - 0.04, 0, -0.045);
    for (const t of [0.08, 0.92, 1.3, 1.7]) put(G, finGeo, green).rotation.y = t * Math.PI;
    put(G, new THREE.CylinderGeometry(0.6, 0.85, 0.4, 32, 1, true), std('#23282c', 0.4, 0.7, { side: two }), 0, -0.2, 0);
    // 炎と光と煙
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: two }; this.fire = [['#ff9a2e', 0.62, 2.7, 0.6], ['#fff3b0', 0.36, 1.7, 0.9]].map(([color, r, h, o]) => { const geo = new THREE.ConeGeometry(r, h, 28, 1, true); geo.rotateX(Math.PI); geo.translate(0, -h / 2, 0); const m = put(G, geo, new THREE.MeshBasicMaterial({ color, opacity: o, ...add }), 0, -0.25, 0); m.userData.o = o; return m; });
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffc46a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); G.add(this.glow);
    this.smoke = new THREE.Group(); this.smoke.visible = false; this.puffs = Array.from({ length: 18 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#eefaf2', transparent: true, depthWrite: false })); this.smoke.add(s); return [s, i * 2.399, 0.7 + 0.3 * ((i * 7) % 5) / 4]; });
  }
  update(run, set) {
    const p = rocketAt(run, set); this.group.visible = this.smoke.visible = !!p; if (!p) return; const at = [set.up, RISER.y, DECK.z];
    this.group.position.set(at[0], at[1] + p.y, at[2]); this.group.rotation.z = p.sway; this.doors.forEach(([g, w]) => { g.rotation.y = w * p.door; });
    const f = p.flame, wave = 1 + 0.1 * Math.sin(run / 23) + 0.07 * Math.sin(run / 37); this.fire.forEach((m, i) => { m.visible = f > 0.01; m.scale.set(0.7 + 0.3 * f, Math.max(0.01, f * (i ? 2 - wave : wave)), 0.7 + 0.3 * f); m.material.opacity = m.userData.o * f; });
    this.glow.visible = f > 0.01; this.glow.position.y = -0.5; this.glow.scale.setScalar(4.2 * wave); this.glow.material.opacity = 0.75 * f;
    const u = p.dust, e = 1 - (1 - u) ** 2; this.smoke.visible = u > 0 && u < 1; this.puffs.forEach(([s, a, k]) => { const d = 0.9 + 2.5 * e * k; s.position.set(at[0] + Math.cos(a) * d, at[1] + 0.25 + 0.55 * e * k, at[2] + Math.sin(a) * d * 0.7); s.scale.setScalar((1.3 + 2.2 * e) * k); s.material.opacity = 0.95 * Math.min(1, u / 0.12) * (1 - u); });
  }
}

/** 4足歩行ロボット。胴の頭の向きは +x。関節は舞台の座標で受け取る */
export class Dog {
  constructor() {
    const G = this.group = new THREE.Group(); G.visible = false; G.scale.setScalar(WALK.SIZE); this.movers = [G];
    const node = (to = G) => { const g = new THREE.Group(); to.add(g); this.movers.push(g); return g; }, side = (m) => { m.rotation.z = Math.PI / 2; return m; };
    const B = this.body = node(); side(put(B, new THREE.CapsuleGeometry(0.17, 0.78, 6, 18), shell, 0, 0.04, 0, [0.82, 1, 1])); side(put(B, new THREE.CapsuleGeometry(0.13, 0.86, 5, 14), joint, 0, -0.05, 0)); put(B, new THREE.BoxGeometry(0.42, 0.05, 0.2), joint, -0.05, 0.185, 0);
    for (const x of [-0.18, 0, 0.18]) put(B, ball, light, x, 0.05, 0.168, [0.045, 0.018, 0.012]);
    side(put(B, new THREE.CapsuleGeometry(0.075, 0.16, 5, 12), joint, 0.6, 0.12, 0)).rotation.z = -0.9; put(B, new THREE.CylinderGeometry(0.012, 0.018, 0.34, 8), joint, -0.6, 0.24, 0).rotation.z = 0.5; put(B, ball, light, -0.685, 0.395, 0, [0.035, 0.035, 0.035]);
    const H = this.head = node(B); H.position.set(0.7, 0.24, 0); side(put(H, new THREE.CapsuleGeometry(0.13, 0.14, 6, 18), shell, 0.06, 0, 0, [0.92, 1, 1.12])); put(H, ball, visor, 0.17, 0.005, 0, [0.1, 0.095, 0.125]); for (const s of [-1, 1]) { put(H, ball, light, 0.258, 0.02, s * 0.05, [0.014, 0.028, 0.024]); put(H, new THREE.CapsuleGeometry(0.028, 0.09, 4, 10), joint, -0.03, 0.15, s * 0.09).rotation.z = 0.25; }
    const LEN = DOG.bone / WALK.SIZE; this.a = new THREE.Vector3(0, 1, 0); this.d = new THREE.Vector3();
    const bone = (r, len) => { const g = node(); put(g, new THREE.CapsuleGeometry(r, len - r * 1.6, 5, 14), shell, 0, len / 2, 0); put(g, ball, joint, 0, 0, 0, [r * 1.25, r * 1.25, r * 1.25]); return g; };
    this.legs = [0, 1, 2, 3].map(() => { const foot = node(); put(foot, ball, joint, 0, 0.045, 0, [0.065, 0.055, 0.065]); return { thigh: bone(0.072, LEN), shin: bone(0.05, LEN), foot }; });
  }
  update(run, set) {
    const p = dogAt(run, set); this.group.visible = !!p; if (!p) return; const k = WALK.SIZE, a = this.a, d = this.d;
    const link = (g, from, to) => { g.position.set(...from).divideScalar(k); g.quaternion.setFromUnitVectors(a, d.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize()); };
    // 向き、傾きの順に回す。手を振る間は客席を見る
    this.body.position.set(p.x, p.y, p.z).divideScalar(k); this.body.rotation.set(0, p.yaw, p.pitch, 'YZX'); this.head.rotation.set(0, p.look, p.nod + 0.12 * p.wave - 0.6 * p.pitch * (1 - p.wave), 'YZX');
    p.legs.forEach((l, i) => { const g = this.legs[i]; link(g.thigh, l.hip, l.knee); link(g.shin, l.knee, l.foot); g.foot.position.set(...l.foot).divideScalar(k); });
  }
}
