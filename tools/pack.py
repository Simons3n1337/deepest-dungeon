#!/usr/bin/env python3
"""tools/pack.py [folder]   makes a finished page (work/dist) quicker to load, without changing a pixel: beside every PNG a lossless WebP (x.png.webp), beside code, models and data a Brotli file (x.js.br).
The web server hands these out instead (HOSTING.md). Files that would not get at least 5 % smaller are left alone. What was packed before and has not changed is not packed again."""
import os, sys, subprocess, hashlib, json
from concurrent.futures import ProcessPoolExecutor
D = os.path.realpath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "work", "dist")); KEEP = os.path.join(os.path.dirname(D), "packed")
def one(p):
    os.nice(10); b = open(p, "rb").read(); png = p.endswith(".png"); to = p + (".webp" if png else ".br"); kept = os.path.join(KEEP, hashlib.sha1(b).hexdigest() + (".webp" if png else ".br")); tmp = f"{kept}~{os.getpid()}"
    if not os.path.exists(kept):
        if png:
            from PIL import Image; Image.MAX_IMAGE_PIXELS = None; im = Image.open(p)
            if im.mode.startswith("I") or im.mode == "F": return len(b), len(b)      # 16 bits: WebP has 8
            im = im.convert("RGBA" if "A" in im.mode or "transparency" in im.info else "RGB"); im.save(tmp, "WEBP", lossless=True, exact=True, quality=75, method=4)
            if Image.open(tmp).convert(im.mode).tobytes() != im.tobytes(): os.remove(tmp); print("not the same, left alone:", p); return len(b), len(b)
            os.replace(tmp, kept)
        else: subprocess.run(["node", "-e", "const z=require('zlib'),f=require('fs'),b=f.readFileSync(process.argv[1]);f.writeFileSync(process.argv[2],z.brotliCompressSync(b,{params:{[z.constants.BROTLI_PARAM_QUALITY]:b.length>4e6?9:11,[z.constants.BROTLI_PARAM_LGWIN]:24,[z.constants.BROTLI_PARAM_SIZE_HINT]:b.length}}))", p, tmp], check=True); os.replace(tmp, kept)
    n = os.path.getsize(kept)
    if n > len(b)*.95:
        if os.path.exists(to): os.remove(to)
        return len(b), len(b)
    if os.path.exists(to): os.remove(to)
    os.link(kept, to); return len(b), n
if __name__ == "__main__":
    os.makedirs(KEEP, exist_ok=True); L = [os.path.join(r, n) for r, _, fs in os.walk(D) for n in fs if n.endswith((".png", ".js", ".css", ".html", ".json", ".bin", ".glb"))]; L.sort(key=os.path.getsize, reverse=True)
    for r, _, fs in os.walk(D):
        for n in fs:
            if n.endswith((".png.webp", ".br")) and not os.path.exists(os.path.join(r, n.rsplit(".", 1)[0])): os.remove(os.path.join(r, n))
    with ProcessPoolExecutor(int(os.environ.get("AT", 4))) as ex: R = list(ex.map(one, L, chunksize=1))
    print(f"{len(L)} files: {sum(a for a, _ in R)/1e6:.0f} MB -> {sum(b for _, b in R)/1e6:.0f} MB")
