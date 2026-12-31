// ヒューマノイドの動き。ロケットから降りて前へ歩き、その場で1回バック転し、右の階段を下りて、手前の床を左の袖までバック転で横切る。
// 体を横から見た平面で関節の位置を計算し、3D と簡易表示の両方で使う。体から見て -x が顔の向き、y は床からの高さ。
import { DECK, PASS, RISER, clamp, lerp, smooth, smoother } from './set.js';
import { TREAD, arc, footfalls, place, slope as ground, trail } from './gait.js';

/** 腕の骨1本の長さ */
export const ARM = 0.35;
const TAU = Math.PI * 2, FOOT = 0.7, HAND = [Math.PI - 0.55, Math.PI + 0.6], LEG = 0.92, REACH = 1.28, PALM = PASS.STRIDE / 2, TORSO = 0.62, JUMP = 0.34, { STRIDE, SPIN, LEAP, LEAP_MS, SIZE } = PASS;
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

/** 手前の床の動き。原点は舞台の中央。turns: 中央の空中回転の前に、手をつくバック転を何回転するか */
function crossing(t, turns) {
  const t1 = turns * SPIN; let p, x = -LEAP / 2, spun = 0;
  if (t < t1) p = handspring((t - t1) / SPIN); else if (t < t1 + LEAP_MS) p = leap((t - t1) / LEAP_MS); else { p = handspring((t - t1 - LEAP_MS) / SPIN); x = LEAP / 2; spun = 2 * TAU; }
  const m = ([a, b]) => [a + p.x + x, b]; return [p.angle + spun, p.lean, p.nod, ...m(p.hip), ...m(p.foot), ...m(p.hand)];
}
const single = (t) => { const p = handspring(clamp(t / SPIN, 0, 0.99999)); return [p.angle, p.lean, p.nod, ...p.hip, ...p.foot, ...p.hand]; };
// 前後のわずかな時間を平均して、手足が急に向きを変えないようにする
const BLUR = [[-64, 0.06], [-42, 0.13], [-21, 0.2], [0, 0.22], [21, 0.2], [42, 0.13], [64, 0.06]];
/** 止まった姿勢からゆっくり回り始める（終わりも止まるときは、ゆっくり止まる） */
const EASY = 420, easeIn = (t) => (t <= 0 ? 0 : t < EASY ? (t * t) / (2 * EASY) : t - EASY / 2), easeBoth = (t) => (t > (SPIN + EASY) / 2 ? SPIN - easeIn(SPIN + EASY - t) : easeIn(t));
const blur = (t, warp, raw) => { const s = new Array(9).fill(0); for (const [d, w] of BLUR) raw(warp(t + d)).forEach((v, i) => { s[i] += v * w; }); return s; };

const STAND = LEG - 0.15, HANG = 0.14 - Math.PI, HANG_R = ARM * 1.84, SIDE = 0.11, WIDE = 0.25, STAIR = [-5, 0.9], onStairs = (z) => z > STAIR[0] && z < STAIR[1];
/** 関節をそろえる。feet と arms は [左右の2つ] */
function assemble(pos, yaw, { hip, spine, nod, feet, hands }) {
  const neck = at(hip, spine, TORSO), sides = [-1, 1].map((s, i) => {
    const f = feet[i], [knee, foot] = joint(hip, f, 0.47, 1), [elbow, hand] = joint(neck, hands[i], ARM, -1), z = f[2] ?? s * SIDE;
    return { knee: [...knee, (s * SIDE + z) / 2], foot: [...foot, z], elbow: [...elbow, s * WIDE], hand: [...hand, s * WIDE] };
  });
  const cy = Math.cos(yaw), sy = Math.sin(yaw), K = SIZE;
  return { pos, yaw, spine, tilt: spine + nod, hip, neck, head: at(neck, spine + nod, 0.25), sides, /** 体から見た位置 → 舞台の位置 */ world: ([x, y, z = 0]) => [pos[0] + (x * cy + z * sy) * K, pos[1] + y * K, pos[2] + (-x * sy + z * cy) * K] };
}
/** 立っている姿。raise: 腕を前へ上げてバック転に備える度合い / step: 向きを変えるときの足踏み 0〜1 */
function standing(pos, yaw, raise, step = 0) {
  const hip = [0, STAND], neck = at(hip, 0, TORSO), hand = at(neck, lerp(HANG, REST, raise), lerp(HANG_R, ARM * 1.9, raise)), up = (k) => [0, k > 0 && k < 1 ? 0.12 * Math.sin(Math.PI * k) ** 2 : 0];
  return assemble(pos, yaw, { hip, spine: 0, nod: 0, feet: [up(step * 2), up(step * 2 - 1)], hands: [hand, hand] });
}
/** バック転の途中の姿 */
function flipping(pos, yaw, s) { const hip = [s[3], s[4]], foot = [s[5], Math.max(0, s[6])], hand = [s[7], Math.max(0, s[8])]; return { ...assemble(pos, yaw, { hip, spine: s[0] + s[1], nod: s[2], feet: [foot, foot], hands: [hand, hand] }), flip: true }; }
/** 道筋を歩く姿 */
function walking({ tr, steps }, t) {
  const d = tr.dist(t), b = tr.at(d), p = steps.phase(d), K = SIZE, m = smooth(d, 0, 0.5) * smooth(tr.total - d, 0, 0.5), y = ground(b.z), down = smooth(b.z, STAIR[0] + 0.1, STAIR[0] + 1) * (1 - smooth(b.z, STAIR[1] - 0.2, STAIR[1] + 0.5));
  const feet = [-1, 1].map((s, i) => { const w = steps.foot(i, p, (q) => { const o = tr.at(q); return place(o.x + o.fz * s * SIDE * K, o.z - o.fx * s * SIDE * K); }, 0.14), X = w[0] - b.x, Z = w[2] - b.z; return [-(X * b.fx + Z * b.fz) / K, (w[1] - y) / K, (X * b.fz - Z * b.fx) / K]; });
  const hip = [0, STAND + m * (0.02 - 0.05 * down + 0.018 * Math.cos(p * TAU * 2))], spine = -0.05 * m, neck = at(hip, spine, TORSO), hands = [0, 1].map((i) => at(neck, HANG - feet[1 - i][0] * 0.95 * m, HANG_R));
  return assemble([b.x, y, b.z], Math.atan2(b.fz, -b.fx), { hip, spine, nod: 0.12 * down * -1, feet, hands });
}

