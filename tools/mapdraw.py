#!/usr/bin/env python3
# python3 tools/mapdraw.py [round|world]   from work/map/raw.png (tools/mapshot.mjs) to the two maps of the game: public/map_round.webp (the whole square of the island, north up, 4 dots per metre)
# and public/map_world.webp (painted, for the window: 1050 x 700 m). The heights come from solids.js, the ways from public/l_a.png.
import json, os, subprocess, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W = f"{ROOT}/work/map"; I = json.load(open(f"{W}/isle.json")); X0, Y0, N, SEA = I["x0"], I["y0"], I["n"], I["sea"]; M = I["mere"]
if not os.path.exists(f"{W}/gz.bin") or os.path.getmtime(f"{W}/gz.bin") < os.path.getmtime(f"{ROOT}/public/land.bin"):
    subprocess.run(["bun", "-e", f"const {{ gz }} = await import('{ROOT}/solids.js'); const n = {N}*2, a = new Float32Array(n*n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[j*n + i] = gz({X0} + (i + .5)/2, {Y0} + {N} - (j + .5)/2); await Bun.write('{W}/gz.bin', a);"], check=True, cwd=ROOT)
GZ = np.fromfile(f"{W}/gz.bin", np.float32).reshape(N*2, N*2)                                     # two per metre, north at the top
def size(a, n, how=Image.BICUBIC): return np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((n, n), how))
def soft(a, r):                                                                                   # three box blurs are as good as a bell curve and quick at any width
    if r <= 0: return a
    w = max(1, int(round(r*1.0))); k = 2*w + 1; a = a.astype(np.float32)
    for _ in range(3):
        for ax in (0, 1): b = np.pad(a, [(w + 1, w) if i == ax else (0, 0) for i in range(a.ndim)], "edge").cumsum(ax, dtype=np.float64); b = np.moveaxis(b, ax, 0); a = np.moveaxis((b[k:] - b[:-k])/k, 0, ax).astype(np.float32)
    return a
def noise(n, cells, seed): g = np.random.default_rng(seed).random((cells, cells)).astype(np.float32); return size(g, n)
def clouds(n, cells, seed, k=5): return sum(noise(n, cells*2**i, seed + i)*.5**i for i in range(k))/sum(.5**i for i in range(k))
def step(a, b, x): t = np.clip((x - a)/(b - a), 0, 1); return t*t*(3 - 2*t)
def mix(a, b, t): return a + (b - a)*t[..., None]
raw = Image.open(f"{W}/raw.png").convert("RGBA")
def land(n):
    im = np.asarray(raw.resize((n, n), Image.LANCZOS)).astype(np.float32)/255; h = size(GZ, n); return im[..., :3], im[..., 3], h
def shade(h, per, r, k):        # light from the upper left, as maps are read; per = dots per metre
    s = soft(h, r); gy, gx = np.gradient(s); gx, gy = gx*per*k, gy*per*k; L = np.sqrt(gx*gx + gy*gy + 1); return (gx*.52 + gy*.52 + .68)/L/.68      # north is up: a slope that rises to the right lies in the light
