// Where the server is. The only place that says so: a build for somewhere else, e.g. a client on Steam, sets VITE_SERVER and touches nothing else
export const SERVER = import.meta.env?.VITE_SERVER ?? "ws://127.0.0.1:5293/play";
// for the tests: ?port=5294 means another server on this computer
export const serverFor = query => { const port = +query.get("port"); return port ? `ws://127.0.0.1:${port}/play` : SERVER; };
