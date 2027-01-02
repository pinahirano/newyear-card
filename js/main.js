// 全体の進行。時計を1つだけ持ち、状態と経過ミリ秒からすべての見た目を決める。
import { loadConfig, fill, cellsOf, withName } from './config.js';
import { FETE, booms, fujiAt } from './fete.js';
import { cardId, fetchCard } from './share.js';
import { CardAudio } from './audio.js';
import { Editor } from './editor.js';
import { layoutText, layoutMessage } from './lettering.js';
import { Drones } from './drones.js';
import { Confetti } from './confetti.js';
import { Opening } from './opening.js';
import { BOARD, RISER, boardLift, clamp, smooth, project, reducedVeil } from './set.js';
import { parade, tempo } from './parade.js';
import { Board } from './board.js';
import { closeUp } from './closing.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const ui = Object.fromEntries(['app', 'stage', 'drones', 'intro', 'introLine', 'confetti', 'opening', 'startBtn', 'tapNext', 'when', 'live', 'title', 'message', 'signature', 'signatureText', 'credit', 'audioBtn', 'langBtn', 'langMenu', 'previewBack', 'drumBtn', 'veil', 'loading', 'toast'].map((id) => [id, $(id)]));

const config = await loadConfig();
const tm = config.timingMs;
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = reducedQuery.matches;

for (const [k, v] of Object.entries({ gold: config.style.gold, text: config.style.text, button: config.style.button, display: config.style.displayFont, led: config.style.ledFont, body: config.style.bodyFont })) document.documentElement.style.setProperty('--' + k, v);

let locale = config.locale, card = config.card, received = null, preview = false, panel = false, draft = null;      // panel: フォームの「パネル確認」。発表が済んだパネルを、止めたまま見せる
const copy = () => config.copy[locale];

