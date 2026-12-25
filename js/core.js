// Shared pieces: settings, maths, loading, and the lighting every surface uses.
import * as THREE from 'three';import {TOWN,NEON,COAST} from './themes.js';import {LOOKS} from './looks.js';
export {THREE,TOWN};export const LOOK=LOOKS[TOWN.id]||{};
export const S=4,BLOCK=9,STREET=5,PITCH=14;
export const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,toward=(a,b,s)=>a<b?Math.min(b,a+s):Math.max(b,a-s);
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export const TAU=Math.PI*2,angdiff=(a,b)=>{let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d},lerpAng=(a,b,t)=>a+angdiff(a,b)*t,rotToward=(a,b,s)=>{const d=angdiff(a,b);return a+clamp(d,-s,s)};
export const rng=seed=>{let a=seed>>>0;const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.range=(x,y)=>x+f()*(y-x);f.int=n=>f()*n|0;f.pick=l=>l[f()*l.length|0];return f};
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),rnd=Math.random,rr=(a,b)=>a+rnd()*(b-a),r3=s=>V(rr(-s,s),rr(-s,s),rr(-s,s));

const qs=new URLSearchParams(location.search);
export const phone=qs.has('phone')||matchMedia('(pointer: coarse)').matches;
// what each quality level is allowed to spend; px is how many pixels are drawn before scaling up
export const LEVELS={
  Low:{near:90,items:75,soft:1,px:560e3,msaa:0,shadow:1024,range:42,lod:18,trace:0,rays:0,puffs:.45,rocks:90,tex:512},
  Medium:{near:130,items:120,soft:1,px:950e3,msaa:2,shadow:2048,range:52,lod:32,trace:10,rays:8,puffs:.65,rocks:150,tex:1024},
  High:{near:200,items:190,soft:4,px:1600e3,msaa:4,shadow:2048,range:62,lod:60,trace:16,rays:14,puffs:1,rocks:300,tex:1024}};
export const Q={...LEVELS[phone?'Medium':'High'],name:phone?'Medium':'High'};

export const SUN=V(.52,0,-.85).normalize().multiplyScalar(Math.cos(TOWN.up*Math.PI/180)).setY(Math.sin(TOWN.up*Math.PI/180));
export const U={ // shared by every material
  uTime:{value:0},uSun:{value:SUN},uGrid:{value:new THREE.Vector2(47,75)},
  uCutA:{value:new THREE.Vector3()},uCutB:{value:new THREE.Vector3()},uCut:{value:0},
  tHigh:{near:200,items:190,soft:4,value:null},tSky:{value:null},tShade:{value:null},tNoise:{value:null},
  uNear:{value:new THREE.Vector3()},uRange:{value:50},
  uFog:{value:new THREE.Color(...TOWN.fog)},uHaze:{value:new THREE.Color(...TOWN.haze)},uDense:{value:TOWN.dense},tLamp:{value:null},uFlash:{value:new THREE.Vector4()},uFlashC:{value:new THREE.Color()}};

