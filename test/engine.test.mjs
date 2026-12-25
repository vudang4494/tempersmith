// Bộ máy Path of Building trong app phải ra đúng số của Path of Building gốc, và kế hoạch không được làm hỏng nhân vật.
// witch.xml là nhân vật giả; witch.json là số do Path of Building 0.27.0 gốc (LuaJIT) tính ra trên chính nhân vật đó.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { lua, unpack } from '../web/lua.js'; import * as PL from '../web/plan.js'; import { Ctx, Game } from '../web/core.js'; import { newCharacter, setLevel } from '../web/profiles.js'; import { poe2 } from '../web/rules-poe2.js'; import { table } from '../web/prices.js'; import { vi, say } from '../web/lines-vi.js'; import { decode } from '../web/pob.js';

const at = p => new URL(p, import.meta.url), raw = p => readFileSync(at(p)), J = p => JSON.parse(raw(p)), xml = raw('witch.xml').toString(), REF = J('witch.json');
const L = await lua(raw('../web/engine/lua.wasm'), unpack(new Uint8Array(gunzipSync(raw('../web/engine/poe2.pack'))))); L.run(raw('../web/engine/boot.lua'), '=boot'); L.run(raw('../web/engine/advise.lua'), '=advise');
const ask = async (op, a = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))), info = await ask('load', { xml, main: 'Summon Infernal Hound' }), base = info.stats;
const game = new Game(J('../web/data/poe2.json'), poe2), P = table(J('../web/prices.json').poe2, game.data), E3 = ['Fire', 'Cold', 'Lightning'];
const KEYS = ['Life', 'EnergyShield', 'Spirit', 'Armour', 'Evasion', 'TotalEHP', 'PhysicalMaximumHitTaken', 'FireMaximumHitTaken', 'ColdMaximumHitTaken', 'LightningMaximumHitTaken', 'ChaosMaximumHitTaken', 'Str', 'Dex', 'Int'];
const same = (who, a, t) => { for (const k of KEYS) assert.ok(Math.abs(a[k] - (t[k] ?? 0)) <= 1e-6 * Math.max(1, Math.abs(t[k] ?? 0)), `${who}: ${k} ra ${a[k]}, gốc ${t[k]}`); const d = t.mdps ?? t.CombinedDPS ?? 0; assert.ok(Math.abs(a.dps - d) <= 1e-6 * Math.max(1, d), `${who}: damage ra ${a.dps}, gốc ${d}`); };

test('nhân vật nạp vào cho đúng số của Path of Building gốc', () => { assert.ok(base.dps > 0 && base.Life > 0); same('nền', base, REF.base); });
test('tháo từng món và thay đai: vẫn đúng số gốc', async () => {
  const S = Object.keys(REF.none), R = await ask('try', { list: [...S.map(slot => ({ slot, empty: true })), { slot: 'Belt', raw: REF.belt }] });
  S.forEach((s, i) => same(`tháo ${s}`, R[i], REF.none[s])); same('thay đai', R[S.length], REF.swap);
});
test('đồ không đọc được thì báo lỗi, không làm chết bộ máy', async () => {
  const [bad, ok] = await ask('try', { list: [{ slot: 'Belt', raw: 'Rarity: RARE\nX\nNot A Base' }, { slot: 'Belt', raw: REF.belt }] }); assert.ok(bad.error); same('sau lỗi', ok, REF.swap);
});
test('món làm tụt kháng thì bị chặn, dù cộng nhiều Life', async () => {
  const [r] = await ask('try', { list: [{ slot: 'Boots', raw: 'Rarity: RARE\nX\nLuxurious Slippers\nUnique ID: x\nItem Level: 80\nImplicits: 0\n+190 to maximum Life' }] }); assert.ok(r.Life > base.Life && r.Lightning < base.Lightning); assert.ok(PL.broken(r, base));
});

