/* Reflexos, luz volumétrica e as qualidades, ligados e desligados com o jogo andando.
   node tests/navegador/efeitos.cjs [pasta para as fotos] */
const { arquivos, navegador } = require('./servidor.cjs'), path = require('node:path'), pasta = process.argv[2];
const salvo = { opts:{ quality:'media' }, run:{ floor:0, level:'normal', seed:9, kept:[], filter:1, bulbs:1, stats:{ t:0, joao:0, shots:0, blur:0 } } };
(async () => {
  const s = await arquivos(), b = await navegador(), erros = [], confere = (v, t) => { console.log(v ? 'ok ' : 'ERRO', t); if (!v) erros.push(t); };
  try {
    const c = await b.newContext({ viewport:{ width:480, height:270 } }), p = await c.newPage(); p.on('pageerror', e => erros.push(e.stack || String(e))); p.on('console', x => x.type() === 'error' && erros.push(x.text()));
    await c.addInitScript(`localStorage['nao-se-mexa'] || (localStorage['nao-se-mexa'] = ${JSON.stringify(JSON.stringify(salvo))})`); await p.goto(s.url + '?teste=leve'); await p.waitForFunction('window.G && (G.pronto || G.err)', null, { timeout:40000 }); await p.evaluate('G.semfoco = 1; G.fixo = 1');
    await p.click('[data-go=cont]'); for (let i = 0; i < 160 && await p.evaluate("G.state !== 'play' || !!G.ui"); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(250); }
    // daqui em diante só desenha o que o teste pede: corredor com piso liso, visto rente ao chão
    await p.evaluate(`(() => { G.parado = 1; window.tela = (n = 4) => { const R = G.R, s = { cam:{ x:14, z:8.4, y:1.5, yaw:1.57, pitch:-.22, roll:0 }, torch:{ on:true, power:.7, red:false }, parados:G.sim.parados }; const u = R.post.u; u.develop.value = 1; u.white.value = u.fade.value = u.grain.value = 0; R.lightning = 0; for (let i = 0; i < n; i++) R.frame(i ? .001 : .5, s);
      const x = document.createElement('canvas'); x.width = 48; x.height = 27; const q = x.getContext('2d'); q.drawImage(R.gl.domElement, 0, 0, 48, 27); return [...q.getImageData(0, 0, 48, 27).data].filter((_, i) => i % 4 < 3); };
      window.dif = (a, b) => a.reduce((t, v, i) => t + Math.abs(v - b[i]), 0)/a.length; })()`);
    const foto = async n => pasta && await p.screenshot({ path:path.join(pasta, n + '.jpg'), type:'jpeg', quality:88 });
    const r = await p.evaluate(`(() => { const R = G.R, o = {}; const liga = (v, s) => { R.efeitos(v, s); return tela(); }; const nada = liga(false, false), nada2 = tela(), refl = liga(false, true), vol = liga(true, false), tudo = liga(true, true); o.base = dif(nada, nada2); o.refl = dif(nada, refl); o.vol = dif(nada, vol); o.tudo = dif(nada, tudo); o.claro = Math.max(...tudo); o.media = tudo.reduce((a, v) => a + v, 0)/tudo.length; o.volta = dif(nada, liga(false, false)); o.sobra = [R.post.ant, R.post.neblina]; return o; })()`); console.log(JSON.stringify(r));
    confere(r.base < 1 && r.volta < r.base*1.4, 'desligar volta à mesma imagem de antes'); confere(r.refl > r.base*2, 'reflexo muda a imagem'); confere(r.vol > r.base*2, 'luz volumétrica muda a imagem'); confere(r.media > 4 && r.media < 200, 'com tudo ligado a tela não fica preta nem branca'); confere(!r.sobra[0] && !r.sobra[1], 'desligados, não gastam memória'); await foto('efeitos');
    // aqui não tem placa de vídeo, então o jogo tem que perceber que está lento e tirar os enfeites sozinho
    await p.evaluate("(() => { G.R.efeitos(true, true); G.sim.joao.timer = 1e9; G.me.safe = 1e9; G.fixo = 0; G.parado = 0; })()"); await p.waitForFunction("G.R.corte && !G.R.post.comSsr && !G.R.post.comVol", null, { timeout:40000 }); confere(await p.evaluate("JSON.parse(localStorage['nao-se-mexa']).corte === true"), 'aparelho lento: reflexo e névoa saem sozinhos, e ele lembra disso'); await p.evaluate('G.fixo = 1');
    // pelos ajustes da pausa, sem recarregar
    await p.keyboard.press('Escape'); await p.waitForFunction("G.ui === 'pause'", null, { timeout:15000 }); await p.click('[data-g=ajustes]'); await p.click('[data-s=refl][data-v=true]'); confere(await p.evaluate('G.R.post.comSsr && !G.R.corte'), 'ligar de novo nos ajustes vence o corte automático'); await p.click('[data-s=refl][data-v=false]'); await p.click('[data-s=neb][data-v=false]');
    confere(await p.evaluate("!G.R.post.comSsr && !G.R.post.comVol && (o => o.refl === false && o.neb === false)(JSON.parse(localStorage['nao-se-mexa']).opts)"), 'as chaves dos ajustes desligam na hora e ficam guardadas');
    await p.click('[data-s=quality][data-v=minima]'); await p.keyboard.press('Escape'); await p.click('[data-g=volta]'); await p.evaluate("G.sim.emit('fim', { r:'subiu' })"); await p.waitForFunction("G.state !== 'play'", null, { timeout:15000 });
    for (let i = 0; i < 160 && !await p.evaluate("G.state === 'play' && !G.ui && G.R.qName === 'minima'"); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(250); }
    const m = await p.evaluate("(() => { G.parado = 1; const t = tela(2), R = G.R; return { q:R.qName, media:t.reduce((a, v) => a + v, 0)/t.length, ssr:!!R.post.ant, vol:!!R.post.neblina, sombra:!!R.torch.shadow.map, passes:R.gl.info.render.calls }; })()"); console.log(JSON.stringify(m));
    confere(m.q === 'minima' && !m.ssr && !m.vol && !m.sombra, 'PC fraco vale no andar seguinte e desliga tudo'); confere(m.media > 1, 'PC fraco desenha a cena'); await foto('fraco');
    const l = await p.evaluate(`(async () => { const { Renderer, QUALITY } = await import('./js/render/index.js'); return !!Renderer && ['minima', 'baixa'].every(q => !QUALITY[q].vol && !QUALITY[q].ssr && !QUALITY[q].mirror); })()`); confere(l, 'Baixa e PC fraco nunca pagam por reflexo, névoa ou espelho');
  } catch (e){ erros.push(e.stack); }
  console.log(erros.length ? 'FALHOU' : 'PASSOU', 'efeitos', [...new Set(erros)].join('\n').slice(0, 1800)); await b.close(); s.fecha(); process.exit(erros.length ? 1 : 0); })();
