/* O som de verdade, no navegador: tudo que o jogo sabe tocar existe e, mesmo com muita coisa junta no volume máximo, nada estoura.
   node tests/navegador/som.cjs */
const { arquivos, navegador } = require('./servidor.cjs');
(async () => {
  const s = await arquivos(), b = await navegador(), erros = [];
  try {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', e => erros.push(String(e))); await p.goto(s.url + '?teste&q=baixa'); await p.waitForFunction('window.G && (G.pronto || G.err)', null, { timeout:40000 }); await p.evaluate('G.parado = 1'); await p.mouse.click(5, 5);
    const r = await p.evaluate(`(async () => { const { Snd } = await import('./js/audio.js'), n = new Snd(), espera = t => new Promise(r => setTimeout(r, t)); n.init(); await n.ready; for (let i = 0; i < 40 && !(n.B.grito && n.B.passarinho); i++) await espera(100);
      const a = n.ctx.createAnalyser(), v = new Float32Array(a.fftSize = 32768); n.master.connect(a); n.setVol(1); await espera(300); const nomes = Object.keys(n.B), vazios = nomes.filter(k => !n.B[k]?.length); let pico = 0;
      for (let k = 0; k < nomes.length; k += 10){ for (const q of ['grito', ...nomes.slice(k, k + 10)]) n.play(q, { vol:1 }); for (let i = 0; i < 6; i++){ await espera(200); a.getFloatTimeDomainData(v); for (const x of v) pico = Math.max(pico, Math.abs(x)); } } return { estado:n.ctx.state, total:nomes.length, vazios, pico }; })()`);
    console.log(JSON.stringify(r)); if (r.estado !== 'running') erros.push('o som não ligou'); if (r.vazios.length || r.total < 40) erros.push('sons vazios: ' + r.vazios); if (r.pico < .3) erros.push('mudo'); if (r.pico > 1) erros.push('estourou: ' + r.pico);
  } catch (e){ erros.push(e.stack); }
  console.log(erros.length ? 'FALHOU' : 'PASSOU', 'som', erros.join('\n').slice(0, 1500)); await b.close(); s.fecha(); process.exit(erros.length ? 1 : 0); })();