def tone(c, sat, lift): g = c @ np.array([.30, .59, .11], np.float32); return np.clip(g[..., None] + (c - g[..., None])*sat, 0, 1)**lift
def save(c, name, q): Image.fromarray((np.clip(c, 0, 1)*255 + .5).astype(np.uint8)).save(f"{ROOT}/public/{name}", quality=q, method=6); print(name, c.shape[1], "x", c.shape[0], os.path.getsize(f"{ROOT}/public/{name}")//1000, "kB")

def round_map():
    n = N*4; c, a, h = land(n); mere = ((np.arange(n)/4 + X0 - M["x"])/(M["rx"]*1.15))[None, :]**2 + (((Y0 + N - np.arange(n)/4) - M["y"])/(M["ry"]*1.15))[:, None]**2 < 1
    d = np.where(mere, M["z"] - h, SEA - h); c = tone(c, .52, .98)*np.array([.90, .92, .88], np.float32); c = c*1.22/(1 + .55*c); c *= np.clip(shade(h, 4, 6, .95), .62, 1.3)[..., None]
    deep = mix(np.full((*h.shape, 3), (.23, .35, .39), np.float32), np.array([.075, .135, .185], np.float32), step(.3, 7, d)); w = clouds(n, 60, 3)[..., None]; deep *= .90 + .2*w
    wet = step(-.05, .55, d); c = mix(c, deep, wet); edge = np.exp(-((d - .05)/.22)**2)*(np.abs(d) < 1.2); c = mix(c, np.array([.62, .66, .62], np.float32), edge*.45)
    save(c, "map_round.webp", 74)

# ---------------- the painted map: the same picture gone over with a brush, on paper, with ink at the coast and the ways drawn clearly ----------------
def brush(c, r, sharp=8, seed=1):        # every dot takes the colour of the calmest of eight wedges round it (Kuwahara): flat strokes with clean edges, as laid on with a brush
    h, w, chan = c.shape; k = max(2, int(r*1.6 + .5)); y, x = np.mgrid[-k:k + 1, -k:k + 1].astype(np.float32); d2, an = x*x + y*y, np.arctan2(y, x); H, WW = h + 2*k, w + 2*k; F = lambda q: np.fft.rfft2(q, (H, WW)); LUM = np.array([.30, .59, .11, .6][:chan], np.float32); lum = c @ LUM; P = [np.pad(c[..., i], ((k, k), (k, k)), "edge")[:H, :WW] for i in range(chan)] + [np.pad(lum*lum, ((k, k), (k, k)), "edge")[:H, :WW]]; Q = [F(q) for q in P]; out = np.zeros_like(c); tot = np.zeros((h, w, 1), np.float32)
    for i in range(8):
        q = np.arctan2(np.sin(an - i*np.pi/4), np.cos(an - i*np.pi/4)); g = np.exp(-d2/(2*(r*.62)**2))*np.exp(-(q/.42)**2)*(d2 > 0) + (d2 == 0)*.4; g /= g.sum(); G = F(np.pad(g, ((0, H - 2*k - 1), (0, WW - 2*k - 1))))
        m = [np.fft.irfft2(q2*G, (H, WW))[2*k:2*k + h, 2*k:2*k + w].astype(np.float32) for q2 in Q]; col = np.stack(m[:chan], -1); v = np.maximum(m[chan] - (col @ LUM)**2, 0); t = (1/(1e-4 + v))**(sharp/2); t = (t/1e12 + 1e-30)[..., None].astype(np.float32) if sharp > 6 else t[..., None]; out += col*t; tot += t
    return out/tot
def houses(c, k, more=1.28):             # every roof as two washes, the side towards the light and the other, with a line of ink round it; a little larger than it is, so that one finds it
    import cairo
    get = f"""const info = await Bun.file('{ROOT}/public/village.json').json(), {{ PLAN }} = await import('{ROOT}/plan.js'), out = [['home', 1.9, 1.1, 0, 2.6, 1.9, 0]]; for (const [k, x, y, deg, s = 1] of PLAN) for (const [u, w, t, hx, hy, lo, hi] of info.plants[k]?.roofs ?? []) {{ const a = deg*Math.PI/180; out.push([k, x + (u*Math.cos(a) - w*Math.sin(a))*s, y + (u*Math.sin(a) + w*Math.cos(a))*s, deg + t, hx*s, hy*s, hi]); }} console.log(JSON.stringify(out));"""
    L = json.loads(subprocess.run(["bun", "-e", get], check=True, capture_output=True, text=True, cwd=ROOT).stdout); h, w, _ = c.shape; buf = np.zeros((h, w, 4), np.uint8); G = cairo.Context(cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, w, h)); G.set_line_join(cairo.LINE_JOIN_ROUND); SLATE, STRAW, INK = (.45, .45, .42), (.62, .49, .30), (.12, .075, .045)
    for kind, x, y, deg, hx, hy, top in sorted(L, key=lambda q: q[6]):
        col = SLATE if kind in ("inn", "smithy", "chapel", "cottage2", "home") else STRAW; hx, hy = hx*more*k, hy*more*k; G.save(); G.translate((x - VIEW[0])*k, (VIEW[1] + VIEW[3] - y)*k); G.set_source_rgba(.06, .04, .02, .34)
        G.save(); G.translate(1.3*k, 1.5*k); G.rotate(-np.radians(deg)); (G.arc(0, 0, hx, 0, 7) if kind in ("cottage4", "mill") else G.rectangle(-hx, -hy, 2*hx, 2*hy)); G.fill(); G.restore(); G.rotate(-np.radians(deg)); up = np.cos(np.radians(-deg)) + np.sin(np.radians(-deg))      # is the far side of the ridge the one that looks to the upper left?
        lit, dim = [q*1.14 for q in col], [q*.70 for q in col]
        if kind in ("cottage4", "mill"):
            G.arc(0, 0, hx, 0, 7); G.set_source_rgb(*col); G.fill_preserve(); G.save(); G.clip(); G.rotate(np.radians(deg)); G.set_source_rgba(*lit, .9); G.rectangle(-hx*2, -hx*2, hx*2, hx*2); G.fill(); G.set_source_rgba(*dim, .9); G.rectangle(0, 0, hx*2, hx*2); G.fill(); G.restore(); G.arc(0, 0, hx, 0, 7)
        else:
            G.set_source_rgb(*(lit if up >= 0 else dim)); G.rectangle(-hx, -hy, 2*hx, hy); G.fill(); G.set_source_rgb(*(dim if up >= 0 else lit)); G.rectangle(-hx, 0, 2*hx, hy); G.fill(); G.set_source_rgba(*INK, .55); G.set_line_width(.45*k); G.move_to(-hx, 0); G.line_to(hx, 0); G.stroke(); G.rectangle(-hx, -hy, 2*hx, 2*hy)
        G.set_source_rgba(*INK, .92); G.set_line_width(.62*k); G.stroke()
        if kind == "mill":
            for i in range(4): G.save(); G.rotate(i*np.pi/2 + .5); G.set_source_rgba(*INK, .95); G.set_line_width(.5*k); G.move_to(0, 0); G.line_to(8.5*k, 0); G.stroke(); G.rectangle(2.6*k, 0, 5.9*k, 1.7*k); G.set_source_rgba(.86, .78, .62, .95); G.fill_preserve(); G.set_source_rgba(*INK, .9); G.set_line_width(.4*k); G.stroke(); G.restore()
        G.restore()
    o = brush(buf.astype(np.float32)/255, 1.3); o = np.clip(o, 0, 1); grain = clouds(max(h, w), 420, 21, 2)[:h, :w, None]; return c*(1 - o[..., 3:]) + o[..., 2::-1]*(.80 + .40*grain)      # the brush goes over them too, and the paper shows
