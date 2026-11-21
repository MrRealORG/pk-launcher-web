# Converts real launcher screenshots/art into responsive webp + avif. Run: python3 scripts/images.py
from PIL import Image
import os
P='/workspace/work/pk/'; U=P+'PK-Launcher-/apps/pk-launcher-ui/public/'
OUT=os.path.join(os.path.dirname(__file__),'..','public','img')
shots={
 'home':'shots-r11/playing-home.png','halloween':'shots-r11/halloween-home.png',
 'neon-rain':'shots-r7/theme-neon-rain.png','pixel-dusk':'shots-r7/theme-pixel-dusk.png',
 'lush-caves':'shots-r9/lush-home.png','deep-ocean':'shots-r10/quests-ocean.png',
 'rust-home':'shots-r9/rust-home.png','theme-store':'shots-r9/themes.png',
 'performance':'shots-r8/perf-panel.png','assistant':'shots-v12/pk-default-assistant-agent.png',
 'multiplayer':'shots-r10/mp-featured.png','ai-settings':'shots-r11/setai.png',
 'create':'shots-r7/create-dialog.png','rust-setup':'shots-r10/rust-signin-owner.png',
 'quests':'shots-r10/quests.png','skins':'shots-r11/halloween-skins.png',
}
for name,src in shots.items():
  im=Image.open(P+src).convert('RGB')
  for w in (1440,760):
    r=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    r.save(f'{OUT}/{name}-{w}.webp',quality=80,method=6)
    r.save(f'{OUT}/{name}-{w}.avif',quality=58)
art={'herobrine-halloween':U+'pk-herobrine-halloween.png','mark':U+'pk-mark.png'}
for name,src in art.items():
  im=Image.open(src).convert('RGBA'); w=min(im.width,600)
  im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
  im.save(f'{OUT}/{name}.webp',quality=86,method=6)
Image.open(U+'pk-logo.png').convert('RGBA').resize((180,180),Image.LANCZOS).save(f'{OUT}/apple-touch-icon.png')
# OG image: home screenshot with logo
og=Image.open(P+shots['home']).convert('RGB').resize((1200,750)).crop((0,60,1200,690))
og.save(f'{OUT}/og.jpg',quality=82)
for f in ['fabric.png','neoforge.png','forge.svg','quilt.svg','sodium.png','lithium.png']:
  import shutil; os.makedirs(OUT+'/loaders',exist_ok=True)
  s=U+'loaders/'+f
  if f.endswith('.svg'): shutil.copy(s,OUT+'/loaders/'+f)
  else:
    im=Image.open(s).convert('RGBA'); im.thumbnail((96,96)); im.save(OUT+'/loaders/'+f.replace('.png','.webp'),quality=90)