/** 動きの予定表。set（配置）ごとに1回作る */
export function botPlan(set) {
  const x0 = set.up, x1 = x0 + STRIDE * SIZE, xEnd = (LEAP / 2 + STRIDE) * SIZE, xs = xEnd + 0.3, r = 0.8, top = DECK.front, floor = PASS.LANE;
  const steps = (tr, shift) => footfalls(tr, { cycle: (z) => (onStairs(z) ? TREAD * 2 : 2.1), lags: [() => 0, () => 0.5], duty: (z) => (onStairs(z) ? 0.52 : 0.56), shift, stop: true });
  const a = trail([[x0, DECK.z], [x0, top]], () => 2.4, { stop: true, soft: 6 }), curve = Array.from({ length: 21 }, (_, i) => [lerp(xs, xEnd, smoother(i / 20)), lerp(0.7, floor, i / 20)]);
  const b = trail([[x1, top], ...arc(xs - r, top + r, r, 1.5, 2), ...curve], (x, z) => (z > STAIR[0] + 0.3 && z < STAIR[1] ? 1.9 : 2.2), { stop: true });
  // 階段では、足が踏み板の真ん中に来るように周期をそろえる
  const probe = steps(b, 0), i = b.pts.findIndex(([, z]) => z >= 0.9 - TREAD * 4.5), shift = (probe.phase(i * 0.05) * 2) % 1 / 2;
  const seq = []; let t = 0; const add = (ms, pose) => { seq.push({ from: t, ms, pose }); t += ms; };
  add(DECK.out, (u) => (u < DECK.land ? null : standing([x0, RISER.y, DECK.z], Math.PI / 2, 0)));      // 着陸するまでは、ロケットの中で見えない
  add(a.ms, ((w) => (u) => walking(w, u))({ tr: a, steps: steps(a, 0) }));
  add(360, (u) => { const k = u / 360; return standing([x0, RISER.y, top], (Math.PI / 2) * (1 - smoother(k)), smooth(k, 0.25, 1), k); });
  add(SPIN + EASY, (u) => flipping([x0, RISER.y, top], 0, blur(u, easeBoth, single)));
  add(560, (u) => { const k = u / 560; return standing([x1, RISER.y, top], Math.PI * smoother(k), 1 - smooth(k, 0, 0.8), k); });
  add(b.ms, ((w) => (u) => walking(w, u))({ tr: b, steps: steps(b, shift) }));
  add(360, (u) => { const k = u / 360; return standing([xEnd, 0, floor], (Math.PI / 2) * (1 + smoother(k)), smooth(k, 0.25, 1), k); });
  const go = t, away = Math.max(0.5, (set.half / SIZE - LEAP / 2) / STRIDE);
  add(EASY / 2 + SPIN + LEAP_MS + away * SPIN, (u) => flipping([0, 0, floor], Math.PI, blur(u, easeIn, (q) => crossing(q, 1))));
  return { seq, ms: t, /** 中央の空中回転のまん中 */ meet: go + EASY / 2 + SPIN + LEAP_MS / 2, /** 階段を下り始める */ down: seq[5].from + b.when(([, z]) => z > -2.6) };
}
/** 登場してから t ミリ秒の姿。いないときは null */
export function robotAt(run, set) {
  const { seq, ms } = set.bot; if (!(run >= 0) || run > ms) return null;
  const k = seq.findLast((q) => q.from <= run); return k.pose(run - k.from);
}
/** 羊がヒューマノイドの姿になる度合い 0〜1。ヒューマノイドが袖へ消えた直後の3秒だけ 1 になる */
export function morphAt(run, set) { const t = run - set.run.out; return !(run >= 0) || t < 0 ? 0 : smooth(t, 0, 180) * (1 - smooth(t, 3180, 3360)); }
