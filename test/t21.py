# t21 : l'affiche d'accueil TV garde ses boutons entiers (titres et résumés longs)
import sys, json
sys.path.insert(0, '/home/claude/lumora/test')
exec(open('/home/claude/lumora/test/tvh.py').read())

CHK = "(()=>{const h=document.querySelector('.hero'),b=document.querySelector('.hero .btns'),r=h.getBoundingClientRect(),q=b.getBoundingClientRect();return 'affiche '+Math.round(r.top)+'-'+Math.round(r.bottom)+' | boutons '+Math.round(q.top)+'-'+Math.round(q.bottom)+(q.bottom>r.bottom+0.5?' -> COUPES':' -> entiers')})()"
P = ("Au cours de leur voyage, Sacha et ses amis rencontrent un couple de magiciens qui leur confie "
     "une pierre mystérieuse. Celle-ci va se transformer en Jirachi, Pokémon miraculeux ayant le pouvoir "
     "d'exaucer tous les voeux ! Le couple de magiciens va alors tenter de s'en servir.")
CAS = [
    ('titre long', dict(k='movie', id='a', sid='x', n='FR| Pokémon : Jirachi, le génie des vœux - 2003', r=6.6, g='[FR] FAMILLE', y=2003, _d=1, plot=P)),
    ('titre tres long', dict(k='movie', id='b', sid='x', n='FR| Pokémon : Jirachi, le génie des vœux et la grande aventure du désert interdit - Édition remasterisée 2003', r=6.6, y=2003, _d=1, plot=P)),
    ('serie', dict(k='series', id='c', sid='x', n='[FR] Une très longue série au titre interminable qui ne finit jamais vraiment', y=2020, plot=P)),
    ('titre court', dict(k='movie', id='d', sid='x', n='Up', y=2009, _d=1, plot='Court.')),
]
BAD = []
for vw, vh, dpr, lab in [(960,540,2,'43"'), (1366,768,1,'32"'), (1280,720,1.5,'720p'), (1920,1080,1,'1080p'),
                         (1920,1080,2,'55"'), (960,492,2,'barre systeme'), (1280,800,1,'16:10')]:
    t = TV(vw, vh, dpr, ns='t21' + str(vw) + str(dpr), seed_=seed('xtream')); t.w(3000)
    print(lab)
    for nom, it in CAS:
        t.js('window.LumoraHero(%s)' % json.dumps(it)); t.w(600)
        r = t.js(CHK); titre = t.js("document.querySelector('.hero h1').textContent")
        print('  ', nom, ':', r, '|', titre[:40])
        if 'COUPES' in r: BAD.append(lab + ' ' + nom)
        if titre.startswith(('FR|', '[FR]')): BAD.append(lab + ' prefixe ' + nom)
    t.b.close(); t.p.stop()
print('TOTAL PROBLEMES', len(BAD), BAD)