/* ---------- 時計と状態 ---------- */
// now は 20000 から始める（早送りで開始時刻をさかのぼっても負にならないように）
// t0: カードを開いた / s0: 「スタート」/ g0: 発表が終わった / e0: 音楽が終わった。いずれも now の値（まだなら -1）
const clock = { now: 2e4, t0: -1, s0: -1, g0: -1, e0: -1 };
let state = 'LOAD', fired = new Set(), stage = null, manual = false, last = 0, usedKeyboard = false, geo = null, shots = [], lap = 0;
// 発表の進み具合。list: 発表する順のニュース / rank: いま見せている1件 { item, s: 始めた時刻, f: 確定, e: 次へ }
let list = [], at = -1, rank = null, lastTap = -1e9, nextBits = 0;
// ドローンが最後の場面（名前）まで見せ終えた時刻
const readyAt = () => tm.finale.signature + lap;
/** ロボットの登場から、羊の変身が終わるまでの長さ */
const demo = () => Math.max(stage.sets.run.out + 3400, stage.sets.run.end) + 100;
/** 門松が下りてくるまでに、最低でも空ける長さ。2体が袖へ消えたすぐあと */
const parted = () => stage.sets.run.out + 500;
/** 踊りを曲の拍に合わせるために、踊り始めを何ミリ秒遅らせるか。曲が鳴っていなければ 0 */
const cue = () => { const r = running(); if (r < 0) return 0; const { dance, count } = stage.sets.run; if (r < dance || audio.past >= 0) return 0; const ms = audio.beatMs, n = Math.round(count / ms), b = audio.beat(clock.now) - (r - dance) / ms; return (Math.ceil(b / n - 1e-3) * n - b) * ms; };
/** ドローンが1周したら、ロケットが来てロボットが演技をする。現れてからのミリ秒（いないときは -1） */
const running = () => { const t = clock.g0 < 0 || reduced || !lap ? -1 : clock.now - clock.g0 - readyAt(); return t >= 0 && t < demo() ? t : -1; };      // 登場は1回だけ
/** 門松が現れる時刻。ドローンの周の切れ目に合わせる。曲がその前に終わるカードでは、着陸と花火を見せられるように早める。一度現れたら動かさない */
let feteAt = -1, credit = '', boomAt = 0;
function feteFrom() {
  if (feteAt >= 0) return feteAt; if (clock.g0 < 0 || !lap) return Infinity;
  const base = clock.g0 + readyAt(), one = lap + tm.droneShow.morph, first = reduced ? 0 : parted(), at = base + Math.max(first, Math.min(one * Math.ceil(parted() / one), end ? end.at - base - FETE.show : Infinity)); if (clock.now >= at) feteAt = at; return at;
}
/** 門松が現れてからのミリ秒（まだなら -1） */
const feting = () => { const t = clock.now - feteFrom(); return t >= 0 ? t : -1; };
/* 締めくくり。ロボットの演技と門松の場面が終わったあと、曲の終わりで演奏を止め、羊が立ち上がって前へ並ぶ。その間にドローンは見出しまで進んで止まる。羊はあいさつして退場する */
// end: 終わりの予定 { at: 音楽が終わる時刻, beat: 止まったときの拍, legs: ドローンが見出しへ進む予定, bow: 羊が立ち上がる時刻 }
let end = null;
function runEnd() {
  if (clock.g0 < 0 || clock.e0 >= 0 || !lap || clock.now < clock.g0 + readyAt()) return;
  if (!end) { if (audio.pending) return; end = { at: clock.now + (audio.left() ?? 0) * 1000 }; }
  const done = feteFrom() + FETE.show;
  if (clock.now < done || !(audio.over ?? clock.now >= end.at)) return;      // 曲が先に終わったら、ロボットの演技と花火を見せるまで待つ
  clock.e0 = clock.now; const home = drones.homeward(clock.now - clock.g0, tm); Object.assign(end, { beat: audio.beat(clock.now), legs: home.legs, bow: clock.now + 500 });
  // 羊が並び終えるまでに見出しへ着く。場面が多いカードでは、その分だけ速く進める
  end.rate = Math.max(1, home.ms / (end.bow - clock.now + stage.sets.closing.lined)); end.home = home.ms / end.rate;
}
/** ドローンの場面を決める時刻。音楽が終わったら見出しまで進み、そこで止まる */
const flying = (G) => { if (clock.e0 < 0) return G; const t = clock.now - clock.e0; if (t >= end.home) return Infinity; const u = t * end.rate, [r, s, ms] = end.legs.findLast((l) => l[0] <= u); return s + Math.min(u - r, ms); };
/** ドローンが1周する間に1回、人工衛星が空を横切る。横切る進み具合 0〜1（いないときは -1） */
const orbit = () => { const t = clock.g0 < 0 || reduced || !lap ? -1 : clock.now - clock.g0 - tm.finale.signature; if (t < 0) return -1; const one = lap + tm.droneShow.morph, k = ((t % one) / one - 0.3) / 0.62; return k <= 1 ? Math.max(-1, k) : -1; };
const cues = [
  ['S', () => 0, () => { audio.effect('opening'); audio.cue('start'); }],
  ['S', () => Math.max(tm.start.music, tm.start.enter[1]), () => audio.cue('board')],      // 前もって予約しない（動きの遅い端末で、羊が着く前に鳴ってしまう）。羊が全員定位置につき、演奏を始める瞬間
  ['G', () => 0, () => { audio.duck(false); }],
  ['G', () => tm.finale.gate, () => { if (!reduced) audio.effect('launch'); }],      // ドローンが飛び立つ
  // ロケットと門松のエンジン音。着陸や浮き上がる時刻は、絵の動きに合わせて音の中に作ってある
  ['run', () => 0, () => audio.effect('land')],
  ['run', () => stage.sets.ship.go - 450, () => audio.effect('takeoff')],
  ['fete', () => 0, () => { if (!reduced) audio.effect('pines'); }],
  ['G', () => tm.finale.music, () => audio.cue('finale')],      // ドローンが見出しを描き終えてから
  ['G', () => tm.finale.signature, () => { ui.signatureText.hidden = false; burst(160); nextBits = clock.now + 1; }],
  ['G', () => tm.finale.greeting, () => { document.body.dataset.greet = ''; }],
];
const audio = new CardAudio(config.audio, { onChange: paintAudio, onUnavailable: () => toast(copy().audioUnavailable), onBlocked: () => toast(copy().audioTouch) });
const drones = new Drones(ui.drones, { reduced }), confetti = new Confetti(ui.confetti), opening = new Opening(ui.opening, { reduced });

