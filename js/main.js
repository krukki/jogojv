/* O JOGO: junta regras (sim.js), desenho (render/), som, telas e rede. */
import { Renderer, QUALITY } from './render/index.js';
import { Sim, SPEED, LEVELS, FACE, movePlayer } from './sim.js';
import { FLOORS } from './floors.js';
import { lineOfSight, resolveCircle, groundAt } from './plan.js';
import { INTRO, GOALS, JOAO_SAYS, ENDINGS, ITEM_NAMES, KEY_NAMES, TIPS, LOST, NOTE_TOTAL, TRUE_NEED } from './story.js';
import { clamp, lerp, damp, smooth, angDiff } from './util.js';
import { Snd } from './audio.js';
import { store, save } from './save.js';
import * as U from './ui.js';
import * as I from './input.js';
import { Net } from './net.js';
const $ = U.$, snd = new Snd(), wait = ms => new Promise(r => setTimeout(r, ms)), P2 = Math.PI*2;
export const G = { state:'boot', ui:'', R:null, sim:null, me:null, my:'h', run:null, t:0 };
const teste = new URLSearchParams(location.search).get('teste'); if (teste != null) window.G = G; // ?teste=rede não desenha (só regras e rede); ?teste=leve pula o fundo do menu
if (teste === 'rede') G.parado = 1;
const net = G.net = new Net(G);

/* ---------- qualidade ---------- */
const mobile = matchMedia('(pointer:coarse)').matches; const autoQ = () => mobile ? (navigator.hardwareConcurrency >= 8 && devicePixelRatio >= 2 ? 'media' : 'baixa') : 'alta';
const wantQ = () => { const q = new URLSearchParams(location.search).get('q') || store.opts.quality; return QUALITY[q] ? q : store.autoQ || autoQ(); };
function newRenderer(){ const old = $('c'); const R = G.R = new Renderer(old, wantQ()); R.setFov(store.opts.fov); R.post.u.gamma.value = store.opts.gamma; return R; }

/* ---------- telas ---------- */
const playing = () => G.state === 'play' && !G.ui;
function title(){ G.ui = 'title'; G.state = 'menu'; U.title(k => ({ cont:() => resume(), novo:() => U.level(l => begin(l), title), online:() => netMenu(), paginas:() => journal(title), ajustes:() => U.options(applyOpt, title), ajuda:() => U.help(title), creditos:() => U.credits(title) })[k]()); }
const journal = back => { const kept = [...new Set([...store.pages, ...(G.sim ? G.sim.kept : [])])]; U.journal(kept, back, id => U.note(id, () => journal(back))); };
function applyOpt(k){ const o = store.opts, R = G.R; if (k === 'vol') snd.setVol(o.vol); if (k === 'gamma') R.post.u.gamma.value = o.gamma; if (k === 'fov') R.setFov(o.fov); if (k === 'quality'){ store.autoQ = ''; save(); U.toast('A qualidade muda no próximo andar.'); } }
function openMap(back){ const S = G.sim, me = G.me, F = S.F; G.ui = 'mapa'; I.unlock(); I.reset(); snd.play('pagina', { vol:.6 }); U.map(F, { big:document.body.classList.contains('touch'), seen:G.seen, x:me.x, z:me.z, yaw:me.yaw, room:F.roomOf(me.x, me.z)?.k, done:F.device && S.flags[F.device.id], mates:me.role === 'joao' ? [] : [...S.players.values()].filter(p => p !== me && !p.gone && p.role !== 'joao') }, back); }
function openPause(){ if (G.state !== 'play' || G.ui === 'pause') return; G.ui = 'pause'; I.unlock(); I.reset(); if (!net.on) snd.suspend(true); U.pause(k => ({ volta:closeUI, mapa:() => openMap(backPause), paginas:() => journal(backPause), ajustes:() => U.options(applyOpt, backPause), ajuda:() => U.help(backPause), sair:quit })[k](), net.on); }
const backPause = () => { G.ui = ''; openPause(); };
function closeUI(){ U.close(); G.ui = ''; G.key = null; snd.suspend(false); I.reset(); I.lock(); G.uiAt = performance.now(); }
function quit(){ snd.suspend(false); if (net.on) net.leave(); else saveRun(); toMenu(); }
function toMenu(){ G.state = 'menu'; G.sim = null; hideGame(); snd.stopLoops(); menuScene().then(title); }
function hideGame(){ $('hud').hidden = $('touch').hidden = $('slats').hidden = $('scare').hidden = true; I.unlock(); U.cardOff(); U.toastOff(); }

/* ---------- começar ---------- */
let mView = null;
async function menuScene(){ // o saguão vazio atrás do menu
  if (teste === 'rede' || teste === 'leve') return; G.R.dim = 1;
  U.cardOff(); const R = G.R, S = new Sim({ floor:0, seed:7, level:'normal' }); G.menu = null; await R.loadFloor(S.F, () => {}); R.groups = [1, 1, 0, 1, 0]; for (const d of S.F.doors) if (d.kind === 'front') d.open = false; const u = R.post.u; u.fade.value = 0; u.white.value = 0; u.develop.value = 1; u.mono.value = .75; u.fear.value = 0; u.red.value = 0; u.blur.value = 0; u.tired.value = 0; G.menu = { S, t:0 }; if (snd.ctx) snd.musicBox(true); }
const saveRun = () => { const r = G.run; if (!r || net.on) return; store.run = { floor:r.floor, level:r.level, seed:r.seed, kept:r.kept, filter:r.filter, bulbs:r.bulbs, stats:r.stats }; save(); };
async function begin(level){ snd.init(); I.telaCheia(); snd.musicBox(false); store.run = null; G.run = { floor:0, level, seed:(Math.random()*4294967295) >>> 0, kept:[], filter:0, bulbs:1, stats:{ t:0, joao:0, shots:0, blur:0 } }; U.close(); G.state = 'intro'; G.ui = 'intro'; await intro(); await startFloor({ flash:true }); }
async function resume(){ snd.init(); I.telaCheia(); snd.musicBox(false); const r = store.run; G.run = { ...r, kept:[...r.kept], stats:{ ...r.stats } }; U.close(); await startFloor({}); }
async function intro(){ for (const s of INTRO){ const c = U.card(`${s.art !== 'portao' ? '<div class="art"></div>' : ''}<p>${U.esc(s.text)}</p>`); if (s.art !== 'portao') c.querySelector('.art').append(U.ART(s.art)); snd.play('pagina', { vol:.6 }); await cardWait(s.art === 'recorte' ? 4200 : 7600); } }
// espera um toque ou tecla; quem não espera mais chama next.off()
const next = () => { next.off(); return new Promise(r => { const f = () => { next.off(); r(); }; next.t = setTimeout(() => { $('card').onclick = f; G.key = k => { if (['Enter', ' ', 'e', 'E', 'Escape'].includes(k)){ f(); return true; } }; }, 350); }); };
next.off = () => { clearTimeout(next.t); $('card').onclick = null; G.key = null; };
const cardWait = ms => Promise.race([wait(ms), next()]).then(() => next.off());

