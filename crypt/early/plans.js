// plans.js   the early dungeons as drawings in metres: x right, y away, z up. A place is an outline, a way is a line with a width. shell.js makes rock and rooms of it, dress of each theme what stands in there.
// Heights: the lowest floor lies at 0. A way may only turn where it is level, and a slope must end at least .8 m before a room (shell.js checks both).
const ring = (x, y, r, n = 18) => Array.from({ length: n }, (_, i) => [x + r*Math.cos((i + .5)/n*Math.PI*2), y + r*Math.sin((i + .5)/n*Math.PI*2)]);
import { ragged } from "./cut.js"; const bays = (x, w, d, y0, y1, L) => { const side = s => L.filter(b => b[0] === s).map(b => b[1]).sort((a, b) => s*(a - b)), o = [[-x, y0], [x, y0]]; for (const y of side(1)) o.push([x, y - w], [x + d, y - w], [x + d, y + w], [x, y + w]); o.push([x, y1], [-x, y1]); for (const y of side(-1)) o.push([-x, y + w], [-x - d, y + w], [-x - d, y - w], [-x, y - w]); return o; }, ROW = [[-1, 13], [1, 14.8], [-1, 16.6], [1, 18.4], [-1, 20.2], [1, 22]];
/** what a visit can be like: the same place, but not as one left it. The dice of the visit choose one (build.js), `mood=` in the address forces one. {} = as drawn.
 light = the colour of the shadows (names of districts.js); shine = the colour of the mushrooms; glow = more of them; webs, roots = more of them; moods = what the rooms hold; out = how many ways are without lanterns; dimmed = how many lanterns in the rooms are out; vein = ore in every wall */
const VIOLET = { col: [.74, .52, 1], tone: [1.5, 1.1, 2.0] }, GREEN = { col: [.55, 1, .42], tone: [1.1, 1.95, .9] }, AMBER = { col: [1, .66, .28], tone: [2.0, 1.35, .6] };
export const MOODS = {
  crypt: { old: {}, webbed: { name: "The Webbed Crypts", light: "hall", webs: 4, glow: -1 }, glowing: { name: "The Glowing Crypts", light: "archive", shine: VIOLET, glow: 2 }, overgrown: { name: "The Overgrown Crypts", light: "cells", shine: GREEN, glow: 1, roots: 5, moods: ["fallen", "urns", "urns", "coffins"] }, broken: { name: "The Broken Crypts", moods: ["fallen", "fallen", "fallen", "bones"], roots: 2 } },
  barrow: { old: {}, glowing: { name: "The Glowing Hill", light: "archive", shine: VIOLET, glow: 2 }, overgrown: { name: "The Overgrown Hill", light: "cells", shine: GREEN, glow: 1, roots: 5 }, bones: { name: "The Hill of Bones", shine: AMBER, moods: ["bones", "bones", "bones", "cell"] } },
  mine: { old: {}, silent: { name: "The Silent Mine", dark: true, light: "vault", out: .9, dimmed: .8, glow: 2, moods: ["fallen", "fallen", "seam", "store"] }, rich: { name: "The Rich Seam", light: "foundry", vein: true, moods: ["seam", "seam", "seam", "store"] } },
  cellar: { old: {}, forgotten: { name: "The Forgotten Cellars", dark: true, light: "cells", dimmed: .6, webs: 3, glow: 1, shine: GREEN }, robbed: { name: "The Robbed Cellars", light: "hall", dimmed: .4, robbed: true } } };
