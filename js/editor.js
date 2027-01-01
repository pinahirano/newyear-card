// 受け手が次の贈り主になるための編集・共有画面。元のカードは書き換えない。
import { BACKDROPS, TEXT_KEYS, backdropOf, checkNews, checkText, fill, graphemes, normalizeText } from './config.js';
import { saveCard } from './share.js';
import { NewsForm } from './news-form.js';

const $ = (id) => document.getElementById(id), DRAFT = 'newyear-card-draft-1';      // 途中保存は、この端末のブラウザの中だけに置く
const IDS = { recipient: 'edRecipient', sender: 'edSender', introLine: 'edIntroLine', title: 'edTitle', message: 'edMessage', newsTitle: 'edNewsTitle' };

/** 日本語入力の変換確定の Enter では送信しない */
export function guardIme(input) {
  let ended = 0;
  input.addEventListener('compositionend', () => { ended = performance.now(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229 || performance.now() - ended < 60)) e.preventDefault();
  });
}
export function errorText(key, value, config, copy) {
  const e = checkText(key, value, config.limits);
  return e ? fill(copy[e.code], { field: copy[key + 'Label'], max: e.max }) : '';
}

export class Editor {
  constructor(config, { copy, locale, onPreview, onPanel, onClose }) {
    Object.assign(this, { config, copy, locale, onPreview, onPanel, onClose });
    this.root = $('editor');
    const s = config.sharing;
    this.saved = new Map();
    this.keys = TEXT_KEYS.filter((k) => k === 'recipient' || k === 'sender' || s.allowTextEdit);
    for (const k of TEXT_KEYS) {
      const el = $(IDS[k]); el.closest('.field').hidden = !this.keys.includes(k);
      el.addEventListener('input', () => { this.count(k); this.showError(k, ''); this.touched(); });
      if (el.tagName === 'INPUT') guardIme(el);
    }
    for (const id of ['edMusic', 'edBackdrop']) $(id).addEventListener('change', () => this.touched());
    this.news = new NewsForm(config, { copy, onChange: () => this.touched() });
    $('edResume').addEventListener('click', () => { const d = this.draft(); if (d) this.fillIn(d); $('edDraft').hidden = true; $('edHeading').focus(); });
    $('edFresh').addEventListener('click', () => { this.dropDraft(); $('edHeading').focus(); });
    $('edClear').addEventListener('click', () => { if (!confirm(this.c.draftClearAsk)) return; this.dropDraft(); this.fillIn({ ...this.base, recipient: '', sender: '', introLine: this.config.card.introLine, title: this.config.card.title, message: this.config.card.message, newsTitle: this.config.card.newsTitle, news: this.news.standard() }); this.clearStatus(); });
    $('edExport').addEventListener('click', () => this.export());
    $('edForm').addEventListener('submit', (e) => { e.preventDefault(); const c = this.collect(false); if (c) this.onPreview(c); });
    $('edPanel').addEventListener('click', () => { const c = this.collect(false, ['newsTitle']); if (c) this.onPanel(c); });
    $('edBack').addEventListener('click', () => this.onClose());
    $('edShare').addEventListener('click', () => this.share());
    $('edCopy').addEventListener('click', () => this.copyLink());
    this.root.addEventListener('keydown', (e) => this.trap(e));
  }
  get c() { return this.copy(); }

