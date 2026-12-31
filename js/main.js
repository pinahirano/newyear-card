// 全体の進行。時計を1つだけ持ち、状態と経過ミリ秒からすべての見た目を決める。
import { loadConfig, fill, cellsOf } from './config.js';
import { cardId, fetchCard } from './share.js';
import { CardAudio } from './audio.js';
import { Editor, errorText, guardIme } from './editor.js';
import { layoutText, layoutMessage } from './lettering.js';
import { Drones } from './drones.js';
import { Confetti } from './confetti.js';
import { Opening } from './opening.js';
import { BOARD, boardLift, clamp, smooth, project, reducedVeil } from './set.js';
import { Board } from './board.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const ui = Object.fromEntries(['app', 'stage', 'drones', 'intro', 'introName', 'introLine', 'confetti', 'opening', 'startBtn', 'tapNext', 'skipBtn', 'when', 'live', 'title', 'message', 'signature', 'signatureText', 'audioBtn', 'langBtn', 'langMenu', 'previewBack', 'panel', 'createPrompt', 'newSender', 'createBtn', 'newSenderErr', 'veil', 'loading', 'toast'].map((id) => [id, $(id)]));

const config = await loadConfig();
const tm = config.timingMs;
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = reducedQuery.matches;

for (const [k, v] of Object.entries({ gold: config.style.gold, text: config.style.text, panel: config.style.panel, button: config.style.button, display: config.style.displayFont, led: config.style.ledFont, body: config.style.bodyFont })) document.documentElement.style.setProperty('--' + k, v);

let locale = config.locale, card = config.card, received = null, preview = false, draft = null;
const copy = () => config.copy[locale];

/* ---------- 時計と状態 ---------- */
// now は 20000 から始める（早送りで開始時刻をさかのぼっても負にならないように）
// t0: カードを開いた / s0: 「発表スタート」/ g0: 発表が終わった。いずれも now の値（まだなら -1）
const clock = { now: 2e4, t0: -1, s0: -1, g0: -1 };
let state = 'LOAD', fired = new Set(), stage = null, manual = false, last = 0, usedKeyboard = false, geo = null, shots = [], lap = 0;
// 発表の進み具合。list: 発表する順のニュース / rank: いま見せている1件 { item, s: 始めた時刻, f: 確定, e: 次へ } / single: 編集画面からの1件だけの確認
let list = [], at = -1, rank = null, single = null, lastTap = -1e9, nextBits = 0;
// 作成パネルは、ドローンが最後の場面（名前）を見せ終えてから出す
const panelAt = () => tm.finale.signature + lap, readyAt = () => panelAt() + tm.finale.panelIn;
const cues = [
  ['S', () => 0, () => { audio.effect('opening'); audio.cue('start'); }],
  ['S', () => tm.start.reveal, () => audio.cue('board')],      // 題字が抜けてスタジオが現れる瞬間
  ['G', () => 0, () => { audio.duck(false); }],
  ['G', () => tm.finale.gate, () => audio.effect('gate')],
  ['G', () => tm.finale.music, () => audio.cue('finale')],      // ドローン出現の効果音が鳴り終わってから
  ['G', () => tm.finale.signature, () => { ui.signatureText.hidden = false; if (!reduced) confetti.add(clock.now, 160, true); nextBits = clock.now + 1500; }],
  ['G', () => tm.finale.greeting, () => { document.body.dataset.greet = ''; }],
  ['G', panelAt, () => { if (showPanel()) { ui.panel.hidden = false; ui.panel.inert = true; } }],
  ['G', readyAt, () => { ui.panel.inert = false; }],
];
const audio = new CardAudio(config.audio, { onChange: paintAudio, onUnavailable: () => toast(copy().audioUnavailable) });
const drones = new Drones(ui.drones, { reduced }), confetti = new Confetti(ui.confetti), opening = new Opening(ui.opening, { reduced });
const showPanel = () => config.sharing.enabled;

