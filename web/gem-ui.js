// Trang Gem và bảng cạnh chuột cho gem: lập bộ, xem support nào gắn được, cái nào vô ích và vì sao.
import { gemPic, skillUrl } from './art.js';
import { skillVi } from './gem-vi.js';
import { GROUPS, RES, kindNames } from './gems.js';
import { money } from './card.js';
import { GEMS, L, S, T, char, h, head, priceSnap, seg, ML } from './common.js';

const SLOTS = 5, INF = ['fire', 'cold', 'light'], res = r => typeof RES[r] === 'string' ? RES[r] : L(RES[r]), list = a => a.map(res).join(', ');
const G1 = n => gemPic(char().game, n, 'gi') || '';
const nid = () => Math.random().toString(36).slice(2, 8), x2 = v => `×${v.toFixed(2)}`;
let open = null, find = '', filter = '', group = 'damage', wide = new Set(); // open: {set: id} hoặc {gem: tên}
const W = () => GEMS[char().game], vi = x => ML() === 'vi' ? W().vi(x) : x.l;
const partsOf = b => b.parts.map(n => W().get(n)).filter(Boolean);
/** Mở một gem theo tên. Trả false nếu app không biết gem đó. */
export function openGem(name) { const x = W().get(name); if (!x) return false; const b = char().gems.find(q => q.main === x.n); open = b && !x.sup ? { set: b.id } : { gem: x.n }; find = filter = ''; wide = new Set(); return true; }

const mult = j => j.kind === 'speed' ? '' : j.p.sure > 1.005 || j.p.sure < 0.995 ? x2(j.p.sure) : j.p.max > 1.005 ? T(j.p.step ? `${x2(j.p.max)} mỗi tầng` : `tới ${x2(j.p.max)}`, j.p.step ? `${x2(j.p.max)} a stack` : `up to ${x2(j.p.max)}`) : '';
const kindOf = x => [x.T ? `Tier ${x.T}` : '', x.li ? 'Lineage' : '', x.g].filter(Boolean).join(', ');
const roles = s => [s.mk?.some(r => INF.includes(r)) && T(`Tạo ${list(s.mk.filter(r => INF.includes(r)))}.`, `Creates ${list(s.mk.filter(r => INF.includes(r)))}.`), s.us?.some(r => INF.includes(r)) && T(`Tiêu ${list(s.us.filter(r => INF.includes(r)))} để mạnh hơn.`, `Consumes ${list(s.us.filter(r => INF.includes(r)))} for more power.`)].filter(Boolean).join(' ');
const priceText = (w, q) => (ML() === 'vi' ? w.vi(q.sup).filter((_, i) => q.cost.includes(q.sup.l[i])) : q.cost).join('; ').replace(/^./, c => c.toLowerCase());
const names = a => a.map(s => s.n).join(', '), uniq = a => a.filter((n, i) => a.findIndex(o => o[1] === n[1]) === i);

