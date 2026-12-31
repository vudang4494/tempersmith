// Chạy trong cửa sổ poe.ninja mà người chơi tự mở từ app: đọc bảng nhân vật đang hiện trên trang rồi báo về cho app.
// Theo quy định của poe.ninja: chỉ đọc thứ có sẵn trên trang người chơi đã mở. Không gọi API, không bấm nút nào, không yêu cầu cập nhật, không dùng phiên đăng nhập.
(() => {
  if (window.top !== window || !ORIGINS.includes(location.origin) || window.__tempersmith) return; window.__tempersmith = true;
  const tidy = e => (e?.textContent || '').replace(/\s+/g, ' ').trim(), un = s => { try { return decodeURIComponent(s); } catch { return s; } };
  /** /poe2/profile/Ten-1234/<league>/character/<tên> */
  const parts = p => { const m = /^\/(poe[12])\/profile\/([^/?#]+)(?:\/([^/?#]+)\/character\/([^/?#]+))?/.exec(p); return m && { game: m[1], account: un(m[2]), league: m[3] ? un(m[3]) : null, name: m[4] ? un(m[4]) : null }; };
  function rows() {
    const out = [], seen = new Set(); for (const a of document.querySelectorAll('a[href*="/profile/"][href*="/character/"]')) {
      const m = parts(new URL(a.href, location.href).pathname), key = m && `${m.league}|${m.name}`; if (!m?.name || seen.has(key)) continue; seen.add(key);
      const tr = a.closest('tr') || a.closest('li') || a.parentElement, box = a.closest('section') || a.closest('table')?.parentElement, title = tidy(box?.querySelector('h1, h2, h3, h4, header')) || '', cells = [...(tr?.children || [])].map(tidy), level = cells.map(t => /^(?:Lv\.?\s*|Level\s*)?(\d{1,3})$/i.exec(t)?.[1]).find(Boolean), img = [...(tr?.querySelectorAll('img') || [])].find(i => /\/classes\//.test(i.src));
      const when = tr?.querySelector('time'); out.push({ name: m.name, league: m.league, title, level: +level || null, cls: img?.alt || '', seen: when ? when.getAttribute('datetime') || tidy(when) : cells.find(t => /\bago$|^just now$/i.test(t)) || '' });
    } return out;
  }
  let last = '', ticks = 0; const tell = () => { const at = parts(location.pathname); if (!at) return; const list = at.name ? [] : rows(), o = { ...at, list: list.slice(0, 400), empty: !at.name && !list.length && ticks > 7 }, s = JSON.stringify(o); if (s === last) return; last = s; window.tempersmithSeen(s); };
  setInterval(() => { ticks++; tell(); }, 800); addEventListener('popstate', () => { ticks = 0; });
})();
