// くまモン。フォームの「最後の背景」で選ぶと、富士山の代わりに奥から立ち上がり、挙げた手を振る。3D と簡易表示の両方で使う。
import { RISER, clamp, smooth, smoother } from './set.js';
import { FETE } from './fete.js';

/** 絵の大きさ（元の画像の px）と、腕を回す肩の位置。絵は体と腕の2枚（tools/make-kumamon.py で作る） */
export const KUMA = { w: 281, h: 268, px: 79, py: 138 };
const images = {};
/** 絵を読み込む。選ばれたときに初めて呼ぶ */
export function kumaImages() { for (const [k, f] of [['body', 'kumamon'], ['arm', 'kumamon-arm']]) if (!images[k]) { images[k] = new Image(); images[k].src = `./assets/${f}.webp`; } return images; }
/** 立つ場所。x: 中央 / y: 絵の下端 / h: 高さ / z: 奥行き */
export const kumaSpot = (set) => (set.narrow ? { x: -0.35, y: RISER.y - 0.35, h: 7.4, z: -13.8 } : { x: -0.3, y: RISER.y - 0.35, h: 6.5, z: -13.8 });
/** 門松が現れてからの時刻 t での姿。up: 現れた度合い 0〜1 / drop: 下に隠れている量（高さに対する割合）/ turn: 腕の角度（外側が正）/ lean: 体の揺れ */
export function kumaAt(t, calm = false) {
  const [from, to] = FETE.fuji; if (calm) return { up: smooth(t, 0, 600), drop: 0, turn: 0, lean: 0 };
  const u = (t - from) / 1000, rise = clamp((t - from) / (to - from - 500)), over = 1 - Math.pow(1 - rise, 3) * (1 - 2.2 * rise), s = (t - to + 500) / 1000, on = smooth(s, 0, 0.5);      // 少し伸び上がってから落ち着く
  return { up: smoother(t, from, from + 500), drop: u < 0 ? 1 : 1 - over, turn: on * (0.2 - 0.24 * Math.cos(s * 5.6)), lean: on * 0.018 * Math.sin(s * 2.8) };
}
/** 後ろの光。黒い体の輪郭が、暗い幕に沈まないようにする */
export function kumaGlow(w = 512) {
  const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  for (const [o, k] of [[0, 'rgba(255,240,170,.95)'], [0.45, 'rgba(226,240,140,.8)'], [0.72, 'rgba(150,226,130,.34)'], [1, 'rgba(110,220,140,0)']]) q.addColorStop(o, k); g.fillStyle = q; g.fillRect(0, 0, w, w); return c;
}
