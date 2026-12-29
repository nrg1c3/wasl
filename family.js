/* ================= «كلّم أهلك وأصحابك»: a personal call (Mohamed, 25 Dec 2026) =================
   No errand: the Deaf user types (or taps a ready answer) and Badalak says it to the family member, in the user's own words («أنا»).
   Badalak adds nothing, asks nothing and never hangs up: the user ends the call (or its time limit). It still says first that it is an
   AI voice speaking for the user. The server (one webhook, wasl-family) is separate from the errand calls:
     start {to, who, whoSex, first, voice, profile:{name, sex}} · state · say {text, q?} · end {how:'bye'|'now'} · done (the phone has the text)
     -> {state, lines, left, limit, up, unsent, held}
   It draws on the same call screen (index.html: callDraw, callNow, callFinish...); this file only adds to it and changes nothing for the other calls.
   Kept on the phone: who and which number, for the next call. The words are not kept, there is no summary, and nothing goes to «مهامي». */
(function(){
const FAM_URL=API_BASE+'wasl-family';
/* only a phone with a real-calls code asks the server whether personal calls are open for that code, each time the call screen opens; the
   option shows only on a yes. So it can be opened or closed for a code on the server, with no new version of the app. */
const famCode=()=>{try{return !window.TRIAL&&!DEMO&&!!localStorage.getItem('wasl_jc')}catch(e){return false}},famOn=()=>famCode()&&store.get('wasl_fam_ok',0)>0;
async function famCan(){if(!famCode())return;let n=store.get('wasl_fam_ok',0);try{const d=await postJSON(FAM_URL,{op:'can'},8000);n=d&&d.ok?Math.max(1,Math.round((Number(d.limit)||300)/60)):0}catch(e){if(e&&e.status)n=0}
 store.set('wasl_fam_ok',n);if(CL||$$('cSetup').classList.contains('hidden')||F.mode==='fam'&&n)return famNote();$$('cKind').classList.toggle('hidden',!n);if(!n&&F.mode==='fam')famMode('place');famNote()}
const famNote=()=>{const e=$$('fNote');if(e)e.textContent=tr('بدالك يقول كلامك أنت: لا يضيف خبرًا ولا وعدًا، ولا يقفل من نفسه.')+' '+tr('المكالمة {n} دقائق على الأكثر.',{n:store.get('wasl_fam_ok',0)||5})};
Object.assign(IC,{family:'<circle cx="8" cy="8" r="3.2"/><circle cx="17" cy="9.500" r="2.500"/><path d="M2 20a6 6 0 0 1 12 0"/><path d="M15.500 14.200A5 5 0 0 1 22 19"/>'});
Object.assign(EN,{'نوع المكالمة':'Kind of call','اتصل بمكان':'Call a place','طلب أو حجز أو سؤال':'Order, booking or question','كلّم أهلك وأصحابك':'Call family or friends','أنت تكتب، وبدالك يقول كلامك':'You type, Badalak says it',
'من ستكلم؟':'Who are you calling?','أمي':'Mom','أبي':'Dad','أختي':'My sister','أخي':'My brother','صديقتي':'My friend (woman)','صديقي':'My friend (man)','الاسم (اختياري)':'Name (optional)','مثلًا: خالد':'e.g. Khaled',
'اسمك':'Your name','ليعرف أهلك من يتصل':'So they know who is calling','أنا رجل':'I am a man','أنا امرأة':'I am a woman','أول كلامك (اختياري)':'Your first words (optional)','مثلًا: وحشتيني يا أمي':'e.g. I missed you, Mom',
'بدالك يقول كلامك أنت: لا يضيف خبرًا ولا وعدًا، ولا يقفل من نفسه.':'Badalak says your own words. It adds no news and no promises, and never hangs up by itself.','المكالمة {n} دقائق على الأكثر.':'A call is {n} minutes at most.',
'اختر من ستكلم.':'Pick who you are calling.','اكتب اسمك.':'Type your name.','اختر: رجل أم امرأة.':'Pick: man or woman.','المكالمات الشخصية غير متاحة الآن.':'Personal calls are not available right now.','اتصلت بهم من قبل':'You called them before',
'نعم':'Yes','لحظة، أكتب':'One moment','كيف حالك؟':'How are you?','أعد من فضلك':'Say it again, please','شكرًا':'Thank you','اكتب ما تريد قوله':'Type what you want to say','أرسل':'Send',
'دورك: اكتب ردك':'Your turn: type your reply','بدالك سيقول الآن:':'Badalak will say now:','بدالك قال:':'Badalak said:','في انتظار الرد...':'Waiting for the reply...','لم يصل كلامك. اضغط أرسل مرة أخرى.':'Your words were not sent. Press Send again.',
'كيف تنهي المكالمة؟':'How do you want to end the call?','قل «مع السلامة» ثم أنهِ':'Say goodbye, then end','أنهِ الآن':'End now','أكمل المكالمة':'Keep talking','بدالك يقول «مع السلامة»...':'Badalak is saying goodbye...',
'باقي {t} على نهاية الوقت':'{t} left','انتهى وقت المكالمة.':'The call reached its time limit.','مكالمة شخصية':'Personal call',
'قبل أول مكالمة شخصية:\n\nبدالك يتصل بالرقم، ويقول في البداية إنه صوت آلي بالذكاء الاصطناعي يتكلم مكانك.\n\nما تكتبه يمر على خدمة ذكاء اصطناعي ترتّب الجملة، ثم على شركة الاتصالات لتُقال بصوت. وكلام الطرف الآخر يصلك مكتوبًا بنفس الطريق. نرسل اسمك، وهل أنت رجل أو امرأة، ومن ستكلم، والرقم. لا نرسل أي بيانات أخرى.\n\nالمكالمة لا تُسجَّل، ولا نكتب لها ملخصًا، ولا نحفظ كلامها على هاتفك. نمسحه من خادمنا خلال دقيقتين من نهايتها. وقد تحتفظ به شركة الاتصالات حسب سياستها، والخدمة 30 يومًا على الأكثر.\n\nنحفظ على هاتفك فقط: من كلمت ورقمه، لتتصل به أسرع.\n\nموافق؟':
'Before your first personal call:\n\nBadalak calls the number and says first that it is an AI voice speaking for you.\n\nWhat you type goes to an AI service that puts the sentence in order, then to the phone company to be said out loud. The other person\'s words reach you as text the same way. We send your name, whether you are a man or a woman, who you are calling, and the number. Nothing else.\n\nThe call is not recorded, we write no summary, and its words are not kept on your phone. We delete them from our server within two minutes of the end. The phone company may keep a copy under its policy, and the AI service for up to 30 days.\n\nWe keep on your phone only who you called and the number, so you can call faster.\n\nOK?'});
/* the screen's words are simple Arabic; what is said to the family is Egyptian and comes from the server */
const WHO=[['mom','👩','أمي','f'],['dad','👨','أبي','m'],['sis','👧','أختي','f'],['bro','👦','أخي','m'],['frf','🙋‍♀️','صديقتي','f'],['frm','🙋‍♂️','صديقي','m']];
const QK=[['yes','✅','نعم'],['no','❌','لا'],['wait','✍️','لحظة، أكتب'],['how','💬','كيف حالك؟'],['again','🔁','أعد من فضلك'],['thanks','🙏','شكرًا']];
const F={mode:'place',who:'',sex:''};
const css=document.createElement('style');css.textContent=`
#cKind{display:grid;grid-template-columns:1fr 1fr;gap:10px}#cKind.hidden{display:none}
#cKind button{border:2px solid var(--line);border-radius:18px;background:#fff;color:var(--ink);font-family:inherit;min-height:112px;padding:10px 8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center}
#cKind svg{width:30px;height:30px}#cKind b{font-size:17px;line-height:1.3}#cKind small{font-size:14px;line-height:1.35;color:#3D4B4F}#cKind button[aria-pressed=true]{border-color:#1F6F80;background:#E1EFF1}
#cSetup:not(.fam) .fonly,#cSetup.fam>.lead,#cSetup.fam>.cfind,#cSetup.fam>#cRecent,#cSetup.fam>.field:has(#cGoal),#cSetup.fam>.cideas,#cSetup.fam>.cdial,#cSetup.fam>#cEgN,#cSetup.fam>#cConsent{display:none!important}
.fci{border:0;border-radius:18px;background:#F2F4F5;color:var(--ink);font:800 16px/1.2 Cairo,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center}.fci:active{background:var(--orl)}
.fwho{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.fwho .fci{border:2px solid transparent;min-height:74px;font-size:16px;gap:3px;padding:6px 2px}.fwho .fci .pi{font-size:28px;line-height:1.1}.fwho .fci[aria-pressed=true]{border-color:#1F6F80;background:#E1EFF1}
.fsex{display:grid;grid-template-columns:1fr 1fr;gap:8px}.fsex .fci{border:2px solid transparent;min-height:56px;font-size:16px}.fsex .fci[aria-pressed=true]{border-color:#1F6F80;background:#E1EFF1}
.flast{display:flex;flex-wrap:wrap;gap:8px}.flast .chip{min-height:48px}.fnote{font-weight:700;font-size:16px;line-height:1.6;margin:0}
#cFamDock{display:none;flex-direction:column;gap:8px;padding:8px 14px 4px;background:#13262F}#call.fam[data-now=live] #cFamDock.on{display:flex}
#cFamQ{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}#cFamQ button{min-height:52px;border:0;border-radius:14px;background:rgba(255,255,255,.14);color:#fff;font:800 15px/1.2 Cairo,Tahoma,sans-serif;display:flex;align-items:center;justify-content:center;gap:5px;padding:4px}#cFamQ .pi{font-size:19px;flex:none}#cFamQ button:active{background:rgba(255,255,255,.3)}
#cFamDock #cType input{color:var(--ink)}#cFamDock #cType button{min-height:52px}
#cFamLeft{margin:0;border-radius:12px;background:#FFF1C2;color:#5C4300;font-weight:800;font-size:16px;text-align:center;padding:6px 10px}#cFamLeft.hidden{display:none}
#call.fam #cWrite{display:none}#call.fam[data-now=live] .tfoot{padding-top:2px;padding-bottom:calc(4px + env(safe-area-inset-bottom));background:#13262F}#call.fam[data-now=live] .tfoot button{flex-direction:row;justify-content:center;min-height:58px;gap:8px;font-size:16px}#call.fam[data-now=live] .tfoot button>svg,#call.fam[data-now=live] .tfoot button>span{width:46px;height:46px;padding:12px;font-size:20px}
#call.fam .state{font-weight:800;font-size:17px}
#cFamEnd{gap:10px}#cFamEnd .opts svg{width:30px;height:30px;flex:none}#cFamEnd .opts button{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:12px;padding:8px 16px;text-align:start}#call.fam[data-now=live] .cbody .state,#call.fam[data-now=live] #cSaid{display:none!important}
#cFamSay{margin:0;color:#fff;font-size:17px;line-height:1.45;min-height:26px;max-height:74px;overflow:auto;font-weight:700;padding:0 2px}#cFamSay b{color:#FFD9A0;font-weight:800}#cFamSay.warn b{color:#FFB4A0}#cFamSay .cen,#cFamSay .car{display:inline;font-size:inherit}#cFamSay .car:has(+.cen:not(:empty)){display:none}
#cFamEnd .opts{display:grid;grid-template-columns:1fr;gap:10px}#cFamEnd .opts button{min-height:60px;font-size:18px}#cFamEnd #cFamBye{background:#A33B1A;color:#fff}
#call.fending #cFamDock,#call.fending #cHeardB,#call.fending #cSg,#call.fending #cLogBox{display:none!important}
@media (max-height:690px){#call.fam[data-now=live] .cheard p{font-size:clamp(22px,6.6vw,28px)!important}#cFamQ button{min-height:48px;font-size:14px}#call.fam[data-now=live] .cbody{gap:8px;padding-top:8px}}
`;document.head.appendChild(css);
const $$=id=>document.getElementById(id),fam=()=>!!(CL&&CL.fam);

/* ---------- the form ---------- */
const cb=callBuild;callBuild=function(){const r=cb.apply(this,arguments);
 const S=$$('cSetup'),num=$$('cNum').closest('.field');
 const el=(h)=>{const d=document.createElement('div');d.innerHTML=h.trim();return d.firstChild};
 S.prepend(el(`<div id="cKind" class="hidden" role="group" aria-label="${esc(tr('نوع المكالمة'))}"><button type="button" data-m="place">${svgI('places')}<b>${esc(tr('اتصل بمكان'))}</b><small>${esc(tr('طلب أو حجز أو سؤال'))}</small></button><button type="button" data-m="fam">${svgI('family')}<b>${esc(tr('كلّم أهلك وأصحابك'))}</b><small>${esc(tr('أنت تكتب، وبدالك يقول كلامك'))}</small></button></div>`));
 num.before(el(`<div id="cFam" class="fonly" style="display:flex;flex-direction:column;gap:12px">
<div class="field hidden" id="fLastF"><b class="hlab">${esc(tr('اتصلت بهم من قبل'))}</b><div class="flast" id="fLast"></div></div>
<div class="field"><b class="hlab" id="fWhoL">${esc(tr('من ستكلم؟'))}</b><div class="fwho" id="fWho" role="group" aria-labelledby="fWhoL">${WHO.map(w=>`<button type="button" class="fci" data-w="${w[0]}" aria-pressed="false"><span class="pi" aria-hidden="true">${w[1]}</span><span>${esc(tr(w[2]))}</span></button>`).join('')}</div><p class="cerr hidden" id="fWhoErr" role="alert"></p></div>
<div class="field"><label for="fName">${esc(tr('الاسم (اختياري)'))}</label><input id="fName" maxlength="30" autocomplete="off" placeholder="${esc(tr('مثلًا: خالد'))}"></div></div>`));
 $$('cRecent').after(el(`<div class="fonly" style="display:flex;flex-direction:column;gap:12px">
<div class="field"><label for="fFirst">${esc(tr('أول كلامك (اختياري)'))}</label><textarea id="fFirst" class="goal" rows="2" maxlength="300" placeholder="${esc(tr('مثلًا: وحشتيني يا أمي'))}"></textarea></div>
<div class="field hidden" id="fMeF"><label for="fMe">${esc(tr('اسمك'))}</label><input id="fMe" maxlength="40" autocomplete="name" placeholder="${esc(tr('ليعرف أهلك من يتصل'))}"><p class="cerr hidden" id="fMeErr" role="alert"></p></div>
<div class="field hidden" id="fSexF"><div class="fsex" id="fSex" role="group"><button type="button" class="fci" data-s="m" aria-pressed="false">${esc(tr('أنا رجل'))}</button><button type="button" class="fci" data-s="f" aria-pressed="false">${esc(tr('أنا امرأة'))}</button></div><p class="cerr hidden" id="fSexErr" role="alert"></p></div>
<p class="fnote" id="fNote"></p></div>`));
 $$('cKind').querySelectorAll('button').forEach(b=>b.onclick=()=>{buzz([30]);famMode(b.dataset.m)});
 $$('fWho').querySelectorAll('button').forEach(b=>b.onclick=()=>{buzz([30]);famWho(b.dataset.w)});
 $$('fSex').querySelectorAll('button').forEach(b=>b.onclick=()=>{buzz([30]);F.sex=b.dataset.s;famPress('fSex','s',F.sex);callErr('fSexErr','')});
 $$('fMe').oninput=()=>callErr('fMeErr','');
 const go=$$('cGo').onclick;$$('cGo').onclick=function(){return F.mode==='fam'?famStart():go.apply(this,arguments)};
 /* ---------- the live screen ---------- */
 $$('cNew').before(el(`<div class="decide hidden" id="cFamEnd" role="alertdialog" aria-labelledby="cFamEndQ"><div class="q" id="cFamEndQ">${esc(tr('كيف تنهي المكالمة؟'))}</div><div class="opts"><button type="button" id="cFamBye">${svgI('hand')}<span>${esc(tr('قل «مع السلامة» ثم أنهِ'))}</span></button><button type="button" id="cFamNow">${svgI('phoneoff')}<span>${esc(tr('أنهِ الآن'))}</span></button><button type="button" id="cFamKeep">${svgI('talk')}<span>${esc(tr('أكمل المكالمة'))}</span></button></div></div>`));
 $$('cFoot').before(el(`<div id="cFamDock"><p id="cFamSay" aria-live="polite"></p><p id="cFamLeft" class="hidden" role="timer"></p><div id="cFamQ" role="group" aria-label="${esc(tr('ردود جاهزة'))}">${QK.map(q=>`<button type="button" data-q="${q[0]}"><span class="pi" aria-hidden="true">${q[1]}</span><span>${esc(tr(q[2]))}</span></button>`).join('')}</div></div>`));
 $$('cFamQ').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{buzz([30]);famSay(tr(QK[i][2]),QK[i][0])});
 $$('cFamBye').onclick=()=>famStop('bye');$$('cFamNow').onclick=()=>famStop('now');$$('cFamKeep').onclick=()=>{buzz([30]);famAsk(false)};
 const send=$$('cSend').onclick;$$('cSend').onclick=function(){if(!fam())return send.apply(this,arguments);const i=$$('cIn'),t=i.value.trim();if(!t){i.focus();return}i.value='';buzz([30]);famSay(t)};
 $$('cEnd').onclick=function(){if(!fam()||CL.over)return callEnd.apply(this,arguments);if(CL.ending)return;if(!CL.liveAt&&!CL.opened){famStop('now');return}buzz([30]);famAsk($$('cFamEnd').classList.contains('hidden'))};
 const home=$$('cHome').onclick;$$('cHome').onclick=function(){if(!fam())return home.apply(this,arguments);['cLog','cHeard','cSumT','cSaidT'].forEach(id=>$$(id).textContent='');famOff();CL=null;show('home')};
 return r};
function famPress(box,k,v){$$(box).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[k]===v)))}
function famWho(k){F.who=k;famPress('fWho','w',k);callErr('fWhoErr','')}
function famMode(m){F.mode=famOn()&&m==='fam'?'fam':'place';const on=F.mode==='fam';$$('cSetup').classList.toggle('fam',on);famPress('cKind','m',F.mode);['cNumErr','cErr'].forEach(id=>callErr(id,''));callStop();
 $$('cTitle').textContent=tr(on?'مكالمة شخصية':'مكالمة');if(!on)return;
 const p=profile();$$('fMeF').classList.toggle('hidden',!!String(p.name||'').trim());$$('fSexF').classList.toggle('hidden',p.sex==='f'||p.sex==='m');
 const L=store.get('wasl_fam_recent',[]).filter(x=>x&&x.to&&WHO.some(w=>w[0]===x.w)).slice(0,4);$$('fLastF').classList.toggle('hidden',!L.length);
 $$('fLast').innerHTML=L.map(x=>{const w=WHO.find(y=>y[0]===x.w);return`<button type="button" class="chip"><span aria-hidden="true">${w[1]}</span> ${esc(x.n||tr(w[2]))}</button>`}).join('');
 $$('fLast').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{buzz([30]);famWho(L[i].w);$$('fName').value=L[i].n||'';$$('cNum').value=L[i].to;callErr('cNumErr','')})}