const taste = 0.35, div = J('../web/prices.json').poe2.divine || 112, list = await PL.chores(ask, info, P, { max: div * 10 }), good = await PL.measure(ask, list, base, { taste });
test('kế hoạch theo ngân sách: tiêu trong mức, càng nhiều tiền càng không kém đi, không việc nào phá nhân vật', async () => {
  assert.ok(good.length > 5, `chỉ có ${good.length} việc`); const R = PL.ladder(good, taste, base, div * 10); let was = -1;
  for (const q of R) { const v = q.list.reduce((a, c) => a + c.sum, 0), cost = q.list.reduce((a, c) => a + c.cost, 0); assert.ok(cost <= q.b * 1.001, `mức ${q.b} tiêu ${cost}`); assert.ok(v >= was - 0.02, `mức ${q.b} kém mức trước`); was = v; }
  for (const B of [10, 60, 400]) {
    const p = PL.pick(good, B, taste, base), r = await ask('all', { list: PL.bundle(p, info.gear) }), g = PL.gain(r, base, taste); assert.equal(PL.broken(r, base), null, `mức ${B} làm hỏng nhân vật`); assert.ok(g.sum >= 0, `mức ${B} làm yếu đi`);
    for (const k of E3) assert.ok(r[k] >= Math.min(75, base[k]), `mức ${B}: kháng ${k} tụt từ ${base[k]} còn ${r[k]}`); const slots = p.filter(c => c.kind === 'rune').map(c => c.place); assert.equal(new Set(slots).size, slots.length, 'một lỗ mà gắn hai rune');
  }
  for (const q of [R[14], R[24], R[34], R.at(-1)]) { const r = await ask('all', { list: PL.bundle(q.list, info.gear) }), g = PL.gain(r, base, taste); assert.ok(Math.abs(g.tough - q.tough) < 0.06 && Math.abs(g.dmg - q.dmg) < 0.03, `mức ${q.b.toFixed(0)}: hứa ${q.tough.toFixed(3)} độ trâu, thật ${g.tough.toFixed(3)}`); }
  same('thử xong vẫn như cũ', (await ask('try', { list: [{ slot: 'Belt', raw: REF.belt }] }))[0], REF.swap);
});
test('rune đổi cấu trúc món đồ thì không bao giờ bị gợi ý thay hay gắn thêm', () => {
  for (const c of list.filter(c => c.kind === 'rune')) assert.ok(!c.lines.some(x => /additional Crafted|Modifier allowed|Can roll |Transforms|Destroys|-Touched/.test(x)), c.name);
});
test('mỗi việc đều có giá thật và nêu đúng thứ phải mua', () => { for (const c of good) { assert.ok(c.cost > 0 && Number.isFinite(c.cost), c.name); assert.ok(c.use.length && c.use.every(([n, q]) => P[n] > 0 && q >= 1), `${c.name}: ${JSON.stringify(c.use)}`); } });
test('dịch dòng rune: câu trọn nghĩa, không chắc thì giữ tiếng Anh', () => {
  assert.equal(vi('một dòng chưa từng có trong game'), null); assert.equal(say('A brand new line', 'vi'), 'A brand new line'); assert.equal(say('+10% to Fire Resistance', 'en'), '+10% to Fire Resistance');
  const L2 = [...new Set(good.filter(c => c.kind === 'rune').flatMap(c => c.lines))]; for (const l of L2) { const t = vi(l); if (!t) continue; for (const n of l.match(/\d+(\.\d+)?/g) || []) assert.ok(t.includes(n), `mất số ${n}: ${l} | ${t}`); }
});
test('mã Path of Building nén: giải ra lại đúng XML', async () => { const z = new Uint8Array(await new Response(new Blob([xml]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); assert.equal(await decode(Buffer.from(z).toString('base64').replace(/\+/g, '-').replace(/\//g, '_')), xml); });

test('mọi trang craft chấm điểm dòng theo số đo trên nhân vật, không theo bảng chung', async () => {
  const r = await PL.renew(ask, info, game, P, 'Boots', 'Boots', base, { taste }), R = r.real; assert.ok(R && Object.keys(R.v).length > 25); assert.equal(R.dps, true);
  const ch = { ...setLevel(newCharacter('poe2', 'Witch'), 70), real: { Boots: R } }, b = game.byName.get(r.base), c = new Ctx(game, ch, b, 78, P), old = new Ctx(game, { ...ch, real: null }, b, 78, P);
  const lead = Object.entries(R.v).sort((x, y) => y[1][0] - x[1][0])[0][0], e = c.all.filter(x => !x.d && x.m.x.length === 1).sort((x, y) => y.sc - x.sc); assert.ok(e.slice(0, 12).some(x => x.f.endsWith(lead)), `dòng đáng nhất đo được là "${lead}" nhưng không đứng đầu`);
  assert.ok(e.find(x => /Movement Speed/.test(x.m.x[0])).sc > c.goodSc * 0.8, 'tốc độ chạy vẫn phải đáng giá, dù Path of Building không chấm'); // Path of Building không cho điểm tốc độ chạy
  const none = c.all.find(x => x.m.x.length === 1 && /Rarity of Items/.test(x.m.x[0])); assert.ok(!none || none.sc < 3); assert.ok(old.real === null && Math.abs(c.ideal(c.ref).reduce((a, x) => a + c.score(x.m), 0) - 100) < 1);
});

test('thiếu kháng: không dồn nhiều viên vào một loại kháng đã đầy', async () => {
  assert.ok(base.Fire < 75 && base.Cold < 75 && base.Lightning < 75); const p = PL.pick(good, 60, taste, base), r = await ask('all', { list: PL.bundle(p, info.gear) });
  const lack = x => E3.reduce((a, k) => a + Math.max(0, 75 - x[k]), 0); assert.ok(lack(base) > 60 && lack(r) < 15, `còn thiếu tổng ${lack(r)}%`); const over = E3.reduce((a, k) => a + Math.max(0, r[k] - 75), 0); assert.ok(over < 45, `dư tổng ${over}%`);
});
test('kế hoạch không kẹt: bộ hơn điểm nhất làm yếu một bên thì vẫn phải nhận được việc khác', () => {
  const c = (place, cost, dmg, x) => ({ kind: 'rune', place, name: place + cost, cost, dmg, x, s: [0, 0, 0, 0, 0], d: {}, tough: x / 2, sum: 0.35 * dmg + 0.65 * x / 2, use: [['x', 1]] }), R = PL.ladder([c('a', 0.5, 0.03, 0), c('a', 3, 0, 0.3), c('b', 5, 0, 0.1)], 0.35, base, 400), end = R[R.length - 1]; assert.ok(end.tough > 0.04, `kẹt ở ${end.cost}`);
});
test('món thay mới được chấm ở Quality 20', async () => {
  const [a] = await ask('try', { list: [{ slot: 'Body Armour', base: 'Vile Robe', mods: [], ilvl: 80 }] }), raw = 'Rarity: RARE\nTest\nVile Robe\nItem Level: 80\nQuality: 20\nImplicits: 0', bare = raw.replace('Quality: 20\n', ''), [q, n] = await ask('try', { list: [{ slot: 'Body Armour', raw }, { slot: 'Body Armour', raw: bare }] }); assert.ok(!a.error && !q.error, a.error || q.error); assert.ok(q.EnergyShield > n.EnergyShield); assert.ok(Math.abs(a.EnergyShield - q.EnergyShield) < 1, `${a.EnergyShield} khác ${q.EnergyShield}`);
});
test('mã dùng cây passive mùa cũ: chuyển sang cây mới, giữ đúng class dù số thứ tự class đã đổi, và báo số điểm mất', async () => {
  const old = xml.replace(/treeVersion="1_0"/g, 'treeVersion="0_3"').replace(/ (?:classInternalId|ascendancyInternalId)="[^"]*"/g, '').replace(/ classId="\d+"/, ' classId="4"').replace(/ ascendClassId="\d+"/, ' ascendClassId="3"'), r = await ask('load', { xml: old, main: 'Summon Infernal Hound' });
  assert.equal(r.cls, 'Witch'); assert.equal(r.asc, 'Infernalist'); assert.deepEqual([r.moved.from, r.moved.lost], ['0.3', 0]); assert.ok(r.moved.all > 20); same('cây cũ', r.stats, REF.base); const gone = await ask('load', { xml: old.replace(/ nodes="/, ' nodes="64999,'), main: 'Summon Infernal Hound' }); assert.equal(gone.moved.lost, 1);
  const now = await ask('load', { xml, main: 'Summon Infernal Hound' }); assert.equal(now.moved, undefined); same('cây mới', now.stats, REF.base); 
});
test('còn trong campaign: kháng bị trừ đúng theo act, mã đã tự ghi mức trừ thì giữ của mã, nạp lại thì về mặc định', async () => {
  const now = await ask('load', { xml, main: 'Summon Infernal Hound' }), act = await ask('load', { xml, main: 'Summon Infernal Hound', penalty: -20 }); assert.equal(now.penalty, -60); assert.equal(act.penalty, -20); for (const e of ['Fire', 'Cold', 'Lightning']) assert.equal(act.stats[e], now.stats[e] + 40); assert.equal(act.stats.Chaos, now.stats.Chaos);
  assert.ok(act.stats.FireMaximumHitTaken >= now.stats.FireMaximumHitTaken); const own = xml.replace(/<ConfigSet [^>]*>/, m => `${m}<Input name="resistancePenalty" number="-10"/>`); if (own !== xml) assert.equal((await ask('load', { xml: own, penalty: -20 })).penalty, -10); assert.equal((await ask('load', { xml, main: 'Summon Infernal Hound' })).penalty, -60);
});
