/* Thư viện bit tối thiểu, cùng ngữ nghĩa với LuaBitOp: số 32 bit có dấu. */
#include "lua.h"
#include "lauxlib.h"
#include <stdint.h>
typedef union { double n; uint64_t b; } BN;
static uint32_t tob(lua_State *L, int i) { BN x; x.n = luaL_checknumber(L, i) + 6755399441055744.0; return (uint32_t)x.b; }
#define RET(x) lua_pushnumber(L, (lua_Number)(int32_t)(x)); return 1
static int f_tobit(lua_State *L) { RET(tob(L, 1)); }
static int f_bnot(lua_State *L) { RET(~tob(L, 1)); }
#define FOLD(name, op) static int name(lua_State *L) { int n = lua_gettop(L); uint32_t r = tob(L, 1); for (int i = 2; i <= n; i++) r op tob(L, i); RET(r); }
FOLD(f_band, &=) FOLD(f_bor, |=) FOLD(f_bxor, ^=)
static int f_lshift(lua_State *L) { uint32_t a = tob(L, 1), n = tob(L, 2) & 31; RET(a << n); }
static int f_rshift(lua_State *L) { uint32_t a = tob(L, 1), n = tob(L, 2) & 31; RET(a >> n); }
static int f_arshift(lua_State *L) { int32_t a = (int32_t)tob(L, 1); uint32_t n = tob(L, 2) & 31; RET(a >> n); }
static int f_rol(lua_State *L) { uint32_t a = tob(L, 1), n = tob(L, 2) & 31; RET((a << n) | (a >> ((32 - n) & 31))); }
static int f_ror(lua_State *L) { uint32_t a = tob(L, 1), n = tob(L, 2) & 31; RET((a >> n) | (a << ((32 - n) & 31))); }
static int f_bswap(lua_State *L) { uint32_t b = tob(L, 1); RET((b >> 24) | ((b >> 8) & 0xff00) | ((b & 0xff00) << 8) | (b << 24)); }
static int f_tohex(lua_State *L) { uint32_t b = tob(L, 1); int n = lua_isnoneornil(L, 2) ? 8 : (int)(int32_t)tob(L, 2); const char *h = "0123456789abcdef"; char s[8]; if (n < 0) { n = -n; h = "0123456789ABCDEF"; } if (n > 8) n = 8; for (int i = n; --i >= 0;) { s[i] = h[b & 15]; b >>= 4; } lua_pushlstring(L, s, (size_t)n); return 1; }
static const luaL_Reg R[] = { {"tobit", f_tobit}, {"bnot", f_bnot}, {"band", f_band}, {"bor", f_bor}, {"bxor", f_bxor}, {"lshift", f_lshift}, {"rshift", f_rshift}, {"arshift", f_arshift}, {"rol", f_rol}, {"ror", f_ror}, {"bswap", f_bswap}, {"tohex", f_tohex}, {NULL, NULL} };
LUALIB_API int luaopen_bit(lua_State *L) { (luaL_newlib(L, R)); return 1; }