export const PLACES = {
  // the smallest and plainest of all: one way in, three rooms, no way to get lost. bays = the graves in the walls (side, middle), kinds = what is left in each
  crypt: { levels: [1, 5], gate: true,      /* one comes in through a gate and down a staircase, so floor 1 has stairs up like all the others */
    dead: true, dark: true, ringed: true, next: "cellar", graves: true, floors: { pitch: 24.5, rooms: [15, 18], far: 8, last: .62, deep: 5, chests: 2 }, called: "the crypts", name: "The Churchyard Crypt", short: "The Old Crypts", sheet: "crypt", light: "vault", wobble: 0, lean: 0, sharp: true, flat: true, level: true, fine: .25, tint: [1.12, 1.12, 1.10],
    rooms: [
      { id: "porch", name: "Under the Chapel Floor", poly: [[-3.7, -4.6], [2.6, -4.6], [2.6, 2.4], [-3.7, 2.4]], z: 2.6, h: 3.7, spring: 2.85, dome: 1.9, holes: [ragged(-1.95, -2.5, .92, 1)] },
      { id: "row", name: "The Narrow Row", poly: bays(1.7, 1.15, .95, 10, 25, ROW), z: 1.3, h: 3.6, spring: 2.85, dome: 1.5, bays: ROW, kinds: ["full", "bones", "broken", "fallen", "urns", "full"], holes: [ragged(1.9, 18.4, .62, 2)] },
      { id: "coffins", name: "The Coffin Room", poly: [[-5, 28], [5, 28], [5, 37], [-5, 37]], z: 1.3, h: 4.3, spring: 2.95, dome: 2.8, wall: "names", holes: [ragged(1.6, 31.4, .85, 3)] },
      { id: "tomb", name: "The Last Tomb", poly: [[12, 29], [18, 29], [20.4, 31.4], [20.4, 35.6], [18, 38], [12, 38]], z: 0, h: 4.9, spring: 3.05, dome: 3.4, holes: [ragged(17.2, 33.5, .80, 5)] } ],
    ways: [
      { id: "down", w: 2.6, h: 2.8, spring: 1.7, steps: true, pts: [[0, 1.4, 2.6], [0, 3.5, 2.6], [0, 7, 1.3], [0, 11, 1.3]] },
      { id: "on", w: 2.4, h: 2.75, spring: 1.7, pts: [[0, 24, 1.3], [0, 29, 1.3]] },
      { id: "last", w: 2.6, h: 2.8, spring: 1.7, steps: true, pts: [[4, 33.5, 1.3], [6.5, 33.5, 1.3], [10, 33.5, 0], [13, 33.5, 0]] } ],
    start: [0, .9, 2.6, 0] },
  mine: { levels: [10, 15], dim: .85, floors: { last: .75, loops: 1, loop: .2, blind: 3, shape: "cave", pitch: 23, room: [5, 6.4], hall: [7, 8], way: [3.5, 3.9], wayH: 3.5, stair: [4.0, 3.6, 2.2], into: 2.2, near: 1.95, rails: .55, moods: ["seam", "seam", "store", "camp", "fallen"] }, name: "The Copper Hole", sheet: "mine", light: "quarter", wobble: .34, tint: [1.24, 1.25, 1.27],
    rooms: [
      { id: "pit", name: "The Ladder Pit", poly: [[-4.2, -5], [2.8, -5.6], [5, -1.6], [4.2, 3.4], [0, 4.6], [-4.6, 2.6]], z: 3.0, h: 5.0, spring: 3.35 },
      { id: "store", name: "The Tally Room", poly: [[-17, 17], [-10.4, 16], [-8.2, 19], [-8.6, 24], [-13, 25.6], [-17.4, 23]], z: 1.9, h: 4.5, spring: 3.3 },
      { id: "hall", name: "The Green Seam", poly: [[1, 36], [7, 31.6], [16, 31], [22, 35], [23, 43], [18, 49.4], [9, 50.4], [2, 46]], z: 1.0, h: 7.6, dome: 5.2, posts: [[13.6, 41.4, 1.55]], wall: "vein" },
      { id: "camp", name: "The Diggers' Rest", poly: [[-17.4, 37], [-11, 35.4], [-7.6, 39], [-8.4, 45], [-14, 46.6], [-18, 43]], z: 1.0, h: 4.7, spring: 3.3 },
      { id: "deep", name: "The Deep Seam", poly: [[37, 34], [45, 32], [51, 37], [50.4, 46], [43, 49], [36, 45]], z: 0, h: 6.4, dome: 4.6, wall: "vein" } ],
    ways: [
      { id: "main", w: 4.2, h: 3.7, rails: true, pts: [[0, 3, 3.0], [0, 7.5, 3.0], [0, 18, 1.9], [0, 21, 1.9], [4.5, 25.5, 1.9], [5.9, 26.9, 1.9], [8.8, 29.8, 1.0], [11, 32, 1.0]] },
      { id: "tally", w: 3.7, h: 3.4, pts: [[0, 20.4, 1.9], [-10, 20.4, 1.9]] },
      { id: "back", w: 3.5, h: 3.3, pts: [[-13, 24, 1.9], [-13, 27, 1.9], [-13, 33, 1.0], [-13, 37, 1.0]] },
      { id: "bed", w: 3.6, h: 3.3, pts: [[-9.5, 41, 1.0], [-3, 42.4, 1.0], [4, 41, 1.0]] },
      { id: "down", w: 4.2, h: 3.7, rails: true, pts: [[20.5, 39, 1.0], [25, 39, 1.0], [33.5, 39, 0], [38.5, 39, 0]] },
      { id: "blind", w: 3.4, h: 3.2, pts: [[45, 47, 0], [45, 53, 0], [41, 57, 0]] } ],
    start: [.3, -2.2, 3.0, 0] },
  barrow: { levels: [15, 20], dead: true, dark: true, floors: { hub: true, last: .5, loops: 3, loop: .5, shape: "round", pitch: 19, room: [4.2, 5.6], hall: [6.6, 7.4], way: [3.0, 3.2], wayH: 3.15, stair: [3.4, 3.25, 2.0], into: 2.4, near: 1.8, moods: ["cell", "bones", "urns", "fallen"] }, name: "The Hollow Hill", sheet: "barrow", light: "vault", wobble: .15, lean: .34, tint: [1.22, 1.22, 1.20],
    rooms: [
      { id: "court", name: "The Mouth of the Hill", poly: [[-4.4, -4], [0, -5.2], [4.4, -4], [5, -.4], [2.8, 3], [-2.8, 3], [-5, -.4]], z: 1.6, h: 4.4, spring: 3.1, holes: [ragged(-1.5, -2.0, .85, 2)] },
      { id: "round", name: "The Ring Under the Hill", poly: ring(0, 24, 7.3), z: .8, h: 8.6, spring: 3.4, dome: 7.3, wall: "mark", holes: [ragged(-.4, 24.5, 1.05, 4)] },
      { id: "west", name: "The Cold Cell", poly: ring(-12.4, 24, 3.1), z: .8, h: 4.4, spring: 2.8, dome: 3 },
      { id: "east", name: "The Empty Cell", poly: ring(12.4, 24, 3.1), z: .8, h: 4.4, spring: 2.8, dome: 3 },
      { id: "bones", name: "The Bone Room", poly: ring(12.6, 40, 4.3), z: 0, h: 4.9, spring: 3.0, dome: 4.2, holes: [ragged(13.4, 40.6, .55, 6)] },
      { id: "long", name: "The Sleeper's Hall", poly: [[-4.8, 40], [4.8, 40], [5, 52], [3.2, 56], [0, 57.2], [-3.2, 56], [-5, 52]], z: 0, h: 6.0, spring: 3.2, dome: 4.6, wall: "mark", holes: [ragged(.2, 52.6, .85, 8)] } ],
    ways: [
      { id: "pass", w: 3.3, h: 3.3, pts: [[0, 2, 1.6], [0, 5, 1.6], [0, 13, .8], [0, 18, .8]] },
      { id: "wayw", w: 3.0, h: 3.1, pts: [[-6, 24, .8], [-11, 24, .8]] },
      { id: "waye", w: 3.0, h: 3.1, pts: [[6, 24, .8], [11, 24, .8]] },
      { id: "back", w: 3.3, h: 3.3, pts: [[0, 30, .8], [0, 32.5, .8], [0, 38, 0], [0, 41.5, 0]] },
      { id: "crawl", w: 2.9, h: 3.0, pts: [[12.4, 26, .8], [12.4, 28.5, .8], [12.4, 34, 0], [12.4, 37, 0]] },
      { id: "bend", w: 3.0, h: 3.0, pts: [[9.6, 41.6, 0], [6.6, 44.6, 0], [3.6, 45, 0]] } ],
    start: [0, -2.4, 1.6, 0] },
  cellar: { levels: [6, 10], dim: .78, ringed: true, floors: { rooms: [13, 16], far: 7, chests: 2, last: .25, halls: .5, exits: 3, loops: 6, loop: .85, slope: .3, shape: "box", pitch: 19, room: [4.3, 5.7], hall: [5.6, 6.3], way: [3.0, 3.0], wayH: 3.05, spring: 1.75, stair: [3.5, 3.1, 1.6], into: 1, side: 2.2, near: 1.7, moods: ["casks", "casks", "store", "pantry", "cooper"] }, called: "the cellars", name: "The Brewer's Cellars", sheet: "cellar", light: "quarter", wobble: 0, lean: 0, sharp: true, flat: true, fine: .25, tint: [1.32, 1.32, 1.30],
    rooms: [
      { id: "foot", name: "The Barrel Slide", poly: [[-3.4, -3.4], [3.4, -3.4], [3.4, 3.4], [-3.4, 3.4]], z: 1.4, h: 4.3, spring: 3.25, dome: 2.4, wall: "plain" },
      { id: "hall", name: "The Long Cellar", poly: [[-6.2, 13], [6.2, 13], [6.2, 34], [-6.2, 34]], z: 0, h: 5.5, spring: 3.35, dome: 2.4, posts: [[-2.5, 17, .46], [2.5, 17, .46], [-2.5, 23.5, .46], [2.5, 23.5, .46], [-2.5, 30, .46], [2.5, 30, .46]] },
      { id: "store", name: "The Dry Store", poly: [[-18, 16], [-10, 16], [-10, 24.6], [-18, 24.6]], z: 0, h: 4.4, spring: 3.25, dome: 2.4, wall: "plain" },
      { id: "pantry", name: "The Cold Pantry", poly: [[10, 13.6], [17.4, 13.6], [17.4, 21.4], [10, 21.4]], z: 0, h: 4.4, spring: 3.25, dome: 2.4, wall: "plain" },
      { id: "coop", name: "The Cooper's Corner", poly: [[10, 26], [20, 26], [20, 34], [10, 34]], z: 0, h: 4.8, spring: 3.3, dome: 2.8 },
      { id: "press", name: "The Press Room", poly: ring(-13, 42, 5.6, 8), z: 0, h: 6.0, spring: 3.4, dome: 5.0 } ],
    ways: [
      { id: "slide", w: 3.0, h: 3.05, spring: 1.75, pts: [[0, 2, 1.4], [0, 4.6, 1.4], [0, 10.4, 0], [0, 14, 0]] },
      { id: "wayw", w: 3.0, h: 3.05, spring: 1.75, pts: [[-5, 20.3, 0], [-11.4, 20.3, 0]] },
      { id: "wayp", w: 3.0, h: 3.05, spring: 1.75, pts: [[5, 18.7, 0], [11.4, 18.7, 0]] },
      { id: "wayc", w: 3.0, h: 3.05, spring: 1.75, pts: [[5, 30.2, 0], [11.4, 30.2, 0]] },
      { id: "round", w: 3.0, h: 3.05, spring: 1.75, pts: [[13.6, 20, 0], [13.6, 27.4, 0]] },
      { id: "north", w: 3.0, h: 3.05, spring: 1.75, pts: [[0, 33, 0], [0, 42, 0], [-9, 42, 0]] } ],
    start: [0, -1.6, 1.4, 0] },
};
