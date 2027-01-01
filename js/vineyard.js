// 葡萄畑。フォームの「最後の背景」で選ぶと、富士山の代わりに浮かび、実った葡萄がときどき輝く。3D と簡易表示の両方で使う。
import { RISER, clamp, rng } from './set.js';
import { FETE } from './fete.js';

/** 絵の大きさ（px） */
export const VINE = { w: 1600, h: 540 };
/** 置く場所。x: 中央 / y: 絵の下端 / h: 高さ（幅は絵の比率どおり）/ z: 奥行き */
export const vineSpot = (set) => (set.narrow ? { x: -0.35, y: RISER.y - 0.3, h: 8, z: -13.8 } : { x: 0, y: RISER.y - 1.05, h: 6.9, z: -13.8 });

let image;
/** 絵を読み込む。選ばれたときに初めて呼ぶ。絵は tools/make-vineyard.html で描く */
export function vineImage() { if (!image) { image = new Image(); image.src = './assets/vineyard.webp'; } return image; }
const { w: W, h: H } = VINE;
/** 手前の枝。中央が高く、左右へ下がる */
export const cane = (x) => H * (0.1 + 0.12 * ((x - W / 2) / (W / 2)) ** 2) + 5 * Math.sin(x / 57);
/** 手前の枝に下がる房。x, y: 付け根 / s: 長さ / k: 形の番号 / a: 傾き / back: 奥の列 */
export const BUNCHES = (() => {
  const r = rng(61), out = []; for (const back of [true, false]) for (let x = back ? 40 : 66; x < W - 40; x += (back ? 70 : 74) + r() * 46) out.push({ x, y: cane(x) + (back ? 26 : 6) + r() * 30, s: (back ? 92 : 112) + r() * (back ? 40 : 62), k: Math.floor(r() * 6), a: (r() - 0.5) * 0.24, back });
  return out;
})();

/** 輝き。細い十字の光と、中心の丸い光 */
export function glintCanvas(w = 128) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), m = w / 2; c.width = c.height = w; g.translate(m, m);
  for (const [a, l, t] of [[0, 1, 0.055], [Math.PI / 2, 1, 0.055], [Math.PI / 4, 0.42, 0.05], [-Math.PI / 4, 0.42, 0.05]]) { g.save(); g.rotate(a); g.scale(l, t); const q = g.createRadialGradient(0, 0, 0, 0, 0, m); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,248,224,.75)'); q.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = q; g.fillRect(-m, -m, w, w); g.restore(); }
  const q = g.createRadialGradient(0, 0, 0, 0, 0, m * 0.36); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,236,255,.6)'); q.addColorStop(1, 'rgba(220,170,255,0)'); g.fillStyle = q; g.fillRect(-m, -m, w, w); return c;
}
const EVERY = 1800, LAST = 800; export const GLINTS = 3;
/** 時刻 t に輝いている粒。put(番号, 横, 縦, 大きさ, 明るさ, 回転)。横は絵の中央から右へ、縦は下端から上へ、単位は絵の高さ */
export function glints(t, set, put) {
  const from = FETE.fuji[1], last = Math.floor((t - from) / EVERY), reach = set.narrow ? 350 : 460, list = BUNCHES.filter((b) => !b.back && Math.abs(b.x - W / 2) < reach);
  for (let i = Math.max(0, last - 1); i <= last; i++) { const r = rng(311 + i * 97), u = (t - from - i * EVERY - r() * 900) / LAST; let j = Math.floor(r() * list.length); if (!(u > 0 && u < 1)) continue; const b = list[(j + i * 5) % list.length], k = Math.sin(Math.PI * u) ** 1.5, d = b.s * (0.25 + 0.35 * r()), x = b.x + (r() - 0.5) * b.s * 0.26 - Math.sin(b.a) * d; put(i % GLINTS, (x - W / 2) / H, 1 - (b.y + d) / H, (0.24 + 0.1 * r()) * (0.5 + 0.5 * k), clamp(k), 0.5 * (u - 0.5)); }
}
