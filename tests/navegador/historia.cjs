/* O robô joga a história no navegador, com menus, sons e desenho de verdade.
   npm i --no-save playwright   e depois   node tests/navegador/historia.cjs <andar 0-4> [final] [tudo]
   Com "tudo", segue daquele andar até o final do jogo numa partida só, sem recarregar a página. */
const { arquivos, navegador } = require('./servidor.cjs'); const andar = +process.argv[2] || 0, final = process.argv[3] || 'fuga', tudo = process.argv[4] === 'tudo', LIMITE = tudo ? 420000 : 70000;
(async () => {
  const s = await arquivos(), b = await navegador(), T = Date.now(), seg = () => ((Date.now() - T)/1000).toFixed(1) + 's', erros = []; let ok = false;
  try {
    const c = await b.newContext({ viewport:{ width:320, height:180 } }), p = await c.newPage(); p.on('pageerror', e => erros.push(e.stack || String(e))); p.on('console', m => m.type() === 'error' && erros.push(m.text())); p.on('response', r => r.status() >= 400 && erros.push(r.status() + ' ' + r.url()));
    const paginas = final === 'velar' ? ['t1', 't2', 't3', 't4', 't5', 'a1', 'a2', 'a3', 'a4', 'a5', 'l1', 'l2', 'f1', 'f2'] : []; const salvo = { opts:{}, run:{ floor:andar, level:'normal', seed:1000 + andar, kept:paginas, filter:andar > 1 ? 1 : 0, bulbs:1, stats:{ t:0, joao:0, shots:0, blur:0 } } };
    await c.addInitScript(`localStorage['nao-se-mexa'] || (localStorage['nao-se-mexa'] = ${JSON.stringify(JSON.stringify(salvo))})`); await p.goto(s.url + '?teste=leve&q=' + (process.env.Q || 'baixa')); await p.waitForFunction('window.G && (G.pronto || G.err)', null, { timeout:40000 });
    await p.evaluate("(async () => { G.semfoco = 1; G.fixo = 1; window.R = await import('/tools/robo.js'); document.querySelector('[data-go=cont]').click(); })()"); let visto = '';
    while (Date.now() - T < LIMITE){
      const [st, ui, fl] = await p.evaluate('[G.state, G.ui, G.run?.floor]'); if (st + fl !== visto) console.log(seg(), visto = st + fl); if (await p.evaluate('!!G.err')) throw new Error(await p.evaluate('G.err.stack || G.err.message'));
      if (!tudo && fl > andar || st === 'end'){ ok = true; break; } if (st === 'load' || st === 'intro'){ await p.keyboard.press('Enter'); await p.waitForTimeout(250); }
      else if (st === 'play'){ await p.evaluate('G.parado = 1'); const r = await p.evaluate(`R.jogar(G, { final:'${final}' })`); await p.evaluate('G.parado = 0'); console.log(seg(), JSON.stringify(r).slice(0, 300)); if (r.wait) await p.waitForFunction("G.ui !== 'scare'", null, { timeout:15000 }); else await p.waitForTimeout(400); }
      else { const de = await p.$('[data-g=de]'); if (de) await de.click(); await p.waitForTimeout(300); } }
  } catch (e){ erros.push(e.stack); }
  console.log(ok && !erros.length ? 'PASSOU' : 'FALHOU', 'andar', andar, seg(), [...new Set(erros)].join('\n').slice(0, 1500)); await b.close(); s.fecha(); process.exit(ok && !erros.length ? 0 : 1); })();
