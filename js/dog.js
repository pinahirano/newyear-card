// 4足歩行ロボットの動き。ロケットから降りて前へ歩き、左へ歩きながら1回手を振り、左の階段を駆け下りて、手前の床を右の袖まで走る。
// 関節の位置を舞台の座標で計算し、3D と簡易表示の両方で使う。
import { DECK, RISER, STAIRS, WALK, clamp, lerp, smooth, smoother } from './set.js';
import { arc, footfalls, place, slope, trail } from './gait.js';
import { joint } from './robot.js';

const K = WALK.SIZE, TAU = Math.PI * 2;
/** 足の付け根の高さと前後・左右の位置、足の骨1本の長さ（舞台の大きさ） */
export const DOG = { hip: 0.72 * K, half: 0.46 * K, side: 0.22 * K, bone: 0.42 * K };
const FOLD = 0.435 * K, WAVE = 2000, RUN = 5.2, DASH = 3.7, RISE = 550, SUNK = 2;
// 足ごとの順番。at は歩くとき、run は走るとき（対角の足をそろえる）。side: 1 は体の右。左へ歩く間、客席側になるのは左の前足
const LEGS = [{ front: false, side: 1, at: 0, run: 0 }, { front: true, side: 1, at: 0.27, run: 0.5 }, { front: false, side: -1, at: 0.5, run: 0.5 }, { front: true, side: -1, at: 0.77, run: 0 }];
/** 走っている度合い。階段の上から走り始める */
const dash = (z) => smooth(z, RISER.z + 0.1, RISER.z + 1.1);
/** 体から見た位置（前 f、右 r）→ 舞台の x, z */
const out = (b, f, r) => [b.x + b.fx * f - b.fz * r, b.z + b.fz * f + b.fx * r];

/** 動きの予定表。start: 歩き出す時刻 / meet: ヒューマノイドが中央で宙返りする時刻。その真下を走り抜けるように、奥の段を歩く速さを合わせる */
export function dogPlan(set, start, meet) {
  const x0 = set.up, X = set.lane, r = 0.95, q = 0.8, zb = DECK.front, zf = WALK.LANE, raw = [[x0, DECK.z], ...arc(x0 - r, zb - r, r, 0, 0.5), ...arc(-X + r, zb + r, r, 1.5, 1), ...arc(-X + q, zf - q, q, 1, 0.5), [set.half + 0.6, zf]];
  const make = (k) => trail(raw, (x, z) => (z > STAIRS.front + 0.1 ? RUN : z > RISER.z + 0.3 ? DASH : 1.65 * k), { soft: 16 }), cross = (tr) => start + tr.when(([x, z]) => z > STAIRS.front && x >= 0);
  let lo = 0.6, hi = 1.8; for (let i = 0; i < 14; i++) { const k = (lo + hi) / 2; if (cross(make(k)) > meet) lo = k; else hi = k; }
  const tr = make((lo + hi) / 2);
  const steps = footfalls(tr, { cycle: (z) => lerp(1.21, 2.17, dash(z)), lags: LEGS.map((l) => (z) => lerp(l.at, l.run === 0 && l.at > 0.5 ? 1 : l.run, dash(z))), duty: (z) => lerp(0.58, 0.4, dash(z)) });
  const a = tr.when(([x, z]) => z > zb - 0.02 && x < x0 - r - 0.1), b = tr.when(([x, z]) => z > zb + 0.6 && x < -1);
  return { tr, steps, start, ms: start + tr.ms, wave: start + Math.min((a + b) / 2, a + 950), down: start + tr.when(([x, z]) => x < -1 && z > -2.6), cross: cross(tr), /** 体がロケットから離れる */ clear: start + tr.when(([x]) => x < x0 - 1.7) };
}

/** 登場してからの姿。いないときは null。ヒューマノイドが降りたあと、ロケットの中の床から上がってくる */
export function dogAt(run, set) {
  const { tr, steps, ms, start, wave: mid } = set.dog, t = run - start; if (!(t >= -RISE) || run > ms) return null;
  const sunk = t < 0 ? SUNK * (1 - smoother(1 + t / RISE)) : 0, d = t > 0 ? tr.dist(t) : 0, b = tr.at(d, 0.4), p = steps.phase(d), fast = dash(b.z) * smooth(d, 1, 2), turn = p * TAU;
  // 左へ歩く間に1回、歩き続けながら客席側の前足を上げて振る。肘は、腕を伸ばし切ったところで歩くときと逆へ曲げる
  const u0 = run - mid + WAVE / 2, wave = smoother(u0, 0, 480) * (1 - smoother(u0, WAVE - 480, WAVE));
  const [, zf] = out(b, DOG.half, 0), [, zb] = out(b, -DOG.half, 0), hf = slope(zf), hb = slope(zb), climb = smooth(Math.abs(hf - hb), 0.05, 0.4), hip = DOG.hip - 0.07 * climb - 0.05 * fast + lerp(0.015 * Math.sin(turn * 2), 0.05 * Math.cos(turn * 2), fast) * smooth(d, 0, 0.5), pitch = Math.atan2(hf - hb, DOG.half * 2) + 0.07 * wave + 0.035 * fast * Math.sin(turn * 2), y = (hf + hb) / 2 + hip, c = Math.cos(pitch), s = Math.sin(pitch);
  const legs = LEGS.map(({ front, side: sd }, n) => {
    const base = front ? DOG.half : -DOG.half, side = sd * DOG.side, foot = steps.foot(n, p, (q) => place(...out(tr.at(q, 0.4), base, side)), 0.17 - 0.06 * climb + 0.06 * fast), [hx, hz] = out(b, base * c, side), hy = y + base * s;
    // 体の向きの面で曲げ、左右のずれは足先へ向けて少しずつ足す
    let u = (foot[0] - hx) * b.fx + (foot[2] - hz) * b.fz, w = -(foot[0] - hx) * b.fz + (foot[2] - hz) * b.fx, v = foot[1] - hy; v = -(FOLD + 0.05 * Math.log1p(Math.exp((-v - FOLD) / 0.05)));      // 足を畳みすぎると膝が跳ね上がるので、付け根から一定より近づけない
    const up = front && sd < 0 ? wave : 0; if (up > 0) { const a = lerp(Math.atan2(v, u), 1.85 + 0.36 * Math.sin((u0 / 1000) * Math.PI * 4.4), up), r = Math.hypot(u, v), l = up < 0.5 ? lerp(r, DOG.bone * 2, up * 2) : lerp(DOG.bone * 2, 0.72 * K, up * 2 - 1); u = Math.cos(a) * l; v = Math.sin(a) * l; w *= 1 - up; }
    const [knee, end] = joint([0, 0], [u, v], DOG.bone, lerp(1, -1, smooth(up, 0.35, 0.65))), to = ([a, h], g) => [hx + b.fx * a - b.fz * w * g, hy + h - sunk, hz + b.fz * a + b.fx * w * g];
    return { front, hip: [hx, hy - sunk, hz], knee: to(knee, 0.5), foot: to(end, 1) };
  });
  return { x: b.x, y: y - sunk, z: b.z, yaw: Math.atan2(-b.fz, b.fx), pitch, wave, sunk, legs, /** 客席のほうへ顔を向ける度合い（左右） */ look: -b.fx * (0.2 + 0.7 * wave) * (1 - 0.6 * fast), nod: 0.05 * Math.sin(turn) * (1 - fast), fx: b.fx, fz: b.fz };
}
