// BGM と効果音。映像の時計には一切影響を与えない。
import { isLocalPath } from './config.js';

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** 音の出口（端末の側）が開くのを待つ長さの上限と、止まっていないか見回る間隔（ミリ秒） */
const OPENING = 3000, WATCH = 500;

export class CardAudio {
  /** onBlocked: 音の出口が開かないとき（画面に触れてもらう必要がある） */
  constructor(settings, { onChange, onUnavailable, onBlocked = () => {} }) {
    this.onBlocked = onBlocked;
    this.s = settings;
    this.onChange = onChange;
    this.onUnavailable = onUnavailable;
    this.ctx = null;
    this.muted = false;
    this.hidden = false;
    this.bytes = new Map();     // src -> Promise<ArrayBuffer>
    this.buffers = new Map();   // src -> Promise<AudioBuffer>
    this.session = 0;
    this.live = new Set();
    this.musicWanted = false;
    this.musicStarted = false;
    this.failed = false;
  }

  /** カードを開くたびに呼ぶ。前の曲と予約済みの音はここで破棄する。 */
  open(musicId) {
    this.stop(); this.closed = false;
    this.musicWanted = this.musicStarted = this.failed = false;
    this.ducked = false; this.quiet = false;
    const s = this.s;
    const t = s.enabled ? s.tracks.find((x) => x.id === musicId) : null;
    this.track = t && t.id !== 'silent' && isLocalPath(t.src) ? t : null;
    this.effects = s.enabled ? Object.fromEntries(Object.entries(s.effects).filter(([, v]) => v && isLocalPath(v.src))) : {};
    this.available = !!(this.track || Object.keys(this.effects).length);
    this.prepare();
    if (this.ctx) this.applyRun();
    this.onChange();
  }

  /** 「スタート」を待つ間に、取得と変換を済ませておく（再生はしない。演出も待たせない）。押した直後に使う音を最初に、大きい曲は最後に */
  async prepare() {
    const session = this.session, list = [...Object.values(this.effects).map((fx) => fx.src), ...(this.track ? [this.track.src] : [])];
    if (list.length) await this.load(list[0]).catch(() => {}); if (session !== this.session) return;
    for (const src of list.slice(1)) this.load(src).catch(() => {});
  }
  /** 変換に使うもの。再生の許可がなくても使えるので、「スタート」より前に変換できる */
  get decoder() {
    if (this.offline === undefined) { const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; try { this.offline = OC ? new OC(2, 1, 44100) : null; } catch { this.offline = null; } }
    return this.offline ?? this.ctx;
  }
  /** 取得する。通信が途切れたときは、少し待って2回までやり直す */
  async get(src) {
    for (let i = 0; ; i++) {
      try { const r = await fetch(src); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.arrayBuffer(); } catch (e) { if (i >= 2) throw e; await wait(400 * (i * 2 + 1)); }
    }
  }
  fetch(src) {
    if (!this.bytes.has(src)) {
      const p = this.get(src);
      p.catch(() => this.bytes.delete(src));
      this.bytes.set(src, p);
    }
    return this.bytes.get(src);
  }

  load(src) {
    if (!this.buffers.has(src)) {
      if (!this.decoder) return this.fetch(src).then(() => { if (!this.ctx) throw new Error('まだ変換できません'); return this.load(src); });
      const p = this.fetch(src).then((b) => new Promise((ok, no) => {
        // 古い Safari は Promise を返さないので、コールバックで受け取る
        this.decoder.decodeAudioData(b.slice(0), ok, (e) => no(e || new Error('decode')))?.catch?.(() => {});
      }));
      p.catch((e) => { this.buffers.delete(src); console.warn('音声を読み込めません:', src, e.message); });
      this.buffers.set(src, p);
    }
    return this.buffers.get(src);
  }

