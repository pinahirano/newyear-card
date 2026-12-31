// 左右から打ち上げる紙吹雪と、天井から降る雪。3D表示でも簡易表示でも、画面に重ねた同じキャンバスへ描く。
import { clamp, smooth } from './set.js';
const COLORS = ['#ffd766', '#fff1b8', '#e9edf7', '#c9d2e6', '#ffb93a', '#7dff9a'];
export class Confetti {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.bits = []; this.max = 640; }
  resize(w, h, dpr) { Object.assign(this, { w, h }); this.dpr = Math.min(dpr, 1.5); this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr); }
  clear() { this.bits = []; }
  /** 雪を n 粒降らせる。大きい粒ほど手前にあるように、速く落とす */
  snow(now, n) {
    const R = Math.random;
    for (let i = 0; i < n && this.bits.length < this.max; i++) { const k = R() ** 2; this.bits.push({ snow: true, at: now + R() * 1300, x: R() * 1.1 - 0.05, vy: 0.078 + 0.05 * k + R() * 0.012, r: 0.22 + 0.5 * k, sway: 0.006 + R() * 0.014, f: 0.5 + R() * 0.8, a: R() * 9, o: 0.55 + R() * 0.4 }); }
  }
  /** 縁のやわらかい雪の粒 */
  get flake() {
    if (this.dot) return this.dot; const c = this.dot = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'), k = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    k.addColorStop(0, '#fff'); k.addColorStop(0.42, '#fffffff0'); k.addColorStop(0.7, '#eef8ff70'); k.addColorStop(1, '#eef8ff00'); g.fillStyle = k; g.fillRect(0, 0, 48, 48); return c;
  }
  /** 紙吹雪 n 枚を、左右の下から打ち上げる */
  burst(now, n) {
    const R = Math.random;
    for (let i = 0; i < n && this.bits.length < this.max; i++) {
      const side = i % 2 ? 1 : -1;
      this.bits.push({ at: now + R() * 160, x: side < 0 ? 0.02 : 0.98, y: 0.86, vx: -side * (0.1 + R() * 0.62), vy: -(0.75 + R() * 0.75), s: 0.6 + R() * 0.7, a: R() * 9, w: 2 + R() * 5, c: COLORS[Math.floor(R() * COLORS.length)] });
    }
  }
  draw(now) {
    const { g, w, h } = this; if (!this.bits.length) { if (this.used) { this.used = false; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); } return; }
    this.used = true; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, w, h); const u = clamp(Math.min(w, h) * 0.013, 5, 11);
    this.bits = this.bits.filter((b) => {
      const t = (now - b.at) / 1000; if (t < 0) return true;
      if (b.snow) {
        const y = (b.vy * t - 0.03) * h, d = u * b.r * 2.6; if (y > h + 20) return false;
        g.globalAlpha = b.o * (1 - smooth(y / h, 0.88, 1.02)); g.drawImage(this.flake, (b.x + Math.sin(t * b.f + b.a) * b.sway) * w - d / 2, y - d / 2, d, d); g.globalAlpha = 1; return true;
      }
      // 空気抵抗で初速が消えたあと、一定の速さで落ちる
      const k = (1 - Math.exp(-2.2 * t)) / 2.2, x = (b.x + b.vx * k + Math.sin(t * 1.8 + b.a) * 0.018) * w, y = (b.y + b.vy * k + 0.13 * Math.max(0, t - 0.25)) * h;
      if (y > h + 20 || t > 14) return false;
      const flip = Math.cos(t * b.w + b.a), ang = b.a + t * (b.w - 4) * 0.5;
      g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = (0.55 + 0.45 * Math.abs(flip)) * (1 - smooth(y / h, 0.85, 1.02)); g.fillStyle = b.c; g.fillRect(-u * b.s * 0.5, -u * b.s * 0.8 * flip, u * b.s, u * b.s * 1.6 * flip); g.restore(); return true;
    });
  }
}
