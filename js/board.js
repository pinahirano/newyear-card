// 反転フラップ式の掲示パネル。上から第1位〜第10位の10行を1枚に並べ、発表は上の行から進む。
// 1枚のキャンバスに描き、3D表示でも簡易表示でも同じ絵を使う。
import { clamp, rng } from './set.js';
import { cellsOf } from './config.js';

export const W = 1920, H = 1042;
const COLS = 18, ROWS = 10, TOP = 23, PITCH = 99.8, LEFT = 190, STEP = 93.7, CW = 88, CH = 92, SIZE = 80;
const POOL = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわアイウエオカキクケコサシスセソタチツテト春夏秋冬東西南北山川空海月火水木金土日星花鳥風雲光音色糸石竹松梅０１２３４５６７８９'];
// 名前を差し込んで COLS を超えた行は、マスの幅を詰めて1行に収める。tight はその割合
const rowY = (i) => TOP + i * PITCH, tight = (n) => Math.min(1, COLS / n), cellX = (i, n) => LEFT + i * STEP * tight(n);

export class Board {
  constructor(style) { this.style = style; this.canvas = document.createElement('canvas'); this.g = this.canvas.getContext('2d'); this.glyphs = new Map(); this.setScale(1); this.clear(); }

  setScale(k) { if (this.k === k) return; this.k = k; this.canvas.width = Math.round(W * k); this.canvas.height = Math.round(H * k); this.glyphs.clear(); this.dirty = true; }

  /** rows[0] が第1位。active はいま発表している行 */
  clear() { this.rows = Array.from({ length: ROWS }, () => ({ on: false, date: '', cells: Array.from({ length: COLS }, () => ({ from: ' ', to: ' ', at: [], seq: [' '], settle: 0 })) })); this.active = -1; this.fix = 0; this.last = -1; this.dirty = true; }

  /** 次のニュースの行をめくり始める。fix は確定までのミリ秒。戻り値は板が倒れる時刻の一覧（音に使う）。 */
  start(item, fix, { quiet = false } = {}) {
    const row = this.rows[item.rank - 1], want = cellsOf(item.headline), n = want.length, size = Math.max(COLS, n), r = rng(item.rank * 7919 + 17), ticks = [];
    row.on = true; row.date = item.date || '';
    row.cells = Array.from({ length: size }, (_, i) => {
      const from = row.cells[i]?.to ?? ' ', to = want[i] ?? ' ', settle = i < n ? fix * (0.34 + 0.66 * (n > 1 ? i / (n - 1) : 1)) : fix * (0.3 + r() * 0.12);
      if (quiet) return { from, to, at: [], seq: [to], settle: fix };
      // 最後の板から逆にたどる。止まる直前ほどゆっくり倒れる
      const at = [], first = r() * 180; let t = settle, gap = 150;
      while (t - gap > first) { t -= gap; at.unshift(t); gap = Math.max(74, gap * 0.84) + r() * 10; }
      if (!at.length) at.push(Math.max(0, settle - 120));
      const seq = [from]; for (let j = 1; j < at.length; j++) seq.push(POOL[Math.floor(r() * POOL.length)]); seq.push(to);
      at.forEach((v, j) => ticks.push({ t: at[j + 1] ?? settle, pan: cellX(i, size) / W, big: true }));
      return { from, to, at, seq, settle };
    });
    this.active = item.rank - 1; this.fix = fix; this.quiet = quiet; this.last = -1; this.dirty = true;
    return ticks.sort((a, b) => a.t - b.t);
  }

  /** 途中のタップで、すぐに確定させる */
  finish() { for (const c of this.rows[this.active]?.cells ?? []) { c.at = []; c.settle = 0; } this.dirty = true; }

  /** 発表が全部終わった。最後の行の明るさも戻す */
  end() { this.finish(); this.active = -1; this.dirty = true; }

  /** 途中を見せずに、まとめて出す */
  show(items) { for (const it of items) { this.start(it, 1, { quiet: true }); this.finish(); } this.quiet = false; }

  /** 文字の面の座標（中心が原点、幅を1とする。上が +y）→ その行の順位。行の外なら 0 */
  static rankAt(x, y) { const i = Math.floor(((H / W / 2 - y) * W - TOP) / PITCH); return Math.abs(x) <= 0.5 && i >= 0 && i < ROWS ? i + 1 : 0; }

  /** その順位の行の上端（rankAt と同じ座標） */
  static rowTop(n) { return H / W / 2 - rowY(n - 1) / W; }

