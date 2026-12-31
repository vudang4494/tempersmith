// Dẫn đường ngay trong giao diện của PoE2: ghi file cho Build Planner có sẵn trong game (pathofexile.com/developer/docs/game).
// Game theo dõi thư mục đó và tự nạp lại, nên cây passive, cửa sổ Gemcutting và ô đồ trong game luôn chỉ đúng việc kế tiếp của nhân vật.
// Chữ trong file là tiếng Anh, đúng chữ của game; chưa chắc phông của game có đủ dấu tiếng Việt.
import { HOST, S, api, save } from './common.js';

export const NAME = 'Tempersmith', PATH = `/pob/BuildPlanner/${NAME}.build`;
const clean = s => String(s ?? '').replace(/[{}<>]/g, ''), tint = (c, s) => `<${c}>{${clean(s)}}`, pc = v => `${v < 0 ? '-' : '+'}${Math.abs(v * 100) >= 9.5 ? Math.round(Math.abs(v * 100)) : (Math.abs(v * 100)).toFixed(1)}%`;
const BOX = { Helmet: 'Helm1', Amulet: 'Amulet1', 'Ring 1': 'Ring1', 'Ring 2': 'Ring2', Gloves: 'Gloves1', Boots: 'Boots1', Belt: 'Belt1', 'Body Armour': 'BodyArmour1' }, RANK = ['', 'Replace this first', 'Replace this second', 'Replace this third'], TINT = ['', 'red', 'orange', 'yellow'];
/** App luôn đưa Weapon Set đang đánh lên làm set I; trong game thì phải ghi đúng set thật. */
const real = (k, flip) => !flip ? k : k === 1 ? flip : k === flip ? 1 : k, boxOf = (p, flip) => { const m = /^Weapon ([12])$/.exec(p); return m ? `${m[1] === '1' ? 'Weapon' : 'Offhand'}${real(1, flip)}` : BOX[p] || null; };

/** Chữ hiện khi rê chuột lên một điểm passive trong game. */
export function pointNote(q, free) {
  const L = [q.n <= free ? tint('gold', free > 1 ? `Take now, point ${q.n} of ${free}` : 'Take now') : tint('silver', `Point ${q.n} from here, level ${q.level}`)]; if (q.attr != null && q.attr !== '') L.push(`Choose ${clean(q.name).replace(/^\+\d+ /, '')}`); if (!q.main) L.push(`On the way to ${clean(q.goal)}`); if (q.dmg >= 0.005) L.push(tint('orange', `${pc(q.dmg)} damage once ${q.main ? 'you have it' : 'you get there'}`)); if (q.tough >= 0.005) L.push(tint('green', `${pc(q.tough)} toughness`)); if (q.drop.length) L.push(tint('red', `Refund first: ${q.drop.slice(0, 4).join(', ')}`)); return L.join('\n');
}
/**
 * Nội dung file .build. own: [[mã điểm, weapon set]] đang có. path: trail() của walk.js. skills, slots: như bảng cạnh game. ids: gameIds() của engine.js.
 * Điểm chưa tới lượt có level_interval, nên game chỉ hiện khi nhân vật lên tới level đó, kể cả lúc app đang tắt.
 */
export function planFile({ who = '', level = 1, asc = '', flip = 0, own = [], path = { list: [], free: 0, up: [] }, skills = [], slots = [], ids }) {
  const N = ids.nodes, K = ids.gems, set = w => w ? { weapon_set: real(w, flip) } : {}, up = path.up || [], next = new Set([...path.list, ...up].map(q => q.i));
  const passives = own.filter(q => N.has(q[0]) && !next.has(q[0])).map(([i, w]) => ({ id: N.get(i), ...set(w) })); /* luôn ghi dạng { id }: đó là dạng của các file mà người chơi đã thử nạp được trong game */
  for (const q of path.list) if (N.has(q.i)) passives.push({ id: N.get(q.i), ...set(q.set), ...(q.until ? { level_interval: [q.level, q.until] } : q.level > level ? { level_interval: [q.level, 100] } : {}), additional_text: pointNote(q, path.free) });
  for (const q of up) if (N.has(q.i)) passives.push({ id: N.get(q.i), ...(q.level > level ? { level_interval: [q.level, 100] } : {}), additional_text: tint('gold', 'Ascendancy point of the build you follow') });
  const gem = (name, text) => K.has(name) ? { id: K.get(name), ...(text ? { additional_text: text } : {}) } : null, seen = new Set();
  const list = skills.map(x => { if (!K.has(x.name) || seen.has(x.name) || /PlayerDefault/.test(K.get(x.name))) return null; /* đòn đánh thường của vũ khí không phải gem */ seen.add(x.name);
    const sup = [...x.sup.map(q => q.to ? gem(q.to.n, [tint('gold', `Use this instead of ${q.n}`), q.to.dmg ? `${clean(q.to.dmg)} damage` : ''].filter(Boolean).join('\n')) : gem(q.n)), ...(x.more || []).map(q => gem(q.n, tint('gold', q.dmg ? `Add this: ${q.dmg} damage` : 'Add this'))), ...x.miss.map(n => gem(n, tint('gold', 'Used by the build you follow')))].filter(Boolean).slice(0, 5);
    const text = x.lack ? tint('gold', 'New skill from the build you follow') : x.up ? tint('gold', `You can use level ${x.up} now`) : ''; return { id: K.get(x.name), ...(text ? { additional_text: text } : {}), ...(sup.length ? { support_skills: sup } : {}) }; }).filter(Boolean);
  const box = slots.map(x => { const id = boxOf(x.p, flip); if (!id || x.held) return null; const uni = x.want?.uni ? x.want.name : x.uniq || null; if (!uni && !x.look.length) return null;
    const L = [x.rank ? tint(TINT[x.rank], RANK[x.rank]) : !x.it ? tint('red', 'Empty: anything is better') : tint('green', 'Fine for now')]; if (uni) L.push(tint('unique', x.want?.uni ? `The build wears ${uni}` : `Worth buying: ${uni}`)); if (x.look.length) L.push('Look for:', ...x.look.map(q => tint('blue', q.raw))); return { inventory_id: id, slot_x: 0, ...(uni ? { unique_name: uni } : {}), additional_text: L.join('\n') }; }).filter(Boolean);
  return { name: NAME, author: 'Tempersmith', description: clean(`${who}, level ${level}. Tempersmith keeps this file up to date while it runs.`), ...(ids.asc.get(asc) ? { ascendancy: ids.asc.get(asc) } : {}), passives, skills: list, inventory_slots: box };
}

