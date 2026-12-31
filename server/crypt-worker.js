// The worker of crypts.js: one floor after the other, see crypt-build.js
import { make } from "./crypt-build.js";
// Really one after the other: the first build waits for its files, and a second one starting meanwhile would put its walls into the same floor
let line = Promise.resolve();
self.onmessage = e => { line = line.then(() => one(e.data)); };
const one = async ({ no, ask }) => { try { self.postMessage({ no, made: await make(ask) }); } catch (err) { self.postMessage({ no, error: err.message }); } };
self.postMessage({ ready: true });
