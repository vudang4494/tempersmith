// Đọc một build là hiểu ngay: build này đánh thế nào, mỗi mốc level khác gì mốc trước, skill nào nằm ở Weapon Set nào, từng ô đồ cần gì, đủ Strength để cầm hay chưa.
import { G, GEMS, HOST, S, SLOTS, T, h, importBuild, ML } from './common.js';
import { E, holds, needsOf } from './engine.js';
import { gemPic, itemPic, rarityOf } from './art.js';
import { ROMAN } from './check.js'; import { guidesIn, takeGuide } from './add-ui.js';
import { itemText, read } from './pob.js';
import { modLines } from './doll.js';
import { say } from './lines-vi.js'; import { glue } from './lines-gram.js';
import { guideFor, leap, pickStage, pointsOf, stageAt, stagesOf, wordsOf, xmlFrom } from './stages.js';
import { P2A, big } from './me-ui.js'; import { N as NOTE, nativeOf, setNative } from './native.js'; import { guideSteps } from './guide-ui.js'; import { zeroOf } from './walk.js';

/** Build có nhiều mốc, hoặc người chơi bảo đây là build mẫu: đọc như một bài hướng dẫn, không phải như nhân vật cần cứu. */
export const isGuide = ch => ch.guide ?? (ch.stages?.length > 1);
export const slotName = p => { const q = SLOTS.find(([k]) => k === P2A[p]); return q ? T(q[1], q[2]) : p.startsWith('Weapon') ? T('Vũ khí', 'Weapon') : T('Jewel trên cây', 'Jewel on the tree'); };
const and = L => L.length < 2 ? L[0] || '' : `${L.slice(0, -1).join(', ')} ${T('và', 'and')} ${L[L.length - 1]}`;

// ---------- Mốc ----------
let moving = null;
/** Sang mốc khác: mở lại đúng mốc đó trong Path of Building. */
export async function toStage(ch, i, redraw) {
  if (moving || !ch.stages?.[i] || i === ch.stage) return; moving = ch.id; const keep = { name: ch.name, guide: ch.guide, sample: ch.sample }; try { const xml = await xmlFrom(ch.code), L = stagesOf(xml).list; await importBuild(pickStage(xml, L[i]), ch); Object.assign(ch, keep); if (keep.guide === undefined) delete ch.guide; } finally { moving = null; } redraw();
}
/** Dải mốc trên đầu nhân vật. */
export function stageBar(ch, redraw) {
  if (!(ch.stages?.length > 1)) return ''; const tidy = n => n.replace(/^(?:level|lvl?)\.?\s*/i, ''), num = ch.stages.every(s => /^\d+$/.test(tidy(s.name)));
  return h('nav', { className: `stages${num ? ' num1' : ''}`, 'aria-label': T('Các mốc của build', 'Stages of the build') }, num ? h('span', null, 'Level') : '', ch.stages.map((s, i) => h('button', { 'aria-current': i === ch.stage ? 'step' : null, onclick: e => { e.currentTarget.classList.add('going'); toStage(ch, i, redraw); } }, num ? tidy(s.name) : s.name)));
}