const v3=a=>'vec3('+a.map(x=>x.toFixed(4)).join()+')';
export const FLAGS=`
#define SNOW ${TOWN.snow?1:0}
#define SEA ${TOWN.sea?1:0}
#define NIGHT ${TOWN.night?1:0}
`;
const COMMON=FLAGS+/*glsl*/`
uniform float uTime,uDense,uRange; uniform vec3 uSun,uNear,uFog,uHaze,uFlashC; uniform vec4 uFlash; uniform vec2 uGrid; uniform sampler2D tHigh,tSky,tShade,tNoise;
varying vec3 vW;
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){return texture2D(tNoise,p).r;}
// soft lumps in 3D out of one 2D picture of noise: green holds the slice above
float n3(vec3 p){float z=floor(p.z),f=p.z-z;f=f*f*(3.-2.*f);vec2 u=floor(p.xy),w=p.xy-u;u+=w*w*(3.-2.*w)+z*vec2(37.,17.)+.5;vec2 t=textureLod(tNoise,u/256.,0.).ba;return mix(t.x,t.y,f);}
vec2 gridOf(vec3 p){return (p.xz/4.+uGrid*.5)/uGrid;}
#if SEA
${COAST}
#endif
#if NIGHT
uniform sampler2D tLamp;
vec3 neon(float i){int k=int(mod(i,6.));return ${NEON.slice(0,5).map((c,i)=>`k==${i}?${v3(c)}:`).join('')}${v3(NEON[5])};}
// street lamps stand in the same spots round every block, so their light can be worked out from the place alone. A picture with one
// number per block remembers which of its eight lamps are still standing
float lampAt(vec3 p,vec3 n,vec2 mid,vec2 at,float bit){vec4 on=texture2D(tLamp,(mid+.5)*14./(uGrid-5.));if(mid.x<0.||mid.y<0.||mid.x*14.+5.>=uGrid.x||mid.y*14.+5.>=uGrid.y||mod(floor(on.r*255.+.5)/exp2(bit),2.)<1.)return 0.;
  vec3 l=vec3(at.x,7.2,at.y)-p;float d=length(l);return (dot(n,l)/d*.75+.25)*smoothstep(-.1,.75,l.y/d)*smoothstep(21.,3.,d)*26./(d*d+12.);}
vec3 lamps(vec3 p,vec3 n){if(p.y>26.)return vec3(0.);vec2 b=((p.xz/4.+uGrid*.5-.5)-9.)/14.,m=floor(b+.5),r=(b-m)*56.;vec2 s=vec2(r.x<0.?-1.:1.,r.y<0.?-1.:1.);vec3 q=vec3(r.x,p.y,r.y);float o=0.;
  // sides in order: +z, +x, -z, -x. On each, bit 0 is the lamp at -13 along that side
  o+=lampAt(q,n,m,vec2(s.x*13.,s.y*23.),(s.y>0.?0.:4.)+(s.x*s.y>0.?1.:0.));
  o+=lampAt(q,n,m,vec2(s.x*23.,s.y*13.),(s.x>0.?2.:6.)+(s.x*s.y>0.?0.:1.));
  o+=lampAt(q,n,m+vec2(0.,s.y),vec2(s.x*13.,s.y*33.),(s.y>0.?4.:0.)+(s.x*s.y>0.?0.:1.));
  o+=lampAt(q,n,m+vec2(s.x,0.),vec2(s.x*33.,s.y*13.),(s.x>0.?6.:2.)+(s.x*s.y>0.?1.:0.));
  return vec3(1.,.72,.42)*o*3.2;}
vec3 neonAir(vec3 p){float a=n2(p.xz*.0031),b=n2(p.xz*.0031+.37);return (mix(vec3(.95,.10,.55),vec3(.08,.45,1.),smoothstep(.35,.65,a))+vec3(.35,.05,.5)*b)*exp(-max(p.y,0.)/22.)*.34;}
#endif
float inTown(vec2 g){return step(0.,g.x)*step(g.x,1.)*step(0.,g.y)*step(g.y,1.);}
// how much open sky a point in the streets can see
float openSky(vec3 p){vec2 g=gridOf(p);vec3 a=texture2D(tSky,clamp(g,0.,1.)).rgb;float y=clamp(p.y/26.,0.,2.);float v=y<1.?mix(a.r,a.g,y):mix(a.g,a.b,y-1.);v=mix(v,1.,smoothstep(52.,120.,p.y));vec2 o=max(abs(g-.5)-.5,0.)*uGrid*4.;return mix(v,max(v,.75),clamp((o.x+o.y)/40.,0.,1.));}
// sunlight blocked by whole buildings, from a height map
float farSun(vec3 p){vec2 g=gridOf(p);float h=texture2D(tShade,clamp(g,0.,1.)).r*160.;return smoothstep(h-2.5,h+2.5,p.y+.2);}
vec3 haze(vec3 c,vec3 p){vec3 d=p-cameraPosition;float l=length(d);d/=l;float f=1.-exp(-l*uDense*mix(1.25,.55,smoothstep(0.,120.,p.y)));float s=max(dot(d,uSun),0.);return mix(c,uFog+uHaze*(pow(s,10.)*.24+pow(s,40.)*.6),f);}
#if TRACE>0
// follow a reflected ray through the city's height map: colour, and how much of it was blocked by a building
vec4 cityHit(vec3 o,vec3 d){
  vec2 p=o.xz/4.+uGrid*.5,dir=d.xz/4.;dir+=vec2(equal(dir,vec2(0.)))*1e-5;vec2 cell=floor(p),st=sign(dir),inv=1./abs(dir),tm=(st*(cell-p)+st*.5+.5)*inv;float t=0.;vec3 n=vec3(0.);
  for(int i=0;i<TRACE;i++){
    if(tm.x<tm.y){t=tm.x;tm.x+=inv.x;cell.x+=st.x;n=vec3(-st.x,0.,0.);}else{t=tm.y;tm.y+=inv.y;cell.y+=st.y;n=vec3(0.,0.,-st.y);}
    float y=o.y+d.y*t;if(y<0.||y>150.)break;
    if(cell.x<0.||cell.y<0.||cell.x>=uGrid.x||cell.y>=uGrid.y)break;
    vec4 h=texelFetch(tHigh,ivec2(cell),0);
    if(y<h.a*160.){
      vec3 q=o+d*t;vec2 f=vec2(abs(n.x)>.5?q.z:q.x,q.y)/4.;vec2 c=fract(f);float win=smoothstep(.10,.16,c.x)*smoothstep(.10,.16,1.-c.x)*smoothstep(.22,.30,c.y)*smoothstep(.04,.10,1.-c.y);
      float lit=step(.80,h13(vec3(floor(f),h.r*40.)));float open=.35+.65*clamp(q.y/70.,0.,1.);float sun=max(dot(n,uSun),0.)*farSun(q+n*3.);
      vec3 col=h.rgb*h.rgb*(${v3(TOWN.bounce)}*open+${v3(TOWN.beam)}*sun);
#if NIGHT
      lit=step(.6,h13(vec3(floor(f),h.r*40.)));col=vec3(.012,.014,.026)+win*lit*vec3(1.1,.8,.5);float top=step(h.a*160.-1.6,q.y),rod=step(.78,h13(vec3(floor(f.x),h.g*40.,7.)))*step(abs(c.x-.5),.09);col+=h.rgb*h.rgb*max(top,rod)*3.4;
#else
      col=mix(col,vec3(.15,.17,.22)*open+lit*vec3(.95,.72,.45),win*.8);
#endif
     
      return vec4(mix(col,${v3(TOWN.mist)},clamp(t*4./420.,0.,.4)),1.);}
  }
  return vec4(0.);
}
#endif
`;
// surface hooks: each material writes a function  void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror)
const chunk=THREE.ShaderChunk;
const NORMAL=/*glsl*/`
  if(sBump.z<2.){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(sUv),s1=dFdy(sUv);vec3 q1p=cross(q1,normal),q0p=cross(normal,q0);vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y;float det=max(dot(T,T),dot(B,B));float k=det==0.?0.:inversesqrt(det);normal=normalize(T*(sBump.x*k)+B*(sBump.y*k)+normal*sBump.z);}
`;
export function surface({vert='',body='',pars='',varying='',uniforms={},defines={},frag,cut='',side,depth=true,name}){
  const m=new THREE.MeshStandardMaterial({side:side??THREE.FrontSide});m.fog=false;m.name=name||'';
  const tune=(sh,shadow)=>{
    Object.assign(sh.uniforms,U,uniforms);sh.defines={...(sh.defines||{})};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uTime;\n'+varying+'\n'+vert)
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 P=position;vec3 N=objectNormal;\n'+body+'\nobjectNormal=N;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(shadow?'vec3 N=vec3(0.);vec3 P=position;\n'+body+'\n':cut)+'transformed=P;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvec4 w4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw4=instanceMatrix*w4;\n#endif\nvW=(modelMatrix*w4).xyz;');
  };
  m.defines={STANDARD:'',...defines};
  m.onBeforeCompile=sh=>{m.userData.sh=sh;
    tune(sh,false);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n#define TRACE '+Q.trace+'\n#define SOFT '+Q.soft+'\n'+COMMON+varying+'\n'+pars+'\n'+frag)
      .replace('#include <shadowmap_pars_fragment>',SHADOW)
      .replace('#include <map_fragment>','vec3 sCol=vec3(1.),sGlow=vec3(0.),sBump=vec3(0.,0.,3.);vec2 sUv=vec2(0.);float sRough=.9,sMetal=0.,sOcc=1.,sMirror=0.;surf(sCol,sRough,sMetal,sGlow,sOcc,sBump,sMirror,sUv);diffuseColor.rgb=sCol;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=sRough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=sMetal;')
      .replace('#include <normal_fragment_maps>',NORMAL).replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=sGlow;')
      .replace('#include <lights_fragment_begin>',chunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap\[ i \][^;]*?\) : 1\.0;/s,'(dot(geometryNormal,directLight.direction)<=0.?1.:citySun(directionalShadowMap[0],vDirectionalShadowCoord[0])) : 1.0;')
        +'\n{vec3 L=uFlash.xyz-vW;float r=length(L);float k=pow(clamp(1.-r*uFlash.w,0.,1.),2.);if(k>0.){vec3 lv=normalize((viewMatrix*vec4(L,0.)).xyz);reflectedLight.directDiffuse+=uFlashC*k*(max(dot(geometryNormal,lv),0.)*.9+.1)*material.diffuseColor;reflectedLight.directSpecular+=uFlashC*k*.05*pow(max(dot(reflect(-lv,geometryNormal),geometryViewDir),0.),24.);}}'+(TOWN.night?`
        {vec3 wn=inverseTransformDirection(geometryNormal,viewMatrix);reflectedLight.directDiffuse+=(lamps(vW,wn)+neonAir(vW))*material.diffuseColor;}`:''))
      .replace('#include <lights_fragment_maps>',chunk.lights_fragment_maps+`
        #if TRACE>0
        if(sMirror>.01){vec3 wn=inverseTransformDirection(normal,viewMatrix),r=reflect(normalize(vW-cameraPosition),wn);r.y=abs(r.y)*step(-.02,wn.y-.5)+r.y*(1.-step(-.02,wn.y-.5));vec4 h=cityHit(vW+wn*.35,r);radiance=mix(radiance,h.rgb,h.a*sMirror);}
        #endif`)
      .replace('#include <aomap_fragment>','float open=openSky(vW+inverseTransformDirection(normal,viewMatrix)*2.2)*sOcc;reflectedLight.indirectDiffuse*=open*mix(vec3(1.06,.98,.92),vec3(1.),open);reflectedLight.indirectSpecular*=mix(mix(open,1.,.25),1.,sMirror);')
      .replace('#include <opaque_fragment>','outgoingLight=haze(outgoingLight,vW);\n#include <opaque_fragment>').replace('#include <tonemapping_fragment>','').replace('#include <colorspace_fragment>','');
  };
  m.customProgramCacheKey=()=>name+Q.trace+Q.soft+JSON.stringify(defines);
  if(depth){const d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:side??THREE.FrontSide});d.onBeforeCompile=sh=>tune(sh,true);d.customProgramCacheKey=()=>'d'+name;m.userData.depth=d}
  return m;
}
// close to you: the real shadow map. Further away: whole-building shade from the height map.
const SHADOW=chunk.shadowmap_pars_fragment+/*glsl*/`
#ifdef USE_SHADOWMAP
float tapS(sampler2D m,vec2 u,float z){return step(z,unpackRGBAToDepth(texture2D(m,u)));}
float softS(sampler2D m,vec2 u,float z,float n){vec2 t=u*n-.5,f=fract(t);u=(floor(t)+.5)/n;float o=1./n;return mix(mix(tapS(m,u,z),tapS(m,u+vec2(o,0.),z),f.x),mix(tapS(m,u+vec2(0.,o),z),tapS(m,u+vec2(o),z),f.x),f.y);}
float citySun(sampler2D m,vec4 c){
  float away=length(vW.xz-uNear.xz)/uRange;float k=smoothstep(.78,.98,away);float f=k>0.?farSun(vW):1.;if(k>=1.)return f;
  vec3 s=c.xyz/c.w;s.z-=.0009;float n=float(textureSize(m,0).x),e=.75/n;
#if SOFT>1
float v=(softS(m,s.xy+vec2(-e,-e),s.z,n)+softS(m,s.xy+vec2(e,-e),s.z,n)+softS(m,s.xy+vec2(-e,e),s.z,n)+softS(m,s.xy+vec2(e,e),s.z,n))*.25;
#else
float v=softS(m,s.xy,s.z,n);
#endif
return mix(v,f,k);
}
#else
float citySun(sampler2D m,vec4 c){return 1.;}
#endif
`;

