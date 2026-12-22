// Luật craft PoE2 1.0. Nguồn: poe2db.tw (Omen, Alloy, Flux), patch notes 1.0.0, gamertagmythras.com, allthings.how, conquestcapped.com, poe2crafting.com.

/* Client PoE2 không chứa tỉ lệ mod (chỉ 0/1). Các số dưới đây là ước tính cộng đồng đo bằng Recombinator,
   tổng pool đã đối chiếu với số công bố (xem test/core.test.mjs). */
const fall = (...v) => T => v[T - 1] ?? 1000;
const FALL_PHYS = fall(25, 50, 100, 200, 400), FALL_CRIT = fall(125, 250, 500), FALL_CAST = fall(250, 500), FALL_LVL = fall(125, 250, 500, 500);
const WEIGHT = [
  [/^LocalPhysicalDamagePercent/, FALL_PHYS], [/^LocalIncreasedPhysicalDamagePercentAndAccuracy/, fall(125, 250, 500)],
  // Ba nhóm dưới được khớp với tổng pool công bố của One Hand Mace (44.655 / 18.355 / 11.455), lệch dưới 1%
  [/^LocalPhysicalDamage$/, () => 500], [/^Local(Fire|Cold|Lightning)Damage$/, fall(50, 100, 200, 400, 800)], [/^IncreasedWeaponElementalDamagePercent/, fall(100, 250, 500)],
  [/CriticalStrike(Chance|Multiplier)/, FALL_CRIT], [/IncreasedCastSpeed/, FALL_CAST], [/SkillGemLevel/, FALL_LVL],
  [/ChaosResistance/, () => 250], [/^StunThreshold$|Accuracy(Rating)?$|^IncreasedAccuracy/, () => 800],
  [/AttributeRequirements|FromEnemyDeath/, () => 750], [/^Reduced(Bleed|Poison|Burn|Shock|Chill|Freeze)Duration/, () => 500],
  [/ElementalDamagePercent|^(Fire|Cold|Lightning)DamagePercentage|IncreasedChaosDamage|DamageGainedAs/, () => 500],
  [/Maximum(Life|Mana)IncreasePercent/, () => 350], [/^AllAttributes$/, (T, b) => b.c === 'Ring' ? 350 : 800], [/^BaseSpirit$/, fall(125, 250, 500)],
];

const GRADES = [['', 0], ['Greater ', 35], ['Perfect ', 50]], MAGIC = [['', 0], ['Greater ', 44], ['Perfect ', 70]];
/** Orb bậc Greater / Perfect không dùng được trên món có item level thấp hơn mức tối thiểu của nó. */
const usable = (L, ctx) => L.filter(([, min]) => min <= ctx.ilvl);
const OMEN = n => `Omen of ${n}`;
const FORGE = c => /Armour|Helmet|Gloves|Boots|Belt|Shield|Targe|Buckler|Focus/.test(c) ? ['Scarlet Hide', 'Incurable Hide', 'Undying Hide']
  : /Amulet|Ring/.test(c) ? ['Vermilion Gold', 'Auric Gold', 'Eternal Gold'] : c === 'Jewel' ? ['Raw Bloodstone'] : ['Crimson Iron', 'Sanguine Iron', 'Sovereign Iron'];
const BONE = c => /Amulet|Ring|Belt/.test(c) ? 'Collarbone' : /Armour|Helmet|Gloves|Boots|Shield|Targe|Buckler|Focus/.test(c) ? 'Rib' : c === 'Jewel' ? 'Cranium' : 'Jawbone';
const has = (st, f) => st.mods.some(m => m[f]);
const anon = (n, flag) => Array.from({ length: n }, (_, i) => ({ id: `#${i}`, s: i % 2 ? 'S' : 'P', g: `#${i}`, sc: 0, l: 1, ...(flag && !i && { [flag]: 1 }) }));

