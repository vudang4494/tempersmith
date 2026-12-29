# Máy chủ dựng build từ số 0 cho mọi skill bằng web/engine/forge.lua, đúng mã và đúng bộ máy của app.
#   python3 ci/forge.py run <poe1|poe2> <gói do pack.py tạo> <prices.json> <thư mục ra> <mảnh i> <tổng n> [hạng,hạng] [tên skill;tên skill]
#   Biến PREV trỏ tới kho đang có: mỗi skill lấy vài build tốt nhất cùng kiểu làm khuôn (hàm refine trong forge.lua), nên kho tự học dần
#   python3 ci/forge.py smoke <poe1|poe2> <gói>   mở bộ dựng, chạy vài bước, có lỗi thì thoát khác 0 (CI chạy trước khi phát hành)
#   python3 ci/forge.py merge <thư mục các mảnh> <thư mục ra> <thư mục web, để ghi phiên bản>
import base64, glob, json, os, random, re, shutil, subprocess, sys, time, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); GRADES = ('hard', 'start', 'max')
KIND = ('minion', 'attack', 'spell')
def seeds_for(game, gem, grade, tags, rules, tree, prev, rnd):
    """Khuôn cho một skill: chính nó, ba build cùng kiểu mạnh nhất với ascendancy khác nhau, một build ngẫu nhiên, và khuôn soạn sẵn trong ci/seeds."""
    S = []; f = f'{prev}/index.json'; L = json.load(open(f))['games'].get(game, {}).get('list', []) if prev and os.path.exists(f) else []
    L = [b for b in L if b['q'] == grade and b.get('r', 0) >= rules and b.get('tr') in (None, '', tree) and os.path.exists(f"{prev}/{game}/{grade}/{b['f']}.json")]; kind = next((k for k in KIND if k in tags), None)
    own = [b for b in L if b['id'] == gem]; rest = [b for b in L if b['id'] != gem and next((k for k in KIND if k in b['tags']), None) == kind]; like = lambda b: b['score'] + 0.12 * len(set(b['tags']) & set(tags)); rest.sort(key=like, reverse=True); pick, asc = [], set()
    for b in rest:
        if b['asc'] not in asc and len(pick) < 3: pick.append(b); asc.add(b['asc'])
    left = [b for b in rest[:60] if b not in pick]; pick += [rnd.choice(left)] if left else []
    for b in own + pick:
        c = json.load(open(f"{prev}/{game}/{grade}/{b['f']}.json"))['code']; S.append((b['n'], zlib.decompress(base64.urlsafe_b64decode(c + '=' * (-len(c) % 4))).decode('utf-8'), b in own))
    for f in sorted(glob.glob(f'{HERE}/seeds/{game}.{grade}.*.xml')):
        if kind == 'attack' or not L: S.append((f.split('.')[-2], open(f, encoding='utf-8').read(), False))
    return S
def law(L, G, game):
    """Luật món đồ lấy từ file game (ci/make-groups.mjs), để sẵn trong biến LAW của bộ máy."""
    G.LJ = json.dumps(json.load(open(os.path.join(HERE, '..', 'web', 'engine', 'rules.json')))[game]); L.execute('LAW = require("dkjson").decode(LJ)')
def one(game, pack, prices, jobs, out):
    """Một tiến trình: dựng lần lượt từng việc, mở lại bộ máy sau mỗi 6 build để nhả bộ nhớ."""
    sys.path.insert(0, os.path.join(HERE, 'engine')); from lab import lab
    L = G = None; k = 0; P = json.load(open(prices))[game]; pj = json.dumps({'u': P.get('u') or {}, 'p': P.get('p') or {}}, ensure_ascii=True); prev = os.environ.get('PREV', ''); rnd = random.Random(time.time_ns())
    dec = lambda s: s.encode('latin-1').decode('utf-8', 'replace'); enc = lambda s: s.encode('utf-8').decode('latin-1')
    for gem, grade in jobs:
        if not L or k % 6 == 0:
            L = G = None; L, G = lab(pack); G.PJ = pj; law(L, G, game); L.execute('PRICE = require("dkjson").decode(PJ); ENC = function(t) return require("dkjson").encode(t) end')
        k += 1; t = time.time(); best = None; G.K = gem; tags = json.loads(G.ENC(L.eval('(function() local r = {} for k in pairs(data.gems[K].tags or {}) do r[#r + 1] = k end table.sort(r) return r end)()')))
        G.A = L.table_from({'skill': gem, 'grade': grade, 'every': 5000}); L.execute('A.price = PRICE; A.law = LAW; A.seeds = {}')
        for G.SN, G.SX, G.SO in [(enc(n), enc(x), o) for n, x, o in (seeds_for(game, gem, grade, tags, G.FORGE.learn, L.eval('latestTreeVersion'), prev, rnd) if rnd.random() > 0.12 else [])]: L.execute('A.seeds[#A.seeds + 1] = { name = SN, xml = SX, own = SO }')
        r = G.FORGE.start(G.A)
        while True:
            if r['best']: best = r['best']
            if r['error'] or r['done'] or time.time() - t > 1500: break
            r = G.FORGE.step()
        name = f"{stem(gem)}.{grade}"; info = {'id': gem, 'grade': grade, 'secs': round(time.time() - t)}
        if best: b = json.loads(dec(G.ENC(best))); xml = b.pop('xml'); info.update(b, code=base64.b64encode(zlib.compress(xml.encode('utf-8'), 9)).decode().replace('+', '-').replace('/', '_')); info['name'] = dec(L.eval('data.gems[K].name')); info['tags'] = tags
        if r['error']: info['error'] = dec(str(r['error']))
        json.dump(info, open(f'{out}/{name}.json', 'w'), ensure_ascii=False); print(f"{info['secs']:>5}s {name:<48}", f"{best['dps'] / 1e6:10.2f}M" if best else '         -', info.get('asc', ''), info.get('error', ''), flush=True)
