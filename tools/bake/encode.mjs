// Converte a saída do traçador em imagens: node encode.mjs <prefixo> <id> <nx> <nz> [pasta de módulos]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const [,, pre, id, nx, nz, mods] = process.argv, root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sharp = createRequire(path.join(mods || root, 'x.js'))('sharp');
const f32 = f => { const b = fs.readFileSync(f); return new Float32Array(b.buffer, b.byteOffset, b.length/4); };
// na fotografia é dia: abre as sombras como num papel de contraste baixo, senão o interior fica preto ao lado do pátio
const dia = id === 'foto' ? v => 1.35*Math.pow(Math.max(0, v)/1.35, .56) : v => v;
const enc = (v, max) => Math.round(255*Math.sqrt(Math.min(1, Math.max(0, v)/max)));
const lm = f32(pre + '.lm'), S = Math.sqrt(lm.length/7), out = Buffer.alloc(S*S*2*3);
// em cima: lua, sempre acesas, energia | embaixo: pisca (sempre), pisca (energia), oclusão
for (let i = 0; i < S*S; i++) for (let k = 0; k < 3; k++){ out[i*3 + k] = enc(dia(lm[i*7 + k]), 4); out[(S*S + i)*3 + k] = k < 2 ? enc(lm[i*7 + 3 + k], 4) : Math.round(255*Math.min(1, lm[i*7 + 5])); }
await sharp(out, { raw:{ width:S, height:S*2, channels:3 } }).webp({ quality:93, smartSubsample:true, effort:5 }).toFile(path.join(root, 'assets/light', id + '.webp'));
const pr = f32(pre + '.pr'), W = +nx, H = pr.length/6/nx, p = Buffer.alloc(W*H*2*3);
for (let i = 0; i < W*H; i++) for (let k = 0; k < 3; k++){ p[i*3 + k] = enc(dia(pr[i*6 + k]), 4); p[(W*H + i)*3 + k] = k < 2 ? enc(pr[i*6 + 3 + k], 4) : 0; }
await sharp(p, { raw:{ width:W, height:H*2, channels:3 } }).png({ compressionLevel:9 }).toFile(path.join(root, 'assets/light', id + '-sondas.png'));
if (process.env.PREVIEW) await sharp(Buffer.from(Array.from({ length:S*S*3 }, (_, i) => Math.min(255, 255*Math.sqrt(lm[((i/3) | 0)*7 + i % 3]*1.2)))), { raw:{ width:S, height:S, channels:3 } }).jpeg().toFile(process.env.PREVIEW);
console.log(id, S, fs.statSync(path.join(root, 'assets/light', id + '.webp')).size/1024 | 0, 'KB', fs.statSync(path.join(root, 'assets/light', id + '-sondas.png')).size/1024 | 0, 'KB');
