// Who lives on the island: enemies by the level of their area, villagers with the ways they walk every day.
// Spots are written down by hand and move to the nearest free ground by themselves, so this stays true when a tree or a house is added. tests/life.test.js checks the rest.
import { MAPS, free } from "../shared/maps.js"; import { ISLE } from "../solids.js";
const LAND = MAPS.island, near = (x, y, room = .6) => { const p = free(LAND, x, y, room); return { x: +p.x.toFixed(2), y: +p.y.toFixed(2) }; }, towards = (x, y, u, v) => +Math.atan2(u - x, v - y).toFixed(2);

// ---- enemies. A band shares its name and the clothes it likes; weapons and faces go round
const BANDS = {
  scavenger: ["Ruin scavenger", "1,6,4", "5,2,4", "1,2,8", "5,6,7,8", "1,6,3,9", "5,2,4,8"], robber: ["Road robber", "5,2,3,4", "1,6,7,9", "5,6,3,7", "5,2,4,8,9"], thief: ["Field thief", "1,6,4", "1,2,9", "5,6,4", "1,2,3,7"],
  poacher: ["Mere poacher", "5,6,7", "1,6,3,7,9", "5,2,7,8", "5,6,3,4"], outlaw: ["Pinewood outlaw", "5,6,3,7,8", "5,6,7,9", "1,6,3,7,8", "5,2,3,7,8,9"], grave: ["Grave robber", "5,2,7,9", "1,2,3,7,9", "5,2,3,4,8", "5,6,7,8,9"], guard: ["Vault guard", "5,2,3,7,8,9", "5,6,3,7,8,9"] };
const ROUGH = { m: [[6, 3], [5, 9], [3, 8], [2, 7], [8, 5], [7, 6], [5, 3]], f: [[8], [10], [2], [3], [5]] };      // hair and beard of those who sleep in the open (shared/hair.js). Every pair has its portrait: public/ui/face_foe_*
const ARMS = ["sword", "axe", "mace", "sword", "mace", "axe", "axe"]; let count = 0;
const foe = (band, level, o) => { const [name, ...looks] = BANDS[band], i = count++, sex = i % 5 % 2 ? "f" : "m", [hair, beard = 1] = ROUGH[sex][i % ROUGH[sex].length]; return { name, level, weapon: ARMS[i % 7], sex, hair, beard, wears: looks[i % looks.length], ...o }; };
const alone = (band, ...spots) => spots.map(([x, y, level]) => foe(band, level, near(x, y)));
// a camp: two at the fire, looking into it, the others on watch all round, far enough apart that one can be drawn away without the rest
const camp = (band, [x, y], from, to, turn = .4) => [2.7, 2.7, 9.5, 10.5, 9.5, 10.5].map((r, i) => { const a = turn + (i < 2 ? i*1.9 : .6 + (i - 2)*Math.PI/2), p = near(x + Math.sin(a)*r, y + Math.cos(a)*r), level = Math.round(from + (to - from)*(i < 2 ? 1 : (i - 2)/3)); return foe(band, level, i < 2 ? { ...p, stroll: 0, face: towards(p.x, p.y, x, y) } : p); });
// somebody who walks from point to point and back again, across the roads too: look out
const patrol = (band, level, ...points) => { const way = points.map(([x, y]) => { const p = near(x, y); return [p.x, p.y]; }); return [foe(band, level, { x: way[0][0], y: way[0][1], patrol: [...way, ...way.slice(1, -1).reverse()] })]; };
const [C1, C2, C3, C4, C5, C6] = ISLE.camps;
export const FOES = [
  // round the old lantern
  ...alone("scavenger", [-25, 13, 1], [-23, 31, 1], [31, 34, 1], [28, 15, 1], [19, 33, 2], [40, 24, 2], [-38, 16, 2], [4, 47, 2], [-31, 44, 3]),
  // the south meadows
  ...camp("robber", C1, 3, 4), ...camp("robber", C2, 4, 6, 2), ...camp("robber", C3, 6, 8, 1.2),
  ...alone("scavenger", [30, 50, 3], [48, 42, 3], [11, 67, 3], [30, 84, 4], [-2, 91, 5], [48, 98, 5], [-78, 68, 5], [-90, 42, 4], [22, 114, 6], [61, 119, 6], [94, 92, 6], [112, 68, 6], [98, 48, 5], [-15, 118, 6], [-86, 97, 7], [-110, 112, 7], [-34, 128, 8]),
  ...patrol("robber", 5, [-18, 80], [-40, 92], [-66, 88], [-82, 80]),
  // fields and lake
  ...alone("thief", [-8, 216, 8], [10, 201, 9], [40, 205, 9], [6, 232, 9], [44, 230, 10], [78, 218, 11], [-26, 215, 8], [62, 236, 11]),
  ...alone("poacher", [140, 150, 10], [172, 160, 11], [192, 180, 12], [190, 212, 13], [178, 226, 13], [122, 240, 12], [94, 232, 11], [142, 246, 14], [190, 232, 15]),
  // the pinewood
  ...alone("outlaw", [-64, 228, 15], [-90, 246, 15], [-148, 232, 15], [-152, 264, 16], [-104, 262, 15], [-138, 300, 16], [-74, 280, 16], [-46, 286, 17], [-110, 326, 18], [-82, 332, 18], [-54, 338, 18], [-130, 352, 19], [-96, 364, 19], [-30, 358, 19], [-60, 374, 20], [-6, 308, 19], [50, 322, 20], [28, 374, 21], [-10, 382, 21], [52, 394, 22]),
  ...camp("outlaw", C4, 16, 18, 1.8), ...camp("outlaw", C5, 19, 21), ...patrol("outlaw", 18, [-92, 288], [-64, 294], [-40, 324], [-20, 340]),
  // the moor and the ruins
  ...alone("grave", [70, 412, 23], [120, 412, 23], [70, 436, 24], [126, 436, 25], [150, 402, 24], [178, 382, 24], [204, 316, 23], [158, 330, 22], [150, 428, 26], [176, 416, 26], [198, 394, 26], [112, 366, 22], [88, 342, 22]),
  ...camp("grave", C6, 24, 27, 2.6), ...patrol("grave", 25, [128, 400], [150, 388], [172, 392], [186, 378]),
  ...alone("guard", [83, 444, 28], [107, 444, 28], [78, 460, 28], [113, 460, 29], [84, 476, 29], [107, 478, 30]),
];

