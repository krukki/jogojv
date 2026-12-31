/* Pós-processamento: brilho das luzes, tons de filme, grão, vinheta e os efeitos de "ser fotografado". */
import * as THREE from 'three';
import { LIMPO, LN, SN, VIS_W } from './materials.js';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:'varying vec2 v;\n' + fs, uniforms:u, depthTest:false, depthWrite:false });
const LIN = 'uniform highp sampler2D tD; uniform vec4 uCam; float lin(float d){ return uCam.x*uCam.y/(uCam.y - d*(uCam.y - uCam.x)); }\n';
export class Post {
  constructor(r, q){ this.r = r; this.q = q; this.mips = []; this.cam = { value:new THREE.Vector4(.04, 90, 1, 1) }; this.prof = { value:null };
    /* luz volumétrica: anda do olho até a parede somando a luz que a poeira do ar espalha. Lanterna (com a sombra dela), luzes móveis e lâmpadas da sala */
    this.volU = { tD:this.prof, uCam:this.cam, tNoise:{ value:null }, tSh:{ value:null }, tCk:{ value:null }, uCW:{ value:new THREE.Matrix4() }, uSM:{ value:new THREE.Matrix4() }, uOn:{ value:0 } };
    this.vol = mat(LIMPO + LIN + `uniform sampler2D tNoise, tSh, tCk; uniform highp sampler2D tVis; uniform mat4 uCW, uSM; uniform float uOn, uTime; uniform vec3 uTP, uTC; uniform vec4 uLP[${LN}], uLC[${LN}], uLD[${LN}], uSP[${SN}], uSC[${SN}], uSB[${SN}];
      #include <packing>
      void main(){
        float z = lin(texture2D(tD, v).r), L = min(z, 15.); vec3 o = uCW[3].xyz, d = (uCW*vec4((v*2. - 1.)*uCam.zw, -1., 0.)).xyz; float len = length(d), ig = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), ant = 0.; vec3 c = vec3(0.);
        for (int i = 0; i < PASSOS; i++){
          float s = (float(i) + ig)/float(PASSOS), zz = L*s*s, dz = zz - ant; ant = zz; vec3 p = o + d*zz;
          float n1 = texture2D(tNoise, p.xz*.085 + vec2(uTime*.006, p.y*.11)).r, n2 = texture2D(tNoise, p.xy*.21 + p.z*.17 - uTime*.011).g, den = .10 + 2.4*n1*n1*n1 + 1.1*n2*n2*n1; vec3 q = vec3(0.);
          if (uOn > 0.){ vec4 sc = uSM*vec4(p, 1.); if (sc.w > .12){ vec3 h = sc.xyz/sc.w; if (h.x > 0. && h.x < 1. && h.y > 0. && h.y < 1. && h.z < 1.){ float t = distance(p, uTP), sh = step(h.z - .0012, unpackRGBAToDepth(texture2D(tSh, h.xy))); q += uTC*pow(texture2D(tCk, h.xy).rgb, vec3(.42))*sh/(t*t + 5.)*smoothstep(.3, 2.2, t)*.03; } } }
          for (int k = 0; k < ${LN}; k++){ if (uLC[k].w <= 0. || uLC[k].w > 1.5) continue; vec3 e = uLP[k].xyz - p; float t = length(e); if (t > uLP[k].w) continue; float at = 1./(t*t + .35)*(1. - t/uLP[k].w); if (uLD[k].w > -1.) at *= smoothstep(uLD[k].w, uLD[k].w + (1. - uLD[k].w)*.55, dot(-e/t, uLD[k].xyz)); float r = length(e.xz), a = (atan(-e.z, -e.x)/6.2831853 + .5)*${VIS_W}.; at *= r < .05 ? 1. : smoothstep(-.02, .2, texelFetch(tVis, ivec2(int(mod(a, ${VIS_W}.)), k), 0).r + .1 - r); q += uLC[k].rgb*at*.9; }
          for (int k = 0; k < ${SN}; k++){ if (uSP[k].w == 0. || any(lessThan(p.xz, uSB[k].xy)) || any(greaterThan(p.xz, uSB[k].zw)) || p.y > uSP[k].y + .05) continue; vec3 e = uSP[k].xyz - p; float hl = abs(uSC[k].w); if (uSC[k].w > 0.) e.x = sign(e.x)*max(0., abs(e.x) - hl); else e.z = sign(e.z)*max(0., abs(e.z) - hl); float t2 = dot(e, e); q += uSC[k].rgb*(.35 + .65*e.y/sqrt(t2 + .01))/(t2 + .30)*.10; }
          c += q*den*dz;
        }
        gl_FragColor = vec4(jvLimpo(c*len*.085), 1.); }`, this.volU); this.vol.defines = { PASSOS:q.vol || 1 };
    this.down = mat(LIMPO + `uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c = texture2D(t, v + o*px).rgb; if (first > .5) c = jvLimpo(c), c = min(c, vec3(24.))/(1. + dot(c, vec3(.3, .59, .11))*.02); return c; }
      void main(){ vec3 c = g(vec2(0.))*.25 + (g(vec2(-1.,-1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,1.)) + g(vec2(1.,1.)))*.125 + (g(vec2(-2.,0.)) + g(vec2(2.,0.)) + g(vec2(0.,-2.)) + g(vec2(0.,2.)))*.0625; gl_FragColor = vec4(c, 1.); }`, { t:{ value:null }, px:{ value:new THREE.Vector2() }, first:{ value:0 } });
    this.up = mat(`uniform sampler2D t, b; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb*.25; c += (texture2D(t, v + vec2(px.x, 0.)).rgb + texture2D(t, v - vec2(px.x, 0.)).rgb + texture2D(t, v + vec2(0., px.y)).rgb + texture2D(t, v - vec2(0., px.y)).rgb)*.125 + (texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + px*vec2(1., -1.)).rgb + texture2D(t, v + px*vec2(-1., 1.)).rgb)*.0625; gl_FragColor = vec4(texture2D(b, v).rgb + c*k, 1.); }`, { t:{ value:null }, b:{ value:null }, px:{ value:new THREE.Vector2() }, k:{ value:1 } });
    this.u = { t:{ value:null }, b:{ value:null }, tNoise:{ value:null }, res:{ value:new THREE.Vector2() }, time:{ value:0 }, expo:{ value:1 }, bloom:{ value:.09 }, white:{ value:0 }, fade:{ value:0 }, fear:{ value:0 }, red:{ value:0 }, develop:{ value:1 }, mono:{ value:0 }, blur:{ value:0 }, gamma:{ value:1 }, grain:{ value:1 }, tired:{ value:0 }, tV:{ value:null }, tD:this.prof, uCam:this.cam, pv:{ value:new THREE.Vector2(1, 1) } };
    this.final = mat(LIMPO + LIN + `uniform sampler2D tV; uniform vec2 pv;
      uniform sampler2D t, b, tNoise; uniform vec2 res; uniform float time, expo, bloom, white, fade, fear, red, develop, mono, blur, gamma, grain, tired;
      vec3 tone(vec3 x){ x = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777)*x; vec3 a = x*(x + .0245786) - .000090537, c = x*(.983729*x + .4329510) + .238081; x = a/c; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602)*x, 0., 1.); }
      vec3 smp(vec2 u){ vec2 d = u - .5; float k = (.0016 + fear*.006)*dot(d, d)*4.; return jvLimpo(vec3(texture2D(t, u + d*k).r, texture2D(t, u).g, texture2D(t, u - d*k).b)); }
      void main(){ vec2 u = v, d = u - .5; u += d*(sin(time*2.1)*.004*fear);
        vec3 c = smp(u); if (blur > .01){ vec3 s = c; float n = texture2D(tNoise, u*res/256.).a; for (int i = 1; i < 9; i++) s += jvLimpo(texture2D(t, u - d*(float(i) + n)*blur*.022).rgb); c = s/9.; }
        #ifdef VOL
          // a neblina é calculada em meia resolução: junta os vizinhos que estão na mesma distância, para não vazar pelas quinas
          { float z0 = lin(texture2D(tD, u).r), w = 0.; vec3 s = vec3(0.); for (int i = 0; i < 9; i++){ vec2 o = u + (vec2(float(i % 3), float(i/3)) - 1.)*pv*1.15; float k = 1./(.06 + abs(lin(texture2D(tD, o).r) - z0)/z0); s += texture2D(tV, o).rgb*k; w += k; } c += s/w; }
        #endif
        c += texture2D(b, u).rgb*bloom; c *= expo;
        float vg = dot(d*vec2(1.05, 1.2), d*vec2(1.05, 1.2)); c *= mix(1., .30, smoothstep(.10, .62, vg*(1. + fear*.8 + tired*.6)));
        c = tone(c*1.25); float l = dot(c, vec3(.3, .59, .11));
        // sombra puxa para o verde-azulado, luz para o papel velho
        c = mix(vec3(l), c, .92 - fear*.22); c += (vec3(-.0015, .0004, .0018)*(1. - smoothstep(0., .35, l))); c *= mix(vec3(1.), vec3(1.025, 1., .955), smoothstep(.3, 1., l));
        c = mix(c, vec3(l)*vec3(1.06, 1., .88), mono); c = mix(c, vec3(l*1.5 + .02, l*.14, l*.10), red);
        c = pow(max(c, 0.), vec3(1./(2.2*gamma)));
        // revelação: a imagem aparece no papel dentro do banho
        if (develop < 1.){ float g = dot(c, vec3(.3, .59, .11)), m = texture2D(tNoise, v*1.3 + .2).r*.45 + texture2D(tNoise, v*4.).g*.15; float k = smoothstep(m + (g)*.55 - .05, m + g*.55 + .28, develop*1.45); vec3 paper = vec3(.86, .83, .75)*(.93 + .07*texture2D(tNoise, v*3.).b); c = mix(paper, mix(vec3(g)*vec3(1.03, .97, .86), c, smoothstep(.72, 1., develop)), k); }
        float gr = texture2D(tNoise, u*res/256. + fract(vec2(time*7.13, time*3.77))).a - .5; c += gr*grain*(.045 + fear*.035)*(1.15 - l);
        c = mix(c, vec3(1., .985, .94), clamp(white, 0., 1.)); c *= 1. - fade; gl_FragColor = vec4(c, 1.); }`, this.u);
  }
  // vol e ssr: ligados agora? Mudam no meio do jogo, sem recarregar
  extras(vol, ssr){ vol = !!(vol && this.q.vol); ssr = !!(ssr && this.q.ssr); if (vol === this.comVol && ssr === this.comSsr) return; this.comVol = vol; this.comSsr = ssr; this.final.defines = vol ? { VOL:1 } : {}; this.final.needsUpdate = true; if (this.rt) this.resize(this.rt.width, this.rt.height); }
  resize(w, h){ this.dispose(); const o = { type:THREE.HalfFloatType, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, depthBuffer:false }, prof = this.comVol || this.comSsr;
    const tela = () => new THREE.WebGLRenderTarget(w, h, { ...o, minFilter:this.comSsr ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, generateMipmaps:this.comSsr, depthBuffer:true, samples:this.q.msaa, depthTexture:prof ? new THREE.DepthTexture(w, h, THREE.UnsignedIntType) : null });
    this.rt = tela(); this.ant = this.comSsr ? tela() : null; this.velho = false; this.neblina = this.comVol ? new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), o) : null; if (this.neblina) this.u.pv.value.set(1/this.neblina.width, 1/this.neblina.height); this.u.tV.value = this.neblina?.texture || null;
    this.u.res.value.set(w, h); this.mips = []; let a = w, b = h; for (let i = 0; i < this.q.bloom; i++){ a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push([new THREE.WebGLRenderTarget(a, b, o), new THREE.WebGLRenderTarget(a, b, o)]); } }
  // antes de desenhar o quadro: o que acabou de ser mostrado vira o espelho deste
  troca(LU, cam){ if (this.comSsr){ [this.rt, this.ant] = [this.ant, this.rt]; LU.tAnt.value = this.ant.texture; LU.tAntD.value = this.ant.depthTexture; LU.uAnt.value.set(cam.near, cam.far, this.velho ? 1 : 0, this.ant.height); } else { LU.tAnt.value = LU.tAntD.value = null; LU.uAnt.value.z = 0; } }
  // depois: guarda de onde este quadro foi visto e calcula a neblina
  depois(LU, cam, torch, on){ LU.uAntVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.velho = true; if (!this.comVol) return;
    const V = this.volU, t = Math.tan(cam.fov*Math.PI/360); this.cam.value.set(cam.near, cam.far, t*cam.aspect, t); this.prof.value = this.rt.depthTexture; for (const k of ['tVis', 'uTime', 'uTP', 'uTC', 'uLP', 'uLC', 'uLD', 'uSP', 'uSC', 'uSB']) V[k] = LU[k]; V.uCW.value.copy(cam.matrixWorld); V.uSM.value.copy(torch.shadow.matrix); V.tSh.value = torch.shadow.map?.texture || null; V.tCk.value = torch.map; V.uOn.value = on && V.tSh.value ? 1 : 0; this.pass(this.vol, this.neblina); }
  pass(m, target){ quad.material = m; this.r.setRenderTarget(target); this.r.render(quad, cam); }
  render(){ const { down, up, mips, u } = this; let src = this.rt.texture, w = this.rt.width, h = this.rt.height;
    mips.forEach(([a], i) => { down.uniforms.t.value = src; down.uniforms.px.value.set(1/w, 1/h); down.uniforms.first.value = i ? 0 : 1; this.pass(down, a); src = a.texture; w = a.width; h = a.height; });
    for (let i = mips.length - 2; i >= 0; i--){ up.uniforms.t.value = i === mips.length - 2 ? mips[i + 1][0].texture : mips[i + 1][1].texture; up.uniforms.b.value = mips[i][0].texture; up.uniforms.px.value.set(1/mips[i + 1][0].width, 1/mips[i + 1][0].height); this.pass(up, mips[i][1]); }
    u.t.value = this.rt.texture; u.b.value = mips.length > 1 ? mips[0][1].texture : this.rt.texture; this.pass(this.final, null); }
  dispose(){ for (const t of [this.rt, this.ant, this.neblina]) if (t){ t.depthTexture?.dispose(); t.dispose(); } for (const [a, b] of this.mips){ a.dispose(); b.dispose(); } }
}
