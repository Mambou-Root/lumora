(function(){
// Mode Beau : lit la page deja affichee et en extrait titre, affiches, rubriques et videos. Ne modifie rien, ne contourne rien.
try{
var D=document,A=function(s,r){return [].slice.call((r||D).querySelectorAll(s))},T=function(s){return String(s||'').replace(/\s+/g,' ').trim()};
var abs=function(u){try{var x=new URL(u,D.baseURI);return /^https?:$/.test(x.protocol)?x.href:''}catch(e){return ''}};
var meta=function(n){var e=D.querySelector('meta[property="'+n+'"],meta[name="'+n+'"]');return e?T(e.content):''};
var pic=function(e){var i=e.tagName==='IMG'?e:e.querySelector('img');if(i){var s=i.getAttribute('data-src')||i.getAttribute('data-original')||i.getAttribute('data-lazy-src')||i.currentSrc||i.src;var ss=i.getAttribute('data-srcset');if((!s||/^data:/.test(s))&&ss)s=ss.split(',').pop().trim().split(' ')[0];if(s&&!/^data:/.test(s))return abs(s)}
var b=[e].concat(A('[style*="background"]',e));for(var k=0;k<b.length;k++){var m=/url\(["']?([^"')]+)/.exec(b[k].getAttribute&&b[k].getAttribute('style')||'');if(m)return abs(m[1])}return ''};
var here=location.href.split('#')[0],seen={},cards=[];
A('a[href]').forEach(function(a){
  if(cards.length>400||a.closest('header,footer,nav'))return;var u=abs(a.getAttribute('href')).split('#')[0];if(!u||u===here||seen[u])return;
  var p=pic(a);if(!p)return;var r=a.getBoundingClientRect(),im=a.querySelector('img');if(im&&im.naturalWidth&&im.naturalWidth<60)return;if(r.width&&r.width<50)return;
  var box=a.closest('article,li,[class*="card"],[class*="item"],[class*="poster"]')||a,h=box.querySelector('h1,h2,h3,h4,[class*="title"],[class*="titre"],figcaption');
  var n=T(a.title)||T(h&&h.textContent)||T(im&&im.alt)||T(a.textContent);if(!n||n.length>120)return;seen[u]=1;cards.push({el:box,u:u,n:n,p:p});
});
// une rangee = un titre de section et les cartes qui le suivent
var secs=[],find=function(c){var e=c.el;while(e&&e!==D.body){var q=e.previousElementSibling;while(q){if(/^H[1-4]$/.test(q.tagName))return q;var x=q.querySelector&&!q.querySelector('a img')&&q.querySelector('h1,h2,h3,h4');if(x)return x;q=q.previousElementSibling}e=e.parentElement}return null};
cards.forEach(function(c){var t=find(c),s=null;for(var i=0;i<secs.length;i++)if(secs[i].t===t)s=secs[i];if(!s)secs.push(s={t:t,n:t?T(t.textContent).slice(0,60):'',i:[]});if(s.i.length<60)s.i.push({u:c.u,n:c.n,p:c.p})});
secs=secs.filter(function(s){return s.i.length>1}).slice(0,14).map(function(s){return{n:s.n,i:s.i}});
var nav=[],sn={};A('nav a[href],header a[href],[class*="menu"] a[href]').forEach(function(a){var n=T(a.textContent),u=abs(a.getAttribute('href')).split('#')[0];if(!u||!n||n.length>24||sn[n]||u===here||new URL(u).hostname!==location.hostname)return;sn[n]=1;if(nav.length<14)nav.push({n:n,u:u})});
var eps=[],se={};A('a[href]').forEach(function(a){var n=T(a.textContent)||T(a.title),u=abs(a.getAttribute('href')).split('#')[0];if(eps.length<200&&u&&u!==here&&!se[u]&&n.length<80&&/(\bépisode|\bepisode|\bep\.?\s*\d|S\d{1,2}\s?E\d{1,3})/i.test(n)){se[u]=1;eps.push({n:n,u:u})}});
if(eps.length<2)eps=[];
var vids=[],drm=false;A('video').forEach(function(v){if(v.mediaKeys)drm=true;var c=[v.currentSrc,v.src].concat(A('source',v).map(function(s){return s.src})).filter(Boolean),r=v.getBoundingClientRect();vids.push({src:c.filter(function(x){return /^https?:/.test(x)})[0]||'',blob:c.some(function(x){return /^blob:/.test(x)}),w:Math.round(r.width),poster:abs(v.poster||''),dur:isFinite(v.duration)?v.duration:0})});
var fr=A('iframe[src]').map(function(f){var r=f.getBoundingClientRect();return{src:abs(f.src),w:r.width,h:r.height}}).filter(function(f){return f.src&&f.w>250&&f.h>140}).map(function(f){return f.src}).slice(0,5);
var ld=null;A('script[type="application/ld+json"]').forEach(function(s){try{var j=JSON.parse(s.textContent),l=[].concat(j['@graph']||j);l.forEach(function(o){if(!ld&&/Movie|TVSeries|TVEpisode|VideoObject/.test(String(o['@type'])))ld={n:T(o.name),d:T(o.description),y:String(o.datePublished||o.uploadDate||'').slice(0,4),g:T([].concat(o.genre||[]).join(', ')),free:o.isAccessibleForFree,url:abs(o.contentUrl||'')}})}catch(e){}});
var form=A('form').filter(function(f){return f.method!=='post'&&f.querySelector('input[type="search"],input[name="s"],input[name="q"],input[name="search"],input[name="query"]')})[0],q=null;
if(form){var qi=form.querySelector('input[type="search"],input[name="s"],input[name="q"],input[name="search"],input[name="query"]');if(qi.name)q={a:abs(form.getAttribute('action')||location.pathname),n:qi.name}}
var ic=D.querySelector('link[rel~="apple-touch-icon"],link[rel~="icon"][sizes],link[rel~="icon"]'),h1=D.querySelector('h1');
var mm=D.querySelector('meta[name="mhub"]');
return {mhub:!!(mm||D.querySelector('script[src*="/mhub.js"]')),dpad:!!(mm&&/dpad/.test(mm.content)),url:here,host:location.hostname.replace(/^www\./,''),site:meta('og:site_name')||T(D.title).split(/\s[|–—-]\s/).pop().slice(0,40),title:(ld&&ld.n)||T(h1&&h1.textContent).slice(0,120)||meta('og:title')||T(D.title),desc:((ld&&ld.d)||meta('og:description')||meta('description')).slice(0,500),image:abs(meta('og:image')||''),icon:ic?abs(ic.getAttribute('href')):'',year:ld?ld.y:'',genre:ld?ld.g:'',ldurl:ld?ld.url:'',login:!!A('input[type="password"]').filter(function(i){var r=i.getBoundingClientRect();return r.width>0}).length,drm:drm,secs:secs,nav:nav,eps:eps,vids:vids,frames:fr,search:q,count:cards.length};
}catch(e){return{error:String(e)}}
})()
