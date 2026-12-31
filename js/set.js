// スタジオの寸法、カメラの構図、共通の計算。描画ライブラリには依存しない。
// カメラは常に正面を向き、位置だけが動く。そのためパネルは画面上でいつも傾きのない長方形になる。
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (t, a = 0, b = 1) => { const k = prog(t, a, b); return k * k * (3 - 2 * k); };
export const smoother = (t, a = 0, b = 1) => { const k = prog(t, a, b); return k * k * k * (k * (k * 6 - 15) + 10); };
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const FOV = 36, TAN2 = 2 * Math.tan((FOV * Math.PI) / 360);
/** パネルの面。w, h は枠を含む大きさ、faceW は文字の面、sign は上の看板の高さ */
export const BOARD = { z: -6, w: 8.7, h: 4.72, faceW: 8, sign: 0.95 };
/** 楽団の段の高さと前端、中央の光の輪（傾いた楕円）。rise は輪の奥と手前の高さの差の半分 */
export const RISER = { y: 3, z: -5 };
export const RING = { y: 1.5, z: -2.2, rx: 4.75, rz: 2.65, rise: 1.15, inner: 0.85 };
/** ドラムを組み立てるときの、横の基準点。実際の置き場所は solveSet の kit */
export const KIT = 8.6;
/** コーラスの3匹の中央の、横の位置と間隔。縦画面では内側へ寄せる */
export const CHORUS = { x: -7.5, gap: 1.5 };
/** コンガ3本を組み立てるときの、横の基準点。実際の置き場所は solveSet の conga */
export const CONGA = 6.08;
export const STAIRS = { x: 5.45, w: 11, n: 10, front: 0.9 };

