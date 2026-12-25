# Faux fournisseur IPTV + faux site de streaming, contenus inventes. Port 9001.
import re,http.server, json, os, time, urllib.parse as U, socketserver, datetime as D
M=os.path.join(os.path.dirname(os.path.abspath(__file__)),'media'); B='http://127.0.0.1:9001'
CH=[('Horizon TV','horizon.tv','Général'),('Le Quotidien 24','quotidien.24','Infos'),('Sport Arena HD','sport.arena','Sport'),('Ciné Lune','cine.lune','Cinéma'),('Docs Planète','docs.planete','Découverte'),('Kids Bulle','kids.bulle','Enfants'),('Musika','musika','Musique'),('Studio Congo','studio.congo','Afrique'),('Nuit Adulte XXX','','XXX Adultes')]+[('Canal Test %d'%i,'','Divers') for i in range(10,140)]
MV=['Nova Horizon','Les Ombres','Riviera','Station 9','Le Dernier Été','Kitsune','Abysses','Mirage','Écho','Orbital','Sable','Le Phare','Minuit Rouge','Les Voisins du 6e','Cap Lointain','Papier Bleu','La Traversée','Hibiscus','Grand Large','Quai 14','Sept Lunes','Atlas','Brume','Le Relais']
PG=['Journal du soir','Les Routes du Fleuve','Le Grand Match','Magazine Santé','Ciné-club','Planète Bleue','Débat','Météo','Nuit documentaire','Cuisine du monde']
def epg():
    n=int(time.time())//1800*1800; o=['<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE tv SYSTEM "xmltv.dtd"><tv>']
    f=lambda t:D.datetime.utcfromtimestamp(t+3600).strftime('%Y%m%d%H%M%S')+' +0100'
    for c in CH[:8]: o.append('<channel id="%s"><display-name>%s</display-name></channel>'%(c[1],c[0]))
    for k,c in enumerate(CH[:8]):
        t=n-8*3600;i=k
        while t<n+20*3600:
            d=[1800,3600,5400][(i+k)%3]; o.append('<programme start="%s" stop="%s" channel="%s"><title>%s</title><desc>Un programme inventé pour les essais &amp; rien d\'autre.</desc></programme>'%(f(t),f(t+d),c[1],PG[i%10])); t+=d;i+=1
    return ''.join(o)+'</tv>'
def m3u(): 
    o=['#EXTM3U x-tvg-url="%s/epg.xml"'%B]
    for i,c in enumerate(CH): o.append('#EXTINF:-1 tvg-id="%s" tvg-chno="%d" group-title="%s"%s,%s\n%s/%s'%(c[1],i+1,c[2],' catchup="shift" catchup-days="7"' if i<4 else '',c[0],B,'live/%d'%i if i==1 else 'media/hls/master.m3u8?c=%d'%i))
    for i,m in enumerate(MV): o.append('#EXTINF:-1 group-title="%s",%s (20%d)\n%s/media/a.mp4?m=%d'%(['Science-fiction','Drame','Aventure'][i%3],m,10+i%16,B,i))
    for s in 1,2:
        for e in range(1,6): o.append('#EXTINF:-1 group-title="Séries",Le Signal S%02dE%02d Chapitre %d\n%s/media/a.mp4?s=%d&e=%d'%(s,e,e,B,s,e))
    o.append('#EXTINF:-1 group-title="Pannes",Chaîne en panne\n%s/404.m3u8'%B); return '\n'.join(o)
