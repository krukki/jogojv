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
