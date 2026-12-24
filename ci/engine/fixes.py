# Vá các chỗ Path of Building tính sai so với game, tìm được khi tự dựng nhân vật. Chạy lúc đóng gói, trên mã gốc.
# Mỗi bản vá chỉ áp khi đoạn gốc còn y nguyên: bản mới đã sửa rồi thì bản vá tự thôi, và test/fixes.test.mjs vẫn kiểm kết quả.
import re
M = '{ type = "Condition", var = "UsingMeleeWeapon" }'; AXE = '{ type = "Condition", var = "UsingAxe" }'; BOTH = '{ type = "Condition", varList = { "UsingAxe", "UsingSword" } }'; RAGE = '= {\n\t\tflag("Condition:CanGainRage"),\n\t},'
def rage(key, tag): return ('Modules/ModParser.lua', f'["{key}"] {RAGE}', f'["{key}"] {RAGE.replace(chr(34) + ")", chr(34) + ", " + tag + ")")}', 'Rage chỉ có khi cầm đúng loại vũ khí')
POE1 = [
    # Barrage Support bắn lần lượt từng mũi: phải trừ cả "30% fewer Projectiles" của Locus Mine
    ('Modules/CalcOffence.lua', 'skillData.dpsMultiplier = skillModList:Sum("BASE", skillCfg, "ProjectileCount")\n', 'skillData.dpsMultiplier = math.floor(skillModList:Sum("BASE", skillCfg, "ProjectileCount") * skillModList:More(skillCfg, "ProjectileCount") + 0.0001)\n', 'Barrage Support và Locus Mine'),
    # Echoing Shrine lặp skill của người chơi. Chưa có nguồn nào cho thấy mìn hay bẫy đã ném ra lặp thêm lần nữa, nên không tính
    ('Modules/CalcOffence.lua', 'return not skillModList:Flag(nil, "CannotRepeat") and (', 'return not skillFlags.mine and not skillFlags.trap and not skillModList:Flag(nil, "CannotRepeat") and (', 'mìn và bẫy không lặp'),
    # 3.30 đổi "Nearby Enemies" thành "Enemies within 6 metres": dòng của Original Sin bị bỏ qua
    ('Modules/ModParser.lua', '\t["nearby enemies\' chaos resistance is (%d+)"] = function(num) return {', '\t["chaos resistance of enemies within [%d%.]+ metres is (%d+)"] = function(num) return {\n\t\tmod("EnemyModifier", "LIST", { mod = mod("ChaosResist", "OVERRIDE", num) }),\n\t} end,\n\t["nearby enemies\' chaos resistance is (%d+)"] = function(num) return {', 'Original Sin'),
    ('Modules/ModParser.lua', f'\t["gain %d+ rage on attack hit"] {RAGE}', f'\t["gain %d+ rage on attack hit"] {RAGE}\n\t["while a unique enemy is in your presence, gain %d+ rage on attack hit"] = {{\n\t\tflag("Condition:CanGainRage", {{ type = "ActorCondition", actor = "enemy", var = "RareOrUnique" }}),\n\t}},\n\t["while a pinnacle atlas boss is in your presence, gain %d+ rage on attack hit"] = {{\n\t\tflag("Condition:CanGainRage", {{ type = "ActorCondition", actor = "enemy", var = "PinnacleBoss" }}),\n\t}},', 'Rage của implicit Exarch'),
    rage('gain %d+ rage on hit with axes or swords', BOTH), rage('gain %d+ rage on hit with axes', AXE), rage('gain %d+ rage on melee hit', M), rage('gain %d+ rage on melee weapon hit', M),
]
# Các dòng trên đã được đọc sẵn trong bộ nhớ đệm: bỏ đi để Path of Building đọc lại bằng luật đã vá
STALE = re.compile(r'^c\["(?:Chaos Resistance of Enemies within|(?:While a (?:Unique Enemy|Pinnacle Atlas Boss) is in your Presence, )?Gain \d+ Rage on (?:Hit with Axes|Melee|Attack Hit))')
# Khoảng 100 skill mỗi game (Sunder, bẫy, mìn, Blade Vortex, Comet) chỉ hiện damage trung bình một đòn thay cho DPS. So hai món đồ bằng số đó thì tốc độ đánh,
# số lần bắn, đánh bằng hai vũ khí đều thành vô ích. Raise Shield giữ nguyên: nó chỉ đập khiên sau khi block. Tính DPS như các skill khác, đúng cách mục Full DPS của Path of Building đang làm.
BOTH_GAMES = [('Modules/CalcOffence.lua', '\tif skillData.showAverage then\n\t\tskillFlags.showAverage = true\n\telse', '\tskillData.showAverage = activeSkill.skillTypes[SkillType.ActiveBlock or 0] and skillData.showAverage or false\n\tif skillData.showAverage then\n\t\tskillFlags.showAverage = true\n\telse', 'DPS cho skill chỉ hiện damage trung bình'),
    ('Modules/CalcOffence.lua', '\tfor _, value in ipairs(skillModList:List(skillCfg, "SkillData")) do\n\t\tif value.merge == "MAX" then', '\tfor _, value in ipairs(skillModList:List(skillCfg, "SkillData")) do\n\t\tif value.key == "showAverage" and not activeSkill.skillTypes[SkillType.ActiveBlock or 0] then\n\t\t\tskillData.perUse = value.value\n\t\telseif value.merge == "MAX" then', 'DPS cho skill chỉ hiện damage trung bình, lượt đọc thứ hai'),
    # Không biết bao lâu đánh một lần (Herald nổ khi giết quái): giữ số trung bình, còn hơn là 0
    ('Modules/CalcOffence.lua', '\tlocal baseDPS = output[(skillData.showAverage and "AverageDamage") or "TotalDPS"]', '\tlocal baseDPS = output[(skillData.showAverage and "AverageDamage") or "TotalDPS"]\n\tif skillData.perUse and (baseDPS or 0) <= 0 then baseDPS = output.AverageDamage end', 'skill không có nhịp đánh')]
