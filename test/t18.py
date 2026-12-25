# Synchronisation des sources : au demarrage, la copie enregistree sert (aucune requete au serveur) ;
# la source ne se resynchronise que par le cercle de sa tuile ou de l'ecran Sources.
import sys,json,urllib.request; sys.path.insert(0,'/home/claude/lumora/test'); exec(open('/home/claude/lumora/test/tvh.py').read())
C=lambda: json.loads(urllib.request.urlopen('http://127.0.0.1:9001/compteur').read())
RAZ=lambda: urllib.request.urlopen('http://127.0.0.1:9001/compteur/raz').read()
def srv(c): return {k:v for k,v in c.items() if not k.startswith(('/media','/l/','/affiche','/logo')) and not k.endswith(('.svg','.png','.jpg'))}
for kind in ['xtream','m3u','stalker']:
    RAZ(); t=TV(960,540,2,ns='sync'+kind,seed_=seed(kind)); t.w(3500); n1=srv(C()); ch1=t.js("Lumora.C.live.length")
    RAZ(); t.g.reload(); t.w(3500); n2=srv(C()); ch2=t.js("Lumora.C.live.length"); st=t.js("Object.values(Lumora.C.state).map(x=>x.s).join(',')")
    RAZ(); t.k('down',300); t.k('right',300); f=t.foc(); t.k('ok',200); t.w(3000); n3=srv(C()); toast=t.js("document.querySelector('#toast').textContent")
    print(kind,'| 1er demarrage : %d requetes, %d chaines | 2e demarrage : %d requetes %s, %d chaines, etat %s | cercle (%s) : %d requetes, message « %s »'%(sum(n1.values()),ch1,sum(n2.values()),list(n2)[:3],ch2,st,f.split('[')[1].split(']')[0],sum(n3.values()),toast),'ERREURS',t.err[:2]); t.b.close(); t.p.stop()
