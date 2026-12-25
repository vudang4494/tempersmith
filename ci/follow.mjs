// Bám theo Path of Building: có bản phát hành mới thì clone, đóng gói bộ máy và dữ liệu, tính lại số chuẩn bằng bản gốc. Test đạt thì workflow mới đăng.
//   node ci/follow.mjs check            in ra need=... (game nào có bản mới hơn bản đã đăng)
//   node ci/follow.mjs build            dựng cả hai game vào web/ và test/ (POE1_SRC, POE2_SRC: dùng bản clone có sẵn)
//   node ci/follow.mjs out <thư mục>    gom các file đã dựng, kèm index.json có sha256
import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const HOME = fileURLToPath(new URL('..', import.meta.url)), REPO = { poe1: 'PathOfBuilding', poe2: 'PathOfBuilding-PoE2' }, SKIP = { poe1: 'TradeSiteStats|QueryMods|LaunchInstall', poe2: '' }, FILES = g => [`engine/${g}.pack`, `data/${g}.json`, `gems/${g}.json`, `areas/${g}.json`, `tree/tree-${g}.json`, `maps/${g}.json`, `uniques/${g}.json`, ...readdirSync(join(HOME, 'web/tree')).filter(f => f.startsWith(`tree-${g}-`)).map(f => `tree/${f}`)];
const url = g => `https://github.com/PathOfBuildingCommunity/${REPO[g]}.git`, run = (c, a) => execFileSync(c, a, { cwd: HOME, stdio: ['ignore', 'inherit', 'inherit'] }), out = (c, a) => execFileSync(c, a, { cwd: HOME, encoding: 'utf8', maxBuffer: 1 << 26 }), info = () => JSON.parse(readFileSync(join(HOME, 'web/engine/info.json')));
export const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
/** Bản phát hành mới nhất: số trong manifest.xml ở nhánh master, chính chỗ Path of Building tự kiểm bản mới. Không dùng thẻ git: kho PoE2 còn giữ thẻ cũ của PoE1. */
const latest = async g => { const r = await fetch(`https://raw.githubusercontent.com/PathOfBuildingCommunity/${REPO[g]}/master/manifest.xml`, { cache: 'no-store' }), v = r.ok && /<Version number="(\d+\.\d+\.\d+)"/.exec(await r.text())?.[1]; if (!v) throw new Error(`không đọc được phiên bản của ${REPO[g]}`); return v; };
async function check() {
  const r = await fetch('https://raw.githubusercontent.com/vudang4494/tempersmith/pob/index.json', { cache: 'no-store' }).catch(() => null), have = r?.ok ? await r.json() : {}, api = info().api, need = [];
  for (const g of Object.keys(REPO)) { const v = await latest(g); console.error(g, 'mới nhất', v, 'đã đăng', have[g]?.version || 'chưa có'); if (have.api !== api || !have[g] || cmp(v, have[g].version) > 0) need.push(g); } console.log(`need=${need.join(' ')}`);
}
async function build() {
  const work = mkdtempSync(join(tmpdir(), 'pob-'));
  for (const g of Object.keys(REPO)) {
    let src = process.env[`${g.toUpperCase()}_SRC`]; if (!src) { src = join(work, g); run('git', ['clone', '--quiet', '--depth', '1', '--branch', 'master', url(g), src]); } // lấy đúng nhánh vừa đọc số phiên bản: thẻ git có khi gắn trễ vài giờ (0.28.1)
    const to = join(work, `${g}-lua`); run('python3', ['ci/engine/pack.py', `${src}/src`, to, 'auto']); run('node', ['ci/engine/pack.mjs', to, `web/engine/${g}.pack`, SKIP[g]]); run('node', ['ci/engine/uses.mjs', g, `web/engine/${g}.pack`, `test/${g === 'poe1' ? 'elementalist' : 'witch'}.xml`, join(work, `uses-${g}.json`)]); run('python3', ['ci/engine/art.py', g, src, join(work, `uses-${g}.json`), 'web/tree']);
    for (const f of ['test/make-data.mjs', 'ci/make-gems.mjs', 'ci/make-areas.mjs']) run('node', [f, `${g}=${src}`]); run('python3', ['ci/engine/ref.py', g, src]);
  }
  run('node', ['ci/make-uniques.mjs']); try { run('node', ['ci/make-maps.mjs']); } catch (e) { console.error('giữ dữ liệu mod map cũ:', e.message); } // nguồn khác: hỏng thì không chặn bản mới của Path of Building
}
function gather(dir) {
  const I = info(), index = { api: I.api, built: new Date().toISOString() };
  for (const g of Object.keys(REPO)) { const { commit, date } = JSON.parse(readFileSync(join(HOME, `web/data/${g}.json`))).meta; index[g] = { version: I[g].version, commit, date, files: {} }; for (const f of FILES(g)) { const b = readFileSync(join(HOME, 'web', f)); mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), b); index[g].files[f] = { size: b.length, sha256: createHash('sha256').update(b).digest('hex') }; } }
  writeFileSync(join(dir, 'index.json'), JSON.stringify(index, null, 1) + '\n'); console.log(JSON.stringify(index, null, 1));
}
const [cmd, arg] = process.argv.slice(2); if (cmd === 'check') await check(); else if (cmd === 'build') await build(); else if (cmd === 'out' && arg) { if (!existsSync(arg)) mkdirSync(arg, { recursive: true }); gather(arg); } else if (cmd) throw new Error(`không có lệnh ${cmd}`);
