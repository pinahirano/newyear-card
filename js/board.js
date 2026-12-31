// 反転フラップ式の掲示パネル。1枚のキャンバスに描き、3D表示でも簡易表示でも同じ絵を使う。
import { clamp, rng } from './set.js';
import { splitHeadline } from './lettering.js';

export const W = 1600, H = 868;
const COLS = 10, DATE = 6;
const POOL = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわアイウエオカキクケコサシスセソタチツテト春夏秋冬東西南北山川空海月火水木金土日星花鳥風雲光音色糸石竹松梅0123456789'];
const DIGITS = [...'0123456789'];

const SLOTS = [];
for (let i = 0; i < 2; i++) SLOTS.push({ part: 'rank', x: 176 + i * 152, y: 46, w: 144, h: 252, size: 190 });
for (let i = 0; i < DATE; i++) SLOTS.push({ part: 'date', x: 998 + i * 92, y: 166, w: 85, h: 132, size: 74 });
for (let r = 0; r < 2; r++) for (let i = 0; i < COLS; i++) SLOTS.push({ part: 'head', x: 50 + i * 150, y: 344 + r * 240, w: 142, h: 228, size: 128 });

export class Board {
  constructor(style) { this.style = style; this.canvas = document.createElement('canvas'); this.g = this.canvas.getContext('2d'); this.glyphs = new Map(); this.setScale(1); this.clear(); }

  setScale(k) { if (this.k === k) return; this.k = k; this.canvas.width = Math.round(W * k); this.canvas.height = Math.round(H * k); this.glyphs.clear(); this.dirty = true; }

  clear() { this.cells = SLOTS.map(() => ({ from: ' ', to: ' ', at: [], seq: [' '], settle: 0 })); this.done = 0; this.fix = 0; this.last = -1; this.dirty = true; }

  /** 次のニュースをめくり始める。fix は確定までのミリ秒。戻り値は板が倒れる時刻の一覧（音に使う）。 */
  start(item, fix, { quiet = false } = {}) {
    const lines = splitHeadline(item.headline, COLS), date = [...(item.date || '')].slice(0, DATE), rank = String(item.rank).padStart(2, ' ');
    const want = [...rank, ...Array.from({ length: DATE }, (_, i) => date[i - (DATE - date.length)] ?? ' '), ...[0, 1].flatMap((r) => Array.from({ length: COLS }, (_, i) => lines[r]?.[i] ?? ' '))];
    const r = rng(item.rank * 7919 + 17), heads = want.slice(8).map((c, i) => (c.trim() ? i : -1)).filter((i) => i >= 0), ticks = [];
    this.cells = SLOTS.map((s, i) => {
      const from = this.cells[i].to, to = want[i]; let settle;
      if (s.part === 'rank') settle = fix * (0.24 + 0.05 * i);
      else if (s.part === 'date') settle = fix * (0.36 + 0.018 * (i - 2));
      else { const k = heads.indexOf(i - 8); settle = k < 0 ? fix * (0.42 + r() * 0.08) : fix * (0.52 + 0.48 * (heads.length > 1 ? k / (heads.length - 1) : 1)); }
      if (quiet) return { from, to, at: [], seq: [to], settle: fix };
      // 最後の板から逆にたどる。止まる直前ほどゆっくり倒れる
      const at = [], first = r() * 180; let t = settle, gap = 150;
      while (t - gap > first) { t -= gap; at.unshift(t); gap = Math.max(74, gap * 0.84) + r() * 10; }
      if (!at.length) at.push(Math.max(0, settle - 120));
      const pool = s.part === 'rank' ? DIGITS : POOL, seq = [from]; for (let j = 1; j < at.length; j++) seq.push(pool[Math.floor(r() * pool.length)]); seq.push(to);
      at.forEach((v, j) => ticks.push({ t: at[j + 1] ?? settle, pan: s.x / W, big: s.part !== 'date' }));
      return { from, to, at, seq, settle };
    });
    this.fix = fix; this.quiet = quiet; this.last = -1; this.dirty = true; this.rank = item.rank;
    return ticks.sort((a, b) => a.t - b.t);
  }

  /** 途中のタップで、すぐに確定させる */
  finish() { for (const c of this.cells) { c.at = []; c.settle = 0; } this.dirty = true; }