function view() {
  const since = (z) => (z < 0 ? -1 : clock.now - z), fixed = rank && clock.now >= rank.f;
  return { now: clock.now, T: clock.t0 < 0 ? 0 : clock.now - clock.t0, S: since(clock.s0), G: since(clock.g0), B: rank ? clock.now - rank.s : 1e9, F: fixed ? clock.now - rank.f : -1, skipZoom: !list.length, beat: audio.beat(clock.now), state, reduced };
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
  ui.startBtn.hidden = next !== 'WAIT_START'; ui.tapNext.hidden = !show; ui.skipBtn.hidden = !(show || next === 'ZOOM') || !!single;
  if (usedKeyboard && !ui.app.inert && (next === 'WAIT_START' || (show && document.activeElement !== ui.skipBtn && document.activeElement !== ui.tapNext))) (show ? ui.tapNext : ui.startBtn).focus({ preventScroll: true });
}

/* ---------- 発表 ---------- */
const pace = (n) => (n === 1 ? tm.rank.top : n <= 3 ? tm.rank.high : tm.rank.normal);
const holdOf = (n) => Math.max(pace(n.rank).hold, tm.rank.readBase + tm.rank.readPerChar * cellsOf(n.headline).length);
/** 次の順位へ。s は始まりの時刻（前の終わりちょうど） */
function advance(s) {
  at++;
  if (at >= list.length) { if (single) { endSingle(); return; } finish(s); return; }
  const item = list[at], fix = reduced ? 900 : pace(item.rank).fix;
  rank = { item, s, f: s + fix, e: s + fix + holdOf(item), told: false };
  const ticks = stage.board.start(item, fix, { quiet: reduced }); audio.duck(true); audio.flaps(ticks); if (item.rank === 1 && !reduced) audio.effect('drumroll');
}
function settle() {
  const { item } = rank; rank.told = true; audio.cut('flaps', 'drumroll'); audio.effect(item.rank === 1 ? 'first' : 'fix'); audio.duck(false);
  if (item.rank === 1 && !reduced) confetti.add(clock.now, 260, true);
  ui.live.textContent = fill(copy().rankRead, item).replace(/\n/g, '').replace(/。(?=。)/g, '');
}
function finish(s) { clock.g0 = s; audio.cut('flaps', 'drumroll'); if (!rank && list.length) { at = list.length - 1; rank = { item: list[at], s: s - 1e6, f: s - 1e5, e: s, told: true }; stage.board.show(list); } }
function runRanks() {
  if (clock.s0 < 0 || clock.g0 >= 0) return;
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
function skipAll() {
  if (clock.s0 < 0 || clock.g0 >= 0 || single) return;
  audio.unlock(); audio.cue('board'); confetti.clear();
  if (list.length) { at = list.length - 1; const it = list[at]; rank = { item: it, s: clock.now - 1e6, f: clock.now - 1e5, e: clock.now, told: true }; stage.board.show(list); }
  // 照明とズームが途中なら、終わったところまで進める
  clock.s0 = Math.min(clock.s0, clock.now - tm.start.first); finish(clock.now); step(0);
}
ui.startBtn.addEventListener('click', tapStart); ui.tapNext.addEventListener('click', tapNext); ui.skipBtn.addEventListener('click', skipAll);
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
  const v = view();
  cues.forEach(([axis, at, run], i) => { if (!fired.has(i) && v[axis] >= at()) { fired.add(i); run(); } });
}

/* ---------- カードを開く ---------- */
function open(next, { asPreview = false, final = false, only = null } = {}) {
  card = next; preview = asPreview; single = only;
  list = only ? [only] : card.news.filter((n) => n.headline); at = -1; rank = null;
  Object.assign(clock, { t0: clock.now, s0: -1, g0: -1 });
  fired = new Set(); state = ''; delete document.body.dataset.greet; confetti.clear(); ui.live.textContent = '';
  ui.panel.hidden = true; ui.signatureText.hidden = true; ui.previewBack.hidden = !preview; ui.newSenderErr.textContent = '';
  stage.board.clear(); audio.open(card.musicId); applyText(); layout();
  if (final || only) {
    // final: 編集画面から元のカードの完成画面へ戻る / only: パネルの前から始める。途中の合図と音は繰り返さない。
    clock.now += 9e4; clock.s0 = clock.now - (final ? 6e4 : tm.start.first - 300);
    if (final) { finish(clock.now - readyAt() - 3e3); at = list.length; }
    audio.quiet = true; runCues(); audio.quiet = false;
  }
  setState(stateAt(view())); paint();
}
function endSingle() { single = null; rank = { ...rank, e: Infinity }; editorBack(); }

