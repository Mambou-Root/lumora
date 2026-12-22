import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
SI={'s1':{'id':'s1','t':1,'at':1,'name':'Cinéa','u':'http://127.0.0.1:9000/site/index.html','ic':''}}
mode="NLOG.filter(x=>x[0]=='mode').pop()"
def phone(t): pass
for tv in (False,True):
    t=T(tv,ns='m%d'%tv,seed=seed('m3u',sites=SI)); t.w(2500); print('====','TV' if tv else 'TEL'); t.shot('80_accueil_%d'%tv)
    C=lambda s:(t.g.locator(s).first.click(),t.w(350))
    t.js("onShared('http://127.0.0.1:9000/site/film0.html')"); t.w(4000); print('beau',t.js("document.querySelector('.brw .hin h1').textContent"),t.js(mode)); t.shot('81_beau_%d'%tv)
    C('.pill.sws'); t.w(300); print('coupe:',t.js(mode),'| bouton lire present:',t.js("!!document.querySelector('.bbar .go')"),'| interface beau restante:',t.js("document.querySelector('.bbody').children.length"),'| barre:',t.js("document.querySelector('.bbar').innerText.replace(/\\n/g,' ')")); t.shot('82_coupe_%d'%tv)
    t.js("onShared('http://127.0.0.1:9000/site/film1.html')"); t.w(3500); print('autre page du meme site, reste coupe:',t.js(mode))
    t.js("onKey('back',1);onKey('back',0)"); t.w(1500); print('retour ne rallume pas:',t.js(mode),t.js("(document.querySelector('.brw')||{className:'accueil'}).className"))
    t.js("onShared('http://127.0.0.1:9000/site/film0.html')"); t.w(3500); C('.bbar .ib >> nth=-1'); print('menu par-dessus le site:',t.js(mode)); t.shot('83_menu_%d'%tv); t.g.locator('.mi',has_text='Activer le mode Beau').click(); t.w(500); print('rallume:',t.js(mode))
    for pg in('refus','cadre'):
        t.js("onShared('http://127.0.0.1:9000/site/%s.html')"%pg); t.w(4000); C('.brw .hin .btn.pri'); t.w(4500); print(pg,'->',t.js(mode),t.js("JSON.stringify(NLOG.filter(x=>x[0]=='cine').pop())"),t.js("(()=>{var d=FR.contentDocument,e=d.querySelector('iframe')||d.querySelector('video'),r=e.getBoundingClientRect();return [e.tagName,Math.round(r.width),Math.round(r.height),innerWidth,innerHeight]})()")); t.shot('84_%s_%d'%(pg,tv)); t.w(3000); print('  barre cachee:',t.js("document.querySelector('.bbar').style.display")); t.js("onKey('back',1);onKey('back',0)"); t.w(500); print('  apres retour:',t.js(mode))
    C('.bbar .ib >> nth=1'); t.w(500); print('maison ->',t.js("Lumora.top().side"))
    if tv: [t.g.keyboard.down('Escape') or t.w(100) for _ in range(9)] and t.g.keyboard.up('Escape')
    else: C('.ml')
    t.w(700); print('orbite:',t.js("[].map.call(document.querySelectorAll('.on1 b'),x=>x.textContent)")); t.shot('85_orbite_%d'%tv)
    if tv: t.k('ArrowUp'); print(' haut:',t.on()); t.k('Enter')
    else: t.g.locator('.on1',has_text='Ma playlist').click()
    t.w(700); t.shot('86_univers_%d'%tv); print('univers:',t.js("(document.querySelector('.uhi h1')||{}).textContent")); t.end()
