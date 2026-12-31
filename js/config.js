// 設定ファイルの読み込み・検査と、文字の置換・検査。
import DEFAULTS from './default-config.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const START_ON = ['start', 'board', 'finale'];
export const EFFECTS = ['opening', 'fix', 'drumroll', 'first', 'pop', 'launch'];
const TIMING = {
  scene: ['intro'],
  start: ['title', 'reveal', 'lights', 'music', 'zoom', 'zoomEnd', 'first'],
  finale: ['gate', 'pullBack', 'signature', 'greeting'],
};
export const CARD_KEYS = ['recipient', 'sender', 'introLine', 'title', 'message', 'newsTitle', 'musicId'];
export const TEXT_KEYS = ['recipient', 'sender', 'introLine', 'title', 'message', 'newsTitle'];
/** 十大ニュース1件の項目名と、文字数の上限（limits）の名前 */
export const NEWS_KEYS = { headline: 'newsHeadline', date: 'newsDate' };
export const RANKS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

/** 十大ニュースを検査して、余分な項目を除いた形で返す。full なら10件すべての見出しが必要。不正なら null。 */
export function checkNews(news, limits, full) {
  if (!Array.isArray(news) || news.length !== RANKS.length) return null;
  const out = [];
  for (const [i, rank] of RANKS.entries()) {
    const n = news[i]; if (!isObj(n) || n.rank !== rank) return null;
    const o = { rank };
    for (const [k, lim] of Object.entries(NEWS_KEYS)) {
      if (typeof n[k] !== 'string') return null;
      o[k] = normalizeText(n[k]); const e = checkText(lim, o[k], limits);
      if (e && (e.code !== 'required' || full)) return null;
    }
    out.push(o);
  }
  return out;
}

/** 音源は同じサイト内の相対パスだけを許可する。 */
export function isLocalPath(src) {
  return typeof src === 'string' && src !== '' && !/^[a-z][a-z0-9+.-]*:/i.test(src) && !/^[\\/]{2}/.test(src);
}

