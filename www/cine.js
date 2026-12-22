(function(on){
// Lecture sur la page : agrandit le lecteur du site a tout l'ecran. Le site garde son propre lecteur, sa session et ses regles.
var D=document,K='__lumoraCine',st=window[K];
if(st){st.forEach(function(x){x[0].style.cssText=x[1]});window[K]=null;var o=D.getElementById(K);o&&o.remove()}
if(!on)return 'off';
var best=null,a=0;[].forEach.call(D.querySelectorAll('video,iframe,embed,object'),function(e){var r=e.getBoundingClientRect(),s=r.width*r.height;if(e.tagName==='IFRAME'&&/^(javascript|data):/.test(e.src||''))return;if(e.tagName==='VIDEO')s*=1.5;if(r.width>180&&r.height>100&&s>a){a=s;best=e}});
if(!best)return 'none';
var sv=[],e=best;best.scrollIntoView();
// les parents ne doivent ni decouper ni deplacer le lecteur
for(e=best.parentElement;e;e=e.parentElement){sv.push([e,e.style.cssText]);e.style.cssText+=';transform:none!important;-webkit-transform:none!important;filter:none!important;-webkit-filter:none!important;perspective:none!important;contain:none!important;will-change:auto!important;overflow:visible!important;clip:auto!important;opacity:1!important;z-index:2147483646!important;'+(e===D.body||e===D.documentElement?'overflow:hidden!important;':'')}
sv.push([best,best.style.cssText]);best.style.cssText+=';position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;min-width:0!important;margin:0!important;padding:0!important;border:0!important;z-index:2147483647!important;background:#000!important;object-fit:contain!important;transform:none!important;display:block!important;visibility:visible!important;opacity:1!important';
window[K]=sv;if(best.tagName==='VIDEO'){best.controls=true;try{var p=best.play();p&&p.catch&&p.catch(function(){})}catch(x){}return best.paused?'video-paused':'video'}return 'frame';
})(__ON__)
