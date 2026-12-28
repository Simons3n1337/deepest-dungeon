// Browser events and the simulation use the same monotonic clock in milliseconds.
// Each tick samples changes through its end time. A Space press survives a release
// in the same tick. Rendering never consumes part of a tick on the server.
import { packTurn, TURNING, UNIT } from "./shared/move.js";
import { QUANTUM, SECONDS, LIMIT } from "./shared/fixed.js";

const movement = new Set(["KeyW", "KeyS", "KeyA", "KeyD", "KeyR", "KeyZ",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Mouse0", "Mouse2"]);

export class Input {
  constructor(own, keys, buttons) {
    this.own = own;
    this.keys = keys;
    this.buttons = buttons;
    this.queue = [];
    this.reset();
  }

  reset() {
    this.queue.length = 0;
    this.own.rest = 0;
    this.sync();
  }

  sync() {
    this.held ??= new Set();
    this.held.clear();
    for (const code of this.keys) this.held.add(code);
    if (this.buttons[0]) this.held.add("Mouse0");
    if (this.buttons[1]) this.held.add("Mouse2");
    const S = this.own.S;
    this.auto = S.auto;
    this.walk = S.walk;
  }

  key(t, code, on) {
    if (movement.has(code)) this.queue.push({ t, code, on });
  }

  look(t, dx, steer) {
    this.queue.push({ t, code: steer ? "turn" : "orbit", dx });
  }

  // now is the end of the frame, on the same clock as event.timeStamp.
  run(dt, now, quiet, send) {
    const { own, queue, held } = this, S = own.S;
    const n = own.length(dt);
    const end = now - own.rest * 1000;
    let pending = null, touch = null, consumed = 0;
    const flush = (last = false) => {
      if (!pending) return;
      send(pending, last);
      if (S.touch) touch = S.touch;
      else if (touch) touch.ago += pending.n * UNIT;
      pending = null;
    };
    S.touch = null;
    // The test bench can change key state directly between manual frames.
    if (!queue.length) this.sync();
    for (let left = n; left > 0; left -= QUANTUM) {
      const t = end - (left - QUANTUM) * UNIT * 1000;
      let leap = false;
      while (consumed < queue.length && queue[consumed].t <= t + 1e-6) {
        const { code, on, dx } = queue[consumed++];
        if (code === "turn") { S.h += dx; continue; }
        if (code === "orbit") { S.off += dx; continue; }
        if (!on) { held.delete(code); continue; }
        held.add(code);
        if (code === "Mouse2") { S.h += S.off; S.off = 0; }
        if (code === "Space") leap = true;
        if (code === "KeyR") this.auto = !this.auto;
        if (code === "KeyZ") this.walk = !this.walk;
        if (["KeyW", "KeyS", "ArrowUp", "ArrowDown"].includes(code) ||
            (held.has("Mouse0") && held.has("Mouse2"))) this.auto = false;
      }

      const both = held.has("Mouse0") && held.has("Mouse2");
      let f = Number(held.has("KeyW") || held.has("ArrowUp") || this.auto || both)
            - Number(held.has("KeyS") || held.has("ArrowDown"));
      let s = Number(held.has("KeyD")) - Number(held.has("KeyA"));
      const direction = Number(held.has("ArrowRight")) - Number(held.has("ArrowLeft"));
      if (held.has("Mouse2")) s = Math.max(-1, Math.min(1, s + direction));
      else if (direction) {
        flush(); // turning rate depends on whether the previous tick landed
        S.h += direction * Math.PI * SECONDS * (f || s || S.air ? TURNING : 1);
      }
      if (quiet) { f = s = 0; this.auto = false; held.delete("Space"); }
      if ((f || s || direction) && !held.has("Mouse0") && S.off)
        S.off = Math.atan2(Math.sin(S.off), Math.cos(S.off)) * Math.exp(-SECONDS * 3.2);

      const turn = packTurn(S.h), jump = !quiet && (leap || held.has("Space"));
      if (pending && pending.n < LIMIT && pending.turn === turn && pending.f === f &&
          pending.s === s && pending.walk === this.walk && pending.jump === jump) {
        pending.n += QUANTUM;
      } else {
        flush();
        pending = { n: QUANTUM, turn, f, s, jump, walk: this.walk };
      }
    }
    flush(true);
    if (consumed) queue.splice(0, consumed);
    S.touch = touch;
    S.auto = this.auto;
    S.walk = this.walk;
  }
}
