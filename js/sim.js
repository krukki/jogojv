/* REGRAS DO JOGO, sem tela e sem som: itens, portas, aparelhos, João Vitão, o Lambe-Lambe, o Retocado e a direção do medo.
   Quem hospeda roda isto; os convidados recebem os mesmos acontecimentos (apply) e só desenham.
   Tudo que muda o mundo passa por emit() → apply(), então host e convidados nunca divergem. */
import { FLOORS } from './floors.js';
import { NOTES, TRUE_NEED } from './story.js';
import { buildFloor, flood, navNearest, navPos, findPath, lineOfSight, resolveCircle, groundAt } from './plan.js';
import { makeRng, clamp, angDiff } from './util.js';

export const LEVELS = {
  leve:{ name:'Leve', speed:.86, sight:.8, shots:4, away:1.35, drain:.6, charge:2.7 },
  normal:{ name:'Normal', speed:1, sight:1, shots:3, away:1, drain:1, charge:2.25 },
  dificil:{ name:'Difícil', speed:1.1, sight:1.2, shots:2, away:.75, drain:1.35, charge:1.9 },
};
export const SPEED = { walk:2.15, run:4.35, crouch:1.1, blur:2.9 };
export const RED_R = 4.6;
export const PARTS = ['fuse', 'slide', 'dev', 'stop', 'fix', 'pedaco']; // o que se junta para o aparelho do andar
const STACK = [...PARTS, 'filter'];

