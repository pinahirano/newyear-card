// オープニング「謹ガ・シンネン 2027」。題字の後ろで、緑の光がサーチライトのように動く。
// 3D表示でも簡易表示でも、舞台の上に重ねた同じキャンバスへ描く。
import { clamp, lerp, smooth } from './set.js';

const sprite = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const disc = (stops) => sprite(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [o, c] of stops) r.addColorStop(o, c); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });

// 十字の光: 基準の位置（画面の割合）、動く幅、速さ、ずれ、大きさ
const FLARES = [[0.64, 0.24, 0.3, 0.13, 0.42, 0, 1], [0.27, 0.78, 0.22, 0.12, 0.33, 2.1, 0.72], [0.74, 0.84, 0.2, 0.09, 0.51, 4.2, 0.46], [0.42, 0.1, 0.34, 0.07, 0.27, 1.2, 0.4]];
// サーチライト: 根元の位置（割合）、向きの中心と振れ幅（度）、速さ、ずれ
const BEAMS = [[0.06, 1.06, 28, 30, 0.62, 0], [0.94, 1.06, -28, 30, 0.55, 1.4], [0.32, 1.08, -8, 34, 0.47, 3.1], [0.68, 1.08, 8, 34, 0.7, 4.4]];
const BOKEH = [[0.18, 0.12, 0.09, '#6fc21c'], [0.78, 0.81, 0.085, '#6fc21c'], [0.32, 0.98, 0.09, '#9bff70'], [0.32, 0.045, 0.014, '#59d63a'], [0.27, 0.1, 0.01, '#8dff6a'], [0.375, 0.01, 0.011, '#b6ff9a'], [0.41, 0.87, 0.013, '#59d63a'], [0.18, 0.71, 0.008, '#8dff6a']];

