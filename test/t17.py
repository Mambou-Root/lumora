# Ecrans TV de toutes tailles : 32" HD, 43" Full HD (3 densites), 55" 4K, TV avec barre systeme, 16/10.
# Parcours : premier demarrage, profil, accueil vide, chaque formulaire de source (avec et sans clavier), accueil rempli,
# chaines, reglages. Signale tout element hors de l'ecran ou toute fenetre coupee.
import sys; sys.path.insert(0,'/home/claude/lumora/test'); exec(open('/home/claude/lumora/test/tvh.py').read())
ECRANS=[('32p-HD',1366,768,1),('43p-FHD-xhdpi',960,540,2),('43p-FHD-hdpi',1280,720,1.5),('43p-FHD-mdpi',1920,1080,1),('55p-4K',1920,1080,2),('barre-systeme',960,492,2),('16-10',1280,800,1)]
CHK="""(()=>{const W=innerWidth,H=innerHeight,bad=[];const inScroll=e=>{for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(/(auto|scroll)/.test(s.overflowY+s.overflowX)&&p.scrollHeight>p.clientHeight+1)return true;if(s.overflow==='hidden'&&p!==document.body&&p.getBoundingClientRect().height<H)return true}return false};
const m=document.querySelector('.modal .box');const scope=m||document.querySelector('.view:last-of-type')||document.body;
[].forEach.call(scope.querySelectorAll('[data-f],h1,h2,.btn'),e=>{if(!e.offsetParent)return;const r=e.getBoundingClientRect();if(r.width<2)return;if((r.bottom>H+1||r.right>W+1||r.top<-1||r.left<-1)&&!inScroll(e))bad.push(((e.textContent||e.placeholder||e.className)+'').trim().slice(0,22)+'@'+Math.round(r.bottom)+'/'+H)});
if(m&&!document.documentElement.classList.contains('kb')&&m.scrollHeight>m.clientHeight+2)bad.push('fenetre a faire defiler '+m.scrollHeight+'>'+m.clientHeight);
const v=[].slice.call(document.querySelectorAll('.view')).pop();if(!m&&v&&(v.querySelector('.empty')||v.classList.contains('profiles'))&&v.scrollHeight>v.clientHeight+2)bad.push('ecran a faire defiler '+v.scrollHeight+'>'+v.clientHeight);
if(m){const r=m.getBoundingClientRect();if(r.bottom>H+1||r.top<-1)bad.push('fenetre coupee '+Math.round(r.top)+'-'+Math.round(r.bottom)+'/'+H)}return bad.length?'PROBLEME '+bad.slice(0,4).join(' ; '):'ok'})()"""
tot=0
for lab,vw,vh,dpr in ECRANS:
    R=[]; t=TV(vw,vh,dpr,ns='e'+lab)
    def ck(n): 
        global tot; r=t.js(CHK); R.append(n+':'+r); tot+=('PROBLEME' in r)
    ck('bienvenue'); t.k('ok',800); ck('profil'); t.js("document.querySelector('.modal input').value='André'")
    for i in range(4): t.k('down',120)
    t.k('right'); t.k('ok',1200)
    if 'Qui regarde' in t.js("document.body.innerText"): t.k('ok',1200)
    ck('accueil vide')
    if lab=='43p-FHD-xhdpi': t.shot('t17_accueil_vide')
    t.k('right'); t.k('ok',700); ck('page sources')
    for j,f in enumerate(['M3U','Xtream','Stalker','mHub','Lien']):
        t.k('ok',600); ck(f); 
        if f=='Xtream':
            t.js("document.querySelector('.modal input').focus()"); t.kb(True); ck('Xtream+clavier'); 
            if lab=='43p-FHD-xhdpi': t.shot('t17_xtream_clavier')
            t.js("const i=[...document.querySelectorAll('.modal input')].pop();i.focus()"); t.w(400); ck('Xtream+clavier dernier champ'); t.js("document.activeElement.blur()"); t.kb(False)
        t.k('back',400); t.k('right',150)
    t.end_=0; t.b.close(); t.p.stop()
    # accueil avec sources
    t=TV(vw,vh,dpr,ns='f'+lab,seed_=seed('m3u,xtream')); t.w(2500); ck('accueil rempli')
    if lab=='43p-FHD-xhdpi': t.shot('t17_accueil')
    t.g.locator('#side .tab',has_text='TV en direct').click(force=True); t.w(900); ck('chaines')
    t.g.locator('#side .tab',has_text='Réglages').click(force=True); t.w(600); ck('reglages')
    t.g.locator('.sn',has_text='Sources').click(); t.w(400); ck('reglages sources')
    print(lab,vw,'x',vh,'@',dpr,'|',' | '.join(R),'| erreurs',t.err[:2]); t.b.close(); t.p.stop()
print('TOTAL PROBLEMES',tot)