export async function startFloor(o = {}){
  const r = G.run, def = FLOORS[r.floor], R = G.R; G.state = 'load'; G.ui = 'load'; G.menu = null; hideGame(); snd.stopLoops(); snd.muffle(20000); U.close(); U.loading({ name:def.name, epi:def.epigraph, tip:TIPS[(Math.random()*TIPS.length) | 0] }, 0); const t0 = performance.now(); if (G.R.qName !== wantQ() && !net.on) rebuildRenderer();
  const S = new Sim({ floor:r.floor, seed:(r.seed + r.floor*7919 + (r.tries || 0)*104729) >>> 0, level:r.level, kept:r.kept, mode:r.mode || 'historia', guest:net.on && !net.host, time:r.time });
  if (r.filter) S.inv.filter = 1; const list = net.on ? net.players : [{ id:'h', name:'', color:'#e2b04a' }]; for (const p of list) S.addPlayer(p.id, { name:p.name, color:p.color, role:r.joao?.includes(p.id) ? 'joao' : 'aluno' });
  await G.R.loadFloor(S.F, p => U.loading(null, p*.85)); G.sim = S; G.my = net.on ? net.id : 'h'; const me = G.me = S.players.get(G.my); Object.assign(me, { stam:1, vx:0, vz:0, bat:r.floor ? .85 : 1, bulbs:r.bulbs ?? 1, eye:1.62, bob:0, stride:0, red:false, light:me.role !== 'joao', pitch:0, peak:0 }); if (me.role === 'joao'){ const [a, b] = S.hiddenFrom ? S.hiddenFrom({ x:me.x, z:me.z }) : [me.x, me.z]; if (net.host || !net.on){ me.x = a; me.z = b; } else { me.x = a; me.z = b; } }
  for (const id of [...G.R.mates.keys()]) G.R.dropMate(id); R2().groups = [1, 1, S.flags.power ? 1 : 0, 1, S.flags.power ? 1 : 0]; sync(); if (S.F.def.seal) G.R.items.studio(.5); if (teste !== 'rede') await G.R.warm(); U.loading(null, 1);
  if (!o.flash && !net.on) await cardWait(Math.max(300, 3600 - (performance.now() - t0)));
  U.cardOff(); U.hudReset(); const u = G.R.post.u; u.mono.value = 0; u.expo.value = 1; u.red.value = 0; u.fade.value = 0; u.blur.value = 0; G.fx = { develop:0, white:o.flash ? 1.2 : 0, shake:0, fear:0, blur:0, light:0, ring:0, freeze:0 }; Object.assign(G, { state:'play', ui:'', t:0, amb:6, scare:null, seq:null, dead:false, mira:0, espelhou:0, olhou:0, seen:new Set(), vis:null, vt:28, apagao:0, first:{}, spoke:0, thunder:9, targ:null, over:null }); G.R.view.visKey = '';
  $('hud').hidden = false; $('touch').hidden = !document.body.classList.contains('touch'); $('shots').hidden = !(FLOORS[r.floor].lambe || r.mode === 'versus'); $('bR').hidden = !S.inv.filter; $('bB').hidden = me.role === 'joao'; $('bL').hidden = me.role === 'joao'; $('phone').hidden = me.role === 'joao'; I.reset(); I.lock();
  if (o.flash){ snd.play('clarao', { vol:.8 }); G.first.start = 1; } else snd.play('liquido', { vol:.5 }); saveRun(); if (!G.parado) G.R.frame(.016, view(0));
  if (me.role === 'joao') U.toast(r.mode === 'infeccao' ? 'Você é o João Vitão. Encoste neles.' : 'Você é o João Vitão. Não deixe ninguém sair.', 6000); else if (r.mode) U.toast(r.mode === 'versus' ? 'Um de vocês é o João Vitão. Cumpram o andar e saiam.' : 'Fuja do João Vitão até o tempo acabar.', 6000);
}
const R2 = () => G.R;
function rebuildRenderer(){ const c = $('c'), n = c.cloneNode(); const photo = G.R.photo; try { G.R.gl.dispose(); G.R.gl.forceContextLoss(); } catch {} c.replaceWith(n); G.R = new Renderer(n, wantQ()); G.R.photo = photo; G.R.setFov(store.opts.fov); G.R.post.u.gamma.value = store.opts.gamma; }
function sync(){ const S = G.sim; G.R.items.sync(S.items, S.placed, S.F.device); if (S.flags.projector) G.R.items.projector(true); const L = ['fuse', 'slide', 'dev', 'stop', 'fix']; const me = G.me; U.bag([...(S.inv.key.length ? [['key', S.inv.key.length]] : []), ...L.filter(k => S.inv[k]).map(k => [k, S.inv[k]]), ...(S.inv.filter ? [['filter', 1, me.red]] : []), ...(me.bulbs ? [['bulb', me.bulbs]] : [])]); }

/* ---------- pedidos: quem hospeda resolve na hora; convidado manda pela rede ---------- */
const host = () => !net.on || net.host;
function act(id, x){ if (host()){ const ok = G.sim.act(G.my, id, x); flush(); return ok; } net.request({ k:'act', id, x }); return true; }
function flush(){ const l = G.sim?.drain(); if (!l?.length) return; if (net.on && net.host) net.events(l); for (const e of l) onEvent(e); }
G.remote = (pid, q) => { const S = G.sim; if (!S || G.state !== 'play' && !G.over) return; if (q.k === 'act') S.act(pid, q.id, q.x); else if (q.k === 'bulb') S.bulb(pid); else if (q.k === 'expose') S.expose(pid); flush(); };
G.events = l => { for (const e of l){ G.sim?.apply(e); onEvent(e); } };

