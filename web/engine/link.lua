-- Nối giao diện Path of Building với phần còn lại của app: lưu về nhân vật, món copy trong game, giá Hardcore, trang trade và Build Planner của game.
-- Báo ra trang bằng ask('app', việc, dữ liệu); trang trả lời bằng các hàm desk_*.
local app = function(what, data) return host_ask('app\n' .. what .. '\n' .. (data or '')) end
local C, PRICE = common.classes, {}
local after = function(cls, name, f) local old = cls[name]; cls[name] = function(self, ...) local r = old(self, ...); f(self, ...); return r end end

-- Build mở từ nhân vật trong app thì nút Save trả thẳng về nhân vật đó. Save As và build mở từ thư mục vẫn ghi file như cũ.
local home, fresh, mode = false, false, main.SetMode
function main:SetMode(m, ...) if m ~= 'BUILD' or select(1, ...) ~= false or select(3, ...) == nil then home = false end; return mode(self, m, ...) end
function desk_open(s) local name, xml = s:match('^([^\n]*)\n(.*)$'); main:SetMode('BUILD', false, name, xml); home, fresh = true, true; return '' end
local B = main.modes.BUILD; local save = B.SaveDBFile
function B:SaveDBFile()
  if not home or self.dbFileName then return save(self) end
  local xml = self:SaveDB('code'); if not xml then return true end; app('save', xml); local act = self.actionOnSave; self.actionOnSave = nil; self:ResetModFlags(); if act == 'LIST' then self:CloseBuild() end
end
-- Cài đặt và món đồ dùng chung: bản gốc chỉ ghi lúc thoát chương trình, ở đây ghi mỗi lần rời trang
function desk_settings() main:SaveSettings(); return '' end
function desk_xml() return main.mode == 'BUILD' and B:SaveDB('code') or '' end

-- Trade, đăng nhập GGG và đăng build lên mạng: app không làm thay, vì mã đăng nhập trong đó GGG cấp riêng cho Path of Building.
after(C.ItemsTab, 'ItemsTab', function(self)
  local b = self.controls.priceDisplayItem; if not b then return end; b.label = 'Prices and trade links (Tempersmith)'; b.onClick = function() app('trade') end
  b.tooltipFunc = function(t) t:Clear(); t:AddLine(16, '^7Opens the upgrade list for this character with Hardcore prices'); t:AddLine(16, '^7and ready-made links to the official trade site') end
end)
if C.PoEAPI then C.PoEAPI.FetchAuthToken = function(_, f) app('say', 'login'); if f then f(false) end end; C.PoEAPI.ValidateAuth = function(_, f) f(false, false) end end
LaunchSubScript = function() app('say', 'alone'); return nil end
if not data.itemMods.Runes and C.TreeTab.FindTimelessJewel then C.TreeTab.FindTimelessJewel = function() app('say', 'timeless') end end -- bảng tra 170 MB không nằm trong app
buildSites.UploadBuild = function(code) Copy(code); app('say', 'share'); return nil end

-- Giá Hardcore ngay trong bảng thông tin của món Unique
after(C.ItemsTab, 'AddItemTooltip', function(_, t, it) local n = it and it.rarity == 'UNIQUE' and (it.title or it.name); local p = n and (PRICE[n .. ', ' .. (it.baseName or '')] or PRICE[n]); if p then t:AddSeparator(10); t:AddLine(16, '^xF0CD7C' .. p) end end)
function desk_prices(s) PRICE = {}; for n, v in s:gmatch('([^\t\n]+)\t([^\n]+)') do PRICE[n] = v end; return '' end

-- Món vừa copy trong game: mở ở tab Items để so với món đang mặc
function desk_item(raw) if main.mode ~= 'BUILD' then return '' end; if main.popups[1] then main:ClosePopup() end; local T = B.itemsTab; if not pcall(T.CreateDisplayItemFromRaw, T, raw, true) or not T.displayItem then return '' end; B.viewMode = 'ITEMS'; return T.displayItem.name end
function desk_shown() local it = main.mode == 'BUILD' and B.itemsTab and B.itemsTab.displayItem; return it and it.base and it:BuildRaw() or '' end
function desk_view(v) if main.mode == 'BUILD' then if main.popups[1] then main:ClosePopup() end; B.viewMode = v end; return '' end

