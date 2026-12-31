// 締めくくり。音楽が終わったあと、羊たちが立ち上がって舞台の手前に一列に並び、おじぎをして、手を振りながら左右の袖へ退場する。
// 道筋、向き、足の運びを計算し、3D と簡易表示の両方で使う。時刻 O は、ドローンが見出しで止まってからのミリ秒。
import { RISER, STAIRS, clamp, lerp, smooth, smoother } from './set.js';
import { CAST, PACE, along, ground } from './entrance.js';
import { place, slope } from './gait.js';

const LINE = 2, SPEED = 2.2, RAMP = 320, RISE = 700, TURN = 380, WHO = ['chorus2', 'chorus1', 'chorus0', 'guitar', 'piano', 'bass', 'drum', 'conga'];
const reach = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
/** total の距離を歩くのにかかる時間と、t ミリ秒後までに進む距離。歩き始めと終わりはゆっくり */
const cost = (total) => (total / SPEED) * 1000 + RAMP;
function gone(t, total) { const T = cost(total), v = SPEED / 1000, u = clamp(t, 0, T), e = (x) => (x < RAMP ? (v * x * x) / (2 * RAMP) : v * (x - RAMP / 2)); return u > T - RAMP ? total - e(T - u) : Math.min(total, e(u)); }
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/** 動きの予定表。set（配置）ごとに1回作る */
export function closingPlan(set) {
  const gap = Math.min(1.5, ((set.half - 2.45) * 2) / 7), n = set.narrow, wing = n ? 6.1 : 7.2, order = n ? [...WHO.slice(0, 6), 'conga', 'drum'] : WHO, left = Math.min(set.chorus - 2.75, -wing), right = Math.max(set.conga + 1.25, wing);
  const via = {
    piano: [[-0.5, -1.3], [-0.3, 1.1]], guitar: [[-1.7, -0.4], [-1.8, 1.1]], bass: [[1.6, -0.4], [1.8, 1.1]],
    // 奥の段の羊は、楽器の脇を抜けて、左右の階段を下りる
    drum: n ? [[set.kit - 1.35, -7.65], [set.kit - 1.25, -5.45], [wing, -5.35], [wing, 1.1]] : [[set.kit - 1.36, -7.65], [set.kit - 1.21, -5.45], [6.15, -4.9], [6.15, 1.1]], conga: [[right, -7.32], [right, -5.3], [n ? wing : 7.8, 1.1]],
  };
  const cast = {}; order.forEach((who, i) => {
    const from = CAST[who].end(set), x = (i - 3.5) * gap, pts = [from, ...(via[who] ?? [[left, -7.35], [left, -5.3], [-wing, 1.1]]), [x, LINE]], side = i < 4 ? -1 : 1, off = [[x, LINE], [side * (set.half + 0.5), LINE]];
    cast[who] = { pts, total: reach(pts), side, off, away: reach(off), wait: (i < 4 ? i : 7 - i) * 160 };
  });
  const all = Object.values(cast), longest = Math.max(...all.map((c) => cost(c.total))); for (const c of all) c.go = RISE + 350 + 0.7 * (longest - cost(c.total));      // 近い羊は少し待ってから歩き出し、ほぼ同時に並ぶ
  const lined = Math.max(...all.map((c) => c.go + cost(c.total))) + TURN, bow = lined + 450, wave = bow + 3500, leave = wave + 1900;
  return { cast, gap, lined, bow, wave, leave, ms: Math.max(...all.map((c) => leave + c.wait + cost(c.away))) + 100 };
}

const floor = ([x, z]) => (Math.abs(x) >= STAIRS.x && z > RISER.z - 0.1 ? place(x, z)[1] : ground(x, z)), body = ([x, z]) => (Math.abs(x) >= STAIRS.x && z > RISER.z - 0.1 ? slope(z) : ground(x, z));
/** 道筋の d だけ進んだところの姿。足は、着いている間は動かさず、階段では踏み板の高さに置く */
function pace(pts, total, d) {
  const [x, z] = along(pts, d), y = body([x, z]), stride = smooth(d, 0, 0.35) * smooth(total - d, 0, 0.35), step = d / PACE, on = (q) => floor(along(pts, clamp(q, 0, total)));
  const rise = [0, 1].map((i) => { const f = (((step + i / 2) % 1) + 1) % 1; return stride * ((f < 0.5 ? on(d + PACE * (0.25 - f)) : lerp(on(d - PACE * (f - 0.25)), on(d + PACE * (1.25 - f)), smooth(f, 0.55, 0.95))) - y); });
  const p = along(pts, Math.max(0, d - 0.45)), q = along(pts, Math.min(total, d + 0.45)); return { x, y, z, step, stride, rise, face: Math.atan2(q[0] - p[0], q[1] - p[1]) };
}
/**
 * 締めくくりの姿。退場したら null。settle: 演奏の構え 1 → 立った姿 0 / face: 体の向き / step, stride: 足の運びと歩幅 / rise: 左右の足の高さの差（階段）
 * bow: おじぎの深さ 0〜1 / wave: 手を振る度合い 0〜1 / hand: 振る手（客席側） / swing: 手の振れ -1〜1
 */
export function closingAt(who, O, set) {
  const { cast, bow, wave, leave } = set.closing, c = cast[who], out = O - leave - c.wait; if (out > cost(c.away)) return null;
  const T = cost(c.total), t = O - c.go, w = out > 0 ? pace(c.off, c.away, gone(out, c.away)) : pace(c.pts, c.total, gone(t, c.total));
  w.face = out > -TURN ? turn(0, (c.side * Math.PI) / 2, smooth(out, -TURN, 0)) : turn(0, w.face, smooth(t, -TURN, 0) * (1 - smooth(t, T, T + TURN)));
  return { ...w, settle: 1 - clamp(O / RISE), bow: smoother(O, bow, bow + 950) * (1 - smoother(O, bow + 2250, bow + 3250)), wave: smooth(O, wave, wave + 380), hand: c.side < 0 ? 1 : 0, swing: Math.sin(((O - wave) / 1000) * Math.PI * 3.2) };
}
/** カメラを手前へ下げる度合い 0〜1 */
export const closeUp = (O, set) => (O >= 0 ? smoother(O, 500, 2600) * (1 - smoother(O, set.closing.ms, set.closing.ms + 1600)) : 0);
