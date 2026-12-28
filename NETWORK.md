# Networking: how it works (2026-12-26)
Start or restart: `./start.sh`, page http://127.0.0.1:5193, server state http://127.0.0.1:5293. Company: `bun bots.js 30`. Every check: `./alltests.sh` (about 60 to 90 s).
Work happens in `scratch/net-dev` (page on 5194, `PAGE=5194 ./alltests.sh`); `./release.sh` there puts it on 5193, but never while somebody is playing.

| File | What it is |
|---|---|
| `input.js` | Timestamped keyboard, button and mouse events on the browser clock |
| `shared/move.js` | Shared movement rules, including speed, landing and momentum |
| `shared/fixed.js` | Identical 4 ms ticks for island prediction, replay, server movement and landing forecasts |
| `server/motion.js` | Captures movement changes inside server updates |
| `pose-time.js`, `trail.js` | Keeps local and remote animations on the moving player's clock |
| `footing.js`, `camera.js` | Local foot placement and camera clearance |
| `shared/proto.js` | the messages. Often: packed bytes. Seldom: JSON |
| `shared/maps.js` | the ground of each kind of place |
| `server/world.js` | places, players, one step of time. No network in it, so tests can drive it |
| `server/kinds.js` | which kinds of place exist: `island` (shared) and `own` (a copy per player, empty, only to prove it) |
| `server/store.js` | what is kept: accounts, logins, characters (SQLite, `data/world.db`) |
| `server/life.js` | who lives on the island and where: enemies by the level of their area, villagers and the ways they walk. `tests/life.test.js` checks every spot (free ground, away from roads and from where people get up) and that a fight is fair at every level |
| `server/folk.js` | the villagers' stroll |
| `solids.js`, `public/village.json` | the ground, walls, trees and roofs of the island, for the browser and the server alike. `ISLE` in it has the places, camps, roads and havens |
| `server/groups.js` | groups: inviting, leaving, leading, who sees what |
| `talk.js`, `talk.css` | chat in the browser |
| `group.js`, `group.css` | the group's bars, the invitation box, the invite button |
| `server/server.js` | browsers connect here. 127.0.0.1 only, and only from our own page |
| `net.js` | the browser's side, no drawing: your steps, corrections, how others are smoothed |
| `netfight.js` | `combat.js` for the browser: same commands, but it asks the server. Handed to `game.js` as `F` |
| `bots.js` | simulated players; they run the real `net.js` |

**Your own movement.** The player and server use 4 ms physics ticks. Protocol 5 groups one to twelve identical ticks per command, in units of 0.05 ms. The server rejects partial ticks. The server still processes queues at 20 Hz and limits each player's time credit. Prediction and correction replay use the same commands and collision samples. A fractional tick only affects the rendered position. Camera and pose updates still run at display rate.

Events use the same monotonic clock as the frame boundary. A short Space tap survives a release in the same tick. The last ground contact is kept through the frame for the landing pose, even with Space held. Gaps longer than 250 ms discard stale input and resume with at most 50 ms of movement. Placement clears the pending fraction.

**Movement checks.** From this folder, run `bun test ./tests --timeout 40000`. The leading ./ avoids matching old snapshots under work. With a local page on port 5194, run `PAGE=5194 node timingtest.mjs` to check the actual keyboard events, island fence, forecast and speed in Chrome. Run `PAGE=5194 node jumptest.mjs` for two real windows. For a separate comparison without variable drawing time, run `POSE_CLOCK=60 PAGE=5194 node jumptest.mjs`. Earlier clients need to reload when the server changes.
**Other players.** The server marks starts, stops, turns and airborne transitions within a batch. It can send several 22-byte samples together. The browser buffers them on the moving player's clock. It predicts a late flight for at most 100 ms while waiting for the actual contact. A touchdown and relaunch in one batch remain distinct. The player and observer can draw the same event on different frames.

**Foot placement and camera.** Foot placement adjusts the displayed legs to the rendered ground and support surfaces. The camera checks its path against the terrain, blockers and contact triangles, then eases back to its selected distance. These adjustments stay in the browser. The player's movement and combat visibility use the shared simulation. Run `PAGE=5194 node footingtest.mjs`, `PAGE=5194 node cameratest.mjs` and `PAGE=5194 node walltest.mjs` one at a time against the matching development client.

