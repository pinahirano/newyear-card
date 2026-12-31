// ロボットの演技のあとの場面。門松が2つ、噴射しながら奥の段へ下り、富士山の影が浮かび、花火が上がる。3D と簡易表示の両方で使う。
import { RISER, clamp, lerp, rng, smooth, smoother } from './set.js';

/** 時刻はすべて、門松が現れてからのミリ秒。land: 着陸 / fuji: 富士山が浮かぶ / fire: 最初の花火を打ち上げる / show: 締めくくりに入る前に、最低でも見せる長さ */
export const FETE = { land: 2600, lag: 220, fuji: [3000, 5200], fire: 4900, show: 13000 };
/** 門松の寸法。竹は [横, 奥行き, 太さ, 高さ] */
export const PINE = { R: 0.62, H: 0.95, tall: 3.3, bamboo: [[0, -0.1, 0.215, 3.3], [-0.31, 0.12, 0.195, 2.72], [0.3, 0.16, 0.185, 2.25]] };

/** 2つの門松の置き場所と大きさ。縦画面では、コーラスとドラムの間に、少し奥へ寄せて置く */
export const pines = (set) => (set.narrow ? [{ x: -1.22, z: -9.6, k: 0.8 }, { x: 0.42, z: -9.6, k: 0.8 }] : [{ x: -2.9, z: -8.8, k: 1 }, { x: 2.9, z: -8.8, k: 1 }]);
/** i 番目の門松の姿。y: 床からの高さ / flame: 噴射の強さ / dust: 床に広がる煙の進み具合。まだ来ていなければ null */
export function pineAt(t, i, set, calm = false) {
  if (!(t >= 0)) return null; if (calm) return { y: 0, flame: 0, sway: 0, dust: -1 };
  const { land, lag } = FETE, u = t - i * lag, sky = set.final.y + set.final.h * 0.72, a = 1 - clamp(u / land), y = sky * Math.pow(a, 2.2); if (u < 0) return null;
  return { y, flame: (0.75 + 0.25 * smooth(a, 0, 0.3)) * (1 - smooth(u, land - 80, land + 250)), sway: 0.035 * Math.sin(u / 240 + i * 2) * smooth(y, 0, 3), dust: clamp((u - land + 650) / 1900) };
}

/** 富士山。cy: 裾の高さ / w, h: 幅と高さ / z: 奥行き。rise: 浮かび上がる度合い 0〜1 */
export const fujiSpot = (set) => (set.narrow ? { x: -0.3, y: RISER.y - 1.6, w: 25, h: 8.2, z: -13.8 } : { x: 0, y: RISER.y - 1.6, w: 33, h: 7.7, z: -13.8 });
export const fujiAt = (t, calm = false) => (t >= 0 ? (calm ? smooth(t, 0, 600) : smoother(t, ...FETE.fuji)) : 0);
/** 山の輪郭。x は中央からの距離 0〜1、戻り値は高さ 0〜1。頂は平らで、裾へ向かってなだらかになる */
const slope = (x) => { const a = Math.abs(x), top = 0.042; return a < top ? 1 - 0.018 * (1 + Math.cos(x * 190)) * 0.5 : Math.pow(1 - (a - top) / (1 - top), 1.75); };
/** 富士山の影の絵。幅 w、高さは w の0.4倍で、山は下の0.3倍ぶん。上は後ろの光 */
export const FUJI = { tall: 0.4, part: 0.77 };
export function fujiCanvas(w = 1024) {
  const c = document.createElement('canvas'), h = w * FUJI.tall, m = h * FUJI.part; c.width = w; c.height = h; const g = c.getContext('2d'), N = 240, y = (x) => h - m * slope(x), path = () => { g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= N; i++) { const x = (i / N) * 2 - 1; g.lineTo((i / N) * w, y(x)); } g.lineTo(w, h); g.closePath(); };
  // 山の後ろの、夜明け前のような光
  g.save(); g.translate(w / 2, h * 0.62); g.scale(1, 0.62); const q = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.36); q.addColorStop(0, 'rgba(255,226,150,.75)'); q.addColorStop(0.45, 'rgba(190,240,150,.34)'); q.addColorStop(1, 'rgba(120,230,150,0)'); g.fillStyle = q; g.fillRect(-w / 2, -h, w, h * 2); g.restore();
  // 山の影。左右の端は、幕へ溶け込ませる
  const f = g.createLinearGradient(0, h - m, 0, h); f.addColorStop(0, '#0b2b33'); f.addColorStop(0.5, '#06201f'); f.addColorStop(1, '#03140f'); path(); g.fillStyle = f; g.fill();
  // 雪。下の縁は、尾根と沢でぎざぎざになる
  g.save(); path(); g.clip(); const r = rng(27), n = 24; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h - m * 0.7); for (let i = n; i >= 0; i--) { const x = w / 2 + ((i + (r() - 0.5) * 0.7) / n * 2 - 1) * w * 0.17, d = i % 2 ? 0.1 + r() * 0.08 : 0.17 + r() * 0.17; g.lineTo(x, h - m * (1 - d - 0.12)); } g.closePath(); const s = g.createLinearGradient(0, h - m, 0, h - m * 0.55); s.addColorStop(0, 'rgba(236,250,246,.95)'); s.addColorStop(1, 'rgba(150,200,196,.55)'); g.fillStyle = s; g.fill(); g.restore();
  // 裾には、薄いもや
  { const k = g.createLinearGradient(0, h - m * 0.62, 0, h - m * 0.12); k.addColorStop(0, 'rgba(110,210,150,0)'); k.addColorStop(1, 'rgba(110,210,150,.42)'); path(); g.fillStyle = k; g.fill(); }
  path(); g.lineWidth = w * 0.0022; g.strokeStyle = 'rgba(255,240,190,.55)'; g.stroke();
  g.globalCompositeOperation = 'destination-in'; const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.16, '#000'); e.addColorStop(0.84, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(0, 0, w, h); return c;
}

