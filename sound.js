// Plays the sounds in public/s_*.wav (made by tools/sounds.py). Nothing plays before the first click or key press: browsers don't allow it.
const SETS = ["swing_sword", "swing_axe", "swing_mace", "swing_fists", "hit_sword", "hit_axe", "hit_mace", "hit_fists", "heavy", "parry"], ONE = ["fall", "pick", "draw", "no", "fallen", "level", "coins", "take", "open", "learn", "flare", "brace", "relic", "bleed", "burn", "rise", "souls"];
export function sounds(volume) {
  let ctx, out, level = volume; const buf = {}, last = {}, ear = { x: 0, y: 0, h: 0 };
  const wake = () => { if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; } ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = level; const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -10; soft.ratio.value = 5; out.connect(soft).connect(ctx.destination);
    for (const f of [...ONE, ...SETS.flatMap(s => [0, 1, 2].map(i => s + i))]) fetch(`/s_${f}.wav`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => buf[f] = b).catch(() => {}); };
  for (const e of ["mousedown", "keydown"]) addEventListener(e, wake, { capture: true });
  return { ear, get volume() { return level; }, set volume(v) { level = v; if (out) out.gain.value = v; },
    play(name, at, gain = 1) { if (!ctx || !level) return; let f = name; if (SETS.includes(name)) { let i; do i = Math.floor(Math.random()*3); while (i === last[name]); last[name] = i; f += i; }   // never the same one twice running
      const b = buf[f]; if (!b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = SETS.includes(name) ? .96 + Math.random()*.08 : 1; let v = gain, pan = 0; if (at) { const dx = at.x - ear.x, dy = at.y - ear.y, d = Math.hypot(dx, dy); v *= 1/(1 + (d/9)**2); pan = d < .5 ? 0 : Math.sin(Math.atan2(dx, dy) - ear.h)*Math.min(.7, d*.12); } if (v < .01) return; g.gain.value = v;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; s.connect(g).connect(p).connect(out); } else s.connect(g).connect(out); s.start(); } };
}