**Terrain and ledges.** Player movement uses the same contact code in the browser, the server and prediction. A tapered foot can step up one yard (0.9144 m) or catch a narrow lip while descending. Surfaces above 50 degrees cannot support the player on their own. An obstruction overhead limits jumping and stepping. Jumping preserves horizontal momentum along a wall, but a fall or a head strike cancels the inward component. The physical height is separate from the small visual offset that eases the body over a step. Protocol 5 adds flags for falls and interrupted jumps, and a counter for contact in tight corners. After a head strike, Space does not repeat until released or the player moves clear of the ceiling.

The island builds low objects and village roofs from existing collision data. Detailed surfaces at the cottage and arch use `public/contacts.bin`, generated from the local scene with `node tools/bake-contacts.mjs`. Regenerate the file when updating those models. Trees, non-traversable walls, the map boundary and deep water retain their blockers. NPCs still use the navigation shapes. The camera has its own clearance rules. Re-run the terrain, saved position, timing and two-client tests on changes.

**The island and who lives on it.** 720 by 720 m, one place for everybody. Enemies and villagers are told only within 170 m (`FAR` in `server/world.js`), players at any distance. In the picture nobody is drawn beyond 140 m (`MIST` in `game.js`): the mist hides them there anyway. A chosen target further away than 80 m is let go. Whoever dies gets up at the nearest haven (`havens` in `shared/maps.js`: cottage, village, graveyard). On a test server with `CHEAT=1` the message `{ type: "cheat", at: [x, y, heading], level }` puts you anywhere.
**Fights.** The server runs `combat.js`, one `Fight` per place, at 20 steps a second. Your own blows are shown on arrival, those of others at the moment you see them there.
**Far away and standing still.** From 25 m on a person is told every third tick (exact moments of jumps, landings and sharp turns always), and whoever stands still every tenth. The browser builds up the longer delay little by little from 12 m on. With 200 people running about: 68 kB/s for each player instead of 100; with 40: 16 instead of 25.
**Saved.** Name, body, weapon, health and spot on the island: when somebody leaves, every 30 s, and when the server is stopped properly. An account can have several logins; today the only one is a secret key in this browser (the file holds only its fingerprint), later a password or Steam. Whoever clears the browser's data loses the character until there is another login. A second window in the same browser is a guest and is not saved. Only the server on 5293 writes the file; tests keep everything in memory.
**Talking.** Enter. Plain words reach 30 m, `/all` everybody, `/w name` one person, `/r` answers. Five lines at once, then one every 1.5 s, 200 letters each. The server cleans the text, the page shows it as plain text only. Nothing said is stored.
**Growing.** The server runs `growth.js` through `combat.js`; the page only asks (`use`, `learn`, `unlearn`, `grab`, `equip`, `unequip`, `discard`). Only to the player concerned: `self` (level, experience, coins, skills, gear, bag; sent when one of them changes), `cool` (seconds until abilities are ready; the page counts down, only surprises are sent), `pile` (what lies on a body for you) and the events in `PRIVATE`. To everybody: level, weapon, health, wounds by kind and what wears off (brace, lit, safe, dim, daze), again only on surprises. Saved as one piece of JSON in `characters.growth`, 2 s after something worth keeping. The upgrade of an older file first makes a copy (`world.db.before-2`). A reload or a trip to another place doesn't make abilities ready and doesn't lose what still lies there. Every enemy has the level of its area and keeps it; it comes back two minutes after its death. How strong a level is stands in `raise` in `combat.js`: one against one without skills is a real fight, three levels more are dangerous, six are folly (`above` in RULES: whoever is below misses more and is hit harder). Who is rewarded (`Groups.share`): what a group did counts together and is divided equally among its living members within 30 m of the enemy, plus 10 % of the whole for every further member; outside a group by damage done. Everybody gets their own things. `CHEAT=1` lets a test server (never 5293) give levels.
**Menu and looks.** `menu.js` is the menu on Escape: settings, keys, character. Escape first closes windows, then drops the target, then opens the menu. The grey boxes and the H key are gone. All looks of menu, group, chat and invitation are in `skin.css` (classes `t-frame`, `t-btn`, `t-field`, `t-range`, `t-check`, `t-bar`, `t-face`, sizes and colours as variables); `menu.css`, `group.css` and `talk.css` only say where things are. `--face` is 0 until there are portraits. An error in one picture is reported once and no longer freezes the page (Babylon stops drawing for good after an error). Test: `menutest.mjs`. Still to do: the full `alltests.sh` on a quiet computer; under heavy load "the other runs evenly" fails, in the older version too.

