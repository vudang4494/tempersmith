// Đọc bảng dữ liệu Lua (của Path of Building) như văn bản thuần. KHÔNG chạy mã Lua.
import { two } from './words.js';
export class LuaDataError extends Error {}

class Reader {
  constructor(text, pos = 0) { this.s = text; this.i = pos; }
  fail(msg) { throw new LuaDataError(two(`${msg} tại vị trí ${this.i}: ${JSON.stringify(this.s.slice(this.i, this.i + 40))}`, `could not read the data at position ${this.i}: ${JSON.stringify(this.s.slice(this.i, this.i + 40))}`)); }
  ws() {
    const s = this.s;
    for (;;) {
      const c = s.charCodeAt(this.i);
      if (c === 32 || (c >= 9 && c <= 13)) { this.i++; continue; }
      if (c === 45 && s.charCodeAt(this.i + 1) === 45) {
        const long = /^--\[(=*)\[/.exec(s.slice(this.i, this.i + 12));
        const end = long ? s.indexOf(`]${long[1]}]`, this.i) : s.indexOf('\n', this.i);
        this.i = end < 0 ? s.length : end + (long ? long[1].length + 2 : 1);
        continue;
      }
      return;
    }
  }
  string() {
    const q = this.s[this.i++]; let out = '';
    for (;;) {
      const c = this.s[this.i++];
      if (c === undefined) this.fail('chuỗi không đóng');
      if (c === q) return out;
      if (c !== '\\') { out += c; continue; }
      const e = this.s[this.i++];
      if (/\d/.test(e)) {
        const m = /^\d{1,3}/.exec(this.s.slice(this.i - 1, this.i + 2))[0];
        this.i += m.length - 1; out += String.fromCharCode(+m);
      } else out += { n: '\n', t: '\t', r: '\r' }[e] ?? e;
    }
  }
  word() {
    const m = /[A-Za-z_][\w.]*/y; m.lastIndex = this.i;
    const r = m.exec(this.s); if (!r) this.fail('không hiểu giá trị');
    this.i += r[0].length; return r[0];
  }
  value() {
    this.ws();
    const c = this.s[this.i];
    if (c === '{') return this.table();
    if (c === '"' || c === "'") return this.string();
    const n = /-?(?:0x[\da-fA-F]+|\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)/y; n.lastIndex = this.i;
    const m = n.exec(this.s);
    if (m) {
      this.i += m[0].length; let v = Number(m[0]);
      for (const re = /[ \t]*([*/])[ \t]*(\d+\.?\d*|\.\d+)/y; (re.lastIndex = this.i, true);) { const o = re.exec(this.s); if (!o) return v; this.i += o[0].length; v = o[1] === '*' ? v * o[2] : v / o[2]; } // "100 / 2"
    }
    const w = this.word();
    if (w === 'true') return true;
    if (w === 'false') return false;
    if (w === 'nil') return null;
    if (w === 'function') return this.skipFunction();
    this.ws();
    if (this.s[this.i] !== '(') return { $ref: w };
    this.i++; const a = []; // mod("Damage", "MORE", ...): chỉ ghi lại tên và tham số
    for (;;) { this.ws(); const c = this.s[this.i]; if (c === ')') { this.i++; return { $call: w, a }; } if (c === ',') { this.i++; continue; } a.push(this.value()); }
  }
  skipFunction() {
    const re = /--\[\[[^]*?\]\]|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(function|if|do|repeat|end|until)\b/g; re.lastIndex = this.i;
    for (let d = 1, m; (m = re.exec(this.s));) { if (!m[1]) continue; d += /end|until/.test(m[1]) ? -1 : 1; if (!d) { this.i = re.lastIndex; return null; } }
    return this.fail('hàm không đóng');
  }
  // Bảng Lua -> object; phần tử không khoá nằm ở khoá 1, 2, 3...
  table() {
    this.i++; const out = {}; let n = 0;
    for (;;) {
      this.ws();
      const c = this.s[this.i];
      if (c === '}') { this.i++; return out; }
      if (c === ',' || c === ';') { this.i++; continue; }
      if (c === undefined) this.fail('bảng không đóng');
      if (c === '[' ) {
        this.i++; const k = this.value(); this.ws();
        if (this.s[this.i++] !== ']') this.fail('thiếu ]');
        this.ws(); if (this.s[this.i++] !== '=') this.fail('thiếu =');
        out[k?.$ref ?? k] = this.value(); continue;
      }
      const m = /([A-Za-z_]\w*)\s*=(?!=)/y; m.lastIndex = this.i;
      const r = m.exec(this.s);
      if (r) { this.i += r[0].length; out[r[1]] = this.value(); } else out[++n] = this.value();
    }
  }
}

/** Bảng sau `return {`. */
export function returned(text) {
  const m = /^\s*return\s*(?=\{)/m.exec(text);
  if (!m) throw new LuaDataError(two('không thấy "return {"', '"return {" was not found'));
  return new Reader(text, m.index + m[0].length).value();
}

/** Mọi phép gán `name["khoá"] = {...}`. */
export function assignments(text, name) {
  const re = new RegExp(`^${name}\\["([^"]+)"\\]\\s*=\\s*(?=\\{)`, 'gm'), out = {};
  for (let m; (m = re.exec(text));) {
    const r = new Reader(text, re.lastIndex);
    out[m[1]] = r.value(); re.lastIndex = r.i;
  }
  return out;
}

export function list(t) {
  if (!t) return [];
  const out = []; for (let i = 1; t[i] !== undefined; i++) out.push(t[i]);
  return out;
}
