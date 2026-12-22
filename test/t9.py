import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
SI={'s1':{'id':'s1','t':1,'at':1,'name':'Cinéa','u':'http://127.0.0.1:9000/site/index.html','ic':''}}
for tv in (True,False):
    s=seed('gros',sites=SI); s['profiles']['p1']['pin']='' ; t=T(tv,ns='r%d'%tv,seed=s); t.w(2500); print('====','TV' if tv else 'TEL'); t.shot('90_accueil_%d'%tv)
    tab=lambda: (t.g.locator('#side .tab',has_text='TV en direct').click(force=True),t.w(700))
    tab(); print('stations',t.js("[].map.call(document.querySelectorAll('.stn b'),x=>x.textContent).slice(0,6)")); t.shot('91_regie_%d'%tv)
    if tv:
        t.k('ArrowDown','ArrowDown'); t.w(400); print('cat',t.on(),'| liste:',t.js("document.querySelector('.rtt h2').textContent")); t.k('ArrowRight','ArrowDown'); print('chaine',t.on()); t.k('ArrowLeft'); print('retour cat',t.on()); t.shot('92_regie_cat_%d'%tv)
        t.k('ArrowUp','ArrowUp','ArrowUp','ArrowUp'); print('onglets',t.on()); t.k('ArrowRight'); t.k('Enter'); t.w(500); print('films',t.on(),t.js("document.querySelectorAll('.posters .card').length")); t.k('ArrowRight'); t.shot('93_films_%d'%tv); print(t.on()); t.g.locator('.regie .lt',has_text='Direct').click(); t.w(400)
    else:
        t.g.locator('.stn',has_text='Sport').first.click(); t.w(400); t.shot('92_regie_cat_%d'%tv); t.g.locator('.regie .lt',has_text='Films').click(); t.w(500); t.shot('93_films_%d'%tv); t.g.locator('.regie .lt',has_text='Direct').click(); t.w(400)
    t.g.locator('.regie .lhead .ib').last.click(); t.w(500); t.shot('94_editeur_%d'%tv); print('categories',t.js("document.querySelector('.edt .vh small').textContent"))
    n=t.js("Lumora.C.live.length"); t.g.locator('.edt .chip',has_text='AR •').click(); t.w(300); t.g.locator('.er',has_text='XXX').locator('.swb').click(); t.w(300); print('chaines visibles',n,'->',t.js("Lumora.C.live.length"),t.js("document.querySelector('.edt .vh small').textContent"))
    t.g.locator('.er',has_text='Congo').locator('[data-c=mu]').click(); t.w(200); print('ordre',t.js("[].map.call(document.querySelectorAll('.er b'),x=>x.textContent).slice(0,7)"))
    t.g.locator('.btn',has_text='Créer une catégorie').click(); t.w(200); t.shot('95_creer_%d'%tv); t.g.locator('.modal input').fill('Soirée foot'); t.g.locator('.modal .btn.pri').click(); t.w(300); t.js("onKey('back',1);onKey('back',0)"); t.w(500); print('ligne',t.js("[].map.call(document.querySelectorAll('.stn b'),x=>x.textContent).slice(0,8)"))
    t.end()
