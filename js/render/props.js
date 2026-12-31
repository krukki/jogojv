/* Objetos feitos em código. Só geometria (Three.js sem tela), então serve também para o programa
   que pré-calcula a luz. Cada objeto = lista de peças { geo, mat }. Frente = +z, medidas em metros.
   mat com ':' (ex.: 'pic:photo:3') é uma imagem desenhada na hora em js/render/pictures.js. */
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../../vendor/three/addons/geometries/RoundedBoxGeometry.js';

import { CABINE } from '../propdims.js';
const PI = Math.PI, V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// tamanho real (m) de uma repetição de cada textura
export const TILE = { locker:1, rust:1, paintwood:.76, panel:2.1, oldwood:3, plaster:2, brick:2, concrete:2, tile:1.27, terrazzo:2, plain:1 };

class Kit {
  constructor(){ this.parts = []; }
  add(geo, mat, color = 0xffffff, m){
    if (geo.index) geo = geo.toNonIndexed();
    if (m) geo.applyMatrix4(m);
    const n = geo.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n*3);
    for (let i = 0; i < n; i++){ col[i*3] = c.r; col[i*3 + 1] = c.g; col[i*3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!mat.includes(':')) boxUV(geo, TILE[mat] || 1, mat === 'paintwood' || mat === 'oldwood' || mat === 'panel');
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    this.parts.push({ geo, mat }); return this;
  }
  mat4(x, y, z, rx = 0, ry = 0, rz = 0){ return new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1)); }
  // caixa centrada em x,z e apoiada em y
  box(w, h, d, x, y, z, mat, color, r = [0, 0, 0], bev = .006){
    const g = Math.min(w, h, d) > .02 && bev ? new RoundedBoxGeometry(w, h, d, 1, Math.min(bev, Math.min(w, h, d)/3)) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, mat, color, this.mat4(x, y + h/2, z, ...r));
  }
  cyl(r0, r1, h, x, y, z, mat, color, r = [0, 0, 0], seg = 14, open = false){ return this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), mat, color, this.mat4(x, y + h/2, z, ...r)); }
  lathe(pts, x, y, z, mat, color, seg = 24, sx = 1, sz = 1){ const g = new THREE.LatheGeometry(pts.map(p => V2(p[0], p[1])), seg); g.scale(sx, 1, sz); g.computeVertexNormals(); return this.add(g, mat, color, this.mat4(x, y, z)); }
  tube(pts, r, mat, color, seg = 24, rs = 8, closed = false){ return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), closed), seg, r, rs, closed), mat, color); }
  sphere(r, x, y, z, mat, color, sy = 1, seg = 16){ const g = new THREE.SphereGeometry(r, seg, Math.ceil(seg*.7)); g.scale(1, sy, 1); return this.add(g, mat, color, this.mat4(x, y, z)); }
  // plano com imagem: UV 0..1
  pic(w, h, x, y, z, mat, r = [0, 0, 0], color){ return this.add(new THREE.PlaneGeometry(w, h), mat, color, this.mat4(x, y, z, ...r)); }
  frame(w, h, t, d, x, y, z, mat, color){ // moldura retangular centrada em x,y
    this.box(w, t, d, x, y + h/2 - t, z, mat, color, undefined, .003); this.box(w, t, d, x, y - h/2, z, mat, color, undefined, .003);
    this.box(t, h - 2*t, d, x - w/2 + t/2, y - h/2 + t, z, mat, color, undefined, .003); return this.box(t, h - 2*t, d, x + w/2 - t/2, y - h/2 + t, z, mat, color, undefined, .003);
  }
  // tecido: plano dobrado em ondas
  cloth(w, h, x, y, z, mat, color, waves = 6, amp = .05, sx = 24, sy = 6, flare = .3){
    const g = new THREE.PlaneGeometry(w, h, sx, sy), p = g.attributes.position;
    for (let i = 0; i < p.count; i++){ const u = p.getX(i)/w, v = .5 - p.getY(i)/h; p.setZ(i, Math.sin(u*waves*PI*2 + Math.sin(u*9)*.6)*amp*(1 - flare + flare*v*2)); }
    g.computeVertexNormals(); return this.add(g, mat, color, this.mat4(x, y + h/2, z));
  }
  done(){
    const by = new Map(); for (const p of this.parts){ if (!by.has(p.mat)) by.set(p.mat, []); by.get(p.mat).push(p.geo); }
    return [...by].map(([mat, list]) => ({ mat, geo:list.length > 1 ? mergeGeometries(list) : list[0] }));
  }
}
// projeta a textura na escala real, face por face
export function boxUV(geo, tile, wood){ // na madeira, o veio acompanha o lado comprido da peça
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count*2); geo.computeBoundingBox(); const b = geo.boundingBox, sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z;
  for (let i = 0; i < p.count; i += 3){
    let nx = 0, ny = 0, nz = 0; for (let k = 0; k < 3; k++){ nx += n.getX(i + k); ny += n.getY(i + k); nz += n.getZ(i + k); }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (let k = 0; k < 3; k++){ const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k), j = (i + k)*2;
      if (ay >= ax && ay >= az){ uv[j] = x/tile; uv[j + 1] = -z/tile; } else if (ax >= az){ uv[j] = (nx > 0 ? -z : z)/tile; uv[j + 1] = y/tile; } else { uv[j] = (nz > 0 ? x : -x)/tile; uv[j + 1] = y/tile; }
      if (wood && (ay >= ax && ay >= az ? sz > sx : sy > (ax >= az ? sz : sx))){ const t = uv[j]; uv[j] = uv[j + 1]; uv[j + 1] = -t; } }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const WOOD = 0x8a6a4a, DARK = 0x3b2a1e, STEEL = 0xb8bcbc, CERAM = 0xe6e4dc, GREEN = 0x5d7a66;
