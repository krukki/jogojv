/* O som de verdade, no navegador: tudo que o jogo sabe tocar existe e, mesmo com muita coisa junta no volume máximo, nada estoura.
   Roda nas taxas dos aparelhos de verdade (a maioria dos PCs usa 48 kHz) e confere que quem entra na fase ouve alguma coisa.
   node tests/navegador/som.cjs */
const { arquivos, navegador } = require('./servidor.cjs');
const salvo = { opts:{ name:'Ana' }, run:{ floor:1, level:'normal', seed:9, kept:[], filter:0, bulbs:1, stats:{ t:0, joao:0, shots:0, blur:0 } } };
// força a taxa do aparelho e põe um medidor na saída
const aparelho = taxa => { const Real = window.AudioContext, liga = AudioNode.prototype.connect; window.AudioContext = class extends Real { constructor(o){ super({ ...o, sampleRate:taxa }); const a = window.medidor = this.createAnalyser(); a.fftSize = 32768; } };
  AudioNode.prototype.connect = function(t, ...r){ if (t instanceof AudioDestinationNode) liga.call(this, window.medidor); return liga.call(this, t, ...r); };
  window.volume = () => { const v = new Float32Array(32768); window.medidor.getFloatTimeDomainData(v); let s = 0; for (const x of v) s += x*x; return 10*Math.log10(s/v.length + 1e-12); }; };
(async () => {
  const s = await arquivos(), b = await navegador(), erros = [];
  try {
    for (const taxa of [44100, 48000, 96000]){
      const c = await b.newContext(), p = await c.newPage(); p.on('pageerror', e => erros.push(taxa + ': ' + e)); await p.addInitScript(aparelho, taxa); await p.goto(s.url + '?teste=rede'); await p.waitForFunction('window.G && (G.pronto || G.err)', null, { timeout:40000 }); await p.mouse.click(5, 5);
      const r = await p.evaluate(`(async () => { const { Snd } = await import('./js/audio.js'), n = new Snd(), espera = t => new Promise(r => setTimeout(r, t)); n.init(); await n.ready; for (let i = 0; i < 40 && !(n.B.grito && n.B.passarinho); i++) await espera(100);
        const a = n.ctx.createAnalyser(), v = new Float32Array(a.fftSize = 32768); n.master.connect(a); n.setVol(1); await espera(300); const nomes = Object.keys(n.B), vazios = nomes.filter(k => !n.B[k]?.length), invalidos = nomes.filter(k => n.B[k].some(q => !q.getChannelData(0).every(Number.isFinite))); let pico = 0, ruim = 0;
        for (let k = 0; k < nomes.length; k += 10){ for (const q of ['grito', ...nomes.slice(k, k + 10)]) n.play(q, { vol:1 }); for (let i = 0; i < 6; i++){ await espera(200); a.getFloatTimeDomainData(v); for (const x of v) Number.isFinite(x) ? pico = Math.max(pico, Math.abs(x)) : ruim++; } } return { taxa:n.ctx.sampleRate, estado:n.ctx.state, eco:!!n.rev.buffer, total:nomes.length, vazios, invalidos, ruim, pico }; })()`);
      console.log(JSON.stringify(r)); const falha = t => erros.push(taxa + ': ' + t); if (r.taxa !== taxa) falha('a taxa não foi forçada'); if (r.estado !== 'running') falha('o som não ligou'); if (!r.eco) falha('sem eco'); if (r.vazios.length || r.total < 40) falha('sons vazios: ' + r.vazios); if (r.invalidos.length || r.ruim) falha('som inválido: ' + r.invalidos); if (!(r.pico > .3)) falha('mudo'); if (r.pico > 1) falha('estourou: ' + r.pico); await c.close();
    }
    // o jogo inteiro, como num PC comum: menu e fase têm som
    const c = await b.newContext({ viewport:{ width:640, height:360 } }), p = await c.newPage(); p.on('pageerror', e => erros.push('jogo: ' + e)); await p.addInitScript(aparelho, 48000); await p.addInitScript(`localStorage['nao-se-mexa'] = ${JSON.stringify(JSON.stringify(salvo))}`); await p.goto(s.url + '?teste=leve&q=baixa'); await p.waitForFunction('window.G && (G.pronto || G.err)', null, { timeout:40000 }); await p.evaluate('G.semfoco = 1; G.fixo = 1');
    await p.mouse.click(630, 10); await p.waitForTimeout(5000); const menu = await p.evaluate('volume()'); await p.click('[data-go=cont]'); for (let i = 0; i < 160 && await p.evaluate("G.state !== 'play'"); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(250); }
    await p.waitForTimeout(2500); const fase = await p.evaluate('volume()'); console.log('volume no menu', menu.toFixed(1), 'dB; ao entrar na fase', fase.toFixed(1), 'dB'); if (!(menu > -50)) erros.push('menu mudo'); if (!(fase > -45)) erros.push('fase muda ao entrar');
  } catch (e){ erros.push(e.stack); }
  console.log(erros.length ? 'FALHOU' : 'PASSOU', 'som', erros.join('\n').slice(0, 1500)); await b.close(); s.fecha(); process.exit(erros.length ? 1 : 0); })();
