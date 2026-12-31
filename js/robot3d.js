// ヒューマノイドの立体。関節の位置（robot.js）に合わせて部品を並べる。
import * as THREE from 'three';
import { ARM, LANE, SIZE, robotAt } from './robot.js';

export class Robot {
  constructor() {
    const G = this.group = new THREE.Group(); G.visible = false; G.position.z = LANE; G.scale.setScalar(SIZE); this.movers = [G];
    const std = (color, roughness, metalness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }), shell = std('#f1f5f3', 0.24, 0.35, { emissive: '#b8d8c8', emissiveIntensity: 0.12 }), joint = std('#23282c', 0.4, 0.7), light = std('#7dffd8', 0.3, 0, { emissive: '#3dffc4', emissiveIntensity: 1.6 }), visor = std('#050a0c', 0.08, 0.4);
    const node = () => { const g = new THREE.Group(); G.add(g); this.movers.push(g); return g; }, put = (to, geo, mat, x = 0, y = 0, z = 0, s = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(...s); to.add(m); return m; }, ball = new THREE.SphereGeometry(1, 20, 14);
    // 胴。顔の向きは -x
    const T = this.torso = node(); put(T, new THREE.CapsuleGeometry(0.15, 0.2, 6, 18), shell, 0, 0.42, 0, [0.88, 1, 1.42]); put(T, new THREE.CapsuleGeometry(0.095, 0.16, 5, 14), joint, 0, 0.17, 0, [1, 1, 1.25]); put(T, new THREE.CapsuleGeometry(0.11, 0.05, 5, 14), shell, 0, 0.0, 0, [1, 0.85, 1.5]); put(T, ball, light, -0.128, 0.47, 0, [0.022, 0.05, 0.05]); put(T, new THREE.CylinderGeometry(0.05, 0.05, 0.14, 12), joint, 0, 0.66, 0);
    const H = this.head = node(); put(H, ball, shell, 0, 0.02, 0, [0.15, 0.175, 0.145]); put(H, ball, visor, -0.05, 0.025, 0, [0.115, 0.1, 0.122]); for (const s of [-1, 1]) { put(H, ball, light, -0.157, 0.035, s * 0.045, [0.012, 0.024, 0.02]); put(H, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), joint, 0.01, 0.02, s * 0.145).rotation.x = Math.PI / 2; }
    /** 2点をつなぐ部品。根元側に関節の玉を付ける */
    const bone = (r, len) => { const g = node(); put(g, new THREE.CapsuleGeometry(r, len - r * 1.7, 5, 14), shell, 0, len / 2, 0); put(g, ball, joint, 0, 0, 0, [r * 1.12, r * 1.12, r * 1.12]); return g; };
    this.sides = [-1, 1].map((s) => {
      const thigh = bone(0.088, 0.47), shin = bone(0.07, 0.47), upper = bone(0.06, ARM), fore = bone(0.05, ARM), foot = node(), hand = node();
      put(foot, new THREE.CapsuleGeometry(0.05, 0.13, 4, 12), joint, -0.05, 0.03, 0).rotation.z = Math.PI / 2; put(hand, ball, joint, 0, 0.03, 0, [0.05, 0.065, 0.045]);
      return { leg: s * 0.11, arm: s * 0.25, thigh, shin, upper, fore, foot, hand };
    });
  }
  update(run, set) {
    const p = robotAt(run, set); this.group.visible = !!p; if (!p) return; this.group.position.x = p.x0;
    const link = (g, a, b, z) => { g.position.set(a[0], a[1], z); g.rotation.z = -Math.atan2(b[0] - a[0], b[1] - a[1]); };
    this.torso.position.set(...p.hip, 0); this.torso.rotation.z = -p.spine; this.head.position.set(...p.head, 0); this.head.rotation.z = -p.tilt;
    for (const s of this.sides) {
      link(s.thigh, p.hip, p.knee, s.leg); link(s.shin, p.knee, p.foot, s.leg); link(s.upper, p.neck, p.elbow, s.arm); link(s.fore, p.elbow, p.hand, s.arm);
      // 足の裏は、すねに対して直角。床に着いている間は床と平らにする
      const shin = this.sides[0].shin.rotation.z, flat = Math.min(1, Math.max(0, p.foot[1] / 0.25)); s.foot.position.set(...p.foot, s.leg); s.foot.rotation.z = Math.atan2(Math.sin(shin + Math.PI), Math.cos(shin + Math.PI)) * flat;
      s.hand.position.set(...p.hand, s.arm); s.hand.rotation.z = s.fore.rotation.z;
    }
  }
}