const TONES = [['255,206,96', '255,246,214'], ['255,96,120', '255,214,150'], ['110,255,150', '236,255,200'], ['120,200,255', '255,255,255'], ['214,140,255', '255,206,232'], ['255,160,70', '150,255,190']], RISE = 1000, LIFE = 2500;
/** i 発目の花火。at: 打ち上げの時刻 / x, y: 開く場所 / R: 広がる半径 */
function shell(i, narrow) {
  const r = rng(977 + i * 131), side = [-1, 1, 0, 1, -1, 0][i % 6], n = narrow;
  return { at: FETE.fire + i * 720 + r() * 260, x: n ? side * 3.4 + (r() - 0.5) * 2 : side * 7 + (r() - 0.5) * 3.4, y: n ? 11.5 + r() * 6 : (side ? 9.6 : 11.2) + r() * 2.2, R: (n ? 2.3 : 2.5) + r() * 1.1, tone: TONES[Math.floor(r() * TONES.length)], bend: (r() - 0.5) * 0.9, turn: r() * 6.28 };
}
export const FIRE_Z = -13.85, SPARKS = 78, TRAIL = 5, MAX = 6 * (SPARKS * TRAIL + 8);
/** 時刻 t に見えている火の粉を、put(x, y, 大きさ, 色 [r, g, b] 0〜255, 明るさ 0〜1) へ順に渡す。stop: これより後は打ち上げない */
export function sparks(t, stop, narrow, put) {
  if (!(t >= FETE.fire)) return; const last = Math.floor((t - FETE.fire) / 720);
  for (let i = Math.max(0, last - 6); i <= last; i++) {
    const s = shell(i, narrow), u = t - s.at; if (u < 0 || s.at > stop || u > RISE + LIFE) continue; const [A, B] = s.tone.map((c) => c.split(',').map(Number));
    if (u < RISE) { for (let j = 0; j < 8; j++) { const k = clamp((u - j * 26) / RISE), e = 1 - (1 - k) ** 2; put(s.x + s.bend * (1 - e), lerp(RISER.y, s.y, e), 0.34 * (1 - j * 0.09), [255, 224, 160], (1 - j / 8) * 0.8 * (1 - smooth(k, 0.86, 1))); } continue; }
    const age = (u - RISE) / 1000, life = LIFE / 1000;
    for (let j = 0; j < SPARKS; j++) {
      const v = 1 - (2 * (j + 0.5)) / SPARKS, a = j * 2.39996 + s.turn, ring = Math.sqrt(1 - v * v), core = j % 3 === 0, R = s.R * (core ? 0.55 : 1), dx = Math.cos(a) * ring * R, dy = v * R, c = core ? B : A;
      for (let k = 0; k < TRAIL; k++) { const q = age - k * 0.055; if (q < 0) break; const o = 1 - Math.exp(-2.9 * q), fade = 1 - smooth(age, life * 0.45, life), blink = age > 1.1 ? 0.65 + 0.35 * Math.sin(t / 34 + j * 2.1) : 1; put(s.x + dx * o, s.y + dy * o - 0.42 * q * q, (core ? 0.42 : 0.5) * (1 - k * 0.15), c, fade * blink * (1 - k * 0.19)); }
    }
  }
}
