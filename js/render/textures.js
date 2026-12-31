/* Texturas: arquivos (Poly Haven, CC0), ruído gerado e carregador com limite de tamanho por qualidade. */
import * as THREE from 'three';
import { makeRng } from '../util.js';

const BASE = 'assets/tex/';
export const SETS = {   // tamanho real da repetição (m) e cor média (linear aprox.) para poder tingir
  plaster:['painted_plaster_wall', 2, [.40, .36, .35]], damaged:['damaged_plaster', 1.85, [.31, .23, .17]], cracked:['cracked_concrete_wall', 1, [.50, .43, .34]],
  terrazzo:['terrazzo_tiles', 2, [.25, .16, .10]], mosaic:['old_mosaic_floor', 2, [.15, .11, .07]], checker:['checkered_pavement_tiles', 2, [.10, .07, .05]],
  parquet:['herringbone_parquet', 3.4, [.30, .17, .08]], oldwood:['old_wood_floor', 3, [.095, .07, .047]], concrete:['concrete_floor_damaged_01', 5, [.08, .06, .036]],
  square:['worn_tile_floor', 2, [.07, .06, .045]], tile:['long_white_tiles', 1.27, [.62, .57, .46]], cement:['concrete_wall_006', 2, [.11, .084, .06]],
  brick:['worn_brick_wall', 2, [.25, .2, .16]], panel:['wooden_panels', 2.1, [.08, .017, .007]], ceiling:['ceiling_interior', 2, [.195, .16, .133]],
  metal:['green_metal_rust', 1, [.05, .073, .033]], peel:['wood_peeling_paint_weathered', .76, [.065, .055, .043]], rust:['rusty_metal_02', 1, [.42, .28, .11]],
};
export class TexLib {
  constructor(renderer, maxSize, aniso = 8, relevo = true){ this.relevo = relevo; this.max = maxSize; this.aniso = Math.min(aniso, renderer.capabilities.getMaxAnisotropy()); this.cache = new Map(); this.pending = []; this.used = new Set(); }
  load(file, srgb){ this.used.add(file);
    if (this.cache.has(file)) return this.cache.get(file);
    const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    this.cache.set(file, t);
    this.pending.push(loadImage(file, this.max).then(img => { t.image = img; t.needsUpdate = true; }));
    return t;
  }
  set(name, arm = true){ const [f] = SETS[name]; return { diff:this.load(BASE + f + '_diff.webp', true), nor:this.relevo ? this.load(BASE + f + '_nor_gl.webp', false) : null, arm:arm ? this.load(BASE + f + '_arm.webp', false) : null, tile:SETS[name][1], mean:SETS[name][2] }; }
  // tira da placa de vídeo o que o andar novo não usa (a imagem fica guardada e volta sozinha se precisar)
  free(){ for (const [f, t] of this.cache) if (!this.used.has(f)) t.dispose(); }
  async ready(){ while (this.pending.length){ const p = this.pending; this.pending = []; await Promise.all(p); } }
}
export async function loadImage(url, max = 4096, flip = true){
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = url; await img.decode().catch(() => { throw new Error('não carregou: ' + url); });
  if (img.naturalWidth <= max) return img;
  const c = document.createElement('canvas'), k = max/img.naturalWidth; c.width = max; c.height = Math.round(img.naturalHeight*k);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c;
}
// ruído que repete sem emenda: r e g = nuvens grandes e médias, b = fino, a = branco
export function noiseTexture(size = 256){
  const d = new Uint8Array(size*size*4), layer = (cells, seed) => { const r = makeRng(seed), g = Float32Array.from({ length:cells*cells }, () => r()); return (x, y) => { const u = x*cells, v = y*cells, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, a = fu*fu*(3 - 2*fu), b = fv*fv*(3 - 2*fv), q = (p, k) => g[((k + cells) % cells)*cells + (p + cells) % cells]; return (q(i, j)*(1 - a) + q(i + 1, j)*a)*(1 - b) + (q(i, j + 1)*(1 - a) + q(i + 1, j + 1)*a)*b; }; };
  const oct = (base, n, seed) => { const L = Array.from({ length:n }, (_, k) => layer(base << k, seed + k*17)); return (x, y) => { let s = 0, w = 0, a = 1; for (const l of L){ s += l(x, y)*a; w += a; a *= .55; } return s/w; }; };
  const A = oct(4, 6, 11), B = oct(9, 5, 99), C = oct(32, 3, 7), W = makeRng(5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++){ const i = (y*size + x)*4, u = x/size, v = y/size, s = t => Math.max(0, Math.min(255, (t - .5)*1.9*255 + 127)); d[i] = s(A(u, v)); d[i + 1] = s(B(u, v)); d[i + 2] = s(C(u, v)); d[i + 3] = W()*255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// máscara da lanterna: centro quente, anéis fracos e borda suja, como numa lanterna de verdade
export const CONE = .68; // meia abertura do facho, em radianos
export function cookieTexture(){
  const s = 256, data = new Uint16Array(s*s*4), H = THREE.DataUtils.toHalfFloat, n = makeRng(3), dirt = Array.from({ length:26 }, () => [n()*s, n()*s, 4 + n()*22, n()*.10]);
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++){ const r = Math.hypot(i - s/2, j - s/2)/(s/2); // como numa lanterna de verdade: miolo forte, coroa em volta e um halo fraco que acaba numa borda macia (a = ângulo a partir do centro)
    const a = Math.atan(r*Math.tan(CONE)); let v = .74*Math.exp(-((a/.15)**2)) + .25*Math.exp(-((a/.32)**2)) + .10 + .03*Math.exp(-(((a - .47)/.05)**2)); { const q = Math.max(0, Math.min(1, (CONE - a)/.20)); v *= q*q*(3 - 2*q); } for (const [x, y, q, k] of dirt){ const d = Math.hypot(i - x, j - y)/q; if (d < 1) v *= 1 - k*(1 - d); } const g = Math.min(1, v), o = (j*s + i)*4; data[o] = H(g); data[o + 1] = H(g*(.985 - r*.03)); data[o + 2] = H(g*(.95 - r*.09)); data[o + 3] = H(1); }
  const t = new THREE.DataTexture(data, s, s, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
