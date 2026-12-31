/* Transforma a planta (floors.js) num andar de verdade: paredes com espessura, portas, janelas,
   móveis, colisão e o mapa de caminhos. Sem Three.js: roda igual no navegador, nos testes e no
   programa que pré-calcula a luz (tools/bake). Eixos: x = leste, z = sul, y = altura. */
import { DIMS } from './modeldims.js';
import { PDIMS } from './propdims.js';
import { furnish } from './furnish.js';
import { makeRng, hashStr } from './util.js';

export const WALL = 0.16, T2 = WALL/2, DOOR_H = 2.12, NAV = 0.5, NAV_R = 0.19;
const DIRS = { N:[0, -1], S:[0, 1], W:[-1, 0], E:[1, 0] };
export const FACING = { N:0, S:Math.PI, W:Math.PI/2, E:-Math.PI/2 };   // giro para ficar de costas para a parede

export function buildFloor(def){
  const { W, H } = def, rng = makeRng(hashStr(def.base || def.id));
  const keys = Object.keys(def.rooms), grid = new Int8Array(W*H).fill(-1);
  const rooms = keys.map((k, i) => {
    const d = def.rooms[k];
    for (const [x, y, w, h] of d.r) for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++){
      if (a < 0 || b < 0 || a >= W || b >= H) throw new Error(`${def.id}/${k} fora da planta`);
      const o = grid[b*W + a];
      if (o >= 0 && o !== i) throw new Error(`${def.id}: ${k} em cima de ${keys[o]} em ${a},${b}`);
      grid[b*W + a] = i;
    }
    const xs = d.r.flatMap(r => [r[0], r[0] + r[2]]), ys = d.r.flatMap(r => [r[1], r[1] + r[3]]);
    return { k, i, ...d, h:d.h || 3.2, wall:d.wall || 'paint', box:{ x0:Math.min(...xs), z0:Math.min(...ys), x1:Math.max(...xs), z1:Math.max(...ys) } };
  });
  const roomAt = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? -1 : grid[y*W + x];
  const F = { id:def.id, def, W, H, grid, rooms, roomOf:(x, z) => { const i = roomAt(Math.floor(x), Math.floor(z)); return i < 0 ? null : rooms[i]; },
    byKey:Object.fromEntries(rooms.map(r => [r.k, r])), doors:[], windows:[], quads:[], trims:[], props:[], lamps:[], colliders:[], lockers:[], spots:[], plats:[], pipes:[], decals:[], holes:[] };

  /* ---------- portas ---------- */
  def.doors.forEach(([x, y, dir, w, kind, lock], i) => {
    const E = dir === 'E';
    for (let k = 0; k < w; k++){
      const cx = E ? x : x + k, cy = E ? y + k : y, a = roomAt(cx, cy), b = E ? roomAt(cx + 1, cy) : roomAt(cx, cy + 1);
      if (a === b || a < 0 || (b < 0 && kind !== 'front')) throw new Error(`${def.id}: porta ${i} (${x},${y},${dir}) não separa duas salas`);
    }
    const a = roomAt(x, y), b = E ? roomAt(x + 1, y) : roomAt(x, y + 1);
    const line = E ? x + 1 : y + 1, u0 = E ? y : x, u1 = u0 + w;
    F.doors.push({ i, kind, lock:lock || null, axis:E ? 'x' : 'z', line, u0, u1, w, a:rooms[a].k, b:b < 0 ? null : rooms[b].k,
      x:E ? line : (u0 + u1)/2, z:E ? (u0 + u1)/2 : line, h:kind === 'open' ? 2.6 : kind === 'grille' ? 2.4 : DOOR_H,
      open:kind === 'open', locked:!!lock || kind === 'front', leaf:kind !== 'open' });
  });

  /* ---------- faces das paredes, com buracos de portas e janelas ---------- */
  const face = (axis, line, side, u0, u1, y0, y1, r, extra) => {
    // axis 'z': parede ao longo de x, no plano z = line; side = sentido da normal (+1/-1)
    if (u1 - u0 < 1e-4 || y1 - y0 < 1e-4) return;
    const q = axis === 'z'
      ? { o:side > 0 ? [u0, y0, line] : [u1, y0, line], u:[side > 0 ? 1 : -1, 0, 0], n:[0, 0, side] }
      : { o:side > 0 ? [line, y0, u1] : [line, y0, u0], u:[0, 0, side > 0 ? -1 : 1], n:[side, 0, 0] };
    F.quads.push(Object.assign(q, { v:[0, 1, 0], w:u1 - u0, h:y1 - y0, kind:'wall', room:r.k }, extra));
  };
  const jamb = (o, u, v, w, h, n, r) => F.quads.push({ o, u, v, w, h, n, kind:'jamb', room:r.k });
  const solidRun = (axis, line, u0, u1, h) => {
    const c = axis === 'z' ? { x0:u0, x1:u1, z0:line - T2, z1:line + T2 } : { x0:line - T2, x1:line + T2, z0:u0, z1:u1 };
    F.colliders.push({ ...c, y0:0, y1:h, wall:true });
  };
  for (const r of rooms) for (const dn of ['N', 'S', 'W', 'E']){
    const [dx, dy] = DIRS[dn], horiz = dy !== 0;
    const nu = horiz ? W : H, nl = horiz ? H : W;
    for (let l = 0; l < nl; l++) for (let u = 0; u < nu; u++){
      const own = (uu, ll) => (horiz ? roomAt(uu, ll) : roomAt(ll, uu)) === r.i;
      const edge = uu => own(uu, l) && !own(uu, l + (horiz ? dy : dx));
      if (!edge(u) || edge(u - 1)) continue;
      let e = u; while (edge(e + 1)) e++;
      const dl = horiz ? dy : dx, line = l + (dl > 0 ? 1 : 0), side = -dl;
      const a = u + (own(u - 1, l) ? -T2 : T2), b = e + 1 + (own(e + 1, l) ? T2 : -T2), plane = line + side*T2;
      const holes = [];
      for (const d of F.doors) if (d.axis === (horiz ? 'z' : 'x') && d.line === line && d.u0 >= u && d.u1 <= e + 1 && (d.a === r.k || d.b === r.k))
        holes.push({ u0:d.u0 + .05, u1:d.u1 - .05, y0:0, y1:d.h, door:d });
      // janelas: só em trechos que dão para fora, e nunca atrás da lousa
      const lado = horiz ? (dl > 0 ? 'S' : 'N') : dl > 0 ? 'E' : 'W', lousa = def.mirror ? { W:'E', E:'W' }[r.front] || r.front : r.front;
      // nem atrás do lance de escada que sobe, encostado no meio da parede do fundo
      const pe = r.type === 'stairUp' && F.doors.find(d => d.a === r.k || d.b === r.k), fundo = pe && pe.axis === (horiz ? 'z' : 'x') && Math.abs(pe.line - line) > 1, meio = u + (e + 1 - u)/2, atras = c => fundo && Math.abs(c - meio) < 2.3;
      if (r.win && lado !== lousa) for (let s = u; s <= e; ){
        const out = uu => (horiz ? roomAt(uu, l + dl) : roomAt(l + dl, uu)) < 0;
        if (s > e || !out(s)){ s++; continue; }
        let t = s; while (t < e && out(t + 1)) t++;
        const len = t + 1 - s, n = Math.floor((len - .4)/2.4), top = r.h >= 4 ? 3.5 : 2.55, sill = r.type === 'bathroom' ? 1.75 : r.h >= 4 ? 1.15 : 1;
        for (let k = 0; k < n; k++){
          const c = s + len*(k + .5)/n; if (atras(c)) continue; const hw = r.type === 'bathroom' ? .55 : .85, h = { u0:c - hw, u1:c + hw, y0:sill, y1:top, win:true };
          holes.push(h);
          F.windows.push({ axis:horiz ? 'z' : 'x', line, side, u0:h.u0, u1:h.u1, y0:sill, y1:top, room:r.k });
        }
        s = t + 1;
      }
      holes.sort((p, q) => p.u0 - q.u0);
      let c = a; const ax = horiz ? 'z' : 'x', low = [];
      for (const h of holes){
        face(ax, plane, side, c, h.u0, 0, r.h, r); low.push([c, h.u0]);
        face(ax, plane, side, h.u0, h.u1, h.y1, r.h, r);
        if (h.y0 > 0){ face(ax, plane, side, h.u0, h.u1, 0, h.y0, r); low[low.length - 1][1] = h.u1; low.push([h.u1, h.u1]); }
        c = h.u1;
      }
      face(ax, plane, side, c, b, 0, r.h, r); low.push([c, b]);
      // rodapé: junta os trechos contínuos
      let cur = null; const runs = [];
      for (const [p, q] of low){ if (q - p < .02) continue; if (cur && Math.abs(cur[1] - p) < 1e-6) cur[1] = q; else runs.push(cur = [p, q]); }
      if (r.wall !== 'tile' && r.wall !== 'brick' && r.wall !== 'concrete' && r.wall !== 'branco' && !r.sky) for (const [p, q] of runs) F.trims.push({ axis:ax, plane, side, u0:p, u1:q, room:r.k });
      // espessura dos vãos (metade de cada lado; janela: inteira)
      for (const h of holes){
        const dep = h.win ? WALL : T2, p1 = plane, p0 = plane - side*dep, mid = Math.min(p0, p1);
        const P = (uu, y, ll) => ax === 'z' ? [uu, y, ll] : [ll, y, uu], N = (nu, ny) => ax === 'z' ? [nu, ny, 0] : [0, ny, nu];
        const L = ax === 'z' ? [0, 0, 1] : [1, 0, 0], U = ax === 'z' ? [1, 0, 0] : [0, 0, 1];
        jamb(P(h.u0, h.y0, mid), L, [0, 1, 0], dep, h.y1 - h.y0, N(1, 0), r);
        jamb(P(h.u1, h.y0, mid), L, [0, 1, 0], dep, h.y1 - h.y0, N(-1, 0), r);
        jamb(P(h.u0, h.y1, mid), U, L, h.u1 - h.u0, dep, [0, -1, 0], r);
        if (h.win) jamb(P(h.u0, h.y0, mid), U, L, h.u1 - h.u0, dep, [0, 1, 0], r);
      }
      // colisão: uma vez por parede (o lado norte/oeste, ou a sala que dá para fora)
      const other = uu => horiz ? roomAt(uu, l + dl) : roomAt(l + dl, uu);
      let s = u;
      while (s <= e){
        const o = other(s); let t = s; while (t < e && other(t + 1) === o) t++;
        if (o < 0 || r.i < o){
          const hh = Math.max(r.h, o < 0 ? 0 : rooms[o].h); let p = s - T2; const q = t + 1 + T2;
          const ds = F.doors.filter(d => d.axis === ax && d.line === line && d.u0 >= s && d.u1 <= t + 1).sort((m, n) => m.u0 - n.u0);
          for (const d of ds){ solidRun(ax, line, p, d.u0 + .05, hh); p = d.u1 - .05; }
          solidRun(ax, line, p, q, hh);
        }
        s = t + 1;
      }
      u = e;
    }
  }

  /* ---------- pisos e tetos: poucos retângulos grandes por sala ---------- */
  for (const r of rooms){
    const left = new Set(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[y*W + x] === r.i) left.add(y*W + x);
    while (left.size){
      const j = Math.min(...left), x = j % W, y = (j/W) | 0; let w = 1, h = 1;
      while (x + w < W && left.has(j + w)) w++;
      grow: while (y + h < H){ for (let k = 0; k < w; k++) if (!left.has((y + h)*W + x + k)) break grow; h++; }
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) left.delete((y + b)*W + x + a);
      F.quads.push({ o:[x, 0, y + h], u:[1, 0, 0], v:[0, 0, -1], w, h, n:[0, 1, 0], kind:'floor', room:r.k });
      if (!r.sky) F.quads.push({ o:[x, r.h, y], u:[1, 0, 0], v:[0, 0, 1], w, h, n:[0, -1, 0], kind:'ceil', room:r.k });
    }
  }

  /* ---------- luminárias ---------- */
  const lamp = (r, x, z, [kind, g, flick]) => {
    const drop = kind === 'tube' ? .06 : kind === 'bulb' ? (r.h > 3.5 ? 1.3 : .7) : kind === 'safe' ? .45 : kind === 'luz' ? .9 : 0;
    F.lamps.push({ x, z, y:kind === 'candle' ? 1.18 : r.h - drop, h:r.h, kind, group:g, flick:!!flick, room:r.k, along:r.box.x1 - r.box.x0 >= r.box.z1 - r.box.z0 ? 'x' : 'z' });
  };
  for (const r of rooms){
    const b = r.box, n = (r.lamps || []).length, lx = b.x1 - b.x0, lz = b.z1 - b.z0;
    (r.lamps || []).forEach((L, k) => { const f = (k + .5)/n; lamp(r, lx >= lz ? b.x0 + lx*f : (b.x0 + b.x1)/2, lx >= lz ? (b.z0 + b.z1)/2 : b.z0 + lz*f, L); });
    (r.lampAt || []).forEach(([x, z, ...L]) => { lamp(r, x, z, L); F.lamps.at(-1).along = r.type === 'corridor' && Math.abs(x - Math.round(x)) > .4 && z % 1 === 0 ? 'z' : 'x'; });
  }

  /* ---------- móveis ---------- */
  const keep = [];     // zonas livres: na frente das portas, e (só para móveis altos) das janelas
  for (const d of F.doors){ const m = d.kind === 'open' ? .5 : 1.15; keep.push(d.axis === 'z' ? { x0:d.u0, x1:d.u1, z0:d.line - m, z1:d.line + m } : { x0:d.line - m, x1:d.line + m, z0:d.u0, z1:d.u1 }); }
  for (const w of F.windows) keep.push(w.axis === 'z' ? { x0:w.u0, x1:w.u1, z0:w.line - .7, z1:w.line + .7, tall:w.y0 } : { x0:w.line - .7, x1:w.line + .7, z0:w.u0, z1:w.u1, tall:w.y0 });
  keep.push({ x0:def.start[0] - .8, x1:def.start[0] + .8, z0:def.start[1] - .8, z1:def.start[1] + .8 });
  const hit = (a, b, m = 0) => a.x0 < b.x1 - m && a.x1 > b.x0 + m && a.z0 < b.z1 - m && a.z1 > b.z0 + m;
  const boundsOf = (model, size) => {
    if (size) return [-size[0]/2, 0, -size[2]/2, size[0]/2, size[1], size[2]/2];
    const d = DIMS[model] || PDIMS[model]; if (!d) throw new Error('modelo sem medidas: ' + model); return d;
  };
  // põe um móvel; devolve null se não couber (em cima de outro, na frente de porta ou janela…)
  function put(model, x, z, rot = 0, o = {}){
    const b = boundsOf(model, o.size), s = o.scale || 1, y = o.y || 0, c = Math.cos(rot), n = Math.sin(rot);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const px of [b[0], b[3]]) for (const pz of [b[2], b[5]]){ const X = x + (px*c + pz*n)*s, Z = z + (-px*n + pz*c)*s; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); }
    const box = { x0, x1, z0, z1, y0:y + b[1]*s, y1:y + b[4]*s };
    const solid = o.solid !== false && y < 1.2 && !o.on;
    if (solid && !o.force){
      for (const k of keep) if ((k.tall == null || box.y1 > k.tall + .06) && hit(box, k, .02)) return null;
      for (const k of F.colliders) if (hit(box, k, k.wall ? .015 : .01)) return null;
      const r = F.roomOf((x0 + x1)/2, (z0 + z1)/2); if (!r) return null;
    }
    const p = { model, x, y, z, rot, scale:s, size:o.size || null, tiltX:o.tiltX || 0, tiltZ:o.tiltZ || 0, tint:o.tint || null, data:o.data || null, room:o.room, box, solid, on:!!o.on };
    F.props.push(p);
    if (solid) F.colliders.push({ x0, x1, z0, z1, y0:box.y0, y1:box.y1, prop:p });
    if (o.spot) F.spots.push({ x:x + (o.spot.dx || 0), y:y + (o.spot.y ?? b[4]*s), z:z + (o.spot.dz || 0), room:o.room, prop:p });
    return p;
  }
  furnish(F, put, rng, keep);
  // nada de item dentro de enfeite: o ponto anda para um canto livre do móvel; se não houver, sai o enfeite
  const inside = (s, x, z, q) => q.on && q.room === s.room && x > q.box.x0 - .11 && x < q.box.x1 + .11 && z > q.box.z0 - .11 && z < q.box.z1 + .11 && s.y + .1 > q.box.y0 && s.y < q.box.y1 - .01;
  for (const s of F.spots){
    if (!s.prop || !F.props.some(q => inside(s, s.x, s.z, q))) continue; const b = s.prop.box, c = [];
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++){ const x = b.x0 + .14 + (b.x1 - b.x0 - .28)*i/8, z = b.z0 + .12 + (b.z1 - b.z0 - .24)*j/4; if (!F.props.some(q => inside(s, x, z, q))) c.push([Math.hypot(x - s.x, z - s.z), x, z]); }
    c.sort((p, q) => p[0] - q[0]); if (c.length && c[0][0] < .9){ s.x = c[0][1]; s.z = c[0][2]; } else F.props = F.props.filter(q => !inside(s, s.x, s.z, q));
  }

  // buraco no piso para a escada que desce, e para o palco, que tem piso próprio mais alto
  const altos = F.plats.filter(p => !p.ramp && p.room);
  for (const h of [...F.holes, ...altos]) for (let i = F.quads.length - 1; i >= 0; i--){
    const q = F.quads[i]; if (q.kind !== 'floor') continue;
    const x0 = q.o[0], x1 = x0 + q.w, z1 = q.o[2], z0 = z1 - q.h; if (h.x0 >= x1 || h.x1 <= x0 || h.z0 >= z1 || h.z1 <= z0) continue;
    const part = (a, b, c, d) => { if (b - a > .01 && d - c > .01) F.quads.push({ ...q, o:[a, 0, d], w:b - a, h:d - c }); };
    F.quads.splice(i, 1);
    part(x0, x1, z0, h.z0); part(x0, x1, h.z1, z1); part(x0, h.x0, Math.max(z0, h.z0), Math.min(z1, h.z1)); part(h.x1, x1, Math.max(z0, h.z0), Math.min(z1, h.z1));
  }
  for (const p of altos) F.quads.push({ o:[p.x0, p.y, p.z1], u:[1, 0, 0], v:[0, 0, -1], w:p.x1 - p.x0, h:p.z1 - p.z0, n:[0, 1, 0], kind:'floor', room:p.room });

  F.colliderIndex = indexBoxes(F.colliders, W, H);
  buildNav(F); F.spots = F.spots.filter(p => seen(F, p));
  return F;
}
// dá para ver o ponto de algum lugar onde se fica de pé?
function seen(F, p){
  for (let a = 0; a < 6.28; a += .26) for (const r of [.7, .95, 1.2]){
    const x = p.x + Math.cos(a)*r, z = p.z + Math.sin(a)*r, c = navNearest(F, x, z); if (c < 0) continue; const [nx, nz] = navPos(F, c); if (Math.hypot(nx - x, nz - z) > .3) continue;
    let ok = true; for (let i = 1; i < 14 && ok; i++){ const t = i/14, X = nx + (p.x - nx)*t, Z = nz + (p.z - nz)*t, Y = 1.62 + (p.y + .05 - 1.62)*t; for (const q of F.props) if (q !== p.prop && (q.solid || q.on) && X > q.box.x0 && X < q.box.x1 && Z > q.box.z0 && Z < q.box.z1 && Y > q.box.y0 && Y < q.box.y1){ ok = false; break; } }
    if (ok) return true;
  }
  return false;
}

