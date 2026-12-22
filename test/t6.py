import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
br=open('/home/claude/lumora/test/dev-bridge.js').read().replace("base:'/dev'","base:'http://127.0.0.1:9000/dev'").replace("exec(location.search)","exec('?tv=1&ns=file')")
p=sync_playwright().start(); b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS+['--allow-file-access-from-files']); g=b.new_context(viewport={'width':960,'height':540}).new_page(); e=[]; g.on('pageerror',lambda x:e.append(str(x)))
s=seed('m3u'); s['profiles']={'p1':{'id':'p1','t':1,'name':'Papa','color':'#ff3b5c','pin':''},'p2':{'id':'p2','t':1,'name':'Léa','color':'#8b5cf6','kid':True}}
g.add_init_script("if(location.protocol==='file:'){if(!localStorage.getItem('file:state'))localStorage.setItem('file:state',%s);%s}"%(json.dumps(json.dumps(s)),br))
g.goto('file:///home/claude/lumora/build/www/index.html'); g.wait_for_timeout(2500); print('ecran',g.evaluate("document.querySelector('.pw h1').textContent"),g.evaluate("Lumora.C.live.length"))
def k(*a):
    for x in a: g.keyboard.press(x); g.wait_for_timeout(120)
g.keyboard.down('Enter'); 
for i in range(9): g.wait_for_timeout(90); g.keyboard.down('Enter')
g.keyboard.up('Enter'); g.wait_for_timeout(200); print('appui long:',g.evaluate("(document.querySelector('.modal h2')||{}).textContent"))
g.locator('.set',has_text='Protéger').click(); g.wait_for_timeout(200); [g.locator('.k',has_text='7').click() for _ in range(4)]; g.wait_for_timeout(400); g.locator('.modal .btn.pri').last.click(); g.wait_for_timeout(300); k('Enter'); print('demande:',g.evaluate("(document.querySelector('.modal h2')||{}).textContent")); g.wait_for_timeout(100); [g.locator('.k',has_text='1').click() for _ in range(4)]; g.wait_for_timeout(300); print(g.locator('#toast').text_content()); [g.locator('.k',has_text='7').click() for _ in range(4)]; g.wait_for_timeout(700); print('entre:',g.evaluate("Lumora.top().side"))
for n,i in(('hls',0),('ts',1)):
    g.evaluate("Lumora.play({item:Lumora.C.live[%d]})"%i); g.wait_for_timeout(3500); print(n,g.evaluate("[Lumora.top().ok,Lumora.top().eng&&Lumora.top().eng.name]")); g.evaluate("onKey('stop',1)"); g.wait_for_timeout(200)
g.evaluate("Lumora.S.pid='p2'"); g.locator('#side .tab',has_text='Réglages').click(force=True); g.wait_for_timeout(200); print('enfant -> reglages:',g.evaluate("(document.querySelector('.modal h2')||{}).textContent")); print('erreurs',e); b.close(); p.stop()
