import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
import urllib.request
st="(()=>{const a=Lumora.top();return a.eng?JSON.stringify({m:a.eng.name,k:a.kind,ok:a.ok,s:a.eng.st,t:a.ti.textContent,u:a.su.textContent,url:a.url}):(a.msg&&a.msg.textContent)})()"
t=T(True,ns='c1',seed=seed('m3u')); t.w(2000); t.js("Lumora.play({item:Lumora.C.live[1],list:Lumora.C.live})"); t.w(4000); print('ts',t.js(st)); t.k('Escape','Escape')
t.js("onShared('http://127.0.0.1:9001/media/dash.mpd')"); t.w(4500); print('dash',t.js(st)); t.k('Escape','Escape'); t.w(300)
# navigateur mode Beau
t.js("onShared('http://127.0.0.1:9000/site/index.html')"); t.w(2200); t.shot('30_beau'); print('beau',t.on()); t.k('Enter'); t.w(2600); t.shot('31_beau_film'); print(t.on()); t.k('Enter'); t.w(3000); print('video site',t.js(st)); t.shot('32_video_site'); t.w(5000); t.k('Escape'); t.w(700); print('apres',t.on())
b=t.g.locator('.btn',has_text='Ajouter à l’accueil').first; b.click(); t.w(200); t.shot('33_ajout'); t.g.locator('.modal .btn.pri').click(); t.w(400)
t.g.locator('.bbar .pill').click(); t.w(600); t.shot('34_page_site'); t.k(*['ArrowDown']*6); t.k('Enter'); print('natif',t.js("JSON.stringify(NLOG.slice(-4))")); t.k('m'); t.w(100); print('barre',t.on()); t.k('ArrowRight','ArrowRight'); print(t.on()); t.shot('35_barre'); t.k('Enter'); t.w(300)
t.k('Escape'); t.w(1800); t.k('Escape'); t.w(1500); t.k('Escape'); t.w(500); t.shot('36_accueil_site'); print('ecran',t.on())
t.js("onShared('http://127.0.0.1:9000/site/texte.html')"); t.w(2500); t.shot('37_non_reconnu'); t.k('Escape'); t.w(300); t.js("onShared('http://127.0.0.1:9000/site/login.html')"); t.w(2500); print('login->',t.js("NLOG.filter(x=>x[0]=='mode').pop()")); 
t.js("(()=>{while(document.querySelector('.brw'))onKey('back',0)})()") if False else None
t.end()
# reglages, recherche, liste, sites, appairage
t=T(True,ns='c2',seed=seed(sites={'s1':{'id':'s1','t':1,'at':1,'name':'Cinéa','u':'http://127.0.0.1:9000/site/index.html','ic':''}})); t.w(2000)
def tab(n): t.g.locator('#side .tab',has_text=n).click(force=True); t.w(400)
tab('Réglages'); t.shot('40_reglages'); t.k('ArrowDown','ArrowDown','ArrowDown'); t.w(150); t.k('ArrowRight'); t.w(150); t.shot('41_filtre'); print(t.on()); t.k('Enter'); t.w(150); print('filtre',t.js("JSON.stringify(NLOG.filter(x=>x[0]=='filterSet').pop())")); t.k('ArrowLeft'); print(t.on())
tab('Mes sites'); t.shot('42_sites'); print(t.on()); tab('Recherche'); t.g.locator('.sbox input').fill('sig'); t.w(500); t.shot('43_recherche'); tab('TV en direct'); print('guide',t.on()[:30]); t.k('ArrowUp'); print(t.on()); t.k('ArrowLeft','Enter'); t.w(300); t.shot('44_chaines'); print(t.on()); t.end()
