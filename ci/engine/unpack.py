# Mở gói bộ máy của app (pack.mjs) ra thư mục, để lab.py chạy đúng gói người chơi đang dùng. python3 unpack.py <gói> <thư mục>
import gzip, json, os, struct, sys
b = gzip.open(sys.argv[1]).read(); n = struct.unpack('<I', b[:4])[0]; idx = json.loads(b[4:4 + n]); at = 4 + n; root = os.path.abspath(sys.argv[2])
for p, (o, k) in idx.items():
    f = os.path.abspath(os.path.join(root, p)); assert f.startswith(root + os.sep); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(b[at + o:at + o + k])
print(len(idx), 'file')
