// Kiểm cả build: đọc sự thật do engine/audit.lua lấy từ Path of Building, chỉ ra chỗ sai và chỗ phí. Không có giao diện, chạy được cả trong worker lẫn test.
// Mỗi điều tìm được: lv là 'bad' (sai, sửa ngay), 'warn' (nên sửa) hoặc 'note' (nên biết); vi, en là câu nói; go là tab của Path of Building để sửa.

/** Hỏi dần từ nhanh tới chậm; mỗi bước trả lại bản đang có để màn hình hiện ngay. call(tên hàm, tham số) trả về chuỗi JSON. */
export async function* gather(call) {
  const ask = async (f, a = '') => JSON.parse(await call(f, a)), F = { ...await ask('AUDIT'), skill: {}, drop: {} }; yield F;
  for (const g of F.groups) if (!g.aura) { F.skill[g.i] = await ask('AUDIT_SKILL', String(g.i)); yield F; }
  const main = F.groups.find(g => g.i === F.main), base = main && !main.aura ? (await ask('AUDIT_IF', 'base')).dps : 0;
  if (base > 0) { F.base = base; const tests = [...F.assume.slice(0, 16).map(a => `cfg ${a.v}`), ...main.sup.filter(s => !s.idle && !s.over).map(s => `gem ${main.i} ${s.j}`)]; for (const t of tests) { const r = await ask('AUDIT_IF', t); if (r.dps != null) F.drop[t] = r.dps / base; yield F; } }
  F.done = true; yield F;
}

const n0 = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ','), n1 = v => v < 10 ? (Math.round(v * 10) / 10).toString() : n0(v), pc = v => `${Math.round(v * 100)}%`;
const RES = [['Fire', 'Lửa'], ['Cold', 'Băng'], ['Lightning', 'Sét']], ATT = [['Str', 'Strength'], ['Dex', 'Dexterity'], ['Int', 'Intelligence']];
const SLOT = [['Weapon 1', 'vũ khí', 'weapon'], ['Helmet', 'mũ', 'helmet'], ['Body Armour', 'áo giáp', 'body armour'], ['Gloves', 'găng', 'gloves'], ['Boots', 'giày', 'boots'], ['Amulet', 'dây chuyền', 'amulet'], ['Ring 1', 'nhẫn 1', 'ring 1'], ['Ring 2', 'nhẫn 2', 'ring 2'], ['Belt', 'thắt lưng', 'belt']];
const VI = Object.fromEntries(SLOT.map(([k, vi]) => [k, vi])), list = (L, and) => L.length < 2 ? L[0] || '' : `${L.slice(0, -1).join(', ')} ${and} ${L.at(-1)}`;

