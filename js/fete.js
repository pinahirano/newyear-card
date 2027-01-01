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
export const fujiSpot = (set) => (set.narrow ? { x: -0.3, y: RISER.y - 0.3, w: 25, h: 6.9, z: -13.8 } : { x: 0, y: RISER.y - 0.3, w: 31, h: 6.4, z: -13.8 });
export const fujiAt = (t, calm = false) => (t >= 0 ? (calm ? smooth(t, 0, 600) : smoother(t, ...FETE.fuji)) : 0);
/** 富士山の絵。幅 w、高さは w の0.4倍で、山は下の0.77倍ぶん。上は後ろの光 */
export const FUJI = { tall: 0.4, part: 0.77 };
/** なめらかな乱数の模様。0〜1 */
function noise(seed) {
  const r = rng(seed), T = new Float32Array(65536); for (let i = 0; i < T.length; i++) T[i] = r(); const at = (i, j) => T[((j & 255) << 8) | (i & 255)];
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = at(i, j), q = at(i, j + 1); return (p + (at(i + 1, j) - p) * a) * (1 - b) + (q + (at(i + 1, j + 1) - q) * a) * b; };
}
/** 山の地形を計算し、左上からの朝の光を当てて正面から描く。尾根と沢は頂から放射状に走り、雪は沢に沿って低くまで残る */
function mountain(W, M) {
  const n = noise(27), N = 190, top = 0.036, c = document.createElement('canvas'), H = M + 6; c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H), D = img.data;
  const Z = Float32Array.from({ length: N }, (_, j) => 1.02 * Math.pow(1 - j / (N - 1), 1.6) - 0.02), hs = new Float32Array(W * N), vs = new Float32Array(W * N);      // Z: 手前から奥へ。頂の近くほど細かい
  for (let i = 0; i < W; i++) {
    const x = (i / (W - 1)) * 2 - 1;
    for (let j = 0; j < N; j++) {
      const z = Z[j], r = Math.hypot(x, z); if (r >= 1) continue; const t0 = Math.atan2(z + 0.02, x), th = t0 + 0.13 * (n(r * 4, 3 + t0 * 2.2) - 0.5) + 0.035 * (n(r * 15, 60 + t0 * 6) - 0.5), k = clamp((r - top) / (1 - top));
      let v = 0, amp = 0.5; for (const [f, d] of [[4.6, 1.8], [10.5, 3.6], [22, 7], [44, 15]]) { v += amp * (1 - Math.abs(2 * n(th * f + 40, r * d + f) - 1)) * (f < 30 ? 1 : smooth(r, 0.16, 0.5)); amp *= 0.55; }      // 尾根 1 〜 沢 0
      const rough = n(x * 34, z * 34) * 0.65 + n(x * 80, z * 80) * 0.35, rim = 1 - 0.022 * n(th * 2.2 + 9, 5) - 0.01 * n(th * 9, 1);
      hs[i * N + j] = rim * Math.pow(1 - k, 1.95) + (v - 0.55) * 0.125 * smooth(r, 0.03, 0.26) * Math.pow(1 - r, 1.3) + (rough - 0.5) * 0.012 * (1 - r); vs[i * N + j] = v + (rough - 0.5) * 0.35;
    }
  }
  const px = 2 / (W - 1), L = [-0.79, 0.42, 0.44], out = [0, 0, 0], prev = [0, 0, 0];
  for (let i = 0; i < W; i++) {
    const l = Math.max(0, i - 1) * N, q = Math.min(W - 1, i + 1) * N, o = i * N; let high = 0; prev.fill(0);
    for (let j = 1; j < N; j++) {
      const h = hs[o + j]; if (h <= 0) continue; const nx = -((hs[q + j] - hs[l + j]) / (2 * px)) * 0.95, nz = -((hs[o + j] - hs[o + j - 1]) / (Z[j] - Z[j - 1])) * 0.95, len = Math.hypot(nx, 1, nz), sun = Math.max(0, (nx * L[0] + L[1] + nz * L[2]) / len), v = vs[o + j];
      const snow = smooth(h + (0.56 - v) * 0.42, 0.44, 0.53), wood = 1 - smooth(h + (v - 0.5) * 0.14, 0.14, 0.27), haze = 0.62 * (1 - smooth(h, 0, 0.3)), sky = 0.5 + 0.5 / len;
      for (let m = 0; m < 3; m++) { const rock = [0.115, 0.118, 0.165][m] * (0.7 + 0.6 * v), body = rock + ([0.045, 0.105, 0.085][m] - rock) * wood, base = body + ([0.86, 0.9, 0.95][m] - body) * snow, lit = base * ([0.25, 0.34, 0.46][m] * sky + [1.02, 0.86, 0.66][m] * sun); out[m] = 255 * Math.pow(Math.min(1, lit + ([0.1, 0.27, 0.19][m] - lit) * haze), 1 / 2.2); }
      const y = h * M; if (y > high) { for (let t = Math.floor(high); t <= y && t < H; t++) { const u = clamp((t - high) / Math.max(1, y - high)), d = ((H - 1 - t) * W + i) * 4; for (let m = 0; m < 3; m++) D[d + m] = prev[m] + (out[m] - prev[m]) * u; D[d + 3] = 255 * Math.min(1, y - t + 0.001 + (t < high ? 1 : 0)); } high = y; }
      for (let m = 0; m < 3; m++) prev[m] = out[m];
    }
  }
  g.putImageData(img, 0, 0); return c;
}
export function fujiCanvas(w = 1400) {
  const c = document.createElement('canvas'), h = Math.round(w * FUJI.tall), m = Math.round(h * FUJI.part); c.width = w; c.height = h; const g = c.getContext('2d');
  // 山の後ろの、夜明け前のような光
  g.save(); g.translate(w / 2, h * 0.62); g.scale(1, 0.62); const q = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.36); q.addColorStop(0, 'rgba(255,214,150,.62)'); q.addColorStop(0.45, 'rgba(200,232,160,.28)'); q.addColorStop(1, 'rgba(120,230,150,0)'); g.fillStyle = q; g.fillRect(-w / 2, -h, w, h * 2); g.restore();
  const k = mountain(w, m); g.drawImage(k, 0, h - k.height);
  // 山腹にたなびく薄い雲
  const r = rng(5); for (let i = 0; i < 26; i++) { const x = w * (0.16 + 0.68 * r()), y = h - m * (0.1 + 0.2 * r()), a = w * (0.05 + 0.09 * r()); g.save(); g.translate(x, y); g.scale(1, 0.09 + 0.05 * r()); const e = g.createRadialGradient(0, 0, 0, 0, 0, a); e.addColorStop(0, 'rgba(214,240,224,.2)'); e.addColorStop(1, 'rgba(214,240,224,0)'); g.fillStyle = e; g.fillRect(-a, -a, a * 2, a * 2); g.restore(); }
  g.globalCompositeOperation = 'destination-in'; const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.16, '#000'); e.addColorStop(0.84, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(0, 0, w, h); return c;
}

