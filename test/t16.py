# Modifier et supprimer une source ou un site (ecran Sources, ecran Mes sites, tuiles « Mes univers » de l'accueil).
import sys,json; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
MI="[...document.querySelectorAll('.modal .mi')].map(x=>x.textContent.trim().slice(0,40))"
t=T(False,ns='ed1',seed=seed('m3u,xtream')); t.w(3000)
t.js("Lumora.S.sites.s1={id:'s1',name:'Mon site',u:'http://127.0.0.1:9000/site/index.html',t:Date.now(),at:Date.now()};0")
t.js("onOrbite&&0"); 
# 1. ecran Sources
t.js("document.querySelector('.mtop .avs')&&0"); t.g.locator('.mtop .avs').tap(); t.w(300); t.g.locator('.mi',has_text='Sources').tap(); t.w(600)
print('sources:',t.js("[...document.querySelectorAll('.ep.src b')].map(x=>x.textContent)"))
t.g.locator('.ep.src',has_text='Mon IPTV').tap(); t.w(300); print('menu source:',t.js(MI))
t.g.locator('.modal .mi',has_text='Modifier').tap(); t.w(400); t.g.locator('.modal input').first.fill('IPTV Salon'); t.g.locator('.modal .btn.pri',has_text='Enregistrer').tap(); t.w(1500)
print('apres modification:',t.js("Object.values(Lumora.S.sources).filter(x=>!x.del).map(x=>x.name)"))
t.g.locator('.ep.src',has_text='IPTV Salon').tap(); t.w(300); t.g.locator('.modal .mi',has_text='Supprimer').tap(); t.w(300); print('question:',t.js("(document.querySelector('.modal h2')||{}).textContent"))
t.g.locator('.modal .btn',has_text='Supprimer').last.tap(); t.w(1200)
print('apres suppression:',t.js("[...document.querySelectorAll('.ep.src b')].map(x=>x.textContent)"),'| chaines restantes:',t.js("Lumora.C.live.length"))
# 2. ecran Mes sites
t.js("onKey('back',0)"); t.w(300); t.g.locator('.mtop .avs').tap(); t.w(300); t.g.locator('.mi',has_text='Mes sites').tap(); t.w(600)
t.g.locator('.vhb').tap(); t.w(300); print('liste a gerer:',t.js(MI)); t.g.locator('.modal .mi',has_text='Mon site').tap(); t.w(300); print('menu site:',t.js(MI))
t.g.locator('.modal .mi',has_text='Modifier l’adresse').tap(); t.w(300); t.g.locator('.modal input').fill('exemple-tv.com'); t.g.locator('.modal .btn.pri').tap(); t.w(500)
print('adresse:',t.js("Lumora.S.sites.s1.u")); t.shot('t16_sites')
t.g.locator('.site',has_text='Mon site').dispatch_event('contextmenu'); t.w(100)
t.g.locator('.vhb').tap(); t.w(300); t.g.locator('.modal .mi',has_text='Mon site').tap(); t.w(300); t.g.locator('.modal .mi',has_text='Supprimer').tap(); t.w(300); t.g.locator('.modal .btn',has_text='Supprimer').last.tap(); t.w(600)
print('sites restants:',t.js("[...document.querySelectorAll('.site b')].map(x=>x.textContent)")); t.end()
# 3. TV : tuile « Mes univers » de l'accueil
t=T(True,ns='ed2',seed=seed('m3u')); t.w(3000); t.g.locator('#side .tab',has_text='Accueil').click(force=True); t.w(800)
u=t.g.locator('.uni').first; print('tuile:',u.inner_text().replace('\n',' ')[:40]); t.js("(()=>{const e=document.querySelector('.uni');e._hold?e._hold():e.dispatchEvent(new Event('contextmenu'))})()"); t.w(400)
print('menu tuile TV:',t.js(MI)); t.end()