-- Build Planner của Path of Exile 2: app ghi đủ cả skill chỉ dùng ở weapon set kia, và ghi chú phải chọn gì ở điểm có nhiều lựa chọn
local ok, X = pcall(require, 'Modules.BuildExportPoE2')
if ok and type(X) == 'table' and X.BuildTable then
  local table0 = X.BuildTable
  function X.BuildTable(b, meta, sel)
    local spec, set = X.ResolveSelection(b, sel); local held = {}
    for _, g in ipairs(set and set.socketGroupList or {}) do if g.displaySkillList and not g.displaySkillList[tonumber(g.mainActiveSkill) or 1] then held[g] = g.displaySkillList; g.displaySkillList = nil end end
    local good, r = pcall(table0, b, meta, sel); for g, L in pairs(held) do g.displaySkillList = L end; if not good then error(r, 0) end
    local pick = {}; for _, n in pairs(spec and spec.allocNodes or {}) do if n.isMultipleChoiceOption then for _, o in ipairs(n.linked or {}) do if o.isMultipleChoice and o.stringId then pick[o.stringId] = n.dn end end end end
    for _, p in ipairs(r.passives) do if pick[p.id] and not p.additional_text then p.additional_text = 'Choose <b>{' .. pick[p.id] .. '}' end end
    local where, only = {}, function(g) return g.set2 == false and g.set1 ~= false and 'Weapon Set 1' or g.set1 == false and g.set2 ~= false and 'Weapon Set 2' or nil end
    for _, g in ipairs(set and set.socketGroupList or {}) do for _, x in ipairs(g.gemList) do local d = x.gemData; if d and d.gameId and not d.grantedEffect.support then where[d.gameId] = where[d.gameId] or only(g) end end end
    for _, k in ipairs(r.skills) do if where[k.id] then k.additional_text = (k.additional_text and k.additional_text .. '. ' or '') .. where[k.id] end end
    return r
  end
  -- Ghi mọi loadout ra thư mục của game. Trả về: số file, rồi tên từng file.
  function desk_plan() if main.mode ~= 'BUILD' then return '0' end; local n = B.buildName and B.buildName ~= '' and B.buildName or 'Tempersmith'; local base, all = X.DefaultDir() .. n:gsub('[\\/:%*%?"<>|%c]', '-') .. '.build', X.GetLoadouts(B); local done, bad; if #all == 1 then local p, e = X.WriteFile(B, base, { name = n }, all[1]); done, bad = { p }, { e } else done, bad = X.WriteAllLoadouts(B, base, { name = n }, all) end; if #done == 0 then return '0\n' .. tostring(bad[1] or '') end; local L = {}; for i, p in ipairs(done) do L[i] = p:match('([^/\\]+)$') end; return #done .. '\n' .. table.concat(L, '\n') end
else function desk_plan() return '0' end end

-- Đổi chuỗi này là có việc mới: build vừa tính lại, vừa sửa, vừa chuyển tab hay vừa chọn món khác
function desk_state()
  if main.mode ~= 'BUILD' then return 'LIST' end; if fresh and not main.newMode then fresh = false; B:ResetModFlags(); B.unsaved = false end; local it = B.itemsTab and B.itemsTab.displayItem
  return table.concat({ B.outputRevision or 0, B.unsaved and 1 or 0, home and 1 or 0, B.viewMode or '', (tostring(B.buildName or ''):gsub('[\t\n]', ' ')), it and it.base and tostring(it.name):gsub('[\t\n]', ' ') or '', it and it.rarity or '', B.targetVersion or '' }, '\t')
end
return 'ok'