/* ---------- o que cada acontecimento mostra ---------- */
const nameOf = id => G.sim.players.get(id)?.name || 'Alguém';
const dirWord = (x, z) => { const m = G.me, a = angDiff(m.yaw, Math.atan2(-(x - m.x), -(z - m.z))); return Math.abs(a) < .7 ? 'à frente' : Math.abs(a) > 2.4 ? 'atrás de você' : a > 0 ? 'à esquerda' : 'à direita'; };
function onEvent(v){
  const S = G.sim, F = S.F, me = G.me, mine = v.p === G.my, d = v.i != null && (v.e === 'porta' || v.e === 'destranca' || v.e === 'trancada' || v.e === 'fresta') ? F.doors[v.i] : null; if (!me) return;
  switch (v.e){
    case 'porta': snd.play(v.slam || !v.open ? 'batida' : 'range', { x:d.x, z:d.z, vol:v.slam ? 1 : v.open ? .55 : .5, echo:.7 }); if (v.open) snd.play('trinco', { x:d.x, z:d.z, vol:.6 }); break;
    case 'fresta': snd.play('papel', { x:d.x, y:.2, z:d.z, vol:.9 }); break;
    case 'destranca': snd.play('chave', { x:d.x, z:d.z, vol:.8 }); snd.play('trinco', { x:d.x, z:d.z, at:.5 }); U.toast(mine ? 'Destrancou. A chave quebrou na fechadura.' : `${nameOf(v.p)} destrancou uma porta.`); sync(); break;
    case 'trancada': d.tried = true; snd.play('trancada', { x:d.x, z:d.z, vol:.8 }); if (mine) U.toast(v.front ? 'O portão que você abriu agora é pintado na parede.' : d.lock?.key ? `Trancada. Precisa da ${KEY_NAMES[d.lock.key].toLowerCase()}.` : { power:'Trava elétrica. Sem energia, ela não abre.', projector:'Sem maçaneta. É a fotografia de uma porta.', revealed:'Tem uma placa: “só entra quem já foi revelado”.' }[d.lock?.flag] || 'Não abre.'); break;
    case 'pega':{ const it = v.item; if (!it) break; snd.play(it.note ? 'pagina' : it.type === 'key' ? 'chave' : 'pega', { x:it.x, y:it.y, z:it.z, vol:.8 }); if (it.note){ if (!store.pages.includes(it.note)){ store.pages.push(it.note); save(); } G.run.kept = [...S.kept]; if (mine) readNote(it.note); else U.toast(`${nameOf(v.p)} achou uma página. Está guardada com as suas.`); } else if (mine){ if (it.type === 'battery'){ me.bat = Math.min(1, me.bat + .45); U.toast('Bateria: mais carga no celular.'); } else if (it.type === 'bulb'){ me.bulbs++; U.toast(G.first.bulb ? 'Mais uma lâmpada de flash.' : `Lâmpada de flash. ${document.body.classList.contains('touch') ? 'Flash' : 'Q'} estoura e cega quem estiver na frente.`, 4200); G.first.bulb = 1; } else U.toast(it.key ? KEY_NAMES[it.key] : ITEM_NAMES[it.type]); } else if (!['battery', 'bulb'].includes(it.type)) U.toast(`${nameOf(v.p)} pegou: ${it.key ? KEY_NAMES[it.key] : ITEM_NAMES[it.type]}`); sync(); break; }
    case 'cai': U.toast('O que você carregava caiu no chão, onde ele te pegou.', 4500); sync(); break;
    case 'poe': snd.play(v.type === 'fuse' ? 'fusivel' : v.type === 'slide' ? 'trinco' : 'liquido', { x:F.device.x, z:F.device.z }); sync(); break;
    case 'falta': if (mine) U.toast({ power:'Faltam fusíveis.', projector:'O carretel está incompleto. Faltam slides.', revealed:'As bandejas estão secas. Faltam químicos.' }[F.device.id]); break;
    case 'errou': snd.play('erro', { vol:.7 }); if (mine) U.toast('Não é esse. Os números estão nas lousas das quatro salas.'); break;
    case 'ganha': snd.play('range', { x:F.device.x, z:F.device.z }); snd.play('chave', { at:.6, vol:.6 }); if (v.items.some(i => i.type === 'filter')){ G.run.filter = 1; $('bR').hidden = false; setTimeout(() => U.toast('Chave da ala antiga e um filtro vermelho. Com ele na lanterna, a máquina não vê você.', 6500), 500); } sync(); break;
    case 'liga': flagOn(v.flag); break;
    case 'chega': if (v.who === 'joao'){ snd.play('sopro', { x:S.joao.x, z:S.joao.z, vol:.9, max:60 }); U.sub('[papel arrastando, longe]'); } else { snd.play('tripe', { x:S.lambe.x, z:S.lambe.z, max:60 }); U.sub('[um tripé se abre em algum lugar]'); } break;
    case 'radio': { const R = S.radios[v.i]; if (v.volta){ snd.play('trancada', { x:R.x, y:R.y, z:R.z, vol:.35 }); if (mine) U.toast('A fita está voltando ao começo.'); break; } snd.play('clique', { x:R.x, y:R.y, z:R.z, vol:1 }); if (v.on){ G.first.radio = 1; U.sub('[uma valsa toca num rádio. Dá para ouvir do prédio todo]', 3600); } break; }
    case 'sinal': snd.play('sinal', { x:F.W/2, y:3, z:F.H/2, vol:1, ref:14, max:99, vary:0 }); U.sub('[o sinal toca. O colégio está fechado desde 1998]', 4500); G.apagao = 5.5; break;
    case 'some': snd.play('sumiu', { x:v.x, z:v.z, vol:.9 }); break;
    case 'viu': if (mine){ snd.play('susto', { vol:.75 }); G.fx.shake = Math.max(G.fx.shake, .35); U.sub('[ele viu você]'); } break;
    case 'perdeu': break;
    case 'mira': snd.play('passaro', { x:v.x, y:1.5, z:v.z, vol:1.4, ref:3, max:60, vary:0 }); if (Math.random() < .6 || !G.first.mira) snd.play('passarinho', { x:v.x, y:1.4, z:v.z, vol:1.5, ref:2.4, at:.15, vary:.02 }); if (mine){ G.mira = 1; U.sub(`[o passarinho canta ${dirWord(v.x, v.z)}]`, 2300); if (!G.first.mira){ U.toast('Corra! Só quem fica parado sai na foto.', 3200); } } G.first.mira = 1; break;
    case 'desiste': G.mira = 0; break;
    case 'clarao': flash(v); break;
    case 'exposto': if (mine){ G.run.stats.shots++; U.sub(v.by ? 'Ele encostou em você.' : ['“Ótima. Mais uma.”', '“Queixo para cima.”', '“Ficou perfeita.”'][Math.min(2, v.n - 1)], 3000); } break;
    case 'preso': snd.play('obturador', { vol:.8 }); if (mine){ G.dead = true; G.fx.freeze = 1; U.toast(net.on ? 'Você ficou na foto. Um amigo pode te tirar daí.' : LOST[(Math.random()*2) | 0], 6000); } else U.toast(`${nameOf(v.p)} ficou na foto. Dá para soltar.`, 5000); break;
    case 'solto': if (mine){ G.dead = false; G.fx.develop = 0; U.toast(`${nameOf(v.by)} soltou você.`); } else if (v.by !== G.my) U.toast(`${nameOf(v.p)} voltou.`); snd.play('papel', { vol:.7 }); break;
    case 'pegou': if (mine) scare(v.n); else { snd.play('grito', { x:v.x, z:v.z, vol:.5 }); U.toast(`João Vitão pegou ${nameOf(v.p)}.`); } break;
    case 'volta': if (mine){ me.x = v.x; me.z = v.z; if (v.yaw != null) me.yaw = v.yaw; me.vx = me.vz = 0; me.pitch = 0; me.y = 0; if (S.mode !== 'historia'){ G.fx.develop = 0; snd.play('susto'); } } break;
    case 'esconde': case 'sai':{ const l = F.lockers[v.i]; if (l) snd.play(v.e === 'sai' ? 'range' : 'trinco', { x:l.x, z:l.z, vol:.6, rate:1.4 }); if (mine){ me.look0 = l ? l.rot + Math.PI : me.yaw; if (v.e === 'esconde'){ me.yaw = me.look0; me.pitch = 0; me.hx = l.x; me.hz = l.z; } $('slats').hidden = v.e !== 'esconde'; } break; }
    case 'estouro': snd.play('bulbo', { x:v.x, z:v.z, vol:1 }); G.flashAt = { x:v.x - Math.sin(v.yaw)*.4, y:1.5, z:v.z - Math.cos(v.yaw)*.4, k:1, c:[9, 10, 12] }; if (mine) G.fx.white = Math.max(G.fx.white, store.opts.soft ? .08 : .35); break;
    case 'cegou': snd.play(v.who === 'joao' ? 'papel' : 'tripe', { x:S[v.who].x, z:S[v.who].z, vol:1.4 }); U.sub(v.who === 'joao' ? 'ai meu olho, pô' : '[a lente racha]'); break;
    case 'atordoa': if (mine){ G.fx.white = 1.3; G.stun = 3.6; } { const p = S.players.get(v.p); if (p) p.stunned = S.t + v.t; } break;
    case 'espera': if (v.de > 1) U.toast(`${v.n} de ${v.de} na saída`); break;
    case 'vira': snd.play('grito', { vol:mine ? .9 : .35 }); U.toast(mine ? 'Agora você também é o João Vitão. Encoste neles.' : `${nameOf(v.p)} virou João Vitão.`, 4500); if (mine){ G.fx.develop = 0; $('phone').hidden = $('bL').hidden = $('bB').hidden = true; $('slats').hidden = true; } G.R.dropMate(v.p); break;
    case 'foi': U.toast(`${nameOf(v.p)} saiu.`); G.R.dropMate(v.p); break;
    case 'fim': finish(v); break;
  }
}
function readNote(id){ G.ui = 'note'; I.unlock(); I.reset(); const kept = G.sim.kept.size; U.note(id, closeUI, kept >= TRUE_NEED && G.run.floor === 3 ? '' : ''); G.key = k => { if (['e', 'E', 'Enter', 'Escape', ' '].includes(k)){ closeUI(); return true; } }; }
function flagOn(f){ const S = G.sim, F = S.F, D = F.device;
  if (f === 'power'){ G.R.groups[2] = G.R.groups[4] = 1; snd.play('energia', { x:D.x, z:D.z, vol:1.3, max:99, ref:6 }); G.fx.shake = .3; U.toast('A luz voltou. Lá na frente, uma grade destravou.', 4500); }
  if (f === 'projector'){ G.R.items.projector(true); snd.play('energia', { x:D.x, z:D.z, vol:.6, rate:1.5 }); U.toast('O projetor acendeu. Uma porta apareceu na tela, e outra no fundo do auditório.', 5500); }
  if (f === 'cabinet') snd.play('trinco', { x:D.x, z:D.z });
  if (f === 'revealed'){ snd.play('liquido', { vol:.9 }); U.toast('A imagem sobe no papel: é você, no saguão, às 23h47.', 6000); G.fx.develop = .35; }
  if (f === 'finale'){ snd.play('batida', { vol:1 }); U.toast('A porta bateu. Três chapas. Não fique parado.', 4500); }
  if (f === 'empty'){ snd.play('sumiu', { vol:1 }); snd.stopLoops(); U.toast('Acabaram as chapas dele. Escolha.', 5000); G.R.items.studio(1.6); }
  sync(); }
