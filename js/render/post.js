/* Pós-processamento: brilho das luzes, tons de filme, grão, vinheta e os efeitos de "ser fotografado". */
import * as THREE from 'three';
import { LIMPO } from './materials.js';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:'varying vec2 v;\n' + fs, uniforms:u, depthTest:false, depthWrite:false });
export class Post {
  constructor(r, q){ this.r = r; this.q = q; this.mips = [];
    this.down = mat(LIMPO + `uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c = texture2D(t, v + o*px).rgb; if (first > .5) c = jvLimpo(c), c = min(c, vec3(24.))/(1. + dot(c, vec3(.3, .59, .11))*.02); return c; }
      void main(){ vec3 c = g(vec2(0.))*.25 + (g(vec2(-1.,-1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,1.)) + g(vec2(1.,1.)))*.125 + (g(vec2(-2.,0.)) + g(vec2(2.,0.)) + g(vec2(0.,-2.)) + g(vec2(0.,2.)))*.0625; gl_FragColor = vec4(c, 1.); }`, { t:{ value:null }, px:{ value:new THREE.Vector2() }, first:{ value:0 } });
    this.up = mat(`uniform sampler2D t, b; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb*.25; c += (texture2D(t, v + vec2(px.x, 0.)).rgb + texture2D(t, v - vec2(px.x, 0.)).rgb + texture2D(t, v + vec2(0., px.y)).rgb + texture2D(t, v - vec2(0., px.y)).rgb)*.125 + (texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + px*vec2(1., -1.)).rgb + texture2D(t, v + px*vec2(-1., 1.)).rgb)*.0625; gl_FragColor = vec4(texture2D(b, v).rgb + c*k, 1.); }`, { t:{ value:null }, b:{ value:null }, px:{ value:new THREE.Vector2() }, k:{ value:1 } });
    this.u = { t:{ value:null }, b:{ value:null }, tNoise:{ value:null }, res:{ value:new THREE.Vector2() }, time:{ value:0 }, expo:{ value:1 }, bloom:{ value:.09 }, white:{ value:0 }, fade:{ value:0 }, fear:{ value:0 }, red:{ value:0 }, develop:{ value:1 }, mono:{ value:0 }, blur:{ value:0 }, gamma:{ value:1 }, grain:{ value:1 }, tired:{ value:0 } };
    this.final = mat(LIMPO + `uniform sampler2D t, b, tNoise; uniform vec2 res; uniform float time, expo, bloom, white, fade, fear, red, develop, mono, blur, gamma, grain, tired;
      vec3 tone(vec3 x){ x = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777)*x; vec3 a = x*(x + .0245786) - .000090537, c = x*(.983729*x + .4329510) + .238081; x = a/c; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602)*x, 0., 1.); }
      vec3 smp(vec2 u){ vec2 d = u - .5; float k = (.0016 + fear*.006)*dot(d, d)*4.; return jvLimpo(vec3(texture2D(t, u + d*k).r, texture2D(t, u).g, texture2D(t, u - d*k).b)); }
      void main(){ vec2 u = v, d = u - .5; u += d*(sin(time*2.1)*.004*fear);
        vec3 c = smp(u); if (blur > .01){ vec3 s = c; float n = texture2D(tNoise, u*res/256.).a; for (int i = 1; i < 9; i++) s += jvLimpo(texture2D(t, u - d*(float(i) + n)*blur*.022).rgb); c = s/9.; }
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
  resize(w, h){ this.dispose(); const o = { type:THREE.HalfFloatType, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, depthBuffer:false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer:true, samples:this.q.msaa }); this.u.res.value.set(w, h); this.mips = []; let a = w, b = h; for (let i = 0; i < this.q.bloom; i++){ a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push([new THREE.WebGLRenderTarget(a, b, o), new THREE.WebGLRenderTarget(a, b, o)]); } }
  pass(m, target){ quad.material = m; this.r.setRenderTarget(target); this.r.render(quad, cam); }
  render(){ const { down, up, mips, u } = this; let src = this.rt.texture, w = this.rt.width, h = this.rt.height;
    mips.forEach(([a], i) => { down.uniforms.t.value = src; down.uniforms.px.value.set(1/w, 1/h); down.uniforms.first.value = i ? 0 : 1; this.pass(down, a); src = a.texture; w = a.width; h = a.height; });
    for (let i = mips.length - 2; i >= 0; i--){ up.uniforms.t.value = i === mips.length - 2 ? mips[i + 1][0].texture : mips[i + 1][1].texture; up.uniforms.b.value = mips[i][0].texture; up.uniforms.px.value.set(1/mips[i + 1][0].width, 1/mips[i + 1][0].height); this.pass(up, mips[i][1]); }
    u.t.value = this.rt.texture; u.b.value = mips.length > 1 ? mips[0][1].texture : this.rt.texture; this.pass(this.final, null); }
  dispose(){ this.rt?.dispose(); for (const [a, b] of this.mips){ a.dispose(); b.dispose(); } }
}
