/* Ajustes e pequenas comodidades, usados de verdade no navegador.
   node tests/navegador/conforto.cjs [pasta para as fotos] */
const { arquivos, navegador } = require('./servidor.cjs'), path = require('node:path'), pasta = process.argv[2];
const salvo = { opts:{ name:'Ana' }, run:{ floor:1, level:'normal', seed:9, kept:[], filter:0, bulbs:1, stats:{ t:0, joao:0, shots:0, blur:0 } } };
(async () => {
  const s = await arquivos(), b = await navegador(), erros = [], confere = (v, t) => { console.log(v ? 'ok ' : 'ERRO', t); if (!v) erros.push(t); };
  try {
    const c = await b.newContext({ viewport:{ width:960, height:540 } }), p = await c.newPage(); p.on('pageerror', e => erros.push(e.stack || String(e)));
    const foto = n => pasta && p.screenshot({ path:path.join(pasta, n + '.jpg'), type:'jpeg', quality:85 }), texto = q => p.evaluate(`document.querySelector('${q}').textContent`);
    await c.addInitScript(`localStorage['nao-se-mexa'] || (localStorage['nao-se-mexa'] = ${JSON.stringify(JSON.stringify(salvo))})`); await p.goto(s.url + '?teste=leve&q=' + (process.env.Q || 'baixa')); await p.waitForFunction('window.G && (G.pronto || G.err)', null, { timeout:40000 }); await p.evaluate('G.semfoco = 1; G.fixo = 1');
    confere(/Primeiro andar, normal/.test(await texto('[data-go=cont]')), 'Continuar diz o andar e a dificuldade'); await foto('titulo');
    await p.click('[data-go=novo]'); confere(/apaga esse/.test(await texto('#ui')), 'Jogo novo avisa que apaga o salvo'); await foto('novo'); await p.keyboard.press('Escape');
    const opt = '(k => JSON.parse(localStorage["nao-se-mexa"]).opts[k])';
    await p.click('[data-go=ajustes]'); for (const k of ['invert', 'tog', 'big']) await p.click(`[data-s=${k}][data-v=true]`); await foto('ajustes');
    confere(await p.evaluate(`['invert', 'tog', 'big'].every(${opt}) && document.body.classList.contains('letrao')`), 'os ajustes novos ficam guardados'); await p.keyboard.press('Escape');
    await p.click('[data-go=cont]'); for (let i = 0; i < 160 && await p.evaluate("G.state !== 'play' || !!G.ui"); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(250); }
    await p.evaluate("(() => { const S = G.sim; S.joao.timer = 1e9; if (S.lambe) S.lambe.timer = 1e9; S.bell = 1e9; G.me.safe = 1e9; })()");
    // um ponto de cor inválida não pode virar mancha preta na tela
    const mancha = await p.evaluate(async () => { const R = G.R, P = R.post, cena = P.render.bind(P), M = new P.final.constructor({ vertexShader:P.final.vertexShader, fragmentShader:'void main(){ gl_FragColor = vec4(vec3(-49.9), 1.); }', depthTest:false, depthWrite:false });
      const tela = () => { const x = document.createElement('canvas'); x.width = 32; x.height = 18; const q = x.getContext('2d'); q.drawImage(R.gl.domElement, 0, 0, 32, 18); return q.getImageData(0, 0, 32, 18).data; };
      return new Promise(ok => { P.render = () => { P.u.develop.value = 1; P.u.white.value = P.u.fade.value = 0; cena(); const sem = tela(), t = P.rt; t.scissorTest = true; t.scissor.set(t.width >> 1, t.height >> 1, 4, 4); R.gl.autoClear = false; P.pass(M, t); R.gl.autoClear = true; t.scissorTest = false; cena(); const com = tela(); P.render = cena; let n = 0; for (let i = 0; i < sem.length; i += 4) if (Math.abs(com[i] - sem[i]) + Math.abs(com[i + 1] - sem[i + 1]) + Math.abs(com[i + 2] - sem[i + 2]) > 40) n++; ok(n); }; }); });
    confere(mancha <= 1, 'um ponto de cor inválida não vira mancha na tela (' + mancha + ' de 576 pedaços)');
    const p0 = await p.evaluate('G.me.pitch'); await p.evaluate('G.inp.inp.dy = .3'); await p.waitForTimeout(500); confere(await p.evaluate('G.me.pitch') > p0 + .2, 'olhar invertido inverte');
    const corre = () => p.evaluate('G.inp.inp.run'); await p.keyboard.down('w'); await p.keyboard.press('Shift'); await p.waitForTimeout(500); confere(await corre(), 'um toque no Shift corre'); await p.keyboard.press('Shift'); await p.waitForTimeout(500); confere(!await corre(), 'outro toque volta a andar'); await p.keyboard.press('Shift'); await p.waitForTimeout(300); await p.keyboard.up('w'); await p.waitForTimeout(500); await p.keyboard.down('w'); await p.waitForTimeout(500); confere(!await corre(), 'quem para de andar volta andando devagar'); await p.keyboard.up('w');
    await p.evaluate("document.getElementById('goal').classList.remove('on')"); await p.keyboard.press('Escape'); await p.waitForFunction("G.ui === 'pause'", null, { timeout:8000 }); const alvo = await texto('#goal'); confere(alvo && (await texto('#ui')).includes(alvo), 'a pausa mostra o objetivo'); await foto('pausa');
    await p.click('[data-g=ajustes]'); await p.click('[data-p]'); confere(await p.evaluate(`!['invert', 'tog', 'big'].some(${opt}) && ${opt}('name') === 'Ana' && !document.body.classList.contains('letrao')`), 'voltar ao padrão desfaz os ajustes e mantém o nome');
    await p.keyboard.press('Escape'); await p.click('[data-g=volta]'); await p.waitForTimeout(600); confere(await p.evaluate("document.getElementById('goal').classList.contains('on')"), 'ao voltar, o objetivo aparece de novo');
    await p.keyboard.down('w'); await p.keyboard.down('Shift'); await p.waitForTimeout(500); confere(await corre(), 'no padrão, segurar Shift corre'); await p.keyboard.up('Shift'); await p.waitForTimeout(500); confere(!await corre(), 'e soltar para');
    const nota = await p.evaluate("(() => { const S = G.sim, i = S.items.find(q => q.note), m = G.me; m.x = i.x; m.z = i.z; G.act(S.targets().find(t => t.item === i).id); return i.note; })()"); await p.waitForTimeout(400); confere(await p.evaluate(`JSON.parse(localStorage['nao-se-mexa']).run.kept.includes('${nota}')`), 'página achada fica salva na hora, mesmo fechando a aba');
  } catch (e){ erros.push(e.stack); }
  console.log(erros.length ? 'FALHOU' : 'PASSOU', 'conforto', [...new Set(erros)].join('\n').slice(0, 1800)); await b.close(); s.fecha(); process.exit(erros.length ? 1 : 0); })();
