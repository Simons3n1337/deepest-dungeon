// Pick a matching pair before the materials are made. An artist can replace
// either original PNG while working. A stale pack must never remap its UVs.
export async function stoneSheets(engine, quality) {
  const names = {};
  if (quality === "full") return names;
  const caps = engine.getCaps();
  await Promise.all(["quarry", "carved"].map(async sheet => {
    const dir = "stone-pack/";
    try {
      const file = await fetch("/" + dir + sheet + ".json", {cache:"no-cache"});
      if (!file.ok) return;
      const manifest = await file.json();
      // Older packs are 4096 x 8192. A 10240-row carved sheet can use the
      // half pair on 8192 hardware without reducing the quarry texture.
      const [width,height] = manifest.size ?? [4096,8192];
      const native = !!caps.bptc && caps.maxTextureSize >= Math.max(width,height) && quality !== "half";
      const pair = [sheet + ".png", sheet + "_n.png"];
      const ok = await Promise.all(pair.map(async name => {
        const [bytes, seconds] = manifest[name];
        const src = await fetch("/" + name, {method:"HEAD", cache:"no-cache"});
        return src.ok && +src.headers.get("Content-Length") === bytes &&
          Date.parse(src.headers.get("Last-Modified")) === seconds*1000;
      }));
      if (ok.every(Boolean)) {
        for (const name of pair) names[name]=dir+name.slice(0,-4)+(native?".ktx":".half.png");
      } else {
        console.info("Using fresh source maps until repacked",sheet);
      }
    } catch (e) {
      console.warn("No matching stone pack for " + sheet, e.message);
    }
  }));
  return names;
}
