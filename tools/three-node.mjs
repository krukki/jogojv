// deixa o Node achar o Three.js guardado em vendor/ (node --import ./tools/three-node.mjs …)
import { register } from 'node:module';
const three = new URL('../vendor/three/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n){ return s === 'three' ? { url:${JSON.stringify(three)}, shortCircuit:true, format:'module' } : n(s, c); }`));
