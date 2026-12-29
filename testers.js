/* The testers' link (30 Dec 2026, Mohamed's yes): a few Deaf testers try one real personal call alone, from a link of their own.
   NOT part of the live app: index.html does not load this file. The trial page (built on the server) puts it after family.js.
   first page (what it is, two boxes they tick themselves) -> before the call -> the app's own personal call -> six short questions -> thanks.
   window.TT = {preview:bool} is set by the page. Server: POST wasl-family {op: me | agree | answer} besides the call's own steps.
   Nothing is kept on the phone: the page's storage lives in memory only. The answers carry no name and no number. */
(function(){
const g=i=>document.getElementById(i),URLF=API_BASE+'wasl-family',live=()=>!!(CL&&!CL.over),PV=!!(window.TT&&TT.preview);
let me={open:true,ended:false,agreed:false,left:2,answered:false,low:false,busy:false},called=0,A={},idea='chat';
const css=document.createElement('style');css.textContent=`
#tt{position:fixed;inset:0;z-index:9000;background:#F6F3EE;color:#13262F;overflow:auto;-webkit-overflow-scrolling:touch;font-family:Cairo,Tahoma,sans-serif;direction:rtl}#tt.hidden{display:none}
#tt .in{max-width:520px;min-height:100%;margin:0 auto;padding:16px 16px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:14px;box-sizing:border-box}
#tt h1{margin:0;font-size:27px;line-height:1.35;font-weight:800}#tt p{margin:0;font-size:19px;line-height:1.6;font-weight:600}#tt .sp{flex:1}
#tt .logo{display:flex;align-items:center;gap:10px;font-size:22px;font-weight:800}#tt .logo img{width:44px;height:44px;border-radius:12px}
#tt .st{display:grid;gap:10px}#tt .st div{display:flex;align-items:center;gap:12px;background:#fff;border-radius:18px;padding:12px 14px;font-size:20px;font-weight:700;line-height:1.45}#tt .st span{font-size:32px;line-height:1;flex:none}
#tt .note{background:#FFF1C2;color:#13262F;border-radius:18px;padding:12px 14px;font-size:19px;font-weight:700;line-height:1.55}
#tt .ck{display:flex;align-items:center;gap:14px;width:100%;text-align:start;background:#fff;border:2px solid #CFC6B6;border-radius:18px;padding:14px;font:700 20px/1.5 Cairo,Tahoma,sans-serif;color:#13262F}#tt .ck i{flex:none;width:38px;height:38px;border:3px solid #5B6870;border-radius:11px;display:grid;place-items:center;font-style:normal;font-size:27px;line-height:1;color:transparent;box-sizing:border-box}
#tt .ck[aria-checked=true]{border-color:#1F7A4D;background:#E9F6EE}#tt .ck[aria-checked=true] i{background:#1F7A4D;border-color:#1F7A4D;color:#fff}
#tt .go,#tt .alt{width:100%;min-height:66px;border:0;border-radius:20px;font:800 23px/1.3 Cairo,Tahoma,sans-serif;padding:8px 12px}#tt .go{background:#1F7A4D;color:#fff}#tt .go:disabled{background:#C9CFCF;color:#4F5B60}#tt .alt{background:#fff;color:#1F6F80;border:2px solid #1F6F80;min-height:58px;font-size:19px}
#tt details{background:#fff;border-radius:16px;padding:10px 14px}#tt summary{font-size:18px;font-weight:700;color:#1F6F80;min-height:32px}#tt details p{font-size:17px;margin-top:8px}
#tt .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}#tt .big{text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:112px;background:#fff;border:3px solid transparent;border-radius:20px;font:800 20px/1.35 Cairo,Tahoma,sans-serif;color:#13262F;padding:10px 6px}#tt .big span{font-size:40px;line-height:1.05}
#tt .big[aria-pressed=true],#tt .row[aria-pressed=true]{border-color:#1F7A4D;background:#E9F6EE}
#tt .rows{display:grid;gap:10px}#tt .row{display:flex;align-items:center;gap:16px;min-height:72px;background:#fff;border:3px solid transparent;border-radius:20px;font:800 22px/1.35 Cairo,Tahoma,sans-serif;color:#13262F;padding:8px 18px;text-align:start}#tt .row span{font-size:38px;line-height:1.05;flex:none}
#tt .dots{display:flex;gap:7px;justify-content:center;direction:rtl}#tt .dots i{width:12px;height:12px;border-radius:50%;background:#D5CEC0}#tt .dots i.on{background:#1F7A4D}
#tt textarea{width:100%;box-sizing:border-box;border:2px solid #CFC6B6;border-radius:16px;padding:12px;font:600 19px/1.5 Cairo,Tahoma,sans-serif;min-height:88px;background:#fff;color:#13262F}#tt .bk{align-self:flex-start;border:0;background:none;color:#1F6F80;font:800 18px/1 Cairo,Tahoma,sans-serif;min-height:44px;padding:0 4px}
#tt .er{color:#A33B1A;font-weight:800}#ttPv{position:fixed;top:0;left:0;right:0;z-index:9500;pointer-events:none;background:#6B3FA0;color:#fff;font:700 13px/20px Cairo,Tahoma,sans-serif;text-align:center}
#cKind,#cSign{display:none!important}#ttTop{margin:0;border-radius:14px;background:#FFF1C2;color:#5C4300;font:800 17px/1.6 Cairo,Tahoma,sans-serif;text-align:center;padding:8px 10px}
#call.fam[data-now=live] #cSg .ws-stage{max-width:calc(22vh*420/369)!important}#call.fin #cHome{background:#1F7A4D!important;color:#fff!important;min-height:66px;font-size:22px}#call.fin #ttAgain{min-height:58px;font-size:19px;background:#fff;color:#13262F}#call:not(.fin) #ttAgain{display:none}`;
if(PV)css.textContent+='#call{padding-top:20px}';document.head.appendChild(css);
document.body.insertAdjacentHTML('beforeend','<div id="tt" role="main"><div class="in" id="ttIn"></div></div>'+(PV?'<div id="ttPv">معاينة: لا نتصل بأحد، ولا نحفظ الإجابات</div>':''));
const show_=h=>{const t=g('tt');t.classList.remove('hidden');g('ttIn').innerHTML=(PV?'<div style="height:8px"></div>':'')+h;t.scrollTop=0;document.body.dataset.tt='1'},hide=()=>g('tt').classList.add('hidden');
const logo='<div class="logo"><img src="icon-192.png" alt="">بدالك</div>',N=n=>n===2?'مكالمتان':n===1?'مكالمة واحدة':'';
const ask=async(op,x)=>{const d=await postJSON(URLF,Object.assign({op},x||{}),12000);if(d&&d.open!==undefined)me=Object.assign(me,d);if(me.talked>called)called=me.talked;return d};

function wait(){show_(logo+'<div class="sp"></div><p style="text-align:center">لحظة...</p><div class="sp"></div>')}
function net(again){show_(logo+'<div class="sp"></div><h1>📶 الإنترنت ضعيف</h1><p>تأكد من الإنترنت، ثم اضغط الزر.</p><button class="go" id="ttNet">حاول مرة أخرى</button><div class="sp"></div>');g('ttNet').onclick=()=>{wait();again()}}
function shut(){if(me.bad)return show_(logo+'<div class="sp"></div><h1 style="text-align:center">❓ اللينك غير صحيح</h1><p style="text-align:center">اطلبه مرة أخرى ممن أرسله لك.</p><div class="sp"></div>');show_(logo+'<div class="sp"></div><h1 style="text-align:center">'+(me.ended?'🙏 انتهت التجربة':'⏳ التجربة لم تبدأ بعد')+'</h1><p style="text-align:center">'+(me.ended?'شكرًا لك.':'سنخبرك عندما تبدأ.')+'</p><div class="sp"></div>')}

function first(){show_(logo+`<h1>جرّب مكالمة مع بدالك</h1>
<div class="st"><div><span>✍️</span>أنت تكتب.</div><div><span>🔊</span>بدالك يقول كلامك بصوت.</div><div><span>💬</span>ترى الرد مكتوبًا.</div></div>
<div class="note">📞 المكالمة حقيقية. الصوت ذكاء اصطناعي، ويقول ذلك في البداية.</div>
<button type="button" class="ck" role="checkbox" aria-checked="false" id="ttAge"><i>✓</i>عمري 18 سنة أو أكثر</button>
<button type="button" class="ck" role="checkbox" aria-checked="false" id="ttYes"><i>✓</i>أوافق على التجربة، وعلى استخدام إجاباتي بدون اسمي</button>
<details><summary>ماذا يحدث لكلامي؟</summary><p>ما تكتبه يذهب إلى ذكاء اصطناعي يرتّب الجملة، ثم إلى شركة الاتصالات لتُقال بصوت. الرد يصلك مكتوبًا بنفس الطريق.</p><p>لا نسجّل الصوت. نمسح الكلام والأسماء من خادمنا خلال دقيقتين من نهاية المكالمة. قد تحتفظ به شركة الاتصالات حسب سياستها، وخدمة الذكاء الاصطناعي 30 يومًا على الأكثر.</p><p>لا نحفظ مع إجاباتك اسمًا ولا رقمًا. التجربة اختيارية، ويمكنك أن تتوقف في أي وقت.</p></details>
<div class="sp"></div><button class="go" id="ttGo" disabled>ابدأ</button>`);
 const up=()=>{g('ttGo').disabled=!(g('ttAge').getAttribute('aria-checked')==='true'&&g('ttYes').getAttribute('aria-checked')==='true')};
 ['ttAge','ttYes'].forEach(i=>g(i).onclick=()=>{g(i).setAttribute('aria-checked',g(i).getAttribute('aria-checked')==='true'?'false':'true');buzz([30]);up()});
 g('ttGo').onclick=async()=>{g('ttGo').disabled=true;try{await ask('agree',{adult:1,agree:1});if(!me.open)return shut();before()}catch(e){net(first)}}}

function before(){if(!(me.left>0))return me.answered?thanks():quiz();
 show_((called?'':logo)+`<h1>اتصل بشخص تعرفه</h1><p>اسأله أولًا في رسالة: هل توافق على مكالمة من بدالك؟ الرقم سيظهر له من أمريكا.</p>
<p>ماذا تجرّب؟</p><div class="two"><button type="button" class="big" data-i="chat" aria-pressed="${idea==='chat'}"><span>💬</span>كلام عادي</button><button type="button" class="big" data-i="ph" aria-pressed="${idea==='ph'}"><span>💊</span>هو يمثّل الصيدلي</button></div>
<div class="note">⛔ لا تطلب من محل حقيقي. ولا تتصل برقم طوارئ.</div>
<p>⏱️ لك ${N(me.left)}. المكالمة 3 دقائق على الأكثر.</p><p class="er hidden" id="ttEr"></p>
<div class="sp"></div><button class="go" id="ttCall">📞 اكتب الرقم واتصل</button>${me.answered?'':'<button class="alt" id="ttSkip">أجب عن الأسئلة بدون مكالمة</button>'}`);
 g('tt').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{idea=b.dataset.i;buzz([30]);g('tt').querySelectorAll('[data-i]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
 g('ttCall').onclick=form;if(g('ttSkip'))g('ttSkip').onclick=quiz}

function form(){hide();callOpen();const k=document.querySelector('#cKind [data-m=fam]');if(k)k.onclick();
 if(!g('ttTop')){g('cSetup').insertAdjacentHTML('afterbegin','<p id="ttTop"></p>');g('cHome').insertAdjacentHTML('afterend','<button class="btn" id="ttAgain">📞 مكالمة أخرى</button>');g('ttAgain').onclick=()=>{CL=null;before()}}
 g('ttTop').textContent=idea==='ph'?'💊 اطلب من صديقك أن يمثّل الصيدلي':'💬 كلام عادي مع شخص تعرفه';
 g('fFirst').placeholder=idea==='ph'?'مثلًا: عندكم دواء للصداع؟ وبكم؟':'مثلًا: كيف حالك؟ أنا أجرّب بدالك';
 document.querySelectorAll('#call input,#call textarea').forEach(e=>e.setAttribute('autocomplete','off'));
 g('cBack').onclick=()=>{if(live()){g('cEnd').click();return}CL=null;before()};g('cHome').onclick=after}
const after=()=>{CL=null;me.answered?(me.left>0?before():thanks()):quiz()};

/* the call's end: the server says how many calls are left (a call that was not answered or that dropped is not counted) */
const cf=callFinish;callFinish=function(){const talk=!!(CL&&CL.liveAt),r=cf.apply(this,arguments);if(talk)called++;g('cHome').textContent=me.answered?'تمام':called?'✅ أجب عن 6 أسئلة قصيرة':'أجب عن 5 أسئلة قصيرة';g('cHome').onclick=after;g('cAgain').classList.add('hidden');
 const b=g('ttAgain');b.classList.add('hidden');setTimeout(async()=>{try{await ask('me')}catch(e){}b.classList.toggle('hidden',!(me.open&&me.left>0))},1500);return r};
const s0=show;show=function(id){if(id!=='call'&&id!=='signs'&&!live()){if(window.TT_UP)before();return}return s0.apply(this,arguments)};
window.onbeforeunload=e=>{if(live()){e.preventDefault();return''}};
window.addEventListener('pagehide',e=>{if(live()&&!e.persisted)fetch(URLF,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({k:API_K,op:'end',how:'now',cid:CL.cid})})});

/* ---------- the questions: one on each screen ---------- */
const Q=[
 {k:'worked',q:'هل نجحت المكالمة؟',when:()=>called>0,o:[['yes','✅','نعم'],['help','🤝','نعم، بمساعدة'],['no','❌','لا']]},
 {k:'easy',q:'هل استخدام بدالك سهل؟',o:[['5','😀','سهل جدًا'],['4','🙂','سهل'],['3','😐','متوسط'],['2','🙁','صعب'],['1','😣','صعب جدًا']]},
 {k:'again',q:'هل تستخدمه مرة أخرى؟',o:[['yes','👍','نعم'],['maybe','🤔','ربما'],['no','👎','لا']]},
 {k:'fix',q:'ما أول شيء نحسّنه؟',o:[['sign','🤟','لغة إشارة أكثر'],['words','🔤','كلام مكتوب أسهل'],['fast','⚡','رد أسرع'],['screen','📱','شاشة أبسط']],line:1},
 {k:'age',q:'كم عمرك؟',o:[['18-30','','18 إلى 30'],['31-54','','31 إلى 54'],['55+','','55 أو أكثر']]},
 {k:'hear',q:'هل أنت أصم أم ضعيف السمع؟',o:[['deaf','🤟','أصم'],['hoh','🦻','ضعيف السمع']]}];
function quiz(){const L=Q.filter(q=>!q.when||q.when());let i=0;A={calls:called};
 const draw=()=>{const q=L[i];show_(`<button class="bk" id="ttBk">→ رجوع</button><div class="dots" aria-label="${i+1} من ${L.length}">${L.map((x,n)=>`<i class="${n<=i?'on':''}"></i>`).join('')}</div><h1>${q.q}</h1>
<div class="rows">${q.o.map(o=>`<button type="button" class="row" data-v="${o[0]}" aria-pressed="${A[q.k]===o[0]}">${o[1]?'<span>'+o[1]+'</span>':''}${o[2]}</button>`).join('')}</div>
${q.line?`<p>تريد أن تقول شيئًا؟ (اختياري)</p><textarea id="ttLine" maxlength="200" rows="2" placeholder="بدون اسم أو رقم هاتف"></textarea>`:''}<p class="er hidden" id="ttEr"></p><div class="sp"></div><button class="go" id="ttNx" ${A[q.k]?'':'disabled'}>${i===L.length-1?'أرسل':'التالي'}</button>`);
  if(q.line)g('ttLine').value=A.line||'';const keep=()=>{if(q.line)A.line=g('ttLine').value.trim().slice(0,200)};
  g('ttBk').onclick=()=>{keep();if(i){i--;draw()}else if(me.left>0)before();else draw()};if(!i&&!(me.left>0))g('ttBk').style.visibility='hidden';
  g('tt').querySelectorAll('.row').forEach(b=>b.onclick=()=>{A[q.k]=b.dataset.v;buzz([30]);g('tt').querySelectorAll('.row').forEach(x=>x.setAttribute('aria-pressed',x===b));g('ttNx').disabled=false});
  g('ttNx').onclick=async()=>{keep();if(i<L.length-1){i++;draw();return}g('ttNx').disabled=true;g('ttNx').textContent='لحظة...';
   try{await ask('answer',{a:A});me.answered=true;thanks()}catch(e){g('ttNx').disabled=false;g('ttNx').textContent='أرسل';const r=g('ttEr');r.textContent='الإنترنت ضعيف. اضغط أرسل مرة أخرى.';r.classList.remove('hidden')}}};draw()}
function thanks(){show_(logo+`<div class="sp"></div><h1 style="text-align:center;font-size:34px">🙏 شكرًا لك</h1><p style="text-align:center">وصلت إجاباتك. رأيك يساعدنا أن نجعل بدالك أسهل.</p><div class="sp"></div>${me.open&&me.left>0?`<button class="alt" id="ttMore">📞 لك ${N(me.left)}. اتصل</button>`:''}`);if(g('ttMore'))g('ttMore').onclick=before}

async function start(){try{await ask('me')}catch(e){if(e&&e.status===403){me.open=false;me.bad=true;return shut()}return net(start)}
 if(!me.open)return shut();if(me.answered)return thanks();if(me.agreed)return before();first()}
wait();const go=()=>setTimeout(()=>{window.TT_UP=1;start()},500);document.readyState==='complete'?go():addEventListener('load',go);
})();
