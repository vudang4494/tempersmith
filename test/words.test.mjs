// Giao diện hai thứ tiếng: mỗi câu tiếng Việt phải có câu tiếng Anh đi kèm, và câu tiếng Anh không lẫn chữ Việt.
import assert from 'node:assert/strict'; import test from 'node:test'; import { readFileSync, readdirSync } from 'node:fs';
const W = new URL('../web/', import.meta.url), VI = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i, PAIR = new Set(['T', 'two', 'fail', 'wrap']);
/** Mọi mẩu chữ trong mã nguồn, kèm lời gọi hàm bao quanh và đang ở tham số thứ mấy. */
export function strings(src) {
  const out = [], st = []; let i = 0, line = 1, prev = '('; const top = () => st[st.length - 1], put = (text, at) => { if (text.trim()) out.push({ text, line: at, calls: st.filter(x => x.t === '(' || x.t === '[').map(x => ({ name: x.name, arg: x.arg, t: x.t, id: x.id })) }); }; let id = 0;
  const tpl = () => { let s = ''; const at = line; for (;; i++) { const c = src[i]; if (c === '\\') { s += src[i + 1]; i++; continue; } if (c === '\n') line++; if (c === '`') { i++; put(s, at); prev = '"'; return; } if (c === '$' && src[i + 1] === '{') { put(s, at); st.push({ t: '`' }); i += 2; prev = '('; return; } s += c; } };
  while (i < src.length) {
    const c = src[i]; if (c === '\n') { line++; i++; continue; } if (/\s/.test(c)) { i++; continue; } if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; } if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i); for (; i < e + 2; i++) if (src[i] === '\n') line++; continue; }
    if (c === "'" || c === '"') { let s = ''; for (i++; src[i] !== c; i++) { if (src[i] === '\\') { i++; if (src[i] === 'n') { s += ' '; continue; } } s += src[i]; } i++; put(s, line); prev = '"'; continue; }
    if (c === '`') { i++; tpl(); continue; }
    if (c === '/' && /[(,=:[!&|?{};+\-*%<>~^]|^return$|^=>$/.test(prev)) { let cls = false; for (i++; cls || src[i] !== '/'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; } i++; while (/[a-z]/.test(src[i])) i++; prev = '"'; continue; }
    const w = /^[\w$]+/.exec(src.slice(i, i + 80)); if (w) { i += w[0].length; prev = w[0]; continue; }
    if ('([{'.includes(c)) { st.push({ t: c, name: c === '(' ? prev : '', arg: 0, id: ++id }); i++; prev = c; continue; } if (')]}'.includes(c)) { const o = st.pop(); i++; prev = ')'; if (o?.t === '`') { tpl(); } continue; }
    if (c === ',' && top()) top().arg++; prev = c; i++;
  } return out;
}
test('bộ đọc mã nguồn hiểu đúng mẫu nhỏ', () => {
  const L = strings("const a = T(`xin ${b ? 'chào' : /['\"]/.test(c)} bạn`, 'hi'); // chú thích 'không tính'\nh('p', ['số', 'number']);"); assert.deepEqual(L.map(x => [x.text.trim(), x.line, x.calls.at(-1).name, x.calls.at(-1).arg]), [['xin', 1, 'T', 0], ['chào', 1, 'T', 0], ['bạn', 1, 'T', 0], ['hi', 1, 'T', 1], ['p', 2, 'h', 0], ['số', 2, '', 0], ['number', 2, '', 1]]);
});
const files = readdirSync(W).filter(f => /-ui\.js$|^(ui|common|engine|engine-worker|wear|road|tricks|stage|force-text|words|memo|prior)\.js$/.test(f));
test('câu tiếng Anh không lẫn chữ Việt', () => {
  const bad = []; for (const f of files) for (const s of strings(readFileSync(new URL(f, W), 'utf8'))) { const c = [...s.calls].reverse().find(x => PAIR.has(x.name)); if (c && c.arg === 1 && VI.test(s.text)) bad.push(`${f}:${s.line} ${s.text.slice(0, 80)}`); } assert.deepEqual(bad, []);
});
test('câu tiếng Việt hiện trên màn hình phải có câu tiếng Anh', () => {
  // chỉ xét chữ nằm thẳng trong lời gọi vẽ h(...) mà không qua T, hay cặp [Việt, Anh]
  const bad = []; for (const f of files) for (const s of strings(readFileSync(new URL(f, W), 'utf8'))) { if (!VI.test(s.text)) continue; const inner = s.calls.at(-1); if (inner?.name === 'h' || inner?.t === '[' && s.calls.at(-2)?.name === 'h' && s.calls.at(-1).arg === 0 && s.calls.length === 1) bad.push(`${f}:${s.line} ${s.text.slice(0, 80)}`); } assert.deepEqual(bad, []);
});
