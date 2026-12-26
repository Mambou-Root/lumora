# t22 : les sources et le guide sont enregistres pour de bon.
# 1) premier demarrage = vraie synchronisation ; 2) redemarrage = 0 requete, affichage « Ouverture » (pas de cercle qui tourne) ;
# 3) le cache Android est vide (nettoyeur de TV, manque de place) puis redemarrage = toujours 0 requete ;
# 4) copie laissee dans le cache par la 1.1.x reprise sans retelechargement ; 5) le cercle resynchronise ; 6) supprimer la source efface sa copie.
import sys, json, time, random, urllib.request
sys.path.insert(0, '/home/claude/lumora/test')
exec(open('/home/claude/lumora/test/tvh.py').read())
G = lambda u: urllib.request.urlopen(u).read()
C = lambda: json.loads(G('http://127.0.0.1:9001/compteur'))
RAZ = lambda: G('http://127.0.0.1:9001/compteur/raz')
def srv(c): return {k: v for k, v in c.items() if not k.startswith(('/media', '/l/', '/affiche', '/logo')) and not k.endswith(('.svg', '.png', '.jpg'))}
def n(c): return sum(srv(c).values())
BAD = []
def ok(cond, msg):
    print('   ', 'OK ' if cond else 'ECHEC', msg)
    if not cond: BAD.append(msg)

R = str(random.randint(10**6, 10**7))
for kind in ['xtream', 'm3u']:
    sd = seed(kind); s = sd['sources'][kind]
    if kind == 'xtream': s['user'] = 'moi' + R          # adresse jamais vue : vrai premier telechargement
    else: s['url'] = s['url'] + ('&' if '?' in s['url'] else '?') + 'r=' + R
    print(kind)
    RAZ(); t = TV(960, 540, 2, ns='t22' + kind + R, seed_=sd)
    t.w(600); first = t.js("Object.values(Lumora.C.state).map(x=>x.s).join(',')")
    t.w(4000); n1 = n(C()); ch = t.js('Lumora.C.live.length')
    ok(n1 > 0 and ch > 0, '1er demarrage : synchronisation (%d requetes, %d chaines, etat au debut « %s »)' % (n1, ch, first))
    # 2) redemarrage
    RAZ(); t.g.reload()
    t.w(150); vu = t.js("(()=>{const e=document.querySelector('.empty h1');return [Object.values(Lumora.C.state).map(x=>x.s).join(','),e?e.textContent:'',document.querySelectorAll('.usync.turn').length].join(' | ')})()")
    t.w(3500); n2 = n(C()); ch2 = t.js('Lumora.C.live.length')
    ok(n2 == 0 and ch2 == ch, 'redemarrage : %d requete, %d chaines' % (n2, ch2))
    ok('Synchronisation' not in vu and 'wait' not in vu.split(' | ')[0] and vu.endswith(' 0'), 'affichage au redemarrage : %s' % vu)
    ok(t.js("document.querySelectorAll('.usync.turn').length") == 0, 'aucun cercle qui tourne une fois ouvert')
    # 3) cache Android vide (ce que font les nettoyeurs des TV)
    G('http://127.0.0.1:9000/dev/purge'); RAZ(); t.g.reload(); t.w(3500); n3 = n(C()); print('      requetes :', srv(C()))
    ok(n3 == 0 and t.js('Lumora.C.live.length') == ch, 'cache Android vide puis redemarrage : %d requete' % n3)
    # guide TV : relu depuis la copie, sans connexion
    ok(not any('xmltv' in k or 'epg' in k for k in srv(C())), 'guide TV relu sans connexion')
    # 5) le cercle
    RAZ(); t.js("document.querySelector('.usync').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); t.w(250)
    spin = t.js("document.querySelectorAll('.usync.turn').length"); t.w(3500); n5 = n(C()); toast = t.js("document.querySelector('#toast').textContent")
    ok(n5 > 0 and 'à jour' in toast, 'cercle : %d requetes, cercle qui tourne pendant la synchro=%s, message « %s »' % (n5, spin, toast))
    RAZ(); t.g.reload(); t.w(3500); ok(n(C()) == 0, 'apres le cercle, redemarrage : 0 requete')
    # 6) suppression
    t.js("Lumora.del && 0"); t.b.close(); t.p.stop()

# 4) copie de la 1.1.x (dans le cache) reprise par la 1.1.2 sans telechargement
u = 'http://127.0.0.1:9001/player_api.php?username=vieux' + R + '&password=bon'
from urllib.parse import quote
RAZ(); G('http://127.0.0.1:9000/dev/net?u=' + quote(u, safe='') + '&c=1000000')            # requete facon 1.1.1 (cache)
a = n(C()); RAZ(); G('http://127.0.0.1:9000/dev/net?u=' + quote(u, safe='') + '&c=1000000&k=src1')  # 1.1.2 : copie permanente
b = n(C()); G('http://127.0.0.1:9000/dev/purge'); RAZ(); G('http://127.0.0.1:9000/dev/net?u=' + quote(u, safe='') + '&c=1000000&k=src1')
c = n(C()); G('http://127.0.0.1:9000/dev/forget?sid=src1'); RAZ(); G('http://127.0.0.1:9000/dev/net?u=' + quote(u, safe='') + '&c=1000000&k=src1'); d = n(C())
print('reprise')
ok(a == 1 and b == 0 and c == 0, 'copie de la 1.1.1 reprise : 1re requete %d, reprise %d, apres cache vide %d' % (a, b, c))
ok(d == 1, 'source supprimee : sa copie est effacee (nouvelle requete %d)' % d)
print('TOTAL PROBLEMES', len(BAD), BAD)
