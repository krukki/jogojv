import test from 'node:test'; import assert from 'node:assert/strict';
import { FLOORS } from '../js/floors.js'; import { buildFloor, flood, navNearest, navPos, resolveCircle, findPath, lineOfSight, groundAt } from '../js/plan.js'; import { Sim, movePlayer } from '../js/sim.js'; import { layoutCharts } from '../js/lightmap.js'; import { NOTES } from '../js/story.js';

for (const [n, def] of FLOORS.entries()) test('andar ' + def.id, async t => {
  const F = buildFloor(def), s = navNearest(F, def.start[0], def.start[1]), all = flood(F, s, () => true).dist;
  await t.test('todas as salas são alcançáveis', () => { for (const r of F.rooms){ let ok = 0, tot = 0; F.nav.free.forEach((f, c) => { if (!f) return; const [x, z] = navPos(F, c); if (F.roomOf(x, z) === r){ tot++; if (all[c] >= 0) ok++; } }); assert.ok(ok > 12 && ok >= tot*.8, `${r.name}: ${ok}/${tot}`); } });
  await t.test('todo lugar de item tem um móvel embaixo', () => { const no = F.spots.filter(p => p.y > .3 && !F.props.some(q => p.x > q.box.x0 - .06 && p.x < q.box.x1 + .06 && p.z > q.box.z0 - .06 && p.z < q.box.z1 + .06 && q.box.y1 > p.y - .1 && q.box.y0 < p.y)); assert.deepEqual(no.map(p => [p.room, p.x, p.y, p.z]), []); });
  await t.test('item nenhum fica dentro de enfeite e todos são vistos de pé', () => {
    const bad = []; for (const p of F.spots){
      const y = p.y + .05, own = p.prop; if (F.props.some(q => q.on && q !== own && p.x > q.box.x0 && p.x < q.box.x1 && p.z > q.box.z0 && p.z < q.box.z1 && y > q.box.y0 && y < q.box.y1 - .02)){ bad.push('dentro ' + own?.model + ' ' + p.room); continue; }
      let see = false; for (let a = 0; a < 6.28 && !see; a += .26) for (const r of [.7, .95, 1.2]){ const x = p.x + Math.cos(a)*r, z = p.z + Math.sin(a)*r, c = navNearest(F, x, z); if (c < 0) continue; const [nx, nz] = navPos(F, c); if (Math.hypot(nx - x, nz - z) > .3 || all[c] < 0) continue;
        let ok = true; for (let i = 1; i < 14 && ok; i++){ const t = i/14, X = nx + (p.x - nx)*t, Z = nz + (p.z - nz)*t, Y = 1.62 + (y - 1.62)*t; for (const q of F.props) if (q !== own && (q.solid || q.on) && X > q.box.x0 && X < q.box.x1 && Z > q.box.z0 && Z < q.box.z1 && Y > q.box.y0 && Y < q.box.y1){ ok = false; break; } } if (ok){ see = true; break; } }
      if (!see) bad.push('escondido ' + own?.model + ' ' + p.room + ' ' + p.x.toFixed(1) + ',' + p.z.toFixed(1)); }
    assert.deepEqual(bad, []); });
  await t.test('começo e saída livres', () => { const [x, z] = resolveCircle(F, def.start[0], def.start[1], .26); assert.ok(Math.hypot(x - def.start[0], z - def.start[1]) < .3); if (def.exit){ const e = F.stair[def.exit]; assert.ok(all[navNearest(F, e.x, e.z)] >= 0); } });
  await t.test('sala trancada só abre com a tranca', () => { const { dist } = flood(F, s, d => !d.locked); const hit = k => { let n = 0; F.nav.free.forEach((f, c) => { const [x, z] = navPos(F, c); if (f && F.roomOf(x, z).k === k && dist[c] >= 0) n++; }); return n; }; for (const d of F.doors) if (d.locked && d.b) assert.equal(Math.min(hit(d.a), hit(d.b)), 0, `${def.id}: entra em ${d.a}/${d.b} sem destrancar`); });
  await t.test('nada pendurado tapa porta ou janela', () => { const bad = []; for (const q of F.props) if (['board', 'cork', 'sign', 'screenwall', 'photo'].includes(q.model)) for (const o of [...F.doors.map(d => ({ ...d, y0:0, y1:d.h })), ...F.windows]){ const z = o.axis === 'z', b = q.box, [a0, a1, b0, b1] = z ? [b.x0, b.x1, b.z0, b.z1] : [b.z0, b.z1, b.x0, b.x1]; if (Math.min(a1, o.u1) - Math.max(a0, o.u0) > .05 && b0 < o.line + .3 && b1 > o.line - .3 && b.y0 < o.y1 - .02 && b.y1 > o.y0 + .02) bad.push(`${q.model} em ${q.room}`); } assert.deepEqual(bad, []); });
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
test('dá para atravessar toda porta andando, dos dois lados, e subir e descer do palco', () => {
  for (const def of FLOORS){
    const F = buildFloor(def), presas = [];
    const anda = (x, z, tx, tz) => { const p = { x, z, y:groundAt(F, x, z), yaw:0, stam:1, speed:0 }; for (let t = 0; t < 5; t += 1/30){ if (Math.hypot(tx - p.x, tz - p.z) < .25) return true; p.yaw = Math.atan2(-(tx - p.x), -(tz - p.z)); movePlayer(F, p, { f:1, s:0 }, 1/30); } return false; };
    for (const d of F.doors) if (d.kind !== 'front'){ d.open = true; d.locked = false; }
    for (const d of F.doors) if (d.kind !== 'front') for (const s of [-1, 1]){ const a = d.axis === 'z' ? [d.x, d.z - s*.7, d.x, d.z + s*.7] : [d.x - s*.7, d.z, d.x + s*.7, d.z]; if (!anda(...a)) presas.push(`${def.id} ${d.a}${d.b} em ${d.x},${d.z} sentido ${s}`); }
    if (def.id === 'ala') for (const [a, b] of [[18.6, 21.5], [27.4, 24.5]]){ if (!anda(25.9, a, 25.9, b)) presas.push('subir no palco ' + a); if (!anda(25.9, b, 25.9, a)) presas.push('descer do palco ' + a); }
    assert.deepEqual(presas, []);
  }
});
