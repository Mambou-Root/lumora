import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
from playwright.sync_api import sync_playwright
tv=T(True,ns='tvx',seed=seed('')); tv.w(500)
now=int(time.time()*1000)
c2=tv.b.new_context(viewport={'width':390,'height':800},has_touch=True,is_mobile=True,device_scale_factor=2); ph=c2.new_page(); er=[]; ph.on('pageerror',lambda e:er.append(str(e)))
s=seed('xtream'); s['profiles']={'p1':dict(s['profiles']['p1'],name='Maya',color='#8b5cf6')}; s['set']={'x':1}
c2.add_init_script("if(!localStorage.getItem('ph:state'))localStorage.setItem('ph:state',%s)"%json.dumps(json.dumps(s))); ph.goto('http://127.0.0.1:9000/?tv=0&ns=ph'); ph.wait_for_timeout(2500)
def sh(n): ph.screenshot(path='/home/claude/lumora/shots/%s.png'%n)
sh('50_tel'); ph.tap('.card >> nth=0'); ph.wait_for_timeout(900); sh('51_tel_fiche'); ph.locator('.det .bk').first.tap(); ph.wait_for_timeout(300)
ph.locator('.tab',has_text='TV en direct').tap(); ph.wait_for_timeout(600); sh('52_tel_chaines'); ph.locator('.lt',has_text='Guide').tap(); ph.wait_for_timeout(400); sh('53_tel_guide'); ph.locator('.tab',has_text='Accueil').tap(); ph.wait_for_timeout(300)
# appairage
tv.g.locator('#side .tab',has_text='Réglages').click(force=True); tv.w(300); tv.k('ArrowRight','ArrowDown','ArrowDown'); print(tv.on()); tv.k('Enter'); tv.w(500); tv.shot('54_qr'); code=tv.js("document.querySelector('.code').textContent"); print('code',code)
ph.locator('.mtop .ib').tap(); ph.wait_for_timeout(700); sh('55_tel_tv'); ph.locator('.ep',has_text='TV Salon').tap(); ph.wait_for_timeout(300); ph.locator('.modal input').fill('AAAAAA'); ph.locator('.modal .btn.pri').tap(); ph.wait_for_timeout(700); print('mauvais code:',ph.locator('#toast').text_content())
ph.locator('.ep',has_text='TV Salon').tap(); ph.wait_for_timeout(300); ph.locator('.modal input').fill(code.lower()); ph.locator('.modal .btn.pri').tap(); ph.wait_for_timeout(3500); sh('56_telecommande'); print('apres:',ph.locator('.rst').text_content()); print('sync TV:',tv.js("JSON.stringify([Object.keys(Lumora.S.sources),Object.values(Lumora.S.profiles).map(x=>x.name),Lumora.C.live.length])"))
R=lambda n:(ph.locator('.rk',has_text=n).first.tap(),ph.wait_for_timeout(500))
R('Accueil'); tv.w(800); print('TV:',tv.js("Lumora.top().side"),tv.on()); b=ph.locator('.touch').bounding_box(); x,y=b['x']+150,b['y']+100
ph.mouse.move(x,y); ph.mouse.down(); ph.mouse.move(x,y+60,steps=4); ph.mouse.up(); ph.wait_for_timeout(500); print('glisse bas ->',tv.on()); R('OK'); tv.w(2500); print('OK ->',tv.js("Lumora.top().title||Lumora.top().side")); R('Retour'); R('Retour'); tv.w(400)
ph.locator('.rtabs div',has_text='Clavier').tap(); ph.locator('.rp input').first.fill('horizon'); ph.wait_for_timeout(1200); print('recherche TV:',tv.js("(document.querySelector('.sbox input')||{}).value"),tv.js("document.querySelectorAll('.pg .card').length")); sh('57_clavier'); tv.shot('58_tv_recherche')
ph.locator('.rtabs div',has_text='Liens').tap(); ph.locator('.rp input:visible').fill('http://127.0.0.1:9001/media/hls/master.m3u8'); ph.locator('.btn.wide').tap(); tv.w(3500); print('lien ->',tv.js("Lumora.top().ok"),tv.js("Lumora.top().kind"))
import urllib.request as U
P=lambda o:U.urlopen(U.Request('http://127.0.0.1:8787/api',json.dumps(o).encode())).read().decode()
print('sans jeton:',P({'a':'key','k':'ok'}),P({'a':'sync','v':{}}),P({'a':'pair','code':'ZZZZZZ'}))
# telecommande web
tv.k('Escape','Escape'); tv.js("0"); w=c2.new_page(); w.on('pageerror',lambda e:er.append('web '+str(e))); w.goto('http://127.0.0.1:8787/'); w.wait_for_timeout(400); w.screenshot(path='/home/claude/lumora/shots/59_web.png')
tv.js("(()=>{while(document.querySelector('.modal'))document.querySelector('.modal')._close()})()"); tv.g.locator('#side .tab',has_text='Réglages').click(force=True); tv.w(300); tv.k('ArrowRight','ArrowDown','ArrowDown','Enter'); tv.w(500); code=tv.js("document.querySelector('.code').textContent"); w.goto('http://127.0.0.1:8787/?c='+code); w.wait_for_timeout(900); w.screenshot(path='/home/claude/lumora/shots/60_web_ok.png'); print('web',w.locator('.rst').text_content())
print('err tel',er); tv.end()