/** ヒューマノイドの、1回転で進む距離とミリ秒、空中2回転で進む距離とミリ秒と上がる高さ、体の大きさ、通り道の奥行き */
export const PASS = { STRIDE: 3.4, SPIN: 1000, LEAP: 2.84, LEAP_MS: 1700, RISE: 2.7, SIZE: 1.12, LANE: 1.9 };
/** half: 画面の外までの横の距離 */
function passBy(half, dip) { const { STRIDE, SPIN, LEAP, LEAP_MS, SIZE } = PASS, turns = Math.max(0.5, (half / SIZE - LEAP / 2) / STRIDE), lead = 800; return { turns, dip, lead, ms: lead * 2 + turns * 2 * SPIN + LEAP_MS }; }
/** 4足歩行ロボットの大きさ、1秒に進む距離（FLOOR 手前の床、CLIMB 階段、BACK 奥の段）、床と奥の段の通り道の奥行き、曲がり角の丸み */
export const WALK = { SIZE: 1.15, FLOOR: 2.8, CLIMB: 1.8, BACK: 2.2, FRONT_Z: 1.6, BACK_Z: -5.5, TURN: 0.95 };
/** 4足歩行ロボットの道筋。X: 階段を登る横の位置。等間隔の点と、そこを通る時刻を持つ */
function dogTrail(half, X) {
  const { FLOOR, CLIMB, BACK, FRONT_Z, BACK_Z, TURN: r } = WALK, raw = [[-half - 0.3, FRONT_Z]], arc = (cx, cz, a, b) => { for (let i = 0; i <= 16; i++) { const t = lerp(a, b, i / 16) * Math.PI; raw.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } };
  arc(-X - r, FRONT_Z - r, 0.5, 0); arc(-X + r, BACK_Z + r, 1, 1.5); arc(X - r, BACK_Z + r, 1.5, 2); arc(X + r, FRONT_Z - r, 1, 0.5); raw.push([half + 0.3, FRONT_Z]);
  const pts = [], gap = 0.05; let left = 0; for (let i = 1; i < raw.length; i++) { const [a, b] = [raw[i - 1], raw[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = left; for (; d < l; d += gap) pts.push([lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)]); left = d - l; }
  // 速さは場所ごとに決め、境目では前後の点で平均してなめらかに変える
  const pace = pts.map(([, z]) => (z > STAIRS.front + 0.3 ? FLOOR : z > RISER.z ? CLIMB : BACK)), time = [0]; for (let i = 1; i < pts.length; i++) { let v = 0; for (let k = -14; k <= 14; k++) v += pace[clamp(i + k, 0, pts.length - 1)] / 29; time.push(time[i - 1] + (gap / v) * 1000); }
  const find = (t) => { let a = 0, b = time.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (time[m] <= t) a = m; else b = m; } return a; }, when = (ok) => time[pts.findIndex(ok)], b0 = when(([x, z]) => z < RISER.z), b1 = time[pts.findLastIndex(([x, z]) => z < RISER.z)];
  return Object.assign(pts, { gap, total: (pts.length - 1) * gap, find, dist: (t, i) => (i + clamp((t - time[i]) / (time[i + 1] - time[i]))) * gap, ms: time.at(-1), waves: [lerp(b0, b1, 0.26), lerp(b0, b1, 0.74)], down: b1 });
}
/** run.back: ロボットが階段を下り始める時刻。足元が入るように、もう一度カメラを下げる */
function passes(half, dip, X) { const run = passBy(half, dip), trail = dogTrail(half, X), dog = { from: run.lead, ms: trail.ms, trail }; return { run: { ...run, back: dog.from + trail.down, end: Math.max(run.ms, dog.from + dog.ms + 900) }, dog }; }
/** 画面の縦横比に合わせた、パネルの置き場所と3つの構図。h はパネルの面で画面に入る高さ。 */
export function solveSet(asp) {
  const narrow = asp < 1, board = { x: 0, y: narrow ? 7.7 : 7.0 };
  const full = BOARD.h + BOARD.sign, mid = board.y + BOARD.sign / 2, top = mid + full / 2;      // 看板を含めたパネルの高さと中心
  const wideH = Math.max(narrow ? 17 : 13.2, (narrow ? 13.4 : 19) / asp);
  const zoomH = Math.max(full / 0.84, BOARD.w / 0.965 / asp);
  const finalH = wideH * (narrow ? 0.92 : 1.08);
  const finalY = (narrow ? 5.6 : top + 0.75 - wideH / 2) + (narrow ? 1 : 0.6), near = finalH / (finalH - 7.9 * TAN2);      // near: 手前の通り道（z = 1.9）が、パネルの面の何倍に見えるか
  const wideY = narrow ? 5.6 : top + 0.75 - wideH / 2, bottom = board.y - BOARD.h / 2;
  return {
    narrow, board, kit: narrow ? 2.1 : 6.81, chorus: narrow ? -3.6 : CHORUS.x, lift: Math.max(wideY + wideH * 0.56, wideY + 1 + finalH / 2) - bottom + 0.5,      // これだけ上げると画面の外に隠れる
    conga: narrow ? 4.6 : 9.08,      // ドラムの外側
    // ヒューマノイドの通り道。turns: 中央の空中回転の前後に、手をつくバック転を何回転するか / dip: 足元が入るようにカメラを下げる量 / lead: カメラが下がる時間
    // dog: 同時に現れる4足歩行ロボット。from: 歩き始め / trail: 道筋 / run.end: どちらも通り終えてカメラが戻るまで
    ...passes((finalH * asp) / 2 / near + 1.8, Math.max(0, finalY - (finalH / 2 - 0.5) / near), narrow ? 5.8 : 7.1),
    // 羊の入場。edge: 奥行き z で、体が画面の外に隠れる横の位置 / enter: 手前の床が入るようにカメラを下げる量
    edge: (z) => { const D = (wideH * 1.12) / TAN2; return (wideH * 0.56 * asp * (D - (z - BOARD.z))) / D + 1.1; }, enter: Math.max(0, wideY - (wideH / 2 - 0.45) * (1 - (7.7 * TAN2) / wideH)),
    wide: { x: 0, y: wideY, h: wideH },
    zoom: { x: board.x, y: mid - zoomH * (narrow ? 0.03 : 0.015), h: zoomH },
    final: { x: 0, y: finalY, h: finalH },
  };
}
/** グランドピアノ。x0: 鍵盤側の端 / back: 奥の長い辺の z / top: 床から縁まで / open: 大屋根を開く角度 */
export const PIANO = { x0: 0.1, len: 2.85, wide: 1.5, back: -3.43, top: 1.18, open: 0.7 };
/** 胴の輪郭 [x, 奥からの距離]。手前の鍵盤側から、曲がった側板、尻、奥の長い辺の順。k で内側へ縮める。3D と簡易表示の両方で使う */
export function pianoOutline(k = 1) {
  const { x0, len, wide } = PIANO, cx = x0 + len * 0.45, cv = 0.55, out = [];
  const curve = (a, b, c, d, n) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, f = (j) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * d[j]; out.push([f(0), f(1)]); } };
  out.push([x0, wide], [0.5, wide], [0.85, wide]); curve([0.85, wide], [1.5, wide], [1.42, 0.98], [2.0, 0.92], 26); curve([2.0, 0.92], [2.4, 0.88], [x0 + len, 0.86], [x0 + len, 0.44], 18); curve([x0 + len, 0.44], [x0 + len, 0.12], [2.78, 0], [2.5, 0], 14); out.push([1.5, 0], [x0, 0]);
  return k === 1 ? out : out.map(([x, v]) => [cx + (x - cx) * k, cv + (v - cv) * k]);
}
/** エレキギターの胴の輪郭。棹のほうが +x。3D と簡易表示の両方で使う */
export function guitarBody(c) {
  c.moveTo(0.17, 0.05); c.bezierCurveTo(0.17, 0.12, 0.27, 0.1, 0.36, 0.19); c.bezierCurveTo(0.35, 0.29, 0.1, 0.22, -0.06, 0.2); c.bezierCurveTo(-0.2, 0.2, -0.2, 0.31, -0.33, 0.31); c.bezierCurveTo(-0.47, 0.3, -0.52, 0.14, -0.5, 0);
  c.bezierCurveTo(-0.5, -0.16, -0.46, -0.3, -0.3, -0.31); c.bezierCurveTo(-0.18, -0.31, -0.16, -0.2, -0.05, -0.19); c.bezierCurveTo(0.08, -0.2, 0.2, -0.29, 0.28, -0.2); c.bezierCurveTo(0.27, -0.11, 0.17, -0.12, 0.17, -0.05); c.closePath();
}
const mix = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), h: a.h * Math.pow(b.h / a.h, k) });

