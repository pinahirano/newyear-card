// 羊の入場。舞台の外から歩いてきて定位置につくまでの、道筋、向き、足の運びを計算する。3D と簡易表示の両方で使う。
import { CHORUS, RING, RISER, clamp, lerp, smooth } from './set.js';

/** 足2歩で進む距離、立ったときの腰の高さ、定位置に着いてから構えるまでのミリ秒 */
export const PACE = 1.3, HIP = 0.62, SETTLE = 450;
const LANE = 1.7, SPAN = 4950;
// from: 入ってくる側 / time: 歩き始めと到着（SPAN のうちのミリ秒） / end: 定位置 / path: 途中の曲がり角。手前の3匹は、光の輪のいちばん低い正面から中へ入る
export const CAST = {
  piano: { from: -1, time: [0, 4500], end: () => [-0.98, -2.68], path: () => [[-0.45, LANE], [-0.5, -1.3]] },
  guitar: { from: -1, time: [650, SPAN], end: () => [-3.0, -2.15], path: () => [[-1.3, LANE], [-1.3, -0.4]] },
  bass: { from: 1, time: [300, 4700], end: () => [3.12, -2.0], path: () => [[1.3, LANE], [1.3, -0.4]] },
  conga: { from: 1, time: [1300, 4600], end: (s) => [s.conga, -7.32], path: () => [] },
  drum: { from: 1, time: [0, 4100], end: (s) => [s.kit, -7.65], path: () => [] },
};
for (const i of [0, 1, 2]) CAST['chorus' + i] = { from: -1, time: [(2 - i) * 500, 3500 + (2 - i) * 500], end: (s) => [s.chorus + (i - 1) * CHORUS.gap, -7.35], path: () => [] };

/** 床の高さ。光の輪は、縁を越えて中へ入る */
export function ground(x, z) {
  if (z < RISER.z) return RISER.y;
  const e = Math.hypot(x / RING.rx, (z - RING.z) / RING.rz), rim = RING.y - (RING.rise * (z - RING.z)) / RING.rz;
  return e < 1 ? lerp(0.3, rim, smooth(e, RING.inner - 0.03, RING.inner + 0.06)) : lerp(rim, 0, smooth(e, 1, 1.22));
}
/** 道筋の始まりから d だけ進んだ点 */
export function along(pts, d) {
  for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l || i === pts.length - 1) { const k = clamp(d / l); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; } d -= l; }
}
/**
 * いまの居場所。settle は、着いてから正面を向いて構えるまでの 0〜1（1 なら定位置で、ほかの値は使わない）。
 * x, z: 立つ場所 / y: 床の高さ / face: 体の向き / step: 足の運び（1で2歩）
 */
export function walkAt(who, S, set, tm, calm) {
  const { from, time, end, path } = CAST[who], [a, b] = tm.start.enter, k = (b - a - SETTLE) / SPAN, t0 = a + time[0] * k, t1 = a + time[1] * k, settle = calm ? 1 : clamp((S - t1) / SETTLE);
  if (settle >= 1) return { settle: 1 };
  const goal = end(set), via = path(set), z0 = (via[0] ?? goal)[1], pts = [[from * set.edge(z0), z0], ...via, goal], total = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  const d = total * (1 - Math.pow(1 - clamp((S - t0) / (t1 - t0)), 1.2)), [x, z] = along(pts, d), p = along(pts, Math.max(0, d - 0.45)), q = along(pts, Math.min(total, d + 0.45));
  return { settle, x, z, y: ground(x, z), face: Math.atan2(q[0] - p[0], q[1] - p[1]), step: d / PACE };
}
/** 片足（i = 0, 1）の前後と高さ。着地している間は、進んだ分だけ後ろへ動くので床を滑らない */
export function foot(step, i) { const f = (((step + i / 2) % 1) + 1) % 1; return f < 0.5 ? { z: PACE * (0.25 - f), y: 0 } : { z: PACE * (f - 0.75), y: Math.sin((f - 0.5) * 2 * Math.PI) }; }
/** 演奏の始まり具合 0〜1。0 の間は楽器を構えて待つ。音楽と同時に始めるのはドラムだけで、ほかの羊は LATE ミリ秒遅れて加わる */
export const LATE = 1000;
/* M: 曲が聞こえ始めてからのミリ秒 */
export const playing = (M, calm, who) => { const t = who === 'drum' ? 0 : LATE; return calm ? 0 : smooth(M, t, t + 250); };