def run(game, pack, prices, out, i, n, grades=','.join(GRADES), only=''):
    os.makedirs(out, exist_ok=True); sys.path.insert(0, os.path.join(HERE, 'engine')); from lab import lab
    pack, prices, out = map(os.path.abspath, (pack, prices, out)); L, G = lab(pack); S = [(x['id'], x['name']) for x in G.FORGE.skills().values()]; want = set(filter(None, only.split(';')))
    J = [(g, q) for q in grades.split(',') for g, nm in S if not want or nm in want][int(i)::int(n)]; w = os.cpu_count() or 2; print(len(S), 'skill,', len(J), 'việc,', w, 'tiến trình', flush=True); L = G = None
    ps = [subprocess.Popen([sys.executable, os.path.abspath(__file__), '_one', game, pack, prices, out, json.dumps(J[k::w])]) for k in range(w) if J[k::w]]; code = max(p.wait() for p in ps) if ps else 0
    # Hỏng cả loạt (như thiếu hàm sau khi đổi mã) thì phải báo đỏ, không lặng lẽ giữ kho cũ
    R = [json.load(open(f)) for f in glob.glob(f'{out}/*.json')]; bad = [r for r in R if r.get('error') and not r.get('code')]; print(len(R), 'kết quả,', len(bad), 'lỗi'); sys.exit(code or (1 if J and len(bad) > len(R) * 0.6 else 0))
def smoke(game, pack, prices=os.path.join(HERE, '..', 'web', 'prices.json')):
    sys.path.insert(0, os.path.join(HERE, 'engine')); from lab import lab
    prices = os.path.abspath(prices); L, G = lab(pack); P = json.load(open(prices))[game]; G.PJ = json.dumps({'u': P.get('u') or {}, 'p': P.get('p') or {}}); L.execute('PRICE = require("dkjson").decode(PJ)'); law(L, G, game)
    want = 'Arc' if game == 'poe1' else 'Spark'; gem = next(x['id'] for x in G.FORGE.skills().values() if x['name'] == want); G.A = L.table_from({'skill': gem, 'grade': 'hard', 'every': 400}); L.execute('A.price = PRICE; A.law = LAW; A.seeds = {}'); t = time.time(); r = G.FORGE.start(G.A)
    while not r['error'] and not (r['best'] and r['best']['dps'] > 1) and time.time() - t < 240: r = G.FORGE.step()
    if r['error'] or not r['best']: sys.exit(f"bộ dựng {game} hỏng: {r['error'] or 'không ra kết quả'}")
    print(game, want, 'ra bản đầu sau', round(time.time() - t), 'giây,', round(r['best']['dps']), 'damage')
