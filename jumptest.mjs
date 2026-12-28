// node jumptest.mjs   somebody jumps: does it look on another player's screen as it does on their own? Two real windows, a server of their own (port 5306), both compared by the jumper's own clock
import { spawn } from "node:child_process"; import { chromium } from "playwright-core"; const PAGE = process.env.PAGE ?? 5193, PORT = "5306", wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x = "") => { if (!c) bad++; console.log(c ? "ok  " : "FAIL", n, x); };
const srv = spawn("bun", ["server/server.js"], { env: { ...process.env, PORT, DB: ":memory:", PAGES: "http://127.0.0.1:"+PAGE }, stdio: ["ignore", "ignore", "inherit"] }); await wait(500); const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] }), errs = [];
const open = async name => { const p = await (await b.newContext({ viewport: { width: 640, height: 420 } })).newPage(); p.on("pageerror", e => errs.push(e.stack.slice(0, 400))); await p.goto(`http://127.0.0.1:${PAGE}/?port=${PORT}&name=${name}${process.env.LINE ? "&" + process.env.LINE : ""}`); await p.waitForFunction("window.__ready", null, { timeout: 40000 }); return p; };
try {
  const A = await open("Ann"), B = await open("Ben"), id = await A.evaluate(() => window.__t.net.id); await wait(1500);
  // Optional diagnostic. Keep the two real clients and the server, but run
  // poses at 60 Hz without drawing. The normal test still uses the GPU.
  if (process.env.POSE_CLOCK === "60") {
    console.log("Controlled pose clock at 60 Hz");
    for (const page of [A, B]) await page.evaluate(() => {
      const { engine, frame } = window.__t;
      engine.stopRenderLoop();
      const origin = performance.now();
      let index = 0;
      setInterval(() => {
        const now = performance.now();
        while ((index + 1) * 1000 / 60 <= now - origin) frame(1 / 60, origin + ++index * 1000 / 60);
      }, 5);
    });
    await wait(1000);
  }
  // written down in every picture: the clock of the one who jumps, how high the feet are against the hips, and what the figure thinks it is doing
  const note = (p, id) => p.evaluate(id => { const t = window.__t, { net, G, crowd, BONES } = t, v = id && G.view.find(v => v.unit.id === id), me = v ? v.person : t.me; const L = window.__log = [], K = () => crowd.kinds[me.sex], D = crowd.bones._bufferView ?? crowd.bones._texture._bufferView, step = me.step.bind(me);
    const at = n => { const k = K(), b = k.I[n], H = k.flat, o = me.row*BONES*12 + b*12; return D[o + 4]*H[b*3] + D[o + 5]*H[b*3 + 1] + D[o + 6]*H[b*3 + 2] + D[o + 7]; };
    me.step = (...a) => { step(...a); const h = at("pelvis"); L.push([id ? net.people.get(id).clock.now : net.own.time, at("foot_l") - h, at("foot_r") - h, h - me.y, me.air ? 1 : 0, me.lt, me.lr, me.reachk ?? 0, me.y, me.motion, a[0]]); }; }, id);
  await note(A, 0); await note(B, id); const jump = async after => { await A.keyboard.press("Space", { delay: 40 }); await wait(after); };
  await wait(900); for (let i = 0; i < 3; i++) await jump(1900); await A.keyboard.down("KeyS"); await wait(500); await A.keyboard.up("KeyS");
  // Run away from the cottage. The eaves can now interrupt a full jump.
  // Tests for interrupted jumps run separately in tests/terrain.test.js.
  for (const page of [A, B]) await page.evaluate(() => { window.__t.S.h = Math.PI; });
  await wait(500); await Promise.all([A.keyboard.down("KeyW"), B.keyboard.down("KeyW")]); await wait(500); await A.keyboard.down("Space"); await wait(3150); await A.keyboard.up("Space"); await Promise.all([A.keyboard.up("KeyW"), B.keyboard.up("KeyW")]); await wait(1600);      // Ben runs alongside: who is more than 12 m from the camera is posed only every second picture (far, main.js)
  const a = await A.evaluate(() => window.__log), o = await B.evaluate(() => window.__log);
  const ups = L => L.flatMap((q, i) => i && q[4] && !L[i - 1][4] ? [q[0]] : []), downs = L => L.flatMap((q, i) => i && !q[4] && L[i - 1][4] ? [q[0]] : []), ua = ups(a), uo = ups(o), da = downs(a), dov = downs(o); const near = (L, x) => Math.min(...L.map(v => Math.abs(v - x)));
  const mix = (L, t) => { let i = L.findIndex(q => q[0] >= t); if (i < 1) return null; const p = L[i - 1], q = L[i], k = (t - p[0])/Math.max(1e-6, q[0] - p[0]); return p.map((x, j) => x + (q[j] - x)*k); };
  // The prediction and the remote sample stream begin at the same movement
  // epoch. Comparing their actual clock values also works when a slow frame
  // hides the beginning of a jump. Never fit one height curve to the other.
  const events=(list,air)=>list.flatMap((q,i)=>{
    if(!i || q[4]!==air || q[4]===list[i-1][4])return [];
    const elapsed=air?q[9]?.airborne:q[9]?.landed;
    return [q[0]-elapsed];
  });
  const errors = (x,y) => x.length!==y.length ? Infinity : Math.max(0,...x.map((t,i)=>Math.abs(t-y[i])));
  const takeoffs=errors(events(a,1),events(o,1)),contacts=errors(events(a,0),events(o,0));
  ok("takeoffs and contacts match to one movement tick", takeoffs<.004001&&contacts<.004001,
    "maximum difference "+(1000*Math.max(takeoffs,contacts)).toFixed(2)+" ms");
  console.log("Frames over 30 ms", [a,o].map(rows=>rows.filter(q=>q[10]>.03).length),
    "longest (ms)",[a,o].map(rows=>Math.round(1000*Math.max(...rows.map(q=>q[10])))));
  ok("every jump is seen", ua.length === uo.length && ua.length >= 5, `${ua.length} here, ${uo.length} there`); ok("first drawn landing frames differ by less than 40 ms", da.length === dov.length && da.every(t => near(dov, t) < .04), `${da.length} here, ${dov.length} there, worst ${(1000*Math.max(...da.map(t => near(dov, t)))).toFixed(0)} ms`);
  // on the spot: both feet and the hips, from the take-off until the figure stands again (three jumps)
  const off = []; let deep = 0; for (const u of ua.slice(0, 3)) for (const q of a) { if (q[0] < u - .1 || q[0] > u + 1.7) continue; const p = mix(o, q[0]); if (!p) continue; off.push([Math.max(Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])), Math.abs(p[3] - q[3]), q[0] - u]); deep = Math.min(deep, q[3] - a[0][3]); }
  const by = k => off.map(q => q[k]).sort((x, y) => x - y), pc = (L, f) => 100*L[Math.floor(f*(L.length - 1))]; ok("a jump on the spot: feet and hips move there as they do here", pc(by(0), .95) < 5 && pc(by(1), .95) < 4, `feet ${pc(by(0), .5).toFixed(1)} cm apart as a rule, one picture in twenty ${pc(by(0), .95).toFixed(1)}, most ${pc(by(0), 1).toFixed(1)}; hips ${pc(by(1), .95).toFixed(1)}, most ${pc(by(1), 1).toFixed(1)}; the squat is ${(-100*deep).toFixed(0)} cm deep`);
  const start = ua.map(u => Math.max(...[.05, .08, .11, .15, .2].map(t => { const q = mix(a, u + t), p = mix(o, u + t); return p && q ? Math.abs(p[3] - q[3]) : 9; }))); ok("every take-off looks there as it does here, wherever in a picture it began", Math.max(...start) < .14, `hips apart ${start.map(x => (100*x).toFixed(1)).join(" ")} cm`);
  const reach = (L, ds) => ds.map(d => Math.max(0, ...L.filter(q => q[0] > d - .13 && q[0] <= d + .001).map(q => q[7]))), ra = reach(a, da.slice(3)), ro = reach(o, dov.slice(3)), hitch = (L, d) => { const T = L.map(q => q[0]).filter(t => t > d - .16 && t <= d + .02); return T.length < 4 || T.some((t, i) => i && t - T[i - 1] > .03); }, even = ra.map((x, i) => !hitch(a, da[i + 3]) && dov[i + 3] !== undefined && !hitch(o, dov[i + 3]));      // it grows in the last tenth of a second: a landing with a late picture on either screen says nothing
  ok("running and jumping on and on: the front leg reaches for the ground there too", even.filter(Boolean).length > 1 && ra.every((x, i) => !even[i] || x < .3 || ro[i] > x*.6), `here ${ra.map(x => x.toFixed(2)).join(" ")}, there ${ro.map(x => x.toFixed(2)).join(" ")}, drawn evenly: ${even.map(Number).join(" ")}`);
  ok("nobody was put right, no errors on the pages", (await A.evaluate(() => window.__t.net.own.fixes)) === 0 && (await B.evaluate(() => window.__t.net.own.fixes)) === 0 && !errs.length, errs[0] ?? "");
} finally { await b.close(); srv.kill(); }
console.log(bad ? bad + " FAILED" : "all passed"); process.exit(bad ? 1 : 0);
