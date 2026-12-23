# Gloamwick

A browser MMORPG on an island where it is always dusk. Everybody carries a light; the ruins on the hill are the way down.

![A player and a friend by the cottage, with the character window open](docs/screenshot.jpg)

Early days: one island, a few enemies, two bodies, and the bones of everything else. The endless dungeon under the ruins isn't built yet, and the interface is still being redrawn.

## What works
- Moving, jumping and fighting with other players, checked by the server 20 times a second
- Sword, axe and mace, enemies that fight back, levels, skills, loot and a bag
- Groups of up to five, chat, whispers, a map that shows your group
- Clothes and weapons that everybody sees, and a window to look at each other's
- Characters are saved

## Run it
You need [Bun](https://bun.sh) and a graphics card.

```sh
bun install
bun run server    # the game server, on 127.0.0.1:5293
bun run dev       # in a second terminal: the page
```

Then open http://127.0.0.1:5193. A second browser is a second player. `bun run bots` brings company. Both listen on this computer only.

Press Escape in the game for the keys and settings.

## Tests
`bun test tests` checks the rules and the server. `./alltests.sh` also plays the game in real browsers; it needs Node, Google Chrome and the page running.

## Finding your way
- `main.js` draws the world, `game.js` ties the fight to the picture, `combat.js` and `growth.js` are the rules
- `server/` is the game server, `shared/` is what server and browser have in common
- [NETWORK.md](NETWORK.md) explains how the multiplayer works

## Made with
- [Babylon.js](https://www.babylonjs.com) (Apache 2.0) and [Vite](https://vite.dev) (MIT)
- Bodies, hair and basic animations started from the [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) and the [Universal Animation Library](https://opengameart.org/content/universal-animation-library) by Quaternius (CC0), reshaped and repainted
- The font [Alegreya](https://github.com/huertatipografica/Alegreya) (SIL Open Font License, see `public/fonts/OFL.txt`)

The world, clothes, weapons, icons and sounds were made for this game.

## Licence
No licence has been chosen yet, so all rights are reserved for now, except for the parts listed above, which keep their own licences.