export class Opening {
  constructor(canvas, { reduced }) {
    this.canvas = canvas; this.g = canvas.getContext('2d'); this.reduced = reduced; this.title = new Image(); this.title.src = new URL('../assets/title.png?v=2', import.meta.url).href;
    this.glow = disc([[0, '#ffffff'], [0.05, '#e9ffd8'], [0.13, '#7dff5a'], [0.28, '#1fd42a99'], [0.55, '#0a7a1433'], [1, '#00400000']]);
    this.haze = disc([[0, '#10d21ccc'], [0.35, '#07891188'], [0.7, '#03440822'], [1, '#00200000']]);
    this.soft = BOKEH.map((b) => disc([[0, b[3]], [0.72, b[3]], [1, b[3] + '00']]));
    this.ray = sprite(1024, 32, (g, w, h) => {
      const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.abs(x / (w - 1) * 2 - 1), Y = Math.abs(y / (h - 1) * 2 - 1), a = Math.pow(1 - X, 1.4) * Math.exp(-Math.pow(Y / (0.12 + 0.2 * (1 - X)), 2)), hot = Math.pow(1 - X, 7) * Math.exp(-Y * Y * 30), i = (y * w + x) * 4; d.data[i] = 90 + 165 * hot; d.data[i + 1] = 255; d.data[i + 2] = 60 + 195 * hot; d.data[i + 3] = 255 * Math.min(1, a); } g.putImageData(d, 0, 0);
    });
    // 光の筋。左端が根元で、先へ行くほど広く淡い
    this.beam = sprite(512, 256, (g, w, h) => {
      const d = g.createImageData(w, h); for (let x = 0; x < w; x++) { const t = x / (w - 1), half = 0.05 + 0.95 * t; for (let y = 0; y < h; y++) { const Y = Math.abs(y / (h - 1) * 2 - 1) / half, a = Y < 1 ? Math.pow(1 - Y * Y, 1.6) * Math.pow(1 - t, 1.1) * (0.35 + 0.65 * Math.min(1, t * 8)) : 0, i = (y * w + x) * 4; d.data[i] = 70; d.data[i + 1] = 255; d.data[i + 2] = 80; d.data[i + 3] = 175 * a; } } g.putImageData(d, 0, 0);
    });
  }
  async prepare() { try { await this.title.decode(); } catch { /* 題字を読めないときは文字で描く */ } }
  resize(w, h, dpr) {
    Object.assign(this, { w, h }); this.dpr = Math.min(dpr, 1.5); this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    const a = 1289 / 484, tw = w < h ? w * 0.94 : Math.min(w * 0.74, h * 0.56 * a); this.box = { w: tw, h: tw / a, x: w / 2, y: h * (w < h ? 0.44 : 0.47) };
  }
  /** 上の宛名と下の案内の間に題字を収める（低い横長の画面では縮める） */
  fit(top, bottom) {
    const b = this.box, k = Math.min(1, (bottom - top) / b.h); b.w *= k; b.h *= k; b.y = clamp(b.y, top + b.h / 2, Math.max(top + b.h / 2, bottom - b.h / 2));
  }
  /** 題字の下端（px）。この下に案内の文字を置く */
  get bottom() { return this.box.y + this.box.h / 2; }

  /** 戻り値: 舞台が見え始めているか */
  draw(v, tm) {
    const st = tm.start, { T, S } = v, { g, w, h, canvas } = this, out = S < 0 ? 0 : smooth(S, st.reveal, st.reveal + 900);
    if (out >= 1) { if (canvas.style.display !== 'none') canvas.style.display = 'none'; return true; }
    canvas.style.display = ''; canvas.style.opacity = 1 - out;
    const calm = this.reduced, sec = calm ? 1.3 : T / 1000 + (S > 0 ? 1.7 * Math.pow(Math.min(S, st.reveal + 900) / 1000, 1.35) : 0), M = Math.max(w, h), u = Math.min(w, h * 1.78), come = smooth(T, 0, tm.scene.intro);
    const hit = S < 0 || calm ? 0 : smooth(S, st.title - 60, st.title + 40) * (1 - smooth(S, st.title + 60, st.title + 900));
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    const put = (img, x, y, W, H, a, rot = 0) => { if (a <= 0.004) return; g.save(); g.globalAlpha = clamp(a); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(img, -W / 2, -H / 2, W, H); g.restore(); };
    const { box } = this, power = S < 0 ? 0.75 : lerp(0.75, 1, smooth(S, 0, 500));
    // 題字の後ろの緑のもや
    put(this.haze, box.x + Math.sin(sec * 0.5) * box.w * 0.12, box.y + box.h * 0.12, box.w * 1.15, box.h * 0.62, (0.75 + 0.25 * Math.sin(sec * 0.9)) * come + hit * 0.4); put(this.haze, box.x, box.y + box.h * 0.6, box.w * 0.8, box.h * 0.4, 0.55 * come);
    BOKEH.forEach(([x, y, r], i) => { const R = r * u * 1.35; put(this.soft[i], (x + 0.012 * Math.sin(sec * 0.3 + i)) * w, (y + 0.015 * Math.cos(sec * 0.26 + i * 2)) * h, R * 1.6, R * 1.6, (0.55 + 0.25 * Math.sin(sec * 0.7 + i * 1.9)) * come); });
    for (const [x, y, mid, amp, sp, ph] of BEAMS) {
      const a = ((mid + amp * Math.sin(sec * sp + ph)) * Math.PI) / 180, L = Math.hypot(w, h) * 1.15; g.save(); g.globalAlpha = clamp(come * power * 0.8 + hit * 0.2); g.translate(x * w, y * h); g.rotate(a - Math.PI / 2); g.drawImage(this.beam, 0, -L * 0.13, L, L * 0.26); g.restore();
    }
    for (const [x, y, ax, ay, sp, ph, size] of FLARES) {
      const fx = (x + ax * (Math.sin(sec * sp + ph) - Math.sin(ph)) * 0.8) * w, fy = (y + ay * Math.sin(sec * sp * 1.6 + ph * 1.7)) * h, tw = 0.86 + 0.14 * Math.sin(sec * 2.3 + ph * 3), k = size * (1 + hit * 0.6) * u, rot = Math.PI / 4 + 0.3 * Math.sin(sec * sp * 0.8 + ph);
      const a = come * power * tw; for (const q of [0, Math.PI / 2]) put(this.ray, fx, fy, k * 0.95, k * 0.036, a, rot + q); put(this.glow, fx, fy, k * 0.3, k * 0.3, a);
    }
    // 題字。確定の一打で少し大きくなり、最後は手前へ抜ける
    const z = lerp(1.06, 1, come) * (1 + hit * 0.035 + (calm ? 0 : out * 0.35)), W = box.w * z, H = box.h * z;
    if (hit) put(this.haze, box.x, box.y, W * 1.3, H * 1.6, hit * 0.7);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = come;
    if (this.title.naturalWidth) g.drawImage(this.title, box.x - W / 2, box.y - H / 2, W, H);
    else { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 900 ${W * 0.15}px sans-serif`; g.fillText('謹ガ・シンネン', box.x, box.y - H * 0.2, W); g.fillText('2027', box.x, box.y + H * 0.28, W); }
    g.globalAlpha = 1; return S >= st.reveal - 200;
  }
}