/* ---------- índice espacial das caixas de colisão (células de 1 m) ---------- */
function indexBoxes(list, W, H){
  const cells = Array.from({ length:W*H }, () => []);
  list.forEach((c, i) => { c.i = i;
    for (let z = Math.max(0, Math.floor(c.z0 - .35)); z <= Math.min(H - 1, Math.floor(c.z1 + .35)); z++)
      for (let x = Math.max(0, Math.floor(c.x0 - .35)); x <= Math.min(W - 1, Math.floor(c.x1 + .35)); x++) cells[z*W + x].push(c); });
  return cells;
}
const near = (F, x, z) => F.colliderIndex[Math.floor(z)*F.W + Math.floor(x)] || [];

export function doorBox(d){ return d.axis === 'z' ? { x0:d.u0, x1:d.u1, z0:d.line - .05, z1:d.line + .05 } : { x0:d.line - .05, x1:d.line + .05, z0:d.u0, z1:d.u1 }; }

// empurra um círculo para fora de tudo que é sólido; ghost atravessa portas
export function resolveCircle(F, x, z, r, ghost = false){
  for (let it = 0; it < 4; it++){
    let moved = false;
    const push = c => {
      const nx = Math.max(c.x0, Math.min(x, c.x1)), nz = Math.max(c.z0, Math.min(z, c.z1));
      let dx = x - nx, dz = z - nz; const d2 = dx*dx + dz*dz;
      if (d2 >= r*r) return;
      if (d2 > 1e-9){ const d = Math.sqrt(d2), k = (r - d)/d; x += dx*k; z += dz*k; }
      else { const l = x - c.x0 + r, q = c.x1 - x + r, t = z - c.z0 + r, b = c.z1 - z + r, m = Math.min(l, q, t, b); if (m === l) x -= l; else if (m === q) x += q; else if (m === t) z -= t; else z += b; }
      moved = true;
    };
    for (const c of near(F, x, z)) if (c.y0 < 1.5 && c.y1 > .25) push(c);
    if (!ghost) for (const d of F.doors) if (!d.open && Math.abs(d.x - x) < 5 && Math.abs(d.z - z) < 5) push(doorBox(d));
    if (!moved) break;
  }
  return [x, z];
}
export const groundAt = (F, x, z) => { let y = 0; for (const p of F.plats) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) y = Math.max(y, p.ramp ? p.y*Math.max(0, Math.min(1, p.ramp === 'x' ? (x - p.x0)/(p.x1 - p.x0) : p.ramp === '-x' ? (p.x1 - x)/(p.x1 - p.x0) : p.ramp === '-z' ? (p.z1 - z)/(p.z1 - p.z0) : (z - p.z0)/(p.z1 - p.z0))) : p.y); return y; };