function view() {
  const since = (z) => (z < 0 ? -1 : clock.now - z), fixed = rank && clock.now >= rank.f;
  const E = since(clock.e0), O = E < 0 || reduced ? -1 : clock.now - end.bow, hush = smooth(Math.max(E, audio.past), 0, 450), raw = panel ? 0 : E < 0 ? audio.beat(clock.now) : end.beat, beat = raw + (Math.floor(raw) + 0.5 - raw) * hush;
  const S = since(clock.s0), heard = S < 0 || reduced ? null : audio.sounded, M = heard === null || (heard < 0 && S > tm.start.music + 4000) ? S - tm.start.music : Math.max(heard, -130);      // M: 曲が聞こえ始めてからの時間。曲を待つ間は、ドラムがばちを振り上げたまま止まる。羊の演奏はこれに合わせる
  return { M, E, O, hush, near: O >= 0 ? closeUp(O, stage.sets) : 0, D: clock.g0 < 0 ? -1 : flying(clock.now - clock.g0), now: clock.now, T: clock.t0 < 0 ? 0 : clock.now - clock.t0, S, G: since(clock.g0), B: rank ? clock.now - rank.s : 1e9, F: fixed ? clock.now - rank.f : -1, skipZoom: !list.length && !panel, run: running(), cue: cue(), fete: feting(), feteStop: O >= 0 ? clock.now - feteFrom() - O + stage.sets.closing.ms - 1200 : Infinity, orbit: orbit(), beat, solo: E < 0 ? audio.solo() : 0, state, reduced };
}
function stateAt({ T, S, G }) {
  if (clock.t0 < 0) return 'LOAD';
  if (S < 0) return T < tm.scene.intro ? 'INTRO' : 'WAIT_START';
  if (G >= 0) return G < tm.finale.signature ? 'OPEN' : G < readyAt() ? 'GREETING' : 'FINAL';
  return !rank ? 'ZOOM' : clock.now < rank.f ? 'FLIP' : 'HOLD';
}
function setState(next) {
  if (next === state) return;
  state = next; document.body.dataset.state = next;
  const show = next === 'FLIP' || next === 'HOLD';
  if (next !== 'WAIT_START') closeLang();
  ui.startBtn.hidden = next !== 'WAIT_START'; ui.tapNext.hidden = !show || panel;
  ui.drumBtn.hidden = !(next === 'GREETING' || next === 'FINAL') || !config.sharing.enabled;
  if (usedKeyboard && !ui.app.inert && (next === 'WAIT_START' || (show && document.activeElement !== ui.tapNext))) (show ? ui.tapNext : ui.startBtn).focus({ preventScroll: true });
}

/* ---------- 発表 ---------- */
// 上の行から順に出す。最後の行をいちばん盛り上げ、その前の2行は少しゆっくりにする
const isLast = (n) => n === list.at(-1);
const pace = (n) => (isLast(n) ? tm.rank.top : list.indexOf(n) >= list.length - 3 ? tm.rank.high : tm.rank.normal);
const holdOf = (n) => Math.max(pace(n).hold, tm.rank.readBase + tm.rank.readPerChar * cellsOf(n.headline).length);
/** 次の順位へ。s は始まりの時刻（前の終わりちょうど） */
function advance(s) {
  at++;
  if (at >= list.length) { finish(s); return; }
  const item = list[at], fix = reduced ? 900 : pace(item).fix;
  rank = { item, s, f: s + fix, e: s + fix + holdOf(item), told: false };
  const ticks = stage.board.start(item, fix, { quiet: reduced }); audio.duck(true); audio.flaps(ticks); if (isLast(item) && !reduced) audio.effect('drumroll');
}
/** 紙吹雪を、発射音と一緒に左右から打ち上げる */
function burst(n) { if (reduced) return; confetti.burst(clock.now, n); audio.effect('pop'); }
function settle() {
  const { item } = rank; rank.told = true; audio.cut('flaps', 'drumroll'); audio.effect(isLast(item) ? 'first' : 'fix'); audio.duck(false);
  if (isLast(item)) burst(260);
  ui.live.textContent = fill(copy().rankRead, item).replace(/\n/g, '').replace(/。(?=。)/g, '');
}
function finish(s) { clock.g0 = s; audio.cut('flaps', 'drumroll'); if (!rank && list.length) { at = list.length - 1; rank = { item: list[at], s: s - 1e6, f: s - 1e5, e: s, told: true }; stage.board.show(list); } stage.board.end(); }
function runRanks() {
  if (panel || clock.s0 < 0 || clock.g0 >= 0) return;
  const S = clock.now - clock.s0;
  if (!list.length) { if (S >= tm.start.zoom) finish(clock.s0 + tm.start.zoom); return; }
  if (!rank) { if (S >= tm.start.first) advance(clock.s0 + tm.start.first); return; }
  if (!rank.told && clock.now >= rank.f) settle();
  if (clock.now >= rank.e) advance(rank.e);
}
function tapStart() {
  if (state !== 'WAIT_START') return;                 // 判定したその場で状態を変え、2回目以降を受け付けない
  clock.s0 = clock.now; lastTap = performance.now(); audio.unlock(); setState('ZOOM'); runCues();
}
/** めくれている間は確定まで、確定した後は次の順位へ */
function tapNext(e) {
  if (!rank || clock.g0 >= 0 || performance.now() - lastTap < 400) return;
  if (touchDate(e)) { lastTap = performance.now(); return; }
  lastTap = performance.now(); audio.unlock();
  if (clock.now < rank.f) { const hold = rank.e - rank.f; stage.board.finish(); rank.s = clock.now - stage.board.fix; rank.f = clock.now; rank.e = clock.now + hold; } else rank.e = clock.now;
  step(0);
}
ui.startBtn.addEventListener('click', tapStart); ui.tapNext.addEventListener('click', tapNext);
addEventListener('keydown', () => { usedKeyboard = true; }, true);
addEventListener('pointerdown', (e) => { usedKeyboard = false; pointer = e.pointerType; if (!e.target.closest?.('#lang')) closeLang(); }, true);