const TONES = [['255,206,96', '255,246,214'], ['255,96,120', '255,214,150'], ['110,255,150', '236,255,200'], ['120,200,255', '255,255,255'], ['214,140,255', '255,206,232'], ['255,160,70', '150,255,190']], RISE = 1000, LIFE = 2500;
/** i 発目の花火。at: 打ち上げの時刻 / x, y: 開く場所 / R: 広がる半径 */
function shell(i, narrow) {
  const r = rng(977 + i * 131), side = [-1, 1, 0, 1, -1, 0][i % 6], n = narrow;
  return { at: FETE.fire + i * 720 + r() * 260, x: n ? side * 3.4 + (r() - 0.5) * 2 : side * 7 + (r() - 0.5) * 3.4, y: n ? 11.5 + r() * 6 : (side ? 9.6 : 11.2) + r() * 2.2, R: (n ? 2.3 : 2.5) + r() * 1.1, tone: TONES[Math.floor(r() * TONES.length)], bend: (r() - 0.5) * 0.9, turn: r() * 6.28 };
}
/** from より後、to までに鳴る花火の音を put(名前, { gain, rate, pan }) へ渡す。絵と同じ予定表から作る。打ち上げの音は2発に1回 */
export function booms(from, to, stop, narrow, put) {
  const first = Math.max(0, Math.floor((from - FETE.fire - RISE) / 720) - 1), last = Math.floor((to - FETE.fire) / 720);
  for (let i = first; i <= last; i++) {
    const s = shell(i, narrow); if (s.at > stop) continue; const o = { gain: 0.65 + 0.35 * clamp((s.R - 2.3) / 1.3), rate: 1.12 - 0.2 * clamp((s.R - 2.3) / 1.3) + 0.03 * (i % 3), pan: clamp(s.x / (narrow ? 7 : 13), -0.7, 0.7) };
    if (i % 2 === 0 && s.at > from && s.at <= to) put('rise', { ...o, rate: 1 }); if (s.at + RISE > from && s.at + RISE <= to) put('burst', o);
  }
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
