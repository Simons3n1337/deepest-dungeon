// The stronghold: the plan of the big dungeons. It does not grow room by room like the ones of architect.js. Its places are drawings, stacked round the great shaft, and the way through them comes first:
// one starts high up and sees the throne hall across the abyss, winds down until one stands under one's own start, and climbs up again to that hall. From there a barred bridge leads back.
// Pure sums, no drawing on the screen, so page and server get exactly the same place from the same number. The result has the form of architect.js, with two things more:
//   doors of the kind "wide": no wall at all between two cells of different rooms, only pillars and arches. One entry for every pair of cells and every storey; fall = one side has no floor there
//   stairs with wide: n, that many cells across. i, j is the leftmost cell for whoever climbs
import { DIRS, OPP, DN, key } from "./architect.js";

// ---------------- the drawings ----------------
// One sheet per storey and place. North is up. A cell is three signs wide: the letter of its room, what is there, a space.
//   .  floor        o  air        ~  embers        =  a bridge in the shaft
//   ^ > v <  a stair, the sign points to where it climbs; two cells long, as broad as the signs stand side by side        *  the air over a stair, one storey higher
// Whether a floor is ground or a slab in the air follows from what lies under it.
const SHEETS = [
  // the shaft with its three bridges: to the throne hall (6), from the archive to the hall of the great stair (4), from the archive to the cells (1). Down in the corner of the embers there is a landing: whoever falls gets out there
  ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => [k, 0, 6, [6, 5, 4, 3, 2, 1, 0].map(j => [0, 1, 2, 3, 4, 5, 6].map(i => "@" + (k === 0 ? i === 6 && j === 6 ? "." : "~" : k === 6 && i === 1 || k === 4 && j === 1 || k === 1 && j === 5 ? "=" : "o") + " ").join("")).join("\n")]),
  // 1. the gate hall, south, right under the ceiling of the shaft: in through a low porch and under a gallery, then it opens
  [6, -3, -1, `
         G. G. G. G. G. G. G.
         Gv G. G. G. G. G. G.
U. U. U. Gv G. G. G. G. G. G.
U. U. U. G. G. G. G. G. G. G.
U. U. U.    G. G. G. G. G.
               V. V. V.
               V. V. V.`],
  [7, 0, -1, `
Go Go Go Go Go Go Go
G* Go Go Go Go Go Go
G* Go Go Go Go Go Go
G. G. G. G. G. G. G. g. g.
   G. G. G. G. G.    g. g.`],
  // 2. the street of the quarter, east: it falls one storey on its way north, the gallery beside it stays up. At its end a square
  [7, 7, 3, `
Qo Qo Qo
Qo Qo Qo
Qo Qo Qo
Qo Qo Qo
Qo Qo Qo
Qo Qo Qo
Qo Qo Qo`],
  [6, 7, 9, `
Qo Qo Qo Qo Qo Qo
Qo Qo Qo Qo Qo Qo
Qo Qo Q. Qo Qo Qo
Qo Qo Q. C. C.
Qo Qo Q. C. C.
Qo Qo Q. B. B.
Q* Q* Q. B. B.
Q* Q* Q. B. B.
Q. Q. Q. B. B.
Q. Q. Q. S. S.
Q. Q. Q. S. S.
Q. Q. Q. Q. Q.
Q. Q. Q. Q. Q.`],
  [5, 7, 9, `
Q. Q. Q. Q. Q. Q.
Q. Q. Q. Q. Q. Q.
Q. Q. Q. Q. Q. Q.
Q. Q. Q. T. T. T.
Q. Q. Q. T. T. T.
Q. Q. Q. T. T. T.
Qv Qv Q.
Qv Qv Q.`],
  // the bent stair that hides the works until the last step
  [5, 7, 12, `
L* L*
L* L*
L. L.`],
  [4, 7, 14, `
L. L.
L. L.
Lv Lv
Lv Lv`],
  // 3. the works, north: in on a gallery twelve metres up, down over the platform of the foreman, out on the ground
  [4, -1, 14, `
Wo Wo Wo Wo Wo Wo Wo W.
Wo Wo Wo Wo Wo Wo Wo W.
Wo Wo Wo Wo Wo Wo Wo W.
Wo Wo Wo Wo Wo Wo Wo W.
Wo Wo Wo Wo Wo Wo Wo W.
Wo Wo Wo Wo Wo Wo Wo W.
Wo Wo Wo Wo Wo W* W* W.
Wo Wo Wo Wo Wo W* W* W.`],
  [3, -1, 14, `
Wo Wo Wo Wo Wo Wo Wo Wo
Wo Wo Wo Wo Wo Wo Wo Wo
Wo Wo Wo Wo Wo Wo Wo Wo
Wo Wo Wo Wo Wo W* W* Wo
Wo Wo Wo Wo Wo W* W* Wo
Wo Wo W. W. W. W. W. W.
Wo Wo W. W. W. W> W>
Wo Wo W. W. W. W> W>`],
  [2, -1, 15, `
   W.    W~    W. W.
W. W. W. W~ W. W. W. W.
W. W. W. W~ W. W. W. W.
W. W. W. W. W. W. W. W.
W. W. W. W~ W. Wv Wv W.
W. W. W. W~ W. Wv Wv W.
W. W. W. W~ W. W. W. W.
W. W. W. W~ W. K. K. K.
W. W. W. W. W. K. K. K.`],
  // 4. the cells, west: a guard room, a hall with galleries, and a dark narrow way out
  [2, -4, 8, `
R. R. R.
R. R. R.
R. R. R.`],
  [3, -5, 5, `
Po Po Po Po Po
Po Po Po Po Po
Po Po Po Po Po
Po Po Po Po Po
P. P. P. P. P.`],
  [2, -6, 5, `
x. P. P. P. P. P.
x. P. Po Po Po P.
x. P. Po Po Po P*
x. P. Po Po Po P*
x. P. P. P. P. Po`],
  [1, -6, 6, `
   x. x. x. x. x.
x. P. P. P. P. P.
x. P. P. P. P. P.
x. P. P. P~ P. P^
x. P. P. P. P. P^
x. P. P. P. P. P.`],
  [1, -4, 0, `
m.
m.
m.
m. m.`],
  // 5. the arena, south, down at the embers and under the gate hall: in on the stands, down the broad stair, out on the other side. The box of the lord looks down on it, one gets there only by a hidden stair behind the armoury
  [2, -2, -1, `
      Ao Ao Ao Ao Ao Ao Ao
Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao
Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao
Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao
Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao
Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao
Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao
Ao Ao Ao Ao Ao Ao Ao Ao Ao Ao
Ao Ao Ao Ao Ao Ao Ao Ao Ao
               Ao Ao Ao`],
  [1, -2, -1, `
      Ao Ao Ao Ao Ao Ao Ao
A. A. Ao Ao Ao Ao Ao Ao Ao Ao
A. A. Ao Ao Ao Ao Ao Ao Ao Ao Ao
A. A. Ao Ao Ao Ao Ao Ao Ao Ao Ao
A. A. Ao Ao Ao Ao Ao Ao Ao Ao Ao
A. A. Ao Ao Ao Ao Ao Ao Ao Ao Ao
A. A. Ao Ao Ao Ao Ao Ao Ao Ao Ao
A. A. A* A* Ao Ao Ao Ao Ao Ao
A. A. A* A* Ao Ao Ao Ao Ao
               A. A. A.
               b. b. b. u. u* u*
               b. b. b.`],
  [0, -2, -1, `
      A. A. A. A. A. A. A.
      A. A. A. A. A. A. A. A.
p~ p. A. A. A. A. A. A. A. A. A.
p. p. A. A. A. A. A. A. A. A. A.
q. q. A. A. A. A. A. A. A. A. A.
q. q. A. A. A. A. A. A. A. A. A.
      A. A. A. A. A. A. A. A. A. a. a.
      A< A< A. A. A. A. A. A.    a. a.
      A< A< A. A. A. A. A.       u.
                                 u.
                           u< u< u.`],
  [0, 9, -2, `
N^ N^
N^ N^
N. N.
N. N.`],
  [1, 9, 0, `
N. N.
N. N.
N* N*
N* N*
No No
No No`],
  // 6. the archive, east: a tower, its stairs climb round the open middle
  [4, 7, 5, `
Ho Ho Ho Ho Ho
Ho Ho Ho Ho H*
Ho Ho Ho Ho H*
Ho Ho Ho Ho H.
H. H. H. H. H.`],
  [3, 7, 5, `
H. H. H. H. H.
H. Ho Ho Ho Hv
H* Ho Ho Ho Hv
H* Ho Ho Ho Ho
Ho Ho Ho Ho Ho`],
  [2, 7, 5, `
Ho Ho Ho Ho Ho
Ho Ho Ho Ho H*
H^ Ho Ho Ho H*
H^ Ho Ho Ho H. X. X.
H. H. H. H. H. X. X.`],
  [1, 7, 6, `
   H. H. H.
H. H. H. H. H.
H. H. H. H. Hv
H. H. H. H. Hv
H. H. H. H. H.
H. H. H. H. H.`],
  // 7. the old graves between the arena and the gate hall: the key lies there, and a way back to the cells
  [2, 9, 0, `
y.
yv
yv`],
  [3, -3, 0, `
z.
z.                                  y*
z.                                  y*
z.          O. O. O.       Y. Y. Y. y.
z. z. z. z. O. O. O. w. w. Y. Y. Y.
            O. O. O.       Y. Y. Y.
                           Z. Z.
                           Z. Z.
                           Z. Z.`],
  // 8. the hall of the great stair, west, over the cells, and the last guard before the throne
  [4, -7, 3, `
I. I. I. I. I. I. I.
I. I. I. I. I. I. I.
I. I< I< I. I. I. I.
I. I. I. I. I. I. I.
I. I. I. I. I. I. I.`],
  [5, -7, 3, `
I. I. I. I. I. I. I.
I. Io Io Io Io Io Io
I. I* I* Io Io Io Io
I. Io Io Io Io Io Io
I. I. I. I. Io Io Io`],
  [6, -7, 3, `
Io Io Io Io Io Io Io
Io Io Io Io Io Io Io
Io Io Io Io Io Io Io
Io Io Io Io Io Io Io
Io Io Io Io Io Io Io`],
  [5, -5, 6, `
J^ J^
J^ J^
J. J.`],
  [6, -5, 7, `
J. J.
J* J*
J* J*
Jo Jo`],
  [6, -7, 14, `
   d. d.
   d. d.    D. D.
   D. D. D. D. D. D. D.
   D. D. D. D. D. D. D.
D. D. D. D. D. D. D. D.
   D. D. D. D. D. D. D.
   D. D. D. D. D. D. D.`],
  [7, -6, 12, `
Do Do Do Do Do Do Do
Do Do Do Do Do Do Do
Do Do Do Do Do Do Do
Do Do Do Do Do Do Do
Do Do Do Do Do Do Do`],
  // 9. the long hall and the throne, north, face to face with the start
  [6, -1, 18, `
      E. E. E. E. E.
      E. E. E. E. E.
      E. E. E. E. E.
f. f. E. E. E. E. E.
f. f. E. E. E. E. E.
      E. E. E. E. E.
      E. E. E. E. E.
      F. F. F. F. F. F. e. e.
      F. F. F. F. F. F. e. e.
      F. F. F. F. F. F.
      F. F. F. F. F. F.
      F. F. F. F. F. F.`],
  ...[7, 8].map(k => [k, 1, 18, [..."EEEEEEEFFFFF"].map(r => (r + "o ").repeat(5)).join("\n")]),
  // 10. behind the landing a stair winds up through the rock, back to the square of the quarter. Halfway lie those who never found it
  [0, 7, 7, `
c. c> c>
c.`],
  [1, 8, 9, `
      c^
      c^
c* c* c.`],
  [2, 8, 12, `
      c^
l. l. c^
l. l. c.
      c*
      c*`],
  [3, 10, 13, `
c. c> c>
c*
c*`],
  [4, 11, 13, `
c* c* c.
      cv
      cv`],
  [5, 12, 12, `
   c*
   c*
c. c.`],
  // 11. the drain under the great gate: the embers of the shaft feed the pool of the beast in its pen. Nobody walks here
  [0, -2, 1, `
r~ r~
r~
r~
r~`] ];

