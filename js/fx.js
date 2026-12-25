// Smoke, fire, sparks, flying concrete, rubble and camera shake. Particles are worked out entirely on the graphics chip.
import {THREE,V,r3,rr,rnd,clamp,TAU,Q,G,U,TEX,surface,SUN,TOWN,phone} from './core.js';import {depth} from './themes.js';
const MOVE=/*glsl*/`
attribute vec4 pA,pB,pC,pD;uniform float uTime; // place+start, speed+life, colour+size, growth lift drag seed
vec3 flyTo(float t){vec3 a=vec3(0.,pD.y,0.);float k=max(pD.z,.02);float e=exp(-k*t);return pA.xyz+a/k*t+(pB.xyz-a/k)*(1.-e)/k;}`;
const g3=new THREE.Vector3();
class Pool{
  constructor(scene,geo,mat,n,order){this.max=n;this.i=0;this.lo=n;this.hi=0;const g=new THREE.InstancedBufferGeometry();g.index=geo.index;for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);
    this.a=new Float32Array(n*16);for(let i=0;i<n;i++)this.a[i*16+3]=-999;const b=this.b=new THREE.InstancedInterleavedBuffer(this.a,16);b.setUsage(THREE.DynamicDrawUsage);['pA','pB','pC','pD'].forEach((k,i)=>g.setAttribute(k,new THREE.InterleavedBufferAttribute(b,4,i*4)));
    g.instanceCount=n;const m=this.mesh=new THREE.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=order;m.visible=false;m.matrixAutoUpdate=false;scene.add(m);this.until=0}
  add(p,v,size,c,life,grow,lift,drag){const i=this.i;this.i=(i+1)%this.max;const a=this.a,o=i*16,t=U.uTime.value;a[o]=p.x;a[o+1]=p.y;a[o+2]=p.z;a[o+3]=t;a[o+4]=v.x;a[o+5]=v.y;a[o+6]=v.z;a[o+7]=life;a[o+8]=c[0];a[o+9]=c[1];a[o+10]=c[2];a[o+11]=size;a[o+12]=grow;a[o+13]=lift;a[o+14]=drag;a[o+15]=rnd();if(i<this.lo)this.lo=i;if(i>=this.hi)this.hi=i+1;this.until=Math.max(this.until,t+life)}
  send(){if(this.hi>this.lo){this.b.addUpdateRange(this.lo*16,(this.hi-this.lo)*16);this.b.needsUpdate=true;this.lo=this.max;this.hi=0}this.mesh.visible=U.uTime.value<this.until}
}
function puffMat(fire,sunC,skyC){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{...U,uFire:{value:fire},sunC:{value:sunC},skyC:{value:skyC}},defines:{TRACE:0},
  vertexShader:MOVE+/*glsl*/`uniform vec3 uSun;varying vec2 vUv;varying float age,vShow,vY;flat varying float seed;varying vec3 vT;flat varying vec3 sunV;uniform float uFire;
  void main(){float t=uTime-pA.w;age=t/pB.w;seed=pD.w;vUv=uv;vT=pC.rgb;float q=clamp(age,0.,1.);float s=pC.w*(1.+pD.x*(1.-pow(1.-q,2.5)));float a=seed*6.28+age*(seed-.5)*1.6;vec3 w=flyTo(t);w.y=max(w.y,s*.35);
  vec4 c=viewMatrix*vec4(w,1.);c.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s;sunV=(viewMatrix*vec4(uSun,0.)).xyz;vY=(inverse(viewMatrix)*c).y;
  vShow=smoothstep(0.,uFire>.5?.03:.09,q)*pow(1.-q,1.3)*(uFire>.5?.95:.8)*smoothstep(3.,14.,-c.z)*smoothstep(1.,.5,s/max(-c.z,.1));gl_Position=projectionMatrix*c;if(age<0.||age>=1.||vShow<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
  fragmentShader:/*glsl*/`uniform sampler2D tNoise;uniform float uFire;uniform vec3 sunC,skyC;varying vec2 vUv;varying float age,vShow,vY;flat varying float seed;varying vec3 vT;flat varying vec3 sunV;
  void main(){vec2 p=vUv*2.-1.;float r=length(p);if(r>1.25)discard;float n=texture2D(tNoise,vUv*.55+seed*7.+age*.05).r,n2=texture2D(tNoise,vUv*1.3-seed*3.-age*.12).r;
  float body=1.-smoothstep(.25,1.,r+(n-.5)*.9+(n2-.5)*.45);float a=smoothstep(.02,.55,body)*vShow*smoothstep(-.1,1.6,vY);if(a<.004)discard;
  vec3 nn=normalize(vec3(p.x+(n-.5)*2.2,p.y+(n2-.5)*2.2,sqrt(max(.05,1.-r*r))));float l=clamp(dot(nn,sunV)*.6+.4,0.,1.);vec3 col=vT*(skyC*(.55+.45*n)+sunC*l*1.1);
  float heat=uFire*clamp(1.5*(1.-age*1.9)*(.35+body)+(n2-.5)*.9,0.,1.6);vec3 flame=vec3(9.,2.3,.35)*heat*heat+vec3(3.,2.6,1.6)*max(heat-.85,0.)*4.;
  gl_FragColor=vec4(mix(col,col*.3,uFire*(1.-age))+flame,a);}`})}
const TUMBLE=/*glsl*/`{float t=uTime-pA.w;float age=t/pB.w;vAge=age;vT=pC.rgb;float h=pD.w*40.;float a=h+age*(14.+fract(h)*20.)*(1.-age*.5);vec3 k=normalize(vec3(sin(h),cos(h*1.3),sin(h*2.1)));float c=cos(a),s=sin(a);
P=P*c+cross(k,P)*s+k*dot(k,P)*(1.-c);N=N*c+cross(k,N)*s+k*dot(k,N)*(1.-c);vec3 w=flyTo(t);w.y=max(w.y,.12);P=P*pC.w*smoothstep(1.,.85,age)*step(0.,age)*step(age,1.)+w;}`;

export class Fx{
  constructor(scene,sfx){
    this.scene=scene;this.sfx=sfx;this.shake=0;this.city=null;this.cam=null;this.burning=[];const k=Q.puffs,quad=new THREE.PlaneGeometry(2,2);
    const sun=new THREE.Color(...TOWN.puff[0]),sky=new THREE.Color(...TOWN.puff[1]);
    this.dust=new Pool(scene,quad,puffMat(0,sun,sky),Math.round(520*k),10);this.smoke=new Pool(scene,quad,puffMat(0,sun,sky),Math.round(280*k),11);this.fire=new Pool(scene,quad,puffMat(1,sun,sky),Math.round(220*k),12);
    const bits=(name,frag)=>surface({name,vert:MOVE.replace('uniform float uTime;','')+'varying vec3 vT;varying float vAge;varying vec2 vU;',body:'vU=uv;'+TUMBLE,frag:'varying vec3 vT;varying float vAge;varying vec2 vU;uniform sampler2D tMap;\nvoid surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){'+frag+'}',uniforms:{tMap:{value:TEX.cracked_c}},depth:false});
    this.shard=new Pool(scene,G.shard,bits('shard','col=texture2D(tMap,vU).rgb*vT;rough=.95;'),Math.round(900*k),0);
    this.spark=new Pool(scene,new THREE.BoxGeometry(.07,.07,.5),bits('spark','col=vT*.2;glow=vT*14.*(1.-vAge)*(1.-vAge);'),Math.round(480*k),0);
    const tri=new THREE.CylinderGeometry(.28,.28,.03,3);this.glass=new Pool(scene,tri,bits('glassbit','col=vec3(.5,.6,.62);metal=.9;rough=.08;'),Math.round(380*k),0);
    this.pools=[this.dust,this.smoke,this.fire,this.shard,this.spark,this.glass];
    this.flashes=[];
    // tumbling lumps of concrete
    const rock=surface({name:'rock',vert:'varying vec2 vU;varying vec3 vN2;',body:'vU=uv;',frag:'varying vec2 vU;uniform sampler2D tMap;void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){col=texture2D(tMap,vU).rgb*vec3(.62,.6,.57);rough=1.;}',uniforms:{tMap:{value:TEX.cracked_c}}});
    this.N=Q.rocks;this.rocks=[];this.ri=-1;this.rm=[0,1,2].map(i=>{const m=new THREE.InstancedMesh(G['rock'+i],rock,Math.ceil(this.N/3));m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);return m});
    for(let i=0;i<this.N;i++)this.rocks.push({p:V(0,-50,0),v:V(),q:new THREE.Quaternion(),ax:V(0,1,0),w:0,s:1,on:false});
    const heap=surface({name:'heap',vert:'varying vec3 vN2;',body:'',frag:/*glsl*/`uniform sampler2D tMap,tNor;void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){
      vec3 g=normalize(cross(dFdx(vW),dFdy(vW)));vec3 a=abs(g);vec2 u=a.y>.55?vW.xz:(a.x>a.z?vW.zy:vW.xy);suv=u*.16;col=texture2D(tMap,suv).rgb*vec3(.8,.77,.74);bump=(texture2D(tNor,suv).xyz*2.-1.)*vec3(1.6,1.6,1.);rough=1.;occ=smoothstep(-.6,1.6,vW.y)*.5+.5;}`,uniforms:{tMap:{value:TEX.rubble_c},tNor:{value:TEX.rubble_n}}});
    this.heaps=new THREE.InstancedMesh(G.heap,heap,240);this.heaps.count=0;this.heaps.castShadow=this.heaps.receiveShadow=true;this.heaps.frustumCulled=false;scene.add(this.heaps);this.hi=-1;
    this.mt=new THREE.Matrix4();this.sc=V();this.dq=new THREE.Quaternion();
  }
  emit(g,p,v,size,c,life,grow=1,lift=0,drag=1){if(this.thin&&(g===this.dust||g===this.smoke)&&rnd()<.55)return;if(g===this.dust){if(TOWN.sea){if(p.y<5&&depth(p.x,p.z)>0){c=[.85,.95,1];life*=.6}}else if(TOWN.snow&&p.y<4)c=[.92,.95,1];else if(TOWN.dirt&&p.y<4)c=TOWN.dirt}if(TOWN.pull&&lift<0)lift*=TOWN.pull;g.add(p,v,size,c,life,grow,lift,drag)}
  flash(p,power,reach=45,c=[1,.55,.22],life=.5){this.flashes.push({p:p.clone(),power,reach,c,life,t:life});if(this.flashes.length>6)this.flashes.shift()}
  quake(p,a){const d=this.cam?p.distanceTo(this.cam.position):50;this.shake=Math.min(1,this.shake+a*clamp(1.25-d/170,.08,1))}
  throw(p,v,s){const i=this.ri=(this.ri+1)%this.N,r=this.rocks[i];r.p.copy(p);r.v.copy(v);r.s=s;r.w=rr(2,8);r.ax.copy(r3(1)).normalize();r.q.setFromAxisAngle(r.ax,rnd()*TAU);r.on=true;const m=this.rm[i%3];m.count=Math.max(m.count,(i/3|0)+1)}
  crumble(p,push,n){
    for(let i=0;i<n;i++)this.throw(r3(1.6).add(p),r3(5).add(push).add(V(0,2,0)),rr(.35,1.25));
    for(let i=0;i<2+n;i++)this.emit(this.shard,r3(1.8).add(p),r3(8).add(push).add(V(0,3,0)),rr(.3,1.3),[.75,.72,.68],rr(2,4.5),0,-16,.1);
    if(rnd()<.5)this.emit(this.glass,r3(2).add(p),r3(9).add(push),rr(.6,1.6),[1,1,1],2.5,0,-15,.2);
    if(rnd()<.6*Q.puffs+.1)this.emit(this.dust,p,r3(3).addScaledVector(push,.5),rr(2.5,4),[.68,.61,.53],rr(2.5,5),1.8,.5,1.1);
  }
  splash(p,s){for(let i=0;i<(14+16*s)*Q.puffs;i++){const a=rnd()*TAU,w=rr(1,7)*s;g3.set(Math.cos(a)*w,rr(9,24)*s,Math.sin(a)*w);this.emit(this.dust,V(p.x+Math.cos(a)*s*2,.4,p.z+Math.sin(a)*s*2),g3,rr(.9,2.2)*s,[.85,.95,1],rr(.9,1.9),1.3,-17,.5)}this.sfx.play('splash',p,2+s*4,1.25-s*.2,.12)}
  boom(p,size){const k=Q.puffs;if(TOWN.sea&&p.y<9&&depth(p.x,p.z)>.4)this.splash(p,1+size);this.flash(p,26*size,38+22*size);this.quake(p,.42*size);this.sfx.play('boom',p,2+size*3,1.25-size*.25);
    for(let i=0;i<(9+7*size)*k;i++)this.emit(this.fire,r3(1.2*size).add(p),r3(11*size).add(V(0,3,0)),rr(2,3.8)*size,[.3,.27,.25],rr(.6,1.5),1.5,3,2.6);
    for(let i=0;i<(6+5*size)*k;i++)this.emit(this.smoke,r3(2*size).add(p),r3(6*size).add(V(0,5,0)),rr(2,3.6)*size,[.16,.15,.15],rr(2.5,5.5),2,1.6,1.3);
    for(let i=0;i<24*size*k;i++)this.emit(this.spark,p,r3(34).add(V(0,10,0)),rr(.6,1.6),[1,.55,.18],rr(.5,1.6),0,-20,.6);
    for(let i=0;i<12*size*k;i++)this.emit(this.shard,p,r3(22).add(V(0,8,0)),rr(.3,1.2),[.7,.67,.63],rr(2,4.5),0,-18,.1)}
  slam(p,sx,sz,a){this.quake(p,.34*a);this.sfx.play('big',p,3+a*3,1,.3);this.sfx.play('crumble',p,2);if(this.street&&p.y<6)this.street.blast(p,Math.max(sx,sz)*.5+4*a);
    for(let i=0;i<24*Q.puffs;i++){const t=rnd()*TAU,x=Math.cos(t),z=Math.sin(t),s=rr(12,30)*a;this.emit(this.dust,V(p.x+x*sx*.5,p.y+rnd()*4,p.z+z*sz*.5),V(x*s,rnd()*5,z*s),rr(6,11),[.66,.58,.50],rr(4.5,8.5),1.6,.5,.9)}}
  groan(p,n){this.sfx.play('groan',p,5,n>200?1:1.5);this.quake(p,.3);for(let i=0;i<8*Q.puffs;i++)this.emit(this.dust,r3(7).add(p),r3(4),rr(3,5),[.68,.61,.53],4,1.6,.2,1)}
  heap(p,sx,sz,high){const n=clamp(sx*sz/18|0,5,34);for(let i=0;i<n;i++){this.hi=(this.hi+1)%240;const u=rr(-.56,.56),w=rr(-.56,.56),mid=1-Math.min(1,Math.hypot(u,w)*1.7);this.mt.makeRotationY(rnd()*TAU).scale(this.sc.set(rr(2.6,5),(.7+mid*2.2)*clamp(high/60,.5,1.5)+rnd(),rr(2.6,5))).setPosition(p.x+u*sx,0,p.z+w*sz);this.heaps.setMatrixAt(this.hi,this.mt);this.heaps.count=Math.max(this.heaps.count,this.hi+1)}
    this.heaps.instanceMatrix.needsUpdate=true;for(let i=0;i<20;i++)this.throw(V(p.x+rr(-.6,.6)*sx,rr(3,9),p.z+rr(-.6,.6)*sz),r3(7),rr(.8,2.3));
    if(this.burning.length<(phone?4:7))this.burning.push([V(p.x+rr(-.3,.3)*sx,2,p.z+rr(-.3,.3)*sz),45,1.5])}
  tick(dt){
    this.shake=Math.max(0,this.shake-dt*2.2);let best=null,top=0;for(let i=this.flashes.length-1;i>=0;i--){const f=this.flashes[i];f.t-=dt;if(f.t<=0){this.flashes.splice(i,1);continue}const e=f.power*Math.pow(f.t/f.life,2);if(e>top){top=e;best=f}}
    if(best){U.uFlash.value.set(best.p.x,best.p.y,best.p.z,1/best.reach);U.uFlashC.value.setRGB(...best.c).multiplyScalar(top*.55)}else{U.uFlash.value.set(0,-500,0,1);U.uFlashC.value.setRGB(0,0,0)}
    for(let i=this.burning.length-1;i>=0;i--){const b=this.burning[i];b[1]-=dt;if(rnd()<dt*9)this.emit(this.fire,r3(1.3*b[2]).add(b[0]),V(0,5,0),rr(.9,1.7)*b[2],[.3,.27,.25],1.1,.6,5,.6);if(rnd()<dt*3.2*Q.puffs)this.emit(this.smoke,V(0,3,0).add(b[0]),r3(1).add(V(1.5,8,.8)),2.2*b[2],[.13,.12,.12],8.5,3.2,1.2,.35);if(b[1]<=0)this.burning.splice(i,1)}
    let moved=false;for(let i=0;i<this.N;i++){const r=this.rocks[i];if(!r.on)continue;moved=true;r.v.y-=22*(TOWN.pull||1)*dt;r.p.addScaledVector(r.v,dt);r.q.premultiply(this.dq.setFromAxisAngle(r.ax,r.w*dt));
      if(r.p.y<r.s*.45){r.p.y=r.s*.45;if(r.v.y<-9&&r.s>1.2)this.emit(this.dust,r.p,r3(2),1.8,[.68,.61,.53],2,1.4,.3,1);r.v.set(r.v.x*.55,-r.v.y*.28,r.v.z*.55);r.w*=.6;if(r.v.lengthSq()<1.44)r.on=false}
      this.rm[i%3].setMatrixAt(i/3|0,this.mt.compose(r.p,r.q,this.sc.setScalar(r.s)))}
    if(moved)for(const m of this.rm)m.instanceMatrix.needsUpdate=true;for(const p of this.pools)p.send();
  }
}
