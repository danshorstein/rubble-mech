// Road, pavements, lamps, parked cars, trees, rooftop clutter, the far skyline and the sky.
// A block's lamps, cars and trees are made the first time you come near it, and remembered after that.
import {Batch,shadowOnly} from './city.js';
import {rnd,THREE,S,BLOCK,STREET,PITCH,TAU,V,r3,rng,clamp,G,U,TEX,Q,surface,SUN,TOWN} from './core.js';import {coast} from './themes.js';import {HEAD,PUT,extras,roofs,hills,snowfall} from './places.js';
const LEAF={old:[[.05,.16,.03],[.10,.20,.025],[.32,.15,.02],[.42,.20,.02]],garden:[[.05,.18,.03],[.12,.24,.03],[.50,.16,.22],[.08,.20,.025]]};
if(TOWN.leaf)LEAF.old=LEAF.garden=TOWN.leaf;
const CELL=24,key=(a,b)=>(a+400)*1000+b+400;
export class Street{
  constructor(scene,city,fx){
    this.scene=scene;this.city=city;this.fx=fx;this.grid=new Map();this.sets={};this.sh={};this.onSmash=null;const L=BLOCK*S;city.street=this;
    const plane=(x,z)=>new THREE.PlaneGeometry(x,z).rotateX(-Math.PI/2);
    const road=new THREE.Mesh(plane(7000,7000),surface({name:'road',depth:false,uniforms:{tC:{value:TEX.road_c},tN:{value:TEX.road_n},...(TOWN.cover?{tG:{value:TEX.cover_c},tH:{value:TEX.cover_n}}:{})},frag:'uniform sampler2D tC,tN,tG,tH;float dashy(float a,float l,float g){return step(mod(a,l+g),l);}\n'+HEAD+/*glsl*/`
      vec2 g=mod(vW.xz/4.+uGrid*.5,14.),d=(g-2.5)*4.;bool sx=abs(d.x)<10.,sz=abs(d.y)<10.;float mark=0.;vec3 ink=vec3(.72,.71,.66);
      for(int k=0;k<2;k++){vec2 q=k==0?d:d.yx;bool on=k==0?(sx&&!sz):(sz&&!sx);if(!on)continue;float a=q.y-10.;if(a>.5&&a<3.6)mark=step(mod(q.x+.4,1.3),.7)*step(abs(q.x),6.2);if(a>4.6&&a<5.1)mark=step(abs(q.x),6.2);
        if(a>5.6){if(abs(abs(q.x)-.16)<.06){mark=1.;ink=vec3(.75,.5,.08);}mark=max(mark,step(abs(abs(q.x)-3.3),.07)*dashy(q.y,3.,5.));}}
      float n=n2(vW.xz*.021),m=n2(vW.xz*.19);suv=vW.xz*.14;col=texture2D(tC,suv).rgb*mix(.42,.72,m);col=mix(col,ink,mark*smoothstep(.36,.55,m+.12)*.8);
      float wet=${TOWN.night?'smoothstep(.26,.5,n)':TOWN.wet===1?'smoothstep(.52,.66,n)':'smoothstep(.52,.66,n)*'+TOWN.wet.toFixed(2)};col*=mix(1.,.45,wet);rough=mix(.88,.07,wet*.96);bump=mix(texture2D(tN,suv).xyz*2.-1.,vec3(0.,0.,1.),wet*.94);mirror=smoothstep(.4,.9,wet);
      #if SNOW || SEA
        vec2 over=abs(vW.xz)-uGrid*2.;float lane=sx&&!sz?abs(abs(d.x)-3.4):(sz&&!sx?abs(abs(d.y)-3.4):0.),k=smoothstep(-1.,3.,max(over.x,over.y)),lump=n2(vW.xz*.006);
        #if SNOW
          k=max(k,smoothstep(.27,.50,n*.7+m*.35+smoothstep(1.4,6.2,lane)*.42));vec3 cover=texture2D(tG,vW.xz*.11).rgb*vec3(.86,.93,1.04)*mix(.84,1.02,lump);
        #else
          float s=coast(vW.z)-vW.x;k=max(k,max(smoothstep(60.,40.,s+(n-.5)*26.),smoothstep(.72,.95,n*.7+m*.35+smoothstep(1.6,6.2,lane)*.25)));vec3 cover=texture2D(tG,vW.xz*.11).rgb*vec3(1.02,.92,.76)*mix(.84,1.06,lump);
          float grass=k*smoothstep(80.,140.,s)*smoothstep(-1.,8.,max(over.x,over.y));cover=mix(cover,mix(vec3(.10,.17,.045),vec3(.16,.20,.06),m)*(.7+.6*n),grass*smoothstep(.3,.55,lump+n*.2));
        #endif
        col=mix(col,cover,k);rough=mix(rough,.92,k);mirror*=1.-k;if(k>.5){suv=vW.xz*.11;bump=texture2D(tH,suv).xyz*2.-1.;}
        #if SEA
          float tide=s+sin(uTime*.55+n2(vec2(vW.z*.004,.2))*9.)*2.6+(m-.5)*3.;float damp=smoothstep(9.,1.,tide);col*=mix(1.,.5,damp);rough=mix(rough,.25,damp);
          if(tide<0.){float out2=-tide,far=length(vW-cameraPosition),calm=exp(-far*.0045);vec2 q=vW.xz;float t=uTime;
            float a=n2(q*.012+vec2(t*.006,t*.004)),b=n2(q*.034-vec2(t*.013,-t*.007)),c=n2(q*.11+vec2(-t*.03,t*.02));
            vec3 shallow=vec3(.10,.44,.42),mid=vec3(.012,.20,.26),deep=vec3(.004,.05,.11);col=mix(shallow,mid,smoothstep(2.,42.,out2+(a-.5)*30.));col=mix(col,deep,smoothstep(45.,230.,out2+(a-.5)*70.));
            suv=q;bump=vec3(((b-.5)*1.1+(c-.5)*.9)*calm,((a-.5)*.9+(n2(q*.11+vec2(t*.02,.4))-.5)*.9)*calm,1.6-.4*calm);rough=mix(.28,.09,calm);mirror=.0;
            float w1=fract(out2*.03+uTime*.075+a*.7),crest=smoothstep(.10,.0,abs(w1-.5))*smoothstep(75.,14.,out2)*smoothstep(1.,6.,out2);
            float foam=smoothstep(4.2,.4,out2+(b-.5)*5.)+crest*smoothstep(.40,.62,b+c*.25);foam=clamp(foam*smoothstep(.22,.55,c+b*.35),0.,1.);col=mix(col,vec3(.86,.92,.93),foam);rough=mix(rough,.8,foam);}
        #endif
      #endif
      }`}));
    road.receiveShadow=true;scene.add(road);
    const flat=(name,c,n,tint,s)=>surface({name,uniforms:{tC:{value:TEX[c]},tN:{value:TEX[n]}},vert:'varying vec3 vN2;',body:'vN2=N;',frag:'varying vec3 vN2;uniform sampler2D tC,tN;'+HEAD+`vec3 a=abs(vN2);suv=(a.y>.5?vW.xz:(a.x>a.z?vW.zy:vW.xy))*${s};col=texture2D(tC,suv).rgb*vec3(${tint});bump=texture2D(tN,suv).xyz*2.-1.;rough=.8;float n=n2(vW.xz*.03+.4);float w=smoothstep(.56,.7,n)*${Math.min(TOWN.wet,1).toFixed(2)};col*=mix(1.,.6,w);rough=mix(rough,.3,w);
      #if SNOW
        if(a.y>.5){float c=n2(vW.xz*.13),k=smoothstep(.30,.52,n*.6+c*.5);col=mix(col,vec3(.80,.86,.95)*(.84+.22*c),k);rough=mix(rough,.88,k);bump=mix(bump,vec3((c-.5)*.5,(n-.5)*.4,1.),k);}
      #elif SEA
        if(a.y>.5){float k=smoothstep(.52,.7,n*.6+n2(vW.xz*.13)*.5);col=mix(col,vec3(.72,.62,.47),k*.35);}
      #elif NIGHT
        if(a.y>.5)mirror=w*.8;
      #endif
      }`});
    const slabs=[],curbs=[],lawns=[],n=city.cols;
    for(let bz=-1;bz<=n;bz++)for(let bx=-1;bx<=n;bx++){const x=city.wx(STREET+bx*PITCH+4),z=city.wz(STREET+bz*PITCH+4);if(TOWN.sea&&x+28>coast(z)-42)continue;slabs.push(V(x,.12,z));curbs.push(V(x,.1,z))}
    for(const k of city.blocks)if(k.park&&!k.shore||k.mark==='stadium')lawns.push(V(k.x,.18,k.z));
    const block=(w,h,mat,list)=>{const g=new THREE.BoxGeometry(w,h,w),im=new THREE.InstancedMesh(g,mat,list.length),x=new THREE.Matrix4();list.forEach((p,i)=>im.setMatrixAt(i,x.makeTranslation(p.x,p.y,p.z)));im.receiveShadow=true;im.frustumCulled=false;scene.add(im)};
    block(L+6.4,.36,flat('paving','paving_c','paving_n',TOWN.walk||'.24,.34,.44',.22),slabs);block(L+7,.3,flat('curb','paving_c','paving_n',TOWN.kerb||'.55,.54,.52',.3),curbs);
    block(35,.34,surface({name:'lawn',depth:false,frag:HEAD+'float n=n2(vW.xz*.05),m=n2(vW.xz*.6);col=mix(vec3(.05,.085,.02),vec3(.11,.14,.035),n)*(.6+.8*m);vec2 at=mod(vW.xz/4.+uGrid*.5,14.)*4.-38.;float d=length(at);'+({
      beach:'col=mix(vec3(.10,.20,.03),vec3(.16,.27,.05),n)*(.7+.6*m);rough=.95;float p=length(max(abs(at)-vec2(5.5,2.),0.))-4.;vec3 deck=vec3(.62,.54,.42)*(.8+.3*step(.08,fract(at.x*.8))*step(.08,fract(at.y*.8)));col=mix(deck,col,smoothstep(3.4,3.7,p));col=mix(vec3(.85),col,smoothstep(.45,.55,p));if(p<0.){float w=n2(vW.xz*.11+vec2(uTime*.03,uTime*.02)),w2=n2(vW.xz*.11-vec2(uTime*.025,0.));col=mix(vec3(.06,.50,.55),vec3(.02,.30,.42),smoothstep(0.,-3.,p))*(.9+.9*smoothstep(.05,.0,abs(w-w2)));rough=.06;suv=vW.xz;bump=vec3((w-.5)*.5,(w2-.5)*.5,1.);}',
      snow:'col=vec3(.80,.86,.95)*(.80+.18*n+.08*m);rough=.9;float p=length(max(abs(at)-vec2(5.,2.),0.))-5.;if(p<0.){float s=smoothstep(.47,.5,n2(at*.05+n2(at*.3)*.03))*smoothstep(.53,.5,n2(at*.05+n2(at*.3)*.03));col=vec3(.42,.64,.80)*(.8+.3*n)+s*.18;rough=.07;mirror=.7;}else col*=mix(.75,1.,smoothstep(0.,.8,p));',
      neon:'col=mix(vec3(.018,.05,.03),vec3(.03,.075,.05),n)*(.6+.8*m);rough=.9;col=mix(col,vec3(.10,.11,.14),1.-smoothstep(5.6,6.1,d));glow=neon(floor(vW.x/56.)+floor(vW.z/56.)*3.)*2.4*(smoothstep(.22,.12,abs(d-6.1))+smoothstep(.2,.1,abs(max(abs(at.x),abs(at.y))-16.6)));'}[TOWN.id]||'col=mix(col,vec3(.26,.21,.15)*(.7+.5*m),1.-smoothstep(5.6,6.1,d));rough=.95;')+'}'}),lawns);
    const mat=surface({name:'prop',vert:'attribute vec4 iA,iB;attribute vec3 aId;varying vec3 vId,vT,lp,wn;',side:THREE.DoubleSide,
      body:'vId=aId;vT=iB.yzw;lp=P;float hh=max(P.y-1.,0.)*step(4.5,length(P.xz)+P.y);P.x+=sin(uTime*1.3+iA.x*.3+iA.z*.2+P.z*.4)*hh*hh*.0012;'+PUT+'wn=N;',
      frag:'varying vec3 vId,vT,lp,wn;'+HEAD+/*glsl*/`int id=int(vId.r*5.+.5);col=vec3(.17,.11,.07);float q=fract(sin(dot(floor(lp*3.),vec3(12.9,78.2,37.7)))*4375.5);
      if(id==1){float a=n3(vW*2.3),b=n3(vW*6.1+20.);col=vT*(.62+.55*a*b+.25*b);bump=vec3((a-.5)*.9+(b-.5)*.8,(n3(vW*2.3+9.)-.5)*1.4,1.);suv=vW.xz+vW.y*.7;occ=.6+.4*b;}else if(id==2)col=mix(vec3(.9),vT,step(.5,fract(atan(lp.x,lp.z)/6.2832*6.)));else if(id==3)col=vec3(.9,.28,.03);else if(id==4)col=vec3(.02,.022,.025);else if(id==5)col=vec3(.68,.71,.76);
      if(id==0)col*=.8+.4*step(.5,fract(lp.y*2.2));rough=.85;
      #if SNOW
        {float s=smoothstep(.45,.7,wn.y*(gl_FrontFacing?1.:-1.)+(n3(vW*2.7)-.5)*.5);col=mix(col,vec3(.80,.86,.95),s);}
      #elif NIGHT
        if(id==2)glow=col*.5;
      #endif
      }`});
    const carM=surface({name:'car',vert:'attribute vec4 iA,iB;attribute vec3 aId;varying vec3 vId,vT,wn;',body:'vId=aId;vT=iB.yzw;'+PUT+'wn=N;',frag:'varying vec3 vId,vT,wn;'+HEAD+'int id=int(vId.r*5.+.5);if(id==1){col=vT;rough=.24;metal=.45;}else{col=vec3(.02,.022,.025);rough=.12;metal=.5;}if(vId.b>.8)glow=vec3(1.6,1.45,1.2);else if(vId.b>.3){col=vec3(.4,.01,.01);glow=vec3(1.2,.05,.03);}\n#if SNOW\nfloat s=smoothstep(.62,.82,wn.y+(n3(vW*2.)-.5)*.4);col=mix(col,vec3(.80,.86,.95),s);rough=mix(rough,.85,s);metal*=1.-s;\n#endif\n#if NIGHT\nglow*=3.;\n#endif\n}'});
    const lampM=surface({name:'lamp',vert:'attribute vec4 iA,iB;varying vec3 lp;',body:'lp=P;'+PUT,frag:'varying vec3 lp;'+HEAD+'col=vec3(.012,.013,.015);metal=.7;rough=.45;\n#if NIGHT\nif(lp.y>7.3&&lp.z>2.1)glow=vec3(9.,6.2,3.4);\n#endif\n}'});
    for(const k of['car','lamp',...Object.keys(G).filter(k=>k.startsWith('p_'))]){const m=k==='car'?carM:k==='lamp'?lampM:mat,a=this.sets[k]=new Batch(G[k],m,128,city.root);
      if(k!=='p_hydrant'&&k!=='p_aerial'){const b=this.sh[k]=new Batch(G[k],m,64,city.root);b.mesh.customDepthMaterial=m.userData.depth;b.mesh.userData.n=0;shadowOnly(b.mesh)}}
    const more=(k,g,m)=>{this.sets[k]=new Batch(g,m,64,city.root);const b=this.sh[k]=new Batch(g,m,32,city.root);b.mesh.customDepthMaterial=m.userData.depth;b.mesh.userData.n=0;shadowOnly(b.mesh)};
    if(TOWN.id!=='downtown'){const e=extras();for(const k in e.geo)more(k,e.geo[k],e.mat);if(TOWN.roofs){const f=roofs();more('gable',f.geo,f.mat)}}
    if(TOWN.night){const n=city.cols,d=new Uint8Array(n*n*4).fill(255),t=this.tLamp=new THREE.DataTexture(d,n,n);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;U.tLamp.value=t}
    for(const k of city.blocks)this.large(k);
    if(!TOWN.sea&&!TOWN.snow)this.skyline();else hills(scene,city.nx*2);if(TOWN.snow)snowfall(scene);this.sky();
  }
  large(k){ // the few things you can see from far away, worked out for every block at the start
    const l=k.bigs=[],city=this.city,r=rng(k.i*3571+5),big=(kind,x,y,z,a,s,tint,wide,tall)=>{const o={kind,p:V(x,y,z),a,s,tint,on:true,big:wide,tall};l.push(o);return o},hang=(b,o,cells)=>{b.hang??=new Map();o.top=b.h;for(const c of cells)b.hang.set(c,o)};
    if(k.shore){const s=coast(k.z)-k.x;if(k.shore===2||s<-10){for(let i=0;i<2;i++)if(r()<.26){const z=k.z+r.range(-24,24),x=k.x+r.range(-20,24);if(x-coast(z)>35)big('p_boat',x,-.12,z,r()*TAU,r.range(1.1,2.3),r.pick([[.9,.18,.16],[.95,.65,.10],[.05,.35,.65],[.85,.85,.82],[.6,.12,.5]]),6,14)}}
      else if(k.bz%6===4&&s>18)big('p_wheel',k.x-8,.1,k.z,Math.PI/2,1,[.9,.12,.18],8,34);return}
    if(TOWN.snow&&k.park&&r()<.55){if(r()<.5)big('p_xmas',k.x,.3,k.z-11,0,3.4,[.05,.17,.09],7,27).tint=[.03,.10,.055];else big('p_man',k.x,.3,k.z-11,Math.PI,5.5,r.pick([[.7,.05,.05],[.05,.2,.6],[.1,.4,.1]]),6,24)}
    if(TOWN.night&&k.park)big('p_bot',k.x,.3,k.z,r.int(4)*Math.PI/2,3.2,r.pick([[.10,.35,.55],[.55,.10,.30],[.5,.42,.1]]),5,20);
    for(const b of k.builds){const cell=(x,z)=>(b.z0+z)*city.nx+b.x0+x,all=[];
      if(TOWN.roofs&&!b.mark&&b.boxes.length===1&&Math.min(b.w,b.d)<=5&&b.h<12){for(let z=0;z<b.d;z++)for(let x=0;x<b.w;x++)all.push(cell(x,z));const turn=b.d>b.w,long=Math.max(b.w,b.d)*4+1,span=Math.min(b.w,b.d)*4+1.6;const o=big('gable',b.cx,b.h*S,b.cz,turn?Math.PI/2:0,long,[span,span*.52,r()],0,0);hang(b,o,all)}
      if(b.mark==='light'||b.mark==='robot'){const q=b.boxes[b.boxes.length-1];for(let z=0;z<q[3];z++)for(let x=0;x<q[2];x++)all.push(cell(q[0]+x,q[1]+z));const x=city.wx(b.x0+q[0]+1),z=city.wz(b.z0+q[1]+1);hang(b,b.mark==='light'?big('p_beacon',x,b.h*S,z,0,1.45,[1,.8,.35],0,0):big('p_eyes',x,(b.h-(b.h-Math.round(b.h*.8))*.42)*S,z,0,1,r.pick([[.05,.9,1],[1,.12,.3],[.3,1,.3]]),0,0),all)}
      if(TOWN.night&&!b.mark&&b.w>=4&&b.d>=4&&b.h>3&&b.h<24&&r()<.6){const q=b.boxes.reduce((m,t)=>t[4]>m[4]?t:m),s=r.int(4);if(q[2]<4||q[3]<4)continue;const mx=q[0]+(q[2]>>1),mz=q[1]+(q[3]>>1),c=[[mx,q[1]+q[3]-1],[q[0]+q[2]-1,mz],[mx,q[1]],[q[0],mz]][s];if(q[4]!==b.h||city.H[cell(...c)]!==b.h)continue;hang(b,big('p_sign',city.wx(b.x0+c[0])+(s&1||q[2]&1?0:-2),b.h*S,city.wz(b.z0+c[1])+(s&1&&!(q[3]&1)?-2:0),s*Math.PI/2,r.range(.95,1.35),[1,1,r()],0,0),[cell(...c)])}}
  }
  fill(k){ // everything that stands on one block
    if(k.items)return k.items;const city=this.city,l=k.items=[],r=rng(k.i*7919+13),L=BLOCK*S,t=k.hood.type,green=t==='garden'?.2:t==='dock'?.9:t==='old'?.45:.55;
    const add=(kind,p,a,s,tint=[1,1,1])=>{const o={kind,p,a,s,tint,on:true};l.push(o);const c=key(Math.floor(p.x/CELL),Math.floor(p.z/CELL));let g=this.grid.get(c);if(!g)this.grid.set(c,g=[]);g.push(o);return o},tree=(p,s)=>add(TOWN.tree||'p_oak',p,r()*TAU,s,r.pick(LEAF[t==='garden'?'garden':'old']));
    for(const o of k.bigs){if(!o.on)continue;l.push(o);if(!o.big)continue;for(let x=Math.floor((o.p.x-o.big)/CELL);x<=Math.floor((o.p.x+o.big)/CELL);x++)for(let z=Math.floor((o.p.z-o.big)/CELL);z<=Math.floor((o.p.z+o.big)/CELL);z++){const c=key(x,z);let g=this.grid.get(c);if(!g)this.grid.set(c,g=[]);g.push(o)}}
    if(k.shore)return this.shore(k,l,r,add,tree);
    for(let s=0;s<4;s++){const a=s*Math.PI/2,at=(x,y,z)=>V(k.x+x*Math.cos(a)+z*Math.sin(a),y,k.z-x*Math.sin(a)+z*Math.cos(a));
      for(const t of[-13,13])add('lamp',at(t,.2,L/2+2.4),a,1).bit=s*2+(t>0?1:0);
      for(let i=0;i<5;i++)if(r()<.36)add('car',at(-14+i*7,0,L/2+4.7),a+Math.PI/2+r.range(-.04,.04)+(r()<.5?Math.PI:0),1,r.pick([[.75,.75,.74],[.05,.05,.06],[.40,.04,.04],[.10,.16,.28],[.42,.43,.45],[.85,.50,.06],[.13,.2,.16]]));
      for(const x of[-15.6,-10.2,-3.4,3.4,10.2]){if(r()<.58)continue;const n=t==='dock'?r.pick(['cone','cone','post','hydrant','planter']):r.pick({beach:['bench','umbrella','post','planter','hut','stall','planter','stall'],snow:['bench','post','man','shelter','stall','gift','bench','man'],neon:['bench','bot','planter','shelter','stall','stall','planter','stall']}[TOWN.id]||['bench','hydrant','post','planter','shelter','stall','planter','bench']),h=new THREE.Color().setHSL(r(),.6,.42),c={bench:[.42,.24,.12],hydrant:[.75,.08,.05],post:[.08,.20,.50],cone:[.9,.28,.03],planter:r.pick([[.85,.25,.35],[.95,.75,.2],[.25,.5,.2]]),shelter:h.toArray(),stall:h.toArray(),umbrella:h.toArray(),hut:h.toArray(),man:h.toArray(),gift:h.toArray(),bot:h.toArray()}[n];add('p_'+n,at(x,.3,L/2+(['shelter','stall','bench','umbrella','hut'].includes(n)?1:2.5)),a,n==='man'?.75:n==='gift'?.6:n==='bot'?.62:1,c)}
      for(const x of[-6.5,0,6.5])if(r()>green)tree(at(x,.3,L/2+1.6),r.range(.75,1.05))}
    if(k.park){for(let i=0;i<34;i++){const x=r.range(-15.5,15.5),z=r.range(-15.5,15.5);if(TOWN.id==='downtown'?Math.hypot(x,z)<6:Math.hypot(x,z)<8||Math.abs(x)<12&&Math.abs(z)<9||k.bigs.some(o=>o.on&&Math.hypot(o.p.x-k.x-x,o.p.z-k.z-z)<o.big+1)||r()<.35)continue;tree(V(k.x+x,.35,k.z+z),r.range(.9,1.6))}if(TOWN.sea)for(let i=0;i<8;i++)add('p_umbrella',V(k.x-10.5+(i%4)*7,.35,k.z+(i<4?-11.5:11.5)),i<4?0:Math.PI,1,r.pick([[1,.12,.10],[1,.66,.08],[.04,.36,.70],[.95,.25,.5]]));if(TOWN.snow)for(let i=0;i<7;i++){const a=r()*TAU;add(r()<.6?'p_man':'p_gift',V(k.x+Math.sin(a)*12.5,.35,k.z+Math.cos(a)*10),r()*TAU,r.range(.7,1.1),new THREE.Color().setHSL(r(),.75,.35).toArray())}for(let i=0;i<8;i++){const a=i*TAU/8;add('p_bench',V(k.x+Math.sin(a)*7,.35,k.z+Math.cos(a)*7),a,1,[.42,.24,.12])}}
    else if(t==='garden')for(let i=0;i<14;i++){const x=r.range(-15.5,15.5),z=r.range(-15.5,15.5);let ok=true;for(const [a,b] of[[-2.5,0],[2.5,0],[0,-2.5],[0,2.5],[0,0]])if(city.at(k.x+x+a,1,k.z+z+b))ok=false;if(ok)tree(V(k.x+x,.3,k.z+z),r.range(.55,.95))}
    if(TOWN.roofs&&t==='garden'&&r()<.7){const x=r.range(-6,6);if(!city.at(k.x+x,1,k.z+16))add('p_man',V(k.x+x,.3,k.z+16),0,r.range(.8,1.1),new THREE.Color().setHSL(r(),.75,.35).toArray())}
    for(const b of k.builds){if(b.broken||b.mark)continue;for(const q of b.boxes){if(r()<.25)continue;for(let n=0;n<clamp(q[2]*q[3]/14|0,1,3);n++){const x=b.x0+q[0]+r.int(q[2]),z=b.z0+q[1]+r.int(q[3]),c=z*city.nx+x;if(city.H[c]!==q[4]||b.hang?.has(c))continue;
      const o=add('p_'+r.pick(['tank','fan','fan','aerial','planter','fan']),V(city.wx(x),q[4]*S,city.wz(z)),r.int(4)*Math.PI/2,1,[.30,.16,.10]);o.top=q[4];(b.hang??=new Map()).set(c,o)}}}
    return l;
  }
  shore(k,l,r,add,tree){ // the sand: sunshades in rows, palms at the back, huts, and rubber rings in the shallows
    const col=()=>r.pick([[1,.12,.10],[1,.66,.08],[.04,.36,.70],[.95,.25,.5],[.1,.6,.45]]),free=(x,z,w)=>!k.bigs.some(o=>Math.hypot(o.p.x-x,o.p.z-z)<o.big+w);
    for(let i=0;i<7;i++)for(let j=0;j<7;j++){const x=k.x-26+i*8+r.range(-1.5,1.5),z=k.z-25+j*8+r.range(-1.5,1.5),s=coast(z)-x;if(!free(x,z,4))continue;
      if(s>9&&s<46){if(r()<.55)add('p_umbrella',V(x,.03,z),-Math.PI/2+r.range(-.3,.3),1,col())}else if(s>=46&&s<95){const q=r();if(q<.34)tree(V(x,0,z),r.range(.9,1.45));else if(q<.40)add('p_hut',V(x,0,z),-Math.PI/2,1.15,col())}else if(s<-4&&s>-30&&r()<.12)add('p_tube',V(x,-.1,z),0,1.2,col())}
    return l;
  }
  draw(vis,c){for(const k in this.sets)this.sets[k].n=0;const R2=Q.items*Q.items;for(const k of vis){for(const o of k.bigs)if(o.on)this.sets[o.kind].put(o.p.x,o.p.y,o.p.z,o.a,o.s,o.tint[0],o.tint[1],o.tint[2],0);if((k.x-c.x)**2+(k.z-c.z)**2>R2)continue;for(const o of this.fill(k))if(o.on&&o.big===undefined)this.sets[o.kind].put(o.p.x,o.p.y,o.p.z,o.a,o.s,o.tint[0],o.tint[1],o.tint[2],0)}for(const k in this.sets)this.sets[k].send()}
  casters(c){for(const k in this.sh)this.sh[k].n=0;const R=Q.range+14;for(const k of this.near(c,R+26)){for(const o of this.fill(k))if(o.on&&Math.abs(o.p.x-c.x)<R&&Math.abs(o.p.z-c.z)<R)this.sh[o.kind]?.put(o.p.x,o.p.y,o.p.z,o.a,o.s,o.tint[0],o.tint[1],o.tint[2],0)}for(const k in this.sh){const b=this.sh[k];b.send();b.mesh.userData.n=b.n}}
  near(p,r){const c=this.city,l=[],a=c.blockAt(p.x-r,p.z-r),b=c.blockAt(p.x+r,p.z+r);for(let z=a.bz;z<=b.bz;z++)for(let x=a.bx;x<=b.bx;x++)l.push(c.blocks[z*c.cols+x]);return l}
  gone(o){if(!o.on)return;o.on=false;this.city.dirty=true;if(this.onSmash)this.onSmash(o.kind);const fx=this.fx,p=o.p,c=o.tint;
    if(o.bit!==undefined&&this.tLamp){const k=this.city.blockAt(p.x,p.z),i=(k.bz*this.city.cols+k.bx)*4;this.tLamp.image.data[i]&=~(1<<o.bit);this.tLamp.needsUpdate=true}
    if(o.big){const h=o.tall;fx.boom(V(p.x,4,p.z),1.1);fx.quake(p,.5);fx.sfx.play('crumble',p,6);for(let n=0;n<26;n++){const q=V(p.x,p.y+rnd()*h,p.z).add(r3(o.big*.6).multiply(V(1,0,1)));if(TOWN.id!=='snow'&&n<14)fx.throw(q,r3(9),.6+rnd());fx.emit(fx.dust,q,r3(5),3,TOWN.snow?[.95,.97,1]:[.72,.68,.6],3,1.8,.4,1.2);for(let j=0;j<3;j++)fx.emit(fx.shard,q,r3(14).add(V(0,5,0)),.9,n%2?c.map(x=>.3+x*1.6):[1.1,1.1,1.1],3,0,-16,.2)}}
    else if(o.kind==='gable'){const w=o.tint[0];for(let n=0;n<16;n++){const u=(rnd()-.5)*o.s,v=(rnd()-.5)*w,s=Math.sin(o.a),k=Math.cos(o.a),q=V(p.x+k*u+s*v,p.y+rnd()*w*.4,p.z-s*u+k*v);if(n<9)fx.emit(fx.dust,q,r3(5),3.2,[.95,.97,1],3,1.7,.2,1.1);fx.emit(fx.shard,q,r3(10).add(V(0,4,0)),1.3,[.62,.26,.18],3,0,-16,.15)}}
    else if(o.kind==='p_sign'||o.kind==='p_beacon'||o.kind==='p_eyes'){for(let n=0;n<22;n++)fx.emit(fx.spark,V(p.x,p.y+4,p.z).add(r3(3)),r3(18),1.2,n%2?[1,.3,.8]:[.3,.8,1],1,0,-15,.6);fx.sfx.play('zap',p,2,.8,.2);fx.flash(V(p.x,p.y+4,p.z),12,30,[.7,.6,1],.25)}
    else if(o.kind==='car'){fx.boom(V(p.x,1,p.z),.75);for(let n=0;n<3;n++)fx.throw(p,r3(9).add(V(0,12,0)),.5);if(fx.burning.length<5)fx.burning.push([p.clone(),14,.8])}
    else if(o.kind==='lamp')for(let i=0;i<4;i++)fx.emit(fx.spark,V(p.x,6,p.z),r3(8),1,[1,.8,.4],1,0,-15,.5);
    else for(let n=0;n<(o.kind===(TOWN.tree||'p_oak')?7:4);n++)fx.emit(fx.shard,V(p.x,p.y+1+n*.7,p.z).add(r3(1)),r3(8).add(V(0,5,0)),.7,o.kind===(TOWN.tree||'p_oak')?c.map(x=>x*2.4):[.6,.5,.45],3,0,-16,.4)}
  blast(p,r){this.army?.blast(p,r);this.life?.blast(p,r);for(const k of this.near(p,r+26))if(!k.items)this.fill(k);const m=r+1.5;for(let x=Math.floor((p.x-m)/CELL);x<=Math.floor((p.x+m)/CELL);x++)for(let z=Math.floor((p.z-m)/CELL);z<=Math.floor((p.z+m)/CELL);z++)for(const o of this.grid.get(key(x,z))||[]){if(!o.on)continue;if(o.big){if(Math.hypot(o.p.x-p.x,o.p.z-p.z)<r+o.big*.7&&p.y<o.p.y+o.tall+r)this.gone(o);continue}const d=o.p.distanceToSquared(p),q=o.kind==='car'?r*r:o.kind==='lamp'?r*r*.8:m*m;if(d<q)this.gone(o)}}
  skyline(){
    const r=rng(21),X=this.city.nx*2,list=[];for(let i=0;i<900;i++){const d=60+Math.pow(r(),1.5)*760,e=X+d,t=r.range(-e,e),q=r.int(4),x=q===0?e:q===1?-e:t,z=q===2?e:q===3?-e:t,h=r.range(12,44)+Math.pow(r(),5)*110;list.push([x,h,z,r.range(18,40),r.range(18,40),r()])}
    const g=new THREE.BoxGeometry(1,1,1),m=surface({name:'far',depth:false,vert:'attribute float iS;varying float vS;varying vec3 wn;',body:'vS=iS;wn=N;',frag:'varying float vS;varying vec3 wn;float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}'+HEAD+/*glsl*/`
      vec2 p=vec2(abs(wn.x)>.5?vW.z:vW.x,vW.y)/vec2(2.4,3.8),f=fract(p);float w=step(.18,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.85)*step(abs(wn.y),.5);float far=length(vW-cameraPosition);w=mix(w,.38,smoothstep(150.,420.,far)*step(abs(wn.y),.5));
      col=mix(mix(mix(vec3(.26,.21,.17),vec3(.12,.14,.17),smoothstep(.2,.6,vS)),vec3(.20,.11,.08),step(.8,vS)),vec3(.04,.055,.08),w*.85)*(.8+.4*n2(vW.xy*.01+vW.zz*.01));occ=mix(.5,.85,clamp(vW.y/90.,0.,1.));rough=mix(.9,.2,w);metal=w*.5;glow=vec3(1.,.7,.4)*w*step(.95,h2(floor(p)+vS*90.))*.9;}`}),im=new THREE.InstancedMesh(g,m,list.length),x=new THREE.Matrix4(),s=new Float32Array(list.length);
    list.forEach((q,i)=>{im.setMatrixAt(i,x.makeScale(q[3],q[1],q[4]).setPosition(q[0],q[1]/2,q[2]));s[i]=q[5]});g.setAttribute('iS',new THREE.InstancedBufferAttribute(s,1));im.frustumCulled=false;this.scene.add(im);
  }
  sky(){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...U,tMap:{value:TEX.sky},uShift:{value:TEX.skyShift},uDiscC:{value:V(...TOWN.disc)},uDisc:{value:V(...TOWN.disc.slice(3))}},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:/*glsl*/`uniform sampler2D tMap;uniform float uShift;uniform vec3 uSun,uFog,uHaze,uDiscC,uDisc;varying vec3 d;void main(){vec3 v=normalize(d);float u=atan(v.z,v.x)*.15915494+.5-uShift;vec3 e=textureLod(tMap,vec2(fract(u),asin(clamp(v.y,-1.,1.))*.31830989+.5),0.).rgb;e=e*e;vec3 c=e/max(1.-e,.02);
      float s=max(dot(v,uSun),0.);c+=uDiscC*(pow(s,900.)*uDisc.x+pow(s,60.)*uDisc.y+pow(s,8.)*uDisc.z);${TOWN.night?'c+=vec3(2.4,2.7,3.2)*smoothstep(.99955,.9997,s)*(.75+.25*sin(v.x*900.)*sin(v.y*700.));vec3 sp=floor(v*170.);float st=fract(sin(dot(sp,vec3(12.98,78.23,37.71)))*43758.5);c+=vec3(.8,.9,1.2)*step(.9975,st)*smoothstep(.5,.1,length(fract(v*170.)-.5))*smoothstep(.02,.3,v.y);':''}float f=exp(-max(v.y,0.)*9.);c=mix(c,uFog+uHaze*(pow(s,10.)*.24+pow(s,40.)*.6),f*${TOWN.night?'1.':'.75'});gl_FragColor=vec4(min(c,vec3(30.)),1.);}`});
    const q=new THREE.Mesh(new THREE.SphereGeometry(1,32,20),m);q.frustumCulled=false;q.renderOrder=-5;this.scene.add(q)}
}
