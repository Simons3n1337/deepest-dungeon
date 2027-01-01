// Isolated two-player test fixture, run by walltest.mjs. Use the ordinary
// socket server and map with a deterministic starting point for each player.
import { World } from "../server/world.js";
import { EAVE } from "./spots.js";
if (process.env.DB !== ":memory:" || process.env.PORT !== "5306")
  throw new Error("This scene only runs on the temporary test server");
const join = World.prototype.join;
World.prototype.join = function (hello, send, now) {
  const player = join.call(this, hello, send, now);
  const { x, y, h } = EAVE.back(hello.name === "Runner" ? 4.065 : 5);
  const map = player.place.map;
  player.place.putAt(player, { x, y, z: map.floorAt(x, y, map.gz(x, y)), h });
  return player;
};
await import("../server/server.js");
