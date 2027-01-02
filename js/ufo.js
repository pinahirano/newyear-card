// 踊りの「UFO」のポーズに合わせて、空を高速で横切る UFO。1枚の絵を1度だけ描き、3D と簡易表示の両方で使う。
import { lerp, smooth } from './set.js';

/** 通り過ぎる回。[踊りの何カウント目から, 向き（右へ 1、左へ -1）]。手を頭の上へ出す瞬間に、画面の中央へ来る */
const PASSES = [[0.55, 1], [10.5, -1]], SPAN = 1.15;
/** 残像の数と、1つごとの遅れ */
export const TRAIL = 7;
const LAG = 0.022;

/** 幅1、高さ0.5 の絵。ガラスの丸屋根と、灯りの並んだ銀の円盤 */
export function ufoCanvas(w = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = w / 2; const g = c.getContext('2d'); g.scale(w / 512, w / 512); g.translate(256, 128);
  const oval = (x, y, a, b, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }, line = (y0, y1, ...s) => { const q = g.createLinearGradient(0, y0, 0, y1); s.forEach((k, i) => q.addColorStop(i / (s.length - 1), k)); return q; };
  const halo = g.createRadialGradient(0, 0, 20, 0, 0, 250); halo.addColorStop(0, 'rgba(150,255,190,.55)'); halo.addColorStop(0.5, 'rgba(90,255,150,.2)'); halo.addColorStop(1, 'rgba(60,255,130,0)'); g.save(); g.scale(1, 0.5); oval(0, 20, 250, 250, halo); g.restore();
  oval(0, 52, 62, 15, '#fff6b0');
  g.fillStyle = line(-84, 0, '#f4fffb', '#8ff0cf', '#2f9f7c'); g.beginPath(); g.ellipse(0, -8, 78, 74, 0, Math.PI, 0); g.fill(); oval(-28, -48, 14, 20, 'rgba(255,255,255,.75)');
  oval(0, 24, 128, 30, line(0, 54, '#8d9b9a', '#4b5957')); oval(0, 8, 196, 36, line(-28, 44, '#ffffff', '#dfe9e7', '#8fa3a0', '#5d706d')); oval(0, -4, 120, 17, line(-20, 12, '#f5fbf9', '#b4c5c1'));
  for (let i = -4; i <= 4; i++) { const x = i * 41, y = 15 + 13 * Math.sqrt(1 - (i / 4.9) ** 2), col = i % 2 ? '#ffe25a' : '#5dffa2'; oval(x, y, 13, 9, col + '55'); oval(x, y, 8, 6, col); oval(x - 2, y - 2, 3, 2, '#fff'); }
  return c;
}
/** いまの姿と残像（先頭が本体）。run, cue は robotsAt と同じ。x, y: 画面の中の位置（0〜1、左上が原点） / size: 画面の高さに対する幅 / turn: 傾き / alpha: 濃さ。いないときは空 */
export function ufoAt(run, set, cue, asp) {
  const { dance, count } = set.run, c = (run - dance - cue) / count, pass = run >= dance && PASSES.find(([a]) => c >= a && c < a + SPAN); if (!pass) return [];
  const n = set.narrow, size = n ? 0.34 * asp : 0.22, m = size / asp / 2 + 0.02, out = [];
  for (let i = 0; i <= TRAIL; i++) {
    const k = (c - pass[0]) / SPAN - i * LAG; if (k < 0) break;
    const u = 0.5 + 0.62 * (k - 0.5) + 1.52 * (k - 0.5) ** 3, x = lerp(-m, 1 + m, u);      // 真ん中でわずかにゆるみ、両端ほど速い
    out.push({ x: pass[1] > 0 ? x : 1 - x, y: (n ? 0.43 : 0.3) - (n ? 0.1 : 0.16) * u + 0.035 * Math.sin(u * Math.PI * 2), size: size * (i ? 0.96 : 1), turn: pass[1] * lerp(-0.1, 0.2, smooth(u)), alpha: i ? 0.26 * (1 - i / (TRAIL + 1)) : 1 });
  }
  return out;
}
