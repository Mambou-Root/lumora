import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
t=T(True,ns='c2',seed=seed(sites={'s1':{'id':'s1','t':1,'at':1,'name':'Cinéa','u':'http://127.0.0.1:9000/site/index.html','ic':''}})); t.w(2000)
def tab(n): t.g.locator('#side .tab',has_text=n).click(force=True); t.w(400)
tab('Réglages'); tab('Mes sites'); print(t.on()); print(t.err); tab('Recherche'); print(t.err, t.js("Lumora.top().side")); 
if t.js("!!document.querySelector('.sbox input')"):
  t.g.locator('.sbox input').fill('sig'); t.w(500); t.shot('43_recherche')
tab('TV en direct'); print('guide',t.on()[:30]); t.k('ArrowUp'); print(t.on()); t.k('ArrowLeft','Enter'); t.w(300); t.shot('44_chaines'); print(t.on())
tab('Mes sites'); t.k('ArrowRight','Enter'); t.w(2600); print('site',t.on()); t.k('Enter'); t.w(2600); print('film',t.on()); t.k('Escape'); t.w(2500); print('retour site',t.on(), t.js("document.querySelector('.url').textContent")); t.k('Escape'); t.w(600); print('retour sites',t.on()); t.shot('45_sites'); tab('Accueil'); t.w(500); print(t.js("[].map.call(document.querySelectorAll('.home h3'),x=>x.textContent)")); t.end()