/** いまのカメラ。F は直前の確定からの時間（まだなら -1）。 */
export function cameraPose(set, v, tm) {
  const { S, G, F, now, reduced } = v, st = tm.start, fi = tm.finale;
  if (reduced) return G >= fi.pullBack / 2 ? set.final : S >= (st.zoom + st.zoomEnd) / 2 && !(v.skipZoom && G < 0) ? set.zoom : set.wide;
  const start = { ...set.wide, y: set.wide.y - set.enter * (1 - smoother(S, st.enter[1] - 1200, st.music + 300)), h: set.wide.h * lerp(1.12, 1, S < 0 ? 0 : smoother(S, st.reveal, st.zoom + 300)) };
  if (S < st.reveal) return start;
  let p = v.skipZoom ? start : mix(start, set.zoom, smoother(S, st.zoom, st.zoomEnd));
  // 発表中のわずかな寄り引き。確定の瞬間に少しだけ寄る
  const live = v.skipZoom ? 0 : smooth(S, st.zoomEnd, st.first + 800);
  p = { ...p, h: p.h * (1 + live * (0.008 * Math.sin(now * 0.0006) - (F >= 0 ? 0.022 * smooth(F, 0, 90) * (1 - smooth(F, 90, 900)) : 0))) };
  if (G < 0) return p;
  const q = mix(p, set.final, smoother(G, 0, fi.pullBack)), { dip, lead, ms, back, end } = set.run, low = Math.max(smoother(v.run, 0, lead) * (1 - smoother(v.run, ms - lead, ms)), smoother(v.run, back, back + 1600) * (1 - smoother(v.run, end - 1000, end)));
  return v.run >= 0 ? { ...q, y: q.y - dip * low } : q;
}
/** パネルを定位置からどれだけ上げておくか。天井から下りてきて、発表が終わると上がって消える。発表がないときは出さない。 */
export function boardLift(set, v, tm) {
  const { S, G, reduced } = v, st = tm.start, fi = tm.finale;
  if (v.skipZoom || S < 0) return set.lift;
  if (reduced) return G >= fi.pullBack / 2 || S < (st.zoom + st.zoomEnd) / 2 ? set.lift : 0;
  if (G >= 0) return set.lift * smoother(G, fi.lift[0], fi.lift[1]);
  const t = S - st.drop[1];      // 着いた後、吊り具が少しだけ揺れて止まる
  return set.lift * (1 - smoother(S, st.drop[0], st.drop[1])) + (t > 0 && t < 1500 ? 0.07 * Math.exp(-t / 260) * Math.sin(t / 85) : 0);
}
/** 空間の点 → 画面の位置（px）と、1単位あたりの px */
export function project(p, W, H, x, y, z) {
  const D = p.h / TAN2, s = (H / p.h) * (D / Math.max(0.1, D - (z - BOARD.z)));
  return { x: W / 2 + (x - p.x) * s, y: H / 2 - (y - p.y) * s, s };
}
/** 動きを抑える設定では、視点の切り替えを短い暗転でつなぐ */
export function reducedVeil(v, tm) {
  if (!v.reduced) return 0;
  const dip = (t, c) => (t < 0 ? 0 : 1 - smooth(Math.abs(t - c), 60, 380));
  return Math.max(v.skipZoom ? 0 : dip(v.S, (tm.start.zoom + tm.start.zoomEnd) / 2), dip(v.G, tm.finale.pullBack / 2));
}
