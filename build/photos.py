# Versiones pequeñas de las fotos: images/mini (144 px, miniaturas) e images/media (600 px, tarjetas).
# Uso, después de añadir o cambiar fotos: python build/photos.py   (necesita Pillow)
import os
from PIL import Image, ImageOps
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'images')
for d in ('mini', 'media'): os.makedirs(os.path.join(root, d), exist_ok=True)
for f in sorted(os.listdir(root)):
    if f[:3] not in ('sp-', 'pl-', 'lu-') or not f.endswith('.jpg'): continue
    src = os.path.join(root, f); im = Image.open(src).convert('RGB')
    if im.height > im.width:   # fotos muy altas: en la web solo se ve la franja central
        im = ImageOps.fit(im, (im.width, im.width * 3 // 4), Image.LANCZOS); im.save(src, quality=82, optimize=True, progressive=True)
    if f.startswith('lu-'): continue
    ImageOps.fit(im, (144, 144), Image.LANCZOS).save(os.path.join(root, 'mini', f), quality=74, optimize=True)
    m = im.copy(); m.thumbnail((600, 600), Image.LANCZOS); m.save(os.path.join(root, 'media', f), quality=74, optimize=True, progressive=True)
