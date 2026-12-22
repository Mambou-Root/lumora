# Temps ressenti : ouverture d'une chaine, zapping, film en connexion faible, video d'un site. Reseau rapide et 3G simulee.
import sys,statistics; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
WAIT="""(old)=>new Promise(r=>{const t0=performance.now();let black=0,lt=t0,p0=null;(function f(){const a=Lumora.top(),n=performance.now(),e=a.eng,v=a.video,fz=a.el.querySelector('.freeze');
 const pic=(e&&e.st.playing&&v.readyState>=2&&a.ok)||(fz&&fz.style.display!=='none'&&fz.width>0);if(!pic)black+=n-lt;lt=n;
 if(a.ok&&e&&a.item.id!==old){const p=e.st.pos;if(p0==null)p0=p;else if(p-p0>0.15)return r([Math.round(n-t0),Math.round(black),a.item.n])}
 if(a.msg&&a.msg.style.display==='flex')return r([-1,Math.round(black),a.msg.textContent.slice(0,60)]);if(n-t0>60000)return r([-2,Math.round(black),'trop long']);setTimeout(f,40)})()})"""
def net(t,kb,lat):
    c=t.c.new_cdp_session(t.g); c.send('Network.enable')
    if kb: c.send('Network.emulateNetworkConditions',{'offline':False,'latency':lat,'downloadThroughput':kb*125,'uploadThroughput':kb*125})
def run(label,kb,lat,link):
    s=seed('nx'); s['set']={'link':link,'pvw':'off'}; t=T(True,ns='m'+label+str(kb),seed=s); t.w(2200)
    t.js("new Promise(r=>{const s=document.createElement('script');s.src='lib/hls.min.js';s.onload=r;document.head.appendChild(s)})"); net(t,kb,lat)
    t.js("Lumora.play({item:Lumora.C.live[0],list:Lumora.C.live});0"); o=t.g.evaluate(WAIT,'x'); Z=[]
    for i in range(5):
        t.w(2500); old=t.js("Lumora.top().item.id"); t.js("Lumora.top().zapTo(1);0"); Z.append(t.g.evaluate(WAIT,old))
    t.js("Lumora.top().zapTo(1);0"); t.w(120); t.js("Lumora.top().zapTo(1);0"); t.w(120); old=t.js("Lumora.top().item.id"); t.js("Lumora.top().zapTo(1);0"); q=t.g.evaluate(WAIT,old)
    reqs=t.js("performance.getEntriesByType('resource').filter(x=>/\\/z\\/\\d/.test(decodeURIComponent(x.name))).length")
    t.js("onKey('stop',1)"); t.w(300); t.js("Lumora.S.set.link='%s';Lumora.play({item:{k:'link',id:'film',n:'Film',u:'http://127.0.0.1:9001/media/a.mp4?film',g:'x'}});0"%link); f=t.g.evaluate(WAIT,'x'); t.js("onKey('stop',1)"); t.w(300)
    t.js("onShared('http://127.0.0.1:9000/site/film0.html')"); t.w(500); 
    for i in range(80):
        t.w(150)
        if t.js("!!document.querySelector('.brw .hin .btn.pri')"): break
    t.w(1200); t.g.locator('.brw .hin .btn.pri').click(); w=t.g.evaluate(WAIT,'x')
    zs=[z[0] for z in Z if z[0]>0]
    print('%-8s ouverture %5d ms | zapping median %5d ms (max %d, noir %d ms) | 3 appuis rapides %5d ms, %d flux ouverts | film %5d ms | site %5d ms'%(label,o[0],statistics.median(zs) if zs else -1,max(zs) if zs else -1,statistics.median([z[1] for z in Z]),q[0],reqs,f[0],w[0]),[z for z in Z if z[0]<0][:1],t.err[:2]); t.b.close(); t.p.stop()
run('rapide',0,0,'auto'); run('3G',600,300,'faible')