function bones(ctx) {
  const k = BONE(ctx.base.c), out = [];
  if (k === 'Cranium') return [['Preserved Cranium', 0]];
  if (ctx.ilvl <= 64) out.push([`Gnawed ${k}`, 0]);
  return [...out, [`Preserved ${k}`, 0], [`Ancient ${k}`, 40]];
}
const LORDS = [['the Sovereign', 'ulaman_mod', 'Ulaman'], ['the Liege', 'amanamu_mod', 'Amanamu'], ['the Blackblooded', 'kurgal_mod', 'Kurgal']];
const FLUX = [['Blazing Flux', 'Fire', ['Cold', 'Lightning']], ['Chilling Flux', 'Cold', ['Fire', 'Lightning']], ['Crackling Flux', 'Lightning', ['Fire', 'Cold']], ['Void Flux', 'Chaos', ['Fire', 'Cold', 'Lightning']]];
const entryOf = (ctx, m) => ctx.all.find(a => a.m === m) || { m, s: m.t, g: m.g, l: m.l, sc: ctx.score(m), f: m.i, T: 1, nT: 1 };
/** Alloy hợp lớp đồ này (jewel: Liquid Emotion). Dòng yêu cầu level cao hơn món đồ thì không ra. */
const alloysFor = ctx => ctx.alloyMemo ??= (ctx.game.data.alloys || []).flatMap(a => [a.m[ctx.base.c] || a.m[ctx.base.n] || []].flat().map(id => ({ n: a.n, e: entryOf(ctx, ctx.game.mods.get(id)) }))).filter(x => x.e.l <= ctx.ilvl && ctx.wearable(x.e) && x.e.sc >= ctx.goodSc * 0.45);
function essencesFor(ctx, perfect) {
  return (ctx.essMemo ??= {})[perfect] ??= ctx.game.data.essences.filter(e => e.m[ctx.base.c] && (/^(Perfect|Essence of (Hysteria|Delirium|Horror|Insanity|the Abyss|the Breach))/.test(e.n) === perfect))
    .map(e => ({ n: e.n, m: ctx.game.mods.get(e.m[ctx.base.c]) })).filter(e => e.m && (perfect || e.m.l <= ctx.ilvl))
    .map(e => ({ n: e.n, e: entryOf(ctx, e.m) })).filter(x => ctx.wearable(x.e));
}