VIEW = (-505, -110, 1050, 700)         # west edge, south edge, width and height in metres
def FIELDS(x, y):
    m = np.zeros_like(x)
    for cx, cy, hx, hy, deg in json.load(open(f"{ROOT}/public/land.json"))["fields"]: a = np.radians(deg); u, v = (x - cx)*np.cos(a) + (y - cy)*np.sin(a), (y - cy)*np.cos(a) - (x - cx)*np.sin(a); m = np.maximum(m, (np.abs(u) < hx - .8)*(np.abs(v) < hy - .8))
    return m
def world_map(px=2100):
    k = px/VIEW[2]; h, w = int(round(VIEW[3]*k)), px; x = VIEW[0] + (np.arange(w) + .5)/k; y = VIEW[1] + VIEW[3] - (np.arange(h) + .5)/k; n = int(round(N*k)); c0, a0, z0 = land(n)
    ox, oy = int(round((X0 - VIEW[0])*k)), int(round((VIEW[1] + VIEW[3] - Y0 - N)*k)); c = np.zeros((h, w, 3), np.float32); z = np.full((h, w), SEA - 30, np.float32); ys, xs = slice(max(0, -oy), min(n, h - oy)), slice(max(0, -ox), min(n, w - ox)); ty, tx = slice(ys.start + oy, ys.stop + oy), slice(xs.start + ox, xs.stop + ox); c[ty, tx], z[ty, tx] = c0[ys, xs], z0[ys, xs]
    XX, YY = np.meshgrid(x.astype(np.float32), y.astype(np.float32)); mere = ((XX - M["x"])/(M["rx"]*1.15))**2 + ((YY - M["y"])/(M["ry"]*1.15))**2 < 1; d = np.where(mere, M["z"] - z, SEA - z)
    big = max(w, h); paper = clouds(big, 7, 5, 6)[:h, :w]; fibre = clouds(big, 240, 9, 3)[:h, :w]
    way = size(np.asarray(Image.open(f"{ROOT}/public/l_a.png").convert("RGB"))[::-1, :, 0].astype(np.float32)/255, n); wy = np.zeros((h, w), np.float32); wy[ty, tx] = way[ys, xs]; wy = soft(wy, 1); CAMPS = [e[:2] for e in json.load(open(f"{ROOT}/public/land.json")).get("camps", [])]
    for q, e in CAMPS: wy *= step(8, 11, np.hypot(XX - q, YY - e))        # the map keeps the camps to itself
    # land: calmer and warmer colours, brush, hills
    g = c @ np.array([.30, .59, .11], np.float32); c = np.clip(g[..., None] + (c - g[..., None])*.62, 0, 1)**.86; c = c*np.array([1.10, .98, .74], np.float32); c = brush(c, 3.2); c = c*.80 + .20*np.array([.60, .50, .33], np.float32)
    lum = soft(c @ np.array([.30, .59, .11], np.float32), 1.5); tree = step(1.00, .92, soft(c[..., 0], 1.5)/(soft(c[..., 1], 1.5) + 1e-3)); row = .5 + .5*np.sin((YY*.99 - XX*.139)*1.9); c = mix(c, np.array([.455, .365, .245], np.float32)*(.84 + .24*row)[..., None], soft(FIELDS(XX, YY).astype(np.float32), 1)*(1 - tree)*.92)      # ploughed land with its furrows
    hill = np.clip(shade(z, k, 5, 1.5), .42, 1.5)*.6 + np.clip(shade(z, k, 2, 1.0), .5, 1.4)*.4; c *= hill[..., None]
    c = mix(c, np.array([.74, .62, .42], np.float32)*(.92 + .16*fibre[..., None]), step(.32, .62, wy)*.85); rim = step(.10, .30, wy)*(1 - step(.34, .60, wy)); c = mix(c, np.array([.20, .13, .07], np.float32), rim*.42)
    # sea: painted in three washes, lighter towards the shore, with two pale lines along it
    far = soft((d > 0).astype(np.float32), 9); s = mix(np.full((h, w, 3), (.45, .52, .47), np.float32), np.array([.19, .28, .31], np.float32), step(.45, 1, soft(far, 14))); s *= (.86 + .28*paper)[..., None]*(.96 + .08*fibre)[..., None]
    for lv, st in ((.72, .32), (.90, .18)): s = mix(s, np.array([.70, .72, .60], np.float32), np.exp(-((far - lv)/.022)**2)*st)
    sea = step(-.10, .15, d); c = mix(c, s, sea); ink = np.exp(-((soft(sea, .8) - .5)/.30)**2)*(soft(sea, 1) > .02)*(soft(sea, 1) < .98); c = mix(c, np.array([.13, .085, .05], np.float32), np.clip(ink*(.62 + .5*paper), 0, .92))
    c = houses(c, k)
    # paper and a darker edge
    c *= (.90 + .20*paper)[..., None]*(.97 + .06*fibre)[..., None]; e = np.minimum(np.minimum(XX - VIEW[0], VIEW[0] + VIEW[2] - XX), np.minimum(YY - VIEW[1], VIEW[1] + VIEW[3] - YY)); c *= (.62 + .38*step(0, 85, e + 26*(paper - .5)))[..., None]
    save(c, "map_world.webp", 84)
if __name__ == "__main__":
    what = sys.argv[1:] or ["round", "world"]
    if "round" in what: round_map()
    if "world" in what: world_map()
