import sys,time,json
from playwright.sync_api import sync_playwright
ARGS=['--disable-web-security','--autoplay-policy=no-user-gesture-required','--disable-site-isolation-trials','--no-proxy-server','--no-sandbox']
class T:
    def __init__(s,tv=True,ns='a',seed=None,clear=True):
        s.p=sync_playwright().start(); s.b=s.p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
        s.c=s.b.new_context(viewport={'width':960,'height':540} if tv else {'width':390,'height':800},has_touch=not tv,device_scale_factor=1.5 if tv else 2); s.g=s.c.new_page(); s.err=[]
        s.g.on('pageerror',lambda e:s.err.append('JS '+str(e)[:300])); s.g.on('console',lambda m:s.err.append('CON '+m.text[:200]) if m.type=='error' and 'Failed to load' not in m.text else None)
        s.u='http://127.0.0.1:9000/?tv=%d&ns=%s'%(tv,ns)
        if seed: s.c.add_init_script("if(!localStorage.getItem('%s:state'))localStorage.setItem('%s:state',%s)"%(ns,ns,json.dumps(json.dumps(seed))))
        s.g.goto(s.u); s.g.wait_for_timeout(500)
    def k(s,*ks,d=110):
        for k in ks: s.g.keyboard.press(k); s.g.wait_for_timeout(d)
    def w(s,ms): s.g.wait_for_timeout(ms)
    def shot(s,n): s.g.screenshot(path='/home/claude/lumora/shots/%s.png'%n)
    def js(s,c): return s.g.evaluate(c)
    def on(s): return s.js("(document.querySelector('.on')||{}).textContent||''")[:60]
    def end(s): print('ERREURS',s.err); s.b.close(); s.p.stop()
def seed(kind='xtream',**x):
    now=int(time.time()*1000); S={'xtream':{'type':'xtream','url':'http://127.0.0.1:9001','user':'moi','pass':'bon','name':'Mon IPTV'},'xgros':{'type':'xtream','url':'http://127.0.0.1:9001','user':'moi','pass':'gros','name':'Gros IPTV'},'m3u':{'type':'m3u','url':'http://127.0.0.1:9001/list.m3u','name':'Ma playlist'},'enorme':{'type':'m3u','url':'http://127.0.0.1:9001/enorme.m3u','name':'Enorme'},'nx':{'type':'m3u','url':'http://127.0.0.1:9001/nx.m3u','name':'Essai'},'gros':{'type':'m3u','url':'http://127.0.0.1:9001/gros.m3u','name':'Mon IPTV'},'stalker':{'type':'stalker','url':'http://127.0.0.1:9001/c/','mac':'00:1A:79:11:22:33','name':'Portail'}}
    s={'pid':'p1','profiles':{'p1':{'id':'p1','t':now,'name':'Alex','color':'#ff3b5c','pin':''}},'sources':{k:dict(S[k],id=k,t=now,at=now) for k in kind.split(',') if k}}
    s.update(x); return s
