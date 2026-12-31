// Phần thưởng vĩnh viễn trong campaign PoE2 1.0: khu nào, làm gì, được gì. Cây passive của game ghi phần nào đã lấy (node), trừ các điểm passive.
// Nguồn: chỉ số lấy từ cây passive trong file game, chỗ lấy đối chiếu poe2db.tw/us/Quest với poexile.com/campaign và mgn.gg (31/12/2026).
import { T } from './common.js';

const PTS = ['+2 Weapon Set Passive Skill Points', '+2 Weapon Set Passive Skill Points'];
/** z: mã khu trong log của game. node: điểm trên cây được bật khi đã lấy. pick: phải chọn một, chọn lại được ở màn cây passive. */
export const BOONS = [
  { z: 'G1_2', a: 1, node: 34570, get: '+10% to Cold Resistance', vi: 'Giết Beira of the Rotten Pack, dùng Head of the Winter Wolf', en: 'Kill Beira of the Rotten Pack, use the Head of the Winter Wolf' },
  { z: 'G1_11', a: 1, id: 'crowbell', get: PTS[0], vi: 'Giết The Crowbell, đọc cuốn sách nó rơi ra', en: 'Kill The Crowbell and read the book it drops' },
  { z: 'G1_12', a: 1, node: 46213, get: '+30 to Spirit', vi: 'Giết The King in the Mists, dùng Gembloom Skull', en: 'Kill The King in the Mists, use the Gembloom Skull' },
  { z: 'G1_13_1', a: 1, id: 'lute', get: PTS[0], vi: 'Tìm Una’s Lute rồi trả cho Una', en: 'Find Una’s Lute and return it to Una' },
  { z: 'G1_15', a: 1, node: 17386, get: '+20 to maximum Life', vi: 'Giết Candlemass, dùng essence nó rơi ra', en: 'Kill Candlemass and use the essence it drops' },
  { z: 'G2_4_1', a: 2, id: 'kabala', get: PTS[0], vi: 'Giết Kabala, Constrictor Queen, đọc cuốn sách', en: 'Kill Kabala, Constrictor Queen, and read the book' },
  { z: 'G2_6', a: 2, node: 22820, pick: true, get: '+1 Charm Slot', vi: 'Đặt hai Clan Relic (nhặt ở Keth và Bone Pits) lên bàn thờ', en: 'Place both Clan Relics (from Keth and the Bone Pits) on the altar' },
  { z: 'G2_8', a: 2, id: 'letter', get: PTS[0], vi: 'Nhặt Final Letter, đưa cho Shambrin', en: 'Pick up the Final Letter and give it to Shambrin' },
  { z: 'G2_9_2', a: 2, node: 49308, get: '+10% to Lightning Resistance', vi: 'Bấm vào đền Sisters of Garukhan', en: 'Activate the Sisters of Garukhan shrine' },
  { z: 'G3_3', a: 3, id: 'silverfist', get: PTS[0], vi: 'Giết Mighty Silverfist, đọc cuốn sách', en: 'Kill Mighty Silverfist and read the book' },
  { z: 'G3_4', a: 3, node: 52660, pick: true, get: 'Venom Draught', vi: 'Lấy Corpse-snake Venom, đưa cho Servi, chọn một lọ', en: 'Bring the Corpse-snake Venom to Servi and choose a draught' },
  { z: 'G3_6_1', a: 3, node: 49123, get: '+10% to Fire Resistance', vi: 'Giết Blackjaw, the Remnant, dùng The Flame Core', en: 'Kill Blackjaw, the Remnant, use The Flame Core' },
  { z: 'G3_7', a: 3, node: 14354, get: '+30 to Spirit', vi: 'Giết Ignagduk, the Bog Witch, dùng Gemrot Skull', en: 'Kill Ignagduk, the Bog Witch, use the Gemrot Skull' },
  { z: 'G3_16', a: 3, id: 'heart', get: PTS[0], vi: 'Đặt Sacrificial Heart lên bàn thờ. Làm trước khi vào The Black Chambers', en: 'Use a Sacrificial Heart on the altar, before entering The Black Chambers' },
  { z: 'G4_2_2', a: 4, id: 'mists', get: PTS[0], vi: 'Giết Captain Hartlin rồi Omniphobia, báo cho Tujen', en: 'Kill Captain Hartlin, then Omniphobia, and report to Tujen' },
  { z: 'G4_4_1', a: 4, node: 9654, get: '5% increased maximum Mana', vi: 'Viếng Navali’s Rest ở gần cuối khu', en: 'Pay respects at Navali’s Rest near the end of the area' },
  { z: 'G4_4_2', a: 4, node: 30762, pick: true, get: 'Tattoo of Tawhoa: +5% Lightning Resistance / +5 Dexterity', vi: 'Xong bài thử của Tawhoa', en: 'Finish Tawhoa’s test' },
  { z: 'G4_4_2', a: 4, node: 61559, pick: true, get: 'Tattoo of Tasalio: +5% Cold Resistance / +5 Intelligence', vi: 'Xong bài thử của Tasalio', en: 'Finish Tasalio’s test' },
  { z: 'G4_4_2', a: 4, node: 7855, pick: true, get: 'Tattoo of Ngamahu: +5% Fire Resistance / +5 Strength', vi: 'Xong bài thử của Ngamahu', en: 'Finish Ngamahu’s test' },
  { z: 'G4_4_2', a: 4, id: 'yama', get: PTS[0], vi: 'Giết Yama The White, nói chuyện với Navali để lấy Tattoo of Hinekora', en: 'Kill Yama The White, talk to Navali for the Tattoo of Hinekora' },
  { z: 'G4_3_1', a: 4, node: 61963, pick: true, get: 'Karui Lesson', vi: 'Giết Great White One, đưa vây cho Kaimana, chọn một bài học', en: 'Kill the Great White One, bring the fin to Kaimana and choose a lesson' },
  { z: 'G4_5_1', a: 4, node: 64768, pick: true, get: '30% increased Life or Mana Recovery from Flasks', vi: 'Tìm chìa khoá trong khu, mở nhà nguyện, xin Goddess of Justice', en: 'Find the key in the prison, open the chapel and ask the Goddess of Justice' },
  { z: 'G5_3_1', a: 5, node: 48343, get: '5% increased maximum Life', vi: 'Phá hết ổ gián rồi uống Mysterious Vial', en: 'Destroy the roach nests, then drink the Mysterious Vial' },
  { z: 'G5_6', a: 5, id: 'thrax', get: PTS[0], vi: 'Giết Thrax, Cyclops of Trarthus, đọc cuốn sách', en: 'Kill Thrax, Cyclops of Trarthus, and read the book' },
  { z: 'G5_4', a: 5, id: 'armando', get: PTS[0], vi: 'Giết Armando, the Showman, đọc cuốn sách', en: 'Kill Armando, the Showman, and read the book' },
  { z: 'G5_8_2', a: 5, node: 55625, get: '+40 to Spirit', vi: 'Phá Heart of the Blight, giết Blighted Revulsion, dùng Gemcrust Skull', en: 'Break the Heart of the Blight, kill the Blighted Revulsion, use the Gemcrust Skull' },
  { z: 'G6_5', a: 6, id: 'oriana', get: PTS[0], vi: 'Giết Oriana, the Fractured, chờ cuốn sách hiện ra', en: 'Kill Oriana, the Fractured, and wait for the book' },
  { z: 'G6_6_2', a: 6, id: 'beast', get: PTS[0], vi: 'Giết The Beast, nói chuyện với Doryani', en: 'Kill The Beast, then talk to Doryani' }
];
export const keyOfBoon = b => b.id || String(b.node);
/** Các phần thưởng chưa lấy. names: tên và trạng thái các điểm trên cây của Path of Building; mã không ghi phần thưởng nào thì không đoán. ticked: người chơi tự đánh dấu. */
export function boonsLeft(names, ticked = []) {
  const known = names && BOONS.some(b => b.node && names.get(b.node)?.on); return BOONS.filter(b => !ticked.includes(keyOfBoon(b)) && !(b.node && known && names.get(b.node)?.on)).map(b => ({ ...b, k: keyOfBoon(b), sure: !!(b.node && known) }));
}
export const howTo = b => T(b.vi, b.en);
