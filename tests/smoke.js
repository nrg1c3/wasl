#!/usr/bin/env node
/* Badalak smoke test: opens every page on a small phone (375x667) and a normal one (390x844), with the server
   mocked (no request leaves this machine), and checks what CLAUDE.md asks for before a commit:
   - no JS errors in the console
   - no sideways scrolling
   - every button / link is at least 48px tall (checkboxes inside a tappable label are fine)
   - the emergency button is fully visible on the home screen
   - the offline demo works: the four-scene list in the app, and the counter scene (counter.html?demo) with its errand summary
   - document cards (docs.js): «هات البطاقة» shows the ID drawing on the translation screen
   Run from the repo root:   node tests/smoke.js
   Needs Playwright with Chromium (npm i -g playwright && npx playwright install chromium). */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.csv': 'text/csv', '.txt': 'text/plain', '.xml': 'application/xml' };
const PAGES = ['index.html', 'index.html?go=sos', 'index.html?go=order', 'index.html?go=free', 'counter.html?demo', 'counter.html?demo=bill',
  'join.html', 'feedback.html', 'privacy.html', 'record.html', 'review.html', 'sponsor.html', 'site/index.html'];
const PHONES = [{ width: 375, height: 667 }, { width: 390, height: 844 }];
const MOCK = { ok: true, left: 3, limit: 30, t: 'test' };

let failures = 0;
const fail = (where, what) => { failures++; console.log(`  ✗ ${where}: ${what}`); };
const pass = (where, what) => console.log(`  ✓ ${where}: ${what}`);

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

/* one section: an unexpected error is a failure of that section, never the end of the run. ONLY=<regex> runs matching sections only. */
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
async function sect(name, fn) {
  if (ONLY && !ONLY.test(name)) return;
  console.log('\n== ' + name);
  try { await fn(); } catch (e) { fail(name, 'stopped: ' + e.message.split('\n')[0]); }
}
// the cards of «وجهًا لوجه» sit behind its door on the home screen (since 17 Dec 2026)
const face = page => page.evaluate(() => homeGroup('face'));
// the top «رجوع» of the picture cards goes back one step (no back tile since 17 Dec 2026)
const picsBack = page => page.click('#talkBack');

async function newPage(browser, viewport, base) {
  const ctx = await browser.newContext({ viewport, locale: 'ar-EG', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', e => page.errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::|ERR_FAILED|Failed to load resource/.test(m.text())) page.errs.push(m.text()); });
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith(base)) return r.continue();
    if (/api\.nrg-egypt\.com/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK) });
    return r.abort(); // fonts, CDNs: nothing leaves this machine
  });
  return { ctx, page };
}

// record.html and review.html are locked: names, lists and clips come from the server only with the team code. The test server
// below knows one made-up code and made-up names; `log` keeps every request.
const TEAM_CODE = '40718263', TEAM = [['d1', 'أول', 'أصم'], ['d2', 'ثاني', 'أصم'], ['f1', 'خبيرة', 'خبيرة الإشارة']];
async function teamServer(page, o = {}) {
  const log = [];
  await page.route(/webhook\/wasl-review(-file)?($|\?)/, r => {
    const b = r.request().postDataJSON() || {}, file = /wasl-review-file/.test(r.request().url()); log.push(Object.assign({ file, method: r.request().method() }, b));
    const J = (x, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(x) });
    if (o.down && o.down()) return r.abort();
    if (String(b.code || '') !== (o.code ? o.code() : TEAM_CODE)) return J({ error: 'code' }, 403);
    if (file) return r.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.from('clip') });
    if (b.action === 'team') return J({ ok: true, people: TEAM });
    if (b.action === 'list') return J({ ok: true, title: 't', items: [{ r: 1, sign: 'HELLO', meaning: 'أهلاً', who: 'أول', take: 1, v: '', n: '' }, { r: 2, sign: 'WATER', meaning: 'مياه', who: 'ثاني', take: 1, v: '', n: '' }] });
    if (b.action === 'save') return J({ ok: true, counts: { ok: 1, redo: 0, notes: 0 } });
    if (b.action === 'new') return J({ ok: true, batch: 'a'.repeat(24) });
    return J({ ok: true, r: 1 });
  });
  return log;
}
const knownPhone = page => page.addInitScript(c => { try { localStorage.setItem('wasl_rev_code', JSON.stringify(c)); } catch (e) {} }, TEAM_CODE);