// o clarão: cada um julga o próprio corpo, no próprio aparelho
function flash(v){
  const S = G.sim, me = G.me, dist = Math.hypot(v.x - me.x, v.z - me.z), seen = dist < 22 && lineOfSight(S.F, v.x, v.z, me.x, me.z, 1.3), inn = v.hit.includes(G.my) && !me.down; G.mira = 0; snd.play('obturador', { x:v.x, y:1.4, z:v.z }); snd.play('clarao', { x:v.x, y:1.4, z:v.z, vol:1.2, ref:3, max:70 });
  G.flashAt = { x:v.x + Math.sin(v.yaw)*.5, y:1.55, z:v.z + Math.cos(v.yaw)*.5, k:1, c:[13, 13, 12] }; const face = Math.abs(angDiff(me.yaw, Math.atan2(-(v.x - me.x), -(v.z - me.z)))) < 1; if (seen) G.fx.white = Math.max(G.fx.white, (store.opts.soft ? .12 : 1)*(inn ? 1.25 : face ? .8 : .25));
  if (!inn || me.role === 'joao') return; if (me.peak >= SPEED.blur){ G.run.stats.blur++; G.fx.blur = 1; U.sub('Borrado. Não serve.', 1800); } else { G.fx.develop = store.opts.soft ? .5 : .12; if (host()){ S.expose(G.my); flush(); } else net.request({ k:'expose' }); } }

/* ---------- João Vitão te pega: susto, recado, e você acorda na porta ---------- */
function scare(n){
  const S = G.sim, me = G.me; U.close(); G.key = null; I.unlock(); G.ui = 'scare'; I.reset(); $('slats').hidden = true; G.run.stats.joao++; const e = $('scare'), ph = e.querySelector('.ph'), c = $('sFront'), src = G.R.joao.frontC; if (src && c.width !== src.width){ c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); } const L = JOAO_SAYS[S.def.id]; $('sBack').innerHTML = `<span>${U.esc(L[Math.min(L.length - 1, n - 1)])}</span>`;
  ph.className = 'ph'; e.hidden = false; void ph.offsetWidth; ph.classList.add('a'); snd.play('grito', { vol:.95, vary:.02 }); snd.play('susto', { vol:.8 }); const tok = G.seq = {}; const end = () => { if (G.seq !== tok) return; G.seq = null; e.hidden = true; G.key = null; if (G.state !== 'play') return; G.ui = ''; I.lock(); me.bat = Math.max(me.bat, .6); me.light = true; me.stam = 1; me.safeT = 0; G.fx.develop = 0; G.fx.fear = 0; snd.play('liquido', { vol:.5 }); if (!G.first.pego){ G.first.pego = 1; setTimeout(() => U.toast('Você acordou na porta. O celular está carregado.', 4500), 900); } sync(); };
  setTimeout(() => { if (G.seq === tok){ ph.classList.remove('a'); ph.classList.add('b'); snd.play('papel', { vol:.8 }); } }, 1150); setTimeout(end, 3900); setTimeout(() => { if (G.seq === tok) G.key = k => { if (['e', 'E', 'Enter', ' '].includes(k)){ end(); return true; } }; e.onclick = end; }, 1900); }

/* ---------- fim de andar, derrota e finais ---------- */
function finish(v){
  if (G.over) return; G.over = v; const S = G.sim, r = G.run; r.stats.t += G.t; G.state = 'over'; G.ui = 'over'; I.reset(); I.unlock(); $('slats').hidden = true; snd.stopLoops(); r.kept = [...S.kept]; r.bulbs = G.me.bulbs; const out = async (ms, k = 'fade') => { const u = G.R.post.u; for (let i = 0; i <= 20; i++){ u[k].value = i/20; await wait(ms/20); } };
  if (r.mode){ net.over?.(v); out(900).then(() => roundEnd(v)); return; }
  if (v.r === 'subiu') out(700).then(() => { if (net.on){ if (net.host) net.start(r.floor + 1); else U.card('<p>Esperando os outros…</p>'); return; } r.floor++; r.tries = 0; startFloor({}); });
  else if (v.r === 'revelado') out(1700).then(() => { r.tries = (r.tries || 0) + 1; hideGame(); if (net.on && !net.host){ U.result({ title:'Todos na foto', text:['O retratista completou a turma. Esperando o dono da sala tentar de novo.'], btns:[['sair', 'Sair']] }, leaveNet); return; } U.result({ title:net.on ? 'Todos na foto' : 'Ficou ótima', text:[net.on ? 'O retratista completou a turma.' : 'Três exposições, bem parado. Agora você tem uma moldura, um prego e uma parede no corredor.', TIPS[Math.floor(Math.random()*TIPS.length)]], btns:[['de', 'Tentar este andar de novo'], ['sair', net.on ? 'Sair da sala' : 'Ir para o menu']] }, k => k === 'de' ? (net.on ? net.start(r.floor) : (snd.init(), startFloor({}))) : net.on ? leaveNet() : (saveRun(), toMenu())); });
  else if (v.r === 'final') ending(v.final);
}
async function ending(k){
  const E = ENDINGS[k], r = G.run, u = G.R.post.u; if (k === 'velar'){ snd.play('tabua', { vol:1 }); snd.play('tabua', { vol:.8, at:.5 }); for (let i = 0; i <= 60; i++){ G.R.items.studio(6 + i*.6); G.dawn = i/60; if (i === 12) snd.play('manha', { vol:.9 }); u.white.value = smooth(clamp((i - 25)/35, 0, 1)); await wait(60); } }
  else if (k === 'queimar'){ snd.play('energia', { vol:.8 }); for (let i = 0; i <= 50; i++){ G.fire = i/50; u.white.value = i > 42 ? (i - 42)/8 : 0; await wait(70); } } else { snd.play(k === 'pose' ? 'clarao' : 'range', { vol:1 }); for (let i = 0; i <= 20; i++){ u[k === 'pose' ? 'white' : 'fade'].value = i/20; await wait(k === 'pose' ? 25 : 70); } }
  G.state = 'end'; hideGame(); if (!store.ends.includes(k)) store.ends.push(k); if (!net.on) store.run = null; save(); for (const t of E.text){ U.card(`<p>${U.esc(t)}</p>`); if (k === 'velar' && t === E.text[3]) snd.play('manha', { vol:.7 }); await cardWait(9500); }
  U.card(`<h2>${U.esc(E.name)}</h2>${E.hint ? `<p class="ep">${U.esc(E.hint)}</p>` : '<p class="ep">Fim. Obrigado por não ficar parado.</p>'}<small>${fmt(r.stats.t)} no colégio. João Vitão ${r.stats.joao ? 'te pegou ' + qtd(r.stats.joao, 'vez', 'vezes') : 'não te pegou'}. ${qtd(r.stats.shots, 'exposição', 'exposições')}, ${qtd(r.stats.blur, 'foto borrada', 'fotos borradas')}. ${r.kept.length} de ${NOTE_TOTAL} páginas.</small>`); await wait(800); await cardWait(60000); U.cardOff(); G.dawn = G.fire = 0; if (net.on) lobby(); else toMenu(); }
const qtd = (n, um, varios) => `${n || 'nenhuma'} ${n > 1 ? varios : um}`;
const fmt = t => `${Math.floor(t/60)} min ${String(Math.floor(t % 60)).padStart(2, '0')} s`;

/* ---------- alvo do olhar ---------- */
function findTarget(){
  const S = G.sim, me = G.me, eye = me.eye + (me.y || 0), fx = -Math.sin(me.yaw)*Math.cos(me.pitch), fy = Math.sin(me.pitch), fz = -Math.cos(me.yaw)*Math.cos(me.pitch); let best = null, bs = 9; for (const T of S.targets()){
    if (me.hidden >= 0){ if (T.kind === 'locker' && T.i === me.hidden) return T; continue; } if (me.role === 'joao' && T.kind !== 'door') continue; if (T.kind === 'rescue' && T.who === me) continue; const dx = T.x - me.x, dy = (T.y ?? 1) + (T.kind === 'item' ? 0 : 0) - eye, dz = T.z - me.z, h = Math.hypot(dx, dz), d = Math.hypot(dx, dy, dz); if (h > T.r) continue; if (T.kind === 'door' && T.door.kind === 'grille' && T.door.open) continue; const big = { door:.62, locker:.42, exit:.8, device:.4, rescue:.5, final:.5, item:.15, radio:.28 }[T.kind], ang = Math.acos(clamp((dx*fx + dy*fy + dz*fz)/Math.max(d, .01), -1, 1)); let a = ang; if (T.kind === 'door' || T.kind === 'exit' || T.kind === 'locker'){ const hy = Math.hypot(fx, fz) || 1; a = Math.acos(clamp((dx*fx + dz*fz)/(h*hy || .01), -1, 1)); if (T.kind === 'door' && h < .7) a *= .4; } const lim = Math.atan(big/Math.max(h, .3)) + (T.kind === 'item' ? .16 : .06); if (a > lim) continue; if (T.kind !== 'door' && !lineOfSight(S.F, me.x, me.z, T.x, T.z, 3)) continue; const s = a/lim + d*.18 + (T.kind === 'item' ? -.45 : T.kind === 'door' || T.kind === 'locker' ? .12 : 0); if (s < bs){ bs = s; best = T; } }
  return best; }