const P = {
  locker(k, { tint = 0 }){
    const c = [0x9fb3a4, 0x8fa3a8, 0xa9a494][tint % 3];
    k.box(.9, 1.83, .46, 0, .1, -.02, 'locker', c); k.box(.86, .1, .4, 0, 0, -.02, 'black', 0x222222);
    for (let i = 0; i < 3; i++){ const x = -.3 + i*.3; k.box(.284, 1.76, .02, x, .135, .218, 'locker', c, undefined, .004);
      for (const y of [1.55, 1.6, 1.65, 1.7, .35, .4]) k.box(.15, .012, .012, x, y, .228, 'black', 0x111111, [.5, 0, 0], 0);
      k.box(.02, .11, .028, x + .1, 1, .235, 'steel', STEEL, undefined, .003); k.box(.08, .04, .004, x, 1.44, .229, 'plain', 0xcfc7b0, undefined, 0); }
  },
  wardrobe(k){
    k.box(1.2, 2.02, .56, 0, .06, -.02, 'panel', 0x9a7a5c); k.box(1.26, .07, .6, 0, 2.08, 0, 'panel', 0x7a5c42); k.box(1.24, .09, .6, 0, 0, 0, 'panel', 0x6a4c36);
    for (const s of [-1, 1]){ k.box(.56, 1.86, .025, s*.295, .14, .265, 'panel', 0xa88662); for (const [y, h] of [[.26, .7], [1.08, .8]]) k.box(.4, h, .016, s*.295, y, .278, 'panel', 0x8a6a4c, undefined, .007); k.sphere(.022, s*.05, 1.02, .3, 'brass', 0xb08a4a); }
  },
  board(k, { data }){
    const b = data?.board ?? -1; k.pic(3.86, 1.16, 0, 1.5, .034, 'pic:board:' + b);
    k.box(4, 1.3, .03, 0, .85, .012, 'panel', 0x5b4632, undefined, 0); k.frame(4, 1.3, .06, .045, 0, 1.5, .022, 'panel', 0x7a5a3c); k.box(3.6, .02, .09, 0, .88, .07, 'panel', 0x7a5a3c);
    for (const [x, w] of [[-1.2, .07], [-1.05, .05], [.4, .08]]) k.cyl(.006, .006, w, x, .905 - w/2 + .006, .08, 'plain', 0xf4f1ea, [0, 0, PI/2], 6); k.box(.13, .035, .05, 1.1, .9, .08, 'cloth', 0x6b4a34);
  },
  cork(k, { data }){ k.box(2, 1, .02, 0, 1, .01, 'panel', 0x6a4c34, undefined, 0); k.pic(1.92, .92, 0, 1.5, .0215, 'pic:cork:' + (data?.n ?? 0)); k.frame(2, 1, .035, .035, 0, 1.5, .02, 'steel', 0x9a9a94); },
  sinks(k){ k.box(2.4, .07, .54, 0, .82, 0, 'plain', 0x9a968c); k.box(2.4, .12, .03, 0, .88, -.255, 'plain', 0x9a968c); for (const x of [-.75, 0, .75]){ basin(k, x, .885, .02); k.cyl(.018, .018, .8, x, .02, -.1, 'steel', 0x8a8a86); } for (const x of [-1.15, 1.15]) k.box(.05, .82, .5, x, 0, 0, 'plain', 0x8f8b82); },
  sink1(k){ k.lathe([[.0, 0], [.09, 0], [.08, .1], [.075, .5], [.12, .66], [.0, .66]], 0, 0, -.06, 'ceramic', CERAM); k.box(.62, .09, .46, 0, .76, -.03, 'ceramic', CERAM, undefined, .04); k.box(.62, .1, .06, 0, .82, -.23, 'ceramic', CERAM, undefined, .02); basin(k, 0, .855, .02); },
  mirror(k){ mirror(k, 2.2, .9); }, mirror1(k){ mirror(k, .7, .9); },
  toilet(k){ k.lathe([[0, 0], [.12, 0], [.11, .06], [.1, .2], [.17, .33], [.19, .39], [.17, .4], [.13, .37], [.08, .26], [0, .24]], 0, 0, .06, 'ceramic', CERAM, 24, 1, 1.32); k.lathe([[.13, 0], [.185, 0], [.19, .012], [.18, .025], [.135, .025], [.13, 0]], 0, .4, .06, 'plain', 0x3a3632, 24, 1, 1.32); k.box(.38, .36, .17, 0, .42, -.255, 'ceramic', CERAM, undefined, .025); k.box(.4, .035, .19, 0, .78, -.255, 'ceramic', CERAM, undefined, .012); k.cyl(.02, .02, .02, 0, .81, -.255, 'steel', STEEL); },
  partition(k){ k.box(.035, 1.85, 1.35, 0, .15, 0, 'locker', 0x9db3ab, undefined, .004); k.cyl(.016, .016, .15, 0, 0, -.55, 'steel', 0x777777); k.cyl(.03, .03, .012, 0, 0, -.55, 'steel', 0x777777); for (const y of [.42, 1.72]) for (const s of [-1, 1]) k.box(.022, .06, .045, s*.028, y, .652, 'steel', STEEL); },
  // frente da cabine: dois batentes até o chão, travessa em cima e a porta na dobradiça, abrindo para dentro (-z)
  cabine(k, { data }){
    const { l, a } = data, w = CABINE, h = l/2, m = (h - w/2), C = 0x9db3ab; for (const s of [-1, 1]){ k.box(m, 1.9, .036, s*(w/2 + m/2), .1, 0, 'locker', C, undefined, .004); k.box(Math.max(.04, m - .05), .1, .026, s*(w/2 + m/2), 0, 0, 'steel', 0x777777); }
    k.box(l, .055, .05, 0, 2, 0, 'steel', 0x8a8f8c, undefined, .004);
    const D = k.mat4(-w/2 + .006, 0, -.004, 0, a, 0), em = (g, mat, c, x, y, z, rot) => { const M = k.mat4(x, y, z, ...(rot || [0, 0, 0])); k.add(g, mat, c, D.clone().multiply(M)); }, W = w - .016;
    em(new RoundedBoxGeometry(W, 1.78, .03, 1, .004), 'locker', C, W/2, 1.05, 0); for (const y of [.36, 1.06, 1.76]){ em(new THREE.CylinderGeometry(.011, .011, .09, 10), 'steel', STEEL, 0, y, .017); em(new THREE.BoxGeometry(.07, .055, .004), 'steel', STEEL, .042, y, .017); }
    // puxador dos dois lados e o disco do trinco, travado ou livre
    for (const s of [-1, 1]){ em(new THREE.CylinderGeometry(.011, .011, .12, 10), 'steel', STEEL, W - .075, 1.12, s*.046); for (const y of [1.07, 1.17]) em(new THREE.CylinderGeometry(.007, .007, .034, 8), 'steel', STEEL, W - .075, y, s*.03, [PI/2, 0, 0]); }
    em(new THREE.CylinderGeometry(.026, .026, .008, 18), 'steel', STEEL, W - .075, .98, .019, [PI/2, 0, 0]); em(new THREE.BoxGeometry(.03, .012, .004), 'plain', a < .5 ? 0x7a1c14 : 0x2f5a36, W - .075, .98, .0245);
  },
  interruptor(k){ k.box(.078, .12, .009, 0, -.06, .0045, 'plain', 0xcfc6ac, undefined, .003); k.box(.026, .05, .012, 0, -.025, .011, 'plain', 0xe4dcc4, [.16, 0, 0], .002); for (const y of [-.045, .045]) k.cyl(.004, .004, .003, 0, y - .0015, .0095, 'steel', STEEL, [PI/2, 0, 0], 8); },
  tomada(k){ k.box(.078, .12, .009, 0, -.06, .0045, 'plain', 0xcfc6ac, undefined, .003); k.cyl(.022, .024, .004, 0, -.002, .0105, 'plain', 0xded5bc, [PI/2, 0, 0], 18); for (const x of [-.01, .01]) k.cyl(.0032, .0032, .002, x, -.001, .0128, 'black', 0x080808, [PI/2, 0, 0], 8); },
  // y = 0 no meio: cilindro embaixo, placa em cima
  extintor(k){ const z = .1, r = .066; k.box(.05, .1, .035, 0, -.16, .0175, 'steel', 0x6a6a66); k.lathe([[0, 0], [r - .004, 0], [r, .012], [r, .40], [r*.86, .45], [r*.5, .478], [.02, .49], [.02, .52], [0, .52]], 0, -.62, z, 'plain', 0x8e1610, 22); k.cyl(r + .0015, r + .0015, .13, 0, -.42, z, 'plain', 0xd8d0b8, undefined, 22, true); k.cyl(.02, .017, .035, 0, -.10, z, 'brass', 0xb08a4a); k.box(.018, .016, .11, 0, -.052, z + .03, 'black', 0x181818, [.18, 0, 0], .003); k.box(.018, .012, .1, 0, -.078, z + .03, 'black', 0x181818, undefined, .003); k.tube([[.018, -.085, z], [.07, -.1, z], [.095, -.2, z], [.088, -.38, z + .005], [.078, -.46, z + .01]], .0085, 'black', 0x141414, 16, 7); k.cyl(.009, .017, .07, .077, -.53, z + .01, 'black', 0x141414); k.box(.27, .27, .006, 0, .42, .004, 'plain', 0x9c1a12, undefined, 0); k.box(.225, .225, .003, 0, .4425, .0075, 'plain', 0xd9cda8, undefined, 0); k.cyl(.034, .034, .002, -.02, .50, .0095, 'plain', 0x9c1a12, [PI/2, 0, 0], 18); k.box(.05, .13, .002, -.02, .465, .0098, 'plain', 0x9c1a12, undefined, 0); k.box(.06, .014, .002, .03, .598, .0098, 'plain', 0x9c1a12, [0, 0, -.35], 0); },
  lixeira(k){ k.lathe([[0, 0], [.108, 0], [.114, .008], [.142, .36], [.15, .366], [.15, .376], [.138, .376], [.108, .02], [0, .02]], 0, 0, 0, 'steel', 0x5c625e, 26); for (const [x, z, c, a] of [[.03, .02, 0xcfc7ad, .3], [-.04, -.03, 0xb7ad90, 1.4], [.0, .06, 0xd8d2bd, 2.2]]) k.add(new THREE.IcosahedronGeometry(.045, 0), 'plain', c, k.mat4(x, .30, z, a, a*1.7, 0)); },
  papelhig(k){ k.box(.05, .05, .012, 0, .05, .006, 'steel', STEEL); k.tube([[0, .075, .01], [0, .07, .06], [-.075, .04, .06], [-.075, 0, .06], [.06, 0, .06]], .004, 'steel', STEEL, 20, 6); k.cyl(.052, .052, .1, 0, -.05, .06, 'plain', 0xd6d0be, [0, 0, PI/2], 20); k.box(.1, .11, .002, 0, -.12, .111, 'plain', 0xd6d0be, [.06, 0, 0], 0); },
  toalheiro(k){ k.box(.27, .34, .11, 0, -.15, .055, 'steel', 0xa9aca6, undefined, .012); k.box(.2, .014, .004, 0, -.12, .111, 'black', 0x0c0c0c, undefined, 0); k.box(.17, .07, .002, .008, -.185, .098, 'plain', 0xb59f78, [.1, 0, .04], 0); k.cyl(.009, .009, .004, 0, .13, .111, 'black', 0x181818, [PI/2, 0, 0], 12); },
  saboneteira(k){ k.box(.095, .15, .075, 0, -.04, .0375, 'plain', 0xc9c3b0, undefined, .012); k.box(.045, .06, .02, 0, -.075, .07, 'steel', STEEL, [.2, 0, 0], .004); k.box(.02, .03, .003, 0, .02, .0765, 'black', 0x20241f, undefined, 0); },
  ralo(k){ k.cyl(.085, .085, .003, 0, 0, 0, 'steel', 0x77756c, undefined, 24); for (let i = -2; i <= 2; i++) k.box(.11 - Math.abs(i)*.018, .001, .009, 0, .0031, i*.026, 'black', 0x050505, undefined, 0); },
  counter(k, { size, data }){
    const [w, h, d] = size || [2, .95, .7];
    if (data?.stagefront) return k.box(w, h, d, 0, 0, 0, 'panel', 0x7a5a40, undefined, 0);
    if (data?.table){ k.box(w, .04, d, 0, h - .04, 0, 'panel', 0xb0926e); k.box(w - .16, .07, d - .16, 0, h - .11, 0, 'panel', 0x7a5c42, undefined, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(.05, h - .04, .05, x*(w/2 - .08), 0, z*(d/2 - .08), 'steel', 0x5a5d5a); return k; }
    k.box(w - .06, h - .04, d - .06, 0, 0, 0, 'panel', 0x97795a); k.box(w, .04, d, 0, h - .04, 0, 'panel', 0xb29570); const n = Math.max(1, Math.round(w/.7)); for (let i = 0; i < n; i++) k.box((w - .1)/n - .05, h - .24, .02, -w/2 + .05 + (w - .1)*(i + .5)/n, .1, d/2 - .025, 'panel', 0x86694c);
  },
  labbench(k){ k.box(2.4, .05, .8, 0, .86, 0, 'plain', 0x2d302f, undefined, .01); k.box(2.2, .74, .56, 0, .12, 0, 'panel', 0xa48666); k.box(2.1, .12, .5, 0, 0, 0, 'black', 0x222222); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { k.box(.48, .62, .02, -.78 + i*.52, .18, s*.285, 'panel', 0xb0926e); k.box(.1, .015, .02, -.78 + i*.52, .74, s*.3, 'steel', STEEL, undefined, 0); } k.tube([[.9, .9, 0], [.9, 1.12, 0], [.9, 1.18, .06], [.9, 1.14, .14]], .012, 'steel', STEEL, 16, 6); k.cyl(.012, .015, .08, -.4, .9, .1, 'brass', 0xb08a4a); },
  tank(k){ k.lathe([[0, .3], [.75, .3], [.88, .4], [.88, 2.3], [.7, 2.6], [.2, 2.68], [0, 2.68]], 0, 0, 0, 'rust', 0xb0a498, 32); for (const y of [.55, 1.4, 2.2]) k.add(new THREE.TorusGeometry(.885, .022, 8, 40), 'rust', 0x8a7a6c, k.mat4(0, y, 0, PI/2)); for (let i = 0; i < 4; i++){ const a = i*PI/2 + .6; k.box(.12, .4, .12, Math.cos(a)*.6, 0, Math.sin(a)*.6, 'rust', 0x77706a); } k.cyl(.26, .26, .06, 0, .75, .87, 'rust', 0x6a5a50, [PI/2, 0, 0], 24); k.lathe([[0, 0], [.09, 0], [.09, .03], [0, .03]], 0, 0, 0, 'steel', STEEL); k.add(new THREE.CylinderGeometry(.085, .085, .04, 20), 'steel', 0xded8c8, k.mat4(.3, 1.75, .84, PI/2, 0, -.34)); k.tube([[-.5, 1.2, .72], [-.6, 1.2, .95], [-.6, .6, .95], [-.6, 0, .95]], .04, 'rust', 0x8a7a6c, 20, 8); },
  enlarger(k){ k.box(.48, .03, .56, 0, 0, 0, 'panel', 0x8a6a4c); k.cyl(.02, .02, .85, 0, .03, -.22, 'steel', STEEL); k.box(.05, .06, .2, 0, .62, -.13, 'black', 0x222222); k.lathe([[0, .0], [.05, 0], [.1, .12], [.11, .26], [.08, .32], [0, .33]], 0, .55, .02, 'black', 0x2a2a2a); k.cyl(.035, .03, .07, 0, .48, .02, 'black', 0x151515); },
  tray(k){ trayGeo(k, 0, 0, 0, 0xa9a498, 0x2a1010); },
  backdrop(k){ k.pic(4.4, 3.3, 0, 1.7, .01, 'pic:backdrop:0'); k.pic(4.4, 3.3, 0, 1.7, -.01, 'pic:backdrop:0', [0, PI, 0], 0x554a40); k.cyl(.035, .035, 4.6, 0, 3.36 - 2.3, 0, 'panel', DARK, [0, 0, PI/2]); for (const x of [-2.27, 2.27]) { k.cyl(.025, .025, 3.38, x, 0, 0, 'panel', DARK); k.box(.06, .05, .7, x, 0, 0, 'panel', DARK); } },
  altar(k){ k.box(2.2, .1, .8, 0, .95, 0, 'plain', 0xc9c4b8); k.box(1.9, .95, .6, 0, 0, 0, 'plaster', 0xb8b0a0); k.add(new THREE.BoxGeometry(1.5, .02, .82), 'cloth', 0xd8d2c4, k.mat4(0, 1.052, .02)); k.box(1.5, .4, .012, 0, .66, .425, 'cloth', 0xd8d2c4, undefined, 0); for (const x of [-.8, .8]){ k.lathe([[0, 0], [.06, 0], [.05, .02], [.015, .05], [.015, .2], [.035, .22], [0, .22]], x, 1.05, 0, 'brass', 0xb08a4a); k.cyl(.014, .012, .16, x, 1.27, 0, 'plain', 0xe8e0cc); } },
  statue(k){ // Santa Otília: manto e um livro com dois olhos em cima
    k.lathe([[0, 0], [.24, 0], [.25, .06], [.21, .1], [.2, .3], [.17, .7], [.19, .95], [.2, 1.08], [.13, 1.2], [.06, 1.24], [0, 1.24]], 0, 0, 0, 'plaster', 0xb9b3a6, 28, 1, .78); k.sphere(.085, 0, 1.36, .015, 'plaster', 0xc2bcae, 1.25, 20); k.lathe([[.1, -.16], [.13, -.1], [.125, .02], [.1, .1], [.05, .14], [0, .15]], 0, 1.38, -.025, 'plaster', 0xa7a194, 22, 1, .95);
    for (const s of [-1, 1]) k.tube([[s*.17, 1.1, 0], [s*.22, .95, .06], [s*.13, .9, .17], [s*.06, .92, .2]], .042, 'plaster', 0xb9b3a6, 14, 8); k.box(.2, .03, .15, 0, .93, .22, 'plaster', 0xa89a80); for (const s of [-1, 1]) k.sphere(.022, s*.04, .975, .22, 'ceramic', 0xf0ece0); },
  pedestal(k, { size, data }){ const [w, h, d] = size || [.62, 1, .62]; if (data?.branco){ k.box(w, h - .04, d, 0, 0, 0, 'plain', 0xf2efe6, undefined, .004); k.box(w + .05, .04, d + .05, 0, h - .04, 0, 'plain', 0xf2efe6, undefined, .004); return; } k.box(w, .1, d, 0, 0, 0, 'plaster', 0xa9a294); k.box(w*.82, h - .18, d*.82, 0, .1, 0, 'plaster', 0xb4ad9e); k.box(w*.96, .08, d*.96, 0, h - .08, 0, 'plaster', 0xa9a294); },
  stagesteps(k, { size }){ const [w, h, d] = size || [1.4, .6, 1.1], n = 4; for (let i = 0; i < n; i++){ const z = -d/2 + d*(i + .5)/n; k.box(w, h*(i + 1)/n - .03, d/n, 0, 0, z, 'panel', 0x5f4531, undefined, 0); k.box(w + .03, .03, d/n + .025, 0, h*(i + 1)/n - .03, z - .012, 'panel', 0x7a5a40, undefined, 0); } },
  pew(k){ k.box(3, .04, .38, 0, .42, .06, 'panel', 0x7d5b3e); k.box(3, .5, .035, 0, .46, -.17, 'panel', 0x7d5b3e, [-.13, 0, 0]); k.box(3, .05, .06, 0, .92, -.21, 'panel', 0x6a4a30); for (const x of [-1.46, 0, 1.46]) k.box(.05, .44, .46, x, 0, .02, 'panel', 0x6a4a30); },
  seat(k){ k.box(.48, .07, .42, 0, .42, .04, 'velvet', 0x6a1f22, undefined, .025); k.box(.48, .5, .06, 0, .45, -.2, 'velvet', 0x6a1f22, [-.16, 0, 0], .025); for (const x of [-.26, .26]){ k.box(.035, .62, .34, x, 0, -.04, 'panel', 0x5a3e2a); k.box(.05, .03, .38, x, .62, 0, 'panel', 0x7a5a3c); } },
  curtain(k, { w = 2, h = 4.2 }){ k.cloth(w, h, 0, 0, 0, 'velvet2', 0x5a1418, 6, .07, 60, 4, .15); },
  cooker(k){ k.box(1.2, .82, .78, 0, .06, 0, 'steel', 0x8a8d8a); k.box(1.2, .04, .8, 0, .88, 0, 'steel', 0x6a6c6a); for (const x of [-.32, .32]) for (const z of [-.18, .18]){ k.add(new THREE.TorusGeometry(.1, .012, 6, 20), 'black', 0x1b1b1b, k.mat4(x, .93, z, PI/2)); k.box(.26, .012, .02, x, .93, z, 'black', 0x1b1b1b, undefined, 0); k.box(.02, .012, .26, x, .93, z, 'black', 0x1b1b1b, undefined, 0); } k.box(.9, .4, .02, 0, .26, .4, 'black', 0x2b2b2b); k.cyl(.012, .012, .8, 0, .32, .44, 'steel', STEEL, [0, 0, PI/2]); for (let i = 0; i < 5; i++) k.cyl(.02, .02, .03, -.4 + i*.2, .8, .4, 'black', 0x111111, [PI/2, 0, 0]); },
  fridge(k){ k.box(.84, 1.8, .7, 0, 0, -.03, 'ceramic', 0xc9c6b8, undefined, .05); k.box(.8, 1.1, .05, 0, .06, .34, 'ceramic', 0xd2cfc0, undefined, .02); k.box(.8, .56, .05, 0, 1.2, .34, 'ceramic', 0xd2cfc0, undefined, .02); k.box(.025, .3, .03, .34, .8, .375, 'steel', STEEL); k.box(.025, .2, .03, .34, 1.24, .375, 'steel', STEEL); },
  fountain(k){ k.box(1, .9, .36, 0, .08, -.02, 'steel', 0x9da09e, undefined, .02); k.box(1, .05, .4, 0, .96, 0, 'steel', STEEL, undefined, .015); for (const x of [-.28, .28]){ k.tube([[x, 1, -.1], [x, 1.1, -.1], [x, 1.13, -.05], [x, 1.1, 0]], .01, 'steel', STEEL, 14, 6); k.cyl(.07, .05, .01, x, 1.012, .02, 'black', 0x333333); } k.box(.8, .08, .3, 0, 0, -.02, 'black', 0x222222); },
  deadtree(k){ branch(k, V3(0, 0, 0), V3(.05, 1, .02), .13, 1.5, 4, 7); k.lathe([[0, 0], [.55, 0], [.5, .12], [.2, .16], [0, .17]], 0, -.02, 0, 'concrete', 0x4a4238, 14); },
  photo(k, { data }){ k.frame(.84, .6, .035, .03, 0, 0, .012, 'panel', 0x4a3222); k.pic(.78, .54, 0, 0, .012, 'pic:photo:' + (data?.n ?? 0)); },
  portrait(k, { data }){ k.frame(.6, .8, .05, .035, 0, 0, .014, 'brass', 0x8a6a3a); k.pic(.52, .72, 0, 0, .014, 'pic:portrait:' + (data?.who ?? 'diretora')); },
  washer(k){ k.box(.7, .93, .68, 0, .02, 0, 'ceramic', 0xc5c2b6, undefined, .02); k.add(new THREE.TorusGeometry(.19, .03, 8, 28), 'steel', STEEL, k.mat4(0, .45, .345)); k.cyl(.18, .16, .03, 0, .435, .345, 'black', 0x101214, [PI/2, 0, 0], 24); k.box(.6, .1, .02, 0, .8, .34, 'black', 0x33363a); },
  uniforms(k){ // arara com camisas e paletós em cabides, cada peça com ombro, manga e dobras
    _s = 733; k.cyl(.016, .016, 1.8, 0, 1.68 - .9, 0, 'steel', STEEL, [0, 0, PI/2]); for (const x of [-.86, .86]){ k.cyl(.016, .016, 1.68, x, 0, 0, 'steel', STEEL); k.box(.03, .03, .5, x, 0, 0, 'steel', STEEL); }
    const C = [0xc6c2b4, 0xb9b5a6, 0x232e44, 0xc9c6bc, 0x1d2739, 0xbdb8a8];
    for (let i = 0; i < 10; i++){ const x = -.72 + i*.16 + (rnd() - .5)*.05, c = C[(rnd()*C.length) | 0], dark = c < 0x400000, L = (dark ? .78 : .7) + rnd()*.06, yaw = (rnd() - .5)*.5, W = .2, sl = dark ? .56 : .24, ang = .22 + rnd()*.12, m = k.mat4(x, 1.6, 0, 0, yaw, 0);
      k.tube([[x, 1.60, 0], [x, 1.645, 0], [x, 1.70, .012], [x, 1.712, 0], [x, 1.70, -.014]], .0035, 'steel', STEEL, 10, 4);
      const corpo = new THREE.BoxGeometry(.075, L, W*2, 2, 12, 14), P = corpo.attributes.position; for (let n = 0; n < P.count; n++){ let px = P.getX(n), py = P.getY(n) - L/2, pz = P.getZ(n); const t = -py/L, u = Math.abs(pz)/W, top = Math.max(0, 1 - t*9); py -= u*u*.075*top + u*.03*Math.max(0, 1 - t*4); pz *= 1 + .10*t; const thin = 1 - .55*u*u, f = Math.sin(pz*46 + i*1.7 + t*2)*.013*t + Math.sin(pz*21 + i)*.010*t; px = px*thin*(.62 + .55*t) + f; if (t > .99) py += Math.sin(pz*30 + i)*.008; P.setXYZ(n, px, py, pz); } corpo.computeVertexNormals(); k.add(corpo, 'cloth', c, m);
      for (const q of [-1, 1]){ const g = new THREE.CylinderGeometry(.034, dark ? .05 : .062, sl, 12, 6); g.scale(.72, 1, 1.15); const Q = g.attributes.position; for (let n = 0; n < Q.count; n++) Q.setX(n, Q.getX(n) + Math.sin(Q.getY(n)*19 + i*2 + q)*.006); g.translate(0, -sl/2, 0); g.computeVertexNormals(); k.add(g, 'cloth', c, m.clone().multiply(k.mat4(0, -.075, q*(W - .012), -q*ang, 0, 0))); }
      const gola = new THREE.TorusGeometry(.052, .013, 6, 16, PI*1.7); k.add(gola, 'cloth', c, m.clone().multiply(k.mat4(0, -.004, 0, PI/2, 0, 0))); } },
  piano(k){ k.box(1.48, 1.2, .3, 0, .03, -.15, 'panel', 0x4a2e20); k.box(1.5, .04, .36, 0, 1.22, -.13, 'panel', 0x5a3a28); k.box(1.48, .08, .32, 0, .62, .12, 'panel', 0x4a2e20); k.pic(1.3, .15, 0, .705, .18, 'pic:keys:0', [-PI/2, 0, 0]); for (const x of [-.68, .68]) k.cyl(.035, .03, .62, x, 0, .22, 'panel', 0x4a2e20); k.box(.5, .28, .02, 0, .84, .02, 'panel', 0x5a3a28, [-.2, 0, 0]); k.pic(.38, .24, 0, .99, .04, 'pic:paper:1', [-.2, 0, 0]); },
  stairs(k, { data }){
    const up = data?.up, n = 11, w = 2.4, rise = .175, run = .29;
    if (up) for (let i = 0; i < n; i++) { const z = 1.6 - i*run; k.box(w, rise*(i + 1), run, 0, 0, z - run/2, 'terrazzo', 0xb0aaa0, undefined, 0); k.box(w, .025, .035, 0, rise*(i + 1) - .001, z - .012, 'black', 0x3a3632, undefined, 0); }
    else { // o piso tem um buraco aqui (plan.js): degraus descendo no escuro
      for (let i = 0; i < n; i++){ const z = 1.6 - i*run, y = -rise*(i + 1); k.box(w, .5, run, 0, y - .5, z - run/2, 'terrazzo', 0xb0aaa0, undefined, 0); k.box(w, .025, .035, 0, y - .001, z - .012, 'black', 0x3a3632, undefined, 0); }
      for (const s of [-1, 1]) k.box(.06, 2.6, 3.3, s*(w/2 + .03), -2.6, 0, 'plaster', 0x9a9488, undefined, 0); k.box(w, 2.6, .04, 0, -2.6, -1.66, 'black', 0x050505, undefined, 0); }
    if (up) k.box(w, 1.2, .02, 0, 1.95, -1.66, 'black', 0x020202, undefined, 0);
    for (const s of [-1, 1]) { k.box(.12, up ? 1.0 : .95, .12, s*1.28, 0, 1.6, 'panel', 0x5a3e2a); k.sphere(.08, s*1.28, up ? 1.06 : 1, 1.6, 'panel', 0x6a4a30); if (up){ k.tube([[s*1.28, .95, 1.6], [s*1.28, .95 + rise*n, 1.6 - n*run]], .035, 'panel', 0x6a4a30, 2, 8); for (let i = 1; i < n; i++) k.cyl(.01, .01, .92, s*1.28, rise*i, 1.6 - (i + .5)*run, 'steel', 0x3a3c3c); } else { k.box(.05, .05, 3.2, s*1.28, .92, 0, 'panel', 0x6a4a30); for (let i = 0; i < 11; i++) k.cyl(.01, .01, .92, s*1.28, 0, 1.4 - i*.29, 'steel', 0x3a3c3c); } }
  },
  pillar(k){ k.box(.4, 3.2, .4, 0, 0, 0, 'plaster', 0xcfc8b8, undefined, .02); },
  printline(k){ k.tube([[-1.5, 2.2, 0], [0, 2.12, 0], [1.5, 2.2, 0]], .004, 'black', 0x222222, 12, 4); for (let i = 0; i < 7; i++){ const x = -1.2 + i*.4, y = 2.13 + Math.abs(x)*.03; k.pic(.24, .32, x, y - .17, .004, 'pic:print:' + (i % 4), [0, (i*7 % 5 - 2)*.12, (i % 3 - 1)*.04]); k.box(.012, .05, .012, x, y - .025, 0, 'panel', WOOD, undefined, 0); } },
  bookrow(k, { data }){ // cada fila tem falhas, livros tombados e uma pilha deitada de vez em quando
    _s = 101 + (data?.n ?? 0)*977; const W = data?.w ?? .45, C = [0x7d3a2e, 0x3c564c, 0x54466a, 0x8d6e42, 0x37495f, 0xa39878, 0x684030, 0x6f6a52, 0x8f2a22, 0x2f4436], page = 0xb8a987; let x = -W, set = 0, sc = 0, sh = 0, sw = 0;
    const book = (cx, w, h, d, c, r) => { const sn = Math.sin(r), cs = Math.cos(r), cy = (h*cs + w*sn)/2, rot = [0, 0, r], at = v => [cx - sn*h*v, cy + cs*h*v]; k.box(w, h, d, cx, cy - h/2, .09 - d/2, 'cloth', c, rot, 0); { const [px, py] = at(.5); k.add(new THREE.PlaneGeometry(w - .005, d - .008), 'plain', page, k.mat4(px - sn*.0008, py + cs*.0008, .086 - d/2).multiply(k.mat4(0, 0, 0, 0, 0, r)).multiply(k.mat4(0, 0, 0, -PI/2))); } if (rnd() < .6) for (const v of rnd() < .5 ? [.28] : [-.3, .32]){ const [px, py] = at(v); k.add(new THREE.PlaneGeometry(w, .008), 'brass', 0x9a8048, k.mat4(px, py, .0905, 0, 0, r)); } };
    while (x < W - .03){ const q = rnd(); if (q < .05){ x += .04 + rnd()*.09; continue; }
      if (q < .09 && x < W - .26){ let y = 0; for (let i = 0; i < 2 + rnd()*3; i++){ const t = .02 + rnd()*.025, w = .19 + rnd()*.05; k.box(w, t, .15, x + .12 + (rnd() - .5)*.02, y, .015, 'cloth', C[(rnd()*C.length) | 0], [0, (rnd() - .5)*.2, 0], 0); y += t; } x += .26; continue; }
      if (set <= 0 && rnd() < .12){ set = 4 + rnd()*5; sc = C[(rnd()*C.length) | 0]; sh = .19 + rnd()*.05; sw = .03 + rnd()*.015; } const s = set-- > 0, w = s ? sw : .016 + rnd()*.036, h = s ? sh : .165 + rnd()*.078, d = .13 + rnd()*.05, tomba = !s && q > .95 && x < W - .16;
      if (tomba){ const r = .2, l = h*Math.sin(r) + w*Math.cos(r); book(x + l/2, w, h, d, C[(rnd()*C.length) | 0], r); x += l; } else { book(x + w/2, w - .0015, h, d, s ? sc : C[(rnd()*C.length) | 0], 0); x += w; } } },
  platebox(k){ k.box(.38, .22, .26, 0, 0, 0, 'panel', 0x6a4c34); k.box(.4, .035, .28, 0, .22, 0, 'panel', 0x7a5a3e); k.pic(.16, .08, 0, .12, .132, 'pic:label:0'); },
  fusebox(k){ k.box(.6, .75, .12, 0, 1, .06, 'locker', 0x9aa39c); k.box(.52, .67, .01, 0, 1.04, .122, 'black', 0x2a2c2b, undefined, 0); for (let i = 0; i < 3; i++) for (const y of [1.36, 1.56]) k.box(.09, .035, .035, -.15 + i*.15, y, .14, 'plain', 0xcfc8b4, undefined, .004); k.box(.05, .16, .03, 0, 1.1, .14, 'plain', 0x8a2018); k.box(.56, .72, .016, -.56, 1.02, .28, 'locker', 0x8a938c, [0, 1.15, 0]); for (const x of [-.2, .2]) k.cyl(.018, .018, 1.3, x, 1.75, .05, 'steel', 0x8a8a86); k.pic(.14, .12, 0, 1.68, .13, 'pic:danger:0'); },
  keypad(k){ k.box(.9, 1.5, .46, 0, 0, 0, 'locker', 0x8fa3a8, undefined, .01); k.box(.84, 1.4, .02, 0, .05, .235, 'locker', 0x9db0b4); for (let i = 0; i < 4; i++) k.cyl(.036, .036, .05, -.135 + i*.09, .945, .25, 'brass', 0xb08a4a, [PI/2, 0, 0], 18); k.box(.42, .12, .012, 0, .91, .246, 'steel', 0x5a5c5c); k.box(.03, .16, .04, .32, .88, .26, 'steel', STEEL); k.pic(.3, .2, 0, 1.25, .2465, 'pic:label:1'); },
  trays(k){ k.box(2.6, .05, .8, 0, .78, 0, 'panel', 0x8a6a4c); for (const x of [-1.2, 1.2]) for (const z of [-.32, .32]) k.box(.07, .78, .07, x, 0, z, 'panel', 0x6a4c34); k.box(2.4, .03, .66, 0, .2, 0, 'panel', 0x6a4c34); trayGeo(k, -.82, .83, 0, 0xc8c0a8, 0x201014); trayGeo(k, 0, .83, 0, 0xc05a4a, 0x201014); trayGeo(k, .82, .83, 0, 0x8fa8b0, 0x201014); },
  projector(k){ for (let i = 0; i < 3; i++){ const a = i*PI*2/3 + PI/2; k.tube([[0, .92, 0], [Math.cos(a)*.3, 0, Math.sin(a)*.3]], .016, 'steel', 0x4a4c4c, 2, 6); } k.box(.5, .03, .4, 0, .92, 0, 'steel', 0x5a5c5c); k.box(.34, .22, .4, 0, .95, -.03, 'ceramic', 0x8a8f86, undefined, .03); k.cyl(.05, .055, .14, 0, .99, .24, 'black', 0x181818, [PI/2, 0, 0], 20); k.cyl(.13, .13, .05, 0, 1.17, -.03, 'black', 0x1b1b1b, undefined, 28); for (let i = 0; i < 14; i++){ const a = i*PI/7; k.box(.004, .03, .035, Math.cos(a)*.105, 1.2, -.03 + Math.sin(a)*.105, 'plain', 0xd8d0b8, [0, -a + PI/2, 0], 0); } },
  // o dia da foto: arquibancada, máquina de fole, tênis sem dono e a moldura da turma
  arquibancada(k){ for (const [z0, z1, h] of [[-.35, .35, .42], [-1.05, -.35, .84]]){ for (let i = 0; i < 4; i++) k.box(6.94, .032, .165, 0, h - .032, z0 + .0875 + i*.175, 'oldwood', [0xa07a52, 0x94704a, 0xa88460, 0x8c6844][i], undefined, .004); for (let i = 0; i < 3; i++) k.box(6.94, h/3 - .03, .02, 0, .012 + i*(h/3 - .012), z1 - .012, 'oldwood', [0x7e5e3e, 0x886646, 0x76583a][i], undefined, .003); for (const x of [-3.44, 0, 3.44]) k.box(.07, h - .034, z1 - z0 - .05, x, 0, (z0 + z1)/2 - .02, 'oldwood', 0x6a4c32, undefined, .004); }
    for (const x of [-3.47, 3.47]) k.box(.03, .10, 1.4, x, .30, -.35, 'oldwood', 0x7a5a3a, undefined, .003); },
  tenis(k){ for (const x of [-.055, .055]){ const z = x*.4; k.box(.082, .018, .25, x, 0, z, 'plain', 0xe9e4d6, [0, x*2, 0], .008); k.lathe([[.0, 0], [.040, 0], [.043, .02], [.036, .045], [.030, .072], [.034, .085], [.029, .085], [.022, .05], [0, .045]], x, .016, z - .055, 'cloth', 0x23356a, 18, 1, 1.45); k.sphere(.040, x, .022, z + .062, 'cloth', 0x23356a, .72, 14); k.sphere(.036, x, .020, z + .088, 'plain', 0xe9e4d6, .66, 14); for (let i = 0; i < 3; i++) k.tube([[x - .024, .058 - i*.007, z + .02 + i*.018], [x, .066 - i*.007, z + .022 + i*.018], [x + .024, .058 - i*.007, z + .02 + i*.018]], .0028, 'plain', 0xf4f0e4, 6, 5); } },
  maquina(k){ for (const a of [PI/2, PI*7/6, PI*11/6]){ const c = Math.cos(a), s = Math.sin(a); for (const e of [-.022, .022]) k.tube([[c*.05 - s*e, 1.14, s*.05 + c*e], [c*.40 - s*e*.4, .02, s*.40 + c*e*.4]], .011, 'oldwood', 0x7a4f2c, 2, 7); k.cyl(.010, .004, .05, c*.40, 0, s*.40, 'brass', 0xc09040, undefined, 10); k.box(.07, .02, .02, c*.24, .5, s*.24, 'brass', 0xb08838, [0, -a, 0], .003); }
    k.cyl(.10, .10, .025, 0, 1.13, 0, 'brass', 0xc09848, undefined, 24); k.box(.16, .03, .50, 0, 1.155, .02, 'panel', 0x7a4a2a, undefined, .005); for (const x of [-.085, .085]) k.box(.012, .012, .48, x, 1.178, .02, 'brass', 0xc8a050, undefined, .002);
    k.box(.34, .36, .10, 0, 1.19, -.17, 'panel', 0x6e3f22, undefined, .008); k.frame(.36, .38, .02, .112, 0, 1.37, -.17, 'brass', 0xb8903c); k.box(.24, .26, .035, 0, 1.24, .22, 'panel', 0x6e3f22, undefined, .006);
    for (let i = 0; i < 11; i++){ const t = i/10, w = .29 - t*.11, z = -.115 + t*.31; k.box(w + (i % 2 ? .0 : .022), w + .03 + (i % 2 ? .0 : .022), .030, 0, 1.37 - (w + .03 + (i % 2 ? 0 : .022))/2, z, 'black', i % 2 ? 0x120f0d : 0x2a2320, undefined, .003); }
    const r = [PI/2, 0, 0]; k.cyl(.062, .062, .05, 0, 1.345, .255, 'brass', 0xc8a04c, r, 28); k.cyl(.050, .056, .09, 0, 1.325, .31, 'brass', 0xd0a850, r, 28); k.cyl(.060, .060, .016, 0, 1.362, .355, 'brass', 0xd8b058, r, 28); k.sphere(.046, 0, 1.37, .332, 'liquid', 0x141a24, 1, 20); k.box(.09, .07, .012, 0, 1.47, .245, 'brass', 0xc09848, undefined, .002);
    const g = new THREE.PlaneGeometry(.92, .96, 26, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++){ const u = p.getX(i)/.46, w = .5 - p.getY(i)/.96, a = u*2.0, rx = .20 + w*.10 + Math.max(0, w - .3)*.05*Math.sin(a*7 + w*2), rz = .15 + w*.13 + Math.max(0, w - .3)*.05*Math.sin(a*6 + 1); p.setXYZ(i, Math.sin(a)*rx, 1.60 - Math.pow(w, 1.15)*.82 - .03*Math.abs(Math.sin(a*2))*w, -.12 - Math.cos(a)*rz*Math.min(1, w*2.4 + .15) - w*.04); } g.computeVertexNormals(); const b = g.clone(); for (let i = 0, I = b.index; i < I.count; i += 3){ const t = I.getX(i); I.setX(i, I.getX(i + 2)); I.setX(i + 2, t); } b.computeVertexNormals(); k.add(g, 'cloth', 0x141313).add(b, 'cloth', 0x141313);
    k.tube([[.18, 1.2, .1], [.26, 1.0, .12], [.24, .8, .14], [.27, .72, .13]], .005, 'cloth', 0x7a1c18, 14, 6); k.sphere(.030, .27, .69, .13, 'cloth', 0x8a201a, 1.25, 14); },
  moldura(k){ k.box(1.20, .88, .012, 0, 1.11, .006, 'panel', 0x3a2a1c, undefined, 0); k.box(1.10, .78, .004, 0, 1.16, .013, 'plain', 0x4a4236, undefined, 0); for (const [w, h, o, d, c] of [[1.24, .92, .055, .05, 0x6a4322], [1.13, .81, .018, .058, 0xc49a48]]) k.frame(w, h, o, d, 0, 1.55, .012, c === 0xc49a48 ? 'brass' : 'panel', c); k.box(.42, .055, .006, 0, 1.055, .062, 'brass', 0xc8a050, undefined, .002); k.pic(.40, .045, 0, 1.0825, .0655, 'pic:placa:0'); },
  tripodlight(k){ for (let i = 0; i < 3; i++){ const a = i*PI*2/3 + .5; k.tube([[0, .9, 0], [Math.cos(a)*.34, 0, Math.sin(a)*.34]], .012, 'steel', 0x4a4c4c, 2, 6); } k.cyl(.014, .014, 1.1, 0, .8, 0, 'steel', 0x5a5c5c); k.lathe([[.03, 0], [.05, .02], [.14, .12], [.2, .2], [.195, .2], [.13, .115], [.04, .02]], 0, 0, 0, 'steel', 0x9a9c9c); const m = k.mat4(0, 1.86, .02, PI/2 - .25); const p = k.parts.at(-1); p.geo.applyMatrix4(m); k.add(new THREE.SphereGeometry(.05, 12, 8), 'ceramic', 0xe8e4d4, k.mat4(0, 1.85, .1)); },
  bed(k){ for (const x of [-.44, .44]) for (const z of [-.95, .95]) k.cyl(.018, .018, z < 0 ? .95 : .72, x, 0, z, 'steel', 0xb9bab4); for (const [z, y] of [[-.95, .93], [.95, .7], [-.95, .6], [.95, .5]]) k.cyl(.016, .016, .88, 0, y - .44, z, 'steel', 0xb9bab4, [0, 0, PI/2]); for (const x of [-.44, .44]) k.box(.03, .04, 1.9, x, .3, 0, 'steel', 0xa9aaa4); const g = new RoundedBoxGeometry(.86, .16, 1.86, 3, .06, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i)*9)*Math.cos(p.getZ(i)*5)*.008); k.add(g, 'cloth', 0xb8b2a0, k.mat4(0, .42, 0)); k.add(new RoundedBoxGeometry(.58, .12, .34, 3, .05), 'cloth', 0xcac5b6, k.mat4(0, .54, -.72, -.1, .08)); k.box(.9, .05, .95, 0, .48, .42, 'cloth', 0x5a6670, [0, .02, 0], .02); },
  screenwall(k){ k.box(4.8, 2.7, .02, 0, .9, .01, 'plain', 0x1c1a18, undefined, 0); k.pic(4.6, 2.5, 0, 2.25, .0225, 'pic:screen:0'); k.cyl(.05, .05, 4.9, 0, 3.6 - 2.45, .02, 'panel', DARK, [0, 0, PI/2]); },
  sign(k, { data }){ k.box(.9, .24, .02, 0, -.12, .012, 'panel', 0x2a3a34, undefined, .003); k.pic(.88, .22, 0, 0, .0235, 'pic:sign:' + (data?.text ?? '')); },
  notice(k){ k.pic(.3, .42, 0, 0, .003, 'pic:paper:0'); },

  /* luminárias */
  tube(k){ k.box(1.3, .05, .2, 0, -.05, 0, 'ceramic', 0xb5b2a6); for (const z of [-.05, .05]) k.cyl(.014, .014, 1.2, 0, -.09 - .6, z, 'lamp', 0xffffff, [0, 0, PI/2], 10); for (const x of [-.62, .62]) k.box(.03, .05, .16, x, -.1, 0, 'ceramic', 0x9a978c); },
  bulb(k, { drop = .7 }){ k.cyl(.004, .004, drop, 0, 0, 0, 'black', 0x111111, undefined, 5); k.lathe([[.02, .1], [.04, .1], [.19, 0], [.185, 0], [.035, .09]], 0, -.03, 0, 'locker', 0x7a8a80, 28); k.lathe([[0, -.045], [.02, -.04], [.03, -.02], [.022, .015], [.012, .04], [0, .04]], 0, -.01, 0, 'lamp', 0xffffff, 14); },
  safe(k, { drop = .45 }){ k.cyl(.004, .004, drop, 0, .08, 0, 'black', 0x111111, undefined, 5); k.box(.16, .13, .12, 0, -.05, 0, 'black', 0x1a1a1a); k.box(.11, .08, .005, 0, -.025, .062, 'lamp', 0xffffff, undefined, 0); k.box(.11, .08, .005, 0, -.025, -.062, 'lamp', 0xffffff, undefined, 0); k.box(.11, .005, .08, 0, -.054, 0, 'lamp', 0xffffff, undefined, 0); },
  candle(k){ k.lathe([[0, 0], [.012, .006], [.014, .02], [.006, .045], [0, .06]], 0, .27, 0, 'lamp', 0xffffff, 10); },

  /* portas e janelas */
  leaf(k, { w = .9, h = 2.1, kind = 'wood' }){ // dobradiça em x=0, vai até x=w
    if (kind === 'grille'){ for (let x = .04; x <= w - .02; x += .11) k.cyl(.009, .009, h, x, 0, 0, 'rust', 0x6a6460, undefined, 6); for (const y of [.02, h/3, h*2/3, h - .05]) k.box(w, .04, .02, w/2, y, 0, 'rust', 0x6a6460, undefined, 0); k.box(.12, .16, .05, w - .1, .95, 0, 'steel', 0x5a5a56); return; }
    if (kind === 'metal'){ k.box(w, h, .045, w/2, .005, 0, 'locker', 0x9aa8a0); for (const s of [-1, 1]){ k.box(w - .16, .5, .01, w/2, .2, s*.026, 'locker', 0x8a9890); k.box(w - .16, .9, .01, w/2, .95, s*.026, 'locker', 0x8a9890); handle(k, w - .1, 1.02, s); } return; }
    const c = kind === 'double' ? 0x7a5236 : kind === 'front' ? 0x5a3a26 : 0x9ab0a4, m = kind === 'double' || kind === 'front' ? 'panel' : 'paintwood';
    k.box(w, h, .04, w/2, .005, 0, m, c);
    for (const s of [-1, 1]){ const z = s*.0225; if (kind === 'double' || kind === 'front'){ k.box(w - .24, .62, .018, w/2, .2, z, m, 0x6a4630, undefined, .008); k.box(w - .24, .9, .018, w/2, .98, z, m, 0x6a4630, undefined, .008); } else { k.box(w - .26, .55, .014, w/2, .22, z, m, 0x8aa094, undefined, .006); k.box(w - .26, .82, .014, w/2, .92, z, m, 0x8aa094, undefined, .006); } handle(k, w - .08, 1.02, s); }
  },
  doorframe(k, { w = 1, h = 2.12, kind = 'wood' }){ const m = kind === 'metal' || kind === 'grille' ? 'locker' : 'paintwood', c = kind === 'metal' || kind === 'grille' ? 0x7f8c86 : kind === 'double' || kind === 'front' ? 0x6a4a34 : 0x86988e, mm = kind === 'double' || kind === 'front' ? 'panel' : m; for (const s of [-1, 1]){ k.box(.055, h, .2, s*(w/2 - .0275), 0, 0, mm, c, undefined, .004); for (const z of [-1, 1]) k.box(.09, h + .06, .018, s*(w/2 + .012), 0, z*.09, mm, c, undefined, .004); } k.box(w - .11, .05, .2, 0, h - .05, 0, mm, c, undefined, .004); for (const z of [-1, 1]) k.box(w + .11, .09, .018, 0, h - .03, z*.09, mm, c, undefined, .004); },
  arch(k, { w = 2, h = 2.6 }){ for (const z of [-1, 1]){ k.box(w + .1, .1, .016, 0, h - .02, z*.088, 'plaster', 0xb8b0a0, undefined, .004); for (const s of [-1, 1]) k.box(.1, h, .016, s*w/2, 0, z*.088, 'plaster', 0xb8b0a0, undefined, .004); } },
  window(k, { w = 1.7, h = 1.55 }){ // basculante de escola: grade de caixilhos
    const c = 0x7a8a84; k.frame(w, h, .045, .06, 0, h/2, 0, 'paintwood', c); const nx = Math.max(2, Math.round(w/.42)), ny = Math.max(1, Math.round(h/.4)); for (let i = 1; i < nx; i++) k.box(.02, h - .06, .03, -w/2 + w*i/nx, .03, 0, 'paintwood', c, undefined, 0); for (let j = 1; j < ny; j++) k.box(w - .06, .02, .03, 0, h*j/ny, 0, 'paintwood', c, undefined, 0); k.box(w + .12, .035, .09, 0, -.03, .09, 'plaster', 0xa8a294, undefined, .006); },
};
function handle(k, x, y, s){ k.box(.035, .17, .008, x, y - .085, s*.03, 'brass', 0x8a7448, undefined, 0); k.tube([[x, y, s*.03], [x, y, s*.065], [x - .02, y, s*.075], [x - .11, y, s*.07]], .009, 'brass', 0x9a8250, 12, 6); }
function basin(k, x, y, z){ k.lathe([[.2, .008], [.21, .012], [.2, .015], [.17, 0], [.13, -.09], [.03, -.11], [0, -.11]], x, y, z, 'ceramic', CERAM, 28, 1, .82); k.cyl(.02, .02, .004, x, y - .108, z, 'black', 0x222222); k.tube([[x, y, z - .2], [x, y + .16, z - .2], [x, y + .2, z - .15], [x, y + .16, z - .06]], .011, 'steel', STEEL, 16, 7); k.box(.09, .012, .012, x, y + .14, z - .2, 'steel', STEEL, undefined, 0); }
function mirror(k, w, h){ k.pic(w - .06, h - .06, 0, 1.57, .0165, 'mirror:'); k.box(w, h, .012, 0, 1.57 - h/2, .006, 'black', 0x222222, undefined, 0); k.frame(w, h, .03, .022, 0, 1.57, .012, 'steel', 0x9a9c98); }
function trayGeo(k, x, y, z, c, liquid){ k.box(.5, .012, .38, x, y, z, 'ceramic', c, undefined, 0); for (const s of [-1, 1]){ k.box(.5, .07, .014, x, y, z + s*.185, 'ceramic', c, [s*.12, 0, 0], .004); k.box(.014, .07, .38, x + s*.245, y, z, 'ceramic', c, [0, 0, -s*.12], .004); } k.box(.47, .002, .35, x, y + .042, z, 'liquid', liquid, undefined, 0); }
let _s = 7; const rnd = () => (_s = (_s*16807) % 2147483647)/2147483647;
function branch(k, a, dir, r, len, depth, seed){ if (depth === 4) _s = seed; const d = dir.clone().normalize(), pts = [a.clone()]; for (let i = 1; i <= 3; i++) pts.push(pts[i - 1].clone().addScaledVector(d.add(V3((rnd() - .5)*.35, .05, (rnd() - .5)*.35)).normalize(), len/3));
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, r, depth > 2 ? 9 : 5), p = g.attributes.position, rs = (depth > 2 ? 9 : 5) + 1; for (let i = 0; i < p.count; i++){ const t = Math.floor(i/rs)/6, c = g.parameters.path.getPointAt(Math.min(1, t)), f = 1 - t*.42; p.setXYZ(i, c.x + (p.getX(i) - c.x)*f, c.y + (p.getY(i) - c.y)*f, c.z + (p.getZ(i) - c.z)*f); } g.computeVertexNormals(); k.add(g, 'oldwood', 0x6a5c50);
  if (depth > 0) for (let i = 0; i < (depth > 2 ? 3 : 2); i++){ const e = pts[i ? 3 : 2], nd = d.clone().add(V3((rnd() - .5)*1.7, rnd()*.6 - .1, (rnd() - .5)*1.7)).normalize(); branch(k, e, nd, r*.55, len*(.62 + rnd()*.2), depth - 1); } }

const cache = new Map();
export function buildProp(name, opt = {}){
  const key = propKey(name, opt); if (cache.has(key)) return cache.get(key);
  if (!P[name]) throw new Error('objeto desconhecido: ' + name);
  const k = new Kit(); P[name](k, opt); const r = k.done(); cache.set(key, r); return r;
}
export const propKey = (name, o = {}) => name + '|' + JSON.stringify([o.size || 0, o.data || 0, o.tint || 0, o.w || 0, o.h || 0, o.kind || 0, o.drop || 0]);
export const isProp = name => !!P[name];
export { Kit };
