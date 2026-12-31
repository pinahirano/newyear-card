// バック転で手前の床を横切るヒューマノイドの動き。横から見た平面の関節の位置だけを計算し、3D と簡易表示の両方で使う。
// x は進む向き、y は床からの高さ。顔は進む向きの反対を向き、背中の側へ回っていく。
import { PASS, clamp, lerp, smooth, smoother } from './set.js';

/** 腕の骨1本の長さ */
export const ARM = 0.35;
const TAU = Math.PI * 2, FOOT = 0.7, HAND = [Math.PI - 0.55, Math.PI + 0.6], LEG = 0.92, REACH = 1.28, PALM = 1.7, TORSO = 0.62, JUMP = 0.34, { STRIDE, SPIN, LEAP, LEAP_MS, SIZE } = PASS;
const at = (o, a, r) => [o[0] + Math.sin(a) * r, o[1] + Math.cos(a) * r], mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** 関節1つの手足。根元 a から先 b へ、長さ l の骨2本で届かせる。side は曲がる向き。伸び切る手前でゆるやかに止め、肘と膝が急に動かないようにする */
export function joint(a, b, l, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-6, r = d / (2 * l), k = r > 0.9 ? (0.9 + 0.085 * (1 - Math.exp((0.9 - r) / 0.085))) / r : 1, end = [a[0] + dx * k, a[1] + dy * k], h = Math.sqrt(Math.max(0, l * l - (d * k * d * k) / 4));
  return [[(a[0] + end[0]) / 2 + (dy / d) * h * side, (a[1] + end[1]) / 2 - (dx / d) * h * side], end];
}
/** 足で立つ間、手で立つ間の腰の位置。flight はその間をなめらかにつなぐ */
const onFeet = (a, x) => at([x, 0], a, LEG - 0.15 * Math.pow(Math.cos((Math.PI * clamp(a / FOOT, -1, 1)) / 2), 2)), onHands = (a) => at([PALM, 0], a, -REACH);
/** 2点を、両端の速さを合わせて結ぶ */
function hermite(t, w, p0, v0, p1, v1) { const u = t * t, c = u * t; return [0, 1].map((i) => (2 * c - 3 * u + 1) * p0[i] + (c - 2 * u + t) * v0[i] * w + (3 * u - 2 * c) * p1[i] + (c - u) * v1[i] * w); }
function flight(a, a0, a1, p0, v0, p1, v1) { const t = (a - a0) / (a1 - a0), p = hermite(t, a1 - a0, p0, v0, p1, v1); p[1] += JUMP * Math.sin(Math.PI * t) ** 2; return p; }
const slope = (a, r) => [Math.cos(a) * r, -Math.sin(a) * r];

/** 手をつくバック転。turns: 何回転したか */
function handspring(turns) {
  const n = Math.floor(turns), q = (turns - n) * TAU, a = q - EASE * Math.sin(q), bend = 0.5 * Math.sin(a), end = TAU - FOOT;
  const hip = a < FOOT ? onFeet(a, 0) : a < HAND[0] ? flight(a, FOOT, HAND[0], onFeet(FOOT, 0), slope(FOOT, LEG), onHands(HAND[0]), slope(HAND[0], -REACH)) : a < HAND[1] ? onHands(a) : a < end ? flight(a, HAND[1], end, onHands(HAND[1]), slope(HAND[1], -REACH), onFeet(-FOOT, STRIDE), slope(-FOOT, LEG)) : onFeet(a - TAU, STRIDE);
  const spine = a + bend, neck = at(hip, spine, TORSO);
  // 手足は、床に着いている間はその場所に固定し、宙にある間は体に合わせて伸ばす
  const step = a < Math.PI ? 1 - smoother(a, FOOT, FOOT + 0.9) : smoother(a, end - 0.9, end), air = at(hip, a - bend * 0.8, -LEG), foot = mix(air, [a < Math.PI ? 0 : STRIDE, 0], step);
  const palm = smoother(a, HAND[0] - 0.9, HAND[0]) * (1 - smoother(a, HAND[1], HAND[1] + 0.9)), swing = REST * (1 - smooth(a, 0.1, 1.2) * (1 - smooth(a, 4.3, TAU))), hand = mix(at(neck, spine + swing, ARM * 1.9), [PALM, 0], palm);
  return { x: n * STRIDE, angle: n * TAU + a, lean: bend, nod: bend * 0.4, hip, foot, hand };
}
const EASE = 0.22, REST = -1.7, UP = 0.14;

