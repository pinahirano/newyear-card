// 3D描画を使えない環境向けの簡易描画。操作と演出の順序は本編と同じ。
import { MARK, WALL, wallMarks, wallY, launchPad, drumName, BOARD, CHORUS, DECK, PASS, WALK, guitarBody, PIANO, pianoOutline, RISER, RING, STAIRS, clamp, lerp, smooth, smoother, solveSet, cameraPose, boardLift, project } from './set.js';
import { HIP, foot, playing, walkAt } from './entrance.js';
import { morphAt, robotAt } from './robot.js';
import { dogAt } from './dog.js';
import { ROCKET, girth, rocketAt } from './rocket.js';
import { FIRE_Z, FUJI, fujiAt, fujiCanvas, fujiSpot, pineAt, pines, sparks } from './fete.js';
import { VINE, glintCanvas, glints, vineImage, vineSpot } from './vineyard.js';
import { KUMA, kumaAt, kumaGlow, kumaImages, kumaSpot } from './kumamon.js';
import { parade } from './parade.js';
import { fillAt, soloAt } from './solo.js';
import { closingAt } from './closing.js';
import { satelliteAt, satelliteCanvas } from './satellite.js';
import { Board, W as BW, H as BH } from './board.js';
import { signCanvas } from './sign.js';

/** 簡易表示の羊。q は腰の位置と、1単位あたりの px。hands は腰からの位置（単位）で、手前に描く */
function sheep(g, q, { beat, bow, hands, side = 0, shades = false, feet, prop, sing = 0, nod = 0 }) {
  const s = q.s * 1.35, hop = 0.03 * Math.abs(Math.sin(Math.PI * beat)), w = 0.05 * Math.sin((Math.PI * beat) / 2), at = (x, y) => [q.x + x * s, q.y - (y + hop) * s];
  const dot = (x, y, a, c, b = a) => { g.fillStyle = c; g.beginPath(); g.ellipse(...at(x, y), a * s, b * s, 0, 0, 7); g.fill(); }, limb = (x0, y0, x1, y1) => { g.strokeStyle = '#e3bd98'; g.lineWidth = 0.14 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(...at(x0, y0)); g.lineTo(...at(x1, y1)); g.stroke(); dot(x1, y1, 0.09, '#3b2a22'); };
  for (const [x, y] of feet) limb(x * 0.6, 0.1, x, y - hop);
  const cloud = (x, y, a, b, n, k) => { for (let i = 0; i < n; i++) { const t = (i / n) * 6.283; dot(x + Math.cos(t) * a, y + Math.sin(t) * b, k, '#dfe9dc'); } dot(x, y, a + k * 0.5, '#fbfbf2', b + k * 0.5); };
  // nod: おじぎの深さ。正面から見るので、頭が下がって手前に来る
  cloud(w, 0.42 - 0.04 * nod, 0.33, 0.38 - 0.1 * nod, 11, 0.15); const hx = w * 2 + side * 0.14, hy = 1.06 - 0.66 * nod, fy = hy - 0.12 * nod;
  for (const d of [-1, 1]) dot(hx + d * 0.32, hy, 0.15, '#e3bd98', 0.07); cloud(hx, hy + 0.12, 0.2, 0.17, 8, 0.1); dot(hx + side * 0.05, fy - 0.02, 0.2, '#efc9a4', 0.23 - 0.1 * nod); dot(hx + side * 0.09, fy - 0.11, 0.13, '#f6d7b8', 0.1); if (nod > 0.5) cloud(hx, hy + 0.1, 0.19, 0.12, 8, 0.1);
  if (nod > 0.5) { /* 目は見えない */ } else if (shades) { for (const d of [-1, 1]) dot(hx + d * 0.09, hy + 0.05, 0.085, '#15110f', 0.06); } else for (const d of [-1, 1]) dot(hx + side * 0.08 + d * 0.085, hy + 0.05, 0.032, '#15110f', 0.045);
  for (const d of [-1, 1]) { dot(hx + side * 0.1 + d * 0.035, fy - 0.09, 0.014, '#15110f'); if (nod < 0.3) dot(w + d * 0.09, 0.77, 0.09, bow, 0.06); } if (sing && nod < 0.3) dot(hx, hy - 0.16, 0.055, '#7a1f24', 0.055 * sing);
  prop?.(at, s); hands.forEach(([x, y], i) => limb((i ? 1 : -1) * 0.3 + w, 0.68, x, y));
}

/** 羊と同じ姿勢の、ヒューマノイドの姿 */
function android(g, q, { beat, bow, hands, side = 0, feet, prop }) {
  const s = q.s * 1.35, hop = 0.03 * Math.abs(Math.sin(Math.PI * beat)), w = 0.05 * Math.sin((Math.PI * beat) / 2), at = (x, y) => [q.x + x * s, q.y - (y + hop) * s], hx = w * 2 + side * 0.14;
  const dot = (x, y, a, c, b = a) => { g.fillStyle = c; g.beginPath(); g.ellipse(...at(x, y), a * s, b * s, 0, 0, 7); g.fill(); }, limb = (x0, y0, x1, y1) => { g.strokeStyle = '#dfe7e4'; g.lineWidth = 0.13 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(...at(x0, y0)); g.lineTo(...at(x1, y1)); g.stroke(); dot(x1, y1, 0.08, '#23282c'); };
  for (const [x, y] of feet) limb(x * 0.6, 0.1, x, y - hop); dot(0, 0.02, 0.2, '#f1f5f3', 0.13); dot(w * 0.5, 0.24, 0.13, '#23282c', 0.17); dot(w, 0.54, 0.3, '#f1f5f3', 0.27); dot(hx * 0.8, 0.84, 0.07, '#23282c', 0.1);
  dot(hx, 1.08, 0.21, '#f1f5f3', 0.25); dot(hx + side * 0.05, 1.08, 0.165, '#050a0c', 0.14); for (const d of [-1, 1]) { dot(hx + side * 0.07 + d * 0.065, 1.1, 0.028, '#7dffd8', 0.036); dot(w + d * 0.09, 0.77, 0.09, bow, 0.06); }
  prop?.(at, s); hands.forEach(([x, y], i) => limb((i ? 1 : -1) * 0.3 + w, 0.68, x, y));
}