  /** 開始・音声ボタンなどの操作の中で呼び、再生の許可を得る。 */
  unlock() {
    if (!this.available) return;
    this.hidden = document.hidden; if (this.stuck) this.rebuild();
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.fail(); return; }
      this.asMedia();
      try { this.ctx = new AC(); } catch { this.fail(); return; }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.ctx.onstatechange = () => this.onChange();
      this.prepare(); this.watch();
      // 操作の中で無音を1回鳴らし、iPhone の音声出力を開く
      const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 1, 22050); s.connect(this.ctx.destination); s.start();
    }
    this.applyRun();
  }

  /**
   * iPhone は Web Audio を「着信音」と同じ扱いにするため、消音モードだと鳴らない。
   * 動画や音楽と同じ扱いに切り替える。切り替え機能のない iOS では、無音の <audio> を流し続けて同じ扱いにする。
   */
  asMedia() {
    if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; return; } catch { /* 次の方法へ */ } }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return;
    const n = 8000, v = new DataView(new ArrayBuffer(44 + n)), str = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
    for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
    const el = this.silence = document.createElement('audio');
    el.loop = true; el.setAttribute('playsinline', ''); el.src = URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }));
  }

  /** 端末側の都合で止まった音を、画面に触れたときに再開する。 */
  revive() { if (this.ctx && (!this.running || this.stuck) && !document.hidden && !this.muted) this.unlock(); }

  /** 音の出口が開いているかを見回る。閉じていたら開け直し、だめなら画面に触れてもらう */
  watch() {
    clearInterval(this.watcher); let last = -1, shut = 0, still = 0, told = false;
    this.watcher = setInterval(() => {
      if (!this.ctx || this.hidden || this.closed) { last = -1; shut = still = 0; return; }
      const t = this.ctx.currentTime;
      if (!this.running) { still = 0; shut++; this.ctx.resume()?.catch?.(() => {}); } else { shut = 0; still = t === last ? still + 1 : 0; }
      last = t; this.stuck = still >= 2;      // 「再生中」なのに時計が進まない。次に触れたときに作り直す
      if (!this.muted && !told && (shut >= 3 || this.stuck)) { told = true; this.onBlocked(); }
    }, WATCH);
  }
  /** 出口が固まったとき、捨てて作り直し、曲は続きから流す。画面に触れた操作の中で呼ぶ */
  rebuild() {
    const at = this.bgm ? this.ctx.currentTime - this.musicAt : 0, wanted = this.musicWanted, old = this.ctx; this.session++; this.stuck = false; this.bgm = null; this.ctx = null; this.live.clear(); old.onstatechange = null; old.close()?.catch?.(() => {});
    this.unlock(); if (wanted) { this.musicWanted = false; this.startMusic(at); }
  }
  /** 音の出口が開くまで待つ。開かなければ false */
  async ready() { for (let t = 0; t <= OPENING; t += 20) { if (!this.ctx || this.closed) return false; if (this.running) return true; await wait(20); } return false; }

  applyRun() {
    if (!this.ctx) return;
    if (this.silence) { if (this.hidden) this.silence.pause(); else this.silence.play()?.catch?.(() => {}); }
    const p = this.hidden ? this.ctx.suspend() : this.ctx.resume();
    p?.catch?.(() => {}).then?.(() => this.onChange());
  }

  get running() { return !!this.ctx && this.ctx.state === 'running'; }
  /** ボタン表示用: 音が出せる状態か */
  get on() { return !this.muted && (this.running || !this.ctx); }

  /** BGM の開始の合図（start / board / finale）。 */
  /** lead: 何ミリ秒後に鳴らし始めるか。早めに予約して、画面の時刻どおりに出す */
  cue(name, lead = 0) { if (name === this.s.startOn) this.startMusic(0, lead); }
  /** 曲の最初の音が実際に聞こえた瞬間からのミリ秒（まだなら負）。読み込みを待っている間は -Infinity。曲が流れないときは null */
  get sounded() {
    if (!this.running) return null; if (!this.bgm) return this.pending ? -Infinity : null;
    return (this.ctx.currentTime - this.musicAt - (this.track?.soundSec || 0) - (this.ctx.outputLatency || 0)) * 1000;
  }

  /** いま何拍目か。曲が鳴っていればその拍、なければ1分120拍で進める */
  beat(now) {
    const t = this.track; if (!this.bgm || !t?.bpm) return now / 500;
    return ((t.startSec + this.played() - (t.beatSec || 0)) * t.bpm) / 60;
  }
  /** 1拍のミリ秒 */
  get beatMs() { return this.bgm && this.track?.bpm ? 60000 / this.track.bpm : 500; }
  /** ギターソロの区間（曲の solos、秒）にいる度合い 0〜1 */
  solo() {
    const t = this.track; if (!this.bgm || !t?.solos) return 0; const p = t.startSec + this.played();
    return Math.max(0, ...t.solos.map(([a, b]) => Math.min(1, Math.max(0, Math.min((p - a) / 0.35 + 0.5, (b - p) / 0.35 + 0.5)))));
  }
  /** 曲を読み込んでいる途中か */
  get pending() { return !!this.track && !!this.ctx && this.musicWanted && !this.bgm && !this.failed; }
  /** 曲が始まってからの秒数。曲は1回だけ流し、終わったらそこで止まる（余韻は数えない） */
  played() { return Math.min(this.length, Math.max(0, this.ctx.currentTime - this.musicAt)); }
  /** 曲の終わりまであと何秒か。曲がなければ null */
  left() { return this.bgm ? this.length - this.played() : null; }
  /** 曲が終わってからのミリ秒。終わっていなければ -1 */
  get past() { const t = this.bgm ? this.ctx.currentTime - this.musicAt - this.length : -1; return t >= 0 ? t * 1000 : -1; }
  /** 曲の終わりに来たか。曲がないとき、音の時計が止まっているときは null */
  get over() { return this.bgm && this.running ? this.past >= 0 : null; }
  /** BGM の音量。曲に volume があればそれを使う */
  get level() { return (this.track?.volume ?? this.s.volume) * (this.ducked ? this.s.duck : 1); }

  /** めくれている間は BGM を下げる */
  duck(on) { this.ducked = on; this.balance(); }

  /** 効果音が鳴っている間は BGM をさらに下げ、聞こえなくなった時刻（until）から元へ戻す */
  balance() {
    if (!this.bgm) return;
    const t = this.ctx.currentTime, p = this.bgm.gain, until = this.effectsEnd(), low = until > t ? this.quietLevel : this.level, now = p.value;
    p.cancelScheduledValues(t); p.setValueAtTime(now, t); p.setTargetAtTime(low, t, low < now ? 0.06 : 0.35);
    if (until > t) p.setTargetAtTime(this.level, until, 0.35);
  }
  effectsEnd() { let e = 0; for (const n of this.live) if (n.until) e = Math.max(e, n.until); return e; }
  get quietLevel() { return Math.min(this.level, (this.track?.volume ?? this.s.volume) * this.s.duckEffects); }
  /** 余韻を除いた、はっきり聞こえる長さ（秒） */
  heard(buf) {
    this.lengths ??= new WeakMap(); if (this.lengths.has(buf)) return this.lengths.get(buf);
    const d = buf.getChannelData(0); let i = d.length - 1; while (i > 0 && Math.abs(d[i]) < 0.06) i--;
    this.lengths.set(buf, i / buf.sampleRate); return i / buf.sampleRate;
  }

  /** 板が1枚倒れるときの短い音。3種類を作って使い回す。 */
  clicks() {
    if (this.click) return this.click; const sr = this.ctx.sampleRate; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    return this.click = [2100, 1650, 2700].map((f) => {
      const n = Math.floor(sr * 0.03), d = new Float32Array(n), w = (2 * Math.PI * f) / sr, k = 0.90; let a = 0, b = 0;
      for (let i = 0; i < n; i++) { const x = rnd() * Math.exp(-i / (sr * 0.0022)), y = x + 2 * k * Math.cos(w) * a - k * k * b; b = a; a = y; d[i] = y * Math.min(1, i / 12) + 0.5 * Math.sin((2 * Math.PI * 240 * i) / sr) * Math.exp(-i / (sr * 0.006)); }
      return d;
    });
  }
  /** フラップの音。ticks は板が倒れきる時刻（ミリ秒）と左右の位置。絵と同じ予定表から作るので、必ず絵と合う。 */
  flaps(ticks) {
    if (!this.ctx || !this.s.enabled || !ticks.length) return;
    const sr = this.ctx.sampleRate, n = Math.ceil((ticks.at(-1).t / 1000 + 0.06) * sr), buf = this.ctx.createBuffer(2, n, sr), L = buf.getChannelData(0), R = buf.getChannelData(1), C = this.clicks();
    ticks.forEach(({ t, pan, big }, i) => { const d = C[i % 3], at = Math.floor((t / 1000) * sr), v = (big ? 0.2 : 0.1) * (0.7 + 0.3 * ((i * 37) % 10) / 10), l = v * Math.sqrt(1 - pan * 0.8), r = v * Math.sqrt(0.2 + pan * 0.8); for (let j = 0; j < d.length && at + j < n; j++) { L[at + j] += d[j] * l; R[at + j] += d[j] * r; } });
    for (const d of [L, R]) for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i]);
    this.play(buf, this.s.flapVolume, 0, 'flaps');
  }
  /** lower: 鳴っている間、BGM を下げるか */
  play(buf, volume, skip, name, lower = true, { rate = 1, pan = 0 } = {}) {
    if (this.closed) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = buf; g.gain.value = volume; src.playbackRate.value = rate; const side = pan && this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null; if (side) { side.pan.value = pan; src.connect(g).connect(side).connect(this.master); } else src.connect(g).connect(this.master); src.start(0, skip);
    // めくれる音の間は duck() で下げるので、ここでは数えない
    this.keep({ src, g, name, until: name === 'flaps' || !lower ? 0 : this.ctx.currentTime + this.heard(buf) - skip }); this.balance();
  }
  /** 名前を指定して効果音を止める */
  cut(...names) { this.cutAt = performance.now(); for (const n of this.live) if (names.includes(n.name)) { n.until = 0; this.fade(n, 40); } this.balance(); }

  /** at: 曲の何秒目から始めるか / lead: 何ミリ秒後に始めるか */
  async startMusic(at = 0, lead = 0) {
    if (!this.track || !this.ctx || this.musicWanted || this.closed) return;
    this.musicWanted = true;
    const session = this.session, due = this.ctx.currentTime + lead / 1000;
    const { track, s } = this;
    try {
      const buf = await this.load(track.src);
      if (session !== this.session) return;
      const from = track.startSec < buf.duration ? track.startSec : 0;
      const src = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      src.buffer = buf;
      const t = Math.max(due, this.ctx.currentTime);
      g.gain.setValueAtTime(0, t);
      const until = this.effectsEnd(), up = t + s.fadeInMs / 1000; g.gain.linearRampToValueAtTime(until > up ? this.quietLevel : this.level, up); if (until > up) g.gain.setTargetAtTime(this.level, until, 0.35);
      this.bgm = g; this.musicAt = t - at; this.length = track.endSec > 0 ? Math.min(track.endSec, buf.duration) - from : buf.duration - from;
      // fadeSec: 終わりに向けて小さくしていく秒数（繰り返し用に作った曲を、自然に終わらせる）
      const out = this.ctx.createGain(), stop = this.musicAt + this.length; if (track.fadeSec && at < this.length - track.fadeSec) { out.gain.setValueAtTime(1, stop - track.fadeSec); out.gain.linearRampToValueAtTime(0, stop); }
      src.connect(g).connect(out).connect(this.master);
      src.start(t, from + at);
      this.musicStarted = true;
      this.keep({ src, g });
      this.onChange();
    } catch {
      if (session === this.session) this.fail();
    }
  }

  /** how: 1回ごとの変化 { gain: 音量の倍率, rate: 速さ（高さ）, pan: 左右 -1〜1 } */
  async effect(name, how = {}) {
    const fx = this.effects?.[name];
    if (!fx || !this.ctx || this.quiet) return;
    const session = this.session;
    const asked = performance.now();
    try {
      const buf = await this.load(fx.src); if (!(await this.ready())) return;      // 出口が開く前に捨てず、開くのを待つ
      // 読み込みが間に合わなかった音を、場面が過ぎてから鳴らさない
      // ただし長い効果音は、遅れた分だけ先へ進めた位置から鳴らして映像に合わせる
      const late = performance.now() - asked, skip = late > 600 && buf.duration > 2.5 && late < 2500 ? late / 1000 : 0;
      if (session !== this.session || (late > 600 && !skip)) return;
      if (name === 'drumroll' && this.cutAt > asked) return;
      this.play(buf, fx.volume * (how.gain ?? 1), skip, name, fx.duck !== false, how);
    } catch { /* 効果音がなくても続ける */ }
  }

  keep(node) {
    this.live.add(node);
    node.src.onended = () => { node.src.disconnect(); node.g.disconnect(); this.live.delete(node); };
  }

  /** 入力フォームを開くとき。いまの音を止め、次に open() するまで、裏で進む演出の音も鳴らさない */
  close() { this.stop(); this.closed = true; }
  stop(fadeMs = this.s.fadeOutMs) { this.session++; this.bgm = null; for (const n of this.live) this.fade(n, fadeMs); }
  fade({ src, g }, ms) {
    try {
      const t = this.ctx.currentTime, v = g.gain.value;
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(v, t); g.gain.linearRampToValueAtTime(0, t + ms / 1000); src.stop(t + ms / 1000 + 0.02);
    } catch { /* 停止済み */ }
  }

  fail() {
    if (this.failed) return;
    this.failed = true;
    this.track = null;
    this.available = Object.keys(this.effects || {}).length > 0;
    this.onUnavailable();
    this.onChange();
  }

  /** 再生・消音ボタン。再生が拒否されていたら、ここで改めて許可を得る。 */
  toggle() {
    if (this.ctx && !this.running && !this.muted) { this.unlock(); return; }
    this.muted = !this.muted;
    if (this.master) {
      this.master.gain.cancelScheduledValues(0);
      this.master.gain.value = this.muted ? 0 : 1;
    }
    if (!this.muted && this.ctx) this.unlock();
    this.onChange();
  }

  setHidden(h) { this.hidden = h; this.applyRun(); }
}