T0=time.time()
CNT={}
class H(http.server.BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def do_POST(s):
        # extension mHub v1 : POST /v1/mediahubmx*.json
        n=int(s.headers.get('Content-Length') or 0); b=json.loads(s.rfile.read(n) or b'{}'); p=s.path.split('?')[0]
        if p=='/v1/mediahubmx.json': return s.out(json.dumps({'id':'v1.demo','name':'Ancienne Démo','version':'1.0.0','type':'worker','sdkVersion':'1.0.0','itemTypes':['movie'],'actions':['catalog','item'],'catalogs':[{'id':'','name':'Anciens films'}]}))
        if p=='/v1/mediahubmx-catalog.json': return s.out(json.dumps({'nextCursor':None,'items':[{'type':'movie','ids':{'id':'a%d'%i},'name':m,'images':{'poster':B+'/affiche/%d.svg'%i},'sources':[{'type':'url','url':B+'/media/a.mp4?v1'}]} for i,m in enumerate(MV[:6])]}))
        return s.out('{}','application/json',404)
    def log_message(s,*a): pass
    def out(s,b,t='application/json',c=200,h={}):
        b=b if isinstance(b,bytes) else b.encode(); s.send_response(c); s.send_header('Content-Type',t); s.send_header('Content-Length',str(len(b)))
        for k in h: s.send_header(k,h[k])
        s.end_headers(); s.wfile.write(b)
    def file(s,p,t):
        d=open(p,'rb').read(); r=s.headers.get('Range')
        if r: a,b=r[6:].split('-'); a=int(a); b=int(b) if b else len(d)-1; s.out(d[a:b+1],t,206,{'Content-Range':'bytes %d-%d/%d'%(a,b,len(d)),'Accept-Ranges':'bytes'})
        else: s.out(d,t,200,{'Accept-Ranges':'bytes'})
    def do_GET(s):
        u=U.urlparse(s.path);q={k:v[0] for k,v in U.parse_qs(u.query).items()};p=u.path
        # compteur de requetes (tests de synchronisation)
        if p=='/compteur': return s.out(json.dumps(CNT))
        if p=='/compteur/raz': CNT.clear(); return s.out('{}')
        k=p+('?'+q['action'] if 'action' in q else ''); CNT[k]=CNT.get(k,0)+1
        try:
            if p.startswith('/interdit/'): return s.out('non','text/plain',403)
            if p.startswith('/mh/'):
                J=lambda x:s.out(json.dumps(x)); n=int(time.time()); I=lambda t:D.datetime.utcfromtimestamp(t).strftime('%Y-%m-%dT%H:%M:%SZ'); q2=q.get('search','').lower()
                if p=='/mh/mhub-addon.json': return J({'id':'ex.liste','name':'Liste de démonstration','specVersion':2,'addons':[{'url':'./cine','name':'Ciné Démo','description':'Films et direct','enabled':True},{'url':'./liens','name':'Liens Démo','description':'Fournit les liens'}]})
                if p=='/mh/cine/mhub-addon.json': return J({'id':'ex.cine','name':'Ciné Démo','specVersion':2,'resources':['catalog','item'],'types':['video','series','live'],'catalogs':[{'id':'pop','name':'Populaires','type':'video','features':{'search':True}},{'id':'ser','name':'Séries démo','type':'series'},{'id':'live','name':'Direct démo','type':'live'}]})
                if p=='/mh/cine/catalog/video/pop.json':
                    L=[{'id':'f%d'%i,'name':m,'type':'video','ids':{'demo':'f%d'%i},'year':2020+i%6,'images':{'poster':B+'/affiche/%d.svg'%i},**({'sources':[{'url':B+'/media/a.mp4?mh=%d'%i}]} if i%2==0 else {})} for i,m in enumerate(MV)]
                    if q2: return J({'items':[x for x in L if q2 in x['name'].lower()]})
                    c=int(q.get('cursor') or 0); return J({'items':L[c:c+10],'nextCursor':str(c+10) if c+10<len(L) else None})
                if p=='/mh/cine/catalog/series/ser.json': return J({'items':[{'id':'s1','name':'La Cour','type':'series','images':{'poster':B+'/affiche/5.svg'}}]})
                if p=='/mh/cine/item/series/s1.json': return J({'id':'s1','name':'La Cour','type':'series','description':'Une cour, douze voisins.','children':[{'id':'s1e%d'%e,'name':'Voisin %d'%e,'type':'video','season':1,'episode':e,'sources':[{'url':B+'/media/hls/master.m3u8'}]} for e in (1,2,3)]})
                if p.startswith('/mh/cine/item/video/'): return J({'id':p.split('/')[-1][:-5],'name':'x','type':'video','description':'Fiche venue de l\'extension.','runtime':5400,'cast':['A. Morel',{'name':'L. Varga'}],'ids':{'demo':p.split('/')[-1][:-5]}})
                if p=='/mh/cine/catalog/live/live.json': return J({'items':[{'id':'c1','name':'Démo Un','type':'live','url':B+'/media/hls/master.m3u8','epg':[{'title':'Concert du soir','start':I(n-900),'end':I(n+2700)}]}]})
                if p=='/mh/liens/mhub-addon.json': return J({'id':'ex.liens','name':'Liens Démo','specVersion':2,'resources':['source','resolve'],'types':['video'],'idPrefixes':['demo'],'urlPatterns':[B+'/page/*']})
                if p.startswith('/mh/liens/source/video/'): return J({'sources':[{'url':B+'/page/'+p.split(':')[-1][:-5]}]})
                if p=='/mh/liens/resolve': return J({'url':B+'/media/hls/master.m3u8','format':'hls'})
                if p.startswith('/mh/prive/'): return J({'id':'ex.prive','name':'Privée','specVersion':2,'identity':'required','resources':['catalog'],'types':['video'],'catalogs':[{'id':'a','name':'A','type':'video'}]})
                return s.out('{}','application/json',404)
            if p=='/enorme.m3u':
                G=['FR| Sport','FR| Cinéma','FR| Infos','AF| Congo','AF| Cameroun','EN| Movies','AR| News','Enfants','Musique','Documentaires']
                return s.out('#EXTM3U\n'+'\n'.join('#EXTINF:-1 tvg-id="c%d" tvg-name="Chaine %d" tvg-logo="http://127.0.0.1:9001/l/%d.png" group-title="%s",Chaine %d HD\n%s/media/hls3/master.m3u8?c=%d'%(k,k,k,G[k%10],k,B,k) for k in range(20000)),'audio/x-mpegurl')
            if p=='/nx.m3u':
                return s.out('#EXTM3U\n'+'\n'.join('#EXTINF:-1 tvg-chno="%d" group-title="Essai",Essai %d\n%s/z/%d'%(k,k,B,k) for k in range(1,31)),'audio/x-mpegurl')
            if p.startswith('/z/'):
                time.sleep(0.15); return s.out('',c=302,h={'Location':'/media/hls3/master.m3u8?z='+p[3:]})
            if p=='/gros.m3u':
                o=['#EXTM3U x-tvg-url="%s/epg.xml"'%B]; G=['FR | Généralistes','FR | Infos','FR | Sport','FR | Cinéma','FR | Enfants','AF | Congo','AF | Cameroun','AF | Côte d’Ivoire','EN | News','EN | Sports','AR | عام','ES | Deportes','Musique','Découverte','XXX Adultes','PT | Geral','DE | Allgemein']; k=0
                for g in G:
                    for i in range(9 if g!=G[0] else 8):
                        k+=1; n=CH[k-1] if k<=8 else ('Chaîne %d'%k,'')
                        o.append('#EXTINF:-1 tvg-id="%s" tvg-chno="%d" group-title="%s",%s\n%s/media/hls/%s.m3u8?g=%d'%(n[1],k,g,n[0],B,'master',k))
                o.append('#EXTINF:-1 group-title="FR | Sport",Canal Match FHD\n%s/media/hls3/hi.m3u8?v=1\n#EXTINF:-1 group-title="FR | Sport",Canal Match SD\n%s/media/hls3/lo.m3u8?v=2'%(B,B))
                for i,m in enumerate(MV): o.append('#EXTINF:-1 tvg-logo="%s/affiche/%d.svg" group-title="%s",%s\n%s/media/a.mp4?m=%d'%(B,i,['VOD | Science-fiction','VOD | Drame','VOD | Comédie'][i%3],m,B,i))
                return s.out('\n'.join(o),'audio/x-mpegurl')
            if p=='/list.m3u': return s.out(m3u(),'audio/x-mpegurl')
            if p in('/epg.xml','/xmltv.php'): return s.out(epg(),'text/xml')
            # Vraie chaine en direct imitee : fenetre glissante HLS (6 segments de 4 s), et flux TS continu
            if re.match(r'^/version(\d+)\.json$',p):  # fichier de version de test (mises a jour)
                vc=int(re.match(r'^/version(\d+)\.json$',p).group(1)); return s.out(json.dumps({'versionCode':vc,'versionName':'1.1.%d'%(vc-2),'apk':'https://exemple.test/Lumora-%d.apk'%vc,'sha256':'ab'*32,'size':1619677,'min':23,'notes':['Correctifs pour les grands écrans TV','Synchronisation des sources à la demande']}))
            if p=='/direct/master.m3u8': return s.out('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=170000,RESOLUTION=256x144\nlo.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=1900000,RESOLUTION=1280x720\nhi.m3u8\n','application/vnd.apple.mpegurl')
            if p in('/direct/lo.m3u8','/direct/hi.m3u8'):
                q=p[8:10]; N=45; e=int((time.time()-T0)/4)+6; b=e-6; o=['#EXTM3U','#EXT-X-VERSION:3','#EXT-X-TARGETDURATION:4','#EXT-X-MEDIA-SEQUENCE:%d'%b,'#EXT-X-DISCONTINUITY-SEQUENCE:%d'%(b//N)]
                for n in range(b,e):
                    if n%N==0 and n>b: o.append('#EXT-X-DISCONTINUITY')
                    o+=['#EXTINF:4.000000,','/media/hls3/%s%d.ts'%(q,n%N)]
                return s.out('\n'.join(o)+'\n','application/vnd.apple.mpegurl')
            if p=='/direct/flux.ts':
                d=open(M+'/a.ts','rb').read(); rate=len(d)/60.0*1.25; s.send_response(200); s.send_header('Content-Type','video/mp2t'); s.end_headers(); t0=time.time(); sent=0
                try:
                    while True:
                        for i in range(0,len(d),32768):
                            s.wfile.write(d[i:i+32768]); sent+=32768; w=sent/rate-(time.time()-t0)
                            if w>0: time.sleep(w)
                except Exception: return
            if p.startswith('/live/') and p.count('/')==2: return s.out('',c=302,h={'Location':'/media/a.ts'})
            if p.startswith('/media/'): f=os.path.normpath(M+U.unquote(p[6:])); return s.file(f,{'m3u8':'application/vnd.apple.mpegurl','mp4':'video/mp4','ts':'video/mp2t','mpd':'application/dash+xml'}.get(f.split('.')[-1],'application/octet-stream')) if os.path.exists(f) else s.out('non','text/plain',404)
            if p=='/player_api.php':
                if q.get('password')=='gros':  # compte de taille reelle : 8 000 chaines, 15 000 films, 3 000 series
                    a=q.get('action',''); n=int(time.time()); import random; R=random.Random(7)
                    LC=['FR| GENERALISTES','FR| SPORT','FR| CINEMA','FR| INFO','FR| ENFANTS','FR| DOCUMENTAIRES','AF| CONGO','AF| CAMEROUN','AF| COTE D IVOIRE','AF| SENEGAL','EN| UK','EN| USA','AR| MBC','PT| PORTUGAL','ES| ESPAÑA','DE| DEUTSCHLAND','IT| ITALIA','4K| UHD','XXX| ADULTES','FR| VIP']+['PAYS %d'%i for i in range(40)]
                    if not a: return s.out(json.dumps({'user_info':{'auth':1,'status':'Active','exp_date':str(n+200*86400),'max_connections':'1','allowed_output_formats':['m3u8','ts']},'server_info':{'timestamp_now':n,'time_now':D.datetime.utcfromtimestamp(n+3600).strftime('%Y-%m-%d %H:%M:%S')}}))
                    if a=='get_live_categories': return s.out(json.dumps([{'category_id':str(i+1),'category_name':c} for i,c in enumerate(LC)]))
                    if a=='get_live_streams': return s.out(json.dumps([{'num':i+1,'name':'%s %s %d%s'%(LC[i%60].split('| ')[-1].title(),R.choice(['TV','Channel','Plus','HD','Max']),i,R.choice([' HD',' FHD',' SD',''])),'stream_id':10000+i,'stream_icon':'','epg_channel_id':'c%d'%i,'category_id':str(i%60+1),'tv_archive':0} for i in range(8000)]))
                    if a=='get_vod_categories': return s.out(json.dumps([{'category_id':str(100+i),'category_name':'VOD | Genre %d'%i} for i in range(50)]))
                    if a=='get_vod_streams': return s.out(json.dumps([{'name':'Film numero %d (%d)'%(i,1980+i%45),'stream_id':50000+i,'stream_icon':'','rating':str(i%10),'added':str(n-i*600),'category_id':str(100+i%50),'container_extension':'mp4'} for i in range(15000)]))
                    if a=='get_series_categories': return s.out(json.dumps([{'category_id':str(300+i),'category_name':'SERIES | %d'%i} for i in range(30)]))
                    if a=='get_series': return s.out(json.dumps([{'name':'Serie %d'%i,'series_id':80000+i,'cover':'','category_id':str(300+i%30),'rating':'7','plot':'Resume.','last_modified':str(n-i*900)} for i in range(3000)]))
                    return s.out('[]')
                if q.get('password')!='bon': return s.out(json.dumps({'user_info':{'auth':0}}))
                a=q.get('action'); n=int(time.time())
                if not a: return s.out(json.dumps({'user_info':{'auth':1,'status':'Active','exp_date':str(n+90*86400),'max_connections':'1','allowed_output_formats':['m3u8','ts']},'server_info':{'timestamp_now':n,'time_now':D.datetime.utcfromtimestamp(n+3600).strftime('%Y-%m-%d %H:%M:%S')}}))
                if a=='get_live_categories': return s.out(json.dumps([{'category_id':'1','category_name':'Général'}]))
                if a=='get_live_streams': return s.out(json.dumps([{'num':i+1,'name':c[0],'stream_id':100+i,'stream_icon':'','epg_channel_id':c[1],'category_id':'1','tv_archive':1 if i<3 else 0,'tv_archive_duration':'7'} for i,c in enumerate(CH[:8])]))
                if a=='get_vod_categories': return s.out(json.dumps([{'category_id':'5','category_name':'Films du monde'},{'category_id':'6','category_name':'Comédies'}]))
                if a=='get_vod_streams': return s.out(json.dumps([{'name':m,'stream_id':500+i,'stream_icon':B+'/affiche/%d.svg'%i,'rating':str(5+i%5),'added':str(n-i*9999),'category_id':str(5+i%2),'container_extension':'mp4'} for i,m in enumerate(MV)]))
                if a=='get_vod_info': return s.out(json.dumps({'info':{'plot':"En 2091, une pilote traverse la galaxie pour retrouver une planète disparue des cartes. Son seul indice : un signal venu du vide.",'cast':'A. Morel, M. Kante, L. Varga','director':'I. Fictif','genre':'Science-fiction, Aventure','releasedate':'2026-02-01','duration_secs':7920,'rating':'8.1','backdrop_path':[B+'/affiche/99.svg'],'video':{'height':2160},'audio':{'channels':6}}}))
                if a=='get_series_categories': return s.out(json.dumps([{'category_id':'9','category_name':'Séries'}]))
                if a=='get_series': return s.out(json.dumps([{'name':'Le Signal','series_id':77,'cover':B+'/affiche/7.svg','category_id':'9','rating':'8.4','plot':'Un village capte une voix.','last_modified':str(n)}]))
                if a=='get_series_info': return s.out(json.dumps({'info':{'plot':'Un village capte une voix.'},'episodes':{'1':[{'id':str(900+e),'episode_num':e,'title':'Le Signal - S01E%02d - Chapitre %d'%(e,e),'container_extension':'mp4','season':1,'info':{'duration_secs':2400,'plot':'Suite.'}} for e in range(1,7)]}}))
                return s.out('[]')
            if p.startswith(('/movie/','/series/')): return s.file(M+'/a.mp4','video/mp4')
            if p.startswith(('/live/','/timeshift/')): 
                open('/tmp/req.log','a').write(p+'\n'); return s.out('',c=302,h={'Location':'/media/hls/master.m3u8'}) if p.endswith('m3u8') else s.file(M+'/a.ts','video/mp2t')
            if p.startswith('/affiche/'):
                i=int(p[9:].split('.')[0]); return s.out('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 440"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="hsl(%d,55%%,22%%)"/><stop offset="1" stop-color="hsl(%d,75%%,48%%)"/></linearGradient></defs><rect width="300" height="440" fill="url(#a)"/><circle cx="%d" cy="120" r="70" fill="#fff" opacity=".25"/><path d="M0 300l90-80 80 60 130-100v260H0z" fill="#000" opacity=".4"/></svg>'%(i*47%360,i*47%360+40,90+i*37%130),'image/svg+xml')
            if p=='/c/portal.php' or p=='/portal.php':
                a=q.get('action');J=lambda x:s.out(json.dumps({'js':x}))
                if '00%3A1A%3A79%3A11%3A22%3A33' not in s.headers.get('Cookie',''): return J({})
                if a=='handshake': return J({'token':'T1'})
                if s.headers.get('Authorization')!='Bearer T1': return s.out('Authorization failed.','text/plain')
                if a=='get_profile': return J({'id':1,'status':0})
                if a=='get_genres': return J([{'id':'3','title':'Portail Info'}])
                if a=='get_all_channels': return J({'data':[{'id':str(i),'name':c[0],'number':str(i+1),'cmd':'ffrt http://localhost/ch/%d'%i,'tv_genre_id':'3','xmltv_id':c[1],'logo':''} for i,c in enumerate(CH[:6])]})
                if a=='create_link': return J({'cmd':'ffmpeg %s/media/hls/master.m3u8'%B})
                if a=='get_categories': return J([{'id':'*','title':'Tous'},{'id':'2','title':'Portail VOD'}])
                if a=='get_ordered_list' and q['type']=='vod': return J({'total_items':3,'data':[{'id':str(i),'name':m,'cmd':'x','year':'2024'} for i,m in enumerate(MV[:3])] if q['p']=='1' else []})
                return J([])
            s.out('404','text/plain',404)
        except (BrokenPipeError,ConnectionResetError): pass
class S(socketserver.ThreadingMixIn,http.server.HTTPServer): daemon_threads=True; allow_reuse_address=True; request_queue_size=64
S(('127.0.0.1',9001),H).serve_forever()
