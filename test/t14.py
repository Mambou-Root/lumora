# Type d'appareil (premier demarrage, telecommande sur telephone, reglage) et page A propos.
import sys,json; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
from playwright.sync_api import sync_playwright
def page(tv,vw,vh,ns,sure=None,touch=True):
    p=sync_playwright().start(); b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
    c=b.new_context(viewport={'width':vw,'height':vh},has_touch=touch,device_scale_factor=1.5); g=c.new_page(); err=[]
    g.on('pageerror',lambda e:err.append(str(e)[:200]))
    c.add_init_script("if(!localStorage.getItem('%s:state'))localStorage.setItem('%s:state',%s)"%(ns,ns,json.dumps(json.dumps(seed('m3u')))))
    g.goto('http://127.0.0.1:9000/?tv=%d&ns=%s%s'%(tv,ns,'&sure=0' if sure==0 else '')); g.wait_for_timeout(2200); return p,b,g,err
M="(document.querySelector('.modal h2')||{}).textContent||''"
INF="JSON.parse(LumoraDev.info())"
# A. box Android qui se dit tactile : question au premier demarrage
p,b,g,err=page(0,960,540,'sa')
print('A box tactile, question:',g.evaluate(M)); g.screenshot(path='shots/t14-question.png')
g.locator('.btn.sup',has_text='TV ou box').click(); g.wait_for_timeout(2500)
print('  apres choix TV:',g.evaluate(INF+".tv"),g.evaluate(INF+".sup"),'| nouvelle question:',repr(g.evaluate(M)),'| tv-classe',g.evaluate("document.body.className")[:60])
g.reload(); g.wait_for_timeout(2000); print('  au redemarrage, question:',repr(g.evaluate(M)),err); b.close(); p.stop()
# B. telephone en portrait : aucune question ; telecommande -> proposition une seule fois
p,b,g,err=page(0,390,800,'sb')
print('B telephone, question:',repr(g.evaluate(M)))
for k in ['ArrowDown','ArrowDown','ArrowDown']: g.keyboard.press(k); g.wait_for_timeout(150)
print('  apres 3 fleches:',g.evaluate(M)); g.locator('.btn.sup',has_text='Téléphone').click(); g.wait_for_timeout(400)
for k in ['ArrowDown']*4: g.keyboard.press(k); g.wait_for_timeout(120)
print('  reste telephone:',g.evaluate(INF+".tv"),'| redemande:',repr(g.evaluate(M)))
# reglages > Affichage > Type d'appareil
g.locator('.mtop .avs').tap(); g.wait_for_timeout(300); g.locator('.mi',has_text='Réglages').tap(); g.wait_for_timeout(400); g.locator('.sn',has_text='Affichage').tap(); g.wait_for_timeout(300)
r=g.locator('.set',has_text='Type d’appareil'); print('  reglage:',r.inner_text().replace('\n',' | ')); r.tap(); g.wait_for_timeout(300); print('  menu:',g.evaluate("[...document.querySelectorAll('.modal .mi')].map(x=>x.textContent)"))
g.evaluate("document.querySelector('.modal')._close()"); g.wait_for_timeout(200)
g.evaluate("onKey('back',0)"); g.wait_for_timeout(300); g.locator('.sn',has_text='À propos').tap(); g.wait_for_timeout(300)
print('  a propos:',g.evaluate("[...document.querySelectorAll('.set')].map(x=>x.innerText.replace(/\\n/g,' / '))"))
g.screenshot(path='shots/t14-apropos-tel.png'); g.locator('.set',has_text='LinkedIn').tap(); g.wait_for_timeout(300); print('  linkedin ouvre:',g.evaluate('window.__out')); g.locator('.set',has_text='Support').tap(); g.wait_for_timeout(300); print('  support ouvre:',g.evaluate("window.__out")[:90],err); b.close(); p.stop()
# C. vraie TV : pas de question ; support -> QR code
p,b,g,err=page(1,960,540,'sc',touch=False)
print('C TV, question:',repr(g.evaluate(M)))
g.evaluate("document.querySelector('#side .tab:last-child')&&0"); g.locator('#side .tab',has_text='Réglages').click(force=True); g.wait_for_timeout(400); g.locator('.sn',has_text='À propos').click(); g.wait_for_timeout(300)
g.locator('.set',has_text='Support').click(); g.wait_for_timeout(300); print('  TV support:',g.evaluate(M),'| QR:',g.evaluate("!!document.querySelector('.modal .qr svg path')"),'| ouvert dehors:',g.evaluate("window.__out||''")[:20])
g.screenshot(path='shots/t14-qr-tv.png'); print('ERREURS',err); b.close(); p.stop()
