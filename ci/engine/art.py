# Hình của cây passive trong Path of Building (hình thuộc Grinding Gear Games) gom vào vài tấm webp, để app vẽ lại đúng cây đó.
# python3 ci/engine/art.py <poe1|poe2> <clone Path of Building> <uses.json từ uses.mjs> <thư mục ra>     cần: pip install pillow zstandard texture2ddecoder
# Ra: tree-<game>-N.webp và tree-<game>.json (ô hình nào nằm ở đâu). pack.py dùng hàm sizes() để ghi kích thước gốc vào gói.
import glob, hashlib, json, os, re, struct, sys
from PIL import Image
PAGE, PAD, LOOP = 4096, 4, 16
def files(src): return sorted(f[len(src) + 1:] for d in ('TreeData/*', 'TreeData/legion/*', 'Assets/*ing*', f'TreeData/{version(src)}/*') for f in glob.glob(f'{src}/{d}') if re.search(r'\.(png|jpg|webp|zst)$', f))
def version(src): return re.findall(r'"(\w+)"', re.search(r'treeVersionList\s*=\s*\{(.*?)\}', open(f'{src}/GameVersions.lua', encoding='latin-1').read(), re.S).group(1))[-1]
def stream(path): import zstandard; return zstandard.ZstdDecompressor().stream_reader(open(path, 'rb'))
def sizes(src): # {tên hình: (rộng, cao)}
    out = {}
    for n in files(src):
        if n.endswith('.zst'): h, w = struct.unpack_from('<II', stream(f'{src}/{n}').read(24), 12); out[n] = (w, h)
        else: out[n] = Image.open(f'{src}/{n}').size
    return out
def lua(src): return f'return {{version="{version(src)}",' + ','.join(f'["{n}"]={{{w},{h}}}' for n, (w, h) in sizes(src).items()) + '}'
# Cạnh dài nhất còn cần, tính bằng pixel: đủ nét ở mức phóng to nhất của app
def most(n): return 400 if 'ascendancy-background_1500' in n else 1000 if '4008' in n else 230 if 'mastery-active-effect_784' in n else 300 if re.search(r'legion_(?:572|1032)', n) else 84 if re.search(r'(?:skills|legion).*_1[267]\d_', n) else 640 if re.search(r'TreeData/Classes', n) else 640 if 'orbit' in n.lower() else 360 if n.startswith('Assets/') else 0
def dds(path, want): # từng lớp của ảnh nhiều lớp
    import texture2ddecoder as td
    b = stream(path).read(); assert b[:4] == b'DDS '; h, w = struct.unpack_from('<II', b, 12); mips = struct.unpack_from('<I', b, 28)[0] or 1; fmt, _, _, n, _ = struct.unpack_from('<IIIII', b, 128); at, out = 148, []
    size = lambda x, y: x * y * 4 if fmt in (28, 29) else max(1, (x + 3) // 4) * max(1, (y + 3) // 4) * (8 if fmt in (71, 72) else 16)
    for _ in range(n):
        one = None
        for m in range(mips):
            x, y = max(1, w >> m), max(1, h >> m); k = size(x, y)
            if one is None and (m + 1 == mips or max(w, h) >> (m + 1) < (want or max(w, h))): raw = b[at:at + k]; one = Image.frombytes('RGBA', (x, y), raw) if fmt in (28, 29) else Image.frombytes('RGBA', (x, y), (td.decode_bc1 if fmt in (71, 72) else td.decode_bc7)(raw, x, y), 'raw', 'BGRA')
            at += k
        out.append(one)
    return out
def shrink(im, m): k = m / max(im.size) if m else 1; return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS) if k < 1 else im

