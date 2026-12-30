/* Lệnh vẽ của Path of Building (giao diện SimpleGraphic, MIT) ghi thành một dãy số trong bộ nhớ, web/desk-gl.js đọc dãy đó và vẽ bằng WebGL.
   Đo chữ làm ngay ở đây vì giao diện gọi hàm nghìn lần mỗi khung hình. Cách tính theo engine/render/r_font.cpp của SimpleGraphic. */
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "lua.h"
#include "lauxlib.h"
#define EXPORT(n) __attribute__((export_name(n)))
#define IMPORT(n) __attribute__((import_module("host"), import_name(n)))
IMPORT("ask") int host_ask(const char *s, int len); /* câu hỏi bất kỳ cho JavaScript: trả độ dài câu trả lời hoặc -1, rồi lấy bằng host_take */
IMPORT("take") void host_take(char *to);
enum { COLOR = 1, LAYER, VIEW, IMAGE, QUAD, TEXT, BLEND };
static float *D; static int dn, dcap;
static float *room(int k) { if (dn + k > dcap) { dcap = (dn + k) * 2; float *p = realloc(D, (size_t)dcap * 4); if (!p) abort(); D = p; } float *p = D + dn; dn += k; return p; }
static float scale = 1, C[4] = {1, 1, 1, 1}; static int layer, sub, wide = 1280, high = 720;
/* --- chữ */
typedef struct { int h, n; int8_t g[128][3]; } Size; /* mỗi chữ: rộng, chừa trái, chừa phải */
typedef struct { int n, top; Size *s; uint8_t *map; } Font;
static Font F[8]; static int nF;
static const char *const FN[] = {"FIXED", "VAR", "VAR BOLD", "FONTIN SC", "FONTIN SC ITALIC", "FONTIN", "FONTIN ITALIC", NULL}, *const AL[] = {"LEFT", "CENTER", "RIGHT", "CENTER_X", "RIGHT_X", NULL};
static int pick(const char *s, const char *const *L, int def) { for (int i = 0; s && L[i]; i++) if (!strcmp(s, L[i])) return i; return def; }
EXPORT("fonts") void fonts(const int8_t *p, int len) { /* số phông; mỗi phông: số cỡ; mỗi cỡ: chiều cao, rồi 128 x 3 byte */
  const int8_t *e = p + len; nF = (uint8_t)*p++; for (int f = 0; f < nF && f < 8 && p < e; f++) { Font *x = &F[f]; x->n = (uint8_t)*p++; x->s = calloc((size_t)x->n, sizeof(Size)); x->top = 0; for (int i = 0; i < x->n; i++) { Size *z = &x->s[i]; z->h = (uint8_t)*p++; z->n = 128; memcpy(z->g, p, 384); p += 384; if (z->h > x->top) x->top = z->h; }
    x->map = calloc((size_t)x->top + 1, 1); for (int i = 0; i < x->n; i++) { int gh = x->s[i].h; for (int h = gh; h <= x->top; h++) x->map[h] = (uint8_t)i; if (i) { int lim = (gh - x->s[i - 1].h - 1) / 2; for (int b = 0; b < lim; b++) x->map[gh - b - 1] = (uint8_t)i; } } } }
