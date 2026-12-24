# Thanh tiêu đề của game (Unique, Rare, Notable, Keystone...) từ thư mục Assets của Path of Building, ghép ba mảnh thành một hình.
# python3 ci/engine/heads.py <poe1|poe2> <clone Path of Building> <thư mục ra>
import os, sys
from PIL import Image
g, src, out = sys.argv[1], sys.argv[2] + '/src/Assets/', sys.argv[3]; K = {'unique': 'itemsheaderunique', 'rare': 'itemsheaderrare', 'magic': 'itemsheadermagic', 'normal': 'itemsheaderwhite', 'gem': 'itemsheadergem', 's': 'normalpassiveheader', 'N': 'notablepassiveheader', 'K': 'keystonepassiveheader', 'J': 'jewelpassiveheader', 'A': 'ascendancypassiveheader', 'M': 'masteryheaderallocated' if g == 'poe1' else 'notablepassiveheader'}
for k, n in K.items():
    P = [Image.open(f'{src}{n}{s}.png').convert('RGBA') for s in ('left', 'middle', 'right')]; h = P[0].height; W = Image.new('RGBA', (sum(p.width for p in P), h)); x = 0
    for p in P: W.paste(p, (x, 0)); x += p.width
    W.save(f'{out}/head-{g}-{k if len(k) > 1 else "node-" + k.lower()}.webp', quality=90, alpha_quality=95, method=6)
