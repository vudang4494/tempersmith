// Cây passive đúng như trong Path of Building: hình gốc của game, vị trí, đường nối và màu do chính hàm vẽ của nó trả về (API.draw trong advise.lua).
// Ở đây chỉ dán các hình đó lên bằng WebGL, thêm tên và vòng sáng cho điểm được khuyên, và khung thông tin khi rê chuột.
import { fail } from './words.js';
const VS = `#version 300 es
in vec2 p; in vec2 t; in vec4 r; in vec4 c; in vec2 m; uniform vec4 v; out vec2 T; flat out vec4 R; flat out vec4 C; flat out vec2 M;
void main() { gl_Position = vec4(p * v.xy + v.zw, 0., 1.); T = t; R = r; C = vec4(c.rgb * c.a, c.a); M = m; }`, FS = `#version 300 es
precision highp float; uniform sampler2D s0; uniform sampler2D s1; uniform sampler2D s2; uniform sampler2D s3; uniform vec2 z[4]; in vec2 T; flat in vec4 R; flat in vec4 C; flat in vec2 M; out vec4 o;
void main() { // tự tính mức thu nhỏ rồi chừa mép theo mức đó, để không lấy lẫn điểm ảnh của hình nằm cạnh trong cùng tấm
  vec2 n = R.zw * z[int(M.x + .5)]; float f = clamp(max(length(dFdx(T) * n), length(dFdy(T) * n)), 1., 8.), l = log2(f); vec2 e = min(vec2(.5), .5 * f / n), q = R.xy + (M.y > .5 ? fract(T) : clamp(T, e, 1. - e)) * R.zw;
  o = (M.x < .5 ? textureLod(s0, q, l) : M.x < 1.5 ? textureLod(s1, q, l) : M.x < 2.5 ? textureLod(s2, q, l) : textureLod(s3, q, l)) * C; }`;
const books = new Map(), r5 = x => Math.round(x * 1e5) / 1e5;
/** Các tấm hình của một game, tải một lần. */
export function book(game) {
  if (!books.has(game)) { const p = (async () => { const get = async f => { const r = await fetch(`tree/${f}`); if (!r.ok) throw fail(`thiếu hình cây ${f}`, `tree image ${f} is missing`); return r; }, j = await (await get(`tree-${game}.json`)).json(); return { ...j, img: await Promise.all(j.pages.map(async ([f]) => createImageBitmap(await (await get(f)).blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }))), key: new Map() }; })(); p.catch(() => books.delete(game)); books.set(game, p); } return books.get(game);
}
/** Lệnh vẽ của Path of Building thành đỉnh cho card đồ hoạ. Hình nào gói không có thì bỏ qua lệnh đó. */
export function mesh({ tex, quads }, B) {
  const L = quads.split('\n'), out = new Float32Array(L.length * 56); let n = 0, lost = 0;
  for (const l of L) {
    const a = l.split(' '), q = a.map(Number), f = tex[q[0]], us = [q[10], q[12], q[14], q[16]], vs = [q[11], q[13], q[15], q[17]], box = [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)].map(r5), k = `${f}|${q[1]}|${box}`; let c = B.key.get(k);
    if (c === undefined) { const M = (B.at[f] || []).filter(x => x[0] === q[1]); c = M.find(x => x[1] === box[0] && x[2] === box[1] && x[3] === box[2] && x[4] === box[3]) || M.find(x => x[1] <= box[0] + 1e-3 && x[2] <= box[1] + 1e-3 && x[3] >= box[2] - 1e-3 && x[4] >= box[3] - 1e-3) || M.find(x => x[1] === 0 && x[2] === 0 && x[3] === 1 && x[4] === 1) || null; B.key.set(k, c); }
    if (!c) { lost++; continue; } const [, u0, v0, u1, v1, page, px, py, pw, ph] = c, [, W, H] = B.pages[page], wrap = box[0] < u0 - 1e-3 || box[1] < v0 - 1e-3 || box[2] > u1 + 1e-3 || box[3] > v1 + 1e-3 ? 1 : 0, wide = wrap && /Background/.test(f) ? 4 : 1; // nền lát gạch: trải rộng hơn cây để kéo ra mép vẫn còn nền
    for (let i = 0; i < 4; i++) { const o = n * 56 + i * 14; out[o] = q[2 + i * 2] * wide; out[o + 1] = q[3 + i * 2] * wide; out[o + 2] = (us[i] * wide - u0) / (u1 - u0); out[o + 3] = (vs[i] * wide - v0) / (v1 - v0); out[o + 4] = px / W; out[o + 5] = py / H; out[o + 6] = pw / W; out[o + 7] = ph / H; for (let j = 0; j < 4; j++) out[o + 8 + j] = q[18 + j]; out[o + 12] = page; out[o + 13] = wrap; }
    n++;
  }
  return { data: out.subarray(0, n * 56), n, lost };
}
/** Khung vẽ WebGL. null nếu máy không có WebGL2. */
export function painter(canvas, B) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); gl.useProgram(P);
  for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); if (B.img[i]) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, B.img[i]); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAX_LOD, 3]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(gl.getUniformLocation(P, `s${i}`), i); gl.uniform2f(gl.getUniformLocation(P, `z[${i}]`), B.pages[i]?.[1] || 1, B.pages[i]?.[2] || 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); for (const [k, n, at] of [['p', 2, 0], ['t', 2, 2], ['r', 4, 4], ['c', 4, 8], ['m', 2, 12]]) { const a = gl.getAttribLocation(P, k); if (a >= 0) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, 56, at * 4); } }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0.004, 0.027, 0.035, 1); const view = gl.getUniformLocation(P, 'v'); let n = 0;
  return {
    load(m) { n = m.n; gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); const I = new Uint32Array(n * 6); for (let i = 0; i < n; i++) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); },
    /** cx, cy: tâm nhìn theo toạ độ cây; u: số đơn vị cây trên một pixel của khung */
    draw(cx, cy, u) { const W = canvas.width, H = canvas.height; gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT); if (!n) return; const x = 2 / (W * u), y = -2 / (H * u); gl.uniform4f(view, x, y, -cx * x, -cy * y); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, 0); },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }, gl,
  };
}
