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

// ドラムの出だし。両腕を振り上げて待ち、曲の最初の音と同時に両手で打つ。そこから1秒だけ、両腕を大きく振り上げて太鼓とシンバルを叩き回し、最後は両手でシンバルを打つ
const FILL = [[[-110, 'tomL'], [0, 'tomL'], [320, 'tomR'], [620, 'cymbal'], [960, 'cymbal'], [1330, 'cymbal']], [[-110, 'tomR'], [0, 'tomR'], [240, 'tomR'], [470, 'tomL'], [960, 'crash'], [1330, 'tomR']]];
/** t: 音楽の始まりからのミリ秒。power: 大胆に叩く度合い 0〜1 / arms: 左右のばちの行き先（from から to へ k まで進み、up だけ上がる） / hit: 体の沈み込み */
export function fillAt(t) {
  const power = smooth(t, -420, -140) * (1 - smooth(t, 1000, 1300)); if (power <= 0) return { power: 0, arms: [], hit: 0 };
  const arms = FILL.map((l) => { let i = 0; while (i < l.length - 2 && l[i + 1][0] <= t) i++; const [a, b] = [l[i], l[i + 1]], f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return { from: a[1], to: b[1], k: smooth(f, 0.15, 0.85), up: i ? Math.sin(Math.PI * f) * lerp(0.42, 0.72, smooth(b[0] - a[0], 280, 480)) : 0.6 * Math.cos(f * Math.PI / 2) }; });
  return { power, arms, hit: 1 - Math.min(1, (arms[0].up + arms[1].up) / 0.7) };
}