// what the letters mean. Every x is a small room of its own. columns: where a row of pillars goes up from the floor to the ceiling, the corner north-east of cell i, j
const ROOMS = {
  "@": { kind: "shaft", theme: "deep", part: "deep" },
  V: { kind: "porch", theme: "hall", part: "gate", main: true, role: "start" }, G: { kind: "gatehall", theme: "hall", part: "gate", main: true }, U: { kind: "guard", theme: "hall", part: "gate" }, g: { kind: "chamber", theme: "hall", part: "gate" },
  Q: { kind: "street", theme: "quarter", part: "quarter", main: true }, S: { kind: "store", theme: "quarter", part: "quarter" }, B: { kind: "barracks", theme: "quarter", part: "quarter" }, C: { kind: "chamber", theme: "quarter", part: "quarter" }, T: { kind: "tavern", theme: "quarter", part: "quarter", turn: 1 }, L: { kind: "link", theme: "foundry", part: "works", main: true },
  W: { kind: "works", theme: "foundry", part: "works", main: true }, K: { kind: "store", theme: "foundry", part: "works" },
  R: { kind: "guard", theme: "cells", part: "cells", main: true }, P: { kind: "prison", theme: "cells", part: "cells", main: true }, x: { kind: "cell", theme: "cells", part: "cells" }, m: { kind: "passage", theme: "cells", part: "cells", main: true, path: true },
  A: { kind: "pit", theme: "cells", part: "arena", main: true, ring: [4, -5], columns: [[1, -4], [1, -7], [6, -4], [6, -7], [2, -3], [5, -3], [2, -8], [5, -8]] }, p: { kind: "pen", theme: "cells", part: "arena" }, q: { kind: "pen", theme: "cells", part: "arena" }, a: { kind: "guard", theme: "cells", part: "arena" }, b: { kind: "lord", theme: "cells", part: "arena" }, u: { kind: "passage", theme: "cells", part: "arena", path: true },
  N: { kind: "link", theme: "archive", part: "archive", main: true }, H: { kind: "tower", theme: "archive", part: "archive", main: true }, X: { kind: "chamber", theme: "archive", part: "archive" },
  y: { kind: "passage", theme: "vault", part: "graves", path: true }, Y: { kind: "crypt", theme: "vault", part: "graves" }, Z: { kind: "graves", theme: "vault", part: "graves" }, w: { kind: "passage", theme: "vault", part: "graves", path: true }, O: { kind: "tomb", theme: "vault", part: "graves", turn: 3, role: "key" }, z: { kind: "passage", theme: "vault", part: "graves", path: true },
  I: { kind: "nave", theme: "hall", part: "stair", main: true, turn: 3 }, J: { kind: "link", theme: "hall", part: "stair", main: true }, D: { kind: "ante", theme: "hall", part: "throne", main: true, columns: [-6, -5, -4, -3, -2, -1].flatMap(i => [[i, 8], [i, 10]]) }, d: { kind: "chamber", theme: "hall", part: "throne" },
  F: { kind: "approach", theme: "throne", part: "throne", main: true, columns: [7, 8, 9, 10].flatMap(j => [[1, j], [4, j]]) }, E: { kind: "throne", theme: "throne", part: "throne", main: true, role: "boss" }, e: { kind: "chamber", theme: "throne", part: "throne" }, f: { kind: "chamber", theme: "throne", part: "throne" },
  c: { kind: "passage", theme: "vault", part: "fallen", path: true }, l: { kind: "graves", theme: "vault", part: "fallen" }, r: { kind: "passage", theme: "cells", part: "arena", path: true, drain: true } };
