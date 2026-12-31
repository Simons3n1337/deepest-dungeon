// Where the server is. The only place that says so: a build for somewhere else, e.g. a client on Steam, sets VITE_SERVER and touches nothing else
// On this computer it is the program on port 5293; anywhere else the page and the server share one address, and the web server in front hands /play on
const at = globalThis.location, HOME = !at?.hostname || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(at.hostname);
export const SERVER = import.meta.env?.VITE_SERVER ?? (HOME ? "ws://127.0.0.1:5293/play" : `${at.protocol === "https:" ? "wss" : "ws"}://${at.host}/play`);
// for the tests: ?port=5294 means another server on this computer
export const serverFor = query => { const port = +query.get("port"); return port && HOME ? `ws://127.0.0.1:${port}/play` : SERVER; };
