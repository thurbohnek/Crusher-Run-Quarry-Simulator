#!/usr/bin/env python3
"""App icons and launch screens for the iPhone and Android apps, from ONE square picture.

  python3 studio-kit/tools/app-icons.py [app-assets/icon-1024.png]   (from the game repo root)

Writes (commit them):
  app-assets/ios/AppIcon-1024.png        App Store icon (no transparency; Apple rejects alpha)
  app-assets/ios/splash-2732.png         launch screen: background colour + small centred icon
  app-assets/android/res/mipmap-*/ic_launcher*.png and values/ic_launcher_background.xml (adaptive icon)
  app-assets/android/splash.png
The background colour is studio.config.json "background" (or "iconBackground"). With "intro": true the launch screens
are plain #0E1330 (the Studio.grane intro's background) without the icon, so app start -> intro has no flash."""
import json, os, sys
from PIL import Image

root = os.getcwd()
cfg = json.load(open(os.path.join(root, 'studio.config.json')))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'app-assets', 'icon-1024.png')
bg = cfg.get('iconBackground') or cfg.get('background') or '#000000'
rgb = tuple(int(bg.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
icon = Image.open(src).convert('RGBA')
if icon.size[0] != icon.size[1]:
    raise SystemExit('icon must be square')

def flat(img, size):
    out = Image.new('RGB', (size, size), rgb)
    im = img.resize((size, size), Image.LANCZOS)
    out.paste(im, (0, 0), im)
    return out

ios = os.path.join(root, 'app-assets', 'ios'); os.makedirs(ios, exist_ok=True)
flat(icon, 1024).save(os.path.join(ios, 'AppIcon-1024.png'))
INTRO = cfg.get('intro') is True
LAUNCH = (14, 19, 48)  # #0E1330
sp = Image.new('RGB', (2732, 2732), LAUNCH if INTRO else rgb)
if not INTRO: s = icon.resize((640, 640), Image.LANCZOS); sp.paste(s, (1046, 1046), s)
sp.save(os.path.join(ios, 'splash-2732.png'))

andr = os.path.join(root, 'app-assets', 'android'); res = os.path.join(andr, 'res')
dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for d, px in dens.items():
    p = os.path.join(res, 'mipmap-' + d); os.makedirs(p, exist_ok=True)
    flat(icon, px).save(os.path.join(p, 'ic_launcher.png'))
    # round icon: same picture in a circle
    r = flat(icon, px).convert('RGBA'); m = Image.new('L', (px, px), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(m).ellipse((0, 0, px - 1, px - 1), fill=255); r.putalpha(m); r.save(os.path.join(p, 'ic_launcher_round.png'))
    # adaptive foreground: 108 dp canvas, picture in the 72 dp safe zone (transparent around it)
    fg_px = int(px * 108 / 48); fg = Image.new('RGBA', (fg_px, fg_px), (0, 0, 0, 0))
    inner = int(fg_px * 72 / 108); im = icon.resize((inner, inner), Image.LANCZOS)
    fg.paste(im, ((fg_px - inner) // 2, (fg_px - inner) // 2), im); fg.save(os.path.join(p, 'ic_launcher_foreground.png'))
os.makedirs(os.path.join(res, 'values'), exist_ok=True)
open(os.path.join(res, 'values', 'ic_launcher_background.xml'), 'w').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">%s</color>\n</resources>\n' % bg)
sa = Image.new('RGB', (1280, 1280), LAUNCH if INTRO else rgb)
if not INTRO: s = icon.resize((320, 320), Image.LANCZOS); sa.paste(s, (480, 480), s)
sa.save(os.path.join(andr, 'splash.png'))
print('app icons written to app-assets/ios and app-assets/android')