  translate() {
    const c = this.c, t = (id, v) => { $(id).textContent = v; };
    t('edHeading', c.editorHeading); t('edPreview', c.preview); t('edPanel', c.panelCheck); t('edShare', c.share); t('edCopy', c.copyLink); t('edBack', c.back);
    t('edResume', c.draftResume); t('edFresh', c.draftNew); t('edClear', c.draftClear); t('edExport', c.exportButton); $('edDraft').querySelector('p').textContent = c.draftFound; this.news.translate();
    for (const k of TEXT_KEYS) this.root.querySelector(`label[for=${IDS[k]}]`).textContent = c[k + 'Label'];
    $('edRecipient').placeholder = c.recipientPlaceholder; $('edSender').placeholder = c.senderPlaceholder;
    this.root.querySelector('label[for=edMusic]').textContent = c.musicLabel;
    const { audio, sharing } = this.config, sel = $('edMusic'), now = sel.value, usable = audio.enabled && audio.tracks.some((x) => x.src);
    $('musicField').hidden = !(usable && sharing.allowMusicChoice);
    sel.replaceChildren(...audio.tracks.map((x) => new Option(x.label[this.locale()] ?? Object.values(x.label)[0] ?? x.id, x.id)));
    sel.value = now;
    this.root.querySelector('label[for=edBackdrop]').textContent = c.backdropLabel; const b = $('edBackdrop'), had = b.value; b.replaceChildren(...BACKDROPS.map((id) => new Option(c['backdrop_' + id], id))); b.value = backdropOf(had);
  }
  /** offer: 前に入力した途中の内容があれば、続きから始めるかを尋ねる */
  load(draft, { offer = false } = {}) {
    this.base = { ...draft }; this.translate(); this.fillIn(draft); this.clearStatus(); $('edDraft').hidden = !(offer && this.draft());
  }
  fillIn(d) {
    for (const k of TEXT_KEYS) { $(IDS[k]).value = d[k]; this.count(k); this.showError(k, ''); }
    $('edMusic').value = this.config.audio.tracks.some((t) => t.id === d.musicId) ? d.musicId : 'silent'; $('edBackdrop').value = backdropOf(d.backdrop); this.news.load(d.news);
  }
  /** いま入力欄にある内容（検査前） */
  snapshot() { const d = { ...this.base, news: this.news.value() }; for (const k of TEXT_KEYS) d[k] = $(IDS[k]).value; if (!$('musicField').hidden) d.musicId = $('edMusic').value; d.backdrop = $('edBackdrop').value; return d; }
  touched() { this.clearStatus(); $('edDraft').hidden = true; try { localStorage.setItem(DRAFT, JSON.stringify(this.snapshot())); } catch { /* 途中保存を使えない環境 */ } }
  draft() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT)); if (d) for (const k of ['introLine', 'newsTitle']) d[k] ??= this.config.card[k];      // この欄ができる前の途中保存
      if (!d || !Array.isArray(d.news) || d.news.length !== 10 || ![...TEXT_KEYS, 'musicId'].every((k) => typeof d[k] === 'string')) return null;
      return d.news.every((n, i) => n?.rank === 10 - i && ['headline', 'date'].every((k) => typeof n[k] === 'string')) ? d : null;
    } catch { return null; }
  }
  dropDraft() { try { localStorage.removeItem(DRAFT); } catch { /* 同上 */ } $('edDraft').hidden = true; }
  /** 標準のカードにするためのファイル（tools/import-card.mjs で取り込む） */
  export() {
    const card = this.collect(true); if (!card) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ card }, null, 2)], { type: 'application/json' })); a.download = 'newyear-card.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  show() { this.root.hidden = false; this.root.scrollTop = 0; $('edHeading').focus({ preventScroll: true }); }
  hide() { this.root.hidden = true; }

  count(k) {
    const { maxChars } = this.config.limits[k], el = this.root.querySelector(`#${IDS[k]}`).closest('.field').querySelector('.count');
    const n = graphemes(normalizeText($(IDS[k]).value).replace(/\n/g, '')).length; el.textContent = `${n} / ${maxChars}`; el.classList.toggle('over', n > maxChars);
  }
  showError(k, msg) { const el = $(IDS[k]), p = el.closest('.field').querySelector('.err'); p.id = IDS[k] + 'Err'; p.textContent = msg; el.setAttribute('aria-invalid', String(!!msg)); el.setAttribute('aria-describedby', p.id); }
  /** full: 共有できる内容か（10件すべての見出しが必要）。プレビューでは未入力の順位を許す。keys: 検査する欄。ほかの欄は、入力されたまま受け取る */
  collect(full = true, keys = this.keys) {
    const card = { ...this.base }; let first = null;
    for (const k of this.keys) { const v = $(IDS[k]).value; if (!keys.includes(k)) { this.showError(k, ''); card[k] = v; continue; } const msg = errorText(k, v, this.config, this.c); this.showError(k, msg); if (msg) first ??= $(IDS[k]); card[k] = normalizeText(v); }
    const wrong = this.news.check(full); first ??= wrong; card.news = this.news.value();
    if (first) { first.focus(); first.scrollIntoView({ block: 'center' }); return null; }
    card.news = checkNews(card.news, this.config.limits, full); if (!card.news) return null;
    if (!$('musicField').hidden) card.musicId = $('edMusic').value;
    card.backdrop = $('edBackdrop').value;
    return card;
  }
  clearStatus() { $('edStatus').textContent = ''; $('edUrl').hidden = true; }
  manual(url) { $('edStatus').textContent = this.c.manualCopy; const u = $('edUrl'); u.hidden = false; u.value = url; u.setAttribute('aria-label', this.c.copyLink); u.focus(); u.select(); }
  /** すぐ渡せるリンク。まだ保存していない内容なら null。 */
  ready(card) { return this.saved.get(JSON.stringify([card, this.locale()])) ?? null; }
  /** 内容を保存してリンクを受け取る。保存できなければ null（リンクは渡さない）。 */
  async link(card) {
    if (!this.config.log.url) { $('edStatus').textContent = this.c.logOff; return null; }
    const now = this.ready(card); if (now) return now;
    const t = this.config.audio.tracks.find((x) => x.id === card.musicId), locale = this.locale(), key = JSON.stringify([card, locale]), buttons = [$('edShare'), $('edCopy')];
    buttons.forEach((b) => { b.disabled = true; }); $('edStatus').textContent = this.c.logging;
    try {
      const url = await saveCard(card, locale, (t ? t.label[locale] ?? t.id : card.musicId) + (card.backdrop === BACKDROPS[0] ? '' : '／' + this.c['backdrop_' + card.backdrop]), this.config);
      this.saved.set(key, url); this.clearStatus(); this.dropDraft(); return url;
    } catch { $('edStatus').textContent = this.c.logFailed; return null; } finally { buttons.forEach((b) => { b.disabled = false; }); }
  }
  async copyLink() {
    const card = this.collect(); if (!card) return;
    this.clearStatus(); const wait = this.config.log.url && !this.ready(card), job = this.link(card);
    try {
      // 保存を待つ間に「押した直後」の扱いが切れる端末があるため、コピーの予約を先にしておく
      if (wait && navigator.clipboard.write && window.ClipboardItem) {
        const text = job.then((url) => { if (!url) throw 0; return new Blob([url], { type: 'text/plain' }); }); text.catch(() => {});
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
      } else { const url = await job; if (!url) return; await navigator.clipboard.writeText(url); }
      $('edStatus').textContent = this.c.copied;
    } catch { const url = await job; if (url) this.manual(url); }
  }
  async share() {
    const card = this.collect(); if (!card) return;
    this.clearStatus(); if (!navigator.share) return this.copyLink();
    const url = await this.link(card); if (!url) return;
    const data = { title: fill(this.c.shareTitle, { sender: card.sender }), url };
    if (navigator.canShare && !navigator.canShare(data)) return this.copyLink();
    try { await navigator.share(data); } catch (e) { if (e.name !== 'AbortError') this.manual(url); }
  }
  trap(e) {
    if (e.key === 'Escape' && !e.isComposing) { this.onClose(); return; }
    if (e.key !== 'Tab') return;
    const f = [...this.root.querySelectorAll('input,textarea,select,button')].filter((x) => x.offsetParent !== null), a = f[0], z = f.at(-1);
    if (e.shiftKey && (document.activeElement === a || document.activeElement === $('edHeading'))) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
}
