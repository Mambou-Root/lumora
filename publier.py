#!/usr/bin/env python3
"""Prepare une version de Lumora pour la mise a jour automatique.

Usage, depuis le dossier du depot GitHub :  python3 publier.py chemin/vers/Lumora-X.Y.Z.apk "Nouveaute 1" "Nouveaute 2" ...

- copie l'APK dans apk/Lumora-X.Y.Z.apk (fichier propre a la version, lien stable) et apk/Lumora.apk (code Downloader) ;
- ecrit apk/Lumora.apk.sha256 et version.json (lu par les applications installees) ;
- ensuite : git add -A, git commit, git push. Les applications proposent la mise a jour dans la journee.
Rappel : le versionCode de AndroidManifest.xml doit augmenter a chaque version, sinon Android ne propose rien.
"""
import hashlib, json, os, re, shutil, subprocess, sys

DEPOT = 'https://github.com/Mambou-Root/lumora/raw/main/'

def badging(apk):
    out = subprocess.run(['aapt', 'dump', 'badging', apk], capture_output=True, text=True).stdout
    m = re.search(r"versionCode='(\d+)' versionName='([^']+)'", out); s = re.search(r"sdkVersion:'(\d+)'", out)
    if not m: sys.exit('APK illisible : ' + apk)
    return int(m.group(1)), m.group(2), int(s.group(1)) if s else 23

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    apk, notes = sys.argv[1], sys.argv[2:]
    code, name, mini = badging(apk)
    old = json.load(open('version.json')) if os.path.exists('version.json') else {}
    if old.get('versionCode', 0) >= code: sys.exit('versionCode %d deja publie (version.json : %s). Augmente versionCode dans AndroidManifest.xml.' % (code, old.get('versionCode')))
    os.makedirs('apk', exist_ok=True)
    dest = 'apk/Lumora-%s.apk' % name
    shutil.copyfile(apk, dest); shutil.copyfile(apk, 'apk/Lumora.apk')
    sha = hashlib.sha256(open(dest, 'rb').read()).hexdigest()
    open('apk/Lumora.apk.sha256', 'w').write(sha + '\n')
    v = {'versionCode': code, 'versionName': name, 'apk': DEPOT + dest, 'sha256': sha, 'size': os.path.getsize(dest), 'min': mini, 'notes': notes[:6]}
    json.dump(v, open('version.json', 'w'), ensure_ascii=False, indent=2); open('version.json', 'a').write('\n')
    print('Pret : Lumora %s (versionCode %d), %d octets, empreinte %s' % (name, code, v['size'], sha[:16]))
    print('Etape suivante : git add -A && git commit -m "Lumora %s" && git push' % name)

if __name__ == '__main__':
    main()