/* ---------- 時期 ---------- */
// マウスを行に重ねるとその時期を出す。マウスのない端末では、行をタップすると出す（同じ行をもう一度タップすると次へ進む）
let pointer = 'mouse', mouse = null, held = null;
/** 画面の位置にある、発表済みで時期のある1件 */
function dated(x, y) {
  if (!rank || clock.g0 >= 0 || !stage.pose) return null;
  const { W, H } = geo, b = stage.sets.board, o = project(stage.pose, W, H, b.x, b.y + boardLift(stage.sets, view(), tm), BOARD.z), w = BOARD.faceW * o.s, n = Board.rankAt((x - o.x) / w, (o.y - y) / w);
  const i = list.findIndex((it) => it.rank === n), item = list[i]; if (!item?.date || i > at || (i === at && !rank.told)) return null;
  return { item, x, top: o.y - (Board.rowTop(n) * w) };
}
function touchDate(e) {
  if (pointer === 'mouse' || !e?.clientX) return false;
  const box = ui.app.getBoundingClientRect(), d = dated(e.clientX - box.left, e.clientY - box.top); if (!d || held?.item === d.item) { held = null; return false; }
  held = { ...d, until: clock.now + 3500 }; paintDate(); return true;
}
function paintDate() {
  if (held && (clock.now > held.until || clock.g0 >= 0 || !rank)) held = null;
  const d = held ?? (mouse && !ui.app.inert ? dated(mouse.x, mouse.y) : null); ui.when.classList.toggle('on', !!d); ui.tapNext.style.cursor = d ? 'help' : ''; if (!d) return;
  const t = `第${d.item.rank}位　${d.item.date}`; if (ui.when.textContent !== t) ui.when.textContent = t;
  const half = ui.when.offsetWidth / 2 + 8; ui.when.style.left = Math.min(geo.W - half, Math.max(half, d.x)) + 'px'; ui.when.style.top = d.top - 8 + 'px';
}
ui.app.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const box = ui.app.getBoundingClientRect(); mouse = { x: e.clientX - box.left, y: e.clientY - box.top }; });
ui.app.addEventListener('pointerleave', () => { mouse = null; });

function runCues() {
  // ロボットが来る前に、踊りの速さを曲に合わせておく
  if ((clock.g0 < 0 || clock.now < clock.g0 + readyAt()) && tempo(audio.beatMs)) parade(stage.sets);
  const v = view();
  cues.forEach(([axis, at, run], i) => { if (!fired.has(i) && v[axis] >= at()) { fired.add(i); run(); } });
  // 花火の音。画面が止まっていた間の分は鳴らさない。動きを減らす設定では、花火と一緒に省く
  if (v.fete >= 0 && !reduced) { booms(Math.max(boomAt, v.fete - 300), v.fete, v.feteStop, stage.sets.narrow, (name, how) => audio.effect(name, how)); boomAt = v.fete; }
}

