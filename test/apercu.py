from PIL import Image
im=Image.new('RGB',(1980,1180),(24,28,40))
for i,x in enumerate(['06_accueil','12_guide','22_fiche','30_beau']): im.paste(Image.open('shots/%s.png'%x).convert('RGB').resize((960,540)),(20+(i%2)*980,20+(i//2)*580))
im.save('/tmp/apercu.png')
