/* ================= the live call screen that never scrolls (Mohamed's typed yes to the picture, 30 Dec 2026) =================
   At the association trial the testers kept scrolling up and down in a call to find the answer and the place to reply. So while someone is on
   the line every part has its own fixed place: the other side's latest words on top (big; a long sentence gets smaller, then scrolls only
   inside its own box), under them the same meaning in simple fusha, then a small sign clip, and the reply area at the bottom.
   The whole talk is on a page of its own behind «الكلام السابق».
   This file only lays out what index.html (callBuild, callDraw, callReply, callNow...) and family.js already draw: no rule of a call changes.
   Ringing and ended screens stay as they were. Way back: take the script line out of index.html and sw.js. */
(function(){
const F=id=>document.getElementById(id),S=()=>F('call'),live=()=>!!(CL&&!CL.over&&S()&&S().classList.contains('fx')),seen=e=>!!e&&!e.classList.contains('hidden');
/* the fusha line comes from our server (Claude). Off until its address is live: with no server nothing is asked for and no empty place is kept. */
const FUS={on:false,url:API_BASE+'wasl-call-fusha'};window.WaslFusha=FUS;
Object.assign(EN,{'دورك الآن: اختر أو اكتب':'Your turn: choose or type','أنت قلت':'You said','نعم، موافق':'Yes, I agree','لا، شكرًا':'No, thank you','نعم':'Yes','أعد الكلام':'Say it again','رد بالإشارة':'Reply in sign','انتظر لحظة':'One moment','اكتب لي رسالة':'Send me a text','اتصل لاحقًا':'Call me later',
'اكتب ردك هنا':'Type here','الكلام السابق':'Earlier talk','رجوع إلى المكالمة':'Back to the call','نُرسل ردك...':'Sending your reply...','بدالك يقوله الآن':'Badalak is saying it now','قاله بدالك':'Badalak said it','انتظر الرد. سيظهر في الأعلى، في نفس المكان.':'Wait for the answer. It will show at the top, in the same place.',
'لم يصل ردك. حاول مرة أخرى.':'Your reply was not sent. Try again.','بالفصحى':'In formal Arabic','كلام جديد':'New words','بدالك يحتاج قرارك الآن':'Badalak needs your decision now','اضغط للرجوع إلى المكالمة':'Press to go back to the call','باقي الكلام':'More words','إشارة':'Sign','حسنًا':'OK',
'في انتظار كلام الطرف الآخر...':'Waiting for the other person to speak...','{x} يقول الآن':'{x} says now','{x} تقول الآن':'{x} says now','الطرف الآخر يقول الآن':'The other person says now','المتصل يقول الآن':'The caller says now','أن يقول بدالك: {x}':'Badalak may say: {x}','لا تقل: {x}':'Do not say: {x}','لا، انتظر':'No, wait',
'الكلام من أول المكالمة':'The talk from the start of the call','كلام الطرف الآخر':'The other person\'s words',
'أيوه، موافق':'Yes, I agree','لأ، شكرًا':'No, thank you','ممكن حضرتك تكلمني في وقت تاني؟':'Could you call me another time?'});
Object.assign(GU,{'أيوه، موافق':'إيه، موافق','لأ، شكرًا':'لا، شكرًا'});
Object.assign(IC,{again2:'<path d="M20 11a8 8 0 1 0-2.300 5.700"/><path d="M20 4v7h-7"/>',older:'<path d="M4 5h16M4 11h16M4 17h10"/>'});

/* ---------- looks. § = the call screen while someone is on the line ---------- */
const css=document.createElement('style');css.textContent=`
#fxR,.fxmid{display:contents}#fxT,#fxQ,#fxS,#fxB,#fxW,#fxF,#fxMore,#fxN,#fxSg{display:none}#call:not(.fx) #cOld,#call:not(.hist) #fxBack{display:none!important}
§{--fxp:12px}
§ #cBody{overflow:hidden;padding:10px var(--fxp) 0;display:flex;flex-direction:column;gap:0;min-height:0}
§ #cLive{flex:1 1 0;min-height:0;display:flex!important;flex-direction:column;gap:10px!important;padding:0!important}
§ .top{padding:calc(8px + env(safe-area-inset-top)) 16px 8px;min-height:62px}§:not(.tail) .top .back,§ .cnow .ci2{display:none}§ .cnow b{font-size:21px}§ .cnow small{font-size:15px}
§ .state,§ .cring,§ #cNew,§ #cQuick,§ #cSum,§ #cSosA,§ #cRcp,§ .cact,§ #cSign,§ #cWrite{display:none!important}
/* the other side's words */
§ #cHeardB{flex:1 1 0;min-height:96px;background:#fff;color:#13262F;border:0;border-radius:16px;padding:8px 14px 10px;display:flex;flex-direction:column;position:relative;overflow:hidden}
§ #cHeardB>small{color:#8A4310;font-size:15px;font-weight:700;line-height:1.5;flex:none}
§ #fxWrap{flex:1 1 0;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
§ #cHeard{margin:0;font-size:var(--fxf,30px)!important;font-weight:800;line-height:1.42;max-height:none!important;overflow:visible;overflow-wrap:anywhere}§ .fxl{display:block}§ .fxl+.fxl{margin-top:.18em}§.entop .fxl{display:flex;flex-direction:column}§.entop .fxl .cen{order:-1;margin:0}
§ #cHeard:empty+#fxW{display:block;margin:6px 0 0;font-size:20px;font-weight:700;color:#46575E}
§ #cCards{margin:6px 0 0;gap:6px}§ #cCards:empty{display:none}§ #cCards .pcard{flex:0 1 auto;min-width:0;max-width:100%;flex-direction:row;gap:6px;padding:3px 10px;border:2px solid var(--cc,#13262F);border-radius:12px}§ #cCards .pcard svg{width:22px;height:22px;flex:none}§ #cCards .pcard b{font-size:18px}§ #cCards .pcard small{color:#3D4D54;font-size:13px}
§ #fxF.on{display:block;border-top:2px solid #E3D8C8;margin-top:7px;padding-top:4px;font-size:calc(19px*min(var(--fz),1.2));font-weight:600;line-height:1.5}§ #fxF small{display:block;color:#8A4310;font-size:14px;font-weight:700;line-height:1.5}§ #fxF.wait{visibility:hidden}
§ #cHeard .mdt{font-size:16px;margin-top:6px;padding:6px 10px}
§.more #fxMore{display:flex;position:absolute;inset-inline:14px;bottom:0;height:48px;align-items:flex-end;justify-content:center;padding:0 0 6px;border:0;background:linear-gradient(rgba(255,255,255,0),#fff 46%);color:#8A4310;font:800 15px/1.4 Cairo,Tahoma,sans-serif;gap:6px}
§ #cHeardB.fxnew{box-shadow:0 0 0 4px #FFA64D}
/* the sign: a small clip, its word, and two buttons */
§ #cSg{flex:none;margin:0}§ #cSg .ws:not(.full){margin:0;padding:8px;border-radius:16px;grid-template-columns:auto minmax(0,1fr) 92px;grid-template-areas:"stage cap ctl";grid-template-rows:1fr;column-gap:10px;row-gap:0;align-items:center}
§ #cSg .ws:not(.full) .ws-stage{width:calc(var(--fxs,104px)*1.138);height:var(--fxs,104px);max-width:none;aspect-ratio:auto;justify-self:start}
§ #cSg .ws:not(.full) .ws-stage video{inset:auto;left:0;top:0;width:128.572%;height:auto;aspect-ratio:9/16;object-fit:cover;transform:translate(-8.333%,-32.292%)}
§ #cSg .ws:not(.full) .ws-seq,§ #cSg .ws:not(.full) [data-a=rate],§ #cSg .ws:not(.full) [data-a=stop]{display:none}
§ #cSg .ws:not(.full) .ws-cap{font-size:clamp(19px,5.6vw,24px);align-self:center;line-height:1.3;min-height:0}
§ #cSg .ws:not(.full) .ws-ctl{grid-template-columns:1fr;gap:6px}§ #cSg .ws:not(.full) .ws-ctl button{min-height:48px;font-size:15px;background:#2C444F;order:2}§ #cSg .ws:not(.full) .ws-ctl [data-a=big]{order:1}§ #cSg .ws:not(.full) .ws-ctl button span{display:none}
§ #cSg .ws-card .ic{font-size:30px}§ #cSg .ws:not(.full) .ws-card b{font-size:16px}§.nosg #cSg:not(:has(.full)){display:none!important}
/* the reply area */
§ #fxR{flex:0 0 auto;max-height:calc(100% - 112px);min-height:0;display:flex;flex-direction:column;gap:8px;background:#FBEFE2;color:#13262F;border-radius:16px;padding:6px 12px 10px;overflow:hidden}
§ #fxT{display:flex;align-items:center;gap:8px;margin:0;font-size:17px;font-weight:800;color:#8A4310;line-height:1.5;flex:none}§ #fxT i{flex:none;width:11px;height:11px;border-radius:50%;background:#1F7A4D}§ #fxT.think i{background:#C2570C;animation:pulse 1s infinite}§ #fxT.net{color:#A3201A}
§ #fxR[data-m=ask] #fxT,§ #fxR[data-m=hp] #fxT{font-size:18px}
§ #fxR .decide{border:0;background:none;padding:0;gap:8px;min-height:0!important;margin:0!important;color:#13262F}§ #fxR .decide:not(.hidden){display:flex;flex:0 1 auto}
§ #fxR .fxmid{display:flex;flex-direction:column;gap:6px;flex:0 1 auto;min-height:48px;overflow-y:auto}§ #fxR .fxmid>*{flex:none}§ #fxR .fxmid.cut{-webkit-mask-image:linear-gradient(#000 calc(100% - 26px),transparent);mask-image:linear-gradient(#000 calc(100% - 26px),transparent)}§ #fxR .cdet{gap:6px}§ #fxR .dr{padding:2px 10px;background:#fff;min-height:52px}§ #fxR .dw small{display:inline;font-size:14px;margin-inline-end:6px}§ #fxR .dw b{font-size:17px;line-height:1.35;display:inline}§ #fxR .dw i{font-size:15px}§ #fxR.det .q{font-size:17px}§ #fxR .cdet .dn{font-size:14px;color:#13262F}§ #fxR .q,§ #fxQ{font-size:calc(19px*min(var(--fz),1.2));font-weight:800;line-height:1.45;margin:0}
§ #fxR .okline{font-size:18px;margin:0;padding:8px 12px;border-radius:12px;background:#fff}§ #fxR .hpn{margin:0;font-size:15px;line-height:1.5}
§ #fxR .opts,§ #fxR #cOk .opts{display:grid;grid-template-columns:1fr;gap:8px;flex:none}§ #fxR .opts.fx2,§ #cHp .opts:has(button+button),§ #fxR #cOk .opts,§ #fxR .opts.two{grid-template-columns:1fr 1fr}
§ #fxR .opts button,§ #fxB button{min-height:52px;border:2px solid #13262F;border-radius:12px;background:#fff;color:#13262F;font:800 18px/1.25 Cairo,Tahoma,sans-serif;padding:4px 8px;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:8px;text-align:center}
§ #fxR .opts button .ri,§ #fxR .opts button .pi{width:24px;height:24px;font-size:20px;background:none;flex:none;display:flex;align-items:center;justify-content:center}§ #fxR .opts button .ri svg{width:22px;height:22px;stroke:currentColor}
§ #fxR .opts button.yes,§ #fxR #cOkYes,§ #fxR #cDetY,§ #fxR #cHpY{background:#1F7A4D;border-color:#1F7A4D;color:#fff}
§ #fxR .opts button.fxhide{display:none}
§ #fxB{display:grid;grid-template-columns:1fr 1fr;gap:8px;flex:none}§ #fxB svg{width:20px;height:20px;flex:none}§ #fxB.in{grid-template-columns:repeat(3,minmax(0,1fr))}§ #fxB.in button{font-size:16px;padding:4px;gap:5px}
§ #fxR[data-m=ask] #fxB .yn,§ #fxR[data-m=hp] #fxB,§ #fxR[data-m=note] #fxB,§ #fxR[data-m=sent] #fxB,§ #fxR[data-m=auto] #fxB,§ #fxR[data-m=end] #fxB{display:none}§ #fxR[data-m=ask] #fxB button{min-height:48px;font-size:17px}§ #fxR[data-m=ask].det #fxB{display:none}
§:not(.fam) #cType{display:flex!important;flex:none;gap:8px}§ #fxR[data-m=auto] #cType,§ #fxR[data-m=end] #cType{display:none!important}
§:not(.fam) #cType input:not([type=checkbox]){min-height:52px;border:2px solid #5F7178;border-radius:12px;background:#fff;color:#13262F;font-size:18px;padding:0 12px}§:not(.fam) #cType input::placeholder{color:#55656B;opacity:1}
§:not(.fam) #cSend{min-width:78px;min-height:52px;background:#13262F;color:#fff;border-radius:12px;font-size:18px}§ #fxR .csave{color:#13262F}
§.tight #fxB{display:none!important}§.incoming #fxSg,§.tight #fxSg{display:flex;align-items:center;justify-content:center;min-width:56px;min-height:52px;border:2px solid #13262F;border-radius:12px;background:#fff;color:#13262F;font-size:24px}
§ #cSaid{display:none}§.roomy #fxR[data-m=idle] #cSaid:not(.hidden){display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;background:none;color:#13262F;padding:0;font-size:15px;line-height:1.5;overflow:hidden}§ #cSaidT .car,§ #cSaidT .cen{display:inline;margin:0}§ #cSaidT .car:has(+.cen:not(:empty)){display:none}§ #cSaid b{display:inline;font-size:15px;opacity:1;color:#46575E;margin:0}§ #cSaid b::after{content:':\\00a0\\00a0'}
§ #fxR[data-m=ask] #fxQ:not(:empty){display:block;max-height:4.4em;overflow-y:auto}
§ #fxR[data-m=sent] #fxS{display:block}#fxS .fs{background:#1F7A4D;color:#fff;border-radius:14px;padding:8px 14px}#fxS .fs b{display:block;font-size:calc(23px*min(var(--fz),1.2));font-weight:800;line-height:1.4;max-height:4.2em;overflow-y:auto;overflow-wrap:anywhere}#fxS .fs span{display:flex;gap:6px;align-items:center;font-size:16px;font-weight:700;line-height:1.6}#fxS p{margin:8px 0 0;font-size:16px;font-weight:600;line-height:1.5}
§ #fxR[data-m=end] #fxT{justify-content:center;font-size:20px;min-height:76px;text-align:center}
§ #fxR[data-m=hp]>:not(#cHp):not(#fxT):not(#cType),§ #fxR[data-m=note]>:not(#cHp):not(#fxT):not(#cType),§ #fxR[data-m=sent]>.decide{display:none!important}
/* the two buttons at the bottom */
§ .tfoot{background:none;border:0;gap:10px;padding:10px var(--fxp) calc(12px + env(safe-area-inset-bottom));justify-content:stretch}
§ .tfoot button{flex-direction:row!important;min-height:56px!important;border-radius:14px!important;font-size:18px!important;font-weight:800!important;gap:8px!important;padding:4px 8px!important;color:#fff!important;white-space:nowrap}
§ .tfoot button>svg{width:24px!important;height:24px!important;padding:0!important;background:none!important;border-radius:0!important}
§ #cOld{display:flex;align-items:center;justify-content:center;flex:1 1 0!important;background:#2C444F!important}§ .tfoot .end{flex:1.18 1 0!important;background:#C92A20!important}
/* «الكلام السابق» */
§ #cLogBox{display:none}§.hist #cLive>:not(#cLogBox):not(#fxN){display:none!important}§.hist #cFamDock,§.hist #cOld{display:none!important}§.hist #fxBack{display:flex;align-items:center;justify-content:center;flex:1.6 1 0!important;background:#1F7A4D!important}
§.hist #cLogBox{display:flex;flex-direction:column;flex:1 1 0;min-height:0;background:#fff!important;color:#13262F!important;border-radius:16px;padding:8px 14px 12px;overflow:hidden}
§.hist #cLogBox::details-content{display:flex;flex-direction:column;flex:1 1 0;min-height:0}
§.hist #cLogBox summary{color:#8A4310!important;font-size:19px;font-weight:800;list-style:none;pointer-events:none;flex:none;padding:0 0 6px}
§.hist #cLog{flex:1 1 0;min-height:0;max-height:none;overflow-y:auto;overscroll-behavior:contain;margin:0;display:flex;flex-direction:column;gap:9px}
§.hist #cLog .msg{flex:none;max-width:none;width:100%;margin:0;align-self:stretch;border:0;border-radius:12px;padding:6px 12px 8px;font-size:calc(18px*min(var(--fz),1.25));font-weight:600;line-height:1.5;background:#E7EDEF!important;color:#13262F!important}§.hist #cLog .msg.h{background:#FBEFE2!important}§.hist #cLog .msg.u{background:#E3F2EA!important}§.hist #cLog .msg b{display:block;font-size:14px;font-weight:800;color:#46575E;opacity:1}§.hist #cLog .msg.fresh{box-shadow:0 0 0 3px #C2570C inset}
§.hist #fxN.on{display:flex;flex-direction:column;align-items:stretch;gap:2px;flex:none;border:3px solid #FFA64D;border-radius:16px;background:#fff;color:#13262F;padding:8px 14px;text-align:start;font:600 18px/1.45 Cairo,Tahoma,sans-serif;min-height:64px}#fxN b{font-size:16px;font-weight:800;color:#8A4310}#fxN span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:800;font-size:20px}#fxN small{font-size:15px;font-weight:700;color:#13262F}§.hist #fxN.on.dec{background:#FFA64D}§.hist #fxN.on.dec b{color:#13262F}
/* the keyboard is up: the other side's words stay above it, and only the box to type in stays below them */
§.kb #cSg:not(:has(.full)),§.kb .tfoot,§.kb #fxB,§.kb #cSaid,§.kb .chunt,§.kb .cauto,§.kb #fxS p,§.kb #cOpts,§.kb #cOk .opts,§.kb #cHp .opts{display:none!important}§.kb .top{min-height:44px;padding-block:4px}§.kb .cnow small{display:none}§.kb #cBody{padding:6px var(--fxp) 8px}§.kb #cLive{gap:6px!important}§.kb #fxR .fxmid{max-height:3.2em}§.kb #cHeardB{min-height:84px}§.kb #fxR.det .fxmid{max-height:none}§.kb #fxR.det #cOpts{display:grid!important}
/* the rows that some calls have on top */
§ .chunt,§ .cauto{flex:none}
/* a personal call: its own reply area is under the page already (family.js) */
§.fam #fxR{display:none}§.fam #fxR[data-m=hp],§.fam #fxR[data-m=note]{display:flex}§.fam #fxR[data-m=hp] #fxB{display:none}§.fam.fending #fxR{display:flex;margin-top:auto;padding:12px}§.fam.fending #fxR>:not(#cFamEnd){display:none!important}§.fam.fending #cHeardB,§.fam.fending #cSg{display:flex!important}§.fam.fending #cSg:not(:has(.full)){display:none!important}
§.fam #cFamDock.on{padding:10px 14px 2px;background:none}
@media (max-height:719px){§ #fxR.det #fxT{display:none}§{--fxs:84px}§ #cSg .ws:not(.full){padding:6px}§ #cSg .ws:not(.full) .ws-ctl{gap:4px}§ #cSg .ws:not(.full) .ws-ctl button{min-height:48px}§ #cBody{padding-top:8px}§ #cLive{gap:8px!important}§ .tfoot{padding-top:8px;padding-bottom:calc(8px + env(safe-area-inset-bottom))}§ .top{min-height:54px;padding-block:5px}§ #fxS p{display:none}§.fam #cFamDock.on{gap:6px;padding-top:8px}}
@media (max-height:699px){§{--fxs:58px}§ #cSg .ws:not(.full){grid-template-columns:auto minmax(0,1fr) 164px}§ #cSg .ws:not(.full) .ws-ctl{grid-template-columns:1fr 1fr}§ #cSg .ws:not(.full) .ws-ctl button{font-size:14px}§ #cSg .ws:not(.full) .ws-cap{font-size:18px}}
@media (min-height:800px){§{--fxs:118px}}
@media (max-width:350px){§ #fxR .opts button,§ #fxB button{font-size:16px}§ .tfoot button{font-size:16px!important}}
html.hc §§ #fxR,html.hc §§ #cHeardB{border:2px solid #000}
@media (prefers-reduced-motion:reduce){§ #fxT i{animation:none!important}}
`.replace(/html\.hc §§/g,'html.hc #call.fx.fx').replace(/§/g,'#call.fx.fx.fx[data-now]');document.head.appendChild(css);

/* ---------- the parts, added once when the call screen is built ---------- */
const mk=(tag,id,html,cls)=>{const e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;if(html)e.innerHTML=html;if(tag==='button')e.type='button';return e};
/* what a ready button says to the other side: the same sentences the app already says for these answers */
const REPEAT=()=>typeof repeatAsk==='function'?repeatAsk():'معلش، ممكن حضرتك تعيد الكلام تاني؟';
const BT=[['ok','نعم، موافق',()=>trH('أيوه، موافق'),'yn'],['x','لا، شكرًا',()=>trH('لأ، شكرًا'),'yn'],['again2','أعد الكلام',REPEAT,''],['hand','رد بالإشارة',null,'']];
const BI=[['ok','نعم',()=>trH('أيوه'),'yn'],['x','لا',()=>trH('لأ'),'yn'],['clock','انتظر لحظة',()=>trH('استنى لحظة من فضلك'),''],['again2','أعد الكلام',REPEAT,''],['msg','اكتب لي رسالة',()=>trH('ممكن تبعتلي رسالة مكتوبة على الرقم ده؟'),''],['phone','اتصل لاحقًا',()=>trH('ممكن تتصل بعدين؟'),'']];
function buttons(){const B=F('fxB'),k=CL&&CL.incoming?'in':'out';if(B.dataset.k===k)return;B.dataset.k=k;const L=k==='in'?BI:BT;B.className=k==='in'?'in':'';B.innerHTML=L.map(b=>`<button type="button" class="${b[3]}">${svgI(b[0])}<span>${esc(tr(b[1]))}</span></button>`).join('');
 B.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{buzz([30]);if(!L[i][2]){F('cSign').click();return}
  if(L[i][2]===REPEAT&&CL)CL.p=null; // asking to hear it again answers nothing: it must not be written in the receipt as an answer
  say(tr(L[i][1]),L[i][2]())})}
let LABEL='';function say(label,text){LABEL=label;callReply('typed',text)}
const cb=callBuild;callBuild=function(){const r=cb.apply(this,arguments);if(F('fxR'))return r;
 const R=mk('div','fxR');let n=F('cHp');n.before(R);while(n){const x=n.nextSibling,end=n.id==='cType';R.appendChild(n);if(end)break;n=x}
 R.prepend(mk('h4','fxT','<i aria-hidden="true"></i><span></span>'),mk('p','fxQ'));
 F('cType').before(mk('div','fxS'),mk('div','fxB'));
 const sg=mk('button','fxSg','<span aria-hidden="true">🤟</span>');sg.setAttribute('aria-label',tr('رد بالإشارة'));sg.onclick=()=>{buzz([30]);F('cSign').click()};F('cSend').after(sg);
 const mid=mk('div','', '','fxmid');F('cQ').before(mid);mid.append(F('cQ'),F('cMed'),F('cDet'));const m2=mk('div','','','fxmid');F('cOkQ').before(m2);m2.append(F('cOkQ'),F('cOkT'));
 const w=mk('div','fxWrap');F('cHeard').before(w);w.append(F('cHeard'),mk('p','fxW',esc(tr('في انتظار كلام الطرف الآخر...'))),F('cCards'),mk('div','fxF'));w.setAttribute('tabindex','0');w.setAttribute('role','group');w.setAttribute('aria-label',tr('كلام الطرف الآخر'));
 F('cHeardB').append(mk('button','fxMore','<span aria-hidden="true">⌄</span>'+esc(tr('باقي الكلام'))));F('fxMore').onclick=()=>{w.scrollBy({top:Math.max(60,w.clientHeight-50),behavior:'smooth'})};w.addEventListener('scroll',more,{passive:true});
 F('cLive').prepend(mk('button','fxN'));F('fxN').onclick=()=>hist(false);
 F('cFoot').prepend(mk('button','cOld',svgI('older')+esc(tr('الكلام السابق'))),mk('button','fxBack',esc(tr('رجوع إلى المكالمة'))));F('cOld').onclick=()=>hist(true);F('fxBack').onclick=()=>hist(false);
 if(window.ResizeObserver){const o=new ResizeObserver(()=>{if(live())fit()});o.observe(F('cHeardB'))}
 F('cIn').addEventListener('focus',()=>{const p=CL&&CL.p,d=live()&&detOf(p);if(d&&!d.have.length&&!CL.detK)detTick(d.all[0]);setTimeout(view,250)});F('cIn').addEventListener('blur',()=>setTimeout(view,250));
 const take=F('cTake').onclick;F('cTake').onclick=function(){const r=take.apply(this,arguments);if(live()){F('cIn').blur();paint()}return r};
 const send=F('cSend').onclick;F('cSend').onclick=function(){const had=!!F('cIn').value.trim(),r=send.apply(this,arguments);if(live()&&had)F('cIn').blur();return r};
 return r};

/* ---------- on and off: only from the moment someone answers until the call is closed ---------- */
function set(on){const s=S();if(!s)return;const was=s.classList.contains('fx');s.classList.toggle('fx',on);s.classList.toggle('tail',on&&!!CL.tail);s.classList.toggle('incoming',on&&!!CL.incoming);
 if(on===was)return;if(on){buttons();F('cLogBox').open=false;F('cBody').scrollTop=0;const l=F('cLive');if(l)l.style.paddingBottom='';clear();return}
 ['hist','kb','more','nosg','roomy','tight','entop'].forEach(c=>s.classList.remove(c));s.style.height=s.style.top=s.style.bottom='';F('cHeard').style.removeProperty('--fxf');F('fxN').className='';F('fxR').className='';const f=document.querySelector('#cSg .ws.full');if(f)full(false);if(CL&&!CL.fam&&!CL.incoming)F('cLogBox').open=true}
function clear(){F('fxF').className='';F('fxF').innerHTML='';F('cHeard').dataset.k='';F('fxN').className=''}
const cn=callNow;callNow=function(st,d){const r=cn.apply(this,arguments),s=S();if(s&&F('fxR'))set(!!CL&&!CL.over&&(s.dataset.now==='live'||!!CL.tail));return r};
function full(on){const w=document.querySelector('#cSg .ws');if(!w||w.classList.contains('full')===on)return;const b=w.querySelector('[data-a=big]');if(b)b.click()}

/* nothing moves under the user's finger here, so the two helpers that move the old scrolling page rest */
const sb=showBox;showBox=function(id){if(live()&&S().contains(F(id)))return;return sb.apply(this,arguments)};
const ch=cardHold;cardHold=function(fn){return live()?fn():ch.apply(this,arguments)};
const cw=callWho;callWho=function(){const r=cw.apply(this,arguments),L=F('cHeardLab');if(!L||!CL||CL.fam||CL.sos)return r;
 if(CL.incoming){L.textContent=tr('المتصل يقول الآن');return r}const w=callName();L.innerHTML=w&&!/^\+?[\d ]+$/.test(w)?esc(tr(/^\S+ة(\s|$)/.test(w)?'{x} تقول الآن':'{x} يقول الآن',{x:w})):esc(tr('الطرف الآخر يقول الآن'));return r};

/* ---------- the other side's words ---------- */
/* one turn can reach us as two or three sentences: they stay together until somebody else speaks */
function turn(L){let i=L.length-1;while(i>=0&&L[i].r!=='callee')i--;const e=i;while(i>=0&&L[i].r==='callee')i--;if(e<0)return[];const g=L.slice(i+1,e+1),now=clock(),A=CL.fxAt=CL.fxAt||{};g.forEach(l=>{A[l.t]=A[l.t]||now});let k=g.length-1;while(k>0&&A[g[k].t]-A[g[k-1].t]<9000&&g.length-k<4)k--;return g.slice(k)}
const callees=()=>CL.lines.filter(l=>l.r==='callee');
function words(){let g=turn(CL.lines);const p=F('cHeard'),w=F('fxWrap');if(!g.length)return;const drop=(p._drop&&p._drop.at===g[g.length-1].t)?p._drop.n:0;if(drop)g=g.slice(-drop);put(g);
 if(g.length>1&&!S().classList.contains('hist'))while(g.length>1&&w.scrollHeight-(F('fxF').classList.contains('wait')?F('fxF').offsetHeight+7:0)>w.clientHeight+4){g=g.slice(1);p._drop={at:g[g.length-1].t,n:g.length};put(g)}}
function put(g){const p=F('cHeard'),w=F('fxWrap'),k=JSON.stringify(g.map(l=>[l.t,l.m])),was=p.dataset.k||'';
 const html=g.map(l=>`<span class="fxl">${cenSlot(l.t,l.m)}</span>`).join('');if(p._h!==html||p.innerHTML!==p._d){p.innerHTML=html;p._h=html;p._d=p.innerHTML}
 if(k===was)return;p.dataset.k=k;const t=g.map(l=>l.t).join(' '),grew=!!p._t&&t.startsWith(p._t);p._t=t;fushaAsk(g,t);fit();
 if(!grew)w.scrollTop=0;more();
 if(was){const b=F('cHeardB');b.classList.add('fxnew');clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove('fxnew'),1600);if(S().classList.contains('hist'))note(g[g.length-1].t)}}
