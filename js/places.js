// Things that only stand in some cities: palms, pines, umbrellas, boats, snowmen, the big wheel, neon billboards, pitched roofs, mountains, falling snow.
import {THREE,V,rng,clamp,lerp,smooth,TAU,U,TEX,Q,phone,TOWN,LOOK,surface} from './core.js';import {coast} from './themes.js';import {MORE} from './places2.js';
export const HEAD='void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){';
export const PUT='{float c=cos(iA.w),s=sin(iA.w);P*=iB.x;P=vec3(c*P.x+s*P.z,P.y,-s*P.x+c*P.z)+iA.xyz;N=vec3(c*N.x+s*N.z,N.y,-s*N.x+c*N.z);}';
// colours by number: 0 bark, 1 leaves, 2 stripes, 3 orange, 4 dark, 5 white, 6 painted, 7 wood, 8 gold, 9 ice, 10 rainbow round a wheel, 11 lit screen, 12 straw, 13 red, 14 lamp
const BARK=0,LEAF=1,STRIPE=2,ORANGE=3,DARK=4,WHITE=5,PAINT=6,WOOD=7,GOLD=8,RAIN=10,SCREEN=11,STRAW=12,RED=13,LAMP=14;
class Kit{ // small shapes welded into one
  constructor(){this.p=[];this.n=[];this.a=[];this.i=[]}
  add(g,id,spin=0,extra=0){const o=this.p.length/3,p=g.attributes.position,n=g.attributes.normal,x=g.index;for(let i=0;i<p.count;i++){this.p.push(p.getX(i),p.getY(i),p.getZ(i));this.n.push(n.getX(i),n.getY(i),n.getZ(i));this.a.push(id,spin,extra)}if(x)for(let i=0;i<x.count;i++)this.i.push(o+x.getX(i));else for(let i=0;i<p.count;i++)this.i.push(o+i);return this}
  box(x,y,z,a,b,c,id,...m){return this.add(new THREE.BoxGeometry(x,y,z).translate(a,b,c),id,...m)}
  tube(r0,r1,h,x,y,z,id,n=8,open=false){return this.add(new THREE.CylinderGeometry(r1,r0,h,n,1,open).translate(x,y,z),id)}
  ball(r,x,y,z,id,n=10){return this.add(new THREE.SphereGeometry(r,n,Math.max(5,n*.7|0)).translate(x,y,z),id)}
  tri(a,b,c,id){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c],3));g.computeVertexNormals();return this.add(g,id)}
  quad(a,b,c,d,id){return this.tri(a,b,c,id).tri(a,c,d,id)}
  done(){const g=new THREE.BufferGeometry(),f=(k,l)=>g.setAttribute(k,new THREE.Float32BufferAttribute(l,3));f('position',this.p);f('normal',this.n);f('aId',this.a);g.setIndex(this.i);return g}
}
const MAKE={
  p_palm(k){for(let i=0;i<5;i++)k.add(new THREE.CylinderGeometry(.21-i*.012,.27-i*.02,1.62,6,1,true).rotateZ(-.055*(i*2+1)*.8).translate(i*i*.075,.75+i*1.5,0),BARK);const o=[1.45,7.7,0];for(const s of[-.3,.25])k.ball(.22,o[0]+s,7.35,s*.8,WOOD,6);
    for(let i=0;i<10;i++){const a=i*TAU/10,d=[Math.cos(a),Math.sin(a)],l=i%2?.55:.05,pt=[[0,0,.1],[1.2,.5+l,.52],[2.5,.35+l,.5],[3.6,-.65+l,.3],[4.2,-1.7+l,.03]];for(let j=0;j<4;j++)for(const e of[-1,1]){const q=(b,w)=>[o[0]+d[0]*b[0]-d[1]*e*b[2]*w,o[1]+b[1]-b[2]*.5*w,d[1]*b[0]+d[0]*e*b[2]*w];k.quad(q(pt[j],0),q(pt[j+1],0),q(pt[j+1],1),q(pt[j],1),LEAF)}}},
  p_pine(k){k.tube(.24,.18,1.6,0,.8,0,BARK,6);for(let i=0;i<4;i++){const r=2.05-i*.45;k.add(new THREE.ConeGeometry(r,2.5-i*.2,9,1).rotateY(i*.35).translate(0,2.1+i*1.35,0),LEAF)}},
  p_man(k){k.ball(1,0,.85,0,WHITE,12);k.ball(.72,0,2.15,0,WHITE,11);k.ball(.5,0,3.15,0,WHITE,10);k.add(new THREE.ConeGeometry(.11,.75,7).rotateX(Math.PI/2).translate(0,3.15,.8),ORANGE);k.tube(.62,.62,.09,0,3.55,0,DARK,12);k.tube(.38,.42,.7,0,3.92,0,DARK,12);for(const q of[[-.17,3.3,.45],[.17,3.3,.45],[0,2.4,.7],[0,2.05,.72]])k.ball(.075,...q,DARK,6);
    for(const s of[-1,1])k.add(new THREE.CylinderGeometry(.04,.06,1.5,5).rotateZ(s*-1.05).translate(s*1.25,2.6,0),WOOD);k.tube(.55,.5,.24,0,2.74,0,PAINT,12);k.box(.24,.8,.12,.3,2.35,.62,PAINT)},
  p_umbrella(k){k.tube(.05,.05,2.6,0,1.3,0,WHITE,6);k.add(new THREE.ConeGeometry(1.75,.75,14,1,true).translate(0,2.45,0),STRIPE);for(const s of[-1.1,1.1]){k.box(.75,.1,2,s,.35,.4,WHITE);k.add(new THREE.BoxGeometry(.75,.1,.85).rotateX(.6).translate(s,.62,-.8),PAINT)}},
  p_boat(k){const L=[[-3.6,.5,.75],[1.6,.5,.95],[4.8,1.15,.04]],lo=[[-3.1,-.6,.4],[1.4,-.6,.45],[3.4,-.3,.03]];for(const e of[-1,1])for(let i=0;i<2;i++){const u=L[i],v=L[i+1],a=lo[i],b=lo[i+1];k.quad([u[0],u[1],e*u[2]*1.3],[v[0],v[1],e*v[2]*1.3],[b[0],b[1],e*b[2]],[a[0],a[1],e*a[2]],WHITE)}k.quad([-3.6,.5,-1],[1.6,.5,-1.2],[1.6,.5,1.2],[-3.6,.5,1],WOOD).tri([1.6,.5,-1.2],[4.8,1.15,0],[1.6,.5,1.2],WOOD).quad([-3.6,.5,-1],[-3.6,.5,1],[-3.1,-.6,.4],[-3.1,-.6,-.4],WHITE);k.tube(.08,.05,10,.6,5.4,0,WHITE,6);k.tri([.4,1.4,0],[.4,10.2,0],[-3.3,1.4,.5],PAINT).tri([.8,1.3,0],[.8,9.2,0],[4.5,1.3,.3],WHITE)},
  p_hut(k){for(const [x,z] of[[-1.8,-1.4],[1.8,-1.4],[-1.8,1.4],[1.8,1.4]])k.tube(.11,.09,2.7,x,1.35,z,WOOD,6);k.box(3.8,1.1,.3,0,.55,1.4,WOOD);k.box(4,.12,.7,0,1.14,1.5,PAINT);k.box(3.6,1.9,.12,0,1.1,-1.4,WOOD);k.add(new THREE.ConeGeometry(3.3,1.9,8).rotateY(.39).translate(0,3.5,0),STRAW)},
  p_wheel(k){const H=17;for(const z of[-2.6,2.6])for(const s of[-1,1])k.add(new THREE.BoxGeometry(.7,18.4,.7).rotateZ(s*.38).translate(s*3.4,8.6,z),WHITE);k.box(9.5,.7,7.6,0,.35,0,WOOD);k.add(new THREE.CylinderGeometry(1.2,1.2,6.2,14).rotateX(Math.PI/2).translate(0,H,0),ORANGE);
    for(const z of[-1.5,1.5])for(let i=0;i<24;i++){const a=i*TAU/24;k.add(new THREE.BoxGeometry(.36,3.5,.36).translate(13,0,0).rotateZ(a).translate(0,H,z),i%2?WHITE:PAINT,1);if(i%2===0)k.add(new THREE.BoxGeometry(13,.17,.17).translate(6.5,0,0).rotateZ(a).translate(0,H,z),WHITE,1)}
    for(let i=0;i<12;i++){const a=i*TAU/12;k.add(new THREE.SphereGeometry(1.45,10,7).translate(13.2*Math.cos(a),H+13.2*Math.sin(a),0),RAIN,1,i/12)}},
  p_beacon(k){k.tube(3.4,3.4,.5,0,.25,0,DARK,16);k.tube(1.7,1.7,2.8,0,1.9,0,LAMP,14);for(let i=0;i<6;i++){const a=i*TAU/6;k.box(.18,2.8,.18,Math.cos(a)*2,1.9,Math.sin(a)*2,DARK)}k.add(new THREE.ConeGeometry(2.6,2.2,14).translate(0,4.4,0),RED)},
  p_xmas(k){MAKE.p_pine(k);const r=rng(4);for(let i=0;i<70;i++){const h=r(),a=r()*TAU,q=1.95*(1-h)+.12;k.add(new THREE.SphereGeometry(.13,6,5).translate(Math.cos(a)*q,1.4+h*5.6,Math.sin(a)*q),RAIN,2,r())}for(let i=0;i<5;i++){const a=i*TAU/5;for(const z of[-.12,.12])k.tri([0,7.75,z],[Math.sin(a-.6)*.25,7.75+Math.cos(a-.6)*.25,0],[Math.sin(a)*.72,7.75+Math.cos(a)*.72,0],LAMP).tri([0,7.75,z],[Math.sin(a)*.72,7.75+Math.cos(a)*.72,0],[Math.sin(a+.6)*.25,7.75+Math.cos(a+.6)*.25,0],LAMP)}},
  p_gift(k){k.box(2,1.6,2,0,.8,0,PAINT);k.box(.32,1.64,2.04,0,.81,0,GOLD);k.box(2.04,1.64,.32,0,.81,0,GOLD);for(const s of[-1,1])k.add(new THREE.TorusGeometry(.32,.09,5,10).rotateY(s*.5).translate(s*.32,1.85,0),GOLD)},
  p_sign(k){for(const x of[-2.6,0,2.6]){k.box(.2,2.6,.2,x,1.3,0,DARK);k.add(new THREE.BoxGeometry(.14,3.1,.14).rotateX(-.55).translate(x,1.3,-.8),DARK)}k.box(7.6,4.4,.3,0,4.6,0,DARK);for(const s of[-1,1])k.add(new THREE.PlaneGeometry(7.2,4).rotateY(s>0?0:Math.PI).translate(0,4.6,s*.17),SCREEN)},
  p_eyes(k){for(const z of[-6.05,6.05]){for(const s of[-1,1])k.add(new THREE.CylinderGeometry(1.25,1.25,.5,18).rotateX(Math.PI/2).translate(s*2.7,0,z),LAMP);k.box(6.4,.55,.4,0,-3.4,z,LAMP)}k.tube(.16,.1,7,0,7.6,0,DARK,6);k.ball(.8,0,11.2,0,LAMP,10)},
  p_bot(k){k.box(2.6,.6,2.6,0,.3,0,DARK);for(const s of[-1,1]){k.box(.6,1.5,.7,s*.5,1.3,0,PAINT);k.box(.42,1.9,.5,s*1.25,2.9,.1,PAINT);k.ball(.14,s*.3,4.62,.55,LAMP,6)}k.box(1.9,1.9,1.1,0,3,0,PAINT);k.box(1.3,1.0,1,0,4.6,0,WHITE);k.box(.9,.5,.08,0,3.2,.58,SCREEN);k.tube(.05,.05,.7,0,5.4,0,DARK,5);k.ball(.14,0,5.8,0,LAMP,6)},
  p_tube(k){k.add(new THREE.TorusGeometry(1.1,.4,8,16).rotateX(Math.PI/2).translate(0,.25,0),STRIPE)}};
