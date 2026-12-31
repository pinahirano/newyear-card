// 金と銀の紙吹雪。3D表示でも簡易表示でも、画面に重ねた同じキャンバスへ描く。
import { clamp, smooth } from './set.js';
const COLORS = ['#ffd766', '#fff1b8', '#e9edf7', '#c9d2e6', '#ffb93a', '#7dff9a'];
export class Confetti {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.bits = []; this.max = 420; }
  resize(w, h, dpr) { Object.assign(this, { w, h }); this.dpr = Math.min(dpr, 1.5); this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr); }
  clear() { this.bits = []; }
  /** n 枚を降らせる。burst なら左右の下から打ち上げる */
  add(now, n, burst = false) {
    const R = Math.random;
    for (let i = 0; i < n && this.bits.length < this.max; i++) {
      const side = i % 2 ? 1 : -1;
      this.bits.push({ at: now + R() * (burst ? 160 : 900), x: burst ? (side < 0 ? 0.02 : 0.98) : R(), y: burst ? 0.86 : -0.04, vx: burst ? -side * (0.1 + R() * 0.62) : (R() - 0.5) * 0.06, vy: burst ? -(0.75 + R() * 0.75) : 0.1 + R() * 0.07, s: 0.6 + R() * 0.7, a: R() * 9, w: 2 + R() * 5, c: COLORS[Math.floor(R() * COLORS.length)], burst });
    }
  }
  draw(now) {
    const { g, w, h } = this; if (!this.bits.length) { if (this.used) { this.used = false; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); } return; }
    this.used = true; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, w, h); const u = clamp(Math.min(w, h) * 0.013, 5, 11);
    this.bits = this.bits.filter((b) => {
      const t = (now - b.at) / 1000; if (t < 0) return true;
      // 空気抵抗で初速が消えたあと、一定の速さで落ちる
      const k = b.burst ? (1 - Math.exp(-2.2 * t)) / 2.2 : t, x = (b.x + b.vx * k + Math.sin(t * 1.8 + b.a) * 0.018) * w, y = (b.y + b.vy * k + (b.burst ? 0.13 * Math.max(0, t - 0.25) : 0)) * h;
      if (y > h + 20 || t > 14) return false;
      const flip = Math.cos(t * b.w + b.a), ang = b.a + t * (b.w - 4) * 0.5;
      g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = (0.55 + 0.45 * Math.abs(flip)) * (1 - smooth(y / h, 0.85, 1.02)); g.fillStyle = b.c; g.fillRect(-u * b.s * 0.5, -u * b.s * 0.8 * flip, u * b.s, u * b.s * 1.6 * flip); g.restore(); return true;
    });
  }
}