export class Sim {
  constructor(o){
    this.o = o; this.mode = o.mode || 'historia'; this.floorN = o.floor || 0; this.def = FLOORS[this.floorN]; this.seed = o.seed >>> 0; this.lv = LEVELS[o.level || 'normal']; this.guest = !!o.guest; this.story = this.mode === 'historia';
    this.F = buildFloor(this.def); this.rng = makeRng(this.seed ^ 0x9e37); this.t = 0; this.bell = (this.def.bell || 0)*(.8 + .4*this.rng()); this.ev = []; this.players = new Map(); this.flags = {}; this.inv = { key:[], filter:0 }; this.placed = {}; for (const t of PARTS) this.inv[t] = this.placed[t] = 0; this.kept = new Set(o.kept || []);
    this.items = []; this.nextId = 1; this.place(makeRng(this.seed)); this.over = null;
    const J = this.def.joao; this.joaos = []; this.joao = { active:false, state:'fora', x:0, z:0, yaw:0, speed:0, timer:J ? J.first*this.lv.away : 1e9, path:null, pi:0, repath:0, seen:0, stun:0, heat:0, catches:0, lunge:0 };
    const L = this.def.lambe; this.lambe = { active:false, state:'fora', x:0, z:0, yaw:0, speed:0, timer:L ? L.first*this.lv.away : 1e9, charge:0, shots:0, path:null, pi:0, repath:0, stun:0, pitch:0, target:null };
    const M = this.def.retocado; this.retocado = { active:false, state:'fora', x:0, z:0, yaw:0, speed:0, timer:M ? M.first*this.lv.away : 1e9, path:null, pi:0, repath:0, stun:0, ear:null, hold:0, life:0 };
    if (this.mode !== 'historia'){ this.joao.timer = 1e9; this.lambe.timer = 1e9; this.retocado.timer = 1e9; if (this.mode === 'infeccao') this.flags.power = true; } // no Pega-pega os alunos juntam os fusíveis
    if (this.floorN > 0) this.flags.power = true; // a chave geral, religada no térreo, vale para o prédio todo
    if (o.finale) this.flags.revealed = true;
    // os Parados: colegas da foto. Só andam quando ninguém está olhando
    const Q = this.def.parados, rp = makeRng(this.seed ^ 0x51ab); this.parados = Q && this.story ? Q.posts.map(([x, z], i) => { const c = navNearest(this.F, x, z), [a, b] = navPos(this.F, c); return { i, x:a, z:b, yaw:rp()*6.28, speed:0, awake:false, pose:rp.int(0, 2), hold:0, stun:0, path:null, pi:0, repath:0 }; }) : null; this.paradoT = Q ? Q.first*this.lv.away : 1e9;
    this.radios = this.F.props.filter(p => p.model === 'boombox').map((p, i) => ({ i, x:p.x, y:p.y + .2, z:p.z, rot:p.rot, on:false, left:0, rest:0, beat:0 }));
  }
  /* ---------- onde cai cada coisa ---------- */
  place(rng){
    const F = this.F, d = this.def, s = navNearest(F, d.start[0], d.start[1]), locked = new Set(F.doors.filter(q => q.locked).map(q => q.i));
    const reach = open => { const { dist } = flood(F, s, q => !locked.has(q.i) || open.has(q.i)); return F.spots.map((p, i) => ({ ...p, i, d:this.spotDist(dist, p) })).filter(p => p.d >= 0); };
    const used = new Set(), at = []; const exitRoom = d.exit;
    const pick = (pool, w = () => 1) => { const c = pool.filter(p => !used.has(p.i) && p.room !== exitRoom && !at.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 1.2)); if (!c.length) return null; const ws = c.map(p => Math.max(.001, w(p))); let r = rng()*ws.reduce((a, b) => a + b, 0); let k = 0; while (k < c.length - 1 && (r -= ws[k]) > 0) k++; used.add(c[k].i); at.push(c[k]); return c[k]; };
    const far = p => .25 + Math.min(1, p.d/60), spread = list => p => far(p)*(list.some(q => q.room === p.room) ? .02 : 1)*Math.min(1, .15 + Math.min(...list.map(q => Math.hypot(q.x - p.x, q.z - p.z)), 12)/12);
    const add = (type, p, x = {}) => { if (!p) throw new Error(`${d.id}: sem lugar para ${type}`); this.items.push({ id:this.nextId++, type, x:p.x, y:p.y, z:p.z, room:p.room, rot:rng()*6.28, ...x }); return p; };
    const it = d.items, key = (it.key || [])[0]?.[0], closed = reach(new Set()), keyed = key ? reach(new Set(F.doors.filter(q => q.lock?.key === key).map(q => q.i))) : closed;
    if (key) add('key', pick(closed, p => p.d < 14 ? .05 : 1), { key });
    for (const t of PARTS){ const list = this.items.filter(i => STACK.includes(i.type)); for (let n = 0; n < (it[t] || 0); n++){ const p = add(t, pick(keyed.filter(p => !(t !== 'fuse' && t !== 'slide' && p.room === d.device?.room)), d.prefer ? p => spread(list)(p)*(d.prefer.includes(p.room) ? 14 : 1) : spread(list)), t === 'pedaco' ? { v:n } : {}); list.push(p); } }
    // páginas da história
    if (this.story) for (const n of NOTES[d.id]){ const rooms = n.r; let p = null; for (const rm of rng.shuffle(rooms).concat(rooms)){ p = pick(keyed.filter(q => q.room === rm)); if (p) break; } if (!p) p = pick(keyed); add('note', p, { note:n.id }); }
    // o código do armário: um número em cada sala
    if (d.device?.kind === 'keypad') { this.code = [0, 1, 2, 3].map(() => rng.int(0, 9)); for (const p of F.props) if (p.model === 'board' && p.data?.board >= 0) p.data = { board:`${p.data.board}_${this.code[p.data.board]}` }; }
    const near = p => 1.2 - Math.min(1, p.d/70); for (const t of ['battery', 'bulb']) for (let n = 0; n < (it[t] || 0); n++) add(t, pick(keyed, n % 2 ? far : near));
  }
  spotDist(dist, p){ let b = -1; const { nw, nh, free } = this.F.nav, ci = Math.floor(p.x*2), cj = Math.floor(p.z*2); for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++){ if (i < 0 || j < 0 || i >= nw || j >= nh || !free[j*nw + i]) continue; const x = (i + .5)/2, z = (j + .5)/2; if (Math.hypot(x - p.x, z - p.z) > 1.15 || this.F.roomOf(x, z) !== this.F.roomOf(p.x, p.z)) continue; const d = dist[j*nw + i]; if (d >= 0 && (b < 0 || d < b)) b = d; } return b; }
  locked(k){ return this.F.doors.some(d => d.locked && (d.b === k || d.a === k) && d.kind !== 'front'); }

  /* ---------- acontecimentos ---------- */
  emit(e, d = {}){ const ev = { e, ...d }; this.apply(ev); this.ev.push(ev); return ev; }
  drain(){ const l = this.ev; this.ev = []; return l; }
  apply(v){
    const F = this.F, p = v.p != null ? this.players.get(v.p) : null;
    switch (v.e){
      case 'porta':{ const d = F.doors[v.i]; d.open = v.open; d.swing = v.swing || 1; d.slam = v.slam; break; }
      case 'destranca': F.doors[v.i].locked = false; if (v.key) this.inv.key = this.inv.key.filter(k => k !== v.key); break;
      case 'pega':{ const i = this.items.findIndex(q => q.id === v.id); if (i < 0) break; const it = this.items.splice(i, 1)[0]; if (it.type === 'key') this.inv.key.push(it.key); else if (STACK.includes(it.type)) this.inv[it.type]++; if (it.note) this.kept.add(it.note); v.item = it; break; }
      case 'cai': for (const it of v.items){ if (STACK.includes(it.type) && this.inv[it.type] > 0) this.inv[it.type]--; this.items.push({ ...it }); this.nextId = Math.max(this.nextId, it.id + 1); } break;
      case 'poe': this.placed[v.type] += v.n; this.inv[v.type] -= v.n; break;
      case 'ganha': for (const g of v.items){ if (g.type === 'key') this.inv.key.push(g.id); else this.inv[g.type]++; } break;
      case 'liga': this.flags[v.flag] = v.v ?? true; if (v.flag === 'finale') for (const q of this.players.values()) q.shots = 0; // o estúdio começa com três chapas novas
        for (const d of F.doors) if (d.lock?.flag === v.flag){ d.locked = false; if (d.kind === 'grille' || d.kind === 'double'){ d.open = true; d.swing = 1; } } break;
      case 'radio': this.radios[v.i].on = v.on; break;
      case 'esconde': if (p){ p.hidden = v.i; } break;
      case 'sai': if (p) p.hidden = -1; break;
      case 'preso': if (p){ p.down = true; p.downAt = [v.x, v.z]; p.hidden = -1; } break;
      case 'solto': if (p){ p.down = false; p.shots = Math.max(0, this.lv.shots - 1); } break;
      case 'exposto': if (p) p.shots = v.n; break;
      case 'volta': if (p){ p.hidden = -1; p.safe = this.t + 6; p.x = v.x; p.z = v.z; } break;
      case 'vira': if (p){ p.role = 'joao'; p.down = false; p.hidden = -1; p.safe = 0; } break;
      case 'espera': if (p) p.exit = v.v; break;
      case 'foi': if (p) p.gone = true; break;
      case 'fim': this.over = v; break;
    }
  }
  // o estado inteiro do andar numa mensagem: acerta quem perdeu algum aviso
  foto(){ const r = v => Math.round(v*1000)/1000; return { i:this.items.map(i => ({ ...i, x:r(i.x), y:r(i.y), z:r(i.z), rot:r(i.rot) })), n:this.nextId, v:this.inv, c:this.placed, f:this.flags, k:[...this.kept], d:this.F.doors.map(d => (d.open ? 1 : 0) | (d.locked ? 2 : 0) | (d.swing < 0 ? 4 : 0)), r:this.radios.map(q => q.on ? 1 : 0), p:[...this.players.values()].map(p => [p.id, p.hidden, p.down ? 1 : 0, p.role, p.shots, p.exit ? 1 : 0, ...(p.downAt || [])]), o:this.over }; }
  revela(f){ this.items = f.i; this.nextId = f.n; this.inv = f.v; this.placed = f.c; this.flags = f.f; this.kept = new Set(f.k); f.d.forEach((v, i) => { const d = this.F.doors[i]; if (d) Object.assign(d, { open:!!(v & 1), locked:!!(v & 2), swing:v & 4 ? -1 : 1 }); }); f.r.forEach((v, i) => { if (this.radios[i]) this.radios[i].on = !!v; }); for (const [id, hidden, down, role, shots, exit, x, z] of f.p){ const p = this.players.get(id); if (p) Object.assign(p, { hidden, down:!!down, role, shots, exit:!!exit, ...(x != null ? { downAt:[x, z] } : {}) }); } }
  addPlayer(id, o = {}){ const s = this.def.start, n = this.players.size, p = { id, name:o.name || '', color:o.color || '#e2b04a', x:s[0] + (n % 3 - 1)*.7*(n ? 1 : 0), y:0, z:s[1] + Math.floor(n/3)*-.7, yaw:FACE[s[2]], pitch:0, speed:0, crouch:false, light:true, red:false, hidden:-1, shots:0, down:false, role:o.role || 'aluno', safe:4, noise:0, exit:false, seenHide:-9 }; this.players.set(id, p); return p; }
  get alive(){ return [...this.players.values()].filter(p => !p.down && p.role === 'aluno' && !p.gone); }

  /* ---------- o que dá para usar ---------- */
  targets(){
    const T = [], F = this.F, d = this.def;
    for (const q of F.doors) if (q.leaf) T.push({ id:'d' + q.i, kind:'door', x:q.x, y:1.05, z:q.z, r:q.w > 1.5 ? 2.3 : 1.9, door:q });
    for (const it of this.items) T.push({ id:'i' + it.id, kind:'item', x:it.x, y:it.y + .04, z:it.z, r:1.95, item:it });
    F.lockers.forEach((l, i) => T.push({ id:'l' + i, kind:'locker', x:l.x + Math.sin(l.rot)*.3, y:1.15, z:l.z + Math.cos(l.rot)*.3, r:1.6, locker:l, i }));
    if (F.device && !(this.flags[F.device.id])) T.push({ id:'dev', kind:'device', x:F.device.x + Math.sin(F.device.rot)*.2, y:F.device.y, z:F.device.z + Math.cos(F.device.rot)*.2, r:2, dev:F.device });
    if (d.exit && F.stair[d.exit] && (!d.exitFlag || this.flags[d.exitFlag])){ const s = F.stair[d.exit]; T.push({ id:'saida', kind:'exit', x:s.x - s.dir[0]*.5, y:.9, z:s.z - s.dir[1]*.5, r:2.2 }); }
    for (const p of this.players.values()) if (p.down && !p.gone) T.push({ id:'p' + p.id, kind:'rescue', x:p.x, y:1, z:p.z, r:1.9, who:p });
    for (const R of this.radios) T.push({ id:'r' + R.i, kind:'radio', x:R.x + Math.sin(R.rot)*.15, y:R.y, z:R.z + Math.cos(R.rot)*.15, r:1.9, radio:R });
    if (this.flags.empty) for (const c of this.choices()) T.push(c);
    return T;
  }
  choices(){ const [x, z] = this.def.seal, F = this.F; const kept = [...this.kept].length; return [
    { id:'fuga', kind:'final', x:18.99, y:1.2, z:24.2, r:2.2, label:'Fugir com o negativo' }, { id:'pose', kind:'final', x, y:.6, z:z + 1.6, r:1.9, label:'Sentar no lugar dele' },
    { id:"queimar", kind:"final", x:10.5, y:1.2, z:30.8, r:2.4, label:'Pôr fogo nas chapas' }, { id:'velar', kind:'final', x:22.6, y:1.6, z:27.4, r:2.2, label:kept >= TRUE_NEED ? 'Puxar a corda da claraboia' : 'Uma corda que sobe até as tábuas. Para quê?', off:kept < TRUE_NEED }]; }
  // pid usa o alvo id. Valida aqui (só quem hospeda chama).
  act(pid, id, x = {}){
    const p = this.players.get(pid), T = this.targets().find(t => t.id === id); if (!p || !T || p.down || this.over) return false; if (p.role === 'joao') return T.kind === 'door' ? this.useDoor(p, T.door) : false;
    if (p.hidden >= 0 && T.kind !== 'locker') return false; if (Math.hypot(T.x - p.x, T.z - p.z) > T.r + 1.2) return false;
    switch (T.kind){
      case 'door': return this.useDoor(p, T.door);
      case 'item': this.emit('pega', { id:T.item.id, p:pid }); return true;
      case 'locker': if (p.hidden === T.i){ this.emit('sai', { p:pid, i:T.i }); return true; } if (p.hidden >= 0 || [...this.players.values()].some(q => q.hidden === T.i)) return false; { const J = this.joao, L = this.lambe; const saw = J.active && J.stun <= 0 && Math.hypot(J.x - p.x, J.z - p.z) < 11 && lineOfSight(this.F, J.x, J.z, p.x, p.z); if (saw) p.seenHide = this.t; } this.emit('esconde', { p:pid, i:T.i }); this.noise(p.x, p.z, 3.5); return true;
      case 'device': return this.useDevice(p, T.dev, x);
      case 'radio': { const R = T.radio; if (!R.on && R.rest > 0){ this.emit('radio', { i:R.i, on:false, volta:1, p:pid }); return true; } this.emit('radio', { i:R.i, on:!R.on, p:pid }); if (R.on){ R.left = 24; R.beat = .8; } else R.rest = 20; return true; }
      case 'exit': { const A = this.alive, v = !p.exit, n = A.filter(q => q === p ? v : q.exit).length; this.emit('espera', { p:pid, v, n, de:A.length }); if (n >= A.length) this.emit('fim', { r:'subiu' }); } return true;
      case 'rescue': this.emit('solto', { p:T.who.id, by:pid }); return true;
      case 'final': if (T.off) return false; this.emit('fim', { r:'final', final:T.id }); return true;
    } return false;
  }
  useDoor(p, d){
    if (d.kind === 'front'){ this.emit('trancada', { i:d.i, p:p.id, front:1 }); return true; }
    if (d.locked){ const k = d.lock?.key; if (k && this.inv.key.includes(k) && p.role !== 'joao'){ this.emit('destranca', { i:d.i, key:k, p:p.id }); this.noise(d.x, d.z, 5); return true; } this.emit('trancada', { i:d.i, p:p.id }); return true; }
    if (d.kind === 'grille') return false;
    const side = d.axis === 'z' ? p.z - d.line : p.x - d.line; let swing = d.axis === 'z' ? (side > 0 ? 1 : -1) : (side > 0 ? 1 : -1); this.emit('porta', { i:d.i, open:!d.open, swing, slam:p.speed > 3, p:p.id }); this.noise(d.x, d.z, p.speed > 3 ? 12 : 5); return true;
  }
  useDevice(p, D, x){
    if (D.kind === 'keypad'){ if (!x.code){ return false; } if (String(x.code) === this.code.join('')){ this.emit('ganha', { items:D.gives, p:p.id }); this.emit('liga', { flag:D.id, p:p.id }); } else { this.emit('errou', { p:p.id }); this.noise(D.x, D.z, 9); } return true; }
    let any = false; for (const [t, n] of Object.entries(D.need)) if (this.inv[t] > 0 && this.placed[t] < n){ const k = Math.min(this.inv[t], n - this.placed[t]); this.emit('poe', { type:t, n:k, p:p.id }); any = true; }
    if (Object.entries(D.need).every(([t, n]) => this.placed[t] >= n)){ this.emit('liga', { flag:D.id, p:p.id }); this.noise(D.x, D.z, 18); if (D.id === 'power' && this.def.joao) this.joao.timer = Math.min(this.joao.timer, 14); if (D.id === 'mural'){ this.paradoT = 0; for (const e of this.parados || []) if (!this.watched(e)){ e.awake = true; e.hold = 1.5; const s = this.hiddenSpot(7, 18, d => !d.locked && d.kind !== 'front'); if (s) [e.x, e.z] = s; e.path = null; } } if (D.id === 'projector') this.lambe.timer = Math.min(this.lambe.timer, 6); return true; }
    if (!any) this.emit('falta', { p:p.id }); return true;
  }
  // flash na mão: atordoa quem estiver na frente
  bulb(pid){ const p = this.players.get(pid); if (!p || p.down) return; this.emit('estouro', { p:pid, x:p.x, z:p.z, yaw:p.yaw }); const see = (e, r) => { const d = Math.hypot(e.x - p.x, e.z - p.z), a = Math.atan2(-(e.x - p.x), -(e.z - p.z)); return d < r && (d < 1.6 || Math.abs(angDiff(p.yaw, a)) < .75) && lineOfSight(this.F, p.x, p.z, e.x, e.z); };
    const J = this.joao, L = this.lambe; if (J.active && see(J, 9)){ J.stun = 5; J.state = 'tonto'; J.heat = 100; this.emit('cegou', { who:'joao' }); } if (L.active && see(L, 11) && !this.flags.finale){ L.stun = 3; L.state = 'tonto'; L.charge = 0; this.emit('cegou', { who:'lambe' }); }
    const M = this.retocado; if (M.active && see(M, 8)){ M.stun = 3.5; M.state = 'tonto'; M.ear = null; this.emit('cegou', { who:'retocado' }); }
    if (this.parados){ let n = 0; for (const e of this.parados) if (see(e, 10)){ e.stun = 9; e.path = null; n++; } if (n) this.emit('cegou', { who:'parados' }); }
    for (const q of this.players.values()) if (q.role === 'joao' && !q.down && see(q, 9)) this.emit('atordoa', { p:q.id, t:5 }); }
  noise(x, z, r){ const J = this.joao; if (J.active && ['ronda', 'procura'].includes(J.state) && J.stun <= 0 && Math.hypot(J.x - x, J.z - z) < r){ J.state = 'procura'; J.goal = [x, z]; J.path = null; J.search = 7; } const L = this.lambe; if (L.active && L.state === 'anda' && Math.hypot(L.x - x, L.z - z) < r) L.hear = [x, z];
    const M = this.retocado; if (M.active && M.stun <= 0 && Math.hypot(M.x - x, M.z - z) < r*(M.state === 'escuta' ? 1.5 : 1.15)) M.ear = [x, z]; }

  /* ---------- um passo do mundo (só no host) ---------- */
  update(dt){
    if (this.over) return; this.t += dt;
    for (const p of this.players.values()){ if (p.down || p.hidden >= 0 || p.role === 'joao') continue; p.noise -= dt; if (p.noise <= 0 && p.speed > .4){ p.noise = .45; this.noise(p.x, p.z, p.crouch ? .8 : p.speed > 3 ? 11 : 3.6); } if (p.exit && this.def.exit){ const s = this.F.stair[this.def.exit]; if (Math.hypot(s.x - p.x, s.z - p.z) > 4) p.exit = false; } }
    // rádio ligado: chama os dois de longe até a fita acabar
    for (const R of this.radios){ if (R.on){ if ((R.beat -= dt) <= 0){ R.beat = 2.5; this.noise(R.x, R.z, 30); } if ((R.left -= dt) <= 0){ R.rest = 35; this.emit('radio', { i:R.i, on:false }); } } else R.rest = Math.max(0, R.rest - dt); }
    if (this.mode === 'historia'){ this.stepJoao(dt); this.stepLambe(dt); this.stepRetocado(dt); if (this.parados) this.stepParados(dt); this.finale(dt); }
    else this.round(dt);
  }
  lit(p){ return p.light && !p.red; }
  inRed(p){ if (p.red && p.light) return true; const J = this.joao; if (J.active && J.stun <= 0 && Math.hypot(J.x - p.x, J.z - p.z) < RED_R && lineOfSight(this.F, J.x, J.z, p.x, p.z)) return true; if (this.def.id === 'subsolo') for (const l of this.F.lamps) if (l.kind === 'safe' && Math.hypot(l.x - p.x, l.z - p.z) < 2.9 && lineOfSight(this.F, l.x, l.z, p.x, p.z)) return true; return false; }
  nearest(e, ok = () => true){ let b = null, bd = 1e9; for (const p of this.alive){ if (!ok(p)) continue; const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < bd){ bd = d; b = p; } } return [b, bd]; }
  walk(e, dt, speed, pass, opens){ // segue o caminho; devolve true quando chega
    if (!e.path || e.pi >= e.path.length){ e.speed = 0; return true; }
    const [tx, tz] = e.path[e.pi]; let dx = tx - e.x, dz = tz - e.z; const d = Math.hypot(dx, dz); if (d < .14){ e.pi++; return e.pi >= e.path.length; }
    dx /= d; dz /= d; if (!opens) for (const q of this.F.doors) if (!q.open && q.leaf && Math.abs(q.axis === 'z' ? e.z - q.line : e.x - q.line) < .42 && Math.abs(q.axis === 'z' ? e.x - q.x : e.z - q.z) < q.w/2 + .2) speed *= .28; const mv = Math.min(d, speed*dt); for (const q of this.F.doors) if (!q.open && q.leaf && Math.hypot(q.x - e.x, q.z - e.z) < 1.1 + q.w/2 && Math.abs(q.axis === 'z' ? e.z - q.line : e.x - q.line) < .75 && ((q.axis === 'z' ? dz*(q.line - e.z) : dx*(q.line - e.x)) > 0)){ if (opens && !q.locked){ e.wait = (e.wait || 0) + dt; e.speed = 0; if (e.wait > .7){ e.wait = 0; this.emit('porta', { i:q.i, open:true, swing:(q.axis === 'z' ? e.z : e.x) > q.line ? 1 : -1 }); } e.yaw += angDiff(e.yaw, Math.atan2(dx, dz))*Math.min(1, dt*6); return false; } if (!opens && e.under !== q.i){ e.under = q.i; this.emit('fresta', { i:q.i, x:e.x, z:e.z }); } }
    e.x += dx*mv; e.z += dz*mv; e.speed = speed; e.yaw += angDiff(e.yaw, Math.atan2(dx, dz))*Math.min(1, dt*7); return false;
  }
  route(e, x, z, pass){ e.path = findPath(this.F, e.x, e.z, x, z, pass); e.pi = 1; return !!e.path; }
  // ponto longe dos olhos de todo mundo, a uma distância boa
  hiddenSpot(min, max, pass){ const [c] = [this.alive[0]]; if (!c) return null; const s = navNearest(this.F, c.x, c.z), { dist } = flood(this.F, s, pass), C = []; for (let i = 0; i < dist.length; i++) if (dist[i] >= min*4 && dist[i] <= max*4) C.push(i); for (let k = 0; k < 40 && C.length; k++){ const [x, z] = navPos(this.F, this.rng.pick(C)); if (this.alive.every(p => Math.hypot(p.x - x, p.z - z) > min*.6 && !lineOfSight(this.F, p.x, p.z, x, z)) && resolveOk(this.F, x, z)) return [x, z]; } return null; }

  /* ---------- João Vitão ---------- */
  sees(J, p, mult = 1){ if (p.hidden >= 0 || p.safe > this.t || p.down) return false; const d = Math.hypot(p.x - J.x, p.z - J.z), a = Math.atan2(p.x - J.x, p.z - J.z), front = Math.abs(angDiff(J.yaw, a)) < 1.25; let r = (this.lit(p) ? 13 : 7.5)*(p.crouch ? .62 : 1)*this.lv.sight*mult; if (!front) r *= .28; return d < r && lineOfSight(this.F, J.x, J.z, p.x, p.z, p.crouch ? .75 : 1.3); }
  stepJoao(dt){
    const J = this.joao, C = this.def.joao; if (!C) return; const pass = d => !d.locked; J.lunge = Math.max(0, J.lunge - dt*2);
    if (!J.active){ if (this.bell > 0 && !this.flags.finale && (this.bell -= dt) <= 0){ this.emit('sinal', {}); J.timer = 4; } J.timer -= dt; if (J.timer <= 0 && this.cheio()) J.timer = 4; if (J.timer <= 0 && this.alive.length && !this.flags.finale){ const s = this.hiddenSpot(11, 26, pass); if (s){ Object.assign(J, { active:true, x:s[0], z:s[1], state:'ronda', path:null, heat:0, seen:0, stun:0, life:this.rng.range(42, 66) }); this.emit('chega', { who:'joao' }); } else J.timer = 2; } return; }
    if (J.stun > 0){ J.stun -= dt; J.speed = 0; if (J.stun <= 0) this.leaveJoao(); return; }
    const [p, d] = this.nearest(J), seen = this.alive.filter(q => this.sees(J, q)).sort((a, b) => Math.hypot(a.x - J.x, a.z - J.z) - Math.hypot(b.x - J.x, b.z - J.z))[0]; const sp = C.speed*this.lv.speed;
    // termômetro da tensão: perto demais por tempo demais, ele vai embora
    J.heat += dt*(p && d < 7 ? 5.2 : p && d < 13 ? 2.6 : -.8)*(J.state === 'caça' ? 1.25 : 1); J.life -= dt;
    if (J.state !== 'caça' && (J.heat > 100 || J.life < 0)) return this.leaveJoao();
    if (J.state === 'caça' && J.heat > 125) return this.leaveJoao();
    if (seen){ J.seen += dt*(d < 4 ? 4 : 1.6); if (J.state !== 'caça' && J.seen > .55){ J.state = 'caça'; J.prey = seen.id; J.path = null; this.emit('viu', { who:'joao', p:seen.id }); } } else J.seen = Math.max(0, J.seen - dt*.5);
    if (J.state === 'caça'){
      let q = this.players.get(J.prey); if (seen && (!q || q.down || q.hidden >= 0)) q = seen, J.prey = seen.id;
      const vis = q && this.sees(J, q, 1.5); if (vis){ J.last = [q.x, q.z]; J.lost = 0; } else J.lost = (J.lost || 0) + dt;
      if (q && q.hidden >= 0 && this.t - q.seenHide < 1.2 && Math.hypot(q.x - J.x, q.z - J.z) < 1.7) return this.caught(q);
      if (J.lost > (q && q.hidden >= 0 && this.t - q.seenHide < 1.5 ? 6 : 2.4) || !J.last){ J.state = 'procura'; J.goal = J.last || [J.x, J.z]; J.search = 9; J.path = null; J.seen = 0; this.emit('perdeu', { who:'joao' }); return; }
      if (q && !q.down && q.hidden < 0 && Math.hypot(q.x - J.x, q.z - J.z) < 1.0 && q.safe <= this.t && lineOfSight(this.F, J.x, J.z, q.x, q.z)) return this.caught(q);
      J.repath -= dt; if (J.repath <= 0 || !J.path){ J.repath = .3; if (!this.route(J, ...J.last, pass)){ J.state = 'procura'; J.goal = [J.x, J.z]; J.search = 4; return; } }
      // começa devagar e vai pegando vento
      J.run = Math.min(1, (J.run || 0) + dt*.35); if (vis && Math.hypot(q.x - J.x, q.z - J.z) < 3) J.lunge = 1; this.walk(J, dt, sp*(1.03 + .22*J.run), pass, false);
    } else {
      J.run = 0; if (J.state === 'procura'){ J.search -= dt; if (J.search < 0){ J.state = 'ronda'; J.path = null; } }
      if (!J.path || J.pi >= J.path.length){ J.pause = (J.pause ?? 0) - dt; J.speed = 0; if (J.pause > 0){ J.yaw += Math.sin(this.t*1.4)*dt*1.1; return; } J.pause = J.state === 'procura' ? .5 : this.rng.range(.6, 2.2); let g = J.goal; J.goal = null; if (!g && p){ // ronda: puxado para perto do jogador, mas nunca direto nele
            const { dist } = flood(this.F, navNearest(this.F, p.x, p.z), pass), C2 = []; const lo = J.state === 'procura' ? 0 : 3, hi = J.state === 'procura' ? 9 : 15; for (let i = 0; i < dist.length; i++) if (dist[i] >= lo*4 && dist[i] <= hi*4) C2.push(i); if (C2.length) g = navPos(this.F, this.rng.pick(C2)); } if (g) this.route(J, ...g, pass); }
      this.walk(J, dt, sp*(J.state === 'procura' ? .95 : .68), pass, false);
      if (p && d < .95 && p.safe <= this.t && p.hidden < 0 && lineOfSight(this.F, J.x, J.z, p.x, p.z)) return this.caught(p);
    }
  }
  leaveJoao(){ const J = this.joao, C = this.def.joao; J.active = false; J.state = 'fora'; J.path = null; J.goal = null; J.timer = this.rng.range(...C.hide)*this.lv.away; this.emit('some', { who:'joao', x:J.x, z:J.z }); }
  caught(p){
    const J = this.joao, s = this.def.start; J.catches++; const drop = []; for (const t of PARTS) for (let n = this.inv[t]; n > 0; n--){ const a = drop.length*2.1, [x, z] = resolveCircle(this.F, p.x + Math.cos(a)*.45, p.z + Math.sin(a)*.45, .2); drop.push({ id:this.nextId + drop.length, type:t, x, y:groundAt(this.F, x, z) + .02, z, room:this.F.roomOf(x, z)?.k, rot:a }); }
    if (drop.length) this.emit('cai', { items:drop }); this.emit('pegou', { p:p.id, n:J.catches, x:J.x, z:J.z }); const at = this.flags.finale ? [18.5, 25.4] : s; this.emit('volta', { p:p.id, x:at[0], z:at[1], yaw:FACE[s[2]] }); J.active = false; J.state = 'fora'; J.path = null; J.goal = null; J.timer = this.rng.range(...this.def.joao.hide)*this.lv.away + 22; }

  /* ---------- o Lambe-Lambe ---------- */
  stepLambe(dt){
    const L = this.lambe, C = this.def.lambe; if ((!C && !this.flags.finale) || L.state === 'vazio') return; const pass = d => !d.locked;
    if (!L.active){ L.timer -= dt; if (L.timer <= 0 && !this.flags.finale && this.cheio()) L.timer = 4; if (L.timer <= 0 && this.alive.length){ const s = this.flags.finale ? [18.5, 26.2] : this.hiddenSpot(9, 22, pass); if (s){ Object.assign(L, { active:true, x:s[0], z:s[1], state:'anda', path:null, shots:0, cool:1.2, stun:0, life:this.rng.range(40, 60), charge:0 }); this.emit('chega', { who:'lambe' }); } else L.timer = 2; } return; }
    if (L.stun > 0){ L.stun -= dt; L.speed = 0; L.aim = false; if (L.stun <= 0) this.leaveLambe(); return; }
    const sp = (C?.speed || 1.9)*this.lv.speed, F = this.F; L.life -= dt; L.cool -= dt;
    const canSee = (p, r = 12.5) => !p.down && p.hidden < 0 && p.safe <= this.t && Math.hypot(p.x - L.x, p.z - L.z) < (this.lit(p) || this.flags.finale ? r : 7.5) && lineOfSight(F, L.x, L.z, p.x, p.z, p.crouch ? .7 : 1.25);
    if (L.state === 'mira'){
      const p = this.players.get(L.target); L.speed = 0; if (p) L.yaw += angDiff(L.yaw, Math.atan2(p.x - L.x, p.z - L.z))*Math.min(1, dt*(L.charge < .82 ? 5 : .6)); L.charge += dt/this.lv.charge;
      if (L.charge < .45 && (!p || p.down || p.hidden >= 0 || this.inRed(p))){ L.state = 'anda'; L.charge = 0; L.cool = 2.2; L.path = null; this.emit('desiste', {}); return; }
      if (L.charge >= 1){ L.state = 'recarrega'; L.cool = this.flags.finale ? 1.7 : 3.1; L.charge = 0; L.shots++; const hit = []; for (const q of this.alive) if (this.inFrame(L, q)) hit.push(q.id); this.emit('clarao', { x:L.x, z:L.z, yaw:L.yaw, hit, n:L.shots }); }
      return;
    }
    if (L.state === 'recarrega'){ L.speed = 0; if (L.cool <= 0){ L.state = 'anda'; L.path = null; L.cool = this.flags.finale ? .3 : 1; if (!this.flags.finale && (L.shots >= 3 || L.life < 0)) this.leaveLambe(); } return; }
    // andando: procura um lugar com boa vista de alguém
    const seen = this.alive.filter(p => canSee(p) && !this.inRed(p)).sort((a, b) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z))[0];
    if (seen && L.cool <= 0 && Math.hypot(seen.x - L.x, seen.z - L.z) < 10.5){ L.state = 'mira'; L.charge = 0; L.target = seen.id; L.path = null; this.emit('mira', { p:seen.id, x:L.x, z:L.z }); return; }
    if (L.life < 0 && !this.flags.finale && !seen) return this.leaveLambe();
    L.repath -= dt; if (!L.path || L.pi >= L.path.length || (seen && L.repath <= 0)){ L.repath = 1; let g = seen ? [seen.x, seen.z] : L.hear; L.hear = null; if (!g){ const [p] = this.nearest(L); if (p){ const { dist } = flood(F, navNearest(F, p.x, p.z), pass), O = []; for (let i = 0; i < dist.length; i++) if (dist[i] >= 12 && dist[i] <= 44) O.push(i); if (O.length) g = navPos(F, this.rng.pick(O)); } } if (g) this.route(L, ...g, pass); else L.speed = 0; }
    if (seen && Math.hypot(seen.x - L.x, seen.z - L.z) < 2.6){ L.speed = 0; L.yaw += angDiff(L.yaw, Math.atan2(seen.x - L.x, seen.z - L.z))*Math.min(1, dt*5); } else this.walk(L, dt, sp*(this.flags.finale ? 1.25 : 1), pass, true);
  }
  leaveLambe(){ const L = this.lambe; L.active = false; L.state = 'fora'; L.charge = 0; L.path = null; L.timer = this.def.lambe ? this.rng.range(...this.def.lambe.away)*this.lv.away : 1e9; this.emit('some', { who:'lambe', x:L.x, z:L.z }); }
  inFrame(L, p){ const d = Math.hypot(p.x - L.x, p.z - L.z), a = Math.atan2(p.x - L.x, p.z - L.z); return p.hidden < 0 && !p.down && p.safe <= this.t && d < 14 && Math.abs(angDiff(L.yaw, a)) < .72 && !this.inRed(p) && lineOfSight(this.F, L.x, L.z, p.x, p.z, p.crouch ? .7 : 1.25); }
  // no máximo dois perseguidores ao mesmo tempo
  cheio(){ return (this.joao.active ? 1 : 0) + (this.lambe.active ? 1 : 0) + (this.retocado.active ? 1 : 0) >= 2; }

  /* ---------- o Retocado: não enxerga, ouve ---------- */
  stepRetocado(dt){
    const M = this.retocado, C = this.def.retocado; if (!C || this.flags.finale) return; const pass = d => !d.locked;
    if (!M.active){ M.timer -= dt; if (M.timer <= 0 && this.alive.length){ if (this.cheio() || this.joao.active && this.joao.state === 'caça' || this.lambe.active && this.lambe.state === 'mira'){ M.timer = 4; return; } const s = this.hiddenSpot(10, 24, pass); if (s){ Object.assign(M, { active:true, x:s[0], z:s[1], state:'anda', path:null, ear:null, stun:0, hold:0, steps:0, life:this.rng.range(48, 70) }); this.emit('chega', { who:'retocado' }); } else M.timer = 2; } return; }
    if (M.stun > 0){ M.stun -= dt; M.speed = 0; if (M.stun <= 0) this.leaveRetocado(); return; }
    M.life -= dt; const sp = this.lv.speed;
    // encostou: só pega quem ele ouviu, ou quem está bem no caminho
    const [p, d] = this.nearest(M, q => q.hidden < 0 && q.safe <= this.t); if (p && d < (M.state === 'caça' ? 1.0 : .62) && lineOfSight(this.F, M.x, M.z, p.x, p.z)){ this.emit('agarrou', { p:p.id, x:M.x, z:M.z }); this.expose(p.id, 'retocado'); p.safe = this.t + 6; this.leaveRetocado(18); return; }
    if (M.ear){ const [x, z] = M.ear; M.ear = null; if (M.state !== 'caça') this.emit('ouviu', { x:M.x, z:M.z }); M.state = 'caça'; M.path = null; M.goal = [x, z]; }
    if (M.state === 'escuta'){ M.speed = 0; M.yaw += Math.sin(this.t*.9)*dt*.7; if ((M.hold -= dt) <= 0){ if (M.life < 0) return this.leaveRetocado(); M.state = 'anda'; M.path = null; } return; }
    if (!M.path || M.pi >= M.path.length){
      if (M.state === 'caça' && !M.goal || M.state === 'anda' && M.steps >= 2){ M.state = 'escuta'; M.steps = 0; M.hold = this.rng.range(2.4, 4); M.path = null; return; } // chegou e não ouviu mais nada: para e escuta
      let g = M.goal; M.goal = null; if (!g){ M.steps = (M.steps || 0) + 1; const [q] = this.nearest(M); if (q){ const { dist } = flood(this.F, navNearest(this.F, q.x, q.z), pass), O = []; for (let i = 0; i < dist.length; i++) if (dist[i] >= 14 && dist[i] <= 52) O.push(i); if (O.length) g = navPos(this.F, this.rng.pick(O)); } }
      if (!g || !this.route(M, ...g, pass)){ M.speed = 0; M.state = 'escuta'; M.hold = 1.5; return; } }
    this.walk(M, dt, (M.state === 'caça' ? C.run : C.speed)*sp, pass, true);
  }
  leaveRetocado(mais = 0){ const M = this.retocado; M.active = false; M.state = 'fora'; M.path = null; M.goal = M.ear = null; M.timer = this.rng.range(...this.def.retocado.away)*this.lv.away + mais; this.emit('some', { who:'retocado', x:M.x, z:M.z }); }
  // cada jogador julga o próprio movimento (sem atraso de rede) e avisa: parado = exposto
  expose(pid, by){ const p = this.players.get(pid); if (!p || p.down || this.over) return; const n = p.shots + 1; this.emit('exposto', { p:pid, n, by }); p.safe = this.t + 1.2; if (n >= this.lv.shots){ this.emit('preso', { p:pid, x:p.x, z:p.z }); if (!this.alive.length) this.emit('fim', { r:'revelado' }); } }

  /* ---------- os Parados ---------- */
  get pedacos(){ return this.inv.pedaco + this.placed.pedaco; }
  // alguém está vendo este ponto? No escuro do fim, só a lanterna segura
  watched(e){ const dark = this.flags.mural; for (const p of this.alive){ if (p.hidden >= 0) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d > 32) continue; const a = Math.abs(angDiff(p.yaw, Math.atan2(-dx, -dz))); if (a > (dark && d > 3.2 ? this.lit(p) ? .62 : -1 : 1.05)) continue; if (d < .5) return true; const nx = -dz/d*.24, nz = dx/d*.24; for (const k of [0, 1, -1]) if (lineOfSight(this.F, p.x, p.z, e.x + nx*k, e.z + nz*k, 1.5)) return true; } return false; }
  stepParados(dt){
    const Q = this.def.parados, L = this.parados, pass = d => !d.locked && d.kind !== 'front', A = this.alive; if (!A.length) return; this.paradoT -= dt;
    // quanto mais pedaços juntos, mais gente anda
    const want = this.flags.mural ? L.length : Q.awake[Math.min(3, this.pedacos)];
    if (this.paradoT <= 0 && L.filter(e => e.awake).length < want){ this.paradoT = 2.5; const c = L.filter(e => !e.awake && !this.watched(e)).map(e => [this.nearest(e)[1], e]).filter(q => q[0] > 6).sort((a, b) => a[0] - b[0])[0]; if (c){ c[1].awake = true; c[1].hold = 1; } }
    for (const e of L){
      e.seen = this.watched(e); if (e.stun > 0){ e.stun -= dt; e.speed = 0; continue; } if (!e.awake) continue;
      if (e.seen){ if (e.speed > 0 || e.moved){ e.pose = this.rng.int(3, 7); e.moved = false; const [p, d] = this.nearest(e); if (p && d < 9) e.yaw = Math.atan2(p.x - e.x, p.z - e.z); if (d < 5) this.emit('parou', { i:e.i, x:e.x, z:e.z }); } e.speed = 0; e.hold = .35/this.lv.speed; continue; }
      if (e.hold > 0){ e.hold -= dt; e.speed = 0; continue; }
      const [p, d] = this.nearest(e, q => q.hidden < 0 && q.safe <= this.t);
      if (p && d < .95 && lineOfSight(this.F, e.x, e.z, p.x, p.z)) return this.touched(e, p);
      e.repath -= dt; if (e.repath <= 0 || !e.path){ e.repath = p ? .45 : 4; const g = p ? [p.x, p.z] : this.hiddenSpot(6, 20, pass); if (!g || !this.route(e, ...g, pass)){ e.speed = 0; continue; } }
      if (L.some(o => o !== e && o.awake && Math.hypot(o.x - e.x, o.z - e.z) < .6 && p && Math.hypot(o.x - p.x, o.z - p.z) < d)){ e.speed = 0; continue; } // fila: um não atravessa o outro
      this.walk(e, dt, Q.speed*this.lv.speed*(p && d > 16 ? 1.4 : 1), pass, true); if (e.speed > 0) e.moved = true;
    }
  }
  touched(e, p){ const pass = d => !d.locked && d.kind !== 'front'; this.emit('tocou', { p:p.id, i:e.i, x:e.x, z:e.z }); this.expose(p.id); p.safe = this.t + 5; for (const q of this.parados) if (q.awake){ const s = this.hiddenSpot(10, 30, pass); if (s) [q.x, q.z] = s; q.path = null; q.speed = 0; q.hold = 3; q.moved = false; } }

  /* ---------- estúdio: três chapas, depois a escolha ---------- */
  finale(dt){
    const f = this.flags; if (!f.revealed || this.def.id !== 'subsolo') return; const A = this.alive;
    if (!f.finale){ if (A.length && A.every(p => this.F.roomOf(p.x, p.z)?.k === 'X' && p.z > 25.2)){ this.emit('liga', { flag:'finale' }); const d = this.F.doors.find(d => d.lock?.flag === 'revealed'); this.emit('porta', { i:d.i, open:false, slam:true, swing:1 }); d.locked = true; this.joao.active = false; this.joao.state = 'fora'; this.joao.timer = 1e9; this.retocado.active = false; this.retocado.state = 'fora'; this.lambe.active = false; this.lambe.timer = 3.5; this.lambe.total = 0; } return; }
    if (f.empty) return; const L = this.lambe; if (L.active && L.shots >= 3 && L.state !== 'mira'){ L.state = 'vazio'; L.active = true; L.speed = 0; this.emit('liga', { flag:'empty' }); }
  }
  /* ---------- rodadas do online ---------- */
  round(dt){
    if (this.roundT == null) this.roundT = this.o.time || 300; this.roundT -= dt; const S = this.alive, H = [...this.players.values()].filter(p => p.role === 'joao' && !p.gone);
    if (this.t > 12) for (const h of H){ if (h.stunned > this.t) continue; for (const p of S) if (p.hidden < 0 && p.safe <= this.t && Math.hypot(p.x - h.x, p.z - h.z) < 1.15 && lineOfSight(this.F, h.x, h.z, p.x, p.z)){ if (this.mode === 'infeccao') this.emit('vira', { p:p.id, by:h.id }); else { p.shots++; this.emit('exposto', { p:p.id, n:p.shots, by:h.id }); if (p.shots >= 2) this.emit('preso', { p:p.id, x:p.x, z:p.z }); else { const s = this.hiddenFrom(h); this.emit('volta', { p:p.id, x:s[0], z:s[1] }); } } } }
    if (this.t > 3 && !this.over){ if (!this.alive.length) this.emit('fim', { r:'joao' }); else if (this.mode === 'infeccao' && this.alive.length === 1 && [...this.players.values()].filter(p => !p.gone).length > 2) this.emit('fim', { r:'ultimo', p:this.alive[0].id }); else if (this.roundT <= 0) this.emit('fim', { r:this.mode === 'infeccao' ? 'tempo' : 'joao' }); else if (!H.length && this.players.size > 1) this.emit('fim', { r:'semjoao' }); }
  }
  hiddenFrom(h){ const { dist } = flood(this.F, navNearest(this.F, h.x, h.z), d => !d.locked), C = []; let m = 0; for (const d of dist) m = Math.max(m, d); for (let i = 0; i < dist.length; i++) if (dist[i] > m*.6) C.push(i); return navPos(this.F, this.rng.pick(C)); }
}
export const FACE = { N:0, S:Math.PI, W:Math.PI/2, E:-Math.PI/2 };
const resolveOk = (F, x, z) => { const [a, b] = resolveCircle(F, x, z, .3); return Math.hypot(a - x, b - z) < .25; };

