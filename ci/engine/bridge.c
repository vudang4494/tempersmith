/* Cầu nối JavaScript và Lua: đọc file, chạy một đoạn Lua, gọi một hàm toàn cục nhận và trả chuỗi. */
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include "lua.h"
#include "lauxlib.h"
#include "lualib.h"
#define EXPORT(n) __attribute__((export_name(n)))
#define IMPORT(n) __attribute__((import_module("host"), import_name(n)))
IMPORT("read") int host_read(const char *name, int len);      /* trả độ dài file hoặc -1 */
IMPORT("take") void host_take(char *to);                      /* chép nội dung file vừa hỏi */
IMPORT("log") void host_log(const char *s, int len);
void draw_register(lua_State *L); /* draw.c */
static lua_State *G; static char *out; static int outLen;
static int l_read(lua_State *L) { size_t n; const char *s = luaL_checklstring(L, 1, &n); int len = host_read(s, (int)n); if (len < 0) { lua_pushnil(L); return 1; } luaL_Buffer b; char *p = luaL_buffinitsize(L, &b, (size_t)len + 1); host_take(p); luaL_pushresultsize(&b, (size_t)len); return 1; }
static int l_log(lua_State *L) { size_t n; const char *s = luaL_checklstring(L, 1, &n); host_log(s, (int)n); return 0; }
static int l_time(lua_State *L) { lua_pushnumber(L, (lua_Number)time(NULL)); return 1; }
static int l_clock(lua_State *L) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); lua_pushnumber(L, t.tv_sec + t.tv_nsec / 1e9); return 1; }
static int l_date(lua_State *L) { char b[128]; time_t t = (time_t)luaL_optnumber(L, 2, (lua_Number)time(NULL)); size_t n = strftime(b, sizeof b, luaL_optstring(L, 1, "%c"), gmtime(&t)); lua_pushlstring(L, b, n); return 1; }
static int l_nil(lua_State *L) { lua_pushnil(L); return 1; }
static const luaL_Reg OS[] = { {"time", l_time}, {"clock", l_clock}, {"date", l_date}, {"getenv", l_nil}, {"remove", l_nil}, {"rename", l_nil}, {NULL, NULL} };
static int trace(lua_State *L) { const char *m = lua_tostring(L, 1); luaL_traceback(L, L, m ? m : "lỗi", 1); return 1; }
static int done(int bad) { size_t n = 0; const char *s = lua_tolstring(G, -1, &n); free(out); out = malloc(n + 1); if (s) memcpy(out, s, n); out[n] = 0; outLen = (int)n; lua_settop(G, 0); return bad; }
EXPORT("alloc") char *bridge_alloc(int n) { return malloc((size_t)n + 1); }
EXPORT("release") void bridge_free(char *p) { free(p); }
EXPORT("result") char *bridge_result(void) { return out; }
EXPORT("resultLen") int bridge_len(void) { return outLen; }
EXPORT("open") int bridge_open(void) { G = luaL_newstate(); if (!G) return 1; luaL_openlibs(G); luaL_newlib(G, OS); lua_setglobal(G, "os"); lua_register(G, "host_read", l_read); lua_register(G, "host_log", l_log); draw_register(G); return 0; }
EXPORT("run") int bridge_run(const char *s, int n, const char *name) { lua_pushcfunction(G, trace); int bad = luaL_loadbuffer(G, s, (size_t)n, name); if (!bad) bad = lua_pcall(G, 0, 1, 1); return done(bad); }
EXPORT("call") int bridge_call(const char *fn, const char *arg, int n) { lua_pushcfunction(G, trace); lua_getglobal(G, fn); lua_pushlstring(G, arg, (size_t)n); return done(lua_pcall(G, 1, 1, 1)); }
/* pcall của Lua đi qua try/catch của JavaScript, nên không cần setjmp. */
EXPORT("invoke") void bridge_invoke(void (*f)(lua_State *, void *), lua_State *L, void *ud) { f(L, ud); }