export const poe2 = {
  id: 'poe2', currency: 'Exalted Orb', league: 'HC Conquerors of Wraeclast',
  weight(e, base) { if (e.d) return 500; for (const [re, f] of WEIGHT) if (re.test(e.g)) return f(e.T, base); return 1000; },
  caps(r, base) {
    if (r === 'N') return { P: 0, S: 0 }; if (r === 'M') return { P: 1, S: 1 };
    const n = base.c === 'Jewel' ? 2 : 3, c = { P: n, S: n };
    for (const x of base.m || []) { const m = /([+-]\d) (Prefix|Suffix) Modifiers? allowed/.exec(x); if (m) c[m[2][0]] += +m[1]; }
    return c;
  },
  onceKey: st => has(st, 'de'),

  /** Giá trị các ô trống của món Rare: Exalted các bậc, và xương Abyss một lần. */
  openVal(ctx, st) {
    const c = n => ctx.lambda * (ctx.price(n) ?? Infinity), side = Math.min(c(OMEN('Sinistral Exaltation')), c(OMEN('Dextral Exaltation'))), dark = Math.min(c(OMEN('Sinistral Necromancy')), c(OMEN('Dextral Necromancy')));
    return ctx.fill(st, { adds: usable(GRADES, ctx).map(([g, min]) => ({ o: { min }, c: c(`${g}Exalted Orb`), side })).filter(a => a.c < Infinity),
      once: has(st, 'de') ? [] : bones(ctx).map(([n, min]) => ({ o: { min, desec: true, pick: 3 }, c: c(n), side: dark })).filter(a => a.c < Infinity) });
  },

  /** Giá trị "đi tiếp lên Rare" của món Magic có n mod: danh sách cách, tốt nhất trước. */
  paths(ctx, n) {
    ctx.pathCache ??= [];
    return ctx.pathCache[n] ??= (() => {
      const out = [], L = ctx.lambda;
      const finish = flag => ctx.openVal({ r: 'R', mods: anon(n + 1, flag) });
      const rare = { r: 'R', mods: anon(n) };
      for (const [g, min] of usable(GRADES, ctx)) { const c = ctx.price(`${g}Regal Orb`); if (c != null) out.push({ v: ctx.dist(rare, { min }).mean - L * c + finish(), g: null, min, c }); }
      for (const x of essencesFor(ctx, false)) { const c = ctx.price(x.n); if (c != null) out.push({ v: x.e.sc - L * c + finish('cr'), g: x.e.g, s: x.e.s, e: x.e, c }); }
      return out.sort((a, b) => b.v - a.v);
    })();
  },
  /** Giá trị "đi tiếp" của món Magic, tính trên đúng các nhóm mod đang có. Thử 4 đường tốt nhất theo ước tính nhanh ở trên. */
  pathVal(ctx, st) {
    if (st.r === 'N') return this.start(ctx).W;
    return ctx.pathMemo(st.mods.map(m => m.g + m.s).sort().join(), () => {
      const rare = { ...st, r: 'R' }, used = new Set(st.mods.map(m => m.g)), L = ctx.lambda; let best = 0, n = 0;
      for (const x of this.paths(ctx, st.mods.length)) {
        if (used.has(x.g) || (x.s && ctx.open(rare, x.s) <= 0)) continue;
        const v = x.e ? x.e.sc + ctx.openVal(ctx.with(rare, x.e, 'cr')) : (ctx.evAdd(rare, { min: x.min }) ?? -1e9) - ctx.sum(rare);
        best = Math.max(best, v - L * x.c); if (++n >= 4) break;
      }
      return best;
    });
  },

  /** Bắt đầu từ base trắng: chọn cặp Transmutation + Augmentation và ngưỡng "giữ hay vứt" tối ưu. */
  start(ctx) {
    return ctx.startMemo ??= (() => {
      const empty = { r: 'M', mods: [] }, L = ctx.lambda, base = ctx.price('Base') ?? 1; let best = { W: -1e9 };
      const path = (...es) => this.pathVal(ctx, { r: 'M', mods: es.map(e => ctx.inst(e)) });
      for (const [g1, m1] of usable(MAGIC, ctx)) {
        const c1 = ctx.price(`${g1}Orb of Transmutation`); if (c1 == null) continue; const d1 = ctx.dist(empty, { min: m1 }); if (!d1.total) continue;
        for (const [g2, m2] of usable(MAGIC, ctx)) {
          const c2 = ctx.price(`${g2}Orb of Augmentation`); if (c2 == null) continue; const d2 = ctx.dist(empty, { min: m2 });
          const rows = d1.list.map(a => ({ p: a.w / d1.total, v1: a.sc + path(a), two: d2.by[a.s === 'P' ? 'S' : 'P'].map(b => [b.w, a.sc + b.sc + path(a, b)]), W: d2.W[a.s === 'P' ? 'S' : 'P'] }));
          const f = W => rows.reduce((s, r) => s + r.p * Math.max(W, r.v1, r.W ? r.two.reduce((x, [w, v]) => x + w * Math.max(v, W), 0) / r.W - L * c2 : -1e9), 0) - L * (base + c1);
          let lo = -100, hi = 200; for (let i = 0; i < 26; i++) { const W = (lo + hi) / 2; if (f(W) > W) lo = W; else hi = W; }
          if (lo > best.W) best = { W: lo, g1, m1, g2, m2, c1, c2, base };
        }
      }
      return best;
    })();
  },

  actions(ctx, st) {
    const A = [], price = n => ctx.price(n), L = ctx.lambda;
    const add = (id, use, vi, en, o) => A.push({ id, use, vi, en, safe: true, ...o });
    const avgRemove = (list, f) => list.length ? list.reduce((a, { m, p }) => { const v = f(ctx.without(st, m), m); return v == null || a == null ? null : a + p * v; }, 0) : null;
    const pRemove = (list, f) => list.reduce((a, { m, p }) => a + p * f(ctx.without(st, m), m), 0);
    const pickOne = (list, rng) => { let r = rng(); for (const x of list) if ((r -= x.p) <= 0) return x.m; return list[list.length - 1].m; };

    if (st.r === 'N') {
      for (const [g, min] of usable(MAGIC, ctx)) {
        const m0 = { r: 'M', mods: [] };
        add(`trans${min}`, [[`${g}Orb of Transmutation`, 1]], 'Lên Magic, ra 1 dòng ngẫu nhiên', 'Becomes Magic with 1 random modifier', { ev: ctx.evAdd(m0, { min }), p: w => ctx.pAdd(m0, { min }, w), run: r => ctx.with(m0, ctx.draw(m0, { min }, r)) });
      }
      return A;
    }
    if (st.r === 'M') {
      const both = ctx.open(st, 'P') + ctx.open(st, 'S');
      if (both > 0) for (const [g, min] of usable(MAGIC, ctx)) add(`aug${min}`, [[`${g}Orb of Augmentation`, 1]], 'Thêm 1 dòng vào chỗ trống', 'Adds 1 modifier to the open slot', { ev: ctx.evAdd(st, { min }), p: w => ctx.pAdd(st, { min }, w), run: r => ctx.with(st, ctx.draw(st, { min }, r)) });
      const rare = { ...st, r: 'R' };
      for (const [g, min] of usable(GRADES, ctx)) add(`regal${min}`, [[`${g}Regal Orb`, 1]], 'Lên Rare, giữ dòng cũ, thêm 1 dòng', 'Becomes Rare, keeps mods, adds 1', { ev: ctx.evAdd(rare, { min }), p: w => ctx.pAdd(rare, { min }, w), run: r => ctx.with(rare, ctx.draw(rare, { min }, r)) });
      for (const x of essencesFor(ctx, false)) {
        if (st.mods.some(m => m.g === x.e.g) || ctx.open(rare, x.e.s) <= 0) continue;
        const next = ctx.with(rare, x.e, 'cr');
        add(`ess:${x.n}`, [[x.n, 1]], 'Lên Rare, giữ dòng cũ, chắc chắn thêm dòng này', 'Becomes Rare, keeps mods, guarantees this modifier', { ev: ctx.value(next), p: w => w(x.e) ? 1 : 0, run: () => next, gives: x.e.m, sure: true });
      }
      return A;
    }

    // ----- Rare -----
    const oP = ctx.open(st, 'P') > 0, oS = ctx.open(st, 'S') > 0, both = oP && oS, room = ctx.open(st, 'P') + ctx.open(st, 'S');
    const omens = (sin, dex) => [[null, 'PS'], ...(both ? [[OMEN(sin), 'P'], [OMEN(dex), 'S']] : [])];
    if (room > 0) for (const [g, min] of usable(GRADES, ctx)) {
      for (const [om, sides] of omens('Sinistral Exaltation', 'Dextral Exaltation')) {
        const o = { min, sides };
        add(`ex${min}${sides}`, [...(om ? [[om, 1]] : []), [`${g}Exalted Orb`, 1]], om ? `Thêm 1 ${sides === 'P' ? 'prefix' : 'suffix'} ngẫu nhiên` : 'Thêm 1 dòng ngẫu nhiên', om ? `Adds 1 random ${sides === 'P' ? 'prefix' : 'suffix'}` : 'Adds 1 random modifier', { ev: ctx.evAdd(st, o), p: w => ctx.pAdd(st, o, w), run: r => ctx.with(st, ctx.draw(st, o, r)) });
      }
      if (room > 1) {
        const o = { min };
        add(`ex2${min}`, [[OMEN('Greater Exaltation'), 1], [`${g}Exalted Orb`, 1]], 'Thêm 2 dòng ngẫu nhiên', 'Adds 2 random modifiers', { ev: ctx.evAdd2(st, o), p: w => 1 - (1 - ctx.pAdd(st, o, w)) ** 2, run: r => { const a = ctx.with(st, ctx.draw(st, o, r)), e = ctx.draw(a, o, r); return e ? ctx.with(a, e) : a; } });
      }
    }
    if (!has(st, 'de')) {
      // Omen đi kèm xương: chọn bên, xin đúng vị chúa (chỉ vũ khí và trang sức), đổi cả ba lựa chọn một lần
      const jewelOrWeapon = !!ctx.base.p || ['Wand', 'Staff', 'Sceptre', 'Ring', 'Amulet', 'Belt'].includes(ctx.base.c), echo = OMEN('Abyssal Echoes');
      const kits = omens('Sinistral Necromancy', 'Dextral Necromancy').flatMap(([om, sides]) => [{ use: om ? [[om, 1]] : [], sides }, { use: [...(om ? [[om, 1]] : []), [echo, 1]], sides, echo: true }]);
      if (jewelOrWeapon) for (const [n, lord, who] of LORDS) kits.push({ use: [[OMEN(n), 1]], sides: 'PS', lord, who });
      for (const [n, min] of bones(ctx)) for (const k of kits) {
        if (k.use.some(([u]) => price(u) == null)) continue;
        const o = { min, sides: k.sides, desec: true, pick: 3, flag: 'de', lord: k.lord, echo: k.echo }, use = [...k.use, [n, 1]], sideVi = k.sides === 'PS' ? '' : k.sides === 'P' ? ' (prefix)' : ' (suffix)';
        const tailVi = `ra Well of Souls chọn 1 trong 3${k.who ? `, chắc chắn có 1 dòng của ${k.who}` : ''}${k.echo ? ', không ưng được đổi cả 3 một lần' : ''}`, tailEn = `pick 1 of 3 at the Well of Souls${k.who ? `, one is guaranteed from ${k.who}` : ''}${k.echo ? ', all three can be rerolled once' : ''}`;
        const id = `bone:${n}${k.sides}${k.lord || ''}${k.echo ? '!' : ''}`;
        if (room > 0) add(id, use, `Thêm 1 dòng ẩn${sideVi}; ${tailVi}`, `Adds a hidden modifier${sideVi}; ${tailEn}`, { ev: ctx.evAdd(st, o), p: w => ctx.pAdd(st, o, w), run: r => ctx.with(st, ctx.draw(st, o, r), 'de') });
        else {
          const rm = ctx.removable(st); if (!rm.length) continue;
          add(id, use, `Đồ đầy: xoá ngẫu nhiên 1 dòng, thêm 1 dòng ẩn; ${tailVi}`, `Item full: removes a random mod, adds a hidden one; ${tailEn}`, { safe: false, rm, ev: avgRemove(rm, s => ctx.evAdd(s, o)), p: w => pRemove(rm, s => ctx.pAdd(s, o, w)), run: r => { const s = ctx.without(st, pickOne(rm, r)); return ctx.with(s, ctx.draw(s, o, r), 'de'); } });
        }
      }
    }
    for (const [g, min] of usable(GRADES, ctx)) for (const [om, from, lowest, vi, en] of [[null, 'PS', false, 'Xoá ngẫu nhiên 1 dòng rồi thêm 1 dòng', 'Removes a random mod, adds a random one'],
      ['Whittling', 'PS', true, 'Xoá dòng có level thấp nhất rồi thêm 1 dòng', 'Removes the lowest level mod, adds a random one'],
      ['Sinistral Erasure', 'P', false, 'Chỉ xoá prefix rồi thêm 1 dòng', 'Removes only a prefix, adds a random mod'], ['Dextral Erasure', 'S', false, 'Chỉ xoá suffix rồi thêm 1 dòng', 'Removes only a suffix, adds a random mod']]) {
      const rm = ctx.removable(st, { from, lowest }); if (!rm.length) continue; const o = { min };
      add(`chaos${min}${om || ''}`, [...(om ? [[OMEN(om), 1]] : []), [`${g}Chaos Orb`, 1]], vi, en, { safe: false, rm, ev: avgRemove(rm, s => ctx.evAdd(s, o)), p: w => pRemove(rm, s => ctx.pAdd(s, o, w)), run: r => { const s = ctx.without(st, pickOne(rm, r)); return ctx.with(s, ctx.draw(s, o, r)); } });
    }
    for (const [om, f, vi, en] of [[null, {}, 'Xoá ngẫu nhiên 1 dòng', 'Removes a random mod'], ['Sinistral Annulment', { from: 'P' }, 'Xoá 1 prefix', 'Removes a prefix'], ['Dextral Annulment', { from: 'S' }, 'Xoá 1 suffix', 'Removes a suffix'], ['Light', { only: 'de' }, 'Xoá đúng dòng Desecrated', 'Removes the Desecrated mod']]) {
      const rm = ctx.removable(st, f); if (!rm.length) continue;
      add(`annul${om || ''}`, [...(om ? [[OMEN(om), 1]] : []), ['Orb of Annulment', 1]], vi, en, { safe: false, rm, ev: avgRemove(rm, s => ctx.value(s)), run: r => ctx.without(st, pickOne(rm, r)) });
    }
    if (!has(st, 'cr')) for (const x of [...essencesFor(ctx, true), ...alloysFor(ctx)]) for (const [om, from] of [[null, 'PS'], ['Sinistral Crystallisation', 'P'], ['Dextral Crystallisation', 'S']]) {
      // [giả định] bên của dòng chắc chắn đã đầy thì chỉ xoá được dòng cùng bên
      const full = ctx.open(st, x.e.s) <= 0; if (full && from !== 'PS' && from !== x.e.s) continue;
      const rm = ctx.removable(st, { from: full ? x.e.s : from }).filter(({ m }) => !st.mods.some(q => q !== m && q.g === x.e.g)); if (!rm.length) continue;
      const tot = rm.reduce((a, q) => a + q.p, 0), rl = rm.map(q => ({ ...q, p: q.p / tot }));
      add(`pess:${x.n}${x.e.s}${from}`, [...(om ? [[OMEN(om), 1]] : []), [x.n, 1]], `Xoá 1 ${from === 'PS' ? 'dòng' : from === 'P' ? 'prefix' : 'suffix'}, chắc chắn thêm dòng này`, `Removes a ${from === 'PS' ? 'mod' : from === 'P' ? 'prefix' : 'suffix'}, guarantees this modifier`, { safe: false, rm: rl, ev: avgRemove(rl, s => ctx.value(ctx.with(s, x.e, 'cr'))), p: w => w(x.e) ? 1 : 0, run: r => ctx.with(ctx.without(st, pickOne(rl, r)), x.e, 'cr'), gives: x.e.m, sure: true });
    }
    // Flux: đổi một dòng kháng sang nguyên tố khác, cùng bậc. [giả định] không dùng được khi món đã có sẵn loại kháng đích.
    for (const [n, to, from] of FLUX) {
      if (price(n) == null || st.mods.some(m => m.g === `${to}Resistance`)) continue;
      const L = st.mods.filter(m => !m.fr && from.some(f => m.g === `${f}Resistance`)); if (!L.length) continue;
      const next = L.map(m => ctx.swapRes(st, m, to)); if (next.some(x => !x) || next.every((x, i) => x.mods[x.mods.length - 1].sc < L[i].sc + 1)) continue; const add1 = next[0].mods[next[0].mods.length - 1];
      add(`flux:${to}`, [[n, 1]], L.length > 1 ? `Đổi ngẫu nhiên 1 trong ${L.length} dòng kháng sang nguyên tố này, cùng bậc` : 'Đổi dòng kháng này sang nguyên tố khác, cùng bậc', L.length > 1 ? 'Converts one random resistance modifier to this element, same tier' : 'Converts this resistance modifier to another element, same tier',
        { safe: true, rm: L.map(m => ({ m, p: 1 / L.length })), ev: next.reduce((a, x) => a + ctx.value(x), 0) / next.length, p: w => w({ ...ctx.all.find(e => e.m === add1.m) }) ? 1 : 0, run: r => next[Math.floor(r() * next.length)], gives: add1.m, sure: true });
    }
    // Forgemark (league Conquerors): đổi các dòng xấu tự chọn, kết quả bị khoá.
    if (!st.mods.some(m => m.fr)) FORGE(ctx.base.c).forEach((n, i) => {
      if (i === 0 && ctx.ilvl > 64 && ctx.base.c !== 'Jewel') return;
      const min = GRADES[i][1]; if (min > ctx.ilvl) return; const keep = st.mods.filter(m => !m.de); let bad = [], cur = keep;
      for (let k = 0; k < 2; k++) { bad = keep.filter(m => { const s = { r: 'R', mods: st.mods.filter(q => cur.includes(q) ? !bad.includes(q) && q !== m : q.de) }; const d = ctx.dist(s, { min, sides: m.s }); return m.sc < d.mean; }); cur = keep; }
      if (!bad.length) return;
      const left = { ...st, mods: st.mods.filter(m => !bad.includes(m)) };
      const nth = { P: 0, S: 0 }, ev = ctx.sum(left) + bad.reduce((a, m) => a + ctx.later(ctx.dist(left, { min, sides: m.s }), m.s, nth[m.s]++), 0) + ctx.openVal(st);
      add(`forge${i}`, [[n, bad.length]], `Đánh dấu ${bad.length} dòng xấu rồi rèn lại ở Reforging Bench: mỗi dòng thành 1 dòng mới cùng bên, khoá vĩnh viễn. Mỗi món chỉ rèn 1 lần`, `Mark ${bad.length} bad mod(s) and reforge: each becomes a new mod on the same side, permanently fractured. Once per item`, { bad, ev, p: w => 1 - bad.reduce((a, m) => a * (1 - ctx.pAdd(left, { min, sides: m.s }, w)), 1), run: r => bad.reduce((s, m) => { const e = ctx.draw(s, { min, sides: m.s }, r); return e ? ctx.with(s, e, 'fr') : s; }, left) });
    });
    return A;
  },

  /** Giá trị của "thêm Augmentation rồi quyết định giữ hay bỏ". */
  afterAug(ctx, st) {
    const s = this.start(ctx), d = ctx.dist(st, { min: s.m2 });
    return d.total ? d.list.reduce((a, e) => a + e.w * Math.max(s.W, ctx.value(ctx.with(st, e))), 0) / d.total - ctx.lambda * s.c2 : -1e9;
  },

  /** Một lần thử làm món mới từ base trắng (dùng cho mô phỏng). */
  newItem(ctx, rng) {
    const s = this.start(ctx), L = ctx.lambda; let cost = 0, tries = 0;
    for (; tries < 20000;) {
      tries++; cost += s.base + s.c1;
      let st = { r: 'M', mods: [] }; st = ctx.with(st, ctx.draw(st, { min: s.m1 }, rng));
      const v1 = ctx.value(st), go = this.afterAug(ctx, st);
      if (Math.max(v1, go) <= s.W) continue;
      if (go > v1) { cost += s.c2; st = ctx.with(st, ctx.draw(st, { min: s.m2 }, rng)); }
      if (ctx.value(st) >= s.W) return { st, cost, tries };
    }
    return null;
  },
};
