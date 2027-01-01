// node menutest.mjs   the menu on Escape, with real keys and clicks in one small window (port 5302)
import { chromium } from "playwright-core"; import { spawn } from "node:child_process";
const PAGE = process.env.PAGE ?? 5193, PORT = "5302", OUT = new URL("work/", import.meta.url).pathname, wait = ms => new Promise(r => setTimeout(r, ms)), until = async (get, good = v => v, ms = 4000) => { const end = Date.now() + ms; let v = await get(); while (!good(v) && Date.now() < end) { await wait(50); v = await get(); } return v; }; let bad = 0; const ok = (n, c, x = "") => { if (!c) bad++; console.log(c ? "ok  " : "FAIL", n, x); };
const srv = spawn("bun", ["server/server.js"], { env: { ...process.env, PORT, CHEAT: "1" }, stdio: ["ignore", "ignore", "inherit"] }); await wait(400); const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] }), errs = [];
try {
  const p = await (await b.newContext({ viewport: { width: 1000, height: 640 } })).newPage(), g = (f, a) => p.evaluate(f, a), key = k => p.keyboard.press(k), open = () => p.evaluate(() => !document.getElementById("options").hidden), start = async () => { await p.goto(`http://127.0.0.1:${PAGE}/?port=${PORT}&name=Finn`); await p.waitForFunction("window.__ready", null, { timeout: 30000 }); }; p.on("pageerror", e => errs.push(e.stack.slice(0, 400))); await start();
  ok("nothing covers the world: no grey boxes, menu closed", (await p.locator("#help, #set").count()) === 0 && !(await open()) && !(await p.isVisible("#stats"))); ok("a line says where the keys are", (await g(() => window.__t.talk.lines)).some(l => l.includes("Press Escape")));
  // Tab needs a visible target. Keep the fixture beyond every enemy's
  // notice range. Taking a hit while browsing the menu also sets a target.
  await g(async () => {
    const { G, S, net, own } = window.__t, F = G.F;
    const { roomy } = await import("/shared/maps.js");
    const enemies = F.foes.filter(f => F.alive(f));
    const distance = f => Math.hypot(f.x - S.x, f.y - S.y);
    for (const f of enemies.filter(f => !f.patrol).sort((a,b) => distance(a)-distance(b))) {
      for (let i=0; i<32; i++) {
        const a=i*Math.PI/16, x=f.x+Math.sin(a)*19, y=f.y+Math.cos(a)*19;
        if (enemies.some(q => Math.hypot(q.x-x,q.y-y)<17)) continue;
        if (!roomy(own.map,x,y) || !F.sees({x,y},f)) continue;
        const epoch=own.epoch;
        net.say({ type:"cheat", at:[x,y,0] });
        for (let n=0; n<80; n++) {
          await new Promise(r=>setTimeout(r,25));
          if (own.epoch!==epoch && Math.hypot(F.me.x-x,F.me.y-y)<.2) return;
        }
        throw Error("Did not reach the menu test location");
      }
    }
    throw Error("No clear place to test the menu");
  });
  await g(() => { const { G, S } = window.__t, F = G.F, u = F.me, near = F.foes.filter(f => F.alive(f) && F.sees(u, f)).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0]; if (near) S.h = Math.atan2(near.x - u.x, near.y - u.y) - S.off; }); await p.waitForTimeout(150);
  await key("Tab"); const had = await until(() => g(() => !!window.__t.G.F.me.target)); await key("KeyB"); const bag = await p.evaluate(() => !document.getElementById("bag").hidden); await key("Escape"); const a = [await p.evaluate(() => !document.getElementById("bag").hidden), await g(() => !!window.__t.G.F.me.target), await open()]; await key("Escape"); const c = [await until(() => g(() => !window.__t.G.F.me.target)), await open()]; await key("Escape"); const d = await open(); ok("Escape: first the window, then the target, then the menu", had && bag && a.join() === "false,true,false" && c.join() === "true,false" && d, JSON.stringify({ had, bag, a, c, d }));
  await p.screenshot({ path: OUT + "menu_settings.png" }); const pick = await g(() => window.__t.G.F.me.target?.id ?? 0); await key("ArrowDown"); await wait(100); ok("arrow keys change the page", await p.isVisible("#page-keys")); await p.screenshot({ path: OUT + "menu_keys.png" }); await key("Tab"); ok("Tab stays in the menu and picks no enemy", (await g(() => window.__t.G.F.me.target?.id ?? 0)) === pick && await open());
  await p.click("#tab-you"); await p.fill("#name", "Alda"); await key("Enter"); ok("a new name", (await until(() => g(() => window.__t.G.F.me.name), n => n === "Alda")) === "Alda"); await p.screenshot({ path: OUT + "menu_you.png" }); const sex = await g(() => window.__t.me.sex); await p.focus("#swap"); await key("Space"); await wait(150); ok("Space presses the button and doesn't jump", (await g(() => window.__t.me.sex)) !== sex && !(await g(() => window.__t.S.air)));
  const looks = () => g(() => ({ sex: window.__t.me.sex, hair: window.__t.me.cut, beard: window.__t.me.beard, face: document.querySelector(".unit .face").style.backgroundImage, row: document.getElementById("my-beard").offsetHeight > 0 })); if (await g(() => window.__t.me.sex) !== "m") await p.click("#swap"); await p.click("#my-hair [data-go='1']"); await p.click("#my-beard [data-go='-1']"); const his = await until(looks, l => l.hair === "2" && l.beard === "beard9" && l.face.includes("face_you_m2_9")); ok("hair and beard are chosen in the menu, and the portrait follows", his.hair === "2" && his.beard === "beard9" && his.face.includes("face_you_m2_9") && his.row, JSON.stringify(his)); await p.click("#swap"); await p.click("#my-hair [data-go='-1']"); const hers = await until(looks, l => l.hair === "10" && l.face.includes("face_you_f10")); ok("she has her own hair and no beard", hers.hair === "10" && !hers.beard && !hers.row && hers.face.includes("face_you_f10"), JSON.stringify(hers));
  await p.click("#tab-settings"); await p.focus("#sound"); await key("Home"); await p.focus("#mouse"); await key("End"); await p.check("#showstats"); const set = await g(() => ({ vol: window.__t.G.snd.volume, mouse: window.__t.opt.mouse, text: document.getElementById("mousev").textContent })); ok("sliders work at once", set.vol === 0 && set.mouse === 2.5 && set.text === "250 %", JSON.stringify(set)); ok("connection and pictures per second show when wanted", await p.isVisible("#stats") && /here, answer in/.test(await until(() => p.textContent("#here"), t => t)));
  await p.fill("#dist", "9"); await p.focus("#dist"); await key("ArrowRight");
  ok("the camera slider changes distance in tenths of a metre", await g(() =>
    window.__t.S.dist===9.1 && document.getElementById("distv").textContent==="9.1 m" && !window.__t.K.has("ArrowRight")));
  await p.fill("#dist", "13.7");
  const from = await g(() => [window.__t.S.x, window.__t.S.y]); await g(() => { window.__t.S.h += Math.PI; }); await key("Escape"); ok("Escape closes it from a slider too", !(await open())); await p.keyboard.down("KeyW"); await wait(500); await p.keyboard.up("KeyW"); ok("afterwards the keys belong to the game again", (await g(([x, y]) => Math.hypot(window.__t.S.x - x, window.__t.S.y - y), from)) > .5);
  const menu = async () => { for (let i = 0; i < 4 && !(await open()); i++) { await key("Escape"); await wait(80); } }; await menu(); await p.click("#options .back");      // whoever is being attacked has a target, and Escape lets go of that first
   ok("the button closes it", !(await open())); await start(); const kept = await g(() => ({ vol: window.__t.G.snd.volume, mouse: window.__t.opt.mouse, stats: !document.getElementById("stats").hidden, sound: document.getElementById("sound").value })); ok("kept after a reload", kept.vol === 0 && kept.mouse === 2.5 && kept.stats && kept.sound === "0", JSON.stringify(kept));
  await p.setViewportSize({ width: 700, height: 420 }); await menu(); const r = await g(() => { const q = document.getElementById("options").getBoundingClientRect(); return [q.left, q.top, innerWidth - q.right, innerHeight - q.bottom].map(Math.round); }); ok("fits in a small window", r.every(v => v >= 0), r.join()); ok("no page errors", !errs.length, errs[0]);
  ok("the chosen distance survives a reload", await g(() =>
    window.__t.S.dist===13.7 && document.getElementById("dist").value==="13.7"));
  const hurt = await g(async () => { const { G } = window.__t, f = G.F.step.bind(G.F); let n = 0; G.F.step = dt => { if (n++ < 3) throw new Error("on purpose"); return f(dt); }; await new Promise(r => setTimeout(r, 1500)); return n; }); ok("an error in one picture doesn't stop the game, and is still reported", hurt > 10 && errs.filter(e => e.includes("on purpose")).length === 1, `${hurt} pictures, reported ${errs.length} times`);
} catch (e) { ok("the test itself", false, e.stack.slice(0, 500)); } finally { srv.kill(); await b.close(); console.log(bad ? bad + " FAILED" : "all passed"); }
