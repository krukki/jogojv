// Traçador de luz dos andares. g++ -O3 -march=native -ffast-math -fopenmp bake.cpp -o bake
// uso: bake entrada.bin saida_prefixo amostras → saida.lm (6 canais float por texel) e saida.pr (sondas)
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <string>
#include <algorithm>
#include <cstdint>
#include <cstring>
#include <omp.h>
using namespace std;
struct V { float x, y, z; };
static inline V operator+(V a, V b){ return {a.x+b.x,a.y+b.y,a.z+b.z}; } static inline V operator-(V a, V b){ return {a.x-b.x,a.y-b.y,a.z-b.z}; }
static inline V operator*(V a, float s){ return {a.x*s,a.y*s,a.z*s}; } static inline float dot(V a, V b){ return a.x*b.x+a.y*b.y+a.z*b.z; }
static inline V cross(V a, V b){ return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x}; } static inline float len(V a){ return sqrtf(dot(a,a)); } static inline V norm(V a){ return a*(1.f/len(a)); }
static inline float ax(const V&v, int i){ return (&v.x)[i]; }
struct Tri { V a, e1, e2, n; float alb; int st; };
struct Node { float lo[3], hi[3]; int l, c; };   // c>0: folha (l=inicio, c=qtd); c==0: filhos l, l+1
vector<Tri> T; vector<Node> N;
static void build(int ni, int b, int e, vector<int>& id, vector<V>& ctr, vector<V>& lo, vector<V>& hi){
  float L[3]={1e9f,1e9f,1e9f},H[3]={-1e9f,-1e9f,-1e9f},cl[3]={1e9f,1e9f,1e9f},ch[3]={-1e9f,-1e9f,-1e9f};
  for(int i=b;i<e;i++) for(int k=0;k<3;k++){ L[k]=min(L[k],ax(lo[id[i]],k)); H[k]=max(H[k],ax(hi[id[i]],k)); float c=ax(ctr[id[i]],k); cl[k]=min(cl[k],c); ch[k]=max(ch[k],c); }
  for(int k=0;k<3;k++){ N[ni].lo[k]=L[k]; N[ni].hi[k]=H[k]; }
  int n=e-b; if(n<=4){ N[ni].l=b; N[ni].c=n; return; }
  float best=1e30f; int ba=-1, bs=0; const int B=16;
  for(int k=0;k<3;k++){ float w=ch[k]-cl[k]; if(w<1e-6f) continue; int cnt[B]={0}; float bl[B][3],bh[B][3]; for(int i=0;i<B;i++) for(int q=0;q<3;q++){ bl[i][q]=1e9f; bh[i][q]=-1e9f; }
    for(int i=b;i<e;i++){ int s=min(B-1,(int)((ax(ctr[id[i]],k)-cl[k])/w*B)); cnt[s]++; for(int q=0;q<3;q++){ bl[s][q]=min(bl[s][q],ax(lo[id[i]],q)); bh[s][q]=max(bh[s][q],ax(hi[id[i]],q)); } }
    float ra[B]; int rc[B]; float l2[3]={1e9f,1e9f,1e9f},h2[3]={-1e9f,-1e9f,-1e9f}; int c=0; for(int i=B-1;i>0;i--){ c+=cnt[i]; for(int q=0;q<3;q++){ l2[q]=min(l2[q],bl[i][q]); h2[q]=max(h2[q],bh[i][q]); } float x=h2[0]-l2[0],y=h2[1]-l2[1],z=h2[2]-l2[2]; ra[i]=c?x*y+y*z+z*x:0; rc[i]=c; }
    float l1[3]={1e9f,1e9f,1e9f},h1[3]={-1e9f,-1e9f,-1e9f}; c=0; for(int i=0;i<B-1;i++){ c+=cnt[i]; for(int q=0;q<3;q++){ l1[q]=min(l1[q],bl[i][q]); h1[q]=max(h1[q],bh[i][q]); } if(!c||!rc[i+1]) continue; float x=h1[0]-l1[0],y=h1[1]-l1[1],z=h1[2]-l1[2]; float cost=(x*y+y*z+z*x)*c+ra[i+1]*rc[i+1]; if(cost<best){ best=cost; ba=k; bs=i; } } }
  int m; if(ba<0) m=(b+e)/2; else { float w=ch[ba]-cl[ba]; auto it=partition(id.begin()+b,id.begin()+e,[&](int i){ return min(B-1,(int)((ax(ctr[i],ba)-cl[ba])/w*B))<=bs; }); m=it-id.begin(); if(m==b||m==e) m=(b+e)/2; }
  int l=N.size(); N.push_back({}); N.push_back({}); N[ni].l=l; N[ni].c=0; build(l,b,m,id,ctr,lo,hi); build(l+1,m,e,id,ctr,lo,hi);
}
struct Hit { float t; int i; };
template<bool ANY> static bool trace(V o, V d, float tmax, Hit& h){
  float inv[3]={1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z)}, O[3]={o.x,o.y,o.z};
  int st[64], sp=0; st[sp++]=0; h.t=tmax; h.i=-1;
  auto box=[&](const Node& n){ float t0=1e-4f,t1=h.t; for(int k=0;k<3;k++){ float a=(n.lo[k]-O[k])*inv[k],b=(n.hi[k]-O[k])*inv[k]; if(a>b) swap(a,b); t0=max(t0,a); t1=min(t1,b); } return t0<=t1?t0:1e30f; };
  while(sp){ const Node& n=N[st[--sp]]; if(n.c){ for(int i=n.l;i<n.l+n.c;i++){ const Tri& t=T[i]; V p=cross(d,t.e2); float det=dot(t.e1,p); if(fabsf(det)<1e-12f) continue; float iv=1/det; V s=o-t.a; float u=dot(s,p)*iv; if(u<0||u>1) continue; V q=cross(s,t.e1); float v=dot(d,q)*iv; if(v<0||u+v>1) continue; float tt=dot(t.e2,q)*iv; if(tt>2e-4f&&tt<h.t){ h.t=tt; h.i=i; if(ANY) return true; } } }
    else { float a=box(N[n.l]),b=box(N[n.l+1]); if(a<b){ if(b<1e29f&&b<h.t) st[sp++]=n.l+1; if(a<h.t) st[sp++]=n.l; } else { if(a<1e29f&&a<h.t) st[sp++]=n.l; if(b<h.t) st[sp++]=n.l+1; } } }
  return h.i>=0;
}
struct Rng { uint32_t s; float operator()(){ s^=s<<13; s^=s>>17; s^=s<<5; return (s>>8)*(1.f/16777216.f); } };
struct Lamp { V p; int kind, g, ax; float pw; };
vector<Lamp> LS; float moonK; const V MOON=norm({-.46f,.62f,-.64f}), MOON2=norm({.52f,.6f,.61f});
const int CH=5;
// lua: um lado do prédio recebe luz direta; do outro há a claridade da cidade
bool DIA=false; const V SOL=norm({.42f,.78f,.46f}); // na fotografia é dia: um sol só e o céu claro
static float sky(V d){ if(DIA){ if(d.y<0) return .10f; float h=1-d.y; return .15f+.09f*h*h; } if(d.y<0) return .012f; float h=1-d.y; return .035f+.05f*h*h*h; }
static void direct(V p, V n, Rng& r, float* o, bool sol=true){
  if(DIA){ if(sol){ V d=norm(SOL+V{(r()-.5f)*.012f,(r()-.5f)*.012f,(r()-.5f)*.012f}); float c=dot(n,d); if(c>0){ Hit h; if(!trace<true>(p,d,200,h)) o[0]+=c*1.9f; } } }
  else for(int m=0;m<2;m++){ V d=norm((m?MOON2:MOON)+V{(r()-.5f)*.03f,(r()-.5f)*.03f,(r()-.5f)*.03f}); float c=dot(n,d); if(c>0){ Hit h; if(!trace<true>(p,d,200,h)) o[0]+=c*(m?.42f:1.f)*moonK; } }
  // lâmpadas próximas: uma por grupo, sorteada pela contribuição
  float w[CH]={0}; int pick[CH]={-1,-1,-1,-1,-1}; float pw[CH]={0};
  for(size_t i=0;i<LS.size();i++){ const Lamp& l=LS[i]; V d=l.p-p; float d2=dot(d,d); if(d2>260) continue; float e=l.pw/(d2+.3f)*(dot(n,d)>-.7f?1:.02f); w[l.g]+=e; if(r()*w[l.g]<e){ pick[l.g]=i; pw[l.g]=e; } }
  for(int g=1;g<CH;g++) if(pick[g]>=0){ const Lamp& l=LS[pick[g]]; V q=l.p; if(l.kind==0){ float u=(r()-.5f)*1.2f; if(l.ax) q.x+=u; else q.z+=u; } else q=q+V{(r()-.5f)*.07f,(r()-.5f)*.07f,(r()-.5f)*.07f}; V d=q-p; float d2=dot(d,d), dl=sqrtf(d2); d=d*(1/dl); float c=dot(n,d); if(c<=0) continue;
    float dn=d.y, em; /* direção da lâmpada até o ponto = -d */ if(l.kind==0){ float along=l.ax?d.x:d.z; em=sqrtf(max(0.f,1-along*along))*(dn>0?1.f:.35f); } else if(l.kind==1) em=dn>.15f?1.f:dn>-.1f?.35f+(dn+.1f)*2.6f:.12f; else em=1;
    Hit h; if(!trace<true>(p,d,dl-.07f,h)) o[g]+=c*em*l.pw/(d2+.02f)*w[g]/pw[g]; }
}
static V cosdir(V n, float u1, float u2){ float r=sqrtf(u1),ph=6.2831853f*u2; V t=norm(cross(fabsf(n.y)>.9f?V{1,0,0}:V{0,1,0},n)),b=cross(n,t); return norm(t*(r*cosf(ph))+b*(r*sinf(ph))+n*sqrtf(max(0.f,1-u1))); }
// luz que chega a um ponto vinda da direção d
static void radiance(V p, V d, Rng& r, float* o, float& dist, bool& back){
  float thr=1; dist=1e9f; back=false;
  for(int b=0;b<4;b++){ Hit h; if(!trace<false>(p,d,300,h)){ o[0]+=thr*sky(d)*moonK*3.14159f; return; } const Tri& t=T[h.i]; V n=t.n; float dn=dot(n,d); if(!b){ dist=h.t; if(t.st&&dn>0){ back=true; return; } } if(t.st&&dn>0) return; if(dn>0) n=n*-1; p=p+d*h.t+n*1e-3f; thr*=t.alb; float e[CH]={0}; direct(p,n,r,e); for(int g=0;g<CH;g++) o[g]+=thr*min(e[g],30.f); if(thr<.02f) return; d=cosdir(n,r(),r()); }
}
int main(int argc, char** argv){
  FILE* f=fopen(argv[1],"rb"); fseek(f,0,SEEK_END); long sz=ftell(f)/4; rewind(f); vector<float> D(sz); if(fread(D.data(),4,sz,f)!=(size_t)sz) return 1; fclose(f);
  int spp=atoi(argv[3]); size_t p=0; auto g=[&]{ return D[p++]; };
  size_t nt=g(); int nq=g(), nl=g(), S=g(), nx=g(), ny=g(), nz=g(); moonK=g()*.5f; if(moonK<0){ DIA=true; moonK=1; } g(); g(); vector<float> PY(ny); for(auto& v:PY) v=g();
  struct Q { V o,u,v,n; float w,h; int x,y,cw,ch; }; vector<Q> QS(nq); for(auto& q:QS){ float a[18]; for(auto& v:a) v=g(); q={{a[0],a[1],a[2]},{a[3],a[4],a[5]},{a[6],a[7],a[8]},{a[9],a[10],a[11]},a[12],a[13],(int)a[14],(int)a[15],(int)a[16],(int)a[17]}; }
  for(int i=0;i<nl;i++){ float a[7]; for(auto& v:a) v=g(); if(a[4]<0) continue; float pw=a[3]==0?1.15f:a[3]==1?.85f:a[3]==2?.42f:.18f; if(a[6]>3.8f) pw*=1.9f; LS.push_back({{a[0],a[1],a[2]},(int)a[3],(int)a[4],(int)a[5],pw}); }
  vector<char> ok(nx*nz); for(auto& v:ok) v=g()>0;
  vector<Tri> raw(nt); vector<V> ctr(nt),lo(nt),hi(nt); vector<int> id(nt); for(size_t i=0;i<nt;i++){ float a[11]; for(auto& v:a) v=g(); V A{a[0],a[1],a[2]},B{a[3],a[4],a[5]},C{a[6],a[7],a[8]}; V n=cross(B-A,C-A); float l=len(n); raw[i]={A,B-A,C-A,l>1e-12f?n*(1/l):V{0,1,0},a[9],(int)a[10]}; id[i]=i; ctr[i]=(A+B+C)*(1/3.f); lo[i]={min({A.x,B.x,C.x}),min({A.y,B.y,C.y}),min({A.z,B.z,C.z})}; hi[i]={max({A.x,B.x,C.x}),max({A.y,B.y,C.y}),max({A.z,B.z,C.z})}; }
  N.reserve(nt*2); N.push_back({}); build(0,0,nt,id,ctr,lo,hi); T.resize(nt); for(size_t i=0;i<nt;i++) T[i]=raw[id[i]];
  double t0=omp_get_wtime();
  vector<float> LM(S*S*7,0.f);      // 5 grupos, oclusão, válido
  #pragma omp parallel for schedule(dynamic,1)
  for(int qi=0;qi<nq;qi++){ const Q& q=QS[qi]; vector<float> dr(q.cw*q.ch*CH,0.f), in(q.cw*q.ch*CH,0.f), ao(q.cw*q.ch,0.f); vector<char> va(q.cw*q.ch,0);
    for(int j=0;j<q.ch;j++) for(int i=0;i<q.cw;i++){ int k=j*q.cw+i; Rng r{(uint32_t)(qi*7919+k*104729+1)|1u}; for(int w=0;w<4;w++) r(); int bk=0; float occ=0;
      for(int s=0;s<spp;s++){ float su=(i+(r()-.5f))/(q.cw-1)*q.w, sv=(j+(r()-.5f))/(q.ch-1)*q.h; su=min(max(su,.012f),q.w-.012f); sv=min(max(sv,.012f),q.h-.012f); V P=q.o+q.u*su+q.v*sv+q.n*2e-3f;
        if((s&3)==0){ float e[CH]={0}; direct(P,q.n,r,e); for(int c=0;c<CH;c++) dr[k*CH+c]+=min(e[c],60.f)*4; }
        float o[CH]={0}, ds; bool b; radiance(P,cosdir(q.n,(s+r())/spp,r()),r,o,ds,b); if(b) bk++; occ+=min(1.f,ds/.9f); for(int c=0;c<CH;c++) in[k*CH+c]+=min(o[c],12.f); }
      va[k]=bk<spp*.3f; for(int c=0;c<CH;c++){ dr[k*CH+c]/=spp; in[k*CH+c]/=max(1,spp-bk); } ao[k]=occ/spp; }
    // suaviza só a luz indireta (e um pouco a direta), dentro do próprio pedaço
    for(int j=0;j<q.ch;j++) for(int i=0;i<q.cw;i++){ float a[CH]={0},w=0,d[CH]={0},wd=0,oa=0; int R=va[j*q.cw+i]?3:5; for(int y=max(0,j-R);y<=min(q.ch-1,j+R);y++) for(int x=max(0,i-R);x<=min(q.cw-1,i+R);x++){ int k=y*q.cw+x; if(!va[k]) continue; float r2=(x-i)*(x-i)+(y-j)*(y-j), g=expf(-r2/5.f), gd=expf(-r2/.5f); if(!va[j*q.cw+i]) gd=g; w+=g; wd+=gd; oa+=ao[k]*gd; for(int c=0;c<CH;c++){ a[c]+=in[k*CH+c]*g; d[c]+=dr[k*CH+c]*gd; } }
      float* o=&LM[((q.y+j)*S+q.x+i)*7]; if(w>0){ for(int c=0;c<CH;c++) o[c]=a[c]/w+(wd>1e-9f?d[c]/wd:0); o[5]=wd>1e-9f?oa/wd:.5f; o[6]=1; } } }
  // borda de 1 texel
  { vector<float> C=LM; for(int y=0;y<S;y++) for(int x=0;x<S;x++) if(LM[(y*S+x)*7+6]==0){ float a[6]={0}; int n=0; for(int b=-1;b<=1;b++) for(int c=-1;c<=1;c++){ int X=x+c,Y=y+b; if(X<0||Y<0||X>=S||Y>=S||LM[(Y*S+X)*7+6]==0) continue; n++; for(int k=0;k<6;k++) a[k]+=LM[(Y*S+X)*7+k]; } if(n) for(int k=0;k<6;k++) C[(y*S+x)*7+k]=a[k]/n; } LM=C; }
  FILE* o=fopen((string(argv[2])+".lm").c_str(),"wb"); fwrite(LM.data(),4,LM.size(),o); fclose(o);
  // sondas: cima, baixo, lados (irradiância) × 5 grupos + validade
  vector<float> PR(nx*ny*nz*3*6,0.f); int ps=spp*2;
  #pragma omp parallel for schedule(dynamic,4) collapse(2)
  for(int z=0;z<nz;z++) for(int x=0;x<nx;x++) for(int y=0;y<ny;y++){ if(!ok[z*nx+x]) continue; V P{(x+.5f)*.5f,PY[y],(z+.5f)*.5f}; Rng r{(uint32_t)(x*73856093^y*19349663^z*83492791)|1u}; for(int w=0;w<4;w++) r(); int bk=0,tot=0;
    for(int f=0;f<3;f++){ float a[CH]={0}; int good=0; for(int s=0;s<ps;s++){ V n=f==0?V{0,1,0}:f==1?V{0,-1,0}:V{cosf(s*2.39996f),0,sinf(s*2.39996f)}; float e[CH]={0},ds; bool b; radiance(P,cosdir(n,r(),r()),r,e,ds,b); tot++; if(b){ bk++; continue; } if((s&1)==0){ float q[CH]={0}; direct(P,n,r,q,!DIA); for(int c=0;c<CH;c++) e[c]+=min(q[c],20.f)*2; } good++; for(int c=0;c<CH;c++) a[c]+=min(e[c],20.f); }
      for(int c=0;c<CH;c++) PR[(((f*ny+y)*nz+z)*nx+x)*6+c]=good?a[c]/good:0; }
    for(int f=0;f<3;f++) PR[(((f*ny+y)*nz+z)*nx+x)*6+5]=bk<tot*.25f; }
  // espalha as válidas para dentro dos móveis
  for(int it=0;it<3;it++){ vector<float> C=PR; for(int f=0;f<3*ny;f++) for(int z=0;z<nz;z++) for(int x=0;x<nx;x++){ float* q=&PR[((f*nz+z)*nx+x)*6]; if(q[5]>0) continue; float a[CH]={0}; int n=0; for(int b=-1;b<=1;b++) for(int c=-1;c<=1;c++){ int X=x+c,Z=z+b; if(X<0||Z<0||X>=nx||Z>=nz) continue; float* k=&PR[((f*nz+Z)*nx+X)*6]; if(k[5]<=0) continue; n++; for(int e=0;e<CH;e++) a[e]+=k[e]; } if(n){ float* w=&C[((f*nz+z)*nx+x)*6]; for(int e=0;e<CH;e++) w[e]=a[e]/n; w[5]=1; } } PR=C; }
  o=fopen((string(argv[2])+".pr").c_str(),"wb"); fwrite(PR.data(),4,PR.size(),o); fclose(o);
  printf("%s: %zu tri, %d spp, %.1fs\n",argv[2],nt,spp,omp_get_wtime()-t0);
}
