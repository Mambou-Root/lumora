import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
V=open('/home/claude/lumora/test/vieux.js').read()
p=sync_playwright().start(); b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS); er=[]
def page(tv,ns,s):
    c=b.new_context(viewport={'width':960,'height':540} if tv else {'width':360,'height':640},has_touch=not tv,is_mobile=not tv); g=c.new_page(); g.on('pageerror',lambda x:er.append((str(x)+' | '+str(x.stack))[:900]))
    g.add_init_script(V.replace("\n"," ") if False else V); g.add_init_script("if(!localStorage.getItem('%s:state'))localStorage.setItem('%s:state',%s)"%(ns,ns,json.dumps(json.dumps(s)))); g.goto('http://127.0.0.1:9000/?tv=%d&ns=%s'%(tv,ns)); g.wait_for_timeout(2500); print('demarrage',er); return g
st="(function(){var a=Lumora.top();return a.eng?[a.eng.name,a.kind,a.ok,a.eng.st.pos]:(a.msg&&a.msg.textContent)})()"
g=page(1,'v1',seed('m3u')); print('retires:',g.evaluate("[typeof PointerEvent,typeof Reflect,typeof AbortController,!!window.LumoraOld]"),'chaines',g.evaluate("Lumora.C.live.length"))
for x in('ArrowDown','ArrowRight'): g.keyboard.press(x); g.wait_for_timeout(120)
print('focus',g.evaluate("document.querySelector('.on').textContent")); g.keyboard.press('Enter'); g.wait_for_timeout(200)
def w(n): 
    g.wait_for_timeout(5000); print(n,g.evaluate(st)); g.evaluate("onKey('stop',1)"); g.wait_for_timeout(200)
w('ts'); g.evaluate("Lumora.play({item:Lumora.C.live[0]});0"); w('hls'); g.evaluate("Lumora.play({item:Lumora.C.movies[0]});0"); w('mp4'); g.evaluate("onShared('http://127.0.0.1:9001/media/dash.mpd')"); w('dash')
g.evaluate("onShared('http://127.0.0.1:9000/site/index.html')"); g.wait_for_timeout(4500); print('beau',g.evaluate("(document.querySelector('.on')||{}).textContent"),g.evaluate("(document.querySelector('.bbody')||{}).innerText"),g.evaluate("document.querySelectorAll('.brw .card').length")); g.keyboard.press('Escape'); g.wait_for_timeout(300)
g=page(1,'v3',{'pid':'p1','profiles':{'p1':{'id':'p1','t':1,'name':'A','color':'#fff','pin':''}},'sources':{'m':{'id':'m','t':1,'at':1,'type':'mhub','url':'http://127.0.0.1:9001/mh/cine','name':'Cine'},'l':{'id':'l','t':1,'at':2,'type':'mhub','url':'http://127.0.0.1:9001/mh/liens','name':'Liens'}}}); g.wait_for_timeout(1500); print('mHub ancien',g.evaluate("JSON.stringify(Lumora.C.state)")); g.evaluate("Lumora.play({item:Lumora.C.movies.filter(function(x){return x.n==='Les Ombres'})[0]});0"); w('mhub lecture'); g.locator('#side .tab',has_text='TV en direct').click(force=True); g.wait_for_timeout(600); print('regie ancien',g.evaluate("document.querySelectorAll('.stn').length")); g.evaluate("onOrbite();0"); g.wait_for_timeout(300); print('orbite ancien',g.evaluate("document.querySelectorAll('.on1').length"))
g=page(0,'v2',seed()); g.tap('.card >> nth=0'); g.wait_for_timeout(900); print('tel fiche',g.evaluate("document.querySelector('.dinfo h1').textContent")); g.tap('.dinfo .btn >> nth=0'); g.wait_for_timeout(5000); print('tel film',g.evaluate(st)); print('erreurs',er); b.close(); p.stop()
