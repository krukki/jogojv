/* Materiais. Toda superfície usa o material físico do Three.js com três luzes nossas por cima:
   1) luz pré-calculada (mapa de luz nas paredes, sondas nos objetos), em cinco grupos que ligam/desligam;
   2) até LN luzes móveis (lanterna dos outros, luz vermelha, clarões), com sombra das paredes num mapa polar;
   3) brilho das lâmpadas próximas em piso molhado, metal e azulejo. */
import * as THREE from 'three';
import { SETS } from './textures.js';
import { TILE } from './props.js';

export const LN = 4, SN = 4, VIS_W = 256;
const v4 = n => Array.from({ length:n }, () => new THREE.Vector4());
export function lightUniforms(){
  return { tLM:{ value:null }, tProbe:{ value:null }, uPD:{ value:new THREE.Vector4(1, 1, 1, 1) }, uG:{ value:Array.from({ length:5 }, () => new THREE.Vector3()) },
    uLP:{ value:v4(LN) }, uLC:{ value:v4(LN) }, uLD:{ value:v4(LN) }, tVis:{ value:null },
    uSP:{ value:v4(SN) }, uSC:{ value:v4(SN) }, uSB:{ value:v4(SN) }, tNoise:{ value:null }, uTime:{ value:0 }, uWet:{ value:1 }, uTP:{ value:new THREE.Vector3() }, uTD:{ value:new THREE.Vector3(0, 0, -1) }, uTC:{ value:new THREE.Color(0, 0, 0) },
    uVelho:{ value:1 }, uBr:{ value:new THREE.Vector3() }, uSolR:{ value:new THREE.Vector4() }, uSolD:{ value:new THREE.Vector4(0, 1, 0, 3) }, uSolC:{ value:new THREE.Vector3() },
    tAnt:{ value:null }, tAntD:{ value:null }, uAntVP:{ value:new THREE.Matrix4() }, uAnt:{ value:new THREE.Vector4(.04, 90, 0, 720) } }; // quadro anterior, para os reflexos; e, antes disso, só na fotografia: paredes limpas, papel em branco e o sol do pátio
}
const VERT_PARS = `
varying vec3 vWP;
#ifdef JV_LM
  attribute vec2 aLM; attribute vec3 aT; attribute vec4 aLow; attribute vec4 aHigh; varying vec2 vLM; varying vec3 vT; varying vec3 vBt; varying vec3 vLow; varying vec3 vHigh; varying vec2 vInfo; varying vec2 vUvm;
#else
  uniform highp sampler3D tProbe; uniform vec4 uPD; uniform vec3 uG[5];
  #ifdef JV_CPU
    uniform vec3 uAmb[3];
  #else
    attribute vec4 aBox;
  #endif
  varying vec3 vAmb;
  vec3 jvProbe(vec3 p, float f){
    float ly = p.y < .8 ? (p.y - .15)/.65 : p.y < 1.6 ? 1. + (p.y - .8)/.8 : 2. + (p.y - 1.6);
    ly = clamp(ly, 0., 3.); vec2 q = vec2(p.x/uPD.x, p.z/uPD.z);
    vec3 a = texture(tProbe, vec3(q, (f*4. + ly + .5)/24.)).rgb, b = texture(tProbe, vec3(q, (12. + f*4. + ly + .5)/24.)).rgb;
    a *= a*4.; b *= b*4.; return uG[0]*a.r + uG[1]*a.g + uG[2]*a.b + uG[3]*b.r + uG[4]*b.g;
  }
#endif
#ifdef JV_LAMP
  attribute float aLamp; varying float vLamp;
#endif
`;
const VERT_MAIN = `
vec4 jvW = vec4(transformed, 1.);
vec3 jvN = objectNormal;
#ifdef USE_INSTANCING
  jvW = instanceMatrix*jvW; jvN = mat3(instanceMatrix)*jvN;
#endif
jvW = modelMatrix*jvW; vWP = jvW.xyz; jvN = normalize(mat3(modelMatrix)*jvN);
#ifdef JV_LM
  vLM = aLM; vT = normalize(normalMatrix*aT); vBt = normalize(cross(vNormal, vT)); vLow = aLow.rgb; vHigh = aHigh.rgb; vInfo = vec2(aLow.a, aHigh.a); vUvm = uv;
#else
  #ifdef JV_CPU
    vec3 a0 = jvN.y > 0. ? uAmb[0] : uAmb[1], a2 = uAmb[2];
  #else
    vec3 jp = jvW.xyz + jvN*.16; jp.xz = clamp(jp.xz, aBox.xy + .24, aBox.zw - .24);
    vec3 a0 = jvProbe(jp, jvN.y > 0. ? 0. : 1.), a2 = jvProbe(jp, 2.);
  #endif
  float jy = jvN.y; vAmb = mix(a2, a0, jy*jy);
#endif
#ifdef JV_LAMP
  vLamp = aLamp;
#endif
`;
// cor inválida (NaN, infinito) ou negativa, que aparece em borda de triângulo: um ponto assim o brilho espalha como mancha preta na tela.
// Olha os bits porque algumas placas descartam isnan() e comparações com NaN
export const LIMPO = `
float jvUm(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u ? 0. : clamp(x, 0., 1000.); }
vec3 jvLimpo(vec3 c){ return vec3(jvUm(c.r), jvUm(c.g), jvUm(c.b)); }
`;
const FRAG_PARS = `
${LIMPO}varying vec3 vWP;
uniform vec3 uG[5]; uniform vec4 uLP[${LN}]; uniform vec4 uLC[${LN}]; uniform vec4 uLD[${LN}]; uniform highp sampler2D tVis;
uniform vec4 uSP[${SN}]; uniform vec4 uSC[${SN}]; uniform vec4 uSB[${SN}]; uniform sampler2D tNoise; uniform float uTime; uniform float uWet; uniform float uVelho; uniform vec3 uBr; uniform vec4 uSolR; uniform vec4 uSolD; uniform vec3 uSolC;
vec3 gN = vec3(0., 0., 1.); float gRough = .8; float gMetal = 0.; float gOcc = 1.;
#ifdef JV_LM
  uniform sampler2D tLM; varying vec2 vLM; varying vec3 vT; varying vec3 vBt; varying vec3 vLow; varying vec3 vHigh; varying vec2 vInfo; varying vec2 vUvm;
#else
  varying vec3 vAmb;
#endif
#ifdef JV_LAMP
  varying float vLamp;
#endif
// relevo: no modo leve nem lê a textura
#ifdef JV_LEVE
  #define JVN(s, u) vec4(.5, .5, 1., 1.)
#else
  #define JVN(s, u) texture2D(s, u)
#endif
// de perto a textura acaba: grão, poros e risquinhos de milímetro entram aqui, e somem com a distância. w em metros
void jvFino(vec2 w, float k, inout vec3 c){
  #ifdef JV_FINO
    float d = smoothstep(3.6, .5, distance(cameraPosition, vWP))*k; if (d <= .01) return;
    vec2 q = w*1.9; float h = texture2D(tNoise, q).b, hx = texture2D(tNoise, q + vec2(.0039, 0.)).b, hy = texture2D(tNoise, q + vec2(0., .0039)).b, p = texture2D(tNoise, w*5.3 + .37).b;
    gN.xy += vec2(h - hx, h - hy)*1.5*d; float poro = smoothstep(.30, .16, p)*d; c *= 1. + (h - .5)*.30*d - poro*.35; gRough += (h - .5)*.22*d + poro*.2; gOcc *= 1. - poro*.4;
  #endif
}
float jvLum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
#ifdef JV_SSR
  /* reflexo de verdade: segue o raio refletido pelo quadro anterior (cor e profundidade) até bater em alguma coisa */
  uniform sampler2D tAnt; uniform highp sampler2D tAntD; uniform mat4 uAntVP; uniform vec4 uAnt;   // perto, longe, força, altura em pontos
  float jvLin(float d){ return uAnt.x*uAnt.y/(uAnt.y - d*(uAnt.y - uAnt.x)); }
  vec4 jvReflexo(vec3 o, vec3 R, float rough){
    float ig = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), t = 0., tp = 0.;
    for (int i = 0; i < JV_SSR; i++){
      float s = (float(i) + .35 + ig*.65)/float(JV_SSR); t = .03 + 9.*s*s; vec4 q = uAntVP*vec4(o + R*t, 1.); if (q.w < uAnt.x) break; vec2 u = q.xy/q.w*.5 + .5; if (any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.)))) break;
      float df = q.w - jvLin(textureLod(tAntD, u, 0.).r);
      if (df > 0. && df < (t - tp)*1.1 + .10){
        float a = tp, b = t; for (int k = 0; k < 5; k++){ float m = (a + b)*.5; q = uAntVP*vec4(o + R*m, 1.); u = q.xy/q.w*.5 + .5; if (q.w > jvLin(textureLod(tAntD, u, 0.).r)) b = m; else a = m; }
        vec2 e = smoothstep(vec2(0.), vec2(.09), u)*smoothstep(vec2(1.), vec2(.91), u); float px = b*rough*rough*.55/q.w*uAnt.w; vec3 c = jvLimpo(textureLod(tAnt, u, clamp(log2(1. + px), 0., 6.)).rgb);
        c *= min(1., 1.6/max(1e-3, dot(c, vec3(.3, .59, .11)))); return vec4(c, e.x*e.y*(1. - smoothstep(6., 9., b))*uAnt.z);
      }
      tp = t;
    }
    return vec4(0.);
  }
#endif
// quanto a luz i alcança este ponto (paredes e portas fechadas fazem sombra)
float jvReach(int i, vec2 d){
  float r = length(d); if (r < .05) return 1.;
  float a = (atan(d.y, d.x)/6.2831853 + .5)*${VIS_W}., s = 0.;
  #ifdef JV_LEVE
    return smoothstep(-.02, .2, texelFetch(tVis, ivec2(int(mod(a, ${VIS_W}.)), i), 0).r + .1 - r);
  #endif
  for (int k = -1; k <= 1; k++){ float t = texelFetch(tVis, ivec2(int(mod(a + float(k)*.8, ${VIS_W}.)), i), 0).r; s += smoothstep(-.02, .16 + r*.02, t + .1 - r); }
  return s/3.;
}
`;
// PC fraco: a mesma luz com contas curtas (difusa simples e um brilho aproximado) no lugar das físicas
const LEVE = `#include <lights_physical_pars_fragment>
#ifdef JV_LEVE
  void jvDireta(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r){
    vec3 e = saturate(dot(n, l.direction))*l.color; r.directDiffuse += e*RECIPROCAL_PI*m.diffuseColor; float a = m.roughness*m.roughness, k = saturate(dot(n, normalize(l.direction + v))), d = k*k*(a*a - 1.) + 1.; r.directSpecular += e*m.specularColor*min(a*a/(12.6*d*d), 8.); }
  void jvReflete(const in vec3 rad, const in vec3 irr, const in vec3 ccr, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r){ r.indirectSpecular += rad*m.specularColor; }
  #undef RE_Direct
  #define RE_Direct jvDireta
  #undef RE_IndirectSpecular
  #define RE_IndirectSpecular jvReflete
#endif
`;
const LIGHTS = `
#include <lights_fragment_begin>
{
  vec3 jvE;
  #ifdef JV_LM
    vec3 la = texture2D(tLM, vLM*vec2(1., .5)).rgb, lb = texture2D(tLM, vLM*vec2(1., .5) + vec2(0., .5)).rgb; la *= la*4.; vec2 l2 = lb.rg*lb.rg*4.;
    jvE = uG[0]*la.r + uG[1]*la.g + uG[2]*la.b + uG[3]*l2.r + uG[4]*l2.g;
    float jvAO = lb.b; gOcc *= mix(.55, 1., jvAO);
  #else
    jvE = vAmb; float jvAO = 1.;
  #endif
  // o relevo também aparece na luz ambiente
  vec3 fN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); fN *= sign(dot(fN, normal)); jvE *= mix(1., .55 + .45*clamp(dot(normal, fN)*1.6 - .6, 0., 1.), .8)*gOcc;
  irradiance += jvE*PI;
  radiance += jvE*(.35 + .65*jvAO)*.55;
  #ifdef JV_SSR
    if (uAnt.z > 0. && material.roughness < .62){ vec3 nR = normalize(mix(fN, normal, .45)), Rw = inverseTransformDirection(reflect(-geometryViewDir, nR), viewMatrix); vec4 rf = jvReflexo(vWP + inverseTransformDirection(fN, viewMatrix)*.015, Rw, material.roughness); radiance = mix(radiance, rf.rgb*2.2, rf.a*smoothstep(.62, .40, material.roughness)); }
  #endif
  IncidentLight jl;
  for (int i = 0; i < ${LN}; i++){
    if (uLC[i].w <= 0.) continue;
    vec3 d = uLP[i].xyz - vWP; float dist = length(d); if (dist > uLP[i].w) continue;
    vec3 L = d/dist; float at = 1./(dist*dist + .04)*pow2(saturate(1. - pow4(dist/uLP[i].w)));
    if (uLD[i].w > -1.) at *= smoothstep(uLD[i].w, uLD[i].w + (1. - uLD[i].w)*.55, dot(-L, uLD[i].xyz));
    if (at < 1e-4) continue;
    at *= jvReach(i, -d.xz);
    jl.direction = normalize((viewMatrix*vec4(L, 0.)).xyz); jl.color = uLC[i].rgb*at*mix(.6, 1., gOcc); jl.visible = true;
    // w = 2: luz rebatida. Vem da parede toda, então clareia mas não faz ponto de reflexo no chão
    if (uLC[i].w > 1.5) reflectedLight.directDiffuse += saturate(dot(geometryNormal, jl.direction))*jl.color*BRDF_Lambert(material.diffuseColor);
    else RE_Direct(jl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    #ifdef JV_LM
      irradiance += uLC[i].rgb*at*.05*PI;
    #endif
  }
  #ifndef JV_LM
    // sol nos objetos do pátio (nas paredes e no chão ele já vem no mapa de luz); o muro faz sombra
    if (uSolC.x > 0. && vWP.x > uSolR.x && vWP.x < uSolR.z && vWP.z > uSolR.y && vWP.z < uSolR.w){ vec3 D = uSolD.xyz; float t = min(((D.x > 0. ? uSolR.z : uSolR.x) - vWP.x)/D.x, ((D.z > 0. ? uSolR.w : uSolR.y) - vWP.z)/D.z);
      jl.direction = normalize((viewMatrix*vec4(D, 0.)).xyz); jl.color = uSolC*smoothstep(uSolD.w - .06, uSolD.w + .06, vWP.y + D.y*t)*gOcc; jl.visible = true; RE_Direct(jl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
  #endif
  #ifndef JV_LEVE
  // reflexo das lâmpadas: ponto do tubo mais perto do raio refletido
  if (material.roughness < .75) for (int i = 0; i < ${SN}; i++){
    if (uSC[i].w == 0. && uSP[i].w == 0.) continue;
    if (any(lessThan(vWP.xz, uSB[i].xy)) || any(greaterThan(vWP.xz, uSB[i].zw))) continue;
    vec3 V = normalize(cameraPosition - vWP), Nw = inverseTransformDirection(normal, viewMatrix), R = reflect(-V, Nw), ax = uSC[i].w > 0. ? vec3(1., 0., 0.) : vec3(0., 0., 1.);
    vec3 L0 = uSP[i].xyz - vWP; float hl = abs(uSC[i].w); float ra = dot(R, ax), t = clamp((dot(R, L0)*ra - dot(L0, ax))/max(1e-3, 1. - ra*ra), -hl, hl);
    vec3 L = L0 + ax*t; float dist = length(L); L /= dist;
    float aa = material.roughness*material.roughness, a2 = clamp(aa + .06/dist, 0., 1.);
    jl.direction = normalize((viewMatrix*vec4(L, 0.)).xyz); vec3 H = normalize(L + V); float nh = saturate(dot(Nw, H)), nl = saturate(dot(Nw, L)), nv = saturate(dot(Nw, V));
    float dd = nh*nh*(aa*aa - 1.) + 1., D = aa*aa/(PI*dd*dd)*(aa/a2), k = aa*.5 + .02, Gv = .25/((nl*(1. - k) + k)*(nv*(1. - k) + k)); vec3 Fr = material.specularColor + (1. - material.specularColor)*pow(1. - saturate(dot(V, H)), 5.);
    reflectedLight.directSpecular += uSC[i].rgb*min(D*Gv, 40.)*Fr*nl/(dist*dist + .3)*gOcc;
  }
  #endif
  // lanterna colada na parede não estoura em branco
  reflectedLight.directDiffuse /= 1. + max(0., jvLum(reflectedLight.directDiffuse) - .45)*.9;
}
`;
// o que a qualidade escolhida liga ou corta em todos os materiais: leve = sem reflexo de lâmpada nem relevo, fino = grão e poros de perto, ssr = passos do reflexo (0 = não tem)
export const MODO = { leve:false, ssr:0, fino:false };
export function patch(mat, LU, o = {}){
  mat.defines = Object.assign(mat.defines || {}, o.defines, MODO.leve ? { JV_LEVE:1 } : null, MODO.fino ? { JV_FINO:1 } : null, o.ssr && MODO.ssr ? { JV_SSR:MODO.ssr } : null);
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, LU, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS + (o.vpars || '')).replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_MAIN);
    if (o.vbegin) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vbegin);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS + (o.fpars || ''));
    if (o.map) f = f.replace('#include <map_fragment>', o.map);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', o.rough);
    if (o.metal) f = f.replace('#include <metalnessmap_fragment>', o.metal);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', o.normal);
    if (o.emit) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emit);
    s.fragmentShader = f.replace('#include <lights_physical_pars_fragment>', LEVE).replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor = vec4(jvLimpo(gl_FragColor.rgb), jvLimpo(gl_FragColor.aaa).r);');
  };
  mat.customProgramCacheKey = () => 'jv' + (o.key || '') + JSON.stringify(mat.defines);
  return mat;
}
const N_STRUCT = `normal = normalize(vT*gN.x + vBt*gN.y + normal*gN.z);`;

