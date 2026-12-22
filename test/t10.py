# Connexion faible simulee : debit et latence d'une 3G, memes flux, 45 s d'observation
import sys; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
def run(link,url,kb,name,item=None):
    s=seed('gros'); s['set']={'link':link,'pvw':'off'}
    t=T(True,ns='n%s%d%s'%(link,kb,name),seed=s); t.w(1800); t.js("new Promise(r=>{const s=document.createElement('script');s.src='lib/hls.min.js';s.onload=r;document.head.appendChild(s)})"); t.js("0"); cdp=t.c.new_cdp_session(t.g); cdp.send('Network.enable'); cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':350,'downloadThroughput':kb*1000/8,'uploadThroughput':kb*1000/8})
    t.js("window.W={start:0,stall:0,ms:0,t0:Date.now()};window.TT=[];const o=toast;window.toast=o;0")
    if item: t.js("Lumora.play({item:Lumora.C.live.filter(x=>x.n==='%s')[0],list:Lumora.C.live});0"%item)
    else: t.js("onShared('%s');0"%url)
    t.w(300); pos=[]; lab=''
    st=None; frozen=0; prev=0; stalls=0; was=True
    for i in range(90):
        t.w(500); p=t.js("(()=>{const a=Lumora.top(),e=a.eng;return e?[e.st.pos,a.eng.v?a.eng.v.videoHeight:0,a.spin.style.display,a.pct.textContent,a.item.n]:[0,0,'','','']})()")
        if p[0]>0.3 and st is None: st=(i+1)*.5
        if st is not None:
            mv=p[0]-prev>0.05
            if not mv: frozen+=.5
            if was and not mv: stalls+=1
            was=mv
        prev=p[0]; lab=p
    print('%-8s %4d kb/s %-7s demarre apres %s s | coupures %d | temps fige %.1f s | image %sp | %s | lu %.0f s'%(link,kb,name,st,stalls,frozen,lab[1],lab[4],lab[0]),t.js("(document.querySelector('.pnb')||{}).textContent")); print(' ',[e for e in t.err][:3]); t.b.close(); t.p.stop()
M='http://127.0.0.1:9001/media/hls3/master.m3u8'
for l in('rapide','faible'): run(l,M,300,'hls')
for l in('rapide','faible'): run(l,None,500,'chaine','Canal Match FHD')