export function gemPage(done) {
  const ch = char(), w = W(), go = o => { open = o; filter = ''; find = ''; wide = new Set(); done(); document.getElementById('view').scrollTop = 0; };
  if (open?.set && !ch.gems.some(b => b.id === open.set) || open?.gem && !w.get(open.gem)) open = null; if (!open && ch.gems.length) open = { set: ch.gems[0].id };
  const b = open?.set ? ch.gems.find(q => q.id === open.set) : null, x = b ? w.get(b.main) : open?.gem ? w.get(open.gem) : null;
  const add = s => { const id = nid(); ch.gems.push({ id, main: s.n, parts: [] }); open = { set: id }; filter = ''; done(true); };
  return h('div', { className: 'gems' }, h('aside', { className: 'gside' }, search(w, go), sets(ch, w, b, go), h('p', { className: 'dim tip' }, T('Trong game, đặt chuột lên gem rồi bấm Ctrl+C: bảng cạnh chuột nói gem đó hợp với bộ nào của bạn.', 'In game, point at a gem and press Ctrl+C: the panel says which of your setups it fits.'))),
    h('section', { className: 'gmain' }, !x ? welcome(ch, w, go) : x.sup ? supportView(ch, w, x, go) : skillView(ch, w, x, b, { go, add, done })));
}
function search(w, go) {
  const q = find.trim().toLowerCase(), hit = q ? [...w.supports, ...w.skills].filter(x => x.n.toLowerCase().includes(q)).sort((a, b) => a.n.toLowerCase().indexOf(q) - b.n.toLowerCase().indexOf(q) || a.n.length - b.n.length).slice(0, 9) : [];
  const box = h('input', { id: 'gemfind', placeholder: T('Tên skill hoặc support', 'Skill or support name'), value: find, autocomplete: 'off', oninput: e => { find = e.target.value; const p = e.target.selectionStart, box = search(w, go); document.querySelector('.gfind').replaceWith(box); const i = document.getElementById('gemfind'); i.focus(); i.setSelectionRange(p, p); }, onkeydown: e => { if (e.key === 'Enter' && hit[0]) go({ gem: hit[0].n }); } });
  return h('div', { className: 'gfind' }, h('label', null, h('span', null, T('Tìm gem', 'Find a gem')), box), hit.length > 0 && h('ul', null, hit.map(x => h('li', null, h('button', { onclick: () => go({ gem: x.n }) }, G1(x.n), h('b', null, x.n), h('small', null, x.sup ? 'Support' : 'Skill'))))), q && !hit.length && h('p', { className: 'dim' }, T('Không có gem nào tên như vậy.', 'No gem by that name.')));
}
function sets(ch, w, cur, go) {
  return h('div', { className: 'gsets' }, h('h2', null, T('Bộ gem', 'Setups')), !ch.gems.length && h('p', { className: 'dim' }, T('Chưa có bộ nào. Tìm skill chính rồi bấm “Lập bộ với skill này”.', 'None yet. Find your main skill, then “Build a setup”.')),
    ch.gems.map(b => { const m = w.get(b.main), P = partsOf(b), bad = m ? w.check(m, P).warn.length : 0; return h('button', { className: 'gset', 'aria-current': b === cur ? 'page' : null, onclick: () => go({ set: b.id }) }, G1(b.main), h('b', null, b.main), h('small', null, P.length ? names(P) : T('chưa gắn gì', 'empty')), bad > 0 && h('small', { className: 'warn' }, T(`${bad} chỗ nên sửa`, `${bad} to fix`))); }));
}
function welcome(ch, w, go) {
  const st = ch.style, want = /minion/.test(st) ? s => s.set.has('CreatesMinion') && !s.set.has('Offering') && !s.set.has('CreatesCompanion') && (s.mt || []).some(t => /Attack|Spell/.test(t)) : /attack|trap/.test(st) ? s => s.set.has('Attack') && s.set.has(st === 'attack_phys' ? 'Physical' : 'Lightning') : s => s.set.has('Spell') && s.set.has({ spell_fire: 'Fire', spell_cold: 'Cold', spell_lightning: 'Lightning', spell_physical: 'Physical', chaos_dot: 'Chaos' }[st]);
  const L10 = w.skills.filter(s => want(s) && (s.T || ch.game === 'poe1' && !/ of /.test(s.n))).sort((a, b) => (b.T || 0) - (a.T || 0)).slice(0, 14); if (st === 'minion_magus') L10.unshift(w.get('Demon Magus'));
  return [h('h1', null, T('Gem nào hợp, gem nào vô ích?', 'Which gems help, which do nothing?')), h('p', { className: 'lead' }, T('Chọn skill chính. App liệt kê mọi support gắn được, giải thích từng cái, xếp theo mức tăng damage và chỉ ra cái gắn vào cũng như không.', 'Pick your main skill. You get every support that fits, what it does, how much damage it adds and which ones do nothing.')),
    h('h2', null, T('Bắt đầu từ skill hợp với nhân vật này', 'Start with a skill for this character')), h('div', { className: 'chips' }, L10.filter(Boolean).map(s => h('button', { onclick: () => go({ gem: s.n }) }, G1(s.n), s.n)))];
}

