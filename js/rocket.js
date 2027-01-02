// ヒューマノイド2体を運ぶロケットの動き。上から奥の段へ着陸し、扉を開けて2体を降ろし、噴射して上へ飛び去る。3D と簡易表示の両方で使う。
import { DECK, clamp, smooth, smoother } from './set.js';

/** 胴の半径、まっすぐな胴の高さ、全体の高さ、扉の幅の半分と高さ */
export const ROCKET = { R: 1.3, BODY: 2.95, TALL: 5.2, DOOR: 0.68, DOOR_H: 2.78 };
/** 先端に向かって細くなる輪郭。高さ y での半径 */
export const girth = (y) => { const k = clamp((y - ROCKET.BODY) / (ROCKET.TALL - ROCKET.BODY)); return ROCKET.R * Math.pow(Math.max(0, 1 - k * k), 0.75); };

/** 動きの予定表。2体の予定表ができてから呼ぶ */
export function rocketPlan(set) {
  const close = Math.max(...set.bots.map((b) => b.clear)), go = close + 650;
  return { close, go, ms: go + 2600, sky: set.final.y + set.final.h * 0.72 };
}
const puff = (t, from, ms) => clamp((t - from) / ms);
/** 登場してからの姿。いないときは null。y: 床からの高さ / door: 扉の開き 0〜1 / flame: 噴射の強さ / dust: 床に広がる煙の進み具合 */
export function rocketAt(run, set) {
  const { close, go, ms, sky } = set.ship, { land } = DECK; if (!(run >= 0) || run > ms) return null;
  const a = 1 - clamp(run / land), b = clamp((run - go) / (ms - go)), y = run < land ? sky * Math.pow(a, 2.2) : sky * Math.pow(b, 2.4);
  const flame = run < land + 250 ? (0.75 + 0.25 * smooth(a, 0, 0.3)) * (1 - smooth(run, land - 80, land + 250)) : smooth(run, go - 450, go + 150);
  return { y, flame, door: smoother(run, land + 150, land + 700) * (1 - smoother(run, close, close + 450)), sway: 0.02 * Math.sin(run / 260) * smooth(y, 0, 3), dust: run < go - 450 ? puff(run, land - 650, 1900) : puff(run, go - 400, 2100) };
}