/* ---------- corpo do jogador: igual no jogo e nos testes ---------- */
export function movePlayer(F, p, inp, dt, o = {}){
  // inp: { f, s, run, crouch } ; f = frente, s = lado (-1..1)
  const l = Math.hypot(inp.f, inp.s), m = Math.min(1, l), run = inp.run && inp.f > .1 && !inp.crouch && p.stam > 0 && !p.winded; p.crouch = !!inp.crouch;
  const top = o.speed ? o.speed*(inp.run ? 1 : .6) : run ? SPEED.run : inp.crouch ? SPEED.crouch : SPEED.walk; if (!o.speed){ if (run && l > .1) p.stam = Math.max(0, p.stam - dt/7.5); else p.stam = Math.min(1, p.stam + dt/(l > .1 ? 11 : 6.5)); if (p.stam <= 0) p.winded = true; if (p.winded && p.stam > .28) p.winded = false; }
  const sn = Math.sin(p.yaw), c = Math.cos(p.yaw); let wx = 0, wz = 0; if (l > .02){ const f = inp.f/l, s = inp.s/l; wx = (-sn*f + c*s)*top*m; wz = (-c*f - sn*s)*top*m; }
  const k = 1 - Math.exp(-(l > .02 ? 11 : 14)*dt); p.vx = (p.vx || 0) + (wx - (p.vx || 0))*k; p.vz = (p.vz || 0) + (wz - (p.vz || 0))*k; const ox = p.x, oz = p.z; let nx = p.x + p.vx*dt, nz = p.z + p.vz*dt; [nx, nz] = resolveCircle(F, nx, nz, .26, o.ghost); const y = groundAt(F, nx, nz); if (y - (p.y || 0) > .42 && !F.plats.some(q => q.ramp && nx >= q.x0 - .3 && nx <= q.x1 + .3 && nz >= q.z0 && nz <= q.z1)){ nx = ox; nz = oz; } else p.y = (p.y || 0) + (y - (p.y || 0))*(1 - Math.exp(-12*dt));
  p.x = clamp(nx, .3, F.W - .3); p.z = clamp(nz, .3, F.H - .3); const real = Math.hypot(p.x - ox, p.z - oz)/Math.max(dt, 1e-4); p.speed = (p.speed || 0) + (real - (p.speed || 0))*(1 - Math.exp(-14*dt)); p.running = run && p.speed > 2.6; return p;
}