static int tall(double h) { int v = (int)lround(h * scale); return v <= 1 ? 1 : (v + 1) & ~1; }
static int sizeAt(const Font *f, int h) { return h > f->top ? f->n - 1 : h < 0 ? 0 : f->map[h]; }
static int hexa(char c) { return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'); }
static int esc(const char *s, const char *e) { if (e - s < 2 || *s != '^') return 0; if (s[1] >= '0' && s[1] <= '9') return 2; if (e - s >= 8 && (s[1] == 'x' || s[1] == 'X')) { for (int i = 2; i < 8; i++) if (!hexa(s[i])) return 0; return 8; } return 0; }
/* Phông gốc chỉ có chữ ASCII. Chữ có dấu và dấu câu kiểu in vẽ bằng chữ gốc của nó; đổi đúng một thành một nên vị trí con trỏ không lệch. web/desk-gl.js đổi giống hệt. */
static int plain(int c) { static const char A[] = "AAAAAAACEEEEIIIIDNOOOOOxOUUUUYTsaaaaaaaceeeeiiiidnooooo/ouuuuytyAaAaAaCcCcCcCcDdDdEeEeEeEeEeGgGgGgGgHhHhIiIiIiIiIiIiJjKkkLlLlLlLlLlNnNnNnnNnOoOoOoOoRrRrRrSsSsSsSsTtTtTtUuUuUuUuUuUuWwYyYZzZzZzs", V[] = "AaAaAaAaAaAaAaAaAaAaAaAaEeEeEeEeEeEeEeEeIiIiOoOoOoOoOoOoOoOoOoOoOoOoUuUuUuUuUuUuUuYyYyYyYy"; if (c < 128) return c; if (c >= 0xC0 && c < 0x180) return A[c - 0xC0]; if (c >= 0x1EA0 && c < 0x1EFA) return V[c - 0x1EA0];
  switch (c) { case 0x1A0: return 'O'; case 0x1A1: return 'o'; case 0x1AF: return 'U'; case 0x1B0: return 'u'; case 0xA0: case 0x202F: return ' '; case 0x2018: case 0x2019: return 39; case 0x201C: case 0x201D: return '"'; case 0x2022: case 0xB7: return '*'; case 0x2026: return '.'; } return c >= 0x2010 && c <= 0x2015 ? '-' : c; }
static int code(const char **s, const char *e) { const unsigned char *p = (const unsigned char *)*s; int c = *p, n = c < 0x80 ? 1 : c >= 0xF0 ? 4 : c >= 0xE0 ? 3 : c >= 0xC0 ? 2 : 1; if (n > e - *s) n = 1; if (n == 1) { *s += 1; return c; } int v = c & (0x7F >> n); for (int i = 1; i < n; i++) v = v << 6 | (p[i] & 0x3F); *s += n; return plain(v); }
/* Chữ ngoài bảng ASCII được vẽ thành [U+0123] ở cỡ nhỏ hơn, như bản gốc */
static int small(const Font *f, int at, int h) { for (int i = at - 1; i >= 0; i--) if (h - f->s[i].h >= 3) return i; return at; }
static int put(char *b, int v) { static const char X[] = "0123456789ABCDEF"; int n = 0, k = v > 0xFFFFF ? 6 : v > 0xFFFF ? 5 : 4; b[n++] = '['; b[n++] = 'U'; b[n++] = '+'; while (k--) b[n++] = X[v >> (k * 4) & 15]; b[n++] = ']'; return n; }
#define ADV(z, c) ((z)->g[c][0] + (z)->g[c][1] + (z)->g[c][2])
static float widthOf(const Font *f, int h, const char *s, const char *e) { int at = sizeAt(f, h); const Size *z = &f->s[at], *t = &f->s[small(f, at, h)]; float k = (float)h / z->h, w = 0; while (s < e) { int n = esc(s, e); if (n) { s += n; continue; } int c = code(&s, e); if (c >= 128) { char b[12]; int m = put(b, c); for (int i = 0; i < m; i++) w = ceilf(w + ADV(t, (int)b[i])); } else if (c == '\t') w = ceilf(w + ADV(z, ' ') * 4 * k); else w = ceilf(w + ADV(z, c) * k); } return w; }
static int d_width(lua_State *L) { size_t n; const char *s = luaL_checklstring(L, 3, &n), *e = s + n; const Font *f = &F[pick(lua_tostring(L, 2), FN, 0)]; int h = tall(luaL_checknumber(L, 1)); float top = 0; while (f->n && s <= e) { const char *q = memchr(s, '\n', (size_t)(e - s)); float w = widthOf(f, h, s, q ? q : e); if (w > top) top = w; if (!q) break; s = q + 1; } lua_pushnumber(L, top / scale); return 1; }
static int d_cursor(lua_State *L) {
  size_t n; const char *s = luaL_checklstring(L, 3, &n), *all = s, *e = s + n; const Font *f = &F[pick(lua_tostring(L, 2), FN, 0)]; int h = tall(luaL_checknumber(L, 1)), cx = (int)lround(luaL_checknumber(L, 4) * scale), cy = (int)lround(luaL_checknumber(L, 5) * scale), y = h; if (!f->n) { lua_pushinteger(L, 1); return 1; }
  int at = sizeAt(f, h); const Size *z = &f->s[at], *t = &f->s[small(f, at, h)]; float k = (float)h / z->h; const char *stop = s;
  while (s < e) { const char *q = memchr(s, '\n', (size_t)(e - s)), *end = q ? q : e, *p = s; float x = 0; while (p < end) { int m = esc(p, end); if (m) { p += m; continue; } const char *was = p; int c = code(&p, end); if (c >= 128) { char b[12]; int r = put(b, c); for (int i = 0; i < r; i++) x = ceilf(x + ADV(t, (int)b[i])); } else if (c == '\t') { float full = ADV(z, ' ') * 4.f * k; if ((float)cx <= ceilf(x + ceilf(full / 2))) { p = was; break; } x = ceilf(x + full); } else x = ceilf(x + ADV(z, c) * k); if ((float)cx <= x) { p = was; break; } } stop = p; if (cy <= y || !q) break; s = q + 1; stop = s; y += h; }
  lua_pushinteger(L, (lua_Integer)(stop - all) + 1); return 1; }
/* --- hình */
static void rgb(const char *s, int n, float *o) { static const float T[10][3] = {{0, 0, 0}, {1, 0, 0}, {0, 1, 0}, {0, 0, 1}, {1, 1, 0}, {1, 0, 1}, {0, 1, 1}, {1, 1, 1}, {.7f, .7f, .7f}, {.4f, .4f, .4f}}; if (n == 2) memcpy(o, T[s[1] - '0'], 12); else for (int i = 0; i < 3; i++) { int v = 0; for (int j = 0; j < 2; j++) { char c = s[2 + i * 2 + j]; v = v << 4 | (c >= 'a' ? c - 'a' + 10 : c >= 'A' ? c - 'A' + 10 : c - '0'); } o[i] = (float)v / 255.f; } }
static void tint(void) { float *p = room(5); p[0] = COLOR; memcpy(p + 1, C, 16); }
static int d_color(lua_State *L) { if (lua_type(L, 1) == LUA_TSTRING) { size_t n; const char *s = lua_tolstring(L, 1, &n); int k = esc(s, s + n); if (k) { rgb(s, k, C); C[3] = 1; } } else { for (int i = 0; i < 3; i++) C[i] = (float)luaL_checknumber(L, i + 1); C[3] = (float)luaL_optnumber(L, 4, 1); } tint(); return 0; }
static int d_getcolor(lua_State *L) { for (int i = 0; i < 4; i++) lua_pushnumber(L, C[i]); return 4; }
static int d_layer(lua_State *L) { if (!lua_isnoneornil(L, 1)) { layer = (int)lua_tointeger(L, 1); sub = 0; } if (!lua_isnoneornil(L, 2)) sub = (int)lua_tointeger(L, 2); float *p = room(3); p[0] = LAYER; p[1] = (float)layer; p[2] = (float)sub; return 0; }
static int d_getlayer(lua_State *L) { lua_pushinteger(L, layer); lua_pushinteger(L, sub); return 2; }
static int d_view(lua_State *L) { float *p = room(5); p[0] = VIEW; if (lua_isnoneornil(L, 1)) { p[1] = p[2] = 0; p[3] = p[4] = -1; } else { p[1] = (float)lround(lua_tonumber(L, 1) * scale); p[2] = (float)lround(lua_tonumber(L, 2) * scale); p[3] = ceilf((float)lua_tonumber(L, 3) * scale); p[4] = ceilf((float)lua_tonumber(L, 4) * scale); } return 0; }
static int d_blend(lua_State *L) { static const char *const M[] = {"ALPHA", "PREALPHA", "ADDITIVE", NULL}; float *p = room(2); p[0] = BLEND; p[1] = (float)pick(lua_tostring(L, 1), M, 0); return 0; }
static float tex(lua_State *L) { if (lua_type(L, 1) != LUA_TTABLE) return 0; lua_rawgeti(L, 1, 1); if (lua_isnil(L, -1)) { lua_pop(L, 1); lua_pushinteger(L, 1); lua_gettable(L, 1); } float v = (float)lua_tonumber(L, -1); lua_pop(L, 1); return v ? v : -1; } /* 0: tô màu trơn, -1: hình chưa nạp */
static int d_image(lua_State *L) { int n = lua_gettop(L); while (n > 5 && lua_isnil(L, n)) n--; float t = tex(L), *p = room(11); p[0] = IMAGE; p[1] = t; for (int i = 0; i < 4; i++) p[2 + i] = (float)lua_tonumber(L, 2 + i) * scale; int uv = n >= 9; for (int i = 0; i < 4; i++) p[6 + i] = uv ? (float)lua_tonumber(L, 6 + i) : (float)(i > 1); int k = uv ? 10 : 6; p[10] = n >= k ? (float)lua_tonumber(L, k) - 1 : 0; return 0; }
static int d_quad(lua_State *L) { static const float U[8] = {0, 0, 1, 0, 1, 1, 0, 1}; int n = lua_gettop(L); while (n > 9 && lua_isnil(L, n)) n--; float t = tex(L), *p = room(19); p[0] = QUAD; p[1] = t; for (int i = 0; i < 8; i++) p[2 + i] = (float)lua_tonumber(L, 2 + i) * scale; int uv = n >= 17; for (int i = 0; i < 8; i++) p[10 + i] = uv ? (float)lua_tonumber(L, 10 + i) : U[i]; int k = uv ? 18 : 10; p[18] = n >= k ? (float)lua_tonumber(L, k) - 1 : 0; return 0; }
static int d_string(lua_State *L) {
  size_t n; const char *s = luaL_checklstring(L, 6, &n), *e = s + n; int words = (int)(n + 3) / 4; float *p = room(7 + words); p[0] = TEXT; p[1] = (float)luaL_checknumber(L, 1) * scale; p[2] = (float)luaL_checknumber(L, 2) * scale; p[3] = (float)pick(lua_tostring(L, 3), AL, 0); p[4] = (float)tall(luaL_checknumber(L, 4)); p[5] = (float)pick(lua_tostring(L, 5), FN, 0); p[6] = (float)n; if (words) { p[6 + words] = 0; memcpy(p + 7, s, n); }
  int hit = 0; while (s < e) { int k = *s == '^' ? esc(s, e) : 0; if (k) { rgb(s, k, C); C[3] = 1; hit = 1; s += k; } else s++; } if (hit) tint(); return 0; } /* mã màu trong chữ còn hiệu lực cho lệnh vẽ sau */
static int d_strip(lua_State *L) { size_t n; const char *s = luaL_checklstring(L, 1, &n), *e = s + n; luaL_Buffer b; luaL_buffinit(L, &b); while (s < e) { int k = *s == '^' ? esc(s, e) : 0; if (k) s += k; else luaL_addchar(&b, *s++); } luaL_pushresult(&b); return 1; }
static int d_size(lua_State *L) { lua_pushinteger(L, wide); lua_pushinteger(L, high); return 2; }
static int d_scale(lua_State *L) { lua_pushnumber(L, scale); return 1; }
static int d_ask(lua_State *L) { size_t n; const char *s = luaL_checklstring(L, 1, &n); int len = host_ask(s, (int)n); if (len < 0) { lua_pushnil(L); return 1; } luaL_Buffer b; char *p = luaL_buffinitsize(L, &b, (size_t)len + 1); host_take(p); luaL_pushresultsize(&b, (size_t)len); return 1; }
EXPORT("screen") void screen(int w, int h, float s) { wide = w; high = h; scale = s > 0 ? s : 1; }
EXPORT("frame") void frame(void) { dn = 0; layer = sub = 0; C[0] = C[1] = C[2] = C[3] = 1; }
EXPORT("drawn") float *drawn(void) { return D; }
EXPORT("drawnLen") int drawnLen(void) { return dn; }
static const luaL_Reg R[] = { {"DrawImage", d_image}, {"DrawImageQuad", d_quad}, {"DrawString", d_string}, {"DrawStringWidth", d_width}, {"DrawStringCursorIndex", d_cursor}, {"SetDrawColor", d_color}, {"GetDrawColor", d_getcolor}, {"SetDrawLayer", d_layer}, {"GetDrawLayer", d_getlayer}, {"SetViewport", d_view}, {"SetBlendMode", d_blend}, {"StripEscapes", d_strip}, {"GetScreenSize", d_size}, {"GetScreenScale", d_scale}, {NULL, NULL} };
/* Bản tính toán không giao diện không gọi hàm này nên giữ nguyên các hàm vẽ rỗng của nó. */
static int d_open(lua_State *L) { lua_pushglobaltable(L); luaL_setfuncs(L, R, 0); return 0; }
void draw_register(lua_State *L) { lua_register(L, "host_ask", d_ask); lua_register(L, "host_draw", d_open); }
