// The kinds of place there are. `shared`: one for everybody. Otherwise a copy is made for whoever goes there, with a list of who may enter:
// today that is only its owner, but the list can hold friends too. Nothing about dungeons is decided here.
const SCAV = "Ruin scavenger";
export const KINDS = {
  island: { map: "island", shared: true, foes: [{ x: -11, y: 4, weapon: "sword", sex: "m", level: 1 }, { x: -9.5, y: 15.5, weapon: "axe", sex: "f", level: 2 }, { x: 2.6, y: 23, weapon: "axe", sex: "m", level: 3 }, { x: 5.4, y: 24.4, weapon: "mace", sex: "f", level: 3 }, { x: 15, y: 13, weapon: "mace", sex: "m", level: 2 }, { x: 13, y: -6.5, weapon: "sword", sex: "f", level: 1 }].map((f, i) => ({ name: SCAV, wears: ["6,4", "6,8", "5,2,4", "2,7", "6,7,8", "2,9"][i], ...f })),
    folk: [{ x: -1.4, y: 5, sex: "f", wears: "1,6,3,4" }, { x: 6.2, y: 5.4, sex: "m", wears: "5,2,3,7" }, { x: 5.6, y: -3.4, sex: "f", wears: "1,2,4,9" }, { x: 10.2, y: .8, sex: "m", wears: "1,6,7" }] },
  own: { map: "island", shared: false, foes: [], folk: [] },               // the empty test place: proves that places are separate
};