/* ---------- カードを開く ---------- */
function open(next, { asPreview = false, asPanel = false, final = false } = {}) {
  card = next; preview = asPreview; panel = asPanel;
  list = card.news.filter((n) => n.headline).map((n) => ({ ...n, headline: say(n.headline) })).reverse(); at = -1; rank = null;
  Object.assign(clock, { t0: clock.now, s0: -1, g0: -1, e0: -1 }); end = null; feteAt = -1; boomAt = 0;
  fired = new Set(); state = ''; delete document.body.dataset.greet; confetti.clear(); nextBits = 0; ui.live.textContent = '';
  ui.signatureText.hidden = true; ui.previewBack.hidden = !preview;
  stage.board.clear(); audio.open(card.musicId); applyText(); layout();
  if (panel) {
    // 全部の行を出し終えたところで止める。音は鳴らさない
    audio.close(); clock.now += 9e4; clock.s0 = clock.now - 6e4; const item = list.at(-1); if (item) rank = { item, s: clock.now - 1e6, f: clock.now - 1e5, e: Infinity, told: true };
    stage.board.show(list); stage.board.end(); ui.live.textContent = [...list].reverse().map((n) => fill(copy().rankRead, n)).join(' ');
  }
  if (final) {
    // 編集画面から元のカードの完成画面へ戻る。途中の合図と音は繰り返さない。
    clock.now += 9e4; clock.s0 = clock.now - 6e4; finish(clock.now - readyAt() - demo()); at = list.length;
    audio.quiet = true; runCues(); audio.quiet = false;
  }
  setState(stateAt(view())); paint();
}

/* ---------- 文字 ---------- */
/** 本文の「%name%」を受取人の名前にする */
const say = (t) => withName(t, card.recipient);
const names = () => ({ sender: card.sender, recipient: card.recipient });
/** 受取人が空欄のときは、代わりの言葉を出す */
const toName = (key) => { const c = copy(); return card.recipient ? fill(c[key], names()) : c[key + 'Empty']; };
function applyText() {
  const c = copy(), v = names(), set = (el, t) => { el.textContent = t; };
  document.documentElement.lang = locale; if (card.sender) document.title = fill(c.pageTitle, v);
  set(ui.introLine, card.introLine); set(ui.startBtn, c.startButton); ui.tapNext.setAttribute('aria-label', c.nextAction);
  set(ui.message, say(card.message)); set(ui.title, card.title); set(ui.signatureText, fill(c.signature, v));
  set(ui.previewBack, c.back); ui.drumBtn.setAttribute('aria-label', c.openForm);
  // 地球のボタン: 言葉が1つだけなら、入力フォームを開く（共有リンクで届いたカードには出さない）。2つ以上なら、言葉を選ぶ
  const many = Object.keys(config.copy).length > 1, form = !many && config.sharing.enabled && !cardId(location.hash); ui.langBtn.disabled = ui.langBtn.hidden = !many && !form; if (form) ui.langBtn.title = c.openForm; else ui.langBtn.removeAttribute('title');
  for (const a of ['aria-haspopup', 'aria-expanded']) if (many) ui.langBtn.setAttribute(a, a === 'aria-haspopup' ? 'true' : String(!ui.langMenu.hidden)); else ui.langBtn.removeAttribute(a);
  if (many || form) { ui.langBtn.setAttribute('aria-label', many ? c.language : c.openForm); ui.langBtn.removeAttribute('aria-hidden'); } else ui.langBtn.setAttribute('aria-hidden', 'true');
  ui.langMenu.replaceChildren(...Object.entries(config.copy).map(([id, d]) => {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = d.localeName; b.lang = id; b.setAttribute('aria-current', String(id === locale));
    b.addEventListener('click', () => { locale = id; closeLang(); applyText(); layout(); ui.langBtn.focus(); }); li.append(b); return li;
  }));
  stage.setSign(card.newsTitle); stage.setBackdrop(card.backdrop); credit = c['credit_' + card.backdrop] ?? ''; set(ui.credit, credit); paintAudio();
}
function closeLang() { ui.langMenu.hidden = true; if (ui.langBtn.hasAttribute('aria-expanded')) ui.langBtn.setAttribute('aria-expanded', 'false'); }
ui.langBtn.addEventListener('click', () => { if (Object.keys(config.copy).length < 2) { openForm(true); return; } const o = ui.langMenu.hidden; ui.langMenu.hidden = !o; ui.langBtn.setAttribute('aria-expanded', String(o)); });

/* ---------- 配置 ---------- */
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.append(probe);