const IN={downtown:[],beach:['p_palm','p_umbrella','p_boat','p_hut','p_wheel','p_beacon','p_tube'],snow:['p_pine','p_man','p_xmas','p_gift'],neon:['p_sign','p_eyes','p_bot','p_beacon'],desert:['p_palm','p_cactus','p_jar','p_camel','p_obelisk','p_dome','p_pharaoh'],jungle:['p_jungle','p_giant','p_fern','p_totem','p_idol'],moon:['p_pod','p_solar','p_flag','p_rover','p_rock','p_ship','p_dome','p_nose','p_dish','p_bubble']};
export function extras(){ // shapes and the one material they share
  const geo={};for(const n of IN[TOWN.id]){const k=new Kit();(MAKE[n]||MORE[n])(k);geo[n]=k.done()}
  const mat=surface({name:'extra',side:THREE.DoubleSide,vert:'attribute vec4 iA,iB;attribute vec3 aId;varying vec3 vId,vT,lp,wn;',
    body:/*glsl*/`vId=aId;vT=iB.yzw;lp=P;if(aId.x<17.5&&aId.y>.5&&aId.y<1.5){float a=uTime*.14,c=cos(a),s=sin(a);P.y-=17.;P.xy=vec2(c*P.x-s*P.y,s*P.x+c*P.y);P.y+=17.;N.xy=vec2(c*N.x-s*N.y,s*N.x+c*N.y);}
      if(aId.x<1.5){float hh=max(P.y-1.,0.);P.x+=sin(uTime*1.2+iA.x*.3+iA.z*.2+P.z*.5)*hh*hh*.0016;}`+PUT+'wn=N;'+(TOWN.sea?'if(iA.y<-.05){float w=uTime*.9+iA.x*.05;P.y+=sin(w)*.35;P.x+=(P.y-iA.y)*sin(w*.8)*.05;P.z+=(P.y-iA.y)*cos(w*.7)*.04;}':''),
    frag:'varying vec3 vId,vT,lp,wn;'+HEAD+/*glsl*/`int id=int(vId.x+.5);rough=.7;col=vT;
      if(id==0){${TOWN.id==='jungle'?'float a=n3(lp*vec3(3.,.7,3.)),b=n3(vW*.7);col=mix(vec3(.17,.125,.085)*(.5+a),vec3(.05,.09,.02),smoothstep(.5,.7,b));':'col=vec3(.20,.13,.08)*(.75+.5*step(.5,fract(lp.y*2.6)));'}rough=.95;}
      else if(id==1){float a=n3(vW*2.1),b=n3(vW*6.3+20.);col=vT*(.6+.6*a+.35*b);rough=.85;occ=.7+.3*b;}
      else if(id==2)col=mix(vec3(.88),vT,step(.5,fract(atan(lp.x,lp.z)/6.2832*7.)));else if(id==3)col=vec3(.9,.26,.03);else if(id==4)col=vec3(.022,.024,.028);else if(id==5){col=vec3(.82,.84,.87);rough=.6;}
      else if(id==7)col=vec3(.30,.17,.08)*(.8+.4*n3(lp*vec3(9.,2.,9.)));else if(id==8){col=${TOWN.pull?'vec3(.55)':'vec3(.9,.58,.12)'};metal=.7;rough=.3;}else if(id==12)col=vec3(.50,.36,.14)*(.6+.8*n3(lp*vec3(7.,2.,7.)));else if(id==13)col=vec3(.6,.05,.03);
      else if(id==10){col=.5+.5*cos(6.2832*(vId.z+vec3(0.,.33,.67)));col*=col;rough=.3;if(vId.y>1.5)glow=col*(1.2+sin(uTime*3.+vId.z*40.));}
      else if(id==14){col=vec3(.9);glow=vT*4.5;}
      else if(id==15){float a=n3(vW*1.1),b=n3(vW*5.);col=${TOWN.id==='jungle'?'mix(vec3(.21,.215,.17),vec3(.33,.32,.26),a)*(.65+.5*b);{float g=smoothstep(.46,.72,n3(vW*.27+4.)+wn.y*.3);col=mix(col,mix(vec3(.04,.085,.018),vec3(.09,.14,.03),b),g*.85);}':TOWN.id==='moon'?'vec3(.26,.255,.25)*(.6+.5*a+.3*b)':'mix(vec3(.50,.35,.20),vec3(.66,.49,.30),a)*(.72+.42*b)'};rough=.95;}
      else if(id==16){col=vec3(.02,.07,.09);rough=.05;metal=.85;mirror=.8;float v=pow(1.-abs(dot(normalize(cameraPosition-vW),normalize(wn))),2.);glow=mix(vec3(.02,.10,.05)*(.4+n3(vW*.5)),vec3(.05,.12,.2),v)*1.2;}
      else if(id==17){vec2 q=fract(vec2(lp.x*2.4,length(vec2(lp.z,lp.y-1.7))*2.4));float w=step(.06,min(q.x,q.y));col=mix(vec3(.45),vec3(.012,.025,.10),w);metal=.6*w;rough=.18;}
      else if(id==18){vec2 q=fract(vId.yz)-.5;float a=n2(vId.yz*.33+vT.xy*3.),b=n2(vId.yz*.83+.3);if(length(q)*.95+(.5-a)*.7+(.5-b)*.9>.38)discard;col=vT*(.45+.75*b)*(.75+.5*n3(vW*1.3));rough=.8;suv=vW.xz;bump=vec3((b-.5)*.9,(a-.5)*.9,1.);occ=.55+.45*smoothstep(.15,.7,b);}
      else if(id==19){float a=n3(lp*3.3);col=vec3(.80,.50,.13)*(.7+.5*a);metal=.9;rough=.28;suv=lp.xy+lp.z;bump=vec3((a-.5)*2.2,(n3(lp*3.3+7.)-.5)*2.2,1.);}
      #if NIGHT
      if(id==11){vec2 q=vec2(lp.x,lp.y-4.6);float k=fract(vT.z*7.31+floor(uTime*.22+vT.z*9.)*.37);vec3 a=neon(floor(k*37.)),b=neon(floor(k*91.)+2.);vec2 g=floor(q*5.)/5.;float t=uTime*1.6;float m;
        if(k<.25)m=step(.5,fract(length(g*vec2(.8,1.3))-t*.4));else if(k<.5)m=step(.45,n2(vec2(g.x*.09+floor(t*2.)*.05,vT.z)))*step(abs(g.y),1.1);else if(k<.75)m=step(g.y+2.,2.+1.6*sin(g.x*1.5+t));else m=step(length(g-vec2(sin(t)*2.2,abs(cos(t*1.7))*1.6-1.)),.75);
        col=vec3(.01);rough=.25;glow=mix(b*.22,a*2.6,m)*(.8+.2*step(.25,fract(q.y*5.)));}
      #endif
      #if SNOW
      if(id!=5&&id!=10&&id!=14&&id!=3){float s=smoothstep(.28,.5,wn.y*(gl_FrontFacing?1.:-1.)+(n3(vW*2.7)-.5)*.7);col=mix(col,vec3(.80,.86,.95),s);}
      #endif
      }`});
  return{geo,mat};
}
// ---------- pitched roofs, one stretched shape for every house ----------
export function roofs(){
  const g=new THREE.BufferGeometry(),p=[],n=[],q=(a,b,c,d,m)=>{for(const v of d?[a,b,c,a,c,d]:[a,b,c]){p.push(...v);n.push(...m)}};
  q([-.5,1,0],[-.5,0,.5],[.5,0,.5],[.5,1,0],[0,.5,1]);q([.5,1,0],[.5,0,-.5],[-.5,0,-.5],[-.5,1,0],[0,.5,-1]);q([-.46,0,-.44],[-.46,0,.44],[-.46,.9,0],null,[-1,0,0]);q([.46,0,.44],[.46,0,-.44],[.46,.9,0],null,[1,0,0]);q([-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5],[0,-1,0]);
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  return{geo:g,mat:surface({name:'gable',vert:'attribute vec4 iA,iB;varying vec3 lp,ln,sz;varying float vC;',body:'sz=vec3(iB.x,iB.z,iB.y);lp=P;ln=N;vC=iB.w;P*=sz;P.y-=.35;N=normalize(N/sz);{float c=cos(iA.w),s=sin(iA.w);P=vec3(c*P.x+s*P.z,P.y,-s*P.x+c*P.z)+iA.xyz;N=vec3(c*N.x+s*N.z,N.y,-s*N.x+c*N.z);}',
    frag:'varying vec3 lp,ln,sz;varying float vC;'+HEAD+/*glsl*/`vec3 tile=mix(vec3(.30,.09,.05),mix(vec3(.10,.13,.20),vec3(.16,.10,.06),step(.66,vC)),step(.33,vC));
      if(abs(ln.x)>.5){vec2 q=vec2(lp.z*sz.z,lp.y*sz.y-sz.y*.32);col=tile*1.9*(.8+.2*step(.12,fract(q.y*1.6)));float r=length(q);if(r<1.05)col=vec3(.75,.78,.8);if(r<.82&&min(abs(q.x),abs(q.y))>.06){col=vec3(.05);rough=.2;glow=vec3(1.,.62,.28)*step(.45,fract(vC*13.7))*1.5;}}
      else if(ln.y<-.5)col=vec3(.16,.09,.05);
      else{float e=(.5-abs(lp.z))*sz.z,s=n3(vW*.75),edge=.45+.7*n3(vW*vec3(.6,.1,.6));vec3 snow=vec3(.80,.86,.95)*(.82+.2*s);col=mix(tile*(.7+.6*step(.2,fract(e*1.7))),snow,smoothstep(edge-.12,edge+.08,e));bump=vec3((s-.5)*.6,(n3(vW*.75+7.)-.5)*.6,1.);suv=vW.xz;rough=.85;}}`})}}
