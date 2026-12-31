import test from 'node:test'; import assert from 'node:assert/strict'; import { nivelDaPlaca } from '../js/util.js'; import { limpa, NIVEIS } from '../js/save.js'; import { readFileSync } from 'node:fs';
test('a placa de vídeo decide a qualidade inicial', () => {
  for (const [n, q] of [['ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'minima'], ['ANGLE (Intel, Intel(R) HD Graphics 620 (0x00005916) Direct3D11)', 'minima'], ['ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)', 'baixa'], ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)', 'media'],
    ['ANGLE (NVIDIA, NVIDIA GeForce GT 710 Direct3D11)', 'baixa'], ['ANGLE (NVIDIA, NVIDIA GeForce GTX 750 Ti Direct3D11)', 'media'], ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11)', 'alta'], ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', 'alta'], ['ANGLE (NVIDIA, NVIDIA GeForce MX150 Direct3D11)', 'media'], ['NVIDIA GeForce GTX 980, or similar', 'alta'],
    ['ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11)', 'media'], ['ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)', 'media'], ['ANGLE (AMD, AMD Radeon RX 580 Direct3D11)', 'alta'], ['ANGLE (AMD, AMD Radeon(TM) R5 Graphics Direct3D11)', 'minima'], ['ANGLE (AMD, AMD Radeon HD 5450 Direct3D11)', 'minima'],
    ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', 'minima'], ['Microsoft Basic Render Driver', 'minima'], ['Apple M1', 'alta'], ['', 'media']]) assert.equal(nivelDaPlaca(n), q, n);
});
test('todo nível existe no desenho, na tela de ajustes e no save', () => {
  const r = readFileSync(new URL('../js/render/index.js', import.meta.url), 'utf8'), u = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  for (const n of NIVEIS){ assert.match(r, new RegExp(`\\n  ${n}:\\{`)); assert.ok(u.includes(`['${n}', '`)); assert.equal(limpa({ opts:{ quality:n }, autoQ:n }).autoQ, n); assert.equal(limpa({ opts:{ quality:n } }).opts.quality, n); }
  assert.equal(limpa({}).opts.refl, true); assert.equal(limpa({ opts:{ neb:false } }).opts.neb, false); assert.equal(limpa({ corte:'x' }).corte, undefined);
});
