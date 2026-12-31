// 3D描画を使えない環境向けの簡易描画。操作と演出の順序は本編と同じ。
import { BOARD, RISER, RING, STAIRS, clamp, lerp, smooth, smoother, solveSet, cameraPose, boardLift, project } from './set.js';
import { Board, W as BW, H as BH } from './board.js';
import { signCanvas } from './sign.js';

export class Stage2D {
  constructor(canvas, config, { reduced }) { this.c = canvas; this.g = canvas.getContext('2d'); this.tm = config.timingMs; this.style = config.style; this.reduced = reduced; this.board = new Board(config.style); this.board.setScale(0.7); this.mouth = { x: 0, y: 0 }; }
  async prepare() {}
  lower() { return false; }
  raise() { return false; }
  setSign(t) { this.sign = signCanvas(t, this.style); }
  resize(w, h, dpr) { Object.assign(this, { w, h }); this.dpr = Math.min(dpr, 2); this.c.width = w * this.dpr; this.c.height = h * this.dpr; this.sets = solveSet(w / h); }
  render(v) {
    const { g, w, h, tm, sets } = this, { S, G, F, now } = v, st = tm.start, fi = tm.finale, calm = this.reduced, time = calm ? 0 : now / 1000;
    const p = this.pose = cameraPose(sets, v, tm), P = (x, y, z) => project(p, w, h, x, y, z), lit = S < 0 ? 0 : smooth(S, st.lights, st.lights + 1500), end = G < 0 ? 0 : smoother(G, 0, fi.signature), flash = F < 0 ? 0 : smooth(F, 0, 70) * (1 - smooth(F, 160, 1100));
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const on = 0.16 + 0.84 * lit, rgb = (R, G_, B) => `rgb(${R * on | 0},${G_ * on | 0},${B * on | 0})`, hz = P(0, RISER.y, -14).y;
    g.fillStyle = rgb(6, 70, 34); g.fillRect(0, 0, w, h);
    // 奥の幕の色の雲
    g.globalCompositeOperation = 'lighter'; for (const [i, c] of ['60,190,70', '150,190,30', '20,170,130', '50,160,60', '130,180,40'].entries()) { const x = w * (0.5 + 0.46 * Math.sin(i * 1.9 + time * 0.13)), y = hz * (0.45 + 0.35 * Math.cos(i * 2.3 + time * 0.1)), R = Math.max(w, h) * 0.34, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},${0.26 * on})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, w, hz + 2); } g.globalCompositeOperation = 'source-over';
    const poly = (pts, c) => { g.beginPath(); for (const [x, y, z] of pts) { const q = P(x, y, z); g.lineTo(q.x, q.y); } g.closePath(); g.fillStyle = c; g.fill(); };
    for (const s of [-1, 1]) poly([[4.3, 5.4], [8.2, 8.3], [30, 8.7], [30, 2.8], [4.3, 2.8]].map(([x, y]) => [x * s, y, -11.6]), rgb(8, 92, 44));
    poly([[-22, RISER.y, -12], [22, RISER.y, -12], [22, RISER.y, RISER.z], [-22, RISER.y, RISER.z]], rgb(24, 110, 62)); poly([[-22, RISER.y, RISER.z], [22, RISER.y, RISER.z], [22, 0, RISER.z], [-22, 0, RISER.z]], rgb(10, 66, 36)); poly([[-40, 0, RISER.z], [40, 0, RISER.z], [40, 0, 9], [-40, 0, 9]], rgb(26, 120, 70));
    const sh = RISER.y / STAIRS.n, sd = (STAIRS.front - RISER.z) / STAIRS.n; for (const s of [-1, 1]) for (let i = STAIRS.n - 1; i >= 0; i--) { const z = STAIRS.front - i * sd, a = s * STAIRS.x, b = s * (STAIRS.x + STAIRS.w), y = sh * (i + 1); poly([[a, y, z], [b, y, z], [b, y - sh, z], [a, y - sh, z]], rgb(38, 128, 78)); poly([[a, y, z], [b, y, z], [b, y - 0.06, z], [a, y - 0.06, z]], rgb(214, 255, 176)); }
    const open = G < 0 ? 0 : smooth(G, fi.gate - 250, fi.gate + 500), ring = (k, drop = false) => Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, S_ = Math.sin(a); return [Math.cos(a) * RING.rx * k * (drop ? 1.14 : 1), drop ? 0 : RING.y + S_ * RING.rise * k, RING.z - S_ * RING.rz * k + (drop ? 0.55 : 0)]; });
    const low = ring(1, true).slice(24), up = ring(1).slice(24).reverse(); poly([...low, ...up], '#020b06'); poly(ring(1), open ? `rgb(${lerp(130, 235, open) | 0},255,${lerp(110, 200, open) | 0})` : rgb(120, 225, 110)); poly(ring(RING.inner), rgb(14, 74, 42));
    // グランドピアノの影絵
    const pz = RING.z, pb = '#040806'; poly([[0.05, 1.05, pz], [2.6, 1.05, pz], [2.6, 1.4, pz], [0.05, 1.4, pz]], pb); poly([[0.05, 1.45, pz], [0.05, 2.35, pz], [1.0, 2.35, pz], [1.8, 2.0, pz], [2.6, 1.85, pz], [2.6, 1.45, pz]], pb); for (const x of [0.2, 2.3]) poly([[x, 0.3, pz], [x + 0.16, 0.3, pz], [x + 0.16, 1.1, pz], [x, 1.1, pz]], pb); poly([[-1.1, 0.8, pz], [-0.45, 0.8, pz], [-0.45, 0.95, pz], [-1.1, 0.95, pz]], pb); for (const x of [-1.05, -0.56]) poly([[x, 0.3, pz], [x + 0.06, 0.3, pz], [x + 0.06, 0.8, pz], [x, 0.8, pz]], pb);
    const dot = (q, r, i, n) => { const on = clamp(0.35 + 0.65 * lit * (0.5 + 0.5 * Math.sin(6.28 * (i / 6 - time * 0.75))) + flash * 0.5); g.globalAlpha = on; g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(q.x, q.y, Math.max(1.2, q.s * r), 0, 7); g.fill(); g.globalAlpha = 1; };
    // パネル
    const lift = boardLift(sets, v, tm), by = sets.board.y + lift;
    if (lift < sets.lift - 0.01) {
      for (const x of [-3.3, 3.3]) { const a = P(x, by + BOARD.h / 2, BOARD.z); g.fillStyle = '#b98a2e'; g.fillRect(a.x - a.s * 0.06, 0, a.s * 0.12, Math.max(0, a.y)); }
      const o = P(sets.board.x, by, BOARD.z), rect = (W, H, y, r, c) => { g.beginPath(); g.roundRect(o.x - (W * o.s) / 2, o.y - (y + H / 2) * o.s, W * o.s, H * o.s, r * o.s); g.fillStyle = c; g.fill(); };
      rect(BOARD.w, BOARD.h, 0, 0.22, '#d29a35'); rect(BOARD.w - 0.16, BOARD.h - 0.16, 0, 0.18, '#12131d'); const sy = BOARD.h / 2 + BOARD.sign / 2; rect(5.6, BOARD.sign - 0.12, sy, 0.41, '#d29a35'); rect(5.48, BOARD.sign - 0.24, sy, 0.35, '#0a5a2c');
      if (this.sign) g.drawImage(this.sign, o.x - 2.45 * o.s, o.y - (sy + 0.356) * o.s, 4.9 * o.s, 0.713 * o.s);
      this.board.draw(v.B, v.done); const fw = BOARD.faceW * o.s, fh = (fw * BH) / BW; g.drawImage(this.board.canvas, o.x - fw / 2, o.y - fh / 2, fw, fh); const dim = 0.5 * (1 - lit); if (dim > 0) { g.fillStyle = `rgba(1,8,4,${dim})`; g.fillRect(o.x - fw / 2, o.y - fh / 2, fw, fh); }
      const X = BOARD.w / 2 - 0.19, Y = BOARD.h / 2 - 0.19; for (let i = 0; i < 34; i++) { const x = lerp(-X, X, i / 33); dot(P(x + sets.board.x, by + Y, BOARD.z), 0.055, i); dot(P(x + sets.board.x, by - Y, BOARD.z), 0.055, -i); } for (let i = 1; i < 17; i++) { const y = lerp(-Y, Y, i / 17); dot(P(sets.board.x - X, by + y, BOARD.z), 0.055, i); dot(P(sets.board.x + X, by + y, BOARD.z), 0.055, -i); }
    }
    this.mouth = P(0, 1.6, RING.z); if (open) { const m = this.mouth, R = 6 * m.s, q = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, R); q.addColorStop(0, `rgba(200,255,170,${0.55 * open})`); q.addColorStop(1, 'rgba(120,255,120,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
  }
}
