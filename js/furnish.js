/* Mobília: um modelo por tipo de sala. put() recusa o que não cabe, então aqui dá para ser generoso.
   Medidas em metros; frente dos modelos = +z. */
import { DIMS } from './modeldims.js';
import { PDIMS, CABINE } from './propdims.js';
import { FACING, T2 } from './plan.js';

const PI = Math.PI;
// altura das tábuas, medida nos modelos (tools/conferir.mjs acusa se algo voar ou afundar)
const BOARDS = { worn_metal_rack:[.43, .92, 1.41], steel_frame_shelves_03:[.657, 1.087], wooden_bookshelf_worn:[.108, .392, .672, .96, 1.277, 1.663], Shelf_01:[.14, .379, .661, .942, 1.224, 1.505, 1.787] };
export function furnish(F, put, rng, keep){
  const R = rng.range, bounds = m => DIMS[m] || PDIMS[m];
  // na foto tudo é o térreo ao contrário: os ajudantes trocam oeste por leste, e nada está caído, sujo ou ligado
  const MI = !!F.def.mirror, S1 = MI ? -1 : 1, lado = s => MI ? { W:'E', E:'W' }[s] || s : s, mx = x => MI ? F.W - x : x;
  if (F.def.day){ const p0 = put, fora = new Set(['trashbag', 'can_rusted', 'boombox', 'WetFloorSign_01', 'plastic_jerrycan']); put = (m, x, z, rot, o = {}) => fora.has(m) || Math.abs(o.tiltZ || 0) > 1 || Math.abs(o.tiltX || 0) > 1 ? null : p0(m, x, z, rot, o); }
  // encostado numa parede: at = distância (m) desde o começo dela (oeste→leste, norte→sul)
  function wall(r, side, at, model, o = {}){
    if (MI){ side = lado(side); if (side === 'N' || side === 'S') at = r.box.x1 - r.box.x0 - at; }
    const b = o.size ? [-o.size[0]/2, 0, -o.size[2]/2, o.size[0]/2, o.size[1], o.size[2]/2] : bounds(model), s = o.scale || 1;
    const back = -b[2]*s + T2 + (o.gap ?? (b[2] >= -.001 ? .002 : .035)), q = r.box;
    const x = side === 'W' ? q.x0 + back : side === 'E' ? q.x1 - back : q.x0 + at, z = side === 'N' ? q.z0 + back : side === 'S' ? q.z1 - back : q.z0 + at;
    return put(model, x, z, FACING[side] + S1*(o.turn || 0), { room:r.k, ...o });
  }
  const hang = (r, side, at, model, y = 0, o = {}) => wall(r, side, at, model, { solid:false, y, ...o });
  const free = (r, x, z, model, rot = 0, o = {}) => put(model, MI ? r.box.x1 - x : r.box.x0 + x, r.box.z0 + z, S1*rot, { room:r.k, ...o });
  const on = (p, model, dx = 0, dz = 0, o = {}) => { if (!p) return null; dx *= S1; const c = Math.cos(p.rot), s = Math.sin(p.rot), top = o.top ?? p.box.y1; return put(model, p.x + dx*c + dz*s, p.z - dx*s + dz*c, p.rot + S1*(o.rot || 0), { room:p.room, y:top, on:true, ...o }); };
  const spot = (p, dx = 0, dz = 0, y) => { if (!p) return; dx *= S1; const c = Math.cos(p.rot), s = Math.sin(p.rot); F.spots.push({ x:p.x + dx*c + dz*s, z:p.z - dx*s + dz*c, y:y ?? p.box.y1, room:p.room, prop:p }); };
  const wallLen = (r, side) => side === 'N' || side === 'S' ? r.box.x1 - r.box.x0 : r.box.z1 - r.box.z0;
  const decal = (r, side, at, y, w, h, kind, data, o = {}) => { if (F.def.day && kind !== 'poster') return; if (MI){ side = lado(side); if (side === 'N' || side === 'S') at = r.box.x1 - r.box.x0 - at; } const q = r.box, g = T2 + .004 + (o.lift || 0);
    F.decals.push({ x:side === 'W' ? q.x0 + g : side === 'E' ? q.x1 - g : q.x0 + at, z:side === 'N' ? q.z0 + g : side === 'S' ? q.z1 - g : q.z0 + at, y, rot:FACING[side], w, h, kind, data, room:r.k, side, at }); };
  const floorDecal = (r, x, z, w, h, kind, rot = R(0, 6.28), data) => { if (F.def.day) return; F.decals.push({ x:r.box.x0 + x, z:r.box.z0 + z, y:.004 + F.decals.length*.00004 + (F.plats.find(p => !p.ramp && r.box.x0 + x > p.x0 && r.box.x0 + x < p.x1 && r.box.z0 + z > p.z0 && r.box.z0 + z < p.z1)?.y || 0), rot, w, h, kind, data, room:r.k, floor:true }); };
  const lockers = (r, side, from, n) => { for (let k = 0; k < n; k++){ const p = wall(r, side, from + k*.92, 'locker', { tint:k % 3 }); if (p) F.lockers.push({ x:p.x, z:p.z, rot:p.rot, prop:p, room:r.k }); } };
  const shelf = (r, side, at, model = 'worn_metal_rack') => { const p = wall(r, side, at, model); if (!p) return null;
    const lv = BOARDS[model];
    for (const y of lv) if (rng() < .75){ const m = rng.pick(['cardboard_box_01', 'can_rusted', 'plastic_jerrycan', 'bleach_bottle', 'cardboard_box_01', 'medical_box']); if (y > 1.2 && m === 'cardboard_box_01') continue; on(p, m, R(-.25, .25), 0, { top:p.y + y, rot:R(-.3, .3) }); }
    spot(p, .1, .12, lv[1]); return p; };
  const desk = (r, x, z, rot, o = {}) => { const p = free(r, x, z, 'metal_office_desk', rot, o); if (!p) return null;
    spot(p, .55, .05); if (rng() < .5) on(p, 'desk_lamp_arm_01', -.78, -.15, { rot:R(-.6, .6) }); if (rng() < .7) on(p, 'office_notepads', 0, .05, { scale:.55, rot:R(-.3, .3) }); if (rng() < .3) on(p, 'potted_plant_04', .85, -.25); return p; };
  const papers = (r, n) => { const w = r.box.x1 - r.box.x0, d = r.box.z1 - r.box.z0; for (let k = 0; k < n; k++) floorDecal(r, R(.5, w - .5), R(.5, d - .5), .3, .42, 'paper'); };
  const stains = (r, n) => { const w = r.box.x1 - r.box.x0, d = r.box.z1 - r.box.z0; for (let k = 0; k < n; k++){ const s = R(.8, 2.4); floorDecal(r, R(1, w - 1), R(1, d - 1), s, s, 'puddle'); } };
  // escorrido: nunca atravessado num vão de porta ou janela
  const leaks = r => { for (const s of 'NSEW') if (rng() < .7){ const L = wallLen(r, s), at = R(1, L - 1), w = R(1.2, 2.4); for (const k of [1, .75, .55]){ const u = livre(r, s, at, w*k); if (u != null){ decal(r, s, u, r.h - 1.1, w*k, 2.2, 'leak'); break; } } } };
  const photos = (r, side, from, to, y = 1.75, step = 1.25) => { for (let u = from; u <= to; u += step) if (rng() < .82) hang(r, side, u, 'photo', y + R(-.02, .02), { tiltZ:rng() < .2 ? R(-.16, .16) : R(-.015, .015), data:{ n:rng.int(0, 7) } }); };

  // lugar livre na parede para um mural de largura w, o mais perto possível de `at` (sem tapar porta nem janela, nem armário)
  const livre = (r, side, at, w, cheio = []) => { const L = wallLen(r, side), s = MI ? lado(side) : side, hz = s === 'N' || s === 'S', q = r.box, line = s === 'N' ? q.z0 : s === 'S' ? q.z1 : s === 'W' ? q.x0 : q.x1, o0 = hz ? q.x0 : q.z0, vao = [...F.doors, ...F.windows].filter(o => o.axis === (hz ? 'z' : 'x') && o.line === line).map(o => MI && hz ? [L - (o.u1 - o0), L - (o.u0 - o0)] : [o.u0 - o0, o.u1 - o0]).concat(cheio), ok = u => u - w/2 > .1 && u + w/2 < L - .1 && !vao.some(([a, b]) => u + w/2 > a - .12 && u - w/2 < b + .12); for (let d = 0; d < L; d += .1) for (const u of [at - d, at + d]) if (ok(u)) return u; return null; };

  // frente de uma cabine de banheiro, de z0 a z1, com a porta aberta em `a` (para dentro). Só batente e porta barram a passagem
  function cabine(r, x, z0, z1, a){
    const l = z1 - z0, p = free(r, x, (z0 + z1)/2, 'cabine', PI/2, { solid:false, data:{ l:+l.toFixed(3), a } }); if (!p) return;
    const c = Math.cos(p.rot), n = Math.sin(p.rot), cx = (u0, u1, v0, v1) => { const X = [u0, u1].flatMap(u => [v0, v1].map(v => p.x + u*c + v*n)), Z = [u0, u1].flatMap(u => [v0, v1].map(v => p.z - u*n + v*c)); F.colliders.push({ x0:Math.min(...X), x1:Math.max(...X), z0:Math.min(...Z), z1:Math.max(...Z), y0:.12, y1:2, prop:p }); };
    const h = l/2, w = CABINE; cx(-h, -w/2, -.02, .02); cx(w/2, h, -.02, .02); if (a < .5) cx(-w/2, w/2, -.08, .02); else cx(-w/2 - .02, -w/2 + Math.cos(a)*w, -Math.sin(a)*w, 0);
  }
  const T = {
    classroom(r){
      const f = r.front, horiz = f === 'W' || f === 'E', q = r.box, D = horiz ? q.x1 - q.x0 : q.z1 - q.z0, L = wallLen(r, f), s = f === 'W' || f === 'N' ? 1 : -1;
      const at = (d, l) => horiz ? [s > 0 ? d : D - d, l] : [l, s > 0 ? d : D - d], rot = FACING[f] + PI;    // rot: olhando para a lousa
      hang(r, f, L/2, 'board', 0, { data:{ board:r.board ?? -1 } }); hang(r, f, L/2, 'wall_clock', 2.55);
      const back = { N:'S', S:'N', E:'W', W:'E' }[f];
      const [tx, tz] = at(1.75, L/2 + 1.35), t = free(r, tx, tz, 'metal_office_desk', rot + PI); spot(t, .5, 0); if (rng() < .6) on(t, 'bookrow', -.6, 0, { data:{ n:rng.int(0, 5), w:.16 } });
      const [cx, cz] = at(1.0, L/2 + 1.35); free(r, cx, cz, 'SchoolChair_01', rot + PI + R(-.5, .5));
      const rows = Math.floor((D - 4.3)/1.45) + 1, cols = Math.floor((L - 1.5)/1.3);
      let k = 0;
      for (let a = 0; a < rows; a++) for (let b = 0; b < cols; b++){
        const [x, z] = at(3.35 + a*1.45, (L - (cols - 1)*1.3)/2 + b*1.3); if (rng() < .1) continue;
        const d = free(r, x + R(-.08, .08), z + R(-.08, .08), 'SchoolDesk_01', rot + PI + R(-.13, .13)); if (!d) continue;
        if (k++ % 3 === 0) spot(d);
        const u = rng(), [hx, hz] = at(3.35 + a*1.45 + .6, (L - (cols - 1)*1.3)/2 + b*1.3);
        if (u < .72) free(r, hx + R(-.05, .05), hz + R(-.1, .1), 'SchoolChair_01', rot + R(-.35, .35));
        else if (u < .84) free(r, hx, hz, 'SchoolChair_01', R(0, 6.28), { tiltZ:PI/2, y:.28, solid:false });
      }
      wall(r, back, 1.1, 'painted_wooden_cabinet', { spot:{} }); lockers(r, back, L - 1.7, 2);
      const data = { n:rng.int(0, 2) }, mural = livre(r, back, L/2, 1.6, [[.4, 1.8], [L - 2.2, L - .3]]); if (mural != null) hang(r, back, mural, 'cork', 0, { data });
      papers(r, 6); leaks(r);
    },
    corridor(r){
      // preenchido em corredores() porque depende do desenho de cada andar
      papers(r, 0);
    },
    hall(r){
      for (const x of [1.4, 10.6]) wall(r, 'W', 1.6 + (x > 5 ? 1.7 : 0), 'painted_wooden_bench');
      wall(r, 'E', 2.6, 'painted_wooden_bench', { spot:{ y:.655 } }); wall(r, 'E', 5.6, 'vintage_grandfather_clock_01');
      const t = free(r, 9.6, 2.9, 'WoodenTable_01', PI/2, { spot:{} }); on(t, 'potted_plant_04', .6, 0);
      hang(r, 'S', 2.1, 'cork', 0, { data:{ n:3 } }); photos(r, 'S', 8.6, 11, 1.8, 1.2);
      free(r, 2, 5.8, 'pedestal', 0); { const p = F.props.at(-1); if (p.model === 'pedestal') on(p, 'marble_bust_01', 0, 0, { rot:.4 }); }
      free(r, 8.9, 5.9, 'WetFloorSign_01', .5); papers(r, 5); decal(r, 'E', 1.2, 1.9, 1, .7, 'poster', 0); decal(r, 'W', 5.7, 1.85, .7, 1, 'poster', 1);
    },
    courtyard(r){
      free(r, 7, 4, 'pedestal', 0, { size:[1.3, .55, 1.3] }); { const p = F.props.at(-1); put('statue', p.x, p.z, 0, { room:r.k, y:.55, on:true, scale:1.25 }); }
      free(r, 3, 2.6, 'deadtree', .7); free(r, 11.2, 5.6, 'deadtree', 2.4);
      free(r, 3.4, 6.4, 'painted_wooden_bench', .1, { spot:{ y:.655 } }); free(r, 10.7, 1.5, 'painted_wooden_bench', PI - .1, { spot:{ y:.655 } });
      free(r, 1.1, 5.4, 'trashbag', 1); free(r, 12.6, 6.7, 'metal_stool_01', 0, { tiltZ:PI/2, y:.18, solid:false }); free(r, 6, 6.6, 'football', 1);
      stains(r, 7); for (let k = 0; k < 9; k++) floorDecal(r, R(.6, 13.4), R(.6, 7.4), .9, .9, 'leaves');
    },
    // o que a câmera não viu: nem canto, nem sombra. Um pedestal, e o que alguém deixou nele
    branco(r){ const w = r.box.x1 - r.box.x0, d = r.box.z1 - r.box.z0; free(r, w*.5, d*.62, 'pedestal', 0, { size:[.5, .95, .5], data:{ branco:1 }, spot:{ y:.95 } }); },
    // o dia da foto: a turma na arquibancada, a máquina armada e o recorte de quem falta
    photocourt(r){
      const cx = (r.box.x0 + r.box.x1)/2, z0 = r.box.z0, p = put('arquibancada', cx, z0 + 1.2, 0, { room:r.k, force:true }); F.colliders.push({ x0:cx - 3.3, x1:cx + 3.3, z0:z0 + 1.5, z1:z0 + 2.15, y0:0, y1:1.6 });
      F.stair = F.stair || {}; F.stair.J = { x:cx, z:z0 + 2.7, dir:[0, -1] }; F.turma = [];
      const vago = new Set(['0,4', '0,5', '0,1', '1,2', '1,8', '2,4', '2,7', '2,9']); // oito lugares sem ninguém: são os que andam
      for (const [f, n, y, z] of [[0, 10, 0, 1.85], [1, 11, .42, 1.2], [2, 10, .84, .5]]) for (let k = 0; k < n; k++) F.turma.push({ x:cx + (k - (n - 1)/2)*.62 + R(-.03, .03), y, z:z0 + z + R(-.03, .03), f, k, tipo:f === 1 && k === 5 ? 'voce' : f === 2 && k === 2 ? 'joao' : vago.has(f + ',' + k) ? 'vago' : 'aluno', v:rng.int(0, 999) });
      put('tenis', cx - 2.5*.62, z0 + .47, .2, { room:r.k, y:.84, solid:false, on:true });
      put('maquina', cx, z0 + 6.6, PI, { room:r.k }); put('metal_stool_01', cx + 1.3, z0 + 6.9, .4, { room:r.k, spot:{} });
      put('painted_wooden_bench', r.box.x0 + 1, z0 + 4, PI/2, { room:r.k, spot:{ y:.655 } }); put('painted_wooden_bench', r.box.x1 - 1, z0 + 4, -PI/2, { room:r.k, spot:{ y:.655 } });
      // tudo que estava no ar às 10h15 continua no ar
      F.soltos = [{ tipo:'football', x:cx - 4.6, y:2.35, z:z0 + 5.2, r:[.4, 1, .2] }]; for (let k = 0; k < 46; k++) F.soltos.push({ tipo:'folha', x:R(r.box.x0 + .5, r.box.x1 - .5), y:R(.15, 4.4), z:R(z0 + 2.6, r.box.z1 - .3), r:[R(0, 6.28), R(0, 6.28), R(0, 6.28)] });
    },
    bathroom(r){
      const big = r.box.x1 - r.box.x0 >= 5, L = r.box.x1 - r.box.x0, D = r.box.z1 - r.box.z0;
      if (big){
        wall(r, 'E', D/2 + .3, 'sinks'); hang(r, 'E', D/2 + .3, 'mirror');
        // cabines: divisória, batentes, travessa e porta com dobradiça. A frente encosta nas duas divisórias (ou na parede)
        for (let k = 0; k < 4; k++){ const z = .75 + k*1.12; if (z > D - 1.5) break; wall(r, 'W', z, 'toilet'); free(r, .85, z + .56, 'partition', PI/2); const v = R(.3, 1.2), a = v < .55 ? .1 : v < .85 ? 1.2 : 1.42; cabine(r, 1.525, k ? z - .5425 : T2, z + .5425, a); }
        F.spots.push({ x:MI ? r.box.x0 + .4 : r.box.x1 - .4, y:.89, z:r.box.z0 + D/2 - .075, room:r.k });
      } else { wall(r, 'W', 3, 'sink1'); hang(r, 'W', 3, 'mirror1'); wall(r, 'S', .8, 'toilet'); wall(r, 'S', 2.4, 'metal_stool_01', { spot:{} }); }
      stains(r, 3); leaks(r); free(r, L - .8, D - .9, 'WetFloorSign_01', .7);
    },
    kitchen(r){
      wall(r, 'N', 1.1, 'cooker'); wall(r, 'N', 2.4, 'cooker'); wall(r, 'N', 5.1, 'fridge'); wall(r, 'E', 3, 'sinks');
      const c = free(r, 2.7, 3.7, 'counter', PI/2, { size:[2.4, .92, .9] }); spot(c, -.6, 0); spot(c, .6, .1); on(c, 'can_rusted', .1, .2); on(c, 'can_rusted', .3, -.1, { rot:1 });
      shelf(r, 'W', 5.6); free(r, 5, 5.6, 'trashbag', 0); free(r, 4.4, 5.9, 'trashbag', 2); stains(r, 3); leaks(r);
    },
    cafeteria(r){
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++){
        const x = 2 + a*3.2, z = 2 + b*2.7, t = free(r, x, z, 'counter', R(-.05, .05), { size:[1.9, .76, .8], data:{ table:1 } }); if (!t) continue;
        spot(t, .4, 0); if (rng() < .4 && a + b < 3) on(t, 'can_rusted', -.5, .1); if (a + b === 3) on(t, 'boombox', -.45, 0, { rot:.3 });
        for (const [dx, dz, q] of [[-.5, -.72, 0], [.45, -.72, 0], [-.45, .72, PI], [.5, .72, PI]]) if (rng() < .8) free(r, x + dx, z + dz, 'plastic_monobloc_chair_01', q + R(-.4, .4)); else free(r, x + dx*1.2, z + dz*1.15, 'plastic_monobloc_chair_01', R(0, 6), { tiltX:-PI/2, y:.34, solid:false });
      }
      hang(r, 'E', 5.7, 'cork', 0, { data:{ n:1 } }); lockers(r, 'S', 1, 2); wall(r, 'W', 6, 'fountain'); decal(r, 'W', 3.6, 1.9, 1, .7, 'poster', 2); papers(r, 5); leaks(r);
    },
    storage(r){
      const L = r.box.x1 - r.box.x0, D = r.box.z1 - r.box.z0;
      for (let k = 0; k < 3; k++){ shelf(r, 'W', 1 + k*1.25); shelf(r, 'E', 1 + k*1.25); }
      for (let k = 0; k < (L > 6 ? 6 : 2); k++){ const p = free(r, R(.8, L - .8), R(.8, D - 1), 'cardboard_box_01', R(0, 6)); if (p && rng() < .5) on(p, 'cardboard_box_01', 0, 0, { rot:R(0, 1), top:.30 }); if (p && k % 2) spot(p, 0, 0, .28); }
      wall(r, 'S', L - 1, 'ladder_sectioned_01', { tiltX:-.12 }); free(r, L/2, D - 1.6, 'plastic_jerrycan', 1); lockers(r, 'S', .8, 1); leaks(r);
      const t = wall(r, 'S', L/2, 'wooden_crate_01'); spot(t); if (L > 6){ free(r, L/2, D/2 - .6, 'wooden_bookshelf_worn', 0); free(r, L/2, D/2 + 1.2, 'painted_wooden_cabinet', PI, { spot:{} }); }
    },
    staff(r){
      for (const x of [3.1, 6.1]){ const t = free(r, x, 3.4, 'counter', 0, { size:[2.6, .76, 1.2], data:{ table:1 } }); spot(t, .5, .2); on(t, 'office_notepads', -.4, 0, { rot:.3, scale:.7 }); if (x < 4) on(t, 'vintage_microscope', 1, -.3, { scale:.9 }); else on(t, 'boombox', .85, -.25, { rot:-.25 });
        for (const dx of [-.8, 0, .8]){ free(r, x + dx, 2.4, 'SchoolChair_01', R(-.3, .3)); free(r, x + dx, 4.4, 'SchoolChair_01', PI + R(-.3, .3)); } }
      lockers(r, 'W', 1.1, 3); const c = wall(r, 'E', 2, 'drawer_cabinet'); spot(c, 0, .1, .98); wall(r, 'E', 4.6, 'painted_wooden_cabinet', { spot:{} });
      hang(r, 'S', 5, 'cork', 0, { data:{ n:0 } }); hang(r, 'S', 7.4, 'wall_clock', 2.3); free(r, 9, 5.8, 'ArmChair_01', PI + .7); papers(r, 6); leaks(r);
    },
    infirmary(r){
      for (const z of [1.3, 3.6, 5.7]){ const b = wall(r, 'W', z, 'bed', { turn:0 }); if (b) spot(b, 0, .3, .53); }
      free(r, 5.6, 1.2, 'wheelchair_01', -2.2); const c = wall(r, 'N', 4, 'painted_wooden_cabinet'); on(c, 'medical_box', 0, 0); spot(c, .35, 0);
      const d = desk(r, 5.8, 5.6, PI); wall(r, 'E', 1.2, 'locker') && F.lockers.push({ ...pick(F.props.at(-1)), room:r.k }); hang(r, 'S', 6.3, 'wall_clock', 2.3); decal(r, 'S', 4.6, 1.8, .75, 1.05, 'poster', 3); stains(r, 2);
    },
    archive(r){
      for (const x of [2.2, 4.1]) for (const z of [1.9, 3.3]) free(r, x, z, 'worn_metal_rack', PI/2) && box3(F.props.at(-1));
      for (let k = 0; k < 4; k++) shelf(r, 'S', 1 + k*1.05); shelf(r, 'W', 1.4); shelf(r, 'W', 4.6);
      desk(r, 6.3, 5.9, PI/2 + PI); lockers(r, 'N', 5.3, 1); papers(r, 12); leaks(r);
    },
    office(r){
      const L = r.box.x1 - r.box.x0, D = r.box.z1 - r.box.z0;
      desk(r, L*.62, D*.35, 0); free(r, L*.62, D*.35 - .85, 'SchoolChair_01', .3); if (L > 7){ desk(r, L*.62, D*.72, 0); free(r, L*.6, D*.72 - .85, 'SchoolChair_01', -.4); const c = free(r, 2.1, D*.5, 'counter', PI/2, { size:[3, 1.05, .5] }); spot(c, .8, 0); spot(c, -.9, 0); }
      wall(r, 'E', 1.2, 'drawer_cabinet', { spot:{ y:.98 } }); wall(r, 'E', D - 1.4, 'worn_metal_rack') && box3(F.props.at(-1)); wall(r, 'N', L - 1.3, 'painted_wooden_cabinet', { spot:{} });
      lockers(r, 'S', L - 1.2, 1); hang(r, 'W', D - 1.6, 'cork', 0, { data:{ n:2 } }); hang(r, 'N', L/2, 'wall_clock', 2.35); papers(r, 8); leaks(r);
    },
    principal(r){
      const d = desk(r, 3, 4.6, PI); free(r, 3, 5.6, 'ArmChair_01', PI); for (const x of [2.2, 3.9]) free(r, x, 3.2, 'GreenChair_01', R(-.4, .4));
      wall(r, 'W', 2.4, 'vintage_cabinet_01', { spot:{ y:.91, dx:.12 } }); wall(r, 'W', 5.8, 'wooden_bookshelf_worn') && books(F.props.at(-1)); hang(r, 'E', 1.6, 'portrait', 1.8, { data:{ who:'diretora' } }); hang(r, 'E', 5.9, 'fancy_picture_frame_01', 1.75);
      photos(r, 'N', 2.6, 5.4, 1.75, 1.1); wall(r, 'E', 5.9, 'painted_wooden_cabinet') && on(F.props.at(-1), 'marble_bust_01', -.3, 0); papers(r, 6);
    },
    stairUp(r){ stair(r, true); }, stairDown(r){ stair(r, false); }, stairDownExit(r){ stair(r, false, true); },
    music(r){
      wall(r, 'E', 2.4, 'piano') && spot(F.props.at(-1), .3, 0); free(r, 8.1, 2.4, 'wooden_stool_01', 0); for (let k = 0; k < 9; k++){ const a = -2.2 + k*.34; free(r, 5 + Math.cos(a + 3.9)*2.6, 4 + Math.sin(a + 3.9)*2.3, 'SchoolChair_01', Math.atan2(5 - (5 + Math.cos(a + 3.9)*2.6), 4 - (4 + Math.sin(a + 3.9)*2.3)) + R(-.2, .2)); }
      const c = wall(r, 'W', 5.4, 'painted_wooden_cabinet', { spot:{} }); on(c, 'boombox', 0, 0); lockers(r, 'N', 8.9, 1); const t = free(r, 2.2, 1.6, 'WoodenTable_01', .1, { spot:{} }); on(t, 'cassette_player', .5, 0, { tiltX:-PI/2, top:.56 }); wall(r, 'S', 6.8, 'painted_wooden_bench', { spot:{ y:.655 } }); papers(r, 14);
    },
    club(r){
      const t = free(r, 4.4, 3.4, 'counter', .08, { size:[2.2, .76, 1.1], data:{ table:1 } }); spot(t, .5, 0); on(t, 'boombox', -.6, 0, { rot:.4 }); for (const [x, z, q] of [[3.4, 2.4, .2], [4.9, 2.3, -.3], [3.8, 4.5, 3], [5.6, 4.5, 3.4]]) free(r, x, z, 'plastic_monobloc_chair_01', q);
      const w = wall(r, 'W', 3.5, 'WoodenTable_01'); on(w, 'Television_01', 0, 0); lockers(r, 'E', 1.2, 3); free(r, 7.6, 5.6, 'ArmChair_01', -2.2); decal(r, 'N', 1.6, 1.9, 1, .7, 'poster', 4); decal(r, 'N', 6.4, 1.9, .75, 1.05, 'poster', 5); decal(r, 'S', 2.2, 1.9, .75, 1.05, 'poster', 1); free(r, 1.3, 5.9, 'football', 0); wall(r, 'S', 3.7, 'painted_wooden_cabinet', { spot:{} }); papers(r, 6);
      decal(r, 'E', 5.2, 1.6, 2.2, .9, 'scrawl', 'quem para, fica.');
    },
    video(r){
      hang(r, 'W', 5.5, 'screenwall', 0, { scale:.56, y:.5 }); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (rng() < .85) free(r, 3.3 + a*1.15, 2 + b*1.15, 'SchoolChair_01', -PI/2 + R(-.25, .25));
      const t = wall(r, 'E', 5.2, 'painted_wooden_cabinet', { spot:{} }); on(t, 'Television_01', -.2, 0); lockers(r, 'S', 6.7, 1); wall(r, 'N', 1, 'painted_wooden_cabinet', { spot:{} }); papers(r, 4); leaks(r);
    },
    lab(r){
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++){ const p = free(r, 3.6 + a*3.1, 2.5 + b*2.4, 'labbench', 0); if (!p) continue; spot(p, .8, 0); const u = rng(); on(p, u < .4 ? 'chemistry_set' : u < .7 ? 'vintage_microscope' : 'bunsen_burner', -.2, 0, { rot:R(-.2, .2) }); if (u >= .4) on(p, 'vintage_microscope', -.8, .1, { rot:R(-1, 1) });
        for (const dx of [-.6, .5]) free(r, 3.6 + a*3.1 + dx, 2.5 + b*2.4 + .72, 'metal_stool_01', 0); }
      hang(r, 'E', 1.46, 'board', 0, { scale:.68, y:.35, data:{ board:-2 } }); wall(r, 'E', 5.6, 'painted_wooden_cabinet', { spot:{} }); hang(r, 'N', 6, 'wall_clock', 2.4); lockers(r, 'S', 12.2, 1); decal(r, 'N', 5.9, 1.7, .75, 1.05, 'poster', 6); stains(r, 3); leaks(r);
    },
    prep(r){ shelf(r, 'N', 1); shelf(r, 'E', 2); shelf(r, 'E', 3.2); wall(r, 'E', 5.4, 'sinks'); const t = wall(r, 'W', 1.6, 'counter', { size:[1.8, .9, .6] }); on(t, 'chemistry_set', 0, 0); spot(t, .7, .1); lockers(r, 'S', .8, 1); stains(r, 2); },
    gallery(r){
      photos(r, 'N', 1, 4.8, 1.85, 1.15); photos(r, 'N', 9.3, 14, 1.85, 1.15); photos(r, 'N', 17, 21, 1.85, 1.15); photos(r, 'S', 3, 6, 1.85, 1.15); photos(r, 'S', 10.4, 14, 1.85, 1.15); photos(r, 'S', 18.6, 21, 1.85, 1.15);
      for (const [s, u] of [['S', 5], ['N', 12], ['S', 12.4], ['N', 19.5]]) wall(r, s, u, 'painted_wooden_bench', { spot:{ y:.655 } });
      wall(r, 'N', 3.2, 'vintage_grandfather_clock_01'); for (const [s, u] of [['N', 4.9], ['S', 11], ['S', 19]]){ const p = wall(r, s, u, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); }
      free(r, 9.5, 3.2, 'pedestal', PI) && on(F.props.at(-1), 'marble_bust_01', 0, 0, { rot:.2 }); papers(r, 8); leaks(r);
      decal(r, 'S', 13.4, 1.5, 2, .8, 'scrawl', 'cadê eu na foto?');
    },
    library(r){
      for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) for (const back of [0, 1]){ const x = 3 + a*2.75, z = 2.6 + b*3.1; const p = free(r, x + (back ? .3 : -.3), z, 'wooden_bookshelf_worn', back ? PI/2 : -PI/2); books(p); const p2 = free(r, x + (back ? .3 : -.3), z + 1.4, 'wooden_bookshelf_worn', back ? PI/2 : -PI/2); books(p2); }
      for (let k = 0; k < 5; k++){ const p = wall(r, 'W', 1.2 + k*1.45, 'Shelf_01', { scale:1.05 }); books(p, 1); }
      const c = wall(r, 'S', 3.6, 'counter', { size:[3, 1.05, .6], gap:.9 }); spot(c, .8, 0); spot(c, -1, 0); on(c, 'bookrow', -.5, 0, { data:{ n:3, w:.2 } }); on(c, 'boombox', .2, .05, { rot:.2 });
      const t = free(r, 14.3, 9.4, 'WoodenTable_01', 0, { spot:{} }); free(r, 14, 8.5, 'GreenChair_01', .1); free(r, 14.8, 10.3, 'GreenChair_01', PI); for (const [s, u] of [['S', 9.6], ['E', 3.4]]){ const p = wall(r, s, u, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); }
      free(r, 1.2, 10.4, 'ladder_sectioned_01', .2, { tiltX:0 }); papers(r, 16); leaks(r); decal(r, 'S', 14.8, 1.7, 1.6, .8, 'scrawl', 'ele só vê quem tá claro');
    },
    reading(r){
      for (const [x, z] of [[3, 3.4], [7.4, 3.4], [5.2, 7]]){ const t = free(r, x, z, 'counter', 0, { size:[2.6, .77, 1.1], data:{ table:1 } }); spot(t, .7, 0); on(t, 'bookrow', -.55, .05, { rot:R(-.4, .4), data:{ n:rng.int(0, 5), w:.2 } }); for (const [dx, dz, q] of [[-.7, -.95, 0], [.7, -.95, 0], [-.6, .95, PI], [.7, .95, PI]]) if (rng() < .85) free(r, x + dx, z + dz, 'GreenChair_01', q + R(-.3, .3)); }
      books(wall(r, 'S', 1.6, 'wooden_bookshelf_worn')); books(wall(r, 'S', 7, 'wooden_bookshelf_worn')); books(wall(r, 'S', 8.5, 'wooden_bookshelf_worn')); { const p = wall(r, 'E', 6.2, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); }
      wall(r, 'E', 9.6, 'vintage_grandfather_clock_01'); hang(r, 'W', 9, 'fancy_picture_frame_01', 1.9, { scale:1.6 }); papers(r, 10); leaks(r);
    },
    sacristy(r){ const c = wall(r, 'E', 1.8, 'vintage_cabinet_01', { spot:{ y:.91 } }); const d = free(r, 2, 2.4, 'WoodenTable_01', 0, { spot:{} }); { const p = wall(r, 'E', 4.6, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); } free(r, 1.2, 4.6, 'GreenChair_01', 2.4); on(d, 'bookrow', -.5, 0, { rot:.2, data:{ n:2, w:.17 } }); wall(r, 'S', .8, 'vintage_suitcase'); papers(r, 5); leaks(r); },
    uniforms(r){ for (const z of [1.2, 2.5, 3.8]) free(r, 3.6, z, 'uniforms', 0); wall(r, 'E', 1, 'vintage_suitcase'); wall(r, 'E', 3, 'painted_wooden_cabinet', { spot:{} }); { const p = wall(r, 'W', 1.2, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); } hang(r, 'S', 4.4, 'mirror1'); free(r, .9, 4.4, 'cardboard_box_01', .4); papers(r, 4); leaks(r); },
    chapel(r){
      const a = wall(r, 'E', 5, 'altar', { gap:.5 }); spot(a, .5, 0); if (a){ put('statue', a.x + .1, a.z, -PI/2, { room:r.k, y:1.05, on:true, scale:1.1 }); }
      for (let k = 0; k < 4; k++) for (const z of [2.7, 7.3]) free(r, 2.8 + k*1.55, z, 'pew', PI/2 + R(-.05, .05)) && k % 2 && spot(F.props.at(-1), .6, 0, .47);
      { const p = wall(r, 'N', 10.6, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); } for (const u of [1.4, 4.2]) hang(r, 'S', u, 'portrait', 2.3, { data:{ who:'santa' } }); papers(r, 4); leaks(r);
    },
    booth(r){ shelf(r, 'S', 1.2); shelf(r, 'S', 2.5); wall(r, 'W', 1.2, 'painted_wooden_cabinet', { spot:{} }); free(r, 3.1, 1.6, 'wooden_stool_01', 0); const t = wall(r, 'S', 4.7, 'WoodenTable_01', { spot:{} }); on(t, 'filmstrip_projector_8mm', -.4, 0); { const p = wall(r, 'W', 4.7, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); } papers(r, 5); },
    auditorium(r){
      // palco na frente da tela, com degraus dos dois lados; as portas ficam no chão, uma de cada lado dele
      F.plats.push({ x0:24.6, x1:30, z0:20.1, z1:25.9, y:.6, room:r.k }, { x0:25.2, x1:26.6, z0:19, z1:20.1, y:.6, ramp:'z' }, { x0:25.2, x1:26.6, z0:25.9, z1:27, y:.6, ramp:'-z' });
      const board = (x, z, w, d) => put('counter', x, z, 0, { room:r.k, size:[w, .595, d], force:true, data:{ stagefront:1 } });
      board(24.64, 23, .08, 5.8); for (const z of [20.14, 25.86]){ board(24.9, z, .6, .08); board(28.3, z, 3.4, .08); }
      put('stagesteps', 25.9, 19.55, 0, { room:r.k, size:[1.4, .6, 1.1], solid:false }); put('stagesteps', 25.9, 26.45, PI, { room:r.k, size:[1.4, .6, 1.1], solid:false });
      for (let a = 0; a < 7; a++) for (let b = 0; b < 12; b++){ const z = 17.6 + b*.72 + (b >= 6 ? 1.5 : 0) + .4; if (rng() < .05) continue; const p = put('seat', 12.6 + a*1.25, z, PI/2, { room:r.k }); if (p && rng() < .07) spot(p, 0, .05, .48); }
      hang(r, 'E', 7, 'screenwall', .6, { y:.75 }); for (const z of [4.9, 9.1]) free(r, 19.4, z, 'curtain', -PI/2, { solid:false, y:.6, scale:.8 });
      free(r, 15.3, 9.3, 'tripodlight', 2.2, { y:.6 }); free(r, 17.6, 1.3, 'wooden_crate_01', .3, { spot:{} }); { const p = wall(r, 'W', 1.2, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); const q = wall(r, 'W', 12.8, 'wardrobe'); if (q) F.lockers.push({ ...pick(q), room:r.k }); }
      papers(r, 10); leaks(r); decal(r, 'S', 6, 1.6, 3, 1, 'scrawl', 'NÃO SE MEXA');
    },
    dressing(r){ const t = wall(r, 'N', 5.4, 'counter', { size:[2.2, .78, .5], data:{ table:1 } }); spot(t, .7, 0); on(t, 'boombox', -.55, .02, { rot:.15 }); hang(r, 'N', 5.4, 'mirror'); free(r, 5.4, 1.4, 'wooden_stool_01', 0); for (const z of [4, 5.4]) free(r, 5.8, z, 'uniforms', 0); { const p = wall(r, 'E', 1.3, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); } wall(r, 'S', 2, 'vintage_suitcase'); wall(r, 'S', 4, 'painted_wooden_cabinet', { spot:{} }); free(r, 1.4, 5.2, 'ArmChair_01', 1.9); papers(r, 6); leaks(r); },
    tunnel(r){
      F.pipes.push({ a:[6.4, 2.38, 2.35], b:[29.6, 2.38, 2.35], r:.09 }, { a:[6.4, 2.2, 2.3], b:[29.6, 2.2, 2.3], r:.05 }, { a:[29.7, 2.4, 2.4], b:[29.7, 2.4, 23.6], r:.11 }, { a:[6.35, 2.4, 2.4], b:[6.35, 2.4, 23.6], r:.08 }, { a:[6.4, 2.36, 23.7], b:[29.6, 2.36, 23.7], r:.1 }, { a:[16.3, 2.45, 5], b:[16.3, 2.45, 21], r:.06 }, { a:[29.55, .1, 12], b:[29.55, 2.4, 12], r:.06 }, { a:[6.4, .1, 16.4], b:[6.4, 2.4, 16.4], r:.05 });
      const L = (x, z0, rot) => { const p = put('locker', x, z0, rot, { room:r.k, tint:2 }); if (p) F.lockers.push({ ...pick(p), room:r.k }); };
      L(12.4, 2.37, 0); L(25.4, 2.37, 0); L(6.37, 12, PI/2); L(29.62, 9.6, -PI/2); L(29.62, 18.2, -PI/2); L(14.6, 23.63, PI); L(25.8, 23.63, PI);
      for (const [x, zz, m, q] of [[19.5, 2.5, 'wooden_crate_01', 0], [6.6, 19, 'utility_box_01', PI/2], [27.4, 13, 'trashbag', 1], [27.5, 20, 'barrel_stove', 0], [8.6, 23.4, 'plastic_jerrycan', 2], [22, 23.5, 'wooden_crate_01', PI], [16.35, 19.6, 'cardboard_box_01', .2], [9.5, 2.6, 'cardboard_box_01', .4]]) put(m, x, zz, q, { room:r.k, spot:m === 'barrel_stove' ? null : m === 'cardboard_box_01' ? { y:.28 } : {} });
      for (let k = 0; k < 16; k++){ const s = R(1, 2.6), i = rng.int(0, 3); floorDecal(r, [R(1, 22), 1.5, 22.5, R(1, 22)][i], [1.5, R(3, 19), R(3, 19), 20.5][i], s, s, 'puddle'); }
      decal(r, 'N', 8.4, 1.5, 2, .8, 'scrawl', 'vermelho = seguro'); decal(r, 'S', 10, 1.5, 2.2, .8, 'scrawl', 'corre no clarão');
    },
    boiler(r){ free(r, 2, 2.2, 'tank', .4); free(r, 4.6, 1.8, 'tank', 0); F.pipes.push({ a:[11, 2.7, 7.2], b:[11, 3.4, 7.2], r:.12 }, { a:[13.6, 2.7, 6.8], b:[13.6, 3.4, 6.8], r:.12 }, { a:[9.2, 3.3, 7.2], b:[15.8, 3.3, 7.2], r:.12 }, { a:[9.3, 1, 5.4], b:[9.3, 1, 13.6], r:.07 }); wall(r, 'S', 1.4, 'utility_box_01'); shelf(r, 'S', 3); wall(r, 'E', 7.6, 'barrel_stove'); free(r, 1.3, 6.6, 'wooden_crate_01', 1.3, { spot:{} }); lockers(r, 'S', 5, 1); stains(r, 4); leaks(r); },
    deskpile(r){
      for (let k = 0; k < 16; k++){ const x = 1.2 + (k % 4)*.95, z = 1 + ((k/4) | 0)*1.05; const p = free(r, x + R(-.1, .1), z, 'SchoolDesk_01', R(-.3, .3)); if (p && rng() < .75) on(p, 'SchoolDesk_01', R(-.05, .05), 0, { tiltX:PI, top:1.76, rot:R(-.3, .3) }); if (p && k % 5 === 0) spot(p); }
      for (let k = 0; k < 5; k++) free(r, 5.6 + R(-.4, .4), 1.2 + k*1, 'SchoolChair_01', R(0, 6)); lockers(r, 'S', 6, 1); papers(r, 8); decal(r, 'N', 5.4, 1.6, 2, .8, 'scrawl', 'uma pra cada um');
    },
    plates(r){ for (const x of [2.2, 4.5, 6.8]) for (const z of [2.6, 4.6, 6.4]){ const p = free(r, x, z, 'worn_metal_rack', PI/2); if (p){ for (const y of BOARDS.worn_metal_rack) for (const d of [-.25, .2]) if (rng() < .8) on(p, 'platebox', d, 0, { top:y, rot:R(-.1, .1) }); if (rng() < .7) spot(p, 0, .2, .92); } }
      const t = wall(r, 'E', 7.6, 'WoodenTable_01', { spot:{} }); on(t, 'platebox', .5, 0); lockers(r, 'W', 8, 1); leaks(r); },
    waiting(r){ for (let k = 0; k < 5; k++){ if (k !== 2) wall(r, 'N', 1 + k*1.6, 'painted_wooden_bench'); wall(r, 'S', 1 + k*1.6, 'painted_wooden_bench', { spot:k % 2 ? { y:.655 } : null }); } photos(r, 'S', .8, 8.4, 1.75, .95); photos(r, 'N', .8, 3.4, 1.75, .95); on(free(r, 4.5, 3.6, 'WoodenTable_01', 0, { spot:{} }), 'boombox', -.45, 0, { rot:.2 }); wall(r, 'E', 5.6, 'vintage_grandfather_clock_01'); papers(r, 6); leaks(r); },
    laundry(r){ for (let k = 0; k < 4; k++){ const p = wall(r, 'W', 1 + k*.85, 'washer', { spot:k === 1 ? {} : null }); if (k === 2) on(p, 'boombox', 0, 0, { rot:-.12 }); } wall(r, 'E', 7.4, 'sinks'); free(r, 3.2, 5.4, 'uniforms', .3); wall(r, 'S', 1.6, 'worn_metal_rack') && box3(F.props.at(-1)); lockers(r, 'S', 4.8, 1); stains(r, 5); leaks(r); },
    darkroom(r){ for (const z of [2, 4.4]){ const c = wall(r, 'E', z, 'counter', { size:[1.9, .9, .7] }); on(c, 'enlarger', -.4, 0); spot(c, .6, 0); } const c = wall(r, 'N', 4, 'counter', { size:[2.6, .9, .65] }); on(c, 'tray', -.8, 0); on(c, 'tray', -.1, 0); on(c, 'bleach_bottle', .6, -.1); spot(c, 1, 0); wall(r, 'W', 8, 'sinks'); free(r, 5.4, 8.2, 'printline', 0, { solid:false }); shelf(r, 'E', 7.6); lockers(r, 'S', 1.4, 1); stains(r, 3); },
    drying(r){ for (const z of [1.7, 3, 4.3, 5.4]) free(r, 4.2, z, 'printline', 0, { solid:false }); free(r, 4.2, 2.4, 'WoodenTable_01', 0, { spot:{} }); wall(r, 'E', 4, 'drawer_cabinet', { spot:{ y:1.015 } }); shelf(r, 'S', 1.6); lockers(r, 'N', 1.2, 1); papers(r, 7); },
    bedroom(r){ wall(r, 'E', 1.5, 'bed') && spot(F.props.at(-1), 0, .3, .53); const n = wall(r, 'E', 2.7, 'WoodenTable_01', { scale:.7, spot:{} }); on(n, 'vintage_video_camera', .3, 0); wall(r, 'E', 5, 'vintage_cabinet_01', { spot:{ y:.91 } }); const d = free(r, 2.8, 5.4, 'metal_office_desk', PI); spot(d, .5, 0); on(d, 'Camera_01', -.3, 0, { rot:.5 }); on(d, 'desk_lamp_arm_01', -.8, -.1); free(r, 2.8, 6.3, 'GreenChair_01', PI); hang(r, 'N', 2.4, 'portrait', 1.7, { data:{ who:'celeste' } }); { const p = wall(r, 'N', 3.7, 'wardrobe'); if (p) F.lockers.push({ ...pick(p), room:r.k }); } papers(r, 5); leaks(r); },
    studio(r){
      free(r, 8.5, 7.9, 'backdrop', PI); put('wooden_stool_01', 18.5, 30.6, 0, { room:r.k, force:true });
      for (const [x, q] of [[5.4, -2.5], [11.6, 2.5]]) free(r, x, 5.2, 'tripodlight', q); photos(r, 'W', 1.2, 8, 1.8, 1.05); photos(r, 'E', 1.2, 8, 1.8, 1.05); photos(r, 'W', 1.2, 8, 2.6, 1.05); photos(r, 'E', 1.2, 8, 2.6, 1.05);
      wall(r, 'W', 6.8, 'vintage_cabinet_01'); wall(r, 'E', 6.6, 'painted_wooden_cabinet') && on(F.props.at(-1), 'Camera_01', 0, 0); hang(r, 'S', 1.6, 'portrait', 2, { data:{ who:'celeste' }, scale:1.4 }); free(r, 14.9, 3, 'ArmChair_01', -1.4); papers(r, 6);
    },
  };
  const dir2 = f => f === 'N' || f === 'S';
  const pick = p => ({ x:p.x, z:p.z, rot:p.rot, prop:p });
  function books(p, thin){ if (!p) return; const s = p.scale; const w = thin ? .47 : .635; for (const y of BOARDS[thin ? 'Shelf_01' : 'wooden_bookshelf_worn']) if (rng() < .8) on(p, 'bookrow', 0, thin ? .10 : .12, { top:p.y + y*s, scale:s, rot:0, data:{ n:rng.int(0, 5), w } }); if (!thin && rng() < .3) spot(p, 0, .24, BOARDS.wooden_bookshelf_worn[3]*s); return p; }
  function box3(p){ if (!p) return; for (const y of BOARDS.worn_metal_rack) if (rng() < .8) on(p, 'cardboard_box_01', R(-.2, .2), 0, { top:y, rot:R(-.2, .2), scale:.95 }); spot(p, .2, .15, .92); return p; }
  function stair(r, up, exit){
    // lance de escada encostado na parede do fundo: o andar troca ao chegar no pé dele
    const q = r.box, d = F.doors.find(d => (d.a === r.k || d.b === r.k)), far = d.axis === 'z' ? (d.line < (q.z0 + q.z1)/2 ? 'S' : 'N') : (d.line < (q.x0 + q.x1)/2 ? 'E' : 'W');
    const L = wallLen(r, far), at = L/2, p = wall(r, far, at, 'stairs', { data:{ up }, gap:.0, force:true });
    if (!up){ const sw = dir2(far), a = sw ? 1.2 : 1.65, b = sw ? 1.65 : 1.2; F.holes.push({ x0:p.x - a, x1:p.x + a, z0:p.z - b, z1:p.z + b }); }
    F.stair = F.stair || {}; const dep = 1.7*2 + .5, dir = { N:[0, 1], S:[0, -1], W:[1, 0], E:[-1, 0] }[far];
    F.stair[r.k] = { x:p.x + dir[0]*(1.7 + .55), z:p.z + dir[1]*(1.7 + .55), dir };
    hang(r, far, at + (L > 5 ? 2.2 : 1.9), 'sign', 2.68, { data:{ text:up ? 'ANDAR SUPERIOR' : 'ANDAR INFERIOR' } }); leaks(r); papers(r, 3);
    if (L > 6) wall(r, far, .8, 'locker') && F.lockers.push({ ...pick(F.props.at(-1)), room:r.k });
  }

  /* o aparelho do andar vem antes de tudo, para garantir o lugar dele */
  const dv = F.def.device;
  if (dv){
    const r = F.byKey[dv.room]; let p;
    if (dv.kind === 'fusebox' || dv.kind === 'moldura') p = hang(r, dv.side, dv.at, dv.kind);
    else if (dv.kind === 'keypad') p = wall(r, dv.side, dv.at, 'keypad');
    else p = put(dv.kind, dv.x, dv.y, (dv.rot || 0)*PI/180, { room:r.k, force:true });
    const f = [Math.sin(p.rot), Math.cos(p.rot)];
    F.device = { ...dv, x:p.x, z:p.z, y:dv.kind === 'fusebox' ? 1.4 : dv.kind === 'moldura' ? 1.55 : 1.05, rot:p.rot, prop:p };
    keep.push({ x0:p.x + f[0]*.9 - .5, x1:p.x + f[0]*.9 + .5, z0:p.z + f[1]*.9 - .5, z1:p.z + f[1]*.9 + .5 });
  }
  if (F.def.seal) keep.push({ x0:F.def.seal[0] - 2, x1:F.def.seal[0] + 2, z0:F.def.seal[1] - 4, z1:F.def.seal[1] + 1.2 });
  for (const r of F.rooms) if (r.type.startsWith('stair')) T[r.type](r);
  corredores();
  for (const r of F.rooms) if (!r.type.startsWith('stair')) T[r.type](r);
  detalhes();

  // miudezas de prédio de verdade. Nada aqui sorteia: o resto da mobília continua onde estava
  function detalhes(){
    const cheio = (x0, x1, z0, z1, y0, y1) => F.props.some(p => x1 > p.box.x0 && x0 < p.box.x1 && z1 > p.box.z0 && z0 < p.box.z1 && y1 > p.box.y0 && y0 < p.box.y1);
    // na parede, no ponto u ao longo dela: só se houver parede inteira atrás e nada na frente
    const parede = (r, ax, line, side, u, w, y, h, m, o = {}) => { const z = ax === 'z', g = line + side*T2, c0 = Math.min(g, g + side*.24), c1 = Math.max(g, g + side*.24), a = u - w/2 - .03, b = u + w/2 + .03, no = (uu, l) => z ? F.roomOf(uu, l) : F.roomOf(l, uu);
      if ([a - .1, u, b + .1].some(q => no(q, line + side*.3) !== r || (no(q, line - side*.3) === r))) return null;
      if ([...F.doors, ...F.windows].some(d => d.axis === ax && d.line === line && b > d.u0 - .1 && a < d.u1 + .1 && y + h/2 > (d.y0 || 0) && y - h/2 < (d.y1 ?? d.h + .1))) return null;
      if (z ? cheio(a, b, c0, c1, y - h/2, y + h/2) : cheio(c0, c1, a, b, y - h/2, y + h/2)) return null;
      return put(m, z ? u : g + side*.002, z ? g + side*.002 : u, FACING[z ? (side > 0 ? 'N' : 'S') : side > 0 ? 'W' : 'E'], { room:r.k, solid:false, y, ...o }); };
    // interruptor do lado do trinco de uma porta de cada sala, tomada no pé da mesma parede
    for (const r of F.rooms){ if (r.sky || r.wall === 'branco') continue; let ok = false;
      for (const d of F.doors){ if (ok || (d.a !== r.k && d.b !== r.k)) continue; const z = d.axis === 'z', side = (z ? F.roomOf(d.x, d.z + .3) : F.roomOf(d.x + .3, d.z)) === r ? 1 : -1;
        for (const u of [d.u1 + .24, d.u0 - .24]) if (!ok && parede(r, d.axis, d.line, side, u, .09, 1.14, .13, 'interruptor')){ ok = true; parede(r, d.axis, d.line, side, u + (u > d.x + d.z - d.line ? .5 : -.5), .09, .32, .13, 'tomada'); } } }
    // ventilador de teto: nas salas de aula e onde se senta muita gente, longe das lâmpadas
    for (const r of F.rooms) if (['classroom', 'office', 'teachers', 'canteen', 'reading'].includes(r.type) && r.h < 4) for (const q of r.r){ const n = Math.max(1, Math.round(Math.max(q[2], q[3])/6)); for (let k = 0; k < n; k++){ const lon = q[2] >= q[3], x = q[0] + (lon ? q[2]*(k + .5)/n : q[2]/2), z = q[1] + (lon ? q[3]/2 : q[3]*(k + .5)/n); let best = null;
        for (const [dx, dz] of [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3], [1.5, 1.5], [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5]]) if (!best && x + dx > q[0] + 1 && x + dx < q[0] + q[2] - 1 && z + dz > q[1] + 1 && z + dz < q[1] + q[3] - 1 && !F.lamps.some(l => Math.hypot(l.x - x - dx, l.z - z - dz) < 1.45)) best = [x + dx, z + dz];
        if (best) put('ceiling_fan', best[0], best[1], .4 + k*1.1, { room:r.k, solid:false, y:r.h - .004 }); } }
    // extintor com a placa em cima, nos corredores
    for (const r of F.rooms) if (r.type === 'corridor') for (const q of r.r) for (const [ax, line, side, a, b] of [['z', q[1], 1, q[0], q[0] + q[2]], ['x', q[0], 1, q[1], q[1] + q[3]]]){ if (b - a < 6) continue; let last = -99; for (let u = a + 2; u < b - 1; u += .25) if (u - last > 15 && parede(r, ax, line, side, u, .3, .95, 1.6, 'extintor')) last = u; }
    // lixeira num canto livre, perto da porta
    for (const r of F.rooms) if (['classroom', 'office', 'teachers', 'bathroom', 'canteen', 'principal'].includes(r.type)){ const q = r.r[0], g = .34; for (const [x, z] of [[q[0] + q[2] - g, q[1] + g], [q[0] + g, q[1] + q[3] - g], [q[0] + q[2] - g, q[1] + q[3] - g], [q[0] + g, q[1] + g]]) if (F.roomOf(x, z) === r && !cheio(x - .2, x + .2, z - .2, z + .2, 0, 1) && !F.doors.some(d => Math.hypot(d.x - x, d.z - z) < d.w/2 + .75) && put('lixeira', x, z, x + z, { room:r.k })) break; }
    // banheiro: papel em cada cabine, toalha e sabonete perto da pia, ralo no meio do piso
    for (const r of F.rooms) if (r.type === 'bathroom'){ const s1 = MI ? -1 : 1; for (const p of F.props.filter(p => p.room === r.k && p.model === 'partition')) put('papelhig', p.x - s1*.12, p.z - .021, PI, { room:r.k, solid:false, y:.72 });
      for (const p of F.props.filter(p => p.room === r.k && (p.model === 'sinks' || p.model === 'sink1'))){ const c = Math.cos(p.rot), n = Math.sin(p.rot), ax = Math.abs(n) > .5 ? 'x' : 'z', side = ax === 'x' ? Math.sign(n) : Math.sign(c), line = Math.round(ax === 'x' ? p.x - side*.3 : p.z - side*.3), h = p.model === 'sinks' ? 1.5 : .62, u = ax === 'x' ? p.z : p.x; for (const e of [1, -1]) if (parede(r, ax, line, side, u + e*h, .3, 1.35, .4, 'toalheiro')) break; for (const e of [-1, 1]) if (parede(r, ax, line, side, u + e*(h - .1), .12, 1.2, .24, 'saboneteira')) break; }
      const q = r.r[0]; put('ralo', q[0] + q[2]/2 + s1*.35, q[1] + q[3]/2, 0, { room:r.k, solid:false }); }
  }

  // corredores: armários, bebedouros, murais e retratos de turma, andar por andar
  function corredores(){
    const r = F.byKey.C, L = (x, z, side, n) => { for (let k = 0; k < n; k++){ const h = side === 'N' || side === 'S', px = mx(h ? x + k*.92 : side === 'W' ? x + .37 : x - .37), pz = h ? (side === 'N' ? z + .37 : z - .37) : z + k*.92, p = put('locker', px, pz, FACING[lado(side)], { room:r.k, tint:k % 3 }); if (p) F.lockers.push({ ...pick(p), room:r.k }); } };
    const H = (x, z, side, m, y, o = {}) => { const g = T2 + .003; return put(m, mx(side === 'W' ? x + g : side === 'E' ? x - g : x), side === 'N' ? z + g : side === 'S' ? z - g : z, FACING[lado(side)], { room:r.k, solid:false, y, ...o }); };
    const D = (x, z, side, w, h, y, kind, data) => { const g = T2 + .004; F.decals.push({ x:side === 'W' ? x + g : side === 'E' ? x - g : x, z:side === 'N' ? z + g : side === 'S' ? z - g : z, y, rot:FACING[side], w, h, kind, data, room:r.k, side }); };
    const ph = () => ({ data:{ n:rng.int(0, 7) }, tiltZ:R(-.03, .03) });
    if (F.id === 'foto'){ const o = { room:r.k };
      L(14.8, 7, 'N', 3); L(20.6, 7, 'N', 2); L(13, 21, 'S', 2); L(8, 12, 'W', 3); L(28, 18, 'E', 2); L(26.4, 21, 'S', 1); put('fountain', mx(12.2), 7.3, 0, o); put('painted_wooden_bench', mx(22.6), 20.66, PI, { ...o, spot:{ y:.655 } }); put('painted_wooden_bench', mx(8.36), 16, -PI/2, { ...o, spot:{ y:.655 } });
      H(17.8, 7, 'N', 'cork', 0, { data:{ n:1 } }); for (const [x, z, s] of [[24.6, 7, 'N'], [8, 15, 'W'], [28, 12.2, 'E'], [28, 13.6, 'E']]) H(x, z, s, 'photo', 1.75, ph()); H(13.4, 21, 'S', 'wall_clock', 2.5);
    } else if (F.id === 'terreo'){
      L(14.8, 7, 'N', 3); L(20.6, 7, 'N', 2); L(13, 21, 'S', 2); L(8, 12, 'W', 3); L(28, 18, 'E', 2); L(26.4, 21, 'S', 1);
      put('fountain', 12.2, 7.3, 0, { room:r.k }); put('painted_wooden_bench', 22.6, 20.66, PI, { room:r.k, spot:{ y:.655 } }); put('painted_wooden_bench', 8.36, 16, PI/2, { room:r.k, spot:{ y:.655 } });
      H(17.8, 7, 'N', 'cork', 0, { data:{ n:1 } }); H(24.6, 7, 'N', 'photo', 1.75, ph()); H(8, 15, 'W', 'photo', 1.75, ph()); H(28, 12.2, 'E', 'photo', 1.75, ph()); H(28, 13.6, 'E', 'photo', 1.75, ph()); H(13.4, 21, 'S', 'wall_clock', 2.5);
      put('wheelchair_01', 9.1, 19, 2.3, { room:r.k }); put('metal_stool_01', 26.6, 18.6, 0, { room:r.k, tiltZ:PI/2, y:.18, solid:false }); put('SchoolChair_01', 21, 18.7, 1, { room:r.k }); put('trashbag', 27.4, 7.6, 0, { room:r.k });
      D(11.2, 21, 'S', 2, .8, 1.5, 'scrawl', 'passarinho cantou? corre.');
      for (const [x, z] of [[14, 8], [9.5, 12], [26, 16], [20, 19.5], [11, 19.6], [24, 8.2]]) F.decals.push({ x, z, y:.005, rot:R(0, 6), w:.3, h:.42, kind:'paper', room:r.k, floor:true });
      for (const [x, z, s] of [[11.4, 9.3, 1.8], [24.4, 18.6, 2], [10.4, 14, 1.6], [25.6, 12, 1.5]]) F.decals.push({ x, z, y:.006, rot:R(0, 6), w:s, h:s, kind:'puddle', room:r.k, floor:true });
    } else if (F.id === 'andar1'){
      L(6, 7, 'N', 3); L(16, 7, 'N', 4); L(26, 7, 'N', 3); L(36.4, 7, 'N', 2); L(8, 20, 'S', 3); L(14.2, 20, 'S', 4); L(33.6, 20, 'S', 2); L(3, 12, 'E', 3); L(18, 11.5, 'W', 2); L(40, 11, 'E', 2);
      put('fountain', 2.2, 7.3, 0, { room:r.k }); put('painted_wooden_bench', 11, 7.35, 0, { room:r.k, spot:{ y:.655 } }); put('painted_wooden_bench', 22.8, 19.66, PI, { room:r.k, spot:{ y:.655 } }); put('SchoolDesk_01', 28, 17.5, .3, { room:r.k, spot:{} }); put('SchoolChair_01', 27.2, 17.6, 2, { room:r.k }); put('SchoolDesk_01', 1, 18.8, 1.2, { room:r.k, spot:{} });
      for (const [x, z, s] of [[12, 7, 'N'], [22, 7, 'N'], [32, 7, 'N'], [10.4, 10, 'S'], [16, 10, 'S'], [27.4, 10, 'S'], [34, 10, 'S'], [7.4, 17, 'N'], [11.6, 17, 'N'], [23.4, 17, 'N'], [35, 17, 'N']]) H(x, z, s, 'photo', 1.75, ph()); H(29.8, 7, 'N', 'cork', 0, { data:{ n:2 } }); H(18.6, 17, 'N', 'wall_clock', 2.5); H(4, 20, 'S', 'cork', 0, { data:{ n:0 } });
      D(26, 10, 'S', 2, .8, 1.5, 'scrawl', 'faltam os que faltam'); D(21, 15.6, 'E', 1.6, .8, 1.5, 'scrawl', 'não olha pra lente');
      for (let k = 0; k < 16; k++) F.decals.push({ x:R(1, 39), z:rng.pick([8.5, 18.5]) + R(-1, 1), y:.005, rot:R(0, 6), w:.3, h:.42, kind:'paper', room:r.k, floor:true });
      for (let k = 0; k < 6; k++){ const s = R(1.2, 2.2); F.decals.push({ x:R(2, 38), z:rng.pick([8.5, 18.5]) + R(-.6, .6), y:.006 + k*.0001, rot:R(0, 6), w:s, h:s, kind:'puddle', room:r.k, floor:true }); }
    }
  }
}