/** 門松1つ。3D の門松（js/kadomatsu.js）を正面から写した絵を置く。原点は底の中央、k は1単位あたりの px。絵の範囲は横 -1.2〜1.2、高さ -0.5〜3.9 */
function kadomatsu(g, img, k, flip) { if (!img.complete || !img.naturalWidth) return; g.save(); g.scale(flip, 1); g.drawImage(img, -1.2 * k, -3.9 * k, 2.4 * k, 4.4 * k); g.restore(); }

export class Stage2D {
  constructor(canvas, config, { reduced }) { this.c = canvas; this.g = canvas.getContext('2d'); this.tm = config.timingMs; this.style = config.style; this.reduced = reduced; this.board = new Board(config.style); this.board.setScale(0.7); this.pine = new Image(); this.pine.src = './assets/kadomatsu.webp'; }
  setBackdrop(id) { this.backdrop = id; if (id === 'kumamon') this.bear = kumaImages(); if (id === 'vineyard') this.vine = vineImage(); }
  /** 葡萄畑と、粒の輝き */
  vineyard(P, t, peak, calm) {
    const g = this.g, o = vineSpot(this.sets), q = P(o.x, o.y - 0.9 * (1 - peak), o.z), H = o.h * q.s, W = (H * VINE.w) / VINE.h; this.star ??= glintCanvas();
    g.globalAlpha = peak; g.drawImage(this.vine, q.x - W / 2, q.y - H, W, H); if (!calm) { g.save(); g.globalCompositeOperation = 'lighter'; glints(t, this.sets, (i, x, y, s, a, turn) => { g.save(); g.translate(q.x + x * H, q.y - y * H); g.rotate(-turn); g.globalAlpha = a; g.drawImage(this.star, (-s * H) / 2, (-s * H) / 2, s * H, s * H); g.restore(); }); g.restore(); } g.globalAlpha = 1;
  }
  /** くまモン。後ろの光、体、腕の順に描く */
  kumamon(P, t, peak, calm) {
    const g = this.g, o = kumaSpot(this.sets), p = kumaAt(t, calm), q = P(o.x, o.y, o.z), H = o.h * q.s, k = H / KUMA.h, R = H * 1.05, { body, arm } = this.bear; this.halo ??= kumaGlow();
    g.globalAlpha = peak; g.drawImage(this.halo, q.x - R, q.y - H * 0.55 - R, R * 2, R * 2); if (!body.naturalWidth || !arm.naturalWidth) { g.globalAlpha = 1; return; }
    g.globalAlpha = calm ? p.up : 1; g.save(); g.translate(q.x, q.y + p.drop * H); g.rotate(-p.lean); g.scale(k, k); g.translate(-KUMA.w / 2, -KUMA.h); g.drawImage(body, 0, 0, KUMA.w, KUMA.h); g.translate(KUMA.px, KUMA.py); g.rotate(-p.turn); g.drawImage(arm, -KUMA.px, -KUMA.py, KUMA.w, KUMA.h); g.restore(); g.globalAlpha = 1;
  }
  async prepare() { this.fuji = fujiCanvas(); }
  lower() { return false; }
  raise() { return false; }
  setSign(t) { this.sign = signCanvas(t, this.style); }
  resize(w, h, dpr) { Object.assign(this, { w, h }); this.dpr = Math.min(dpr, 2); this.c.width = w * this.dpr; this.c.height = h * this.dpr; this.sets = parade(solveSet(w / h)); }
  render(v) {
    const { g, w, h, tm, sets } = this, { S, G, F, now } = v, st = tm.start, fi = tm.finale, calm = this.reduced, time = calm ? 0 : now / 1000;
    const p = this.pose = cameraPose(sets, v, tm), P = (x, y, z) => project(p, w, h, x, y, z), lit = S < 0 ? 0 : smooth(S, st.lights, st.lights + 1500), end = G < 0 ? 0 : smoother(G, 0, fi.signature), flash = F < 0 ? 0 : smooth(F, 0, 70) * (1 - smooth(F, 160, 1100));
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const on = 0.16 + 0.84 * lit, rgb = (R, G_, B) => `rgb(${R * on | 0},${G_ * on | 0},${B * on | 0})`, hz = P(0, RISER.y, -14).y;
    g.fillStyle = rgb(6, 70, 34); g.fillRect(0, 0, w, h);
    // 奥の幕の色の雲
    g.globalCompositeOperation = 'lighter'; for (const [i, c] of ['60,190,70', '150,190,30', '20,170,130', '50,160,60', '130,180,40'].entries()) { const x = w * (0.5 + 0.46 * Math.sin(i * 1.9 + time * 0.13)), y = hz * (0.45 + 0.35 * Math.cos(i * 2.3 + time * 0.1)), R = Math.max(w, h) * 0.34, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},${0.26 * on})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, w, hz + 2); } g.globalCompositeOperation = 'source-over';
    const poly = (pts, c) => { g.beginPath(); for (const [x, y, z] of pts) { const q = P(x, y, z); g.lineTo(q.x, q.y); } g.closePath(); g.fillStyle = c; g.fill(); };
    { const o = satelliteAt(v.orbit, sets.narrow, w / h); if (o) { const W = o.size * h; this.satellite ??= satelliteCanvas(); g.save(); g.globalAlpha = o.alpha; g.translate(o.x * w, o.y * h); g.rotate(-o.turn); g.drawImage(this.satellite, -W / 2, -W / 4, W, W / 2); g.restore(); } }
    // 花火、富士山（山を後に描き、花火が後ろから上がるように見せる）
    const peak = fujiAt(v.fete, calm); if (peak > 0) {
      g.fillStyle = `rgba(2,16,12,${0.45 * peak})`; g.fillRect(0, 0, w, hz + 2);
      if (!calm) { g.globalCompositeOperation = 'lighter'; sparks(v.fete, v.feteStop, sets.narrow, (x, y, s, c, a) => { if (a < 0.02) return; const q = P(x, y, FIRE_Z); g.globalAlpha = a; g.fillStyle = `rgb(${c})`; g.beginPath(); g.arc(q.x, q.y, Math.max(0.8, s * 0.2 * q.s), 0, 7); g.fill(); }); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      if (this.backdrop === 'kumamon') this.kumamon(P, v.fete, peak, calm); else if (this.backdrop === 'vineyard') this.vineyard(P, v.fete, peak, calm); else { const o = fujiSpot(sets), q = P(o.x, o.y - 0.9 * (1 - peak), o.z), W = o.w * q.s, H = (o.h / FUJI.part) * q.s; g.globalAlpha = peak; g.drawImage(this.fuji ??= fujiCanvas(), q.x - W / 2, q.y - H, W, H); g.globalAlpha = 1; }
    }
    const open = G < 0 ? 0 : smooth(G, fi.gate - 250, fi.gate + 500) * lerp(1, 0.1, smooth(G, fi.signature, fi.signature + 2500));
    { const m = this.pad = launchPad(p, w, h, sets), R = 6 * m.s; if (open) { const q = g.createRadialGradient(m.x, m.edge, 0, m.x, m.edge, R); q.addColorStop(0, `rgba(200,255,170,${0.55 * open})`); q.addColorStop(1, 'rgba(120,255,120,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; } }
    for (const s of [-1, 1]) poly(WALL.line.map(([x, y]) => [x * s, wallY(y, sets.narrow), WALL.z]), rgb(8, 92, 44));
    // 壁のロゴと題字
    this.marks ??= wallMarks(false).map((o) => { const m = new Image(); m.src = new URL('../assets/' + o.src, import.meta.url).href; return m; });
    wallMarks(sets.narrow).forEach((o, i) => { const m = this.marks[i]; if (!m.naturalWidth) return; const q = P(o.x, o.y, WALL.z), W = o.w * q.s, H = W * o.tall; g.globalAlpha = MARK.alpha * on; g.drawImage(m, 0, 0, m.naturalWidth, m.naturalHeight * o.rows, q.x - W / 2, q.y - H / 2, W, H); g.globalAlpha = 1; });
    poly([[-22, RISER.y, -12], [22, RISER.y, -12], [22, RISER.y, RISER.z], [-22, RISER.y, RISER.z]], rgb(24, 110, 62)); poly([[-22, RISER.y, RISER.z], [22, RISER.y, RISER.z], [22, 0, RISER.z], [-22, 0, RISER.z]], rgb(10, 66, 36)); poly([[-40, 0, RISER.z], [40, 0, RISER.z], [40, 0, 9], [-40, 0, 9]], rgb(26, 120, 70));
    const sh = RISER.y / STAIRS.n, sd = (STAIRS.front - RISER.z) / STAIRS.n; for (const s of [-1, 1]) for (let i = STAIRS.n - 1; i >= 0; i--) { const z = STAIRS.front - i * sd, a = s * STAIRS.x, b = s * (STAIRS.x + STAIRS.w), y = sh * (i + 1); poly([[a, y, z], [b, y, z], [b, y - sh, z], [a, y - sh, z]], rgb(38, 128, 78)); poly([[a, y, z], [b, y, z], [b, y - 0.06, z], [a, y - 0.06, z]], rgb(214, 255, 176)); }
    const glow = G < 0 ? 0 : 0.35 * smooth(G, fi.signature, fi.signature + 2500), ring = (k, drop = false) => Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, S_ = Math.sin(a); return [Math.cos(a) * RING.rx * k * (drop ? 1.14 : 1), drop ? 0 : RING.y + S_ * RING.rise * k, RING.z - S_ * RING.rz * k + (drop ? 0.55 : 0)]; });
    const low = ring(1, true).slice(24), up = ring(1).slice(24).reverse(); poly([...low, ...up], '#020b06'); poly(ring(1), glow ? `rgb(${lerp(130, 235, glow) | 0},255,${lerp(110, 200, glow) | 0})` : rgb(120, 225, 110)); poly(ring(RING.inner), rgb(14, 74, 42));
    // グランドピアノ。3D と同じ輪郭を使う
    { const f = 0.3, { x0, wide, back, top, open } = PIANO, T = f + top, ln = pianoOutline(), at = (y, o = ln) => o.map(([x, q]) => [x, y, back + q]), ink = '#07080a', beam = (a, b, y0, y1, z, c) => poly([[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]], c);
      for (const [x, q] of [[2.5, 0.42], [0.36, wide - 0.16]]) { beam(x - 0.12, x + 0.12, T - 0.52, T - 0.38, back + q, ink); beam(x - 0.06, x + 0.06, f + 0.16, T - 0.5, back + q, ink); beam(x - 0.05, x + 0.05, f, f + 0.16, back + q, '#d9b04a'); }
      beam(0.4, 0.52, f + 0.12, T - 0.4, back + wide / 2, ink); beam(0.2, 0.4, f + 0.12, f + 0.16, back + wide / 2, '#d9b04a');
      const lid = (o, d = 0) => o.map(([x, q]) => [x, T + 0.02 + q * Math.sin(open) + d, back + q * Math.cos(open)]), big = [[0.74, wide], ...ln.filter(([x]) => x > 0.74), [0.74, 0]];
      poly(lid(big, 0.05), '#2a2f2e'); poly(lid(big), '#15100a'); for (let i = 0; i < 9; i++) { const q = 0.12 + i * 0.13; poly(lid([[0.85, q], [2.7 - i * 0.17, q], [2.7 - i * 0.17, q + 0.03], [0.85, q + 0.03]]), '#5b431d'); }
      poly([...at(T), ...at(T - 0.4).reverse()], ink); poly(at(T - 0.4), ink); poly(at(T), '#16191a'); poly(at(T - 0.02, pianoOutline(0.93)), '#c8963c'); const near = ln.filter(([, q]) => q > 0.4); poly([...near.map(([x, q]) => [x, T, back + q]), ...near.map(([x, q]) => [x, T - 0.4, back + q]).reverse()], ink); poly([...near.map(([x, q]) => [x, T, back + q]), ...near.map(([x, q]) => [x, T - 0.025, back + q]).reverse()], '#59625f');
      poly([[1.0, T, back + 1.36], [1.03, T, back + 1.36], [1.15, T + 0.67, back + 0.91], [1.12, T + 0.67, back + 0.91]], ink); poly([[0.3, T, back + 1.1], [0.36, T, back + 1.1], [0.5, T + 0.34, back + 1.1], [0.44, T + 0.34, back + 1.1]], '#f4f1e6');
      poly([[-0.24, f + 1.01, back + 0.13], [0.09, f + 1.01, back + 0.13], [0.09, f + 1.01, back + wide - 0.13], [-0.24, f + 1.01, back + wide - 0.13]], '#f8f6ec'); beam(-0.28, x0, f + 0.84, f + 1.0, back + wide, ink);
      beam(-1.03, -0.49, f + 0.46, f + 0.57, back + wide / 2, ink); for (const x of [-1.0, -0.57]) beam(x, x + 0.05, f, f + 0.48, back + wide / 2, ink); }
    // 羊の楽団
    // ロケット
    { const r = rocketAt(v.run, sets); if (r) {
      const { R, BODY, TALL, DOOR, DOOR_H } = ROCKET, o = P(sets.up, RISER.y + r.y, DECK.z), ground = P(sets.up, RISER.y, DECK.z), k = o.s, soft = (x, y, rad, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }, shape = (pts, c) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x * k, -y * k); g.closePath(); g.fillStyle = c; g.fill(); };
      g.save(); g.beginPath(); g.rect(0, 0, w, ground.y + 0.12 * k); g.clip(); g.translate(o.x, o.y); g.rotate(-r.sway);
      if (r.flame > 0.01) { const f = r.flame * (1 + 0.12 * Math.sin(v.run / 23)); g.globalCompositeOperation = 'lighter'; soft(0, 0.4 * k, 2.2 * k, '255,190,100', 0.7 * r.flame); shape([[-0.62, -0.1], [0.62, -0.1], [0, -0.1 - 2.8 * f]], 'rgba(255,154,46,.75)'); shape([[-0.36, -0.1], [0.36, -0.1], [0, -0.1 - 1.8 * f]], 'rgba(255,243,176,.9)'); g.globalCompositeOperation = 'source-over'; }
      shape([[-0.6, 0.1], [0.6, 0.1], [0.8, -0.35], [-0.8, -0.35]], '#23282c'); for (const s of [-1, 1]) shape([[s * R * 0.9, 1.7], [s * (R + 0.4), 1.1], [s * (R + 0.58), 0], [s * (R + 0.25), 0], [s * R * 0.9, 0.4]], '#0b7a3b');
      const side = (y0, y1) => { const ys = Array.from({ length: 13 }, (_, i) => lerp(y0, y1, i / 12)); return [...ys.map((y) => [-girth(y), y]), ...ys.reverse().map((y) => [girth(y), y])]; }, sheen = g.createLinearGradient(-R * k, 0, R * k, 0); sheen.addColorStop(0, '#aebfb6'); sheen.addColorStop(0.4, '#f6faf7'); sheen.addColorStop(1, '#9fb3a8');
      shape([[-R, 0], [R, 0], [R, BODY], [-R, BODY]], sheen); shape(side(BODY, 4.35), sheen); shape(side(4.35, TALL), '#0b7a3b'); shape([[-R, BODY - 0.05], [R, BODY - 0.05], [R, BODY + 0.06], [-R, BODY + 0.06]], '#0b7a3b');
      g.beginPath(); g.arc(0, -3.6 * k, 0.3 * k, 0, 7); g.fillStyle = '#050a0c'; g.fill(); g.lineWidth = 0.09 * k; g.strokeStyle = '#0b7a3b'; g.stroke();
      const d = DOOR * r.door; shape([[-DOOR - 0.03, 0], [-DOOR + 0.03, 0], [-DOOR + 0.03, DOOR_H], [-DOOR - 0.03, DOOR_H]], '#7dffd8'); shape([[DOOR - 0.03, 0], [DOOR + 0.03, 0], [DOOR + 0.03, DOOR_H], [DOOR - 0.03, DOOR_H]], '#7dffd8'); shape([[-0.012, 0], [0.012, 0], [0.012, DOOR_H], [-0.012, DOOR_H]], '#8fa399'); if (d > 0) shape([[-d, 0], [d, 0], [d, DOOR_H], [-d, DOOR_H]], '#124a30');
      g.restore(); if (r.dust > 0 && r.dust < 1) { const e = 1 - (1 - r.dust) ** 2; for (let i = 0; i < 10; i++) { const a = i * 2.399; soft(ground.x + Math.cos(a) * (0.9 + 2.5 * e) * k, ground.y - (0.2 + 0.5 * e) * k + Math.sin(a) * 0.3 * k, (0.6 + 1.1 * e) * k, '223,242,230', 0.4 * Math.min(1, r.dust / 0.12) * (1 - r.dust)); } }
    } }
    // 門松
    pines(sets).forEach((o, i) => { const r = pineAt(v.fete, i, sets, calm); if (!r) return; const q = P(o.x, RISER.y + r.y, o.z), f0 = P(o.x, RISER.y, o.z), k = q.s * o.k, soft = (x, y, rad, c, a) => { const e = g.createRadialGradient(x, y, 0, x, y, rad); e.addColorStop(0, `rgba(${c},${a})`); e.addColorStop(1, `rgba(${c},0)`); g.fillStyle = e; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
      g.save(); g.beginPath(); g.rect(0, 0, w, f0.y + 0.1 * k); g.clip(); g.translate(q.x, q.y); g.rotate(-r.sway);
      if (r.flame > 0.01) { const f = r.flame * (1 + 0.12 * Math.sin(v.fete / 23 + i)), cone = (a, L, c) => { g.beginPath(); g.moveTo(-a * k, 0); g.lineTo(a * k, 0); g.lineTo(0, L * f * k); g.closePath(); g.fillStyle = c; g.fill(); }; g.globalCompositeOperation = 'lighter'; soft(0, 0.3 * k, 1.5 * k, '255,190,100', 0.7 * r.flame); cone(0.42, 2.1, 'rgba(255,154,46,.75)'); cone(0.24, 1.3, 'rgba(255,243,176,.9)'); g.globalCompositeOperation = 'source-over'; }
      kadomatsu(g, this.pine, k, i ? -1 : 1); g.restore();
      if (r.dust > 0 && r.dust < 1) { const e = 1 - (1 - r.dust) ** 2; for (let j = 0; j < 8; j++) { const a = j * 2.399; soft(f0.x + Math.cos(a) * (0.6 + 1.7 * e) * k, f0.y - (0.15 + 0.4 * e) * k + Math.sin(a) * 0.2 * k, (0.45 + 0.8 * e) * k, '223,242,230', 0.4 * Math.min(1, r.dust / 0.12) * (1 - r.dust)); } } });
    const metal = morphAt(v.run, sets) >= 0.5, bt = playing(S, tm, calm) ? v.beat : 0.5, dt = playing(S, tm, calm, 'drum') ? v.beat : 0.5;
    /** 定位置に着くまでは歩く姿、着いたら q の位置で演奏する姿を描く */
    const later = [], player = (who, q, o) => {
      if (v.O >= 0) { const c = closingAt(who, v.O, sets); if (!c) return; if (c.settle > 0) greet(c, q, o); else later.push([c.z, () => greet(c, q, o)]); return; }
      const m = walkAt(who, S, sets, tm, calm); if (m.settle >= 1) { (metal ? android : sheep)(g, q, { ...o, beat: who === 'drum' ? dt : bt, sing: playing(S, tm, calm) || calm ? o.sing : o.sing && 0.25 }); return; }
      const k = smooth(m.settle), a = P(m.x, m.y + HIP, m.z), across = Math.sin(m.face) * (1 - k), sw = Math.sin(m.step * Math.PI * 2) * (1 - k), mid = (u, w) => [lerp(u[0], w[0], k), lerp(u[1], w[1], k)];
      sheep(g, { x: lerp(a.x, q.x, k), y: lerp(a.y, q.y, k), s: lerp(a.s, q.s, k) }, { ...o, beat: 0.5, sing: o.sing && 0.25, side: lerp(across, o.side ?? 0, k), feet: o.feet.map((f, i) => { const t = foot(m.step, i); return mid([(i ? 0.15 : -0.15) * (1 - Math.abs(across)) + (t.z / 1.35) * across, -0.4 + 0.13 * t.y], f); }), hands: o.prop ? o.hands : o.hands.map((h, i) => mid([(i ? 0.42 : -0.42) + (i ? 0.15 : -0.15) * sw, 0.28], h)) });
    };
    /** 締めくくりの姿。c: closingAt の結果 */
    const greet = (c, q, o) => {
      const k = smooth(c.settle), a = P(c.x, c.y + HIP, c.z), across = Math.sin(c.face) * (1 - k), sw = Math.sin(c.step * Math.PI * 2) * c.stride, mid = (u, w) => [lerp(u[0], w[0], k), lerp(u[1], w[1], k)];
      sheep(g, { x: lerp(a.x, q.x, k), y: lerp(a.y, q.y, k), s: lerp(a.s, q.s, k) }, { ...o, beat: 0.5, sing: o.sing && 0.25, nod: c.bow, side: lerp(across, o.side ?? 0, k), feet: o.feet.map((f, i) => { const t = foot(c.step, i); return mid([(i ? 0.15 : -0.15) * (1 - Math.abs(across)) + ((t.z * c.stride) / 1.35) * across, -0.4 + 0.13 * t.y * c.stride + c.rise[i] / 1.35], f); }),
        hands: o.hands.map((h, i) => { const s = i ? 1 : -1, base = o.prop ? h : mid([s * 0.42 + s * 0.15 * sw, 0.28], h), low = o.prop ? base : [lerp(base[0], s * 0.22, c.bow), lerp(base[1], -0.02, c.bow)]; return i === c.hand ? [lerp(low[0], s * (0.62 + 0.17 * c.swing), c.wave), lerp(low[1], 1.2, c.wave)] : low; }) });
    };
    const hop = (b) => (1 - v.hush) * Math.abs(Math.sin(Math.PI * b));
    player('piano', P(-0.98, 1.0, RING.z), { bow: '#ffcf4a', side: 1, feet: [[0.32, -0.42], [0.42, -0.38]], hands: [[0.66, 0.26 + 0.12 * hop(bt)], [0.7, 0.26 + 0.12 * hop(bt + 0.5)]] });
    const electric = (px, py, tilt, color, k, long) => (at, s) => { const [x, y] = at(px, py); g.save(); g.translate(x, y); g.rotate(-tilt); g.scale(s, -s); g.fillStyle = color; g.save(); g.scale(k, k); g.beginPath(); guitarBody(g); g.fill(); g.restore(); const bar = (x, y, W, H, c) => { g.fillStyle = c; g.fillRect(x - W / 2, y - H / 2, W, H); }; bar(0.075 + long / 2, 0, long, 0.08, '#e3b878'); bar(0.16 + long, 0.015, 0.2 * k, 0.13, color); for (const x of [0, -0.14]) bar(x, 0, 0.055, 0.17, '#15110f'); bar(-0.28, 0, 0.05, 0.17, '#e9efec'); g.restore(); };
    const q = v.solo, lead = soloAt(bt), tilt = 0.34 + 0.5 * q * lead.arch, held = lerp(0.64, lead.fret, q); player('guitar', P(-2.9, 0.92, RING.z), { bow: '#1fae4b', feet: [[-0.18 - 0.08 * q, -0.4], [0.18 + 0.08 * q, -0.4]], hands: [[-0.1, 0.32 + lerp(0.1 * Math.cos(6.283 * bt), 0.05 * lead.pick, q)], [-0.08 + held * Math.cos(tilt), 0.29 + held * Math.sin(tilt) + 0.05 * q * lead.bend]], prop: electric(-0.08, 0.3, tilt, '#12a844', 1, 0.95) });
    player('bass', P(3.12, 0.92, -2.0), { bow: '#a8683c', feet: [[-0.18, -0.4], [0.18, -0.4]], hands: [[-0.12, 0.27 + 0.07 * hop(bt)], [0.48, 0.68]], prop: electric(-0.1, 0.28, 0.6, '#c08050', 1.12, 1.24) });
    // コーラス。1匹ずつ、譜面台の後ろで、スタンドマイクに向かって歌う
    for (const [i, bow] of ['#ff8fb8', '#ffa53a', '#b48cff'].entries()) {
      const x = sets.chorus + (i - 1) * CHORUS.gap, w = 0.08 * Math.sin((Math.PI * bt) / 2), y = RISER.y, z = -6.6;
      player('chorus' + i, P(x, y + 0.62, -7.35), { bow, feet: [[-0.18, -0.4], [0.18, -0.4]], hands: [[-0.35, 0.5], [0.56 - w, 0.86 + 0.12 * hop(bt / 2)]], sing: 0.3 + 0.8 * hop(bt / 2 + 0.5) });
      { const line = (a, b, r, c) => { const p = P(...a), q = P(...b); g.lineCap = 'round'; g.strokeStyle = c; g.lineWidth = r * p.s; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }, m = x - 0.47, e = P(x, y + 1.66, -6.48);
        line([m - 0.17, y + 0.02, -6.62], [m + 0.17, y + 0.02, -6.62], 0.05, '#0b120e'); line([m, y, -6.62], [m, y + 1.5, -6.62], 0.04, '#dfe8e3'); line([m - 0.12, y + 1.46, -6.62], [x - 0.17, y + 1.6, -6.5], 0.035, '#dfe8e3'); line([x - 0.17, y + 1.6, -6.5], [x, y + 1.66, -6.48], 0.07, '#15110f'); g.fillStyle = '#e9efec'; g.beginPath(); g.arc(e.x, e.y, 0.07 * e.s, 0, 7); g.fill(); }
      const blk = '#0b120e'; poly([[x - 0.39, y + 0.77, z], [x + 0.39, y + 0.77, z], [x + 0.39, y + 1.18, z], [x - 0.39, y + 1.18, z]], blk); poly([[x - 0.025, y, z], [x + 0.025, y, z], [x + 0.025, y + 0.8, z], [x - 0.025, y + 0.8, z]], blk); poly([[x - 0.2, y, z], [x + 0.2, y, z], [x, y + 0.2, z]], blk);
    }
    // コンガ
    { const x = sets.conga, y = RISER.y; player('conga', P(x, y + 0.66, -7.32), { bow: '#e0312f', feet: [[-0.18, -0.4], [0.18, -0.4]], hands: [[-0.42, 0.5 + 0.18 * hop(bt)], [0.42, 0.5 + 0.18 * hop(bt + 0.5)]] });
      for (const [d, z] of [[-0.58, -6.4], [0.57, -6.7], [0.02, -6.3]]) { poly([[-0.29, 1.15], [0.29, 1.15], [0.33, 0.85], [0.2, 0.1], [-0.2, 0.1], [-0.33, 0.85]].map(([a, b]) => [x + d + a, y + b, z]), '#8f4a1e'); poly([[-0.3, 1.14], [0.3, 1.14], [0.3, 1.24], [-0.3, 1.24]].map(([a, b]) => [x + d + a, y + b, z]), '#f2f0ea'); } }
    const dq = P(sets.kit, RISER.y + 0.8, -7.4); player('drum', dq, { bow: '#5ab8ff', shades: true, feet: [[-0.24, -0.5], [0.24, -0.5]], hands: [[-0.5, 0.62 + 0.18 * hop(dt)], [0.35, 0.5 + 0.3 * hop((dt + 1) / 2)]].map((o, i) => { const f = fillAt(calm ? 1e9 : S - tm.start.music); if (!f.power) return o; const X = { cymbal: -0.85, tomL: -0.3, tomR: 0.28, crash: 0.85 }, Y = { cymbal: 0.75, tomL: 0.5, tomR: 0.5, crash: 0.8 }, a = f.arms[i]; return [lerp(o[0], lerp(X[a.from], X[a.to], a.k), f.power), lerp(o[1], lerp(Y[a.from], Y[a.to], a.k) + a.up, f.power)]; }) });
    { const u = dq.s, disc = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(dq.x + x * u, dq.y - y * u, a * u, b * u, 0, 0, 7); g.fill(); }, bar = (x, y, W, H, c) => { g.fillStyle = c; g.fillRect(dq.x + x * u, dq.y - y * u, W * u, H * u); };
      bar(-1.03, 0.9, 0.04, 1.65, '#9fb8a8'); bar(0.99, 0.95, 0.04, 1.7, '#9fb8a8'); disc(-1.01, 0.9, 0.36, 0.06, '#d9b44a'); disc(1.01, 0.96, 0.38, 0.06, '#d9b44a'); for (const [x, y, W, H] of [[-0.5, 0.54, 0.4, 0.24], [0.08, 0.54, 0.44, 0.26], [-1.1, 0.02, 0.5, 0.44], [0.64, 0.02, 0.44, 0.3]]) { bar(x, y, W, H, '#a9cbb8'); disc(x + W / 2, y, W / 2, 0.05, '#f2f0ea'); } disc(0, -0.25, 0.53, 0.53, '#7fa893'); disc(0, -0.25, 0.47, 0.47, '#f2f0ea'); g.drawImage(this.name ??= drumName(), dq.x - 0.46 * u, dq.y - 0.21 * u + 0, 0.92 * u, 0.92 * u); }
    later.sort((a, b) => a[0] - b[0]).forEach(([, draw]) => draw());      // 歩いている羊は、奥から順に楽器の手前へ描く
    const dot = (q, r, i, n) => { const on = clamp(0.35 + 0.65 * lit * (0.5 + 0.5 * Math.sin(6.28 * (i / 6 - time * 0.75))) + flash * 0.5); g.globalAlpha = on; g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(q.x, q.y, Math.max(1.2, q.s * r), 0, 7); g.fill(); g.globalAlpha = 1; };
    // パネル
    const lift = boardLift(sets, v, tm), by = sets.board.y + lift;
    if (lift < sets.lift - 0.01) {
      for (const x of [-3.3, 3.3]) { const a = P(x, by + BOARD.h / 2, BOARD.z); g.fillStyle = '#b98a2e'; g.fillRect(a.x - a.s * 0.06, 0, a.s * 0.12, Math.max(0, a.y)); }
      const o = P(sets.board.x, by, BOARD.z), rect = (W, H, y, r, c) => { g.beginPath(); g.roundRect(o.x - (W * o.s) / 2, o.y - (y + H / 2) * o.s, W * o.s, H * o.s, r * o.s); g.fillStyle = c; g.fill(); };
      rect(BOARD.w, BOARD.h, 0, 0.22, '#d29a35'); rect(BOARD.w - 0.16, BOARD.h - 0.16, 0, 0.18, '#12131d'); const sy = BOARD.h / 2 + BOARD.sign / 2; rect(5.6, BOARD.sign - 0.12, sy, 0.41, '#d29a35'); rect(5.48, BOARD.sign - 0.24, sy, 0.35, '#0a5a2c');
      if (this.sign) g.drawImage(this.sign, o.x - 2.45 * o.s, o.y - (sy + 0.356) * o.s, 4.9 * o.s, 0.713 * o.s);
      this.board.draw(v.B); const fw = BOARD.faceW * o.s, fh = (fw * BH) / BW; g.drawImage(this.board.canvas, o.x - fw / 2, o.y - fh / 2, fw, fh); const dim = 0.5 * (1 - lit); if (dim > 0) { g.fillStyle = `rgba(1,8,4,${dim})`; g.fillRect(o.x - fw / 2, o.y - fh / 2, fw, fh); }
      const X = BOARD.w / 2 - 0.19, Y = BOARD.h / 2 - 0.19; for (let i = 0; i < 34; i++) { const x = lerp(-X, X, i / 33); dot(P(x + sets.board.x, by + Y, BOARD.z), 0.055, i); dot(P(x + sets.board.x, by - Y, BOARD.z), 0.055, -i); } for (let i = 1; i < 17; i++) { const y = lerp(-Y, Y, i / 17); dot(P(sets.board.x - X, by + y, BOARD.z), 0.055, i); dot(P(sets.board.x + X, by + y, BOARD.z), 0.055, -i); }
    }
    // 4足歩行ロボット
    const inDoor = (ok, draw) => { if (!ok) return draw(); const { DOOR, DOOR_H, R } = ROCKET, r = rocketAt(v.run, sets), a = P(sets.up - DOOR * r.door, RISER.y + DOOR_H, DECK.z + R), b = P(sets.up + DOOR * r.door, RISER.y, DECK.z + R); g.save(); g.beginPath(); g.rect(a.x, a.y, b.x - a.x, b.y - a.y); g.clip(); draw(); g.restore(); };      // ロケットの中にいる間は、開いた扉の中だけに描く
    const drawDog = () => { const dog = dogAt(v.run, sets); if (!dog) return;
      const K = WALK.SIZE, line = (pts, r, c) => { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.beginPath(); for (const p of pts) { const q = P(...p); g.lineWidth = r * K * q.s; g.lineTo(q.x, q.y); } g.stroke(); }, disc = (p, r, c) => { const q = P(...p); g.fillStyle = c; g.beginPath(); g.arc(q.x, q.y, r * K * q.s, 0, 7); g.fill(); };
      const cp = Math.cos(dog.pitch), sp = Math.sin(dog.pitch), at = (f, u, r = 0) => { const a = (f * cp - u * sp) * K; return [dog.x + dog.fx * a - dog.fz * r, dog.y + (u * cp + f * sp) * K, dog.z + dog.fz * a + dog.fx * r]; }, back = dog.fz < -0.5;
      const leg = (l) => { line([l.hip, l.knee, l.foot], 0.12, '#dfe7e3'); for (const p of [l.hip, l.knee, l.foot]) disc(p, 0.065, '#23282c'); }, legs = [...dog.legs].sort((a, b) => a.hip[2] - b.hip[2]);
      const head = () => { const h = at(0.74, 0.25), turn = Math.max(dog.wave, clamp(dog.fz * 1.4)), e = [h[0] + dog.fx * 0.08 * (1 - turn), h[1], h[2]]; disc(h, 0.16, '#f1f5f3'); if (!back) { disc(e, 0.105, '#050a0c'); for (const d of [-0.045, 0.045]) disc([e[0] + d, e[1] + 0.015, e[2]], 0.022, '#7dffd8'); } };
      if (back) head(); legs.slice(0, 2).forEach(leg); line([at(-0.55, 0.1), at(-0.68, 0.38)], 0.03, '#23282c'); disc(at(-0.68, 0.38), 0.04, '#7dffd8'); line([at(-0.43, -0.05), at(0.43, -0.05)], 0.26, '#23282c'); line([at(-0.4, 0.04), at(0.4, 0.04)], 0.27, '#f1f5f3'); if (!back) { line([at(0.5, 0.06), at(0.68, 0.22)], 0.13, '#23282c'); head(); } legs.slice(2).forEach(leg);
    };
    const drawBot = () => {
      const bot = robotAt(v.run, sets); if (!bot) return; const K = PASS.SIZE, J = (p) => P(...bot.world(p)), line = (pts, r, c) => { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.beginPath(); for (const p of pts) { const q = J(p); g.lineWidth = r * K * q.s; g.lineTo(q.x, q.y); } g.stroke(); }, disc = (p, r, c) => { const q = J(p); g.fillStyle = c; g.beginPath(); g.arc(q.x, q.y, r * K * q.s, 0, 7); g.fill(); };
      const face = Math.sin(bot.yaw), order = Math.cos(bot.yaw) >= 0 ? [0, 1] : [1, 0], arm = (i) => { const s = bot.sides[i], n = [...bot.neck, s.elbow[2]]; line([n, s.elbow, s.hand], 0.1, i === order[0] ? '#c3cfca' : '#f1f5f3'); for (const p of [s.elbow, s.hand]) disc(p, 0.06, '#23282c'); }, leg = (i) => { const s = bot.sides[i]; line([[...bot.hip, s.foot[2] * 0.8], s.knee, s.foot], 0.16, i === order[0] ? '#d3ddd9' : '#e6edea'); for (const p of [s.knee, s.foot]) disc(p, 0.065, '#23282c'); };
      arm(order[0]); order.forEach(leg); line([bot.hip, bot.neck], 0.29 + 0.1 * Math.abs(face), '#f1f5f3'); if (face > 0.3) disc([lerp(bot.hip[0], bot.neck[0], 0.72) - 0.1, lerp(bot.hip[1], bot.neck[1], 0.72), 0], 0.05, '#19c653'); arm(order[1]);
      disc(bot.head, 0.165, '#f1f5f3'); const c = Math.cos(bot.tilt), q = Math.sin(bot.tilt), eye = (z) => [bot.head[0] - c * 0.09, bot.head[1] + q * 0.09, z]; disc(eye(0), 0.09 + 0.02 * Math.abs(face), '#050a0c'); if (face > 0.3) for (const z of [-0.045, 0.045]) disc(eye(z), 0.024, '#7dffd8'); else disc(eye(0), 0.035, '#7dffd8');
    };
    if (v.run >= 0) { inDoor(v.run < sets.dog.start + 250, drawDog); inDoor(v.run < DECK.out + 250, drawBot); }
  }
}