/* ---------- 文字 ---------- */
const names = () => ({ sender: card.sender, recipient: card.recipient });
/** 受取人が空欄のときは、代わりの言葉を出す */
const toName = (key) => { const c = copy(); return card.recipient ? fill(c[key], names()) : c[key + 'Empty']; };
function applyText() {
  const c = copy(), v = names(), set = (el, t) => { el.textContent = t; };
  document.documentElement.lang = locale; document.title = fill(c.pageTitle, v);
  set(ui.introLine, card.introLine); set(ui.startBtn, c.startButton); set(ui.skipBtn, c.skipButton); ui.tapNext.setAttribute('aria-label', c.nextAction);
  set(ui.message, card.message); set(ui.title, card.title); set(ui.signatureText, fill(c.signature, v));
  set(ui.createPrompt, c.createPrompt); set(ui.createBtn, c.createButton); set(ui.previewBack, c.back);
  ui.newSender.placeholder = c.senderPlaceholder; ui.newSender.setAttribute('aria-label', c.senderLabel);
  const many = Object.keys(config.copy).length > 1; ui.langBtn.disabled = !many;
  if (many) { ui.langBtn.setAttribute('aria-label', c.language); ui.langBtn.removeAttribute('aria-hidden'); } else ui.langBtn.setAttribute('aria-hidden', 'true');
  ui.langMenu.replaceChildren(...Object.entries(config.copy).map(([id, d]) => {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = d.localeName; b.lang = id; b.setAttribute('aria-current', String(id === locale));
    b.addEventListener('click', () => { locale = id; closeLang(); applyText(); layout(); ui.langBtn.focus(); }); li.append(b); return li;
  }));
  stage.setSign(card.newsTitle); paintAudio();
}
function closeLang() { ui.langMenu.hidden = true; ui.langBtn.setAttribute('aria-expanded', 'false'); }
ui.langBtn.addEventListener('click', () => { const o = ui.langMenu.hidden; ui.langMenu.hidden = !o; ui.langBtn.setAttribute('aria-expanded', String(o)); });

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
  const name = layoutText(toName('introName'), { family: lf, weight: LW, size: (W < H ? 0.085 : 0.1) * H, maxW: W < 600 ? wide : Math.min(clear, W * 0.86) });
  const top = Math.max(0.11 * H, safeT + (W < 600 ? 58 : 8) + name.height / 2);
  ui.introName.textContent = name.lines.join('\n'); Object.assign(ui.introName.style, { fontSize: px(name.size), top: px(top) }); led(ui.introName, 'intro', name, top, ledName);
  const line = clamp(0.034 * H, 16, 32); ui.introLine.style.fontSize = px(line);
  opening.fit(top + name.height / 2 + 4, H * 0.91 - 58 - line * 1.4 - H * 0.03 - 14);
  ui.introLine.style.top = px(opening.bottom + H * 0.03 + ui.introLine.offsetHeight / 2);

  // 完成画面。ドローンが同じ場所で、見出し → 受取人の名前 → メッセージ → 贈り主の名前 の順に描く（受取人が空欄なら introNameEmpty の言葉）。
  const narrow = W < H, big = Math.min(wide, W * (narrow ? 0.9 : 0.7)), y0 = Math.max(0.045 * H, safeT + (W < 600 && (audio.available || preview) ? 58 : 10)), room = H * (narrow ? 0.34 : 0.31), hold = tm.droneShow.hold;
  const title = layoutText(card.title, { family: lf, weight: LW, size: clamp((narrow ? 0.12 : 0.15) * H, 34, 170), maxW: big, minScale: 0.7, leading: 1.2 });
  const nameOf = (t) => layoutText(t, { family: lf, weight: LW, size: clamp((narrow ? 0.14 : 0.2) * H, 36, 200), maxW: big, leading: 1.12 });
  const pages = layoutMessage(card.message, { family: lf, weight: LW, maxW: big, maxH: room, max: clamp((narrow ? 0.085 : 0.12) * H, 30, 120), min: Math.min(clamp(W * 0.075, 23, 32), 0.07 * H) });
  shots = [{ key: 'title', L: title, color: ledTitle, hold }, { key: 'recipient', L: nameOf(toName('introName')), color: ledName, hold }, ...pages.map((L, i) => ({ key: 'message' + i, L, color: ledMessage, hold: Math.max(hold, 1500 + 110 * L.lines.join('').length) })), { key: 'name', L: nameOf(fill(c.signature, v)), color: ledName, hold }];
  const ledH = Math.max(...shots.map((f) => f.L.height)), ledW = Math.max(...shots.map((f) => f.L.width)), sy = Math.max(y0 + ledH / 2, (y0 + 0.36 * H) / 2);
  for (const f of shots) f.plain = !drones.setText(f.key, f.L, lf, LW, W / 2, sy, f.color);
  // 出し始めた後は、画面の向きなどで場面の数が変わっても時刻を動かさない
  if (view().G < panelAt() || !lap) lap = shots.reduce((s, f) => s + f.hold, 0) + tm.droneShow.morph * (shots.length - 1);
  drones.arrange(shots); ui.signature.style.top = px(sy);

  const wasHidden = ui.panel.hidden; ui.panel.hidden = false; const panelH = showPanel() ? ui.panel.offsetHeight : 0; ui.panel.hidden = wasHidden;
  geo = { W, H, panelH }; stage.resize(W, H, devicePixelRatio || 1);
}
let pending = 0;
const relayout = () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => { if (stage && geo && (ui.app.clientWidth !== geo.W || ui.app.clientHeight !== geo.H)) { layout(); paint(); } }); };
addEventListener('resize', relayout); addEventListener('orientationchange', relayout);
visualViewport?.addEventListener('resize', keyboard); visualViewport?.addEventListener('scroll', keyboard);
function keyboard() {
  const vv = visualViewport, kb = Math.max(0, innerHeight - vv.height - vv.offsetTop), zoomed = vv.scale > 1.05;
  document.documentElement.style.setProperty('--kb', zoomed || kb < 60 ? '0px' : kb + 'px');
  document.documentElement.style.setProperty('--vvh', zoomed || kb < 60 ? '100%' : vv.height + 'px');
  if (!zoomed) scrollTo(0, 0);
}