// ---------- loading ----------
const files=[];export let progress=()=>{};export const onProgress=f=>{progress=f};
let done=0,total=0;const step=p=>{total++;return p.then(x=>{done++;progress(done/total);return x})};
const img=u=>step(new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('Could not load '+u));i.src=u}));
const b64=s=>{const b=atob(s),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o.buffer};
export const G={}; // geometry by name
export let INFO=null;
export const TEX={};
function tex(i,srgb,aniso=4){const t=new THREE.Texture(i);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=aniso;t.needsUpdate=true;return t}
function stack(list,n,srgb){const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{willReadFrequently:true}),d=new Uint8Array(n*n*4*list.length);
  list.forEach((i,k)=>{x.drawImage(i,0,0,n,n);d.set(x.getImageData(0,0,n,n).data,k*n*n*4)});const t=new THREE.DataArrayTexture(d,n,n,list.length);t.format=THREE.RGBAFormat;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;t.onUpdate=()=>{t.image.data=null;t.onUpdate=null};return t}
export async function load(){
  const A='./assets/',T=A+'tex/',names=['concrete','brick','brushed','plaster'];
  const pack=step(fetch(A+'pack.json').then(r=>{if(!r.ok)throw new Error('models '+r.status);return r.json()}));
  const pics={};const want=[...names.flatMap(n=>[n+'_c',n+'_n']),'roof_c','cracked_c','road_c','road_n','paving_c','paving_n','rubble_c','rubble_n','metal_c','metal_n','rust_c'];if(TOWN.cover)want.push(TOWN.cover+'_c',TOWN.cover+'_n');
  const all=want.map(n=>img(T+n+'.jpg').then(i=>pics[n]=i));const sky=TOWN.sky?img(A+TOWN.sky+'.jpg'):dusk();
  await Promise.all(all);const p=await pack;INFO=p;const buf=b64(p.data);
  for(const [n,m] of Object.entries(p.meshes)){
    const g=new THREE.BufferGeometry(),q=new Int16Array(buf,m.at,m.n*3),pos=new Float32Array(m.n*3);for(let i=0;i<pos.length;i++)pos[i]=q[i]/32767*m.s;
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));const nn=new Int8Array(m.n*4),no=new Int8Array(buf,m.nat,m.n*3),cc=new Uint8Array(m.n*4),co=new Uint8Array(buf,m.cat,m.n*3);
    for(let i=0;i<m.n;i++)for(let k=0;k<3;k++){nn[i*4+k]=no[i*3+k];cc[i*4+k]=co[i*3+k]}
    g.setAttribute('normal',new THREE.BufferAttribute(nn,4,true));g.setAttribute('aId',new THREE.BufferAttribute(cc,4,true));
    const uq=new Int16Array(buf,m.uat,m.n*2),uv=new Float32Array(m.n*2);for(let i=0;i<uv.length;i++)uv[i]=uq[i]/32767*m.us;g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(m.iat,m.iat+m.tris*6)),1));g.computeBoundingSphere();G[n]=g;
  }
  p.data=null;(await import('./garage.js')).build();(await import('./scenery.js')).build(G);
  TEX.walls=stack([...names.map(n=>pics[n+'_c']),pics.roof_c],Q.tex,true);TEX.wallsN=stack(names.map(n=>pics[n+'_n']),Q.tex,false);
  for(const n of ['cracked_c','road_c','road_n','paving_c','paving_n','rubble_c','rubble_n','metal_c','metal_n','rust_c'])TEX[n]=tex(pics[n],n.endsWith('_c'),n.startsWith('road')||n.startsWith('paving')?8:4);
  if(TOWN.cover){TEX.cover_c=tex(pics[TOWN.cover+'_c'],true,8);TEX.cover_n=tex(pics[TOWN.cover+'_n'],false,4)}
  // turn the sky so its bright spot sits where the sunlight comes from
  const have=TOWN.at,wantU=Math.atan2(SUN.z,SUN.x)/TAU+.5,shift=wantU-have;const si=await sky,s=tex(si,false,1);s.wrapT=THREE.ClampToEdgeWrapping;s.generateMipmaps=false;s.minFilter=THREE.LinearFilter;TEX.sky=s;TEX.skyShift=shift;
  const e=TOWN.id==='downtown'?new Uint16Array(b64(p.env)):glow(si),w=256,h=128,out=new Uint16Array(e.length),sh=Math.round(shift*w);p.env=null;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=((x-sh)%w+w)%w,i=(y*w+a)*4,o=((h-1-y)*w+x)*4;out[o]=e[i];out[o+1]=e[i+1];out[o+2]=e[i+2];out[o+3]=e[i+3]}
  const et=new THREE.DataTexture(out,w,h,THREE.RGBAFormat,THREE.HalfFloatType);et.mapping=THREE.EquirectangularReflectionMapping;et.minFilter=et.magFilter=THREE.LinearFilter;et.needsUpdate=true;TEX.env=et;
  U.tNoise.value=noise();
}
function dusk(){ // some skies are painted here. Neon Night's is painted: city glow along the bottom, thin cloud, dark blue above. The shader adds stars and a moon
  const w=512,h=256,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),m=x.createImageData(w,h),r=rng(6),g=Float32Array.from({length:4096},()=>r()),at=(u,v)=>{const a=Math.floor(u),b=Math.floor(v),f=smooth(0,1,u-a),k=smooth(0,1,v-b),q=(i,j)=>g[((b+j)&63)*64+((a+i)%64+64)%64];return lerp(lerp(q(0,0),q(1,0),f),lerp(q(0,1),q(1,1),f),k)};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(LOOK.sky){const e=.5-(j+.5)/h,up=Math.max(e*2,0),n=at(i/8,j/5)*.52+at(i/4,j/2.5+9)*.27+at(i/2,j/1.25+21)*.14+at(i,j+5)*.07,col=LOOK.sky(up,n,e),o=(j*w+i)*4;for(let k=0;k<3;k++)m.data[o+k]=255*Math.sqrt(col[k]/(1+col[k]))+rnd()-.5;m.data[o+3]=255;continue}const e=.5-(j+.5)/h,up=Math.max(e*2,0),n=(at(i/8,j/5)*.55+at(i/4,j/2.5+9)*.3+at(i/2,j/1.25+21)*.15),low=Math.exp(-up*5.5),cloud=smooth(.48,.72,n)*(.25+low),o=(j*w+i)*4,col=[.012+.17*low+.10*cloud,.017+.055*low+.045*cloud,.05+.20*low+.14*cloud];for(let k=0;k<3;k++)m.data[o+k]=255*Math.sqrt(col[k]/(1+col[k]))+rnd()-.5;m.data[o+3]=255}
  x.putImageData(m,0,0);return Promise.resolve(c)}