/* Cảnh báo của chính Path of Building: chuyển sang câu của app. Câu nào app đã tự kiểm thì bỏ, câu lạ giữ nguyên văn. */
const OURS = /passive|ascendancy|weapon set|do not have enough|do not meet|unreserved (?:Spirit|Mana|Life) is/i, POB = [
  [/^You have eligible items missing an anoint: (.+)/, 'ITEMS', a => [`Chưa anoint: ${a}.`, `Not anointed yet: ${a}.`], 'warn'], [/^You are exceeding jewel limit with the jewel (.+)/, 'TREE', a => [`Đeo quá số lượng cho phép của jewel ${a}.`, `More copies of the jewel ${a} than the game allows.`]],
  [/^You are exceeding augment limit with: (.+)/, 'ITEMS', a => [`Gắn quá số lượng cho phép của ${a}.`, `More copies of ${a} than the game allows.`]], [/^You have more than one Aspect/, 'SKILLS', () => ['Đang bật hơn một skill Aspect, game chỉ cho một.', 'More than one Aspect skill is on; the game allows one.']],
  [/^You have too many gems in your (.+?) (?:slot|socket group)/, 'SKILLS', a => [`Bộ ${a} có nhiều gem hơn số lỗ cho phép.`, `The ${a} setup has more gems than sockets.`]], [/^You have too many (.+?) lineage support gems allocated\. Max allowed is (\d+)/, 'SKILLS', (a, n) => [`Dùng quá nhiều Lineage Support ${a}, game chỉ cho ${n}.`, `Too many ${a} Lineage Supports; the game allows ${n}.`]],
  [/^You have too many gem groups allocated\. Max allowed is (\d+)\. You have (\d+)/, 'SKILLS', (n, k) => [`Có ${k} bộ gem, game chỉ cho ${n}.`, `${k} gem setups; the game allows ${n}.`], 'note'], [/^Enabled charms exceed available charm slots \((\d+) enabled, (\d+)/, 'ITEMS', (k, n) => [`Bật ${k} charm nhưng thắt lưng chỉ cho ${n}.`, `${k} charms are on but the belt only gives ${n} slots.`]],
  [/^(.+?) (?:DPS|dps) exceeds in game limit/, 'CALCS', a => [`Damage ${a} đã chạm trần của game, tăng nữa không có tác dụng.`, `${a} damage is at the game's cap; more has no effect.`], 'note'], [/^You cannot pay Life costs of skills while/, 'SKILLS', () => ['Có Eternal Life và còn Energy Shield thì không dùng được skill tốn Life.', 'With Eternal Life and Energy Shield left, skills that cost Life cannot be used.']],
];
/** @param F kết quả của gather @param game 'poe1' | 'poe2' @param clash các món có hai dòng không thể đi cùng nhau: [{ slot, a, b }] */
export function judge(F, game, clash = []) {
  const out = [], s = F.stats, add = (lv, id, vi, en, go, how) => out.push({ lv, id, vi, en, go, ...(how ? { how } : {}) }), end = F.level >= 65, G = Object.fromEntries(F.gear.map(g => [g.slot, g]));

  // Chỉ số để mặc đồ và dùng gem
  if (s.ReqOmni > 0) { if (s.Omni < s.ReqOmni) add('bad', 'omni', `Thiếu ${n0(s.ReqOmni - s.Omni)} Omniscience: món đồ hoặc gem cần nó không hoạt động.`, `${n0(s.ReqOmni - s.Omni)} Omniscience short: an item or gem that needs it is not working.`, 'ITEMS'); }
  else for (const [k, name] of ATT) { const lack = Math.ceil((s[`Req${k}`] || 0) - (s[k] || 0)); if (lack > 0) add('bad', `att${k}`, `Thiếu ${lack} ${name}: có ${n0(s[k] || 0)}, cần ${n0(s[`Req${k}`])}. Trong game món đồ hoặc gem đó sẽ không hoạt động.`, `${lack} ${name} short: you have ${n0(s[k] || 0)} and need ${n0(s[`Req${k}`])}. In game that item or gem will not work.`, 'ITEMS'); }

  // Kháng
  if (end) { for (const [k, vi] of RES) { const v = s[`${k}Resist`], m = s[`${k}ResistMax`] ?? 75; if (v != null && v < m) add('bad', `res${k}`, `Kháng ${vi} ${n0(v)}%, còn thiếu ${n0(m - v)}% mới đầy.`, `${k} Resistance ${n0(v)}%, ${n0(m - v)}% below the cap.`, 'ITEMS'); } if (s.ChaosResist < 0) add('warn', 'resChaos', `Kháng Chaos ${n0(s.ChaosResist)}%: đòn Chaos đau hơn bình thường.`, `Chaos Resistance ${n0(s.ChaosResist)}%: chaos hits hurt more than normal.`, 'ITEMS'); }

  // Mana, Life và Spirit
  const pool = s.ManaUnreserved, main = F.groups.find(g => g.i === F.main), cost = main && F.skill[main.i];
  const dear = F.groups.filter(g => F.skill[g.i]?.ManaCost > pool); if (dear.length) add('bad', 'manaPool', `Không đủ Mana để dùng ${list(dear.map(g => g.name), 'và')}: chỉ có ${n0(pool)}, một lần dùng tốn ${dear.map(g => n0(F.skill[g.i].ManaCost)).join(', ')}.`, `Not enough Mana to use ${list(dear.map(g => g.name), 'and')}: you have ${n0(pool)}, one use costs ${dear.map(g => n0(F.skill[g.i].ManaCost)).join(', ')}.`, 'SKILLS');
  else if (cost?.ManaPerSecondCost > 0) {
    const out1 = cost.ManaPerSecondCost, regen = (cost.ManaRegenRecovery || 0) + (cost.ManaOnHitRate || 0), leech = cost.ManaLeechGainRate || 0, last = back => out1 > back ? pool / (out1 - back) : Infinity, dry = last(regen), wet = last(regen + leech);
    if (wet < 8 || dry < 8) { const sup = [...main.sup].filter(x => x.mult > 0).sort((a, b) => b.mult - a.mult).slice(0, 3).map(x => `${x.name} +${n0(x.mult)}%`);
      add('warn', 'manaFlow', wet < 8 ? `Đánh ${main.name} liên tục thì ${n0(pool)} Mana cạn sau ${n1(wet)} giây.` : `${main.name} sống nhờ Mana leech: ngừng leech thì ${n0(pool)} Mana cạn sau ${n1(dry)} giây.`, wet < 8 ? `Using ${main.name} non-stop empties ${n0(pool)} Mana in ${n1(wet)} seconds.` : `${main.name} runs on Mana leech: without leech, ${n0(pool)} Mana is gone in ${n1(dry)} seconds.`, 'SKILLS',
        [`Mỗi giây tốn ${n0(out1)}, hồi ${n0(regen)}${leech ? `, leech thêm ${n0(leech)} khi đánh trúng` : ''}.${sup.length ? ` Support làm tốn thêm nhiều nhất: ${sup.join(', ')}.` : ''}`, `Costs ${n0(out1)} per second, recovers ${n0(regen)}${leech ? `, plus ${n0(leech)} from leech while hitting` : ''}.${sup.length ? ` Supports that raise the cost most: ${sup.join(', ')}.` : ''}`]); }
  }
  const self = cost ? (cost.LifePerSecondCost || 0) - (cost.LifeRegenRecovery || 0) - (cost.LifeLeechGainRate || 0) : 0; if (s.Life > 0 && self > s.Life * 0.03) add('warn', 'lifeCost', `${main.name} tự trừ ${n0(cost.LifePerSecondCost)} Life mỗi giây, hồi lại không kịp: mất ròng ${n0(self)} mỗi giây.`, `${main.name} spends ${n0(cost.LifePerSecondCost)} Life per second and recovery cannot keep up: a net loss of ${n0(self)} per second.`, 'SKILLS');
  if (game === 'poe2') { const v = s.SpiritUnreserved; if (v < 0) add('bad', 'spirit', `Dùng quá ${n0(-v)} Spirit: trong game sẽ có gem không bật được.`, `${n0(-v)} Spirit over the limit: in game one of these gems cannot be turned on.`, 'SKILLS', ['Gem nào trong game đang tắt thì cũng tắt ở tab Skills để số đúng.', 'Turn off in the Skills tab whatever is off in game, so the numbers are right.']); else if (v >= 30 && F.level >= 30) add('note', 'spirit', `Còn ${n0(v)} Spirit chưa dùng, đủ cho thêm một gem bật thường trực.`, `${n0(v)} Spirit is unused, enough for one more persistent gem.`, 'SKILLS'); }
  if (pool < 0) add('bad', 'manaRes', `Giữ quá ${n0(-pool)} Mana: trong game sẽ có aura không bật được.`, `${n0(-pool)} Mana over-reserved: in game one of your auras cannot be turned on.`, 'SKILLS');

  // Support
  for (const g of F.groups) { const idle = g.sup.filter(x => x.idle).map(x => x.name), over = g.sup.filter(x => x.over).map(x => x.name); if (idle.length) add('warn', `idle${g.i}`, `Path of Building không thấy ${list(idle, 'và')} có tác dụng gì với ${g.name}. Trong game không gắn được thì đổi support khác.`, `Path of Building sees no effect from ${list(idle, 'and')} on ${g.name}. If the game does not let you socket it, pick another support.`, 'SKILLS'); if (over.length) add('warn', `over${g.i}`, `${list(over, 'và')} trong bộ ${g.name} bị một bản khác đè lên, không có tác dụng.`, `${list(over, 'and')} in the ${g.name} setup is overridden by another copy and does nothing.`, 'SKILLS'); }
  if (main) for (const x of main.sup) { const r = F.drop[`gem ${main.i} ${x.j}`]; if (r == null) continue; if (r > 1.005) add('warn', `hurt${x.j}`, `Tính theo Path of Building, tháo ${x.name} ra thì damage một mục tiêu của ${main.name} là ${pc(r)}. Chỉ giữ nếu cần tác dụng khác của nó.`, `By Path of Building's numbers, removing ${x.name} puts the single target damage of ${main.name} at ${pc(r)}. Keep it only for its other effect.`, 'SKILLS'); else if (r > 0.99) add('note', `weak${x.j}`, `${x.name} hầu như không thêm damage cho ${main.name}. Chỉ giữ nếu cần tác dụng khác của nó.`, `${x.name} adds almost no damage to ${main.name}. Keep it only for its other effect.`, 'SKILLS'); }

  // Điểm passive
  const P = F.points, /* nhân vật thật trên ladder có khi hơn đúng một điểm so với cách đếm này, nên hơn từ hai mới coi là sai */ free = P.max - P.used; if (P.sure && free < -1) add('bad', 'points', `Cây dùng ${P.used} điểm, level ${F.level} chỉ có ${P.max}.`, `The tree uses ${P.used} points but level ${F.level} only gives ${P.max}.`, 'TREE'); else if (P.sure && free > 0 && free < 40) add('warn', 'points', `Còn ${free} điểm passive chưa cộng.`, `${free} passive point${free > 1 ? 's' : ''} not spent.`, 'TREE');
  if (P.sets) { const top = Math.max(...P.sets), use = P.sets.map((v, i) => F.groups.some(g => i === 0 ? !g.off1 : i === 1 ? !g.off2 : true)); P.sets.forEach((v, i) => { if (v > P.setMax) add('bad', `set${i}`, `Weapon set ${i + 1} dùng ${v} điểm, chỉ được ${P.setMax}.`, `Weapon set ${i + 1} uses ${v} points; the limit is ${P.setMax}.`, 'TREE'); else if (v < top && i < 2) add('warn', `set${i}`, `Weapon set ${i + 1} còn ${top - v} điểm cộng thêm được mà không tốn gì.`, `Weapon set ${i + 1} has ${top - v} more points to spend for free.`, 'TREE'); else if (v > 0 && !use[i]) add('warn', `setIdle${i}`, `Đã cộng ${v} điểm cho weapon set ${i + 1} nhưng không skill nào dùng set đó.`, `${v} points are in weapon set ${i + 1} but no skill uses that set.`, 'TREE'); }); }
  if (P.ascMax && P.asc < P.ascMax) add('warn', 'asc', `Mới cộng ${P.asc} trên ${P.ascMax} điểm Ascendancy.`, `${P.asc} of ${P.ascMax} Ascendancy points are used.`, 'TREE'); else if (P.asc > 8) add('bad', 'asc', `Dùng ${P.asc} điểm Ascendancy, game chỉ cho 8.`, `${P.asc} Ascendancy points are used; the game allows 8.`, 'TREE');

  // Đồ
  const none = SLOT.filter(([k]) => G[k] && !G[k].on); if (none.length) add('bad', 'empty', `Chưa có ${list(none.map(x => x[1]), 'và')}.`, `Nothing equipped: ${list(none.map(x => x[2]), 'and')}.`, 'ITEMS'); if (G['Weapon 1']?.one && G['Weapon 2'] && !G['Weapon 2'].on) add('warn', 'offhand', 'Đang cầm vũ khí một tay, tay kia trống.', 'You hold a one-handed weapon and the other hand is empty.', 'ITEMS');
  const flasks = game === 'poe2' ? 2 : 5, F0 = Array.from({ length: flasks }, (_, i) => G[`Flask ${i + 1}`]).filter(x => x && !x.on).length; if (F0) add(game === 'poe2' ? 'note' : 'warn', 'flask', `${F0} ô flask trống.`, `${F0} empty flask slot${F0 > 1 ? 's' : ''}.`, 'ITEMS');
  if (s.CharmLimit > 0) { const c = s.CharmLimit - F.gear.filter(g => g.slot.startsWith('Charm') && g.on).length; if (c > 0) add('note', 'charm', `Còn ${c} ô charm trống.`, `${c} empty charm slot${c > 1 ? 's' : ''}.`, 'ITEMS'); }
  const holes = F.gear.filter(g => g.empty > 0 && !g.corrupt && !/Swap/.test(g.slot)); if (holes.length) add('warn', 'runes', `Ô rune còn trống: ${holes.map(g => `${VI[g.slot] || g.slot} ${g.empty}`).join(', ')}.`, `Empty rune sockets: ${holes.map(g => `${g.slot} ${g.empty}`).join(', ')}.`, 'ITEMS');
  if (F.bare) add('warn', 'jewel', `${F.bare} ô jewel trên cây chưa có jewel.`, `${F.bare} jewel socket${F.bare > 1 ? 's' : ''} on the tree ${F.bare > 1 ? 'are' : 'is'} empty.`, 'TREE');
  for (const c of clash) add('bad', `clash${c.slot}`, `${VI[c.slot] ? VI[c.slot][0].toUpperCase() + VI[c.slot].slice(1) : c.slot}: "${c.a}" và "${c.b}" không bao giờ ra cùng một món.`, `${c.slot}: "${c.a}" and "${c.b}" can never be on the same item.`, 'ITEMS');

  // Con số damage dựa trên điều gì
  if (main && cost?.HitChance > 0 && cost.HitChance < 90) add('warn', 'hit', `${main.name} đánh trượt ${n0(100 - cost.HitChance)}% số đòn.`, `${main.name} misses ${n0(100 - cost.HitChance)}% of its hits.`, 'CALCS');
  if (F.assume.length) { const L = F.assume.map(a => ({ ...a, r: F.drop[`cfg ${a.v}`] })), big = L.filter(a => a.r < 0.97).sort((a, b) => a.r - b.r), nm = a => a.n.replace(/\?$/, '') + (a.x != null ? ` (${n0(a.x)})` : '');
    if (big.length) add(big[0].r < 0.8 ? 'warn' : 'note', 'assume', `Con số damage chỉ đúng khi: ${big.slice(0, 5).map(a => `${nm(a)}, thiếu thì còn ${pc(a.r)}`).join('; ')}.`, `The damage number is only true while: ${big.slice(0, 5).map(a => `${nm(a)}, otherwise ${pc(a.r)}`).join('; ')}.`, 'CONFIG'); }
  if (!F.boss || F.boss === 'None') add('note', 'boss', 'Damage đang đo với quái thường. Muốn biết đánh boss ra sao thì chọn boss ở tab Configuration.', 'Damage is measured against a normal enemy. Pick a boss in Configuration to see boss damage.', 'CONFIG');
  for (const w of F.warn) if (!OURS.test(w)) { const q = POB.find(x => x[0].test(w)), t = q ? q[2](...q[0].exec(w).slice(1)) : [w, w]; add(q ? q[3] || 'bad' : 'warn', `pob${out.length}`, ...t, q ? q[1] : 'CALCS'); }
  const RANK = { bad: 0, warn: 1, note: 2 }; return out.map((x, i) => [x, i]).sort((a, b) => RANK[a[0].lv] - RANK[b[0].lv] || a[1] - b[1]).map(x => x[0]);
}
export const tally = L => ({ bad: L.filter(x => x.lv === 'bad').length, warn: L.filter(x => x.lv === 'warn').length, note: L.filter(x => x.lv === 'note').length });
