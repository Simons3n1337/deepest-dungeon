# Deepest Dungeon

A browser MMORPG on an island where it is always dusk. Everybody carries a light; the ruins on the hill are the way down.

![A player and a friend by the cottage, with the character window open](docs/screenshot.jpg)

Early days. There is one island with a village, trees and enemies for levels 1 to 30, and a dungeon that builds itself anew on every visit. The two aren't joined yet: the dungeons have a page of their own, and nothing down there can hurt you so far.

## What works
- Moving, jumping and fighting with other players, checked by the server 20 times a second
- Sword, axe, mace and shield, enemies that fight back, levels, skills, loot and a bag
- Groups of up to five, chat, whispers, a map that shows your group
- Clothes and weapons that everybody sees, and a window to look at each other's
- Characters are saved

In the dungeons (one player, no server needed):
- Crypts, cellars, a mine and a burial mound for the first 20 levels, each with its own layout and light, several floors deep
- A great stronghold for later levels, built stone by stone from a number
- Spiders, rats, beetles, bats and skeletons that notice you, come after you and go home again

## Run it
You need [Bun](https://bun.sh) and a graphics card.

```sh
bun install
bun run server    # the game server, on 127.0.0.1:5293
bun run dev       # in a second terminal: the page
```

Then open http://127.0.0.1:5193. A second browser is a second player. `bun run bots` brings company. Both listen on this computer only.

The dungeons run on their own:

```sh
bun run dungeons
```

![A skeleton in the crypts](docs/dungeon.jpg)

- [Crypts](http://127.0.0.1:5190/?place=crypt&seed=7&floor=1), then walk down the stairs
- [Cellars](http://127.0.0.1:5190/?place=cellar&seed=4&floor=1), [mine](http://127.0.0.1:5190/?place=mine&seed=7&floor=1), [burial mound](http://127.0.0.1:5190/?place=barrow&seed=1&floor=1)
- [The stronghold](http://127.0.0.1:5190/?depth=10&seed=5). This one is heavy: it wants a graphics card with about 2 GB of its own memory.

Change `seed` in the address for another dungeon, or leave it out and get a new one each time. M opens the map.

Press Escape in the game for the keys and settings. Adjust the camera with the mouse wheel or the Camera distance slider. The game remembers your preferred distance even when the camera moves closer to avoid a wall.

On the development page, open `camera.html` to compare the same run at 5.6, 9 and 13.7 metres. You can also inspect foot placement in `footing.html` and compare the player and observer views in `transitions.html`.

## Tests
`bun test ./tests --timeout 40000` checks the rules and the server. `./alltests.sh` also plays the game in real browsers; it needs Node, Google Chrome and the page running.

## Finding your way
- `main.js` draws the world, `game.js` ties the fight to the picture, `combat.js` and `growth.js` are the rules
- `server/` is the game server, `shared/` is what server and browser have in common
- `dungeons/` is the dungeon page: `architect.js` and `build.js` make the stronghold, `early/` the first four places, `mobs.js` draws the creatures
- [NETWORK.md](NETWORK.md) explains how the multiplayer works
- [CONTRIBUTING.md](CONTRIBUTING.md) is for everybody who wants to help

## Made with
- [Babylon.js](https://www.babylonjs.com) (Apache 2.0) and [Vite](https://vite.dev) (MIT)
- Bodies, hair and basic animations started from the [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) and the [Universal Animation Library](https://opengameart.org/content/universal-animation-library) by Quaternius (CC0), reshaped and repainted
- The fonts [Alegreya](https://github.com/huertatipografica/Alegreya) and [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) (SIL Open Font License, see `public/fonts/OFL.txt`)

The world, dungeons, creatures, clothes, weapons, icons and sounds were made for this game.

## Licence
No licence has been chosen yet, so all rights are reserved for now, except for the parts listed above, which keep their own licences.
