/* In-memory copy of the live counter server for tests: the bodies of its «Decide» and «Pick Waiting» steps, pasted as they run. */
function makeServer(STATIONS, clock) {
  const rows = [], visits = []; const now0 = () => clock ? clock() : Date.now();
  const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001F<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const rnd = n => { let s = ''; while (s.length < n * 2) s += Math.floor(Math.random() * 16).toString(16); return s.slice(0, n * 2); };
  const doneOf = v => (v === 'yes' || v === 'no') ? v : '';
  function decide(b, sid) {
    const a = String(b.a || ''), row = rows.find(r => r.sid === sid) || null;
    const deny = (why, st) => ({ route: 'deny', why, st: st || 403 });
    if (a === 'open') { const lang = ['ar-EG', 'ar-SA', 'en-US'].includes(b.lang) ? b.lang : 'ar-EG'; const place = String(b.place || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40); return { route: 'open', sid: rnd(6), k2: rnd(12), lang, place }; }
    if (!row) return deny('nosession', 404);
    let diff = String(row.k || '').length === 24 ? 0 : 1; const got = String(b.k2 || '');
    for (let i = 0; i < 24; i++) diff |= (String(row.k || '').charCodeAt(i) || 0) ^ (got.charCodeAt(i) || 0);
    if (diff || got.length !== 24) return deny('key');
    let msgs = JSON.parse(row.msgs || '[]'); const since = Math.max(0, parseInt(b.since, 10) || 0);
    const state = extra => Object.assign({ ok: true, joined: !!row.joined, ended: !!row.ended, lang: row.lang || 'ar-EG', place: row.place || '', n: msgs.length, msgs: msgs.slice(since) }, extra || {});
    const write = (out, mj, log) => ({ route: 'write', sid: row.sid, msgsJson: mj, joined: out.joined, ended: out.ended, out, log: log || null });
    if (a === 'done') { if (!row.ended) return deny('notended', 400); return write(state({ msgs: [], n: 0 }), '[]', { mode: 'done', sid: row.sid, done: doneOf(b.done) }); }
    if (a === 'poll' || row.ended) return { route: 'reply', out: state() };
    if (a === 'join') return write(state({ joined: true }), JSON.stringify(msgs));
    if (a === 'end') return write(state({ ended: true, msgs: [], n: 0 }), '[]', { mode: 'end', sid: row.sid, place: row.place || '', joined: !!row.joined, msgs: msgs.length, done: doneOf(b.done) });
    if (a === 'send') { const side = b.side === 's' ? 's' : 'd'; const t = clip(b.t, 300); if (!t) return deny('empty', 400); const kind = ['quick', 'typed', 'voice', 'sign'].includes(b.kind) ? b.kind : 'typed'; msgs.push({ s: side, t, kind, at: now0() }); return write(state({ n: msgs.length, msgs: msgs.slice(since) }), JSON.stringify(msgs)); }
    return deny('action', 400);
  }
  function watch(b) {
    const m = String(b.st || '').match(/^([a-z0-9-]{3,40})\.([a-f0-9]{24})$/); const want = m ? String(STATIONS[m[1]] || '') : '';
    if (!m || want.length !== 24 || want !== m[2]) return { status: 403, body: { error: 'key' } };
    const now = now0(), r = rows.filter(r => r.place === m[1] && !r.joined && !r.ended && now - r.at < 15 * 60e3).sort((a, b) => b.at - a.at)[0];
    if (!r) return { status: 200, body: { ok: true, none: true } };
    return { status: 200, body: { ok: true, sid: r.sid, k2: r.k, lang: r.lang } };
  }
  return { rows, visits, handle(b) {
    if (b.a === 'watch') return watch(b);
    const j = decide(b, String(b.sid || ''));
    if (j.route === 'open') { rows.push({ sid: j.sid, k: j.k2, msgs: '[]', joined: false, ended: false, lang: j.lang, place: j.place, at: now0() }); return { status: 200, body: { ok: true, sid: j.sid, k2: j.k2 } }; }
    if (j.route === 'write') { const r = rows.find(x => x.sid === j.sid); r.msgs = j.msgsJson; r.joined = j.joined; r.ended = j.ended; if (j.log && j.log.mode === 'end') visits.push(j.log); return { status: 200, body: j.out }; }
    if (j.route === 'reply') return { status: 200, body: j.out };
    return { status: j.st, body: { error: j.why } };
  } };
}
if (typeof module !== 'undefined') module.exports = makeServer;
