# Đổi cú pháp riêng của LuaJIT mới (+=, continue) sang Lua 5.2 chuẩn. Chạy lúc đóng gói, không chạy trong app.
import re, sys
TOK = re.compile(r'''--\[(=*)\[.*?\]\1\]|--[^\n]*|\[(=*)\[.*?\]\2\]|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|0[xX][0-9a-fA-F.]+(?:[pP][+-]?\d+)?|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|\.\.\.|\.\.=|\.\.|==|~=|<=|>=|::|\+=|-=|\*=|/=|%=|\^=|\n|[ \t\r\f]+|.''', re.S)
KEY = {'and', 'or', 'not', 'if', 'then', 'else', 'elseif', 'return', 'do', 'end', 'in', 'local', 'while', 'until', 'for', 'function', 'goto', 'repeat', 'break'}
def safe(src):
    # a?.b, a?.[k], a?.:m(...) : nil thì cả chuỗi thành nil
    n = 0
    while True:
        T = [m.group(0) for m in re.finditer(TOK.pattern.replace('::|', '::|\\?\\.|', 1), src, re.S)]
        if '?.' not in T: return src, n
        i = T.index('?.'); j = i - 1; d = 0
        while j >= 0:
            t = T[j]
            if t in (')', ']'): d += 1
            elif t in ('(', '['):
                if d == 0: break
                d -= 1
            elif d == 0 and not (re.match(r'[A-Za-z_]\w*$', t) and t not in KEY or t in ('.', ':')): break
            j -= 1
        pre = ''.join(T[j + 1:i]); q = i + 1
        if T[q] == ':':  # gọi hàm
            e = q + 3; d = 1
            while d: d += {'(': 1, ')': -1}.get(T[e], 0); e += 1
            T[j + 1:e] = ['(', pre, ' and ', pre, ''.join(T[q:e]), ')']
        else:
            if T[q] == '[': e = q + 1; d = 1
            else: e = q + 1; d = 0
            while d: d += {'[': 1, ']': -1}.get(T[e], 0); e += 1
            key = ''.join(T[q:e]); more = T[e] if e < len(T) else ''
            rest = ['?', '.'] if more in ('.', '[') else []
            if more == '.': T[e] = '?.'
            elif more == '[': T.insert(e, '?.')
            T[j + 1:e] = ['(', pre, ' or __E)', key if key[0] == '[' else '.' + key]
        src = ''.join(T); n += 1
def lam(src):
    # |a, b| -> biểu thức
    n = 0
    while True:
        m = re.search(r'\|([\w, ]*)\| -> ', src)
        if not m: return src, n
        e = m.end(); d = 0
        while e < len(src) and not (d == 0 and src[e] in '}),\n'): d += {'(': 1, '[': 1, '{': 1, ')': -1, ']': -1, '}': -1}.get(src[e], 0); e += 1
        src = src[:m.start()] + 'function(%s) return %s end ' % (m[1], src[m.end():e].strip()) + src[e:]; n += 1
def port(src):
    n0 = 0
    if '?.' in src: src, n0 = safe(src)
    src, c = re.subn(r'(?m)^(\s*(?:for .* do |then |do )?)const (?=[A-Za-z_])', r'\1local ', src); n0 += c
    src, c = lam(src); n0 += c
    r, n = port1(src); return r, n + n0
def port1(src):
    T = [m.group(0) for m in TOK.finditer(src)]; sp = lambda t: t.isspace() or t.startswith('--')
    if not any(t in ('continue', '+=', '-=', '*=', '/=', '..=', '%=', '^=') for t in T): return src, 0
    n = 0; stack = []; out = []; pend = 0; k = 0
    def prev(i):
        i -= 1
        while i >= 0 and sp(T[i]): i -= 1
        return i
    def nxt(i):
        i += 1
        while i < len(T) and sp(T[i]): i += 1
        return i
    starts = []  # vị trí trong out của token đầu câu gần nhất
    i = 0
    while i < len(T):
        t = T[i]
        if t in ('for', 'while'): stack.append(['loop', False, True])
        elif t == 'do':
            if stack and stack[-1][0] == 'loop' and stack[-1][2]: stack[-1][2] = False
            else: stack.append(['do', False, False])
        elif t in ('if', 'function'): stack.append([t, False, False])
        elif t == 'repeat': stack.append(['loop', False, False])
        elif t in ('end', 'until'):
            b = stack.pop()
            if b[1]: out.append(' ::continue_%d:: ' % b[1])
        elif t == 'continue' and T[prev(i)] not in ('.', ':', 'goto', '::') and T[nxt(i)] not in ('=', '::', '(', '.', ',') if nxt(i) < len(T) else False:
            for b in reversed(stack):
                if b[0] == 'function': raise SyntaxError('continue ngoài vòng lặp')
                if b[0] == 'loop':
                    if not b[1]: k += 1; b[1] = k
                    out.append('goto continue_%d' % b[1]); n += 1; break
            i += 1; continue
        elif t in ('+=', '-=', '*=', '/=', '..=', '%=', '^='):
            # vế trái: lùi trong out tới đầu câu
            j = len(out) - 1
            while j >= 0 and sp(out[j]): j -= 1
            end = j; depth = 0
            while j >= 0:
                o = out[j]
                if o in (')', ']'): depth += 1
                elif o in ('(', '['): depth -= 1
                elif depth == 0 and (o == '\n' or o in (';', 'then', 'do', 'else', 'end', 'repeat') or (sp(o) and re.match(r'\w', out[j + 1] or '') and re.search(r'\w$|\)$|\]$', out[j - 1] or ''))): break
                j -= 1
            lhs = ''.join(out[j + 1:end + 1]).strip()
            # vế phải: tới hết dòng hoặc từ khoá đóng khối, khi ngoặc đã đóng
            q = i + 1; depth = 0; rhs = []; fn = 0
            while q < len(T):
                o = T[q]
                if o in ('(', '[', '{'): depth += 1
                elif o in (')', ']', '}'): depth -= 1
                elif depth == 0 and (o in (';', 'end', 'else', 'elseif', 'until', 'if', 'for', 'local', 'return') or o.startswith('--')): break
                elif depth == 0 and o == '\n':
                    p = prev(q); z = nxt(q)
                    if not (T[p] in ('+', '-', '*', '/', '..', 'and', 'or', '%', '(', '+=', '-=') or T[z] in ('+', '*', '/', '..', 'and', 'or')): break
                rhs.append(o); q += 1
            r = ''.join(rhs); out.append('= %s %s (%s)%s' % (lhs, t[:-1], r.strip(), r[len(r.rstrip()):])); n += 1; i = q; continue
        out.append(t); i += 1
    return ''.join(out), n
if __name__ == '__main__':
    for f in sys.argv[1:]:
        s = open(f, encoding='latin-1').read(); r, n = port(s)
        if n:
            print(f, n)
            for a, b in zip(s.split('\n'), r.split('\n')):
                if a != b: print('  -', a.strip()[:150], '\n  +', b.strip()[:150])