function label(T){ const S = G.sim, me = G.me; switch (T.kind){
  case 'door': return T.door.kind === 'front' ? 'Portão' : T.door.locked ? T.door.lock?.key && S.inv.key.includes(T.door.lock.key) ? 'Destrancar' : 'Trancada' : T.door.open ? 'Fechar' : 'Abrir';
  case 'item': return T.item.note ? 'Ler' : `Pegar: ${T.item.key ? KEY_NAMES[T.item.key].toLowerCase() : ITEM_NAMES[T.item.type].toLowerCase()}`;
  case 'locker': return me.hidden >= 0 ? 'Sair' : 'Se esconder'; case 'rescue': return `Soltar ${T.who.name}`; case 'final': return T.label;
  case 'exit': return me.exit ? 'Esperando os outros' : { terreo:'Subir', andar1:'Atravessar para a ala antiga', ala:'Descer' }[S.def.id];
  case 'radio': return T.radio.on ? 'Desligar o rádio' : 'Ligar o rádio';
  case 'device': return { fusebox:'Quadro de luz', keypad:'Digitar o código', projector:'Projetor', trays:'Bandejas de revelação' }[T.dev.kind]; } }
function use(){ const T = G.targ, me = G.me; if (!T || G.dead) return; if (T.kind === 'device' && T.dev.kind === 'keypad'){ G.ui = 'pad'; I.unlock(); I.reset(); G.key = U.keypad(c => { if (c == null){ snd.play('bipe', { vol:.8 }); return; } closeUI(); act('dev', { code:c }); }, closeUI); const f = G.key; G.key = k => { f(k); return true; }; return; } if (T.kind === 'final' && T.off){ U.toast(`Você ainda não entendeu este lugar. Leia mais páginas (${G.sim.kept.size} de ${TRUE_NEED}).`, 4500); return; } act(T.id); G.targ = null; }
function bulb(){ const me = G.me; if (me.role === 'joao' || G.dead || me.hidden >= 0) return; if (!me.bulbs){ U.toast('Sem lâmpadas de flash.'); return; } if (G.t - (me.bt ?? -9) < 1) return; me.bt = G.t; me.bulbs--; if (host()){ G.sim.bulb(G.my); flush(); } else net.request({ k:'bulb' }); sync(); }

I.setup({ playing, resize:() => G.R?.resize(), action:(a, k) => {
  if (a === 'tecla') return G.key ? G.key(k) : false; if (a === 'foco'){ if (G.state === 'play' && !G.ui && !window.G?.semfoco) openPause(); return; } if (a === 'solto'){ if (playing() && performance.now() - (G.uiAt || 0) > 400) openPause(); return; }
  if (a === 'mudo'){ snd.setMuted(!snd.muted); U.toast(snd.muted ? 'Som desligado' : 'Som ligado'); return; }
  if (a === 'pausa'){ const b = $('ui').querySelector('[data-b]'); if (playing()) openPause(); else if (b) b.click(); else if (G.ui === 'pause') closeUI(); return; } if (a === 'mapa' && G.ui === 'mapa'){ $('ui').querySelector('[data-b]')?.click(); return; } if (!playing()) return; const me = G.me;
  if (a.startsWith('gesto')){ if (net.on && me.role !== 'joao'){ me.emote = +a[5]; clearTimeout(G.emT); G.emT = setTimeout(() => me.emote = 0, 3200); U.toast(['', 'Aceno', 'Dança', 'Medo', 'Aponta'][me.emote], 900); } return; }
  if (a === 'usa') use(); else if (a === 'mapa') openMap(closeUI); else if (a === 'flash') bulb(); else if (a === 'paginas'){ G.ui = 'journal'; I.unlock(); I.reset(); journal(closeUI); }
  else if (a === 'luz' && me.role !== 'joao' && !G.dead){ me.light = !me.light; G.first.luz = 1; snd.play('clique', { vol:.6 }); }
  else if (a === 'filtro' && G.sim.inv.filter && !G.dead){ me.red = !me.red; if (me.red) me.light = true; snd.play('trinco', { vol:.4 }); G.first.filtro = 1; sync(); }
} });
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => { const f = !snd.ctx; snd.init(); if (f && G.state === 'menu') snd.musicBox(true); }, { capture:true });

