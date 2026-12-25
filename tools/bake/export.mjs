// Exporta um andar para o traçador de luz: node --import ./tools/three-node.mjs tools/bake/export.mjs <n> <saida.bin>
// precisa de @gltf-transform/core, meshoptimizer e sharp (NODE_PATH ou --modules <pasta>)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { FLOORS } from '../../js/floors.js'; import { buildFloor } from '../../js/plan.js'; import { layoutCharts, PROBE_Y, probeDims } from '../../js/lightmap.js'; import { buildProp, isProp } from '../../js/render/props.js'; import { turmaParada, cabeca, detalhe } from '../../js/render/gente.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), [,, n, out, mods] = process.argv;
const req = createRequire(path.join(mods || root, 'x.js')), imp = m => import(pathToFileURL(req.resolve(m)).href);
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), { MeshoptDecoder, MeshoptSimplifier } = await imp('meshoptimizer'), sharp = (await imp('sharp')).default;
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder':MeshoptDecoder });
const F = buildFloor(FLOORS[n]), L = layoutCharts(F.quads);
const tri = [];     // x9 + albedo + flag(1 = estrutura)
const lum = c => .3*c[0] + .59*c[1] + .11*c[2];
const models = new Map();
async function model(name){
  if (models.has(name)) return models.get(name);
  const doc = await io.read(path.join(root, 'assets/models', name + '.glb')), list = [];
  for (const node of doc.getRoot().listNodes()){ const mesh = node.getMesh(); if (!mesh) continue; const m = node.getWorldMatrix(), mat4 = new THREE.Matrix4().fromArray(m);
    for (const p of mesh.listPrimitives()){
      const a = p.getAttribute('POSITION'), P = new Float32Array(a.getCount()*3), e = []; for (let i = 0; i < a.getCount(); i++){ a.getElement(i, e); const v = new THREE.Vector3(...e).applyMatrix4(mat4); P.set([v.x, v.y, v.z], i*3); }
      let idx = p.getIndices() ? Uint32Array.from(p.getIndices().getArray()) : Uint32Array.from({ length:a.getCount() }, (_, i) => i);
      if (idx.length > 1500) idx = MeshoptSimplifier.simplifySloppy ? MeshoptSimplifier.simplify(idx, P, 3, 1500, .05, ['LockBorder'])[0] : idx;
      let alb = .35; const t = p.getMaterial()?.getBaseColorTexture(); if (t){ const s = await sharp(Buffer.from(t.getImage())).removeAlpha().stats(); alb = lum(s.channels.map(c => (c.mean/255)**2.2)); }
      list.push({ P, idx, alb });
    } }
  models.set(name, list); return list;
}
const MATALB = { locker:.3, rust:.15, paintwood:.3, panel:.2, oldwood:.2, plaster:.5, ceramic:.75, plain:.8, steel:.5, black:.4, cloth:.7, velvet:.5, velvet2:.5, brass:.4, terrazzo:.4, tile:.6, concrete:.35, liquid:.1 };
for (const p of F.props){
  const M = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tiltX, p.rot, p.tiltZ, 'YXZ')), new THREE.Vector3(p.scale, p.scale, p.scale)), v = new THREE.Vector3();
  const put = (P, idx, alb) => { for (let i = 0; i < idx.length; i += 3){ for (let k = 0; k < 3; k++){ v.set(P[idx[i + k]*3], P[idx[i + k]*3 + 1], P[idx[i + k]*3 + 2]).applyMatrix4(M); tri.push(v.x, v.y, v.z); } tri.push(alb, 0); } };
  if (isProp(p.model)) for (const q of buildProp(p.model, p)){ if (q.mat === 'lamp') continue; const P = q.geo.attributes.position.array, c = q.geo.attributes.color.array; const alb = (q.mat.includes(':') ? .3 : MATALB[q.mat] ?? .4)*(q.mat.includes(':') ? 1 : lum([c[0], c[1], c[2]])); put(P, Uint32Array.from({ length:P.length/3 }, (_, i) => i), Math.min(.8, alb)); }
  else for (const m of await model(p.model)) put(m.P, m.idx, m.alb);
}
// a turma parada também faz sombra
if (F.turma){ detalhe(.5); const T = turmaParada(F), add = g => { g = g.toNonIndexed(); const P = g.attributes.position.array, c = g.attributes.color.array; for (let i = 0; i < P.length; i += 9){ for (let k = 0; k < 9; k++) tri.push(P[i + k]); tri.push(Math.min(.8, lum([c[i], c[i + 1], c[i + 2]])), 0); } }; add(T.geo); add(T.voce.geo); for (const h of T.cabecas) add(cabeca(h.c, h.pele, h.cabelo, h.t).scale(h.s, h.s, h.s).rotateY(h.yaw).translate(h.x, h.y, h.z)); }
// portas fechadas (as grades deixam a luz passar)
for (const d of F.doors) if (d.leaf && d.kind !== 'grille'){ const q = d.axis === 'z' ? [[d.u0, d.line], [d.u1, d.line]] : [[d.line, d.u0], [d.line, d.u1]], [a, b] = q; for (const t of [[a, 0, b, 0, b, d.h], [a, 0, b, d.h, a, d.h]]) tri.push(t[0][0], t[1], t[0][1], t[2][0], t[3], t[2][1], t[4][0], t[5], t[4][1], .3, 0); }
for (const c of F.pipes) for (let k = 0; k < 6; k++){ const A = new THREE.Vector3(...c.a), B = new THREE.Vector3(...c.b), d = B.clone().sub(A).normalize(), u = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = d.clone().cross(u).normalize(), t = s.clone().cross(d), P = (O, j) => { const a = j*Math.PI/3; return O.clone().addScaledVector(s, Math.cos(a)*c.r).addScaledVector(t, Math.sin(a)*c.r); }; const [p, q, r, w] = [P(A, k), P(A, k + 1), P(B, k), P(B, k + 1)]; for (const T of [[p, q, w], [p, w, r]]) tri.push(...T.flatMap(v => [v.x, v.y, v.z]), .2, 0); }
const ALB = { floor:.28, ceil:.6, wall:.5, jamb:.45 }, room = F.byKey, floorAlb = { branco:.8, terrazzo:.34, square:.5, parquet:.16, checker:.25, mosaic:.2, concrete:.24, oldwood:.14 };
const alb = q => { const r = room[q.room]; return q.kind === 'floor' ? floorAlb[r.floor] ?? .25 : q.kind === 'wall' ? ({ branco:.8, brick:.14, concrete:.3, tile:.6, panel:.22 }[r.wall] ?? lum(r.high)*.6 + lum(r.low)*.15) : ALB[q.kind]; };
for (const q of F.quads){ const p = (s, t) => [0, 1, 2].map(i => q.o[i] + q.u[i]*q.w*s + q.v[i]*q.h*t), a = p(0, 0), b = p(1, 0), c = p(1, 1), d = p(0, 1); for (const T of [[a, b, c], [a, c, d]]) tri.push(...T.flat(), alb(q), 1); }
/* cabeçalho em texto + dados em float32 */
const nums = [], push = (...a) => nums.push(...a), { nx, nz, ny } = probeDims(F);
push(tri.length/11, F.quads.length, F.lamps.length, L.size, nx, ny, nz, F.def.day ? -1 : F.def.moon, F.W, F.H);
for (const v of PROBE_Y) push(v);
for (const [i, q] of F.quads.entries()){ const c = L.charts[i]; push(...q.o, ...q.u, ...q.v, ...q.n, q.w, q.h, c.x, c.y, c.w, c.h); }
const KIND = { tube:0, bulb:1, safe:2, candle:3, luz:1 };
for (const l of F.lamps){ const g = l.group === '-' ? -1 : (l.group === 'E' ? 1 : 2) + (l.flick ? 2 : 0); push(l.x, l.y - (l.kind === 'tube' ? .12 : .05), l.z, KIND[l.kind], g, l.along === 'x' ? 1 : 0, l.h); }
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) push(F.roomOf((i + .5)/2, (j + .5)/2) ? 1 : 0);
fs.writeFileSync(out, Buffer.concat([Buffer.from(new Float32Array(nums).buffer), Buffer.from(new Float32Array(tri).buffer)]));
console.log(F.id, 'triângulos', tri.length/11, 'densidade', L.den.toFixed(1), 'lâmpadas', F.lamps.length);
