/* Monta um andar em 3D a partir da planta e cuida do que aparece em cada quadro. */
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/three/addons/libs/meshopt_decoder.module.js';
import { layoutCharts, chartUV, probeDims } from '../lightmap.js';
import { buildProp, propKey, isProp } from './props.js';
import { wallMaterial, brancoMaterial, floorMaterial, ceilMaterial, plainStruct, propMaterial, picMaterial, puddleMaterial, glbMaterial, lampMaterial, glassMaterial, SN, LN, VIS_W } from './materials.js';
import { picture } from './pictures.js';
import { loadImage } from './textures.js';
import { hashStr, clamp } from '../util.js';
import { Turma } from './turma.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4, UP = new V3(0, 1, 0);
export const SOL = [.42, .78, .46]; // de onde vem o sol da fotografia (igual em tools/bake/bake.cpp)
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const glbCache = new Map(), glbUsed = new Set(), MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
export const modelsBegin = () => glbUsed.clear();
export async function modelsFree(){ for (const [k, p] of glbCache) if (!glbUsed.has(k)) for (const { mat } of await p) for (const m of MAPS) mat[m]?.dispose(); }
export async function modelTextures(){ const l = new Set(); for (const k of glbUsed) for (const { mat } of await glbCache.get(k)) for (const m of MAPS) if (mat[m]) l.add(mat[m]); return l; }
export async function loadModel(name, texMax){
  const key = name + texMax; glbUsed.add(key); if (glbCache.has(key)) return glbCache.get(key);
  const p = loader.loadAsync('assets/models/' + name + '.glb').then(g => {
    const out = []; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry; 
      for (const k of MAPS){ const t = o.material[k]; if (t && t.image && t.image.width > texMax && !t.userData.small){ const c = document.createElement('canvas'), f = texMax/t.image.width; c.width = texMax; c.height = Math.max(1, t.image.height*f); c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image = c; t.userData.small = true; t.needsUpdate = true; } }
      out.push({ geo, mat:o.material, m:o.matrixWorld.clone() }); });
    return out; });
  glbCache.set(key, p); return p;
}
export const roomRect = (r, x, z) => r.r.find(q => x >= q[0] && x <= q[0] + q[2] && z >= q[1] && z <= q[1] + q[3]) || r.r[0];

