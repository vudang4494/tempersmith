# Hình chữ Fontin SmallCaps để app nhận tên món trên nhãn loot (web/sight.js). Nguồn: bảng chữ đi kèm Path of Building.
#   python3 ci/make-glyphs.py <thư mục runtime/SimpleGraphic/Fonts> web/glyphs.json
import base64, json, re, sys
from PIL import Image
src, out = sys.argv[1:3]; H = 32; NEED = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'()-:,."
im = Image.open(f'{src}/Fontin SmallCaps.{H}.tga').convert('RGBA').getchannel('A'); t = open(f'{src}/Fontin SmallCaps.tgf', encoding='latin-1').read(); part = re.search(rf'HEIGHT {H};(.*?)(?:HEIGHT|\Z)', t, re.S)[1]
G = {}; code = 0
for x, y, w, l, r in re.findall(r'GLYPH\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+);', part):
    c = chr(code); code += 1; x, y, w, l, r = map(int, (x, y, w, l, r))
    if c == ' ': G[c] = [0, l + w + r, 0, '']
    elif c in NEED: G[c] = [w, l, r, base64.b64encode(im.crop((x, y, x + w, y + H)).tobytes()).decode()]
json.dump({'h': H, 'g': G}, open(out, 'w'), separators=(',', ':')); print(len(G), 'chữ')
