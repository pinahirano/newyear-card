// 背景の空を横切る人工衛星。1枚の絵を1度だけ描き、3D と簡易表示の両方で使う。
import { lerp, smooth } from './set.js';

/** 幅1、高さ0.5 の絵。左右に太陽電池の板、中央に本体とアンテナ */
export function satelliteCanvas(w = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = w / 2; const g = c.getContext('2d'); g.scale(w / 512, w / 512); g.translate(256, 128);
  const box = (x, y, W, H, f) => { g.fillStyle = f; g.fillRect(x, y, W, H); };
  for (const s of [-1, 1]) for (const i of [0, 1]) {
    const x = s > 0 ? 62 + i * 92 : -62 - 86 - i * 92, f = g.createLinearGradient(x, -40, x + 86, 40); f.addColorStop(0, '#9fd8ff'); f.addColorStop(0.5, '#4f8fd0'); f.addColorStop(1, '#86c4f2');
    box(x - 2, -42, 90, 84, '#eaf6ff'); box(x, -40, 86, 80, f); g.strokeStyle = 'rgba(235,248,255,.75)'; g.lineWidth = 1.6; g.beginPath(); for (let k = 1; k < 4; k++) { g.moveTo(x + k * 21.5, -40); g.lineTo(x + k * 21.5, 40); } g.moveTo(x, 0); g.lineTo(x + 86, 0); g.stroke();
  }
  box(-250, -3, 500, 6, '#dfe9ee'); const b = g.createLinearGradient(-36, 0, 36, 0); b.addColorStop(0, '#fff3c4'); b.addColorStop(0.45, '#e8c56a'); b.addColorStop(1, '#b98d3c'); box(-36, -48, 72, 96, b); box(-36, -14, 72, 5, 'rgba(255,255,255,.6)'); box(-36, 20, 72, 4, 'rgba(90,60,20,.5)');
  g.strokeStyle = '#eef6fa'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 48); g.lineTo(0, 74); g.stroke(); g.fillStyle = '#f4fafc'; g.beginPath(); g.ellipse(0, 74, 36, 17, 0, 0, Math.PI); g.fill(); g.beginPath(); g.moveTo(0, 74); g.lineTo(0, 102); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(18, -48); g.lineTo(28, -86); g.stroke(); g.fillStyle = '#ff8a7a'; g.beginPath(); g.arc(28, -88, 6, 0, 7); g.fill();
  return c;
}
/** k: 横切る進み具合 0〜1。x, y: 画面の中の位置（0〜1、左上が原点） / size: 画面の高さに対する幅 / turn: 傾き / alpha: 濃さ。いないときは null */
export function satelliteAt(k, narrow, asp) {
  if (!(k >= 0) || k > 1) return null; const size = narrow ? 0.24 * asp : 0.17, m = size / asp / 2 + 0.01;
  return { x: lerp(-m, 1 + m, k), y: (narrow ? 0.4 : 0.31) - (narrow ? 0.07 : 0.2) * Math.sin(k * Math.PI * 0.62), size, turn: lerp(0.32, -0.12, k), alpha: 0.52 * smooth(k, 0, 0.12) * (1 - smooth(k, 0.88, 1)) };
}