const co=callOpen;callOpen=function(goal){famOff();const r=co.apply(this,arguments);$$('cKind').classList.toggle('hidden',!famOn());famMode(goal?'place':F.mode);famNote();famCan();return r};

/* ---------- start ---------- */
/* one press, one call: the same lock as a call to a place (index.html, CST) */
async function famStart(){const key='p'+callNumber($$('cNum').value);if(CST&&CST.key===key){callBusy();return}
 const me=CST={key};callBusy();try{return await famDial(()=>CST===me)}finally{if(CST===me){CST=null;if(!fam()){$$('cGo').disabled=false;$$('cGo').innerHTML=callGoLabel()}}}}
async function famDial(mine){const n=callNumber($$('cNum').value),p=profile(),me=String(p.name||$$('fMe').value).trim().slice(0,40),sex=p.sex==='f'||p.sex==='m'?p.sex:F.sex,w=WHO.find(x=>x[0]===F.who);let bad='';
 callErr('cErr','');callStop();
 if(!sex){callErr('fSexErr',tr('اختر: رجل أم امرأة.'));bad='fSexF'}
 if(!me){callErr('fMeErr',tr('اكتب اسمك.'));bad='fMeF'}
 if(!n){callErr('cNumErr',tr('الرقم ده مش كامل. اكتبه بالكامل، مثلاً 01001234567 أو +971501234567'));bad='cNum'}
 if(!w){callErr('fWhoErr',tr('اختر من ستكلم.'));bad='fWhoL'}
 if(bad){buzz([200]);$$(bad).scrollIntoView({block:'center',behavior:'smooth'});return}
 if(!store.get('wasl_consent_fam1',false)){if(!confirm(tr('قبل أول مكالمة شخصية:\n\nبدالك يتصل بالرقم، ويقول في البداية إنه صوت آلي بالذكاء الاصطناعي يتكلم مكانك.\n\nما تكتبه يمر على خدمة ذكاء اصطناعي ترتّب الجملة، ثم على شركة الاتصالات لتُقال بصوت. وكلام الطرف الآخر يصلك مكتوبًا بنفس الطريق. نرسل اسمك، وهل أنت رجل أو امرأة، ومن ستكلم، والرقم. لا نرسل أي بيانات أخرى.\n\nالمكالمة لا تُسجَّل، ولا نكتب لها ملخصًا، ولا نحفظ كلامها على هاتفك. نمسحه من خادمنا خلال دقيقتين من نهايتها. وقد تحتفظ به شركة الاتصالات حسب سياستها، والخدمة 30 يومًا على الأكثر.\n\nنحفظ على هاتفك فقط: من كلمت ورقمه، لتتصل به أسرع.\n\nموافق؟')))return;store.set('wasl_consent_fam1',true)}
 const name=$$('fName').value.trim().slice(0,30),first=$$('fFirst').value.trim().slice(0,300),go=$$('cGo');go.disabled=true;go.textContent=tr('بيتصل...');
 try{const d=await postJSON(FAM_URL,{op:'start',to:n,who:name||w[2],whoSex:w[3],first,voice:sex,ui:UI,profile:{name:me,sex}},30000);if(!d||!d.cid)throw new Error('no call');
  if(!mine()){postJSON(FAM_URL,{op:'end',cid:d.cid,how:'now'},8000).catch(()=>{});return}
  store.set('wasl_fam_recent',[{w:w[0],n:name,to:n},...store.get('wasl_fam_recent',[]).filter(x=>x&&x.to!==n)].slice(0,4));
  CL={cid:d.cid,fam:1,mode:'live',goal:'',to:n,name:name||tr(w[2]),whoSex:w[3],first,lines:[],linesKey:'',over:false,pendKey:'',summary:'',typeFor:'',fails:0,asked:0,opened:false,sent:[]};
  $$('fFirst').value='';$$('cEnd').disabled=false;$$('cLogBox').open=false;$$('cAgain').classList.add('hidden');$$('cQuick').classList.add('hidden');$$('cAuto').classList.add('hidden');
  $$('cSetup').classList.add('hidden');$$('cLive').classList.remove('hidden');$$('cFoot').classList.remove('hidden');$$('cHome').textContent=tr('تمام');
  $$('cLog').innerHTML='';$$('cHeard').textContent='';drawCards('cCards',[]);$$('cSaid').classList.add('hidden');['cDecide','cOk','cSum','cFamEnd'].forEach(id=>$$(id).classList.add('hidden'));
  try{vsLast.call=vsCall='';if($$('cSg'))WaslSigns.stop($$('cSg'));vsDraw()}catch(e){}
  famDock(true);callWho();callDraw(d);famNext(1200)}
 catch(e){if(!mine())return;const why=(e&&(e.why||(e.data&&e.data.why)))||'net',W={twice:'المكالمة بدأت بالفعل. انتظر قليلًا.',code:'المكالمات الشخصية غير متاحة الآن.',number:'الرقم ده مش مسموح. اتأكد منه وجرّب تاني.',daily:'خدمة المكالمات مشغولة النهارده. جرّب بكرة.',dial:'المكالمة ماتمّتش. اتأكد من الرقم وجرّب تاني.'};
  if(['cap','all','service'].includes(why)){buzz([200]);callStop(Object.assign({},e.data,{why}));const g=$$('cSimGo');if(g)g.remove()}
  else callErr('cErr',tr(W[why]||'النت ضعيف. جرّب تاني.'))}}
