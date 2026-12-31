// sound.js   everything one hears. The recordings lie one after the other in public/snd.ogg, snd.json says where each begins; what goes on and on lies in public/amb_*.ogg.
// Made by work/sound/make.py from recordings in the public domain. Nothing plays before the first click or key press: browsers don't allow it.
//   play(name, at, gain, pitch, which)    which: this variant and no other (the listening page).   at: { x, y } in the world, or null for what is oneself or the interface
//   around({ wind, night, sea, depth, fires })   how loud the surroundings are here, 0 to 1; fires: [{ x, y, z }], the nearest ones are heard
const DRY = new Set(["pick", "no", "open", "shut", "page", "take", "coins", "learn", "relic", "chalk", "rise", "level", "arrive", "mend", "ward", "quarry"]);      // the interface has no echo
const STEADY = new Set([...DRY, "fallen", "toll", "heart", "down", "stairs"]);      // always at the same pitch
const FIRES = 3, NEAR = 9;
export function sounds(volume, { deep = false } = {}) {
  const LOOPS = deep ? ["depth", "fire"] : ["wind", "night", "sea", "fire"], get = f => fetch(f).then(r => { if (!r.ok) throw Error(f); return r; });
  const files = { index: get("/snd.json").then(r => r.json()), bank: get("/snd.ogg").then(r => r.arrayBuffer()), ...Object.fromEntries(LOOPS.map(n => [n, get(`/amb_${n}.ogg`).then(r => r.arrayBuffer())])) }; for (const f of Object.values(files)) f.catch(() => {});
  const LOUD = 1.45; let ctx, out, world, room, bank, index, level = volume, asked = {}; const last = {}, when = {}, ear = { x: 0, y: 0, z: 0, h: 0 }, loops = {}, fires = []; let alive = 0;
  // the room of the crypts: a few early walls, then a tail that loses its brightness
  const hall = () => { const R = ctx.sampleRate, n = Math.floor(1.7*R), b = ctx.createBuffer(2, n, R); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i/R, k = .06 + .55*Math.exp(-t*3.2); l += ((Math.random()*2 - 1) - l)*k; d[i] = t < .012 ? 0 : l*Math.exp(-t*4.1)*Math.min(1, (t - .012)/.03); } for (const [t, g] of [[.013, .5], [.021, -.38], [.034, .3], [.047, -.22]]) d[Math.floor((t + c*.0023)*R)] += g; } return b; };
  const side = (dx, dy, d) => d < .5 ? 0 : Math.sin(Math.atan2(dx, dy) - ear.h)*Math.min(.7, d*.12);
  const start = async () => {
    out = ctx.createGain(); out.gain.value = level*LOUD; const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -9; soft.knee.value = 8; soft.ratio.value = 6; soft.attack.value = .002; soft.release.value = .16; out.connect(soft).connect(ctx.destination);
    world = ctx.createGain(); world.connect(out); if (deep) { room = ctx.createConvolver(); room.buffer = hall(); const wet = ctx.createGain(), low = ctx.createBiquadFilter(); wet.gain.value = .55; low.type = "highpass"; low.frequency.value = 180; world.connect(low).connect(room).connect(wet).connect(out); }
    const read = async n => ctx.decodeAudioData(await files[n]);
    Promise.all([files.index, read("bank")]).then(([i, b]) => { index = i; bank = b; }).catch(e => console.warn("sounds:", e.message));
    for (const n of LOOPS) read(n).then(b => { if (n === "fire") for (let i = 0; i < FIRES; i++) fires.push({ ...loop(b, i/FIRES), at: null }); else loops[n] = loop(b, Math.random()); around(asked); }).catch(e => console.warn("sounds:", e.message));
  };
  const loop = (b, from) => { const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(p).connect(out); s.start(0, from*b.duration); return { g: g.gain, p: p.pan, v: 0 }; };
  const to = (q, v, slow) => { if (Math.abs(v - q.v) < .004 && (v || !q.v)) return; q.v = v; q.g.setTargetAtTime(v, ctx.currentTime, slow); };
  const around = a => { asked = a; if (!ctx) return; for (const n in loops) to(loops[n], a[n] ?? 0, 1.2); if (!fires.length) return;
    const far = f => Math.hypot(f.x - ear.x, f.y - ear.y, ((f.z ?? ear.z) - ear.z)*1.5), list = (a.fires ?? []).map(f => [far(f), f]).filter(([d]) => d < 26).sort((p, q) => p[0] - q[0]).slice(0, FIRES);
    for (const q of fires) if (q.at && !list.some(([, f]) => f === q.at)) { to(q, 0, .25); q.free = ctx.currentTime + 1; q.at = null; }
    for (const [d, f] of list) { const q = fires.find(q => q.at === f) ?? fires.find(q => !q.at && !(q.free > ctx.currentTime)); if (!q) continue; q.at = f; to(q, Math.max(0, 1/(1 + (d/3.2)**2) - .015), .2); q.p.setTargetAtTime(side(f.x - ear.x, f.y - ear.y, d), ctx.currentTime, .1); } };
  const wake = () => { if (!ctx) { ctx = new AudioContext({ latencyHint: "interactive" }); start(); } if (ctx.state === "suspended") ctx.resume(); };
  for (const e of ["mousedown", "keydown"]) addEventListener(e, wake, { capture: true }); if (navigator.userActivation?.hasBeenActive) wake();
  document.addEventListener("visibilitychange", () => { if (out) out.gain.setTargetAtTime(document.hidden ? 0 : level*LOUD, ctx.currentTime, .15); });      // in another tab the island is silent
  return { ear, around, get ready() { return !!bank; }, /** for measuring: where everything comes together */ get wire() { return out && { ctx, out }; }, get names() { return index ? Object.keys(index) : []; }, get volume() { return level; }, set volume(v) { level = v; if (out) out.gain.setTargetAtTime(v*LOUD, ctx.currentTime, .02); },
    play(name, at = null, gain = 1, pitch = 1, which = -1) {
      if (!bank || !level || !(gain > 0)) return false; const set = index[name]; if (!set) { console.warn("no sound called", name); return false; }
      const now = ctx.currentTime; if (now - (when[name] ?? -9) < (name === "no" ? 1.2 : .028) || alive > 44) return false;      // five blows in the same instant are one loud blow, not five
      let v = gain, pan = 0, d = 0; if (at) { const dx = at.x - ear.x, dy = at.y - ear.y; d = Math.hypot(dx, dy); v *= 1/(1 + (d/NEAR)**2); pan = side(dx, dy, d); } if (v < .012) return false; when[name] = now;
      let i = 0; if (set[which]) i = which; else if (set.length > 1) do i = Math.floor(Math.random()*set.length); while (i === last[name]); last[name] = i;      // never the same one twice running
      const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), [from, long] = set[i]; s.buffer = bank; s.playbackRate.value = pitch*(STEADY.has(name) ? 1 : .955 + Math.random()*.09); g.gain.value = v*(STEADY.has(name) ? 1 : .88 + Math.random()*.24); p.pan.value = pan;
      if (d > 7) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 16000/(1 + (d - 7)/6); s.connect(f).connect(g); } else s.connect(g);      // far away the brightness goes first
      g.connect(p).connect(DRY.has(name) ? out : world); alive++; s.onended = () => { alive--; p.disconnect(); }; s.start(0, from, long); return true; } };
}
