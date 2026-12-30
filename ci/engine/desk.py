# Hình và chữ cho giao diện gốc của Path of Building chạy trong app (web/desk*). python3 ci/engine/desk.py <clone PoE1> <clone PoE2>     cần: pip install pillow
# Ra web/desk/: fonts.webp + fonts.json (bảy phông gốc, đủ cỡ), ui.webp + ui.json (hình trong Assets của cả hai bản).
import base64, glob, json, os, re, sys
from PIL import Image
S1, S2 = sys.argv[1:3]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../web/desk'); os.makedirs(OUT, exist_ok=True)
FONTS = ['Bitstream Vera Sans Mono', 'Liberation Sans', 'Liberation Sans Bold', 'Fontin SmallCaps', 'Fontin SmallCaps Italic', 'Fontin', 'Fontin Italic'] # đúng thứ tự trong draw.c
def shelf(items, W): # xếp thành hàng, cao trước
    at, x, y, row = {}, 0, 0, 0
    for k, w, h in sorted(items, key=lambda q: (-q[2], -q[1], q[0])):
        if x + w > W: x, y, row = 0, y + row, 0
        at[k] = (x, y); x += w; row = max(row, h)
    return at, y + row
def fonts():
    metrics, sheets, info = bytearray([len(FONTS)]), {}, []; d = f'{S2}/runtime/SimpleGraphic/Fonts'
    for f, name in enumerate(FONTS):
        sizes, cur = [], None
        for l in open(f'{d}/{name}.tgf', encoding='latin-1'):
            if m := re.match(r'HEIGHT (\d+);', l): cur = (int(m[1]), []); sizes.append(cur)
            elif m := re.match(r'GLYPH\s+(\d+)\s+(\d+)\s+(\d+)\s+(-?\d+)\s+(-?\d+);', l): cur[1].append(tuple(map(int, m.groups())))
        metrics.append(len(sizes)); info.append([])
        for i, (h, G) in enumerate(sizes):
            G = (G + [(0, 0, 0, 0, 0)] * 128)[:128]; metrics.append(h); [metrics.extend((w & 255, l & 255, r & 255)) for _, _, w, l, r in G]
            im = Image.open(f'{d}/{name}.{h}.tga').convert('RGBA'); sheets[f, i] = im.getchannel('A') if im.getchannel('A').getextrema()[0] < 255 else im.convert('L'); info[-1].append([h, [c for x, y, *_ in G for c in (x, y)]])
    # mỗi chữ cắt riêng rồi xếp lại, bỏ chỗ trống của tấm gốc
    cells = {}; [cells.__setitem__((f, i, c), sheets[f, i].crop((info[f][i][1][c * 2], info[f][i][1][c * 2 + 1], info[f][i][1][c * 2] + w, info[f][i][1][c * 2 + 1] + info[f][i][0]))) for f in range(len(FONTS)) for i in range(len(info[f])) for c in range(33, 127) if (w := metrics_w(metrics, f, i, c, info))]
    at, H = shelf([(k, im.width + 2, im.height + 2) for k, im in cells.items()], 2048); H = (H + 3) // 4 * 4; page = Image.new('L', (2048, H))
    for k, (x, y) in at.items(): page.paste(cells[k], (x + 1, y + 1))
    for f in range(len(FONTS)):
        for i in range(len(info[f])): info[f][i] = [info[f][i][0], [v for c in range(33, 127) for v in ((at[f, i, c][0] + 1, at[f, i, c][1] + 1) if (f, i, c) in at else (0, 0))]]
    rgba = Image.new('RGBA', page.size, (255, 255, 255, 0)); rgba.putalpha(page); rgba.save(f'{OUT}/fonts.webp', lossless=True, quality=100, method=6)
    json.dump(dict(size=page.size, metrics=base64.b64encode(bytes(metrics)).decode(), at=info), open(f'{OUT}/fonts.json', 'w'), separators=(',', ':')); print('chữ', page.size, len(cells))
def metrics_w(m, f, i, c, info):
    p = 1
    for g in range(f): p += 1 + len(info[g]) * 385
    return m[p + 1 + i * 385 + 1 + c * 3]
def ui():
    ims = {}
    for S in (S2, S1):
        for f in sorted(glob.glob(f'{S}/src/Assets/**/*.png', recursive=True)): n = os.path.relpath(f, f'{S}/src'); ims.setdefault(n, Image.open(f).convert('RGBA'))
    big = {n: im for n, im in ims.items()}; at, H = shelf([(n, im.width + 8, im.height + 8) for n, im in big.items()], 4096); page = Image.new('RGBA', (4096, H))
    for n, (x, y) in at.items(): im = big[n]; page.paste(im.resize((im.width + 2, im.height + 2)), (x + 3, y + 3)); page.paste(im, (x + 4, y + 4))
    page.save(f'{OUT}/ui.webp', quality=90, alpha_quality=95, method=6, exact=True); json.dump(dict(size=page.size, at={n: [x + 4, y + 4, big[n].width, big[n].height] for n, (x, y) in sorted(at.items())}), open(f'{OUT}/ui.json', 'w'), separators=(',', ':')); print('hình giao diện', page.size, len(ims))
fonts(); ui()
