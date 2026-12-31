# Helping with Deepest Dungeon

Good to have you here. This page tells you how to start, what fits the game and how your work gets in.

## Start
1. Install [Bun](https://bun.sh) and clone the repository. It is a few hundred MB, most of it pictures.
2. `bun install`
3. `bun run server` and, in a second terminal, `bun run dev` for the game, or `bun run dungeons` for the dungeons. The [README](README.md) has the addresses.

## How changes come in
- Say what you want to do in an issue first, so that two people don't build the same thing. For small fixes just go ahead.
- Work on a branch of your own and open a pull request. Please don't push to `main` directly.
- One thing per pull request. Say in plain words what is different for the player.
- If one can see the change, add a picture from before and one from after.
- Run the tests (below). Look at the page yourself too, tests don't see everything.

## What fits the game
- **It is always dusk.** Dark, but you can always see where you are. Light comes from something: a lantern, a window, mushrooms.
- **Hand-painted look**, like games from around 2005: clear shapes, painted light and wear. No photos as textures, no noise as a pattern, no realistic people.
- **Finish one thing before the next.** Rather one creature that looks right than five drafts.
- **Creatures** are scary, not goofy. One body gets many versions: new paint, another size, other parts.
- **Dungeons** where nobody lives don't look lived in: no burning candles, nothing tidy. Every visit should feel a little new.
- **Movement** follows the classic online role-playing games. It has been tuned for a long time, so please talk to us before you change speeds, jumps or the camera.
- **It has to run smoothly**: 60 pictures a second on an ordinary gaming computer.

## Where things are
| What | Where |
|---|---|
| The rules: fighting, levels, loot | `combat.js`, `growth.js` |
| Drawing the world and the figures | `main.js`, `village.js`, `nature.js`, `chars.js`, `shaders.js` |
| Windows, bars, map, menu | `hud.js`, `panels.js`, `map.js`, `menu.js` and the `.css` files next to them |
| Server, and what it shares with the browser | `server/`, `shared/`, explained in [NETWORK.md](NETWORK.md) |
| Dungeon plans: sizes, floors, moods | `dungeons/early/plans.js` |
| Who lives in a dungeon, and what they do | `dungeons/early/dens.js`, `dungeons/early/life.js` |
| Creatures: sizes, speeds, pictures | `dungeons/versions.js` |

Good to know:
- The browser and the server must agree on every step. A change in `shared/` changes both, so start the server again afterwards.
- In the dungeons the same number always gives the same dungeon. One more roll of the dice in the middle of a plan changes everything after it.
- The large sheets in `dungeons/public` (`quarry`, `carved`, `early/`) are made from bigger originals that are not in here. Ask for those instead of saving the small ones again.

## Tests
```sh
bun run test      # the rules and the server
./alltests.sh     # plays the game in real browsers; needs Node, Google Chrome and the page running
```
The dungeons have no tests in here yet. Walk through a few floors of each place, with different numbers for `seed`, and keep the browser's console open.

## What must stay out
- Anything from other games: pictures, sounds, models, maps, names. Looking at them to learn is fine, copying is not.
- Work of others, unless its licence allows it (CC0 is easiest). Then name it in the README under "Made with".
- Passwords, keys, `.env` files, saved characters (`data/`) and private details of anybody.
- Single files over 50 MB.

## Licence
No licence has been chosen yet, so all rights are reserved for now. If that matters for what you want to add, ask first.
