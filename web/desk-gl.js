// Vẽ dãy lệnh do draw.c ghi ra: hình, tứ giác, chữ. Mọi hình đã gom vào vài tấm nên cả khung hình chỉ cần một lần gọi card đồ hoạ.
const VS = `#version 300 es
in vec4 a; in vec4 b; in vec4 t; in vec4 s; in vec4 r; in vec4 k; in vec4 c; in vec2 m; uniform vec2 v; out vec2 T; out vec2 P; flat out vec4 R; flat out vec4 C; flat out vec4 K; flat out vec2 M;
void main() { int i = gl_VertexID; vec2 p = i == 0 ? a.xy : i == 1 ? a.zw : i == 2 ? b.xy : b.zw; T = i == 0 ? t.xy : i == 1 ? t.zw : i == 2 ? s.xy : s.zw; P = p; R = r; K = k; C = vec4(c.rgb * c.a, c.a); M = m; gl_Position = vec4(p.x * v.x - 1., 1. - p.y * v.y, 0., 1.); }`; // bốn góc theo dải tam giác: trên trái, trên phải, dưới trái, dưới phải
const fs = n => `#version 300 es
precision highp float; ${[...Array(n).keys()].map(i => `uniform sampler2D s${i};`).join(' ')} uniform vec2 z[${n}]; in vec2 T; in vec2 P; flat in vec4 R; flat in vec4 C; flat in vec4 K; flat in vec2 M; out vec4 o;
void main() {
  if (P.x < K.x || P.y < K.y || P.x >= K.z || P.y >= K.w) discard;
  if (M.x < 0.) { o = C; return; }
  int g = int(M.x + .5); vec2 n = R.zw * z[g]; float f = clamp(max(length(dFdx(T) * n), length(dFdy(T) * n)), 1., 8.), l = log2(f); vec2 e = min(vec2(.5), .5 * f / n), q = R.xy + (M.y > .5 ? fract(T) : clamp(T, e, 1. - e)) * R.zw; vec4 x = vec4(0.);
  ${[...Array(n).keys()].map(i => `${i ? 'else ' : ''}if (g == ${i}) x = textureLod(s${i}, q, l);`).join(' ')}
  o = x * C; }`;