export class WorldView {
  constructor(G, F){ this.G = G; this.F = F; this.scene = new THREE.Scene(); this.roomMeshes = new Map(F.rooms.map(r => [r.k, []])); this.batches = []; this.dispose_ = []; this.doorView = []; this.visible = new Set(); this.visKey = ''; }
  async build(onStep = () => {}){
    const { F, G } = this, { LU, lib } = G;
    await this.loadLight(); onStep(.15);
    this.mats = {}; this.structure(); onStep(.25);
    this.fittings(); await this.furniture(p => onStep(.25 + p*.45)); this.decals(); this.windows(); this.lamps(); this.pipes(); this.wallIndex(); if (F.turma){ this.gente = new Turma(this); await this.gente.build(); }
    if (F.def.day) this.sky(); await lib.ready(); onStep(.8);
  }
  // o céu é uma caixa só em cima do pátio. Um fundo claro em volta de tudo vazaria pelas emendas das paredes
  sky(){ for (const r of this.F.rooms) if (r.sky){ const b = r.box, g = this.track(new THREE.BoxGeometry(b.x1 - b.x0, 40, b.z1 - b.z0)), m = this.ceu = new THREE.Mesh(g, this.track(new THREE.MeshBasicMaterial({ side:THREE.BackSide }))); g.setIndex([...g.index.array].filter((_, i) => i < 18 || i >= 24)); m.position.set((b.x0 + b.x1)/2, r.h + 20, (b.z0 + b.z1)/2); this.scene.add(m); } }
  track(o){ this.dispose_.push(o); return o; }
  mat(key, make){ return this.mats[key] || (this.mats[key] = this.track(make())); }
  async loadLight(){
    const { F, G } = this, { LU } = G, img = await loadImage(`assets/light/${F.id}.webp`), t = this.track(new THREE.Texture(img)); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.flipY = false; t.needsUpdate = true; LU.tLM.value = t;
    // a imagem tem dois andares: em cima lua/sempre/energia, embaixo piscantes e oclusão. Sem flipY, v cresce para baixo.
    const p = await loadImage(`assets/light/${F.id}-sondas.png`), c = document.createElement('canvas'); c.width = p.width; c.height = p.height; const x = c.getContext('2d', { willReadFrequently:true }); x.drawImage(p, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
    const { nx, nz, ny } = probeDims(F), D = ny*6, buf = new Uint8Array(nx*nz*D*4); buf.set(d.subarray(0, buf.length));
    const t3 = this.track(new THREE.Data3DTexture(buf, nx, nz, D)); t3.minFilter = t3.magFilter = THREE.LinearFilter; t3.unpackAlignment = 1; t3.needsUpdate = true; LU.tProbe.value = t3; LU.uPD.value.set(F.W, 0, F.H, 0); this.probe = { buf, nx, nz, ny };
  }
  // luz pré-calculada num ponto, na CPU (monstros, mãos, itens na mão)
  sample(x, y, z, out){
    const { buf, nx, nz, ny } = this.probe, g = this.G.LU.uG.value, i = clamp(Math.floor(x*2), 0, nx - 1), j = clamp(Math.floor(z*2), 0, nz - 1), l = y < .5 ? 0 : y < 1.2 ? 1 : y < 2.1 ? 2 : 3;
    for (let f = 0; f < 3; f++){ const a = (((f*ny + l)*nz + j)*nx + i)*4, b = ((((3 + f)*ny + l)*nz + j)*nx + i)*4, q = k => (k/255)**2*4; out[f].set(0, 0, 0).addScaledVector(g[0], q(buf[a])).addScaledVector(g[1], q(buf[a + 1])).addScaledVector(g[2], q(buf[a + 2])).addScaledVector(g[3], q(buf[b])).addScaledVector(g[4], q(buf[b + 1])); }
    return out;
  }
  structure(){
    const { F, G } = this, { LU, lib } = G, L = layoutCharts(F.quads), by = new Map(), lin = c => new THREE.Color().setRGB(...c, THREE.SRGBColorSpace);
    F.quads.forEach((q, i) => {
      const r = F.byKey[q.room], m = q.kind === 'wall' ? 'wall:' + r.wall : q.kind === 'floor' ? 'floor:' + r.floor : q.kind === 'ceil' ? 'ceil:' + (r.wall === 'branco' ? 'branco' : r.wall === 'concrete' || r.wall === 'brick' ? 'cement' : 'forro') : 'jamb', k = q.room + '|' + m;
      if (!by.has(k)) by.set(k, { room:q.room, m, pos:[], nor:[], uv:[], lm:[], t:[], lo:[], hi:[], idx:[] });
      const b = by.get(k), n0 = b.pos.length/3, c = L.charts[i], lo = lin(r.low), hi = lin(r.high), sd = (hashStr(q.room + F.id) % 97)/97, H = r.h, nx = q.kind === 'floor' || q.kind === 'ceil' ? Math.max(1, Math.ceil(q.w/4)) : Math.max(1, Math.ceil(q.w/3));
      for (let b2 = 0; b2 <= 1; b2++) for (let a = 0; a <= nx; a++){ const s = a/nx, t = b2, p = [0, 1, 2].map(j => q.o[j] + q.u[j]*q.w*s + q.v[j]*q.h*t); b.pos.push(...p); b.nor.push(...q.n);
        if (q.kind === 'wall') b.uv.push(q.n[2] ? p[0]*q.u[0] : p[2]*q.u[2], p[1]); else if (q.kind === 'floor') b.uv.push(p[0], -p[2]); else if (q.kind === 'ceil') b.uv.push(p[0], p[2]); else b.uv.push(s*q.w, t*q.h);
        b.lm.push(...chartUV(c, s, t, L.size)); b.t.push(...q.u); b.lo.push(lo.r, lo.g, lo.b, H); b.hi.push(hi.r, hi.g, hi.b, sd); }
      const flip = new V3(...q.u).cross(new V3(...q.v)).dot(new V3(...q.n)) < 0;
      for (let a = 0; a < nx; a++){ const A = n0 + a, B = A + 1, C = A + nx + 1, D = C + 1; b.idx.push(...(flip ? [A, D, B, A, C, D] : [A, B, D, A, D, C])); }
    });
    for (const b of by.values()){
      const g = this.track(new THREE.BufferGeometry()), at = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); at('position', b.pos, 3); at('normal', b.nor, 3); at('uv', b.uv, 2); at('aLM', b.lm, 2); at('aT', b.t, 3); at('aLow', b.lo, 4); at('aHigh', b.hi, 4); g.setIndex(b.idx);
      const [kind, n] = b.m.split(':'), mat = this.mat(n === 'branco' ? n : b.m, () => n === 'branco' ? brancoMaterial(LU) : kind === 'wall' ? wallMaterial(LU, lib, n) : kind === 'floor' ? floorMaterial(LU, lib, n) : kind === 'ceil' ? ceilMaterial(LU, lib, n) : plainStruct(LU));
      const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.castShadow = kind === 'wall' || kind === 'jamb'; mesh.userData.kind = kind; this.scene.add(mesh); this.roomMeshes.get(b.room).push(mesh);
    }
  }
  // malha solta num lugar fixo: some junto com a sala
  fixed(geo, mat, room, box, o = {}){ const n = geo.attributes.position.count, a = new Float32Array(n*4); for (let i = 0; i < n; i++) a.set(box, i*4); geo.setAttribute('aBox', new THREE.BufferAttribute(a, 4)); const m = new THREE.Mesh(this.track(geo), mat); m.castShadow = o.shadow !== false; m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); this.roomMeshes.get(room).push(m); return m; }
  glb(m){ return glbMaterial(this.G.LU, m); }
  propMat(mat, defs){ const { LU, lib } = this.G;
    if (mat.startsWith('pic:')) return this.mat(mat + JSON.stringify(defs || 0), () => { const id = mat.slice(4), pr = id.startsWith('photo') || id.startsWith('portrait') || id.startsWith('print'); return picMaterial(LU, picture(id), { rough:pr ? .22 : id.startsWith('board') ? .7 : .8, defs }); });
    if (mat.startsWith('mirror:')) return this.mat('mirror', () => this.G.mirrorMaterial());
    return this.mat('p:' + mat + JSON.stringify(defs || 0), () => propMaterial(LU, lib, mat, defs)); }
  // lote de instâncias: guarda todas e desenha só as das salas visíveis
  batch(geo, mat, list, o = {}){
    const g = o.shared ? geo : geo.clone ? new THREE.BufferGeometry().copy(geo) : geo, n = list.length, im = new THREE.InstancedMesh(g, mat, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = o.shadow !== false; im.receiveShadow = true; im.count = 0;
    const box = new THREE.InstancedBufferAttribute(new Float32Array(n*4), 4); g.setAttribute('aBox', box); let lamp = null; if (o.lamp){ lamp = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aLamp', lamp); }
    const b = { im, list, box, lamp, order:o.order }; if (o.order) im.renderOrder = o.order; this.batches.push(b); this.track(g); this.scene.add(im); return b;
  }
  rectOf(room, x, z){ const r = this.F.byKey[room], q = roomRect(r, x, z); return [q[0], q[1], q[0] + q[2], q[1] + q[3]]; }
  pack(b){ let n = 0; for (const it of b.list){ if (it.hide || (it.rooms ? !it.rooms.some(r => this.visible.has(r)) : !this.visible.has(it.room))) continue; b.im.setMatrixAt(n, it.m); b.box.setXYZW(n, ...it.box); if (b.lamp) b.lamp.setX(n, it.lamp); n++; } b.im.count = n; b.im.instanceMatrix.needsUpdate = true; b.box.needsUpdate = true; if (b.lamp) b.lamp.needsUpdate = true; b.im.visible = n > 0; }
  async furniture(step){
    const { F, G } = this, groups = new Map();
    for (const p of F.props){
      const k = isProp(p.model) ? propKey(p.model, p) : p.model; if (!groups.has(k)) groups.set(k, { p, list:[] });
      const m = new M4().compose(new V3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tiltX, p.rot, p.tiltZ, 'YXZ')), new V3(p.scale, p.scale, p.scale)); groups.get(k).list.push({ m, room:p.room, box:this.rectOf(p.room, p.x, p.z), prop:p });
    }
    let done = 0; const all = [...groups.values()], small = p => p.on && p.box.y1 - p.box.y0 < .2;
    await Promise.all(all.map(async ({ p, list }) => {
      if (isProp(p.model)) for (const part of buildProp(p.model, p)) this.batch(part.geo, this.propMat(part.mat), list, { shadow:!small(p) && !part.mat.startsWith('pic:') });
      else for (const part of await loadModel(p.model, G.texMax)){ const id = new M4().equals(part.m); const mat = this.mat('glb:' + part.mat.uuid, () => glbMaterial(G.LU, part.mat)); this.batch(part.geo, mat, id ? list : list.map(l => ({ ...l, m:l.m.clone().multiply(part.m) })), { shadow:!small(p) }); }
      step(++done/all.length);
    }));
  }
  // portas, batentes, rodapés
  fittings(){
    const { F } = this, frames = new Map(), leaves = new Map(), add = (map, key, make, it) => { if (!map.has(key)) map.set(key, { make, list:[] }); map.get(key).list.push(it); };
    for (const d of F.doors){
      const rot = d.axis === 'z' ? 0 : Math.PI/2, rooms = [d.a, d.b].filter(Boolean), box = this.rectOf(d.a, d.x, d.z), big = [box[0] - .5, box[1] - .5, box[2] + .5, box[3] + .5], w = d.w, m = new M4().makeRotationY(rot).setPosition(d.x, 0, d.z);
      const fk = d.kind === 'open' ? 'arch' : 'doorframe', o = { w, h:d.kind === 'open' ? 2.6 : d.h, kind:d.kind }; add(frames, propKey(fk, o), () => buildProp(fk, o), { m, rooms, box:big });
      if (!d.leaf) continue;
      const two = w >= 2, lw = (w - .11)/(two ? 2 : 1) - .004, lo = { w:lw, h:d.h - .055, kind:d.kind }, V = { d, leaves:[], angle:0 }; this.doorView.push(V);
      for (const s of two ? [0, 1] : [0]){ const it = { m:new M4(), rooms, box:big }; V.leaves.push({ it, s, lw }); add(leaves, propKey('leaf', lo), () => buildProp('leaf', lo), it); }
      this.poseDoor(V);
    }
    for (const g of [...frames.values(), ...leaves.values()]) for (const part of g.make()){ const b = this.batch(part.geo, this.propMat(part.mat), g.list); if ([...leaves.values()].includes(g)) (this.leafBatches ||= []).push(b); }
    // rodapé: uma tirinha por parede, junto por sala
    const by = new Map(); for (const t of F.trims){ const h = .09, dp = .014, len = t.u1 - t.u0, g = new THREE.BoxGeometry(t.axis === 'z' ? len : dp, h, t.axis === 'z' ? dp : len).toNonIndexed(), c = t.plane + t.side*dp/2, m = (t.u0 + t.u1)/2; g.translate(t.axis === 'z' ? m : c, h/2, t.axis === 'z' ? c : m); { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) > .5) t.axis === 'z' ? N.setXYZ(i, 0, 0, t.side) : N.setXYZ(i, t.side, 0, 0); } // a quina de cima tem 1 cm: luz de tampo de mesa vira um risco branco

      const n = g.attributes.position.count, b = this.rectOf(t.room, t.axis === 'z' ? m : c, t.axis === 'z' ? c : m), bx = new Float32Array(n*4), col = new Float32Array(n*3), dark = ['library', 'gallery', 'reading', 'principal', 'auditorium', 'studio'].includes(F.byKey[t.room].type); for (let i = 0; i < n; i++){ bx.set(b, i*4); col.set(dark ? [.05, .025, .014] : [.10, .09, .075], i*3); } g.setAttribute('aBox', new THREE.BufferAttribute(bx, 4)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (!by.has(t.room)) by.set(t.room, []); by.get(t.room).push(g); }
    for (const [room, list] of by){ const g = this.track(mergeGeometries(list)), m = new THREE.Mesh(g, this.propMat('panel')); m.receiveShadow = true; this.scene.add(m); this.roomMeshes.get(room).push(m); }
  }
  poseDoor(V){ const { d } = V; for (const { it, s, lw } of V.leaves){ const a = V.angle*(s ? -1 : 1), hx = (s ? 1 : -1)*(d.w/2 - .055), q = new M4().makeRotationY(a + (s ? Math.PI : 0)); q.setPosition(hx, .004, 0); it.m.makeRotationY(d.axis === 'z' ? 0 : Math.PI/2).setPosition(d.x, 0, d.z).multiply(q); } }
  updateDoors(dt){ let ch = false; for (const V of this.doorView){ const want = V.d.open ? (V.d.swing || 1)*1.5 : 0; if (Math.abs(V.angle - want) < .002){ if (V.angle !== want){ V.angle = want; ch = true; this.poseDoor(V); } continue; } const k = V.d.slam ? 14 : 4.2; V.angle += (want - V.angle)*(1 - Math.exp(-k*dt)); this.poseDoor(V); ch = true; } if (ch){ for (const b of this.leafBatches) this.pack(b); } return ch; }
  decals(){
    const { F, G } = this, groups = new Map(), S = { paper:'paper', scrawl:'scrawl', leak:'leak', poster:'poster', leaves:'leaves', puddle:'puddle' };
    F.decals.forEach((d, i) => { const id = d.kind === 'paper' ? 'paper:' + (i % 3 === 1 ? 2 : 0) : d.kind === 'poster' || d.kind === 'scrawl' ? d.kind + ':' + d.data : S[d.kind]; if (!groups.has(id)) groups.set(id, []);
      const m = new M4(); if (d.floor) m.compose(new V3(d.x, d.y, d.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2, 0, d.rot)), new V3(d.w, d.h, 1)); else m.compose(new V3(d.x, d.y, d.z), new THREE.Quaternion().setFromAxisAngle(UP, d.rot), new V3(d.w, d.h, 1)); groups.get(id).push({ m, room:d.room, box:this.rectOf(d.room, d.x, d.z) }); });
    const pg = () => { const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3)); return g; };
    for (const [id, list] of groups){ let mat;
      if (id === 'puddle') mat = this.mat(id, () => puddleMaterial(G.LU, picture('danger')));
      else mat = this.mat('d:' + id, () => picMaterial(G.LU, picture(id), { alpha:!id.startsWith('paper') && !id.startsWith('poster'), rough:id.startsWith('poster') ? .5 : .85 }));
      this.batch(pg(), mat, list, { shadow:false, order:id.startsWith('paper') ? 0 : 2 }); }
  }
  windows(){
    const { F, G } = this, frames = new Map(), glass = [], shafts = [];
    for (const w of F.windows){ const c = (w.u0 + w.u1)/2, W = w.u1 - w.u0, H = w.y1 - w.y0, o = { w:+W.toFixed(2), h:+H.toFixed(2) }, k = propKey('window', o), rot = w.axis === 'z' ? (w.side > 0 ? 0 : Math.PI) : (w.side > 0 ? Math.PI/2 : -Math.PI/2), x = w.axis === 'z' ? c : w.line, z = w.axis === 'z' ? w.line : c, box = this.rectOf(w.room, w.axis === 'z' ? c : w.line + w.side*.3, w.axis === 'z' ? w.line + w.side*.3 : c), m = new M4().makeRotationY(rot).setPosition(x, w.y0, z);
      if (!frames.has(k)) frames.set(k, { o, list:[] }); frames.get(k).list.push({ m, room:w.room, box }); glass.push({ m:new M4().makeRotationY(rot).setPosition(x, w.y0 + H/2, z).multiply(new M4().makeScale(W, H, 1)), room:w.room, box }); shafts.push({ w, x, z, W, H, box }); }
    for (const { o, list } of frames.values()) for (const part of buildProp('window', o)) this.batch(part.geo, this.propMat(part.mat), list);
    if (glass.length){ this.glass = this.mat('glass', () => glassMaterial(G.LU)); const b = this.batch(new THREE.PlaneGeometry(1, 1), this.glass, glass, { shadow:false }); b.im.receiveShadow = false; }
    // feixes de luar com poeira: prisma inclinado saindo de cada janela que pega a lua
    const pos = [], a = [], idx = [], add = (dir, k0) => { for (const s of shafts){ const { w } = s, n = w.axis === 'z' ? [0, w.side] : [w.side, 0], into = -(dir[0]*n[0] + dir[2]*n[1]); if (into < .2) continue;
        const L = Math.min(6.5, s.w.y1/dir[1]), slices = 5; for (let k = 0; k < slices; k++){ const y = w.y0 + s.H*(k + .5)/slices, base = pos.length/3, q = (u, t) => { const p = [w.axis === 'z' ? u : w.line, y, w.axis === 'z' ? w.line : u]; return [p[0] - dir[0]*t, p[1] - dir[1]*t, p[2] - dir[2]*t]; }; const len = Math.min(L, y/dir[1]); pos.push(...q(w.u0, 0), ...q(w.u1, 0), ...q(w.u0, len), ...q(w.u1, len)); a.push(0, 0, k0, 1, 0, k0, 0, 1, k0, 1, 1, k0); idx.push(base, base + 1, base + 3, base, base + 3, base + 2); } } };
    const nrm = v => { const l = Math.hypot(...v); return v.map(x => x/l); }; if (F.def.moon && G.q.shafts){ add(nrm([-.46, .62, -.64]), 1); add(nrm([.52, .6, .61]), .42); } if (F.def.day && G.q.shafts) add(nrm(SOL), 1.6);
    if (pos.length){ const g = this.track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx);
      const m = this.track(new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, uniforms:{ uC:{ value:G.LU.uG.value[0] }, tNoise:G.LU.tNoise, uTime:G.LU.uTime }, vertexShader:'attribute vec3 aS; varying vec3 vS; varying vec3 vW; void main(){ vS = aS; vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }', fragmentShader:'varying vec3 vS; varying vec3 vW; uniform vec3 uC; uniform sampler2D tNoise; uniform float uTime; void main(){ float d = texture2D(tNoise, vW.xz*.18 + vec2(uTime*.006, vW.y*.2)).r*.8 + texture2D(tNoise, vW.xy*.5 - uTime*.01).g*.4; float e = smoothstep(0., .18, vS.x)*smoothstep(1., .82, vS.x)*pow(1. - vS.y, 1.3); float bars = .75 + .25*step(.12, fract(vS.x*4.)); float n = smoothstep(.3, 1.6, distance(cameraPosition, vW)); gl_FragColor = vec4(uC*vS.z*e*d*bars*n*.030, 1.); }' })); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; this.scene.add(mesh); this.shafts = mesh; }
  }
  lamps(){
    const { F, G } = this, by = new Map(), GI = l => l.group === '-' ? 5 : (l.group === 'E' ? 1 : 2) + (l.flick ? 2 : 0); this.uEm = { value:Array.from({ length:6 }, () => new V3()) };
    for (const l of F.lamps){ if (l.kind === 'luz'){ l.g = 5; continue; } const drop = l.kind === 'candle' ? 0 : +(l.h - l.y).toFixed(2), o = l.kind === 'tube' ? {} : { drop:Math.max(0, drop - (l.kind === 'safe' ? .08 : 0)) }, k = propKey(l.kind, o); if (!by.has(k)) by.set(k, { l, o, list:[] }); const m = new M4().makeRotationY(l.kind === 'tube' && l.along === 'z' ? Math.PI/2 : 0).setPosition(l.x, l.kind === 'tube' ? l.h : l.y, l.z); by.get(k).list.push({ m, room:l.room, box:this.rectOf(l.room, l.x, l.z), lamp:GI(l) }); l.g = GI(l); }
    for (const { l, o, list } of by.values()) for (const part of buildProp(l.kind, o)) this.batch(part.geo, part.mat === 'lamp' ? this.mat('lamp', () => lampMaterial(G.LU, this.uEm)) : this.propMat(part.mat), list, { shadow:false, lamp:part.mat === 'lamp' });
  }
  pipes(){ const { F } = this; if (!F.pipes.length) return; const gs = []; for (const p of F.pipes){ const a = new V3(...p.a), b = new V3(...p.b), len = a.distanceTo(b), g = new THREE.CylinderGeometry(p.r, p.r, len, 12, Math.max(1, Math.round(len/2))).toNonIndexed(); const col = new Float32Array(g.attributes.position.count*3).fill(.32), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i)*p.r*6.28, uv.getY(i)*len); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.applyMatrix4(new M4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), new V3(1, 1, 1))); gs.push(g);
      for (let t = 1; t < len; t += 2.2){ const c = new THREE.CylinderGeometry(p.r*1.35, p.r*1.35, .05, 12).toNonIndexed(); c.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count*3).fill(.22), 3)); c.applyMatrix4(new M4().compose(a.clone().lerp(b, t/len), new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), new V3(1, 1, 1))); gs.push(c); } }
    const g = this.track(mergeGeometries(gs)), n = g.attributes.position.count, bx = new Float32Array(n*4); for (let i = 0; i < n; i++) bx.set([0, 0, F.W, F.H], i*4); g.setAttribute('aBox', new THREE.BufferAttribute(bx, 4)); const m = new THREE.Mesh(g, this.propMat('rust')); m.castShadow = m.receiveShadow = true; this.scene.add(m); }

  /* ---------- salas visíveis: recorte por portas, em 2D ---------- */
  updateVisible(cx, cz, yaw, fov){
    const { F } = this, seen = new Set(), start = F.roomOf(cx, cz); if (!start) return;
    const half = fov/2 + .12, pass = V => V.kind === 'open' || V.open || V.kind === 'grille' || (V.view && Math.abs(V.view.angle) > .01);
    if (!this.linked){ for (const v of this.doorView) v.d.view = v; this.linked = true; }
    const rel = (x, z) => { let a = Math.atan2(-(x - cx), -(z - cz)) - yaw; while (a > Math.PI) a -= 2*Math.PI; while (a < -Math.PI) a += 2*Math.PI; return a; };
    const visit = (k, a0, a1, depth, used) => { seen.add(k); if (depth > 9) return; for (const d of F.doors){ if (d.b == null || used.has(d.i) || (d.a !== k && d.b !== k) || !pass(d)) continue;
        const other = d.a === k ? d.b : d.a, near = Math.abs(d.axis === 'z' ? cz - d.line : cx - d.line) < .45 && (d.axis === 'z' ? cx > d.u0 - .4 && cx < d.u1 + .4 : cz > d.u0 - .4 && cz < d.u1 + .4); let b0 = a0, b1 = a1;
        if (!near){ let p = d.axis === 'z' ? rel(d.u0, d.line) : rel(d.line, d.u0), q = d.axis === 'z' ? rel(d.u1, d.line) : rel(d.line, d.u1); if (Math.abs(p - q) > Math.PI) continue; if (p > q) [p, q] = [q, p]; b0 = Math.max(a0, p); b1 = Math.min(a1, q); if (b0 >= b1) continue; }
        used.add(d.i); visit(other, b0, b1, depth + 1, used); used.delete(d.i); } };
    visit(start.k, -half, half, 0, new Set());
    const key = [...seen].sort().join(''); if (key === this.visKey) return; this.visKey = key; this.visible = seen;
    for (const [k, list] of this.roomMeshes) for (const m of list) m.visible = seen.has(k); for (const b of this.batches) this.pack(b);
  }
  /* ---------- sombra das luzes móveis: distância até a parede em cada direção ---------- */
  wallIndex(){ const { F } = this; this.tall = F.colliderIndex.map(l => l.filter(c => c.y1 > 1.7 && c.y0 < .8)); this.vis = new Float32Array(VIS_W*LN).fill(99); const t = this.track(new THREE.DataTexture(this.vis, VIS_W, LN, THREE.RedFormat, THREE.FloatType)); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; this.G.LU.tVis.value = t; this.visT = t; }
  castVis(i, x, z, range){ const { F, vis, tall } = this, doors = F.doors.filter(d => !d.open && d.kind !== 'grille' && d.leaf && Math.hypot(d.x - x, d.z - z) < range + 2);
    for (let k = 0; k < VIS_W; k++){ const a = ((k + .5)/VIS_W - .5)*Math.PI*2, dx = Math.cos(a), dz = Math.sin(a); let best = range; const hit = (x0, x1, z0, z1) => { let t0 = 0, t1 = best; if (Math.abs(dx) < 1e-6){ if (x < x0 || x > x1) return; } else { let p = (x0 - x)/dx, q = (x1 - x)/dx; if (p > q){ const t = p; p = q; q = t; } if (p > t0) t0 = p; if (q < t1) t1 = q; } if (Math.abs(dz) < 1e-6){ if (z < z0 || z > z1) return; } else { let p = (z0 - z)/dz, q = (z1 - z)/dz; if (p > q){ const t = p; p = q; q = t; } if (p > t0) t0 = p; if (q < t1) t1 = q; } if (t0 <= t1 && t0 > .02) best = t0; };
      for (const d of doors) d.axis === 'z' ? hit(d.u0, d.u1, d.line - .03, d.line + .03) : hit(d.line - .03, d.line + .03, d.u0, d.u1);
      let cx = Math.floor(x), cz = Math.floor(z), t = 0; const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(1/(dx || 1e-9)), iz = Math.abs(1/(dz || 1e-9)); let tx = (dx > 0 ? cx + 1 - x : x - cx)*ix, tz = (dz > 0 ? cz + 1 - z : z - cz)*iz;
      while (t < best && cx >= 0 && cz >= 0 && cx < F.W && cz < F.H){ for (const c of tall[cz*F.W + cx]) hit(c.x0, c.x1, c.z0, c.z1); if (tx < tz){ t = tx; tx += ix; cx += sx; } else { t = tz; tz += iz; cz += sz; } }
      vis[i*VIS_W + k] = best; }
    this.visT.needsUpdate = true; }
  // lâmpadas mais próximas, para o brilho no piso e nos metais
  nearLamps(cx, cz, on){
    const LU = this.G.LU, list = []; for (const l of this.F.lamps){ if (l.g === 5 || !this.visible.has(l.room)) continue; const d = Math.hypot(l.x - cx, l.z - cz); if (d < 24) list.push([d, l]); } list.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < SN; i++){ const L = list[i]?.[1], e = L && on[L.g]; if (!L || e.x + e.y + e.z < .001){ LU.uSC.value[i].set(0, 0, 0, 0); LU.uSP.value[i].w = 0; continue; } const p = L.kind === 'tube' ? 1.5 : L.kind === 'bulb' ? 1.1 : .5; LU.uSP.value[i].set(L.x, L.y - .05, L.z, 1); LU.uSC.value[i].set(e.x*p, e.y*p, e.z*p, L.kind === 'tube' ? (L.along === 'x' ? .6 : -.6) : .001); const r = this.F.byKey[L.room], q = roomRect(r, L.x, L.z); LU.uSB.value[i].set(q[0] - .1, q[1] - .1, q[0] + q[2] + .1, q[1] + q[3] + .1); }
  }
  dispose(){ for (const o of this.dispose_) o.dispose?.(); this.scene.clear(); }
}
