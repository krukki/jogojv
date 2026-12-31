/* Preferências e progresso, guardados no navegador. Se o navegador não deixar, o jogo segue sem salvar. */
const K = 'nao-se-mexa', D = { opts:{ sens:1, fov:66, vol:.9, gamma:1, quality:'', subs:true, big:false, soft:false, shake:true, refl:true, neb:true, invert:false, tog:false, name:'' }, run:null, pages:[], ends:[], seen:{} };
export const NIVEIS = ['minima', 'baixa', 'media', 'alta'];
const FAIXA = { sens:[.3, 2.5], fov:[55, 90], vol:[0, 1], gamma:[.75, 1.5] }, ANDARES = 5;
// um save estragado não pode impedir o jogo de abrir: o que não fizer sentido volta ao padrão
export function limpa(s){
  const obj = v => v && typeof v === 'object' && !Array.isArray(v), textos = v => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string'))] : []; if (!obj(s)) s = {};
  const opts = { ...D.opts }; for (const k in opts){ const v = obj(s.opts) ? s.opts[k] : undefined; if (typeof v !== typeof opts[k] || Number.isNaN(v)) continue; opts[k] = FAIXA[k] ? Math.min(FAIXA[k][1], Math.max(FAIXA[k][0], v)) : v; }
  if (!['', ...NIVEIS].includes(opts.quality)) opts.quality = '';
  const r = s.run, n = (v, d) => Number.isFinite(v) ? v : d, run = obj(r) && Number.isInteger(r.floor) && r.floor >= 0 && r.floor < ANDARES ? { ...r, level:['leve', 'normal', 'dificil'].includes(r.level) ? r.level : 'normal', kept:textos(r.kept), stats:Object.fromEntries(['t', 'joao', 'shots', 'blur'].map(k => [k, n(r.stats?.[k], 0)])) } : null;
  return { opts, run, pages:textos(s.pages), ends:textos(s.ends), seen:obj(s.seen) ? { ...s.seen } : {}, ...(NIVEIS.includes(s.autoQ) ? { autoQ:s.autoQ } : {}), ...(s.corte === true ? { corte:true } : {}) };
}
let mem; try { mem = limpa(JSON.parse(localStorage.getItem(K) || '{}')); } catch { mem = limpa({}); }
export const store = mem;
// de volta ao que veio de fábrica, menos o nome
export function padrao(){ Object.assign(mem.opts, D.opts, { name:mem.opts.name }); delete mem.autoQ; delete mem.corte; save(); }
export function save(){ try { localStorage.setItem(K, JSON.stringify(mem)); } catch {} }