def main(game, src, uses, out):
    have, by, cells, seen, loop = set(files(src)), {}, {}, {}, {}
    for n, layer, *r in json.load(open(uses)):
        if n in have: by.setdefault(n, []).append((layer, r))
    # Hai file cùng nội dung (icon sáng và icon mờ của PoE2): Path of Building lấy file nào tuỳ thứ tự duyệt bảng, nên ghi ô hình cho cả hai
    same = {}
    for n in sorted(have):
        if n.endswith('.zst'): same.setdefault(hashlib.sha1(open(f'{src}/{n}', 'rb').read()).hexdigest(), []).append(n)
    for L in same.values():
        if len(L) > 1 and (U := {(q[0], tuple(q[1])) for n in L for q in by.get(n, [])}): by.update({n: [(i, list(r)) for i, r in sorted(U)] for n in L})
    # Jewel gắn trên cây tuỳ người chơi, nên giữ đủ các kiểu ổ
    for n in have:
        if n.endswith('.zst') and 'oils_' not in n and n not in by: by[n] = [(0, [0, 0, 1, 1])]
        if re.search(r'^Assets/(?:ring|Shaded\w+)\.png$', n) and n not in by: by[n] = [(0, [0, 0, 1, 1])]
        if re.search(r'JewelSocket(?:Alt)?Active\w*\.png$', n) and n not in by: by[n] = [(0, [0, 0, 1, 1])]
    for n, L in sorted(by.items()):
        ims = dds(f'{src}/{n}', most(n)) if n.endswith('.zst') else [Image.open(f'{src}/{n}').convert('RGBA')]
        if n.endswith('.zst') and 'ascendancy-background' not in n: L = [(i, [0, 0, 1, 1]) for i in range(len(ims))]
        # Đường nối cắt nhiều góc khác nhau từ một hình: giữ cả hình. Tấm gồm nhiều hình nhỏ thì cắt từng ô.
        whole = not re.search(r'(?:skills|mastery|ascendancy|bloodline|frame|group-background|legion|tattoo|line)[\w-]*-3\.|legion-', n)
        tiled = any(min(q[1]) < -0.01 or max(q[1]) > 1.01 for q in L) # hình lát gạch: chừa viền là chính nó lặp lại
        for layer, r in ([(i, [0, 0, 1, 1]) for i in sorted({q[0] for q in L})] if whole else L):
            im = ims[layer]; box = [round(r[0] * im.width), round(r[1] * im.height), round(r[2] * im.width), round(r[3] * im.height)]; im = shrink(im.crop(box) if not whole else im, most(n)); pad = LOOP if tiled else 0
            if pad: big = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad)); [big.paste(im, (pad + i * im.width, pad + j * im.height)) for i in range(-(-pad // im.width) * -1, -(-pad // im.width) + 1) for j in range(-(-pad // im.height) * -1, -(-pad // im.height) + 1)]; im = big
            key = hashlib.sha1(im.tobytes() + str(im.size).encode()).hexdigest(); seen.setdefault(key, im); loop[key] = pad; cells.setdefault(n, []).append((layer, r, key))
    pages, where = [], {} # xếp từ cao xuống thấp, mỗi hình vào chỗ hở thấp nhất còn vừa (skyline)
    for key, im in sorted(seen.items(), key=lambda q: (-q[1].height, -q[1].width, q[0])):
        w, h = im.width + 2 * PAD, im.height + 2 * PAD; assert w <= PAGE and h <= PAGE, im.size; spot = None
        for i, (_, sky) in enumerate(pages):
            for k in range(len(sky)):
                x = sky[k][0]
                if x + w > PAGE: break
                y, j = 0, k
                while j < len(sky) and sky[j][0] < x + w: y = max(y, sky[j][1]); j += 1
                if y + h <= PAGE and (spot is None or y < spot[2]): spot = (i, x, y)
            if spot: break
        if not spot: pages.append((Image.new('RGBA', (PAGE, PAGE)), [(0, 0)])); spot = (len(pages) - 1, 0, 0)
        i, x, y = spot; p, sky = pages[i]; end = x + w; tail = next((q[1] for q in reversed(sky) if q[0] <= end), 0); sky[:] = sorted([q for q in sky if not x <= q[0] < end and q[0] != end] + [(x, y + h)] + ([(end, tail)] if end < PAGE else []))
        a, b = x + PAD, y + PAD # viền kéo dài, để thu nhỏ không lem sang hình bên cạnh
        p.paste(im.crop((0, 0, 1, im.height)).resize((PAD, im.height)), (x, b)); p.paste(im.crop((im.width - 1, 0, im.width, im.height)).resize((PAD, im.height)), (a + im.width, b)); p.paste(im.crop((0, 0, im.width, 1)).resize((im.width, PAD)), (a, y)); p.paste(im.crop((0, im.height - 1, im.width, im.height)).resize((im.width, PAD)), (a, b + im.height))
        p.paste(im, (a, b)); k = loop[key]; where[key] = (i, a + k, b + k, im.width - 2 * k, im.height - 2 * k)
    os.makedirs(out, exist_ok=True); [os.remove(f) for f in glob.glob(f'{out}/tree-{game}*')]; P = []
    for i, (p, sky) in enumerate(pages): p = p.crop((0, 0, PAGE, min(PAGE, max(q[1] for q in sky)))); f = f'tree-{game}-{i}.webp'; p.save(f'{out}/{f}', quality=84, alpha_quality=92, method=5); P.append([f, p.width, p.height]); print(f, p.size, os.path.getsize(f'{out}/{f}') // 1024, 'KB')
    json.dump({'version': version(src), 'pages': P, 'at': {n: [[layer, *r, *where[k]] for layer, r, k in L] for n, L in cells.items()}}, open(f'{out}/tree-{game}.json', 'w'), separators=(',', ':')); print(len(cells), 'file,', len(seen), 'ô')
if __name__ == '__main__': main(sys.argv[1], os.path.abspath(sys.argv[2]) + '/src', sys.argv[3], os.path.abspath(sys.argv[4]))