function skillView(ch, w, x, b, { go, add, done }) {
  const P = b ? partsOf(b) : [], put = n => { b.parts.push(n); done(true); }, facts = [[T('Thời gian cast', 'Cast time'), x.c ? `${x.c} s` : ''], [T('Hồi chiêu', 'Cooldown'), x.cd ? `${x.cd} s` : ''], ['Tier', x.T || '']].filter(f => f[1]);
  return [h('header', { className: 'ihead gface', style: skillUrl(char().game, x.n) ? `--skill:url(${skillUrl(char().game, x.n)})` : '' }, h('div', null, h('h1', null, G1(x.n), x.n), h('p', { className: 'dim' }, [x.g, ...facts.filter(f => f[0] !== 'Tier').map(f => `${f[0].toLowerCase()} ${f[1]}`)].join(', '))),
      h('div', { className: 'acts' }, b ? h('button', { onclick: () => { ch.gems = ch.gems.filter(q => q !== b); go(null); done(true); } }, T('Xoá bộ này', 'Delete setup')) : h('button', { className: 'main', onclick: () => add(x) }, T('Lập bộ với skill này', 'Build a setup')))),
    b && blade(w, x, b, P, { go, put, done }), about(x), x.h && holds(w, x, b, P, { go, put }), supports(w, x, b, P, { go, put, done })];
}
/** Bộ gem vẽ như lưỡi kiếm: mỗi ô là một đốt. */
function blade(w, x, b, P, { go, put, done }) {
  const c = w.check(x, P), tip = P.length < SLOTS ? w.suggest(x, P) : null, keep = tip && char().safety === 'hc' ? w.safe(x, P) : null, off = p => h('button', { className: 'link', onclick: () => { b.parts.splice(b.parts.indexOf(p.n), 1); done(true); } }, T('Bỏ ra', 'Remove')), many = c.targets.length > 1 || x.h && c.count;
  const same = x.l.flatMap(l => l[1]).map(l => /(\d+)% more Damage per different socketed Skill/.exec(l)).find(Boolean);
  const rows = P.map((p, i) => {
    const bad = c.warn.filter(q => q[3] === p), nm = h('button', { className: 'gname', onclick: () => go({ gem: p.n }) }, G1(p.n), p.n);
    if (!p.sup) return seg(bad.length ? 'bad' : 'good', i + 1, h('div', { className: 'line' }, h('b', null, nm), h('span', { className: 'side' }, 'Skill', off(p))), roles(p) && h('p', null, roles(p)), bad.map(q => h('p', { className: 'risk' }, T(q[1], q[2]))));
    const q = c.sups.find(s => s.sup === p), top = [...q.on].sort((a, b) => b.rank - a.rank)[0], N = uniq(q.on.flatMap(j => j.notes)), own = bad.filter(o => !N.length || !/vô ích/.test(o[1]) && !N.some(n => o[1].includes(n[1])));
    return seg(bad.length ? 'bad' : q.on.length || q.self ? 'good' : 'bad', i + 1, h('div', { className: 'line' }, h('b', null, nm), h('span', { className: 'side num' }, top && mult(top), off(p))), h('p', null, vi(p).join('. '), '.'),
      many && h('p', { className: 'dim' }, [q.on.length ? T(`Tác động: ${names(q.on.map(j => j.skill))}.`, `Affects: ${names(q.on.map(j => j.skill))}.`) : '', q.self ? T(`${q.on.length ? ' Và chính' : 'Tác động lên chính'} ${x.n}.`, ` ${x.n} itself.`) : '', q.off.length && q.on.length ? T(` Không chạm tới ${names(q.off)}.`, ` Does not touch ${names(q.off)}.`) : ''].join('')), N.map(n => h('p', { className: n[0] === 'note' ? 'gnote' : 'risk' }, T(n[1], n[2]))), own.map(o => h('p', { className: 'risk' }, T(o[1], o[2]))));
  });
  if (tip) rows.push(seg('hot', P.length + 1, head(T('Ô trống', 'Open slot')), tip.list.length ? [h('p', null, T(`Nên thử cho ${tip.on.n}, cái không phải đổi gì đứng trước:`, `Worth trying for ${tip.on.n}, the ones without a drawback first:`)), h('ul', { className: 'gtips' }, tip.list.map(q => h('li', null, h('button', { onclick: () => put(q.sup.n) }, h('b', null, G1(q.sup.n), q.sup.n), h('span', { className: 'num' }, x2(q.x))), h('span', null, vi(q.sup).filter((_, i) => !q.cost.includes(q.sup.l[i])).join('. '), '.', q.cost.length > 0 && h('em', null, T(' Đổi lại: ', ' At a price: '), priceText(w, q), '.')))),
      keep && h('li', null, h('button', { onclick: () => put(keep.n) }, h('b', null, keep.n), h('span', null, T('sống sót', 'survival'))), h('span', null, vi(keep).join('. '), '.'))), same && c.count > 0 && h('p', { className: 'alt' }, T(`Hoặc gắn thêm 1 skill khác: cả bộ mạnh lên ${x2((1 + (c.count + 1) * same[1] / 100) / (1 + c.count * same[1] / 100))}.`, `Or socket one more different skill: ${x2((1 + (c.count + 1) * same[1] / 100) / (1 + c.count * same[1] / 100))} for all of them.`))] : h('p', null, x.h && !c.count ? T('Chọn skill để gắn vào, ở danh sách ngay dưới.', 'Pick a skill to socket from the list below.') : T('Chọn ở danh sách bên dưới.', 'Pick from the list below.'))));
  for (let i = P.length + 1; i < SLOTS; i++) rows.push(seg('raw', i + 1, h('p', { className: 'dim' }, T('Ô trống', 'Open slot'))));
  const total = c.each.find(e => e.skill === (tip?.on || w.suggest(x, P, 0).on)), flow = c.flow.filter(f => INF.includes(f.r));
  return [h('ol', { className: 'blade full' }, rows), h('dl', { className: 'facts' }, total && total.p.max > 1.005 && h('div', null, h('dt', null, T(`Support nhân damage ${total.skill.n}`, `Supports multiply ${total.skill.n}`)), h('dd', null, x2(total.p.sure), total.p.max > total.p.sure + 0.01 ? h('small', null, T(` tới ${x2(total.p.max)} khi đủ điều kiện`, ` up to ${x2(total.p.max)}`)) : '')),
      same && h('div', null, h('dt', null, T(`${c.count} skill khác nhau`, `${c.count} different skills`)), h('dd', null, T(`+${c.count * same[1]}% more`, `+${c.count * same[1]}% more`))),
      flow.map(f => h('div', null, h('dt', null, res(f.r)), h('dd', { className: 'flow' }, f.make.length ? T(`${names(f.make)} tạo`, `from ${names(f.make)}`) : T('chưa ai tạo', 'nobody makes it'), f.use.length ? T(`, ${names(f.use)} dùng`, `, used by ${names(f.use)}`) : T(', chưa ai dùng', ', unused')))))];
}
function about(x) {
  const all = x.l.map(([n, a]) => [n, a.map(l => [ML() === 'vi' ? skillVi(l) : '', l])]), row = ([v, l]) => h('li', { className: v || ML() !== 'vi' ? '' : 'dim' }, v || l);
  return h('details', { className: 'about' }, h('summary', null, T(`${x.n} làm gì`, `What ${x.n} does`)), h('p', { className: 'dim' }, x.d), all.map(([n, a]) => [all.length > 1 && h('h3', null, n), h('ul', null, a.map(row))]));
}
function holds(w, x, b, P, { go, put }) {
  const all = w.inside(x, P), q = filter.trim().toLowerCase(), A = q ? all.filter(o => o.s.n.toLowerCase().includes(q)) : all, open = wide.has('in') || q, full = !b || P.length >= SLOTS;
  const more = !open && A.length > 12;
  return h('section', { className: 'glist' }, h('h2', null, T(`Skill gắn được vào ${x.n}`, `Skills ${x.n} can hold`), h('span', { className: 'dim' }, ` ${all.length}`)), h('p', { className: 'dim' }, T('Skill nuôi hoặc dùng được Infusion của bộ nằm trên cùng.', 'Skills that feed or use your Infusions come first.')),
    h('ol', { className: 'ways' }, A.slice(0, more ? 12 : 80).map(({ s, feeds, eats }) => h('li', null, h('div', null, h('b', null, h('button', { className: 'gname', onclick: () => go({ gem: s.n }) }, G1(s.n), s.n)), h('p', null, feeds.length ? T(`Tạo ${list(feeds)}, thứ bộ này đang thiếu.`, `Creates ${list(feeds)}, which this setup lacks.`) : eats.length ? T(`Dùng được ${list(eats)} của bộ này.`, `Can use this setup's ${list(eats)}.`) : roles(s) || ''), h('p', { className: 'dim' }, kindOf(s))), !full && h('div', { className: 'chance' }, h('button', { onclick: () => put(s.n) }, T('Gắn', 'Add')))))),
    more && h('button', { onclick: () => { wide.add('in'); redraw(); } }, T(`Xem cả ${A.length} skill`, `Show all ${A.length} skills`)));
}
let redraw = () => {}; export const onRedraw = f => { redraw = f; };
function supports(w, x, b, P, { go, put }) {
  const all = b ? w.forSet(x, P) : w.list(x), q = filter.trim().toLowerCase(), A = q ? all.filter(j => [j.sup.n, ...w.vi(j.sup), ...j.sup.l, j.sup.g].join(' ').toLowerCase().includes(q)) : all, many = b && x.h && P.some(p => !p.sup), full = !b || P.length >= SLOTS, by = new Map(Object.keys(GROUPS).map(k => [k, A.filter(j => j.kind === k)]));
  const row = j => { const had = P.includes(j.sup); return h('li', { className: had ? 'had' : '' }, h('div', null, h('b', null, h('button', { className: 'gname', onclick: () => go({ gem: j.sup.n }) }, G1(j.sup.n), j.sup.n)), h('span', { className: 'dim' }, [j.sup.T ? ` Tier ${j.sup.T}` : '', j.sup.li ? ' Lineage' : ''].join('')), h('p', null, vi(j.sup).join('. '), '.'), j.notes.map(n => h('p', { className: n[0] === 'bad' ? 'risk' : 'gnote' }, T(n[1], n[2]))), many && h('p', { className: 'dim' }, T(`Tác động: ${[...j.on.map(s => s.n), ...(j.self ? [`chính ${x.n}`] : [])].join(', ')}`, `Affects: ${[...j.on.map(s => s.n), ...(j.self ? [`${x.n} itself`] : [])].join(', ')}`))),
    h('div', { className: 'chance' }, mult(j) && h('b', { className: 'num' }, mult(j)), had ? h('span', { className: 'dim' }, T('đang gắn', 'in use')) : !full && h('button', { onclick: () => put(j.sup.n) }, T('Gắn', 'Add')))); };
  const box = h('section', { className: 'glist', id: 'gsup' }, h('div', { className: 'ghead' }, h('div', null, h('h2', null, T(`Support gắn được`, 'Supports that fit'), h('span', { className: 'dim' }, ` ${all.length}`)), h('p', { className: 'dim' }, T('× là damage nhân lên, ước tính khi bạn đã có đồ và passive bình thường.', '× is the damage multiplier, estimated on top of ordinary gear and passives.'))),
      h('label', { className: 'inline' }, h('span', { className: 'dim' }, T('Lọc', 'Filter')), h('input', { id: 'gemfilter', placeholder: T('remnant, Life, tốc độ', 'remnant, life, speed'), value: filter, oninput: e => { filter = e.target.value; const p = e.target.selectionStart; redraw(); const i = document.getElementById('gemfilter'); i.focus(); i.setSelectionRange(p, p); } }))),
    !A.length && h('p', { className: 'none' }, missing(w, x, q) || T('Không có support nào khớp.', 'No support matches.')),
    q ? h('ol', { className: 'ways' }, A.slice(0, wide.has('q') ? 200 : 8).map(row), A.length > 8 && !wide.has('q') ? h('li', null, h('button', { onclick: () => { wide.add('q'); redraw(); } }, T(`Xem thêm ${A.length - 8}`, `${A.length - 8} more`))) : '') : (() => { const K = [...by].filter(([, a]) => a.length), at = K.find(x => x[0] === group) || K[0]; if (!at) return ''; const [k, a] = at, n = wide.has(k) ? a.length : 6; /* mỗi lúc một nhóm, bấm tên nhóm để đổi, không kéo dài cả trang */
      return [h('div', { className: 'chips gtabs', role: 'group' }, K.map(([x, L0]) => h('button', { 'aria-pressed': String(x === k), onclick: () => { group = x; redraw(); } }, L(GROUPS[x]), h('small', null, ` ${L0.length}`)))), h('ol', { className: `ways ggroup ${k}` }, a.slice(0, n).map(row)), a.length > n ? h('button', { onclick: () => { wide.add(k); redraw(); } }, T(`Xem thêm ${a.length - n}`, `${a.length - n} more`)) : '']; })());
  return box;
}
/** Người chơi lọc tên một support có thật mà không gắn được: nói lý do thay vì để trống. */
const whyNot = (w, s, x) => {
  const f = w.fits(s, x), k = f.types ? kindNames(f.types, S.lang === 'vi' ? 0 : 1).slice(0, 4).join(T(' hoặc ', ' or ')) : ''; if (f.ok) return ''; if (f.why === 'closed') return T(`${x.n} không nhận support nào.`, `${x.n} takes no supports.`);
  return f.why === 'need' ? T(`${s.n} không gắn được cho ${x.n}${k ? `: chỉ dành cho skill ${k}` : ''}.`, `${s.n} does not fit ${x.n}${k ? `: it is for skills that are ${k}` : ''}.`) : T(`${s.n} không gắn được cho ${x.n}${k ? `: không nhận skill ${k}` : ''}.`, `${s.n} does not fit ${x.n}${k ? `: it excludes ${k}` : ''}.`);
};
const missing = (w, x, q) => { const s = q && w.supports.find(s => s.n.toLowerCase().includes(q)); return s ? whyNot(w, s, x) : ''; };