/** 中央での、手をつかない空中2回転。p は踏み切りの構えから着地の構えまでの 0〜1 */
function leap(p) {
  const back = p > 0.5, e = back ? 1 - p : p, pace = (LEAP_MS / SPIN) * TAU * (1 - EASE), kick = e * Math.exp(-e / 0.05) * pace, a = 2 * TAU * smoother(p, 0.08, 0.92) + (back ? -kick : kick);
  // 腰: 沈み込んでから伸び上がり、放物線で飛ぶ。着地は同じ動きを逆にたどる
  const span = 1 - 2 * UP, off = [0.34, 0.86], vx = (LEAP - 2 * off[0]) / span, vy = (4 * PASS.RISE) / span, low = [0.2, 0.56];
  let hip; if (e >= UP) { const u = (p - UP) / span; hip = [off[0] + (LEAP - 2 * off[0]) * u, off[1] + 4 * PASS.RISE * u * (1 - u)]; } else { hip = e < UP / 2 ? hermite(e / (UP / 2), UP / 2, onFeet(0, 0), [LEG * 0.8 * pace * 0.5, 0], low, [2.2, 0]) : hermite(e / (UP / 2) - 1, UP / 2, low, [2.2, 0], off, [vx, vy]); if (back) hip[0] = LEAP - hip[0]; }
  const tuck = smoother(p, UP, 0.3) * (1 - smoother(p, 0.7, 1 - UP)), lean = -0.4 * tuck, spine = a + lean, neck = at(hip, spine, TORSO), front = [-Math.cos(a), Math.sin(a)], up = [Math.sin(a), Math.cos(a)], from = (f, u) => [hip[0] + front[0] * f + up[0] * u, hip[1] + front[1] * f + up[1] * u];
  const foot = mix(mix(at(hip, a, -LEG), from(0.36, -0.24), tuck), [back ? LEAP : 0, 0], 1 - smoother(e, UP, UP + 0.07)), swing = REST * (1 - smooth(e, 0.03, UP)), hug = smoother(p, UP, 0.36) * (1 - smoother(p, 0.64, 1 - UP)), hand = at(neck, spine + lerp(swing, -2.33, hug), lerp(ARM * 1.9, 0.555, hug)); // 肩を中心に回して、ひざを抱える
  return { x: 0, angle: a, lean, nod: lean * 0.6, hip, foot, hand };
}

/** 通り始めてから t ミリ秒の、体の向きと手足の先。原点は舞台の中央 */
function raw(t, turns) {
  const t1 = turns * SPIN; let p, x = -LEAP / 2, spun = 0;
  if (t < t1) p = handspring((t - t1) / SPIN); else if (t < t1 + LEAP_MS) p = leap((t - t1) / LEAP_MS); else { p = handspring((t - t1 - LEAP_MS) / SPIN); x = LEAP / 2; spun = 2 * TAU; }
  const m = ([a, b]) => [a + p.x + x, b]; return [p.angle + spun, p.lean, p.nod, ...m(p.hip), ...m(p.foot), ...m(p.hand)];
}
// 前後のわずかな時間を平均して、手足が急に向きを変えないようにする
const BLUR = [[-64, 0.06], [-42, 0.13], [-21, 0.2], [0, 0.22], [21, 0.2], [42, 0.13], [64, 0.06]];
export function robotPose(t, turns) {
  const s = new Array(9).fill(0); for (const [d, w] of BLUR) raw(t + d, turns).forEach((v, i) => { s[i] += v * w; });
  const hip = [s[3], s[4]], spine = s[0] + s[1], neck = at(hip, spine, TORSO), [knee, foot] = joint(hip, [s[5], Math.max(0, s[6])], 0.47, 1), [elbow, hand] = joint(neck, [s[7], Math.max(0, s[8])], ARM, -1);
  return { spine, tilt: spine + s[2], hip, neck, head: at(neck, spine + s[2], 0.25), knee, foot, elbow, hand };
}
/** 通り過ぎる途中の姿。いないときは null */
export function robotAt(run, set) {
  const { lead, ms, turns } = set.run, t = run - lead; return !(run >= 0) || t < 0 || t > ms - lead * 2 ? null : robotPose(t, turns);
}
/** 羊がヒューマノイドの姿になる度合い 0〜1。通り過ぎた直後の2秒だけ 1 になる */
export function morphAt(run, set) { const t = run - (set.run.ms - set.run.lead); return !(run >= 0) || t < 0 ? 0 : smooth(t, 0, 180) * (1 - smooth(t, 2180, 2360)); }
