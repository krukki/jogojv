import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
// vidro com transmissão faz o three desenhar a cena duas vezes: um relógio de parede custava mais que a sala
test('nenhum vidro de modelo refrata', () => { const s = readFileSync(new URL('../js/render/materials.js', import.meta.url), 'utf8'); assert.match(s, /if \(m\.transmission > 0\)\{ m\.transmission = 0;/); assert.doesNotMatch(s.replace(/m\.transmission/g, ''), /transmission\s*[:=]/); });