/* the typing box and the ready answers stay under the thumb for the whole call */
function famDock(on){const d=$$('cFamDock'),t=$$('cType');if(!d||!t)return;$$('call').classList.toggle('fam',on);d.classList.toggle('on',on);$$('call').classList.remove('fending');
 if(on){d.appendChild(t);t.classList.remove('hidden');detTick(null);$$('cIn').value='';$$('cIn').maxLength=300;$$('cIn').placeholder=tr('اكتب ما تريد قوله');$$('cSend').textContent=tr('أرسل');$$('cFamLeft').classList.add('hidden')}
 else if(t.parentNode===d){$$('cQuick').after(t);t.classList.add('hidden');$$('cIn').removeAttribute('maxlength');$$('cIn').placeholder=tr('اكتب اللي عايز بدالك يقوله');$$('cSend').textContent=tr('ابعت')}}
function famOff(){if(!$$('cFamDock'))return;famDock(false);$$('cFamEnd').classList.add('hidden');}
const ci=callIncoming;callIncoming=function(){famOff();return ci.apply(this,arguments)};

/* ---------- while it runs ---------- */
function famNext(ms){const my=CL;clearTimeout(my.timer);my.timer=setTimeout(()=>{if(CL===my&&!my.over)famPoll()},ms)}
async function famPoll(){const my=CL;try{const d=await postJSON(FAM_URL,{op:'state',cid:my.cid},15000);if(my!==CL||my.over)return;my.fails=0;$$('cDot').parentNode.classList.remove('net');callDraw(d)}
 catch(e){if(my!==CL||my.over)return;if(e&&e.status===404){callFinish(null);return}my.fails++;if(my.fails>2){$$('cDot').parentNode.classList.add('net');famPaint()}}
 if(my===CL&&!my.over)famNext(1200)}