def fix(game, pack, prices, lib, out, i=0, n=1):
    """Gỡ các dòng game không bao giờ cho ra cùng nhau khỏi build có sẵn trong kho rồi tính lại. Mỗi build một file, chạy lại thì bỏ qua build đã có; n = 0 là không phải sửa gì. Build không đọc lại được đúng damage cũ thì ghi vào danh sách bỏ."""
    os.makedirs(out, exist_ok=True); pack, prices, lib, out = map(os.path.abspath, (pack, prices, lib, out)); sys.path.insert(0, os.path.join(HERE, 'engine')); from lab import lab
    P = json.load(open(prices))[game]; pj = json.dumps({'u': P.get('u') or {}, 'p': P.get('p') or {}}, ensure_ascii=True); J = [b for b in json.load(open(f'{lib}/index.json'))['games'][game]['list'] if b.get('r', 0) < 10][int(i)::int(n)]; J = [b for b in J if not os.path.exists(f"{out}/{b['q']}.{b['f']}.json")]; L = G = None; k = 0
    dec = lambda s: s.encode('latin-1').decode('utf-8', 'replace')
    for b in J:
        if not L or k % 25 == 0: L = G = None; L, G = lab(pack); G.PJ = pj; law(L, G, game); L.execute('PRICE = require("dkjson").decode(PJ); ENC = function(t) return require("dkjson").encode(t) end')
        k += 1; c = json.load(open(f"{lib}/{game}/{b['q']}/{b['f']}.json"))['code']; G.A = L.table_from({'skill': b['id'], 'grade': b['q'], 'minions': b.get('minions')}); G.X = zlib.decompress(base64.urlsafe_b64decode(c + '=' * (-len(c) % 4))).decode('utf-8').encode('utf-8').decode('latin-1'); L.execute('A.price = PRICE; A.law = LAW; A.xml = X')
        try: r = json.loads(dec(G.ENC(G.FORGE.fix(G.A))))
        except Exception as e: print('hỏng', b['q'], b['n'], str(e)[:120], flush=True); json.dump({'drop': 1}, open(f"{out}/{b['q']}.{b['f']}.json", 'w')); continue
        off = r['was'] / max(1, b['dps']) - 1
        if not r['n']: json.dump({'n': 0}, open(f"{out}/{b['q']}.{b['f']}.json", 'w')); continue
        o = {'n': r['n'], 'was': r['was'], 'old': b['dps']}
        if abs(off) > 0.05: o['drop'] = 1
        else: xml = r.pop('xml'); o['b'] = {**r, 'code': base64.b64encode(zlib.compress(xml.encode('utf-8'), 9)).decode().replace('+', '-').replace('/', '_')}
        json.dump(o, open(f"{out}/{b['q']}.{b['f']}.json", 'w'), ensure_ascii=False); print(b['q'], b['n'], r['n'], f"lệch {off:+.1%}", f"{b['dps']:,} → {r.get('dps', 0):,.0f}", flush=True)
stem = lambda i: re.sub(r'[^A-Za-z0-9]+', '', i.split('/')[-1])
def head_of(b, day, ver):
    known = sum(g.get('price') or 0 for g in b['gear'])
    return {'id': b['id'], 'n': b['name'], 'q': b['grade'], 'dps': round(b['dps']), 'tough': round(b['tough']), 'score': round(b['score'], 3), 'cls': b['cls'], 'asc': b['asc'], 'lv': b['level'], 'life': round(b['stats'].get('Life', 0)), 'es': round(b['stats'].get('EnergyShield', 0)), 'tags': b['tags'], 'notes': b['notes'], 'main': b['gems'][0] if b['gems'] else [], 'uni': [g['name'] for g in b['gear'] if g.get('unique')], 'cost': round(known, 1), 'day': day, 'v': ver, 'r': b.get('rules', 1), 'tr': b.get('tree', ''), 'f': stem(b['id']), **{k: b[k] for k in ('minions', 'totems', 'part', 'from') if b.get(k)}}
def hits_of(st, dmg, game, grade):
    """Chỗ yếu nhất chịu được mấy đòn trung bình của boss map: bậc 16 (PoE1) hay 15 (PoE2), nhân vật mới vào endgame thì bậc 10. Cùng thước với bossHits trong web/maps.js."""
    lv = {'poe1': 77, 'poe2': 74}[game] if grade == 'start' else {'poe1': 83, 'poe2': 79}[game]; L = [st[f'{k}MaximumHitTaken'] / (6 * dmg[lv - 1] * (0.4 if k == 'Chaos' else 1)) for k in ('Physical', 'Fire', 'Cold', 'Lightning', 'Chaos') if st.get(f'{k}MaximumHitTaken', 0) > 0]
    return round(min(L), 2) if L else 0
