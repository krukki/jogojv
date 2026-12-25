/* TECLADO, MOUSE, CONTROLE E TOQUE → { f, s, run, crouch } + ações. */
import { store } from './save.js';
import { clamp } from './util.js';
const app = document.getElementById('app'), body = document.body, $ = id => document.getElementById(id);
export const inp = { f:0, s:0, run:false, crouch:false, dx:0, dy:0, locked:false };
const K = new Set(); let runT = false, on = () => {}, playing = () => false, ROT = false, stick = null, look = null, resized = () => {};
export const setup = o => { on = o.action; playing = o.playing; resized = o.resize; };
const MAP = { KeyE:'usa', Enter:'usa', KeyF:'luz', KeyQ:'flash', KeyG:'flash', KeyR:'filtro', KeyJ:'paginas', Tab:'paginas', Escape:'pausa', KeyP:'pausa', KeyM:'mapa', KeyN:'mudo', Digit1:'gesto1', Digit2:'gesto2', Digit3:'gesto3', Digit4:'gesto4' };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && e.target.type === 'text') return; if (on('tecla', e.key)){ e.preventDefault(); return; } if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && playing()) e.preventDefault(); if (e.code.startsWith('Arrow') && !playing() && e.target.type !== 'range' && anda(['ArrowDown', 'ArrowRight'].includes(e.code) ? 1 : -1)) e.preventDefault(); if (e.repeat) return; K.add(e.code); if (e.code === 'KeyC' && playing()) inp.crouch = !inp.crouch; if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && inp.crouch) inp.crouch = false; const a = MAP[e.code]; if (a && !(e.code === 'Enter' && !playing()) && !(e.code === 'Tab' && !playing())) on(a); });
addEventListener('keyup', e => K.delete(e.code)); addEventListener('blur', () => { K.clear(); on('foco'); });
document.addEventListener('visibilitychange', () => { if (document.hidden){ K.clear(); on('foco'); } });
// mouse: preso no jogo; se o navegador não prender, dá para olhar arrastando
// tudo é preso ao #app: o canvas é trocado quando a qualidade muda
let drag = null; const naTela = e => e.target.id === 'c';
export function lock(){ if (body.classList.contains('touch') || document.pointerLockElement === app) return; try { const p = app.requestPointerLock?.({ unadjustedMovement:false }); p?.catch?.(() => {}); } catch {} }
export const unlock = () => { try { document.exitPointerLock?.(); } catch {} };
document.addEventListener('pointerlockchange', () => { const was = inp.locked; inp.locked = document.pointerLockElement === app; if (was && !inp.locked) on('solto'); });
addEventListener('mousemove', e => { if (!playing() || body.classList.contains('touch')) return; if (inp.locked || drag){ const mx = clamp(e.movementX || 0, -260, 260), my = clamp(e.movementY || 0, -260, 260); inp.dx += mx*.0021*store.opts.sens; inp.dy += my*.0021*store.opts.sens; } });
app.addEventListener('mousedown', e => { if (!playing() || body.classList.contains('touch') || !(inp.locked || naTela(e))) return; if (!inp.locked){ drag = 1; lock(); return; } if (e.button === 0) on('usa'); if (e.button === 2) on('flash'); }); addEventListener('mouseup', () => drag = null); addEventListener('contextmenu', e => { if (playing()) e.preventDefault(); });

