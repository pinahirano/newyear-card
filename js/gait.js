// ヒューマノイドの、道筋と足の運び。道筋に沿って進む時刻と、足を着く場所を先に決めておき、着いている足は動かさない。
import { RISER, STAIRS, clamp, lerp, smooth, smoother } from './set.js';

export const TREAD = (STAIRS.front - RISER.z) / STAIRS.n;
const RISE = RISER.y / STAIRS.n;
/** 階段を坂とみなした高さ。体の高さと傾きに使う */
export const slope = (z) => clamp((STAIRS.front - z) / TREAD + 0.5, 0, STAIRS.n) * RISE;
/** 足を置く場所。踏み板の縁を避け、その板の高さに置く */
export function place(x, z) {
  const n = Math.floor((STAIRS.front - z) / TREAD); if (n < 0) return [x, 0, Math.max(z, STAIRS.front + 0.09)]; if (n >= STAIRS.n - 1) return [x, RISER.y, z];
  const near = STAIRS.front - n * TREAD; return [x, RISE * (n + 1), clamp(z, near - TREAD + 0.1, near - 0.1)];
}
/** 円弧の点。角度は π の何倍か */
export const arc = (cx, cz, r, a, b) => Array.from({ length: 25 }, (_, i) => { const t = lerp(a, b, i / 24) * Math.PI; return [cx + Math.cos(t) * r, cz + Math.sin(t) * r]; });

const GAP = 0.05;
/** 折れ線から道筋を作る。pace(x, z): そこでの速さ / stop: 終わりで止まるか / brake: 加速と減速の強さ */
export function trail(raw, pace, { stop = false, soft = 14, brake = 4.4 } = {}) {
  const pts = []; let left = 0; for (let i = 1; i < raw.length; i++) { const [a, b] = [raw[i - 1], raw[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = left; for (; d < l; d += GAP) pts.push([lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)]); left = d - l; }
  pts.push(raw.at(-1));
  const n = pts.length, total = (n - 1) * GAP, want = pts.map(([x, z]) => pace(x, z)), start = (s) => Math.sqrt(brake * Math.max(0, s)) + 0.12, time = [0];
  for (let i = 1; i < n; i++) { let v = 0; for (let k = -soft; k <= soft; k++) v += want[clamp(i + k, 0, n - 1)] / (2 * soft + 1); v = Math.min(v, start((i - 0.5) * GAP), stop ? start(total - (i - 0.5) * GAP) : 99); time.push(time[i - 1] + (GAP / v) * 1000); }
  const pos = (d) => { const q = d / GAP, i = clamp(Math.floor(q), 0, n - 2), k = q - i; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; };
  return {
    pts, total, time, ms: time[n - 1], pos,
    /** 体の中心と進む向き */
    at(d, w = 0.3) { const [x, z] = pos(d), a = pos(d - w), b = pos(d + w), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x, z, fx: (b[0] - a[0]) / l, fz: (b[1] - a[1]) / l }; },
    dist(t) { if (t >= time[n - 1]) return total; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (time[m] <= t) a = m; else b = m; } return (a + clamp((t - time[a]) / (time[b] - time[a]))) * GAP; },
    /** 条件に合う最初の点の時刻 */
    when(ok) { return time[pts.findIndex(ok)]; },
  };
}
/** 足の予定表。cycle(z): 1周期に進む距離 / lags: 足ごとのずれ（場所で変えてよい） / duty: 1周期のうち着いている割合 / shift: 全体のずれ */
export function footfalls(tr, { cycle, lags, duty, shift = 0, stop = false }) {
  const ph = [0]; for (let i = 1; i < tr.pts.length; i++) ph.push(ph[i - 1] + GAP / cycle((tr.pts[i][1] + tr.pts[i - 1][1]) / 2));
  const n = ph.length, all = ph[n - 1], phase = (d) => { const q = d / GAP, i = clamp(Math.floor(q), 0, n - 2); return lerp(ph[i], ph[i + 1], q - i); };
  const back = (p) => { let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (ph[m] <= p) a = m; else b = m; } return (a + (p - ph[a]) / (ph[b] - ph[a])) * GAP; }, zAt = (p) => tr.pos(clamp(back(p), 0, tr.total))[1];
  const legs = lags.map((lag) => {
    const list = [{ d: 0, on: -1e9, off: 0 }];
    for (let i = 0; i < all + 3; i++) { let c = i; for (let k = 0; k < 8; k++) c = i + shift - lag(zAt(c)); const D = duty(zAt(c)); if (c < 0.45 || (stop && c > all - 0.35)) continue; list.push({ d: back(c), on: c - D / 2, off: c + D / 2 }); }
    list[0].off = list[1] ? clamp(list[1].on - 0.45, 0, 9) : 0; if (stop) { const o = list.at(-1); list.push({ d: tr.total, on: Math.min(all, o.off + 0.45), off: 1e9 }); }
    return list;
  });
  return {
    phase,
    /** その足がいまどこにあるか。spot(d): 体が d にあるときの足の置き場所 */
    foot(leg, p, spot, high) {
      const l = legs[leg]; let i = 0; while (i < l.length - 1 && l[i + 1].on <= p) i++;
      const a = spot(l[i].d), next = l[i + 1]; if (!next || p <= l[i].off) return a;
      const e = clamp((p - l[i].off) / (next.on - l[i].off)), b = spot(next.d), m = smoother(e), up = b[1] > a[1] + 0.01 ? smooth(e, 0, 0.45) : b[1] < a[1] - 0.01 ? smooth(e, 0.6, 1) : m;
      return [lerp(a[0], b[0], m), lerp(a[1], b[1], up) + high * Math.sin(Math.PI * e), lerp(a[2], b[2], m)];
    },
  };
}