/* the largest size at which the words, and the line under them, fit their box; under the smallest one they scroll inside it */
function fit(){const s=S(),p=F('cHeard'),w=F('fxWrap'),b=F('cHeardB');if(!w||!w.clientHeight||s.classList.contains('hist'))return;const k=[w.clientHeight,w.clientWidth,p.dataset.k,F('fxF').className,F('fxF').textContent.length,p.querySelector('.cen:not(:empty)')?1:0,F('cCards').childElementCount,s.classList.contains('nosg')].join('|');if(w._k===k)return;
 const fz=Number(getComputedStyle(document.documentElement).getPropertyValue('--fz'))||1,min=Math.round(22*Math.min(fz,1.18)),max=Math.round(36*Math.min(fz,1.25)),over=()=>w.scrollHeight>w.clientHeight+1;let f=max;const same=w._w===p.dataset.k&&w._f;if(same&&!(w._f===min&&w._o))f=w._f; // the same words keep their size, unless they no longer fit
 const size=()=>p.style.setProperty('--fxf',f+'px');s.classList.remove('entop');size();while(over()&&f>min){f--;size()}if(over()&&p.querySelector('.cen:not(:empty)'))s.classList.add('entop');
 w._k=k;w._w=p.dataset.k;w._f=f;w._o=over();more()}
