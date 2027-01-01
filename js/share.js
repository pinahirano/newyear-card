// 番号だけのリンク（#k7Qm2XpA）。内容は保存先（config.log.url）にあり、リンクには8文字の番号だけが入る。
import { BACKDROPS, CARD_KEYS, TEXT_KEYS, backdropOf, checkNews, checkText, normalizeText } from './config.js';

const sameKeys = (o, keys) => { const k = Object.keys(o); return k.length === keys.length && keys.every((x) => Object.hasOwn(o, x)); };

/* 最後の背景は、曲のIDの後ろに「+kumamon」の形で付けて保存する（標準の富士山なら付けない）。保存用プログラムは決まった項目だけを保存するので、項目を増やさずに済ませる */
const pack = (card) => card.musicId + (backdropOf(card.backdrop) === BACKDROPS[0] ? '' : '+' + card.backdrop);
/** 保存先から届いた内容が、カードとして正しいかを確かめる。 */
export function checkCard(d, config) {
  try {
    if (typeof d.locale !== 'string' || !Object.hasOwn(config.copy, d.locale)) throw 0;
    if (!d.card || typeof d.card !== 'object' || !sameKeys({ ...d.card, backdrop: '' }, [...CARD_KEYS, 'news', 'backdrop'])) throw 0;
    const card = {};
    for (const k of CARD_KEYS) if (typeof d.card[k] !== 'string') throw 0;
    for (const k of TEXT_KEYS) { card[k] = normalizeText(d.card[k]); if (checkText(k, card[k], config.limits)) throw 0; }
    // 未知の曲IDだけが問題なら、文面は残して無音にする
    const [music, scene] = d.card.musicId.split('+'); card.musicId = config.audio.tracks.some((t) => t.id === music) ? music : 'silent'; card.backdrop = backdropOf(scene ?? d.card.backdrop);
    const l = config.limits; card.news = checkNews(d.card.news, { ...l, newsHeadline: { ...l.newsHeadline, maxChars: l.newsHeadline.maxChars * 2 } }, true);      // 半角2文字を1マスに数えていたころのカードも開けるようにする
    if (!card.news) throw 0;
    return { card, locale: d.locale };
  } catch { return { error: true }; }
}

const ID = /^[A-Za-z0-9]{8}$/;
/** 戻り値: null（指定なし） / { error:true }（途中で切れたリンクなど） / { id } */
export function cardId(hash) {
  let raw = hash.slice(1); try { raw = decodeURIComponent(raw); } catch { /* そのまま読む */ }
  if (!raw.trim()) return null;
  const id = raw.trimStart().match(/^([A-Za-z0-9]{8})(?![A-Za-z0-9_=-])/)?.[1]; return id ? { id } : { error: true };
}
async function call(url, options, ms) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try {
    const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: stop.signal, ...options });
    const d = res.ok ? await res.json() : null; if (d?.ok !== true) throw new Error('保存先から正しい返事がありません');
    return d;
  } finally { clearTimeout(timer); }
}
/** 保存できたときだけリンクを返す。できなければ例外。 */
export async function saveCard(card, locale, music, config) {
  const { recipient, sender, introLine, title, message, newsTitle } = card, musicId = pack(card), news = card.news.map(({ rank, headline, date }) => ({ rank, headline, date }));
  const d = await call(config.log.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ card: { recipient, sender, introLine, title, message, newsTitle, musicId, news }, locale, music }) }, 20000);
  if (!ID.test(d.id)) throw new Error('番号が正しくありません');
  const u = new URL(location.href); u.search = ''; u.hash = d.id; return u.href;
}
/** 戻り値: { card, locale } / { error:true }（番号がない・停止中） / { offline:true }（通信できない） */
export async function fetchCard(id, config) {
  if (!config.log.url) return { error: true };
  for (let i = 0; i < 2; i++) {
    try { const d = await call(`${config.log.url}?id=${id}`, {}, 12000); return d.found ? checkCard(d, config) : { error: true }; } catch { /* もう一度だけ試す */ }
  }
  return { offline: true };
}
