// Đọc văn bản món đồ do game copy (Ctrl+C hoặc Ctrl+Alt+C) và khớp với dữ liệu mod.
import { ranges, strip, template } from './keys.js';

const FLAG = /\s*\((rune|enchant|implicit|fractured|crafted|desecrated|augmented|scourge|corrupted|unscalable value)\)\s*$/i;
const DEAD = { Corrupted: 'corrupted', Mirrored: 'mirrored', Sanctified: 'sanctified', Split: 'split' };
const INFLUENCE = { Shaper: 'shaper', Elder: 'elder', Crusader: 'crusader', Hunter: 'basilisk', Redeemer: 'eyrie', Warlord: 'adjudicator' };
export const looksLikeItem = t => /^Item Class: .+/m.test(t) && /^Rarity: .+/m.test(t);

export function parseItem(text, games, preferred) {
  if (!looksLikeItem(text)) return null;
  const secs = text.replace(/\r/g, '').trim().split(/\n-{4,}\n?/).map(s => s.split('\n').map(l => l.trim()).filter(Boolean)).filter(s => s.length);
  const head = secs[0], rarity = head.find(l => l.startsWith('Rarity:')).slice(8).trim();
  const names = head.slice(head.findIndex(l => l.startsWith('Rarity:')) + 1).map(n => n.replace(/^Superior /, ''));
  const it = { cls: head[0].slice(12), rarity, name: names[0] || '', mods: [], implicits: [], flags: [], influences: [], advanced: /^\{ .*Modifier/m.test(text) };

  const order = /^Requires:/m.test(text) ? ['poe2', 'poe1'] : /^Requirements:/m.test(text) ? ['poe1', 'poe2'] : [preferred, preferred === 'poe1' ? 'poe2' : 'poe1'];
  for (const g of order) if (games[g] && (it.base = findBase(games[g], names, rarity))) { it.game = g; break; }
  if (!it.base) return { ...it, error: 'base' };

  const q = /^Quality(?: \([^)]*\))?: \+?(\d+)%/m.exec(text), k = /^Sockets: (.+)$/m.exec(text);
  const rq = /^Requires:.*?Level (\d+)/m.exec(text) || /^Requirements:\nLevel: (\d+)/m.exec(text.replace(/\r/g, '')); it.req = rq ? +rq[1] : null; // yêu cầu level ghi trên món: đúng cả khi có dòng được nâng bậc
  it.quality = q ? +q[1] : 0; it.sockets = k ? (k[1].match(/S/g) || []).length : 0; it.runes = (text.match(/\(rune\)\s*$/gm) || []).length;
  // Chỉ số phòng thủ ghi trên món (đã gồm dòng cộng, Quality và rune) và các dòng rune, enchant: dùng để biết món này cộng gì cho nhân vật
  const own = n => +(new RegExp(`^${n}: ([\\d,.]+)`, 'm').exec(text)?.[1] || '0').replace(/[,.]/g, ''); it.def = { armour: own('Armour'), evasion: own('Evasion(?: Rating)?'), es: own('Energy Shield') }; it.bonus = [];
  for (const s of secs.slice(1)) {
    const lv = /^Item Level: (\d+)/.exec(s[0]); if (lv) { it.ilvl = +lv[1]; continue; }
    if (s.length === 1 && DEAD[s[0]]) { it.flags.push(DEAD[s[0]]); continue; }
    if (/^(Unidentified)/.test(s[0])) { it.flags.push('unidentified'); continue; }
    const inf = s.map(l => INFLUENCE[/^(\w+) Item$/.exec(l)?.[1]]).filter(Boolean); it.influences.push(...inf);
    if (s.every(l => /^\w+( \w+)? Item$/.test(l))) continue; // "Shaper Item", "Fractured Item"...
    if (/^(Requires|Requirements|Sockets|Quality|Armour|Evasion|Energy Shield|Ward|Physical Damage|Elemental Damage|(Fire|Cold|Lightning|Chaos) Damage|Critical|Attacks per|Weapon Range|Reload|Spirit|Block|Chance to Block|Runic Ward|Note|Grants Skill|Stack Size|Limited to|Radius|Place into|Has Socketed)/.test(s[0]) && !/^\{/.test(s[0]) && !/^\+|^\d/.test(s[0]) && (it.ilvl == null || /:/.test(s[0]))) continue; // phần chỉ số gốc luôn có dấu hai chấm
    if (it.ilvl == null) continue;
    readMods(it, s);
  }
  return it;
}
function findBase(game, names, rarity) {
  const last = names[names.length - 1] || '';
  if (game.byName.has(last)) return game.byName.get(last);
  if (rarity !== 'Magic') return null;
  let best = null; for (const [n, b] of game.byName) if (last.includes(n) && (!best || n.length > best.n.length)) best = b;
  return best;
}

function readMods(it, lines) {
  let cur = null;
  for (const raw of lines) {
    const h = /^\{ (.*?)(Implicit|Prefix|Suffix|Unique) Modifier(?: "(.*?)")?(?: \((?:Tier|Rank): (\d+)\))?/.exec(raw);
    if (h) { cur = { side: { Prefix: 'P', Suffix: 'S' }[h[2]], kind: h[2], name: h[3] || '', tier: +h[4] || null, fr: /Fractured/.test(h[1]), de: /Desecrated/.test(h[1]), cr: /Crafted/.test(h[1]), lines: [], raw: [] }; (h[2] === 'Implicit' ? it.implicits : it.mods).push(cur); continue; }
    const mk = /^(Upgrading |Greater |Perfect )?(Forgemark|Bloodmark)$/.exec(raw.replace(FLAG, '')); // dấu đã đặt mà chưa rèn
    if (mk) { const side = cur && !cur.lines.length ? cur.side : null; if (side) it.mods.splice(it.mods.indexOf(cur), 1); cur = null; (it.marks ??= []).push({ side, kind: mk[2] === 'Bloodmark' ? 'blood' : mk[1] === 'Upgrading ' ? 'up' : 'swap', min: mk[1] === 'Greater ' ? 35 : mk[1] === 'Perfect ' ? 50 : 0 }); continue; }
    let l = raw, flag = null; for (let m; (m = FLAG.exec(l));) { flag = m[1].toLowerCase(); l = l.slice(0, m.index); }
    if (/^(rune|enchant|scourge)$/.test(flag || '')) { it.bonus.push(strip(l)); continue; } if (/^\(.*\)$/.test(l)) continue;
    if (!cur) {
      if (flag === 'implicit') { it.implicits.push({ kind: 'Implicit', lines: [strip(l)], raw: [l] }); continue; }
      it.loose ??= []; it.loose.push({ line: strip(l), raw: l, fr: flag === 'fractured', cr: flag === 'crafted', de: flag === 'desecrated' }); continue;
    }
    if (flag === 'fractured') cur.fr = true; if (flag === 'crafted') cur.cr = true; if (flag === 'desecrated') cur.de = true;
    cur.lines.push(strip(l)); cur.raw.push(l);
  }
}

const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const inRange = (line, x) => { const v = ranges(line), r = ranges(x); return v.length === r.length && v.every(([n], i) => Math.abs(n) >= Math.min(Math.abs(r[i][0]), Math.abs(r[i][1])) - 1e-6 && Math.abs(n) <= Math.max(Math.abs(r[i][0]), Math.abs(r[i][1])) + 1e-6); };

/** Món đồ -> trạng thái cho bộ máy craft. unsure: số dòng đoán chưa chắc. */
export function toState(ctx, it) {
  const st = { r: { Normal: 'N', Magic: 'M', Rare: 'R' }[it.rarity] || 'R', mods: [] }; let unsure = 0;
  const cands = [...ctx.all, ...extra(ctx)];
  const make = (e, src, lines) => { // giữ điểm theo con số thật trên đồ, không theo trung bình của bậc
    const real = ctx.norm * lines.reduce((a, l) => a + ctx.lineScore(l), 0);
    return { ...ctx.inst(e), sc: real, dup: ctx.dupOf(lines), txt: src.raw || lines, ...(src.fr && { fr: 1 }), ...(src.de && { de: 1 }), ...((src.cr || /^Essences$|^of the Essence$/.test(src.name || '')) && { cr: 1 }) };
  };
  const pseudo = (side, src, lines) => { unsure++; return make({ m: { i: `?${lines.join('|')}`, x: lines }, s: side, g: `?${lines.map(template).join('|')}`, l: 0, T: 0, nT: 0, sc: 0 }, src, lines); };

  for (const m of it.mods) {
    if (!m.side) continue;
    const t = m.lines.map(template), L = cands.filter(e => e.s === m.side && same(e.m.x.map(template), t));
    const e = L.find(x => x.m.a === m.name && m.lines.every(l => x.m.x.some(y => template(y) === template(l) && inRange(l, y)))) || L.find(x => x.m.a === m.name) || L.find(x => m.lines.every(l => x.m.x.some(y => template(y) === template(l) && inRange(l, y)))) || L[0];
    st.mods.push(e ? make(e, m, m.lines) : pseudo(m.side, m, m.lines));
  }
  if (it.loose?.length) {
    const lines = it.loose.filter(l => !(ctx.base.m || []).some(x => template(x) === template(l.line) && inRange(l.line, x)) || it.implicits.length);
    const caps = ctx.game.rules.caps(st.r, ctx.base), opts = lines.map(() => []);
    for (const e of cands) {
      const idx = e.m.x.map(x => lines.findIndex(l => template(l.line) === template(x) && inRange(l.line, x)));
      if (idx.every(i => i >= 0)) opts[Math.min(...idx)].push({ e, idx });
    }
    let best = null;
    const go = (i, used, picked, n, miss) => { // tìm cách ghép phủ hết các dòng mà không quá số prefix/suffix
      if (best && miss >= best.miss) return;
      while (i < lines.length && used.has(i)) i++;
      if (i >= lines.length) { best = { picked, miss }; return; }
      for (const { e, idx } of opts[i]) if (idx.every(k => !used.has(k)) && n[e.s] < caps[e.s] && !picked.some(p => p.e?.g === e.g)) go(i + 1, new Set([...used, ...idx]), [...picked, { e, idx }], { ...n, [e.s]: n[e.s] + 1 }, miss);
      go(i + 1, new Set([...used, i]), [...picked, { i }], n, miss + 1);
    };
    go(0, new Set(), [], { P: 0, S: 0 }, 0);
    for (const p of best.picked) {
      const src = p.e ? { ...lines[p.idx[0]], raw: p.idx.map(k => lines[k].raw) } : { ...lines[p.i], raw: [lines[p.i].raw] };
      if (p.e) st.mods.push(make(p.e, src, p.idx.map(k => lines[k].line)));
      else { const l = lines[p.i].line, side = cands.find(e => e.m.x.some(x => template(x) === template(l)))?.s || (st.mods.filter(m => m.s === 'P').length < caps.P ? 'P' : 'S'); st.mods.push(pseudo(side, src, [l])); }
    }
  }
  // Dấu đang chờ rèn chiếm một chỗ. Không rõ bên thì xếp vào bên còn trống.
  const caps = ctx.game.rules.caps(st.r, ctx.base), room = s => caps[s] - st.mods.filter(m => m.s === s).length;
  (it.marks || []).forEach((k, i) => { const s = k.side || (k.kind === 'blood' ? 'S' : room('S') > 0 ? 'S' : 'P'), d = ctx.dist({ ...st, r: 'R' }, { min: k.min, sides: s }); st.mods.push({ id: `mk${i}`, m: { i: 'mk', x: [] }, s, g: `#k${s}`, sc: 0, l: 1, mk: { min: k.min, kind: k.kind, v: s === 'P' ? d.meanP : d.meanS } }); });
  return { st, unsure };
}

/** Mod không có trong pool thường: essence, bench. */
function extra(ctx) {
  return ctx.extraMemo ??= [...ctx.game.data.mods.filter(m => m.e), ...(ctx.game.data.bench || [])].map(m => ({ m, s: m.t, g: m.g, l: m.l, f: m.i, T: 0, nT: 0, sc: ctx.score(m) }));
}
