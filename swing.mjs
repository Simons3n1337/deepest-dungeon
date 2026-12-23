// for the tests: how the body whips round during quick A-D taps. rows = [ms, speed, body] per picture
export const watch = (p, id = 0, count = 150) => p.evaluate(([id, count]) => new Promise(done => { const { G, scene, me, S } = window.__t, v = id && G.view.find(v => v.unit.id === id), q = v ? v.person : me, out = []; const o = scene.onAfterRenderObservable.add(() => { out.push([performance.now(), v ? v.unit.speed : S.speed, q.body]); if (out.length > count) { scene.onAfterRenderObservable.remove(o); done(out); } }); }), [id, count]);
// turn_ms: from 80 % of one side to 80 % of the other, usual one; sideways: share of the moving pictures in which the body is all the way round
export function turning(rows) {
  const EDGE = Math.PI/2*.8, move = rows.filter(r => r[1] > .12), took = []; let left = null, side = 0;
  for (let i = 1; i < rows.length; i++) { const [t0, , a] = rows[i - 1], [t1, , b] = rows[i], at = e => t0 + (t1 - t0)*(e - a)/(b - a); for (const s of [1, -1]) { if (a*s >= EDGE && b*s < EDGE) { left = at(EDGE*s); side = s; } if (a*s < EDGE && b*s >= EDGE && left !== null && side === -s) { took.push(at(EDGE*s) - left); left = null; } } }
  took.sort((a, b) => a - b); return { moving: move.length, slowest: +Math.min(...move.map(r => r[1])).toFixed(2), turns: took.length, turn_ms: Math.round(took[took.length >> 1] ?? -1), longest_ms: Math.round(took.at(-1) ?? -1), sideways: +(move.filter(r => Math.abs(r[2]) >= EDGE).length/Math.max(1, move.length)).toFixed(2) };
}
