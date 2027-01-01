# Deepest Dungeon

A browser MMORPG where it is always dusk. A stone gate stands in the meadows, two hooded giants beside it, and behind it the stairs go down.

![The gate to the Old Crypts](docs/gate.jpg)

Early days. There is an island with a village, trees and enemies for levels 1 to 30, and below it the first dungeon: ten floors, crypts and under them old cellars, that are different every time you go in.

## What works
- Moving, jumping and fighting with other players, checked by the server 20 times a second
- **The Old Crypts and the Old Cellars**: ten floors joined by their stairs, for levels 1 to 10: fight your way down and you are about as strong as each floor when you get there. Alone or with your group, a new layout on every visit. Once you have been on floor 6 you may begin there. Skeletons, spiders, rats, beetles and bats sleep, wander, notice you and follow you round corners
- **A look at the great dungeon of the late game**: type `/dungeon` in the chat, or open `deep.html`. Twelve sights, from the bridge by the great lantern down to the lava; nobody attacks you there yet
- Sword, axe, mace and shield. With a small shield you can turn a blow aside at the right moment and strike back
- **One great window of glass** instead of a skill tree: 708 panes, two for every level, six ways to go and paths between them
- Loot, coins, a bag and gear that everybody sees on you. Guarded chests on every floor: each of your group finds their own things in them
- Groups of up to five, chat, whispers, maps that show your group
- Recorded sounds for everything, footsteps on five kinds of ground included
- Make your own character: faces, skin, hair, beards, eyes, scars, freckles and face paint
- Characters are saved

![A skeleton in the crypts](docs/crypt.jpg)

## Run it
You need [Bun](https://bun.sh) and a graphics card.

```sh
bun install
bun run server    # the game server, on 127.0.0.1:5293
bun run dev       # in a second terminal: the page
```

Then open http://127.0.0.1:5193. A second browser is a second player. `bun run bots` brings company. Both listen on this computer only. [HOSTING.md](HOSTING.md) tells how to put it on a server for others.

The first time you play, you make a character: man or woman, face, skin, hair, beard, eyes, and scars, freckles or face paint. All of it can be changed later under Character.

Press Escape in the game for the keys and settings. Adjust the camera with the mouse wheel or the Camera distance slider.

## The workshop for dungeons
The places that are not in the game yet can be walked through on a page of their own (one player, no server needed):

```sh
bun run dungeons
```

- [Cellars](http://127.0.0.1:5190/?place=cellar&seed=4&floor=1), [mine](http://127.0.0.1:5190/?place=mine&seed=7&floor=1), [burial mound](http://127.0.0.1:5190/?place=barrow&seed=1&floor=1), for levels 5 to 20
- [The stronghold](http://127.0.0.1:5190/?depth=10&seed=5) for later levels, built stone by stone from a number. This one is heavy: it wants a graphics card with about 2 GB of its own memory.

Change `seed` in the address for another dungeon, or leave it out and get a new one each time. M opens the map.

![A skeleton in the workshop](docs/dungeon.jpg)

## Tests
`bun run test` checks the rules and the server. `./alltests.sh` also plays the game in real browsers; it needs Node, Google Chrome and the page running. `bun tools/walk.mjs 1-12 1` lets a character of the computer walk through twelve crypts and says whether they are too empty or too hard.

On the development page, `camera.html` compares the same run at three camera distances, `footing.html` shows where the feet go, and `transitions.html` compares what the player and somebody watching see.

## Finding your way
- `main.js` draws the island, `crypt/play.js` the crypts; `game.js` ties the fight to the picture in both
- `combat.js`, `growth.js`, `tree.js` and `powers.js` are the rules, one truth for the server and the page
- `ui/` is the interface. It knows no game, `screen.js` tells it what to show. `deeds.js` is what abilities look and sound like
- `server/` is the game server, `shared/` is what server and browser have in common
- `crypt/early/` builds the first dungeons, `dungeons/` is the workshop with its own copy of the same code
- [NETWORK.md](NETWORK.md) explains how the multiplayer works
- [CONTRIBUTING.md](CONTRIBUTING.md) is for everybody who wants to help

## Made with
- [Babylon.js](https://www.babylonjs.com) (Apache 2.0) and [Vite](https://vite.dev) (MIT)
- Bodies, hair and basic animations started from the [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) and the [Universal Animation Library](https://opengameart.org/content/universal-animation-library) by Quaternius (CC0), reshaped and repainted
- The sounds are cut and layered from recordings in the public domain (CC0). [Who made them](docs/SOUNDS.md)
- The fonts [Alegreya](https://github.com/huertatipografica/Alegreya), [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) and [Grenze](https://github.com/Omnibus-Type/Grenze) (SIL Open Font License, see `public/fonts/`)

The world, dungeons, creatures, clothes, weapons, icons and the interface were made for this game.

## Licence
No licence has been chosen yet, so all rights are reserved for now, except for the parts listed above, which keep their own licences.
