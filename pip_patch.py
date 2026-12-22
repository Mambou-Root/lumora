"""Le SDK 23 ne connait pas l'attribut supportsPictureInPicture (API 24) : on place son identifiant officiel dans le manifeste compile."""
import sys,zipfile,struct,shutil
f=sys.argv[1]; z=zipfile.ZipFile(f); n='AndroidManifest.xml'; d=z.read(n)
import re
OLD=struct.pack('<I',0x010104ef); NEW=struct.pack('<I',0x010104f7)
o=8+struct.unpack('<I',d[12:16])[0]  # bloc des identifiants, juste apres les chaines
assert struct.unpack('<H',d[o:o+2])[0]==0x0180, 'bloc introuvable'; size=struct.unpack('<I',d[o+4:o+8])[0]; m=d[o:o+size]; assert m.count(OLD)==1, 'attribut introuvable : '+' '.join(hex(x) for x in struct.unpack('<%dI'%((size-8)//4),m[8:]))
d=d[:o]+m.replace(OLD,NEW)+d[o+size:]
with zipfile.ZipFile(f+'.t','w') as w:
    for i in z.infolist(): w.writestr(i,d if i.filename==n else z.read(i.filename),i.compress_type)
shutil.move(f+'.t',f)
