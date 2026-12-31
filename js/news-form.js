// パネルに出すメッセージの入力欄。10行をまとめて貼り付ける。いちばん上の行が第1位になる。
import { NEWS_KEYS, RANKS, cellsOf, checkText, fill, normalizeText } from './config.js';

const $ = (id) => document.getElementById(id);
const ROWS = RANKS.length;
/** 行頭の「第1位」「1位：」「1.」「①」などを取り除く。「2026年…」や「7万円…」のような本文の数字は残す */
const strip = (l) => l.replace(/^[\s　]*(?:第?\s*[0-9０-９]{1,2}\s*位[\s　:：.．、)）]*|[0-9０-９]{1,2}(?:[.．](?![0-9０-９])|[)）:：、])[\s　]*|[①-⑩][\s　]*|[・●■◆][\s　]*)/u, '').trim();

export class NewsForm {
  constructor(config, { copy, onChange }) {
    Object.assign(this, { config, copy, onChange }); this.input = $('newsText');
    this.input.addEventListener('input', () => { this.check(false); this.progress(); this.onChange(); });
  }
  get c() { return this.copy(); }
  /** 標準のメッセージ */
  standard() { return this.config.card.news.map((n) => ({ ...n })); }
  translate() {
    const c = this.c; $('newsHeading').textContent = c.newsHeading; $('newsHint').textContent = c.newsHint; document.querySelector('label[for=newsText]').textContent = c.newsPaste; this.progress();
  }
  load(news) { this.input.value = [...news].reverse().map((n) => n.headline + (n.date ? '／' + n.date : '')).join('\n').trimEnd(); this.error(''); this.progress(); }
  /** 空の行を除いた各行。行の終わりの「／7月28日」は時期として分ける */
  lines() {
    return this.input.value.split(/\r?\n/).map(strip).filter(Boolean).map((l) => { const i = l.lastIndexOf('／'), cut = i > 0; return { headline: normalizeText(cut ? l.slice(0, i) : l), date: normalizeText(cut ? l.slice(i + 1) : '') }; });
  }
  value() { const l = this.lines(); return RANKS.map((rank) => ({ rank, headline: l[rank - 1]?.headline ?? '', date: l[rank - 1]?.date ?? '' })); }
  progress() { const n = this.lines().length, e = $('newsProgress'); e.textContent = fill(this.c.newsProgress, { count: n }); e.classList.toggle('over', n > ROWS); }
  error(msg) { $('newsErr').textContent = msg; this.input.setAttribute('aria-invalid', String(!!msg)); }
  /** 誤りがあれば理由を出して入力欄を返す（なければ null）。full なら10行そろっているかも確かめる */
  check(full) {
    const c = this.c, l = this.lines(); let msg = l.length > ROWS ? c.newsTooMany : '';
    l.forEach((n, i) => { for (const [k, lim] of Object.entries(NEWS_KEYS)) { const e = !msg && checkText(lim, n[k], this.config.limits); if (e && e.code !== 'required') msg = fill(k === 'date' ? c.newsDateLong : c.newsLong, { rank: i + 1, max: e.max, count: cellsOf(n[k]).length }); } });
    if (!msg && full && l.length < ROWS) msg = fill(c.newsMissing, { count: l.length });
    this.error(msg); return msg ? this.input : null;
  }
}