# Nhiều totem hay minion cùng đánh. Đòn trúng thì cộng theo số con. Ignite, Bleed, Decay, vùng cháy trên một con quái chỉ tính cái mạnh nhất nên không cộng,
# Poison của PoE1 cộng dồn được, của PoE2 thì không: đúng cách mục Full DPS của Path of Building đang gộp. DotShare: phần của damage theo thời gian trong con số,
# DotStack: phần cộng dồn được trong đó, DotRoom: còn tăng được mấy lần trước khi chạm trần damage theo thời gian của game.
# Explosive Arrow đã tự cộng dồn theo số totem, nên không đếm totem cho nó.
def crowd(poison): return ('Modules/CalcOffence.lua', '\toutput.CombinedDPS = output.CombinedDPS * bestCull * output.ReservationDpsMultiplier\nend', f'''\tif not skillData.showAverage and output.TotalDotDPS > 0 and output.CombinedDPS > 0 then
\t\tlocal stack = {poison} + (skillFlags.DotCanStack and output.TotalDot or 0)
\t\toutput.DotShare, output.DotStack, output.DotRoom = output.TotalDotDPS / output.CombinedDPS, m_min(1, stack / TotalDotDPS), data.misc.DotDpsCap / output.TotalDotDPS
\tend
\toutput.CombinedDPS = output.CombinedDPS * bestCull * output.ReservationDpsMultiplier
\toutput.Bodies = skillFlags.totem and not skillData.totemFireOnce and not (activeSkill.activeEffect.grantedEffect.id or ""):find("ExplosiveArrow") and output.TotemsSummoned or nil
end''', 'đếm totem và minion')
POE1.append(crowd('(output.TotalPoisonDPS or 0)'))
POE2 = [
    crowd('0'),
    # Ravenous Swarm có 3 tới 7 đàn theo level gem, dữ liệu có số này nhưng Path of Building chưa đọc
    ('Data/SkillStatMap.lua', '["max_azmerian_swarms"] = {', '["ravenous_swarm_maximum_swarm_count"] = {\n\tmod("RavenousSwarmLimit", "BASE", nil),\n},\n["max_azmerian_swarms"] = {', 'số đàn Ravenous Swarm'),
    ('Data/Minions.lua', '\tname = "Ravenous Swarm",\n', '\tname = "Ravenous Swarm",\n\tlimit = "RavenousSwarmLimit",\n', 'số đàn Ravenous Swarm, phần minion'),
]
def fix(game, f, src):
    for path, old, new, why in BOTH_GAMES + (POE1 if game == 'poe1' else POE2):
        if path != f or new in src: continue
        if src.count(old) == 1: src = src.replace(old, new)
        else: print('bản vá không còn khớp:', why)
    # Bản 0.28.0 ghi tốc độ đánh riêng của minion và spectre mà quên con số (Raging Spirits 40% more): lấy lại từ chú thích cuối dòng
    if game == 'poe2' and f in ('Data/Minions.lua', 'Data/Spectres.lua'):
        src, n = re.subn(r'mod\("SkillData", "LIST", \{ key = "attackSpeedFinal" \}, 0, 0\)(, -- [^\n]*\[active_skill_attack_speed_\+%_final = (-?\d+)\])', lambda m: f'mod("Speed", "MORE", {m.group(2)}, ModFlag.Attack, 0){m.group(1)}', src)
        if n: print('trả lại tốc độ đánh cho', n, 'minion')
    if game == 'poe1' and f == 'Data/ModCache.lua': L = src.split('\n'); K = [l for l in L if not STALE.match(l)]; print('bỏ', len(L) - len(K), 'dòng đọc sẵn'); src = '\n'.join(K)
    return src
