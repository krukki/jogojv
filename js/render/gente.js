/* A turma do 3º B. Corpos feitos em código: cada parte é um tubo de seção variável ao longo de um osso.
   Os rostos ficaram na foto antiga: há cabeça, há cabelo, não há traço. */
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { makeRng } from '../util.js';
const V3 = THREE.Vector3, v = (x, y, z) => new V3(x, y, z), TAU = Math.PI*2, lerp = (a, b, t) => a + (b - a)*t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a)/(b - a))); return t*t*(3 - 2*t); };
const spow = (c, e) => Math.sign(c)*Math.pow(Math.abs(c), e), col = h => new THREE.Color(h), gauss = (x, y, sx, sy) => Math.exp(-(x*x)/(sx*sx) - (y*y)/(sy*sy));
let DET = 1; export const detalhe = d => { DET = d; }; const mn = (n, k, lo) => Math.max(lo, Math.round(n*k));
const wob = (a, y, s) => Math.sin(a*2 + y*9 + s)*.5 + Math.sin(a*3 - y*17 + s*2.1)*.3 + Math.sin(a*5 + y*31 + s*3.7)*.2;   // dobra de pano

// grade de n×m pontos fechada em volta; f(i, j) devolve { p, c, uv }
function grade(n, m, f){
  if (DET < 1){ n = mn(n, DET, 2); m = m > 40 ? mn(m/2, DET, 16)*2 : mn(m, DET, 5); }
  const P = new Float32Array((n + 1)*(m + 1)*3), C = P.slice(), U = new Float32Array((n + 1)*(m + 1)*2), I = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++){ const k = i*(m + 1) + j, q = f(i/n, j/m*TAU); P.set([q.p.x, q.p.y, q.p.z], k*3); C.set([q.c.r, q.c.g, q.c.b], k*3); U.set(q.uv || [0, 0], k*2); if (i < n && j < m){ const a = k, b = k + m + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i <= n; i++){ const a = i*(m + 1), b = a + m, q = v(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, q.x, q.y, q.z); N.setXYZ(b, q.x, q.y, q.z); } return g;
}
/* pts: ossos; raios: [t 0..1, rx, rz, quadratura]; front = para onde aponta o eixo z da seção */
function tubo(out, pts, raios, o){
  const c = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(pts[0], pts[1]), L = c.getLength(), F = o.front || v(0, 0, 1), base = o.cor.isColor ? o.cor : col(o.cor);
  const R = t => { let i = 0; while (i < raios.length - 2 && t > raios[i + 1][0]) i++; const a = raios[i], b = raios[i + 1], k = ss(0, 1, (t - a[0])/(b[0] - a[0] || 1)); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3] || 2, b[3] || 2, k)]; };
  out.push(grade(o.n || 10, o.m || 14, (u, a) => { const t = u, p = c.getPoint(t), T = c.getTangent(t), Z = F.clone().addScaledVector(T, -F.dot(T)).normalize(), X = T.clone().cross(Z), [rx, rz, e] = R(t), w = 1 + (o.dobra || 0)*wob(a, t*L, o.s || 0), k = o.forma ? o.forma(t, a) : 1; return { p:p.addScaledVector(X, spow(Math.cos(a), 2/e)*rx*w*k).addScaledVector(Z, spow(Math.sin(a), 2/e)*rz*w*k), c:o.tinta ? o.tinta(base, t, a) : base, uv:o.pano ? [a*rx, t*L] : null }; }));
}
/* ---------- cabeça ---------- */
const dirOf = (u, a) => { const f = (u - .5)*Math.PI, y = Math.sin(f), r = Math.cos(f); return v(r*Math.cos(a), y, r*Math.sin(a)); };
const cranio = d => { const lo = Math.max(0, -d.y), hi = Math.max(0, d.y); let x = d.x*.0745*(1 - .30*Math.pow(lo, 1.5)) , y = d.y*(d.y > 0 ? .105 : .118), z = d.z*(d.z > 0 ? .088 - .006*hi : .098 - .034*Math.pow(lo, 1.2)); if (d.z > 0){ z += .013*gauss(d.x, d.y + .16, .17, .20) - .006*(gauss(d.x - .36, d.y - .10, .2, .13) + gauss(d.x + .36, d.y - .10, .2, .13)) + .006*gauss(d.x, d.y + .62, .4, .2) - .004*gauss(d.x, d.y + .44, .3, .08); } z += .012*lo; return v(x, y, z); };
export const PELES = [0xb98a6c, 0x8f5f43, 0xd0a488, 0x6b432e, 0xa87455], CABELOS = [0x17110e, 0x2a1a12, 0x100d0c, 0x3a2618];
function cabeca(tipo, pele, cabelo, s){
  const out = [], P = col(pele), H = col(cabelo), R = makeRng(s*77 + 5), ph = [R()*9, R()*9, R()*9];
  // sombra onde haveria olhos e boca, como em foto tremida
  out.push(grade(18, 24, (u, a) => { const d = dirOf(u, a), f = d.z > 0 ? .42*(gauss(d.x - .36, d.y - .07, .27, .12) + gauss(d.x + .36, d.y - .07, .27, .12)) + .26*gauss(d.x, d.y + .48, .34, .07) + .10*gauss(d.x, d.y + .30, .2, .08) : 0; return { p:cranio(d), c:P.clone().multiplyScalar(1 - f) }; }));
  for (const x of [-1, 1]) out.push(new THREE.SphereGeometry(1, 8, 7).scale(.010, .029, .018).rotateY(-x*.35).translate(x*.0765, -.012, -.006));
  tubo(out, [v(0, -.20, -.022), v(0, -.13, -.016), v(0, -.06, -.008)], [[0, .062, .058], [.5, .050, .052], [1, .048, .05]], { cor:P.clone().multiplyScalar(.86), n:5, m:14 });
  const noise = d => .5 + .5*(Math.sin(d.x*11 + ph[0] + d.y*4)*.4 + Math.sin(d.z*13 + ph[1] - d.y*7)*.35 + Math.sin(d.x*29 + d.z*23 + ph[2])*.25);
  // linha do cabelo: alta na testa, baixa na nuca
  const linha = d => { const f = d.z*.5 + .5, lado = Math.abs(d.x); if (tipo === 'curto') return lerp(-.50, .52, ss(.12, .82, f)) - .05*lado; if (tipo === 'crespo') return lerp(-.42, .50, ss(.15, .8, f)); return lerp(-.95, .50, ss(.40, .86, f)) + .12*ss(.3, 0, lado)*ss(.8, 1, f); };
  const alt = { curto:.013, crespo:.040, chanel:.022, longo:.016, rabo:.011 }[tipo];
  out.push(grade(20, 26, (u, a) => { const d = dirOf(u, a), q = cranio(d), h = ss(-.05, .07, d.y - linha(d) + (noise(d) - .5)*.06), n = noise(d), k = lerp(-.010, alt*(.55 + .75*n + (tipo === 'crespo' ? .22*Math.sin(d.x*47)*Math.sin(d.y*51)*Math.sin(d.z*43) : 0)) + (d.y > .5 && tipo === 'curto' ? .008 : 0), h); return { p:q.addScaledVector(d, k), c:H.clone().multiplyScalar(.7 + .75*n) }; }));
  const fio = (b, t, a) => b.clone().multiplyScalar(.7 + .6*(.5 + .5*Math.sin(a*13 + ph[0])*Math.sin(a*7 + t*3)));
  if (tipo === 'longo'){ tubo(out, [v(0, .03, -.058), v(0, -.10, -.082), v(0, -.24, -.090), v(0, -.35, -.075)], [[0, .070, .040], [.4, .086, .036], [.8, .078, .026], [1, .046, .010]], { cor:H, n:12, m:22, tinta:fio, forma:(t, a) => 1 + .05*Math.sin(a*13 + ph[1]) }); for (const x of [-1, 1]) tubo(out, [v(x*.066, .045, .020), v(x*.082, -.05, .022), v(x*.080, -.16, .030), v(x*.066, -.25, .046)], [[0, .010, .022], [.4, .015, .026], [1, .005, .009]], { cor:H, n:9, m:9, tinta:fio }); }
  if (tipo === 'chanel') tubo(out, [v(0, .02, -.03), v(0, -.06, -.035), v(0, -.125, -.030)], [[0, .078, .068], [.6, .092, .072, 2.4], [1, .084, .062, 2.4]], { cor:H, n:7, m:26, tinta:fio, forma:(t, a) => Math.sin(a) > .35 ? .80 : 1 + .03*Math.sin(a*15) });
  if (tipo === 'rabo'){ out.push(new THREE.TorusGeometry(.017, .008, 6, 12).translate(0, .035, -.112)); tubo(out, [v(0, .035, -.100), v(0, .030, -.145), v(0, -.06, -.165), v(0, -.18, -.140), v(0, -.25, -.125)], [[0, .012, .012], [.3, .028, .024], [.7, .026, .020], [1, .005, .004]], { cor:H, n:12, m:12, tinta:fio }); }
  for (const g of out) if (!g.attributes.color){ const n = g.attributes.position.count, c = new Float32Array(n*3), q = g.type === 'TorusGeometry' ? col(0x8a2030) : P.clone().multiplyScalar(.92); for (let i = 0; i < n; i++) c.set([q.r, q.g, q.b], i*3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.attributes.uv.array.fill(0); }
  return mergeGeometries(out);
}
/* ---------- poses: cotovelo, punho e direção da mão de cada lado (x positivo = para fora) ---------- */
const POSES = [
  { b:[[.232, 1.115, -.02], [.238, .870, .025], [0, -1, .10], .25] }, { b:[[.262, 1.130, -.085], [.085, .960, -.165], [-1, -.35, -.05], .3] }, { b:[[.252, 1.115, .035], [.060, .925, .165], [-.9, -.55, .15], .3] },
  { d:[[.225, 1.275, .215], [.165, 1.345, .455], [-.10, .10, 1], 0], e:[[.234, 1.115, -.03], [.246, .872, .0], [.1, -1, .1], .15] }, { b:[[.222, 1.205, .20], [.140, 1.240, .44], [-.12, -.05, 1], 0] },
  { d:[[.222, 1.235, .205], [.150, 1.270, .445], [-.1, 0, 1], .05], e:[[.232, 1.130, -.09], [.240, .905, -.13], [0, -1, .1], .3], passo:1 }, { d:[[.232, 1.375, .205], [.170, 1.560, .365], [-.1, .65, .75], 0], e:[[.242, 1.115, .02], [.236, .878, .085], [0, -1, .25], .1] },
  { b:[[.226, 1.130, .125], [.182, .925, .255], [0, -.75, .65], .1], passo:-1, inclina:.20 },
];
const PANO = { camisa:0xd9d5c8, calca:0x23262e, saia:0x232a3c, meia:0xd8d4c8 };
function mao(out, W, H, lado, curl, pele){ const T = v(...H).normalize(); T.x *= lado; const up = Math.abs(T.y) > .8 ? v(0, 0, 1) : v(0, 1, 0), S = T.clone().cross(up).normalize(), N = S.clone().cross(T).normalize(); // S atravessa a palma; N sai das costas da mão
  const at = (t, s, n) => W.clone().addScaledVector(T, t).addScaledVector(S, s).addScaledVector(N, n); tubo(out, [at(-.012, 0, 0), at(.035, 0, .002), at(.088, 0, 0)], [[0, .025, .020], [.5, .036, .015, 2.6], [1, .037, .011, 2.6]], { cor:pele, front:N, n:5, m:10 });
  [[-.028, .058], [-.0095, .070], [.0095, .066], [.028, .052]].forEach(([s, l], i) => { const e = 1 + (1 - curl)*.35, q = curl*1.25; tubo(out, [at(.080, s, 0), at(.080 + l*.5, s*e, -l*.18*q), at(.080 + l*(1 - .35*q), s*(e + .15), -l*.72*q)], [[0, .0092, .0088], [.6, .0078, .0074], [1, .0042, .004]], { cor:pele, front:N, n:5, m:6 }); });
  const th = lado*(Math.abs(T.y) > .8 ? 1 : -1); tubo(out, [at(.018, th*.024, -.004), at(.050, th*.052, -.014), at(.082, th*(.060 + .012*(1 - curl)), -.022)], [[0, .013, .011], [.6, .0095, .009], [1, .005, .005]], { cor:pele, front:N, n:5, m:6 }); }
export function corpo(tipo, pose, pele, s = 0){
  const out = [], P = POSES[pose], menina = tipo === 'f', tilt = P.inclina || 0, inc = new THREE.Matrix4().makeTranslation(0, .92, 0).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeTranslation(0, -.92, 0)), up = [], C = col(PANO.camisa), sk = col(pele), sh = menina ? .92 : 1, suja = (b, t, a) => b.clone().multiplyScalar(.93 + .07*Math.sin(a*2 + s) - .16*ss(.10, 0, t));
  // camisa, gola, vista com botões, bolso
  const barra = menina ? .965 : .845; tubo(up, [v(0, barra, 0), v(0, 1.08, .004), v(0, 1.25, .002), v(0, 1.46, -.012)], menina ? [[0, .118, .088, 2.2], [.30, .124, .094, 2.2], [.60, .143, .114, 2.2], [.76, .143, .098, 2.2], [.86, .122, .080, 2.1], [.94, .082, .064], [1, .056, .055]] : [[0, .160, .120, 2.4], [.22, .153, .116, 2.4], [.40, .149, .111, 2.3], [.64, .165, .114, 2.3], [.78, .164, .100, 2.3], [.87, .138, .084, 2.1], [.94, .090, .068], [1, .058, .056]], { cor:C, n:18, m:24, dobra:.024, s, pano:1, tinta:suja });
  tubo(up, [v(0, 1.432, -.006), v(0, 1.470, -.010)], [[0, .074, .072], [1, .064, .062]], { cor:C, n:2, m:20, pano:1 }); for (const x of [-1, 1]) tubo(up, [v(x*.012, 1.448, .064), v(x*.046, 1.418, .078), v(x*.058, 1.392, .080)], [[0, .012, .003], [.5, .022, .003], [1, .003, .002]], { cor:C, n:4, m:8, pano:1 });
  const frente = y => (menina ? .100 : .121) + .004; for (let i = 0; i < 5; i++) up.push(new THREE.SphereGeometry(.0052, 6, 5).scale(1, 1, .5).translate(0, 1.37 - i*.085, frente() - (i ? 0 : .012)));
  // braços
  for (const x of [-1, 1]){ const q = P.b || (x > 0 ? P.d : P.e), S = v(x*.152*sh, 1.366, -.006), E = v(x*q[0][0]*sh, q[0][1], q[0][2]), W = v(x*q[1][0]*sh, q[1][1], q[1][2]), F = v(0, .25, 1).normalize(), M = S.clone().lerp(E, .80); const f2 = Math.abs(E.clone().sub(S).normalize().z) > .55 ? v(0, 1, 0) : F, f3 = Math.abs(W.clone().sub(E).normalize().z) > .55 ? v(0, 1, 0) : F;
    tubo(up, [v(x*.095*sh, 1.398, -.006), S, M], [[0, .026, .044], [.36, .044, .054], [.7, .052, .056], [1, .060, .060]], { cor:C, front:f2, n:8, m:14, dobra:.05, s:s + x, pano:1, tinta:(b, t) => b.clone().multiplyScalar(t > .97 ? .55 : 1) });
    tubo(up, [S.clone().lerp(E, .45), E, E.clone().lerp(W, .45), W.clone().addScaledVector(W.clone().sub(E).normalize(), .012)], [[0, .042, .044], [.32, .036, .038], [.55, .038, .037], [1, .0235, .021]], { cor:sk, front:f3, n:12, m:12 }); mao(up, W, q[2], x, q[3], sk); }
  // pernas
  const legs = P.passo ? [-1, 1].map(x => x*P.passo > 0 ? [v(x*.076, .87, .0), v(x*.086, .485, menina ? .105 : .135), v(x*.090, .085, menina ? .165 : .205)] : [v(x*.076, .87, -.0), v(x*.086, .475, menina ? -.055 : -.045), v(x*.088, .120, menina ? -.225 : -.265)]) : [-1, 1].map(x => [v(x*.076, .87, 0), v(x*.084, .485, .012), v(x*.090, .075, -.012)]);
  legs.forEach((L, i) => { const x = i*2 - 1, A = L[2], tr = P.passo && x*P.passo < 0; if (menina){ tubo(out, [L[0].clone().lerp(L[1], .3), L[1], L[1].clone().lerp(A, .38)], [[0, .064, .066], [.6, .046, .048], [1, .048, .052]], { cor:sk, n:10, m:12 }); tubo(out, [L[1].clone().lerp(A, .34), L[1].clone().lerp(A, .5), A.clone().add(v(0, -.03, 0))], [[0, .053, .057], [.1, .051, .055], [.4, .048, .052], [1, .034, .040]], { cor:PANO.meia, n:9, m:12, pano:1, dobra:.03, s }); }
    else tubo(out, [L[0], L[1], A.clone().add(v(0, -.02, 0))], [[0, .078, .090, 2.2], [.3, .075, .086, 2.2], [.55, .064, .072, 2.2], [.85, .060, .070, 2.3], [1, .064, .078, 2.3]], { cor:PANO.calca, n:13, m:13, dobra:.045, s:s + x*2, pano:1 });
    const y0 = tr ? .055 : 0, g = []; tubo(g, [v(0, .046, -.090), v(0, .052, -.045), v(0, .048, .04), v(0, .034, .125), v(0, .030, .165)], [[0, .022, .030], [.2, .037, .048], [.5, .040, .044], [.8, .043, .030], [1, .020, .016]], { cor:menina ? 0x15120f : 0x1b1918, front:v(0, 1, 0), n:9, m:10 }); tubo(g, [v(0, .010, -.098), v(0, .010, .02), v(0, .010, .172)], [[0, .026, .010], [.1, .040, .011, 3], [.55, .043, .011, 3], [.85, .046, .011, 3], [1, .020, .009]], { cor:menina ? 0x0f0d0c : 0x8f8b82, front:v(0, 1, 0), n:6, m:10 });
    for (const q of g){ q.rotateX(tr ? .75 : 0).rotateY(x*.10).translate(A.x, tr ? A.y - .06 : y0, A.z + (tr ? -.02 : .02)); out.push(q); } });
  if (menina){ tubo(out, [v(0, 1.005, 0), v(0, .955, 0), v(0, .72, .004), v(0, .535, .006)], [[0, .120, .090, 2.2], [.14, .128, .098, 2.2], [.5, .172, .146], [1, .212, .194]], { cor:PANO.saia, n:9, m:64, pano:1, forma:(t, a) => 1 + .034*ss(.12, .7, t)*Math.sign(Math.sin(a*16))*Math.pow(Math.abs(Math.sin(a*16)), .5), tinta:(b, t, a) => b.clone().multiplyScalar(.75 + .35*(.5 + .5*Math.sin(a*16 + .8))) }); }
  else { tubo(out, [v(0, .79, 0), v(0, .88, 0), v(0, 1.0, 0)], [[0, .050, .076], [.35, .134, .102, 2.3], [1, .138, .102, 2.3]], { cor:PANO.calca, n:5, m:18, pano:1 }); }
  for (const g of up){ if (!g.attributes.color){ const n = g.attributes.position.count, c = new Float32Array(n*3).fill(.45); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.attributes.uv.array.fill(0); } g.applyMatrix4(inc); out.push(g); }
  const h = v(0, 1.602, -.002).applyMatrix4(inc); return { geo:mergeGeometries(out), pescoco:[h.x, h.y, h.z], tilt };
}
export const TIPOS = [['m', 'curto'], ['f', 'longo'], ['m', 'crespo'], ['f', 'rabo'], ['m', 'curto'], ['f', 'chanel'], ['f', 'crespo']];
export { cabeca, POSES };
/* ---------- a turma na arquibancada ---------- */
export const quem = k => { const t = k % TIPOS.length, [g, c] = TIPOS[t]; return { t, g, c, pele:PELES[t % PELES.length], cabelo:CABELOS[t % CABELOS.length] }; };
export function turmaParada(F){
  const corpos = [], cabecas = [], up = new V3(0, 1, 0), q = new THREE.Quaternion(), M = new Map(); let voce = null, joao = null;
  for (const p of F.turma){ if (p.tipo === 'joao') joao = p; if (p.tipo === 'vago' || p.tipo === 'joao') continue; const w = p.tipo === 'voce' ? { t:0, g:'m', c:'curto', pele:0xffffff, cabelo:0xffffff } : quem(p.v), pose = p.tipo === 'voce' ? 0 : (p.v >> 3) % 3, k = w.t + '|' + pose + p.tipo, r = makeRng(p.v + 11); if (!M.has(k)) M.set(k, corpo(w.g, pose, w.pele, w.t));
    const B = M.get(k), s = p.tipo === 'voce' ? 1.02 : .95 + r()*.09, yaw = (r() - .5)*.16, m = new THREE.Matrix4().compose(v(p.x, p.y, p.z), q.setFromAxisAngle(up, yaw).clone(), v(s, s, s)), nk = v(...B.pescoco).applyMatrix4(m), g = B.geo.clone().applyMatrix4(m);
    if (p.tipo === 'voce'){ const h = cabeca('curto', 0xffffff, 0xffffff, 0).scale(s, s, s).translate(nk.x, nk.y, nk.z); voce = { geo:mergeGeometries([g, h]), x:p.x, y:p.y, z:p.z }; continue; } corpos.push(g); cabecas.push({ t:w.t, c:w.c, pele:w.pele, cabelo:w.cabelo, x:nk.x, y:nk.y, z:nk.z, yaw, s, y0:yaw, p0:(r() - .5)*.08 }); }
  return { geo:mergeGeometries(corpos), cabecas, voce, joao }; }