/* one line at a time, in the order they were typed: the second waits for the first to reach the voice */
function famSay(text,q){const my=CL;if(!fam()||my.over||my.ending||!my.opened)return;const now=Date.now();if(q&&my.lastQ===q&&now-my.lastAt<2500)return;my.lastQ=q||'';my.lastAt=now;
 my.sent.push(text);famPaint();const go=async()=>{if(my!==CL||my.over)return;
  try{const d=await postJSON(FAM_URL,Object.assign({op:'say',cid:my.cid,text},q?{q}:{}),20000);my.sent.shift();if(my!==CL||my.over)return;if(d&&d.unsent)throw new Error('unsent');callDraw(d)}
  catch(e){if(my.sent[0]===text)my.sent.shift();if(my!==CL||my.over)return;if(!q&&!$$('cIn').value)$$('cIn').value=text;my.warn=Date.now();buzz([200]);famPaint()}};
 my.chain=(my.chain||Promise.resolve()).then(go)}
const famLine=(k,t,warn)=>{const e=$$('cFamSay'),h='<b>'+esc(tr(k))+'</b>'+(t?' '+t:'');e.classList.toggle('warn',!!warn);if(e.dataset.h!==h){e.dataset.h=h;e.innerHTML=h;e.scrollTop=0}};
/* one line above the ready answers says whose turn it is and what Badalak is saying now: it never scrolls away */
function famPaint(){const my=CL;if(!fam()||my.over||my.ending||!my.opened)return;const L=my.lines,last=L[L.length-1];
 const open=my.sent.length?my.sent[my.sent.length-1]:last&&last.r==='user'?last.t:'';
 if(my.fails>2)famLine('النت ضعيف، بحاول تاني...','',true);
 else if(my.warn&&Date.now()-my.warn<6000)famLine('لم يصل كلامك. اضغط أرسل مرة أخرى.','',true);
 else if(open)famLine('بدالك سيقول الآن:',esc(open));else if(last&&last.r==='wasl')famLine('بدالك قال:',cenSlot(last.t));
 else if(last&&last.r==='callee')famLine('دورك: اكتب ردك','');else famLine('في انتظار الرد...','')}
