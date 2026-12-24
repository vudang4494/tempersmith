# Lấy phần tính toán của Path of Building (MIT), đổi sang Lua 5.2 chuẩn. python3 pack.py <nguồn src> <đích> <phiên bản cây>
import re, sys, os, glob, shutil; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from port import port; from fixes import fix
S, D, V = sys.argv[1:4]
# auto: cây mới nhất mà bản này biết, theo treeVersionList
if V == 'auto': V = re.findall(r'"(\w+)"', re.search(r'treeVersionList\s*=\s*\{(.*?)\}', open(f'{S}/GameVersions.lua', encoding='latin-1').read(), re.S).group(1))[-1]
shutil.rmtree(D, ignore_errors=True); n = 0; GAME = 'poe2' if 'PathOfBuilding2' in open(f'{S}/Modules/Build.lua', encoding='latin-1').read() else 'poe1'
files = ['Launch.lua', 'HeadlessWrapper.lua', '_SimpleGraphic.def.lua', 'GameVersions.lua'] + [os.path.relpath(f, S) for d in ('Modules', 'Classes', 'Data') for f in glob.glob(f'{S}/{d}/**/*.lua', recursive=True)] + [f'TreeData/{V}/tree.lua'] + [f for f in ['TreeData/3_19/Assets.lua', f'TreeData/{V}/sprites.lua'] if os.path.exists(f'{S}/{f}')]
for f in files:
    if not os.path.exists(f'{S}/{f}'): print('thiếu', f); continue
    src = fix(GAME, f, open(f'{S}/{f}', encoding='latin-1', newline='').read())
    if f == 'Modules/Main.lua':
        # Không đọc sẵn vài nghìn món Unique và Rare mẫu: chỉ đọc món nào nhân vật đang mặc
        a = 'for type, typeList in pairsYield(data.uniques) do'; b = 'for _, raw in pairsYield(data.rares) do'; assert a in src and b in src
        src = src.replace(a, 'for type, typeList in pairsYield({}) do', 1).replace(b, 'for _, raw in pairsYield({}) do', 1)
    if f == 'Modules/CalcSetup.lua' and 'overrideTwoHand = override.repItem and override.repItem.base.type and' in src: src = src.replace('overrideTwoHand = override.repItem and override.repItem.base.type and', 'overrideTwoHand = override.repItem and override.repItem.base.type and override.repItem.base.type ~= "Sceptre" and', 1)
    r, k = port(src); n += k; r = re.sub(r'^#[^\n]*', '--', r.replace('\xef\xbb\xbf', '', 1) if r.startswith('\xef\xbb\xbf') else r); os.makedirs(os.path.dirname(f'{D}/src/{f}'), exist_ok=True); open(f'{D}/src/{f}', 'w', encoding='latin-1', newline='').write(r)
for f in ('dkjson.lua', 'xml.lua', 'base64.lua', 'sha2.lua', 'sha1/init.lua'):
    if os.path.exists(f'{S}/../runtime/lua/{f}'): os.makedirs(os.path.dirname(f'{D}/runtime/lua/{f}'), exist_ok=True); shutil.copy(f'{S}/../runtime/lua/{f}', f'{D}/runtime/lua/{f}')
if os.path.isdir(f'{S}/../runtime/lua/sha1'): shutil.copytree(f'{S}/../runtime/lua/sha1', f'{D}/runtime/lua/sha1', dirs_exist_ok=True)
p = f'{D}/runtime/lua/dkjson.lua'; t = open(p).read(); open(p, 'w').write(re.sub(r'local _ENV = nil[^\n]*', '', t))
for f in glob.glob(f'{S}/Data/*.jsonc') + glob.glob(f'{S}/TreeData/legion/tree-legion.lua'): t = f'{D}/src/' + os.path.relpath(f, S); os.makedirs(os.path.dirname(t), exist_ok=True); shutil.copy(f, t)
shutil.copy(f'{S}/../manifest.xml', f'{D}/manifest.xml'); print('cây', V, n, 'chỗ đổi cú pháp')
# Kích thước gốc của hình trên cây, để Path of Building vẽ cây đúng tỉ lệ (xem API.draw trong advise.lua)
from art import lua; open(f'{D}/src/art.lua', 'w').write(lua(S))