/* ---------- paredes: reboco pintado em duas cores, descascado e manchado, com revestimento embaixo se houver ---------- */
export function wallMaterial(LU, lib, kind){
  const P = lib.set('plaster', false), D = lib.set('damaged', false), clad = { tile:'tile', panel:'panel', brick:'brick', concrete:'cement' }[kind], C = clad ? lib.set(clad) : null;
  const full = kind === 'brick' || kind === 'concrete' || kind === 'ext', u = { tP:{ value:P.diff }, tPn:{ value:P.nor }, tD:{ value:D.diff }, tDn:{ value:D.nor } };
  if (C) Object.assign(u, { tC:{ value:C.diff }, tCn:{ value:C.nor }, tCa:{ value:C.arm } });
  return patch(new THREE.MeshStandardMaterial(), LU, { key:'wall' + kind, ssr:kind === 'tile', defines:{ JV_LM:1 }, uniforms:u,
    fpars:`uniform sampler2D tP, tPn, tD, tDn;${C ? 'uniform sampler2D tC, tCn, tCa;' : ''}`,
    map:`
    { vec2 w = vUvm; float h = w.y, H = vInfo.x, sd = vInfo.y;
      vec4 n1 = texture2D(tNoise, w*.083 + sd), n2 = texture2D(tNoise, w*.31 + sd*1.7);
      vec3 p = texture2D(tP, w/${P.tile.toFixed(2)}).rgb; float pl = jvLum(p)/${(.3*P.mean[0] + .59*P.mean[1] + .11*P.mean[2]).toFixed(3)};
      float bar = ${kind === 'paint' ? '1.32' : '-1.'}, e = h - bar + (n2.b - .5)*.012;
      vec3 paint = mix(vLow, vHigh, smoothstep(-.004, .004, e)); if (bar > 0.) paint *= 1. - .55*smoothstep(.022, .016, abs(e - .02));
      vec3 col = paint*pl; gN = JVN(tPn, w/${P.tile.toFixed(2)}).xyz*2. - 1.; gN.xy *= .7; gRough = ${kind === 'paint' ? 'mix(.42, .74, smoothstep(-.004, .004, e))' : '.74'} + (pl - 1.)*.3 + (n2.g - .5)*.2;
      // descascado: mais perto do chão, do teto e onde o ruído manda
      float wear = n1.r*.62 + n2.g*.30 + n2.b*.13, bias = .20*exp(-h*2.6) + .22*exp(-(H - h)*2.1);
      float m = wear + bias - ${kind === 'ext' ? '.56' : '.735'} - (1. - uVelho)*.4, chip = smoothstep(.0, .012, m), lip = smoothstep(-.03, 0., m)*(1. - chip);
      vec3 d = texture2D(tD, w/${D.tile.toFixed(2)}).rgb*vec3(.9, .92, .95); vec3 dn = JVN(tDn, w/${D.tile.toFixed(2)}).xyz*2. - 1.;
      col = mix(col*(1. + lip*.25), d, chip); gN = mix(gN, dn, chip); gRough = mix(gRough, .92, chip); vec2 g = vec2(dFdx(m), dFdy(m)); gOcc *= 1. - .5*smoothstep(.03, 0., m)*chip;
      ${C ? `{ float ch = ${full ? '99.' : kind === 'tile' ? '2.05' : '1.62'}, on = step(h, ch);
        vec2 cu = w/${C.tile.toFixed(2)}; ${kind === 'panel' ? 'cu = vec2(w.y + .02, w.x)/2.1; cu.y *= 1.;' : ''}
        vec3 c = texture2D(tC, cu).rgb, cn = JVN(tCn, cu).xyz*2. - 1., ca = texture2D(tCa, cu).rgb; ${kind === 'panel' ? 'cn = vec3(cn.y, -cn.x, cn.z)*vec3(1., -1., 1.); c = c*vec3(.95, 1.35, 1.5);' : ''}
        ${kind === 'brick' ? 'on *= smoothstep(-.02, .02, n1.g*.6 + n2.r*.4 - .36);' : ''}
        ${kind === 'tile' ? 'float miss = smoothstep(.70, .72, texture2D(tNoise, floor(w/vec2(.0605, .1155))*.0137 + sd).r*.75 + n1.g*.3); on *= 1. - miss; c *= mix(vec3(1.), vec3(.62, .52, .36), smoothstep(.55, .85, n1.r + .3*exp(-h*3.)));' : ''}
        col = mix(col, c, on); gN = mix(gN, cn, on); gRough = mix(gRough, ca.g, on); gOcc *= mix(1., ca.r, on); ${!full ? `float bd = smoothstep(.05, .044, abs(h - ch - .02)); col = mix(col, ${kind === 'panel' ? 'vec3(.09, .035, .018)' : 'vec3(.30, .32, .30)'}*pl, bd); gRough = mix(gRough, .45, bd); gN.y += bd*(h - ch - .02)*14.;` : ''} }` : ''}
      // sujeira: escorridos que descem do teto, encardido embaixo e na altura da mão
      float drip = texture2D(tNoise, vec2(w.x*.55 + sd, w.y*.035)).g, dirt = smoothstep(.5, 1., drip)*smoothstep(H - 2.4, H, h)*.75 + exp(-h*5.)*.55 + smoothstep(.55, .9, n1.g)*.35;
      col *= mix(vec3(1.), vec3(.42, .36, .27), clamp(dirt, 0., .9)*mix(.22, 1., uVelho)); gRough += dirt*.12*uVelho;
      jvFino(w, 1., col); diffuseColor.rgb = col*.92; }`,
    rough:'float roughnessFactor = clamp(gRough, .08, 1.);', metal:'float metalnessFactor = 0.;', normal:N_STRUCT });
}
/* ---------- pisos ---------- */
const FLOOR = { terrazzo:{ sat:.35, tint:[1.05, 1.06, 1.0], r:-.28 }, checker:{ sat:1, tint:[1.25, 1.2, 1.15], r:-.22 }, parquet:{ sat:.8, tint:[.52, .47, .42], r:-.16 }, mosaic:{ sat:.8, tint:[1, 1, .95], r:-.1 }, square:{ sat:.7, tint:[1.5, 1.5, 1.45], r:-.2 }, concrete:{ sat:.8, tint:[1.15, 1.15, 1.15], r:-.05 }, oldwood:{ sat:1, tint:[1.05, .95, .85], r:-.05 } };
export function floorMaterial(LU, lib, kind){
  const S = lib.set(kind), k = FLOOR[kind];
  return patch(new THREE.MeshStandardMaterial(), LU, { key:'floor' + kind, ssr:1, defines:{ JV_LM:1 }, uniforms:{ tC:{ value:S.diff }, tCn:{ value:S.nor }, tCa:{ value:S.arm } }, fpars:'uniform sampler2D tC, tCn, tCa;',
    map:`
    { vec2 w = vUvm; float sd = vInfo.y; vec4 n1 = texture2D(tNoise, w*.061 + sd), n2 = texture2D(tNoise, w*.27);
      vec3 c = texture2D(tC, w/${S.tile.toFixed(2)}).rgb, a = texture2D(tCa, w/${S.tile.toFixed(2)}).rgb; gN = JVN(tCn, w/${S.tile.toFixed(2)}).xyz*2. - 1.;
      c = mix(vec3(jvLum(c)), c, ${k.sat.toFixed(2)})*vec3(${k.tint.map(v => v.toFixed(3)).join(',')}); c *= .82 + .36*n1.r;
      float ao = texture2D(tLM, vLM*vec2(1., .5) + vec2(0., .5)).b, dirt = clamp((1. - ao)*1.1 + smoothstep(.55, .95, n1.g)*.5 + (n2.g - .5)*.25, 0., 1.);
      dirt *= mix(.3, 1., uVelho); c = mix(c, vec3(.055, .045, .035), dirt*.55); gRough = clamp(a.g ${k.r < 0 ? '-' : '+'} ${Math.abs(k.r).toFixed(2)} + dirt*.38, .12, 1.);
      // umidade: poças rasas que espelham a luz
      float wet = smoothstep(.70, .80, n1.r*.72 + n2.r*.30)*uWet; c *= 1. - .45*wet; gRough = mix(gRough, .07, wet); gN = normalize(mix(gN, vec3(0., 0., 1.), wet*.85));
      jvFino(w, .35*(1. - wet), c); gOcc *= a.r; diffuseColor.rgb = c; }`,
    rough:'float roughnessFactor = gRough;', metal:'float metalnessFactor = 0.;', normal:N_STRUCT });
}
export function ceilMaterial(LU, lib, kind){
  const S = lib.set(kind === 'cement' ? 'cement' : 'ceiling', false);
  return patch(new THREE.MeshStandardMaterial(), LU, { key:'ceil' + kind, defines:{ JV_LM:1 }, uniforms:{ tC:{ value:S.diff }, tCn:{ value:S.nor } }, fpars:'uniform sampler2D tC, tCn;',
    map:`
    { vec2 w = vUvm; float sd = vInfo.y; vec4 n1 = texture2D(tNoise, w*.07 + sd), n2 = texture2D(tNoise, w*.24 + sd); vec3 c = texture2D(tC, w/2.).rgb; gN = JVN(tCn, w/2.).xyz*2. - 1.; c = ${kind === 'cement' ? 'c' : 'vec3(jvLum(c))*vec3(2.5, 2.4, 2.2)'};
      // manchas de infiltração com borda escura
      float s = n1.r*.7 + n2.g*.32 - (1. - uVelho)*.5, st = smoothstep(.60, .70, s), ring = smoothstep(.055, 0., abs(s - .615)); c *= mix(vec3(1.), vec3(.68, .56, .38), st*.7); c *= 1. - ring*.35*vec3(.5, .8, 1.); float hole = smoothstep(.835, .845, s); c = mix(c, vec3(.05, .04, .03), hole); gRough = .9; diffuseColor.rgb = c; }`,
    rough:'float roughnessFactor = gRough;', metal:'float metalnessFactor = 0.;', normal:N_STRUCT });
}
// o que não saiu na foto: papel sem imagem. Sem quina, sem distância
export function brancoMaterial(LU){
  return patch(new THREE.MeshStandardMaterial(), LU, { key:'branco', defines:{ JV_LM:1 }, map:'{ gRough = 1.; diffuseColor.rgb = vec3(.5); }', rough:'float roughnessFactor = 1.;', metal:'float metalnessFactor = 0.;',
    emit:'{ float ao = texture2D(tLM, vLM*vec2(1., .5) + vec2(0., .5)).b; totalEmissiveRadiance += uBr*(.86 + .14*smoothstep(.25, .95, ao))*(.98 + .04*texture2D(tNoise, vUvm*.7).g); }' });
}
export function plainStruct(LU){   // vãos
  return patch(new THREE.MeshStandardMaterial(), LU, { key:'jamb', defines:{ JV_LM:1 }, map:'{ vec4 n = texture2D(tNoise, vWP.xy*.4 + vWP.z*.4); diffuseColor.rgb = vHigh*(.7 + .35*n.g); gRough = .8; }', rough:'float roughnessFactor = gRough;', metal:'float metalnessFactor = 0.;' });
}
/* ---------- objetos ---------- */
const PM = {   // textura, repetição, saturação, aspereza, metal, relevo
  locker:{ s:'metal', sat:.35, r:0, m:.25 }, rust:{ s:'rust', sat:.9, r:.1, m:.35 }, paintwood:{ s:'peel', sat:.5, r:-.05, m:0, flat:.10 }, panel:{ s:'oldwood', sat:.25, r:-.22, m:0, flat:.6 }, oldwood:{ s:'oldwood', sat:.6, r:0, m:0 },
  plaster:{ s:'cracked', sat:.35, r:0, m:0, flat:.55 }, terrazzo:{ s:'terrazzo', sat:.4, r:-.2, m:0 }, tile:{ s:'tile', sat:1, r:0, m:0 }, concrete:{ s:'cement', sat:.7, r:0, m:0 }, brick:{ s:'brick', sat:1, r:0, m:0 },
  plain:{ rough:.6 }, black:{ rough:.55 }, ceramic:{ rough:.16, grime:1 }, steel:{ rough:.36, metal:.6, grime:1 }, brass:{ rough:.38, metal:.9, grime:1 }, cloth:{ rough:.95, weave:1 }, velvet:{ rough:.85, weave:1, sheen:1 }, velvet2:{ rough:.85, weave:1, sheen:1, double:1 }, liquid:{ rough:.03 },
};
export function propMaterial(LU, lib, name, defs = {}){
  const k = PM[name]; if (!k) throw new Error('material desconhecido: ' + name);
  const S = k.s ? lib.set(k.s) : null, mat = new THREE.MeshStandardMaterial({ vertexColors:true, side:k.double ? THREE.DoubleSide : THREE.FrontSide });
  const uni = S ? { tC:{ value:S.diff }, tCn:{ value:S.nor }, tCa:{ value:S.arm } } : {};
  const body = S ? `
    { vec3 c = texture2D(tC, vUvp).rgb, a = texture2D(tCa, vUvp).rgb; vec3 mean = vec3(${S.mean.map(v => v.toFixed(4)).join(',')}); float l = jvLum(c)/jvLum(mean); ${k.flat ? `l = mix(1., l, ${k.flat});` : ''}
      diffuseColor.rgb = vColor.rgb*mix(vec3(l), c/mean, ${k.sat.toFixed(2)}); gRough = clamp(a.g + ${k.r.toFixed(2)}, .1, 1.); gMetal = max(a.b, ${k.m.toFixed(2)})*step(.01, ${k.m.toFixed(2)}); gOcc *= a.r; gN = JVN(tCn, vUvp).xyz*2. - 1.; jvFino(vUvp*${(TILE[name] || 1).toFixed(2)}, .3, diffuseColor.rgb); }` : `
    { vec4 n = texture2D(tNoise, vWP.xz*.6 + vWP.y*.45), n2 = texture2D(tNoise, vWP.xy*2.3 + vWP.z*1.9); diffuseColor.rgb = vColor.rgb*(.86 + .24*n.g); gRough = ${k.rough.toFixed(2)} + (n2.g - .5)*.18; gMetal = ${(k.metal || 0).toFixed(2)};
      ${k.grime ? 'float gr = smoothstep(.55, .95, n.r*.6 + n2.g*.5); diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .33, .22), gr*.8); gRough += gr*.35; gMetal *= 1. - gr*.6;' : ''}
      ${k.weave ? 'float wv = sin(vUvp.x*900.)*sin(vUvp.y*900.); diffuseColor.rgb *= 1. + wv*.10; diffuseColor.rgb *= .8 + .4*n2.r;' : ''} }`;
  return patch(mat, LU, { key:'prop' + name, defines:defs, uniforms:uni, vpars:'varying vec2 vUvp;', vbegin:'vUvp = uv;', fpars:'varying vec2 vUvp;' + (S ? 'uniform sampler2D tC, tCn, tCa;' : ''),
    map:body, rough:'float roughnessFactor = clamp(gRough, .05, 1.);', metal:'float metalnessFactor = gMetal;',
    normal:S && !MODO.leve ? `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vUvp), s1 = dFdy(vUvp); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p*s0.x + q0p*s1.x, B = q1p*s0.y + q0p*s1.y; float det = max(dot(T, T), dot(B, B)), sc = det == 0. ? 0. : inversesqrt(det); normal = normalize(T*gN.x*sc*.8 + B*gN.y*sc*.8 + normal*gN.z); }` : '',
    emit:k.sheen ? 'totalEmissiveRadiance += diffuseColor.rgb*pow(saturate(1. - abs(dot(normal, normalize(vViewPosition)))), 3.)*.25*vec3(jvLum(vAmb));' : '' });
}
export function picMaterial(LU, tex, o = {}){ return patch(new THREE.MeshStandardMaterial({ map:tex, vertexColors:true, roughness:o.rough ?? .55, side:o.side ?? THREE.FrontSide, transparent:!!o.alpha, alphaTest:o.alphaTest || 0, depthWrite:!o.alpha, polygonOffset:!!o.alpha, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }), LU, { key:'pic' + (o.key || ''), defines:o.defs || {}, map:o.map, uniforms:o.uniforms, fpars:o.fpars, emit:o.emit }); }
/* poça: espelha a sala. O raio refletido acha a parede ou o teto da sala; a cor ali vem das sondas de luz mais o facho da lanterna */
export function puddleMaterial(LU, tex){
  return patch(new THREE.MeshStandardMaterial({ map:tex, vertexColors:true, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }), LU, { key:'poca', ssr:1, defines:{ JV_CX:1 },
    vpars:'flat varying vec4 vBx; varying vec2 vPu;', vbegin:'vBx = aBox; vPu = uv;',
    fpars:`flat varying vec4 vBx; varying vec2 vPu; uniform highp sampler3D tProbe; uniform vec4 uPD; uniform vec3 uTP, uTD, uTC;
      vec3 jvAt(vec3 p){ float ly = clamp(p.y < .8 ? (p.y - .15)/.65 : p.y < 1.6 ? 1. + (p.y - .8)/.8 : 2. + (p.y - 1.6), 0., 3.); vec2 q = vec2(p.x/uPD.x, p.z/uPD.z); vec3 a = texture(tProbe, vec3(q, (8. + ly + .5)/24.)).rgb, b = texture(tProbe, vec3(q, (20. + ly + .5)/24.)).rgb; a *= a*4.; b *= b*4.; return uG[0]*a.r + uG[1]*a.g + uG[2]*a.b + uG[3]*b.r + uG[4]*b.g; }`,
    map:`float pocaA; vec3 pocaR = vec3(0.); { vec2 u = vPu*2. - 1.; float n = texture2D(tNoise, vWP.xz*.17).r*.6 + texture2D(tNoise, vWP.xz*.71).g*.4, r = length(u) + (n - .5)*1.15; pocaA = smoothstep(.70, .52, r); float borda = smoothstep(.95, .62, r)*(1. - pocaA);
      vec2 w1 = texture2D(tNoise, vWP.xz*.9 + uTime*.003).rg - .5, w2 = texture2D(tNoise, vWP.xz*2.3 - uTime*.005).ba - .5; vec3 N = normalize(vec3((w1.x + w2.x*.5)*.022, 1., (w1.y + w2.y*.5)*.022)), V = normalize(cameraPosition - vWP), R = reflect(-V, N);
      vec3 lo = vec3(vBx.x, 0., vBx.y) + .12, hi = vec3(vBx.z, 3.2, vBx.w) - .12, t3 = max((hi - vWP)/R, (lo - vWP)/R); float t = min(min(t3.x, t3.z), t3.y); vec3 h = clamp(vWP + R*t, lo, hi); bool teto = t3.y <= min(t3.x, t3.z);
      float g = texture2D(tNoise, (h.xz + h.y)*.31).r; vec3 alb = teto ? vec3(.40, .37, .32)*(.6 + .8*g) : (h.y < 1.32 ? vec3(.10, .11, .09) : vec3(.44, .40, .30))*(.55 + .9*g); vec3 L = jvAt(h)*.9;
      vec3 d = h - uTP; float dl = length(d), c = dot(d/dl, uTD); L += uTC*smoothstep(.78, .88, c)*(.35 + .65*smoothstep(.90, .985, c))/(dl*dl + 1.)*.30;
      float F = .025 + .975*pow(1. - clamp(dot(N, V), 0., 1.), 5.), kR = 0.; vec3 cR = vec3(0.);
      #ifdef JV_SSR
        if (uAnt.z > 0. && pocaA > .02){ vec4 rf = jvReflexo(vWP + vec3(0., .012, 0.), R, .05); cR = rf.rgb; kR = rf.a; }
      #endif
       pocaR = mix(alb*L*2.8, cR*2.6, kR)*F; gRough = .06; gOcc = 1.; diffuseColor = vec4(vec3(.012, .011, .009), max(pocaA*.80, borda*.30)); }`,
    rough:'float roughnessFactor = mix(.75, .05, pocaA);', normal:'normal = normalize(mix(normal, normalize((viewMatrix*vec4(N0, 0.)).xyz), pocaA));'.replace('N0', 'vec3((texture2D(tNoise, vWP.xz*.9 + uTime*.003).rg - .5)*.03, 1.).xzy'), emit:'totalEmissiveRadiance += pocaR*pocaA/max(diffuseColor.a, .05);' });
}
export function glbMaterial(LU, src){ const m = src.clone(); m.envMapIntensity = 0; if (MODO.leve) m.normalMap = null;
  // vidro que refrata obriga a placa a desenhar a sala inteira de novo por causa de um reloginho: aqui ele é só transparente
  if (m.transmission > 0){ m.transmission = 0; if (!m.transparent){ m.transparent = true; m.opacity = .3; m.depthWrite = false; } }
  if (m.transparent) m.roughness *= .2; /* vidro: um brilho pequeno, não a chapa inteira branca */ return patch(m, LU, { key:'glb', rough:'#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor, .08, 1.);' }); }