/** Một support đối chiếu với các bộ của người chơi. */
const against = (ch, w, s) => ch.gems.map(b => { const m = w.get(b.main), P = partsOf(b).filter(p => p !== s); if (!m) return null; const c = w.check(m, [...P, s]), q = c.sups.find(o => o.sup === s), bad = c.warn.filter(o => o[3] === s), top = [...q.on].sort((a, b) => b.rank - a.rank)[0]; return { b, q, bad, top, ok: q.on.length || q.self, notes: q.on.flatMap(j => j.notes).filter((n, i, a) => a.findIndex(o => o[1] === n[1]) === i), in: partsOf(b).includes(s) }; }).filter(Boolean);
const verdictOf = o => !o.ok ? T('không gắn được', 'does not fit') : o.q.on.length && o.q.on.every(j => j.kind === 'useless') ? T('gần như vô ích', 'next to nothing') : o.top && mult(o.top) ? mult(o.top) : T('gắn được', 'fits');
const lineFor = (o, m) => h('div', { className: `gfor ${!o.ok || o.bad.length ? 'no' : ''}` }, h('div', { className: 'line' }, h('b', null, o.b.main), h('span', { className: 'side num' }, verdictOf(o))), h('p', { className: 'dim' }, o.q.on.length ? T(`Tác động: ${names(o.q.on.map(j => j.skill))}.`, `Affects: ${names(o.q.on.map(j => j.skill))}.`) : o.q.self ? T(`Tác động lên chính ${o.b.main}.`, `Affects ${o.b.main} itself.`) : m), [...new Map([...o.notes.map(n => [n[0], T(n[1], n[2])]), ...o.bad.filter(q => (o.q.on.length || o.q.self) && !o.notes.some(n => q[1].includes(n[1])) && !(o.notes.length && /vô ích/.test(q[1]))).map(q => ['bad', T(q[1], q[2])])].map(n => [n[1], n])).values()].map(n => h('p', { className: n[0] === 'note' ? 'gnote' : 'risk' }, n[1])));

