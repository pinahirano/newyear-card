// 十大ニュースの入力欄。第10位から第1位の順に並べ、1件ずつ開いて入力する。
import { NEWS_KEYS, RANKS, checkText, emptyNews, fill, graphemes, normalizeText } from './config.js';
import { guardIme } from './editor.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export class NewsForm {
  constructor(config, { copy, onChange, onCheck }) {
    Object.assign(this, { config, copy, onChange, onCheck }); this.rows = RANKS.map((rank, i) => this.row(rank, i)); $('newsList').replaceChildren(...this.rows.map((r) => r.li));
    $('pasteOpen').addEventListener('click', () => { const box = $('pasteBox'); box.hidden = !box.hidden; $('pasteOpen').setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) $('pasteText').focus(); });
    $('pasteApply').addEventListener('click', () => this.paste());
  }
  get c() { return this.copy(); }
  /** 何も入力していない状態。第1位だけは標準の見出しを入れておく */
  empty() { return emptyNews().map((n) => (n.rank === 1 ? { ...n, headline: this.c.newsFirst } : n)); }

  row(rank, i) {
    const r = { rank, fields: {} }, name = el('b'), sum = el('span'), head = el('button', { type: 'button', className: 'head' }, name, sum), body = el('div', { className: 'body', id: `news${rank}`, hidden: true });
    head.setAttribute('aria-expanded', 'false'); head.setAttribute('aria-controls', body.id); head.addEventListener('click', () => this.open(r, body.hidden));
    for (const k of Object.keys(NEWS_KEYS)) {
      const id = `news${rank}${k}`, input = k === 'headline' ? el('textarea', { rows: 2, id }) : el('input', { type: 'text', id }), label = el('label', { htmlFor: id }), count = el('span', { className: 'count' }), err = el('p', { className: 'err', id: id + 'Err' }); err.setAttribute('role', 'alert'); input.setAttribute('aria-describedby', err.id);
      input.addEventListener('input', () => { this.error(r, k, ''); this.paint(r); this.progress(); this.onChange(); }); if (k !== 'headline') guardIme(input);
      r.fields[k] = { input, label, count, err }; body.append(el('div', { className: 'field' }, label, count, input, err));
    }
    const up = el('button', { type: 'button', disabled: i === 0 }), down = el('button', { type: 'button', disabled: i === RANKS.length - 1 }), check = el('button', { type: 'button' });
    up.addEventListener('click', () => this.swap(i, i - 1)); down.addEventListener('click', () => this.swap(i, i + 1));
    check.addEventListener('click', () => { if (this.test(r, true)) { r.fields.headline.input.focus(); return; } this.onCheck(this.read(r)); });
    body.append(el('div', { className: 'acts' }, up, down, check)); Object.assign(r, { name, sum, head, body, up, down, check, li: el('li', {}, head, body) }); return r;
  }

  translate() {
    const c = this.c, t = (id, v) => { $(id).textContent = v; }, L = { headline: c.newsHeadlineLabel, date: c.newsDateLabel, comment: c.newsCommentLabel };
    t('newsHeading', c.newsHeading); t('pasteOpen', c.pasteOpen); t('pasteApply', c.pasteApply); $('pasteBox').querySelector('label').textContent = c.pasteLabel;
    const o = $('pasteOrder'), now = o.value || '10'; o.replaceChildren(new Option(c.pasteFrom10, '10'), new Option(c.pasteFrom1, '1')); o.value = now; o.setAttribute('aria-label', c.pasteOpen);
    this.rows.forEach((r, i) => {
      r.name.textContent = fill(c.rankName, { rank: r.rank }); for (const k in L) r.fields[k].label.textContent = L[k];
      r.fields.headline.input.placeholder = c.newsHeadlinePlaceholder; r.fields.date.input.placeholder = c.newsDatePlaceholder; r.up.textContent = c.newsUp; r.down.textContent = c.newsDown; r.check.textContent = c.newsCheck;
      if (i) r.up.setAttribute('aria-label', fill(c.newsSwap, { rank: RANKS[i - 1] })); if (i < 9) r.down.setAttribute('aria-label', fill(c.newsSwap, { rank: RANKS[i + 1] })); this.paint(r);
    });
    this.progress();
  }
  load(news) { this.rows.forEach((r, i) => { for (const k in NEWS_KEYS) { r.fields[k].input.value = news[i][k]; this.error(r, k, ''); } this.paint(r); this.open(r, false); }); this.progress(); }
  read(r) { const o = { rank: r.rank }; for (const k in NEWS_KEYS) o[k] = normalizeText(r.fields[k].input.value); return o; }
  value() { return this.rows.map((r) => this.read(r)); }
  open(r, on) { r.body.hidden = !on; r.head.setAttribute('aria-expanded', String(on)); }
  progress() { $('newsProgress').textContent = fill(this.c.newsProgress, { count: this.rows.filter((r) => this.read(r).headline).length }); }
  paint(r) {
    const v = this.read(r); r.sum.textContent = v.headline.replace(/\n/g, ' ') || this.c.newsEmpty; r.sum.classList.toggle('none', !v.headline);
    for (const [k, lim] of Object.entries(NEWS_KEYS)) { const n = graphemes(v[k].replace(/\n/g, '')).length, max = this.config.limits[lim].maxChars, e = r.fields[k].count; e.textContent = `${n} / ${max}`; e.classList.toggle('over', n > max); }
  }
  error(r, k, msg) { const f = r.fields[k]; f.err.textContent = msg; f.input.setAttribute('aria-invalid', String(!!msg)); }
  /** 1件を検査し、最初の誤りの入力欄を返す（なければ null） */
  test(r, full) {
    const c = this.c, label = { headline: c.newsHeadlineLabel, date: c.newsDateLabel, comment: c.newsCommentLabel }; let bad = null;
    for (const [k, lim] of Object.entries(NEWS_KEYS)) {
      const e = checkText(lim, r.fields[k].input.value, this.config.limits), skip = e?.code === 'required' && !full;
      this.error(r, k, !e || skip ? '' : e.code === 'required' ? fill(c.newsMissing, { rank: r.rank }) : fill(c[e.code], { field: label[k], max: e.max })); if (e && !skip) bad ??= r.fields[k].input;
    }
    return bad;
  }
  check(full) { let first = null; for (const r of this.rows) { const bad = this.test(r, full); if (bad && !first) { first = bad; this.open(r, true); } } return first; }
  swap(a, b) {
    const A = this.rows[a], B = this.rows[b]; for (const k in NEWS_KEYS) { const t = A.fields[k].input.value; A.fields[k].input.value = B.fields[k].input.value; B.fields[k].input.value = t; this.error(A, k, ''); this.error(B, k, ''); }
    this.paint(A); this.paint(B); this.open(A, false); this.open(B, true); const f = a > b ? B.up : B.down; (f.disabled ? B.head : f).focus(); this.onChange();
  }
  paste() {
    // 行頭の「第1位」「1位：」「1.」「①」などを取り除く。「2026年…」や「7万円…」のような本文の数字は残す
    const strip = (l) => l.replace(/^[\s　]*(?:第?\s*[0-9０-９]{1,2}\s*位[\s　:：.．、)）]*|[0-9０-９]{1,2}(?:[.．](?![0-9０-９])|[)）:：、])[\s　]*|[①-⑩][\s　]*|[・●■◆][\s　]*)/u, '').trim();
    const lines = $('pasteText').value.split(/\r?\n/).map(strip).filter(Boolean).slice(0, 10); if (!lines.length) { $('pasteText').focus(); return; }
    const order = $('pasteOrder').value === '1' ? [...this.rows].reverse() : this.rows;
    lines.forEach((l, i) => { const r = order[i]; r.fields.headline.input.value = l; this.paint(r); this.open(r, false); }); this.progress(); this.onChange();
    for (const r of order.slice(0, lines.length)) if (this.test(r, false)) this.open(r, true);      // 長すぎる見出しは、開いて理由を見せる
    $('pasteText').value = ''; $('pasteBox').hidden = true; $('pasteOpen').setAttribute('aria-expanded', 'false'); $('edStatus').textContent = fill(this.c.pasteDone, { count: lines.length }); $('pasteOpen').focus();
  }
}
