/* TEXTOS: o que o jogo diz tem que bater com o que o jogo faz. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/story.js';
import { FLOORS } from '../js/floors.js';
import { LEVELS, Sim } from '../js/sim.js';

test('ao perder, o texto diz quantas exposições foram de verdade', () => {
  const nome = { 2:'Duas exposições', 3:'Três exposições', 4:'Quatro exposições' };
  for (const [k, l] of Object.entries(LEVELS)) assert.ok(T.lostText(l.shots).startsWith(nome[l.shots]), `${k}: ${T.lostText(l.shots)}`);
  for (const t of [...T.LOST, ...T.LOST_FOTO]) assert.doesNotMatch(t, /segunda|terceira|quarta/i);
});
test('a fala da última exposição é a mesma em qualquer dificuldade, e não sai antes', () => {
  for (const l of Object.values(LEVELS)) for (const foto of [false, true]){
    const f = Array.from({ length:l.shots }, (_, i) => T.shotSays(i + 1, l.shots, foto)), fim = foto ? '“Falta só você.”' : '“Ficou perfeita.”';
    assert.equal(f.at(-1), fim); assert.ok(!f.slice(0, -1).includes(fim)); assert.ok(f.every(Boolean));
  }
});
test('toda página tem autor, título, texto e uma sala que existe', () => {
  const ids = new Set();
  for (const f of FLOORS) for (const n of T.NOTES[f.id]){
    assert.ok(T.WRITERS[n.w], n.id); assert.ok(n.title && n.text, n.id); assert.ok(!ids.has(n.id), 'id repetido ' + n.id); ids.add(n.id);
    for (const r of n.r) assert.ok(f.rooms[r], `${n.id}: sala ${r} não existe em ${f.id}`);
  }
  assert.equal(ids.size, T.NOTE_TOTAL); assert.ok(T.TRUE_NEED <= T.NOTE_TOTAL);
});
test('todo andar tem objetivo e bilhetes do João para quem é pego', () => {
  for (let i = 0; i < FLOORS.length; i++){
    const s = new Sim({ floor:i, seed:5, level:'normal' }), g = T.GOALS[FLOORS[i].id](s);
    assert.ok(typeof g === 'string' && g.length > 5 && !/undefined|NaN/.test(g), g); assert.ok(T.JOAO_SAYS[FLOORS[i].id]?.length);
  }
});
test('um save estragado não impede o jogo de abrir, e um save bom passa intacto', async () => {
  const { limpa } = await import('../js/save.js');
  for (const s of [null, 7, [], 'x', { run:{ floor:9 } }, { run:{ floor:'2' } }, { run:5, pages:null, ends:7, opts:{ fov:'x', vol:9, quality:'ultra' } }, { run:{ floor:2 } }]){
    const r = limpa(s); assert.ok(r.run === null || FLOORS[r.run.floor] && LEVELS[r.run.level] && Array.isArray(r.run.kept) && r.run.stats.t === 0); assert.ok(Array.isArray(r.pages) && Array.isArray(r.ends)); assert.equal(r.opts.fov, 66); assert.ok(r.opts.vol <= 1); assert.equal(r.opts.quality, '');
  }
  const bom = { opts:{ sens:1.4, fov:80, vol:.5, gamma:1.1, quality:'media', subs:false, big:true, soft:true, shake:false, refl:false, neb:false, invert:true, tog:true, name:'Ana' }, run:{ floor:4, level:'dificil', seed:33, kept:['t1'], filter:1, bulbs:2, stats:{ t:90, joao:1, shots:2, blur:3 } }, pages:['t1'], ends:['pose'], seen:{ a:1 }, autoQ:'baixa' };
  assert.deepEqual(limpa(structuredClone(bom)), bom);
});
