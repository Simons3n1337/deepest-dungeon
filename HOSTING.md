# Putting it on a server

The page is a folder of files, the game server is one program. A web server in front gives out the files, does https and hands `/play` on to the program. Page and server then share one address, and the page finds its server by itself.

You need a machine with about 1 GB of free memory, [Bun](https://bun.sh) and a web server. The example uses [Caddy](https://caddyserver.com), which gets its https certificate on its own.

1. Build the page: `bun install`, then `bun run build`. The finished page is in `work/dist`. Then, if you have Python with Pillow, and Node: `python3 tools/pack.py`. It puts smaller versions beside the big files, exactly the same to the last pixel. A first visit then loads 83 MB instead of 146.
2. Copy `work/dist` to the server, for example to `/srv/deepest-dungeon`, and the whole repo to `/opt/deepest-dungeon`. Run `bun install --production` there: the program builds the crypts itself and needs a part of Babylon.js for it, and it reads a few files out of `public/`.
3. Start the program:

   ```sh
   PORT=5293 PAGES=https://your.address DB=/var/lib/deepest-dungeon/world.db MAX=60 EACH=8 bun server/server.js
   ```

   | | |
   |---|---|
   | `PAGES` | the address of the page. Every other page is refused. Without it only pages on the same computer may connect |
   | `DB` | the file with the characters. Keep copies of it: stop the server first, it then saves everybody, and copy the file together with any `-wal` and `-shm` beside it |
   | `MAX` | so many players at once |
   | `EACH` | so many connections from one address. The address is the one the web server passes on, so use it only behind one |
   | `FLOORS` | `0` switches off the chat command `/floor 8`, which takes anybody to any floor, `/wear iron`, which puts new clothes on, and `/dungeon`, which leads to the great dungeon of the late game to look round. All of them are there for trying things out. The page `deep.html` also opens by its address alone; whoever does not want that leaves it out of `vite.config.js` |

   It listens on 127.0.0.1 only. Never set `CHEAT` there: it lets every page give itself levels and things. (On port 5293 it is ignored.)
4. Tell the web server:

   ```
   your.address {
   	handle /play {
   		reverse_proxy 127.0.0.1:5293
   	}
   	handle {
   		root * /srv/deepest-dungeon
   		@smaller {
   			path *.png
   			file {path}.webp
   		}
   		@fresh path / *.html *.json *.bin
   		@media not path / *.html *.json *.bin /assets/*
   		header @fresh Cache-Control "no-cache"
   		header @media Cache-Control "public, max-age=3600"
   		header /assets/* Cache-Control "public, max-age=31536000, immutable"
   		rewrite @smaller {path}.webp
   		file_server {
   			precompressed br
   		}
   	}
   }
   ```

After an update restart the program and copy the page again. If page and server have learned new messages, raise `VERSION` in `shared/proto.js`: a browser that still has the old page is then told to reload.

What is missing for a big crowd: signing in from another computer (today the key to a character lies in the browser), and blocking or reporting somebody in the chat.
