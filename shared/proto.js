// What goes over the wire. Often and small: packed bytes (your steps, everybody's position). Seldom: JSON text (who is here, blows, health).
import { QUANTUM, LIMIT } from "./fixed.js";
import { packKeys, unpackKeys } from "./move.js";
export const VERSION = 11, TICK = .05, STEPS = 1, WORLD = 2, OWN = 38, SAMPLE = 22, MAX_BATCH = 255, SELDOM = 3;      // SELDOM: people far away are told only every so many ticks

// browser -> server: kind, epoch, number of the first step, how many, then 4 bytes each (length 10 bits + keys 6 bits, heading)
export function writeSteps(epoch, first, list) {
  const v = new DataView(new ArrayBuffer(7 + list.length*4)); v.setUint8(0, STEPS); v.setUint8(1, epoch); v.setUint32(2, first); v.setUint8(6, list.length);
  list.forEach((c, i) => { v.setUint16(7 + i*4, c.n | packKeys(c) << 10); v.setUint16(9 + i*4, c.turn); }); return v.buffer;
}
export function readSteps(v) {                                   // null = not a proper message
  if (v.byteLength < 11 || v.getUint8(0) !== STEPS) return null; const count = v.getUint8(6); if (!count || v.byteLength !== 7 + count*4) return null;
  const steps = []; for (let i = 0; i < count; i++) { const k = v.getUint16(7 + i*4), n = k & 1023; if (!n || n > LIMIT || n % QUANTUM) return null; steps.push(unpackKeys(k >> 10, { n, turn: v.getUint16(9 + i*4) })); }
  return { epoch: v.getUint8(1), first: v.getUint32(2), steps };
}

// server -> browser: a head for you alone (which of your steps are done and where that left you), then the same list for everybody.
// Each entry carries its owner's own clock: how much time that person has moved. It makes others smooth even when their steps arrive in bunches.
const EIGHTH = Math.PI/4;                                       // which way the legs turn (want): one of a few eighths of a circle. keys: holding a direction key? undefined = nobody can tell, between two quick taps
export function writeSamples(list) {
  const v = new DataView(new ArrayBuffer(list.length*SAMPLE)); let o = 0;
  for (const s of list) { v.setUint16(o, s.id); v.setUint32(o + 2, s.t); v.setFloat32(o + 6, s.x); v.setFloat32(o + 10, s.y); v.setFloat32(o + 14, s.z); v.setUint16(o + 18, s.turn); v.setInt8(o + 20, Math.round(s.want/EIGHTH)); v.setUint8(o + 21, (s.air ? 1 : 0) | (s.back ? 2 : 0) | (s.go ? 4 : 0) | (s.keys ? 8 : s.keys === undefined ? 16 : 0)); o += SAMPLE; }
  return new Uint8Array(v.buffer);
}
// runs: which entries of the list this player gets, [from, to, from, to ...]; without it all
export function writeWorld(epoch, tick, ack, S, samples, runs = [0, samples.length/SAMPLE]) {
  let n = 0; for (let i = 0; i < runs.length; i += 2) n += runs[i + 1] - runs[i]; const out = new Uint8Array(OWN + n*SAMPLE), v = new DataView(out.buffer); v.setUint8(0, WORLD); v.setUint8(1, epoch); v.setUint32(2, tick); v.setUint32(6, ack);
  v.setFloat32(10, S.x); v.setFloat32(14, S.y); v.setFloat32(18, S.z); v.setFloat32(22, S.vx); v.setFloat32(26, S.vy); v.setFloat32(30, S.vz); v.setUint8(34, (S.air ? 1 : 0) | (S.back ? 2 : 0) | (S.free ? 4 : 0) | (S.loose ? 8 : 0) | (S.bumped ? 16 : 0)); v.setUint16(35, S.held); v.setUint8(37, S.wedge);
  let o = OWN; for (let i = 0; i < runs.length; i += 2) { const part = samples.subarray(runs[i]*SAMPLE, runs[i + 1]*SAMPLE); out.set(part, o); o += part.length; } return out;
}
export function readWorld(buffer, only = () => true) {              // only: whose entries are wanted
  const v = new DataView(buffer), own = v.getUint8(34), list = [];
  for (let o = OWN; o < v.byteLength; o += SAMPLE) { if (!only(v.getUint16(o))) continue; const k = v.getUint8(o + 21); list.push({ id: v.getUint16(o), t: v.getUint32(o + 2), x: v.getFloat32(o + 6), y: v.getFloat32(o + 10), z: v.getFloat32(o + 14), turn: v.getUint16(o + 18), want: v.getInt8(o + 20)*EIGHTH, air: !!(k & 1), back: !!(k & 2), go: !!(k & 4), keys: k & 8 ? true : k & 16 ? undefined : false }); }
  return { epoch: v.getUint8(1), tick: v.getUint32(2), ack: v.getUint32(6), own: { x: v.getFloat32(10), y: v.getFloat32(14), z: v.getFloat32(18), vx: v.getFloat32(22), vy: v.getFloat32(26), vz: v.getFloat32(30), air: !!(own & 1), back: !!(own & 2), free: !!(own & 4), held: v.getUint16(35), loose: !!(own & 8), bumped: !!(own & 16), wedge: v.getUint8(37) }, list };
}
