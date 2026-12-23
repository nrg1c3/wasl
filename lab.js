/* Preview branch only: when a page runs inside lab.html, its server and its camera come from that page (nothing leaves the browser). */
(function(){try{if(parent===window||!parent.LAB)return}catch(e){return}
var L=parent.LAB,name=window.name;var mem={};try{Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:function(k){return k in mem?mem[k]:null},setItem:function(k,v){mem[k]=String(v)},removeItem:function(k){delete mem[k]}}})}catch(e){}
try{localStorage.setItem('wasl_consent_counter2','1');sessionStorage.removeItem('wasl_counter')}catch(e){}
window.fetch=function(u,q){if(!/wasl-counter/.test(String(u)))return Promise.reject(new Error('off'));var r=L.srv.handle(JSON.parse(q.body));return Promise.resolve({ok:r.status<400,status:r.status,json:function(){return Promise.resolve(JSON.parse(JSON.stringify(r.body)))}})};
try{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:function(){return L.camera(name)}}})}catch(e){}
window.addEventListener('error',function(e){L.log('ERR '+name+': '+e.message)});
var B=window.BarcodeDetector;if(L.noDetector&&B)try{delete window.BarcodeDetector}catch(e){}
})();
