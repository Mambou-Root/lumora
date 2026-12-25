import sys,json; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
from playwright.sync_api import sync_playwright
class TV:
    def __init__(s,vw=960,vh=540,dpr=2,ns='x',tv=1,seed_=None):
        s.p=sync_playwright().start(); s.b=s.p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
        s.c=s.b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=dpr); s.g=s.c.new_page(); s.err=[]
        s.g.on('pageerror',lambda e:s.err.append(str(e)[:200]))
        if seed_: s.c.add_init_script("if(!localStorage.getItem('%s:state'))localStorage.setItem('%s:state',%s)"%(ns,ns,json.dumps(json.dumps(seed_))))
        s.g.goto('http://127.0.0.1:9000/?tv=%d&ns=%s'%(tv,ns)); s.g.wait_for_timeout(2500)
    def k(s,key,d=250): s.g.evaluate("onKey('%s',1);onKey('%s',0)"%(key,key)); s.g.wait_for_timeout(d)
    def js(s,c): return s.g.evaluate(c)
    def w(s,ms): s.g.wait_for_timeout(ms)
    def foc(s): return s.js("(()=>{const o=document.querySelector('.on');if(!o)return'aucun';const r=o.getBoundingClientRect();return ((o.textContent||o.placeholder||o.value||'').trim().slice(0,24))+' ['+o.tagName+'.'+(o.className||'').toString().slice(0,30)+'] '+[r.left,r.top,r.width,r.height].map(Math.round)+(r.bottom>innerHeight+1||r.top<-1?' HORS ECRAN':'')})()")
    def shot(s,n): s.g.screenshot(path='/home/claude/lumora/shots/%s.png'%n)
    def kb(s,on):  # clavier Android a l'ecran : la WebView perd ~45 % de sa hauteur (adjustResize)
        v=s.g.viewport_size; s.g.set_viewport_size({'width':v['width'],'height':int(v['height']*0.55) if on else int(v['height']/0.55)}); s.w(500)
    def end(s): print('ERREURS',s.err[:3]); s.b.close(); s.p.stop()
