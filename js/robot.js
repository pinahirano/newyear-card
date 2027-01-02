// ヒューマノイド2体の動き。ロケットから順に降り、左右に分かれて階段を駆け下り、正面で横に並んで踊り、左右の袖へバック転で退場する。
// 体を横から見た平面で関節の位置を計算し（踊りは立体で）、3D と簡易表示の両方で使う。体から見て -x が顔の向き、y は床からの高さ。
import { DECK, PASS, RISER, clamp, lerp, smooth, smoother } from './set.js';
import { COUNTS, danceAt } from './dance.js';
import { TREAD, arc, footfalls, place, slope as ground, trail } from './gait.js';

/** 腕の骨1本の長さ */
export const ARM = 0.35;
const TAU = Math.PI * 2, FOOT = 0.7, HAND = [Math.PI - 0.55, Math.PI + 0.6], LEG = 0.92, REACH = 1.28, PALM = PASS.STRIDE / 2, TORSO = 0.62, JUMP = 0.34, { STRIDE, SPIN, SIZE } = PASS;
const at = (o, a, r) => [o[0] + Math.sin(a) * r, o[1] + Math.cos(a) * r], mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** 関節1つの手足。根元 a から先 b へ、長さ l の骨2本で届かせる。side は曲がる向き。伸び切る手前でゆるやかに止め、肘と膝が急に動かないようにする */
function joint(a, b, l, side) {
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
const EASE = 0.22, REST = -1.7;

const tumble = (t) => { const p = handspring(t / SPIN); return [p.angle, p.lean, p.nod, p.hip[0] + p.x, p.hip[1], p.foot[0] + p.x, p.foot[1], p.hand[0] + p.x, p.hand[1]]; };
// 前後のわずかな時間を平均して、手足が急に向きを変えないようにする
const BLUR = [[-64, 0.06], [-42, 0.13], [-21, 0.2], [0, 0.22], [21, 0.2], [42, 0.13], [64, 0.06]];
/** 止まった姿勢からゆっくり回り始める */
const EASY = 420, easeIn = (t) => (t <= 0 ? 0 : t < EASY ? (t * t) / (2 * EASY) : t - EASY / 2);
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
/** 立体で、根元 a から先 b へ骨2本で届かせる。pole: 肘や膝が向く方向 */
function reach(a, b, l, pole) {
  const v = b.map((q, i) => q - a[i]), d = Math.hypot(...v) || 1e-6, u = v.map((q) => q / d), [, [far]] = joint([0, 0], [d, 0], l, 1), h = Math.sqrt(Math.max(0, l * l - (far * far) / 4)), dot = pole.reduce((s, q, i) => s + q * u[i], 0), n = pole.map((q, i) => q - dot * u[i]), m = Math.hypot(...n) || 1;
  return [a.map((q, i) => q + (u[i] * far) / 2 + (n[i] / m) * h), a.map((q, i) => q + u[i] * far)];
}
/** 踊る姿。c: カウント / back: 立った姿へ戻る度合い */
function dancing(pos, c, back) {
  const p = danceAt(c), plain = standing(pos, Math.PI / 2, 0); if (back >= 1 || c <= 0) return plain;
  const k = 1 - back, side = p.side * k, roll = p.roll * k, up = [0, Math.cos(roll), Math.sin(roll)], hip = [0, STAND - p.dip * k], neck = [0, hip[1] + up[1] * TORSO], lean = side + up[2] * TORSO, tip = roll + p.tilt * k;
  const sides = [-1, 1].map((s, i) => {
    const on = p.on * k, root = [...hip, side + s * SIDE], shoulder = [0, neck[1] - s * WIDE * up[2], lean + s * WIDE * up[1]], rest = plain.sides[i], f = p.feet[i], step = back > 0 ? 0.09 * Math.sin(Math.PI * clamp(back * 2 - i)) : 0;
    const [knee, foot] = reach(root, [0, f.y + step, lerp(f.z, s * SIDE, smoother(back * 2 - i))], 0.47, [-1, 0, s * 0.45 * on]), [elbow, hand] = reach(shoulder, p.hands[i].map((q, n) => lerp(q, [rest.hand[0], rest.hand[1], s * WIDE][n], back)), ARM, [lerp(1, 0.3, on), -0.3 * on, s * on]);
    return { root, shoulder, knee, foot, elbow, hand };
  });
  return { ...plain, hip, neck, side, lean, roll, tip, head: [0, neck[1] + Math.cos(tip) * 0.25], headZ: lean + Math.sin(tip) * 0.25, sides };
}
/** 道筋を進む姿。奥の段は速足で、階段の手前から走る */
function walking({ tr, steps }, t) {
  const d = tr.dist(t), b = tr.at(d), p = steps.phase(d), K = SIZE, m = smooth(d, 0, 0.5) * smooth(tr.total - d, 0, 0.5), y = ground(b.z), down = smooth(b.z, STAIR[0] + 0.1, STAIR[0] + 1) * (1 - smooth(b.z, STAIR[1] - 0.2, STAIR[1] + 0.5)), run = m * dash(b.z) * smooth(tr.total - d, 0.2, 1.6);
  const feet = [-1, 1].map((s, i) => { const w = steps.foot(i, p, (q) => { const o = tr.at(q); return place(o.x + o.fz * s * SIDE * K, o.z - o.fx * s * SIDE * K); }, 0.14 + 0.16 * run * (1 - down)), X = w[0] - b.x, Z = w[2] - b.z; return [-(X * b.fx + Z * b.fz) / K, (w[1] - y) / K, (X * b.fz - Z * b.fx) / K]; });
  const hip = [0, STAND + m * (0.02 - 0.05 * down + lerp(0.018, -0.035, run) * Math.cos(p * TAU * 2))], spine = -0.05 * m - 0.13 * run * (1 - 0.6 * down), neck = at(hip, spine, TORSO), hands = [0, 1].map((i) => at(neck, HANG + 0.45 * run - clamp(feet[1 - i][0], -0.5, 0.5) * lerp(0.95, 1.5, run) * m, lerp(HANG_R, 0.5, run)));
  return assemble([b.x, y, b.z], Math.atan2(b.fz, -b.fx), { hip, spine, nod: 0.12 * down * -1, feet, hands });
}
/** 走っている度合い */
const dash = (z) => smooth(z, RISER.z - 0.4, RISER.z + 0.5);

/** 2体の予定表。set（配置）ごとに1回作る。beat: 曲の1拍のミリ秒。先に降りた1体が画面の右、もう1体が左へ回り、同時に正面へ着く */
export function botPlans(set, beat) {
  const count = beat < 420 ? beat * 2 : beat, x0 = set.up, X = set.lane, r = 0.8, q = 0.85, zb = DECK.front, zf = PASS.LANE;
  const steps = (tr, shift) => footfalls(tr, { cycle: (z) => (onStairs(z) ? TREAD * 2 : lerp(2.1, 2.9, dash(z))), lags: [() => 0, () => 0.5], duty: (z) => (onStairs(z) ? 0.48 : lerp(0.56, 0.42, dash(z))), shift, stop: true });
  const route = (s, z0, k) => trail([[x0, z0], ...arc(-s * x0 - r, zb - r, r, 0, 0.5).map(([x, z]) => [-s * x, z]), ...arc(-X + r, zb + r, r, 1.5, 1).map(([x, z]) => [-s * x, z]), ...arc(-X + q, zf - q, q, 1, 0.5).map(([x, z]) => [-s * x, z]), [s * PASS.GAP, zf]], (x, z) => (z > STAIR[1] ? 4.8 : z > STAIR[0] + 0.2 ? 3.5 : 2.75 * k), { stop: true, brake: 9 });
  const first = { s: 1, start: DECK.out, z0: DECK.z + 0.3 }, second = { s: -1, start: DECK.out + 620, z0: DECK.z - 0.45 }; first.tr = route(1, first.z0, 1);
  const arrive = first.start + first.tr.ms; let lo = 0.8, hi = 2; for (let i = 0; i < 14; i++) { const k = (lo + hi) / 2; if (second.start + route(-1, second.z0, k).ms > arrive) lo = k; else hi = k; } second.tr = route(-1, second.z0, hi);
  const dance = arrive + TURN, out = dance + (COUNTS + 1) * count, go = out + TURN;      // 1カウントの余裕は、曲の拍を待つため
  const ms = go + (EASY / 2 + Math.max(0.5, (set.half - PASS.GAP) / SIZE / STRIDE) * SPIN) / PASS.FAST;
  const bots = [first, second].map(({ s, start, z0, tr }) => {
    // 階段では、足が踏み板の真ん中に来るように周期をそろえる
    const probe = steps(tr, 0), i = tr.pts.findIndex(([, z]) => z >= STAIR[1] - TREAD * 4.5), w = { tr, steps: steps(tr, ((probe.phase(i * 0.05) * 2) % 1) / 2) }, x = s * PASS.GAP, pos = [x, 0, zf], side = s > 0 ? 0 : Math.PI;      // side: 2体が向き合う向き。背中の側が袖
    const turn = (k, raise) => standing(pos, lerp(side, Math.PI / 2, k), raise, k);
    return { start, clear: start + tr.when(([a]) => Math.abs(a - x0) > 1.9), down: start + tr.when(([, z]) => z > -2.6), pose(t, cue) {
      if (t < DECK.land || t > ms) return null; if (t < start) return standing([x0, RISER.y, z0], Math.PI / 2, 0);
      if (t < arrive) return walking(w, t - start); if (t < dance) return turn(smoother((t - arrive) / TURN), 0);
      if (t < out) { const c = (t - dance - cue) / count; return dancing(pos, c, smoother(c, COUNTS - 0.25, COUNTS + 0.2) ); }
      if (t < go) { const k = (t - out) / TURN; return turn(1 - smoother(k), smooth(k, 0.2, 1)); }
      return flipping(pos, side, blur((t - go) * PASS.FAST, easeIn, tumble));
    } };
  });
  return { bots, dance, count, leave: out, ms };
}
const TURN = 280;
/** 登場してから t ミリ秒の2体の姿。いないものは null。cue: 曲の拍に合わせるために、踊り始めを遅らせるミリ秒 */
export const robotsAt = (run, set, cue = 0) => set.bots.map((b) => (run >= 0 ? b.pose(run, cue) : null));
/** 羊がヒューマノイドの姿になる度合い 0〜1。2体が袖へ消えた直後に変わり始め、ちょうど3秒後に羊へ戻りきる */
export function morphAt(run, set) { const t = run - set.run.out; return !(run >= 0) || t < 0 ? 0 : smooth(t, 0, 180) * (1 - smooth(t, 2820, 3000)); }