// ---------- mountains, or green hills behind the beach ----------
export function hills(scene,edge){
  const r=rng(9),N=64,grid=Float32Array.from({length:N*N},()=>r()),at=(x,y)=>{const a=Math.floor(x),b=Math.floor(y);let f=x-a,h=y-b;f=f*f*(3-2*f);h=h*h*(3-2*h);const q=(i,j)=>grid[((b+j)%N+N)%N*N+((a+i)%N+N)%N];return lerp(lerp(q(0,0),q(1,0),f),lerp(q(0,1),q(1,1),f),h)};
  const ridge=(x,z)=>{let o=0,a=1,f=.0042;for(let i=0;i<4;i++){o+=a*(1-Math.abs(at(x*f+9,z*f+i*7)*2-1));a*=.5;f*=2.1}return o/1.9},R=20,A=phone?150:240,pos=[],ix=[];
  for(let j=0;j<R;j++)for(let i=0;i<=A;i++){const t=i*TAU/A,m=Math.max(Math.abs(Math.cos(t)),Math.abs(Math.sin(t))),d=edge+60+j*j*3.4+j*18,k=lerp(1/m,1.22,smooth(0,R*.7,j)),x=Math.cos(t)*d*k,z=Math.sin(t)*d*k;let up=smooth(0,R*.75,j);let y=LOOK.rise?LOOK.rise(up,ridge(x,z)):TOWN.sea?up*(30+150*ridge(x,z)**2):up*(40+420*ridge(x,z)**2.2);if(TOWN.sea)y*=smooth(-60,-520,x-coast(z));pos.push(x,y-3,z)}
  for(let j=0;j<R-1;j++)for(let i=0;i<A;i++){const a=j*(A+1)+i,b=a+A+1;ix.push(a,a+1,b,b,a+1,b+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();
  const m=new THREE.Mesh(g,surface({name:'hills',defines:LOOK.hills?{MADE:1}:{},side:THREE.DoubleSide,depth:false,vert:'varying vec3 wn;',body:'wn=N;',frag:'varying vec3 wn;'+HEAD+/*glsl*/`if(vW.y<-2.6)discard;vec3 g=normalize(wn);g*=sign(g.y+.001);float a=n2(vW.xz*.00043),b=mix(n2(vW.xz*.0019+.3),n2(vW.zx*.0031+vW.y*.0011),.5),c=mix(n2(vW.xz*.0127+a),n2(vW.zx*.0089+b),.5);
    #if SNOW
      float wood=smoothstep(.52,.6,a*.6+b*.5+.12-vW.y*.0016);col=mix(vec3(.78,.84,.94)*(.86+.2*b),vec3(.10,.115,.14),smoothstep(.80,.62,g.y+(b-.5)*.3));col=mix(col,vec3(.035,.065,.055)*(.5+c)+vec3(.2)*step(.62,c),wood*.85);
    #elif defined(MADE)
      ${LOOK.hills||''}
    #else
      col=mix(vec3(.10,.17,.045),vec3(.04,.095,.03),smoothstep(.4,.6,a*.5+c*.5))*(.7+.6*b);col=mix(col,vec3(.30,.25,.17),smoothstep(.78,.62,g.y));
    #endif
    rough=.95;}`}));m.frustumCulled=false;scene.add(m);return m}
// ---------- falling snow, all on the graphics chip: the flakes live in a box that travels with the camera ----------
export function snowfall(scene){
  const n=phone?1500:3400,p=new Float32Array(n*3),r=rng(3);for(let i=0;i<p.length;i++)p[i]=r();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:U.uTime,uPx:{value:800}},vertexShader:/*glsl*/`uniform float uTime,uPx;varying float a;void main(){vec3 b=vec3(110.,64.,110.),s=position;vec3 w=s*b+vec3(uTime*(1.2+s.y)+sin(uTime*.7+s.x*40.)*1.6,-uTime*(3.2+2.6*s.z),uTime*.6+cos(uTime*.6+s.z*40.)*1.6);w=mod(w-cameraPosition+b*.5,b)-b*.5+cameraPosition;
      vec4 v=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*v;float d=-v.z;gl_PointSize=clamp(uPx*(.10+.10*s.x)/max(d,.5),1.2,14.);a=smoothstep(1.,5.,d)*smoothstep(56.,30.,d)*step(.05,w.y);}`,
    fragmentShader:'varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.5,1.6,1.75),a*.85*smoothstep(.5,.15,r));if(gl_FragColor.a<.01)discard;}'});
  const q=new THREE.Points(g,m);q.frustumCulled=false;q.renderOrder=9;q.onBeforeRender=R=>{const t=R.getRenderTarget();m.uniforms.uPx.value=t?t.height:innerHeight};scene.add(q);return q}
