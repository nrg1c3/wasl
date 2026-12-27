/* Drives the TEST build on an emulator: the real live page, a made-up speech service, and Badalak's server blocked,
   so nothing is spent and nothing is sent. Run by .github/workflows/android-trial.yml. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const PKG = 'com.nrg.badalak.trial.dev', ACT = PKG + '/com.nrg.badalak.MainActivity', HOST = 'badalak.nrg-egypt.com';
fs.mkdirSync('out', { recursive: true });
const adb = (...a) => { try { return execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7, timeout: 60000 }).trim(); } catch (e) { return 'ERR ' + (e.stdout || '') + (e.stderr || e.message); } };
const sh = c => adb('shell', c);
const zz = ms => new Promise(r => setTimeout(r, ms));
const PART = process.env.PART || 'ADBC';
let bad = 0; const log = [];
const check = (n, ok, x) => { if (!ok) bad++; const l = `${ok ? 'OK  ' : 'FAIL'} ${n}${x !== undefined ? '  [' + String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 300) + ']' : ''}`; log.push(l); console.log(l); };
const note = (n, x) => { const l = `     ${n}: ${typeof x === 'string' ? x : JSON.stringify(x)}`; log.push(l); console.log(l); };
const shot = n => { try { fs.writeFileSync(`out/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 })); } catch (e) { note('no picture', n); } };
const top = () => (sh('dumpsys activity activities').match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*/g) || []).join(' | ');
const until = async (f, ms = 15000, step = 400) => { const t = Date.now(); let v; while (Date.now() - t < ms) { try { v = await f(); if (v) return v; } catch (e) { } await zz(step); } return v; };