const reason = (w, x, o) => { const m = w.get(o.b.main), first = partsOf(o.b).find(p => !p.sup); return whyNot(w, x, m.h && first ? first : m) || T('Không tác động lên skill nào trong bộ.', 'Touches no skill in the setup.'); };
function supportView(ch, w, x, go) {
  const on = w.skills.filter(s => w.fits(x, s).ok), A = against(ch, w, x);
  return [h('header', { className: 'ihead' }, h('div', null, h('h1', null, G1(x.n), x.n), h('p', { className: 'dim' }, `Support, ${kindOf(x)}`))), h('ul', { className: 'glines' }, vi(x).map(l => h('li', null, l))), S.lang === 'vi' && h('p', { className: 'en' }, x.l.join(' / ')),
    A.length > 0 && h('section', { className: 'glist' }, h('h2', null, T('Với các bộ của bạn', 'In your setups')), A.map(o => lineFor(o, reason(w, x, o)))),
    h('section', { className: 'glist' }, h('h2', null, T('Gắn được cho', 'Fits'), h('span', { className: 'dim' }, ` ${on.length} skill`)), h('div', { className: 'chips' }, on.slice(0, wide.has('fit') ? 700 : 40).map(s => h('button', { onclick: () => go({ gem: s.n }) }, s.n)), on.length > 40 && !wide.has('fit') && h('button', { className: 'link', onclick: () => { wide.add('fit'); redraw(); } }, T(`Xem cả ${on.length}`, `Show all ${on.length}`))))];
}