export function validateConfig(c) {
  const e = [];
  const need = (ok, msg) => { if (!ok) e.push(msg); return ok; };
  if (!need(isObj(c), '設定全体がオブジェクトではありません')) return e;
  need(c.version === 1, 'version は 1 にしてください');
  for (const k of ['card', 'copy', 'audio', 'timingMs', 'style', 'limits', 'sharing', 'log']) need(isObj(c[k]), `${k} がありません`);
  if (e.length) return e;

  need(isObj(c.copy[c.locale]), `locale "${c.locale}" の文言が copy にありません`);
  for (const [loc, dict] of Object.entries(c.copy)) {
    if (!need(isObj(dict), `copy.${loc} が不正です`)) continue;
    for (const k of Object.keys(DEFAULTS.copy.ja)) need(typeof dict[k] === 'string', `copy.${loc}.${k} がありません`);
  }
  for (const k of CARD_KEYS) need(typeof c.card[k] === 'string', `card.${k} は文字列にしてください`);
  for (const k of ['sender', 'title', 'message', 'newsTitle']) need(String(c.card[k] ?? '').trim() !== '', `card.${k} は必須です`);

  const a = c.audio;
  need(typeof a.enabled === 'boolean', 'audio.enabled は true / false です');
  need(typeof a.loop === 'boolean', 'audio.loop は true / false です');
  need(START_ON.includes(a.startOn), `audio.startOn は ${START_ON.join(' / ')} のいずれかです`);
  for (const k of ['duck', 'duckEffects', 'flapVolume']) need(isNum(a[k]) && a[k] >= 0 && a[k] <= 1, `audio.${k} は 0〜1 です`);
  need(isNum(a.volume) && a.volume >= 0 && a.volume <= 1, 'audio.volume は 0〜1 です');
  for (const k of ['fadeInMs', 'fadeOutMs']) need(isNum(a[k]) && a[k] >= 0, `audio.${k} は 0 以上の数値です`);
  if (need(Array.isArray(a.tracks), 'audio.tracks は配列です')) {
    const ids = new Set();
    a.tracks.forEach((t, i) => {
      if (!need(isObj(t) && typeof t.id === 'string' && t.id, `audio.tracks[${i}].id がありません`)) return;
      need(t.volume === undefined || (typeof t.volume === 'number' && t.volume >= 0 && t.volume <= 1), `audio.tracks[${i}].volume は0〜1です`);
      need(!ids.has(t.id), `曲ID "${t.id}" が重複しています`); ids.add(t.id);
      need(isObj(t.label), `曲 "${t.id}" の label がありません`);
      need(t.src === null || isLocalPath(t.src), `曲 "${t.id}" の src は同じサイト内の相対パスです`);
      need(isNum(t.startSec) && t.startSec >= 0, `曲 "${t.id}" の startSec は 0 以上です`);
      need(t.solos === undefined || (Array.isArray(t.solos) && t.solos.every((s) => Array.isArray(s) && s.length === 2 && s.every(isNum) && s[0] >= 0 && s[1] > s[0])), `曲 "${t.id}" の solos は [始まり, 終わり]（秒）の並びです`);
    });
  }
  if (need(isObj(a.effects), 'audio.effects がありません')) {
    for (const k of EFFECTS) {
      const fx = a.effects[k];
      if (fx == null) continue;
      need(isObj(fx) && isLocalPath(fx.src) && isNum(fx.volume) && fx.volume >= 0 && fx.volume <= 1 && (fx.duck === undefined || typeof fx.duck === 'boolean'), `audio.effects.${k} が不正です`);
    }
  }
  for (const [g, keys] of Object.entries(TIMING)) {
    let prev = -1;
    for (const k of keys) {
      const v = c.timingMs[g]?.[k];
      if (need(isNum(v) && v >= 0, `timingMs.${g}.${k} は 0 以上の数値です`)) {
        need(v > prev, `timingMs.${g}.${k} は前の時刻より後にしてください`);
        prev = v;
      }
    }
  }
  for (const k of ['displayFont', 'ledFont', 'ledTitle', 'ledMessage', 'ledName', 'bodyFont', 'gold', 'text', 'button', 'boardFont', 'boardText', 'boardRank']) need(typeof c.style[k] === 'string', `style.${k} がありません`);
  for (const k of ['hold', 'morph']) need(isNum(c.timingMs.droneShow?.[k]) && c.timingMs.droneShow[k] >= 300, `timingMs.droneShow.${k} は 300 以上の数値です`);
  const rk = c.timingMs.rank;
  for (const g of ['normal', 'high', 'top']) for (const k of ['fix', 'hold']) need(isNum(rk?.[g]?.[k]) && rk[g][k] >= 500, `timingMs.rank.${g}.${k} は 500 以上の数値です`);
  for (const k of ['readBase', 'readPerChar']) need(isNum(rk?.[k]) && rk[k] >= 0, `timingMs.rank.${k} は 0 以上の数値です`);
  for (const [g, k] of [['start', 'enter'], ['start', 'drop'], ['finale', 'lift']]) { const t = c.timingMs[g]?.[k]; need(Array.isArray(t) && t.length === 2 && t.every(isNum) && t[0] >= 0 && t[1] > t[0], `timingMs.${g}.${k} は [始まり, 終わり] です`); }
  for (const k of ['music']) need(isNum(c.timingMs.finale?.[k]) && c.timingMs.finale[k] >= 0, `timingMs.finale.${k} は 0 以上の数値です`);
  for (const k of ['ledTitle', 'ledMessage', 'ledName']) need(/^#[0-9a-f]{6}$/i.test(c.style[k]), `style.${k} は #RRGGBB の形で指定してください`);
  for (const k of [...TEXT_KEYS, ...Object.values(NEWS_KEYS)]) {
    const l = c.limits[k];
    need(isObj(l) && Number.isInteger(l.maxChars) && l.maxChars > 0 && Number.isInteger(l.maxLines) && l.maxLines > 0, `limits.${k} が不正です`);
  }
  if (!e.length) need(checkNews(c.card.news, c.limits, false), 'card.news は第10位から第1位の10件で、文字数の上限以内にしてください');
  for (const k of ['enabled', 'allowTextEdit', 'allowMusicChoice']) need(typeof c.sharing[k] === 'boolean', `sharing.${k} は true / false です`);
  need(c.log.url === '' || /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(c.log.url), 'log.url は空か、Google Apps Script のウェブアプリの URL です');
  return e;
}

function silentDefaults() {
  const c = clone(DEFAULTS);
  c.audio.enabled = false;
  c.card.musicId = 'silent';
  return c;
}

export async function loadConfig(url = './newyear.config.json') {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const config = JSON.parse(await res.text());
    const errors = validateConfig(config);
    if (errors.length) throw new Error('\n・' + errors.join('\n・'));
    for (const k of TEXT_KEYS) config.card[k] = normalizeText(config.card[k]);
    config.card.news = checkNews(config.card.news, config.limits, false);
    return config;
  } catch (err) {
    console.error('newyear.config.json を使えないため、内蔵の既定値（無音）で起動します。', err.message);
    return silentDefaults();
  }
}

