// ギターソロの弾き方。左手の押さえる位置、弦の持ち上げ、右手、体の反りを、拍から計算する。3D と簡易表示の両方で使う。
import { lerp, smooth } from './set.js';

const step = (x) => Math.floor(x) + smooth(x - Math.floor(x), 0, 0.4), wave = (x) => Math.sin(x * Math.PI * 2);
/** 16拍で1まとまり（標準の曲のソロは328拍目から始まるので、そこを頭にする）。fret: 棹の上の左手の位置（小さいほど高い音） / bend: 弦の持ち上げ 0〜1 / pick: 右手の上下 -1〜1 / arch: 体の反り 0〜1 */
export function soloAt(beat) {
  const m = (((beat - 8) % 16) + 16) % 16, pick = wave(beat * 2);
  if (m < 4) { const n = step(m * 2); return { fret: lerp(0.84, 0.36, n / 8) + 0.05 * smooth(Math.abs(wave(m)), 0, 1), bend: 0, pick, arch: 0.35 + 0.05 * m }; }      // 低いほうから駆け上がる
  if (m < 8) { const t = m - 4, up = smooth(t, 0, 0.6) * (1 - smooth(t, 3.6, 4)); return { fret: 0.36 + 0.02 * wave(t * 3) * smooth(t, 0.8, 1.6), bend: up, pick: t < 0.5 ? pick : 0.4 * wave(t / 2), arch: 0.55 + 0.45 * up }; }      // 高い音を伸ばし、弦を揺らす
  if (m < 12) return { fret: 0.36 + 0.13 * (0.5 - 0.5 * Math.cos((m - 8) * Math.PI * 4)) + 0.05 * step((m - 8) / 2), bend: 0, pick, arch: 0.45 };      // 2つの場所を細かく行き来する
  const t = m - 12; return { fret: lerp(0.46, 0.84, smooth(t, 0, 1.4)) - 0.14 * smooth(t, 2, 2.5) + 0.14 * smooth(t, 3, 3.5), bend: 0.4 * smooth(t, 2.4, 2.8) * (1 - smooth(t, 3, 3.4)), pick, arch: 0.35 + 0.2 * smooth(t, 0, 1) * (1 - smooth(t, 3, 4)) };      // 滑り下りて、低い音で締める
}
