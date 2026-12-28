// Take snapshots at changes of motion inside a batch, on the same 4 ms
// clock used by the mover. A normal run still has one sample per update.
import { keysHeld, packTurn } from "../shared/move.js";
import { TAN } from "../shared/contacts.js";

export function motionSamples(player, out) {
  const s = player.S;
  // Bound extra samples during rapid direction changes or uneven contacts.
  // Reserve room for a touchdown followed immediately by another takeoff.
  let cuts = 0,
    flights = 0,
    slope = 0;
  let { x, y, z, h, want, back, speed, air, vx, vy, bumped } = s;
  let t = player.t,
    keys = keysHeld(s);

  function emit(mark) {
    if (t === player.at) return;
    out.push({ id: player.id, t, x, y, z, turn: packTurn(h), want, air, back, go: speed > 0.12, keys, mark });
    player.at = t;
  }

  function tick(elapsed) {
    const held = keysHeld(s);
    const flight = air !== s.air || s.touch || (s.air && s.bumped !== bumped);
    const turn =
      !s.air && speed > 1 && s.speed > 1 && vx * s.vx + vy * s.vy < 0.95 * Math.hypot(vx, vy) * Math.hypot(s.vx, s.vy);
    const change =
      speed > 0.12 !== s.speed > 0.12 ||
      Math.abs(speed - s.speed) > 1 ||
      back !== s.back ||
      held !== keys ||
      want !== s.want ||
      turn;
    // Mark the ends of a steep stair bevel. Repeating every identical
    // slice would spend the budget before reaching the top of the step.
    const rise = !s.air && !air && Math.abs(z - s.z) > TAN * Math.hypot(s.x - x, s.y - y) + 0.0001 ? s.z - z : 0;
    const bevel = Math.abs(rise - slope) > 0.004;
    slope = rise;
    const record = flight ? flights++ < 6 : (change || bevel) && cuts++ < 4;
    if (record) emit(true);
    t = (player.t + elapsed) >>> 0;
    ({ x, y, z, h, want, back, speed, air, vx, vy, bumped } = s);
    keys = held;
    if (record) emit(true);
  }
  // Distant observers otherwise wait up to three server ticks after a
  // boundary near the start of this batch, leaving a gap in playback.
  return { tick, finish: () => emit(!!(cuts || flights) && (air || speed > 0.12)) };
}
