// The island advances one whole 4 ms tick at a time. A command may group
// consecutive identical ticks for the wire, but cannot change their duration.
import { step, UNIT, MAX_UNITS, foresee, PART } from "./move.js";

export const QUANTUM = Math.round(PART / UNIT);
export const SECONDS = PART;
export const LIMIT = Math.floor(MAX_UNITS / QUANTUM) * QUANTUM;

export function advance(S, command, map, afterTick) {
  if (!(command.n > 0) || command.n % QUANTUM) throw new RangeError("Incomplete movement tick");
  const { f, s, jump, walk, turn } = command;
  const tick = { f, s, jump, walk, turn, n: QUANTUM };
  let touch = null;
  for (let left = command.n; left > 0; left -= QUANTUM) {
    step(S, tick, map);
    afterTick?.(command.n - left + QUANTUM);
    if (S.touch) {
      touch = S.touch;
      touch.ago += (left - QUANTUM) * UNIT;
    }
  }
  // With Space held the next tick can be airborne again. Keep the contact
  // for the landing pose and the time-stamped sample other players receive.
  S.touch = touch;
}

// Do the detailed prediction once per flight. Only an exact match to a
// previously predicted tick can reuse it. A change of impulse, a correction
// or a fresh jump falls back to the full contact query.
const forecasts = new WeakMap();
export function landing(S, map) {
  if (!map.travel) return foresee(S, map, true);
  if (!S.air) return undefined;
  const cache = forecasts.get(S);
  if (cache?.map === map) {
    for (let i = cache.next; i < cache.path.length; i++) {
      const p = cache.path[i];
      if (
        p.z === S.z &&
        p.vz === S.vz &&
        p.x === S.x &&
        p.y === S.y &&
        p.vx === S.vx &&
        p.vy === S.vy &&
        p.loose === S.loose &&
        p.wedge === S.wedge
      ) {
        cache.next = i;
        return (cache.path.length - i) * SECONDS;
      }
    }
  }
  const path = [],
    G = { x: S.x, y: S.y, z: S.z, vx: S.vx, vy: S.vy, vz: S.vz, loose: S.loose, wedge: S.wedge, air: true };
  for (let i = 0; i < 4 / SECONDS; i++) {
    path.push({ x: G.x, y: G.y, z: G.z, vx: G.vx, vy: G.vy, vz: G.vz, loose: G.loose, wedge: G.wedge });
    map.travel(G, SECONDS);
    if (!G.air) {
      forecasts.set(S, { map, path, next: 0 });
      return path.length * SECONDS;
    }
  }
  return 9;
}
