// Road, pavements, lamps, parked cars, trees, rooftop clutter, the far skyline and the sky.
// A block's lamps, cars and trees are made the first time you come near it, and remembered after that.
import {Batch,shadowOnly} from './city.js';
import {THREE,S,BLOCK,STREET,PITCH,TAU,V,r3,rng,clamp,G,U,TEX,Q,surface,SUN} from './core.js';
const HEAD='void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){';
const PUT='{float c=cos(iA.w),s=sin(iA.w);P*=iB.x;P=vec3(c*P.x+s*P.z,P.y,-s*P.x+c*P.z)+iA.xyz;N=vec3(c*N.x+s*N.z,N.y,-s*N.x+c*N.z);}';
const LEAF={old:[[.05,.16,.03],[.10,.20,.025],[.32,.15,.02],[.42,.20,.02]],garden:[[.05,.18,.03],[.12,.24,.03],[.50,.16,.22],[.08,.20,.025]]};
const CELL=24,key=(a,b)=>(a+400)*1000+b+400;
export class Street{
  constructor(scene,city,fx){
    this.scene=scene;this.city=city;this.fx=fx;this.grid=new Map();this.sets={};this.sh={};this.onSmash=null;const L=BLOCK*S;city.street=this;
    const plane=(x,z)=>new THREE.PlaneGeometry(x,z).rotateX(-Math.PI/2);
    const road=new THREE.Mesh(plane(7000,7000),surface({name:'road',depth:false,uniforms:{tC:{value:TEX.road_c},tN:{value:TEX.road_n}},frag:'uniform sampler2D tC,tN;float dashy(float a,float l,float g){return step(mod(a,l+g),l);}\n'+HEAD+/*glsl*/`
      vec2 g=mod(vW.xz/4.+uGrid*.5,14.),d=(g-2.5)*4.;bool sx=abs(d.x)<10.,sz=abs(d.y)<10.;float mark=0.;vec3 ink=vec3(.72,.71,.66);
      for(int k=0;k<2;k++){vec2 q=k==0?d:d.yx;bool on=k==0?(sx&&!sz):(sz&&!sx);if(!on)continue;float a=q.y-10.;if(a>.5&&a<3.6)mark=step(mod(q.x+.4,1.3),.7)*step(abs(q.x),6.2);if(a>4.6&&a<5.1)mark=step(abs(q.x),6.2);
        if(a>5.6){if(abs(abs(q.x)-.16)<.06){mark=1.;ink=vec3(.75,.5,.08);}mark=max(mark,step(abs(abs(q.x)-3.3),.07)*dashy(q.y,3.,5.));}}
      float n=n2(vW.xz*.021),m=n2(vW.xz*.19);suv=vW.xz*.14;col=texture2D(tC,suv).rgb*mix(.42,.72,m);col=mix(col,ink,mark*smoothstep(.36,.55,m+.12)*.8);
      float wet=smoothstep(.52,.66,n);col*=mix(1.,.45,wet);rough=mix(.88,.07,wet*.96);bump=mix(texture2D(tN,suv).xyz*2.-1.,vec3(0.,0.,1.),wet*.94);mirror=smoothstep(.4,.9,wet);}`}));
    road.receiveShadow=true;scene.add(road);
    const flat=(name,c,n,tint,s)=>surface({name,uniforms:{tC:{value:TEX[c]},tN:{value:TEX[n]}},vert:'varying vec3 vN2;',body:'vN2=N;',frag:'varying vec3 vN2;uniform sampler2D tC,tN;'+HEAD+`vec3 a=abs(vN2);suv=(a.y>.5?vW.xz:(a.x>a.z?vW.zy:vW.xy))*${s};col=texture2D(tC,suv).rgb*vec3(${tint});bump=texture2D(tN,suv).xyz*2.-1.;rough=.8;float n=n2(vW.xz*.03+.4);float w=smoothstep(.56,.7,n);col*=mix(1.,.6,w);rough=mix(rough,.3,w);}`});
    const slabs=[],curbs=[],lawns=[],n=city.cols;
    for(let bz=-1;bz<=n;bz++)for(let bx=-1;bx<=n;bx++){const x=city.wx(STREET+bx*PITCH+4),z=city.wz(STREET+bz*PITCH+4);slabs.push(V(x,.12,z));curbs.push(V(x,.1,z))}
    for(const k of city.blocks)if(k.park||k.mark==='stadium')lawns.push(V(k.x,.18,k.z));
    const block=(w,h,mat,list)=>{const g=new THREE.BoxGeometry(w,h,w),im=new THREE.InstancedMesh(g,mat,list.length),x=new THREE.Matrix4();list.forEach((p,i)=>im.setMatrixAt(i,x.makeTranslation(p.x,p.y,p.z)));im.receiveShadow=true;im.frustumCulled=false;scene.add(im)};
    block(L+6.4,.36,flat('paving','paving_c','paving_n','.24,.34,.44',.22),slabs);block(L+7,.3,flat('curb','paving_c','paving_n','.55,.54,.52',.3),curbs);
    block(35,.34,surface({name:'lawn',depth:false,frag:HEAD+'float n=n2(vW.xz*.05),m=n2(vW.xz*.6);col=mix(vec3(.05,.085,.02),vec3(.11,.14,.035),n)*(.6+.8*m);float d=length(mod(vW.xz/4.+uGrid*.5,14.)*4.-38.);col=mix(col,vec3(.26,.21,.15)*(.7+.5*m),1.-smoothstep(5.6,6.1,d));rough=.95;}'}),lawns);
    const mat=surface({name:'prop',vert:'attribute vec4 iA,iB;attribute vec3 aId;varying vec3 vId,vT,lp,wn;',side:THREE.DoubleSide,
      body:'vId=aId;vT=iB.yzw;lp=P;float hh=max(P.y-1.,0.)*step(4.5,length(P.xz)+P.y);P.x+=sin(uTime*1.3+iA.x*.3+iA.z*.2+P.z*.4)*hh*hh*.0012;'+PUT+'wn=N;',
      frag:'varying vec3 vId,vT,lp,wn;'+HEAD+/*glsl*/`int id=int(vId.r*5.+.5);col=vec3(.17,.11,.07);float q=fract(sin(dot(floor(lp*3.),vec3(12.9,78.2,37.7)))*4375.5);
      if(id==1){float a=n3(vW*2.3),b=n3(vW*6.1+20.);col=vT*(.62+.55*a*b+.25*b);bump=vec3((a-.5)*.9+(b-.5)*.8,(n3(vW*2.3+9.)-.5)*1.4,1.);suv=vW.xz+vW.y*.7;occ=.6+.4*b;}else if(id==2)col=mix(vec3(.9),vT,step(.5,fract(atan(lp.x,lp.z)/6.2832*6.)));else if(id==3)col=vec3(.9,.28,.03);else if(id==4)col=vec3(.02,.022,.025);else if(id==5)col=vec3(.68,.71,.76);
      if(id==0)col*=.8+.4*step(.5,fract(lp.y*2.2));rough=.85;}`});
    const carM=surface({name:'car',vert:'attribute vec4 iA,iB;attribute vec3 aId;varying vec3 vId,vT;',body:'vId=aId;vT=iB.yzw;'+PUT,frag:'varying vec3 vId,vT;'+HEAD+'int id=int(vId.r*5.+.5);if(id==1){col=vT;rough=.24;metal=.45;}else{col=vec3(.02,.022,.025);rough=.12;metal=.5;}if(vId.b>.8)glow=vec3(1.6,1.45,1.2);else if(vId.b>.3){col=vec3(.4,.01,.01);glow=vec3(1.2,.05,.03);}}'});
    const lampM=surface({name:'lamp',vert:'attribute vec4 iA,iB;',body:PUT,frag:HEAD+'col=vec3(.012,.013,.015);metal=.7;rough=.45;}'});
    for(const k of['car','lamp',...Object.keys(G).filter(k=>k.startsWith('p_'))]){const m=k==='car'?carM:k==='lamp'?lampM:mat,a=this.sets[k]=new Batch(G[k],m,128,city.root);
      if(k!=='p_hydrant'&&k!=='p_aerial'){const b=this.sh[k]=new Batch(G[k],m,64,city.root);b.mesh.customDepthMaterial=m.userData.depth;b.mesh.userData.n=0;shadowOnly(b.mesh)}}
    this.skyline();this.sky();
  }
  fill(k){ // everything that stands on one block
    if(k.items)return k.items;const city=this.city,l=k.items=[],r=rng(k.i*7919+13),L=BLOCK*S,t=k.hood.type,green=t==='garden'?.2:t==='dock'?.9:t==='old'?.45:.55;
    const add=(kind,p,a,s,tint=[1,1,1])=>{const o={kind,p,a,s,tint,on:true};l.push(o);const c=key(Math.floor(p.x/CELL),Math.floor(p.z/CELL));let g=this.grid.get(c);if(!g)this.grid.set(c,g=[]);g.push(o);return o},tree=(p,s)=>add('p_oak',p,r()*TAU,s,r.pick(LEAF[t==='garden'?'garden':'old']));
    for(let s=0;s<4;s++){const a=s*Math.PI/2,at=(x,y,z)=>V(k.x+x*Math.cos(a)+z*Math.sin(a),y,k.z-x*Math.sin(a)+z*Math.cos(a));
      for(const t of[-13,13])add('lamp',at(t,.2,L/2+2.4),a,1);
      for(let i=0;i<5;i++)if(r()<.36)add('car',at(-14+i*7,0,L/2+4.7),a+Math.PI/2+r.range(-.04,.04)+(r()<.5?Math.PI:0),1,r.pick([[.75,.75,.74],[.05,.05,.06],[.40,.04,.04],[.10,.16,.28],[.42,.43,.45],[.85,.50,.06],[.13,.2,.16]]));
      for(const x of[-15.6,-10.2,-3.4,3.4,10.2]){if(r()<.58)continue;const n=t==='dock'?r.pick(['cone','cone','post','hydrant','planter']):r.pick(['bench','hydrant','post','planter','shelter','stall','planter','bench']),h=new THREE.Color().setHSL(r(),.6,.42),c={bench:[.42,.24,.12],hydrant:[.75,.08,.05],post:[.08,.20,.50],cone:[.9,.28,.03],planter:r.pick([[.85,.25,.35],[.95,.75,.2],[.25,.5,.2]]),shelter:h.toArray(),stall:h.toArray()}[n];add('p_'+n,at(x,.3,L/2+(['shelter','stall','bench'].includes(n)?1:2.5)),a,1,c)}
      for(const x of[-6.5,0,6.5])if(r()>green)tree(at(x,.3,L/2+1.6),r.range(.75,1.05))}
    if(k.park){for(let i=0;i<34;i++){const x=r.range(-15.5,15.5),z=r.range(-15.5,15.5);if(Math.hypot(x,z)<6)continue;tree(V(k.x+x,.35,k.z+z),r.range(.9,1.6))}for(let i=0;i<8;i++){const a=i*TAU/8;add('p_bench',V(k.x+Math.sin(a)*7,.35,k.z+Math.cos(a)*7),a,1,[.42,.24,.12])}}
    else if(t==='garden')for(let i=0;i<14;i++){const x=r.range(-15.5,15.5),z=r.range(-15.5,15.5);let ok=true;for(const [a,b] of[[-2.5,0],[2.5,0],[0,-2.5],[0,2.5],[0,0]])if(city.at(k.x+x+a,1,k.z+z+b))ok=false;if(ok)tree(V(k.x+x,.3,k.z+z),r.range(.55,.95))}
    for(const b of k.builds){if(b.broken||b.mark)continue;for(const q of b.boxes){if(r()<.25)continue;for(let n=0;n<clamp(q[2]*q[3]/14|0,1,3);n++){const x=b.x0+q[0]+r.int(q[2]),z=b.z0+q[1]+r.int(q[3]),c=z*city.nx+x;if(city.H[c]!==q[4]||b.hang?.has(c))continue;
      const o=add('p_'+r.pick(['tank','fan','fan','aerial','planter','fan']),V(city.wx(x),q[4]*S,city.wz(z)),r.int(4)*Math.PI/2,1,[.30,.16,.10]);o.top=q[4];(b.hang??=new Map()).set(c,o)}}}
    return l;
  }
  draw(vis,c){for(const k in this.sets)this.sets[k].n=0;const R2=Q.items*Q.items;for(const k of vis){if((k.x-c.x)**2+(k.z-c.z)**2>R2)continue;for(const o of this.fill(k))if(o.on)this.sets[o.kind].put(o.p.x,o.p.y,o.p.z,o.a,o.s,o.tint[0],o.tint[1],o.tint[2],0)}for(const k in this.sets)this.sets[k].send()}
  casters(c){for(const k in this.sh)this.sh[k].n=0;const R=Q.range+14;for(const k of this.near(c,R+26)){for(const o of this.fill(k))if(o.on&&Math.abs(o.p.x-c.x)<R&&Math.abs(o.p.z-c.z)<R)this.sh[o.kind]?.put(o.p.x,o.p.y,o.p.z,o.a,o.s,0,0,0,0)}for(const k in this.sh){const b=this.sh[k];b.send();b.mesh.userData.n=b.n}}
  near(p,r){const c=this.city,l=[],a=c.blockAt(p.x-r,p.z-r),b=c.blockAt(p.x+r,p.z+r);for(let z=a.bz;z<=b.bz;z++)for(let x=a.bx;x<=b.bx;x++)l.push(c.blocks[z*c.cols+x]);return l}
  gone(o){if(!o.on)return;o.on=false;this.city.dirty=true;if(this.onSmash)this.onSmash(o.kind);const fx=this.fx,p=o.p,c=o.tint;
    if(o.kind==='car'){fx.boom(V(p.x,1,p.z),.75);for(let n=0;n<3;n++)fx.throw(p,r3(9).add(V(0,12,0)),.5);if(fx.burning.length<5)fx.burning.push([p.clone(),14,.8])}
    else if(o.kind==='lamp')for(let i=0;i<4;i++)fx.emit(fx.spark,V(p.x,6,p.z),r3(8),1,[1,.8,.4],1,0,-15,.5);
    else for(let n=0;n<(o.kind==='p_oak'?7:4);n++)fx.emit(fx.shard,V(p.x,p.y+1+n*.7,p.z).add(r3(1)),r3(8).add(V(0,5,0)),.7,o.kind==='p_oak'?c.map(x=>x*2.4):[.6,.5,.45],3,0,-16,.4)}
  blast(p,r){this.army?.blast(p,r);for(const k of this.near(p,r+26))if(!k.items)this.fill(k);const m=r+1.5;for(let x=Math.floor((p.x-m)/CELL);x<=Math.floor((p.x+m)/CELL);x++)for(let z=Math.floor((p.z-m)/CELL);z<=Math.floor((p.z+m)/CELL);z++)for(const o of this.grid.get(key(x,z))||[]){if(!o.on)continue;const d=o.p.distanceToSquared(p),q=o.kind==='car'?r*r:o.kind==='lamp'?r*r*.8:m*m;if(d<q)this.gone(o)}}
  skyline(){
    const r=rng(21),X=this.city.nx*2,list=[];for(let i=0;i<900;i++){const d=60+Math.pow(r(),1.5)*760,e=X+d,t=r.range(-e,e),q=r.int(4),x=q===0?e:q===1?-e:t,z=q===2?e:q===3?-e:t,h=r.range(12,44)+Math.pow(r(),5)*110;list.push([x,h,z,r.range(18,40),r.range(18,40),r()])}
    const g=new THREE.BoxGeometry(1,1,1),m=surface({name:'far',depth:false,vert:'attribute float iS;varying float vS;varying vec3 wn;',body:'vS=iS;wn=N;',frag:'varying float vS;varying vec3 wn;float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}'+HEAD+/*glsl*/`
      vec2 p=vec2(abs(wn.x)>.5?vW.z:vW.x,vW.y)/vec2(2.4,3.8),f=fract(p);float w=step(.18,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.85)*step(abs(wn.y),.5);float far=length(vW-cameraPosition);w=mix(w,.38,smoothstep(150.,420.,far)*step(abs(wn.y),.5));
      col=mix(mix(mix(vec3(.26,.21,.17),vec3(.12,.14,.17),smoothstep(.2,.6,vS)),vec3(.20,.11,.08),step(.8,vS)),vec3(.04,.055,.08),w*.85)*(.8+.4*n2(vW.xy*.01+vW.zz*.01));occ=mix(.5,.85,clamp(vW.y/90.,0.,1.));rough=mix(.9,.2,w);metal=w*.5;glow=vec3(1.,.7,.4)*w*step(.95,h2(floor(p)+vS*90.))*.9;}`}),im=new THREE.InstancedMesh(g,m,list.length),x=new THREE.Matrix4(),s=new Float32Array(list.length);
    list.forEach((q,i)=>{im.setMatrixAt(i,x.makeScale(q[3],q[1],q[4]).setPosition(q[0],q[1]/2,q[2]));s[i]=q[5]});g.setAttribute('iS',new THREE.InstancedBufferAttribute(s,1));im.frustumCulled=false;this.scene.add(im);
  }
  sky(){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...U,tMap:{value:TEX.sky},uShift:{value:TEX.skyShift}},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:/*glsl*/`uniform sampler2D tMap;uniform float uShift;uniform vec3 uSun,uFog,uHaze;varying vec3 d;void main(){vec3 v=normalize(d);float u=atan(v.z,v.x)*.15915494+.5-uShift;vec3 e=textureLod(tMap,vec2(fract(u),asin(clamp(v.y,-1.,1.))*.31830989+.5),0.).rgb;e=e*e;vec3 c=e/max(1.-e,.02);
      float s=max(dot(v,uSun),0.);c+=vec3(1.,.72,.42)*(pow(s,900.)*22.+pow(s,60.)*.9+pow(s,8.)*.22);float f=exp(-max(v.y,0.)*9.);c=mix(c,uFog+uHaze*(pow(s,10.)*.24+pow(s,40.)*.6),f*.75);gl_FragColor=vec4(min(c,vec3(30.)),1.);}`});
    const q=new THREE.Mesh(new THREE.SphereGeometry(1,32,20),m);q.frustumCulled=false;q.renderOrder=-5;this.scene.add(q)}
}
