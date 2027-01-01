// The server: browsers on one side, world.js on the other.   bun server/server.js     http://127.0.0.1:5293/ shows what is going on
import { World } from "./world.js"; import { Store } from "./store.js"; import { Crypts } from "./crypts.js"; import { readSteps, VERSION, TICK } from "../shared/proto.js"; import { STARTS, below } from "../shared/doors.js";
const PORT = +(process.env.PORT ?? 5293), PAGES = new Set((process.env.PAGES ?? "http://127.0.0.1:5193,http://localhost:5193,http://127.0.0.1:5194").split(",")), CROWDED = +(process.env.MAX ?? 1000), BEHIND = 128*1024, LOST = 4*1024*1024, EACH = +(process.env.EACH ?? 0), lines = new Map();      // EACH: at most so many lines from one address (0 = as many as they like), for a server that is open to everybody. The address comes from the web server in front
// only the real server keeps its people in a file. Any other port is a test and forgets everything, unless DB says otherwise
const store = new Store(process.env.DB ?? (PORT === 5293 ? new URL("../data/world.db", import.meta.url).pathname : ":memory:")), crypts = new Crypts(), world = new World({ crypts, store, close: +(process.env.CLOSE ?? 25), cheat: PORT !== 5293 && process.env.CHEAT === "1", floors: process.env.FLOORS !== "0" }), clock = () => performance.now()/1000, sent = { bytes: 0, last: 0, rate: 0 }, took = []; let online = 0;

const server = Bun.serve({
  hostname: "127.0.0.1", port: PORT,
  fetch(req, srv) {
    const from = req.headers.get("origin"); if (from && !PAGES.has(from)) return new Response("Not from here.", { status: 403 });      // no other web page may play for you
    if (new URL(req.url).pathname === "/play") { const ip = EACH ? req.headers.get("x-forwarded-for")?.split(",").at(-1).trim() || srv.requestIP(req)?.address || "" : ""; if (EACH && (lines.get(ip) ?? 0) >= EACH) return new Response("Too many from here.", { status: 429 }); return online >= CROWDED ? new Response("Full.", { status: 503 }) : srv.upgrade(req, { data: { player: null, count: 0, since: 0, ip } }) ? undefined : new Response("A WebSocket is expected here.", { status: 426 }); }
    const t = took.toSorted((a, b) => a - b); return Response.json({ players: world.players.size, characters: store.count, places: [...world.places.values()].map(p => ({ id: p.id, players: p.players.size, enemies: p.fight.foes.length, villagers: p.fight.folk.length })), step_ms: { usual: +(t[t.length >> 1] ?? 0).toFixed(2), worst: +(t.at(-1) ?? 0).toFixed(2) }, sent_kB_per_s: Math.round(sent.rate/1000), dropped_steps: [...world.players.values()].reduce((a, p) => a + p.dropped, 0) });
  },
  websocket: {
    maxPayloadLength: 2048, idleTimeout: 12, sendPings: true, perMessageDeflate: false, backpressureLimit: LOST, closeOnBackpressureLimit: true,
    open(ws) { online++; if (EACH) lines.set(ws.data.ip, (lines.get(ws.data.ip) ?? 0) + 1); },
    pong(ws) { ws.data.pong?.(); },
    async message(ws, data) {
      const d = ws.data, now = clock(); if (now - d.since > 1) { d.since = now; d.count = 0; } if (++d.count > 300) return ws.close(4002, "too many messages");
      try {
        if (typeof data !== "string") { const m = d.player && readSteps(new DataView(data.buffer, data.byteOffset, data.byteLength)); if (!m || !world.steps(d.player, m)) ws.close(4002, "nonsense"); return; }
        const m = JSON.parse(data); if (!m || typeof m !== "object") return ws.close(4002, "nonsense");
        if (m.type === "ping") return void ws.send(JSON.stringify({ type: "pong", n: +m.n || 0 }));
        if (d.player) return world.ask(d.player, m); if (d.waiting) return; if (m.type !== "hello") return ws.close(4002, "say hello first"); if (m.version !== VERSION) return ws.close(4003, "old page");
        if (m.fresh === true) { const why = world.refuse(m); if (why) return void ws.send(JSON.stringify({ type: "refused", why })); }      // the line stays, they try another name
        const old = typeof m.key === "string" && m.again !== true && world.players.get(m.key); if (old) { d.waiting = true; m.again = !(await old.alive()); d.waiting = false; if (ws.readyState !== 1) return; }      // somebody with this key is here already: another window, or a line that broke without a word?
        const p = d.player = world.join(m, x => { sent.bytes += x.length; ws.send(x); }, clock()); p.full = () => ws.getBufferedAmount() > BEHIND; p.alive = () => new Promise(r => { d.pong = () => r(true); setTimeout(() => r(false), 1200); ws.ping(); }); p.close = why => { d.player = null; ws.close(4001, why); };
      } catch (e) { console.error("message:", e.message); ws.close(4002, "nonsense"); }
    },
    close(ws) { online--; if (EACH) { const n = (lines.get(ws.data.ip) ?? 1) - 1; n > 0 ? lines.set(ws.data.ip, n) : lines.delete(ws.data.ip); } if (ws.data.player) world.leave(ws.data.player, clock()); },
  },
});
if (process.env.CHEAT === "1" && +process.env.SEED > 0) crypts.seed = +process.env.SEED; for (const n of STARTS) { const { place, floor } = below(n); crypts.warm(place, floor); }
let next = clock(); (function loop() {
  const a = clock(); try { world.step(a); } catch (e) { console.error("step:", e.stack); } took.push((clock() - a)*1000); if (took.length > 200) took.shift(); if (a - sent.last > 1) { sent.rate = sent.bytes/(a - sent.last); sent.bytes = 0; sent.last = a; }
  next += TICK; if (next < clock() - .5) next = clock(); setTimeout(loop, Math.max(0, (next - clock())*1000)); })();
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { world.keep([...world.players.values()]); store.close(); process.exit(0); });      // nothing is lost when the server is restarted
console.log(`Deepest Dungeon server on http://${server.hostname}:${server.port}`);
