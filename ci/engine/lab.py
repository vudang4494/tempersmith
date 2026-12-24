# Chạy đúng gói Path of Building của app bằng LuaJIT (nhanh hơn WebAssembly nhiều lần), để máy chủ dựng build. pip install lupa
import os
import lupa.luajit21 as lj
HERE = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(HERE, '..', '..', 'web', 'engine')
def lab(pack, *more):
    """pack: thư mục do pack.py tạo. Trả về (runtime, globals)."""
    os.chdir(f'{os.path.abspath(pack)}/src'); L = lj.LuaRuntime(unpack_returned_tuples=True, encoding='latin-1')
    L.execute(r'''PRINT = print; package.path = "?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua;" .. package.path; arg = {}; __E = {}
print = function() end
package.preload["lua-utf8"] = function() local u = setmetatable({}, { __index = string }); u.char = string.char; u.next = function(s, i, o) return i + (o or 1) end; u.offset = function(s, i) return i end; return u end
collectgarbage('setpause', 250)''')
    src = open('HeadlessWrapper.lua', encoding='latin-1').read().replace('#@\n', '', 1); src = '--' + src if src.startswith('#') else src
    L.execute(src); L.execute('Deflate = function() return "" end; Inflate = function() return "" end; ConPrintf = function() end')
    for f in ('advise.lua', 'forge.lua', *more):
        p = f if os.path.isabs(f) else os.path.join(WEB, f)
        if os.path.exists(p): L.execute(open(p, encoding='utf-8').read().encode('utf-8').decode('latin-1'))
    return L, L.globals()
