/* Runs before Badalak's page inside the Android app (never in the browser version).
   Android's page view has no speech recognition, share sheet, contact picker, speech voices or clipboard reading.
   This file gives the page the same names Chrome has, and passes the work to the phone (MainActivity / Speech). */
(function () {
  'use strict';
  if (window.top !== window || !window.BadalakNative || window.__bdlk) return;
  const N = window.BadalakNative, CFG = /*CFG*/{ sr: false }/*CFG*/;
  const had = { sr: 'webkitSpeechRecognition' in window, tts: 'speechSynthesis' in window, share: 'share' in navigator, contacts: 'contacts' in navigator };
  let seq = 0; const wait = {}, on = {};
  const ask = (m, a) => new Promise((ok, no) => { const id = ++seq; wait[id] = [ok, no]; N.postMessage(JSON.stringify({ id, m, a: a || {} })); });
  const tell = (m, a) => N.postMessage(JSON.stringify({ id: 0, m, a: a || {} }));
  N.onmessage = e => {
    let d; try { d = JSON.parse(e.data); } catch (x) { return; }
    if (d.ev) { if (on[d.ev]) on[d.ev](d); return; }
    const w = wait[d.id]; if (!w) return; delete wait[d.id];
    if (d.err) w[1](new DOMException(d.err, d.err)); else w[0](d.v);
  };
  const def = (o, k, v) => { try { Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); } catch (x) { try { o[k] = v; } catch (y) {} } };

  /* installed app: hides the «install Badalak» bar */
  def(navigator, 'standalone', true);

  /* ---- speech to text: the phone's own service, the one Chrome uses ----
     Android's page view shows a webkitSpeechRecognition of its own that never hears anything (seen in versions 113 and 133), so it is
     always replaced; with no service on the phone it is taken away, and the page then listens through Badalak's server as usual.
     Same behaviour as Chrome on Android: in continuous mode the growing text comes as final results. */
  def(window, 'webkitSpeechRecognition', undefined); def(window, 'SpeechRecognition', undefined);
  if (CFG.sr) {
    let cur = null, n = 0;
    class Rec extends EventTarget {
      constructor() { super(); this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; this._on = false; }
      _fire(t, x) { const e = Object.assign(new Event(t), x || {}); const h = this['on' + t]; if (typeof h === 'function') { try { h.call(this, e); } catch (err) { setTimeout(() => { throw err; }); } } this.dispatchEvent(e); }
      _stopNow(err) { if (!this._on) return; this._on = false; if (cur === this) cur = null; if (err) this._fire('error', { error: err, message: '' }); this._fire('end'); }
      start() {
        if (this._on) throw new DOMException('recognition has already started.', 'InvalidStateError');
        if (cur) { const old = cur; cur = null; setTimeout(() => old._stopNow('aborted')); }
        this._on = true; this._id = ++n; this._fin = []; cur = this;
        tell('srStart', { sid: this._id, lang: this.lang || document.documentElement.lang || 'ar-EG', cont: !!this.continuous, partial: !!this.interimResults });
      }
      stop() { if (this._on) tell('srStop', { sid: this._id }); }
      abort() { if (!this._on) return; tell('srAbort', { sid: this._id }); setTimeout(() => this._stopNow('aborted')); }
      _text(t, c, final) {
        const r = { 0: { transcript: t, confidence: c }, length: 1, isFinal: final, item() { return this[0]; } };
        if (final) this._fin.push(r);
        const all = final ? this._fin.slice() : this._fin.concat(r), idx = all.length - 1;
        all.item = i => all[i];
        this._fire('result', { results: all, resultIndex: idx });
      }
    }
    on.sr = d => {
      const r = cur; if (!r || r._id !== d.sid) return;
      if (d.k === 'start') { r._fire('start'); r._fire('audiostart'); }
      else if (d.k === 'speech') r._fire('speechstart');
      else if (d.k === 'text') { if (d.t) r._text(d.t, d.c, d.f || r.continuous); }
      else if (d.k === 'end') r._stopNow(d.e || '');
    };
    def(window, 'webkitSpeechRecognition', Rec);
  }

  /* ---- the phone's own voice (used when there is no net) ---- */
  if (!had.tts) {
    let voices = [], live = {}, un = 0;
    class Utt extends EventTarget { constructor(t) { super(); this.text = String(t || ''); this.lang = ''; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1; } }
    const fire = (u, t, x) => { const e = Object.assign(new Event(t), x || {}); const h = u['on' + t]; if (typeof h === 'function') h.call(u, e); u.dispatchEvent(e); };
    const syn = new EventTarget();
    Object.assign(syn, {
      speaking: false, pending: false, paused: false, onvoiceschanged: null,
      getVoices: () => voices.slice(),
      speak(u) { const id = 'u' + (++un); live[id] = u; syn.speaking = true; tell('ttsSpeak', { uid: id, text: u.text, lang: (u.voice && u.voice.lang) || u.lang || 'ar', voice: (u.voice && u.voice.name) || '', rate: u.rate, pitch: u.pitch }); },
      cancel() { const old = live; live = {}; syn.speaking = false; tell('ttsStop'); for (const k in old) setTimeout(() => fire(old[k], 'error', { error: 'canceled' })); },
      pause() {}, resume() {}
    });
    on.tts = d => {
      if (d.k === 'voices') { voices = d.v.map(x => ({ name: x.n, lang: x.l, voiceURI: x.n, localService: true, default: false })); if (syn.onvoiceschanged) syn.onvoiceschanged(new Event('voiceschanged')); syn.dispatchEvent(new Event('voiceschanged')); return; }
      const u = live[d.uid]; if (!u) return;
      if (d.k === 'start') { fire(u, 'start'); return; }
      delete live[d.uid]; syn.speaking = Object.keys(live).length > 0;
      if (d.k === 'end') fire(u, 'end'); else fire(u, 'error', { error: 'synthesis-failed' });
    };
    def(window, 'speechSynthesis', syn); window.SpeechSynthesisUtterance = Utt; tell('ttsInit');
  }

  /* ---- Badalak's own sounds (its voice, the siren): the phone is told, so the short mute of the microphone beep never falls on them ---- */
  {
    const loud = new Set(); let was = false;
    const say = () => { const now = loud.size > 0; if (now !== was) { was = now; tell('own', { on: now }); } };
    const add = x => { loud.add(x); say(); }, del = x => { if (loud.delete(x)) say(); };
    const play = HTMLMediaElement.prototype.play, seen = new WeakSet();
    HTMLMediaElement.prototype.play = function () {
      if (!this.muted && this.volume > 0) {
        if (!seen.has(this)) { seen.add(this); for (const e of ['pause', 'ended', 'emptied', 'error']) this.addEventListener(e, () => { if (e !== 'emptied' || this.paused) del(this); }); }
        add(this);
        const p = play.apply(this, arguments); if (p && p.catch) p.catch(() => del(this)); return p;
      }
      return play.apply(this, arguments);
    };
    const start = AudioScheduledSourceNode.prototype.start, bstart = AudioBufferSourceNode.prototype.start;
    const hook = f => function () { if (this.context instanceof AudioContext) { add(this); this.addEventListener('ended', () => del(this)); const c = this.context; if (c.addEventListener) c.addEventListener('statechange', () => { if (c.state === 'closed') del(this); }); } return f.apply(this, arguments); };
    AudioScheduledSourceNode.prototype.start = hook(start);
    if (bstart !== start) AudioBufferSourceNode.prototype.start = hook(bstart);
  }

  /* ---- share out, contacts, clipboard ---- */
  const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(f); });
  def(navigator, 'canShare', d => !!(d && (d.text || d.url || d.title || (d.files && d.files.length === 1 && d.files[0].size < 20e6))));
  def(navigator, 'share', async d => {
    if (!navigator.canShare(d)) throw new TypeError('nothing to share');
    const f = d.files && d.files[0];
    return ask('share', { title: d.title || '', text: [d.text, d.url].filter(Boolean).join('\n'), name: f ? f.name : '', type: f ? f.type : '', data: f ? await b64(f) : '' });
  });
  /* the page view's own contact picker asks for a permission Badalak does not take, so it is replaced too */
  { def(window, 'ContactsManager', function ContactsManager() {}); def(navigator, 'contacts', { getProperties: async () => ['name', 'tel'], select: () => ask('contact') }); }
  try {
    if (navigator.clipboard) {
      const w = navigator.clipboard.writeText.bind(navigator.clipboard);
      def(navigator.clipboard, 'readText', () => ask('clipRead'));
      def(navigator.clipboard, 'writeText', t => w(t).catch(() => ask('clipWrite', { text: String(t) })));
    }
  } catch (x) {}

  /* ---- files the page makes (calendar reminder, ratings table): a[download] with a blob ---- */
  const click = HTMLAnchorElement.prototype.click;
  const save = a => { fetch(a.href).then(r => r.blob()).then(async b => tell('file', { name: a.download || 'badalak', type: (b.type || '').split(';')[0], data: await b64(b) })).catch(() => {}); };
  HTMLAnchorElement.prototype.click = function () { if (this.hasAttribute('download') && /^(blob|data):/.test(this.href)) save(this); else click.call(this); };
  document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[download]'); if (a && /^(blob|data):/.test(a.href)) { e.preventDefault(); save(a); } }, true);

  /* ---- «Leave Badalak? Yes»: the page goes back from its first history entry; here that closes the app ---- */
  const back = history.back.bind(history);
  def(history, 'back', () => { const s = history.state; if (s && s.wasl === 0) tell('exit'); else back(); });

  /* ---- something shared TO Badalak: put it where the browser version's service worker puts it, then open it ---- */
  window.__bdlk = {
    had,
    async takeShare() {
      const m = await ask('shareMeta'); if (!m) return;
      const c = await caches.open('wasl-share');
      await c.put('/wasl-share/text', new Response(JSON.stringify({ text: m.text || '' }), { headers: { 'Content-Type': 'application/json' } }));
      if (m.size) {
        const parts = [];
        for (let off = 0; off < m.size;) {
          const s = atob(await ask('sharePart', { off })); if (!s.length) break;
          const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
          parts.push(u); off += s.length;
        }
        await c.put('/wasl-share/audio', new Response(new Blob(parts, { type: m.type }), { headers: { 'Content-Type': m.type } }));
      } else await c.delete('/wasl-share/audio');
      tell('shareDone');
      location.replace('./?shared=1');
    }
  };
})();