const cd=callDraw;callDraw=function(d){const my=CL,r=cd.apply(this,arguments);if(!my||!my.fam||my!==CL||my.over)return r;
 if(d&&CALL_FINAL.includes(d.state)){famAsk(false);return r}
 if(d&&d.up&&!my.up){my.up=true;my.ending=true;famAsk(false);callState('think',tr('انتهى وقت المكالمة.'));famLine('انتهى وقت المكالمة.','')}
 const live=d&&d.state==='active',left=live&&d.left<=60?d.left:0,T=$$('cFamLeft');
 if(live){if(left&&!my.warned){my.warned=true;buzz([150,80,150])}T.classList.toggle('hidden',!left);if(left)T.textContent=tr('باقي {t} على نهاية الوقت',{t:mmss(left)})}
 famPaint();return r};
const cw=callWho;callWho=function(){const r=cw.apply(this,arguments);if(fam()&&CL.name)$$('cHeardLab').innerHTML=esc(tr(CL.whoSex==='f'?'{x} تقول':'{x} يقول',{x:CL.name}));return r};

/* ---------- the end: only the user ends it ---------- */
function famAsk(on){const c=$$('cFamEnd');c.classList.toggle('hidden',!on);$$('call').classList.toggle('fending',on);if(on)showBox('cFamEnd')}
async function famStop(how){const my=CL;if(!fam()||my.over||my.ending)return;my.ending=my.mine=true;famAsk(false);$$('cEnd').disabled=true;$$('cFamDock').classList.remove('on');if(my.liveAt)callNow('ending');buzz([60]);
 callState('think',tr(how==='bye'?'بدالك يقول «مع السلامة»...':'بنقفل المكالمة...'));my.endT=setTimeout(()=>{if(CL===my&&!my.over)callFinish('closed')},how==='bye'?16000:12000);
 try{const d=await postJSON(FAM_URL,{op:'end',how,cid:my.cid},12000);if(CL===my&&!my.over)callDraw(d)}catch(e){}
 if(CL===my&&!my.over)famNext(1000)}
/* like a call that came in: the other person never agreed to be kept, so nothing is saved and «تمام» clears the screen */
const cf=callFinish;callFinish=function(st){const my=CL;if(!my||!my.fam||my.over)return cf.apply(this,arguments);my.held=false;my.incoming=true;try{cf.call(this,st)}finally{my.incoming=false}
 famDock(false);famAsk(false);$$('cSaid').classList.add('hidden');if(my.up){const s=$$('cSumT');s.innerHTML=`<span class="csl">${esc(tr('انتهى وقت المكالمة.'))}</span>`+s.innerHTML}
 postJSON(FAM_URL,{op:'done',cid:my.cid},8000).catch(()=>{})};
const cs=callSummary;callSummary=async function(){if(fam())return;return cs.apply(this,arguments)};
})();
