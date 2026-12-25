# Hình đồ, orb, rune, gem và tranh skill của game (thuộc Grinding Gear Games), gom vào vài tấm webp cho app.
#   python3 ci/make-art.py <poe1|poe2> <thư mục tạm> <thư mục web/art>
#   python3 ci/make-art.py hero <poe1|poe2> <clone Path of Building> <thư mục web/art>
# Nguồn: bản xuất dữ liệu mở RePoE (https://repoe-fork.github.io) và Path of Building Community. Cần: pip install pillow (thêm zstandard texture2ddecoder cho tranh ascendancy PoE2)
# Ra: <game>-<nhóm>-N.webp và <game>.json: tên món nằm ở tấm nào, ô nào. App chỉ tải tấm nào đang cần.
import io, json, os, re, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(HERE, '..', 'web'); SITE = 'https://repoe-fork.github.io/'; UNIT, WIDE, TALL = 78, 1600, 3200
GEAR = {'Amulet', 'Ring', 'Belt', 'Quiver', 'Jewel', 'AbyssJewel', 'Body Armour', 'Helmet', 'Gloves', 'Boots', 'Shield', 'TowerShield', 'Buckler', 'Focus', 'Targe', 'CrestShield', 'Sceptre', 'Wand', 'Staff', 'Warstaff', 'Bow', 'Crossbow', 'Spear', 'Flail', 'Talisman', 'Dagger', 'Rune Dagger', 'Claw',
        'One Hand Mace', 'Two Hand Mace', 'One Hand Sword', 'Thrusting One Hand Sword', 'Two Hand Sword', 'One Hand Axe', 'Two Hand Axe', 'LifeFlask', 'ManaFlask', 'HybridFlask', 'UtilityFlask', 'Tincture', 'TrapTool', 'FishingRod'}
KIND = lambda c: 'body' if c == 'Body Armour' else 'small' if c in ('Amulet', 'Ring', 'Belt', 'Jewel', 'AbyssJewel') or 'Flask' in c or c in ('Tincture', 'Quiver') else 'worn' if c in ('Helmet', 'Gloves', 'Boots') or re.search('Shield|Buckler|Foc|Targe', c) else 'weapon'
SHORT = {'Sword', 'Mace', 'Axe', 'Focii'} # bảng Unique gọi gọn hơn bảng base
FLASK = {'Flask', 'LifeFlask', 'ManaFlask', 'HybridFlask', 'UtilityFlask', 'Tincture', 'Charm'}
def whole(im, path):
    """Gem và flask của PoE1 lưu thành ba khung: phần trước, phần sau, viên đá hoặc nước bên trong. Chồng lại mới ra hình như trong game."""
    if not (im.width > im.height * 2.6 or '/Flasks/' in path and im.width > im.height * 1.3): return im
    w = im.width // 3; F = [im.crop((x, 0, x + w, im.height)) for x in ((im.width - w) // 2, im.width - w, 0)]; [F[0].alpha_composite(q) for q in F[1:]]; return F[0]


