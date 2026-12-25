/* A turma do 3º B na fotografia: vinte e um na arquibancada, oito que andam, e o recorte de quem falta.
   Nenhuma cabeça se mexe enquanto você olha. Quando você olha de novo, estão todas viradas para você. */
import * as THREE from 'three';
import { corpo, cabeca, quem, turmaParada, detalhe } from './gente.js';
import { loadModel } from './world.js';
import { clamp, angDiff } from '../util.js';
const V3 = THREE.Vector3, M4 = THREE.Matrix4, E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), POSES = 8;
export class Turma {
  constructor(world){ this.w = world; this.t = 0; }
  async build(){
    const w = this.w, F = w.F, q = w.G.qName; detalhe(q === 'alta' ? 1 : q === 'media' ? .75 : .55); const pano = w.propMat('cloth'), box = w.rectOf('J', F.turma[0].x, F.turma[0].z), T = turmaParada(F), I = () => new M4();
    w.fixed(T.geo, pano, 'J', box);
    this.papel = w.track(new THREE.MeshBasicMaterial({ color:0xffffff })); this.recorte = T.voce; w.fixed(T.voce.geo, this.papel, 'J', box, { shadow:false });
    // cabeças: um lote por tipo, da arquibancada e dos que andam
    this.heads = T.cabecas.map(h => ({ ...h, it:{ m:I(), room:'J', box }, p:h.p0 })); this.andam = Array.from({ length:F.def.parados.posts.length }, (_, i) => ({ i, w:quem(i % 4), it:{ m:I(), room:'J', box, hide:true }, h:{ m:I(), room:'J', box, hide:true }, s:{ m:I(), room:'J', box, hide:true }, pose:-1, yaw:0, p:0 }));
    this.hb = new Map(); for (let t = 0; t < 7; t++){ const l = [...this.heads.filter(h => h.t === t).map(h => h.it), ...this.andam.filter(a => a.w.t === t).map(a => a.h)]; if (l.length){ const k = quem(t); this.hb.set(t, w.batch(cabeca(k.c, k.pele, k.cabelo, t), pano, l, { shared:true })); } }
    // corpos dos que andam: todas as poses prontas antes de começar
    this.bb = new Map(); this.neck = new Map(); for (let t = 0; t < 4; t++) for (let p = 0; p < POSES; p++){ const k = quem(t), B = corpo(k.g, p, k.pele, t); this.neck.set(t*10 + p, B); const b = w.batch(B.geo, pano, this.andam.filter(a => a.w.t === t).map(a => a.it), { shared:true }); b.all = b.list; b.list = []; this.bb.set(t*10 + p, b); if (p % 3 === 2) await 0; }
    const sg = new THREE.PlaneGeometry(1.05, .95).rotateX(-Math.PI/2), sm = w.track(new THREE.ShaderMaterial({ transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2, vertexShader:'varying vec2 u; void main(){ u = uv*2. - 1.; gl_Position = projectionMatrix*viewMatrix*instanceMatrix*vec4(position, 1.); }', fragmentShader:'varying vec2 u; void main(){ float r = length(u); gl_FragColor = vec4(0., 0., 0., .52*pow(max(0., 1. - r), 1.4)); }' }));
    this.sb = w.batch(sg, sm, this.andam.map(a => a.s), { shared:true, shadow:false, order:2 });
    // a bola e as folhas paradas no ar
    const bola = F.soltos.filter(s => s.tipo === 'football'), folha = F.soltos.filter(s => s.tipo === 'folha'), it = (s, k = 1) => ({ m:I().compose(new V3(s.x, s.y, s.z), E(...s.r), new V3(k, k, k)), room:'J', box });
    for (const p of await loadModel('football', w.G.texMax)) w.batch(p.geo, w.mat('glb:' + p.mat.uuid, () => w.glb(p.mat)), bola.map(s => { const o = it(s); o.m.multiply(p.m); return o; }));
    const g = new THREE.PlaneGeometry(.075, .13, 4, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++){ const v = P.getY(i)/.13 + .5, k = Math.sin(Math.min(1, v*1.08)*Math.PI)**.7; P.setX(i, P.getX(i)*k); P.setZ(i, Math.abs(P.getX(i))*.35 + Math.sin(v*2.6)*.018); } g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count*3).map((_, i) => [.30, .19, .07][i % 3]), 3)); w.batch(g, w.propMat('velvet2'), folha.map(s => it(s, .8 + (s.y % .5))));
  }
  // vê o ponto? (só o ângulo da câmera: parede não importa, porque virar atrás da parede não estraga nada)
  naVista(c, half, x, z){ const dx = x - c.position.x, dz = z - c.position.z; return Math.abs(angDiff(c.rotation.y, Math.atan2(-dx, -dz))) < half + Math.min(.6, .5/Math.max(.3, Math.hypot(dx, dz))); }
  frame(dt, list, cam, hf, time){
    const w = this.w, half = Math.min(1.5, hf/2 + .06), cx = cam.position.x, cy = cam.position.y, cz = cam.position.z; this.t = time; const mira = (h, x, y, z, base) => { const d = Math.hypot(cx - x, cz - z); return [clamp(angDiff(base, Math.atan2(cx - x, cz - z)), -1.25, 1.25), clamp(-Math.atan2(cy - y, Math.max(.5, d)), -.42, .38)]; };
    let mexeu = !this.pronto; this.pronto = 1;
    if (w.visible.has('J') || mexeu || dt > .2) for (const h of this.heads){ if (this.on && !this.naVista(cam, half, h.x, h.z)){ const [a, p] = mira(h, h.x, h.y, h.z, h.y0); if (Math.abs(h.y0 + a - h.yaw) > .02 || Math.abs(p - h.p) > .02){ h.yaw = h.y0 + a; h.p = p; mexeu = true; h.sujo = 1; } } if (h.sujo !== 0){ h.it.m.compose(new V3(h.x, h.y, h.z), E(h.p, h.yaw, 0), new V3(h.s, h.s, h.s)); h.sujo = 0; } }
    const muda = new Set(); for (const a of this.andam){ const e = list?.[a.i]; if (!e){ if (!a.it.hide){ a.it.hide = a.h.hide = a.s.hide = true; mexeu = true; muda.add(a.k); } continue; }
      const B = this.neck.get(a.w.t*10 + e.pose), vis = this.naVista(cam, half, e.x, e.z), y = e.y || 0; if (a.x === e.x && a.z === e.z && a.yaw === e.yaw && a.pose === e.pose && !a.it.hide && (vis || !e.awake)) continue;
      const k = a.w.t*10 + e.pose, m = new M4().compose(new V3(e.x, y, e.z), E(0, e.yaw, 0), new V3(1, 1, 1)), n = new V3(...B.pescoco).applyMatrix4(m), room = w.F.roomOf(e.x, e.z)?.k || a.it.room, box = w.rectOf(room, e.x, e.z); let [ya, p] = e.awake ? mira(a, n.x, n.y, n.z, e.yaw) : [0, 0]; if (e.pose >= 3) ya *= .9;
      a.it.m.copy(m); a.h.m.compose(n, E(p + B.tilt*.4, e.yaw + ya, 0), new V3(1, 1, 1)); a.s.m.makeTranslation(e.x, y + .006, e.z); for (const o of [a.it, a.h, a.s]){ o.room = room; o.box = box; o.hide = false; }
      if (a.k !== k){ if (a.k != null){ this.bb.get(a.k).list = this.bb.get(a.k).list.filter(q => q !== a.it); muda.add(a.k); } this.bb.get(k).list.push(a.it); a.k = k; } muda.add(k); Object.assign(a, { x:e.x, z:e.z, yaw:e.yaw, pose:e.pose }); mexeu = true; }
    for (const k of muda) if (k != null) w.pack(this.bb.get(k)); if (mexeu){ for (const b of this.hb.values()) w.pack(b); w.pack(this.sb); }
    this.on = 1; const G = w.G, d = G.day, f = this.aceso ? 1.5 + .25*Math.sin(time*1.7) : 0; this.papel.color.setRGB(Math.max(d*1.12, f), Math.max(d*1.08, f*.97), Math.max(d*.98, f*.88));
  }
}
