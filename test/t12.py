# Telephone : defilement au doigt sur chaque ecran, puis navigation entre chaines
import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
SI={'s1':{'id':'s1','t':1,'at':1,'name':'Cinéa','u':'http://127.0.0.1:9000/site/index.html','ic':''}}
innerH=lambda t:t.js('innerHeight')-20
OLD=len(sys.argv)>1
s=seed('gros',sites=SI); t=T(False,ns='d%d'%OLD,seed=s); t.g.goto('about:blank') if OLD else 0
if OLD: t.c.add_init_script(open('/home/claude/lumora/test/vieux.js').read()); t.g.goto(t.u)
t.w(2500); cdp=t.c.new_cdp_session(t.g)
def swipe(x,y,dx=0,dy=-300):
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for i in range(1,13): cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx*i/12,'y':y+dy*i/12}]}); t.w(16)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); t.w(500)
SC="[].filter.call(document.querySelectorAll('.scroll,.row,.modal .mb'),e=>e.getBoundingClientRect().height>0).reduce((a,e)=>a+e.scrollTop,0)"
SX="[].filter.call(document.querySelectorAll('.row'),e=>e.getBoundingClientRect().height>0).reduce((a,e)=>a+e.scrollLeft,0)"
def v(n,x=195,y=600):
    a=t.js(SC); need=t.js("[].some.call(document.querySelectorAll('.view:not([style*=none]) .scroll,.view.scroll:not([style*=none]),.modal .mb'),e=>e.getBoundingClientRect().height>0&&e.scrollHeight>e.clientHeight+20)"); cut=t.js("(()=>{let m=0;document.querySelectorAll('.rc,.card,.cl,.ep,.er,.set,.gr').forEach(e=>{const r=e.getBoundingClientRect();if(r.height)m=Math.max(m,r.bottom)});return Math.round(m)})()"); swipe(x,y); b=t.js(SC); print('%-22s %s  %d -> %d  (bas du contenu %d)'%(n,'OK    ' if b>a+50 else 'FIGE  ' if cut>innerH(t) else 'court ',a,b,cut)); 
tab=lambda n:(t.g.locator('#side .tab',has_text=n).tap(),t.w(600))
v('accueil'); a=t.js(SX); t.js("document.querySelector('.home').scrollTop=0"); y=t.js("document.querySelector('.home .sec .row').getBoundingClientRect().top+40"); swipe(300,y,-200,0); print('rangee horizontale',a,'->',t.js(SX))
tab('TV en direct'); v('regie direct'); t.g.locator('.stn',has_text='Tout').first.tap(); t.w(400); v('regie tout'); t.g.locator('.regie .lt',has_text='Films').tap(); t.w(400); t.g.locator('.stn',has_text='Tout').first.tap(); t.w(400); v('regie films'); a=t.js("document.querySelector('.line').scrollLeft"); t.g.locator('.regie .lt',has_text='Direct').tap(); t.w(500); a=t.js("document.querySelector('.line').scrollLeft"); swipe(320,90,-220,0); print('ligne categories',a,'->',t.js("document.querySelector('.line').scrollLeft"))
t.g.locator('.regie .lt',has_text='Guide').tap(); t.w(500); v('guide',195,400); t.js("onKey('back',0)"); tab('TV en direct'); t.g.locator('.regie .lhead .ib').last.tap(); t.w(500); v('mes categories'); t.js("onKey('back',0)"); t.w(300)
tab('Recherche'); t.g.locator('.sbox input').fill('chaine'); t.w(500); v('recherche'); t.js("document.activeElement.blur()"); tab('Accueil'); t.js("Lumora.detail(Lumora.C.movies[0]);0"); t.w(700); v('fiche film'); t.js("onKey('back',0)"); t.w(300)
t.g.locator('.mtop .avs').tap(); t.w(300); t.g.locator('.mi',has_text='Réglages').tap(); t.w(400); t.g.locator('.sn',has_text='Publicités').tap(); t.w(300); v('reglages'); t.js("onKey('back',0)"); t.js("onKey('back',0)"); t.w(300); t.g.locator('.mtop .avs').tap(); t.w(300); t.g.locator('.mi',has_text='Sources').tap(); t.w(400); v('sources'); t.js("onKey('back',0)"); t.w(300)
t.js("onShared('http://127.0.0.1:9000/site/index.html')"); t.w(3500); v('site mode Beau'); t.js("onKey('back',0)"); t.w(500)
print('--- chaines'); tab('TV en direct'); t.g.locator('.stn',has_text='Généralistes').tap(); t.w(400); t.g.locator('.rc').nth(1).tap(); t.w(3500); n="Lumora.top().item.n"; print('ouverte',t.js(n)); t.shot('c0_lecteur')
print('boutons',t.js("[].map.call(document.querySelectorAll('.pbtns .pb'),x=>x.getAttribute('aria-label')||x.textContent)"))
for l in('Chaîne suivante','Chaîne suivante','Chaîne précédente'):
    if not t.js("document.querySelector('.pui').className.includes('off')")==False: t.js("Lumora.top().showUi()"); t.w(250)
    b=t.g.locator('[aria-label="%s"]'%l)
    if b.count(): b.first.tap(); t.w(2500); print(l,'->',t.js(n),t.js("Lumora.top().ok"))
    else: print(l,'ABSENT')
swipe(300,400,-180,0); t.w(1800); print('glisse gauche ->',t.js(n)); swipe(90,400,180,0); t.w(1800); print('glisse droite ->',t.js(n))
t.g.locator('.pb.pill',has_text='Chaînes').first.tap() if t.js("!Lumora.top().ui.className.includes('off')") else (t.js("Lumora.top().showUi()"),t.w(300),t.g.locator('.pb.pill',has_text='Chaînes').first.tap()); t.w(500); print('tiroir',t.js("document.querySelector('.drawer h2').textContent"),'en cours:',t.js("document.querySelector('.rc.now b').textContent")); t.shot('c1_tiroir'); t.g.locator('.drawer .rc').nth(4).tap(); t.w(2500); print('choisie',t.js(n),t.js("Lumora.top().ok")); t.js("onKey('back',0)"); t.w(500)
t.g.locator('.stn',has_text='Tout').first.tap(); t.w(300); t.g.locator('.rc').nth(20).tap(); t.w(2500); t.js("Lumora.top().showUi()"); t.w(200); t.g.locator('.pb.pill',has_text='Chaînes').first.tap(); t.w(500); v('tiroir long',250,600); t.js("onKey('back',0)"); t.w(200); t.js("onKey('back',0)"); t.w(400)
t.g.set_viewport_size({'width':800,'height':360}); t.w(300); t.g.locator('.stn',has_text='Tout').first.tap(); t.w(300); v('regie paysage',400,270); t.g.locator('.rc').nth(3).tap(); t.w(3000); t.js("Lumora.top().showUi()"); t.w(300); t.shot('c2_paysage'); t.js("Lumora.top().drawer()"); t.w(400); t.shot('c3_tiroir_paysage'); t.js("document.querySelector('.modal')._close()"); t.js("onKey('back',0)"); t.w(300)
for a,b in((390,640),(320,480)):
    t.g.set_viewport_size({'width':a,'height':b}); t.w(300); t.js("Lumora.detail(Lumora.C.movies[0]);0"); t.w(600); v('fiche %dx%d'%(a,b),195 if a>350 else 150,b-150); t.js("onKey('back',0)"); t.w(300)
t.end()
