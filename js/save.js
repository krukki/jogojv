/* Preferências e progresso, guardados no navegador. Se o navegador não deixar, o jogo segue sem salvar. */
const K = 'nao-se-mexa', D = { opts:{ sens:1, fov:66, vol:.9, gamma:1, quality:'', subs:true, soft:false, shake:true, name:'' }, run:null, pages:[], ends:[], seen:{} };
let mem; try { const s = JSON.parse(localStorage.getItem(K) || '{}'); mem = { ...D, ...s, opts:{ ...D.opts, ...s.opts }, seen:{ ...s.seen } }; } catch { mem = structuredClone(D); }
export const store = mem;
export function save(){ try { localStorage.setItem(K, JSON.stringify(mem)); } catch {} }