def fetch(tmp, path):
    f = os.path.join(tmp, path)
    if not os.path.exists(f) or not os.path.getsize(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        for k in range(4):
            try: b = urllib.request.urlopen(urllib.request.Request(SITE + urllib.parse.quote(path), headers={'User-Agent': 'Tempersmith art job (+https://github.com/vudang4494/tempersmith)'}), timeout=60).read(); break
            except Exception as e:
                if k == 3 or getattr(e, 'code', 0) == 404: return None
        open(f, 'wb').write(b)
    return f
def main(game, tmp, out):
    two = game == 'poe2'; pre = 'poe2/' if two else ''; load = lambda n: json.load(open(fetch(tmp, f'{pre}{n}.min.json'), encoding='utf-8')); web = lambda p: json.load(open(f'{WEB}/{p}', encoding='utf-8')); os.makedirs(out, exist_ok=True)
    base, uniq = load('base_items').values(), load('uniques').values(); data, gems, price = web(f'data/{game}.json'), web(f'gems/{game}.json'), web('prices.json')[game]; dds = lambda x: (x.get('visual_identity') or {}).get('dds_file')
    want = {} # hình -> {nhóm, tên}
    def add(book, name, file, group):
        if name and file and re.search(r'\w\.dds$', file): want.setdefault(file, [group, []])[1].append((book, name))
    known, seen = {b['n'] for b in data['bases']}, set()
    for b in sorted(base, key=lambda b: b.get('release_state') != 'released'):
        if (b['item_class'] in GEAR and b['name'] in known or b['item_class'] in FLASK and b.get('release_state') == 'released') and b['name'] not in seen and dds(b): seen.add(b['name']); add('b', b['name'], dds(b), KIND(b['item_class']))
    got = set()
    for u in sorted(uniq, key=lambda u: (u['is_alternate_art'], u['id'])): # tên trùng thì lấy hình thường, không lấy bản hình đổi
        if (u['item_class'] in GEAR or u['item_class'] in FLASK or u['item_class'] in SHORT) and u['name'] not in got: got.add(u['name']); add('u', u['name'], dds(u), 'u' + KIND(u['item_class']))
    coins = set(price['p']) | set(web('market.json')[game]['ids'].values()) | {r['n'] for r in data.get('runes') or []} | {e['n'] for e in data.get('essences') or []} | {'Orb of Regret', 'Gold', "Armourer's Scrap", "Blacksmith's Whetstone", 'Orb of Scouring', "Gemcutter's Prism", "Artificer's Orb", 'Orb of Fusing', "Jeweller's Orb"}; have = set()
    for b in sorted(base, key=lambda b: b.get('release_state') != 'released'):
        if b['name'] in coins and b['name'] not in have and dds(b) and b['item_class'] not in ('HiddenItem', 'QuestItem'): have.add(b['name']); add('c', b['name'], dds(b), 'coin')
    names = {x['n'] for k in ('skills', 'supports') for x in gems[k]}; pics = {}
    if two:
        gem = {b['name']: dds(b) for b in base if 'Skill Gem' in b['item_class'] and '/BlankGem' not in (dds(b) or '/BlankGem')}
        for x in load('skill_gems').values():
            n = x['base_item']['display_name']
            icon = x.get('icon_dds_file') or '' # support Lineage không có hình skill: lấy hình viên gem
            if n in names: add('g', n, icon if re.search(r'\w\.dds$', icon) and '/Blank' not in icon else gem.get(n) or icon, 'gem')
            if n in names and x.get('ui_image'): pics[n] = f"{pre}Art/Textures/Interface/2D/{x['ui_image'][4:]}.webp"
    else:
        for b in base:
            n = b['name'] if b['name'] in names else re.sub(' Support$', '', b['name'])
            if n in names and 'Skill Gem' in b['item_class']: add('g', n, dds(b), 'gem')
    for i in range(1, 17): add('m', str(i), f'Art/2DItems/Maps/{"EndgameMaps/EndgameMap" if two else "Atlas2Maps/New/MapNumbers"}{i}.dds', 'coin') # waystone từng bậc, hoặc số La Mã của map PoE1
    add('m', 'book', 'Art/2DItems/QuestItems/SkillBook.dds', 'coin')
    paths = {f: pre + re.sub(r'\.dds$', '.webp', f) for f in want}
    with ThreadPoolExecutor(6) as ex: files = dict(zip(paths, ex.map(lambda p: fetch(tmp, p), paths.values()))); art = dict(zip(pics, ex.map(lambda p: fetch(tmp, p), pics.values())))
    # Khung vàng của cây passive: chặng đã qua, chặng đang nhắm, chặng chưa tới
    t = web(f'tree/tree-{game}.json'); ring = {'on': ('KeystoneFrameAllocated.png', 0), 'mid': ('KeystoneFrameAllocated.png', 0), 'off': ('KeystoneFrameUnallocated.png', 0)} if not two else {'on': ('group-background_112_112_BC7.dds.zst', 3), 'mid': ('group-background_112_112_BC7.dds.zst', 4), 'off': ('group-background_112_112_BC7.dds.zst', 5)}; frames = []
    for k, (n, i) in ring.items(): c = next(v for a, v in t['at'].items() if a.endswith(n))[i]; frames.append((Image.open(f"{WEB}/tree/{t['pages'][c[-5]][0]}").convert('RGBA').crop((c[-4], c[-3], c[-4] + c[-2], c[-3] + c[-1])), [('f', k)]))
    miss = [n for f in want if not files[f] for _, n in want[f][1]]; book, pages = {k: {} for k in 'bucgmf'}, []; scale = UNIT / 108 if two else UNIT / 80; groups = {'coin': frames}
    for f, (g, L) in want.items():
        if not files[f]: continue
        im = whole(Image.open(files[f]).convert('RGBA'), f); im = im.crop(im.getchannel('A').getbbox()) if 'MapNumbers' in f else im; k = 64 / max(im.size) if g == 'gem' else scale; im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS); groups.setdefault(g, []).append((im, L))
    for g, L in sorted(groups.items()):
        L.sort(key=lambda x: (-x[0].height, -x[0].width, x[1][0][1])); page = None; n = 0
        def close():
            nonlocal n
            if page: w = max(x + im.width for im, x, y, _ in page); h = max(y + im.height for im, x, y, _ in page); s = Image.new('RGBA', (w, h)); [s.paste(im, (x, y)) for im, x, y, _ in page]; f = f'{game}-{g}-{n}.webp'; s.save(f'{out}/{f}', quality=80, alpha_quality=88, method=6); pages.append([f, w, h]); n += 1
        x = y = row = 0; page = []; at = lambda: len(pages)
        for im, N in L:
            if x + im.width > WIDE: x = 0; y += row + 2; row = 0
            if y + im.height > TALL: close(); page = []; x = y = row = 0
            page.append((im, x, y, N)); [book[b].__setitem__(nm, [at(), x, y, im.width, im.height]) for b, nm in N]; x += im.width + 2; row = max(row, im.height)
        close()
    os.makedirs(f'{out}/skill', exist_ok=True); big = {}
    for n, f in sorted(art.items()):
        if not f: continue
        im = Image.open(f).convert('RGBA'); key = re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-'); im.save(f'{out}/skill/{key}.webp', quality=74, alpha_quality=80, method=6); big[n] = key
    json.dump({'pages': pages, **book, 'skill': big}, open(f'{out}/{game}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(game, {k: len(v) for k, v in book.items()}, len(big), 'tranh skill,', len(pages), 'tấm; thiếu hình:', len(miss), miss[:10])
def heroes(game, src, out):
    """Tranh ascendancy cỡ lớn làm nền trang Nhân vật. src: clone Path of Building của đúng game."""
    sys.path.insert(0, os.path.join(HERE, 'engine')); import art as pob
    src = src.rstrip('/') + '/src'; os.makedirs(f'{out}/hero', exist_ok=True); slug = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
    if game == 'poe1': L = {re.search(r'Classes(\w+)\.png$', f)[1]: Image.open(f'{src}/{f}').convert('RGBA') for f in pob.files(src) if re.search(r'/Classes\w+\.png$', f)}
    else:
        v = pob.version(src); f = f'TreeData/{v}/ascendancy-background_1500_1500_BC7.dds.zst'; t = open(f'{src}/TreeData/{v}/tree.lua', encoding='utf-8').read(); b = re.search(r'\["ascendancy-background_1500_1500_BC7\.dds\.zst"\]=\{(.*?)\n\t\t\}', t[t.index('ddsCoords={'):], re.S)[1]; P = pob.dds(f'{src}/{f}', 1500)
        L = {n: P[int(i) - 1] for n, i in re.findall(r'"?Classes([\w ]+)"?\]?=(\d+)', b) if int(i) <= len(P)}
    for n, im in L.items(): im = pob.shrink(im, 860); im.save(f'{out}/hero/{game}-{slug(n)}.webp', quality=70, alpha_quality=80, method=6)
    print(game, len(L), 'tranh ascendancy')
if __name__ == '__main__': heroes(*sys.argv[2:5]) if sys.argv[1] == 'hero' else main(*sys.argv[1:4])