export function lampMaterial(LU, uEm){ return patch(new THREE.MeshStandardMaterial({ color:0x999488, roughness:.3 }), LU, { key:'lamp', defines:{ JV_LAMP:1 }, uniforms:{ uEm }, fpars:'uniform vec3 uEm[6];', emit:'totalEmissiveRadiance += uEm[int(vLamp + .5)];' }); }
/* ---------- vidro das janelas: noite, chuva e relâmpago lá fora ---------- */
export function glassMaterial(LU){
  return new THREE.ShaderMaterial({ uniforms:{ uTime:LU.uTime, tNoise:LU.tNoise, uSky:{ value:new THREE.Vector3(.05, .07, .11) }, uFlash:{ value:0 }, uDia:{ value:0 } },
    vertexShader:`varying vec3 vW; varying vec2 vU; varying vec3 vN2; void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position, 1.); vW = w.xyz; vU = uv*vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); vN2 = normalize(mat3(instanceMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader:`varying vec3 vW; varying vec2 vU; varying vec3 vN2; uniform float uTime, uFlash, uDia; uniform vec3 uSky; uniform sampler2D tNoise;
      void main(){ vec2 p = vU*vec2(7., 2.2); float col = floor(p.x), sp = texture2D(tNoise, vec2(col*.137, .3)).a; float dr = 0.;
        for (int i = 0; i < 2; i++){ float fi = float(i); vec2 q = vU*vec2(9. + fi*6., 1.6); float c = floor(q.x), r = texture2D(tNoise, vec2(c*.0371 + fi*.31, .7)).a; float y = fract(q.y + uTime*(.10 + r*.35) + r*7.); float x = fract(q.x) - .5 + sin(q.y*8. + r*20.)*.16; dr += smoothstep(.16, .0, abs(x))*smoothstep(.0, .06, y)*smoothstep(.34, .06, y)*step(.35, r); }
        dr *= 1. - uDia; float drops = smoothstep(.72, .80, texture2D(tNoise, vU*2.7).b)*(1. - uDia);
        vec3 d = normalize(vW - cameraPosition); d.xz += (dr*.35 + drops*.18)*vN2.zx; d.y += drops*.25 + dr*.1; float h = d.y/max(.2, length(d.xz)); float a = atan(d.z, d.x);
        float tree = .10 + .26*texture2D(tNoise, vec2(a*.35, .13)).r + .16*texture2D(tNoise, vec2(a*1.9, .6)).g + .05*texture2D(tNoise, vec2(a*7., .2)).b;
        float cl = texture2D(tNoise, vec2(a*.16 + uTime*.002, h*.22)).r; vec3 c = uSky*(.35 + 1.1*cl)*(.8 + .7*exp(-abs(h)*3.)); c += uSky*uFlash*(2. + 9.*cl); c = mix(c, uSky*(.85 + .3*cl), uDia); tree = mix(tree, .04 + tree*.3, uDia); c *= mix(mix(.06, .55, uDia), 1., smoothstep(tree - .012 - uDia*.03, tree + .02 + uDia*.05, h));
        c += uSky*(dr*.5 + drops*.25); gl_FragColor = vec4(c, 1.); }` });
}
export { SETS };
