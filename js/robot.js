// バック転で手前の床を横切るヒューマノイドの動き。横から見た平面の関節の位置だけを計算し、3D と簡易表示の両方で使う。
// x は進む向き、y は床からの高さ。顔は進む向きの反対を向き、背中の側へ回っていく。
import { clamp, lerp, smooth } from './set.js';

/** 1回転で進む距離とミリ秒、体の大きさ、通り道の奥行き */
export const STRIDE = 3.4, SPIN = 1050, SIZE = 1.12, LANE = 1.9, ARM = 0.35;
const TAU = Math.PI * 2, FOOT = 0.7, HAND = [Math.PI - 0.55, Math.PI + 0.6], LEG = 0.92, REACH = 1.28, PALM = 1.7, TORSO = 0.62, JUMP = 0.34;
const at = (o, a, r) => [o[0] + Math.sin(a) * r, o[1] + Math.cos(a) * r];

/** 関節1つの手足。根元 a から先 b へ、長さ l の骨2本で届かせる。side は曲がる向き */
function joint(a, b, l, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-6, k = Math.min(1, (2 * l * 0.999) / d), end = [a[0] + dx * k, a[1] + dy * k], h = Math.sqrt(Math.max(0, l * l - (d * k * d * k) / 4));
  return [[(a[0] + end[0]) / 2 + (dy / d) * h * side, (a[1] + end[1]) / 2 - (dx / d) * h * side], end];
}
/** 足で立つ間、手で立つ間の腰の位置。flight はその間をなめらかにつなぐ */
const onFeet = (a, x) => at([x, 0], a, LEG - 0.15 * Math.pow(Math.cos((Math.PI * clamp(a / FOOT, -1, 1)) / 2), 2)), onHands = (a) => at([PALM, 0], a, -REACH);
function flight(a, a0, a1, p0, v0, p1, v1) { const w = a1 - a0, t = (a - a0) / w, u = t * t, c = u * t; return [0, 1].map((i) => (2 * c - 3 * u + 1) * p0[i] + (c - 2 * u + t) * v0[i] * w + (3 * u - 2 * c) * p1[i] + (c - u) * v1[i] * w + (i ? JUMP * Math.sin(Math.PI * t) ** 2 : 0)); }
const slope = (a, r) => [Math.cos(a) * r, -Math.sin(a) * r];

/** turns: 何回転したか。体の大きさは1のまま（SIZE は描く側で掛ける） */
export function robotPose(turns) {
  const n = Math.floor(turns), q = (turns - n) * TAU, a = q - 0.35 * Math.sin(q), bend = 0.5 * Math.sin(a), end = TAU - FOOT;
  const hip = a < FOOT ? onFeet(a, 0) : a < HAND[0] ? flight(a, FOOT, HAND[0], onFeet(FOOT, 0), slope(FOOT, LEG), onHands(HAND[0]), slope(HAND[0], -REACH)) : a < HAND[1] ? onHands(a) : a < end ? flight(a, HAND[1], end, onHands(HAND[1]), slope(HAND[1], -REACH), onFeet(-FOOT, STRIDE), slope(-FOOT, LEG)) : onFeet(a - TAU, STRIDE);
  const spine = a + bend, neck = at(hip, spine, TORSO), head = at(neck, spine + bend * 0.4, 0.25);
  // 手足は、床に着いている間はその場所に固定し、宙にある間は体に合わせて伸ばす
  const step = a < Math.PI ? 1 - smooth(a, FOOT, FOOT + 0.6) : smooth(a, end - 0.6, end), air = at(hip, a - bend * 0.8, -LEG), foot = [lerp(air[0], a < Math.PI ? 0 : STRIDE, step), Math.max(0, lerp(air[1], 0, step))];
  const palm = smooth(a, HAND[0] - 0.7, HAND[0]) * (1 - smooth(a, HAND[1], HAND[1] + 0.6)), swing = -1.7 * (1 - smooth(a, 0.1, 1.2) * (1 - smooth(a, 4.5, TAU))), free = at(neck, spine + swing, ARM * 1.9), hand = [lerp(free[0], PALM, palm), Math.max(0, lerp(free[1], 0, palm))];
  const [knee, ankle] = joint(hip, foot, 0.47, 1), [elbow, wrist] = joint(neck, hand, ARM, -1), move = (p) => [p[0] + n * STRIDE, p[1]];
  return { angle: a, spine, tilt: spine + bend * 0.4, hip: move(hip), neck: move(neck), head: move(head), knee: move(knee), foot: move(ankle), elbow: move(elbow), hand: move(wrist) };
}
/** 通り過ぎる途中の姿。いないときは null。戻り値の x0 は、姿の座標の原点がある舞台の横の位置 */
export function robotAt(run, set) {
  const t = run - set.run.lead; if (!(run >= 0) || t < 0 || t > set.run.ms - set.run.lead * 2) return null;
  return { x0: -set.run.half, ...robotPose(t / SPIN) };
}
