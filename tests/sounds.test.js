import { test, expect } from "bun:test"; import { readFileSync, readdirSync } from "node:fs";
const HERE = new URL("..", import.meta.url).pathname, read = f => readFileSync(HERE + f, "utf8"), index = JSON.parse(read("public/snd.json"));
const files = [...readdirSync(HERE).filter(f => f.endsWith(".js")), ...["ui", "crypt"].flatMap(d => readdirSync(HERE + d).filter(f => f.endsWith(".js")).map(f => `${d}/${f}`))];
// a sound that isn't there makes no noise and no error, so nobody would notice
test("every sound that the game asks for by name is in the sound file", () => {
  const missing = []; let n = 0;
  for (const f of files) for (const [, name] of [...read(f).matchAll(/snd\.play\("([a-z_]*[a-z])"/g), ...(f === "deeds.js" ? read(f).matchAll(/\bplay\(v, "([a-z_]*[a-z])"/g) : [])]) { n++; if (!index[name]) missing.push(`${f}: ${name}`); }
  expect(n).toBeGreaterThan(40); expect(missing).toEqual([]);
});
test("weapons, creatures and steps have all their sounds", () => {
  const want = [...["sword", "axe", "mace", "fists"].flatMap(w => ["swing_" + w, "hit_" + w]), ...["spider", "rat", "bat", "beetle", "skeleton"].flatMap(b => ["notice", "bite", "hurt", "die"].map(k => `${b}_${k}`)), ...["grass", "dirt", "stone", "wood", "water"].map(g => "step_" + g), ...["m", "f"].flatMap(p => ["hurt", "effort", "die"].map(k => `${p}_${k}`)), "toll", "tide"];
  expect(want.filter(n => !index[n]?.length)).toEqual([]);
});
test("no sound lies outside the file, and none overlap", () => {
  let end = 0; for (const [n, L] of Object.entries(index)) for (const [at, len] of L) { expect(at).toBeGreaterThanOrEqual(end - .001); expect(len).toBeGreaterThan(.05); expect(len).toBeLessThan(8); end = at + len; }
});
