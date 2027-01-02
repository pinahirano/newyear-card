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

/** ヒューマノイドの、バック転1回転で進む距離とミリ秒、退場のときに何倍の速さで回るか、体の大きさ、手前で並ぶ奥行きと、中央からの横の距離 */
export const PASS = { STRIDE: 2.8, SPIN: 1000, FAST: 1.8, SIZE: 1.42, LANE: 2.4, GAP: 1.5 };
/** ロケットが着陸する場所（奥の段の奥行き）、2体が横へ曲がる奥行き、着陸するまでの時間、1体目が歩き出す時刻 */
export const DECK = { z: -8.6, front: -5.55, land: 2600, out: 3250 };
const WIDER = 1.28;
/** 画面の縦横比に合わせた、パネルの置き場所と3つの構図。h はパネルの面で画面に入る高さ。 */
export function solveSet(asp) {
  const narrow = asp < 1, board = { x: 0, y: narrow ? 8.4 : 7.0 };
  const full = BOARD.h + BOARD.sign, mid = board.y + BOARD.sign / 2, top = mid + full / 2;      // 看板を含めたパネルの高さと中心
  const wideH = Math.max(narrow ? 17 : 13.2, (narrow ? 13.4 : 19) / asp);
  const zoomH = Math.max(full / 0.84, BOARD.w / 0.965 / asp);
  const finalH = wideH * (narrow ? 0.92 : 1.08);
  const finalY = (narrow ? 5.6 : top + 0.75 - wideH / 2) + (narrow ? 1 : 0.6), near = finalH / (finalH - (PASS.LANE - BOARD.z) * TAN2);      // near: 手前の通り道が、パネルの面の何倍に見えるか
  const danceH = finalH * (narrow ? 0.98 : 0.84), wideY = narrow ? 5.6 : top + 0.75 - wideH / 2, bottom = board.y - BOARD.h / 2;
  return {
    narrow, board, kit: narrow ? 2.1 : 6.81, chorus: narrow ? -3.6 : CHORUS.x, lift: Math.max(wideY + wideH * 0.56, wideY + 1 + finalH / 2) - bottom + 0.5,      // これだけ上げると画面の外に隠れる
    conga: narrow ? 4.6 : 9.08,      // ドラムの外側
    // ロボットの通り道。half: 画面の外までの横の距離 / dip: 足元が入るようにカメラを下げる量 / up: ロケットの横の位置 / lane: 階段を下りる横の位置
    // run（時刻の表）は、parade.js がここへ書き足す
    // wider: 縦画面で、階段を下りる間に何倍の広さまで引くか
    wider: narrow ? WIDER : 1, half: ((finalH * asp) / 2 / near) * (narrow ? WIDER : 1) + 1.7, dip: Math.max(0, finalY - (finalH / 2 - 0.5) / near), up: narrow ? -0.15 : 0, lane: narrow ? 5.8 : 6.5,
    // 羊の入場。edge: 奥行き z で、体が画面の外に隠れる横の位置 / enter: 手前の床が入るようにカメラを下げる量
    edge: (z) => { const D = (wideH * 1.12) / TAN2; return (wideH * 0.56 * asp * (D - (z - BOARD.z))) / D + 1.1; }, enter: Math.max(0, wideY - (wideH / 2 - 0.45) * (1 - (7.7 * TAN2) / wideH)),
    wide: { x: 0, y: wideY, h: wideH },
    zoom: { x: board.x, y: mid - zoomH * (narrow ? 0.03 : 0.015), h: zoomH },
    final: { x: 0, y: finalY, h: finalH },
    // 踊りの間の構図。手前の2体の足元が入る高さまで寄る
    dance: { x: 0, y: lerp(finalY, (danceH - (PASS.LANE - BOARD.z) * TAN2) / 2 - 0.4, narrow ? 0.6 : 1), h: danceH },
  };
}
/** 奥の袖の壁。右側の輪郭 [x, y]（左側は左右反対）と奥行き。wallY: 縦画面では、ロゴが入るように少し高くする */
export const WALL = { z: -11.6, line: [[4.3, 5.4], [8.2, 8.3], [30, 8.7], [30, 2.8], [4.3, 2.8]] };
export const wallY = (y, narrow) => (narrow ? 2.8 + (y - 2.8) * 1.28 : y);
/** 壁に控えめに描く、左の Asteria のロゴと右の題字。x: 中心までの横の距離 / w: 横幅 / tall: 横幅に対する高さ / rows: 画像の上から使う割合（題字は「2027」を除く） */
export function wallMarks(narrow) {
  const [x, y, w] = narrow ? [5.95, 6.3, 1.95] : [9.5, 6.95, 3.9];
  return [{ src: 'asteria.png', x: -x, y, w, tall: 0.277, rows: 1 }, { src: 'title.png?v=2', x, y, w: w * 1.05, tall: 292 / 1289, rows: 292 / 484 }];
}
export const MARK = { color: '#d9ffe2', alpha: 0.32 };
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
  const q = mix(p, set.final, smoother(G, 0, fi.pullBack)), { back, end } = set.run, low = smoother(v.run, back, back + 1700) * (1 - smoother(v.run, end - 1000, end));
  const off = smoother(v.run, back - 1700, back + 300) * (1 - smoother(v.run, end - 1100, end));      // 縦画面では、階段が入るように少し引く
  const near = v.near ?? 0; if (!(v.run >= 0 || near > 0)) return q;
  const shot = { ...q, y: q.y - set.dip * Math.max(v.run >= 0 ? low : 0, near), h: q.h * lerp(1, set.wider, Math.max(v.run >= 0 ? off : 0, near)) }, { dance, leave } = set.run, close = v.run >= 0 ? smoother(v.run, dance - 700, dance + 800) * (1 - smoother(v.run, leave - 900, leave + 300)) : 0;
  return close > 0 ? mix(shot, set.dance, close) : shot;      // near: 羊のあいさつの間も、同じだけ手前を映す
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

/** ドローンが現れる所。奥のステージの後ろの縁（画面上の位置）で、楽団に重ならない中央の範囲。edge より下は床に隠れて見えない */
export function launchPad(pose, w, h, set) {
  const a = project(pose, w, h, Math.max(-3.8, set.chorus + CHORUS.gap + 1), RISER.y, -13), b = project(pose, w, h, Math.min(3.8, set.kit - 1.4), RISER.y, -13);
  return { x: (a.x + b.x) / 2, half: (b.x - a.x) / 2, edge: a.y, s: a.s };
}
/** バスドラの皮に書く名前。3D と簡易表示の両方で使う */
export const DRUM_NAME = 'Pina';
export function drumName(px = 256) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.translate(px / 2, px / 2); g.rotate(-0.1); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#0b6b34';
  g.font = `italic 800 ${px * 0.36}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`; const m = g.measureText(DRUM_NAME), k = Math.min(1, (px * 0.76) / m.width); g.scale(k, k); g.fillText(DRUM_NAME, -px * 0.01, px * 0.12); g.fillRect(-m.width * 0.42, px * 0.19, m.width * 0.84, px * 0.025); return c;
}