let ws, mid = 0, pend = {};
async function attach() { for (let i = 0; ; i++) { try { return await attach1(); } catch (e) { if (i > 2) throw e; note('attach again', e.message); await zz(4000); } } }
async function attach1() {
  if (ws) { try { ws.close(); } catch (e) { } }
  const target = await until(async () => {
    const pid = sh('pidof ' + PKG).split(' ')[0]; if (!/^\d+$/.test(pid)) return null;
    adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
    const l = await (await fetch('http://127.0.0.1:9333/json')).json();
    return l.find(x => x.type === 'page' && x.url.includes(HOST));
  }, 60000, 1000);
  if (!target) throw new Error('no page to attach to; top: ' + top());
  ws = new WebSocket(target.webSocketDebuggerUrl.replace(/ws:\/\/[^/]*/, 'ws://127.0.0.1:9333'));
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = e => { const d = JSON.parse(e.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  await cdp('Network.enable'); await cdp('Network.setBlockedURLs', { urls: ['*api.nrg-egypt.com*'] });
}
const cdp = (method, params = {}) => new Promise((ok, no) => { const id = ++mid; const t = setTimeout(() => { delete pend[id]; no(new Error('timeout ' + method)); }, 40000); pend[id] = d => { clearTimeout(t); ok(d.result || d); }; ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression, gesture = true) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: gesture }); if (r.exceptionDetails) return 'JSERR ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
const ready = () => until(() => js("document.readyState==='complete'&&typeof show==='function'&&!!document.querySelector('.screen.on')"), 40000);
const start = (...x) => adb('shell', 'am', 'start', '-W', '-n', ACT, ...x);
const home = async () => { start('-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER'); await zz(800); };
/* leave another app's screen and come back */
const backToApp = async () => { for (let i = 0; i < 4 && !top().includes(PKG); i++) { sh('input keyevent 4'); await zz(900); } if (!top().includes(PKG)) await home(); await zz(500); };
const goes = async (name, expr, re) => { js(expr).catch(() => { }); const t = await until(() => { const x = top(); return !x.includes(PKG + '/') && x; }, 10000); check(name, re.test(t || ''), t || top()); shot('to-' + name.replace(/[^a-z0-9]+/gi, '-')); await backToApp(); };

async function run() {
  sh('settings put global hide_error_dialogs 1'); // the emulator's own home app sometimes hangs and its message covers everything
  sh('settings put secure show_ime_with_hard_keyboard 1'); sh('settings put system screen_off_timeout 1800000'); sh('wm dismiss-keyguard');
  note('install', adb('install', '-r', fs.readdirSync('apk').map(f => 'apk/' + f)[0]).split('\n').pop());
  note('net', String(await until(() => /VALIDATED/.test(sh('dumpsys connectivity')), 60000, 2000)));
  note('page view', (sh('dumpsys webviewupdate').match(/Current WebView package[^\n]*/) || [''])[0]);
  note('start', start('-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER').replace(/\n/g, ' '));
  await zz(6000); shot('01-first-open');
  await attach(); check('live page opens', await ready(), await js('location.href+" "+document.title'));
  note('version served', await js("fetch('sw.js').then(r=>r.text()).then(t=>(t.match(/wasl-shell-v\\d+/)||[])[0])"));
  note('already in the page view before the bridge', await js('window.__bdlk&&__bdlk.had'));
  check('bridge gives speech, voice, share, contacts', await js("[typeof webkitSpeechRecognition,typeof speechSynthesis,typeof navigator.share,typeof navigator.contacts.select].join()") === 'function,object,function,function');
  check('no «install» bar', await js("navigator.standalone===true&&document.getElementById('instBar').classList.contains('hidden')"));
  await js("localStorage.setItem('wasl_ui','\"ar\"');localStorage.setItem('wasl_welcome','true');for(const k of ['wasl_consent_cap','wasl_consent_aud1','wasl_consent2','wasl_consent_wr1'])localStorage.setItem(k,'true')");
  await js('setTimeout(()=>location.reload(),50)'); await zz(5000); await ready();
  await until(() => js("!document.querySelector('.splash.on,#splash:not(.hidden)')"), 6000); await zz(3500); shot('02-home');
  check('home fits the width', await js('document.documentElement.scrollWidth<=innerWidth+1'), await js('[document.documentElement.scrollWidth,innerWidth,innerHeight,devicePixelRatio]'));

  if (PART.includes('A')) {
  /* microphone, camera */
  js("window.__p=navigator.mediaDevices.getUserMedia({audio:true}).then(s=>{const t=s.getAudioTracks()[0].label;s.getTracks().forEach(x=>x.stop());return 'mic '+t},e=>e.name).then(x=>window.__m=x);0"); await zz(2500);
  check('Android asks for the microphone', /permission/i.test(top()), top()); shot('03-mic-question');
  sh(`pm grant ${PKG} android.permission.RECORD_AUDIO`); sh(`pm grant ${PKG} android.permission.CAMERA`); sh(`pm grant ${PKG} android.permission.ACCESS_FINE_LOCATION`); sh(`pm grant ${PKG} android.permission.ACCESS_COARSE_LOCATION`);
  await backToApp();
  } else { for (const p of ['RECORD_AUDIO', 'CAMERA', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']) sh(`pm grant ${PKG} android.permission.${p}`); }
  if (PART.includes('A')) {
  await attach(); await ready();
  const mic = await js("navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true}}).then(async s=>{const r=new MediaRecorder(s),p=[];r.ondataavailable=e=>p.push(e.data);r.start();await new Promise(k=>setTimeout(k,1500));await new Promise(k=>{r.onstop=k;r.stop()});s.getTracks().forEach(x=>x.stop());return 'recorded '+new Blob(p).size+' '+r.mimeType},e=>'ERR '+e.name+' '+e.message)");
  check('microphone records', /^recorded [1-9]/.test(mic), mic);
  const cam = await js("navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}).then(async s=>{const v=document.createElement('video');v.muted=true;v.srcObject=s;await v.play();const x=v.videoWidth+'x'+v.videoHeight;s.getTracks().forEach(t=>t.stop());return x},e=>'ERR '+e.name+' '+e.message)");
  check('camera shows a picture', /^[1-9]\d+x[1-9]/.test(cam), cam);
  check('vibration call is accepted', await js('navigator.vibrate([30])') === true);

  /* live captions, through the app's own screen */
  await js('capOpen();0'); await zz(1700); shot('04-captions-during'); await zz(4500);
  const cap = await js("document.getElementById('cpText').innerText+' / '+document.getElementById('cpNow').innerText"); check('live captions screen writes what the phone heard', /أهلا بحضرتك في الصيدلية/.test(cap), cap); shot('05-captions');
  await js('capStop();show("home");0');
  /* another recogniser right after an abort */
  const two = await js("new Promise(k=>{const out=[];const a=new webkitSpeechRecognition();a.interimResults=true;a.onend=()=>out.push('a-end');a.start();setTimeout(()=>{a.abort();const b=new webkitSpeechRecognition();b.lang='ar-EG';b.interimResults=true;b.onresult=e=>out.push((e.results[0].isFinal?'F:':'i:')+e.results[0][0].transcript);b.onerror=e=>out.push('b-error '+e.error);b.onend=()=>{out.push('b-end');k(out.join('|'))};b.start()},500);setTimeout(()=>k('late '+out.join('|')),9000)})");
  check('stop then listen again', /a-end/.test(two) && /F:أهلا بحضرتك في الصيدلية\|b-end/.test(two), two);
  const tts = await js("new Promise(k=>{const u=new SpeechSynthesisUtterance('Hello');u.lang='en-US';u.onend=()=>k('end');u.onerror=e=>k('error '+e.error);speechSynthesis.speak(u);setTimeout(()=>k('nothing'),15000)})");
  note('phone voice (English)', tts); note('phone voices', await js("speechSynthesis.getVoices().length+' voices, Arabic: '+speechSynthesis.getVoices().filter(v=>/^ar/.test(v.lang)).length"));
  check('phone voice always answers the page', tts !== 'nothing', tts);

  /* place */
  adb('emu', 'geo', 'fix', '31.2357', '30.0444'); sh('settings put secure location_mode 3');
  const fix = setInterval(() => adb('emu', 'geo', 'fix', '31.2357', '30.0444'), 1500); const geo = await js("new Promise(k=>navigator.geolocation.getCurrentPosition(p=>k('at '+p.coords.latitude.toFixed(2)),e=>k('error '+e.code+' '+e.message),{timeout:20000}))"); clearInterval(fix); check('place is allowed (code 1 would mean refused)', !/error 1/.test(geo), geo);


  }
  if (PART.includes('D')) {
  /* the microphone beep: only the media sound, only around opening and closing, always given back */
  await attach(); await ready();
  const muted = () => { const m = sh('dumpsys audio').match(/- STREAM_MUSIC:\s*\n\s*Muted: (\w+)/); return m ? m[1] : '?'; };
  const ear = () => adb('logcat', '-d', '-s', 'FakeEar:I').split('\n').filter(l => /FakeEar\s*:/.test(l)).map(l => l.replace(/^.*FakeEar\s*:\s*/, ''));
  const clear = () => adb('logcat', '-c');
  const listen = (lang, ms) => js(`(()=>{const r=new webkitSpeechRecognition();window.__r=r;r.lang='${lang}';r.continuous=true;r.interimResults=true;window.__h=[];r.onresult=e=>__h.push(e.results[e.results.length-1][0].transcript);r.onerror=e=>__h.push('error '+e.error);r.onend=()=>__h.push('end');r.start()})()`).then(() => zz(ms));
  const others = l => l.every(x => / ring=false note=false alarm=false call=false system=false mode=2/.test(x));
  sh('cmd media_session volume --stream 3 --set 7'); await zz(500); check('media sound is on to begin with', muted() === 'false', muted());
  clear(); await js('capOpen();0'); await zz(9500); let l = ear(); note('live captions, beep moments', l.map(x => x.split(' ').slice(0, 2).join(' ')).join(' | '));
  const opens = l.filter(x => x.startsWith('open')), mids = l.filter(x => x.startsWith('middle')), ends = l.filter(x => x.startsWith('close'));
  check('several openings in a row were seen', opens.length >= 6 && ends.length >= 3, [opens.length, mids.length, ends.length]);
  check('media is silent at every opening beep', opens.every(x => /media=true/.test(x)));
  check('media is silent at every closing beep', ends.every(x => /media=true/.test(x)));
  check('media is back while the person talks', mids.length && mids.every(x => /media=false/.test(x)));
  check('ringing, notifications, alarm, calls and the ringer mode never change', others(l), l[0]);
  const words = await js("document.getElementById('cpText').innerText+' '+document.getElementById('cpNow').innerText"); check('first words are written at every opening', (words.match(/أهلا بحضرتك في الصيدلية/g) || []).length >= ends.length - 1, [(words.match(/أهلا بحضرتك في الصيدلية/g) || []).length, ends.length]);
  await js('capStop();show("home");0'); await zz(1500); check('media is back after stopping', muted() === 'false', muted());
  clear(); await listen('qq-ERR', 2600); l = ear(); check('after an error: silent at the beep, then back', /media=true/.test(l.find(x => x.startsWith('close')) || '') && muted() === 'false', [l.map(x => x.split(' ').slice(0, 2).join(' ')).join(' | '), muted(), await js('__h')]);
  /* a service that never answers */
  await listen('qq-HOLD', 700); const h1 = muted(); await zz(2800); check('a service that never opens: back by itself', h1 === 'true' && muted() === 'false', [h1, muted()]); await js('__r.abort();0'); await zz(1200);
  /* Badalak's own voice and siren */
  clear(); await js("startSiren();0"); await zz(300); await listen('ar-EG', 2600); l = ear(); check('the siren is never silenced', l.length > 3 && l.every(x => /media=false/.test(x)), l.map(x => x.split(' ').slice(0, 2).join(' ')).join(' | ')); await js('stopSiren();__r.abort();0'); await zz(1300);
  await listen('qq-HOLD', 500); const v0 = muted(); await js("(()=>{const n=8000,b=new Uint8Array(44+n*2),d=new DataView(b.buffer),w=(o,s)=>[...s].forEach((c,i)=>b[o+i]=c.charCodeAt(0));w(0,'RIFF');d.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,16000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);w(36,'data');d.setUint32(40,n*2,true);for(let i=0;i<n;i++)d.setInt16(44+i*2,8000*Math.sin(i/5),true);const a=window.__a=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));return a.play().then(()=>'playing',e=>e.name)})()"); const v1 = muted(); check("Badalak's voice brings the sound back at once", v0 === 'true' && v1 === 'false', [v0, v1]); await js('__r.abort();0'); await until(() => js('__a.ended'), 15000); await zz(1200);
  clear(); await listen('ar-EG', 900); check('after the voice ends the beep is silenced again', /media=true/.test(ear()[0] || ''), ear()[0]); await js('__r.abort();0'); await zz(1300);
  /* the user's own mute stays theirs */
  sh('input keyevent 164'); await zz(900); const u0 = muted(); clear(); await listen('ar-EG', 3600); check('a sound the user turned off stays off', u0 === 'true' && muted() === 'true' && ear().every(x => /media=true/.test(x)), [u0, muted()]); await js('__r.abort();0'); await zz(1200); sh('input keyevent 164'); await zz(900); note('turned on again by the user', muted());
  /* leaving the screen */
  await listen('qq-HOLD', 500); const b0 = muted(); sh('input keyevent 3'); await zz(500); const b1 = muted(); check('leaving Badalak brings the sound back at once', b0 === 'true' && b1 === 'false', [b0, b1]); await zz(3000);
  /* killed inside the muted moment */
  await home(); await zz(1200); await attach(); await ready(); await listen('qq-HOLD', 300); const k0 = muted(); const pid = sh('pidof ' + PKG).split(' ')[0]; sh(`run-as ${PKG} kill -9 ${pid}`); await zz(400); const k1 = muted(), alive = sh('pidof ' + PKG); const k2 = await until(() => muted() === 'false', 60000, 1500);
  check('killed while muted: the sound comes back with Badalak closed', k0 === 'true' && k2 === true, { before: k0, 'right after the kill': k1, 'old process': pid, now: alive, top: top().slice(0, 90) }); note('rescue', adb('logcat', '-d', '-s', 'Badalak:I').split('\n').pop());
  }
  if (PART.includes('B')) {
  /* pickers and other apps */
  await goes('photo camera opens', "document.getElementById('camIn').click()", /camera/i);
  await goes('picture picker opens', "document.getElementById('picIn').click()", /documentsui|photopicker|media|picker/i);
  await js('audOpen();0'); await goes('sound file picker opens', "audPick('audio/*,.ogg,.opus,.m4a,.amr')", /documentsui|picker/i);
  await goes('video file picker opens', "audPick('video/*')", /documentsui|photopicker|picker/i);
  check('file box works again after closing the picker', await js("(()=>{audFail('');return true})()") === true);
  await js('show("home");0');
  await goes('contact list opens', "navigator.contacts.select(['name','tel'],{multiple:false}).then(r=>window.__c=r.length)", /contacts|people|resolver/i);
  await zz(800); check('closing the contact list gives an empty answer', await js('window.__c') === 0, await js('String(window.__c)'));
  await goes('share sheet opens', "navigator.share({text:'test'})", /chooser|resolver|sharesheet|intentresolver/i);
  await goes('phone number opens the dialer', "location.href='tel:123'", /dialer|telecom|contacts/i);
  await goes('WhatsApp link leaves the app', "window.open('https://wa.me/?text=test','_blank','noopener')", /./);
  await goes('calendar file leaves the app', "(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['BEGIN:VCALENDAR\\r\\nEND:VCALENDAR'],{type:'text/calendar'}));a.download='badalak-test.ics';a.click()})()", /./);
  check('page still there after all of that', /home|audio|talk/.test(await js("document.querySelector('.screen.on').id")), await js("location.href"));
  await home(); await until(() => /mCurrentFocus[^\n]*MainActivity/.test(sh('dumpsys window')), 10000); await zz(1500); note('in front', (sh('dumpsys window').match(/mCurrentFocus[^\n]*/) || [''])[0]); const cb = await js("navigator.clipboard.writeText('نص تجربة').then(()=>navigator.clipboard.readText()).catch(e=>'ERR '+e.name)"); check('copied text can be pasted', cb === 'نص تجربة', cb);

  /* shared to Badalak: text */
  note('share text', start('-a', 'android.intent.action.SEND', '-t', 'text/plain', '--es', 'android.intent.extra.TEXT', 'hello-shared-message').replace(/\n/g, ' ')); await zz(6000); await attach(); await ready(); await zz(1500);
  await until(() => js("!!(document.getElementById('wGot')||{}).value"), 20000); const got = await js("document.querySelector('.screen.on').id+' '+(document.getElementById('wGot')||{}).value"); check('shared text lands in «explain a message»', got === 'write hello-shared-message', got); shot('06-shared-text');
  /* shared to Badalak: a voice note (silence) of 1 MB, to see that it arrives whole */
  const n = 1000044, wav = Buffer.alloc(n); wav.write('RIFF', 0); wav.writeUInt32LE(n - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n - 44, 40); for (let i = 44; i < n; i++) wav[i] = i * 7 & 255;
  fs.writeFileSync('out/v.wav', wav); adb('push', 'out/v.wav', '/data/local/tmp/v.wav'); sh('chmod 644 /data/local/tmp/v.wav'); fs.unlinkSync('out/v.wav');
  sh(`run-as ${PKG} mkdir -p cache/out`); note('copy', sh(`run-as ${PKG} cp /data/local/tmp/v.wav cache/out/v.wav; run-as ${PKG} ls -l cache/out`));
  await cdp('Page.enable'); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: "(()=>{const o=Response.prototype.blob;Response.prototype.blob=async function(){const b=await o.call(this);if(b.size>500000){const h=new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()));window.__got=b.size+' '+[...h].map(x=>x.toString(16).padStart(2,'0')).join('')+' '+b.type}return b}})()" });
  start('-a', 'android.intent.action.SEND', '-t', 'audio/x-wav', '--eu', 'android.intent.extra.STREAM', `content://${PKG}.files/out/v.wav`); await zz(9000); await ready();
  const crypto = await import('node:crypto'); const want = n + ' ' + crypto.createHash('sha256').update(wav).digest('hex'); const g2 = await js("window.__got");
  check('shared sound arrives whole', String(g2).startsWith(want), g2); note('screen after it', await js("document.querySelector('.screen.on').id+' '+(document.getElementById('aErr')||{}).textContent")); shot('07-shared-sound');

  /* links: a made-up code (the server is blocked, it goes nowhere) */
  start('-a', 'android.intent.action.VIEW', '-d', `https://${HOST}/?jc=MADEUPTEST123`); await zz(5000); await attach(); await ready();
  check('own link opens inside and its code is kept and taken off the address', await js("localStorage.getItem('wasl_jc')+' '+location.search") === 'MADEUPTEST123 ', await js("localStorage.getItem('wasl_jc')+' '+location.search"));
  start('-a', 'android.intent.action.VIEW', '-d', 'https://' + HOST + '.evil.example/?x=1'); await zz(2500); check('a look-alike address does not open inside', (await js('location.host')) === HOST, await js('location.href'));
  await js("navigator.clipboard.writeText('اللينك بتاعي https://" + HOST + "/?jc=MADEUPTEST456')"); start('--es', 'go', '_link'); await zz(6000); await attach(); await ready();
  check('long press > copied link', await js("localStorage.getItem('wasl_jc')") === 'MADEUPTEST456', await js("localStorage.getItem('wasl_jc')")); shot('08-copied-link');
  await js("navigator.clipboard.writeText('كلام عادي')"); start('--es', 'go', '_link'); await zz(2500); shot('09-paste-box'); sh('input keyevent 4'); await zz(500); sh('input keyevent 4'); await zz(600); await home();
  await js("localStorage.removeItem('wasl_jc')"); start('--es', 'go', 'sos'); await zz(5000); await attach(); await ready(); await zz(1500); check('emergency shortcut', await js("document.querySelector('.screen.on').id") === 'sos', await js("document.querySelector('.screen.on').id")); shot('10-emergency');

  }
  if (PART.includes('C')) {
  /* keyboard */
  await js("wrOpen();0"); await zz(500); const h0 = await js('innerHeight'); const box = await js("(()=>{const r=document.getElementById('wWant').getBoundingClientRect();return [(r.left+r.width/2)*devicePixelRatio,(r.top+r.height/2)*devicePixelRatio]})()");
  const bar = Number((sh('dumpsys window').match(/statusBars[^\n]*?\[0,0\]\[\d+,(\d+)\]/) || [0, 130])[1]) || 130; sh(`input tap ${Math.round(box[0])} ${Math.round(box[1] + bar)}`); const h1 = await until(async () => { const h = await js('innerHeight'); if (h < h0) return h; sh(`input tap ${Math.round(box[0])} ${Math.round(box[1] + bar)}`); return 0; }, 25000, 3000) || h0; await zz(800); shot('11-keyboard');
  check('keyboard does not cover the page', h1 < h0, [h0, h1]); sh('input keyevent 4'); await zz(900); await js('document.activeElement.blur();show("home");homeGroup("");0');

  /* back */
  await js('homeGroup("call");0'); sh('input keyevent 4'); await zz(1200); check('back: from a group to the home doors', await js("!document.getElementById('homeMain').classList.contains('hidden')&&!document.getElementById('exitAsk')"));
  await js("location.href='privacy.html'"); await zz(4000); await attach().catch(() => { }); sh('input keyevent 4'); await zz(4000); await attach(); await ready(); check('back from the privacy page returns to Badalak', await js('location.pathname') === '/', await js('location.pathname'));
  sh('input keyevent 4'); await zz(1500); check('back on home asks before leaving', await js("!!document.getElementById('exitAsk')")); shot('12-leave');
  await js("document.getElementById('exitYes').click();0").catch(() => { }); await zz(2500); check('«yes» closes the app', !top().includes(PKG), top());

  /* no net after the first visit */
  await home(); await attach(); await ready(); await zz(8000); note('kept pages', await js("caches.keys().then(k=>k.join())"));
  sh('svc wifi disable'); sh('svc data disable'); await zz(3000); sh('am force-stop ' + PKG); await zz(3000); await home(); await zz(9000); if (!top().includes(PKG)) { note('not in front, why', adb('logcat', '-d', '-t', '4000').split('\n').filter(l => /ActivityManager|ActivityTaskManager|AndroidRuntime|libc|DEBUG|WindowManager/.test(l) && /badalak|FATAL|signal/i.test(l)).slice(-25).join('\n       ')); shot('13-not-in-front'); await home(); await zz(9000); note('second try', top()); }
  await attach().catch(e => note('offline', e.message)); check('opens with no net after the first visit', await ready(), top()); shot('13-no-net');
  sh('am force-stop ' + PKG); sh('pm clear ' + PKG); await zz(3000); await home(); await zz(8000); shot('14-no-net-first-time'); sh('svc wifi enable'); sh('svc data enable'); await attach().catch(() => { }); check('opens by itself when the net comes back', await until(() => js("typeof show==='function'"), 30000) === true);
  /* the release file itself: no remote inspection there, so only that it installs, opens and stays open */
  if (fs.existsSync('rel/app.apk')) {
    const R = 'com.nrg.badalak.trial'; await zz(8000); note('release install', adb('install', '-r', 'rel/app.apk').split('\n').pop());
    note('release start', adb('shell', 'am', 'start', '-W', '-n', R + '/com.nrg.badalak.MainActivity').replace(/\n/g, ' ')); await zz(12000); shot('15-release'); check('release file opens and stays open', top().includes(R + '/'), top());
    sh('input keyevent 3'); await zz(500); adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.SEND', '-t', 'text/plain', '--es', 'android.intent.extra.TEXT', 'shared-to-release', '-n', R + '/com.nrg.badalak.MainActivity'); await zz(8000); shot('16-release-shared');
    check('release file did not crash', !adb('logcat', '-d', '-b', 'crash').includes(R + ','));
  }

  }
  const crash = adb('logcat', '-d', '-b', 'crash'); check('no crash', !crash.includes(PKG), crash.slice(0, 600)); fs.writeFileSync('out/logcat.txt', adb('logcat', '-d', '-t', '3000'));
}
let err; try { await run(); } catch (e) { err = e; check('the run finished', false, e.stack); shot('99-stopped'); fs.writeFileSync('out/logcat.txt', adb('logcat', '-d', '-t', '3000')); }
fs.writeFileSync('out/result.txt', log.join('\n') + '\n'); console.log(bad ? `\n${bad} failed` : '\nall good'); process.exit(bad ? 1 : 0);
