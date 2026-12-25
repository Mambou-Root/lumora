# Compte Xtream de taille reelle (8 000 chaines, 15 000 films, 3 000 series) sur TV, processeur ralenti comme une box.
import sys,json,time; sys.path.insert(0,'/home/claude/lumora/test'); exec(open('/home/claude/lumora/test/tvh.py').read())
slow=int(sys.argv[1]) if len(sys.argv)>1 else 4
t=TV(960,540,2,ns='xg%d'%slow,seed_=seed('xgros')); cd=t.c.new_cdp_session(t.g); cd.send('Emulation.setCPUThrottlingRate',{'rate':slow})
t0=time.time(); t.g.reload(); t.g.wait_for_function("window.Lumora&&Lumora.C.live.length>7000&&Lumora.C.movies.length>14000",timeout=180000,polling=200); a=time.time()-t0
print('catalogue charge en %.1f s : %d chaines, %d films, %d series'%(a,t.js("Lumora.C.live.length"),t.js("Lumora.C.movies.length"),t.js("Lumora.C.series.length")))
t0=time.time(); t.g.reload(); t.g.wait_for_function("window.Lumora&&Lumora.C.live.length>7000",timeout=180000,polling=200); print('redemarrage (copie enregistree) : %.1f s'%(time.time()-t0))
t.w(1500); t0=time.time(); t.g.locator('#side .tab',has_text='TV en direct').click(force=True); t.g.wait_for_selector('.rlist .ch, .rlist [data-f]',timeout=60000); print('ouverture des chaines : %.1f s'%(time.time()-t0))
t.k('right',300); t0=time.time()
for i in range(20): t.k('down',0)
t.w(200); print('20 appuis bas : %.1f s, focus %s'%(time.time()-t0,t.foc()))
t0=time.time(); t.g.locator('#side .tab',has_text='Recherche').click(force=True); t.w(400); inp=t.g.locator('.view input').first; inp.fill('numero 1234'); t.g.wait_for_function("document.body.innerText.indexOf('Film numero 1234')>=0",timeout=60000); print('recherche « numero 1234 » : %.1f s'%(time.time()-t0))
print('ERREURS',t.err[:3]); t.b.close(); t.p.stop()
