// ヒューマノイドの後を歩く、4足歩行ロボットの動き。横から見た平面の関節の位置を計算し、3D と簡易表示の両方で使う。
// x は進む向き、y は床からの高さ。原点は胴の真下の床。
import { WALK, lerp, smoother } from './set.js';
import { joint } from './robot.js';

/** 足の付け根の高さと前後の位置、足の骨1本の長さ */
export const DOG = { hip: 0.72, half: 0.46, bone: 0.42 };
const STEP = 1.1, DUTY = 0.62, WAVES = [0.33, 0.67], WAVE = 2600;
// 足ごとの順番。front: 前足 / near: 客席側。客席側の前足を振る
const LEGS = [{ front: false, near: true, at: 0 }, { front: true, near: true, at: 0.27 }, { front: false, near: false, at: 0.5 }, { front: true, near: false, at: 0.77 }];

/** 歩いている姿。いないときは null */
export function dogAt(run, set) {
  const { from, ms, half } = set.dog, t = run - from; if (!(run >= 0) || t < 0 || t > ms) return null;
  // 横切る間に2回、歩き続けながら片手を上げて振る
  const wave = Math.max(...WAVES.map((c) => { const u = t - c * ms + WAVE / 2; return smoother(u, 0, 600) * (1 - smoother(u, WAVE - 600, WAVE)); }));
  const gone = (t / 1000) * WALK.SPEED, step = gone / STEP, bob = 0.014 * Math.sin(step * Math.PI * 4), pitch = 0.07 * wave;
  const legs = LEGS.map(({ front, near, at }) => {
    const f = (step + at) % 1, down = f < DUTY, k = down ? f / DUTY : (f - DUTY) / (1 - DUTY), reach = STEP * DUTY, base = (front ? 1 : -1) * DOG.half;
    const hip = [base * Math.cos(pitch), DOG.hip + bob + base * Math.sin(pitch)]; let foot = [base + reach * (down ? 0.5 - k : smoother(k) - 0.5), down ? 0 : 0.17 * Math.sin(Math.PI * k)];
    if (front && near && wave > 0) {
      // 付け根を中心に、前を回して頭の横まで上げ、左右に振る
      const dx = foot[0] - hip[0], dy = foot[1] - hip[1], a = lerp(Math.atan2(dy, dx), 1.85 + 0.36 * Math.sin((t / 1000) * Math.PI * 4.4), wave), r = lerp(Math.hypot(dx, dy), 0.8, wave); foot = [hip[0] + Math.cos(a) * r, hip[1] + Math.sin(a) * r];
    }
    const [knee, end] = joint(hip, foot, DOG.bone, 1); return { front, near, hip, knee, foot: end };
  });
  return { x: gone - half, y: DOG.hip + bob, pitch, wave, legs, nod: 0.05 * Math.sin(step * Math.PI * 2) };
}