const PARTS = { deep: ["deep", "The Lantern Deep"], gate: ["hall", "The Way Down"], quarter: ["quarter", "The Quarter"], works: ["foundry", "The Foundry"], cells: ["cells", "The Cells"], arena: ["cells", "The Pit"], archive: ["archive", "The Archive"], graves: ["vault", "The Vault"], stair: ["hall", "The Long Hall"], throne: ["throne", "The Seat"], fallen: ["vault", "The Stair of the Fallen"] };

// the ways from room to room: storey, side, from-to along i, from-to along j, kind. The cell on this side, the neighbour on that side of it is the other one. "arch": only an arch in the middle of a room, before a bay or an aisle. "flow": embers run through it
// lock: 1 = needs the key. from: a gate that opens only from this room; once open it stays open.
// bars: an iron screen. Rule: what lies further on is barred towards the shaft, so that nobody just jumps in from above. leap: this one is open on purpose, for whoever finds the jump
const WAYS = [
  [6, "n", 3, 3, -6, -6, "great"], [6, "n", 1, 5, -1, -1, "wide"], [7, "n", 1, 5, -1, -1, "wide"], [6, "w", 0, 0, -4, -4, "door"], [6, "e", 6, 6, -3, -2, "wide"], [7, "e", 6, 6, -4, -4, "door"], [7, "n", 7, 7, -4, -4, "look"],
  [6, "e", 9, 9, -3, -2, "arch"], [6, "e", 9, 9, 0, 0, "door"], [6, "e", 9, 9, 1, 1, "door"], [6, "e", 9, 9, 5, 5, "door"], [5, "e", 9, 9, 5, 5, "door"], [6, "w", 7, 7, 0, 1, "wide"], [5, "w", 7, 7, 4, 6, "wide"], [5, "n", 7, 8, 9, 9, "wide"],
  [4, "w", 7, 7, 13, 14, "wide"], [2, "s", 1, 3, 7, 7, "wide", { leap: true }], [3, "s", 1, 3, 7, 7, "wide", { leap: true }], [2, "e", 3, 3, 8, 8, "door"], [2, "w", -1, -1, 8, 8, "great"], [2, "n", 0, 0, 14, 14, "arch"], [2, "n", 2, 2, 14, 14, "arch"], [2, "n", 4, 5, 14, 14, "arch"],
  [2, "s", -3, -3, 6, 6, "gate"], [2, "w", -5, -5, 1, 5, "bars"], [1, "w", -5, -5, 1, 5, "bars"], [1, "n", -5, -1, 5, 5, "bars"], [2, "e", -1, -1, 4, 5, "look", { bars: true }], [1, "e", -1, -1, 1, 1, "look", { bars: true }], [1, "e", -1, -1, 5, 5, "gate", { from: "P" }], [1, "s", -4, -4, 1, 1, "door"], [1, "e", -3, -3, -3, -3, "door"],
  [0, "w", 0, 0, -4, -4, "bars"], [0, "w", 0, 0, -5, -5, "bars"], [0, "n", 0, 6, -1, -1, "wide", { bars: true }], [1, "n", 0, 6, -1, -1, "wide", { bars: true }], [0, "e", 8, 8, -4, -4, "great"], [0, "e", 8, 8, -7, -7, "door"], [1, "s", 3, 5, -9, -9, "arch"], [1, "s", 3, 5, -10, -10, "wide"], [1, "e", 5, 5, -11, -11, "door"], [0, "s", 9, 9, -8, -8, "door"],
  [1, "n", 9, 9, 0, 0, "great"], [1, "n", 8, 10, 5, 5, "arch"], [1, "w", 7, 7, 5, 5, "gate", { from: "H" }], [2, "e", 11, 11, 1, 1, "door"], [2, "s", 9, 9, 1, 1, "door"], [3, "w", 7, 7, 5, 5, "look", { bars: true }], [4, "w", 7, 7, 1, 1, "gate", { from: "H" }], [4, "w", 7, 7, 3, 4, "look", { bars: true }],
  [3, "w", 9, 9, -3, -3, "door"], [3, "s", 7, 7, -5, -5, "door"], [3, "w", 6, 6, -4, -4, "door"], [3, "w", 4, 4, -4, -4, "door"], [3, "w", 1, 1, -4, -4, "door"], [3, "n", -3, -3, 0, 0, "gate", { from: "z" }],
  [4, "e", -1, -1, 1, 1, "great", { lock: 1 }], [5, "e", -1, -1, 0, 2, "look", { bars: true }], [5, "n", -5, -5, 3, 3, "great"], [6, "n", -5, -4, 7, 7, "wide"], [6, "n", -6, -6, 12, 12, "door"], [6, "n", -3, -2, 12, 12, "arch"], [6, "w", -6, -6, 10, 10, "arch"], [6, "e", 0, 0, 9, 10, "wide"],
  [6, "s", 1, 1, 7, 7, "gate", { from: "F" }], [6, "s", 2, 5, 7, 7, "wide", { bars: true }], [7, "s", 1, 5, 7, 7, "wide"], [6, "e", 5, 5, 7, 11, "arch"], [6, "s", 6, 6, 7, 7, "look", { bars: true }], [6, "n", 2, 4, 11, 11, "wide"], [6, "e", 6, 6, 10, 10, "door"], [6, "w", 1, 1, 14, 14, "door"],
  [0, "e", 6, 6, 6, 6, "door"], [1, "n", 10, 10, 6, 6, "gate", { from: "H" }], [2, "w", 10, 10, 10, 10, "door"], [5, "n", 12, 12, 9, 9, "gate", { from: "c" }], [0, "w", 0, 0, 1, 1, "flow"], [0, "s", -2, -2, -2, -2, "flow", { dam: true }] ];

