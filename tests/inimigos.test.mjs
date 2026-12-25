// robôs jogam partidas inteiras sem tela: confere que os inimigos funcionam, são justos e que dá para terminar
import test from 'node:test'; import assert from 'node:assert/strict';
import { FLOORS } from '../js/floors.js'; import { Sim, movePlayer } from '../js/sim.js'; import { findPath, lineOfSight } from '../js/plan.js';

export function play(floor, seed, o = {}){
  const S = new Sim({ floor, seed, level:o.level || 'normal' }), p = S.addPlayer(1), st = { t:0, spots:0, caught:0, flashes:0, exposed:0, joaoTime:0, lambeTime:0, nan:0, stuck:0, max:0, doors:0 }; p.stam = 1; let path = null, pi = 0, goalId = null, flee = 0, sinceMove = 0, avoid = new Map(); const lidas = new Set(); const dt = 1/30, D = S.def;
  const pass = d => !d.locked;
  const goal = () => { // o que falta fazer, na ordem
    const T = S.targets(), by = id => T.find(t => t.id === id), it = T.filter(t => t.kind === 'item' && (o.notes || !t.item.note) && (avoid.get(t.id) || 0) < S.t);
    const lockD = S.F.doors.find(d => d.locked && d.lock?.key && S.inv.key.includes(d.lock.key)); if (lockD){ const b = by('d' + lockD.i), z = lockD.axis === 'z'; for (const k of [-.9, .9]){ const x = b.x + (z ? 0 : k), zz = b.z + (z ? k : 0); if (findPath(S.F, p.x, p.z, x, zz, pass)) return { ...b, x, z:zz }; } }
    const near = l => l.map(t => { const q = findPath(S.F, p.x, p.z, t.x, t.z, pass); return [q ? q.length_m : 1e9, t]; }).filter(q => q[0] < 1e9).sort((a, b) => a[0] - b[0])[0]?.[1];
    const quest = near(it.filter(t => ['key', 'fuse', 'slide', 'dev', 'stop', 'fix'].includes(t.item.type) || (o.notes && t.item.note))); if (quest) return quest;
    if (D.id === 'andar1'){ const b = S.F.props.filter(q => q.model === 'board' && String(q.data?.board).includes('_') && !lidas.has(q)).map(q => ({ id:'lousa', kind:'ir', x:q.x + Math.sin(q.rot)*2.2, z:q.z + Math.cos(q.rot)*2.2, r:1.6, q })); const n = near(b); if (n){ if (Math.hypot(n.x - p.x, n.z - p.z) < 1.6) lidas.add(n.q); else return n; } }
    const dv = by('dev'); if (dv && (D.device.kind === 'keypad' || Object.keys(D.device.need).some(k => S.inv[k] > 0))) return dv;
    if (S.flags.empty) return by(o.final || 'fuga') ; if (D.id === 'subsolo' && S.flags.revealed) return { id:'estudio', kind:'ir', x:18.5, z:27.5, r:1 }; return by('saida'); };
  while (st.t < (o.max || 900) && !S.over){
    st.t += dt; const hunted = S.joao.active && S.joao.state === 'caça' && S.joao.prey === 1, aimed = S.lambe.active && S.lambe.state === 'mira' && S.lambe.target === 1; flee -= dt;
    if (!path || pi >= path.length || (hunted && flee <= 0)){
      let g = goal(); if (hunted && o.smart !== false){ flee = 1.2; const s = S.hiddenFrom(S.joao); g = { id:'foge', x:s[0], z:s[1], r:.5 }; }
      if (g){ const d = Math.hypot(g.x - p.x, g.z - p.z); if (d < g.r && g.id !== 'foge' && g.kind !== 'ir'){ const ok = S.act(1, g.id, g.kind === 'device' && D.device.kind === 'keypad' ? { code:S.code.join('') } : {}); if (!ok) avoid.set(g.id, S.t + 5); path = null; } else { path = findPath(S.F, p.x, p.z, g.x, g.z, pass); pi = 1; if (!path) avoid.set(g.id, S.t + 5); goalId = g.id; } }
    }
    const inp = { f:0, s:0, run:false, crouch:false };
    if (path && pi < path.length){ const [x, z] = path[pi], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); const last = pi === path.length - 1, tg = goalId && S.targets().find(t => t.id === goalId); if (tg && tg.kind !== 'final' && Math.hypot(tg.x - p.x, tg.z - p.z) < tg.r*.8 && (tg.kind === 'door' || lineOfSight(S.F, p.x, p.z, tg.x, tg.z, 3))){ path = null; } else if (d < .22){ pi++; } else { p.yaw = Math.atan2(-dx, -dz); inp.f = 1; inp.run = hunted || (aimed && S.lambe.charge > .35) || S.flags.finale; for (const q of S.F.doors) if (q.leaf && !q.open && !q.locked && q.kind !== 'front' && Math.abs(q.axis === 'z' ? p.z - q.line : p.x - q.line) < .75 && (q.axis === 'z' ? p.x > q.u0 - .3 && p.x < q.u1 + .3 : p.z > q.u0 - .3 && p.z < q.u1 + .3)){ S.act(1, 'd' + q.i); st.doors++; } } if (last && pi >= path?.length) path = null; }
    if (aimed && o.smart !== false && S.lambe.charge > .35 && !inp.f){ p.yaw += .05; inp.f = 1; inp.run = true; }
    const ox = p.x, oz = p.z; movePlayer(S.F, p, inp, dt); if (inp.f && Math.hypot(p.x - ox, p.z - oz) < .002) sinceMove += dt; else sinceMove = 0; if (sinceMove > 1.5){ st.stuck++; path = null; sinceMove = 0; p.yaw += 1.3; movePlayer(S.F, p, { f:1, s:1, run:false }, .3); }
    S.update(dt); if (![p.x, p.z, S.joao.x, S.joao.z, S.lambe.x, S.lambe.z].every(Number.isFinite)) st.nan++; if (S.joao.active) st.joaoTime += dt; if (S.lambe.active) st.lambeTime += dt;
    if (S.joao.active && !S.F.roomOf(S.joao.x, S.joao.z)) st.nan++;
    for (const e of S.drain()){ if (e.e === 'viu') st.spots++; if (e.e === 'pegou'){ st.caught++; path = null; } if (e.e === 'clarao'){ st.flashes++; if (e.hit.includes(1) && p.speed < 2.9){ st.exposed++; S.expose(1); } } }
  }
  st.over = S.over; st.notes = S.kept.size; return st;
}
for (let f = 0; f < 4; f++) test('partida com robô: ' + FLOORS[f].id, () => {
  const R = []; for (let s = 1; s <= 12; s++) R.push(play(f, s*1013)); const sum = k => R.reduce((a, r) => a + r[k], 0), win = R.filter(r => r.over && r.over.r !== 'revelado').length;
  console.log(FLOORS[f].id.padEnd(8), `venceu ${win}/12`, `tempo médio ${(sum('t')/12).toFixed(0)}s`, `visto ${sum('spots')}`, `pego ${sum('caught')}`, `clarões ${sum('flashes')}`, `exposto ${sum('exposed')}`, `João ${(sum('joaoTime')/sum('t')*100).toFixed(0)}%`, `Lambe ${(sum('lambeTime')/sum('t')*100).toFixed(0)}%`, `travou ${sum('stuck')}`);
  assert.equal(sum('nan'), 0); assert.ok(R.every(r => r.over), 'alguma partida não terminou: ' + JSON.stringify(R.map(r => r.over?.r || 'nada'))); assert.ok(sum('joaoTime') > 30); if (f > 0) assert.ok(sum('flashes') > 0);
});
test('rádio: há um em cada andar, chama o João Vitão, a fita acaba e precisa voltar', () => {
  for (let f = 0; f < 4; f++){
    const S = new Sim({ floor:f, seed:5 }), p = S.addPlayer(1); assert.ok(S.radios.length >= 1, FLOORS[f].id + ' sem rádio');
    for (const R of S.radios){ const T = S.targets().find(t => t.id === 'r' + R.i); let perto = false; for (let a = 0; a < 6.28; a += .2) for (const d of [.7, 1, 1.3]){ const x = T.x + Math.cos(a)*d, z = T.z + Math.sin(a)*d; if (S.F.roomOf(x, z) && findPath(S.F, S.def.start[0], S.def.start[1], x, z, () => true)) perto = true; } assert.ok(perto, FLOORS[f].id + ': não dá para chegar no rádio ' + R.i); }
    const R = S.radios[0]; p.x = R.x; p.z = R.z; p.safe = 1e9; Object.assign(S.joao, { active:true, state:'ronda', x:S.def.start[0], z:S.def.start[1], life:1e9 });
    assert.ok(S.act(1, 'r0')); assert.equal(R.on, true); S.stepJoao = () => {}; S.update(1); if (Math.hypot(S.joao.x - R.x, S.joao.z - R.z) < 30){ assert.equal(S.joao.state, 'procura'); assert.deepEqual(S.joao.goal, [R.x, R.z]); }
    for (let t = 0; t < 26; t += .1) S.update(.1); assert.equal(R.on, false); S.act(1, 'r0'); assert.equal(R.on, false, 'a fita ainda está voltando'); for (let t = 0; t < 36; t += .1) S.update(.1); S.act(1, 'r0'); assert.equal(R.on, true); S.act(1, 'r0'); assert.equal(R.on, false);
  }
});
