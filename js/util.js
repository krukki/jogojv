export const TAU = Math.PI*2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a)*t;
export const damp = (a, b, k, dt) => a + (b - a)*(1 - Math.exp(-k*dt));
export const smooth = (a, b, v) => { const t = clamp((v - a)/(b - a), 0, 1); return t*t*(3 - 2*t); };
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const r2 = v => Math.round(v*100)/100;
// gerador com semente: no online todos montam o mesmo andar a partir do mesmo número
export function makeRng(a){
  a >>>= 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296; };
  f.range = (a, b) => a + f()*(b - a);
  f.int = (a, b) => a + Math.floor(f()*(b - a + 1));
  f.pick = arr => arr[Math.floor(f()*arr.length)];
  f.shuffle = arr => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--){ const j = Math.floor(f()*(i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  return f;
}
export const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
