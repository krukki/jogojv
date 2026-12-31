/* Um convidado pega fusíveis de verdade: anda até eles, olha e aperta E. Depois a conexão dele cai e volta, e uma mensagem se perde no caminho.
   npm i --no-save playwright aedes ws   e depois   node tests/navegador/fusivel.cjs [historia|versus] */
const { arquivos, mensagens, navegador } = require('./servidor.cjs'), modo = process.argv[2] || 'historia';
(async () => {
  const s = await arquivos(), m = await mensagens(), b = await navegador(), T = Date.now(), erros = [], P = [];
  const confere = (v, t) => { console.log(((Date.now() - T)/1000).toFixed(1) + 's', v ? 'ok ' : 'ERRO', t); if (!v) erros.push(t); };
  const espera = (p, e, t = 8000) => p.waitForFunction(e, null, { timeout:t }).then(() => true, () => false);
  try {
    for (const nome of ['Ana', 'Beto']){ const c = await b.newContext({ viewport:{ width:320, height:180 } }); await c.addInitScript(`localStorage['nao-se-mexa'] = JSON.stringify({ opts:{ name:'${nome}' } })`); const p = await c.newPage(); p.on('pageerror', e => erros.push(nome + ' ' + (e.stack || e))); P.push(p); }
    await Promise.all(P.map(p => p.goto(`${s.url}?teste=rede&q=baixa&broker=${encodeURIComponent(m.url)}`))); for (const p of P) await espera(p, 'window.G && G.pronto', 30000);
    for (const p of P) await p.evaluate("G.semfoco = 1; window.ult = performance.now(); setInterval(() => { const n = performance.now(); let d = Math.min(.3, (n - ult)/1000); ult = n; while (d > 0 && G.state === 'play'){ G.step(Math.min(d, .033)); d -= .033; } }, 33)");
    const [h, g] = P; await h.click('[data-go=online]'); await h.click('[data-g=cria]'); await espera(h, "G.ui === 'lobby'"); await g.click('[data-go=online]'); await g.fill('#cd', await h.evaluate('G.net.code')); await g.click('[data-g=entra]'); await espera(g, "G.ui === 'lobby'");
    await h.evaluate(`Object.assign(G.net.set, { mode:'${modo}', floor:0, pick:'${modo === 'historia' ? '' : 'h'}' }); G.net.start(0)`); for (const p of P) confere(await espera(p, "G.state === 'play'", 30000), 'carregou'); await h.evaluate('G.sim.joao.timer = 1e9; for (const p of G.sim.players.values()) p.safe = 1e9'); await h.waitForTimeout(800);
    // anda até um lugar de onde dá para ver o fusível, olha para ele e aperta E
    const pega = async t => { const n = await h.evaluate('G.sim.inv.fuse'), id = await g.evaluate(`(async () => { const { resolveCircle, lineOfSight } = await import('./js/plan.js'), S = G.sim, me = G.me, i = S.items.find(i => i.type === 'fuse'); if (!i) return 0;
        for (let r = .5; r < 1.6; r += .2) for (let a = 0; a < 6.28; a += .3){ const x = i.x + Math.cos(a)*r, z = i.z + Math.sin(a)*r, [u, v] = resolveCircle(S.F, x, z, .3); if (Math.hypot(u - x, v - z) > .01 || !lineOfSight(S.F, x, z, i.x, i.z, 3)) continue; Object.assign(me, { x, z, vx:0, vz:0, yaw:Math.atan2(x - i.x, z - i.z) }); me.pitch = Math.atan2(i.y + .04 - me.eye, Math.hypot(x - i.x, z - i.z)); return i.id; } return -1; })()`);
      const mira = await espera(g, `G.targ?.item?.id === ${id}`, 4000); await g.waitForTimeout(400); await g.keyboard.press('e'); const ok = mira && await espera(h, `G.sim.inv.fuse === ${n + 1}`, 6000) && await espera(g, `G.sim.inv.fuse === ${n + 1} && !G.sim.items.some(i => i.id === ${id})`, 6000); confere(ok, t + (mira ? '' : ' (não mirou)')); };
    await pega('convidado pega um fusível');
    await g.evaluate('G.net.c.stream.destroy()'); await g.waitForTimeout(500); await espera(g, 'G.net.c.connected', 9000); await g.waitForTimeout(700); await pega('a conexão caiu e voltou: convidado pega outro');
    confere(await h.evaluate('G.net.players.length === 2 && !G.sim.players.get("g1").gone'), 'ele continua na sala');
    // o pedido se perde uma vez; depois, o aviso do dono se perde
    await g.evaluate("(() => { const n = G.net, f = n.pub; let k = 1; n.pub = function (t, m){ if (m.t === 'q' && k-- > 0) return; f.call(this, t, m); }; })()"); await pega('o pedido se perdeu: o jogo pede de novo');
    const d = await h.evaluate("(() => { const n = G.net, f = n.pub; let k = 1; n.pub = function (t, m){ if (m.t === 'ev' && k-- > 0) return; f.call(this, t, m); }; const S = G.sim, d = S.F.doors.find(d => d.leaf && !d.locked && !d.open); S.emit('porta', { i:d.i, open:true, swing:1 }); G.remote('h', { k:'nada' }); return d.i; })()"); confere(await espera(g, `G.sim.F.doors[${d}].open`, 6000), 'o aviso se perdeu: o convidado se acerta sozinho');
  } catch (e){ erros.push(e.stack || e.message); }
  console.log(erros.length ? 'FALHOU' : 'PASSOU', 'fusivel', modo, [...new Set(erros)].join('\n').slice(0, 1500)); await b.close(); s.fecha(); m.fecha(); process.exit(erros.length ? 1 : 0); })();