function layout() {
  const W = ui.app.clientWidth, H = ui.app.clientHeight, cs = getComputedStyle(probe), safeT = parseFloat(cs.paddingTop) || 0, safeX = Math.max(parseFloat(cs.paddingLeft) || 0, parseFloat(cs.paddingRight) || 0);
  const { ledFont: lf, ledTitle, ledMessage, ledName } = config.style, LW = 500, v = names(), c = copy(), px = (n) => n + 'px';
  const wide = W - 2 * (safeX + 18), clear = W - 2 * (safeX + 62);            // clear: 右上のボタンを避けた幅

  // 到着画面
  drones.resize(W, H, devicePixelRatio || 1); confetti.resize(W, H, devicePixelRatio || 1); opening.resize(W, H, devicePixelRatio || 1);
  const led = (el, key, L, cy, color) => el.classList.toggle('plain', !drones.setText(key, L, lf, LW, W / 2, cy, color));
  const line = clamp(0.034 * H, 16, 32); ui.introLine.style.fontSize = px(line);
  opening.fit(Math.max(0.05 * H, safeT + (W < 600 ? 58 : 8)), H * 0.91 - 58 - line * 1.4 - H * 0.03 - 14);
  ui.introLine.style.top = px(opening.bottom + H * 0.03 + ui.introLine.offsetHeight / 2);

  // 完成画面。ドローンが同じ場所で、見出し → 受取人の名前 → メッセージ → 贈り主の名前 の順に描く（受取人が空欄なら introNameEmpty の言葉）。
  const narrow = W < H, big = Math.min(wide, W * (narrow ? 0.9 : 0.7)), y0 = Math.max(0.045 * H, safeT + (W < 600 && (audio.available || preview) ? 58 : 10)), room = H * (narrow ? 0.34 : 0.31), hold = tm.droneShow.hold;
  const title = layoutText(card.title, { family: lf, weight: LW, size: clamp((narrow ? 0.12 : 0.15) * H, 34, 170), maxW: big, minScale: 0.7, leading: 1.2 });
  const nameOf = (t) => layoutText(t, { family: lf, weight: LW, size: clamp((narrow ? 0.14 : 0.2) * H, 36, 200), maxW: big, leading: 1.12 });
  const pages = layoutMessage(say(card.message), { family: lf, weight: LW, maxW: big, maxH: room, max: clamp((narrow ? 0.085 : 0.12) * H, 30, 120), min: Math.min(clamp(W * 0.075, 23, 32), 0.07 * H) });
  shots = [{ key: 'title', L: title, color: ledTitle, hold }, { key: 'recipient', L: nameOf(toName('introName')), color: ledName, hold }, ...pages.map((L, i) => ({ key: 'message' + i, L, color: ledMessage, hold: Math.max(hold, 1500 + 110 * L.lines.join('').length) })), { key: 'name', L: nameOf(fill(c.signature, v)), color: ledName, hold }];
  const ledH = Math.max(...shots.map((f) => f.L.height)), ledW = Math.max(...shots.map((f) => f.L.width)), sy = Math.max(y0 + ledH / 2, (y0 + 0.36 * H) / 2);
  for (const f of shots) f.plain = !drones.setText(f.key, f.L, lf, LW, W / 2, sy, f.color);
  // 出し始めた後は、画面の向きなどで場面の数が変わっても時刻を動かさない
  if (view().G < readyAt() || !lap) lap = shots.reduce((s, f) => s + f.hold, 0) + tm.droneShow.morph * (shots.length - 1);
  drones.arrange(shots); ui.signature.style.top = px(sy);

  geo = { W, H }; stage.resize(W, H, devicePixelRatio || 1);
}
let pending = 0;
const relayout = () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => { if (stage && geo && (ui.app.clientWidth !== geo.W || ui.app.clientHeight !== geo.H)) { layout(); paint(); } }); };
addEventListener('resize', relayout); addEventListener('orientationchange', relayout);
visualViewport?.addEventListener('resize', keyboard); visualViewport?.addEventListener('scroll', keyboard);
function keyboard() {
  const vv = visualViewport, kb = Math.max(0, innerHeight - vv.height - vv.offsetTop), zoomed = vv.scale > 1.05;
  document.documentElement.style.setProperty('--vvh', zoomed || kb < 60 ? '100%' : vv.height + 'px');
  if (!zoomed) scrollTo(0, 0);
}