/* ---------- 文字 ---------- */

/** 「%name%」を受取人の名前にする。空欄なら「みなさん」。後ろに「さん」などが続くときは、名前の側の敬称を外して重ならないようにする */
export function withName(text, recipient) {
  const to = String(recipient ?? '').trim();
  return String(text).replace(/[%％][\s　]*(?:name|ｎａｍｅ)[\s　]*[%％](さん|さま|様|くん|君|ちゃん|殿|先生)?/gi, (m, title = '') => {
    if (!to) return 'みなさん';
    const name = to.replace(/(?<=[^\x00-\x7f])[\s　]+(?=[^\x00-\x7f])/g, ''); return (title ? name.replace(/[\s　]*(さん|さま|様|くん|君|ちゃん|殿|先生)$/, '') || name : name) + title;
  });
}

/** テンプレートに一度だけ値を差し込む。入力値の中の {…} は再解釈しない。 */
export function fill(template, values) {
  return String(template).replace(/\{(recipient|sender|field|max|rank|count|headline|date)\}/g, (m, k) => (k in values ? String(values[k]) : m));
}

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'grapheme' }) : null;
export const graphemes = (s) => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s));

/** パネルのマスに分ける。全角は1文字で1マス、半角は2文字で1マス。全角の英数字は半角として扱う */
export function cellsOf(text) {
  const out = []; let open = false;
  for (const ch of graphemes(String(text).trim().replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)))) {
    const half = /^[ -~｡-ﾟ]$/.test(ch); if (half && open) { out[out.length - 1] += ch; open = false; } else { out.push(ch); open = half; }
  }
  return out;
}

export function normalizeText(s) {
  return String(s).replace(/\r\n?|\u2028|\u2029/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
}

/** 戻り値: null（合格）または { code:'required'|'tooLong'|'lineLimit', max } */
export function checkText(key, value, limits) {
  const v = normalizeText(value);
  if (!v) return ['recipient', 'introLine', 'newsDate'].includes(key) ? null : { code: 'required' };      // 空欄でもよい欄
  const { maxChars, maxLines, cells } = limits[key], lines = v.split('\n');
  if (lines.length > maxLines) return { code: 'lineLimit', max: maxLines };
  if (cells) return cellsOf(v).length > maxChars ? { code: 'tooLongCells', max: maxChars } : null;
  if (graphemes(v.replace(/\n/g, '')).length > maxChars) return { code: 'tooLong', max: maxChars };
  return null;
}