  /** 1マスの文字を板ごと描いたもの。倒れる途中はこれを上下に切って使う。 */
  glyph(ch, gold) {
    const key = ch + (gold ? '*' : ''); let c = this.glyphs.get(key); if (c) return c;
    if (this.glyphs.size > 500) this.glyphs.clear();
    const { k } = this, w = Math.round(CW * k), h = Math.round(CH * k); c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2b2e3b'); q.addColorStop(0.49, '#1b1d28'); q.addColorStop(0.5, '#262936'); q.addColorStop(1, '#14161f');
    g.beginPath(); g.roundRect(0, 0, w, h, 6 * k); g.fillStyle = q; g.fill();
    if (ch.trim()) {
      g.font = `700 ${SIZE * k}px ${this.style.boardFont}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = gold ? this.style.boardRank : this.style.boardText;
      const m = g.measureText(ch), dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, small = /[、。，．,.\-ーっゃゅょぁぃぅぇぉッャュョァィゥェォ・…〜~～＿＾＇＂｀「」『』（）()]/.test(ch);
      g.fillText(ch, w / 2, h / 2 + (small ? 0 : dy), w * 0.96);
    }
    this.glyphs.set(key, c); return c;
  }

  cell(x, y, cur, next, p, gold, CW) {
    const { g } = this, a = this.glyph(cur, gold), b = this.glyph(next, gold), m = CH / 2;
    const half = (img, top, sc = 1) => { const ih = img.height / 2; if (sc <= 0.01) return; g.drawImage(img, 0, top ? 0 : ih, img.width, ih, x, top ? y + m - m * sc : y + m, CW, m * sc); };
    const shade = (top, sc, al) => { g.fillStyle = `rgba(0,0,0,${al})`; g.fillRect(x, top ? y + m - m * sc : y + m, CW, m * sc); };
    if (p <= 0 || p >= 1) { half(p >= 1 ? b : a, true); half(p >= 1 ? b : a, false); } else {
      const c = Math.cos(p * p * 0.55 * Math.PI + p * 0.45 * Math.PI);
      half(b, true); half(a, false); shade(true, 1, 0.45 * (1 - p)); shade(false, 1, 0.35 * p);
      if (c > 0) { half(a, true, c); shade(true, c, 0.3 * (1 - c)); } else { half(b, false, -c); shade(false, -c, 0.4 * (1 + c)); }
    }
    g.fillStyle = '#05060b'; g.fillRect(x, y + m - 1, CW, 2); g.fillStyle = '#ffffff1c'; g.fillRect(x, y + m + 1, CW, 1);
    g.fillStyle = '#6f7486'; g.fillRect(x - 2, y + m - 6, 4, 12); g.fillRect(x + CW - 2, y + m - 6, 4, 12);
  }

  /** 1行を描く。t は、発表中の行だけがめくり始めてからのミリ秒 */
  row(i, t) {
    const { g } = this, r = this.rows[i], y = rowY(i), now = i === this.active, gold = i === 0 || i === ROWS - 1;
    g.fillStyle = '#090a12'; g.fillRect(0, y - (PITCH - CH) / 2, W, PITCH);
    if (now) { const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#ffcf4a70'); q.addColorStop(1, '#ffcf4a24'); g.fillStyle = q; g.fillRect(8, y - 3, W - 16, CH + 6); }
    // 順位。発表中の行だけ明るくし、終わったら元の暗さに戻す
    g.globalAlpha = now ? 1 : 0.42; g.textBaseline = 'middle'; g.fillStyle = this.style.boardRank; g.textAlign = 'right'; g.font = `800 78px ${this.style.boardFont}`; g.fillText(String(i + 1), 126, y + CH / 2 + 4, 104);
    g.fillStyle = this.style.boardText; g.textAlign = 'left'; g.font = `700 40px ${this.style.boardFont}`; g.fillText('位', 134, y + CH / 2 + 16); g.globalAlpha = 1;
    const all = r.cells.length, wide = CW * tight(all);
    r.cells.forEach((c, n) => {
      const x = cellX(n, all);
      if (now && this.quiet) { const a = clamp((t - this.fix + 300) / 300); this.cell(x, y, a >= 0.5 ? c.to : c.from, ' ', 0, gold, wide); if (a > 0 && a < 1) { g.fillStyle = `rgba(20,22,31,${1 - Math.abs(a * 2 - 1)})`; g.fillRect(x, y, wide, CH); } return; }
      if (!now || !c.at.length || t >= c.settle) {
        this.cell(x, y, c.to, c.to, 0, gold, wide); const b = (t - c.settle) / 130;
        if (now && c.at.length && b < 1) { const d = 0.1 * Math.sin(b * Math.PI); g.fillStyle = `rgba(0,0,0,${d * 3})`; g.fillRect(x, y + CH / 2, wide, (CH / 2) * (1 - d)); }
        return;
      }
      let j = -1; while (j + 1 < c.at.length && c.at[j + 1] <= t) j++;
      if (j < 0) { this.cell(x, y, c.from, c.from, 0, gold, wide); return; }
      this.cell(x, y, c.seq[j], c.seq[j + 1], (t - c.at[j]) / ((c.at[j + 1] ?? c.settle) - c.at[j]), gold, wide);
    });
    // 時期を見られる行の印
    if (r.date && (!now || t >= this.fix)) { g.beginPath(); g.arc(W - 18, y + CH / 2, 7, 0, 7); g.fillStyle = '#ffcf4a'; g.fill(); }
  }

  /** t: めくり始めてからのミリ秒。描き直したら true。ふだんは発表中の行だけを描き直す */
  draw(t) {
    const end = this.fix + 170;
    if (!this.dirty && (this.active < 0 || (this.last >= end && t >= end))) return false;
    const { g, k } = this; g.setTransform(k, 0, 0, k, 0, 0);
    if (this.dirty) { g.fillStyle = '#090a12'; g.fillRect(0, 0, W, H); for (let i = 0; i < ROWS; i++) this.row(i, t); } else this.row(this.active, t);
    this.last = t; this.dirty = false; return true;
  }
}