/* ---------- a cada quadro ---------- */
const V = { cam:{ x:0, y:1.6, z:0, yaw:0, pitch:0, roll:0, bob:0 }, torch:{ on:true, power:1, red:false }, lights:[], joao:null, lambe:null, clones:[], onStep:(x, z) => snd.play('tripe', { x, y:.1, z, vol:.9, gap:.05 }) };
snd.occl = (x, z) => { const S = G.sim || G.menu?.S, m = G.me; if (!S || !m) return 0; return lineOfSight(S.F, m.x, m.z, x, z, 1.3) ? 0 : S.F.roomOf(x, z) === S.F.roomOf(m.x, m.z) ? .25 : .75; };
function smoothActor(k, src, dt){ const a = G['_' + k] || (G['_' + k] = {}); if (!src.active){ a.active = false; return a; } if (!a.active || Math.hypot(a.x - src.x, a.z - src.z) > 4) Object.assign(a, { x:src.x, z:src.z, yaw:src.yaw }); const f = net.on && !net.host ? 1 - Math.exp(-11*dt) : 1; a.x += (src.x - a.x)*f; a.z += (src.z - a.z)*f; a.yaw += angDiff(a.yaw, src.yaw)*f; a.y = damp(a.y ?? 0, groundAt(G.sim.F, a.x, a.z), 10, dt); return Object.assign(a, { active:true, speed:src.speed, lunge:src.lunge, aim:src.state === 'mira', charge:src.charge, pitch:src.pitch, lamp:src.stun > 0 ? .15 : 1 }); }
function view(dt){
  const S = G.sim, me = G.me, fx = G.fx, o = store.opts; const hid = me.hidden >= 0; me.eye = damp(me.eye, G.dead ? 1.45 : hid ? 1.5 : me.crouch ? .92 : 1.62, 9, dt); const b = me.bob, m = o.shake ? Math.min(1, me.speed/4)*(hid ? 0 : 1) : 0, c = V.cam; let cx = me.x, cz = me.z; if (hid){ cx = me.hx - Math.sin(me.look0)*.27; cz = me.hz - Math.cos(me.look0)*.27; } c.x = cx + Math.cos(me.yaw)*Math.cos(b)*.022*m; c.z = cz - Math.sin(me.yaw)*Math.cos(b)*.022*m; c.y = (me.y || 0) + me.eye + Math.sin(b*2)*.026*m; c.yaw = me.yaw; c.pitch = me.pitch; c.roll = Math.cos(b)*.004*m; c.bob = b; const sh = o.shake ? fx.shake : 0; if (sh > .001){ c.yaw += (Math.random() - .5)*sh*.05; c.pitch += (Math.random() - .5)*sh*.05; }
  const low = me.bat < .12 && me.bat > 0 ? (Math.sin(G.t*37)*Math.sin(G.t*13) > .35 ? .25 : .75) : 1, near = G.nearE < 6 ? 1 - .35*Math.max(0, Math.sin(G.t*41)*Math.sin(G.t*7.3)) : 1; V.torch.on = (me.light || me.role === 'joao') && !hid; V.torch.power = me.role === 'joao' ? .38 : me.bat <= 0 ? .10 : low*near; V.torch.red = me.red || me.role === 'joao'; if (hid) V.torch.on = false;
  V.joao = smoothActor('joao', S.joao, dt); if (G.vis && !S.joao.active) V.joao = { active:true, x:G.vis.x, z:G.vis.z, y:groundAt(S.F, G.vis.x, G.vis.z), yaw:Math.atan2(me.x - G.vis.x, me.z - G.vis.z), speed:0, lunge:0, lamp:G.vis.espelho ? .12 : .35, pitch:0, espelho:G.vis.espelho }; V.lambe = smoothActor('lambe', S.lambe, dt); V.lights = []; if (G.vis?.espelho) V.lights.push({ pri:4, x:lerp(G.vis.x, me.x, .62), y:1.75, z:lerp(G.vis.z, me.z, .62), range:4, color:[1.5, 1.3, 1] }); const f = G.flashAt; if (f){ if (f.k > .02){ V.lights.push({ pri:5, x:f.x, y:f.y, z:f.z, range:15, color:f.c.map(q => q*f.k) }); f.k *= Math.exp(-dt*9); } else G.flashAt = null; }
  if (S.lambe.active && S.lambe.state === 'mira'){ const a = V.lambe; V.lights.push({ pri:2, x:a.x + Math.sin(a.yaw)*.45, y:1.5, z:a.z + Math.cos(a.yaw)*.45, range:4.5, color:[1.4*a.charge, 1.0*a.charge, .5*a.charge] }); }
  if (G.fire) V.lights.push({ pri:6, x:11, y:.9, z:30.6, range:16, color:[9*G.fire*(.8 + .2*Math.random()), 3.4*G.fire*(.8 + .2*Math.random()), .7*G.fire] }); if (G.dawn) V.lights.push({ pri:6, x:22.6, y:4, z:26.6, range:18, color:[9*G.dawn, 8*G.dawn, 6*G.dawn] });
  V.clones.length = 0; for (const p of S.players.values()){ if (p === me || p.gone) continue; const q = p.vis || (p.vis = { x:p.x, z:p.z, yaw:p.yaw, y:0 }), k = Math.hypot(q.x - p.x, q.z - p.z) > 3 ? 1 : 1 - Math.exp(-12*dt); q.x += (p.x - q.x)*k; q.z += (p.z - q.z)*k; q.y += ((p.y || 0) - q.y)*k; q.yaw += angDiff(q.yaw, p.yaw)*k; if (p.role === 'joao'){ V.clones.push({ id:p.id, active:true, x:q.x, y:q.y, z:q.z, yaw:q.yaw + Math.PI, speed:p.speed, lunge:0, lamp:p.stunned > S.t ? .1 : 1 }); continue; } const M = G.R.mate(p.id, p.color, p.name); if (M.root.parent !== G.R.view.scene) G.R.view.scene.add(M.root); M.update(dt, { active:p.hidden < 0, x:q.x, y:q.y, z:q.z, yaw:q.yaw + Math.PI, speed:p.down ? 0 : p.speed, crouch:p.crouch, pitch:p.pitch, light:p.light, down:p.down, emote:p.emote }, G.R.view); if (p.light && !p.down && p.hidden < 0 && Math.hypot(q.x - me.x, q.z - me.z) < 16){ const d = [-Math.sin(q.yaw)*Math.cos(p.pitch || 0), Math.sin(p.pitch || 0), -Math.cos(q.yaw)*Math.cos(p.pitch || 0)]; V.lights.push({ pri:1, x:q.x + d[0]*.4, y:1.3, z:q.z + d[2]*.4, range:12, color:p.red ? [3, .1, .04] : [4.2, 4, 3.6], dir:d, cone:.80 }); } }
  return V; }
function step(dt){
  const S = G.sim, me = G.me, fx = G.fx, F = S.F, i = I.poll(dt); G.t += dt; const free = !G.ui && !G.dead && me.hidden < 0 && !(G.stun > 0); G.stun = Math.max(0, (G.stun || 0) - dt);
  if (!G.ui){ const cap = me.hidden >= 0 ? .75 : 9; me.yaw -= i.dx; me.pitch = clamp(me.pitch - i.dy, -1.45, 1.45); if (me.hidden >= 0){ me.yaw = me.look0 + clamp(angDiff(me.look0, me.yaw), -cap, cap); me.pitch = clamp(me.pitch, -.4, .4); } } i.dx = i.dy = 0;
  if (free){ const aimed = G.mira && S.lambe.state === 'mira'; if (aimed && me.stam < .12){ me.stam = .12; me.winded = false; } const v = me.role === 'joao' ? 3.55*(S.mode === 'infeccao' ? .97 : 1) : 0; if (me.role === 'joao' && S.t < 12) movePlayer(F, me, { f:0, s:0 }, dt); else movePlayer(F, me, i, dt, v ? { speed:v, ghost:true } : {}); me.bob += me.speed*dt*(me.crouch ? 2.7 : 2.05); me.stride += me.speed*dt; const L = me.running ? 1.55 : me.crouch ? .8 : 1.05; if (me.stride > L){ me.stride = 0; stepSound(me, me.running ? 1 : me.crouch ? .22 : .5); } } else { me.speed = 0; me.vx = me.vz = 0; me.running = false; if (me.hidden < 0) me.crouch = false; }
  me.peak = Math.max(me.speed, me.peak - dt*9); if (host()){ if (!net.waiting) S.update(dt); flush(); } if (G.state !== 'play') return; if (net.on) net.tick(dt);
  // bateria do celular
  if (me.role !== 'joao'){ if (me.light && !G.dead) me.bat = Math.max(0, me.bat - dt/(me.red ? 210 : 330)*S.lv.drain); if (me.bat <= 0 && !G.first.bat){ G.first.bat = 1; U.toast('A bateria acabou. Sobrou só a luz da tela.'); } if (me.bat > .1) G.first.bat = 0; U.battery(me.bat); }
  U.stamina(me.stam ?? 1, me.winded); if (me.winded) snd.play('arfar', { vol:.5, gap:1.15 });
  G.tt = (G.tt || 0) - dt; if (G.tt <= 0){ G.tt = .07; { const r = F.roomOf(me.x, me.z); if (r) G.seen.add(r.k); } G.targ = !G.ui && !G.dead ? findTarget() : null; U.prompt('E', G.targ ? label(G.targ) : ''); if (S.mode === 'infeccao') U.goal(me.role === 'joao' ? 'Pegue todo mundo' : 'Não deixe ele encostar'); else if (me.role === 'joao') U.goal('Não deixe ninguém sair'); else U.goal(GOALS[S.def.id](S)); U.shots(me.shots, S.mode === 'versus' ? 2 : S.lv.shots); if (S.mode !== 'historia'){ const t = Math.max(0, Math.ceil(S.roundT ?? 0)); U.round(`${Math.floor(t/60)}:${String(t % 60).padStart(2, '0')}   ${S.alive.length} ${S.alive.length === 1 ? 'aluno' : 'alunos'}`); } }
  tutorial(); ambience(dt); effects(dt);
}
const FLOORSND = { parquet:'passo_madeira', oldwood:'passo_madeira', concrete:'passo_cimento', mosaic:'passo_cimento' }; function stepSound(p, vol, far){ const r = G.sim.F.roomOf(p.x, p.z); snd.play(FLOORSND[r?.floor] || 'passo_piso', far ? { x:p.x, y:.1, z:p.z, vol } : { vol:vol*.8, echo:.3, vary:.16 }); }
function tutorial(){ if (!I.inp.locked && !document.body.classList.contains('touch') && !I.temControle() && !G.semfoco){ G.solto = (G.solto || 0) + 1; if (G.solto > 60){ U.hint('Clique', 'na tela para olhar em volta'); return; } } else { if (G.solto > 60) U.hint('', ''); G.solto = 0; } if (G.run.floor || G.run.mode || G.sim.guest) return; const f = G.first, m = G.me; if (m.speed > .5) f.andou = (f.andou || 0) + 1; if (m.running) f.correu = 1; if (m.crouch) f.agachou = 1; const t = G.t; if (t > 1.5 && (f.andou || 0) < 60) U.hint('W A S D', 'andar'); else if (t > 7 && !f.luz && t < 24) U.hint('F', 'acender e apagar a lanterna'); else if (t > 25 && !f.correu && t < 42) U.hint('Shift', 'correr. Faz barulho'); else if (t > 43 && !f.agachou && t < 58) U.hint('C', 'agachar. Quase não faz barulho'); else U.hint('', ''); }
// vislumbre: a foto do João Vitão parada lá longe, por um instante, sem risco nenhum
function glimpse(life){
  const S = G.sim, me = G.me, F = S.F; if (G.vis || S.joao.active || S.mode !== 'historia' || S.flags.finale || me.hidden >= 0 || G.dead) return; for (let k = 0; k < 70; k++){ const a = me.yaw + (Math.random() - .5)*1.0, d = 7.5 + Math.random()*8, x = me.x - Math.sin(a)*d, z = me.z - Math.cos(a)*d, r = F.roomOf(x, z); if (!r || !lineOfSight(F, me.x, me.z, x, z, 1.1)) continue; const [nx, nz] = resolveCircle(F, x, z, .55); if (Math.hypot(nx - x, nz - z) > .02) continue; G.vis = { x, z, t:0, seen:0, life }; return; } }