// light and walls by hand: storey, side, from-to along i, from-to along j, what hangs there. Few lights, and each has a job: it stands beside the way on, or on something worth seeing. Between them it stays dark.
// torch, flag, plain (nothing, but no window either), window (lit), niche (with a small statue)
// The footings of a causeway that once ran round the lake: stepping stones. Metres in the drawing: x, y, half its width, how far it is turned (degrees), how much higher than the others. An easy way round in the west and north, five narrow ones in the east, and one out in the middle, under the lantern. The last three belong to the drain under the great gate: one before its mouth, one in the bend, and the one from which one can clear the sluice before the pen
const STONES = [[2.2, 6.1, .8, -7], [-13.1, 7.1, .7, 0], [-12.2, -10.65, .75, 4, .05], [18, 6.4, .95, 8], [5.6, 18, .95, -6], [18, 30.4, .95, 5], [29.8, 32.4, .95, 11], [31.4, 7.4, .85, 14], [33.3, 12.7, .75, -9], [32.1, 18, .85, 6], [33.9, 23.1, .75, -12], [32.7, 28.2, .85, 9], [18, 18, 1.45, 45]];
const MARKS = [
  [6, "n", 2, 2, -6, -6, "torch"], [6, "n", 4, 4, -6, -6, "torch"], [6, "s", 2, 2, -7, -7, "flag"], [6, "s", 4, 4, -7, -7, "flag"], [6, "s", 3, 3, -7, -7, "plain"],
  [6, "s", 2, 2, -5, -5, "torch"], [6, "s", 4, 4, -5, -5, "torch"], [6, "s", 1, 1, -5, -5, "plain"], [6, "s", 5, 5, -5, -5, "plain"], [6, "w", 0, 0, -1, -1, "torch"], [6, "e", 6, 6, -1, -1, "torch"], [6, "n", 0, 0, -1, -1, "plain"], [6, "n", 6, 6, -1, -1, "plain"], [7, "n", 0, 0, -1, -1, "flag"], [7, "n", 6, 6, -1, -1, "flag"], [7, "w", 0, 0, -3, -1, "flag"], [7, "e", 6, 6, -3, -1, "flag"], [7, "s", 3, 3, -5, -5, "window"], [7, "s", 1, 1, -5, -5, "window"], [7, "s", 5, 5, -5, -5, "window"], [7, "s", 2, 2, -5, -5, "torch"], [7, "s", 4, 4, -5, -5, "torch"],
  [6, "e", 9, 9, -1, -1, "torch"], [6, "e", 9, 9, 3, 3, "torch"], [6, "e", 9, 9, 6, 6, "torch"], [6, "w", 7, 7, -1, -1, "flag"], [6, "s", 9, 9, -3, -3, "torch"], [6, "s", 8, 8, -3, -3, "flag"], [6, "s", 10, 10, -3, -3, "plain"], [7, "e", 9, 9, -1, 2, "window"], [6, "n", 7, 8, 9, 9, "window"], [6, "n", 10, 11, 9, 9, "window"], [6, "e", 12, 12, 8, 8, "window"], [5, "e", 9, 9, 4, 4, "torch"], [5, "e", 9, 9, 6, 6, "torch"], [5, "n", 9, 9, 9, 9, "torch"], [5, "n", 11, 11, 9, 9, "flag"], [5, "e", 12, 12, 8, 8, "torch"], [5, "w", 7, 7, 8, 8, "plain"],
  [5, "e", 8, 8, 10, 10, "torch"], [4, "e", 8, 8, 13, 13, "torch"], [4, "n", 7, 8, 14, 14, "plain"],
  [4, "e", 6, 6, 11, 11, "torch"], [4, "e", 6, 6, 8, 8, "torch"], [3, "e", 6, 6, 9, 9, "torch"], [2, "w", -1, -1, 7, 7, "torch"], [2, "w", -1, -1, 9, 9, "torch"], [2, "w", -1, -1, 10, 14, "plain"], [2, "n", 0, 0, 15, 15, "plain"], [2, "n", 2, 2, 15, 15, "plain"], [2, "n", 4, 5, 15, 15, "plain"], [3, "w", -1, -1, 8, 8, "flag"], [3, "n", 2, 2, 14, 14, "plain"], [4, "n", 1, 3, 14, 14, "window"], [3, "w", -1, -1, 9, 14, "plain"], [3, "w", -1, -1, 7, 7, "plain"], [3, "s", -1, -1, 7, 7, "plain"], [3, "n", 4, 6, 14, 14, "plain"], [3, "e", 6, 6, 10, 10, "plain"], [3, "e", 6, 6, 12, 14, "plain"],
  [5, "w", 7, 7, 7, 7, "torch"],
  [1, "s", -5, -5, 1, 1, "torch"], [1, "s", -3, -3, 1, 1, "torch"], [2, "n", -2, -2, 5, 5, "torch"], [2, "s", -3, -3, 1, 1, "torch"], [3, "s", -2, -2, 1, 1, "torch"], [3, "w", -5, -5, 2, 5, "plain"], [1, "w", -4, -4, -2, -2, "torch"],
  [1, "w", -2, -2, -5, -5, "torch"], [1, "s", -1, -1, -9, -9, "torch"], [1, "w", -2, -2, -7, -7, "flag"], [1, "w", -2, -2, -9, -9, "flag"], [0, "e", 8, 8, -3, -3, "torch"], [0, "e", 8, 8, -5, -5, "torch"], [1, "e", 8, 8, -5, -3, "flag"], [0, "w", 0, 0, -3, -3, "torch"], [0, "w", 0, 0, -6, -6, "torch"], [0, "s", 3, 3, -9, -9, "flag"], [0, "s", 5, 5, -9, -9, "flag"], [0, "s", 4, 4, -9, -9, "plain"], [2, "s", 3, 5, -10, -10, "flag"],
  [1, "s", 3, 5, -12, -12, "flag"], [1, "w", 3, 3, -11, -11, "torch"],
  [0, "e", 10, 10, -4, -4, "torch"], [1, "n", 10, 10, 0, 0, "torch"], [1, "w", 9, 9, -1, -1, "niche"], [1, "e", 10, 10, -1, -1, "plain"],
  [1, "w", 7, 7, 1, 4, "plain"], [1, "e", 11, 11, 1, 5, "plain"], [1, "n", 7, 7, 5, 5, "plain"], [1, "n", 11, 11, 5, 5, "plain"], [1, "n", 8, 9, 6, 6, "plain"], [1, "e", 10, 10, 7, 7, "torch"], [2, "e", 10, 10, 10, 10, "torch"], [3, "n", 10, 10, 13, 13, "torch"], [4, "e", 13, 13, 13, 13, "torch"], [5, "s", 13, 13, 10, 10, "torch"], [2, "w", 8, 8, 10, 10, "plain"], [2, "s", 8, 8, 1, 1, "plain"], [2, "s", 10, 11, 1, 1, "plain"], [3, "n", 7, 11, 5, 5, "plain"], [4, "s", 7, 7, 1, 1, "torch"], [4, "s", 8, 11, 1, 1, "plain"], [4, "e", 11, 11, 1, 2, "plain"], [2, "s", 7, 7, 1, 1, "torch"],
  [5, "w", -5, -5, 4, 4, "torch"], [6, "w", -5, -5, 7, 7, "torch"],
  [6, "e", 0, 0, 8, 8, "plain"], [6, "e", 0, 0, 11, 11, "plain"], [6, "s", -6, -6, 8, 8, "torch"], [6, "s", -3, -3, 8, 8, "flag"], [6, "s", -1, -1, 8, 8, "flag"], [7, "n", -6, 0, 12, 12, "flag"], [7, "s", -6, 0, 8, 8, "plain"], [6, "n", -3, -2, 13, 13, "plain"], [6, "w", -7, -7, 10, 10, "plain"], [6, "n", -1, -1, 12, 12, "torch"], [6, "n", -5, -4, 12, 12, "plain"], [6, "n", 0, 0, 12, 12, "plain"],
  [6, "n", 1, 1, 11, 11, "torch"], [6, "n", 5, 5, 11, 11, "torch"], [7, "n", 1, 1, 11, 11, "flag"], [7, "n", 5, 5, 11, 11, "flag"], [6, "w", 1, 1, 7, 8, "flag"], [6, "w", 1, 1, 11, 11, "plain"], [6, "e", 6, 6, 8, 8, "torch"], [6, "e", 6, 6, 9, 9, "flag"], [7, "w", 1, 1, 7, 11, "flag"], [7, "e", 5, 5, 7, 11, "flag"] ];