// há linha de visão entre dois pontos? (paredes, portas fechadas e móveis altos bloqueiam)
export function lineOfSight(F, ax, az, bx, bz, eye = 1.4){
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz); if (len < .01) return true;
  const blocked = c => {
    let t0 = 0, t1 = 1;
    for (const [a, d, lo, hi] of [[ax, dx, c.x0, c.x1], [az, dz, c.z0, c.z1]]){
      if (Math.abs(d) < 1e-9){ if (a < lo || a > hi) return false; continue; }
      let p = (lo - a)/d, q = (hi - a)/d; if (p > q) [p, q] = [q, p];
      t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) return false;
    }
    return true;
  };
  for (const d of F.doors) if (!d.open && d.kind !== 'grille' && blocked(doorBox(d))) return false;
  const seen = new Set(), n = Math.ceil(len/.5);
  for (let i = 0; i <= n; i++) for (const c of near(F, ax + dx*i/n, az + dz*i/n)){
    if (seen.has(c.i)) continue; seen.add(c.i);
    if (c.y1 > eye && c.y0 < eye && blocked(c)) return false;
  }
  return true;
}

/* ---------- caminhos: grade de 0,5 m ---------- */
function buildNav(F){
  const nw = F.W/NAV, nh = F.H/NAV, free = new Uint8Array(nw*nh), door = new Map();
  for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++){
    const x = (i + .5)*NAV, z = (j + .5)*NAV; if (!F.roomOf(x, z)) continue;
    let ok = true;
    for (const c of near(F, x, z)){ if (c.y0 > 1.5 || c.y1 < .25) continue; const dx = x - Math.max(c.x0, Math.min(x, c.x1)), dz = z - Math.max(c.z0, Math.min(z, c.z1)); if (dx*dx + dz*dz < NAV_R*NAV_R){ ok = false; break; } }
    // junto da parede o centro fica a 17 cm: não conta como livre, a não ser no vão de uma porta
    free[j*nw + i] = ok ? 1 : 0;
  }
  for (const d of F.doors) for (let u = d.u0/NAV; u < d.u1/NAV; u++){
    const l = d.line/NAV, a = d.axis === 'z' ? (l - 1)*nw + u : u*nw + l - 1, b = d.axis === 'z' ? l*nw + u : u*nw + l;
    door.set(a*1e5 + b, d); door.set(b*1e5 + a, d);
  }
  F.nav = { nw, nh, free, door };
}
export const navCell = (F, x, z) => Math.min(F.nav.nh - 1, Math.max(0, Math.floor(z/NAV)))*F.nav.nw + Math.min(F.nav.nw - 1, Math.max(0, Math.floor(x/NAV)));
export const navPos = (F, c) => [(c % F.nav.nw + .5)*NAV, (Math.floor(c/F.nav.nw) + .5)*NAV];
export function navNearest(F, x, z, max = 4){
  const { nw, nh, free } = F.nav, ci = Math.floor(x/NAV), cj = Math.floor(z/NAV); let best = -1, bd = 1e9;
  for (let j = cj - max; j <= cj + max; j++) for (let i = ci - max; i <= ci + max; i++){
    if (i < 0 || j < 0 || i >= nw || j >= nh || !free[j*nw + i]) continue;
    const px = (i + .5)*NAV, pz = (j + .5)*NAV, d = Math.hypot(px - x, pz - z) + (F.roomOf(px, pz) === F.roomOf(x, z) ? 0 : 1.5);
    if (d < bd){ bd = d; best = j*nw + i; }
  }
  return best;
}
// largura-primeiro a partir de um ponto; pass(porta) diz quais portas dá para cruzar
export function flood(F, start, pass){
  const { nw, nh, free, door } = F.nav, dist = new Float32Array(nw*nh).fill(-1), prev = new Int32Array(nw*nh).fill(-1);
  if (start < 0) return { dist, prev };
  // Dijkstra com baldes: retas custam 2, diagonais 3
  const buckets = [[start]]; dist[start] = 0;
  for (let b = 0; b < buckets.length; b++){
    const L = buckets[b]; if (!L) continue;
    for (const c of L){
      if (dist[c] !== b) continue;
      const i = c % nw, j = (c/nw) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++){
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= nw || nj >= nh) continue;
        const n = nj*nw + ni; if (!free[n]) continue;
        if (di && dj){ if (!free[j*nw + ni] || !free[nj*nw + i]) continue; if (door.has(c*1e5 + j*nw + ni) || door.has(c*1e5 + nj*nw + i) || door.has((j*nw + ni)*1e5 + n) || door.has((nj*nw + i)*1e5 + n)) continue; }
        else { const d = door.get(c*1e5 + n); if (d && !d.open && !pass(d)) continue; }
        const nd = b + (di && dj ? 3 : 2);
        if (dist[n] >= 0 && dist[n] <= nd) continue;
        dist[n] = nd; prev[n] = c; (buckets[nd] || (buckets[nd] = [])).push(n);
      }
    }
  }
  return { dist, prev };
}
export function findPath(F, ax, az, bx, bz, pass){
  const s = navNearest(F, ax, az), t = navNearest(F, bx, bz); if (s < 0 || t < 0) return null;
  const { dist, prev } = flood(F, t, pass); if (dist[s] < 0) return null;     // de trás para frente: prev já aponta para o alvo
  const path = []; for (let c = s; c >= 0; c = prev[c]) path.push(navPos(F, c));
  // estica a corda: pula pontos enquanto dá para ir em linha reta
  const out = [path[0]]; let i = 0;
  while (i < path.length - 1){
    let j = Math.min(path.length - 1, i + 24);
    while (j > i + 1 && !walkable(F, path[i], path[j])) j--;
    out.push(path[j]); i = j;
  }
  out.length_m = dist[s]*NAV/2;
  return out;
}
function walkable(F, a, b){
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])/.2); let pc = navCell(F, ...a);
  for (let k = 1; k <= n; k++){
    const x = a[0] + (b[0] - a[0])*k/n, z = a[1] + (b[1] - a[1])*k/n, c = navCell(F, x, z);
    if (!F.nav.free[c]) return false;
    if (c !== pc && F.nav.door.has(pc*1e5 + c)) return false;      // porta: passa ponto a ponto
    pc = c;
  }
  return true;
}