// ---- villagers. round: [x, y, s to stay there, and where to look meanwhile]; between two such spots they walk on without a stop. Without a round they stay where they are
export const FOLK = [
  { name: "Villager", sex: "f", hair: 1, wears: "1,6,3,4", round: [[-5.0, -2.6, 6, 1, 0], [-8.2, -1.6], [-8.6, 5.0], [-8.5, 9.8, 4, 0, 30]] },
  { name: "Villager", sex: "m", hair: 2, beard: 1, wears: "5,2,3,7", round: [[-8.4, 16.0, 5, 0, 4], [-8.24, 27.0], [-9.5, 34.0, 6, -58, 44]] },
  { name: "Innkeeper", sex: "f", hair: 4, wears: "1,2,3,4", round: [[-84.0, 169.2, 9, -70, 163], [-82.0, 167.0], [-81.2, 166.2, 6, -79.2, 167]] },
  { name: "Smith", sex: "m", hair: 5, beard: 3, wears: "5,2,3,7,9", round: [[-78.5, 152.6, 12, -80.2, 149.8], [-76.4, 155.6, 5, -70, 163]] },
  { name: "Villager", sex: "f", hair: 6, wears: "1,6,3,7", round: [[-56.6, 171.3, 5, -63, 165], [-59.5, 169.4], [-61.5, 168.9, 8, -63.2, 168.6]] },
  { name: "Villager", sex: "m", hair: 3, beard: 9, wears: "5,6,3,4", round: [[-64.2, 179.6, 5, -70, 165], [-69.4, 178.6], [-72.0, 173.4], [-77.2, 168.0, 10, -79.2, 167]] },
  { name: "Villager", sex: "m", hair: 1, beard: 2, wears: "1,2,7", round: [[-100.6, 169.4, 6, -90, 160], [-98.0, 168.4], [-95.4, 164.4], [-94.0, 160.0], [-82.4, 160.3], [-73.5, 158.2, 9, -74.6, 157]] },
  { name: "Trader", sex: "f", hair: 7, wears: "5,2,3,4", x: -66.15, y: 175.72, face: towards(-66.15, 175.72, -72, 174.9) },
  { name: "Trader", sex: "m", hair: 7, beard: 7, wears: "1,6,3,7", x: -62.72, y: 155.72, face: towards(-62.72, 155.72, -61.9, 161.5) },
  { name: "Priest", sex: "m", hair: 8, beard: 2, wears: "1,2,3,4", round: [[-54.6, 140.4, 9, -70, 160], [-56.6, 143.2], [-60.4, 143.6], [-61.2, 148.4, 11, -58.5, 149.5]] },
  { name: "Farmer", sex: "m", hair: 3, beard: 6, wears: "1,6,3,7", round: [[-47.4, 186.9, 7, -60, 180], [-53.0, 185.2], [-58.4, 180.0], [-61.8, 174.2], [-62.0, 170.7, 6, -63.2, 168.6]] },
  { name: "Farmer", sex: "f", hair: 5, wears: "1,2,4,9", round: [[-45.4, 185.6, 5, -30, 188], [-42.0, 182.6], [-36.0, 183.4], [-29.4, 188.0], [-25.4, 188.4, 12, -21.5, 187]] },
  { name: "Miller", sex: "m", hair: 1, beard: 4, wears: "5,2,4", round: [[59.6, 198.2, 9, 50, 180], [58.6, 192.0], [55.4, 186.0, 8, 46, 168]] },
  { name: "Fisher", sex: "f", hair: 9, wears: "1,6,3,7", round: [[163.2, 193.0, 11, 132, 190], [170.7, 193.2], [171.0, 199.5], [170.9, 202.6, 9, 169, 202.8]] },
];
