#!/usr/bin/env python3
# python3 tools/painting.py <picture> <name> [width]   goes over a picture of the game with a brush (the one of tools/mapdraw.py): public/<name>.webp, the painting behind the loading screen
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from mapdraw import brush, clouds, step, soft, ROOT
src, name, w = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1920
im = Image.open(src).convert("RGB"); h = round(im.height*w/im.width); c = np.asarray(im.resize((w, h), Image.LANCZOS)).astype(np.float32)/255
wide, fine = brush(c, 4.6), brush(c, 2.1); lum = c @ np.array([.30, .59, .11], np.float32); busy = soft(np.abs(lum - soft(lum, 6)), 7); t = step(.018, .060, busy)[..., None]; p = wide*(1 - t) + fine*t       # broad strokes where nothing much happens, a finer brush for windows, fire and wood
g = p @ np.array([.30, .59, .11], np.float32); p = g[..., None] + (p - g[..., None])*1.16; p *= (.955 + .09*clouds(max(w, h), 300, 4, 2)[:h, :w])[..., None]*(.95 + .10*clouds(max(w, h), 9, 6, 4)[:h, :w])[..., None]
y, x = np.mgrid[0:h, 0:w].astype(np.float32); u, v = x/w*2 - 1, y/h*2 - 1; p *= (1 - .50*step(.55, 1.45, np.sqrt(u*u + v*v)))[..., None]; p *= (1 - .42*step(.45, 1, v))[..., None]
out = f"{ROOT}/public/{name}.webp"; Image.fromarray((np.clip(p, 0, 1)*255 + .5).astype(np.uint8)).save(out, quality=82, method=6); print(out, w, "x", h, os.path.getsize(out)//1000, "kB")
