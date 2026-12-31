// ヒューマノイドの立体。関節の位置（robot.js）に合わせて部品を並べる。
import * as THREE from 'three';
import { LIFT, PASS, RISER, WALK } from './set.js';
import { DOG, dogAt } from './dog.js';
import { ARM, robotAt } from './robot.js';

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
/** 2体がせり上がる奥の段の床。暗い穴と、光る枠 */
export class Lift {
  constructor() {
    const G = this.group = new THREE.Group(); G.visible = false; this.glow = new THREE.MeshStandardMaterial({ color: '#eafff2', emissive: '#c8ffd8', emissiveIntensity: 2.2, transparent: true }); this.dark = new THREE.MeshBasicMaterial({ color: '#010503', transparent: true });
    this.pads = [[0.68, 0.68], [0.5, 1.14]].map(([w, l]) => { const p = new THREE.Group(); G.add(p); put(p, new THREE.BoxGeometry(w * 2, 0.012, l * 2), this.dark); for (const s of [-1, 1]) { put(p, new THREE.BoxGeometry(w * 2 + 0.08, 0.03, 0.05), this.glow, 0, 0.01, s * l); put(p, new THREE.BoxGeometry(0.05, 0.03, l * 2), this.glow, s * w, 0.01, 0); } return p; });
  }
  update(run, set) {
    const on = run >= 0 ? Math.min(1, run / 200) * Math.min(1, Math.max(0, (LIFT.ms + 900 - run) / 700)) : 0; this.group.visible = on > 0; if (!on) return;
    [set.up.bot, set.up.dog].forEach((x, i) => this.pads[i].position.set(x, RISER.y + 0.012, LIFT.z)); this.glow.opacity = on; this.dark.opacity = Math.min(1, run / 200) * Math.min(1, Math.max(0, (LIFT.ms - run) / 350));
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