def born_lines(web):
    """Dòng chỉ có trên nhẫn, belt sinh ra từ Genesis Tree (PoE2): đồ Rare thường không bao giờ ra."""
    flat = lambda l: re.sub(r'[\d.\-+()]+', '#', re.sub(r'\{[^}]*\}', '', l.strip())); L = {'Ring': set(), 'Belt': set()}
    for slot, tag in (('Ring', 'ring'), ('Belt', 'belt')):
        ok, all_ = set(), set()
        for m in json.load(open(f'{web}/data/poe2.json'))['mods']:
            if m['t'] not in ('P', 'S') or m.get('d') or m.get('e'): continue
            first = lambda T: next((w for t, w in m['w'] if t in T), 0); X = {flat(x) for x in m['x']}
            if first({tag, 'default'}): ok |= X
            elif first({tag, 'default', 'genesis_tree_caster', 'genesis_tree_minion'}): all_ |= X
        L[slot] = all_ - ok
    return L, flat
def illegal(code, rule):
    """Build đang đeo món Rare có dòng của Genesis Tree. Kho làm trước luật 9 còn sót loại này."""
    L, flat = rule; x = zlib.decompress(base64.urlsafe_b64decode(code + '=' * (-len(code) % 4))).decode('utf-8'); it = {m[1]: m[2] for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}
    for m in re.finditer(r'<Slot ([^>]*)/>', x):
        a = dict(re.findall(r'(\w+)="([^"]*)"', m[1])); k = a.get('name', '').split(' ')[0]; r = it.get(a.get('itemId'), '')
        if k in L and 'Rarity: RARE' in r and any(flat(l) in L[k] for l in r.split('\n')): return True
    return False
def merge(parts, out, web, prev=''):
    """Gộp build mới vào kho đang có. Giữ bản cũ khi bản mới không hơn, trừ khi bản cũ đã quá 5 ngày hoặc của phiên bản Path of Building trước."""
    os.makedirs(out, exist_ok=True); info = json.load(open(f'{web}/engine/info.json')); prices = json.load(open(f'{web}/prices.json')); now = int(time.time() // 86400); old = json.load(open(f'{prev}/index.json')) if prev and os.path.exists(f'{prev}/index.json') else {'games': {}}
    index = {'made': time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime()), 'games': {}}; fresh = {}
    for d, _, fs in os.walk(parts):
        for f in fs:
            m = re.search(r'(poe[12])', d)
            if m and f.endswith('.json'):
                b = json.load(open(os.path.join(d, f)))
                if b.get('code') and b.get('dps', 0) > 1000 and b.get('asc') not in (None, '', 'None'): fresh.setdefault((m[1], b['grade']), {})[b['id']] = b
    rule = born_lines(web)
    for game in ('poe1', 'poe2'):
        ver = info[game]['version']; dmg = json.load(open(f'{web}/areas/{game}.json'))['dmg']; L = []; had = {(x['id'], x['q']): x for x in (old['games'].get(game) or {}).get('list', [])}
        for q in GRADES:
            keep = {i: x for (i, g), x in had.items() if g == q and x.get('f') and os.path.exists(f"{prev}/{game}/{q}/{x['f']}.json")}; mine = {}
            if game == 'poe2': keep = {i: x for i, x in keep.items() if x.get('r', 0) >= 9 or not illegal(json.load(open(f"{prev}/{game}/{q}/{x['f']}.json"))['code'], rule)}
            for i, b in fresh.get((game, q), {}).items():
                h = head_of(b, now, ver); o = keep.get(i)
                if o and o.get('tr') in (None, '', h['tr']) and o['r'] == h['r'] and now - o['day'] < 5 and h['score'] < o['score'] - 0.01: continue
                keep[i] = h; mine[i] = {k: b[k] for k in ('code', 'gear', 'gems', 'keys', 'ascn', 'stats', 'points') if k in b}
            if not keep: continue
            os.makedirs(f'{out}/{game}/{q}', exist_ok=True)
            for i, h in keep.items():
                f = f"{game}/{q}/{h['f']}.json"
                if i in mine: json.dump(mine[i], open(f'{out}/{f}', 'w'), ensure_ascii=False, separators=(',', ':'))
                else: shutil.copyfile(f'{prev}/{f}', f'{out}/{f}')
                h['hits'] = hits_of(json.load(open(f'{out}/{f}'))['stats'], dmg, game, q)
            L += [keep[i] for i in sorted(keep)]
        if L: index['games'][game] = {'version': ver, 'league': prices[game]['league'], 'prices': prices[game]['date'], 'list': L}; print(game, len(L), 'build')
    json.dump(index, open(f'{out}/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'run': run(*a[1:])
    elif a[0] == 'smoke': smoke(*a[1:])
    elif a[0] == '_one': one(a[1], a[2], a[3], json.loads(a[5]), a[4])
    elif a[0] == 'merge': merge(*a[1:])
    elif a[0] == 'fix': fix(*a[1:])
