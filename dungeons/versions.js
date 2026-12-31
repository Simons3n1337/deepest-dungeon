// versions.js   every animal version in one table. The shape, the picture layout and the moves of a body are shared; a version only turns these knobs.
/** pic = the painted picture (tools/paint.py), size 1 = the measures of the brief, ab = how big the abdomen is, thick = how thick the legs are, jaw = how big jaws and fangs are, legs = how long the legs are, walk and run = metres a second (the player runs 6.4). What glows is in the picture (1 - alpha), so all versions share one shader */
export const VERSIONS = {
  // levels 1 to 5: small and plain
  dust: { name: "Dust spider", body: "spider_early", pic: "spider_dust.webp", size: .78, ab: .80, thick: .75, jaw: 1.02, walk: 1.0, run: 4.6 },
  // the same spider for the other dungeons, weakest first
  cellar: { name: "Cellar spider", body: "spider_early", pic: "spider_cellar.webp", size: .92, ab: 0.72, thick: 0.66, jaw: 1.0, legs: 1.02, walk: 1.1, run: 4.9 },
  copper: { name: "Copper spider", body: "spider_early", pic: "spider_copper.webp", size: 1.08, ab: 0.78, thick: 0.78, jaw: 0.98, walk: 1.05, run: 4.8 },
  bone: { name: "Bone-back spider", body: "spider_early", pic: "spider_bone.webp", size: 1.31, ab: 0.78, thick: 0.8, jaw: 0.94, walk: 1.0, run: 4.8 },
  frost: { name: "Frost spider", body: "spider_early", pic: "spider_frost.webp", size: 1.36, ab: 0.76, thick: 0.76, jaw: 0.96, walk: 1.15, run: 5.1 },
  ember: { name: "Ember spider", body: "spider_early", pic: "spider_ember.webp", size: 1.40, ab: 0.78, thick: 0.8, jaw: 0.94, walk: 1.05, run: 5.0 },
  // ---- the dead that walk (undead.js) ----
  sleeper: { name: "Crypt sleeper", body: "skeleton", pic: "skeleton_crypt.webp", size: 1, walk: .85, run: 6, wears: ["sword", "fist", "band", "linen", "skirt"] },
  // the same body: weakest first. wears = which parts are shown; without a sword it fights with both claws
  dusty: { name: "Dusty sleeper", body: "skeleton", pic: "skeleton_dusty.webp", size: .95, walk: .80, run: 5.6, wears: ["open", "skirt"] },
  mossy: { name: "Mossy sleeper", body: "skeleton", pic: "skeleton_mossy.webp", size: 1.02, walk: .85, run: 5.8, wears: ["sword", "fist", "band", "skirt"] },
  mound: { name: "Mound guard", body: "skeleton", pic: "skeleton_mound.webp", size: 1.12, walk: .95, run: 6, wears: ["sword", "fist", "band", "linen", "skirt", "helm"] },
  burnt: { name: "Burnt sleeper", body: "skeleton", pic: "skeleton_burnt.webp", size: 1.06, walk: .95, run: 6.3, wears: ["sword", "fist", "skirt"] },
  // with parts of their own
  mason: { name: "Walled-in mason", body: "skeleton", pic: "skeleton_mason.webp", size: 1.02, walk: .80, run: 5.6, wears: ["club", "fist", "apron"] },
  miner: { name: "Lost digger", body: "skeleton", pic: "skeleton_miner.webp", size: .98, walk: .85, run: 5.9, wears: ["pick", "fist", "cap", "skirt"] },
  frozen: { name: "Frozen sleeper", body: "skeleton", pic: "skeleton_frozen.webp", size: 1.09, walk: .85, run: 5.9, wears: ["sword", "fist", "skirt", "ice"], shine: ".05" },
  // kept for mid game, maybe (its files: work/keep_skull)
  // skull: { name: "Skull spider", body: "spider_skull", pic: "spider_skull.webp", size: .68, ab: 1, thick: .76, jaw: .76, walk: 1.0, run: 4.6 },
  // the rat (moves: scurry.js)
  grave: { name: "Grave rat", body: "rat", pic: "rat_grave.webp", size: 1.0, walk: .95, run: 5.6 },
  // the same rat for the other dungeons, weakest first. bulk = flesh of a bone, thicker or thinner: x, y, z
  ratcellar: { name: "Cellar rat", body: "rat", pic: "rat_cellar.webp", size: 1.14, walk: .90, run: 5.4, bulk: { back: [1.20, 1.05, 1], hips: [1.12, 1.03, 1] } },
  ratblind: { name: "Blind rat", body: "rat", pic: "rat_blind.webp", size: 1.22, walk: .95, run: 5.7, bulk: { back: [.93, .98, 1] } },
  ratmound: { name: "Mound rat", body: "rat", pic: "rat_mound.webp", size: 1.50, walk: 1.05, run: 5.8, bulk: { back: [1.10, 1.13, 1], chest: [1.14, 1.20, 1] } },
  ratsnow: { name: "Snow rat", body: "rat", pic: "rat_snow.webp", size: 1.34, walk: 1.05, run: 6.0, bulk: { back: [1.10, 1.03, 1], chest: [1.08, 1.04, 1] } },
  ratash: { name: "Ash rat", body: "rat", pic: "rat_ash.webp", size: 1.44, walk: 1.05, run: 6.0 },
  // the beetle (moves: trundle.js)
  digger: { name: "Grave beetle", body: "beetle", pic: "beetle_grave.webp", size: .92, walk: .62, run: 3.6, shine: ".03" },
  // the same beetle for the other dungeons, weakest first
  bugbarrel: { name: "Barrel beetle", body: "beetle", pic: "beetle_barrel.webp", size: 1.04, walk: .62, run: 3.6, shine: ".02" },
  bugcopper: { name: "Copper beetle", body: "beetle", pic: "beetle_copper.webp", size: 1.14, walk: .66, run: 3.8, shine: ".05" },
  buggold: { name: "Gold beetle", body: "beetle", pic: "beetle_gold.webp", size: 1.28, walk: .68, run: 3.9, shine: ".06" },
  bugfrost: { name: "Frost beetle", body: "beetle", pic: "beetle_frost.webp", size: 1.34, walk: .72, run: 4.1, shine: ".04" },
  bugember: { name: "Ember beetle", body: "beetle", pic: "beetle_ember.webp", size: 1.40, walk: .72, run: 4.2, shine: ".03" },
  // the bat (moves: flutter.js). fly = metres above the floor
  cryptbat: { name: "Crypt bat", body: "bat", pic: "bat_crypt.webp", size: 1.06, fly: 1.22, walk: 1.5, run: 5.8 },
  // the same bat for the other dungeons, weakest first. bulk = flesh of a bone, thicker, longer or thinner: x, y, z
  batcellar: { name: "Cellar bat", body: "bat", pic: "bat_cellar.webp", size: 1.16, fly: 1.24, walk: 1.5, run: 5.7, bulk: { chest: [1.10, 1, 1], hips: [1.08, 1, 1], ear_r: [.92, .80, 1], ear_l: [.92, .80, 1] } },
  batcopper: { name: "Copper bat", body: "bat", pic: "bat_copper.webp", size: 1.24, fly: 1.28, walk: 1.55, run: 5.9, bulk: { ear_r: [1.10, 1.24, 1], ear_l: [1.10, 1.24, 1] } },
  batmound: { name: "Mound bat", body: "bat", pic: "bat_mound.webp", size: 1.46, fly: 1.38, walk: 1.6, run: 6.0, bulk: { chest: [1.10, 1, 1] } },
  batfrost: { name: "Frost bat", body: "bat", pic: "bat_frost.webp", size: 1.38, fly: 1.35, walk: 1.6, run: 6.1, bulk: { chest: [1.07, 1, 1], ear_r: [.96, .78, 1], ear_l: [.96, .78, 1] } },
  batember: { name: "Ember bat", body: "bat", pic: "bat_ember.webp", size: 1.50, fly: 1.42, walk: 1.65, run: 6.2 },
};
