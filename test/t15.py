# Lecture jusqu'a la fin : films (mp4, ts, HLS, DASH), video d'un site, chaines en direct (HLS glissant, TS continu).
# Mesure : demarrage, coupures (nombre et duree), images figees, fin atteinte, etat de l'ecran apres la fin.
import sys,json; sys.path.insert(0,'/home/claude/lumora/test'); from h import *
B='http://127.0.0.1:9001'
CASES={'mp4':('Film MP4',B+'/media/a.mp4?fin',0),'ts':('Film TS',B+'/media/a.ts?fin',0),'hls':('Film HLS',B+'/media/hls/master.m3u8?fin',0),'dash':('Film DASH',B+'/media/dash.mpd?fin',0),
       'direct':('Direct HLS',B+'/direct/master.m3u8',150),'flux':('Direct TS continu',B+'/direct/flux.ts',150)}
MON="""(o)=>new Promise(res=>{const t0=performance.now();let start=0,stalls=[],st0=0,lastPos=-1,lastMove=performance.now(),froze=0,fz0=0,maxPos=0,end='';
(function f(){const a=Lumora.top(),n=performance.now(),e=a&&a.eng;if(!a||!a.item){end='lecteur ferme';return done();}
 const pos=e?e.st.pos:0,dur=e?e.st.dur:0,play=e&&e.st.playing;
 if(!start&&a.ok&&play&&pos>0.2)start=n-t0;
 if(start){ if(pos>lastPos+0.05||(o.live&&pos<lastPos-5)){lastPos=pos;lastMove=n;if(fz0){froze+=n-fz0;stalls.push(Math.round(n-fz0));fz0=0;}} else if(n-lastMove>700&&!fz0&&!a.paused)fz0=lastMove; maxPos=Math.max(maxPos,pos);}
 if(a.msg&&a.msg.style.display==='flex'&&!/réserve|Reprise/.test(a.msg.textContent)){end='message: '+a.msg.textContent.slice(0,70);return done();}
 if(!o.live&&start&&dur&&(e.v&&e.v.ended||pos>=dur-0.6)){end='fin atteinte';return setTimeout(done,2500);}
 if(o.live&&n-t0>o.live*1000){end='duree de test ecoulee';return done();}
 if(n-t0>(o.max||200)*1000){end='trop long';return done();}
 setTimeout(f,100)})();
function done(){const a=Lumora.top();res({demarrage_ms:Math.round(start),coupures:stalls.length,coupures_ms:stalls,fige_total_ms:Math.round(froze),position_max:Math.round(maxPos*10)/10,duree:a&&a.eng?Math.round(a.eng.st.dur*10)/10:null,fin:end,
 apres:document.querySelector('.player')?('lecteur encore ouvert'+(document.querySelector('.player .msg[style*=flex]')?' + message':'')):'retour a l\\'ecran precedent',moteur:a&&a.eng?a.eng.name+'/'+a.kind:'-'})}})"""
def run(key,kb=0,lat=0,link='auto',vieux=False):
    lab,u,live=CASES[key]; s=seed(''); s['set']={'link':link,'pvw':'off'}
    t=T(True,ns='f'+key+str(kb),seed=s); t.w(1500)
    if kb: c=t.c.new_cdp_session(t.g); c.send('Network.enable'); c.send('Network.emulateNetworkConditions',{'offline':False,'latency':lat,'downloadThroughput':kb*125,'uploadThroughput':kb*125})
    if live: t.js("Lumora.play({item:{k:'live',id:'t_%s',n:'%s',g:'x'},direct:{url:'%s'}});0"%(key,lab,u))
    else: t.js("Lumora.play({item:{k:'link',id:'t_%s',n:'%s',u:'%s',g:'x'}});0"%(key,lab,u))
    r=t.g.evaluate(MON,{'live':live,'max':240}); print(lab+(' 3G' if kb else ''),json.dumps(r,ensure_ascii=False),'ERREURS',t.err[:3]); t.b.close(); t.p.stop()
def site():
    s=seed(''); s['set']={'pvw':'off'}; t=T(True,ns='fsite',seed=s); t.w(1500)
    t.js("onShared('http://127.0.0.1:9000/site/film0.html')")
    for i in range(80):
        t.w(150)
        if t.js("!!document.querySelector('.brw .hin .btn.pri')"): break
    t.w(1200); t.g.locator('.brw .hin .btn.pri').click()
    r=t.g.evaluate(MON,{'live':0,'max':200}); print('Video de site',json.dumps(r,ensure_ascii=False),'ERREURS',t.err[:3]); t.b.close(); t.p.stop()
if __name__=='__main__':
    if sys.argv[1]=='site': site(); sys.exit()
    a=sys.argv[1:]; kb=int(a[1]) if len(a)>1 else 0; run(a[0],kb,300 if kb else 0,'faible' if kb else 'auto')