function more(){const w=F('fxWrap');if(w)S().classList.toggle('more',live()&&w.scrollHeight-(F('fxF').classList.contains('wait')?F('fxF').offsetHeight+7:0)-w.clientHeight-w.scrollTop>10)}
function cuts(){document.querySelectorAll('#fxR .fxmid').forEach(m=>{if(!m._c){m._c=1;m.addEventListener('scroll',cuts,{passive:true})}m.classList.toggle('cut',m.scrollHeight-m.clientHeight-m.scrollTop>9)})}

/* ---------- the same meaning in simple fusha ---------- */
const nz=t=>String(t||'').replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[ًٌٍَُِّْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase();
const NW={};[[1,'الواحده'],[2,'اثنا اثنتا اتنين اثنين اثنان اثنتين اثنتان التانيه الثانيه'],[3,'تلات تلاته ثلاث ثلاثه التالته الثالثه'],[4,'اربع اربعه الرابعه'],[5,'خمس خمسه الخامسه'],[6,'ست سته السادسه الساته'],[7,'سبع سبعه السابعه'],[8,'تمن تمان تمانيه ثمان ثماني ثمانيه التامنه الثامنه'],[9,'تسع تسعه التاسعه'],[10,'عشر عشره العاشره'],[11,'حداشر'],[12,'اتناشر اطناشر'],[13,'تلتاشر'],[14,'اربعتاشر'],[15,'خمستاشر خمسطاشر'],[16,'ستاشر'],[17,'سبعتاشر'],[18,'تمنتاشر'],[19,'تسعتاشر'],[20,'عشرين عشرون'],[30,'تلاتين ثلاثين ثلاثون'],[40,'اربعين اربعون'],[50,'خمسين خمسون'],[60,'ستين ستون'],[70,'سبعين سبعون'],[80,'تمانين ثمانين ثمانون'],[90,'تسعين تسعون'],[100,'ميه ميت مئه مائه'],[200,'ميتين مئتين مئتان مائتين مائتان'],[300,'تلتميه ثلاثمئه ثلاثمائه'],[400,'ربعميه اربعمئه اربعمائه'],[500,'خمسميه خمسمئه خمسمائه'],[600,'ستميه ستمئه ستمائه'],[700,'سبعميه سبعمئه سبعمائه'],[800,'تمنميه ثمانمئه ثمانمائه'],[900,'تسعميه تسعمئه تسعمائه'],[1000,'الف'],[2000,'الفين الفان'],[.5,'نص نصف النصف نصفا'],[.25,'ربع الربع ربعا'],[.33,'تلت ثلث الثلث ثلثا']].forEach(([n,w])=>w.split(' ').forEach(x=>NW[x]=n));
const DUO=/^(?:و|ب|ل|في)?(?:ال)?(ساعت|يوم|دقيقت|دقيق|اسبوع|شهر|جنيه|درهم|ريال|علبت|شريط|شريطت|حبت|قرص|مرت|سنت|فرع|نوع)(?:ين|ان)$/;
/* the numbers a sentence says, as values: «خمسة وعشرين» = 25, «ستة ونص» = 6.5, «ساعتين» = 2 */
function numsOf(t){const W=nz(t).replace(/(\d)[.,٫](\d)/g,'$1.$2').replace(/([^\d.:\s])(\d)/g,'$1 $2').split(/[^\p{L}\p{N}.:]+/u).map(w=>w.replace(/^\.+|\.+$/g,'')).filter(Boolean),out=[];let run=null;
 const val=w=>{if(/^\d+(\.\d+)?$/.test(w))return Number(w);if(/^\d+:\d+$/.test(w)){const a=w.split(':').map(Number);return a[0]+a[1]/60}const b=NW[w];if(b!=null)return b;const c=w.replace(/^(بال|لل|ال|ب|ل)/,'');return NW[c]!=null&&c!=='ست'&&c!=='ربع'?NW[c]:null};
 W.forEach((w,i)=>{if(w==='احد'&&/^عشر/.test(W[i+1]||'')){out.push(1);run=out.length-1;return}if(W[i-1]==='يوم'&&/^ال/.test(w)){run=null;return} // «يوم الأربع» is a day, not four
  const less=W[i-1]==='الا',and=/^و/.test(w)&&NW[w]==null?w.slice(1):'';let v=val(w);const j=v==null&&and?val(and):null;const du=DUO.exec(w);
  if(du){run=null;out.push(2);return}if(v==null&&j==null){if(w!=='الا'&&w!=='و')run=null;return}
  if(run!=null&&(j!=null||W[i-1]==='و'||less)){const x=j!=null?j:v;out[run]+=less?-x:x;return}
  if(run!=null&&v===100&&out[run]<10){out[run]*=100;return}if(run!=null&&v===1000){out[run]*=1000;return}if(run!=null&&v===10&&out[run]<10&&/^عشر/.test(w)){out[run]+=10;return}
  out.push(v!=null?v:j);run=out.length-1});return out.map(x=>Math.round(x*100)/100)}
const NEG=/(?:^|\s)[وف]?(?:مش|مو|مب|مفيش|مافيش|ليس|ليست|لم|لن|غير|بدون|بلاش|ممنوع|لا|لأ|لاء|ما|م[ء-ي]{2,}ش|خلص|خلصان|ناقص|نفد|نفدت|انته[يىت]?|انتهت)(?=[\s،,.؟!]|$)/;
const DAYS=[['today',/النهارده|انهارده|اليوم/],['tom',/(?<!بعد )(بكره|غدا)/],['tom2',/بعد (بكره|غد)/],['yes',/(?<!\p{L})(امبارح|امس)(?!\p{L})/u],...['السبت','الاحد','الاتنين|الاثنين','التلات|الثلاثاء','الاربع','الخميس','الجمعه'].map((d,i)=>['d'+i,new RegExp('(?:يوم )?(?:'+d+')(?=ا?[^\\p{L}]|ا?$|اء)','u')])],HALF=[['am',/صباح|الصبح|الفجر/],['pm',/مساء|بالليل|ليلا|المغرب|العصر|الضهر|الظهر/]];
/* shown only when it changes nothing that matters: the same numbers, the same day, the same yes or no, and every medicine or English word kept */
function fushaSafe(a,b,m){b=String(b||'').trim();if(!b||b.length>Math.max(90,a.length*2.4)||!/[ء-ي]/.test(b))return false;const s=x=>numsOf(x).sort((p,q)=>p-q).join(),A=nz(a),B=nz(b);if(s(a)!==s(b))return false;
 if((a.match(/[A-Za-z][A-Za-z\-]+/g)||[]).some(w=>!b.toLowerCase().includes(w.toLowerCase()))||(b.match(/[A-Za-z][A-Za-z\-]+/g)||[]).some(w=>!a.toLowerCase().includes(w.toLowerCase())))return false;
 if((m||[]).some(x=>x.h&&x.c!=='old'&&!B.includes(nz(x.h))))return false;
 if(DAYS.concat(HALF).some(([,r])=>r.test(A)!==r.test(B)))return false;const n=x=>NEG.test(nz(x).replace(/ (مفيش|لا) (مشكله|مانع|باس|شكر)/g,' ').replace(/ ولا يهمك/g,' ').replace(/ ولا (?=.*[?؟])/g,' او '));return n(' '+a)===n(' '+b)}
FUS.safe=fushaSafe;FUS.nums=numsOf;
const plain=t=>nz(t).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function fushaAsk(g,t){const f=F('fxF'),C=CL;f.className='';f.innerHTML='';if(!FUS.on||UI==='en'||C.fam||!/[ء-ي]/.test(t))return;C.fus=C.fus||{};const m=g.flatMap(l=>l.m||[]);
 const got=C.fus[t];if(got!=null){draw(got);return}
 if(t.length<=110){f.className='on wait';f.innerHTML='<small>.</small>'+esc(t)}clearTimeout(C.fusT);if((C.fusN||0)>=60)return;
 C.fusT=setTimeout(async()=>{if(CL!==C||C.over)return;C.fusN=(C.fusN||0)+1;let o='';try{const d=await postJSON(FUS.url,{text:t.slice(0,500),goal:String(C.goal||'').slice(0,200)},6000);o=String(d&&d.fusha||'').trim()}catch(e){}
  if(o&&(!fushaSafe(t,o,m)||plain(o)===plain(t)))o='';C.fus[t]=o;if(CL===C&&!C.over&&F('cHeard')._t===t)draw(o)},450);
 function draw(o){if(!o)return; // no line: its place stays empty until the next words, so what is being read does not jump
  f.className='on';f.innerHTML=`<small>${esc(tr('بالفصحى'))}</small>${nums(o)}`;more()}}

/* ---------- the reply area: one thing at a time ---------- */
const clock=()=>Date.now();
function mode(){const C=CL,h=F('cHp');if(C.tail||C.ending)return'end';if(seen(h))return F('cHpY')?'hp':'note';if(C.p||S().classList.contains('asking'))return'ask';if(C.auto)return'auto';if(C.fxS){if(sentOver(C))C.fxS=null;else return'sent'}return'idle'}
/* «أنت قلت» stays until the other side answers (or Badalak has said it and nobody answered for a while) */
function sentOver(C){const x=C.fxS,L=callees(),t=L.length?L[L.length-1].t:'',age=clock()-x.at;if(x.st==='go')return age>20000;if(!x.sd&&C.lines.filter(l=>l.r==='wasl').length>x.w)x.sd=clock();return((L.length!==x.n||t!==x.t)&&age>2500)||(x.sd&&clock()-x.sd>7000)||age>25000}
function paint(){if(!live())return;const C=CL,s=S(),R=F('fxR'),T=F('fxT'),was=R.dataset.m,m=mode(),st=F('cState').textContent,net=F('cDot').parentNode.classList.contains('net');R.dataset.m=m;
 const err=C.fxE&&clock()-C.fxE<6000,txt=err&&m!=='sent'?tr('لم يصل ردك. حاول مرة أخرى.'):net?st:m==='ask'||m==='hp'?tr('دورك الآن: اختر أو اكتب'):m==='sent'?tr('أنت قلت'):m==='note'?tr('بدالك'):st;
 T.lastElementChild.textContent=txt;T.className=(err||net?'net ':'')+(F('cDot').className.replace('dot','').trim());T.firstElementChild.style.display=m==='idle'||m==='auto'||m==='end'||net?'':'none';
 const d=m==='ask'?detOf(C.p):null;R.classList.toggle('det',!!(d&&d.have.length));
 const q=m==='ask'&&C.p&&C.p.type?(UI==='en'&&cenGet(C.p.q)||qf(C.p.q)||C.p.q||''):'';if(F('fxQ').textContent!==q)F('fxQ').textContent=q;
 const i=F('cIn');if(!C.detK&&!(C.p&&C.p.type)&&i.placeholder===tr('اكتب اللي عايز بدالك يقوله'))i.placeholder=tr('اكتب ردك هنا');
 if(m==='sent'){const x=C.fxS,said=C.lines.filter(l=>l.r==='wasl').length>x.w,k=[x.l,x.st,said].join('|');if(F('fxS').dataset.k!==k){F('fxS').dataset.k=k;F('fxS').innerHTML=`<div class="fs" role="status"><b>${esc(x.l)}</b><span>${x.st==='go'?'⏳ '+esc(tr('نُرسل ردك...')):'✓ '+esc(tr(said?'قاله بدالك':'بدالك يقوله الآن'))}</span></div><p>${esc(tr('انتظر الرد. سيظهر في الأعلى، في نفس المكان.'))}</p>`}}
 options();room();if((m!==was||C.fxPk!==C.pendKey)&&(m==='ask'||m==='hp')){full(false);if(s.classList.contains('hist'))note()}C.fxPk=C.pendKey}
/* the answers under a question: side by side when they are short, and no «I will type» button, since the box to type in is always there */
const YES=/^\s*(أيوه|ايوه|أيوة|نعم|إيه|ايه)[\s،,.!]*(موافق|تمام)?[\s.!]*$/,NO=/^\s*(لأ|لا|لاء)[\s،,.!]*(شكرًا|شكرا|مش موافق)?[\s.!]*$/,TYPE=/اكتب|هكتب|أكتب|بنفسي|\btype\b|\bwrite\b|myself/i;
/* The fixed questions to the user, in simple Arabic (30 Dec 2026). Our server sends them in Egyptian and still gets back the very answer it knows: only the
   words on this screen change, and only for these sentences. A question that Claude words by itself stays as it is, and so does all that is said to the place. */
const QF={'المكان عايز اسمك للطلب. تقول إيه؟':'المكان يطلب اسمك للطلب. ماذا تقول له؟','المكان عايز عنوانك للتوصيل. تكتبه؟':'المكان يطلب عنوانك للتوصيل. هل تكتبه؟','المكان عايز رقم تليفونك. تكتبه؟':'المكان يطلب رقم هاتفك. هل تكتبه؟','المكان هيكتب عنوانك للتوصيل. تكتبه؟':'المكان سيكتب عنوانك للتوصيل. هل تكتبه؟','المكان هيكتب عنوانك ورقم تليفونك للتوصيل. تكتبهم؟':'المكان سيكتب عنوانك ورقم هاتفك للتوصيل. هل تكتبهما؟','تحب الميعاد أنهي يوم؟':'أي يوم تفضّل للموعد؟','أقول إيه؟':'ماذا أقول؟','مش عايز أقول الاسم':'لا أريد ذكر الاسم','مش عايز أقول العنوان':'لا أريد ذكر العنوان','مش عايز أقول الرقم':'لا أريد ذكر الرقم','هكتب الاسم بنفسي':'سأكتب الاسم بنفسي','هكتب العنوان بنفسي':'سأكتب العنوان بنفسي','هكتب الرقم بنفسي':'سأكتب الرقم بنفسي','هكتب الرد بنفسي':'سأكتب الرد بنفسي'};
const qf=t=>{if(UI==='en')return'';t=String(t||'').replace(/\s+/g,' ').trim();const m=t.match(/^الحساب بالتوصيل ([0-9٠-٩.,٫]+) جنيه\. موافق؟$/);return m?`الحساب مع التوصيل ${m[1]} جنيه. هل توافق؟`:Object.hasOwn(QF,t)?QF[t]:''};
function asked(){const p=CL.p,t=p&&!p.ok&&qf(p.q);if(!t)return;const q=F('cQ'),i=F('cIn');if(q.textContent.trim()===String(p.q).trim())q.textContent=t;if(p.type&&i.placeholder===p.q)i.placeholder=t}
function options(){asked();const O=F('cOpts'),B=[...O.querySelectorAll('button')];if(!B.length||O.classList.contains('two')){O.classList.remove('fx2');return}const p=CL.p;
 B.forEach((b,i)=>{const o=(p&&p.o&&p.o[i])||b.textContent;b.classList.toggle('fxhide',TYPE.test(o)&&(B.length>1));const y=/^\s*(أيوه|ايوه|أيوة|نعم|موافق|تمام|yes|ok)/i.test(o);b.classList.toggle('yes',y);
  if(UI!=='en'&&!b.dataset.fx){b.dataset.fx='1';const t=b.lastChild,ag=/توافق|موافق|يناسبك|مناسب/.test(p&&p.q||'');if(t&&t.nodeType===3){if(YES.test(o))t.textContent=tr(ag?'نعم، موافق':'نعم');else if(NO.test(o))t.textContent=tr(ag?'لا، شكرًا':'لا');else if(qf(o))t.textContent=qf(o)}}});
 const v=B.filter(b=>!b.classList.contains('fxhide')),long=Math.max(...v.map(b=>b.textContent.trim().length));O.classList.toggle('fx2',v.length>1&&long<=(innerWidth<375?15:18))}
/* little height left: while a question waits, first the clip gives its place, then «أعد الكلام» (the sign button moves beside the box to type in) */
function room(){const s=S(),b=F('cHeardB');if(!b.clientHeight||s.classList.contains('kb'))return;const m=F('fxR').dataset.m,k=[m,innerHeight,F('cOpts').childElementCount,CL.pendKey||'',seen(F('cSg')),seen(F('cHp')),seen(F('cDecide')),seen(F('cOk')),F('cDecide').classList.contains('cenw')].join('|');if(s._r===k)return;s._r=k;s.classList.remove('nosg','roomy','tight');
 const w=F('fxWrap'),R=F('fxR'),q=m==='ask'||m==='hp'||m==='note',poor=()=>w.clientHeight<(q?90:80)||(q&&(R.scrollHeight>R.clientHeight+1||[...R.querySelectorAll('.fxmid')].some(x=>x.clientHeight&&x.scrollHeight>x.clientHeight+9)));
 if(poor()&&seen(F('cSg')))s.classList.add('nosg');if(q&&poor())s.classList.add('tight');s.classList.toggle('roomy',m==='idle'&&b.clientHeight>250);fit();cuts()}

const cr=callReply;callReply=async function(kind,text){const my=CL,lab=LABEL;LABEL='';if(!my||my.over||!live())return cr.apply(this,arguments);
 if(my.fam){if(kind==='typed'){F('cIn').value=text;F('cSend').click();return}return} // a personal call has its own way to speak
 let l=lab;if(!l)l=kind==='details'?tr('أن يقول بدالك: {x}',{x:detNames((my.p&&my.p.det||[]).filter(k=>DETS[k]))}):kind==='ok'?(F('cOkT').innerText||'').trim():kind==='no'?tr('لا، انتظر'):kind==='decision'&&/^مش عايز أقول/.test(text||'')&&(my.p&&my.p.det||[]).some(k=>DETS[k])?tr('لا تقل: {x}',{x:detNames((my.p&&my.p.det||[]).filter(k=>DETS[k]))}):kind==='decision'?shownOf(text):String(text||'');
 if(kind==='details'&&UI!=='en')l=tr('نعم')+'، '+l.replace(/^أن يقول بدالك/,'يقول بدالك');
 const L=callees();my.fxE=0;my.fxS={l,st:'go',n:L.length,t:L.length?L[L.length-1].t:'',w:my.lines.filter(x=>x.r==='wasl').length,at:clock()};my.p=my.p||null;const p=cr.apply(this,arguments);S().classList.remove('asking');const keep=my.p;my.p=null;paint();my.p=keep;await p;
 if(CL!==my||my.over||!my.fxS)return;if(F('cState').textContent===tr('مقدرتش أبعت. جرّب تاني.')){my.fxS=null;my.fxE=clock();if(kind==='typed'&&!lab&&!F('cIn').value)F('cIn').value=text}else{my.fxS.st='ok';my.fxS.at=clock()}paint()};
function shownOf(t){const b=[...F('cOpts').querySelectorAll('button')].find((x,i)=>CL.p&&CL.p.o&&CL.p.o[i]===t);return b?b.textContent.trim():String(t||'')}

/* the health question: its buttons stay in view, and the note after «لا» closes with one press */
const hc=hpCall;hpCall=function(){const r=hc.apply(this,arguments),b=F('cHp');if(!b||!F('cHpY')||b.querySelector('.fxmid'))return r;const wrap=()=>{const m=mk('div','','','fxmid');[...b.children].filter(x=>!x.classList.contains('opts')).forEach(x=>m.appendChild(x));b.prepend(m)};wrap();
 const n=F('cHpN'),no=n.onclick;n.onclick=function(){no.apply(this,arguments);wrap();const o=mk('div','','<button type="button" id="fxOk">'+esc(tr('حسنًا'))+'</button>','opts');b.appendChild(o);F('fxOk').onclick=()=>{buzz([30]);b.classList.add('hidden');paint()};paint()};return r};

/* ---------- «الكلام السابق» ---------- */
function hist(on){if(!live())return;buzz([30]);const s=S(),b=F('cLogBox');s.classList.toggle('hist',on);b.open=on;F('fxN').className='';F('cIn').blur();if(on){b.querySelector('.cl1').textContent=tr('الكلام السابق');const g=F('cLog');requestAnimationFrame(()=>{g.scrollTop=g.scrollHeight})}else{F('cLog').querySelectorAll('.fresh').forEach(x=>x.classList.remove('fresh'));s._r='';room();F('fxWrap')._k='';fit();more()}}
/* something happened while the old talk is open: it is said on top of the page, with the words, and one press goes back */
function note(t){const n=F('fxN'),dec=['ask','hp'].includes(F('fxR').dataset.m);if(!t&&!dec)return;const w=t||turn(CL.lines).slice(-1).map(l=>l.t).join('');n._w=w;n.className='on'+(dec?' dec':'');n.innerHTML=`<b>${esc(tr(dec?'بدالك يحتاج قرارك الآن':'كلام جديد'))}</b><span>${esc(UI==='en'&&cenGet(w)||w)}</span><small>${esc(tr('اضغط للرجوع إلى المكالمة'))}</small>`;const h=F('cLog').querySelectorAll('.msg.h');if(h.length)h[h.length-1].classList.add('fresh');buzz([120,60,120])}

const cd=callDraw;callDraw=function(d){const my=CL,g=F('cLog'),at=g&&g.scrollTop,r=cd.apply(this,arguments);if(!my||my!==CL||my.over||!live())return r;if(S().classList.contains('hist')&&g.scrollTop!==at)g.scrollTop=at;buttons();words();paint();return r};
const cs=callState;callState=function(){const r=cs.apply(this,arguments);if(live())paint();return r};
const cf=cenFillNow;cenFillNow=function(){const r=cf.apply(this,arguments);if(live()){const p=F('cHeard'),n=F('fxN'),e=n.className&&UI==='en'&&n._w&&cenGet(n._w);if(e)n.querySelector('span').textContent=e;p._d=p.innerHTML;fit();paint()}return r};

/* the sign clip comes or goes a moment after the words: the places are worked out again at once */
/* The word under the sign, in simple Arabic for any Arab reader (30 Dec 2026: the association asked for proper Arabic). Only the written word, only on this
   screen: the clip is chosen by its id as before, and nothing searches by this word. Not here = the library's own word already suits. */
const SW={WAIT:'انتظر','NOT-AVAILABLE':'غير موجود','THANK-YOU':'شكرًا',PLEASE:'من فضلك',OK:'حسنًا',YES:'نعم',NO:'لا',REPEAT:'مرة أخرى','NOT-UNDERSTAND':'لا أفهم',UNDERSTAND:'أفهم',SLOWLY:'ببطء','DONT-KNOW':'لا أعرف',FINISHED:'انتهى',WHERE:'أين؟',WHEN:'متى؟',WHAT:'ماذا؟',WHO:'من؟',WHY:'لماذا؟','HOW-MANY_HOW-MUCH':'كم؟','SPEAK-TO-PHONE':'تحدث إلى الهاتف',PRESCRIPTION:'وصفة طبية','AFTER-FOOD':'بعد الأكل',ALTERNATIVE:'بديل',DOCTOR:'طبيب',APPOINTMENT:'موعد',FEVER:'حرارة مرتفعة',PAIN:'ألم',HEAD:'رأس',TOOTH:'أسنان',BACK:'ظهر',EAR:'أذن',LEG:'ساق','HAND_ARM':'يد',DIZZY:'دوار',SICK_TIRED:'مريض',SCARED:'خائف',FINE_GOOD:'جيد',BUS:'حافلة','WANT-GO':'أريد الذهاب إلى','STOP-HERE':'توقف هنا',LEFT:'يسار',STRAIGHT:'إلى الأمام',WORK:'عمل',MOSQUE:'مسجد',TOILET:'حمام',WANT_NEED:'أريد',THIS:'هذا',EXPENSIVE:'غالٍ',ANOTHER:'واحد آخر',MONEY:'نقود','SMALL-CHANGE':'نقود صغيرة',CARD:'بطاقة بنكية',CASH:'نقدًا','MOBILE-WALLET':'محفظة الهاتف',PHOTOCOPY:'نسخة','COUNTER-WINDOW':'شباك','QUEUE_YOUR-TURN':'دورك',SIGNATURE:'توقيع','DISABILITY-CARD':'بطاقة الخدمات المتكاملة',2:'اثنان',3:'ثلاثة',8:'ثمانية',11:'أحد عشر',12:'اثنا عشر',13:'ثلاثة عشر',14:'أربعة عشر',15:'خمسة عشر',16:'ستة عشر',17:'سبعة عشر',18:'ثمانية عشر',19:'تسعة عشر',20:'عشرون',30:'ثلاثون',40:'أربعون',50:'خمسون',60:'ستون',70:'سبعون',80:'ثمانون',90:'تسعون',100:'مئة',200:'مئتان',500:'خمسمئة',TODAY:'اليوم',TOMORROW:'غدًا',YESTERDAY:'أمس',NOW:'الآن',MORNING:'صباحًا',NIGHT:'ليلًا',SUNDAY:'الأحد',MONDAY:'الاثنين',TUESDAY:'الثلاثاء',WEDNESDAY:'الأربعاء',HELP:'ساعدني',FIRE:'حريق',ACCIDENT:'حادث',ROBBED:'سُرقت',LOST:'تائه','CALL-MY-FAMILY':'اتصل بأهلي',ACCOUNT:'حساب بنكي',WITHDRAW:'سحب نقود',DEPOSIT:'إيداع',ATM:'صراف آلي','CARD-BLOCKED':'البطاقة موقوفة','DATA-BUNDLE':'باقة إنترنت',SIM:'شريحة',ELECTRICITY:'كهرباء',WATER:'ماء','NOT-WORKING':'لا يعمل',MENU:'قائمة الطعام','EAT-HERE':'الأكل هنا',TAKEAWAY:'طلب خارجي',WITHOUT:'بدون',SPICY:'حار',DELIVERY:'توصيل','FLOOR-FLAT':'الطابق','ORDER-LATE':'الطلب تأخر',DOWNSTAIRS:'انزل',CASHIER:'صندوق الدفع','PHONE-NUMBER':'رقم الهاتف'};
const sp=window.WaslSigns&&WaslSigns.play;if(sp)WaslSigns.play=function(items,el,o){if(!el||el.id!=='cSg')return sp.apply(this,arguments);o=o||{};const was=o.onStep;
 return sp.call(this,items,el,Object.assign({},o,{onStep(i,x){const w=el.__ws;if(live()&&UI!=='en'&&w){(w.S||[]).forEach((y,n)=>{const t=y.id!=null&&SW[y.id];if(!t||y.cap===t)return;y.cap=t;const c=w.seq.querySelector('[data-i="'+n+'"]');if(c)c.lastChild.textContent=t});if(x.id!=null&&SW[x.id]){w.cap.textContent=SW[x.id];w.stage.setAttribute('aria-label',SW[x.id])}}if(was)was(i,x)}}))};
const vd=vsDraw;vsDraw=function(){const r=vd.apply(this,arguments);if(live())room();return r};

/* ---------- the keyboard: the page ends where the keyboard starts ---------- */
let H0=0;function view(){const s=S(),v=window.visualViewport;if(!s||!live()){return}H0=Math.max(H0,innerHeight);const f=document.activeElement===F('cIn')||s.contains(document.activeElement)&&/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)&&document.activeElement.type!=='checkbox',z=v&&v.scale>1.05,h=v?v.height:innerHeight,kb=!!f&&!z&&h<H0-120;
 if(kb&&v&&v.height<innerHeight-60){s.style.height=v.height+'px';s.style.top=v.offsetTop+'px';s.style.bottom='auto'}else s.style.height=s.style.top=s.style.bottom='';
 if(s.classList.contains('kb')!==kb){s.classList.toggle('kb',kb);s._r='';if(kb)s.classList.remove('nosg','tight');if(!kb)room();F('fxWrap')._k='';fit()}}
if(window.visualViewport){visualViewport.addEventListener('resize',view);visualViewport.addEventListener('scroll',view)}
addEventListener('resize',()=>{if(!live())return;view();S()._r='';room();fit()});addEventListener('orientationchange',()=>{H0=0});
})();
