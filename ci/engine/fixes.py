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
def fix(game, f, src):
    if game != 'poe1': return src
    for path, old, new, why in POE1:
        if path != f or new in src: continue
        if src.count(old) == 1: src = src.replace(old, new)
        else: print('bản vá không còn khớp:', why)
    if f == 'Data/ModCache.lua': L = src.split('\n'); K = [l for l in L if not STALE.match(l)]; print('bỏ', len(L) - len(K), 'dòng đọc sẵn'); src = '\n'.join(K)
    return src
