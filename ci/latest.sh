#!/bin/bash
# Lấy bộ máy mới nhất (nhánh pob) và giá mới nhất (nhánh prices) về web/, nếu có và cùng api với mã đang chạy
R=https://raw.githubusercontent.com/${GITHUB_REPOSITORY:-vudang4494/tempersmith}
curl -fsSL "$R/prices/prices.json" -o /tmp/prices.json && python3 -c "import json; assert json.load(open('/tmp/prices.json'))['poe1']['p']" && cp /tmp/prices.json web/prices.json || echo "giữ giá trong kho mã"
curl -fsSL "$R/pob/index.json" -o /tmp/pob.json || exit 0
python3 - <<'PY'
import json, urllib.request, os, hashlib
a = json.load(open('web/engine/info.json')); b = json.load(open('/tmp/pob.json')); R = 'https://raw.githubusercontent.com/' + os.environ.get('GITHUB_REPOSITORY', 'vudang4494/tempersmith') + '/pob/'; v = lambda s: [int(x) for x in s.split('.')]
for g in ('poe1', 'poe2'):
    if a['api'] == b.get('api') and v(b[g]['version']) > v(a[g]['version']):
        d = urllib.request.urlopen(R + f'engine/{g}.pack').read(); open(f'web/engine/{g}.pack', 'wb').write(d); a[g] = {'size': len(d), 'version': b[g]['version']}; print(g, 'lên', b[g]['version'])
json.dump(a, open('web/engine/info.json', 'w'), separators=(',', ':'))
PY