/* ---------- 描画 ---------- */
/** 入口のボタンを、画面上のバスドラに重ねる。小さく見えるときも指で押せる大きさにする */
function placeDrum() {
  if (ui.drumBtn.hidden || !stage.pose) return;
  const o = project(stage.pose, geo.W, geo.H, stage.sets.kit, RISER.y + 0.55, -6.44), d = Math.max(60, o.s * 1.5), s = ui.drumBtn.style;
  s.left = o.x + 'px'; s.top = o.y + 'px'; s.width = s.height = d + 'px';
}
function paint() {
  const v = view(); if (opening.draw(v, tm)) stage.render(v); confetti.draw(clock.now); drones.render(v, tm, stage.pad); paintDate(); placeDrum();
  const { T, G } = v, g = tm.finale;
  ui.veil.style.opacity = Math.max(clock.t0 < 0 ? 1 : 1 - smooth(T, 0, 600), reducedVeil(v, tm));
  // 許諾の表示。くまモンが出ている間だけ出す
  { const a = credit ? fujiAt(v.fete, reduced) : 0; ui.credit.style.opacity = a; ui.credit.style.visibility = a > 0 ? 'visible' : 'hidden'; }
  // ドローンで描けない環境では、その場面の文字をふつうに出す
  const now = G < 0 ? null : drones.showing(v.D, tm), f = now && shots[now.i]; ui.signature.classList.toggle('plain', !!f?.plain);
  if (f?.plain) { ui.signature.textContent = f.L.lines.join('\n'); ui.signature.style.fontSize = f.L.size + 'px'; }
  ui.signature.style.opacity = f?.plain ? now.a * smooth(G, g.signature - 420, g.signature - 20) : 0;
}
function step(dt) {
  clock.now += dt;
  runRanks(); runCues(); runEnd(); setState(stateAt(view()));
  if (!reduced && nextBits && clock.now >= nextBits) { confetti.snow(clock.now, 22); nextBits = clock.now + 1000; }
  paint();
}
const slow = { t: [], sum: 0, good: 0, raised: 0 };
function tune(dt) {
  slow.t.push(dt); slow.sum += dt;
  if (slow.t.length < 60 && !(slow.sum > 1500 && slow.t.length >= 5)) return;
  const m = slow.t.sort((a, b) => a - b)[slow.t.length >> 1]; slow.t = []; slow.sum = 0;
  if (m > 27) { slow.good = 0; stage.lower(); return; }
  // 一時的な遅さだった場合は、十分に余裕が続いてから元の画質へ戻す（行き来を繰り返さないよう3段まで）
  slow.good = m < 18 ? slow.good + 1 : 0;
  if (slow.good >= 4 && slow.raised < 3 && stage.raise()) { slow.good = 0; slow.raised++; }
}
function frame(ts) {
  requestAnimationFrame(frame);
  if (manual || !stage || clock.t0 < 0) { last = ts; return; }
  const dt = ts - last; last = ts;
  if (dt <= 0) return;
  step(Math.min(dt, 250));                              // 遅い端末でも場面を飛ばさない
  // 描画が間に合わない端末では、背景の装飾から段階的に軽くする
  if (!query.has('quality')) tune(dt);
}
document.addEventListener('visibilitychange', () => { audio.setHidden(document.hidden); last = performance.now(); slow.t = []; slow.sum = 0; });

/* ---------- 音声・通知 ---------- */
function paintAudio() {
  const c = copy(); ui.audioBtn.hidden = !audio.available || panel; ui.audioBtn.setAttribute('aria-pressed', String(audio.on)); ui.audioBtn.setAttribute('aria-label', audio.on ? c.audioOff : c.audioOn);
}
ui.audioBtn.addEventListener('click', () => audio.toggle());
// iPhone では着信や画面ロックのあとに音が止まったままになることがある。次に画面へ触れたときに再開する
for (const type of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(type, (e) => { if (!ui.audioBtn.contains(e.target)) audio.revive(); }, { capture: true, passive: true });
function toast(text) { ui.toast.textContent = text; ui.toast.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => ui.toast.classList.remove('show'), 5000); }

