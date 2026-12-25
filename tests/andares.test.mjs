import test from 'node:test'; import assert from 'node:assert/strict';
import { FLOORS } from '../js/floors.js'; import { buildFloor, flood, navNearest, navPos, resolveCircle, findPath, lineOfSight } from '../js/plan.js'; import { Sim } from '../js/sim.js'; import { layoutCharts } from '../js/lightmap.js'; import { NOTES } from '../js/story.js';

for (const [n, def] of FLOORS.entries()) test('andar ' + def.id, async t => {
  const F = buildFloor(def), s = navNearest(F, def.start[0], def.start[1]), all = flood(F, s, () => true).dist;
  await t.test('todas as salas são alcançáveis', () => { for (const r of F.rooms){ let ok = 0, tot = 0; F.nav.free.forEach((f, c) => { if (!f) return; const [x, z] = navPos(F, c); if (F.roomOf(x, z) === r){ tot++; if (all[c] >= 0) ok++; } }); assert.ok(ok > 12 && ok >= tot*.8, `${r.name}: ${ok}/${tot}`); } });
  await t.test('começo e saída livres', () => { const [x, z] = resolveCircle(F, def.start[0], def.start[1], .26); assert.ok(Math.hypot(x - def.start[0], z - def.start[1]) < .3); if (def.exit){ const e = F.stair[def.exit]; assert.ok(all[navNearest(F, e.x, e.z)] >= 0); } });
  await t.test('sala trancada só abre com a tranca', () => { const { dist } = flood(F, s, d => !d.locked); const hit = k => { let n = 0; F.nav.free.forEach((f, c) => { const [x, z] = navPos(F, c); if (f && F.roomOf(x, z).k === k && dist[c] >= 0) n++; }); return n; }; for (const d of F.doors) if (d.locked && d.b) assert.equal(Math.min(hit(d.a), hit(d.b)), 0, `${def.id}: entra em ${d.a}/${d.b} sem destrancar`); });
  await t.test('a planta sai igual toda vez', () => { const G = buildFloor(def); assert.deepEqual(G.props.map(p => [p.model, p.x, p.z]), F.props.map(p => [p.model, p.x, p.z])); });
  await t.test('mapa de luz cabe e não se sobrepõe', () => { const L = layoutCharts(F.quads), used = new Uint8Array(L.size*L.size); for (const c of L.charts) for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++){ assert.equal(used[y*L.size + x], 0); used[y*L.size + x] = 1; } });
  await t.test('esconderijos dão para sair', () => { for (const l of F.lockers){ const x = l.x + Math.sin(l.rot)*.75, z = l.z + Math.cos(l.rot)*.75, c = navNearest(F, x, z, 2); assert.ok(c >= 0 && all[c] >= 0, `armário em ${l.x},${l.z}`); } });
  await t.test('200 sementes: tudo pegável, chave nunca atrás da própria porta', () => {
    for (let seed = 1; seed <= 200; seed++){
      const S = new Sim({ floor:n, seed:seed*7919, level:'normal' }), F2 = S.F, open = new Set(), st = navNearest(F2, def.start[0], def.start[1]); let left = S.items.slice(), again = true; const has = new Set();
      while (again){ again = false; const { dist } = flood(F2, st, d => !d.locked || open.has(d.i)); left = left.filter(it => { if (S.spotDist(dist, it) < 0) return true; again = true; if (it.type === 'key') has.add(it.key); return false; }); for (const d of F2.doors) if (d.lock?.key && has.has(d.lock.key) && !open.has(d.i)){ open.add(d.i); again = true; } }
      assert.deepEqual(left, [], `semente ${seed}`); assert.equal(S.items.filter(i => i.note).length, NOTES[def.id].length);
      for (const [k, v] of Object.entries(def.device.need || {})) assert.equal(S.items.filter(i => i.type === k).length, v);
    }
  });
});