/* ---------- 描画 ---------- */
const move = (el, x, y) => { el.style.transform = `translate(${x}px,${y}px)`; };
function paint() {
  const v = view(); if (opening.draw(v, tm)) stage.render(v); confetti.draw(clock.now); drones.render(v, tm, stage.mouth); paintDate();
  const { T, G } = v, { panelH } = geo, g = tm.finale;
  ui.veil.style.opacity = Math.max(clock.t0 < 0 ? 1 : 1 - smooth(T, 0, 600), reducedVeil(v, tm));
  // ドローンで描けない環境では、その場面の文字をふつうに出す
  const now = G < 0 ? null : drones.showing(G, tm), f = now && shots[now.i]; ui.signature.classList.toggle('plain', !!f?.plain);
  if (f?.plain) { ui.signature.textContent = f.L.lines.join('\n'); ui.signature.style.fontSize = f.L.size + 'px'; }
  ui.signature.style.opacity = f?.plain ? now.a * smooth(G, g.signature - 420, g.signature - 20) : 0;
  if (!ui.panel.hidden) { const k = reduced ? 1 : smooth(G, panelAt(), readyAt()); ui.panel.style.transform = k >= 1 ? 'none' : `translateY(${(1 - k) * (panelH + 4)}px)`; ui.panel.style.opacity = reduced ? smooth(G, panelAt(), readyAt()) : 1; }
}
function step(dt) {
  clock.now += dt;
  runRanks(); runCues(); setState(stateAt(view()));
  if (clock.g0 >= 0 && !reduced && nextBits && clock.now >= nextBits) { confetti.add(clock.now, 14); nextBits = clock.now + 1000 + Math.random() * 1000; }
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
  const c = copy(); ui.audioBtn.hidden = !audio.available; ui.audioBtn.setAttribute('aria-pressed', String(audio.on)); ui.audioBtn.setAttribute('aria-label', audio.on ? c.audioOff : c.audioOn);
}
ui.audioBtn.addEventListener('click', () => audio.toggle());
// iPhone では着信や画面ロックのあとに音が止まったままになることがある。次に画面へ触れたときに再開する
for (const type of ['touchend', 'pointerup']) document.addEventListener(type, (e) => { if (!ui.audioBtn.contains(e.target)) audio.revive(); }, { capture: true, passive: true });
function toast(text) { ui.toast.textContent = text; ui.toast.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => ui.toast.classList.remove('show'), 5000); }