/* celular em pé: em vez de esperar a tela girar, o jogo inteiro gira */
if (matchMedia('(pointer:coarse)').matches) body.classList.add('touch');
addEventListener('touchstart', () => { if (!body.classList.contains('touch')){ body.classList.add('touch'); if (playing()) $('touch').hidden = false; fit(); } }, { passive:true });
export function fit(){ const W = innerWidth, H = innerHeight; ROT = body.classList.contains('touch') && H > W && W < 700; body.classList.toggle('rot', ROT); const s = app.style, r = document.documentElement.style; if (ROT){ s.width = H + 'px'; s.height = W + 'px'; s.transform = `translateX(${W}px) rotate(90deg)`; } else s.width = s.height = s.transform = ''; r.setProperty('--vw', (ROT ? H : W)/100 + 'px'); r.setProperty('--vh', (ROT ? W : H)/100 + 'px'); $('touch').classList.toggle('kb', false); resized(); }
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 200));
const pt = (x, y) => ROT ? { x:y, y:innerWidth - x } : { x, y };
app.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && body.classList.contains('touch') && !matchMedia('(pointer:coarse)').matches){ body.classList.remove('touch'); $('touch').hidden = true; fit(); } if (e.pointerType !== 'touch' || !playing() || !naTela(e)) return; e.preventDefault(); const p = pt(e.clientX, e.clientY), w = ROT ? innerHeight : innerWidth, h = ROT ? innerWidth : innerHeight; if (p.x < w*.42 && !stick){ stick = { id:e.pointerId, x:p.x, y:p.y }; const b = $('stick').style; b.left = clamp(p.x - 64, 4, w) + 'px'; b.top = clamp(p.y - 64, 4, h - 132) + 'px'; b.bottom = 'auto'; } else if (!look) look = { id:e.pointerId, x:p.x, y:p.y }; });
addEventListener('pointermove', e => { const p = pt(e.clientX, e.clientY); if (stick?.id === e.pointerId){ let x = (p.x - stick.x)/50, y = (p.y - stick.y)/50; const l = Math.hypot(x, y); if (l > 1){ x /= l; y /= l; } stick.s = x; stick.f = -y; $('stick').firstChild.style.transform = `translate(${x*40}px,${y*40}px)`; } if (look?.id === e.pointerId){ inp.dx += (p.x - look.x)*.0052*store.opts.sens; inp.dy += (p.y - look.y)*.0046*store.opts.sens; look.x = p.x; look.y = p.y; } });
const up = e => { if (stick?.id === e.pointerId){ stick = null; const b = $('stick'); b.firstChild.style.transform = ''; b.style.left = b.style.top = b.style.bottom = ''; } if (look?.id === e.pointerId) look = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
for (const [id, a] of [['bAct', 'usa'], ['bL', 'luz'], ['bB', 'flash'], ['bR', 'filtro'], ['bP', 'pausa'], ['bM', 'mapa']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); on(a); });
$('bRun').addEventListener('pointerdown', e => { e.preventDefault(); runT = !runT; inp.crouch = false; $('bRun').classList.toggle('on', runT); $('bCr').classList.remove('on'); }); $('bCr').addEventListener('pointerdown', e => { e.preventDefault(); inp.crouch = !inp.crouch; $('bCr').classList.toggle('on', inp.crouch); if (inp.crouch){ runT = false; $('bRun').classList.remove('on'); } });
const pad = { b:[] };
export const bot = { on:null };
export function poll(dt){ if (bot.on) return Object.assign(inp, bot.on); const k = c => K.has(c) ? 1 : 0; inp.f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'); inp.s = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); inp.run = !!(k('ShiftLeft') || k('ShiftRight')) || (runT && !!stick); inp.f = clamp(inp.f, -1, 1); inp.s = clamp(inp.s, -1, 1); if (stick?.f != null){ inp.f = Math.abs(stick.f) > .12 ? stick.f : 0; inp.s = Math.abs(stick.s) > .12 ? stick.s : 0; }
  const g = navigator.getGamepads?.()?.[0]; if (g?.connected){ const d = v => Math.abs(v) < .16 ? 0 : v; if (d(g.axes[0]) || d(g.axes[1])){ inp.s = d(g.axes[0]); inp.f = -d(g.axes[1]); } const q = v => Math.sign(v)*v*v; inp.dx += q(d(g.axes[2] || 0))*3.2*dt*store.opts.sens; inp.dy += q(d(g.axes[3] || 0))*2.4*dt*store.opts.sens; if (g.buttons[10]?.pressed || g.buttons[6]?.pressed) inp.run = true; const B = { 0:'usa', 2:'luz', 3:'flash', 5:'filtro', 9:'pausa', 8:'mapa', 12:'paginas' }; g.buttons.forEach((b, i) => { if (b.pressed && !pad.b[i]){ if (i === 1) inp.crouch = !inp.crouch; else if (B[i]) on(B[i]); } pad.b[i] = b.pressed; }); }
  return inp; }
const botoes = () => [...$('ui').querySelectorAll('button:not(:disabled)')].filter(b => b.offsetParent);
function anda(d){ const l = botoes(), i = l.indexOf(document.activeElement); if (!l.length) return false; l[(i + d + l.length + (i < 0 && d < 0 ? 1 : 0)) % l.length].focus(); return true; }
// controle nos menus: direcional anda pelos botões, A escolhe, B volta
export function padMenu(){ const g = navigator.getGamepads?.()?.[0]; if (!g?.connected) return; const now = g.buttons.map(b => b.pressed), hit = i => now[i] && !pad.b[i], ay = g.axes[1] || 0, ax = g.axes[0] || 0, st = Math.abs(ay) > .6 ? Math.sign(ay) : Math.abs(ax) > .6 ? Math.sign(ax) : 0, d = hit(13) || hit(15) ? 1 : hit(12) || hit(14) ? -1 : st && !pad.st ? st : 0; pad.st = st; const l = botoes(), i = l.indexOf(document.activeElement);
  if (d) anda(d); if (hit(0) && !on('tecla', 'Enter')) (i < 0 ? l[0] : l[i])?.click(); if (hit(1) && !on('tecla', 'Escape')) on('pausa'); if (hit(9)) on('pausa'); pad.b = now; }
export const temControle = () => !!navigator.getGamepads?.()?.[0]?.connected;
export function telaCheia(){ if (body.classList.contains('touch') && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI:'hide' })?.catch?.(() => {}); }
export function reset(){ K.clear(); inp.f = inp.s = inp.dx = inp.dy = 0; inp.crouch = false; runT = false; $('bRun').classList.remove('on'); $('bCr').classList.remove('on'); }