// no espelho: ele está atrás de você, mas só no reflexo. Uma vez por andar
function mirrorScare(dt){
  const S = G.sim, me = G.me, F = S.F; if (G.espelhou || !G.R.q.mirror || S.mode !== 'historia' || S.joao.active || S.lambe.active || G.vis || G.dead || me.hidden >= 0) return;
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), p = F.props.find(p => { if (!p.model.startsWith('mirror')) return false; const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), nx = Math.sin(p.rot), nz = Math.cos(p.rot); return d < 3.1 && -(dx*nx + dz*nz) > .5 && (dx*fx + dz*fz)/d > .86 && F.roomOf(p.x + nx*.3, p.z + nz*.3) === F.roomOf(me.x, me.z); });
  G.olhou = p ? (G.olhou || 0) + dt : 0; if (G.olhou < 1.1) return; const nx = Math.sin(p.rot), nz = Math.cos(p.rot);
  for (const d of [1.7, 1.4, 1.1, .8]) for (const l of [.45, -.45, .15, -.15]){ const x = me.x + nx*d + nz*l, z = me.z + nz*d - nx*l, [a, b] = resolveCircle(F, x, z, .3); if (Math.hypot(a - x, b - z) > .02 || F.roomOf(x, z) !== F.roomOf(me.x, me.z)) continue; G.espelhou = 1; G.vis = { x, z, t:0, seen:0, life:1.5, espelho:1, nx, nz }; snd.play('sopro', { x, y:1.6, z, vol:.8 }); return; } }
function glimpseStep(dt){ const v = G.vis, me = G.me; if (!v) return; if (v.espelho){ v.t += dt; if (v.t > v.life || Math.sin(me.yaw)*v.nx + Math.cos(me.yaw)*v.nz < .55){ G.vis = null; G.apagao = Math.max(G.apagao || 0, .3); snd.play('sumiu', { x:v.x, z:v.z, vol:.6 }); } return; } v.t += dt; const dx = v.x - me.x, dz = v.z - me.z, d = Math.hypot(dx, dz); if (Math.abs(angDiff(me.yaw, Math.atan2(-dx, -dz))) < .5 && lineOfSight(G.sim.F, me.x, me.z, v.x, v.z, 1.1)) v.seen += dt; if (v.seen > v.life || d < 5.5 || v.t > 9 || G.sim.joao.active){ G.vis = null; if (v.seen > .1){ G.apagao = Math.max(G.apagao || 0, .22); snd.play('sumiu', { x:v.x, z:v.z, vol:.5, max:40 }); } } }
function ambience(dt){
  const S = G.sim, me = G.me, J = S.joao, L = S.lambe, F = S.F, room = F.roomOf(me.x, me.z); snd.listener(V.cam.x, V.cam.y, V.cam.z, me.yaw); const dj = J.active ? Math.hypot(J.x - me.x, J.z - me.z) : 99, dl = L.active ? Math.hypot(L.x - me.x, L.z - me.z) : 99; let dv = 99; for (const p of S.players.values()) if (p.role === 'joao' && p !== me) dv = Math.min(dv, Math.hypot(p.x - me.x, p.z - me.z)); if (me.role === 'joao') dv = 99; const ne = G.nearE = Math.min(dj, dv, L.state === 'mira' ? dl*.7 : dl*1.3), hunted = J.active && J.state === 'caça' && J.prey === G.my;
  const want = clamp(1.15 - ne/11, 0, 1)*(hunted ? 1 : .75) + (G.mira ? .35 : 0); G.fx.fear = damp(G.fx.fear, clamp(want, 0, 1), want > G.fx.fear ? 3 : .6, dt); const fear = G.fx.fear;
  const sky = room?.sky, win = room?.win; const rain = F.def.moon ? sky ? .95 : win ? .30 : .14 : .03; snd.loop('chuva', 'chuva', rain, { fade:.6 }); snd.loop('sala', 'sala', .5); snd.loop('tensao', 'tensao', .04 + fear*.55, { fade:.8 }); snd.loop('caca', 'perseguicao', hunted || dv < 6 ? .5 : 0, { fade:hunted ? .15 : .9 }); snd.muffle(me.hidden >= 0 ? 1500 : fx_ring());
  if (fear > .3) snd.play('coracao', { vol:fear*.9, gap:1.15 - fear*.62, vary:.02 }); if (J.active){ snd.loop('joao', 'papel', 0); if (J.speed > .3) snd.play('papel', { x:J.x, y:.9, z:J.z, vol:J.state === 'caça' ? 1.2 : .7, gap:J.state === 'caça' ? .26 : .55 }); }
  let lamp = null, ld = 7; for (const l of F.lamps) if (l.kind === 'tube' && l.group && l.group !== '-' && (l.group === 'E' || S.flags.power)){ const d = Math.hypot(l.x - me.x, l.z - me.z); if (d < ld){ ld = d; lamp = l; } } snd.loop('tubo', 'zumbido', lamp ? .10 : 0, lamp ? { x:lamp.x, y:lamp.y, z:lamp.z, fade:.3 } : {}); for (const R of S.radios) snd.loop('fita' + R.i, 'fita', R.on ? .9 : 0, { x:R.x, y:R.y, z:R.z, fade:.08 }); if (S.flags.projector) snd.loop('proj', 'projetor', .6, { x:F.device.x, y:1, z:F.device.z });
  for (const p of S.players.values()) if (p !== me && !p.gone && p.speed > .4 && p.hidden < 0){ p.st = (p.st || 0) + p.speed*dt; if (p.st > (p.speed > 3 ? 1.55 : 1.05)){ p.st = 0; p.role === 'joao' ? snd.play('papel', { x:p.x, z:p.z, vol:1 }) : stepSound(p, p.speed > 3 ? .8 : .4, true); } }
  G.vt = (G.vt ?? 28) - dt; if (G.vt < 0){ G.vt = 45 + Math.random()*70; if (fear < .12) glimpse(1 + Math.random()*1.1); } glimpseStep(dt); mirrorScare(dt);
  G.apagao = Math.max(0, (G.apagao || 0) - dt); G.R.dim = G.apagao > 0 ? (G.apagao < 1.2 && G.apagao > .3 ? (Math.random() < .3 ? .7 : .05) : .02) : ne < 6.5 && !hunted ? .55 + .45*Math.random() : 1;
  // pequenos sustos do prédio, longe de quem joga e só quando está calmo
  G.amb -= dt; if (G.amb < 0){ G.amb = 9 + Math.random()*17; const a = Math.random()*P2, r = 8 + Math.random()*9, x = clamp(me.x + Math.cos(a)*r, 1, F.W - 1), z = clamp(me.z + Math.sin(a)*r, 1, F.H - 1); const L2 = fear < .2 ? ['estalo', 'estalo', 'gota', 'gota', 'range', 'sopro', 'batida', 'passo_madeira'] : ['estalo', 'gota']; const k = L2[(Math.random()*L2.length) | 0]; snd.play(k, { x, z, vol:k === 'batida' ? .5 : .8, max:40 }); if (k === 'passo_madeira') for (let i = 1; i < 5; i++) snd.play(k, { x, z, vol:.7, at:i*.42, max:40 }); }
  if (F.def.moon){ G.thunder -= dt; if (G.thunder < 0){ G.thunder = 24 + Math.random()*34; if (!store.opts.soft) G.R.lightning = .6 + Math.random()*.6; if (Math.random() < .3) glimpse(.45); snd.play('trovao', { vol:.35 + Math.random()*.35, at:.5 + Math.random()*1.6 }); } } }