const rng = s => { s = (s*2654435761 ^ 0x9e3779b9) >>> 0; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; }; };
const CLIMB = { "^": "n", ">": "e", v: "s", "<": "w" };
const wrong = (...a) => { throw new Error("stronghold: " + a.join(" ")); };

export function plan(seed, depth) {
  const P = { seed, depth, cells: new Map(), rooms: [], doors: [], arches: [], stairs: [], opens: new Set(), parts: [], asked: seed, tries: 1 };
  const at = (i, j, k) => P.cells.get(key(i, j, k)), next = (c, d) => at(c.i + DIRS[d][0], c.j + DIRS[d][1], c.k), r = rng(seed*7919 + depth*104729 + 3);

  // ---------------- the cells
  const raw = [];
  for (const [k, i0, j1, text] of SHEETS) text.replace(/^\n/, "").split("\n").forEach((line, y) => { for (let x = 0; x*3 < line.length; x++) { const [who, what, gap] = line.slice(x*3, x*3 + 3).padEnd(3); if (who === " ") { if (what !== " " || gap !== " ") wrong("crooked line on storey", k, JSON.stringify(line)); continue; } if (gap !== " ") wrong("crooked line on storey", k, JSON.stringify(line)); raw.push([i0 + x, j1 - y, k, who, what]); } });
  const flip = r() < .5, turned = i => flip ? 6 - i : i, side = d => flip && (d === "e" || d === "w") ? OPP[d] : d;      // half of them are mirrored
  const parts = new Map(Object.entries(PARTS).map(([id, [theme, name]], n) => { const p = { id: n, theme, name, rooms: [] }; P.parts.push(p); return [id, p]; })), byLetter = new Map(), marks = new Map();
  for (const [i0, j, k, who, what] of raw) {
    const i = turned(i0), id = key(i, j, k), def = ROOMS[who] ?? wrong("no room called", who); if (P.cells.has(id)) wrong("two rooms want", i0, j, k, who, P.rooms[P.cells.get(id).r].letter);
    let q = who === "x" ? null : byLetter.get(who); if (!q) { q = { id: P.rooms.length, letter: who, ...def, cells: [], part: parts.get(def.part).id }; if (flip && q.turn !== undefined && q.turn & 1) q.turn = q.turn + 2 & 3; P.rooms.push(q); byLetter.set(who, q); P.parts[q.part].rooms.push(q.id); }
    const c = { i, j, k, r: q.id, f: what === "." ? 1 : what === "=" ? 2 : what === "~" ? 3 : 0 }; if ("^>v<*".includes(what)) c.stair = true; else if (!".=~o".includes(what)) wrong("what is", what, "at", i0, j, k); P.cells.set(id, c); q.cells.push(c); marks.set(id, what); }
  for (const c of P.cells.values()) if (c.f === 1 && at(c.i, c.j, c.k - 1)?.r === c.r) c.f = 2;      // a floor over a part of the same room is a slab

  // ---------------- the measures of the rooms. ox, oy: the place in the room as whoever comes in through its front sees it, x to the right, y away from them
  for (const q of P.rooms) { const I = q.cells.map(c => c.i), J = q.cells.map(c => c.j), K = q.cells.map(c => c.k), n = q.turn ??= 0; q.i = Math.min(...I); q.j = Math.min(...J); q.k = Math.min(...K); q.w = Math.max(...I) - q.i + 1; q.d = Math.max(...J) - q.j + 1; q.h = Math.max(...K) - q.k + 1; q.big = q.h > 1; const w = n & 1 ? q.d : q.w, d = n & 1 ? q.w : q.d; for (const c of q.cells) { const x = c.i - q.i, y = c.j - q.j; [c.ox, c.oy] = n === 0 ? [x, y] : n === 1 ? [w - 1 - y, x] : n === 2 ? [w - 1 - x, d - 1 - y] : [y, d - 1 - x]; } }

  // ---------------- stairs: signs that stand side by side are one stair
  const done = new Set(); for (const [id, what] of marks) { const d0 = CLIMB[what]; if (!d0 || done.has(id)) continue; const d = side(d0), c = P.cells.get(id), [x, y] = DIRS[d], same = e => e && e.r === c.r && marks.get(key(e.i, e.j, e.k)) === what && !done.has(key(e.i, e.j, e.k)); let low = c; for (let e; same(e = at(low.i - x, low.j - y, low.k)); low = e); const left = (e, n) => at(e.i - y*n, e.j + x*n, e.k); while (same(left(low, 1))) low = left(low, 1); let n = 0; for (let e = low; same(e); e = left(e, -1)) n++;
    for (let m = 0; m < n; m++) for (const u of [0, 1]) { const e = left(at(low.i + x*u, low.j + y*u, low.k) ?? wrong("a short stair at", id), -m); if (!same(e)) wrong("a crooked stair at", id); if (marks.get(key(e.i, e.j, e.k + 1)) !== "*") wrong("no air over the stair at", e.i, e.j, e.k); done.add(key(e.i, e.j, e.k)); if (at(e.i, e.j, e.k - 1)?.r === e.r) e.rise = true; }
    const q = P.rooms[c.r], foot = at(low.i - x, low.j - y, low.k), head = at(low.i + 2*x, low.j + 2*y, low.k + 1); for (let m = 0; m < n; m++) for (const e of [left(foot ?? low, -m), left(head ?? low, -m)]) if (!e?.f || e.r !== c.r) wrong("the stair at", id, "leads nowhere"); P.stairs.push({ i: low.i, j: low.j, k: low.k, d, kind: q.path ? "tunnel" : "open", r: c.r, wide: n, ...(q.kind === "nave" ? { nave: true } : {}) }); }

  // ---------------- doors and openings
  const floor = c => c && (c.f === 1 || c.f === 2) && !c.stair;
  for (const [k, d0, i0, i1, j0, j1, kind, more] of WAYS) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const d = side(d0), c = at(turned(i), j, k), n = c && next(c, d); if (kind === "arch") { if (!n || c.r !== n.r) wrong("no room for an arch at", i, j, k, d0); P.arches.push({ i: c.i, j: c.j, k, d }); continue; } if (!c || !n || c.r === n.r) wrong("no way at", i, j, k, d0, kind, P.rooms[c?.r]?.letter, P.rooms[n?.r]?.letter);
    if (kind === "flow") { if (c.f !== 3 || n.f !== 3) wrong("nothing flows at", i, j, k, d0); P.doors.push({ i: c.i, j: c.j, k, d, kind: "door", a: c.r, b: n.r, fall: true, hot: true, ...more }); continue; }
    if (kind !== "wide" && kind !== "look" && (!floor(c) || !floor(n))) wrong("a door into the air at", i, j, k, d0, kind); const { from, ...rest } = more ?? {}, back = from && (byLetter.get(from) ?? wrong("no room called", from)).id; if (from && back !== c.r && back !== n.r) wrong("the gate at", i, j, k, d0, "is not one of room", from);
    P.doors.push({ i: c.i, j: c.j, k, d, kind, a: c.r, b: n.r, ...(kind === "wide" && !(floor(c) && floor(n)) ? { fall: true } : {}), ...rest, ...(from ? { shortcut: true, back } : {}) }); }
  // a passage is only open along its own way
  for (const q of P.rooms) if (q.path) for (const c of q.cells) if (!c.stair) for (const d of ["n", "e"]) { const n = next(c, d); if (n && n.r === c.r && !n.stair) P.opens.add([key(c.i, c.j, c.k), key(n.i, n.j, n.k)].sort().join("|")); }

  // ---------------- who can get where. Areas are floors that hang together within a room
  const doorAt = new Map(); for (const o of P.doors) doorAt.set(key(o.i, o.j, o.k) + o.d, o); let areas = 0;
  for (const q of P.rooms) for (const c of q.cells) { if (!floor(c) || c.a !== undefined) continue; const L = [c]; c.a = areas; for (const e of L) for (const d of DN) { const n = next(e, d); if (floor(n) && n.r === e.r && n.a === undefined) { n.a = areas; L.push(n); } } areas++; }
  // ties: from an area to an area. A gate that opens from one side only is a tie one way. fall = over the edge into the shaft: down to every bridge below, and to the landing in the embers
  const ties = [], tie = (a, b, o, one) => { ties.push([a, b, o]); if (!one) ties.push([b, a, o]); };
  for (const s of P.stairs) { const [x, y] = DIRS[s.d]; tie(at(s.i - x, s.j - y, s.k).a, at(s.i + 2*x, s.j + 2*y, s.k + 1).a, s); }
  for (const o of P.doors) if (o.kind !== "look" && !o.fall) { const c = at(o.i, o.j, o.k), n = next(c, o.d); if (o.shortcut) o.back === c.r ? tie(c.a, n.a, o, true) : tie(n.a, c.a, o, true); else tie(c.a, n.a, o); }
  const deep = byLetter.get("@"), decks = deep.cells.filter(c => c.f === 2), landing = deep.cells.find(c => c.k === 0 && c.f === 1), over = new Map(decks.map(c => [c.a, c.k])); for (const o of P.doors) if (o.fall && !o.hot && !o.bars) for (const c of [at(o.i, o.j, o.k), next(at(o.i, o.j, o.k), o.d)]) if (floor(c)) over.set(c.a, Math.max(over.get(c.a) ?? 0, c.k));
  for (const [a, k] of over) { for (const c of [landing, ...decks]) if (c.k < k && c.a !== a) tie(a, c.a, { fall: true }, true); for (const o of P.doors) if (o.leap && o.k <= k) tie(a, (floor(at(o.i, o.j, o.k)) ? at(o.i, o.j, o.k) : next(at(o.i, o.j, o.k), o.d)).a, { fall: true }, true); }
  const reach = (from, skip) => { const D = Array(areas).fill(Infinity), L = [from], via = []; D[from] = 0; for (const a of L) for (const [u, v, o] of ties) if (u === a && D[v] === Infinity && !skip(o)) { D[v] = D[u] + 1; via[v] = u; L.push(v); } return { D, via }; };
  const area = letter => byLetter.get(letter).cells.find(c => c.a !== undefined).a, first = byLetter.get("V"), last = byLetter.get("E"), lock = P.doors.find(o => o.lock), way = reach(area("V"), o => o.fall), before = reach(area("V"), o => o.fall || o === lock), jumped = reach(area("V"), o => o === lock);
  const own = []; for (const c of P.cells.values()) if (c.a !== undefined) own[c.a] = c.r; const names = L => [...new Set(L.map(a => P.rooms[own[a]].letter))].join(" "), all = [...Array(areas).keys()];
  { const lost = all.filter(a => way.D[a] === Infinity); if (lost.length) wrong("no way leads to", names(lost)); if (before.D[area("E")] !== Infinity) wrong("the lock can be passed by"); if (before.D[area("O")] === Infinity) wrong("the key lies behind its own lock");
    const cheat = all.filter(a => before.D[a] === Infinity && jumped.D[a] < Infinity); if (cheat.length) wrong("one can fall past the lock into", names(cheat)); for (const a of [landing.a, ...decks.map(c => c.a)]) if (reach(a, o => o === lock).D[area("V")] === Infinity) wrong("whoever falls never gets out"); }
  P.path = []; for (let a = area("E"); a !== undefined; a = way.via[a]) if (P.path[0] !== own[a]) P.path.unshift(own[a]); P.far = Object.fromEntries(P.rooms.map(q => [q.id, Math.min(99, ...q.cells.filter(c => c.a !== undefined).map(c => way.D[c.a]))])); P.lock = { door: lock, key: byLetter.get("O").id }; P.start = first.id; P.goal = last.id;
  // ---------------- nobody jumps in from above. From every opening and every bridge: where does one come down with a run and a jump? Never in a room more than one further on, unless the drawing calls it a leap
  { const out = []; for (const o of P.doors) if ((o.fall && !o.hot || o.kind === "look") && [o.a, o.b].includes(deep.id)) { const [x, y] = DIRS[o.d], h = o.kind === "wide" ? 2.1 : 1.3, L = [-h, 0, h].map(u => [o.i*6 + 3*x + y*u, o.j*6 + 3*y + x*u]); out.push({ r: o.a === deep.id ? o.b : o.a, k: o.k, L, o }); }
    for (const c of decks) out.push({ r: deep.id, k: c.k, a: c.a, L: [-2, 0, 2].flatMap(u => [-2, 0, 2].map(v => [c.i*6 + u, c.j*6 + v])) });
    const far = h => h < -1.5 ? -1 : 6.4*(7.28 + Math.sqrt(53 + 35.2*h))/17.6 + .3, step = r => P.path.indexOf(r), leap = (p, q) => { const R = far(p.k*6 + 1.12 - q.k*6 - (q.o?.kind === "look" ? 1.12 : 0)); return p !== q && !p.o?.bars && !q.o?.bars && p.L.some(([x, y]) => q.L.some(([X, Y]) => Math.hypot(X - x, Y - y) < R)); };
    for (const p of out) if (p.r !== deep.id && !p.o.bars) { const L = [p], seen = new Set(L); for (const e of L) for (const q of out) if (!seen.has(q) && leap(e, q)) { seen.add(q); if (q.r === deep.id) L.push(q); else if (step(q.r) > step(p.r) + 1 && !q.o.leap) wrong("from room", P.rooms[p.r].letter, "one can jump into room", P.rooms[q.r].letter, "on storey", q.k); }
      for (const e of L) for (const [a, b, o] of e.r === deep.id ? ties : []) if (a === e.a && !o.fall && o !== lock && step(own[b]) > step(p.r) + 1) wrong("from room", P.rooms[p.r].letter, "one can jump onto the bridge on storey", e.k, "and walk into room", P.rooms[own[b]].letter); } }
  for (const q of P.rooms) { if (q.ring) q.ring = { i: turned(q.ring[0]), j: q.ring[1] }; if (q.columns) q.columns = new Set(q.columns.map(([i, j]) => (flip ? 5 - i : i) + "," + j)); }
  P.marks = []; for (const [k, d0, i0, i1, j0, j1, what] of MARKS) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const d = side(d0), c = at(turned(i), j, k), n = c && next(c, d); if (!c || n?.r === c.r || doorAt.has(key(c.i, c.j, k) + d) || n && doorAt.has(key(n.i, n.j, k) + OPP[d])) wrong("no wall for a", what, "at", i, j, k, d0); P.marks.push({ i: c.i, j: c.j, k, d, what, r: c.r }); }
  P.stones = STONES.map(([x, y, L, a, up = 0]) => { const c = at(turned(Math.round(x/6)), Math.round(y/6), 0); if (c?.f !== 3) wrong("a stepping stone that does not lie in the embers at", x, y); return { r: c.r, x: flip ? 36 - x : x, y, L, up, a: (flip ? -a : a)*Math.PI/180 }; });
  P.flip = flip; P.city = { A: 7, K: 8 }; P.lantern = { i: 3, j: 3, k0: 5, k1: 7, top: 8, z: 33.4 }; P.stronghold = true;
  return P; }
