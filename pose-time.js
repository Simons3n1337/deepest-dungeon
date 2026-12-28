// Animation events use seconds on the moving player's clock. Both the
// predicted player and observers record the same fixed-tick boundaries.
import { GRAVITY } from "./shared/move.js";
import { SECONDS } from "./shared/fixed.js";
export class PoseTime {
  constructor(state = {}) {
    // A player can first appear half way through a flight. Only date a
    // transition once both sides of it have actually been observed.
    this.air = !!state.air;
    this.go = state.go ?? state.speed > 0.12;
    this.back = !!state.back;
  }
  record(time, air, moving, back, vz) {
    // At contact the physical velocity has already gone to zero.
    // Preserve the last downward speed for the landing clip.
    if (!air && this.air && this.vz !== undefined) this.impact = Math.min(0, this.vz - GRAVITY * (time - this.time));
    this.time = time;
    this.vz = air ? vz : undefined;
    if (air !== this.air) {
      this.air = air;
      if (air) {
        this.launch = time - SECONDS;
        this.jump = vz > 1;
      } else {
        this.touch = time;
      }
    }
    if (moving !== this.go || (moving && back !== this.back)) {
      this.changed = time - SECONDS;
      this.go = moving;
      this.back = back;
    }
  }
  at(time) {
    const age = (t) => (t === undefined ? undefined : Math.max(0, time - t));
    return {
      airborne: this.air ? age(this.launch) : undefined,
      jumped: this.air ? this.jump : undefined,
      vz: this.vz === undefined ? undefined : this.vz - GRAVITY * age(this.time),
      impact: this.impact,
      landed: age(this.touch),
      gait: age(this.changed)
    };
  }
}