const fx_ring = () => G.fx.ring > .05 ? lerp(20000, 700, Math.min(1, G.fx.ring)) : 20000;
function effects(dt){ const u = G.R.post.u, f = G.fx; f.white = Math.max(0, f.white - dt*(f.white > 1 ? 1.4 : 1.05)); f.develop = Math.min(1, f.develop + dt*(G.dead ? .02 : .42)); f.shake = damp(f.shake, 0, 4, dt); f.blur = damp(f.blur, 0, 2.4, dt); f.ring = damp(f.ring, 0, .8, dt); u.expo.value = damp(u.expo.value, G.me.hidden >= 0 ? 3 : 1, G.me.hidden >= 0 ? 1.1 : 3, dt); u.white.value = smooth(clamp(f.white, 0, 1)); u.develop.value = f.develop; u.fear.value = f.fear; u.blur.value = f.blur; u.mono.value = damp(u.mono.value, G.dead ? 1 : 0, 2, dt); u.tired.value = damp(u.tired.value, G.me.winded ? 1 : 0, 3, dt); }
// resolução que se ajusta sozinha ao aparelho
const perf = { n:0, s:0, bad:0 }; function pace(ms){ if (ms > 200) return; perf.s += ms; if (++perf.n < 45) return; const a = perf.s/perf.n, R = G.R; perf.n = perf.s = 0; if (window.G?.fixo) return; if (a > 21 && R.dyn > .5){ R.dyn = Math.max(.5, R.dyn*(a > 32 ? .78 : .88)); R.resize(); } else if (a < 13 && R.dyn < 1){ R.dyn = Math.min(1, R.dyn*1.08); R.resize(); } if (a > 34 && R.dyn <= .5){ if (++perf.bad > 6 && R.qName !== 'baixa' && !store.opts.quality){ perf.bad = -99; store.autoQ = R.qName === 'alta' ? 'media' : 'baixa'; save(); U.toast('Seu aparelho está sofrendo. O próximo andar vem mais leve.'); } } }
Object.assign(G, { step:dt => step(dt), use, view, act, bulb, inp:I });
let last = 0; function loop(now){ requestAnimationFrame(loop); if (G.parado) return; const raw = now - last; last = now; const dt = Math.min(.05, raw/1000); if (!G.R || document.hidden && !net.on) return;
  if (!playing()) I.padMenu();
  try { if (G.menu){ const m = G.menu, t = m.t += dt; G.R.frame(dt, { cam:{ x:18 + Math.sin(t*.11)*1.1, y:1.55, z:24.6, yaw:Math.sin(t*.07)*.16 - .20, pitch:.02 + Math.sin(t*.13)*.02, roll:0 }, torch:{ on:true, power:.55 + .1*Math.sin(t*3), red:false } }); }
    else if (G.sim && (G.state === 'play' || G.state === 'over')){ if (G.state === 'play' && (!['pause', 'note', 'pad', 'journal', 'mapa', 'scare'].includes(G.ui) || net.on || G.ui === 'scare')){ let s = Math.min(.1, raw/1000); while (s > 0 && G.state === 'play'){ const k = Math.min(s, .034); if (G.ui === 'scare' && !net.on){ effects(k); s -= k; continue; } step(k); s -= k; } } if (G.sim && G.state !== 'load') G.R.frame(dt, view(dt)); if (G.state === 'play') pace(raw); } }
  catch (e){ if (!G.err){ G.err = e; console.error(e); } } }

// aba escondida: o dono da sala continua rodando a partida para os outros
let hid = performance.now(); setInterval(() => { const n = performance.now(), d = Math.min(2, (n - hid)/1000); hid = n; if (document.hidden && net.on && G.state === 'play') for (let t = d; t > 0 && G.state === 'play'; t -= .034) step(Math.min(t, .034)); }, 250);

/* ---------- online ---------- */
function netMenu(err){ G.ui = 'net'; const code = new URLSearchParams(location.search).get('sala') || ''; U.online({ code, err }, async (k, c) => { snd.init(); try { if (k === 'cria') await net.create(store.opts.name); else await net.join(c, store.opts.name); lobby(); } catch (e){ netMenu(net.explain(e)); } }, title); }
export function lobby(){ G.state = 'menu'; G.ui = 'lobby'; const m = { code:net.code, host:net.host, id:net.id, players:net.players, ...net.set }; U.lobby(m, (k, a, b) => { if (k === 'sai') leaveNet(); else if (k === 'link'){ const u = `${location.origin}${location.pathname}?sala=${net.code}`; (navigator.clipboard?.writeText(u) || Promise.reject()).then(() => U.toast('Convite copiado.'), () => U.toast(u, 9000)); } else if (k === 'set' && net.host){ net.set[a] = a === 'floor' ? +b : b; if (a === 'mode' && b !== 'historia' && net.set.floor > 2) net.set.floor = 0; net.room(); lobby(); } else if (k === 'comeca' && net.host) net.start(+net.set.floor); }); }
const leaveNet = () => { net.leave(); toMenu(); };
Object.assign(G, { lobby:() => { if (G.ui === 'lobby') lobby(); }, backLobby:async () => { hideGame(); U.close(); await menuScene(); lobby(); }, kicked:m => { if (!net.on && G.state === 'menu' && G.ui !== 'lobby') return; hideGame(); toMenu(); setTimeout(() => U.toast(m, 6000), 1200); }, toast:U.toast, begin:async s => { snd.init(); snd.musicBox(false); G.menu = null; G.over = null; const keep = G.run?.net && G.run.floor < s.floor ? G.run : null; G.run = { net:1, floor:s.floor, level:s.level, seed:s.seed, kept:s.kept || [], filter:s.floor > 1 ? 1 : 0, bulbs:s.mode === 'historia' ? keep?.bulbs ?? 1 : 2, mode:s.mode === 'historia' ? '' : s.mode, time:s.time, joao:s.joao, stats:keep?.stats || { t:0, joao:0, shots:0, blur:0 } }; await startFloor({}); net.loaded?.(); } });
function roundEnd(v){ hideGame(); const S = G.sim, me = G.me, jw = v.r === 'joao'; const T = { subiu:['Escaparam', 'Os alunos cumpriram o andar e saíram.'], alunos:['Escaparam', 'Os alunos saíram.'], joao:['João Vitão pegou todo mundo', 'Ninguém saiu do andar.'], ultimo:[`${nameOf(v.p)} venceu`, 'Foi a última pessoa de pé.'], tempo:['O tempo acabou', `Sobreviveram: ${S.alive.map(p => p.name).join(', ') || 'ninguém'}.`], semjoao:['João Vitão saiu da sala', 'A rodada acabou.'] }[v.r] || ['Fim', '']; U.result({ title:T[0], text:[T[1]], btns:net.host ? [['de', 'Outra rodada'], ['sala', 'Voltar para a sala'], ['sair', 'Sair']] : [['sair', 'Sair da sala']] }, k => k === 'de' ? net.start(+net.set.floor) : k === 'sala' ? net.toLobby() : leaveNet()); }

/* ---------- ligar ---------- */
(async () => {
  I.fit(); if (!document.createElement('canvas').getContext('webgl2')){ U.card('<h2>Sem placa de vídeo</h2><p>Este navegador não abre jogos 3D (WebGL 2). Tente o Chrome, o Edge, o Firefox ou o Safari atualizados.</p>'); return; }
  U.card(`<h2>João Vitão</h2><div class="bar"><i></i></div>`); snd.vol = store.opts.vol; const R = newRenderer(); R.gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (G.state === 'play') saveRun(); }); await R.init(); U.loading(null, .3); G.state = 'menu'; await menuScene(); requestAnimationFrame(loop); if (new URLSearchParams(location.search).has('sala')) netMenu(); else title(); G.pronto = true; })().catch(e => { console.error(e); G.err = e; U.card('<h2>Não abriu</h2><p>Alguma coisa não carregou. Recarregue a página. Se continuar, troque a qualidade ou o navegador.</p>'); });
