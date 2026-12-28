# python3 tools/arch.py [file]   the arch over the vault: eight straight blocks stood there like a fan, overlapping inside and gaping outside. Cuts them into wedges that fit, with a hair of a joint. A second run changes nothing one could see
import json, struct, sys, math, numpy as np
F = sys.argv[1] if len(sys.argv) > 1 else "public/scene.glb"; b = bytearray(open(F, "rb").read()); n = struct.unpack("<I", b[12:16])[0]; J = json.loads(b[20:20 + n]); base = 20 + n + 8
CX, CY, HALF, JOINT = -3.62, 6.40, math.pi/16, .006      # the middle of the ring, half the angle of a stone, half a joint
def place(i): a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; return base + v.get("byteOffset", 0) + a.get("byteOffset", 0), a
p = next(m for m in J["meshes"] if m["name"].startswith("ruins"))["primitives"][0]; (po, pa), (no, _), (io, ia) = place(p["attributes"]["POSITION"]), place(p["attributes"]["NORMAL"]), place(p["indices"])
P = np.frombuffer(b, np.float32, pa["count"]*3, po).reshape(-1, 3).copy(); N = np.frombuffer(b, np.float32, pa["count"]*3, no).reshape(-1, 3).copy(); I = np.frombuffer(b, {5123: np.uint16, 5125: np.uint32}[ia["componentType"]], ia["count"], io).reshape(-1, 3)
d = P[:, :2] - (CX, CY); r = np.hypot(*d.T); done = 0; near = (r > .55) & (r < 1.95) & (np.abs(P[:, 2] + 30.5) < .56) & (d[:, 1] > -.35)
for k in range(8):
    a = (k + .5)*math.pi/8; ax = np.array([math.cos(a), math.sin(a)]); tx = np.array([-ax[1], ax[0]]); u, t = d @ ax, d @ tx
    tri = [f for f in I if near[f].all() and (np.abs(t[f]) < .34).all() and (u[f] > .7).all()]; ids = np.unique(tri) if tri else np.array([], int)
    # one block = 24 corners; take only those whose blocks lie along this very axis
    box = [i for i in ids if abs(abs(N[i, :2] @ ax) - 1) < 2e-2 or abs(abs(N[i, :2] @ tx) - 1) < .06 or abs(abs(N[i, 2]) - 1) < 1e-3]; box = np.array(sorted(box))
    if len(box) < 24: print("stone", k, "found", len(box), "corners: left alone"); continue
    for i in box: half = max(.02, u[i]*math.tan(HALF) - JOINT); P[i, :2] = (CX, CY) + ax*u[i] + tx*math.copysign(half, t[i])
    for f in tri:
        if not all(i in box for i in f): continue
        m = np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]]); l = np.linalg.norm(m)
        if l > 1e-9:
            m /= l
            for i in f: N[i] = m if m @ N[i] > 0 else -m
    done += 1; print("stone", k, len(box), "corners, from", u[box].min().round(2), "to", u[box].max().round(2))
b[po:po + P.nbytes] = P.tobytes(); b[no:no + N.nbytes] = N.tobytes(); acc = J["accessors"][p["attributes"]["POSITION"]]; print(done, "stones; box of the mesh before", [round(x, 2) for x in acc.get("min", [])], "after", P.min(0).round(2)); open(F, "wb").write(b)