const N = 28, r5 = x => Math.round(x * 1e5) / 1e5, dec = new TextDecoder(), FONTS = 7;
export const COLORS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1], [.7, .7, .7], [.4, .4, .4]];
const hex = c => c >= 48 && c <= 57 || c >= 65 && c <= 70 || c >= 97 && c <= 102;
/** Số liệu chữ: base64 → bảng dùng khi vẽ, cùng bộ số draw.c dùng để đo. */
export function typeface({ size: [W, H], metrics, at }) {
  const m = Int8Array.from(atob(metrics), c => c.charCodeAt(0)), F = []; let p = 1;
  for (let f = 0; f < FONTS; f++) {
    const n = m[p++] & 255, S = []; for (let i = 0; i < n; i++) { const h = m[p++] & 255, g = m.subarray(p, p + 384); p += 384; S.push({ h, g, uv: at[f][i][1] }); }
    const top = Math.max(...S.map(s => s.h)), map = new Uint8Array(top + 1); S.forEach((s, i) => { for (let h = s.h; h <= top; h++) map[h] = i; if (i) for (let b = 0, l = (s.h - S[i - 1].h - 1) >> 1; b < l; b++) map[s.h - b - 1] = i; }); F.push({ S, top, map });
  }
  return { bytes: new Uint8Array(m.buffer), W, H, pick: (f, h) => { const x = F[f] || F[0]; return h > x.top ? x.S.length - 1 : x.map[Math.max(0, h)]; }, F };
}
/** pages: [{ img, w, h }]; find(số hiệu, lớp, u0, v0, u1, v1) → [u0, v0, u1, v1, tấm, x, y, rộng, cao] hoặc null */
/* Chữ có dấu vẽ bằng chữ gốc của nó, giống hệt hàm plain trong ci/engine/draw.c */
const LATIN = 'AAAAAAACEEEEIIIIDNOOOOOxOUUUUYTsaaaaaaaceeeeiiiidnooooo/ouuuuytyAaAaAaCcCcCcCcDdDdEeEeEeEeEeGgGgGgGgHhHhIiIiIiIiIiIiJjKkkLlLlLlLlLlNnNnNnnNnOoOoOoOoRrRrRrSsSsSsSsTtTtTtUuUuUuUuUuUuWwYyYZzZzZzs', VIET = 'AaAaAaAaAaAaAaAaAaAaAaAaEeEeEeEeEeEeEeEeIiIiOoOoOoOoOoOoOoOoOoOoOoOoUuUuUuUuUuUuUuYyYyYyYy', SIGN = { 0x1a0: 'O', 0x1a1: 'o', 0x1af: 'U', 0x1b0: 'u', 0xa0: ' ', 0x202f: ' ', 0x2018: "'", 0x2019: "'", 0x201c: '"', 0x201d: '"', 0x2022: '*', 0xb7: '*', 0x2026: '.' };
const plain = c => { const q = c >= 0xc0 && c < 0x180 ? LATIN[c - 0xc0] : c >= 0x1ea0 && c < 0x1efa ? VIET[c - 0x1ea0] : c >= 0x2010 && c <= 0x2015 ? '-' : SIGN[c]; return q ? q.charCodeAt(0) : c; };
export function painter(canvas, pages, type, fontPage, find) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', desynchronized: false }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram(), n = pages.length; gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, fs(n))); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); gl.useProgram(P); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  pages.forEach((g, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, g.img); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAX_LEVEL, 3]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(gl.getUniformLocation(P, `s${i}`), i); gl.uniform2f(gl.getUniformLocation(P, `z[${i}]`), g.w, g.h); });
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); for (const [k, c, at] of [['a', 4, 0], ['b', 4, 4], ['t', 4, 8], ['s', 4, 12], ['r', 4, 16], ['k', 4, 20]]) { const l = gl.getAttribLocation(P, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, N * 4, at * 4); gl.vertexAttribDivisor(l, 1); }
  { const c = gl.getAttribLocation(P, 'c'), m = gl.getAttribLocation(P, 'm'); gl.enableVertexAttribArray(c); gl.vertexAttribPointer(c, 4, gl.UNSIGNED_BYTE, true, N * 4, 96); gl.vertexAttribDivisor(c, 1); gl.enableVertexAttribArray(m); gl.vertexAttribPointer(m, 2, gl.FLOAT, false, N * 4, 100); gl.vertexAttribDivisor(m, 1); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 1); const view = gl.getUniformLocation(P, 'v');
  const layers = new Map(); let f32 = new Float32Array(N * 4096), u8 = new Uint8Array(f32.buffer), miss = new Set();
  const lay = (a, b) => { const k = a * 100000 + b; let L = layers.get(k); if (!L) layers.set(k, L = { k, n: 0, f: new Float32Array(N * 256) }); L.c ||= new Uint8Array(L.f.buffer); return L; };
  const slot = L => { if ((L.n + 1) * N > L.f.length) { const g = new Float32Array(L.f.length * 2); g.set(L.f); L.f = g; L.c = new Uint8Array(g.buffer); } return L.n++ * N; };
  /** B: Float32Array lệnh, raw: Uint8Array cùng vùng nhớ, W H: cỡ khung */
  function draw(B, raw, W, H) {
    for (const L of layers.values()) L.n = 0; let L = lay(0, 0), vx = 0, vy = 0, kx = W, ky = H, col = [255, 255, 255, 255]; const by = v => v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255), wall = (o) => { L.f[o + 20] = vx; L.f[o + 21] = vy; L.f[o + 22] = kx; L.f[o + 23] = ky; L.c.set(col, (o + 24) * 4); };
    for (let i = 0; i < B.length;) switch (B[i]) {
      case 1: col = [by(B[i + 1]), by(B[i + 2]), by(B[i + 3]), by(B[i + 4])]; i += 5; break;
      case 2: L = lay(B[i + 1], B[i + 2]); i += 3; break;
      case 3: if (B[i + 3] < 0) { vx = vy = 0; kx = W; ky = H; } else { vx = B[i + 1]; vy = B[i + 2]; kx = Math.min(W, vx + B[i + 3]); ky = Math.min(H, vy + B[i + 4]); } i += 5; break;
      case 7: i += 2; break;
      case 4: { const t = B[i + 1], x = B[i + 2] + vx, y = B[i + 3] + vy, w = B[i + 4], h = B[i + 5]; if (col[3] && x < kx && y < ky && x + w > vx && y + h > vy) put4(t, x, y, x + w, y, x, y + h, x + w, y + h, B[i + 6], B[i + 7], B[i + 8], B[i + 7], B[i + 6], B[i + 9], B[i + 8], B[i + 9], B[i + 10]); i += 11; break; }
      case 5: { const t = B[i + 1]; if (col[3]) put4(t, B[i + 2] + vx, B[i + 3] + vy, B[i + 4] + vx, B[i + 5] + vy, B[i + 8] + vx, B[i + 9] + vy, B[i + 6] + vx, B[i + 7] + vy, B[i + 10], B[i + 11], B[i + 12], B[i + 13], B[i + 16], B[i + 17], B[i + 14], B[i + 15], B[i + 18]); i += 19; break; }
      case 6: { const n = B[i + 6]; text(B[i + 1], B[i + 2], B[i + 3], B[i + 4], B[i + 5], raw.subarray((i + 7) * 4, (i + 7) * 4 + n)); i += 7 + ((n + 3) >> 2); break; }
      default: throw new Error(`lệnh vẽ lạ ${B[i]} ở ${i}`);
    }
    function put4(t, x1, y1, x2, y2, x3, y3, x4, y4, u1, v1, u2, v2, u3, v3, u4, v4, st) { // trên trái, trên phải, dưới trái, dưới phải
      if (t < 0) return; let c = null; if (t) { const a = Math.min(u1, u2, u3, u4), b = Math.min(v1, v2, v3, v4), d = Math.max(u1, u2, u3, u4), e = Math.max(v1, v2, v3, v4); c = find(t, st, a, b, d, e); if (!c) return; }
      const o = slot(L), f = L.f; f[o] = x1; f[o + 1] = y1; f[o + 2] = x2; f[o + 3] = y2; f[o + 4] = x3; f[o + 5] = y3; f[o + 6] = x4; f[o + 7] = y4; wall(o);
      if (!t) { f[o + 25] = -1; f[o + 26] = 0; return; }
      const [a, b, d, e, g, px, py, pw, ph] = c, kx1 = 1 / (d - a), ky1 = 1 / (e - b), { w: gw, h: gh } = pages[g]; f[o + 8] = (u1 - a) * kx1; f[o + 9] = (v1 - b) * ky1; f[o + 10] = (u2 - a) * kx1; f[o + 11] = (v2 - b) * ky1; f[o + 12] = (u3 - a) * kx1; f[o + 13] = (v3 - b) * ky1; f[o + 14] = (u4 - a) * kx1; f[o + 15] = (v4 - b) * ky1; f[o + 16] = px / gw; f[o + 17] = py / gh; f[o + 18] = pw / gw; f[o + 19] = ph / gh; f[o + 25] = g;
      const lo = Math.min(f[o + 8], f[o + 10], f[o + 12], f[o + 14], f[o + 9], f[o + 11], f[o + 13], f[o + 15]), hi = Math.max(f[o + 8], f[o + 10], f[o + 12], f[o + 14], f[o + 9], f[o + 11], f[o + 13], f[o + 15]); f[o + 26] = lo < -.001 || hi > 1.001 ? 1 : 0;
    }
    function text(X, Y, al, h, f, s) {
      const VW = W, A = type.F[f] || type.F[0], at = type.pick(f, h), z = A.S[at], k = h / z.h; let t = at; for (let i = at - 1; i >= 0; i--) if (h - A.S[i].h >= 3) { t = i; break; } const tz = A.S[t], pad = t === at ? 0 : Math.ceil((h - tz.h) / 2);
      let y = Math.floor(Y) + vy; const adv = (q, c) => q.g[c * 3] + q.g[c * 3 + 1] + q.g[c * 3 + 2];
      for (let p = 0; p <= s.length;) {
        let e = s.indexOf(10, p); if (e < 0) e = s.length; const T = []; // [chữ, bộ cỡ] hoặc màu
        for (let i = p; i < e;) { const c = s[i]; if (c === 94 && i + 1 < e) { const d = s[i + 1]; if (d >= 48 && d <= 57) { T.push(COLORS[d - 48]); i += 2; continue; } if ((d === 120 || d === 88) && i + 8 <= e && s.subarray(i + 2, i + 8).every(hex)) { const v = parseInt(String.fromCharCode(...s.subarray(i + 2, i + 8)), 16); T.push([(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]); i += 8; continue; } } if (c < 128) { T.push(c); i++; } else { const n = c >= 240 ? 4 : c >= 224 ? 3 : c >= 192 ? 2 : 1, cp = plain(n > 1 ? dec.decode(s.subarray(i, Math.min(e, i + n))).codePointAt(0) : c); if (cp < 128) T.push(cp); else for (const q of `[U+${cp.toString(16).toUpperCase().padStart(4, '0')}]`) T.push(-q.charCodeAt(0)); i += n; } }
        let w = 0; if (al) for (const c of T) if (typeof c === 'number') w = Math.ceil(w + (c < 0 ? adv(tz, -c) : c === 9 ? adv(z, 32) * 4 * k : adv(z, c) * k));
        let x = al === 0 ? X : al === 1 ? Math.floor((VW - w) / 2 + X) : al === 2 ? Math.floor(VW - w - X) : al === 3 ? Math.floor(X - w / 2) : Math.floor(X - w); x = Math.round(x) + vx; const seen = y < ky && y + h > vy;
        for (const c of T) {
          if (typeof c !== 'number') { col = [by(c[0]), by(c[1]), by(c[2]), 255]; continue; }
          if (c === 9) { x = Math.ceil(x + adv(z, 32) * 4 * k); continue; }
          const q = c < 0 ? tz : z, g = c < 0 ? -c : c, kk = c < 0 ? 1 : k, hh = c < 0 ? tz.h : h, yy = c < 0 ? y + pad : y, gw = q.g[g * 3]; x += q.g[g * 3 + 1] * kk;
          if (gw && g > 32 && g < 127) { const ww = gw * kk; if (seen && x + ww > vx && x < kx) { const o = slot(L), F = L.f; F[o] = x; F[o + 1] = yy; F[o + 2] = x + ww; F[o + 3] = yy; F[o + 4] = x; F[o + 5] = yy + hh; F[o + 6] = x + ww; F[o + 7] = yy + hh; wall(o); F[o + 8] = 0; F[o + 9] = 0; F[o + 10] = 1; F[o + 11] = 0; F[o + 12] = 0; F[o + 13] = 1; F[o + 14] = 1; F[o + 15] = 1; F[o + 16] = q.uv[(g - 33) * 2] / type.W; F[o + 17] = q.uv[(g - 33) * 2 + 1] / type.H; F[o + 18] = gw / type.W; F[o + 19] = q.h / type.H; F[o + 25] = fontPage; F[o + 26] = 0; } x += ww; } else x += gw * kk;
          x = Math.ceil(x + q.g[g * 3 + 2] * kk);
        }
        p = e + 1; y += h;
      }
    }
    const S = [...layers.values()].filter(q => q.n).sort((a, b) => a.k - b.k), total = S.reduce((a, q) => a + q.n, 0); if (total * N > f32.length) { f32 = new Float32Array(total * N * 1.5 | 0); u8 = new Uint8Array(f32.buffer); } let at = 0; for (const q of S) { f32.set(q.f.subarray(0, q.n * N), at); at += q.n * N; }
    gl.viewport(0, 0, W, H); gl.uniform2f(view, 2 / W, 2 / H); gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferData(gl.ARRAY_BUFFER, f32.subarray(0, at), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, total); return total;
  }
  return { draw, gl, miss };
}
