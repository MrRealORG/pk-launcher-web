# v2 additions: more real launcher screenshots (branches) + phone screenshots. Run after images.py.
from PIL import Image
import os
P='/workspace/work/pk/'; M='/workspace/work/sites/shots/pk-mobile/'
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','img')
shots={
 'servers':'shots-mp/mp-01-servers.png','lan':'shots-mp/mp-08-lan-worlds.png','mp-add':'shots-mp/mp-05-add-dialog.png',
 'mcp-connect':'shots-mcp/03-mcp-connect-snippets.png','mcp-tools':'shots-mcp/04-mcp-tools-activity.png',
 'mcp-approve':'shots-mcp/05-approval-sheet-delete.png','ai-mods':'shots-mcp/07-ai-mods-planning.png',
 'crash-doctor':'shots-mcp/11-crash-doctor.png','store-browse':'shots-store/store-browse.png',
 'synthwave':'shots-store/theme-synthwave.png','nether-ember':'shots-store/theme-nether-ember.png',
 'end-void':'shots-store/theme-end-void.png','winter-frost':'shots-store/theme-winter-frost.png',
 'mesa-sunset':'shots-store/theme-mesa-sunset.png','bug-report':'shots-r12/bug-report.png',
 'splash':'shots-r12/splash.png','rust-prepare':'shots-r12/rust-prepare-loading.png',
 'rust-error':'shots-r11/rust-error-start.png','mods':'shots-r12/mods.png','library':'shots-r12/library.png',
 'settings':'shots-r12/settings.png','account':'shots-ui/after-acc-overview.png',
}
for name,src in shots.items():
  im=Image.open(P+src).convert('RGB')
  for w in (1440,760):
    r=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    r.save(f'{OUT}/{name}-{w}.webp',quality=80,method=6); r.save(f'{OUT}/{name}-{w}.avif',quality=58)
phone={'m-splash':'01-splash.png','m-themes':'11-themes.png','m-halloween':'12-themes-halloween-applied.png',
 'm-store':'13-theme-store.png','m-servers':'14-servers.png','m-friends':'16-friends.png',
 'm-settings':'18-settings.png','m-bug':'17-bug-report.png','m-more':'15-more.png'}
for name,src in phone.items():
  im=Image.open(M+src).convert('RGB')
  for w in (780,390):
    r=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    r.save(f'{OUT}/{name}-{w}.webp',quality=80,method=6); r.save(f'{OUT}/{name}-{w}.avif',quality=58)
print('ok')
