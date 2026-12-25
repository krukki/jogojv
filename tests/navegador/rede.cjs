/* Três pessoas numa sala, num servidor de mensagens local.
   npm i --no-save playwright aedes ws   e depois   node tests/navegador/rede.cjs <historia|versus|infeccao> [andar] */
const { arquivos, mensagens, navegador } = require('./servidor.cjs'); const modo = process.argv[2] || 'historia', andar = +process.argv[3] || 0;
(async () => {
  const s = await arquivos(), m = await mensagens(), b = await navegador(), T = Date.now(), erros = [], P = []; let n = 0;
  const confere = (v, t) => { console.log(((Date.now() - T)/1000).toFixed(1) + 's', v ? 'ok ' : 'ERRO', t); if (!v) erros.push(t); };
  const todos = (l, e, t = 20000) => Promise.all(l.map(p => p.waitForFunction(e, null, { timeout:t }))), le = (l, e) => Promise.all(l.map(p => p.evaluate(e)));
  try {
    for (const nome of ['Ana', 'Beto', 'Caio']){ const c = await b.newContext({ viewport:{ width:320, height:180 } }); await c.addInitScript(`localStorage['nao-se-mexa'] = JSON.stringify({ opts:{ name:'${nome}' } })`); const p = await c.newPage(); p.on('pageerror', e => erros.push(nome + ' ' + (e.stack || e))); p.on('console', x => x.type() === 'error' && erros.push(nome + ' ' + x.text())); P.push(p); }
    await Promise.all(P.map(p => p.goto(`${s.url}?teste=rede&q=baixa&broker=${encodeURIComponent(m.url)}`))); await todos(P, 'window.G && G.pronto');
    // sem desenho, o relógio do jogo anda por aqui
    await le(P, "G.semfoco = 1; window.ult = performance.now(); setInterval(() => { const n = performance.now(); let d = Math.min(.3, (n - ult)/1000); ult = n; while (d > 0 && G.state === 'play'){ G.step(Math.min(d, .033)); d -= .033; } }, 33)");
    const [h, g1, g2] = P; await h.click('[data-go=online]'); await h.click('[data-g=cria]'); await todos([h], "G.ui === 'lobby'"); const sala = await h.evaluate('G.net.code');
    for (const p of [g1, g2]){ await p.click('[data-go=online]'); await p.fill('#cd', sala); await p.click('[data-g=entra]'); await todos([p], "G.ui === 'lobby'"); } await todos(P, 'G.net.players.length === 3'); confere(true, 'três na sala ' + sala);
    await h.evaluate(`Object.assign(G.net.set, { mode:'${modo}', floor:${andar}, pick:'${modo === 'historia' ? '' : 'g1'}' }); G.net.start(${andar})`); await todos(P, "G.state === 'play'", 40000); await h.waitForTimeout(1200); confere(new Set(await le(P, 'G.sim.items.length + G.sim.F.id')).size === 1, 'mesmo andar e mesmos itens para todos');
    const d = await g2.evaluate("(() => { const d = G.sim.F.doors.find(d => d.leaf && !d.locked && !d.open); G.me.x = d.x + (d.axis === 'z' ? 0 : .8); G.me.z = d.z + (d.axis === 'z' ? .8 : 0); setTimeout(() => G.act('d' + d.i), 500); return d.i; })()"); await todos(P, `G.sim.F.doors[${d}].open`, 6000); confere(true, 'porta aberta por um, aberta para todos');
    const pos = await le(P, "(p => [p.x, p.z].map(v => v.toFixed(1)).join())(G.sim.players.get('g2'))"); confere(new Set(pos).size === 1, 'todos veem o Caio no mesmo lugar: ' + pos[0]);
    if (modo === 'historia'){
      const id = await g2.evaluate("(() => { const n = G.sim.targets().find(t => t.item && ['key', 'fuse', 'slide', 'dev'].includes(t.item.type)); G.me.x = n.x; G.me.z = n.z; setTimeout(() => G.act(n.id), 500); return n.id; })()"); await todos(P, `!G.sim.targets().some(t => t.id === '${id}')`, 6000); confere(new Set(await le(P, 'JSON.stringify(G.sim.inv)')).size === 1, 'item pego por um, guardado para todos');
      await g1.evaluate("(() => { const d = G.sim.F.device; G.me.x = d.x; G.me.z = d.z; })()"); await todos([h], "Math.hypot(G.sim.players.get('g1').x - G.me.x, G.sim.players.get('g1').z - G.me.z) > 5", 5000); // longe dos outros
      await h.evaluate("(() => { const J = G.sim.joao, p = G.sim.players.get('g1'); Object.assign(J, { active:true, state:'caça', prey:'g1', x:p.x + .5, z:p.z, timer:20 }); })()"); await todos([g1], "G.ui === 'scare'", 6000); confere((await le([h, g2], 'G.ui')).every(u => u !== 'scare'), 'o susto é só de quem foi pego'); await todos([g1], "G.ui === ''", 9000);
      await h.evaluate("(() => { const S = G.sim; for (const f of ['power', 'projector', 'cabinet']) S.emit('liga', { flag:f }); G.remote('h', { k:'nada' }); })()"); await todos(P, 'G.sim.flags.power', 5000);
      for (const p of P) await p.evaluate("(() => { const e = G.sim.targets().find(t => t.id === 'saida'); G.me.x = e.x; G.me.z = e.z; setTimeout(() => G.act('saida'), 450); })()"); await todos(P, `G.state === 'play' && G.run.floor === ${andar + 1}`, 30000); confere(true, 'todos subiram juntos');
    } else {
      await h.evaluate('G.sim.t = Math.max(G.sim.t, 13)'); await g1.evaluate("(() => { const p = G.sim.players.get('g2'); G.me.x = p.x + .3; G.me.z = p.z; })()"); await todos(P, "G.state === 'over' || G.sim.players.get('g2').role === 'joao' || G.sim.players.get('g2').down || G.sim.players.get('g2').shots > 0", 8000); confere(true, 'João Vitão alcança um aluno');
      await h.evaluate("G.state === 'play' && (G.sim.emit('fim', { r:'joao' }), G.remote('h', { k:'nada' }))"); await todos(P, "document.querySelector('#ui h2')", 8000); await h.click('[data-g=sala]'); await todos(P, "G.ui === 'lobby'", 8000); confere(true, 'fim da rodada e volta para a sala');
      await h.evaluate('G.net.start(0)'); await todos(P, "G.state === 'play'", 30000); confere(true, 'outra rodada começa'); }
    await g2.close(); await todos([h, g1], "G.net.players.length === 2", 4000); confere(true, 'quem sai some da lista'); await h.close(); await todos([g1], "G.state === 'menu' && !G.net.on", 6000); confere(true, 'dono saiu, convidado volta ao menu');
  } catch (e){ erros.push(e.message); for (const p of P) if (!p.isClosed()) console.log(await p.evaluate("JSON.stringify([G.state, G.ui, G.err && G.err.stack])").catch(() => '')); }
  console.log(erros.length ? 'FALHOU' : 'PASSOU', modo, [...new Set(erros)].join('\n').slice(0, 1500)); await b.close(); s.fecha(); m.fecha(); process.exit(erros.length ? 1 : 0); })();