/** Gem chưa cắt: nên cắt ra gì cho từng bộ. */
function uncutPanel(info, tools) {
  const ch = char().game === 'poe2' ? char() : S.chars.find(c => c.game === 'poe2') || char(), w = GEMS.poe2, sets = ch.gems.map(b => [b, w.get(b.main)]).filter(q => q[1]).slice(0, 3), lv = info.level || 5, top = [h('header', { className: 'phead' }, h('h1', null, info.name), tools, h('p', null, info.level ? `Level ${info.level}` : ''))];
  if (info.uncut !== 'support') return [...top, h('p', { className: 'pnote' }, T('Dùng để tạo skill mới hoặc nâng level skill đang có.', 'Makes a new skill or raises the level of one you have.')), sets.length > 0 && h('p', { className: 'pfoot' }, T(`Bộ của bạn: ${sets.map(q => q[0].main).join(', ')}.`, `Your setups: ${sets.map(q => q[0].main).join(', ')}.`))];
  if (!sets.length) return [...top, h('p', { className: 'pfoot' }, T('Lập bộ gem trong cửa sổ chính để app nói nên cắt ra support nào.', 'Build a setup in the main window to see what to cut.'))];
  return [...top, h('p', { className: 'pnote' }, T(`Cắt được support tới Tier ${lv}. Tăng damage nhiều nhất cho bộ của bạn:`, `Cuts supports up to Tier ${lv}. Most damage for your setups:`)), sets.map(([b, m]) => { const q = w.suggest(m, partsOf(b), 3, lv); return h('div', { className: 'gfors' }, h('div', { className: 'gfor' }, h('div', { className: 'line' }, h('b', null, b.main), q.on && q.on !== m && h('span', { className: 'dim' }, T(`cho ${q.on.n}`, `for ${q.on.n}`))), q.list.length ? h('table', { className: 'wants in' }, h('tbody', null, q.list.map(o => h('tr', null, h('th', null, o.sup.n), h('td', { className: 'dim' }, (S.lang === 'vi' ? w.vi(o.sup) : o.sup.l).join('. '), o.cost.length > 0 && h('em', null, T(' (phải đổi)', ' (at a price)'))), h('td', { className: 'num r' }, h('b', null, x2(o.x))))))) : h('p', { className: 'dim' }, T('Không có support nào tăng damage trực tiếp ở bậc này.', 'Nothing at this tier raises its damage directly.')))); })];
}
/** Bảng cạnh chuột cho gem vừa copy. */
export function gemPanel(info, tools) {
  if (info.uncut) return uncutPanel(info, tools);
  const game = Object.keys(GEMS).find(g => g === char().game && GEMS[g].get(info.name)) || Object.keys(GEMS).find(g => GEMS[g].get(info.name)), ch = game && (char().game === game ? char() : S.chars.find(c => c.game === game)) || char(), w = GEMS[game], x = w?.get(info.name);
  const top = p => h('header', { className: 'phead' }, h('h1', null, x ? G1(x.n) : '', x?.n || info.name), tools, h('p', null, p)); if (!x) return [top(T('App chưa có dữ liệu gem này.', 'No data for this gem yet.'))];
  const say = s => ML() === 'vi' ? w.vi(s) : s.l;
  if (x.sup) { const A = against(ch, w, x); return [top(`Support${x.T ? `, Tier ${x.T}` : ''}${x.li ? ', Lineage' : ''}`), x.li && priceSnap(game).p[info.name] > 0 && h('p', { className: 'gcost' }, T('Bán được khoảng', 'Sells for about'), money(priceSnap(game).p[info.name], game, true)), h('ul', { className: 'glines' }, say(x).map(l => h('li', null, l))), A.length ? h('div', { className: 'gfors' }, A.slice(0, 4).map(o => lineFor(o, reason(w, x, o)))) : h('p', { className: 'pfoot' }, T('Lập bộ gem trong cửa sổ chính để app nói gem này có hợp với bạn không.', 'Build a setup in the main window to see whether this gem suits you.'))]; }
  const b = ch.gems.find(q => q.main === x.n), P = b ? partsOf(b) : [], best = w.suggest(x, P, 5), holders = ch.gems.filter(q => q !== b && w.get(q.main)?.h && w.holds(w.get(q.main), x));
  return [top(x.g), roles(x) && h('p', { className: 'pnote' }, roles(x)), holders.length > 0 && h('p', { className: 'pnote' }, T(`Gắn được vào ${holders.map(q => q.main).join(', ')}.`, `Fits inside ${holders.map(q => q.main).join(', ')}.`)),
    best.list.length ? [h('p', { className: 'pnote' }, h('b', null, T(`Support tăng damage nhiều nhất cho ${best.on.n}`, `Most damage for ${best.on.n}`))), h('table', { className: 'wants' }, h('tbody', null, best.list.map(q => h('tr', null, h('th', null, q.sup.n), h('td', { className: 'dim' }, q.cost.length ? [say(q.sup)[0], '. ', h('em', null, T('Đổi lại ', 'Costs '), priceText(w, q))] : say(q.sup)[0]), h('td', { className: 'num r' }, h('b', null, x2(q.x)))))))] : h('p', { className: 'pnote' }, x.h ? T('Mở cửa sổ chính để chọn skill gắn vào gem này.', 'Open the main window to choose skills for it.') : T('Skill này không có support tăng damage trực tiếp.', 'No support raises its damage directly.')),
    h('p', { className: 'pfoot' }, T(`Có ${w.supports.filter(s => w.fits(s, x).ok).length} support gắn được. Xem đủ trong mục Gem.`, `${w.supports.filter(s => w.fits(s, x).ok).length} supports fit. See them all under Gems.`))];
}
