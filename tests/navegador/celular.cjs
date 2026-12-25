/* O jogo no celular, com dedos de verdade (eventos de toque do navegador), deitado e em pé.
   node tests/navegador/celular.cjs */
const { arquivos, navegador } = require('./servidor.cjs');
const salvo = { opts:{ name:'Ana' }, run:{ floor:0, level:'normal', seed:21, kept:[], filter:0, bulbs:1, stats:{ t:0, joao:0, shots:0, blur:0 } }, pages:['t1'] };
(async () => {
  const s = await arquivos(), b = await navegador(), erros = [];
  const confere = (v, t) => { console.log(v ? 'ok ' : 'ERRO', t); if (!v) erros.push(t); };
  for (const [nome, W, H] of [['deitado', 667, 375], ['em pé', 375, 667]]) try {
    const c = await b.newContext({ viewport:{ width:W, height:H }, hasTouch:true, isMobile:true }), p = await c.newPage(), d = await c.newCDPSession(p), pe = H > W; p.on('pageerror', e => erros.push(e.stack || String(e)));
    await c.addInitScript(`localStorage['nao-se-mexa'] || (localStorage['nao-se-mexa'] = ${JSON.stringify(JSON.stringify(salvo))})`); await p.goto(s.url + '?teste&q=baixa'); await p.waitForFunction('window.G && (G.pronto || G.err)', null, { timeout:40000 }); await p.evaluate('G.semfoco = 1; G.parado = 1'); // sem desenhar o fundo do menu, o teste anda dez vezes mais rápido
    // o jogo pensa deitado: x e y aqui são os do jogo; em pé, a tela está girada
    const tela = (x, y) => pe ? { x:W - y, y:x } : { x, y }, toque = (type, ...q) => d.send('Input.dispatchTouchEvent', { type, touchPoints:q.map(([x, y]) => tela(x, y)) });
    const arrasta = async (x0, y0, x1, y1) => { await toque('touchStart', [x0, y0]); for (let i = 1; i <= 12; i++){ await toque('touchMove', [x0 + (x1 - x0)*i/12, y0 + (y1 - y0)*i/12]); await p.waitForTimeout(16); } await toque('touchEnd'); await p.waitForTimeout(500); };
    const clica = sel => p.evaluate(`document.querySelector('${sel}').click()`), visivel = sel => p.evaluate(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(), x = r.x + r.width/2, y = r.y + r.height/2; return x > 0 && y > 0 && x < innerWidth && y < innerHeight; })()`);
    confere(await p.evaluate("document.body.classList.contains('rot')") === pe, `${nome}: ${pe ? 'a tela gira' : 'a tela não gira'}`);
    for (let i = 0; i < 4 && !await visivel('[data-go=ajuda]'); i++) await arrasta(560, 180, 120, 180); confere(await visivel('[data-go=ajuda]'), `${nome}: arrastando a tira de fotos se chega à última`);
    for (const t of ['ajuda', 'ajustes', 'paginas', 'online']){ await clica(`[data-go=${t}]`); await p.waitForTimeout(250); for (let i = 0; i < 9 && !await visivel('[data-b]'); i++) await arrasta(600, 330, 600, 60); confere(await visivel('[data-b]'), `${nome}: em "${t}" dá para rolar até o Voltar`); await clica('[data-b]'); await p.waitForTimeout(200); }
    await p.evaluate('G.parado = 0');
    await clica('[data-go=cont]'); for (let i = 0; i < 150 && await p.evaluate("G.state !== 'play'"); i++){ await clica('#card'); await p.waitForTimeout(200); } 
    confere(await p.waitForFunction("document.getElementById('hint').className === 'on' && document.getElementById('hint').textContent.startsWith('Arraste')", null, { timeout:15000 }).then(() => true, () => false), `${nome}: o começo ensina a andar com o dedo`);
    // legenda, dica, aviso de pegar e bilhete ao mesmo tempo: ninguém cobre ninguém, nem os botões
    const cobre = await p.evaluate(`(async () => { G.parado = 1; const U = await import('./js/ui.js'); U.sub('Uma legenda comprida, daquelas que ocupam mais de uma linha, não pode passar por baixo de nada.', 9000); U.hint('W', 'andar', 'Arraste do lado esquerdo para andar e do direito para olhar'); U.prompt('E', 'Pegar a chave'); U.toast('Chave da secretaria', 9000); await new Promise(r => setTimeout(r, 400));
      const q = [...document.querySelectorAll('#subs span, #hint span, #prompt span, #toast, #touch button, #stick, #phone')].map(e => [e.id || e.parentElement.id, e.getBoundingClientRect()]).filter(e => e[1].width > 4), o = [];
      for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++){ const a = q[i][1], b = q[j][1]; if (a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2) o.push(q[i][0] + ' e ' + q[j][0]); } G.parado = 0; return q.length < 12 ? 'faltou texto na tela' : o.join(', '); })()`);
    confere(!cobre, `${nome}: nenhum texto cobre outro nem passa por baixo dos botões ${cobre}`);
    const le = () => p.evaluate('[G.me.x, G.me.z, G.me.yaw]'), a = await le(); await toque('touchStart', [110, 270]); await toque('touchMove', [110, 215]); await p.waitForTimeout(1200); await toque('touchEnd'); const m = await le(); confere(Math.hypot(m[0] - a[0], m[1] - a[1]) > .5, `${nome}: o dedo da esquerda anda`);
    await arrasta(380, 180, 480, 180); confere(Math.abs((await le())[2] - m[2]) > .2, `${nome}: o dedo da direita olha`); const luz = await p.evaluate('G.me.light'), r = await p.evaluate("(() => { const r = document.getElementById('bL').getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })()");
    await p.touchscreen.tap(...r); await p.waitForTimeout(300); confere(await p.evaluate('G.me.light') !== luz, `${nome}: o botão Luz apaga e acende`); await c.close();
  } catch (e){ erros.push(nome + ': ' + e.stack); }
  console.log(erros.length ? 'FALHOU' : 'PASSOU', 'celular', [...new Set(erros)].join('\n').slice(0, 1500)); await b.close(); s.fecha(); process.exit(erros.length ? 1 : 0); })();
