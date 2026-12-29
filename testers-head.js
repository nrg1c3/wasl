/* The testers' trial page, put first in its <head>: the page's storage is in memory only, the person's code stays in the address (so a refresh works),
   and the preview (?p=preview) answers from here with a made-up call: nobody is called and nothing is kept. */
(function(){var q=new URLSearchParams(location.search),p=q.get('p')||'',PV=p==='preview';window.TT={preview:PV};
var m={wasl_welcome:'true',wasl_ui:'"ar"',wasl_fam_ok:'3',wasl_jc:PV?'previewpreview00':/^[A-Za-z0-9]{12,40}$/.test(p)?p:'nocodenocode',wasl_consent_fam1:'true'};
var P={getItem:function(k){return Object.prototype.hasOwnProperty.call(this,k)?this[k]:null},setItem:function(k,v){this[k]=String(v)},removeItem:function(k){delete this[k]},clear:function(){for(var k in this)delete this[k]},key:function(i){return Object.keys(this)[i]||null}};Object.defineProperty(P,'length',{get:function(){return Object.keys(this).length}});
Object.keys(P).forEach(function(k){Object.defineProperty(P,k,{enumerable:false})});var L=Object.create(P),S=Object.create(P);for(var k in m)L[k]=m[k];S.wasl_intro='1';
Object.defineProperty(window,'localStorage',{value:L,configurable:true});Object.defineProperty(window,'sessionStorage',{value:S,configurable:true});
["pushState","replaceState"].forEach(function(k){var f=history[k].bind(history);history[k]=function(s,t,u){if(u==null)return f(s,t);var x=new URL(u,location.href);if(p&&x.pathname===location.pathname)x.searchParams.set('p',p);return f(s,t,x.href)}});
var F=window.fetch.bind(window),J=function(o,c){return Promise.resolve(new Response(JSON.stringify(o),{status:c||200,headers:{'Content-Type':'application/json'}}))};
var left=2,C=null,T=function(){return Date.now()},SAY=['أهلًا! أخبارك إيه؟','تمام الحمد لله. هنتقابل إمتى؟','ماشي، يوم الجمعة كويس. مع السلامة.'],PH=['أيوه موجود. العلبة بـ 45 جنيه.','مفتوحين لحد 11 بالليل.','تحت أمرك.'];
function st(){var t=T(),n=C.t0?t-C.t0:0,l=[];if(!C.end&&n>3000){l.push({a:3000,r:'wasl',t:'ألو، أنا صوت آلي بالذكاء الاصطناعي من بدالك، وبتكلم مكان '+(C.name||'صاحب الموبايل')+'.'});if(n>7500)l.push({a:7500,r:'callee',t:'أهلًا وسهلًا، اتفضل.'})}
 C.said.forEach(function(s,i){var a=s.at-C.t0;l.push({a:a,r:'user',t:s.t});if(n>a+1800)l.push({a:a+1800,r:'wasl',t:s.t});if(n>a+5200)l.push({a:a+5200,r:'callee',t:(/دوا|دواء|علبة|صداع|بكم|بكام/.test(C.said[0].t+s.t)?PH:SAY)[Math.min(i,2)]})});l.sort(function(x,y){return x.a-y.a});
 var u=Math.max(0,Math.round((n-3000)/1000));if(u>=180&&!C.end){C.end=1;C.up=1}
 return{ok:true,cid:C.cid,mode:'live',fam:1,state:C.end?'ended':n>3000?'active':'ringing',lines:C.end?C.last||[]:(C.last=l.map(function(x){return{r:x.r,t:x.t,k:[]}})),pending:null,limit:180,left:Math.max(0,180-u),duration:C.end?C.dur||(C.dur=u):0,up:!!C.up,held:false,more:false}}
window.fetch=function(u,o){var s=String(u&&u.url||u);if(s.indexOf('/webhook/')<0)return F(u,o);var b={};try{b=JSON.parse(o.body)}catch(e){}
 if(/wasl-register$/.test(s))return J({t:String(b.d||'testerphone')+'.20261230.00000000000000000000000000000000'});
 if(!/wasl-family$/.test(s))return J({},404); // the call uses the trial's own address only; signs come from the phone's own word list
 if(!PV)return F(u,o);
 if(b.op==='me'||b.op==='can')return J({ok:true,open:true,ended:false,agreed:false,answered:false,left:left,limit:180});if(b.op==='agree'||b.op==='answer')return J({ok:true,open:true,left:left});
 if(b.op==='start'){left=Math.max(0,left-1);C={cid:'f0000000000000000000'+left,t0:T(),said:[],name:(b.profile||{}).name};if(b.first)C.said.push({t:b.first,at:T()+9000});return J(st())}
 if(!C)return J({ok:false},404);if(b.op==='say')C.said.push({t:b.text,at:T()});if(b.op==='end'){st();C.end=1}return J(st())}})();
