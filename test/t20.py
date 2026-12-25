# Mises a jour depuis GitHub : proposition au demarrage, « Plus tard », verification a la main, echec, reglage, telecommande.
import sys,json; sys.path.insert(0,'/home/claude/lumora/test'); exec(open('/home/claude/lumora/test/tvh.py').read())
from playwright.sync_api import sync_playwright
H2="(document.querySelector('.modal h2')||{}).textContent||''"
def app(tv,ns,feed,extra='',seed_=None):
    t=TV(960 if tv else 400,540 if tv else 820,2,ns=ns,tv=tv,seed_=seed_ or seed('m3u'))
    t.c.add_init_script("window.LUMORA_FEED='http://127.0.0.1:9001/%s'"%feed)
    t.g.goto('http://127.0.0.1:9000/?tv=%d&ns=%s%s'%(tv,ns,extra)); t.w(2000); return t
# A. proposition automatique (telephone), puis mise a jour
t=app(0,'u1','version4.json'); t.w(8000); print('A proposition :',t.js(H2),'| notes',t.js("[...document.querySelectorAll('ul.maj li')].map(x=>x.textContent)"),'|',t.js("(document.querySelector('.modal p')||{}).textContent"))
t.g.locator('.modal .btn.pri',has_text='Mettre à jour').click(); t.w(2200); print('  progression :',t.js("document.querySelector('.majbar i').style.width"),'|',t.js("[...document.querySelectorAll('.modal p')].map(x=>x.textContent).join(' / ')"),'| appel natif',t.js("JSON.stringify(window.__upd)"))
# E. une fois par jour au plus
t.g.reload(); t.w(10000); print('E apres redemarrage le meme jour :',repr(t.js(H2))); t.end()
# B. Plus tard -> pas de nouvelle proposition pendant 2 jours, meme si la verification du jour est passee
t=app(0,'u2','version4.json'); t.w(8000); t.g.locator('.modal .btn',has_text='Plus tard').click(); t.w(300)
t.js("Lumora.S&&0;localStorage.removeItem('u2:maj_t')"); t.js("(()=>{for(const k in localStorage)if(/maj_t$/.test(k))localStorage.removeItem(k)})()"); t.g.reload(); t.w(10000); print('B apres Plus tard :',repr(t.js(H2))); t.end()
# C. verification a la main, deja a jour ; puis serveur injoignable
t=app(0,'u3','version3.json'); t.w(500); t.g.locator('.mtop .avs').click(); t.w(300); t.g.locator('.mi',has_text='Réglages').click(); t.w(400); t.g.locator('.sn',has_text='À propos').click(); t.w(300)
print('C lignes :',t.js("[...document.querySelectorAll('.set')].slice(0,2).map(x=>x.innerText.replace(/\\n/g,' / '))"))
t.g.locator('.set',has_text='Rechercher une mise à jour').click(); t.w(1500); print('  a jour :',t.js("document.querySelector('#toast').textContent"))
t.js("window.LUMORA_FEED='http://127.0.0.1:9001/rien.json'"); t.g.locator('.set',has_text='Rechercher une mise à jour').click(); t.w(1500); print('  injoignable :',t.js("document.querySelector('#toast').textContent"))
t.js("window.LUMORA_FEED='http://127.0.0.1:9001/version5.json'"); t.g.locator('.set',has_text='Rechercher une mise à jour').click(); t.w(1200); print('  plus recente a la main :',t.js(H2)); t.end()
# D. echec du telechargement -> message et Reessayer
t=app(0,'u4','version4.json','&majko=1'); t.w(8000); t.g.locator('.modal .btn.pri',has_text='Mettre à jour').click(); t.w(2500)
print('D echec :',t.js("[...document.querySelectorAll('.modal p')].map(x=>x.textContent).join(' / ')"),'| Reessayer visible',t.js("[...document.querySelectorAll('.modal .btn')].some(b=>b.textContent=='Réessayer'&&b.style.display!='none')")); t.end()
# F. reglage desactive
t=app(0,'u5','version4.json'); t.w(8000); t.g.locator('.modal .btn',has_text='Plus tard').click(); t.w(300); t.g.locator('.mtop .avs').click(); t.w(300); t.g.locator('.mi',has_text='Réglages').click(); t.w(400); t.g.locator('.sn',has_text='À propos').click(); t.w(300); t.g.locator('.set',has_text='Mises à jour automatiques').click(); t.w(500); t.js("(()=>{for(const k in localStorage)if(/maj_tard/.test(k))localStorage.removeItem(k)})()"); t.js("(()=>{for(const k in localStorage)if(/maj_t$/.test(k))localStorage.removeItem(k)})()"); t.g.reload(); t.w(10000); print('F reglage coupe :',repr(t.js(H2))); t.end()
# G. TV a la telecommande
t=app(1,'u6','version4.json'); t.w(8000); print('G TV :',t.js(H2),'| focus',t.foc()); t.k('ok',2200); print('  apres OK :',t.js("[...document.querySelectorAll('.modal p')].map(x=>x.textContent).join(' / ')")); t.shot('t20_tv'); t.end()