/* ---------- 作成と編集 ---------- */
let previewed = false, fromStart = false;      // fromStart: 最初の画面から開いた。閉じたら最初の画面へ戻る
function editorBack() { audio.close(); previewed = true; editor.load(draft); ui.app.inert = true; editor.show(); if (panel) editor.root.scrollTop = scrolled; }
let scrolled = 0;      // 「パネル確認」を押したときのフォームの位置。戻ったら同じところを見せる
function show(d, how) { draft = d; previewed = true; scrolled = editor.root.scrollTop; editor.hide(); ui.app.inert = false; open(draft, { asPreview: true, ...how }); ui.previewBack.focus({ preventScroll: true }); usedKeyboard = false; }
const editor = new Editor(config, {
  copy, locale: () => locale,
  onPreview: (d) => show(d), onPanel: (d) => show(d, { asPanel: true }),
  onClose: () => { editor.hide(); ui.app.inert = false; if (previewed) { previewed = false; open(received, { final: !fromStart }); } if (usedKeyboard) (fromStart ? ui.langBtn : ui.drumBtn).focus({ preventScroll: true }); fromStart = false; },
});
function openForm(start) {
  if (preview) { editorBack(); return; }
  fromStart = start;
  // 表示中のカードをもとに、次の1枚を作る。受取人と贈り主は引き継がない
  // 音楽は止める。戻ると、バスドラから開いたときは完成画面を開き直して音楽も始め、地球のボタンから開いたときは最初の画面を出す
  audio.close(); previewed = true; editor.load({ ...card, recipient: '', sender: '' }, { offer: true }); ui.app.inert = true; editor.show();
}
ui.drumBtn.addEventListener('click', () => openForm(false));
ui.previewBack.addEventListener('click', editorBack);

/* ---------- 起動 ---------- */
let asked = 0;
/** 戻り値: 出すべき知らせの文言名（なければ空）。待つ間に別のリンクへ移ったら null。 */
async function receive() {
  const mine = ++asked, link = cardId(location.hash), r = link?.id ? await fetchCard(link.id, config) : link;
  if (mine !== asked) return null;
  if (r?.card) locale = r.locale;
  received = r?.card ?? config.card;
  return r?.offline ? 'loadFailed' : r?.error ? 'invalidLink' : '';
}
async function createStage() {
  const force2d = query.has('simple');
  if (!force2d) {
    try {
      const { Stage3D } = await import('./stage3d.js');
      return new Stage3D(ui.stage, config, { reduced, tier: clamp(parseInt(query.get('quality') ?? '0', 10) || 0, 0, 3) });
    } catch (e) { console.warn('3D描画を使えないため、簡易描画に切り替えます。', e.message); }
  }
  return simpleStage();
}
async function simpleStage() {
  const c = ui.stage.cloneNode(); ui.stage.replaceWith(c); ui.stage = c;
  const { Stage2D } = await import('./stage2d.js'); return new Stage2D(c, config, { reduced });
}


{
  ui.loading.querySelector('b').textContent = copy().loadingLabel;
  const job = receive();          // 保存先への問い合わせは、描画の準備と並行して進める
  await new Promise((r) => setTimeout(r, 30));          // 読み込み表示を先に描かせる
  stage = await createStage(); const bad = await job; card = received;
  await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
  ui.stage.addEventListener('webglcontextlost', async (e) => {
    e.preventDefault(); const next = await simpleStage(); const b = stage.board; stage = next; Object.assign(stage.board, { rows: b.rows, active: b.active, fix: b.fix, quiet: b.quiet, dirty: true }); stage.resize(geo.W, geo.H, devicePixelRatio || 1); applyText(); layout();
  });
  audio.open(card.musicId); applyText(); layout(); await Promise.all([stage.prepare(), opening.prepare()]); stage.render(view());
  last = performance.now(); open(received); if (bad) toast(copy()[bad]);
  // ?edit: 標準のカードの十大ニュースを入力する入口。演出を飛ばしてフォームを開く
  if (query.has('edit')) { document.getElementById('edExport').hidden = false; previewed = true; editor.load(received, { offer: true }); ui.app.inert = true; editor.show(); }
  addEventListener('hashchange', async () => { const err = await receive(); if (err === null) return; editor.hide(); ui.app.inert = false; previewed = false; open(received); if (err) toast(copy()[err]); });
  reducedQuery.addEventListener?.('change', () => location.reload());
  requestAnimationFrame(frame);
}

// 確認用。?debug を付けたときだけ、時計を手動で進められる。
if (query.has('debug')) window.__card = { get state() { return state; }, get view() { return view(); }, get stage() { return stage; }, get shots() { return shots; }, get rank() { return rank; }, get list() { return list; }, confetti, get readyAt() { return readyAt(); }, drones, audio, clock, config, get end() { return end; }, get card() { return card; }, get received() { return received; }, hold: (on = true) => { manual = on; }, step: (ms, slice = 50) => { for (let t = ms; t > 0; t -= slice) step(Math.min(slice, t)); return state; } };
