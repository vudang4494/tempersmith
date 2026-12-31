// Lên level trong lúc chơi: Path of Building phải theo kịp level, số điểm trống phải đúng, và chuỗi tìm đồ, tên account phải đúng dạng game và trang web nhận.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import vm from 'node:vm';
import { lua, unpack } from '../web/lua.js';
globalThis.window ??= {}; globalThis.document ??= { documentElement: { dataset: {} }, addEventListener() {}, createElement: () => ({ getContext: () => ({ measureText: () => ({ width: 0 }) }) }) }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { judge } = await import('../web/check.js'), O = await import('../web/outfit.js'), { accountOf, agoOf, byLeague, hardcore } = await import('../web/account-ui.js'), { spotOn, frame } = await import('../web/walk.js'), { S } = await import('../web/common.js');

const raw = p => readFileSync(new URL(p, import.meta.url)), GAMES = { poe2: 'witch.xml', poe1: 'elementalist.xml' };
for (const [g, file] of Object.entries(GAMES)) {
  const L = await lua(raw('../web/engine/lua.wasm'), unpack(new Uint8Array(gunzipSync(raw(`../web/engine/${g}.pack`))))); for (const f of ['boot', 'advise']) L.run(raw(`../web/engine/${f}.lua`), `=${f}`);
  const ask = (op, a = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))), xml = raw(file).toString(), at = +/<Build\b[^>]*?\blevel="(\d+)"/.exec(xml)[1];
  test(`${g}: lên level ra đúng số như mã ghi level mới, và trống thêm đúng bấy nhiêu điểm`, () => {
    const low = Math.min(at, 90) - 3, on = l => xml.replace(/(<Build\b[^>]*?\blevel=")\d+/, `$1${l}`), a = ask('load', { xml: on(low), penalty: -60 }), up = ask('all', { list: [{ rise: low + 3 }], keep: true }), t = ask('tree', { far: 1 }), b = ask('load', { xml: on(low + 3), penalty: -60 });
    assert.equal(up.spare, a.spare + 3); assert.equal(t.spare, up.spare); assert.equal(t.level, low + 3); for (const k of ['Life', 'Mana', 'Armour', 'Evasion', 'Str', 'dps', 'PhysicalMaximumHitTaken']) assert.ok(Math.abs(up[k] - b.stats[k]) <= 1e-6 * Math.max(1, Math.abs(b.stats[k])), `${k}: lên level ra ${up[k]}, mở thẳng ra ${b.stats[k]}`);
    assert.ok(up.Life > a.stats.Life);
  });
  test(`${g}: đổi gem có ghi level không bị hiểu là lên level`, () => {
    const a = ask('load', { xml }), s = a.skills.find(x => x.i === a.main), k = s.gems.findIndex(x => !x.support && x.id), q = s.gems[k]; if (k < 0) return; ask('all', { list: [{ group: s.i, index: k + 1, gem: q.id, level: 5, quality: 0 }], keep: true }); assert.equal(ask('tree', { far: 0 }).level, at);
  });
  test(`${g}: gem chỉ báo cắm được tới mức level nhân vật cho phép`, () => { const a = ask('load', { xml: xml.replace(/(<Build\b[^>]*?\blevel=")\d+/, '$120') }), b = ask('load', { xml }), T = r => Math.max(...r.skills.flatMap(s => s.gems).map(q => q.top || 0)); assert.ok(T(a) < T(b), `${T(a)} ${T(b)}`); });
}
test('gem ghi level cao hơn mức nhân vật cắm được là lỗi của build', async () => {
  const L = await lua(raw('../web/engine/lua.wasm'), unpack(new Uint8Array(gunzipSync(raw('../web/engine/poe2.pack'))))); for (const f of ['boot', 'advise', 'audit']) L.run(raw(`../web/engine/${f}.lua`), `=${f}`); const ask = (op, a = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))), xml = raw('witch.xml').toString();
  const { gather } = await import('../web/check.js'), run = async l => { ask('load', { xml: xml.replace(/(<Build\b[^>]*?\blevel=")\d+/, `$1${l}`) }); let F; for await (F of gather(async (f, a) => L.call(f, a)));  return judge(F, 'poe2').find(x => x.id === 'gemLevel'); };
  const low = await run(20); assert.equal(low?.lv, 'bad'); assert.match(low.vi, /chưa cắm được ở level 20/); assert.equal(await run(100), undefined);
});
test('chuỗi tìm đồ: đúng chữ in trên món, trong 250 chữ, hai dòng là hai dòng khác nhau', () => {
  assert.equal(O.wordOf('+(120-139) to maximum Life'), 'to maximum life'); assert.equal(O.wordOf('(68-79)% increased Armour and Energy Shield'), 'increased armour and energy shield'); assert.equal(O.wordOf('Adds (17-27) to (30-45) Physical Damage'), 'physical damage'); assert.equal(O.wordOf('+(12-15)% to Chaos Resistance'), 'to chaos resistance');
  assert.equal(O.anyOf(['physical damage', 'increased physical damage', 'to maximum life']), '"physical damage|to maximum life"'); assert.equal(O.anyOf([]), ''); assert.equal(O.twoOf(['increased physical damage', 'physical damage', 'fire damage']), '"increased physical damage" "fire damage"'); assert.equal(O.twoOf(['a word']), '');
  const all = O.anyOf(Array.from({ length: 40 }, (_, i) => `modifier number ${String.fromCharCode(97 + i % 26)}${i}`)); assert.ok(all.length <= O.MAX && /^"[^"]+"$/.test(all));
  const text = '+92 to maximum Life\n25% increased Movement Speed'.toLowerCase(), re = new RegExp(O.anyOf(['to maximum life', 'to fire resistance']).slice(1, -1)); assert.ok(re.test(text));
});
test('tên account: nhận tên có #, có gạch, link hồ sơ; thiếu số thì báo', () => {
  for (const [t, w] of [['Ten#1234', 'Ten-1234'], [' Ten # 1234 ', 'Ten-1234'], ['Ten-1234', 'Ten-1234'], ['Tên_Tôi#0042', 'Tên_Tôi-0042'], ['https://poe.ninja/poe2/profile/Ten-1234', 'Ten-1234'], ['https://poe.ninja/poe2/profile/Ten-1234/hc/character/Bua', 'Ten-1234'], ['https://www.pathofexile.com/account/view-profile/Ten-1234/characters', 'Ten-1234'], ['Ten', null], ['', null], ['a/b#1234', null], ['Ten#12', null]]) assert.equal(accountOf(t), w, t);
  assert.ok(hardcore({ title: 'HC Conquerors of Wraeclast', league: 'x' })); assert.ok(hardcore({ title: '', league: 'runesofaldurhcssf' })); assert.ok(!hardcore({ title: 'Conquerors of Wraeclast', league: 'conquerorsofwraeclast' }));
  assert.deepEqual(byLeague([{ league: 'a', title: 'A' }, { league: 'b', title: 'HC B' }, { league: 'a', title: 'A' }]).map(q => [q.league, q.list.length, q.hc]), [['a', 2, false], ['b', 1, true]]);
  const was = S.lang; S.lang = 'vi'; assert.equal(agoOf('34 hours ago'), '34 giờ trước'); assert.equal(agoOf('a day ago'), '1 ngày trước'); assert.equal(agoOf('lạ'), 'lạ'); S.lang = 'en'; assert.equal(agoOf('2 days ago'), '2 days ago'); S.lang = was;
});
test('khung ảnh chụp cây: mọi điểm phải bấm đều nằm trong ảnh', () => {
  const nodes = [[1, 0, 0, 's', 1, [2]], [2, 300, 100, 's', 0, [1, 3]], [3, 900, 500, 'N', 0, [2]], [9, 20000, 20000, 's', 0, []]], step = { add: [{ i: 2, x: 300, y: 100 }, { i: 3, x: 900, y: 500 }], drop: [] }, f = frame(step, { nodes });
  for (const q of [...step.add, { x: 0, y: 0 }]) { const [x, y] = spotOn(q, f); assert.ok(x > 0.03 && x < 0.97 && y > 0.03 && y < 0.97, `${q.x} ra ${x} ${y}`); }
});
test('bộ đọc trang poe.ninja: đọc đúng bảng, chỉ chạy trên đúng trang, không gọi mạng và không bấm gì', () => {
  const src = raw('../web/ninja.js').toString(), code = src.replace(/\/\/.*$/gm, '').replace(/\/\*[^]*?\*\//g, ''); assert.ok(!/fetch|XMLHttp|\.click\(|submit|cookie|localStorage|WebSocket|sendBeacon/.test(code));
  const el = (tag, o = {}, kids = []) => { const e = { tag, ...o, children: kids, textContent: o.text ?? kids.map(k => k.textContent).join(' ') }; for (const k of kids) k.parentElement = e; e.closest = s => { for (let p = e; p; p = p.parentElement) if (s.split(',').some(t => t.trim() === p.tag)) return p; return null; }; const all = () => kids.flatMap(k => [k, ...k.all()]); e.all = all; e.querySelector = s => all().find(k => s.split(',').some(t => t.trim() === k.tag)) || null; e.querySelectorAll = s => all().filter(k => s.split(',').some(t => t.trim() === k.tag)); return e; };
  const row = (n, lg, lv, cls, t) => el('tr', {}, [el('td', {}, [el('img', { src: 'https://x/classes/a.webp', alt: cls }), el('a', { href: `https://poe.ninja/poe2/profile/Ten-1234/${lg}/character/${n}`, text: n })]), el('td', { text: String(lv) }), el('td', { text: '2.6M' }), el('td', { text: t }), el('td', { text: 'Too low level' })]);
  const sec = (t, R) => el('section', {}, [el('header', { text: t }), el('table', {}, R)]), doc = el('body', {}, [sec('HC Conquerors of Wraeclast', [row('Bua', 'conquerorsofwraeclasthc', 51, 'Master at Arms', '34 hours ago')]), sec('Standard', [row('C%C5%A9', 'standard', 9, 'Monk', '2 days ago')])]), links = doc.all().filter(k => k.tag === 'a');
  const run = (origin, path) => { const got = [], ctx = { location: { origin, pathname: path, href: origin + path }, document: { querySelectorAll: () => links }, URL, addEventListener() {}, setInterval: f => { ctx.tick = f; }, tempersmithSeen: s => got.push(JSON.parse(s)) }; ctx.window = ctx; ctx.top = ctx; vm.runInNewContext(src.replace('ORIGINS', "['https://poe.ninja']"), ctx); for (let i = 0; i < 3; i++) ctx.tick?.(); return got; };
  const [r, ...more] = run('https://poe.ninja', '/poe2/profile/Ten-1234'); assert.equal(more.length, 0); assert.equal(r.account, 'Ten-1234'); assert.deepEqual(r.list, [{ name: 'Bua', league: 'conquerorsofwraeclasthc', title: 'HC Conquerors of Wraeclast', level: 51, cls: 'Master at Arms', seen: '34 hours ago' }, { name: 'Cũ', league: 'standard', title: 'Standard', level: 9, cls: 'Monk', seen: '2 days ago' }]);
  assert.equal(run('https://poe.ninja', '/poe2/profile/Ten-1234/hc/character/Bua')[0].name, 'Bua'); assert.equal(run('https://evil.example', '/poe2/profile/Ten-1234').length, 0); assert.equal(run('https://poe.ninja', '/account').length, 0);
});
