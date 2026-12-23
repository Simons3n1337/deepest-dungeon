# Networking: how it works (2026-12-23)
Start or restart: `./start.sh`, page http://127.0.0.1:5193, server state http://127.0.0.1:5293. Company: `bun bots.js 30`. Every check: `./alltests.sh` (about 60 to 90 s).
Work happens in `scratch/net-dev` (page on 5194, `PAGE=5194 ./alltests.sh`); `./release.sh` there puts it on 5193, but never while somebody is playing.

| File | What it is |
|---|---|
| `shared/move.js` | one step of movement, run by the browser and the server. A test runs it beside the approved movement (`tests/approved/move.txt`): no difference at all |
| `shared/proto.js` | the messages. Often: packed bytes. Seldom: JSON |
| `shared/maps.js` | the ground of each kind of place |
| `server/world.js` | places, players, one step of time. No network in it, so tests can drive it |
| `server/kinds.js` | which kinds of place exist: `island` (shared) and `own` (a copy per player, empty, only to prove it) |
| `server/store.js` | what is kept: accounts, logins, characters (SQLite, `data/world.db`) |
| `server/folk.js` | the villagers' stroll |
| `server/groups.js` | groups: inviting, leaving, leading, who sees what |
| `talk.js`, `talk.css` | chat in the browser |
| `group.js`, `group.css` | the group's bars, the invitation box, the invite button |
| `server/server.js` | browsers connect here. 127.0.0.1 only, and only from our own page |
| `net.js` | the browser's side, no drawing: your steps, corrections, how others are smoothed |
| `netfight.js` | `combat.js` for the browser: same commands, but it asks the server. Handed to `game.js` as `F` |
| `bots.js` | simulated players; they run the real `net.js` |

**Your own movement.** Every drawn picture is one step with its own length (whole units of 0.05 ms), as before; fixed steps would have changed the feel. The step is carried out at once and sent; the server repeats the same steps 20 times a second and says where that left you. The browser only corrects itself if they differ by more than 4 mm. Somebody who sends more movement than time has passed gets no further (1 s may bunch up, for hiccups in the line).
**Others.** Shown about 0.1 s in the past; each browser measures how much it needs (`Clock`). After a hiccup it catches up at most 6 % faster, so nobody is seen sprinting. Every entry carries its owner's own clock, so uneven arrival doesn't matter. Jumps, landings, starts, stops and sharp turns are sent with their exact moment.
**Fights.** The server runs `combat.js`, one `Fight` per place, at 20 steps a second. Your own blows are shown on arrival, those of others at the moment you see them there.
**Far away and standing still.** From 25 m on a person is told every third tick (exact moments of jumps, landings and sharp turns always), and whoever stands still every tenth. The browser builds up the longer delay little by little from 12 m on. With 200 people running about: 68 kB/s for each player instead of 100; with 40: 16 instead of 25.
**Saved.** Name, body, weapon, health and spot on the island: when somebody leaves, every 30 s, and when the server is stopped properly. An account can have several logins; today the only one is a secret key in this browser (the file holds only its fingerprint), later a password or Steam. Whoever clears the browser's data loses the character until there is another login. A second window in the same browser is a guest and is not saved. Only the server on 5293 writes the file; tests keep everything in memory.
**Talking.** Enter. Plain words reach 30 m, `/all` everybody, `/w name` one person, `/r` answers. Five lines at once, then one every 1.5 s, 200 letters each. The server cleans the text, the page shows it as plain text only. Nothing said is stored.
**Growing.** The server runs `growth.js` through `combat.js`; the page only asks (`use`, `learn`, `unlearn`, `grab`, `equip`, `unequip`, `discard`). Only to the player concerned: `self` (level, experience, coins, skills, gear, bag; sent when one of them changes), `cool` (seconds until abilities are ready; the page counts down, only surprises are sent), `pile` (what lies on a body for you) and the events in `PRIVATE`. To everybody: level, weapon, health, wounds by kind and what wears off (brace, lit, safe, dim, daze), again only on surprises. Saved as one piece of JSON in `characters.growth`, 2 s after something worth keeping. The upgrade of an older file first makes a copy (`world.db.before-2`). A reload or a trip to another place doesn't make abilities ready and doesn't lose what still lies there. Enemies come back about as strong as the players within 30 m of their spot, not as everybody on the island. Who is rewarded (`Groups.share`): what a group did counts together and is divided equally among its living members within 30 m of the enemy, plus 10 % of the whole for every further member; outside a group by damage done. Everybody gets their own things. `CHEAT=1` lets a test server (never 5293) give levels.
**Menu and looks.** `menu.js` is the menu on Escape: settings, keys, character. Escape first closes windows, then drops the target, then opens the menu. The grey boxes and the H key are gone. All looks of menu, group, chat and invitation are in `skin.css` (classes `t-frame`, `t-btn`, `t-field`, `t-range`, `t-check`, `t-bar`, `t-face`, sizes and colours as variables); `menu.css`, `group.css` and `talk.css` only say where things are. `--face` is 0 until there are portraits. An error in one picture is reported once and no longer freezes the page (Babylon stops drawing for good after an error). Test: `menutest.mjs`. Still to do: the full `alltests.sh` on a quiet computer; under heavy load "the other runs evenly" fails, in the older version too.

**Gear on the body.** From the character session: `chars.js`, `gear.js`, `public/gear_*`, `public/looks.json`, `public/gear/`. The server sends `wears`, the numbers of the visible pieces as text, "1,2,3,4", in every card and whenever it changes (`shared/looks.js`). The page sets all visible slots each time, because person objects are used again. Players wear 1,2,3,4 until `WORN` in `growth.js` knows the slot `chest`, from then on what is in their gear. Villagers and enemies: `wears` in `server/kinds.js`. `fx.js` differs from the combat session's in one place (`BONES` instead of 64 slots). Test: `tests/looks.test.js`, `gearpic.mjs` (5303).

**Right click on a player.** `people.js`: whisper, look at their gear, invite, and for the leader hand over and put out. Opens on the person in the world, on group bars and on names in the chat (`data-name`), and on the portraits of the new look through `H.onFace`. `inspect` asks the server, which answers with `gear` only: players only, within 30 m, at most every 5 ticks. The window follows changes and closes when they go away. Test: `peopletest.mjs` (5304).

**Map.** `map.js`, `map.css`: north up, group members as dots (at the edge when beyond it), three steps of zoom, place name, clock. A click sends `group/point`, the group in the same place gets `pointed` (at most twice a second). The picture `public/map_island.jpg` comes from the real scene: `node tools/mapshot.mjs`, again whenever the island changes. The place names The Cottage, The Ruins and The Moor are placeholders. Frame `q_map.png` from the combat session. Test: `maptest.mjs` (5305).

**Loading them elsewhere.** Files: `map.js map.css sheet.js sheet.css figure.js`, pictures `public/map_island.jpg public/q_map.png public/ic_empty_*.png`. No server needed. Test on such a page: `PAGE=<port> node alonetest.mjs`.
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

Not there yet: signing in from another computer, moderation of chat and names (block, report, mute), hiding people who are very far away altogether (needed once the world is bigger than this island), more than 256 people drawn. Never tried over the real internet.