  /** 1文字を板ごと描いたもの。倒れる途中はこれを上下に切って使う。 */
  glyph(ch, s) {
    const key = ch + s.part; let c = this.glyphs.get(key); if (c) return c;
    if (this.glyphs.size > 500) this.glyphs.clear();
    const { k } = this, w = Math.round(s.w * k), h = Math.round(s.h * k); c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2b2e3b'); q.addColorStop(0.49, '#1b1d28'); q.addColorStop(0.5, '#262936'); q.addColorStop(1, '#14161f');
    g.beginPath(); g.roundRect(0, 0, w, h, 9 * k); g.fillStyle = q; g.fill();
    if (ch.trim()) {
      g.font = `700 ${s.size * k}px ${this.style.boardFont}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = s.part === 'rank' ? this.style.boardRank : this.style.boardText;
      const m = g.measureText(ch), dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, small = /[、。，．,.\-ーっゃゅょぁぃぅぇぉッャュョァィゥェォ・…〜~「」『』（）()]/.test(ch);
      g.fillText(ch, w / 2, h / 2 + (small ? 0 : dy), w * 0.96);
    }
    this.glyphs.set(key, c); return c;
  }

  cell(s, cur, next, p) {
    const { g } = this, { x, y, w, h } = s, a = this.glyph(cur, s), b = this.glyph(next, s), m = h / 2;
    const half = (img, top, sc = 1) => { const ih = img.height / 2; if (sc <= 0.01) return; g.drawImage(img, 0, top ? 0 : ih, img.width, ih, x, top ? y + m - m * sc : y + m, w, m * sc); };
    const shade = (top, sc, al) => { g.fillStyle = `rgba(0,0,0,${al})`; g.fillRect(x, top ? y + m - m * sc : y + m, w, m * sc); };
    if (p <= 0 || p >= 1) { half(p >= 1 ? b : a, true); half(p >= 1 ? b : a, false); } else {
      const c = Math.cos(p * p * 0.55 * Math.PI + p * 0.45 * Math.PI);
      half(b, true); half(a, false); shade(true, 1, 0.45 * (1 - p)); shade(false, 1, 0.35 * p);
      if (c > 0) { half(a, true, c); shade(true, c, 0.3 * (1 - c)); } else { half(b, false, -c); shade(false, -c, 0.4 * (1 + c)); }
    }
    g.fillStyle = '#05060b'; g.fillRect(x, y + m - 2, w, 4); g.fillStyle = '#ffffff22'; g.fillRect(x, y + m + 2, w, 1.5);
    g.fillStyle = '#6f7486'; g.fillRect(x - 3, y + m - 9, 6, 18); g.fillRect(x + w - 3, y + m - 9, 6, 18);
  }

  /** t: めくり始めてからのミリ秒。描き直したら true。 */
  draw(t, done = this.done) {
    const end = this.fix + 170;
    if (!this.dirty && this.last >= end && t >= end && done === this.done) return false;
    this.last = t; this.done = done; this.dirty = false;
    const { g, k } = this; g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#090a12'; g.fillRect(0, 0, W, H);
    g.fillStyle = this.style.boardText; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 104px ${this.style.boardFont}`; g.fillText('第', 106, 178); g.fillText('位', 548, 178);
    // 右上の10個のランプ: 発表済みの数だけ灯る
    for (let i = 0; i < 10; i++) { const x = 1024 + i * 55, on = i < done; g.beginPath(); g.arc(x, 96, 15, 0, 7); g.fillStyle = on ? '#ffcf4a' : '#2b2413'; g.fill(); if (on) { g.beginPath(); g.arc(x - 4, 92, 5, 0, 7); g.fillStyle = '#fff6d8'; g.fill(); } }
    SLOTS.forEach((s, i) => {
      const c = this.cells[i];
      if (this.quiet) { const a = clamp((t - this.fix + 300) / 300); this.cell(s, a >= 0.5 ? c.to : c.from, ' ', 0); if (a > 0 && a < 1) { g.fillStyle = `rgba(20,22,31,${1 - Math.abs(a * 2 - 1)})`; g.fillRect(s.x, s.y, s.w, s.h); } return; }
      if (!c.at.length || t >= c.settle) {
        this.cell(s, c.to, c.to, 0); const b = (t - c.settle) / 130;
        if (c.at.length && b < 1) { const d = 0.1 * Math.sin(b * Math.PI); g.fillStyle = `rgba(0,0,0,${d * 3})`; g.fillRect(s.x, s.y + s.h / 2, s.w, s.h / 2 * (1 - d)); }
        return;
      }
      let j = -1; while (j + 1 < c.at.length && c.at[j + 1] <= t) j++;
      if (j < 0) { this.cell(s, c.from, c.from, 0); return; }
      this.cell(s, c.seq[j], c.seq[j + 1], (t - c.at[j]) / ((c.at[j + 1] ?? c.settle) - c.at[j]));
    });
    return true;
  }
}
