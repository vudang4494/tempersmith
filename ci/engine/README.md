# Path of Building inside Tempersmith

The app runs the calculation code of [Path of Building Community](https://github.com/PathOfBuildingCommunity) (MIT) unchanged except for syntax, on a Lua 5.2 interpreter (MIT) compiled to WebAssembly.

Rebuild after a new Path of Building release:

```sh
python3 ci/engine/pack.py <PathOfBuilding-PoE2>/src /tmp/pob2 1_0        # copy and convert LuaJIT-only syntax
node ci/engine/pack.mjs /tmp/pob2 web/engine/poe2.pack                   # one gzip file
python3 ci/engine/pack.py <PathOfBuilding>/src /tmp/pob1 3_30              # the same for PoE1
node ci/engine/pack.mjs /tmp/pob1 web/engine/poe1.pack 'TradeSiteStats|QueryMods|LaunchInstall'
node --test test/engine.test.mjs test/engine-poe1.test.mjs               # numbers must match Path of Building
```

Rebuild the interpreter (needs `pip install ziglang` and the Lua 5.2 sources):

```sh
patch -p1 -d lua52 < ci/engine/lua52.patch && cp ci/engine/bridge.c ci/engine/draw.c ci/engine/lbit.c lua52/
cd lua52 && python3 -m ziglang cc -target wasm32-wasi -O3 -flto -mnontrapping-fptoint -mbulk-memory -msign-ext -mexec-model=reactor \
  -DLUA_COMPAT_ALL -D_WASI_EMULATED_SIGNAL -DLUA_USE_LONGLONG -Wno-everything -o ../web/engine/lua.wasm \
  $(ls *.c | grep -v '^luac.c$\|^lua.c$\|^liolib.c$\|^loslib.c$\|^ltests.c$') -lwasi-emulated-signal \
  -Wl,--export=__stack_pointer -Wl,-z,stack-size=4194304 -Wl,--strip-all
```

- `port.py`: turns `+=`, `continue`, `a?.b`, `const` and `|x| -> y` into plain Lua 5.2.
- `draw.c`: the drawing functions the original interface calls (images, text, clipping), written as a list of numbers that `web/desk-gl.js` paints with WebGL2. `desk.py` makes the images and fonts in `web/desk/`.
- `web/engine/desk.lua` gives the interface a mouse, keys, clipboard and files; `link.lua` connects it to the app (save, prices, trade, the game's Build Planner); `audit.lua` collects the facts for the build check in `web/check.js`.
- `bridge.c`: file reads and calls between JavaScript and Lua. Lua errors travel as JavaScript exceptions.
- `pack.py` also skips parsing thousands of sample items at start and fixes the comparison of sceptres, which dropped the off-hand.
- Timeless Jewel tables (170 MB) are left out; the app says so when a PoE1 character wears one.
- `web/bench-cost.json`: PoE1 crafting bench costs, read from the Crafting Bench table on poedb.tw.
