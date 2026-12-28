// The kinds of place there are. `shared`: one for everybody. Otherwise a copy is made for whoever goes there, with a list of who may enter:
// today that is only its owner, but the list can hold friends too. Nothing about dungeons is decided here. away: s until an enemy is back
import { FOES, FOLK } from "./life.js";
export const KINDS = {
  island: { map: "island", shared: true, foes: FOES, folk: FOLK, away: 120 },
  own: { map: "island", shared: false, foes: [], folk: [] },               // the empty test place: proves that places are separate
};