// first run: the welcome card has one start button (#48: one interface for everyone)
async function pastWelcome(page) {
  const b = page.locator('#wOk');
  if (await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(400); } // ?go=sos skips the welcome on purpose
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();

  for (const vp of PHONES) {
    const tag = `${vp.width}x${vp.height}`;
    await sect('pages ' + tag, async () => {
    for (const pg of PAGES) {
      const where = `${tag} ${pg}`;
      const { ctx, page } = await newPage(browser, vp, base);
      try {
        await page.goto(base + pg, { waitUntil: 'load', timeout: 20000 });
        await page.waitForTimeout(1200);
        if (pg.startsWith('index')) await pastWelcome(page);
        const r = await page.evaluate(() => ({
          hscroll: document.documentElement.scrollWidth - innerWidth,
          dir: document.documentElement.dir,
          small: [...document.querySelectorAll('button,a,select,summary')].filter(e => {
            const b = e.getBoundingClientRect(), cs = getComputedStyle(e);
            return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && b.height < 48 && b.bottom > 0 && b.top < innerHeight;
          }).map(e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 20)}" ${Math.round(e.getBoundingClientRect().height)}px`)
        }));
        if (page.errs.length) fail(where, 'console errors: ' + [...new Set(page.errs)].join(' | ').slice(0, 300));
        if (r.hscroll > 0) fail(where, `scrolls sideways by ${r.hscroll}px`);
        if (r.dir !== 'rtl') fail(where, `dir is "${r.dir}", expected rtl`);
        if (r.small.length) fail(where, 'tap targets under 48px: ' + r.small.join(', '));
        if (!page.errs.length && r.hscroll <= 0 && r.dir === 'rtl' && !r.small.length) pass(where, 'ok');
      } catch (e) { fail(where, e.message.split('\n')[0]); }
      await ctx.close();
    }

    // one home for everyone (#48): the 6 situations, the tools (counter included) and the emergency button all show without
    // scrolling, above the bottom bar; «أصوات حولي» is in the bottom bar with its icon; a user who once chose «بقرا كويس»
    // (wasl_pic=false) gets the same home
    for (const old of [null, 'false']) {
      const where = `${tag} home${old ? ' (old wasl_pic=false)' : ''}`;
      const { ctx, page } = await newPage(browser, vp, base);
      if (old) await page.addInitScript(v => { localStorage.setItem('wasl_pic', v); localStorage.setItem('wasl_welcome', 'true'); }, old);
      await page.goto(base + 'index.html'); await page.waitForTimeout(600); await pastWelcome(page);
      const doors = await page.evaluate(() => { const H = Math.min(innerHeight, document.querySelector('.hnav').getBoundingClientRect().top) + 1; return [...document.querySelectorAll('#homeMain .hbig')].filter(b => b.getBoundingClientRect().bottom <= H).map(b => b.dataset.g).join(); });
      doors === 'shop,face,call,msg' ? pass(where, 'four doors in view: the counter first, then face to face, calls, messages') : fail(where, 'doors in view: ' + doors);
      await face(page);
      const r = await page.evaluate(() => {
        const nav = document.querySelector('.hnav').getBoundingClientRect(), H = innerHeight;
        const vis = el => { const b = el.getBoundingClientRect(); return b.height >= 48 && b.top >= 0 && b.bottom <= Math.min(H, nav.top) + 1; };
        const al = document.getElementById('openAlerts'), ab = al.getBoundingClientRect();
        return { pm: !document.getElementById('bigTalk') && !document.getElementById('openFree'), picSw: !!document.getElementById('picSw'),
          sit: [...document.querySelectorAll('#sitGrid button')].filter(vis).length, tools: ['fChat', 'fDeaf'].filter(i => vis(document.getElementById(i))).length,
          toolsAll: 2, top: vis(document.getElementById('fChat')), noShop: !document.querySelector('#grpFace [data-g="shop"]') && document.querySelector('#homeMain .hbig').dataset.g === 'shop', sos: vis(document.getElementById('sosBtn')),
          alerts: ab.height >= 48 && ab.bottom <= H + 1 && !!al.querySelector('svg') && /أصوات حولي/.test(al.textContent), scroll: document.scrollingElement.scrollTop };
      });
      r.pm && !r.picSw ? pass(where, 'one interface (no picture-mode switch, no old home buttons)') : fail(where, `old buttons gone=${r.pm} picSw=${r.picSw}`);
      // since 17 Dec the cards sit under the title of «وجهًا لوجه»: on the smallest phone the tools need a scroll, and must then come out above the red button
      const down = await page.evaluate(async () => { const b = [document.getElementById('fChat'), document.getElementById('fDeaf')], box = document.querySelector('#home .hbody') || document.scrollingElement; box.scrollTop = 1e5; await new Promise(o => setTimeout(o, 150)); const y = document.getElementById('sosBtn').getBoundingClientRect().top; const ok = b[1].getBoundingClientRect().bottom <= y + 1; box.scrollTop = 0; return ok; });
      r.sit === 6 && r.top && r.noShop && (r.tools === r.toolsAll || down) && r.sos ? pass(where, `6 situations + emergency in view; ${r.toolsAll} tools ${r.tools === r.toolsAll ? 'in view' : 'after a scroll'}`) : fail(where, `visible: ${r.sit} situations, ${r.tools}/${r.toolsAll} tools, emergency ${r.sos}`);
      r.alerts ? pass(where, '«أصوات حولي» in the bottom bar with its icon') : fail(where, '«أصوات حولي» not visible in the bottom bar');
      if (page.errs.length) fail(where, 'console errors: ' + page.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    });
  }

  // demo: the four-scene list, and the counter scene, with every outside request blocked
  await sect('demo (375x667, offline)', async () => {
  {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.unroute('**/*');
    await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await page.goto(base + 'index.html?demo'); await page.waitForTimeout(600); await pastWelcome(page);
    await page.click('#demoFab'); await page.waitForTimeout(300);
    const n = await page.locator('#dmOpts button').count();
    n === 4 ? pass('demo list', '4 scenes') : fail('demo list', `${n} scenes, expected 4`);
    for (const [i, screen] of [[0, 'task'], [1, 'order'], [3, 'sos']]) {
      await page.goto(base + 'index.html?demo'); await page.waitForTimeout(500);
      await page.click('#demoFab'); await page.locator('#dmOpts button').nth(i).click(); await page.waitForTimeout(900);
      const on = await page.evaluate(id => document.getElementById(id).classList.contains('on'), screen);
      on ? pass(`demo scene ${i + 1}`, `opens #${screen}`) : fail(`demo scene ${i + 1}`, `#${screen} did not open`);
    }
    await page.goto(base + 'counter.html?demo'); await page.waitForTimeout(800);
    await page.locator('#reqGrid button').first().click(); await page.waitForTimeout(2600);
    const msgs = await page.locator('#chat .m').count();
    msgs >= 2 ? pass('counter demo', 'pharmacist answered') : fail('counter demo', `only ${msgs} message(s) in the chat`);
    // document card (docs.js): the pharmacist asks for the prescription → the drawing shows; «فاهم» closes it
    if (await page.locator('#docPop:not(.hidden)').count()) { pass('counter demo', 'prescription card shown'); await page.click('#docPop .dok'); await page.waitForTimeout(200); }
    // medicine forms (meds.js): pharmacy, customer phone → 8 picture cards, confirm, the sentence goes to the pharmacist
    if (await page.locator('#medBtn').count()) {
      await page.click('#medBtn'); await page.waitForTimeout(200);
      const n = await page.locator('#medPop .mg button').count();
      n === 8 ? pass('counter demo', '8 medicine forms') : fail('counter demo', `${n} medicine forms, expected 8`);
      await page.locator('#medPop .mg button').nth(2).click(); await page.click('#medPop .mok'); await page.waitForTimeout(300);
      const last = await page.locator('#chat .m.me').last().textContent();
      /شراب/.test(last) ? pass('counter demo', 'medicine form sent') : fail('counter demo', 'medicine form not in the chat');
    } else fail('counter demo', 'no medicine-form button at the pharmacy');
    await page.click('#endBtn'); await page.waitForTimeout(300); await page.click('#doneY'); await page.waitForTimeout(500);
    const sum = await page.locator('#sumCard').count();
    sum ? pass('counter demo', 'errand summary shown') : fail('counter demo', 'no errand summary at the end');
    if (page.errs.length) fail('demo', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // counter: scan the branch code with the camera, or show my code. Both phones talk to one made-up server; the camera is a drawn code.
  await sect('counter: scan the branch code', async () => {
  for (const lang of ['ar', 'en']) {
    const W = lang + ' counter', KEY = 'ab'.repeat(12), Q = lang === 'en' ? '&l=en-US' : '', CODE = 'https://badalak.nrg-egypt.com/counter.html?p=test-place';
    let row = null;
    const J = (r, x, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(x) });
    const state = b => ({ ok: true, joined: row.joined, ended: row.ended, lang: row.lang, place: row.place, n: row.msgs.length, msgs: row.msgs.slice(b.since || 0) });
    const server = r => { const b = r.request().postDataJSON() || {};
      if (b.a === 'watch') return b.st !== 'test-place.' + KEY ? J(r, { error: 'key' }, 403) : J(r, row && !row.joined ? { ok: true, sid: row.sid, k2: row.k2, lang: row.lang } : { ok: true, none: true });
      if (b.a === 'open') { row = { sid: 'a'.repeat(12), k2: 'c'.repeat(24), msgs: [], joined: false, ended: false, lang: b.lang, place: b.place }; return J(r, { ok: true, sid: row.sid, k2: row.k2 }); }
      if (b.a === 'join') row.joined = true; if (b.a === 'end') row.ended = true; if (b.a === 'send') row.msgs.push({ s: b.side, t: b.t });
      return J(r, state(b)); };
    const a = await newPage(browser, PHONES[0], base), s = await newPage(browser, { width: 1280, height: 720 }, base);
    for (const x of [a, s]) { await x.page.route(/webhook\/wasl-counter/, server); await x.page.addInitScript(() => { try { localStorage.setItem('wasl_consent_counter2', '1'); } catch (e) {} }); }
    await a.page.addInitScript(() => { // the camera: whatever is in window.__code, drawn as a QR
      const c = document.createElement('canvas'); c.width = c.height = 640; const x = c.getContext('2d');
      setInterval(() => { x.fillStyle = '#eee'; x.fillRect(0, 0, 640, 640); if (window.__code && window.waslQr) { const d = window.waslQr(window.__code), n = +d.match(/viewBox="0 0 (\d+)/)[1], u = Math.floor(460 / n), o = (640 - u * n) / 2; x.fillStyle = '#111'; for (const m of d.matchAll(/M(\d+) (\d+)h1/g)) x.fillRect(o + m[1] * u, o + m[2] * u, u, u); } }, 100);
      navigator.mediaDevices.getUserMedia = async () => { if (window.__deny) throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); return c.captureStream(15); };
    });
    await s.page.goto(base + 'counter.html?st=test-place.' + KEY); await s.page.click('#stArm'); await s.page.waitForTimeout(300);
    await s.page.locator('#stQr svg').isVisible() ? pass(W, 'the demo branch shows its customer code') : fail(W, 'no customer code on the demo branch page');
    await a.page.goto(base + 'counter.html?' + Q); await a.page.waitForTimeout(500);
    await a.page.locator('#scanBtn').isVisible() && await a.page.locator('#codeBtn').isVisible() && !row ? pass(W, 'two choices: scan first, my code second') : fail(W, 'the two choices are missing');
    await a.page.evaluate(() => { window.__deny = 1; }); await a.page.click('#scanBtn'); await a.page.waitForTimeout(300);
    await a.page.locator('#scAgain').isVisible() ? pass(W, 'camera refused: message and «try again»') : fail(W, 'nothing shown when the camera is refused');
    await a.page.evaluate(() => { window.__deny = 0; window.__code = 'https://example.com/counter.html?p=test-place'; }); await a.page.click('#scAgain');
    await a.page.waitForSelector('#scMsg.bad', { timeout: 6000 }).then(() => pass(W, 'another code is refused'), () => fail(W, 'another code was not refused'));
    a.page.url().startsWith(base + 'counter.html') && !row ? pass(W, 'the page did not follow it') : fail(W, 'the page moved: ' + a.page.url());
    await a.page.evaluate(c => { window.__code = c; }, CODE);
    await a.page.waitForSelector('#reqGrid button', { state: 'visible', timeout: 8000 }).then(() => pass(W, 'the branch code opens the bill pictures'), () => fail(W, 'the branch code did not open'));
    await s.page.waitForSelector('#vChat:not(.hidden)', { timeout: 8000 }).then(() => pass(W, 'the branch phone joins by itself'), () => fail(W, 'the branch phone did not join'));
    await a.page.waitForSelector('#vChat:not(.hidden)', { timeout: 6000 });
    const o = await a.page.evaluate(() => ({ n: [...document.querySelectorAll('#vChat #reqGrid button')].filter(b => b.offsetHeight >= 48).length, h: document.documentElement.scrollWidth - innerWidth, ar: /[\u0600-\u06FF]/.test(document.querySelector('main').innerText) }));
    o.n === 6 && o.h <= 0 ? pass(W, 'the six pictures stay until one is picked') : fail(W, JSON.stringify(o));
    if (lang === 'en') o.ar ? fail(W, 'Arabic left on the English screen') : pass(W, 'no Arabic left');
    await a.page.locator('#reqGrid button').first().click(); await a.page.waitForTimeout(2500);
    /bill|فاتورة/.test(await s.page.locator('#chat').innerText()) ? pass(W, 'the request reached the staff') : fail(W, 'the request did not reach the staff');
    const er = a.page.errs.concat(s.page.errs); if (er.length) fail(W, 'console errors: ' + er.join(' | ').slice(0, 300));
    await a.ctx.close(); await s.ctx.close();
  }
  });

  // «قياس داخلي بس» (#43): a measure-only signer's takes never reach signs/clips or signs/index.json, even with --force
  await sect('signs_build: measure-only signer', async () => {
  {
    const { execFileSync } = require('child_process'), os = require('os');
    const has = (c, f = '-version') => { try { execFileSync(c, [f], { stdio: 'ignore' }); return true; } catch (e) { return false; } };
    if (!has('python3', '--version')) pass('signs_build', 'skipped (no python here)');
    else if (!has('ffmpeg') || !has('ffprobe')) pass('signs_build', 'skipped (no ffmpeg here)');
    else {
      const T = fs.mkdtempSync(path.join(os.tmpdir(), 'wasl-measure-'));
      fs.mkdirSync(path.join(T, 'server')); fs.mkdirSync(path.join(T, 'signs')); fs.mkdirSync(path.join(T, 'raw'));
      fs.copyFileSync(path.join(ROOT, 'server', 'signs_build.py'), path.join(T, 'server', 'signs_build.py'));
      fs.copyFileSync(path.join(ROOT, 'signs', 'vocab.csv'), path.join(T, 'signs', 'vocab.csv'));
      fs.writeFileSync(path.join(T, 'raw', 'HELLO__z9__1.webm'), 'not a real video');
      fs.writeFileSync(path.join(T, 'raw', 'takes.json'), JSON.stringify({ files: [{ file: 'HELLO__z9__1.webm', id: 'HELLO', signer: 'z9', take: 1, status: 'ok' }] }));
      fs.writeFileSync(path.join(T, 'raw', 'consent.json'), JSON.stringify({ signers: [{ signer: 'z9', name: 'test', purpose: 'measure', uses: { app: false, training: true, competitions: false, social: false } }] }));
      let out = '';
      for (const extra of [[], ['--force']]) {
        try { out += execFileSync('python3', [path.join(T, 'server', 'signs_build.py'), '--in', path.join(T, 'raw'), ...extra], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
        catch (e) { out += (e.stdout || '') + (e.stderr || ''); }
      }
      const clips = fs.existsSync(path.join(T, 'signs', 'clips')) ? fs.readdirSync(path.join(T, 'signs', 'clips')) : [];
      const idx = fs.existsSync(path.join(T, 'signs', 'index.json')) ? fs.readFileSync(path.join(T, 'signs', 'index.json'), 'utf8') : '';
      (/internal measuring only/.test(out) && !clips.some(f => /z9/.test(f)) && !/z9/.test(idx))
        ? pass('signs_build', 'measure-only signer skipped, also with --force') : fail('signs_build', 'measure-only signer reached the library: ' + out.slice(-300));
      fs.rmSync(T, { recursive: true, force: true });
    }
    // signs_templates.py: the same signer gets no templates when --out is inside the repo (the app loads signs/templates),
    // and is used when --out is a temp folder (the measuring run). --list stops before MediaPipe.
    if (has('python3', '--version')) {
      const T = fs.mkdtempSync(path.join(os.tmpdir(), 'wasl-measure-tpl-'));
      fs.mkdirSync(path.join(T, 'clips')); fs.mkdirSync(path.join(T, 'zip1'));
      fs.writeFileSync(path.join(T, 'zip1', 'PHARMACY__z9__1.webm'), 'x');
      fs.writeFileSync(path.join(T, 'zip1', 'PHARMACY__d1__1.webm'), 'x');
      fs.writeFileSync(path.join(T, 'zip1', 'consent.json'), JSON.stringify({ signers: [{ signer: 'z9', purpose: 'measure' }, { signer: 'd1', purpose: 'app' }] }));
      const run = out => { try { return execFileSync('python3', [path.join(ROOT, 'server', 'signs_templates.py'), '--clips', path.join(T, 'clips'), '--takes', T, '--out', out, '--list'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return 'ERR ' + (e.stdout || '') + (e.stderr || ''); } };
      const inRepo = run(path.join(ROOT, 'signs', 'templates')), outside = run(path.join(T, 'tpl'));
      (/internal measuring only/.test(inRepo) && !/z9:/.test(inRepo) && /d1:/.test(inRepo) && /z9:/.test(outside))
        ? pass('signs_templates', 'measure-only signer: no templates inside the repo, used with --out outside it')
        : fail('signs_templates', 'measure-only signer guard: ' + (inRepo + ' | ' + outside).slice(-400));
      fs.rmSync(T, { recursive: true, force: true });
      // #71: a take with hands in fewer than half of its 32 frames is left out (it pulled other signs' guesses to it)
      const hf = (() => { try { return execFileSync('python3', ['-c', 'import sys;sys.path.insert(0,sys.argv[1]);import signs_templates as s;D,H=s.DIM,s.HAND\n' +
        'def seq(n):\n  q=[0.0]*(s.T_LEN*D)\n  for k in range(n): q[k*D+(H if k%2 else 0)]=1.0\n  return q\n' +
        'print(s.MIN_HAND_FRAMES, s.hand_frames(seq(15)), s.hand_frames(seq(16)), s.hand_frames(seq(32)))', path.join(ROOT, 'server')], { encoding: 'utf8' }).trim(); } catch (e) { return 'ERR ' + e.message; } })();
      hf === '16 15 16 32' ? pass('signs_templates', 'takes with hands in fewer than 16 of 32 frames are left out') : fail('signs_templates', 'hand frames: ' + hf);
    }
  }
  });

  // home arrangement (23 Dec 2026): «مكالمات» holds «مكالمة» (straight to the writing screen, four small examples) and
  // «استقبال مكالمة» (the number card); the phone's back button goes up one step; ?trial=1 plays the recorded call from «مكالمة»
  await sect('calls and messages from home', async () => {
    for (const vp of PHONES) {
      const tag = `${vp.width}x${vp.height}`;
      const { ctx, page } = await newPage(browser, vp, base);
      await page.goto(base + 'index.html'); await page.waitForTimeout(600); await pastWelcome(page);
      const vis = s => page.isVisible(s), on = () => page.evaluate(() => document.querySelector('.screen.on').id);
      const layout = () => page.evaluate(() => ({ hs: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.screen.on button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 48).length }));
      const good = l => l.hs <= 0 && !l.small;
      await page.click('.hbig[data-g="call"]'); let l = await layout();
      (await page.locator('#grpCall .hbig').count()) === 2 && good(l) ? pass(tag + ' calls', 'two doors: call, receive') : fail(tag + ' calls', JSON.stringify(l));
      await page.click('.hbig[data-g="out"]'); await page.waitForTimeout(200); l = await layout();
      await page.locator('.ci').nth(1).click(); const g = await page.inputValue('#cGoal');
      (await on()) === 'call' && (await page.locator('.ci').count()) === 4 && /الدواء/.test(g) && good(l) ? pass(tag + ' calls', '«إجراء مكالمة» opens the writing screen; an example writes its sentence') : fail(tag + ' calls', JSON.stringify({ g, l }));
      await page.click('#cBack'); (await vis('#grpCall')) ? pass(tag + ' calls', '«رجوع» goes back to «مكالمات»') : fail(tag + ' calls', '«رجوع» lost the group');
      await page.click('.hbig[data-g="in"]'); l = await layout();
      (await vis('#rxCard')) && good(l) ? pass(tag + ' calls', '«استقبال مكالمة»: the number card') : fail(tag + ' calls', 'receive: ' + JSON.stringify(l));
      await page.goBack(); await page.waitForTimeout(200); const up = await vis('#grpCall');
      await page.goBack(); await page.waitForTimeout(200);
      up && (await vis('#homeMain')) ? pass(tag + ' calls', 'phone back: receive → calls → home') : fail(tag + ' calls', 'phone back');
      await page.click('.hbig[data-g="msg"]'); const msg = await page.locator('#grpMsg .hbig').evaluateAll(b => b.map(x => x.dataset.g).join());
      await page.click('#grpMsg .hbig[data-g="aud"]'); await page.waitForTimeout(200); const m1 = await on(); l = await layout(); await page.click('#aBack');
      await page.click('#grpMsg .hbig[data-g="wrt"]'); await page.waitForTimeout(200); const m2 = await on(), l2 = await layout(); await page.click('#wBack');
      msg === 'aud,wrt' && m1 === 'audio' && m2 === 'write' && good(l) && good(l2) && (await vis('#grpMsg')) ? pass(tag + ' messages', 'two doors: sound to text, write me a message; «رجوع» goes back to them') : fail(tag + ' messages', JSON.stringify({ msg, m1, m2, l, l2 }));
      await page.goto(base + 'index.html?trial=1'); await page.waitForTimeout(700); await page.evaluate(() => homeGroup('')); // the tab remembers the last group
      await page.click('.hbig[data-g="call"]'); await page.click('.hbig[data-g="out"]'); await page.waitForTimeout(300);
      (await on()) === 'trial' ? pass(tag + ' trial', 'the recorded call opens from «إجراء مكالمة»') : fail(tag + ' trial', 'on ' + await on());
      // the judges' trial starts in English (24 Dec 2026); it is a default only, so ?trial=0 is Arabic again
      const ui = () => page.evaluate(() => [document.documentElement.lang, localStorage.getItem('wasl_ui')].join()); const t1 = await ui();
      await page.goto(base + 'index.html?trial=0'); await page.waitForTimeout(500); const t0 = await ui();
      t1 === 'en,' && t0 === 'ar,' ? pass(tag + ' trial', 'opens in English, nothing saved; ?trial=0 is Arabic again') : fail(tag + ' trial', 'language ' + JSON.stringify({ t1, t0 }));
      // the judges' real-calls link (trial=0 with a code) is English and Badalak still speaks Arabic; a code alone (the owner's link) is Arabic. Made-up code, server mocked
      const lk = async q => { await page.goto(base + 'index.html?' + q); await page.waitForTimeout(500); return page.evaluate(() => [document.documentElement.lang, LANG].join()); };
      const j1 = await lk('trial=0&jc=MADEUPCODE1234'), j2 = await lk('jc=MADEUPCODE1234'); await lk('trial=0&jc=');
      j1 === 'en,ar-EG' && j2 === 'ar,ar-EG' ? pass(tag + ' judges', 'real-calls link in English, calls in Arabic; a code alone stays Arabic') : fail(tag + ' judges', JSON.stringify({ j1, j2 }));
      if (page.errs.length) fail(tag + ' calls', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
  });

  // «رسائل» (23 Dec 2026): «ترجمة الصوت إلى نص» sends a short note as it is and a long clip as one-minute sound pieces (3 minutes at most);
  // «اكتب لي رسالة» writes, warns and explains, and only opens WhatsApp / mail: it never sends anything by itself
  await sect('messages: sound to text, write me a message', async () => {
    const wav = sec => { const n = sec * 8000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
      for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(6000 * Math.sin(i / 7)), 44 + i * 2); return { name: 'clip.wav', mimeType: 'audio/wav', buffer: b }; };
    for (const vp of PHONES) {
      const tag = `${vp.width}x${vp.height}`, sent = [];
      const { ctx, page } = await newPage(browser, vp, base);
      page.on('dialog', d => d.accept());
      await page.addInitScript(() => { window.__open = []; window.open = u => { window.__open.push(u); return null; }; });
      const J = (r, o) => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: JSON.stringify(o) });
      await page.route(/wasl-sound-text/, r => { sent.push(JSON.parse(r.request().postData())); return J(r, { text: 'جملة ' + sent.length + (sent.length === 1 ? ' ترجمة نانسي قنقر' : '') }); });
      await page.route(/wasl-write/, r => { const b = JSON.parse(r.request().postData()); sent.push(b); return J(r, b.op === 'explain' ? { explain: 'فاتورة بمبلغ 420 جنيهًا.', todo: 'ادفع حتى يوم 28.', warn: '' } : { subject: '', text: 'أرجو تأجيل الموعد.', note: '', warn: 'انتبه' }); });
      await page.goto(base + 'index.html'); await page.waitForTimeout(600); await pastWelcome(page);
      const said = async f => { sent.length = 0; await page.setInputFiles('#aFile', f); await page.waitForFunction(() => document.getElementById('aBusy').classList.contains('hidden') && document.getElementById('aText').textContent, null, { timeout: 25000 }); return page.textContent('#aText'); };
      await page.evaluate(() => audOpen());
      const kinds = await page.evaluate(() => { const f = document.getElementById('aFile'), got = []; f.click = () => got.push(f.accept); document.getElementById('aPick').click(); const mic = !document.querySelector('#aPick svg path[d^="M21 11.5"]'); document.getElementById('aVid').click(); document.getElementById('aSnd').click(); delete f.click; return { got, mic: !!mic, t: document.getElementById('aPick').textContent }; });
      kinds.t === 'ارفع ملف صوت أو فيديو' && !kinds.mic && kinds.got[0] === 'video/*' && /^audio/.test(kinds.got[1]) && !/video/.test(kinds.got[1]) ? pass(tag + ' sound', '«ارفع ملف صوت أو فيديو», paperclip mark; asks for video alone or sound alone') : fail(tag + ' sound', JSON.stringify(kinds));
      let t = await said(wav(20)); t === 'جملة 1' && sent.length === 1 && sent[0].lang === 'ar' ? pass(tag + ' sound', 'short clip: one request; the made-up subtitle credit is taken off') : fail(tag + ' sound', JSON.stringify({ t, n: sent.length }));
      t = await said(wav(200)); const over = await page.isVisible('#aNote');
      sent.length === 3 && sent.every(x => x.mime === 'audio/wav' && x.audio.length < 2.9e6) && over ? pass(tag + ' sound', '200 s clip: three pieces, and says only the first 3 minutes were written') : fail(tag + ' sound', JSON.stringify({ t, n: sent.length, over }));
      await page.click('#aExp'); sent.length = 0; await page.click('#wExp'); await page.waitForSelector('#wMean:not(.hidden)');
      sent[0].op === 'explain' && /420/.test(await page.textContent('#wMeanT')) ? pass(tag + ' write', 'explains the words of the clip') : fail(tag + ' write', JSON.stringify(sent));
      await page.click('#wReply'); await page.fill('#wWant', 'أريد تأجيل الموعد'); sent.length = 0; await page.click('#wGo'); await page.waitForSelector('#wOut:not(.hidden)');
      const b = sent[0] || {}, warn = await page.isVisible('#wWarn'), before = await page.evaluate(() => window.__open.length); await page.click('#wOpen');
      const o = await page.evaluate(() => window.__open);
      b.op === 'write' && b.kind === 'wa' && !!b.text && warn && before === 0 && o.length === 1 && o[0].startsWith('https://wa.me/?text=') ? pass(tag + ' write', 'reply written, warning shown, WhatsApp opens only on the tap') : fail(tag + ' write', JSON.stringify({ b, warn, before, o }));
      // «كتابة فورية»: words show while they are spoken, a break in listening loses nothing, nothing is sent to our server
      await page.evaluate(() => { store.set('wasl_consent_cap', true); micOk = async () => true; capOpen(); }); await page.waitForTimeout(300);
      const cap = await page.evaluate(() => { const o = {}; if (!capOn) return { on: false }; capSt('listening'); capNow('أهلًا'); o.live = document.getElementById('cpNow').textContent; capAdd('أهلًا وسهلًا'); capNow('الموعد'); capStop(); o.t = document.getElementById('cpText').textContent; o.srv = srvCan; o.on = true; o.off = !capOn && !wantListen; capOn = true; o.srv = srvCan(); capOn = false; return o; });
      cap.on && cap.live === 'أهلًا' && cap.t === 'أهلًا وسهلًا الموعد' && cap.off && cap.srv === false ? pass(tag + ' captions', 'words show while spoken, kept after stop, no server path') : fail(tag + ' captions', JSON.stringify(cap));
      // «أصوات حولي»: the list opens with nothing chosen, «صوت آخر» asks for a name, and the taught sound matches itself, not another one
      await page.evaluate(() => { show('home'); document.getElementById('openAlerts').click(); });
      const snd = await page.evaluate(() => { const g = $('lrnG'), o = { t: $('lrnV').textContent, off: $('lrnGo').disabled }; g.value = 'other'; g.onchange(); o.nameOff = $('lrnGo').disabled; $('lrnN').value = 'قطة'; $('lrnN').oninput(); o.on = !$('lrnGo').disabled;
        const v = i => { const x = new Float32Array(521); x[i] = .8; x[i + 1] = .4; return x; }; alSamples.push({ g: 'u1', n: 'قطة', vs: [sndPack(v(76))], d: 1 }); alSel.push('u1'); o.same = sndSim(v(76), alSamples[0].vs); o.other = sndSim(v(300), alSamples[0].vs);
        onSounds([], v(300), .1); o.none = !$('bigAlert').classList.contains('on'); onSounds([], v(76), .1); o.name = $('baText').textContent; $('baOk').click(); alSamples.length = 0; return o; });
      snd.t === 'نوع الصوت' && snd.off && snd.nameOff && snd.on && snd.same > .99 && snd.other < .1 && snd.none && snd.name === 'قطة' ? pass(tag + ' sounds', 'type list, own name, the alert shows the name') : fail(tag + ' sounds', JSON.stringify(snd));
      if (page.errs.length) fail(tag + ' messages', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
  });

  // pharmacy from home (#40): straight to the pharmacy cards, no doctor / bills sections; «رجوع» goes home
  await sect('pharmacy from home', async () => {
  for (const vp of PHONES) {
    const tag = `${vp.width}x${vp.height}`;
    const { ctx, page } = await newPage(browser, vp, base);
    await page.goto(base + 'index.html'); await page.waitForTimeout(600); await pastWelcome(page);
    const i = await page.evaluate(() => SIT.findIndex(x => x.ph));
    await face(page); await page.locator(`#sitGrid button[data-i="${i}"]`).click(); await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({ on: document.getElementById('talk').classList.contains('on'), t: [...document.querySelectorAll('#pics button')].map(x => x.textContent),
      hs: document.documentElement.scrollWidth - innerWidth }));
    r.on && r.t.length === 14 && /وصفة/.test(r.t[0]) && /أقرب صيدلية/.test(r.t[2]) && !r.t.some(x => /ابحث عن دواء/.test(x)) && /دوائي/.test(r.t[13]) && r.t.some(x => /قطرة للعين/.test(x)) ? pass(tag + ' pharmacy', '12 pharmacy cards + «أقرب صيدلية» + «➕ دوائي»') : fail(tag + ' pharmacy', `cards: ${r.t.join(' | ')}`);
    r.t.some(x => /دكتور|فلوس وفواتير/.test(x)) ? fail(tag + ' pharmacy', 'old sections shown') : pass(tag + ' pharmacy', 'no doctor / bills sections');
    r.hs > 0 ? fail(tag + ' pharmacy', `scrolls sideways by ${r.hs}px`) : pass(tag + ' pharmacy', 'no sideways scroll');
    // box / strip / bottle (#50): pictures after the card, «رجوع» back to the cards, the choice goes in the sentence
    await page.evaluate(() => { document.getElementById('startTask').click = () => {}; });
    const cards = async () => page.evaluate(() => [...document.querySelectorAll('#pics button')].map(x => x.textContent));
    await page.locator('#pics button', { hasText: 'مسكن للصداع' }).click(); await page.waitForTimeout(200);
    let q = await cards();
    q.length === 3 && /علبة/.test(q[0]) && /شريط/.test(q[1]) && /لا يهم/.test(q[2]) ? pass(tag + ' pharmacy', 'headache: box / strip / doesn\'t matter') : fail(tag + ' pharmacy', `qty: ${q.join(' | ')}`);
    await picsBack(page); await page.waitForTimeout(200);
    (await cards()).length === 14 ? pass(tag + ' pharmacy', 'qty «رجوع» back to the cards') : fail(tag + ' pharmacy', 'qty «رجوع» lost the cards');
    await page.locator('#pics button', { hasText: 'دواء للبرد' }).click(); await page.waitForTimeout(200);
    q = await cards();
    const qs = await page.evaluate(() => { const b = [...document.querySelectorAll('#pics button')]; return { hs: document.documentElement.scrollWidth - innerWidth, small: b.filter(x => x.offsetHeight < 48 || x.offsetWidth < 48).length }; });
    q.length === 4 && /زجاجة/.test(q[2]) && !qs.hs && !qs.small ? pass(tag + ' pharmacy', 'cold: box / strip / bottle, 48px+, no sideways scroll') : fail(tag + ' pharmacy', `qty: ${q.join(' | ')} ${JSON.stringify(qs)}`);
    await page.locator('#pics button', { hasText: 'شريط' }).click(); await page.waitForTimeout(200);
    const goal = await page.evaluate(() => document.getElementById('goal').value);
    goal === 'عايز شريط دواء للبرد والكحة' ? pass(tag + ' pharmacy', 'sentence: ' + goal) : fail(tag + ' pharmacy', 'sentence: ' + goal);
    await page.evaluate(() => drawPics(PICS[0], true)); await page.waitForTimeout(200);
    await picsBack(page); await page.waitForTimeout(300);
    (await page.evaluate(() => document.getElementById('home').classList.contains('on'))) ? pass(tag + ' pharmacy', '«رجوع» goes home') : fail(tag + ' pharmacy', '«رجوع» did not go home');
    if (page.errs.length) fail(tag + ' pharmacy', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // other places from home (#46): the 6th square opens the places grid with «رجوع»; a place's «رجوع» goes back to the grid,
  // the grid's goes home; telecom has its 6 cards; «فين المكان؟» is a card in the grid
  await sect('other places from home', async () => {
  for (const vp of PHONES) {
    const tag = `${vp.width}x${vp.height}`;
    const { ctx, page } = await newPage(browser, vp, base);
    await page.goto(base + 'index.html'); await page.waitForTimeout(600); await pastWelcome(page);
    const cards = () => page.evaluate(() => [...document.querySelectorAll('#pics button')].map(x => x.textContent));
    const i = await page.evaluate(() => SIT.findIndex(x => x.more));
    await face(page); await page.locator(`#sitGrid button[data-i="${i}"]`).click(); await page.waitForTimeout(400);
    let t = await cards();
    const on = await page.evaluate(() => document.getElementById('talk').classList.contains('on'));
    on && t.length === 9 && t.some(x => /اتصالات/.test(x)) && t.some(x => /اسأل عن مكان/.test(x)) && !t.some(x => /صيدلية|دكتور/.test(x))
      ? pass(tag + ' places', `grid: ${t.length} places (pharmacy and doctor have their own doors)`) : fail(tag + ' places', `grid: ${t.join(' | ')}`);
    await page.locator('#pics button', { hasText: 'اتصالات' }).click(); await page.waitForTimeout(200);
    t = await cards();
    const m = await page.evaluate(() => { const b = [...document.querySelectorAll('#pics button')]; return { hs: document.documentElement.scrollWidth - innerWidth, small: b.filter(x => x.offsetHeight < 48).length }; });
    t.length === 6 && t.some(x => /خط جديد/.test(x)) && t.some(x => /شكوى/.test(x)) && !m.hs && !m.small
      ? pass(tag + ' places', 'telecom: 6 cards, 48px+, no sideways scroll') : fail(tag + ' places', `telecom: ${t.join(' | ')} ${JSON.stringify(m)}`);
    await picsBack(page); await page.waitForTimeout(200);
    t = await cards();
    t.length === 9 && t.some(x => /اتصالات/.test(x)) ? pass(tag + ' places', '«رجوع» from telecom goes back to the grid') : fail(tag + ' places', `after back: ${t.join(' | ')}`);
    // government (#46 PR 5): one card, then three places; the police station starts with «🚨 طوارئ», which opens the emergency screen
    const gov = async () => { await page.locator('#pics button', { hasText: 'جهات حكومية' }).click(); await page.waitForTimeout(200); };
    await gov(); t = await cards();
    !t.some(x => /ورق حكومي/.test(x)) && ['السجل المدني', 'المرور', 'قسم الشرطة'].every(n => t.some(x => x.includes(n))) ? pass(tag + ' places', 'government split in three') : fail(tag + ' places', `grid: ${t.join(' | ')}`);
    await page.locator('#pics button', { hasText: 'السجل المدني' }).click(); await page.waitForTimeout(200);
    t = await cards();
    t.length === 5 && t.some(x => /بدل فاقد/.test(x)) ? pass(tag + ' places', 'civil registry: 5 cards') : fail(tag + ' places', `civil registry: ${t.join(' | ')}`);
    await picsBack(page); await page.waitForTimeout(200);
    await page.locator('#pics button', { hasText: 'المرور' }).click(); await page.waitForTimeout(200);
    t = await cards();
    t.length === 4 && t.some(x => /مخالفة/.test(x)) ? pass(tag + ' places', 'traffic: 4 cards') : fail(tag + ' places', `traffic: ${t.join(' | ')}`);
    await picsBack(page); await page.waitForTimeout(200);
    await page.locator('#pics button', { hasText: 'قسم الشرطة' }).click(); await page.waitForTimeout(200);
    t = await cards();
    const sosFirst = await page.evaluate(() => document.querySelectorAll('#pics button')[0].classList.contains('psos'));
    // the red card is fully on screen, under the header, right after opening the place from the bottom of the grid
    const sosVis = await page.evaluate(() => { const r = document.querySelector('#pics .psos').getBoundingClientRect(), h = document.querySelector('#talk .top').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), head: Math.round(h.bottom), H: innerHeight }; });
    sosVis.top >= sosVis.head && sosVis.bottom <= sosVis.H ? pass(tag + ' places', '«🚨 طوارئ» fully visible under the header') : fail(tag + ' places', `«🚨 طوارئ» hidden: ${JSON.stringify(sosVis)}`);
    t.length === 4 && /طوارئ/.test(t[0]) && sosFirst && t.some(x => /تقديم بلاغ/.test(x)) ? pass(tag + ' places', 'police: «🚨 طوارئ» first + 3 cards') : fail(tag + ' places', `police: ${t.join(' | ')}`);
    await page.locator('#pics button.psos').click(); await page.waitForTimeout(400);
    (await page.evaluate(() => document.getElementById('sos').classList.contains('on'))) ? pass(tag + ' places', '«🚨 طوارئ» opens the emergency screen') : fail(tag + ' places', '«🚨 طوارئ» did not open the emergency screen');
    await page.evaluate(() => { show('talk'); openPlaces(); }); await page.waitForTimeout(200);
    // hospital and labs (#46 PR 4): 6 cards, the referral card is a photo card
    await page.locator('#pics button', { hasText: 'مستشفى وتحاليل' }).click(); await page.waitForTimeout(200);
    t = await cards();
    const hc = await page.evaluate(() => document.querySelectorAll('#pics button.pcam').length);
    t.length === 6 && t.some(x => /أول مرة هنا/.test(x)) && t.some(x => /تأمين صحي/.test(x)) && hc === 1 ? pass(tag + ' places', 'hospital: 6 cards, 1 photo card') : fail(tag + ' places', `hospital: ${t.join(' | ')} (photo ${hc})`);
    await picsBack(page); await page.waitForTimeout(200);
    // post office (#46 PR 2): 5 cards, the bill card is a photo card
    await page.locator('#pics button', { hasText: 'بريد' }).click(); await page.waitForTimeout(200);
    t = await cards();
    const pc = await page.evaluate(() => document.querySelectorAll('#pics button.pcam').length);
    t.length === 5 && t.some(x => /معاش/.test(x)) && t.some(x => /استلام طرد/.test(x)) && pc === 1 ? pass(tag + ' places', 'post office: 5 cards, 1 photo card') : fail(tag + ' places', `post office: ${t.join(' | ')} (photo ${pc})`);
    await picsBack(page); await page.waitForTimeout(200);
    // home repairs (#46 PR 3): 5 cards + the call card, which opens «مكالمة (تجريبي)»
    await page.locator('#pics button', { hasText: 'صيانة البيت' }).click(); await page.waitForTimeout(200);
    t = await cards();
    t.length === 6 && t.some(x => /سبّاك/.test(x)) && /مكالمة/.test(t[5]) ? pass(tag + ' places', 'home repairs: 5 cards + call') : fail(tag + ' places', `home repairs: ${t.join(' | ')}`);
    await page.locator('#pics button', { hasText: 'مكالمة' }).click(); await page.waitForTimeout(400);
    (await page.evaluate(() => document.getElementById('call').classList.contains('on'))) ? pass(tag + ' places', 'call card opens the call screen') : fail(tag + ' places', 'call card did not open the call screen');
    const cg = await page.evaluate(() => document.getElementById('cGoal').value);
    cg === 'عايز سبّاك أو كهربائي ييجي البيت' ? pass(tag + ' places', 'call request box starts with the home-repair sentence') : fail(tag + ' places', 'call request box: ' + cg);
    // opened again without a sentence (home tool, call link): the untouched ready sentence is gone; what the user typed stays
    const after = await page.evaluate(() => { callOpen(); const a = document.getElementById('cGoal').value;
      callOpen('عايز سبّاك أو كهربائي ييجي البيت'); document.getElementById('cGoal').value = 'عايز أحجز كشف'; callOpen(); return [a, document.getElementById('cGoal').value]; });
    after[0] === '' && after[1] === 'عايز أحجز كشف' ? pass(tag + ' places', 'ready sentence cleared on a plain open, typed text kept') : fail(tag + ' places', 'after reopen: ' + JSON.stringify(after));
    await page.evaluate(() => { show('talk'); openPlaces(); }); await page.waitForTimeout(200);
    await picsBack(page); await page.waitForTimeout(300);
    (await page.evaluate(() => document.getElementById('home').classList.contains('on'))) ? pass(tag + ' places', '«رجوع» from the grid goes home') : fail(tag + ' places', 'grid «رجوع» did not go home');
    if (page.errs.length) fail(tag + ' places', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // «مكالمة (تجريبي)» with a fake server: the call connects, the other side speaks, then asks with 4 choices.
  // The question and every choice are on screen above the bottom bar, 48px+, no sideways scroll.
  await sect('call (trial), fake server', async () => {
  for (const vp of PHONES) {
    const tag = `${vp.width}x${vp.height}`;
    const { ctx, page } = await newPage(browser, vp, base);
    page.on('dialog', d => d.accept());
    let polls = 0, round = 1;
    await page.route(/wasl-call-start/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ cid: 'c1', mode: 'live' }) }));
    await page.route(/wasl-call$/, r => { polls++; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ state: 'live',
      lines: [{ r: 'wasl', t: 'أهلاً، أنا مساعد بالذكاء الاصطناعي بتكلم بالنيابة عن عميل أصم. عايز أحجز كشف.' },
        ...Array.from({ length: 12 }, (_, i) => ({ r: i % 2 ? 'callee' : 'wasl', t: 'كلام في نص المكالمة عشان سجل المكالمة يطوّل، رقم ' + (i + 1) })),
        { r: 'callee', t: 'عندنا ميعاد بكرة الساعة خمسة، أو بعد بكرة الساعة عشرة الصبح. حضرتك تحب أنهي ميعاد؟' }],
      pending: polls > 1 ? { q: round === 1 ? 'تختار أنهي ميعاد؟' : 'الكشف بمية وخمسين جنيه. توافق؟', o: ['بكرة الساعة خمسة', 'بعد بكرة الساعة عشرة', 'اسأل عن ميعاد تاني', 'أنا هكتب'] } : null }) }); });
    await page.addInitScript(() => { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_call2', 'true'); });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    await page.evaluate(() => { callOpen(); document.getElementById('cNum').value = '01001234567'; document.getElementById('cGoal').value = 'عايز أحجز كشف'; });
    await page.click('#cGo'); await page.waitForTimeout(4500);
    const r = await page.evaluate(() => { const d = document.getElementById('cDecide'), f = document.getElementById('cFoot'), top = document.querySelector('#call .top').getBoundingClientRect().bottom;
      const fr = f.classList.contains('hidden') ? innerHeight : f.getBoundingClientRect().top, b = [...d.querySelectorAll('button')].map(x => x.getBoundingClientRect()).filter(x => x.height), typing = document.getElementById('cIn').getBoundingClientRect().height;
      return { shown: !d.classList.contains('hidden') && typing >= 48, heard: document.getElementById('cHeard').textContent.length > 0, n: b.length,
        vis: b.filter(x => x.top >= top - 1 && x.bottom <= fr + 1).length, minH: Math.min(...b.map(x => x.height)), hs: document.documentElement.scrollWidth - innerWidth }; });
    r.shown && r.heard && r.n === 3 && r.vis === 3 && r.minH >= 48 && r.hs <= 0 ? pass(tag + ' call', 'question + 3 choices + the box to type in on screen, 48px+, no sideways scroll') : fail(tag + ' call', JSON.stringify(r));
    // the user is reading «الكلام السابق»; a new question is announced there, and one press goes back to it (30 Dec 2026)
    await page.click('#cOld');
    round = 2; await page.waitForTimeout(3000); await page.click('#fxN.dec', { timeout: 3000 });
    const q2 = await page.evaluate(() => { const q = document.getElementById('cQ'), top = document.querySelector('#call .top').getBoundingClientRect().bottom, f = document.getElementById('cFoot');
      const fr = f.classList.contains('hidden') ? innerHeight : f.getBoundingClientRect().top, rc = q.getBoundingClientRect(); return { t: q.textContent, top: Math.round(rc.top), vis: rc.top >= top - 1 && rc.bottom <= fr + 1 }; });
    /توافق/.test(q2.t) && q2.vis ? pass(tag + ' call', 'new question announced on the old talk, and one press shows it') : fail(tag + ' call', 'question hidden: ' + JSON.stringify(q2));
    if (page.errs.length) fail(tag + ' call', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // Gulf conversation (ar-SA): the quick replies in «ترجمة» are said in Gulf, each with its icon; the call trial note is Gulf
  await sect('Gulf screen (375x667)', async () => {
  {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.addInitScript(() => { localStorage.setItem('wasl_lang', '"ar-SA"'); localStorage.setItem('wasl_welcome', 'true'); });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    const r = await page.evaluate(() => { openFreeScreen(); const t = [...document.querySelectorAll('#fSug button')].map(b => [b.textContent, b.querySelector('.ri use, .ri svg') ? 1 : 0]);
      callOpen(); return { t, note: document.querySelector('#call .cnote') ? document.querySelector('#call .cnote').textContent : '' }; });
    r.t.length === 4 && /شوي؟/.test(r.t[0][0]) && /تكتب لي/.test(r.t[2][0]) && r.t.every(x => x[1]) ? pass('gulf', 'quick replies in Gulf, each with an icon') : fail('gulf', 'replies: ' + JSON.stringify(r.t));
    /لحين الربط/.test(r.note) && !/لسه|لحد/.test(r.note) ? pass('gulf', 'call note in simple Arabic') : fail('gulf', 'call note: ' + r.note);
    if (page.errs.length) fail('gulf', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // the two team pages are locked for real: no names in the files, nothing asked for or shown before the server accepts the code,
  // the phone's own takes stay, and a phone that opened before still opens without a network
  await sect('record + review: team code', async () => {
  {
    const src = ['record.html', 'review.html'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8'));
    /let PEOPLE=\[\];/.test(src[0]) && !/\[['"][df]\d['"],\s*['"][^'"]*[\u0600-\u06FF]/.test(src[0]) ? pass('team code', 'no team names in the page file') : fail('team code', 'names in record.html');
    for (const vp of PHONES) {
      const tag = `${vp.width}x${vp.height}`;
      let code = TEAM_CODE, down = false;
      const { ctx, page } = await newPage(browser, vp, base); const log = await teamServer(page, { code: () => code, down: () => down });
      const asked = []; page.on('request', r => { if (/signs\//.test(r.url())) asked.push(r.url()); });
      const see = () => page.evaluate(() => ({ lock: !document.getElementById('lock').classList.contains('hidden'), setup: !document.getElementById('setup').classList.contains('hidden'),
        names: /أول|ثاني/.test(document.getElementById('codes').textContent), lists: document.querySelectorAll('#lists button').length, err: document.getElementById('lockErr').classList.contains('hidden') ? '' : document.getElementById('lockErr').textContent,
        hs: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('#lock button,#lock input')].filter(b => b.offsetParent && b.offsetHeight < 48).length }));
      await page.goto(base + 'record.html'); await page.waitForTimeout(600);
      let r = await see();
      r.lock && !r.setup && !r.names && !r.lists && !log.length && !asked.length && r.hs <= 0 && !r.small ? pass('team code', `${tag}: record.html without a code: only the code box, nothing asked for`) : fail('team code', `${tag} locked: ` + JSON.stringify({ r, log, asked }));
      // a take filmed before the lock came
      await page.evaluate(async () => { await putTake({ name: 'HELLO__d1__1.webm', id: 'HELLO', signer: 'd1', take: 1, status: 'ok', size: 5, at: '2026-12-01' }, new Blob(['12345'])); });
      await page.fill('#lockIn', '99999999'); await page.click('#lockGo'); await page.waitForTimeout(300); r = await see();
      r.lock && !r.names && !r.lists && /غلط/.test(r.err) ? pass('team code', `${tag}: wrong code stays locked and says so`) : fail('team code', `${tag} wrong: ` + JSON.stringify(r));
      await page.fill('#lockIn', '٤٠٧١٨٢٦٣'); await page.click('#lockGo'); await page.waitForTimeout(900); r = await see();
      const kept = await page.evaluate(async () => ({ n: S.takes.length, size: ((await getBlob('HELLO__d1__1.webm')) || {}).size }));
      !r.lock && r.setup && r.names && r.lists >= 5 && kept.n === 1 && kept.size === 5 ? pass('team code', `${tag}: right code (Arabic digits too) opens it, the old take is still there`) : fail('team code', `${tag} open: ` + JSON.stringify({ r, kept }));
      await page.reload(); await page.waitForTimeout(700); r = await see();
      !r.lock && r.names ? pass('team code', `${tag}: the same phone opens by itself next time`) : fail('team code', `${tag} again: ` + JSON.stringify(r));
      down = true; await page.reload(); await page.waitForTimeout(700); r = await see();
      !r.lock && r.names ? pass('team code', `${tag}: no network: the phone that opened before still opens`) : fail('team code', `${tag} offline: ` + JSON.stringify(r));
      down = false; code = '11112222'; await page.reload(); await page.waitForTimeout(700); r = await see();
      const after = await page.evaluate(async () => ({ team: localStorage.getItem('wasl_rec_team'), n: (await getAll('meta')).length }));
      r.lock && !r.names && /اتغيّر/.test(r.err) && after.team === 'null' && after.n === 1 ? pass('team code', `${tag}: code changed on the server: locked again, takes kept`) : fail('team code', `${tag} changed: ` + JSON.stringify({ r, after }));
      if (page.errs.length) fail('team code', 'record console errors: ' + page.errs.join(' | ').slice(0, 300));
      await ctx.close();
      // the expert's link
      const q = await newPage(browser, vp, base), qlog = await teamServer(q.page, { code: () => code });
      await q.page.addInitScript(() => localStorage.setItem('wasl_review_' + 'b'.repeat(24), JSON.stringify({ dec: { 2: { v: 'redo', n: 'x' } }, i: 0 })));
      await q.page.goto(base + 'review.html#' + 'b'.repeat(24)); await q.page.waitForTimeout(500);
      const vis = () => q.page.evaluate(() => ({ lock: !document.getElementById('lock').classList.contains('hidden'), app: !document.getElementById('app').classList.contains('hidden'), word: document.getElementById('meaning').textContent,
        err: document.getElementById('lockErr').textContent, done: document.getElementById('done').textContent, hs: document.documentElement.scrollWidth - innerWidth }));
      let w = await vis();
      w.lock && !w.app && !w.word && !qlog.length && w.hs <= 0 ? pass('team code', `${tag}: review link without a code: only the code box, nothing asked for`) : fail('team code', `${tag} review locked: ` + JSON.stringify({ w, qlog }));
      await q.page.fill('#lockIn', '99999999'); await q.page.click('#lockGo'); await q.page.waitForTimeout(300); w = await vis();
      w.lock && !w.app && !w.word && /غلط/.test(w.err) ? pass('team code', `${tag}: review: wrong code stays locked`) : fail('team code', `${tag} review wrong: ` + JSON.stringify(w));
      await q.page.fill('#lockIn', code); await q.page.click('#lockGo'); await q.page.waitForTimeout(600); w = await vis();
      const clips = qlog.filter(x => x.file);
      w.app && w.word === 'أهلاً' && /1/.test(w.done) && clips.length && clips.every(x => x.method === 'POST' && x.code === code) ? pass('team code', `${tag}: right code: signs, clips with the code, and the review she had started`) : fail('team code', `${tag} review open: ` + JSON.stringify({ w, clips }));
      await q.page.click('#send'); await q.page.waitForTimeout(300);
      const sv = qlog.find(x => x.action === 'save');
      sv && sv.code === code && sv.verdicts.length === 1 && sv.verdicts[0].v === 'redo' ? pass('team code', `${tag}: review is sent with the code`) : fail('team code', `${tag} save: ` + JSON.stringify(sv));
      if (q.page.errs.length) fail('team code', 'review console errors: ' + q.page.errs.join(' | ').slice(0, 300));
      await q.ctx.close();
    }
  }
  });

  // record.html «الناقص الأول» (#22): the default list puts what the library needs first: words nobody filmed (P1 first),
  // then words filmed by one person, then two; words this signer already has in the library are left out
  await sect('record: missing first', async () => {
  {
    const { ctx, page } = await newPage(browser, PHONES[0], base); await teamServer(page); await knownPhone(page);
    await page.goto(base + 'record.html#s=d3'); await page.waitForTimeout(1200);
    const r = await page.evaluate(() => { const L = listOf('NEED'), n = L.map(v => libN(v.id)), rank = { P1: 0, P2: 1, P3: 2 };
      const sorted = n.every((x, i) => !i || n[i - 1] <= x) && L.every((v, i) => !i || n[i - 1] < n[i] || rank[L[i - 1].pri] <= rank[v.pri]);
      return { list: S.list, chip: (document.querySelector('#lists button.on') || {}).textContent || '', first: L[0] && [L[0].pri, n[0]], sorted, mine: needList('d1').some(v => (S.lib[v.id] || []).includes('d1')),
        hs: document.documentElement.scrollWidth - innerWidth }; });
    r.list === 'NEED' && /الناقص الأول/.test(r.chip) ? pass('record', '«الناقص الأول» is the default list') : fail('record', 'default list: ' + JSON.stringify(r));
    r.first && r.first[0] === 'P1' && r.first[1] === 0 && r.sorted ? pass('record', 'unfilmed P1 words first, then fewer people first, by priority') : fail('record', 'order: ' + JSON.stringify(r));
    !r.mine && r.hs <= 0 ? pass('record', "a signer's own library words are left out, no sideways scroll") : fail('record', JSON.stringify(r));
    // #76: library clips listed in signs/retake.json (hands hardly show, no template) do not count: FRIDAY (only d2's clip) is
    // «nobody filmed» again, also for d2, and the word line says to film it again
    const rt = await page.evaluate(() => { const rj = S.retake && S.retake.has('FRIDAY'), L = needList('d2'), i = L.findIndex(v => v.id === 'FRIDAY');
      S.list = 'NEED'; setPos(listOf('NEED').findIndex(v => v.id === 'FRIDAY')); return { rj, n: libN('FRIDAY'), inD2: i >= 0, unfilmedBefore: L.slice(0, i).every(v => libN(v.id) === 0) }; });
    rt.rj && rt.n === 0 && rt.inD2 && rt.unfilmedBefore ? pass('record', 'retake.json: FRIDAY counts as not filmed again (also for d2)') : fail('record', 'retake: ' + JSON.stringify(rt));
    // a measure-only signer (#43) gets «📏 كلمات المكتبة» by default: the library words the app can recognise (both / sign2voice), by priority (#67, #71)
    const m = await page.evaluate(() => { S.consent.t1 = { signer: 't1', name: 'test', purpose: 'measure', uses: { app: false, training: true }, date: Date.now() };
      pickSigner('t1'); S.userList = false; S.list = 'NEED'; drawSetup(); const L = listOf(S.list), chipsT = [...document.querySelectorAll('#lists button')].map(b => b.textContent);
      const can = S.vocab.filter(v => libN(v.id) >= 1 && (v.dir === 'both' || v.dir === 'sign2voice')).length, v2s = S.vocab.filter(v => libN(v.id) >= 1 && v.dir === 'voice2sign').length;
      return { list: S.list, n: L.length, lib: can, v2s, noV2s: L.every(v => v.dir !== 'voice2sign'), allInLib: L.every(v => libN(v.id) >= 1), firstPri: L[0] && L[0].pri,
        chip: chipsT[0] || '', hasNeed: chipsT.some(t => /الناقص الأول/.test(t)), note: document.getElementById('lNote').textContent }; });
    m.list === 'LIBM' && m.n === m.lib && m.v2s > 0 && m.noV2s && m.allInLib && m.firstPri === 'P1' && /كلمات المكتبة/.test(m.chip) && m.hasNeed && /موجودة/.test(m.note)
      ? pass('record', `measure-only signer: ${m.n} library words by default (${m.v2s} voice2sign left out), «الناقص الأول» still there`) : fail('record', 'measure list: ' + JSON.stringify(m));
    if (page.errs.length) fail('record', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // «أدويتي» (#50): consent once, write a name, ask for it with box/strip; a box photo shows the read name to check and is
  // saved only on «احفظ»; a reply without «name» saves nothing (never «goal»); edit/delete; at most 10
  await sect('my medicines', async () => {
  for (const vp of PHONES) {
    const tag = `${vp.width}x${vp.height}`;
    const { ctx, page } = await newPage(browser, vp, base);
    let vision = { name: 'كونكور 5', clear: true, goal: 'عايز علبة كونكور' };
    await page.route(/wasl-vision/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(vision) }));
    await page.addInitScript(() => localStorage.setItem('wasl_welcome', 'true'));
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    await page.evaluate(() => { openPharm(); document.getElementById('startTask').click = () => {}; });
    const cards = () => page.evaluate(() => [...document.querySelectorAll('#pics button')].map(b => b.textContent));
    const pop = () => page.evaluate(() => { const p = document.getElementById('medsPop'); return p && !p.classList.contains('hidden') ? p.innerText.replace(/\s+/g, ' ') : ''; });
    let t = await cards();
    t.some(x => /دوائي/.test(x)) && !t.some(x => /عدّل أدويتي/.test(x)) ? pass(tag + ' meds', '«➕ دوائي» after the ready cards') : fail(tag + ' meds', 'cards: ' + t.join(' | '));
    await page.locator('#pics button', { hasText: 'دوائي' }).click(); await page.waitForTimeout(150);
    /هاتفك فقط/.test(await pop()) ? pass(tag + ' meds', 'consent before the first one') : fail(tag + ' meds', 'no consent: ' + await pop());
    await page.locator('#medsPop button', { hasText: /لا$/ }).click(); await page.waitForTimeout(100);
    const no = await page.evaluate(() => ({ ok: localStorage.getItem('wasl_meds_ok'), m: localStorage.getItem('wasl_meds') }));
    !(await pop()) && !no.ok && !no.m ? pass(tag + ' meds', '«لأ» closes and saves nothing') : fail(tag + ' meds', JSON.stringify(no));
    await page.locator('#pics button', { hasText: 'دوائي' }).click(); await page.locator('#medsPop button', { hasText: 'موافق' }).click();
    await page.locator('#medsPop button', { hasText: 'أكتب الاسم' }).click(); await page.fill('#mmIn', 'بانادول إكسترا');
    await page.locator('#medsPop button', { hasText: 'احفظ' }).click(); await page.waitForTimeout(150);
    t = await cards();
    t.some(x => /بانادول إكسترا/.test(x)) && t.some(x => /عدّل أدويتي/.test(x)) ? pass(tag + ' meds', 'written name saved as a card') : fail(tag + ' meds', 'after save: ' + t.join(' | '));
    await page.locator('#pics button.pmine').click(); await page.waitForTimeout(100);
    await page.locator('#pics button', { hasText: 'شريط' }).click();
    const g = await page.evaluate(() => document.getElementById('goal').value);
    g === 'عايز شريط بانادول إكسترا' ? pass(tag + ' meds', 'sentence: ' + g) : fail(tag + ' meds', 'sentence: ' + g);
    // photo of the box: the read name shows in the box to edit; nothing saved until «احفظ»
    const readPhoto = () => page.evaluate(() => new Promise(ok => { const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40);
      c.toBlob(b => { medRead(new File([b], 'box.png', { type: 'image/png' })); ok(); }); }));
    await page.evaluate(() => openPharm()); await readPhoto(); await page.waitForTimeout(800);
    const r1 = await page.evaluate(() => ({ v: (document.getElementById('mmIn') || {}).value, img: !!document.querySelector('#medsPop img'), n: medsGet().length }));
    r1.v === 'كونكور 5' && r1.img && r1.n === 1 ? pass(tag + ' meds', 'photo: read name shown to edit, not saved yet') : fail(tag + ' meds', 'photo: ' + JSON.stringify(r1));
    await page.locator('#medsPop button', { hasText: 'رجوع' }).click(); await page.waitForTimeout(100);
    vision = { goal: 'عايز علبة كونكور', clear: true }; await readPhoto(); await page.waitForTimeout(800);
    const r2 = await page.evaluate(() => ({ t: document.getElementById('medsPop').innerText, box: !!document.getElementById('mmIn'), n: medsGet().length }));
    /لم أستطع قراءة الاسم/.test(r2.t) && !r2.box && r2.n === 1 ? pass(tag + ' meds', 'reply without «name»: nothing saved, «goal» ignored') : fail(tag + ' meds', 'no name: ' + JSON.stringify(r2));
    // popup buttons 48px+, no sideways scroll
    const sz = await page.evaluate(() => ({ small: [...document.querySelectorAll('#medsPop button')].filter(b => b.offsetHeight && b.offsetHeight < 48).length, hs: document.documentElement.scrollWidth - innerWidth }));
    !sz.small && sz.hs <= 0 ? pass(tag + ' meds', 'popup buttons 48px+, no sideways scroll') : fail(tag + ' meds', JSON.stringify(sz));
    await page.evaluate(() => medsClose());
    // delete, then the limit of 10
    await page.evaluate(() => medEdit()); await page.locator('#medsPop [data-d="0"]').click(); await page.locator('#medsPop .mmb button', { hasText: 'امسح' }).click(); await page.waitForTimeout(100);
    const del = await page.evaluate(() => medsGet().length);
    del === 0 ? pass(tag + ' meds', 'delete after «تمسح…؟»') : fail(tag + ' meds', 'after delete: ' + del);
    await page.evaluate(() => { medsSet(Array.from({ length: 10 }, (_, i) => ({ id: 'x' + i, name: 'دوا ' + (i + 1), at: 1 }))); openPharm(); medAdd(); });
    t = await cards();
    !t.some(x => /دوائي/.test(x)) && /عندك 10 أدوية/.test(await pop()) ? pass(tag + ' meds', 'at 10: no «➕», delete one first') : fail(tag + ' meds', 'limit: ' + await pop());
    if (page.errs.length) fail(tag + ' meds', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // document cards: matched on the phone, big drawing with two 48px+ buttons, nothing sent
  await sect('document cards (375x667)', async () => {
  {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.goto(base + 'index.html'); await page.waitForTimeout(600); await pastWelcome(page);
    await face(page); await page.locator('#fChat').click(); await page.waitForTimeout(300); // «ترجمة»
    const r = await page.evaluate(() => { docAsk('هات البطاقة لو سمحت'); const b = document.getElementById('docPop');
      return { on: !b.classList.contains('hidden'), word: b.querySelector('.dw').textContent, btns: [...b.querySelectorAll('button')].map(x => x.getBoundingClientRect().height), hs: document.documentElement.scrollWidth - innerWidth }; });
    r.on && /البطاقة/.test(r.word) ? pass('docs', 'ID card shown') : fail('docs', 'no card for «هات البطاقة»');
    r.btns.every(h => h >= 48) ? pass('docs', 'buttons 48px+') : fail('docs', 'buttons under 48px: ' + r.btns.join(','));
    r.hs > 0 ? fail('docs', `scrolls sideways by ${r.hs}px`) : pass('docs', 'no sideways scroll');
    const none = await page.evaluate(() => ['الدوا ده بخمسين جنيه', 'كاش ولا فيزا؟', 'بطاقة شحن', 'عندك فيزا للسفر؟'].filter(t => WaslDocs.find(t)));
    none.length ? fail('docs', 'card where no paper is asked: ' + none.join(' | ')) : pass('docs', 'no card when no paper is asked (incl. «كاش ولا فيزا؟»)');
    const id2 = await page.evaluate(() => (WaslDocs.find('رقمك القومي لو سمحت') || {}).id);
    id2 === 'national' ? pass('docs', '«رقمك القومي» → ID card') : fail('docs', '«رقمك القومي» gave ' + id2);
    if (page.errs.length) fail('docs', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // English app: the stamp on the paper drawings, the meaning under the Arabic order-demo messages, and why receiving is refused in trial mode; Arabic stays as it was
  for (const ui of ['en', 'ar']) await sect('English meanings in the demo (' + ui + ')', async () => {
    const en = ui === 'en', w = 'three texts ' + ui, { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.addInitScript(u => { localStorage.setItem('wasl_ui', JSON.stringify(u)); localStorage.setItem('wasl_trial', '1'); }, ui);
    await page.goto(base + 'index.html'); await page.waitForTimeout(600); await pastWelcome(page);
    const why = await page.evaluate(() => rcvErrText({ why: 'code' }));
    (en ? /judges' private link/ : /الرابط الخاص بلجنة التحكيم/).test(why) ? pass(w, 'receiving refused: needs the private link') : fail(w, 'refusal: ' + why);
    const st = await page.evaluate(() => { docAsk('هات البطاقة لو سمحت'); return document.querySelector('#docPop svg').textContent.trim(); });
    st === (en ? 'SAMPLE' : 'نموذج') ? pass(w, 'stamp: ' + st) : fail(w, 'stamp: ' + st);
    await page.locator('#docPop .dok').click();
    await page.evaluate(() => { oSetup(); show('order'); document.getElementById('oDemo').click(); });
    await page.locator('#oOpenWa').click(); await page.locator('#oDecide:not(.hidden)').waitFor({ timeout: 9000 });
    const two = await page.locator('#oOpts button').allInnerTexts(); // the scripted pharmacy has an answer for these two only
    two.length === 2 ? pass(w, 'two answers: ' + two.map(x => x.trim()).join(' / ')) : fail(w, 'answers: ' + two.join(' / '));
    await page.locator('#oOpts button').first().click(); await page.locator('#oOpenWa').click(); await page.locator('#oSum:not(.hidden)').waitFor({ timeout: 9000 });
    const r = await page.evaluate(() => ({ msgs: document.querySelectorAll('#oLog .msg.w,#oLog .msg.h').length, en: [...document.querySelectorAll('#oLog .oen')].filter(x => x.textContent.length > 20 && !/[\u0600-\u06FF]/.test(x.textContent)).length, hs: document.documentElement.scrollWidth - innerWidth }));
    const yes = await page.evaluate(() => { const m = [...document.querySelectorAll('#oLog .msg.w')]; return { said: m[m.length - 1].textContent, end: document.getElementById('oSumT').textContent }; });
    /هاخد بيزوكور/.test(yes.said) && !/مش هاخده/.test(yes.said) && (en ? /on its way/ : /خرجت/).test(yes.end) ? pass(w, '«take the alternative» is sent as a yes, and the order goes out') : fail(w, 'took the alternative, but: ' + JSON.stringify(yes));
    (en ? r.msgs === 4 && r.en === 4 : r.msgs === 4 && r.en === 0) ? pass(w, `order demo: ${r.en} English line(s) under ${r.msgs} message(s)`) : fail(w, 'order demo: ' + JSON.stringify(r));
    await page.evaluate(() => { oSetup(); show('order'); document.getElementById('oDemo').click(); });
    await page.locator('#oOpenWa').click(); await page.locator('#oDecide:not(.hidden)').waitFor({ timeout: 9000 });
    await page.locator('#oOpts button').last().click(); await page.locator('#oOpenWa').click(); await page.locator('#oSum:not(.hidden)').waitFor({ timeout: 9000 });
    const no = await page.evaluate(() => { const m = [...document.querySelectorAll('#oLog .msg.w')]; return { said: m[m.length - 1].textContent, end: document.getElementById('oSumT').textContent }; });
    /مش هاخده/.test(no.said) && (en ? /cancelled/ : /أُلغي/).test(no.end) ? pass(w, '«no, thank you» is sent as a no, and the order is cancelled') : fail(w, 'said no, but: ' + JSON.stringify(no));
    r.hs > 0 ? fail(w, `scrolls sideways by ${r.hs}px`) : pass(w, 'no sideways scroll');
    if (page.errs.length) fail(w, 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  });

  // record.html (#74): a phone that gives a landscape 1920×1080 stream while standing upright → the take is saved upright (9:16)
  await sect('record: upright takes from a landscape camera', async () => {
  {
    const cam = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
    for (const vp of PHONES) {
      const ctx = await cam.newContext({ viewport: vp, locale: 'ar-EG', serviceWorkers: 'block', permissions: ['camera'] });
      const page = await ctx.newPage(); const errs = [];
      page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await page.addInitScript(() => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = () => g({ audio: false, video: { width: { exact: 1920 }, height: { exact: 1080 } } }); });
      await teamServer(page); await knownPhone(page);
      await page.goto(base + 'record.html#s=d3'); await page.waitForTimeout(1000);
      await page.evaluate(async () => { S.consent.d3 = { signer: 'd3', name: 'test', purpose: 'library', uses: { app: true, training: true }, date: Date.now() }; S.dur = 3; await openStudio(); });
      await page.waitForTimeout(1200);
      const a = await page.evaluate(() => ({ dims: S.dims, vw: $('live').videoWidth, vh: $('live').videoHeight, hs: document.documentElement.scrollWidth - innerWidth }));
      await page.evaluate(() => record()); await page.waitForTimeout(7800);
      const r = await page.evaluate(async () => { const t = S.takes[S.takes.length - 1]; if (!t) return null;
        const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(await getBlob(t.name));
        await new Promise(ok => { v.onloadedmetadata = ok; setTimeout(ok, 3000); }); return { w: t.w, h: t.h, o: t.orientation, src: t.src, vw: v.videoWidth, vh: v.videoHeight }; });
      const tag = `${vp.width}x${vp.height}`;
      a.dims && a.dims.crop && a.dims.w === 608 && a.dims.h === 1080 && a.vw === 608 && a.vh === 1080 && a.hs <= 0
        ? pass('record', `${tag}: 1920×1080 camera shown upright 608×1080, no sideways scroll`) : fail('record', `${tag} preview: ` + JSON.stringify(a));
      r && r.vw === 608 && r.vh === 1080 && r.w === 608 && r.h === 1080 && r.o === 'portrait' && r.src === '1920×1080'
        ? pass('record', `${tag}: the saved take is 608×1080, marked portrait, cut from 1920×1080`) : fail('record', `${tag} take: ` + JSON.stringify(r));
      // #70: the ZIP is named badalak-signs_…, and signs_build.py reads it
      const z = await page.evaluate(async () => { await keep(); await exportZips(false); const p = S.parts[0]; if (!p) return null;
        const b = new Uint8Array(await p.zip.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
        return { name: p.name, b64: btoa(s) }; });
      if (vp === PHONES[0]) {
        const { execFileSync } = require('child_process'), os = require('os');
        const D = fs.mkdtempSync(path.join(os.tmpdir(), 'wasl-zip-')); let listed = '';
        if (z) { fs.writeFileSync(path.join(D, z.name), Buffer.from(z.b64, 'base64'));
          try { listed = execFileSync('python3', [path.join(ROOT, 'server', 'signs_build.py'), '--in', path.join(D, z.name), '--list'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { listed = 'ERR ' + (e.stdout || '') + (e.stderr || ''); } }
        fs.rmSync(D, { recursive: true, force: true });
        z && /^badalak-signs_d3_\d{8}-\d{4}_1of1\.zip$/.test(z.name) && /Found 1 takes/.test(listed) && /__d3: 1\*\(ok\)/.test(listed)
          ? pass('record', `ZIP is ${z.name.replace(/_\d{8}-\d{4}_/, '_<stamp>_')}, and signs_build.py reads it`) : fail('record', 'ZIP: ' + (z && z.name) + ' | ' + listed.slice(-300));
      } else z && /^badalak-signs_/.test(z.name) ? pass('record', `${tag}: ZIP named badalak-signs_…`) : fail('record', `${tag} ZIP: ` + (z && z.name));
      if (errs.length) fail('record', 'console errors: ' + errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    await cam.close();
  }
  });

  // «استقبل مكالمات (تجريبي)»: number → incoming call → the call screen («مكالمة جاية») → summary → «تمام» wipes the text.
  // wasl-listen / wasl-inbox / wasl-call are mocked with the contracts in the PR; no sound, so each step is checked to vibrate.
  await sect('receive calls (trial)', async () => {
  for (const vp of PHONES) for (const mode of ['ask', 'auto']) {
    const tag = `${vp.width}x${vp.height} ${mode}`;
    const ctx = await browser.newContext({ viewport: vp, locale: 'ar-EG', serviceWorkers: 'block' });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    const sent = { listen: [], inbox: 0, call: [] }; let inboxN = 0, stage = 0;
    await page.route('**/*', r => {
      const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = o => r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-listen/.test(u)) { sent.listen.push(b); return J(b.op === 'on' ? { ok: true, number: '+15550100123', until: Date.now() + 30 * 60000 } : { ok: true }); }
      if (/wasl-inbox/.test(u)) { sent.inbox++; return J(++inboxN < 2 ? { cid: '' } : { cid: 'c123', state: 'ringing' }); }
      if (/wasl-call\b/.test(u) && !/start/.test(u)) { sent.call.push(b);
        const L = [{ r: 'callee', t: 'ألو، أنا من الصيدلية. الطلب جاهز.' }];
        if (b.op === 'reply') { stage++; return J({ state: 'active', lines: L.concat([{ r: 'wasl', t: b.text }]) }); }
        if (b.op === 'end' || (stage >= 2 && b.op === 'state')) return J({ state: 'ended', summary: 'الصيدلية قالت الطلب جاهز.', lines: [] });
        return J({ state: 'active', lines: L, pending: mode === 'ask' && !stage ? { q: 'تيجي تاخده النهارده؟', o: ['أيوه', 'لأ'] } : null }); }
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort();
    });
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); } catch (e) {} window.__vib = []; try { navigator.vibrate = p => { window.__vib.push(p); return true; }; } catch (e) {} });
    await page.goto(base + 'index.html'); await page.waitForTimeout(700);
    await page.evaluate(() => rcvOpen()); // the full receiving screen (consent, ringing); the number card on the home side opens it the first time
    await page.waitForTimeout(250);
    const cons = await page.evaluate(() => document.getElementById('rConsent').classList.contains('hidden') ? 0 : document.querySelectorAll('#rConsent .rxlist li').length);
    cons === 8 ? pass('receive', `${tag}: first time: 8 consent pictures (trial + US number first, «سيب التطبيق مفتوح» last)`) : fail('receive', `${tag} consent rows: ${cons}`);
    await page.click('#rAgree'); await page.click(mode === 'ask' ? '#rAsk' : '#rAuto'); await page.click('#rGo'); await page.waitForTimeout(600);
    const on = sent.listen.find(x => x.op === 'on');
    const num = await page.evaluate(() => { const e = document.getElementById('rNum'); return { t: e.textContent, ltr: e.tagName === 'BDI' && e.getAttribute('dir') === 'ltr', clock: document.getElementById('rClock').textContent,
      small: [...document.querySelectorAll('#rcv button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 48).length, hs: document.documentElement.scrollWidth - innerWidth }; });
    on && on.mode === mode && 'name' in on && 'sex' in on && on.lang && on.ui && on.k && num.t === '+15550100123' && num.ltr && /يعمل/.test(num.clock) && !/\d:\d\d/.test(num.clock)
      ? pass('receive', `${tag}: wasl-listen op:on → number in <bdi dir=ltr>, «شغّال» (no countdown)`) : fail('receive', `${tag} listen: ` + JSON.stringify({ on, num }));
    !num.small && num.hs <= 0 ? pass('receive', `${tag}: buttons 48px+, no sideways scroll`) : fail('receive', `${tag} layout: ` + JSON.stringify(num));
    await page.waitForTimeout(6800);
    const ring = await page.evaluate(() => ({ on: !document.getElementById('rRing').classList.contains('hidden'), vib: window.__vib.some(p => Array.isArray(p) && p.length >= 5) }));
    sent.inbox >= 2 && ring.on && ring.vib ? pass('receive', `${tag}: wasl-inbox every 3 s; a cid → ringing picture + vibration`) : fail('receive', `${tag} ring: ` + JSON.stringify({ inbox: sent.inbox, ring }));
    await page.click('#rSee'); await page.waitForTimeout(2200);
    const c = await page.evaluate(() => ({ title: document.getElementById('cTitle').textContent, auto: !document.getElementById('cAuto').classList.contains('hidden'),
      quick: document.getElementById('cQuick').classList.contains('hidden') ? 0 : document.querySelectorAll('#cQuick button').length, opts: [...document.querySelectorAll('#cOpts button')].map(b => b.textContent),
      bubbles: document.querySelectorAll('#cLog .msg').length, open: document.getElementById('cLogBox').open, end: document.getElementById('cEnd').getBoundingClientRect().height, hs: document.documentElement.scrollWidth - innerWidth }));
    /مكالمة واردة/.test(c.title) && c.bubbles >= 1 && !c.open && c.end >= 56 && c.hs <= 0
      ? pass('receive', `${tag}: «مكالمة جاية (تجريبي)»: live bubbles, big «إنهاء», no sideways scroll`) : fail('receive', `${tag} call: ` + JSON.stringify(c));
    if (mode === 'ask') {
      c.opts.some(o => /كتب بنفسي/.test(o)) && !c.quick ? pass('receive', `${tag}: question + options + «هكتب بنفسي»`) : fail('receive', `${tag} options: ` + JSON.stringify(c));
      await page.evaluate(() => [...document.querySelectorAll('#cOpts button')].find(b => /أيوه|نعم/.test(b.textContent)).click()); await page.waitForTimeout(9500);
      const q = await page.evaluate(() => [...document.querySelectorAll('#fxB button')].filter(b => b.offsetParent).length);
      q === 6 ? pass('receive', `${tag}: 6 ready answers after the question`) : fail('receive', `${tag} ready cards: ${q}`);
    } else {
      c.auto && !c.quick ? pass('receive', `${tag}: «المساعد بيرد لوحده» bar`) : fail('receive', `${tag} auto: ` + JSON.stringify(c));
      await page.click('#cTake'); await page.waitForTimeout(200);
      const t = await page.evaluate(() => ({ quick: !!document.getElementById('fxB').offsetParent && !!document.getElementById('cIn').offsetParent, auto: !document.getElementById('cAuto').classList.contains('hidden') }));
      t.quick && !t.auto ? pass('receive', `${tag}: «أنا أكمل» → ready cards + typing`) : fail('receive', `${tag} take over: ` + JSON.stringify(t));
    }
    await page.evaluate(() => [...document.querySelectorAll('#fxB button')].find(b => /انتظر لحظة/.test(b.textContent)).click()); await page.waitForTimeout(400);
    const rep = sent.call.filter(x => x.op === 'reply').pop();
    rep && rep.kind === 'typed' && rep.text === 'استنى لحظة من فضلك' && rep.cid === 'c123' ? pass('receive', `${tag}: card «استنى لحظة» → wasl-call reply kind:'typed'`) : fail('receive', `${tag} reply: ` + JSON.stringify(rep));
    if (mode === 'auto') { await page.evaluate(() => [...document.querySelectorAll('#fxB button')].find(b => /نعم/.test(b.textContent)).click()); }
    await page.waitForTimeout(3500);
    const sm = await page.evaluate(() => ({ sum: !document.getElementById('cSum').classList.contains('hidden'), txt: document.getElementById('cSumT').textContent, btn: document.getElementById('cHome').textContent }));
    sm.sum && /الطلب جاهز/.test(sm.txt) && /تمام/.test(sm.btn) ? pass('receive', `${tag}: summary + «تمام»`) : fail('receive', `${tag} summary: ` + JSON.stringify(sm));
    await page.click('#cHome'); await page.waitForTimeout(300);
    const back = await page.evaluate(() => ({ waiting: !document.getElementById('grpIn').classList.contains('hidden') && document.getElementById('rxSw').getAttribute('aria-checked') === 'true', log: document.getElementById('cLog').children.length, tasks: (JSON.parse(localStorage.getItem('wasl_tasks') || '[]') || []).length }));
    back.tasks === 0 ? pass('receive', `${tag}: nothing from the incoming call kept in «مهامي» (wasl_tasks)`) : fail('receive', `${tag} kept ${back.tasks} task(s) from an incoming call`);
    await page.click('#rxSw'); await page.waitForTimeout(300); // after a call the user is on the number card
    back.waiting && !back.log && sent.listen.some(x => x.op === 'off') ? pass('receive', `${tag}: «تمام» wipes the text, back to waiting; «إيقاف» → op:off`) : fail('receive', `${tag} after: ` + JSON.stringify({ back, ops: sent.listen.map(x => x.op) }));
    if (errs.length) fail('receive', 'page errors: ' + errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  for (const [st, why, re] of [[200, 'busy', /مستخدم الآن على هاتف آخر/], [409, 'busy', /مستخدم الآن على هاتف آخر/], [503, 'nonumber', /لا يوجد رقم متاح/], [429, 'rate', /مغلق/]]) {
    const ctx = await browser.newContext({ viewport: PHONES[0], locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage();
    await page.route('**/*', r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' };
      if (u.startsWith(base)) return r.continue();
      if (/wasl-listen/.test(u)) return r.fulfill({ status: st, headers: H, contentType: 'application/json', body: JSON.stringify({ error: 'blocked', why }) });
      if (/api\.nrg-egypt\.com/.test(u)) return r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(MOCK) });
      return r.abort(); });
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_rx2', 'true'); } catch (e) {} });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600); await page.evaluate(() => rcvOpen()); await page.waitForTimeout(200); await page.click('#rGo'); await page.waitForTimeout(500);
    const e = await page.evaluate(() => ({ err: document.getElementById('rErr').textContent, go: !document.getElementById('rGo').disabled, retry: !document.getElementById('rRetry').classList.contains('hidden') && document.getElementById('rRetry').getBoundingClientRect().height >= 48 }));
    re.test(e.err) && e.go && e.retry ? pass('receive', `blocked (HTTP ${st}, why:${why}): one sentence + «حاول تاني»`) : fail('receive', `blocked ${why}: ` + JSON.stringify(e));
    if (st !== 200) { await ctx.close(); continue; }
    await page.evaluate(() => callOpen()); await page.waitForTimeout(200);
    const us = await page.evaluate(() => [...document.querySelectorAll('#cSetup .cnote')].some(x => /رقم أمريكي/.test(x.textContent)));
    us ? pass('call', 'outgoing: the note about the US number') : fail('call', 'outgoing US number note missing');
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: PHONES[0], locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage();
    let pingSt = 200, inboxOff = false; const ops = [];
    await page.route('**/*', r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-listen/.test(u)) { ops.push(b.op); return b.op === 'ping' && pingSt !== 200 ? J({ ok: false }, pingSt) : J({ ok: true, number: '+15550100123', until: Date.now() + 30 * 60000 }); }
      if (/wasl-inbox/.test(u)) return J(inboxOff ? { cid: '', state: 'off' } : { cid: '', state: 'waiting' });
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_rx2', 'true'); } catch (e) {} });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600); await page.evaluate(() => rcvOpen()); await page.waitForTimeout(200);
    const tagNum = await page.evaluate(() => /تجريبي/.test(document.getElementById('rxCard').textContent) && /اسألني قبل الرد/.test(document.getElementById('rAsk').textContent) && document.getElementById('rAsk').classList.contains('on'));
    await page.click('#rGo'); await page.waitForTimeout(500);
    const tag2 = await page.evaluate(() => /تجريبي/.test(document.getElementById('rxCard').textContent));
    tagNum && tag2 ? pass('receive', '«اسألني قبل ما ترد» is the default; the number card says «رقم تجريبي»') : fail('receive', 'default/tag: ' + JSON.stringify({ tagNum, tag2 }));
    pingSt = 404; await page.evaluate(() => rcvPing()); await page.waitForTimeout(400);
    const p404 = await page.evaluate(() => ({ setup: !document.getElementById('rSetup').classList.contains('hidden'), err: document.getElementById('rErr').textContent, retry: !document.getElementById('rRetry').classList.contains('hidden') }));
    p404.setup && /انتهى/.test(p404.err) && p404.retry ? pass('receive', 'ping 404 (session over): «الاستقبال خلص.» + «حاول تاني»') : fail('receive', 'ping 404: ' + JSON.stringify(p404));
    pingSt = 200; await page.click('#rRetry'); await page.waitForTimeout(500); inboxOff = true; await page.waitForTimeout(3600);
    const off = await page.evaluate(() => ({ setup: !document.getElementById('rSetup').classList.contains('hidden'), err: document.getElementById('rErr').textContent }));
    off.setup && /انتهى/.test(off.err) && ops.filter(x => x === 'on').length === 2 ? pass('receive', '«حاول تاني» starts again; wasl-inbox state:off stops with «الاستقبال خلص.»') : fail('receive', 'inbox off: ' + JSON.stringify({ off, ops }));
    await ctx.close();
  }

  // leaving the app (answering on the same phone, another app, reload) stops receiving: the user is told once, with «ابدأ تاني»
  for (const vp of PHONES) {
    const tag = `${vp.width}x${vp.height}`;
    const ctx = await browser.newContext({ viewport: vp, locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage(); const errs = []; const ops = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.route('**/*', r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = o => r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-listen/.test(u)) { ops.push(b.op); return J({ ok: true, number: '+15550100123', until: Date.now() + 30 * 60000 }); }
      if (/wasl-inbox/.test(u)) return J({ cid: '', state: 'waiting' });
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_rx2', 'true'); } catch (e) {} });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600); await page.evaluate(() => rcvOpen()); await page.waitForTimeout(200);
    await page.click('#rGo'); await page.waitForTimeout(500);
    const keep = await page.evaluate(() => { const k = document.querySelector('#rOn .rxkeep'); return { t: k ? k.textContent : '', n: document.querySelectorAll('#rOn .rxkeep').length, hs: document.documentElement.scrollWidth - innerWidth }; });
    /اترك التطبيق مفتوحًا/.test(keep.t) && /يتوقف الاستقبال/.test(keep.t) && keep.n === 1 && keep.hs <= 0 ? pass('receive', `${tag}: waiting screen: «📱 سيب التطبيق مفتوح والشاشة صاحية.» once`) : fail('receive', `${tag} keep-open: ` + JSON.stringify(keep));
    await page.evaluate(() => dispatchEvent(new Event('pagehide'))); await page.waitForTimeout(300);
    const left = await page.evaluate(() => localStorage.getItem('wasl_rx_left'));
    await page.reload(); await page.waitForTimeout(700); await page.evaluate(() => rcvOpen()); await page.waitForTimeout(250);
    const n = await page.evaluate(() => { const b = document.getElementById('rAgain'); return { shown: !document.getElementById('rLeft').classList.contains('hidden'), setup: !document.getElementById('rSetup').classList.contains('hidden'), t: document.getElementById('rLeft').textContent, h: b.getBoundingClientRect().height, hs: document.documentElement.scrollWidth - innerWidth }; });
    ops.includes('off') && Number(left) > Date.now() - 60000 && n.shown && n.setup && /خرجت من التطبيق/.test(n.t) && n.h >= 48 && n.hs <= 0
      ? pass('receive', `${tag}: left the app (pagehide → op:off, then reload): «الاستقبال وقف لما خرجت من التطبيق.» + «↻ ابدأ تاني»`) : fail('receive', `${tag} left notice: ` + JSON.stringify({ ops, left, n }));
    await page.click('#rAgain'); await page.waitForTimeout(500);
    const again = await page.evaluate(() => ({ on: !document.getElementById('rOn').classList.contains('hidden'), note: !document.getElementById('rLeft').classList.contains('hidden'), flag: localStorage.getItem('wasl_rx_left') }));
    await page.click('#rStop'); await page.waitForTimeout(200); await page.click('#rBack'); await page.waitForTimeout(200); await page.evaluate(() => rcvOpen()); await page.waitForTimeout(200);
    const once = await page.evaluate(() => !document.getElementById('rLeft').classList.contains('hidden'));
    again.on && !again.note && !Number(again.flag) && !once && ops.filter(x => x === 'on').length === 2 ? pass('receive', `${tag}: «ابدأ تاني» starts again; the notice shows only once`) : fail('receive', `${tag} again: ` + JSON.stringify({ again, once, ops }));
    await page.click('#rBack'); await page.waitForTimeout(200);
    const stale = await page.evaluate(() => { localStorage.setItem('wasl_rx_left', JSON.stringify(Date.now() - 2 * 36e5)); rcvOpen(); return !document.getElementById('rLeft').classList.contains('hidden'); });
    !stale ? pass('receive', `${tag}: a stop from 2 hours ago shows no notice (only within an hour)`) : fail('receive', `${tag}: stale notice shown`);
    if (errs.length) fail('receive', 'page errors: ' + errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // «أقرب صيدلية»: a picture card in the pharmacy cards that opens a Google Maps search in a new tab; nothing about the user in the link
  await sect('nearest pharmacy', async () => {
  for (const vp of PHONES) {
    const ctx = await browser.newContext({ viewport: vp, locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage(); const errs = [], hits = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/net::|ERR_FAILED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await page.route('**/*', r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); hits.push(u);
      if (/api\.nrg-egypt\.com/.test(u)) return r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: JSON.stringify(MOCK) }); return r.abort(); });
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); } catch (e) {} window.__open = []; window.open = (...a) => { window.__open.push(a); return null; };
      const g = navigator.geolocation; if (g) g.getCurrentPosition = g.watchPosition = () => { window.__geo = 1; }; });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    await face(page); await page.click('#sitGrid button[data-i="0"]'); await page.waitForTimeout(1200); // the quota check that opening the cards sends must be over before counting calls
    const c = await page.evaluate(() => { const b = document.querySelector('#pics .pic.pmap'); if (!b) return null; const r = b.getBoundingClientRect();
      return { t: b.textContent.trim(), svg: !!b.querySelector('i svg'), w: r.width, h: r.height, top: r.top, bottom: r.bottom, vh: innerHeight, sw: document.documentElement.scrollWidth, cw: innerWidth }; });
    c && c.t === 'أقرب صيدلية' && c.svg && c.w >= 48 && c.h >= 48 && c.bottom <= c.vh && c.top > c.vh / 3 && c.sw <= c.cw
      ? pass('nearest pharmacy', `${vp.width}x${vp.height}: picture + word, ${Math.round(c.w)}x${Math.round(c.h)}, lower half on screen, no side scroll`) : fail('nearest pharmacy', `${vp.width}x${vp.height}: card ` + JSON.stringify(c));
    const n0 = hits.length; await page.click('#pics .pic.pmap'); await page.waitForTimeout(300);
    const o = await page.evaluate(() => ({ open: window.__open, geo: !!window.__geo, ls: Object.keys(localStorage).filter(k => /loc|geo|map/i.test(k)) }));
    const want = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('صيدلية قريبة مني');
    o.open.length === 1 && o.open[0][0] === want && o.open[0][1] === '_blank' && /noopener/.test(o.open[0][2] || '') && !o.geo && !o.ls.length && hits.length === n0
      ? pass('nearest pharmacy', `${vp.width}x${vp.height}: opens Google Maps «صيدلية قريبة مني» in a new tab (noopener); no location, no server call, nothing saved`) : fail('nearest pharmacy', 'open: ' + JSON.stringify({ o, extra: hits.slice(n0) }));
    // no internet: one sentence and a back button, no map
    await ctx.setOffline(true); await page.click('#pics .pic.pmap'); await page.waitForTimeout(300);
    const off = await page.evaluate(() => { const p = document.getElementById('medsPop'); const b = p && p.querySelector('.mmno'); return { shown: !!p && !p.classList.contains('hidden'), t: p ? p.querySelector('.mmn').textContent : '', back: b ? b.getBoundingClientRect().height : 0, opens: window.__open.length }; });
    await page.click('#medsPop .mmno'); await page.waitForTimeout(200);
    const closed = await page.evaluate(() => document.getElementById('medsPop').classList.contains('hidden'));
    off.shown && /لا يوجد إنترنت/.test(off.t) && off.back >= 48 && off.opens === 1 && closed ? pass('nearest pharmacy', `${vp.width}x${vp.height}: offline → «${off.t}» + «رجوع»`) : fail('nearest pharmacy', 'offline: ' + JSON.stringify({ off, closed }));
    await ctx.setOffline(false);
    if (errs.length) fail('nearest pharmacy', `${vp.width}x${vp.height}: console errors: ` + errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: PHONES[0], locale: 'en-US', serviceWorkers: 'block' }); const page = await ctx.newPage();
    await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_ui', '"en"'); } catch (e) {} window.__open = []; window.open = (...a) => { window.__open.push(a); return null; }; });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600); await face(page); await page.click('#sitGrid button[data-i="0"]'); await page.waitForTimeout(300);
    const t = await page.locator('#pics .pic.pmap').textContent(); await page.click('#pics .pic.pmap'); const u = await page.evaluate(() => window.__open[0] && window.__open[0][0]);
    t.trim() === 'Nearest pharmacy' && /query=pharmacy%20near%20me$/.test(u || '') ? pass('nearest pharmacy', 'English: «Nearest pharmacy» → «pharmacy near me»') : fail('nearest pharmacy', 'English: ' + JSON.stringify({ t, u }));
    await ctx.close();
  }
  });

  // «ابحث لي» for anything: opens from «إجراء مكالمة», sends the kind of place and the time, asks before a booking, and says nothing about medicines.
  await sect('hunt: a shop and a doctor', async () => {
    for (const k of ['shop', 'doctor']) {
      const ctx = await browser.newContext({ viewport: PHONES[1], locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage(); const errs = [];
      page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
      const S = { near: null, goals: [], judge: [] }, doc = k === 'doctor', what = doc ? 'كشف عند طبيب عظام' : 'حليب خالٍ من اللاكتوز، لتر';
      await page.route('**/*', r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
        if (u.startsWith(base)) return r.continue();
        let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
        if (/wasl-near/.test(u)) { if (b.act === 'near') { S.near = b; return J({ ok: true, task: { type: doc ? 'visit' : 'thing', what, when: b.when }, places: [1, 2].map(i => ({ place: 'مكان ' + i, area: 'المقطم', phone: '+2022500000' + i, open: 'unknown' })) }); }
          S.judge.push(b); return J({ ok: true, st: 'alt', has: 'no', held: false, price: '', alt: doc ? 'الساعة 10 مساءً' : 'نصف لتر', summary: 'عرضوا غيره.' }); }
        if (/wasl-call-start/.test(u)) { S.goals.push(b.goal); (S.to = S.to || []).push(b.to); return J({ cid: 'g' + S.goals.length, mode: 'live', state: 'ringing' }); }
        if (/wasl-call\b/.test(u)) return J({ state: b.cid === 'g1' ? 'noanswer' : 'ended', mode: 'live', lines: b.cid === 'g1' ? [] : [{ r: 'callee', t: 'عندنا غيره.' }] });
        if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
        return r.abort(); });
      await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_call5', 'true'); localStorage.setItem('wasl_consent_hunt3', 'true'); } catch (e) {} });
      await page.goto(base + 'index.html?hunt'); await page.waitForTimeout(600);
      await page.evaluate(() => callOpen()); await page.click('#cFind'); await page.click(`#hKinds button:nth-child(${doc ? 3 : 2})`);
      await page.fill('#hWhat', what); if (doc) await page.fill('#hWhen', 'اليوم الساعة 8 مساءً'); await page.click('#hFind'); await page.waitForSelector('#hPlaces .hplace');
      if (!doc) { await page.fill('#hFirst', '01000000001'); } await page.click('#hGo');
      await page.waitForSelector('#hSum:not(.hidden)', { timeout: 50000 }).catch(() => {});
      const v = await page.evaluate(() => ({ h: hSumH.textContent, t: hSumT.innerText, st: [...document.querySelectorAll('#hPlaces .hst')].map(x => x.textContent), whenOff: hWhenF.classList.contains('hidden') }));
      S.near.place === (doc ? 'طبيب أو عيادة' : 'سوبر ماركت') && S.near.when === (doc ? 'اليوم الساعة 8 مساءً' : '') && v.whenOff !== doc && S.judge.length === (doc ? 1 : 2) && S.judge[0].kind === (doc ? 'visit' : 'thing') ? pass('hunt', k + ': kind of place and time are sent') : fail('hunt', k + ' sent: ' + JSON.stringify({ S, v }));
      if (!doc) S.to[0] === '+201000000001' && S.to[1] === '+20225000001' ? pass('hunt', 'shop: a number the user typed is called first') : fail('hunt', 'first number: ' + JSON.stringify(S.to));
      S.goals.length === (doc ? 2 : 3) && S.goals.every(g => g.length <= 300 && !/صيدلي|دواء/.test(g) && (!doc || /للسؤال فقط: لا تحجز/.test(g))) && /لم يتم الرد/.test(v.st[0]) && !/صيدلي|دواء/.test(v.h + v.t) && (doc ? /10 مساءً/ : /نصف لتر/).test(v.t) ? pass('hunt', k + ': no answer goes to the next place, the other offer is named, nothing booked') : fail('hunt', k + ' round: ' + JSON.stringify({ S, v }));
      if (doc) { await page.click('.hbook'); const c = await page.evaluate(() => ({ on: call.classList.contains('on') && !cSetup.classList.contains('hidden'), n: cNum.value, g: cGoal.value })); c.on && c.n === '+20225000002' && /أريد حجز/.test(c.g) && /10 مساءً/.test(c.g) && S.goals.length === 2 ? pass('hunt', 'doctor: «احجز هذا الموعد» fills the call and waits for the user to press call') : fail('hunt', 'book: ' + JSON.stringify(c)); }
      if (errs.length) fail('hunt', 'console errors: ' + errs.join(' | ').slice(0, 300));
      await ctx.close(); }
    // without ?hunt nobody sees it
    const ctx = await browser.newContext({ viewport: PHONES[1], locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage(); await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); } catch (e) {} }); await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    (await page.evaluate(() => { callOpen(); return cFind.offsetParent === null; })) ? pass('hunt', 'an ordinary visitor does not see it') : fail('hunt', 'visible without ?hunt'); await ctx.close();
  });

  // «ابحث لي»: another strength is not «found» and the round goes on; a question nobody answers is closed after 20 seconds without
  // agreeing to anything; when the real calls of the day run out the round stops, and no made-up answer is shown as a pharmacy's answer.
  await sect('hunt: goes on alone', async () => {
    const ctx = await browser.newContext({ viewport: PHONES[1], locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
    const S = { goals: [], judges: 0, replies: [], ended: 0 };
    await page.route('**/*', r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-near/.test(u)) { if (b.act === 'near') return J({ ok: true, task: { what: 'كونكور 5' }, places: [1, 2, 3].map(i => ({ place: 'صيدلية ' + i, area: 'المقطم', phone: '+2022500000' + i, open: 'unknown' })) });
        S.judges++; return J({ ok: true, st: 'alt', has: 'no', held: false, price: '', alt: 'كونكور 10 بسعر 110 جنيه', summary: 'عندهم كونكور 10 فقط.' }); }
      if (/wasl-call-start/.test(u)) { S.goals.push(b.goal); return J({ cid: 'a' + S.goals.length, mode: S.goals.length < 3 ? 'live' : 'sim', state: 'ringing' }); }
      if (/wasl-call\b/.test(u)) { const L = [{ r: 'callee', t: 'عندي كونكور 10 بس، أحجزه؟' }];
        if (b.op === 'reply') S.replies.push(b.text); if (b.op === 'end' && b.cid === 'a3') S.ended++;
        return J(b.cid === 'a2' && !S.replies.length ? { state: 'asking', mode: 'live', lines: L, pending: { q: 'عندهم كونكور 10. أحجزه؟', o: ['نعم', 'لا'] } } : { state: 'ended', mode: 'live', lines: L }); }
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_call5', 'true'); localStorage.setItem('wasl_consent_hunt3', 'true'); } catch (e) {} });
    await page.goto(base + 'index.html?hunt'); await page.waitForTimeout(600);
    await page.evaluate(() => huntOpen()); await page.fill('#hWhat', 'كونكور 5'); await page.click('#hFind'); await page.waitForSelector('#hPlaces .hplace'); await page.click('#hGo');
    await page.waitForSelector('#hSum:not(.hidden)', { timeout: 65000 }).catch(() => {});
    const v = await page.evaluate(() => ({ h: hSumH.textContent, t: hSumT.innerText, st: [...document.querySelectorAll('#hPlaces .hst')].map(x => x.textContent) }));
    /بديل/.test(v.st[0]) && /كونكور 10/.test(v.t) && !/وجدته/.test(v.h) ? pass('hunt', 'another strength: named, not «found», next place called') : fail('hunt', 'alt: ' + JSON.stringify(v));
    S.replies.length === 1 && !/شيل|باسم/.test(S.replies[0]) ? pass('hunt', 'a question with no answer: goodbye after 20 s, nothing agreed') : fail('hunt', 'auto reply: ' + JSON.stringify(S.replies));
    S.goals.length === 3 && S.judges === 2 && S.ended === 1 && /⏭/.test(v.st[2]) && /الحقيقية/.test(v.t) ? pass('hunt', 'real calls used up: stops, the simulator is not shown as a pharmacy') : fail('hunt', 'cap: ' + JSON.stringify({ S, v }));
    S.goals.every(g => g.length <= 300 && /صيدلية/.test(g) && !/حجز|موعد|ميعاد/.test(g)) ? pass('hunt', 'call goal fits the server (300) and names the pharmacy') : fail('hunt', 'goal: ' + S.goals[0]);
    if (errs.length) fail('hunt', 'console errors: ' + errs.join(' | ').slice(0, 300));
    await ctx.close();
  });

  // the round on the new call screen: line busy, a line cut before the answer, then the user stops the third call. Each place says its own reason,
  // «المكان 2 من 3» on the call screen, one summary on top at the end, the whole call per place, one entry in «مهامي».
  await sect('hunt: busy, cut, stopped', async () => {
    for (const [lang, phone] of [['ar', PHONES[0]], ['en', PHONES[1]]]) {
    const ctx = await browser.newContext({ viewport: phone, locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
    const S = { n: 0, polls: {}, judges: 0 };
    await page.route('**/*', r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-near/.test(u)) { if (b.act === 'near') return J({ ok: true, task: { what: 'Concor 5' }, places: [1, 2, 3].map(i => ({ place: 'Pharmacy ' + i, area: 'Cairo', phone: '+2022500000' + i, open: 'unknown' })) });
        S.judges++; return J({ ok: true, st: 'unknown', has: 'unknown', summary: '' }); }
      if (/wasl-call-start/.test(u)) { S.n++; return J({ cid: 'b' + S.n, mode: 'live', state: 'ringing' }); }
      if (/wasl-call\b/.test(u)) { const n = S.polls[b.cid] = (S.polls[b.cid] || 0) + 1;
        if (b.op === 'end') return J({ state: 'canceled', lines: [] });
        if (b.cid === 'b1') return J({ state: n > 1 ? 'busy' : 'ringing', mode: 'live', lines: [] });
        if (b.cid === 'b2') return n > 2 ? J({ error: 'gone' }, 404) : J({ state: 'active', mode: 'live', lines: [{ r: 'wasl', t: 'Concor 5?' }, { r: 'callee', t: 'One second' }] });
        return J({ state: 'ringing', mode: 'live', lines: [] }); }
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(l => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_call5', 'true'); localStorage.setItem('wasl_consent_hunt3', 'true'); if (l === 'en') localStorage.setItem('wasl_ui', '"en"'); } catch (e) {} }, lang);
    await page.goto(base + 'index.html?hunt'); await page.waitForTimeout(600);
    await page.evaluate(() => huntOpen()); await page.fill('#hWhat', 'Concor 5'); await page.click('#hFind'); await page.waitForSelector('#hPlaces .hplace'); await page.click('#hGo');
    await page.waitForSelector('#call.miss', { timeout: 15000 }).catch(() => {});
    const busy = await page.evaluate(() => cRS.textContent.trim() + ' | ' + cHuntT.textContent + ' | ' + cRN.textContent);
    await page.waitForFunction(() => HU && HU.i === 2 && document.getElementById('call').dataset.now === 'ring', null, { timeout: 40000 }).catch(() => {});
    const pos = await page.evaluate(() => cHuntT.textContent); await page.click('#cHuntStop').catch(() => {});
    await page.waitForSelector('#hSum:not(.hidden)', { timeout: 20000 }).catch(() => {});
    const v = await page.evaluate(() => ({ h: hSumH.textContent, t: hSumT.innerText, st: [...document.querySelectorAll('#hPlaces .hst')].map(x => x.textContent), full: document.querySelectorAll('#hPlaces .hfull').length, top: hSum.offsetTop < hPlaces.offsetTop, tasks: JSON.parse(localStorage.getItem('wasl_tasks') || '[]').length, hs: document.documentElement.scrollWidth - innerWidth, ar: /[\u0600-\u06ff]/.test(document.getElementById('hunt').innerText + document.getElementById('call').innerText) }));
    const W = lang === 'en' ? [/Line busy/, /disconnected/, /Cancelled/, /You stopped/, /Place 3 of 3/] : [/الخط مشغول/, /انقطع الاتصال/, /أُلغيت/, /أوقفت البحث/, /المكان 3 من 3/];
    W[0].test(busy) && /Pharmacy 1/.test(busy) && W[0].test(v.st[0]) && W[1].test(v.st[1]) && W[2].test(v.st[2]) && W[3].test(v.h) && W[4].test(pos) && S.judges === 1
      ? pass('hunt', lang + ': busy, cut and stopped each say their own reason, with the place count') : fail('hunt', lang + ' states: ' + JSON.stringify({ busy, pos, v, S }));
    v.top && v.full === 1 && v.tasks === 1 && v.hs <= 0 && !(lang === 'en' && v.ar) ? pass('hunt', lang + ': one summary on top, the whole call per place, one entry in the tasks') : fail('hunt', lang + ' end: ' + JSON.stringify(v));
    if (errs.length) fail('hunt', 'console errors: ' + errs.join(' | ').slice(0, 300));
    await ctx.close();
    }
  });

  // «دوّر على دواء» with a fake server: 3 places; the 2nd has it, so the 3rd is never called. Then a monthly call limit on the
  // 2nd call stops the whole run with its reason. Padding on the screen, 48px+ buttons, no sideways scroll.
  await sect('find a medicine (hunt), fake server', async () => {
  for (const run of ['found', 'limit']) {
    const ctx = await browser.newContext({ viewport: PHONES[0], locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
    const S = { starts: [], judges: 0, polls: {} };
    const L = [{ r: 'wasl', t: 'أهلاً، أنا مساعد آلي. عندكم بانادول إكسترا؟' }, { r: 'callee', t: 'لحظة أشوف لحضرتك.' }];
    await page.route('**/*', r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-near/.test(u)) { if (b.act === 'near') return J({ ok: true, task: { kind: 'find', what: 'بانادول إكسترا' }, places: [
          { place: 'صيدلية الأولى', area: 'المقطم', phone: '+20225000001', open: 'yes' }, { place: 'صيدلية التانية', area: 'المقطم', phone: '+20225000002', open: 'unknown' },
          { place: 'صيدلية التالتة', area: 'المقطم', phone: '+20225000003', open: 'unknown' }] });
        S.judges++; return J(S.judges === 1 ? { ok: true, has: 'no', held: false, price: '', summary: 'مش عندهم.' } : { ok: true, has: 'yes', held: true, price: '45 جنيه', summary: 'عندهم وحجزوه.' }); }
      if (/wasl-call-start/.test(u)) { S.starts.push(b.to); if (run === 'limit' && S.starts.length === 2) return J({ ok: false, why: 'calls' }, 403);
        return J({ cid: 'h' + S.starts.length, mode: 'sim' }); }
      if (/wasl-call\b/.test(u)) { S.polls[b.cid] = (S.polls[b.cid] || 0) + 1; return J(S.polls[b.cid] > 1 ? { state: 'ended', lines: L, summary: 'سألنا عن الدواء.' } : { state: 'live', lines: L }); }
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_call5', 'true'); localStorage.setItem('wasl_consent_hunt3', 'true'); } catch (e) {} window.confirm = () => true; });
    // testers only: ?hunt turns the card on (and keeps it on), so it is card 4 of the pharmacy cards
    await page.goto(base + 'index.html?hunt'); await page.waitForTimeout(600);
    const card = await page.evaluate(() => { const c = PICS.find(x => x.ph); show('talk'); drawPics(c); return [...document.querySelectorAll('#pics button')].map(x => x.textContent); });
    if (run === 'found') card.length === 15 && /ابحث عن دواء/.test(card[3]) ? pass('hunt', '?hunt shows «دوّر على دواء» as pharmacy card 4') : fail('hunt', 'tester card: ' + card.join(' | '));
    await page.locator('#pics button', { hasText: 'ابحث عن دواء' }).click(); await page.waitForTimeout(300);
    const look = await page.evaluate(() => { const c = document.querySelector('#hunt .cbody'), cs = getComputedStyle(c), b = [...document.querySelectorAll('#hunt button')].filter(x => x.offsetParent);
      return { pad: parseFloat(cs.paddingLeft), hs: document.documentElement.scrollWidth - innerWidth, small: b.filter(x => x.offsetHeight < 48).length }; });
    await page.fill('#hWhat', 'بانادول إكسترا'); await page.fill('#hArea', 'المقطم'); await page.click('#hFind'); await page.waitForTimeout(800);
    const n = await page.evaluate(() => document.querySelectorAll('#hPlaces .hplace').length);
    await page.click('#hGo'); await page.waitForSelector('#hSum:not(.hidden)', { timeout: 40000 }).catch(() => {}); await page.waitForTimeout(300);
    const v = await page.evaluate(() => ({ sum: document.getElementById('hSumH').textContent, txt: document.getElementById('hSumT').textContent, st: [...document.querySelectorAll('#hPlaces .hst')].map(x => x.textContent), on: document.getElementById('hunt').classList.contains('on') }));
    if (run === 'found') {
      look.pad >= 12 && !look.hs && !look.small ? pass('hunt', 'screen has padding, 48px+ buttons, no sideways scroll') : fail('hunt', 'layout: ' + JSON.stringify(look));
      n === 3 && S.starts.length === 2 && !S.starts.includes('+20225000003') && /وجدته عند صيدلية التانية/.test(v.sum) && /✅/.test(v.st[1]) && /⏭/.test(v.st[2])
        ? pass('hunt', 'found at the 2nd place, stopped without calling the 3rd') : fail('hunt', 'found run: ' + JSON.stringify({ n, starts: S.starts, v }));
    } else {
      S.starts.length === 2 && /مكالماتك المجانية/.test(v.txt) && /⏭/.test(v.st[2])
        ? pass('hunt', 'a monthly call limit stops the whole run with its reason') : fail('hunt', 'limit run: ' + JSON.stringify({ starts: S.starts, v }));
    }
    if (errs.length) fail('hunt', 'console errors: ' + errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // ending a call: «إنهاء» waits for the server's final state (12 s at most); the caller hanging up closes the screen by itself
  await sect('call end', async () => {
  {
    const ctx = await browser.newContext({ viewport: PHONES[0], locale: 'ar-EG', serviceWorkers: 'block' }); const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    const S = { endAt: 0, never: false, inbox: 'c1', ops: [] };
    await page.route('**/*', r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = o => r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-listen/.test(u)) return J({ ok: true, number: '+15550100123', until: Date.now() + 30 * 60000 });
      if (/wasl-inbox/.test(u)) return J(S.inbox ? { cid: S.inbox, state: 'active' } : { cid: '', state: 'waiting' });
      if (/wasl-call\b/.test(u) && !/start/.test(u)) { S.ops.push(b.op);
        const L = [{ r: 'callee', t: 'ألو، أنا من الصيدلية.' }, { r: 'wasl', t: 'أهلاً، أنا مساعد آلي.' }];
        if (b.op === 'end') { if (!S.never) S.endAt = Date.now() + 2500; return J({ state: 'ending', lines: L }); }
        if ((S.endAt && Date.now() > S.endAt) || (b.cid === 'c1' && !S.inbox)) return J({ state: 'ended', lines: [] });
        return J({ state: 'active', lines: L }); }
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(() => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent_rx2', 'true'); } catch (e) {} window.confirm = () => true; });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    const view = () => page.evaluate(() => ({ st: document.getElementById('cState').textContent, sum: !document.getElementById('cSum').classList.contains('hidden'), title: document.getElementById('cSumH').textContent,
      endOff: document.getElementById('cEnd').disabled, foot: !document.getElementById('cFoot').classList.contains('hidden') }));
    // A: «إنهاء» → «بنقفل المكالمة...», stays open until the server's final state
    await page.evaluate(() => callIncoming('c7', 'ask')); await page.waitForTimeout(900);
    await page.click('#cEnd'); await page.waitForTimeout(400);
    const a1 = await view();
    await page.waitForTimeout(4000);
    const a2 = await view();
    S.ops.includes('end') && /نغلق المكالمة/.test(a1.st) && !a1.sum && a1.endOff && a2.sum && /انتهت المكالمة/.test(a2.title) && !a2.foot
      ? pass('call end', '«إنهاء» → op:end, «بنقفل المكالمة...», closes only on the final state with «المكالمة خلصت»') : fail('call end', 'end flow: ' + JSON.stringify({ a1, a2, ops: S.ops }));
    // B: no final state within 12 s → closes here with «المكالمة اتقفلت»
    await page.click('#cHome'); await page.waitForTimeout(200); S.endAt = 0; S.never = true;
    await page.evaluate(() => callIncoming('c8', 'ask')); await page.waitForTimeout(800); await page.click('#cEnd');
    await page.waitForTimeout(6000); const b1 = await view();
    await page.waitForTimeout(7000); const b2 = await view();
    !b1.sum && /نغلق/.test(b1.st) && b2.sum && /أُغلقت المكالمة/.test(b2.title) && !/اتقطع/.test(await page.evaluate(() => document.getElementById('cSumT').textContent))
      ? pass('call end', 'no final state in 12 s → closes here with «المكالمة اتقفلت»') : fail('call end', 'timeout: ' + JSON.stringify({ b1, b2 }));
    // C: an incoming call the caller ends: wasl-inbox gives an empty cid → the call screen closes by itself
    await page.click('#cHome'); await page.waitForTimeout(200); S.never = false; S.inbox = 'c1';
    await page.evaluate(() => rcvOpen()); await page.waitForTimeout(200); await page.click('#rGo'); await page.waitForTimeout(3600);
    const rang = await page.evaluate(() => !document.getElementById('rRing').classList.contains('hidden'));
    await page.click('#rSee'); await page.waitForTimeout(1200); S.inbox = '';
    await page.waitForTimeout(3800); const c1 = await view();
    rang && c1.sum && /انتهت المكالمة/.test(c1.title) && !c1.foot ? pass('call end', 'caller hangs up: wasl-inbox empty cid → «المكالمة خلصت» by itself') : fail('call end', 'inbox end: ' + JSON.stringify({ rang, c1 }));
    // D: the caller hangs up while it is still ringing → back to waiting, «المكالمة خلصت.»
    await page.click('#cHome'); await page.waitForTimeout(300); S.inbox = 'c2'; await page.waitForTimeout(3500);
    const d0 = await page.evaluate(() => !document.getElementById('rRing').classList.contains('hidden')); S.inbox = ''; await page.waitForTimeout(3500);
    const d1 = await page.evaluate(() => ({ on: !document.getElementById('rOn').classList.contains('hidden'), st: document.getElementById('rState').textContent }));
    d0 && d1.on && /انتهت المكالمة/.test(d1.st) ? pass('call end', 'caller hangs up while ringing → back to waiting with «المكالمة خلصت.»') : fail('call end', 'ring end: ' + JSON.stringify({ d0, d1 }));
    await page.click('#rStop');
    if (errs.length) fail('call end', 'page errors: ' + errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  // the bar on top says the state of the call; every ending has its own words, and the count starts only after the other side answered
  await sect('call: state bar', async () => {
  const L = [{ r: 'wasl', t: 'أهلاً، عندكم الدواء؟' }, { r: 'callee', t: 'موجود يا فندم.' }];
  const RING = { state: 'ringing', lines: [] }, ON = { state: 'active', lines: L };
  const RUNS = [ // [name, server states in order (the last one repeats), mode, expected bar, expected words, count on the bar]
    ['ringing', [RING], 'live', 'ring', /^جارٍ الاتصال\.\.\.010 0123 4567$/, /^$/, { btn: ['cEnd'], big: '010 0123 4567' }], ['live', [RING, ON], 'live', 'live', /^010 0123 4567مكالمة جارية$/, /^00:\d\d$/, { btn: ['cEnd', 'cOld', 'cIn'] }],
    ['ended', [RING, ON, { state: 'ended', lines: L, duration: 84 }], 'live', 'over', /^انتهت المكالمة.*01:24/, /^$/, { btn: ['cHome'], open: true, sum: /هذه المكالمة كاملة/ }],
    ['ended with a summary', [RING, ON, { state: 'ended', lines: L, summary: 'الدواء موجود.', duration: 84 }], 'live', 'over', /^انتهت المكالمة/, /^$/, { btn: ['cHome'], open: false, sum: /الدواء موجود/ }],
    ['disconnected', [RING, ON, { state: 'failed', lines: L, duration: 41 }], 'live', 'lost', /^انقطع الاتصال.*00:41/, /^$/, { btn: ['cAgain', 'cHome'], open: true, sum: /هذا كل ما قيل قبل انقطاع الاتصال/ }],
    ['no answer', [RING, { state: 'noanswer', lines: [] }], 'live', 'lost', /^لم يتم الرد/, /^$/, { btn: ['cAgain', 'cHome'], big: '010 0123 4567' }], ['busy', [{ state: 'busy', lines: [] }], 'live', 'lost', /^الخط مشغول/, /^$/, { btn: ['cAgain', 'cHome'], big: '010 0123 4567' }],
    ['failed', [{ state: 'failed', lines: [] }], 'live', 'lost', /^لم تتم المكالمة/, /^$/, { btn: ['cAgain', 'cHome'], big: '010 0123 4567' }], ['over before an answer', [RING, { state: 'ended', lines: [] }], 'live', 'lost', /^انتهت قبل أي كلام/, /^$/, { btn: ['cAgain', 'cHome'], big: '010 0123 4567' }],
    ['simulator', [ON], 'sim', 'live', /^010 0123 4567مكالمة جارية$/, /^$/, {}]];
  await Promise.all(RUNS.flatMap(run => PHONES.map(async vp => {
    const [name, seq, mode, want, words, count, X] = run, tag = `${vp.width}x${vp.height} ${name}`, ctx = await browser.newContext({ viewport: vp, locale: 'ar-EG', serviceWorkers: 'block' }), page = await ctx.newPage(), errs = []; let i = 0;
    page.on('pageerror', e => errs.push(e.message));
    await page.route('**/*', r => { const u = r.request().url(), J = o => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      if (/wasl-call(-start)?\b/.test(u)) return J({ cid: 'c5', mode, ...seq[Math.min(i++, seq.length - 1)] });
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(() => { try { ['wasl_welcome', 'wasl_consent_call5'].forEach(k => localStorage.setItem(k, 'true')); } catch (e) {} window.confirm = () => true; });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    await page.evaluate(() => { callOpen(); document.getElementById('cNum').value = '01001234567'; document.getElementById('cGoal').value = 'عايز الدواء ده'; }); await page.click('#cGo'); await page.waitForTimeout(8000);
    const v = await page.evaluate(() => { const c = document.getElementById('call'), n = document.getElementById('cNow'); return { now: c.dataset.now, sim: c.classList.contains('sim'), badge: !document.getElementById('cBadge').classList.contains('hidden'), words: n.querySelector('.cw').textContent, count: n.querySelector('.ct').textContent, clip: getComputedStyle(n).position === 'absolute' ? 0 : n.querySelector('b').scrollWidth - n.querySelector('b').clientWidth, btn: ['cEnd', 'cAgain', 'cHome', 'cOld', 'cIn'].filter(id => document.getElementById(id).offsetHeight >= 48), big: document.getElementById('cRN').offsetHeight ? document.getElementById('cRN').textContent : '', open: document.getElementById('cLogBox').open, sum: document.getElementById('cSum').offsetHeight ? document.getElementById('cSumT').textContent : '', hs: document.documentElement.scrollWidth - innerWidth }; });
    v.now === want && words.test(v.words) && count.test(v.count) && v.sim === (mode === 'sim') && v.badge === (mode === 'sim') && v.clip <= 0 && v.hs <= 0 && !errs.length
      && (!X.btn || v.btn.join() === X.btn.join()) && v.big === (X.big || '') && (X.open == null || v.open === X.open) && (!X.sum || X.sum.test(v.sum))
      ? pass('call state', `${tag}: ${v.now} «${v.words}» ${v.count}`) : fail('call state', tag + ': ' + JSON.stringify({ v, errs }));
    // «اتصل مرة أخرى» calls the same number with the same request
    if (name === 'busy') { const q = page.waitForRequest(r => /wasl-call-start/.test(r.url()), { timeout: 6000 }).then(r => JSON.parse(r.postData())).catch(() => ({})); await page.click('#cAgain'); const b = await q;
      b.to === '+201001234567' && b.goal === 'عايز الدواء ده' ? pass('call state', `${tag}: «اتصل مرة أخرى» → same number, same request`) : fail('call state', tag + ' again: ' + JSON.stringify(b)); }
    await ctx.close();
  })));
  });

  // after a real call the phone asks once for one or two sentences; anything else (too short, slow, blocked, simulator) leaves the whole call on screen
  await sect('call: short summary', async () => {
  const L = [{ r: 'wasl', t: 'أهلاً، عندكم الدواء؟' }, { r: 'callee', t: 'موجود يا فندم وسعره 60 جنيه.' }], NOTE = 'الدواء موجود، وسعره 60 جنيهًا.', EN_NOTE = 'The medicine is available. It costs 60 pounds.';
  const RUNS = [['summary', { ok: true, summary: NOTE }, 1], ['english', { ok: true, summary: EN_NOTE }, 1], ['blocked', { ok: false, why: 'rate' }, 1], ['not there', null, 1], ['slow', 'slow', 1], ['too short', { ok: true, summary: NOTE }, 0], ['simulator', { ok: true, summary: NOTE }, 0], ['incoming', { ok: true, summary: NOTE }, 1]];
  for (let g = 0; g < RUNS.length; g += 4) await Promise.all(RUNS.slice(g, g + 4).map(async ([name, ans, want]) => {
    const vp = PHONES[0], ctx = await browser.newContext({ viewport: vp, locale: 'ar-EG', serviceWorkers: 'block' }), page = await ctx.newPage(), errs = [], asked = []; let i = 0, inbox = 'c5';
    page.on('pageerror', e => errs.push(e.message));
    const lines = name === 'too short' ? [L[0], { r: 'callee', t: 'ألو' }] : L, mode = name === 'simulator' ? 'sim' : 'live';
    await page.route('**/*', async r => { const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' }, J = o => r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      if (/wasl-call-summary/.test(u)) { asked.push(JSON.parse(r.request().postData())); if (ans === null) return r.fulfill({ status: 404, headers: H, body: '{}' }); if (ans === 'slow') return new Promise(() => {}); await new Promise(x => setTimeout(x, 1500)); return J(ans).catch(() => {}); }
      if (/wasl-listen/.test(u)) return J({ ok: true, number: '+15550100123', until: Date.now() + 30 * 60000 });
      if (/wasl-inbox/.test(u)) return J({ cid: inbox, state: 'active' });
      if (/wasl-call(-start)?\b/.test(u)) return J({ cid: 'c5', mode, ...(i++ < 2 ? { state: 'active', lines } : { state: 'ended', lines, duration: 84 }) });
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(en => { try { ['wasl_welcome', 'wasl_consent_call5', 'wasl_consent_rx2'].forEach(k => localStorage.setItem(k, 'true')); if (en) { localStorage.setItem('wasl_ui', '"en"'); localStorage.setItem('wasl_lang', '"en-US"'); } } catch (e) {} window.confirm = () => true; }, name === 'english');
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    if (name === 'incoming') { await page.evaluate(() => rcvOpen()); await page.waitForTimeout(200); await page.click('#rGo'); await page.waitForTimeout(3600); await page.click('#rSee'); }
    else { await page.evaluate(() => { callOpen(); document.getElementById('cNum').value = '01001234567'; document.getElementById('cGoal').value = 'عايز الدواء ده'; }); await page.click('#cGo'); }
    await page.waitForSelector('#cSumT:not(:empty)', { state: 'visible', timeout: 15000 });
    const view = () => page.evaluate(() => ({ big: (document.querySelector('#cSumT .cbig') || {}).textContent || '', wait: !!document.querySelector('#cSumT .csw'), txt: document.getElementById('cSumT').textContent, open: document.getElementById('cLogBox').open, log: document.querySelectorAll('#cLog .msg').length, err: document.getElementById('toast') && document.getElementById('toast').offsetHeight ? document.getElementById('toast').textContent : '', tasks: JSON.parse(localStorage.getItem('wasl_tasks') || '[]').map(t => t.summary) }));
    const a = await view(); await page.waitForTimeout(name === 'slow' ? 10000 : 2600); const z = await view(), ok = ans && ans.ok && want, note = ok ? ans.summary : '';
    asked.length === want && a.wait === !!(want && ans !== null) && a.open && a.log === 2 && !z.wait && z.big === note && z.open === !ok && z.log === 2 && !errs.length && !/خطأ|error/i.test(z.txt + z.err)
      && (!want || (asked[0].lines.length === 2 && asked[0].ui === (name === 'english' ? 'en' : 'ar') && asked[0].k && (name === 'incoming' ? !asked[0].goal : !!asked[0].goal)))
      && (name === 'incoming' ? !z.tasks.length && /لن نحفظ/.test(z.txt) : z.tasks.length === 1 && z.tasks[0].startsWith(note) && (!ok || /على هاتفك|on your phone/.test(z.txt)))
      ? pass('call summary', `${name}: ${ok ? 'large on top, the whole call folded behind its button' : want ? 'no summary, the whole call stays, no error' : 'nothing is sent'}`) : fail('call summary', name + ': ' + JSON.stringify({ asked, a, z, errs }));
    await ctx.close();
  }));
  });

  // one press, one call (29 Dec 2026): two quick presses on «اتصل», «اتصل مرة أخرى» or the family button place one call; another number takes over; «already started» is said plainly
  await sect('call: a double press calls once', async () => {
    const vp = PHONES[0], ctx = await browser.newContext({ viewport: vp, locale: 'ar-EG', serviceWorkers: 'block' }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(e.message));
    const S = { starts: [], ends: [], twice: false };
    await page.route('**/*', async r => { const u = r.request().url(), J = (o, st) => r.fulfill({ status: st || 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-call-start/.test(u)) { S.starts.push(b.to); const n = S.starts.length; await new Promise(z => setTimeout(z, 900)); return S.twice ? J({ ok: false, why: 'twice' }, 429) : J({ cid: 'd' + n, mode: 'live', state: 'ringing' }); }
      if (/wasl-quota/.test(u)) { await new Promise(z => setTimeout(z, 700)); return J({ ok: true, left: 5, limit: 10 }); }
      if (/wasl-call\b/.test(u)) { if (b.op === 'end') S.ends.push(b.cid); return J({ state: 'noanswer', mode: 'live', lines: [] }); }
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(() => { try { ['wasl_welcome', 'wasl_consent_call5'].forEach(k => localStorage.setItem(k, 'true')); localStorage.setItem('wasl_jc', 'aaaaaaaaaaaaaaaa'); localStorage.setItem('wasl_profile', JSON.stringify({ name: 'سارة', c1name: 'أمي', c1phone: '01000000001' })); } catch (e) {} window.confirm = () => true; });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    const go = n => page.evaluate(n => { callOpen(); document.getElementById('cNum').value = n; document.getElementById('cGoal').value = 'عايز الدواء ده'; }, n);
    const ok = (c, t, x) => c ? pass('one press', t) : fail('one press', t + ': ' + JSON.stringify(x || S));
    await go('01001234567'); const lab = await page.evaluate(() => { const b = document.getElementById('cGo'); b.click(); const r = [b.disabled, b.textContent]; b.click(); b.onclick(); return r; });
    await page.waitForTimeout(3600); ok(S.starts.length === 1 && lab[0] && /يتصل|اتصال/.test(lab[1]), 'two quick presses on «اتصل» → one call, the button says so at once', { S, lab });
    await page.waitForFunction(() => CL && CL.over, null, { timeout: 8000 }).catch(() => {});
    S.starts = []; await page.evaluate(() => { callAgain(); callAgain(); document.getElementById('cGo').onclick(); }); await page.waitForTimeout(2600); ok(S.starts.length === 1, '«اتصل مرة أخرى» pressed twice → one call');
    await page.waitForFunction(() => CL && CL.over, null, { timeout: 8000 }).catch(() => {});
    S.starts = []; await page.evaluate(() => { sosOpenT(); famCall(0); famCall(0); }).catch(() => page.evaluate(() => { famCall(0); famCall(0); }));
    await page.waitForTimeout(500); const live = await page.evaluate(() => !document.getElementById('cLive').classList.contains('hidden')); await page.waitForTimeout(1800); ok(S.starts.length === 1 && live, 'the family button pressed twice → one call, the ringing screen stays', { S, live });
    await page.waitForFunction(() => CL && CL.over, null, { timeout: 8000 }).catch(() => {});
    S.starts = []; S.ends = []; await go('01001234567'); await page.evaluate(() => document.getElementById('cGo').click()); await page.waitForTimeout(1100); await page.evaluate(() => famCall(0)); await page.waitForTimeout(2600);
    const to = await page.evaluate(() => CL && CL.to); ok(S.starts.length === 2 && S.ends.length === 1 && to === '+201000000001', 'an emergency call to the family takes over a call still being placed, and that one is hung up', { S, to });
    await page.waitForFunction(() => CL && CL.over, null, { timeout: 8000 }).catch(() => {});
    S.twice = true; await go('01001234567'); await page.evaluate(() => document.getElementById('cGo').click()); await page.waitForTimeout(2600);
    const er = await page.evaluate(() => [document.getElementById('cErr').textContent, document.getElementById('cGo').disabled]); ok(/بدأت بالفعل/.test(er[0]) && !er[1], 'the server says it already started → said plainly, and the button is free again', er);
    await page.evaluate(() => famCall(0)); await page.waitForTimeout(2000); const ft = await page.evaluate(() => document.getElementById('sosFail').textContent); ok(/بدأت بالفعل/.test(ft) && !/لم تتم/.test(ft), 'same for the family call: never «nobody was called»', ft);
    if (errs.length) fail('one press', 'page errors: ' + errs.join(' | ').slice(0, 300));
    await ctx.close();
  });

  // the last words reach the server a few seconds after the line closes: state 'ended' + more:true → the screen waits, the new lines
  // appear, and the summary opens with the whole call; then op:end tells the server the phone has it (held:true), once.
  await sect('call: the last words after the line closes', async () => {
  await Promise.all([...PHONES.map(vp => ['outgoing', vp]), ['incoming', PHONES[0]], ['stuck', PHONES[0]], ['old server', PHONES[0]]].map(async ([run, vp]) => {
    const tag = `${vp.width}x${vp.height} ${run}`, ctx = await browser.newContext({ viewport: vp, locale: 'ar-EG', serviceWorkers: 'block' }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(e.message));
    const S = { ops: [], closed: false, polls: 0, inbox: 'c5', t0: 0 };
    const L = [{ r: 'wasl', t: 'أهلاً، عندكم الدواء؟' }, { r: 'callee', t: 'موجود إن شاء الله وسعره 100 جنيه.' }, { r: 'user', t: 'نعم اشتري منهم' }];
    const END = [{ r: 'wasl', t: 'صاحب الموبايل موافق على السعر. عندكم توصيل؟' }, { r: 'callee', t: 'تمام.' }, { r: 'wasl', t: 'العنوان 5 شارع النصر، الدور التاني.' }, { r: 'callee', t: 'شكراً، مع السلامة.' }];
    await page.route('**/*', r => { const u = r.request().url(), J = o => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.startsWith(base)) return r.continue();
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (/wasl-call-start/.test(u)) return J({ cid: 'c5', mode: 'live' });
      if (/wasl-listen/.test(u)) return J({ ok: true, number: '+15550100123', until: Date.now() + 30 * 60000 });
      if (/wasl-inbox/.test(u)) return J(S.inbox ? { cid: S.inbox, state: 'active' } : { cid: '', state: 'waiting' });
      if (/wasl-call\b/.test(u)) { S.ops.push(b.op);
        if (!S.closed) return J({ state: 'active', lines: L });
        if (run === 'old server') return J({ state: 'ended', lines: [] });
        if (run === 'incoming' && !S.polls++) return J({ state: 'active', lines: L }); // the server is still closing the call
        if (b.op === 'end') return J({ state: 'ended', lines: [], held: false, more: false });
        if (run === 'stuck') return J({ state: 'ended', lines: L, held: true, more: true });
        S.t0 = S.t0 || Date.now(); const n = Math.min(4, Math.floor((Date.now() - S.t0) / 1300));
        return J({ state: 'ended', lines: L.concat(END.slice(0, n)), held: true, more: n < 4 }); }
      if (/api\.nrg-egypt\.com/.test(u)) return J(MOCK);
      return r.abort(); });
    await page.addInitScript(() => { try { ['wasl_welcome', 'wasl_consent_call5', 'wasl_consent_rx2'].forEach(k => localStorage.setItem(k, 'true')); } catch (e) {} window.confirm = () => true; });
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    if (run === 'incoming') { await page.evaluate(() => rcvOpen()); await page.waitForTimeout(200); await page.click('#rGo'); await page.waitForTimeout(3600); await page.click('#rSee'); }
    else { await page.evaluate(() => { callOpen(); document.getElementById('cNum').value = '01001234567'; document.getElementById('cGoal').value = 'عايز الدواء ده'; }); await page.click('#cGo'); }
    await page.waitForTimeout(2200); S.closed = true; if (run === 'incoming') S.inbox = '';
    const view = () => page.evaluate(() => ({ st: document.getElementById('cState').textContent, sum: !document.getElementById('cSum').classList.contains('hidden'), title: document.getElementById('cSumH').textContent, sumT: document.getElementById('cSumT').textContent,
      open: document.getElementById('cLogBox').open, log: [...document.querySelectorAll('#cLog .msg')].map(x => x.textContent), foot: !document.getElementById('cFoot').classList.contains('hidden'), hs: document.documentElement.scrollWidth - innerWidth,
      task: JSON.parse(localStorage.getItem('wasl_tasks') || '[]').map(t => t.summary).join('\n') }));
    await page.waitForTimeout(run === 'incoming' ? 3300 : 2600); const a = await view();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/tail-${tag.replace(/ /g, '-')}.png` });
    await page.waitForTimeout(run === 'stuck' ? 20000 : run === 'old server' ? 500 : 7500); const m = await view();
    if (run === 'stuck') await page.waitForTimeout(6000);
    const z = run === 'stuck' ? await view() : m, ends = S.ops.filter(o => o === 'end').length;
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/done-${tag.replace(/ /g, '-')}.png` });
    if (run === 'old server') a.sum && a.log.length === 3 && !ends ? pass('last words', `${tag}: no «more» → closes at once with what is on screen, as before`) : fail('last words', tag + ': ' + JSON.stringify({ a, ops: S.ops }));
    else if (run === 'stuck') !m.sum && z.sum && z.log.length === 3 && ends === 1 ? pass('last words', `${tag}: the last words never come → closes after 25 s with what is on screen`) : fail('last words', tag + ': ' + JSON.stringify({ m, z, ops: S.ops }));
    else {
      !a.sum && /يجلب آخر الكلام/.test(a.st) && !a.foot && a.hs <= 0 ? pass('last words', `${tag}: line closed → «بيجيب آخر الكلام...», no summary yet, no buttons`) : fail('last words', tag + ' wait: ' + JSON.stringify(a));
      z.sum && /انتهت المكالمة/.test(z.title) && z.log.length === 7 && /مع السلامة/.test(z.log[6]) && /العنوان/.test(z.log[5]) && z.open && /هذه المكالمة كاملة/.test(z.sumT) && ends === 1 && z.hs <= 0 && (run === 'incoming' ? !z.task : /العنوان/.test(z.task) && /مع السلامة/.test(z.task))
        ? pass('last words', `${tag}: «نص المكالمة» has all 7 lines to «مع السلامة», then op:end once`) : fail('last words', tag + ' end: ' + JSON.stringify({ z, ops: S.ops }));
    }
    if (errs.length) fail('last words', tag + ' page errors: ' + errs.join(' | ').slice(0, 300));
    await ctx.close();
  }));
  });

  // the smart service (Claude on the server) is down, e.g. its key expired: say so plainly, not «النت ضعيف» / «الصورة مش واضحة»
  await sect('feedback page in English', async () => {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    let sent = null;
    await page.route('**/webhook/wasl-feedback', r => { sent = r.request().postDataJSON(); return r.fulfill({ json: { ok: true } }); });
    await page.goto(base + 'feedback.html?t=3&u=2&d=1#en');
    const left = await page.evaluate(() => { document.getElementById('lang').remove(); return [document.title, document.body.innerText, ...[...document.querySelectorAll('[placeholder]')].map(e => e.placeholder)].join('\n').split('\n').filter(l => /[\u0621-\u064A]/.test(l)); });
    left.length ? fail('feedback en', 'still Arabic: ' + left.join(' | ')) : pass('feedback en', 'no Arabic left');
    const dir = await page.evaluate(() => document.documentElement.dir + ' ' + document.documentElement.lang);
    dir === 'ltr en' ? pass('feedback en', 'left to right') : fail('feedback en', dir);
    await page.click('#go');
    /mobile number/.test(await page.innerText('#err')) ? pass('feedback en', 'error in English') : fail('feedback en', 'error text');
    await page.fill('#phone', '01012345678');
    await page.click('[data-k=help] button[data-v="4"]');
    await page.click('[data-k=done] button >> text=All of them');
    await page.click('[data-k=used] button >> text=General chat');
    await page.click('#go');
    await page.waitForSelector('#done:not(.hidden)');
    sent && sent.done === 'كلها' && sent.used[0] === 'ترجمة' && sent.help === 4 && sent.appTasks === 3 ? pass('feedback en', 'same values sent as the Arabic page') : fail('feedback en', JSON.stringify(sent));
    await page.goto(base + 'feedback.html');
    /رأيك في/.test(await page.innerText('h1')) && await page.evaluate(() => document.documentElement.dir) === 'rtl' ? pass('feedback', 'plain link opens in Arabic') : fail('feedback', 'plain link not Arabic');
    await page.click('#lang'); await page.waitForTimeout(150);
    /What do you think/.test(await page.innerText('h1')) ? pass('feedback', 'English button works') : fail('feedback', 'English button');
    await page.click('#lang'); await page.waitForTimeout(150);
    /رأيك في/.test(await page.innerText('h1')) ? pass('feedback', 'back to Arabic') : fail('feedback', 'back to Arabic');
    page.errs.length ? fail('feedback', page.errs.join(' | ')) : pass('feedback', 'no errors');
    await ctx.close();
  });

  await sect('feedback and sign-up: sign-up page', async () => {
    for (const en of [false, true]) {
      const tag = en ? 'sign-up en' : 'sign-up';
      const { ctx, page } = await newPage(browser, PHONES[0], base);
      let sent = null, n = 0;
      await page.route('**/webhook/wasl-join', r => { n++; sent = r.request().postDataJSON(); return r.fulfill({ json: { ok: true } }); });
      await page.goto(base + 'join.html' + (en ? '#en' : ''));
      const txt = await page.evaluate(() => { document.getElementById('lang').remove(); return document.title + '\n' + document.body.innerText + '\n' + [...document.querySelectorAll('option')].map(o => o.textContent).join('\n'); });
      if (en) { const left = txt.split('\n').filter(l => /[\u0621-\u064A]/.test(l)); left.length ? fail(tag, 'still Arabic: ' + left.join(' | ')) : pass(tag, 'no Arabic left'); }
      /\b100\b|شهر|month/i.test(txt) ? fail(tag, 'a number of testers or a trial length') : pass(tag, 'no number of testers, no trial length');
      /أحيانًا، |محمد شراء|Mohamed wants|sometimes, /.test(txt) || await page.locator('[data-k=sign] button').count() !== 3 || await page.locator('[data-k=q1],#source').count() ? fail(tag, 'an old question is left') : pass(tag, 'three sign-language choices, one short question');
      const go = async (re, what) => { await page.click('#go'); re.test(await page.innerText('#err')) ? pass(tag, 'asks for ' + what) : fail(tag, what + ': ' + await page.innerText('#err')); };
      await go(en ? /name/ : /اسمك/, 'the name'); await page.fill('#name', 'Test');
      await page.fill('#phone', '123'); await go(en ? /mobile number/ : /رقم الهاتف/, 'a right number'); await page.fill('#phone', '01012345678');
      await go(en ? /governorate/ : /المحافظة/, 'the governorate'); await page.selectOption('#gov', 'القاهرة');
      for (const [k, v] of [['hearing', 'أصم'], ['sign', 'لغتي الأولى'], ['device', 'أندرويد'], ['q2', 'na'], ['helper', 'أهلي'], ['need', 'كل يوم'], ['tripHard', '4'], ['net', 'دايماً'], ['wa', 'أيوه'], ['free', 'أيوه']]) await page.click(`[data-k=${k}] button[data-v="${v}"]`);
      const vq = () => page.isVisible('#voiceQ'), hear = v => page.click(`[data-k=hearing] button[data-v="${v}"]`);
      const deaf = await vq(); await hear('ضعيف سمع'); const hoh = await vq();
      await go(en ? /Your life now/ : /حياتك الآن/, 'the calls question when hard of hearing');
      await page.click('[data-k=voiceHard] button[data-v="5"]'); await hear('أصم'); const back = await vq(), left = await page.locator('[data-k=voiceHard] .on').count();
      !deaf && hoh && !back && !left ? pass(tag, 'calls question: hard of hearing only, and it follows the choice') : fail(tag, JSON.stringify([deaf, hoh, back, left]));
      await go(/18/, 'the age box'); await page.check('#adult'); await go(en ? /agree/ : /موافقتك/, 'consent');
      n ? fail(tag, 'sent before consent') : pass(tag, 'nothing sent before consent');
      await page.check('#consent'); await page.click('#go'); await page.waitForSelector('#done:not(.hidden)');
      const want = { k: 'wasl-nrg-2026', name: 'Test', phone: '01012345678', gov: 'القاهرة', hearing: 'أصم', sign: 'لغتي الأولى', device: 'أندرويد', q2: 'na', source: '', helper: ['أهلي'], need: 'كل يوم', tripHard: 4, voiceHard: '', net: 'دايماً', wa: 'أيوه', free: 'أيوه', adult: true, consent: true, lang: en ? 'en' : 'ar' };
      n === 1 && JSON.stringify(sent) === JSON.stringify(want) ? pass(tag, 'one sign-up sent, with the values the server knows') : fail(tag, JSON.stringify(sent));
      page.errs.length ? fail(tag, page.errs.join(' | ')) : pass(tag, 'no errors');
      await ctx.close();
    }
  });

  await sect('feedback, intro and sponsor pages', async () => {
    const AR_LINE = /[\u0621-\u064A]/;
    for (const en of [false, true]) {
      const tag = 'intro' + (en ? ' en' : '');
      const { ctx, page } = await newPage(browser, PHONES[0], base);
      await page.goto(base + 'site/' + (en ? '?lang=en' : ''));
      const txt = await page.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); const l = document.getElementById('lang'), href = l.getAttribute('href'); l.remove(); return { href, dir: document.documentElement.dir, w: document.documentElement.scrollWidth - innerWidth, t: document.title + '\n' + document.body.innerText + '\n' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join('\n') }; });
      if (en) { const left = txt.t.split('\n').filter(l => AR_LINE.test(l)); left.length ? fail(tag, 'still Arabic: ' + left.join(' | ')) : pass(tag, 'no Arabic left'); }
      txt.dir === (en ? 'ltr' : 'rtl') && txt.href === (en ? '?lang=ar' : '?lang=en') && txt.w <= 0 ? pass(tag, 'direction, language button, no sideways scroll') : fail(tag, JSON.stringify([txt.dir, txt.href, txt.w]));
      /\b100\b|شهر|\bmonth|فيسبوك|Facebook/i.test(txt.t) ? fail(tag, 'an old line is left') : pass(tag, 'no number of testers, no trial length');
      page.errs.length ? fail(tag, page.errs.join(' | ')) : pass(tag, 'no errors');
      await ctx.close();
      const st = 'sponsor' + (en ? ' en' : ''), s = await newPage(browser, PHONES[0], base);
      const days = [1, 2, 3].map(i => ({ day: '2026-12-0' + i, sessions: i === 2 ? null : 6, done: i === 2 ? null : 5, small: i === 2 }));
      let who = 'demo'; const sent = [];
      await s.page.route('**/webhook/wasl-sponsor-stats', r => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true, sponsor: { id: who, name: 'Shop X' }, period: { from: '2026-12-01', to: '2026-12-31' }, updated: '2026-12-23T10:00:00+02:00', totals: { sessions: 12, staff_joined: 11, asked: 10, done: 9, not_done: 1 }, places: [{ id: 'a', name: 'Real Shop', sessions: 12, staff_joined: 11, asked: 10, done: 9 }, { id: 'b', name: 'Real Shop 2', small: true }], by_day: days } }); });
      const url = base + 'sponsor.html' + (en ? '?lang=en' : '') + '#s=demo.' + 'a'.repeat(24);
      await s.page.goto(url); await s.page.waitForSelector('#vData:not(.hidden)');
      const read = () => s.page.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); return { t: document.title + '\n' + document.body.innerText, href: document.getElementById('lang').getAttribute('href'), demo: !document.getElementById('demo').classList.contains('hidden'), badge: !document.getElementById('badgeW').classList.contains('hidden'), w: document.documentElement.scrollWidth - innerWidth }; });
      let v = await read();
      v.demo && !v.badge && !/Real Shop|Shop X/.test(v.t) ? pass(st, 'example: made-up numbers never sit beside a real name') : fail(st, 'example: ' + JSON.stringify([v.demo, v.badge]));
      if (en) { const left = v.t.split('\n').filter(l => AR_LINE.test(l) && l.trim() !== 'العربية'); left.length ? fail(st, 'still Arabic: ' + left.join(' | ')) : pass(st, 'no Arabic left'); }
      v.href.endsWith('#s=demo.' + 'a'.repeat(24)) && v.w <= 0 && sent[0].key === 'a'.repeat(24) ? pass(st, 'the private link survives the language button') : fail(st, v.href + ' ' + v.w);
      who = 'x'; await s.page.click('.seg button[data-p=last]'); await s.page.waitForFunction(() => /Real Shop/.test(document.body.innerText)); v = await read();
      !v.demo && v.badge ? pass(st, 'a real place shows its own name') : fail(st, 'real place');
      s.page.errs.length ? fail(st, s.page.errs.join(' | ')) : pass(st, 'no errors');
      await s.ctx.close();
    }
  });

  /* 26 Dec 2026: no empty sign box in a call, the question never opens in Arabic when the app is in English, a waiting card never moves,
     and the name picked from the phone's contacts shows on the call screen only */
  await sect('call without signs', async () => {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.goto(base + 'index.html'); await page.waitForTimeout(2200); await pastWelcome(page);
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(ok => setTimeout(ok, ms)), seen = id => { const e = $(id); return !!e && e.offsetParent !== null }, out = {};
      UI = 'en'; EN['بدالك يحتاج قرارك'] || (out.noEn = 1); store.set('wasl_signview', true); vsDraw(); out.ready = vsReady;
      callOpen(); const pj = postJSON; let gl = [];
      postJSON = async (u, b) => /wasl-sign/.test(u) ? { glosses: gl, missing: [] } : /call-en/.test(u) ? (await wait(500), { ok: true, en: b.items.map((x, i) => 'English ' + i) }) : {};
      CL = { cid: 'c1', mode: 'live', goal: 'x', to: '+201000000000', name: 'Pharmacy', lines: [], linesKey: '', over: false, pendKey: '', summary: '', typeFor: '', fails: 0, asked: 0, opened: false };
      $('cSetup').classList.add('hidden'); $('cLive').classList.remove('hidden'); $('cFoot').classList.remove('hidden'); callWho();
      const L = [{ r: 'callee', t: 'أيوه موجود' }]; gl = ['YES']; callDraw({ state: 'talking', lines: L }); await wait(700); out.box = seen('cSg'); out.lab = $('cHeardLab').textContent; out.bar = $('cNow').innerText;
      const pending = { q: 'تحب تطلبها؟', o: ['أيوه', 'لأ'] }; callDraw({ state: 'talking', lines: L, pending }); await wait(60);
      out.first = $('cDecide').innerText; await wait(900); out.then = $('cDecide').innerText;
      const y = () => Math.round($('cOpts').getBoundingClientRect().top), y0 = y(); gl = []; const L2 = L.concat({ r: 'callee', t: 'قولي الرقم' });
      callDraw({ state: 'talking', lines: L2, pending }); await wait(1200); out.move = Math.abs(y() - y0); out.now = $('cHeard').innerText;
      callDraw({ state: 'talking', lines: L2 }); await wait(300); out.none = [seen('cSg'), $('call').classList.contains('nosign'), seen('cNew')];
      gl = ['YES']; callDraw({ state: 'talking', lines: L2.concat({ r: 'callee', t: 'أيوه تمام' }) }); await wait(700); out.back = [seen('cSg'), $('call').classList.contains('nosign')];
      out.kept = JSON.stringify(localStorage).includes('Pharmacy'); postJSON = pj; CL = null; return out });
    const ar = t => /[\u0621-\u064A]/.test(t);
    r.box && !r.none[0] && r.none[1] && r.back[0] && !r.back[1] ? pass('call signs', 'no sign: the box goes and the words grow; it comes back with the next signed sentence') : fail('call signs', JSON.stringify(r));
    !ar(r.first) && /Badalak needs your decision/.test(r.first) && !ar(r.then) && /English/.test(r.then) ? pass('call signs', 'the question opens in English, never in Arabic first') : fail('call signs', JSON.stringify([r.first, r.then]));
    r.move <= 1 && /قولي الرقم/.test(r.now) && !r.none[2] ? pass('call signs', 'a waiting card stays in its place; the new words show on top') : fail('call signs', JSON.stringify([r.move, r.now, r.none]));
    /Pharmacy/.test(r.lab) && /Pharmacy/.test(r.bar) && !r.kept ? pass('call signs', 'the picked name shows and is not saved') : fail('call signs', JSON.stringify([r.lab, r.bar, r.kept]));
    if (page.errs.length) fail('call signs', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  });

  // 26 Dec 2026: «متوفرة» had been shown as «not available, no». A sign that could turn the meaning around never shows: the words stay alone.
  await sect('signs never say the opposite', async () => {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.goto(base + 'index.html'); await page.waitForTimeout(2200); await pastWelcome(page);
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(ok => setTimeout(ok, ms)), seen = id => { const e = $(id); return !!e && e.offsetParent !== null }, out = { bad: [] };
      await WaslSigns.load(); const S = (t, g) => WaslSigns.safe(t, g ? g.split(' ') : []);
      [['آه تمام، متوفرة. سعرها 100 جنيه.', 'YES OK NOT-AVAILABLE NO #100 POUND', 0], ['آه تمام، متوفرة. سعرها 100 جنيه.', 'YES OK #100 POUND', 1], ['مش متوفر', 'NOT-AVAILABLE', 1], ['مش متوفر', 'YES', 0],
        ['موجود', 'NOT-AVAILABLE', 0], ['متاح بكرة', 'TOMORROW', 1], ['مش متاح بكرة', 'TOMORROW', 0], ['ينفع', 'CAN_POSSIBLE', 1], ['ما ينفعش', 'CAN_POSSIBLE', 0], ['مش قبل الأكل', 'BEFORE-FOOD', 0], ['قبل الأكل', 'BEFORE-FOOD', 1],
        ['نص ساعة والتوصيل مجاني', 'HOUR_O-CLOCK MONEY', 0], ['ربع ساعة', 'HOUR_O-CLOCK', 0], ['الساعة 5', 'HOUR_O-CLOCK #5', 1], ['لا، موجود', 'NO', 0], ['مفيش مشكلة', 'NOT-AVAILABLE', 0], ['لسه ما خلصش', 'NOT-AVAILABLE', 0], ['It is available', 'NOT-AVAILABLE', 0], ["We don't have it", 'NOT-AVAILABLE', 1]]
        .forEach(([t, g, e]) => { if (S(t, g) !== !!e) out.bad.push(t + ' | ' + g) });
      store.set('wasl_signview', true); vsDraw(); callOpen(); const pj = postJSON; let gl = [], down = false;
      postJSON = async u => { if (/wasl-sign/.test(u)) { if (down) throw new Error('x'); return { glosses: gl, missing: [] } } return {} };
      CL = { cid: 'c1', mode: 'live', goal: 'x', to: '+201000000000', lines: [], linesKey: '', over: false, pendKey: '', summary: '', typeFor: '', fails: 0, asked: 0, opened: false };
      $('cSetup').classList.add('hidden'); $('cLive').classList.remove('hidden'); $('cFoot').classList.remove('hidden'); callWho();
      const say = async t => { CL.lines = []; callDraw({ state: 'talking', lines: [{ r: 'callee', t }] }); await wait(500); return [seen('cSg'), $('call').classList.contains('nosign'), $('cHeard').innerText.includes(t.slice(0, 8))] };
      gl = ['YES', 'NOT-AVAILABLE', 'NO']; out.opp = await say('أيوه متوفرة'); gl = ['YES']; out.good = await say('أيوه متوفرة النهارده');
      down = true; out.local = await say('مش تمام كده'); down = false; gl = ['NOT-AVAILABLE']; out.no = await say('للأسف مش موجود');
      out.det = [detVal('address', '12 Garden Street, Dokki،'), detVal('address', '12 شارع جاردن، الدقي'), detVal('name', 'Sara ')]; postJSON = pj; CL = null; return out });
    !r.bad.length ? pass('safe signs', 'the opposite never passes, the right signs do') : fail('safe signs', JSON.stringify(r.bad));
    const alone = x => !x[0] && x[1] && x[2], shown = x => x[0] && !x[1];
    alone(r.opp) && alone(r.local) && shown(r.good) && shown(r.no) ? pass('safe signs', 'an opposite sign: the box goes, the words stay (with the AI and without it); a right one shows') : fail('safe signs', JSON.stringify(r));
    r.det.join('|') === '12 Garden Street, Dokki|12 شارع جاردن، الدقي|Sara' ? pass('safe signs', 'a comma left at the end of the address is dropped') : fail('safe signs', JSON.stringify(r.det));
    if (page.errs.length) fail('safe signs', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  });

  // 26 Dec 2026: every screen opened at 360 px in both languages. The faults that were found stay fixed.
  await sect('pages full check', async () => {
    const at = async (ui, fn) => { const { ctx, page } = await newPage(browser, { width: 360, height: 800 }, base);
      await page.addInitScript(u => { try { localStorage.setItem('wasl_ui', JSON.stringify(u)) } catch (e) {} }, ui);
      await page.goto(base + 'index.html'); await page.waitForTimeout(1200); await pastWelcome(page); const r = await page.evaluate(fn); await page.waitForTimeout(1200);
      if (page.errs.length) fail('full check', ui + ' console errors: ' + page.errs.join(' | ').slice(0, 300)); await ctx.close(); return r };
    for (const ui of ['ar', 'en']) {
      const r = await at(ui, async () => { const wait = ms => new Promise(ok => setTimeout(ok, ms)), out = {};
        typeGoal(''); document.querySelector('#talk .typebox').open = false; $('startTask').click(); await wait(200);
        out.start = [$('goalNote').textContent.length > 5, document.querySelector('#talk .typebox').open, !document.querySelector('#talk').classList.contains('hidden') && T == null];
        $('goal').value = 'x'; $('goal').dispatchEvent(new Event('input')); out.clear = $('goalNote').textContent;
        openFreeScreen(); $('fInput').value = ''; $('fSay').click(); await wait(100); out.say = $('fSaid').textContent; out.box = Math.round($('fInput').getBoundingClientRect().width);
        payForm('topup'); out.nets = [...document.querySelectorAll('#payOpt .chip')].map(b => b.innerText.trim()).join('|'); document.getElementById('payBox').remove();
        $('sosBtn').click(); await wait(500); const c = $('sosNums').getBoundingClientRect(); out.nums = [...$('sosNums').children].every(a => { const q = a.getBoundingClientRect(); return q.left >= c.left - 1 && q.right <= c.right + 1 });
        out.sign = [sgWord('ATM'), typeof SG.meta];
        return out });
      r.start.every(Boolean) && r.clear === '' ? pass('full check', ui + ': «ابدأ» with nothing chosen opens the box and says what is missing') : fail('full check', ui + ' start: ' + JSON.stringify(r));
      /أولًا|first/.test(r.say) && r.box > 240 ? pass('full check', ui + ': «انطق» with nothing typed says so; the reply box is wide') : fail('full check', ui + ' say: ' + r.say + ' ' + r.box);
      r.nets === (ui === 'en' ? 'Vodafone|Orange|Etisalat|WE' : 'فودافون|أورانج|اتصالات|وي') ? pass('full check', ui + ': phone companies are ' + r.nets) : fail('full check', ui + ' nets: ' + r.nets);
      r.nums ? pass('full check', ui + ': emergency numbers stay inside their card') : fail('full check', ui + ': a number sticks out of its card');
    }
    // a quick button on the call screen never wipes what the user wrote; the call carries the user's own words
    for (const ui of ['ar', 'en']) {
      const q = await at(ui, async () => { const wait = ms => new Promise(ok => setTimeout(ok, ms)), pj = postJSON, sent = [], out = {};
        store.set('wasl_consent_call5', true); callOpen(); const g = $('cGoal'), b = [...$('cIdeas').children];
        b[1].click(); out.first = g.value; b[3].click(); out.swap = g.value; b[1].click(); out.back = g.value;
        const mine = UI === 'en' ? 'Ask if they have Panadol Extra' : 'اسأل عندهم بنادول إكسترا'; g.value = mine; out.kept = b.map(x => { x.click(); return g.value === mine }).every(Boolean);
        g.value = out.back + ' Panadol'; b[2].click(); out.more = g.value === out.back + ' Panadol'; g.value = '  '; b[0].click(); out.empty = g.value.trim().length > 5;
        g.value = mine; b[1].click(); $('cNum').value = '01001234567'; postJSON = async (u, d) => { if (u === CALL_START_URL) { sent.push(d.goal); throw new Error('stop') } return {} };
        await callStart(); postJSON = pj; out.sent = sent.join('|') === mine; return out });
      q.first && q.first === q.back && q.swap && q.swap !== q.first && q.empty ? pass('full check', ui + ': a quick button fills an empty box and replaces another ready sentence') : fail('full check', ui + ' quick buttons: ' + JSON.stringify(q));
      q.kept && q.more && q.sent ? pass('full check', ui + ': the quick buttons leave typed words alone, and the call is sent with them') : fail('full check', ui + ' typed words: ' + JSON.stringify(q));
    }
    const to = await at('ar', () => [svcTo('إسعاف'), svcTo('طوارئ الغاز'), svcTo('الدفاع المدني'), svcTo('Ambulance', true)].join('|') + '|' + tr('اتصل {s} {n}، وبدالك يقرأ الرسالة', { s: svcTo(tr('إسعاف')), n: '123' }));
    to === 'بالإسعاف|بطوارئ الغاز|بالدفاع المدني|Ambulance|اتصل بالإسعاف 123، وبدالك يقرأ الرسالة' ? pass('full check', '«اتصل بالإسعاف 123» reads right') : fail('full check', 'SOS wording: ' + to);
    const e = await at('ar', async () => { const wait = ms => new Promise(ok => setTimeout(ok, ms)), pj = postJSON; let bad = null; postJSON = async () => { await wait(400); throw new Error('net') };
      T = { goal: 'x', history: [], seq: 0, over: false, summary: '' }; const p = agent({ type: 'start' }).catch(x => { bad = String(x) }); await wait(60); T.over = true; T = null; await p; postJSON = pj; return bad });
    e === null ? pass('full check', 'a task ended while Badalak is thinking: no error') : fail('full check', 'end while thinking: ' + e);
  });

  await sect('call receipt and family call', async () => {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.goto(base + 'index.html'); await page.waitForTimeout(800); await pastWelcome(page);
    const r = await page.evaluate(async () => { const out = {}, q = (a, b) => ({ q: a, a: b });
      out.price = [rcPrice([q('العلبة بـ90 جنيه؟', 'أيوه'), q('الإجمالي 105 جنيه؟', 'أيوه، موافق')]), rcPrice([q('العلبة بـ90 جنيه؟', 'أيوه'), q('الإجمالي 105 جنيه؟', 'لأ')]), rcPrice([q('العلبة بـ90 جنيه والتوصيل 15 جنيه؟', 'أيوه')])];
      const C = { to: '+201000000009', name: '', goal: 'علبة بنادول', lines: [{ r: 'callee', t: 'موجود' }], dec: [{ q: 'هيكتب العنوان', det: ['العنوان'] }] };
      out.no = [rcMake({ ...C, incoming: true }, 'ended'), rcMake({ ...C, sos: { name: 'x' } }, 'ended'), rcMake({ ...C, lines: [] }, 'ended')];
      store.set('wasl_profile', { name: 'Sara', sex: 'f', address: '12 Garden Street', phone: '01000000000', c1name: 'أمي', c1phone: '01000000001', c2name: 'x', c2phone: '16000' });
      const jc = localStorage.getItem('wasl_jc'); localStorage.removeItem('wasl_jc'); famDraw(); out.free = $('sosFC').querySelectorAll('button').length;
      localStorage.setItem('wasl_jc', 'AAAAAAAAAAAAAAAA'); sosT = SOS_TYPES[0]; famDraw(); out.real = $('sosFC').querySelectorAll('button').length;
      const g = famGoal(famList()[0]); out.goal = g.length <= 300 && g.includes('12 Garden Street');
      const f = window.fetch; n = []; window.fetch = (...a) => { n.push(String(a[0] && a[0].url || a[0]).split('?')[0]); return f(...a) }; ambOpen(); out.first = document.querySelector('#ambDemo a').getAttribute('href'); out.bar = /ليس مكالمة/.test($('ambDemo').textContent);
      $('abDemo').click(); await new Promise(z => setTimeout(z, 2500)); out.bar2 = /ليس مكالمة/.test($('ambDemo').textContent); out.sent = n; out.call = !!CL; ambClose(); window.fetch = f;
      jc ? localStorage.setItem('wasl_jc', jc) : localStorage.removeItem('wasl_jc'); return out });
    r.price.join('|') === '105 جنيه||' ? pass('receipt', 'a price only when it is the last one asked and approved') : fail('receipt', JSON.stringify(r.price));
    r.no.every(x => x === null) ? pass('receipt', 'none for a received call, a family call or a silent line') : fail('receipt', JSON.stringify(r.no));
    r.free === 0 && r.real === 1 && r.goal ? pass('family call', 'only on a phone with real calls, never to a short number, message fits') : fail('family call', JSON.stringify(r));
    r.first === 'tel:123' && r.bar && r.bar2 && !r.sent.some(u => /wasl-call/.test(u)) && !r.call ? pass('ambulance demo', 'real ways first, always marked, sends nothing') : fail('ambulance demo', JSON.stringify(r));
    if (page.errs.length) fail('receipt', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  });

  await sect('smart service down', async () => {
  {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.unroute('**/*');
    await page.route('**/*', r => {
      const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' };
      if (u.startsWith(base)) return r.continue();
      if (/wasl-vision/.test(u)) return r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify({ goal: '', items: [], name: '', clear: false, error: 'vision' }) });
      if (/wasl-replies/.test(u)) return r.fulfill({ status: 503, headers: H, contentType: 'application/json', body: JSON.stringify({ ok: false, why: 'ai' }) });
      if (/api\.nrg-egypt\.com/.test(u)) return r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(MOCK) });
      return r.abort();
    });
    await page.goto(base + 'index.html'); await page.waitForTimeout(800); await pastWelcome(page);
    const k = await page.evaluate(() => [aiDown({ why: 'ai' }), aiDown({ status: 503 }), aiDown({ error: 'vision' }), aiDown({ error: 'empty' }), aiDown({ status: 429, why: 'daily' }), aiDown(null)]);
    k.join() === 'true,true,true,false,false,false' ? pass('ai down', 'why:ai, 5xx and error:vision count as «down»; empty, 429 and nothing do not') : fail('ai down', 'aiDown: ' + k.join());
    const r = await page.evaluate(async () => { await smartReplies('الدوا ده بخمسين جنيه'); const rep = $('fState').textContent;
      const c = document.createElement('canvas'); c.width = c.height = 64; const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg'));
      await medRead(new File([b], 'box.jpg', { type: 'image/jpeg' })); await new Promise(ok => setTimeout(ok, 300));
      const p = document.getElementById('medsPop'); return { rep, med: p ? p.textContent : '', meds: (store.get('wasl_meds', []) || []).length }; });
    /الردود الذكية متوقفة/.test(r.rep) ? pass('ai down', 'smart replies down: «الردود الذكية واقفة دلوقتي»') : fail('ai down', 'replies: ' + r.rep);
    /الخدمة الذكية متوقفة/.test(r.med) && !/مش واضحة/.test(r.med) && r.meds === 0 ? pass('ai down', 'medicine photo while down: «اكتب الاسم بإيدك», nothing saved') : fail('ai down', 'meds: ' + JSON.stringify(r));
    if (page.errs.length) fail('ai down', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  await sect('places map («أماكن بدالك»)', async () => {
  for (const lang of ['ar', 'en']) {
    const { ctx, page } = await newPage(browser, PHONES[0], base);
    await page.addInitScript(l => { try { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_ui', JSON.stringify(l)); } catch (e) {} }, lang);
    await page.goto(base + 'index.html'); await page.waitForTimeout(600);
    const pill = await page.evaluate(() => { const r = bplGo.getBoundingClientRect(); return { t: bplGo.textContent.trim(), h: r.height, ov: document.documentElement.scrollWidth - innerWidth }; });
    pill.t === (lang === 'en' ? 'Badalak places' : 'أماكن بدالك') && pill.h >= 48 && pill.ov <= 0 ? pass('places', lang + ': the button is on the home screen') : fail('places', lang + ' button: ' + JSON.stringify(pill));
    await page.click('#bplGo'); await page.waitForTimeout(500);
    const list = await page.evaluate(() => ({ on: document.querySelector('.screen.on').id, rows: document.querySelectorAll('.bplrow').length, off: !bplOff.classList.contains('hidden'), ar: /[\u0621-\u064A]/.test(bpl.innerText), small: [...document.querySelectorAll('#bpl button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 48).length }));
    list.on === 'bpl' && list.rows === 6 && list.off && !list.small && !(lang === 'en' && list.ar) ? pass('places', lang + ': six places, and without the map the list still works') : fail('places', lang + ' list: ' + JSON.stringify(list));
    // every place: name, address, «بدالك متاح هنا» and the route; a place that has not started (on:0) still says «قريبًا» and never reads as available
    const all = await page.evaluate(() => BPL.map(p => { bplPick(p.id); const t = document.getElementById('bplBox').innerText, u = new URL(document.getElementById('bplWay').href); return { id: p.id, ok: t.includes(tr(p.n)) && t.includes(tr(p.b)) && t.includes(tr(p.a)) && p.on === 1 && t.includes(tr('بدالك متاح هنا')) && !t.includes(tr('قريبًا')), way: u.host === 'www.google.com' && u.pathname === '/maps/dir/' && !!u.searchParams.get('destination') && (p.g ? u.searchParams.get('destination_place_id') === p.g : u.searchParams.get('destination') === p.ll.join(',')), ar: /[\u0621-\u064A]/.test(t), hs: document.documentElement.scrollWidth - innerWidth }; }));
    all.every(x => x.ok && x.way && x.hs <= 0 && !(lang === 'en' && x.ar)) ? pass('places', lang + ': each place shows its name, address, state and route') : fail('places', lang + ' place: ' + JSON.stringify(all.filter(x => !x.ok || !x.way || x.hs > 0 || (lang === 'en' && x.ar))));
    const soon = await page.evaluate(() => { const p = BPL[0], n0 = document.querySelectorAll('.bplst').length; p.on = 0; bplPick(p.id); const t = document.getElementById('bplBox').innerText; bplPick(null); const n1 = document.querySelectorAll('.bplst').length; p.on = 1; bplPick(p.id); return { n0, n1, t: t.includes(tr('قريبًا')) && t.includes(tr('بدالك لم يبدأ هنا بعد')) && !t.includes(tr('بدالك متاح هنا')) }; });
    soon.n0 === 0 && soon.n1 === 1 && soon.t ? pass('places', lang + ': no «soon» on the six, and a later branch can still say it') : fail('places', lang + ' soon: ' + JSON.stringify(soon));
    await page.click('#bplBack'); const back1 = await page.evaluate(() => document.querySelectorAll('.bplrow').length); await page.click('#bplBack');
    back1 === 6 && await page.evaluate(() => document.querySelector('.screen.on').id) === 'home' ? pass('places', lang + ': back goes to the list, then home') : fail('places', lang + ': back is wrong');
    if (page.errs.length) fail('places', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  /* health permission: a saved allergy is told to the other person only after «yes» on this phone; the fixed code decides, not the AI's answer */
  await sect('health', async () => {
  for (const viewport of PHONES) for (const answer of ['none', 'yes', 'no']) {
    const { ctx, page } = await newPage(browser, viewport, base);
    await page.addInitScript(() => { localStorage.setItem('wasl_welcome', 'true'); localStorage.setItem('wasl_consent2', 'true'); localStorage.setItem('wasl_profile', JSON.stringify({ name: 'سارة', sex: 'f', allergies: 'البنسلين' })); });
    await page.route('**/wasl-agent*', r => { const b = r.request().postDataJSON() || {}; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ action: 'speak', say: (b.event || {}).type === 'start' ? 'سارة عايزة دوا لو سمحت.' : 'سارة عندها حساسية من البنسلين، ممكن بديل؟', question: '', options: [], cards: [], summary: '', step: { n: 1, total: 3 } }) }); });
    await page.goto(base + 'index.html'); await page.waitForTimeout(500); await pastWelcome(page);
    await page.evaluate(() => { window.said = []; speak = async (t, d) => { said.push(t); setTimeout(() => d && d(), 20); }; micOk = async () => true; startListening = stopListening = haltListening = prefetchFillers = playFiller = () => {}; document.getElementById('goal').value = 'عايزة دوا من الصيدلية'; document.getElementById('startTask').click(); });
    await page.waitForTimeout(500); await page.evaluate(() => { heardBuf = 'موجود أوجمنتين'; flushHeard(); }); await page.waitForTimeout(1200);
    const q = await page.evaluate(() => ({ up: !document.getElementById('tDecide').classList.contains('hidden'), q: document.getElementById('tQ').textContent, foot: document.querySelector('.tfoot').getBoundingClientRect().top, b: [...document.querySelectorAll('#tOpts button')].map(x => x.getBoundingClientRect().bottom), hs: document.documentElement.scrollWidth - innerWidth }));
    if (answer !== 'none') await page.locator('#tOpts button').nth(answer === 'yes' ? 0 : 1).click(); else await page.evaluate(() => { heardBuf = 'يا فندم؟'; flushHeard(); });
    await page.waitForTimeout(500);
    const told = await page.evaluate(() => said.filter(x => /حساسي|بنسلين/.test(x)).length), w = `${viewport.width}x${viewport.height} ${answer}`;
    q.up && /هل أقول للصيدلي/.test(q.q) && q.b.length === 2 && q.b.every(b => b <= q.foot) && q.hs <= 0 && told === (answer === 'yes' ? 1 : 0) ? pass('health', w + ': asked on the phone, told ' + told + ' time(s)') : fail('health', w + ': ' + JSON.stringify({ q, told }));
    if (page.errs.length) fail('health', 'console errors: ' + page.errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  });

  await browser.close(); srv.close();
  console.log(failures ? `\n${failures} problem(s) found.` : '\nAll good.');
  process.exit(failures ? 1 : 0);
})();