const LOWER = { II: ['I'], III: ['II', 'I'], IV: ['III', 'II', 'I'], V: ['IV', 'III', 'II', 'I'] };
/** Một support ở từng đoạn level: chưa tới Tier của nó thì dùng bậc thấp hơn cùng họ, có bậc nào dùng bậc đó. */
export function ladder(name, ids) { const m = / (II|III|IV|V)$/.exec(name), L = [name, ...(m ? LOWER[m[1]].map(r => `${name.slice(0, m.index)} ${r}`) : [])].filter(n => ids.gems.has(n)).map(n => ({ n, at: ids.at.get(n) || 1 })), out = []; let top = 100; for (const x of L) { if (x.at > top) continue; out.unshift({ id: ids.gems.get(x.n), n: x.n, from: x.at, to: top }); top = x.at - 1; if (top < 1) break; } return out; }
/**
 * Cả build từ level 1, cho người bắt đầu nhân vật mới. path: fromZero() của walk.js. skills: [{ name, sup: [tên], main, early }], early: skill dùng tạm khi chưa cắt được skill chính. gear: [{ p, unique, base, lines }].
 */
export function startFile({ title, asc = '', flip = 0, path, skills = [], gear = [], ids }) {
  const F = planFile({ who: title, level: 1, asc, flip, path, ids }), span = (a, b) => a > 1 || b < 100 ? { level_interval: [a, b] } : {}, seen = new Set();
  F.description = clean(`${title}, from level 1. Written by Tempersmith.`); F.skills = skills.flatMap(x => { if (!ids.gems.has(x.name) || seen.has(x.name)) return []; seen.add(x.name); const at = ids.at.get(x.name) || 1;
    const own = { id: ids.gems.get(x.name), ...span(at, 100), additional_text: tint('gold', x.main ? 'Main skill' : `From level ${at}`), support_skills: x.sup.flatMap(n => ladder(n, ids)).map(q => ({ id: q.id, ...span(q.from, q.to) })) }; if (!own.support_skills.length) delete own.support_skills;
    return x.early && at > 2 && ids.gems.has(x.early) ? [{ id: ids.gems.get(x.early), ...span(1, at - 1), additional_text: tint('gold', `Use this until you can cut ${x.name} at level ${at}`) }, own] : [own]; });
  F.inventory_slots = gear.map(x => { const id = boxOf(x.p, flip); return id ? { inventory_id: id, slot_x: 0, ...(x.unique ? { unique_name: x.unique } : {}), additional_text: [x.unique ? tint('unique', x.unique) : tint('gold', `Look for, best on ${x.base}`), ...x.lines.slice(0, 8).map(l => tint('blue', l))].join('\n') } : null; }).filter(Boolean); return F;
}

// ---------- Ghi ra thư mục của game ----------
export const N = { at: 0, err: '', last: '', again: 0, who: '' }; let timer = 0, job = null;
/** on: mặc định bật. seen: người chơi đã chọn Tempersmith trong Build Planner của game. */
export const nativeOf = () => ({ on: true, seen: false, ...S.native });
export function setNative(v) { S.native = { ...nativeOf(), ...v }; if ('on' in v) N.last = ''; save(); }
/** Có việc mới thì ghi sau một nhịp, chỉ khi nội dung thật sự khác. Báo dồn dập lúc đang đo cũng không đẩy lùi lần ghi. make trả null khi nhân vật chưa sẵn sàng. */
export function syncNative(make, done = () => {}, who = '') {
  if (!HOST || !nativeOf().on) return; job = { make, done, who }; if (timer) return; timer = setTimeout(async () => { const J = job; try { let f = null; try { f = J.make(); } catch (e) { console.warn('native', e.message); } const text = f && JSON.stringify(f, null, 1); if (text && text === N.last && !N.err) N.who = J.who; if (!text || text === N.last && (!N.err || Date.now() < N.again) || !nativeOf().on) return;
    try { await api(`desk/poe2?op=plan&path=${encodeURIComponent(PATH)}`, { method: 'POST', body: text }); Object.assign(N, { at: Date.now(), err: '', last: text, who: J.who }); } catch (e) { Object.assign(N, { err: e.message, last: text, again: Date.now() + 60_000 }); } J.done(); } finally { timer = 0; if (job !== J) syncNative(job.make, job.done, job.who); } }, 900);
}
/** Tắt thì dọn luôn file của app khỏi thư mục của game. */
export const dropNative = () => HOST ? api(`desk/poe2?op=remove&path=${encodeURIComponent(PATH)}`, { method: 'POST' }).catch(() => {}) : null;
