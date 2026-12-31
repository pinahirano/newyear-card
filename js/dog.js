// 4足歩行ロボットの動き。左の階段を登り、奥の段を歩き、右の階段を下りて袖へ消える。関節の位置を舞台の座標で計算し、3D と簡易表示の両方で使う。
import { RISER, STAIRS, WALK, clamp, lerp, smooth, smoother } from './set.js';
import { joint } from './robot.js';

const K = WALK.SIZE, TREAD = (STAIRS.front - RISER.z) / STAIRS.n, RISE = RISER.y / STAIRS.n, TAU = Math.PI * 2;
/** 足の付け根の高さと前後・左右の位置、足の骨1本の長さ（舞台の大きさ） */
export const DOG = { hip: 0.72 * K, half: 0.46 * K, side: 0.22 * K, bone: 0.42 * K };
const STEP = 1.12, DUTY = 0.58, FOLD = 0.5;
// 足ごとの順番。階段を下りるときも、奥の段では near の足が客席側になる
const LEGS = [{ front: false, near: true, at: 0 }, { front: true, near: true, at: 0.27 }, { front: false, near: false, at: 0.5 }, { front: true, near: false, at: 0.77 }];

/** 階段を坂とみなした高さ。体の高さと傾きに使う */
const slope = (z) => clamp((STAIRS.front - z) / TREAD + 0.5, 0, STAIRS.n) * RISE;
/** 足を置く場所。踏み板の縁を避け、その板の高さに置く */
function place(x, z) {
  const n = Math.floor((STAIRS.front - z) / TREAD); if (n < 0) return [x, 0, Math.max(z, STAIRS.front + 0.09)]; if (n >= STAIRS.n - 1) return [x, RISER.y, z];
  const near = STAIRS.front - n * TREAD; return [x, RISE * (n + 1), clamp(z, near - TREAD + 0.1, near - 0.1)];
}
/** 道筋の d まで進んだところの、胴の中心と進む向き */
function body(pts, d) {
  const at = (q) => { const i = clamp(q / pts.gap, 0, pts.length - 1.001), n = Math.floor(i), over = q < 0 ? q : Math.max(0, q - pts.total); return [lerp(pts[n][0], pts[n + 1][0], i - n) + over, lerp(pts[n][1], pts[n + 1][1], i - n)]; };
  const [x, z] = at(d), a = at(d - 0.4), b = at(d + 0.4), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x, z, fx: (b[0] - a[0]) / l, fz: (b[1] - a[1]) / l };
}
/** 体から見た位置（前 f、右 r）→ 舞台の x, z */
const out = (b, f, r) => [b.x + b.fx * f - b.fz * r, b.z + b.fz * f + b.fx * r];

/** 歩いている姿。いないときは null */
export function dogAt(run, set) {
  const { from, ms, trail } = set.dog, t = run - from; if (!(run >= 0) || t < 0 || t > ms) return null;
  const d = trail.dist(t, Math.min(trail.length - 2, trail.find(t))), b = body(trail, d);
  // 奥の段を横切る間に2回、歩き続けながら片手を上げて振る
  const wave = Math.max(...trail.waves.map((c) => { const u = t - c + 1000; return smoother(u, 0, 500) * (1 - smoother(u, 1500, 2000)); }));
  const [, zf] = out(b, DOG.half, 0), [, zb] = out(b, -DOG.half, 0), hf = slope(zf), hb = slope(zb), climb = smooth(Math.abs(hf - hb), 0.05, 0.4), hip = DOG.hip - 0.07 * climb + 0.015 * Math.sin((d / STEP) * TAU * 2), pitch = Math.atan2(hf - hb, DOG.half * 2) + 0.07 * wave, y = (hf + hb) / 2 + hip, c = Math.cos(pitch), s = Math.sin(pitch);
  const legs = LEGS.map(({ front, near, at }) => {
    const base = front ? DOG.half : -DOG.half, side = near ? DOG.side : -DOG.side, q = d / STEP + at, k = Math.floor(q), f = q - k;
    // 踏む場所は、胴がその真上を通るところに先に決めておく。着いている間は動かない
    const spot = (i) => { const o = body(trail, (i + DUTY / 2 - at) * STEP); return place(...out(o, base, side)); };
    let foot = spot(k); if (f > DUTY) { const e = (f - DUTY) / (1 - DUTY), to = spot(k + 1), m = smoother(e), up = to[1] > foot[1] + 0.01 ? smooth(e, 0, 0.45) : to[1] < foot[1] - 0.01 ? smooth(e, 0.55, 1) : m; foot = [lerp(foot[0], to[0], m), lerp(foot[1], to[1], up) + (0.17 - 0.06 * climb) * Math.sin(Math.PI * e), lerp(foot[2], to[2], m)]; }
    const [hx, hz] = out(b, base * c, side), hy = y + base * s;
    // 体の向きの面で曲げ、左右のずれは足先へ向けて少しずつ足す
    let u = (foot[0] - hx) * b.fx + (foot[2] - hz) * b.fz, w = -(foot[0] - hx) * b.fz + (foot[2] - hz) * b.fx, v = foot[1] - hy; v = -(FOLD + 0.05 * Math.log1p(Math.exp((-v - FOLD) / 0.05)));      // 足を畳みすぎると膝が跳ね上がるので、付け根から一定より近づけない
    if (front && near && wave > 0) { const a = lerp(Math.atan2(v, u), 1.85 + 0.36 * Math.sin((t / 1000) * Math.PI * 4.4), wave), r = lerp(Math.hypot(u, v), 0.8 * K, wave); u = Math.cos(a) * r; v = Math.sin(a) * r; w *= 1 - wave; }
    const [knee, end] = joint([0, 0], [u, v], DOG.bone, 1), to = ([p, h], g) => [hx + b.fx * p - b.fz * w * g, hy + h, hz + b.fz * p + b.fx * w * g];
    return { front, near, hip: [hx, hy, hz], knee: to(knee, 0.5), foot: to(end, 1) };
  });
  return { x: b.x, y, z: b.z, yaw: Math.atan2(-b.fz, b.fx), pitch, wave, legs, nod: 0.05 * Math.sin((d / STEP) * TAU), fx: b.fx, fz: b.fz };
}