// ---------- Hiểu build ----------
let kept = { k: '' };
/** Mọi điều đọc ra từ mã: lời người làm build, mốc này khác mốc trước ở đâu. Đọc một lần cho mỗi mã. */
export function bookOf(ch, done) {
  const k = `${ch.id}|${ch.rev || 0}|${ch.code?.length}`; if (kept.k === k) return kept.v; const mine = kept = { k, v: null };
  xmlFrom(ch.code).then(xml => {
    const st = stagesOf(xml), now = read(xml), prev = st.at > 0 ? read(pickStage(xml, st.list[st.at - 1])) : null, name = st.list[st.at]?.name || ''; mine.v = { words: wordsOf(xml), stage: name, before: st.list[st.at - 1] || null, spec: st.list[st.at]?.spec || null, now, prev, pts: pointsOf(xml), pts0: prev ? pointsOf(xml, st.list[st.at - 1].spec) : null }; done();
  }, () => { mine.v = { words: { guide: [], notes: '' }, stage: '', now: null, prev: null }; done(); }); return null;
}
/** Các bước trên cây từ mốc trước tới mốc này. Cần bản đồ và tên điểm của Path of Building. */
export const stepsOf = (B, map, names) => B?.pts ? leap(B.pts0 || { all: [], set: new Map(), att: new Map() }, B.pts, map, names) : [];
export const nameOf = (raw, g) => { const t = raw && itemText(raw, g, n => G[g].byName.get(n)?.c); if (!t) return null; const L = t.split('\n').filter(l => !/^(Item Class|Rarity):/.test(l)), uni = /^Rarity: (?:Unique|Relic)/m.test(t); return uni ? L[0] : L[1] && !/^-/.test(L[1]) ? L[1] : L[0]; };
/** Mốc này khác mốc trước ở món đồ và skill nào. */
function change(B, g) {
  if (!B?.prev || !B.now) return []; const out = [], main = L => L.map(names => names.find(n => !GEMS[g]?.get(n)?.sup)).filter(Boolean), a = main(B.prev.groups), b = main(B.now.groups), add = [...new Set(b)].filter(n => !a.includes(n)), gone = [...new Set(a)].filter(n => !b.includes(n));
  const word = { weapon: T('vũ khí', 'weapon'), offhand: T('tay kia', 'off hand') };
  for (const s of ['weapon', 'offhand']) { const x = nameOf(B.prev.items[s], g), y = nameOf(B.now.items[s], g); if (x === y) continue; out.push(!x ? T(`Đeo thêm ${y}.`, `Add ${y}.`) : !y ? T(`Bỏ ${x}, để trống ${word[s]}.`, `Drop ${x}; leave the ${word[s]} empty.`) : T(`Đổi ${x} lấy ${y}.`, `Swap ${x} for ${y}.`)); }
  const uni = r => /Rarity: (?:UNIQUE|RELIC)/i.test(r || ''); for (const [s, raw] of Object.entries(B.now.items)) if (!word[s] && uni(raw) && nameOf(raw, g) !== nameOf(B.prev.items[s], g)) out.push(T(`Đeo ${nameOf(raw, g)}.`, `Wear ${nameOf(raw, g)}.`));
  if (add.length) out.push(T(`Thêm skill ${and(add)}.`, `Add ${and(add)}.`)); if (gone.length) out.push(T(`Bỏ skill ${and(gone)}.`, `Drop ${and(gone)}.`)); return out;
}
/** Vai trò của một skill, để người chưa biết gem đó cũng hiểu. */
export function roleOf(g, n, on) {
  const x = GEMS[g]?.get(n), t = x?.set || new Set(); if (on) return T('đòn đánh chính', 'main attack');
  if (t.has('Warcry')) return T('tiếng hét', 'warcry'); if (t.has('Banner')) return T('cờ, cắm khi đánh lâu', 'banner for long fights'); if (t.has('Herald') || t.has('Persistent') || t.has('HasReservation')) return T('bật một lần, luôn có', 'always on'); if (t.has('Mark') || t.has('AppliesCurse') || t.has('Curse')) return T('làm yếu địch', 'weakens enemies');
  if (t.has('Movement') || t.has('Travel')) return T('di chuyển', 'movement'); if (t.has('SummonsTotem') || t.has('Totem')) return 'totem'; if (t.has('CreatesMinion') || t.has('Minion')) return 'minion'; if (t.has('Buff')) return T('tăng sức', 'buff'); if (t.has('Attack')) return T('đòn đánh', 'attack'); if (t.has('Spell')) return 'spell'; return '';
}
/** Skill nằm ở Weapon Set nào: 1, 2 hoặc null là cả hai. Chỉ có nghĩa khi build dùng khác nhau. */
export const setsOf = (info, n) => info?.skills.find(s => s.name === n)?.sets || null;
export const splitSets = info => !!info?.skills.some(s => s.sets) || [2, 3].some(k => Object.keys(info?.gears?.[k] || {}).length > 0);
/** Tên Weapon Set như trong game, dù app đã đưa set đang đánh lên trước. */
export const roman = (info, L) => [L].flat().map(n => ROMAN(n, info?.flip)).sort((a, b) => a.length - b.length).join(' ');
/** Các Weapon Set đáng hiện: set nào có đồ hoặc có skill riêng. */
export const setsUsed = info => [1, 2, 3].filter(k => k === 1 || Object.keys(info?.gears?.[k] || {}).length || k <= (info?.nset || 1) && info?.skills.some(s => s.sets?.includes(k) && s.sets.length < 3 && (k === 2 || s.sets.length === 1)));
export const HAND = { 2: ' Swap', 3: ' Set 3' };
const holding = (gear, a, b) => { const n = p => gear?.[p] && (/UNIQUE|RELIC/.test(gear[p].rarity) ? gear[p].name.split(', ')[0] : gear[p].base); return and([n(a), n(b)].filter(Boolean)); };

