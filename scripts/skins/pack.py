"""Дожать webp без потерь (Chrome сжимает прозрачные слои в 5–15 раз хуже). Зовёт px.mjs; нужен Pillow."""
import io, sys
from PIL import Image
for f in sys.argv[1:]:
    old = open(f, 'rb').read(); im = Image.open(io.BytesIO(old)); im.load(); im = im.convert('RGBA' if im.mode == 'RGBA' else 'RGB')
    b = io.BytesIO(); im.save(b, 'WEBP', lossless=True, quality=100, method=6)
    if len(b.getvalue()) < len(old): open(f, 'wb').write(b.getvalue())
    print(f.replace('\\', '/').split('/')[-1], round(len(old) / 1024, 1), '->', round(min(len(old), len(b.getvalue())) / 1024, 1))