/* ---------- 作成と編集 ---------- */
let previewed = false;
function editorBack() { audio.stop(); previewed = true; editor.load(draft); ui.app.inert = true; editor.show(); }
const editor = new Editor(config, {
  copy, locale: () => locale,
  onPreview: (d) => { draft = d; previewed = true; ui.newSender.value = d.sender; editor.hide(); ui.app.inert = false; open(draft, { asPreview: true }); ui.previewBack.focus({ preventScroll: true }); usedKeyboard = false; },
  onCheck: (it, d) => { draft = d; previewed = true; editor.hide(); ui.app.inert = false; audio.open(d.musicId); audio.unlock(); open({ ...received, newsTitle: d.newsTitle.trim() || received.newsTitle, musicId: d.musicId }, { asPreview: true, only: it }); usedKeyboard = false; },
  onClose: () => { editor.hide(); ui.app.inert = false; if (previewed) { previewed = false; open(received, { final: true }); } ui.newSender.focus({ preventScroll: true }); },
});
guardIme(ui.newSender);
ui.newSender.addEventListener('input', () => { ui.newSenderErr.textContent = ''; ui.newSender.removeAttribute('aria-invalid'); });
ui.panel.addEventListener('submit', (e) => {
  e.preventDefault(); if (state !== 'FINAL') return;
  const msg = errorText('sender', ui.newSender.value, config, copy()); ui.newSenderErr.textContent = msg;
  if (msg) { ui.newSender.setAttribute('aria-invalid', 'true'); ui.newSender.focus(); return; }
  // 表示中のカード（届いたカード、またはプレビュー中のカスタマイズ版）をもとに、次の1枚を作る。受取人だけは引き継がない
  previewed = false; editor.load({ ...card, recipient: '', sender: ui.newSender.value.trim() }, { offer: true }); ui.app.inert = true; editor.show();
});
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
    e.preventDefault(); const next = await simpleStage(); const b = stage.board; stage = next; Object.assign(stage.board, { rows: b.rows, active: b.active, fix: b.fix, quiet: b.quiet, dirty: true }); applyText(); layout();
  });
  audio.open(card.musicId); applyText(); layout(); await Promise.all([stage.prepare(), opening.prepare()]); stage.render(view());
  last = performance.now(); open(received); if (bad) toast(copy()[bad]);
  // ?edit: 標準のカードの十大ニュースを入力する入口。演出を飛ばしてフォームを開く
  if (query.has('edit')) { document.getElementById('edExport').hidden = false; previewed = true; editor.load(received, { offer: true }); ui.app.inert = true; editor.show(); }
  addEventListener('hashchange', async () => { const err = await receive(); if (err === null) return; editor.hide(); ui.app.inert = false; previewed = false; ui.newSender.value = ''; open(received); if (err) toast(copy()[err]); });
  reducedQuery.addEventListener?.('change', () => location.reload());
  requestAnimationFrame(frame);
}

// 確認用。?debug を付けたときだけ、時計を手動で進められる。
if (query.has('debug')) window.__card = { get state() { return state; }, get view() { return view(); }, get stage() { return stage; }, get shots() { return shots; }, get rank() { return rank; }, get list() { return list; }, confetti, get readyAt() { return readyAt(); }, drones, audio, clock, config, get card() { return card; }, get received() { return received; }, hold: (on = true) => { manual = on; }, step: (ms, slice = 50) => { for (let t = ms; t > 0; t -= slice) step(Math.min(slice, t)); return state; } };
