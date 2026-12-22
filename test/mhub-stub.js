window.LumoraSite={info:function(){return '{"tv":true}'},hello:function(){setTimeout(function(){window.__lumoraT('T')},20)},req:function(t,id,op,a){parent.NLOG.push(['site',op,a]);if(t!=='T')return;var o=JSON.parse(a),R=function(x){window.__lumoraR(id,x)};if(op==='fetch'){parent.onMhub&&parent.__ask(function(ok){if(!ok)return R({error:'no',code:'permission_denied'});R({status:200,url:o.u,rd:false,h:{'content-type':'application/json'},b:btoa('{"ok":1}')})})}else if(op==='store'){var S=parent.__st=parent.__st||{};if(o[0]==='set')S[o[1]]=o[2];R(o[0]==='get'?(o[1] in S?S[o[1]]:null):null)}else R(null)}};
// window.mhub pour les sites mHub ouverts dans Lumora (API publique : mhub.mx/mhub-api.md).
// Le jeton arrive seulement dans le cadre principal : une publicite dans un cadre ne peut rien demander.
(function(){
if(window.mhub&&window.mhub.__lumora)return;var N=window.LumoraSite;if(!N)return;
var tk=null,q=[],w={},n=0,D=document,V='__VERSION__',info=JSON.parse(N.info());
function send(id,op,a){N.req(tk,id,op,JSON.stringify(a===undefined?null:a))}
function call(op,a){return new Promise(function(ok,no){var id='m'+(++n);w[id]=[ok,no];if(tk)send(id,op,a);else{q.push([id,op,a]);N.hello()}})}
Object.defineProperty(window,'__lumoraT',{value:function(t){tk=t;q.splice(0).forEach(function(x){send(x[0],x[1],x[2])})}});
Object.defineProperty(window,'__lumoraR',{value:function(id,r){var f=w[id];delete w[id];if(!f)return;if(r&&r.error){var e=new TypeError(r.error);if(r.code)e.code=r.code;f[1](e)}else f[0](r)}});
Object.defineProperty(window,'__lumoraE',{value:function(t,d){var e=D.createEvent('CustomEvent');e.initCustomEvent(t,false,false,d||null);window.dispatchEvent(e)}});
function hd(h){var o={};if(!h)return o;if(typeof h.forEach==='function'&&!Array.isArray(h))h.forEach(function(v,k){o[k]=v});else if(Array.isArray(h))h.forEach(function(x){o[x[0]]=x[1]});else for(var k in h)o[k]=String(h[k]);return o}
function bin(b){var s=atob(b),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
var back=0,search=null,st=function(op){return function(a,b){return call('store',[op,a,b])}};
var m={__lumora:true,version:'1.0.0',host:'lumora '+V,hosted:true,ready:Promise.resolve(true),capabilities:[],device:{isTV:info.tv,platform:'android',theme:'dark',chrome:info.tv?'none':'framed'},
fetch:function(u,o){o=o||{};if(o.identity==='required'){var e=new TypeError('identity_required');e.code='identity_required';return Promise.reject(e)}
 if(o.body!=null&&typeof o.body!=='string')return Promise.reject(new TypeError('body must be a string'));
 return call('fetch',{u:new URL(typeof u==='string'?u:u.url||String(u),D.baseURI).href,m:(o.method||'GET').toUpperCase(),h:hd(o.headers),b:o.body==null?null:o.body,r:o.redirect||'follow'}).then(function(r){
  var nb=r.status===204||r.status===205||r.status===304,x=new Response(nb?null:bin(r.b),{status:r.status,statusText:r.st||'',headers:r.h});try{Object.defineProperty(x,'url',{value:r.url});Object.defineProperty(x,'redirected',{value:!!r.rd})}catch(z){}return x})},
openStream:function(o){return call('stream',{u:new URL(o.url,D.baseURI).href,h:hd(o.headers),c:!!o.cors})},closeStream:function(u){return call('unstream',String(u||''))},
requestPlayback:function(){return true},
storage:{get:st('get'),set:st('set'),remove:st('remove'),keys:st('keys'),entries:st('entries'),quota:st('quota')},
setLinks:function(){},setRecent:function(){},setSearch:function(c){search=c;call('search',c?{p:c.placeholder||''}:null)},openSearch:function(){call('opensearch');return true},
setBackHandler:function(d){back=+d||0;call('back',back)},setImmersive:function(b){call('immersive',!!b)},exit:function(){call('exit')}};
window.addEventListener('__lumoraSearch',function(e){if(search&&search.onQuery)search.onQuery(e.detail)});
try{Object.defineProperty(window,'mhub',{value:m,configurable:false,enumerable:true})}catch(e){window.mhub=m}
N.hello();
})();