function glow(i){ // the light a sky gives, worked out from its picture
  const w=256,h=128,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(i,0,0,w,h);const d=x.getImageData(0,0,w,h).data,o=new Uint16Array(w*h*4),f=THREE.DataUtils.toHalfFloat;
  for(let n=0;n<d.length;n++){if(n%4===3){o[n]=f(1);continue}const e=(d[n]/255)**2;o[n]=f(Math.min(e/Math.max(1-e,.02),30))}return o}
function noise(){ // r,g: cloudy lumps that tile. b,a: plain random numbers, a is the slice above b
  const n=256,d=new Uint8Array(n*n*4),r=rng(4),grid=[];for(let o=0;o<6;o++){const s=4<<o,g=new Float32Array(s*s);for(let i=0;i<g.length;i++)g[i]=r();grid.push([s,g])}
  const at=(o,x,y)=>{const [s,g]=grid[o],u=x*s/n,v=y*s/n,a=u|0,b=v|0;let f=u-a,h=v-b;f=f*f*(3-2*f);h=h*h*(3-2*h);const q=(i,j)=>g[(j%s)*s+i%s];return lerp(lerp(q(a,b),q(a+1,b),f),lerp(q(a,b+1),q(a+1,b+1),f),h)};
  const w=new Uint8Array(n*n);for(let i=0;i<w.length;i++)w[i]=r()*256;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){let a=0,k=.5;for(let o=0;o<6;o++){a+=at(o,x,y)*k;k*=.5}const i=(y*n+x)*4;d[i]=clamp((a-.5)*1.7+.5,0,1)*255;d[i+1]=at(4,x,y)*255;d[i+2]=w[y*n+x];d[i+3]=w[((y+17)%n)*n+(x+37)%n]}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