**Gear on the body.** From the character session: `chars.js`, `gear.js`, `public/gear_*`, `public/looks.json`, `public/gear/`. The server sends `wears`, the numbers of the visible pieces as text, "1,2,3,4", in every card and whenever it changes (`shared/looks.js`). The page sets all visible slots each time, because person objects are used again. Players wear 1,2,3,4 until `WORN` in `growth.js` knows the slot `chest`, from then on what is in their gear. Villagers and enemies: `wears` in `server/kinds.js`. `fx.js` differs from the combat session's in one place (`BONES` instead of 64 slots). Test: `tests/looks.test.js`, `gearpic.mjs` (5303).

**Right click on a player.** `people.js`: whisper, look at their gear, invite, and for the leader hand over and put out. Opens on the person in the world, on group bars and on names in the chat (`data-name`), and on the portraits of the new look through `H.onFace`. `inspect` asks the server, which answers with `gear` only: players only, within 30 m, at most every 5 ticks. The window follows changes and closes when they go away. Test: `peopletest.mjs` (5304).

**Map.** Round map: `map.js`, `map.css`, north up, group members as dots (at the edge when beyond it), four steps of zoom, place name (`placeAt` in `signs.js`), clock. The whole island on M: `atlas.js`, `atlas.css`, with the places, their levels in the colour of the danger for you, your arrow, the group. A click on either sends `group/point`, the group in the same place gets `pointed` (at most twice a second). Both pictures are painted from the real scene: `node tools/mapshot.mjs`, then `python3 tools/mapdraw.py`, again whenever the island changes. Test: `maptest.mjs` (5305).

**Names of places.** `signs.js`: the name of the area you come to, large for a few seconds, with its levels. It waits while a new level is shown, the map is open or you are dead.

**Loading screen.** In `index.html`, so that it stands before any script has arrived; the bar goes by the bytes received, compared with the last time. The painting comes from a view of the game: `python3 tools/painting.py <picture> <name>`.

**Loading them elsewhere.** Files: `map.js map.css signs.js signs.css sheet.js sheet.css figure.js`, pictures `public/map_round.webp public/q_map.png public/ic_empty_*.png`. No server needed. Test on such a page: `PAGE=<port> node alonetest.mjs`.
```js
const M = map({ G, S }), C = sheet({ root: document.getElementById("hud"), scene, crowd, ground: gz, tip: G.H.P.tip, back: () => canvas.focus(), onSound: n => G.snd.play(n), onUnequip: s => G.F.unequip(G.F.me, s) });
// key C, and again whenever something changes: C.show({ who: "me", mine: true, name, level, sex, weapon, gear, wear, sums: numbers(G.F.me, WEAPONS[weapon]) }); C.close(); C.open
// in every frame: M.draw(dt); C.step(dt);
```
The page itself has to set `--k` (see below), and `G.H.P.sheet` for the place with the portrait in the ability bar. `wear` ({ chest: 1, ... }) only does something with the character files that have gear.

**Size of the interface.** `--k` on the page itself follows the rule of `hud.js` (height/1040, width/970, .62 to 1.7; once the combat session's `hud.js` is taken over, the line in `main.js` can go, theirs sets the page too); chat, group, map, menu and windows all scale by it.

**Character window.** `sheet.js`, `sheet.css`, `figure.js`, without anything from the network, so the combat session can load them too. Key C for your own, right click for others. The figure is a person of their own at (1000, 1000), drawn after the main picture with its own camera and light, 24 times a second, only while the window is open; afterwards all settings are put back. Pieces without `ic_look_<number>.png` show the outline of their slot. C no longer switches man and woman (that is in the Escape menu).

**Groups.** Up to five. The leader invites (click a player, or `/invite name`), `/accept`, `/decline`, `/leave`, `/kick name`, `/lead name`, `/p words`. An invitation runs out after 60 s; after a no, the same person can't ask again for 30 s. Members are known by their key, so a reload or a lost line doesn't put anybody out for 10 minutes; a leader who is away for a minute is replaced. A restart of the server ends all groups. Whoever is in another place is listed as "elsewhere". Whether a group shares a dungeon copy, or rewards, is not decided and not built.
**Places.** Each has its own players, enemies and rules. A copy has a list of who may enter; today only the owner. A copy is deleted after 30 s without anybody. Nothing here decides about groups, resets, death or depth.
**Try a bad line:** add `?slow=80&shaky=40` to the address (ms each way). `?bench` = the page without a server.

Not there yet: signing in from another computer, moderation of chat and names (block, report, mute), hiding players who are very far away altogether (enemies and villagers are), more than 256 people drawn. Never tried over the real internet.