// ---------- Chơi build này trong game ----------
/** Đưa build vào Build Planner của PoE2, rồi cho xem trước: tới level nào thì bấm điểm nào. */
function playBox(C) {
  const { ch, g, o } = C; if (g !== 'poe2') return ''; const n = nativeOf(), on = n.on && n.id === ch.id, Z = zeroOf(ch, o.redraw), next = Z ? Z.list.filter(q => q.main && q.k !== 's').slice(0, 6) : [], ready = on && (n.done === ch.id || NOTE.who === ch.id) && !NOTE.err;
  const start = h('button', { className: 'main', onclick: () => { setNative({ on: true, id: ch.id, done: null }); o.redraw(); } }, T('Chơi build này từ level 1', 'Play this build from level 1'));
  return h('section', { className: `playbox${ready ? ' on' : ''}` }, h('h3', null, !HOST ? T('Chơi build này trong game', 'Play this build in game') : ready ? n.seen ? T('Game đang dẫn bạn chơi build này', 'The game is guiding you through this build') : T('Bật trong game, một lần thôi', 'Turn it on in game, once') : on ? T('Đang đưa vào game', 'Sending it to the game') : T('Để game dẫn từ level 1', 'Let the game guide you from level 1')),
    !HOST ? h('p', { className: 'dim' }, T('Bản Windows đưa build này thẳng vào Build Planner của game: cây passive tự sáng theo level.', 'The Windows app sends this build to the in-game Build Planner: the passive tree lights up level by level.')) : NOTE.err && on ? h('p', { className: 'caution' }, NOTE.err) : ready ? n.seen ? h('p', null, T('Điểm nên bấm tự hiện khi bạn tới level đó, kể cả lúc app đang tắt.', 'Each point appears when you reach its level, even with the app closed.')) : guideSteps(() => { setNative({ seen: true }); o.redraw(); }) : on ? h('progress', null) : h('p', { className: 'dim' }, T('Cây passive thật sáng điểm nên bấm theo từng level. Gemcutting và ô đồ cũng được đánh dấu.', 'The real passive tree lights up the next point at every level. Gemcutting and gear slots are marked too.')), HOST && !on ? start : '',
    next.length ? h('ol', { className: 'ahead1' }, next.map(q => h('li', null, h('b', null, `Level ${q.level}`), h('span', null, q.name)))) : '');
}
// ---------- Bảng: cách chơi ----------
export function guidePane(C) {
  const { ch, g, info, base, o } = C, B = bookOf(ch, o.redraw), text = B ? guideFor(B.words, B.stage, S.lang) : [], main = info?.skills.find(s => s.i === info.main), diff = change(B, g), onTree = i => !E.names || E.map?.nodes.some(q => q[0] === i), n = B?.pts0 && E.map ? B.pts.all.filter(i => !B.pts0.all.includes(i) && onTree(i)).length : B?.pts0 ? -1 : 0; /* điểm ascendancy không tính vào đây */
  const rows = text.flatMap(t => t.split('\n')).map(l => l.trim()).filter(Boolean).map(l => /^([^:]{2,26}):\s*(.+)$/.exec(l)?.slice(1) || ['', l]), sets = splitSets(info);
  const auto = !rows.length && info ? [main ? [T('Đánh bằng', 'Attacks with'), `${main.name}${base?.dps > 0 ? T(`, ${big(base.dps)} damage mỗi giây`, `, ${big(base.dps)} damage per second`) : ''}`] : null, ...(sets ? setsUsed(info).map(w => { const it = w === 1 ? holding(info.gear, 'Weapon 1', 'Weapon 2') : holding(info.gears?.[w], `Weapon 1${HAND[w]}`, `Weapon 2${HAND[w]}`), use = [...new Set(info.skills.filter(s => s.sets?.includes(w)).map(s => s.name))]; return it || use.length ? [`Weapon Set ${roman(info, w)}`, `${it || T('để trống', 'empty')}${use.length ? T(`. Dùng cho ${and(use)}`, `. Used by ${and(use)}`) : ''}`] : null; }) : [[T('Vũ khí', 'Weapon'), holding(info.gear, 'Weapon 1', 'Weapon 2') || T('chưa có', 'none')]])].filter(Boolean) : [];
  return [playBox(C), h('dl', { className: 'howplay' }, [...rows, ...auto].map(([k, v]) => h('div', null, k ? h('dt', null, k) : '', h('dd', null, v)))),
    diff.length || n ? h('section', { className: 'newhere' }, h('h3', null, T(`Mới so với mốc ${B.before.name.replace(/^(?:level|lvl?)\.?\s*/i, '')}`, `New since ${B.before.name}`)), h('ul', { className: 'plainlist' }, diff.map(t => h('li', null, t)), n ? h('li', null, n > 0 ? T(`Lấy thêm ${n} điểm passive. `, `Take ${n} more passive points. `) : T('Lấy thêm điểm passive. ', 'Take more passive points. '), h('button', { className: 'link', onclick: () => o.go('me', 'tree') }, T('Xem từng bước trên cây', 'See them on the tree'))) : '')) : '',
    B?.words.notes ? h('details', { className: 'extra' }, h('summary', null, T('Ghi chú gốc của người làm build', "The author's own notes")), h('div', { className: 'anote' }, B.words.notes)) : ''];
}
// ---------- Bảng: skill ----------
export function skillsPane(C, names) {
  const { g, info, to } = C, main = info?.skills.find(s => s.i === info.main)?.name, sets = splitSets(info);
  return [h('ul', { className: 'rows sks' }, names.map(n => { const s = info?.skills.find(x => x.name === n), sup = s?.gems?.filter(q => q.support).map(q => q.name) || C.ch.gems.find(b => b.main === n)?.parts || [], lv = s?.gems?.find(q => !q.support)?.level, w = s?.sets; return h('li', null, h('button', { onclick: () => to({ k: 'skill', id: n }) }, h('span', { className: 'sp' }, gemPic(g, n) || ''), h('span', { className: 'rn' }, h('b', null, n), lv ? h('small', null, ` level ${lv}`) : '', h('small', { className: 'role' }, roleOf(g, n, n === main))), sets ? h('span', { className: 'wset', title: w ? T(`Chỉ dùng Weapon Set ${roman(info, w)}`, `Weapon Set ${roman(info, w)} only`) : T('Dùng được ở mọi Weapon Set', 'Works in every weapon set') }, w ? roman(info, w) : T('mọi set', 'any set')) : '', h('span', { className: 'rl' }, sup.length ? sup.map(k => h('span', { className: 'sup1' }, gemPic(g, k) || '', k)) : T('Không gắn support.', 'No supports.')))); }))];
}
// ---------- Bảng: đồ ----------
const ATT = [['Str', 'Strength'], ['Dex', 'Dexterity'], ['Int', 'Intelligence']];
/** Đủ chỉ số để cầm hay chưa, ở cả hai Weapon Set, và phần nào là nhờ đồ. */
export function needBox(C) {
  const { ch, info, o } = C; if (!info || !holds(ch)) return ''; const N = needsOf(ch, o.redraw), st = info.stats, s1 = N?.sets?.[0] || st, s2 = N?.sets?.slice(1).find(q => ATT.some(([k]) => q[k] < q[`Req${k}`] - 2)), used = ATT.filter(([k]) => s1[`Req${k}`] > 0 || s2?.[`Req${k}`] > 0); if (!used.length) return '';
  const cell = ([k, n]) => { const at = s2 && s2[k] < s2[`Req${k}`] - 2 && s1[k] >= s1[`Req${k}`] ? s2 : s1, need = at[`Req${k}`], have = at[k], bad = have < need - 2; /* Weapon Set I, trừ khi chỉ Weapon Set II bị thiếu */ return h('div', { className: bad ? 'short' : '' }, h('dt', null, n), h('dd', null, h('b', null, Math.floor(have)), h('small', null, T(` cần ${Math.ceil(need)}`, ` of ${Math.ceil(need)}`)))); };
  const lean = N ? used.map(([k, n]) => { const L = N.by.filter(q => q[k]).sort((a, b) => b[k] - a[k]), sum = L.reduce((a, q) => a + q[k], 0), bare = s1[k] - sum, need = s1[`Req${k}`]; return bare < need && s1[k] >= need ? [n, Math.ceil(need - bare), L] : null; }).filter(Boolean) : [];
  return h('section', { className: 'needs' }, h('dl', null, used.map(cell)), used.some(([k]) => s1[k] < s1[`Req${k}`] - 2) ? h('p', { className: 'caution' }, T('Thiếu chỉ số: trong game không mặc được món cần nó.', 'Too low: in game you cannot equip the item that needs it.')) : '', s1.whyStr && s1.whyStr !== 'Support' ? h('p', null, T(`Cần nhiều Strength nhất là ${s1.whyStr}.`, `${s1.whyStr} needs the most Strength.`)) : '', lean.map(([n, v, L]) => h('p', null, T(`Đồ phải cho ít nhất ${v} ${n}. Đang nhờ ${and(L.slice(0, 4).map(q => slotName(q.slot).toLowerCase()))}: đổi món nào thì giữ dòng đó.`, `Your gear must give at least ${v} ${n}. It comes from ${and(L.slice(0, 4).map(q => slotName(q.slot).toLowerCase()))}: keep that modifier when you replace them.`))));
}
/** Vài dòng đáng chú ý nhất của một món, gọn trong hai hàng. */
const RANK = [/to Level of|Skills?\b.*Level/i, /increased Physical Damage|Spell Damage|Adds \d/i, /Attack Speed|Cast Speed|Critical/i, /Movement Speed/i, /maximum Life/i, /to (?:Strength|Dexterity|Intelligence|all Attributes)/i, /Resistance/i];
/** Cộng các dòng cùng loại chỉ khác con số: ba dòng +Life thành một. */
export function sumUp(L) { const m = new Map(); for (const x of L) { const k = x.replace(/[\d.]+/g, '#'), n = x.match(/[\d.]+/g) || []; if (n.length !== 1 || /\bLevel of\b|Has \d|Allocates/i.test(x) || !m.has(k)) { m.set(m.has(k) ? `${k}${m.size}` : k, { x, n: +n[0] }); continue; } const o = m.get(k); o.n = +(o.n + +n[0]).toFixed(1); o.x = o.x.replace(/[\d.]+/, o.n); } return [...m.values()].map(q => q.x); }
const gist = it => { const L = sumUp(glue(it.lines || modLines(it.text))), v = x => { const i = RANK.findIndex(r => r.test(x)); return i < 0 ? 9 : i; }; return [...L].map((x, i) => [x, v(x), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(q => say(q[0], ML())); };
const ORDER = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt'];
export function gearPane(C) {
  const { g, to } = C, W = C.W2 || C.W, L = ORDER.filter(p => W[p]);
  return [needBox(C), h('ul', { className: 'rows its' }, L.map(p => { const it = W[p], uni = rarityOf(it) === 'unique', M = gist(it), n = uni ? 2 : 4, name = uni ? it.name : it.base; return h('li', null, h('button', { onclick: () => to({ k: 'slot', id: p }) }, h('span', { className: `sp r-${rarityOf(it)}` }, itemPic(g, it) || ''), h('span', { className: `rn r-${rarityOf(it)}` }, h('b', null, name), h('small', { className: 'role' }, slotName(p))), h('span', { className: 'rl' }, M.slice(0, n).join(', '), M.length > n ? T(`, thêm ${M.length - n} dòng`, `, ${M.length - n} more`) : ''))); }))];
}

// ---------- Nhân vật của mình theo một build mẫu ----------
/** Các build mẫu cùng class trong app. */
export const guidesFor = ch => S.chars.filter(c => c !== ch && c.game === ch.game && c.cls === ch.cls && c.code && isGuide(c));
let pair = { k: '' };
/** So nhân vật đang mở với mốc hợp level của build đang theo: đồ, support, điểm passive còn thiếu. */
export function followOf(ch, done) {
  const L = guidesFor(ch), m = L.find(c => c.id === ch.follow) || (ch.follow === '' ? null : L.find(c => c.gems?.[0] && c.gems[0].main === ch.gems?.[0]?.main) || L[0]); if (!m || isGuide(ch)) return null; const k = `${ch.id}|${ch.rev || 0}|${ch.code.length}|${ch.level}|${m.id}|${m.rev || 0}`; if (pair.k === k) return pair.v; const mine = pair = { k, v: null };
  Promise.all([xmlFrom(ch.code), xmlFrom(m.code)]).then(([a, b]) => { const st = stagesOf(b), at = st.list.length ? stageAt(st.list, ch.level) : -1, y = at >= 0 ? pickStage(b, st.list[at]) : b; mine.v = { guide: m, stage: at >= 0 ? st.list[at].name : '', me: read(a), it: read(y), pts0: pointsOf(a), pts: pointsOf(y) }; done(); }, () => { mine.v = null; }); return null;
}
/** Build mẫu có sẵn trong app cho class này. */
let stock = null;
export const inStock = ch => { if (!stock) { stock = {}; guidesIn().then(g => { stock = g; }, () => {}); } return (stock[ch.game] || []).filter(q => q.cls === ch.cls); };
const offer = (ch, o) => inStock(ch).map(q => h('p', null, h('button', { className: 'main', onclick: async () => { try { await takeGuide(ch.game, q.name, ch); o.redraw(); } catch (e) { console.error(e); } } }, T(`Theo build ${q.name}`, `Follow ${q.name}`))));
/** Bảng so sánh, việc còn thiếu đứng trước. */
export function followPane(C) {
  const { ch, g, o, to } = C, F = followOf(ch, o.redraw), L = guidesFor(ch); if (!L.length) return [h('p', null, T('Chọn một build, app chỉ ra điểm passive, gem và đồ bạn còn thiếu ở đúng level của bạn.', 'Pick a build and the app shows the passives, gems and gear you are missing at your level.')), ...offer(ch, o), h('p', { className: 'dim' }, T('Muốn theo build khác thì dán mã của nó vào "Đổi nhân vật".', 'To follow another build, paste its code under "Switch character".'))]; if (!F) return [h('p', { className: 'dim' }, T('Đang so hai nhân vật.', 'Comparing.'))];
  const pick = L.length > 1 ? h('select', { 'aria-label': T('Build đang theo', 'Build to follow'), onchange: e => { ch.follow = e.target.value; o.redraw(); } }, L.map(c => h('option', { value: c.id, selected: c === F.guide }, c.name))) : '';
  const sup = r => new Map(r.groups.map(names => { const k = names.find(n => !GEMS[g]?.get(n)?.sup); return [k, names.filter(n => n !== k)]; }).filter(q => q[0])), a = sup(F.me), b = sup(F.it), gems = [...b].map(([n, S1]) => { const mine = a.get(n); if (!mine) return [n, T('chưa có skill này', 'you do not have it')]; const miss = S1.filter(x => !mine.includes(x)); return miss.length ? [n, T(`thiếu ${and(miss)}`, `missing ${and(miss)}`)] : null; }).filter(Boolean);
  const gear = ORDER.map(p => { const s = P2A[p], want = nameOf(F.it.items[s], g), have = nameOf(F.me.items[s], g); if (!want) return null; const uni = /Rarity: (?:UNIQUE|RELIC)/i.test(F.it.items[s]); return uni ? want === have ? null : [p, want, have] : !have ? [p, want, null] : null; }).filter(Boolean), n = F.pts.all.filter(i => !F.pts0.all.includes(i)).length, off = F.pts0.all.filter(i => !F.pts.all.includes(i)).length;
  return [h('p', null, T('Đang theo ', 'Following '), pick || h('b', null, F.guide.name), F.stage ? T(`, mốc ${F.stage}.`, `, stage ${F.stage}.`) : '.'),
    h('section', null, h('h3', null, T('Điểm passive', 'Passive points')), n || off ? h('p', null, n ? T(`Còn ${n} điểm của build chưa lấy. `, `${n} points of the build are not taken yet. `) : '', off ? T(`${off} điểm đang có không nằm trong build. `, `${off} of your points are not in the build. `) : '', h('button', { className: 'link', onclick: () => o.go('me', 'tree') }, T('Xem từng bước trên cây', 'See them on the tree'))) : h('p', { className: 'dim' }, T('Đã đúng theo build.', 'Matches the build.'))),
    h('section', null, h('h3', null, 'Gem'), gems.length ? h('ul', { className: 'plainlist' }, gems.map(([k, t]) => h('li', null, h('b', null, k), `: ${t}.`))) : h('p', { className: 'dim' }, T('Đã đúng theo build.', 'Matches the build.'))),
    h('section', null, h('h3', null, T('Đồ', 'Gear')), gear.length ? h('ul', { className: 'plainlist' }, gear.map(([p, w, now]) => h('li', null, h('button', { className: 'link', onclick: () => to({ k: 'slot', id: p }) }, slotName(p)), now ? T(`: build đeo ${w}, bạn đang đeo ${now}.`, `: the build wears ${w}, you wear ${now}.`) : T(`: build đeo ${w}, bạn đang để trống.`, `: the build wears ${w}, yours is empty.`)))) : h('p', { className: 'dim' }, T('Đủ món Unique của build. Đồ Rare thì xem tab Nâng đồ.', 'You have its uniques. For rares, see Upgrades.')))];
}
