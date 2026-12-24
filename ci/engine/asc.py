# Hình 1 ascendancy (của Grinding Gear Games, lấy từ các tấm của art.py) gom thành một dải nhỏ cho trang Dựng từ số 0.
# python3 ci/engine/asc.py <poe1|poe2> <clone Path of Building> <thư mục web/tree>
import json, re, sys
from PIL import Image
CELL, COLS = 180, 8
def names(game, src, at):
    """{tên ascendancy: ô hình trong các tấm}"""
    if game == 'poe1': return {m[1]: v[0] for n, v in at.items() if (m := re.search(r'/Classes(\w+)\.png$', n))}
    ver = re.findall(r'"(\w+)"', re.search(r'treeVersionList\s*=\s*\{(.*?)\}', open(f'{src}/GameVersions.lua', encoding='latin-1').read(), re.S)[1])[-1]; t = open(f'{src}/TreeData/{ver}/tree.lua', encoding='utf-8').read()
    out = {}
    for n, v in at.items():
        if 'ascendancy-background' not in n: continue
        b = re.search(r'\["' + re.escape(n.split('/')[-1]) + r'"\]=\{(.*?)\n\t\t\}', t[t.index('ddsCoords={'):], re.S)[1]
        for name, i in re.findall(r'"?Classes([\w ]+)"?\]?=(\d+)', b): c = next((x for x in v if x[0] == int(i) - 1), None); c and out.setdefault(name, c)
    return out
def main(game, src, out):
    j = json.load(open(f'{out}/tree-{game}.json')); P = [Image.open(f'{out}/{f}').convert('RGBA') for f, _, _ in j['pages']]; N = names(game, src, j['at']); L = sorted(N); im = Image.new('RGBA', (CELL * COLS, CELL * (-(-len(L) // COLS))))
    for i, n in enumerate(L): _, _, _, _, _, p, x, y, w, h = N[n]; im.paste(P[p].crop((x, y, x + w, y + h)).resize((CELL, CELL), Image.LANCZOS), (i % COLS * CELL, i // COLS * CELL))
    im.save(f'{out}/asc-{game}.webp', quality=82, alpha_quality=90, method=6); json.dump(L, open(f'{out}/asc-{game}.json', 'w')); print(game, len(L), ', '.join(L))
if __name__ == '__main__': main(sys.argv[1], sys.argv[2].rstrip('/') + '/src', sys.argv[3])
