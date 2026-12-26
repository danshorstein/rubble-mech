// The seven mechs (three are sold in the shop), the vehicle folded up inside each one, and the pilot on foot. Faces -Z. Shapes and movement numbers come from the Mac game.
// Everything is built in Brick's units and the whole machine is scaled by k, so lengths out in the world are multiplied by k.
import {THREE,V,r3,rnd,clamp,lerp,smooth,toward,lerpAng,angdiff,rotToward,TAU,G,INFO,TEX,TOWN,surface} from './core.js';import {depth,coast} from './themes.js';import {POSE} from './garage.js';
const UP=V(0,1,0),X=V(1,0,0),Z=V(0,0,1),TIME=.8;
export const mechMat=(share)=>{const uniforms=share||{tC:{value:TEX.metal_c},tN:{value:TEX.metal_n},tR:{value:TEX.rust_c},uSolid:{value:1},uP1:{value:new THREE.Vector3(.50,.045,.03)},uP2:{value:new THREE.Vector3(.80,.50,.10)},uP3:{value:new THREE.Vector4(1,.55,.18,0)}},m=surface({name:'mech',vert:'attribute vec3 aId;varying vec3 vId;varying vec2 vU;',body:'vId=aId;vU=uv;',uniforms,frag:/*glsl*/`
varying vec3 vId;varying vec2 vU;uniform sampler2D tC,tN,tR;uniform float uSolid;uniform vec3 uP1,uP2;uniform vec4 uP3;
void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){
  if(uSolid<.99&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>uSolid)discard;
  int id=int(vId.r*5.+.5);suv=vU;float n=n2(vU*.9),m=n2(vU*3.7+.3),n4=n2(vU*11.+.7);vec3 mt=texture2D(tC,vU).rgb;float lum=dot(mt,vec3(.33));bump=(texture2D(tN,vU).xyz*2.-1.)*vec3(.4,.4,1.);
  float scr=smoothstep(.70,.82,n2(vec2(vU.x*.5+vU.y*.12,vU.y*6.)))*.7;float wear=clamp(smoothstep(.42,.30,n4*.7+m*.3)*vId.g*.6+vId.g*.10+scr*.35+smoothstep(.90,.95,n)*.4,0.,1.);float dirt=smoothstep(.38,.72,n*.6+m*.4);
  if(id<=1){vec3 pc=id==0?uP1:uP2;if(uP3.w>.5&&uP3.w<1.5&&id==0)pc=.5*(.5+.5*cos(6.2832*(vW.y*.05+uTime*.12+vec3(0.,.33,.67))));pc=pc*mix(.72,1.12,lum*1.3)*mix(1.,.72,dirt*.6);col=mix(pc,mix(vec3(.17,.165,.16),texture2D(tR,vU).rgb*.6,step(.55,n)*.6),wear);metal=mix(uP3.w>1.5&&uP3.w<2.5?.95:.15,.95,wear);rough=mix((uP3.w>1.5?.2:.36)+dirt*.3,.34,wear);if(uP3.w>2.5&&uP3.w<3.5&&id==0){float v=n2(vU*1.3+uTime*.01);glow=vec3(5.,1.1,.12)*smoothstep(.1,.0,abs(v-.5));}}
  else if(id==2){col=vec3(.07,.074,.08)*(.6+lum)+wear*.05;metal=.8;rough=.45+dirt*.25;}
  else if(id==3){col=vec3(.62,.61,.6)*mix(1.,.45,dirt);metal=1.;rough=.22+m*.2;}
  else if(id==4){col=vec3(.025);rough=.8;}
  else{col=vec3(.02);glow=uP3.rgb*9.;rough=.2;}
  if(uP3.w>3.5){metal=0.;rough=.82;}
  if(vId.b>.5){col=vec3(.012,.016,.022);metal=.55;rough=.06;bump=vec3(0.,0.,1.);mirror=1.;}
}`});m.userData.uni=uniforms;return m};
const hang=(o,down,side)=>{const y=down.clone().negate(),z=side.clone().cross(y).normalize();M.makeBasis(y.clone().cross(z),y,z);o.quaternion.setFromRotationMatrix(M)};
const M=new THREE.Matrix4(),E=new THREE.Euler(0,0,0,'YXZ'),q1=new THREE.Quaternion(),q2=new THREE.Quaternion();
const setE=(o,x,y,z)=>o.quaternion.setFromEuler(E.set(x,y,z,'YXZ'));
const dirt=[.65,.59,.52];
export const CREW={brick:{name:'Brick',about:'The all-rounder. Folds into a motorcycle.',guns:[0,1,2,3,4,5,6,7,8,9],road:[22,23,24,25]},
  zip:{name:'Zip',about:'Small and super fast. Folds into a sports car.',guns:[10,11,12,13,5,6],road:[26,27],twin:true},
  titan:{name:'Titan',about:'Twenty-two meters of trouble. Folds into a tank.',guns:[14,15,16,17,1,4],road:[28,29],plow:true,round:true},
  hawk:{name:'Hawk',about:'Hold jump to fly. Folds into a fighter jet.',guns:[18,19,20,21,2,9],road:[30,31],wings:true,twin:true},
  rex:{name:'Rex',about:'A robot dinosaur with a very big bite. Folds into a monster truck.',guns:[61,62,63,64,4,17],road:[65,66],price:2500},
  blade:{name:'Blade',about:'A ninja, quick and quiet. Folds into a helicopter.',guns:[67,68,69,70,5,12],road:[71,72],twin:true,price:4500},
  goliath:{name:'Goliath',about:'Thirty meters tall, with a drill for a hand. Folds into a drill tank.',guns:[73,74,75,76,3,9],road:[77,78],plow:true,round:true,tall:true,price:9000},
  pilot:{name:'You',about:'',guns:[],road:[],human:true}};
export class Mech{
  constructor(scene,city,fx,sfx,kind='brick'){
    this.city=city;this.fx=fx;this.sfx=sfx;this.kind=kind;this.crew=CREW[kind];this.human=!!this.crew.human;const b=INFO[kind];this.info=b;Object.assign(this,{k:b.k,walk:b.walk,run:b.run,leap:b.leap,T:b.thigh,S:b.shin,H:b.hip,hw:b.hw,fw:b.fw});
    this.pos=V();this.vel=V();this.root=new THREE.Group();this.root.scale.setScalar(b.k);scene.add(this.root);this.mat=mechMat();const N=this.n={},list=[],links=b.ride?.links;
    b.nodes.forEach((d,i)=>{const o=new THREE.Group();o.position.fromArray(d.x);o.quaternion.fromArray(d.x,3);if(d.mesh){const m=new THREE.Mesh(G[d.mesh],this.mat);m.castShadow=m.receiveShadow=true;o.add(m)}
      if(i===links){const m=this.links=new THREE.InstancedMesh(G[kind+'_link'],mechMat(this.mat.userData.uni),88);m.frustumCulled=false;m.receiveShadow=true;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.add(m)}(d.up<0?this.root:list[d.up]).add(o);list.push(o);N[d.name]=o});
    const at=a=>V(...a),pair=t=>[list[t[0]],at(t[1])];this.list=list;this.pods=b.pods.map(at);this.tubes=b.tubes.map(at);if(!this.pods.length)this.pods=this.tubes;this.jets=b.jets.map(at);this.tips=b.tips.map(pair);this.legs=[0,1].map(i=>({side:b.side[i],thigh:N['thigh'+i],shin:N['shin'+i],foot:N['foot'+i],down:true}));this.zBarrel=N.barrel.position.z;
    this.body=[N.hips,...this.legs.flatMap(l=>[l.thigh,l.shin,l.foot])];this.saved=new Map();const r=this.r=b.ride;
    if(r){this.parts=r.parts.map(p=>[list[p[0]],at(p[1]),at(p[2])]);this.wheels=r.wheels.map(w=>[list[w[0]],w[1],w[2]]);this.gimbals=r.gimbals.map(i=>list[i]);this.rtips=r.tips.map(pair);this.pipes=r.pipes.map(at);this.turret=list[r.turret];this.gear=list[r.gear];this.ride=N.ride;this.ride.visible=false;this.roll=0;if(this.links)this.treads()}
    if(this.human)N.barrel.visible=false;
    Object.assign(this,{active:true,still:0,others:[],look:V(0,0,-1),dash:0,punch:0,rest:0,flew:0,veh:false,fold:0,phase:0,face:0,aim:0,pitch:0,grounded:true,recoil:0,squash:0,gait:0,hipYaw:0,fly:false,sp:0,boost:0,lean:0,nose:0,puff:0,bump:0,free:0,twist:0,tip:0,hum:'',jam:0,tilt:new THREE.Quaternion()});
    this.guns=this.crew.guns.slice();this.slot=this.guns[0]??-1;this.other=[this.crew.road.slice(),this.crew.road[0]];
  }
  paint(p){const u=this.mat.userData.uni,b=this.info,own=!p||p.own;u.uP1.value.fromArray(own?b.a:p.a);u.uP2.value.fromArray(own?b.b:p.b);u.uP3.value.set(...(own?b.glow:p.glow),this.human?4:p?.fx||0);this.glow=own?b.glow:p.glow}
  get steady(){return this.human||this.fold===(this.veh?1:0)}
  get airborne(){return this.fly||(this.veh&&this.r.kind==='jet')}
  solidLook(v){this.mat.userData.uni.uSolid.value=v}
  morph(){
    if(this.human||!this.steady)return false;const s=[this.guns,this.slot];[this.guns,this.slot]=this.other;this.other=s;this.veh=!this.veh;this.squash=this.recoil=this.dash=this.punch=this.still=0;this.fly=false;const k=this.k;
    for(const n of this.body)this.saved.set(n,[n.position.clone(),n.quaternion.clone()]);
    if(this.veh){this.face=this.aim;this.sp=Math.hypot(this.vel.x,this.vel.z);this.boost=this.lean=this.nose=0}
    else{this.aim=this.face;this.grounded=false;if(this.blocked(this.pos))for(const h of[3,8,13]){const at=this.pos.clone().add(V(0,h*k,0));for(const c of this.city.damage(at,5.2*k,4))this.fx.crumble(c,c.clone().sub(at).normalize().multiplyScalar(12),1)}}
    this.ride.visible=true;const p=this.pos.clone().add(V(0,7*k,0)),fx=this.fx,g=this.glow;this.sfx.play('morph',p,7,1/Math.sqrt(clamp(k,.6,1.5)));fx.flash(p,14,40,g,.5);
    for(let i=0;i<34;i++)fx.emit(fx.spark,r3(4*k).add(p),r3(20).add(V(0,8,0)),1.1,g.map(x=>x*1.6),.8,0,-18,.6);for(let i=0;i<10;i++){const a=TAU*i/10;fx.emit(fx.dust,this.pos.clone().add(V(0,.6,0)),V(Math.cos(a)*15,2,Math.sin(a)*15),2.6*k,dirt,2,1.8,.4,1.6)}
    return true;
  }
  lift(){if(this.human||this.veh||!this.steady)return;if(this.fly){if(this.flew>.7)this.fly=false;return}this.fly=true;this.flew=0;if(this.grounded)this.vel.y=this.leap;this.grounded=false;const p=this.pos,fx=this.fx,k=this.k;this.sfx.play('rocket',p,7,.8);fx.flash(p.clone().add(V(0,3*k,0)),14,34,[.4,.6,1],.3);for(let i=0;i<16;i++){const a=TAU*i/16;fx.emit(fx.smoke,p.clone().add(V(0,2*k,0)),V(Math.cos(a)*16,-5,Math.sin(a)*16),1.6*k,[.7,.7,.72],1.6,2,.4,1.6)}}
  muzzle(){this.root.updateMatrixWorld(true);const l=this.veh?this.rtips:this.tips,t=l[this.tip%l.length];return t[0].localToWorld(t[1].clone())}
  blocked(p){const k=this.k,r=(this.human?3.6:3.2)*k,n=this.crew.round?8:4;for(const h of[2.5,6.5,11])for(let i=0;i<n;i++){const a=TAU*i/n;if(this.city.at(p.x+Math.cos(a)*r,p.y+h*k,p.z+Math.sin(a)*r))return true}return false}
  stuck(p){const k=this.k,w=this.r.wide*k;for(const h of this.r.kind==='jet'?[1,4.5]:[1.6,5])for(let i=0;i<8;i++){const a=TAU*i/8;if(this.city.at(p.x+Math.cos(a)*w,p.y+h*k,p.z+Math.sin(a)*w))return true}return false}
  ground(p){const f=this.city.floorAt(p.x,p.z,p.y);if(f>0||!TOWN.sea)return f;return-depth(p.x,p.z)*(this.human?.2:this.veh?.3:1)*this.k} // the sea is deeper the further out you go
  edge(p,dt){const k9=this.city.deck;if(k9&&this.active){const b=k9.box;this.stop='';p.x=clamp(p.x,b[0],b[1]);p.z=clamp(p.z,b[2],b[3]);return}const x=this.city.nx*2,z=this.city.nz*2;this.stop=Math.abs(p.x)>x||Math.abs(p.z)>z?'edge':'';p.x=clamp(p.x,-x,x);p.z=clamp(p.z,-z,z);
    if(TOWN.sea&&this.veh&&this.r.kind!=='jet'){const m=coast(p.z)+36;if(p.x>m){this.stop='deep';p.x=Math.max(m,Math.min(p.x,this.pos.x-dt*24))}}} // wheels turn back where the water gets deep
  push(p,dt,wish){if(this.human||!this.active)return;const go=wish.lengthSq()>.1&&Math.hypot(p.x-this.pos.x,p.z-this.pos.z)<dt*4;this.jam=clamp(this.jam+(go?dt:-dt*.4),0,.9)} // held up by a wall for half a second: shove through it
  around(p,dt,r){for(const m of this.others){if(m===this||Math.abs(m.pos.y-p.y)>12*m.k)continue;let x=p.x-m.pos.x,z=p.z-m.pos.z;const need=r*this.k+3.2*m.k,l=Math.hypot(x,z);if(l>=need)continue;const u=l>.01?x/l:1,w=l>.01?z/l:0,to=Math.min(need,l+dt*30),q=V(m.pos.x+u*to-w*dt*9,p.y,m.pos.z+w*to+u*dt*9);if(!this.blocked(q))p=q}return p}
  between(p,dt){ // a person fits between a mech's legs, and slides round its feet
    for(const m of this.others){const push=(cx,cy,cz,need,tall)=>{const x=p.x-cx,z=p.z-cz,l=Math.hypot(x,z)||.01;if(Math.abs(cy-p.y)>tall||l>=need)return;const q=V(cx+x/l*need-z/l*dt*5,p.y,cz+z/l*need+x/l*dt*5);if(!this.blocked(q))p=q};
      if(m.veh)for(const z of[-4,0,4])push(m.pos.x+Math.sin(m.face)*z*m.k,m.pos.y,m.pos.z+Math.cos(m.face)*z*m.k,2.8*m.k,6*m.k);else for(const l of m.legs)push(m.pos.x+l.foot.position.x*m.k,m.pos.y+l.foot.position.y*m.k,m.pos.z+l.foot.position.z*m.k,1.6*m.k+.3,2.5*m.k)}return p}
  ring(n,p,s,size,life){const fx=this.fx;for(let i=0;i<n;i++){const a=i*TAU/n;fx.emit(fx.dust,V(p.x+Math.cos(a)*2*this.k,p.y+.6,p.z+Math.sin(a)*2*this.k),V(Math.cos(a)*s,s*.13,Math.sin(a)*s),size,dirt,life,1.8,.4,1.6)}}
  tick(dt,wish,sprint,jump,target){
    const {city,fx,sfx,vel,n,k,human}=this;this.hum='';this.rest=toward(this.rest,this.active||!this.grounded?0:1,dt*1.6);
    if(!this.active){ // parked: keep still, but fall if the ground goes away
      if(this.still>2){this.look2=(this.look2||0)-dt;if(this.look2>0)return;this.look2=.3;if(Math.abs(this.ground(this.pos)-this.pos.y)<.1)return;this.still=0}
      this.still=this.grounded&&this.steady?this.still+dt:0;wish=V();sprint=jump=false;target=this.pos.clone().add(V(-Math.sin(this.aim)*60*k,11*k,-Math.cos(this.aim)*60*k))}else this.still=0;
    if(this.veh){this.drive(dt,wish,sprint,jump,target);this.step(dt);this.root.position.copy(this.pos);return}
    const big=clamp(k,.5,1.6),top=sprint?this.run:this.walk;let flat=V(vel.x,0,vel.z);const goal=wish.clone().multiplyScalar(top).sub(flat),max=dt*(this.grounded?34:this.fly?30:12)*Math.max(1,this.run/27);if(goal.length()>max)goal.setLength(max);flat.add(goal);
    if(this.dash>0){this.dash-=dt;flat=V(-Math.sin(this.aim),0,-Math.cos(this.aim)).multiplyScalar(this.dash>0?95:26);vel.y=Math.max(vel.y,0)}vel.x=flat.x;vel.z=flat.z;
    if(jump&&this.grounded){vel.y=this.leap;this.grounded=false;if(human)sfx.play('step',this.pos,-14,2);else{sfx.play('rocket',this.pos,0,.6);for(let i=0;i<10;i++)fx.emit(fx.dust,r3(2*k).add(this.pos),r3(9).multiply(V(1,.2,1)),3*big,dirt,3,1.8,.4,1.4)}if(this.crew.wings){this.fly=true;this.flew=0}}
    if(this.fly&&!this.grounded&&this.active){this.flew+=dt;vel.y=toward(vel.y,jump&&this.pos.y<(this.city.deck?this.city.deck.top+62:175)?24:-9,dt*(jump?48:26));const down=V(0,-1,0).applyQuaternion(n.torso.getWorldQuaternion(q1)).multiplyScalar(jump?26:12).addScaledVector(vel,.6);for(const j of this.jets)fx.emit(fx.fire,n.torso.localToWorld(j.clone()),down,(jump?.9:.55)*Math.sqrt(k),[.25,.4,.9],.22,.5,0,1)}
    else vel.y-=34*(TOWN.pull||1)*dt;
    let p=this.pos.clone();const was=this.grounded;
    this.free-=dt;if(this.free<=0&&!human&&!city.deck&&this.dash<=0&&this.blocked(p)){this.free=.12;const h=p.clone().add(V(0,8*k,0));for(const c of[...city.damage(h,6.5*k,3.4),...city.damage(p.clone().add(V(0,14*k,0)),5.5*k,3.4)])fx.crumble(c,c.clone().sub(h).normalize().multiplyScalar(12),1);sfx.play('crumble',h,3)} // dropped into a building: burst out
    for(const ax of['x','z']){const q=p.clone();q[ax]+=vel[ax]*dt;if(this.dash<=0&&this.blocked(q)&&!this.blocked(p)){if(!human&&!city.deck&&(this.jam>.5||this.huge||(sprint&&flat.length()>this.run*.55)||(this.crew.plow&&flat.length()>4))){const h=q.clone().addScaledVector(flat.clone().normalize(),3.5*k).add(V(0,6*k,0));for(const c of city.damage(h,6*k,3))fx.crumble(c,flat.clone().multiplyScalar(.5),1);vel.multiplyScalar(this.huge?.93:.72);fx.quake(h,this.huge?.12:.4);sfx.play('crumble',h,6);sfx.play('boom',h,0,.8,.2)}else vel[ax]=0;continue}p=q}
    if(human)p=this.between(p,dt);else if(this.active&&this.dash<=0)p=this.around(p,dt,3.2);
    this.push(p,dt,wish);this.edge(p,dt);const g=this.ground(p);p.y+=vel.y*dt;
    if(p.y<=g){p.y=g;if(!was&&human)sfx.play('step',p,-12,1.8);else if(!was){const f=clamp(-vel.y/30,.3,1.4);this.squash=f;fx.quake(p,.7*f*big*(this.active?1:.5));sfx.play('step',p,8,.6/Math.sqrt(big));sfx.play('crumble',p,2);this.ring(20,p,17*f*big,2.6*big,3.2);fx.street.blast(p,4*k);if(g>0)for(const c of city.damage(p.clone().add(V(0,-2,0)),3*k,.7*f*k))fx.crumble(c,V(),1)}vel.y=0;this.grounded=true;this.fly=false}
    else if(p.y-g>.6)this.grounded=false;
    this.pos.copy(p);this.root.position.copy(p);this.squash=toward(this.squash,0,dt*2.6);this.recoil=toward(this.recoil,0,dt*2.8);this.punch=toward(this.punch,0,dt*2.4);
    const sp=flat.length()/k;this.gait=lerp(this.gait,clamp(sp/9,0,1),Math.min(1,dt*7));if(sp>1)this.face=lerpAng(this.face,Math.atan2(-vel.x,-vel.z),Math.min(1,dt*(human?11:5)));
    const to=target.clone().sub(p).add(V(0,-11*k,0));this.aim=rotToward(this.aim,human?this.face:Math.atan2(-to.x,-to.z),dt*(human?12:5.5/Math.sqrt(clamp(k,.6,1.6))));this.pitch=human?0:lerp(this.pitch,Math.atan2(to.y,Math.hypot(to.x,to.z)),Math.min(1,dt*9));
    let ly=this.face;if(Math.abs(angdiff(this.aim,this.face))>1.75)ly+=Math.PI;this.hipYaw=lerpAng(this.hipYaw,sp>1?ly:this.aim,Math.min(1,dt*5));let stride=lerp(5.6,9.5,clamp((sp-9)/16,0,1));if(sp>30)stride=lerp(9.5,15,clamp((sp-30)/40,0,1));const fl=this.fly&&!this.grounded;
    if(!fl)this.phase+=sp*dt/stride*Math.PI;else this.gait=0;const ph=this.phase,ga=this.gait,bob=Math.abs(Math.sin(ph))*.55*ga,crouch=(human?.12:.55)+this.squash*1.9+this.rest-(this.grounded?0:.3),side=V(1,0,0).applyAxisAngle(UP,this.hipYaw);
    for(const b of this.body)b.scale.setScalar(1);setE(n.hips,0,this.hipYaw,0);n.hips.position.set(0,this.H-crouch+bob,0).addScaledVector(side,Math.sin(ph)*-.35*ga);
    const soar=fl?clamp(sp/45,0,1):0,bank=soar?clamp(side.dot(flat)*.012,-.4,.4):0,tx=-.05*ga-(sp>18&&!fl?.1:0)-soar*.55-(this.dash>0?.5:0)+this.recoil*.1-this.rest*.1;
    setE(n.torso,tx,angdiff(this.hipYaw,this.aim)+(this.crew.plow?this.punch*.5:0),Math.sin(ph)*.035*ga-bank);setE(n.head,clamp(this.pitch*.6+soar*.4,-.4,.5)-this.rest*.25,0,0);
    const sw0=Math.sin(ph);setE(n.arm_r,human?-sw0*.7*ga-.05:this.pitch-tx,0,0);n.barrel.position.z=this.zBarrel+this.recoil*1.5;let al=human?sw0*.7*ga-.05:this.crew.twin?this.pitch-tx:-.15+sw0*.28*ga;if(this.punch>0)al=lerp(al,Math.PI*.5+this.pitch-tx,Math.sin(Math.min(this.punch*1.5,1)*Math.PI*.5));setE(n.arm_l,al,0,0);
    const fwd=sp>.5?flat.clone().normalize():V(0,0,-1).applyAxisAngle(UP,this.hipYaw),yq=q1.setFromAxisAngle(UP,this.hipYaw).clone(),T=this.T,S=this.S;
    for(let i=0;i<2;i++){const l=this.legs[i],a=ph+i*Math.PI,hip=n.hips.position.clone().add(V(l.side*this.hw,-.15,0).applyQuaternion(yq)),sw=Math.max(0,Math.sin(a));let ank=V(l.side*this.fw,0,0).applyQuaternion(yq).addScaledVector(fwd,-Math.cos(a)*stride*.5*ga);ank.y=1.12+sw*2.1*ga;
      if(!this.grounded){ank=V(l.side*this.fw*(fl?.9:1.02),0,fl?1.6+soar*4.4:.8+l.side*.8).applyQuaternion(yq);ank.y=fl?.4+soar*2.6:clamp(.8-vel.y*.02,.2,2.4)}
      const down=sw<.03;if(this.grounded&&down&&!l.down&&ga>.2){const w=p.clone().addScaledVector(ank,k);w.y=p.y;if(human)sfx.play(TOWN.sea&&w.y<-.05?'splash':'step',w,-20,2.2);else{if(TOWN.sea&&w.y<-.4)fx.splash(w,.7*k);fx.quake(w,(.10+.12*clamp(sp/25,0,1))*Math.min(big*big,1.5));sfx.play('step',w,3+Math.min(sp,30)*.15+(big-1)*6,.85/Math.sqrt(big));fx.street.blast(w,2.8*k);for(let j=0;j<4;j++)fx.emit(fx.dust,r3(1).multiply(V(1,.1,1)).add(w),r3(5).multiply(V(1,.2,1)),1.5*big,[.62,.57,.5],1.8,1.4,.3,1.8)}}l.down=down;
      const d=ank.sub(hip),len=clamp(d.length(),2,T+S-.02);d.setLength(len);const ca=clamp((T*T+len*len-S*S)/(2*T*len),-1,1),th=d.clone().normalize().applyAxisAngle(side,Math.acos(ca)),knee=hip.clone().addScaledVector(th,T),end=hip.clone().add(d),sh=end.clone().sub(knee).normalize();
      hang(l.thigh,th,side);l.thigh.position.copy(hip);hang(l.shin,sh,side);l.shin.position.copy(knee);l.foot.quaternion.copy(yq).multiply(q2.setFromAxisAngle(X,-sw*.35*Math.cos(a)*ga));l.foot.position.copy(end)}
    if(human)return;POSE[this.kind]?.(this,dt,fl);this.step(dt);if(!this.active)return;if(fl){this.hum='jet';sfx.loop('jet',jump?-17:-23,.7+Math.min(sp,40)*.008)}else{this.hum='engine';sfx.loop('engine',-27+ga*14,(.8+Math.min(sp,40)*.022)/Math.sqrt(big))}
  }
  step(dt){ // both machines, posed part way between
    const want=this.veh?1:0;if(this.fold===want)return;this.fold=toward(this.fold,want,dt/TIME);const f=this.fold,k=this.k,e=smooth(0,1,clamp(f*1.5,0,1)),mid=q2.setFromAxisAngle(UP,2.2);
    for(const n of this.body){const a=this.veh?this.saved.get(n):[n.position.clone(),n.quaternion.clone()];n.visible=e<.98;n.position.copy(a[0]).lerp(V(0,3.5,0),e);n.quaternion.copy(a[1]).slerp(mid,e);n.scale.setScalar(lerp(1,.06,e))}
    this.parts.forEach(([n,rest,from],i)=>{const late=.3*i/Math.max(this.parts.length-1,1)+.15,u=smooth(0,1,clamp((f-late)/.55,0,1)),s=i%2?-1:1;n.visible=u>.01;n.position.copy(from).lerp(rest,u).addScaledVector(V(s*3,3.5,0),Math.sin(Math.PI*u));setE(n,s*2.4*(1-u),1.6*(1-u),s*(1-u));n.scale.setScalar(lerp(.12,1,u))});
    const fx=this.fx,p=this.pos;if(rnd()<.6)fx.emit(fx.spark,r3(4*k).add(p).add(V(0,6*k,0)),r3(14),1,this.glow.map(x=>x*1.5),.5,0,-14,.8);
    if(f===want){this.sfx.play('clank',p,7,1.1);fx.quake(p,.3);for(let i=0;i<16;i++)fx.emit(fx.spark,r3(4*k).add(p).add(V(0,3,0)),r3(16),1,[1,.75,.4],.5,0,-18,.6);this.ride.visible=this.veh;for(const n of this.body){n.visible=!this.veh;if(!this.veh)n.scale.setScalar(1)}}
  }
  r2(){return[this.r.rotor,this.r.fan,this.r.bit].map(i=>this.list[i])}
  live(dt){if(!this.human&&this.fold===0)POSE[this.kind]?.(this,dt,false)} // small movements while the title screen or the shop is open
  treads(){ // the links march round an oval: along the bottom, up the front, back over the top
    const F=9.6,r=1.72,loop=F*2+TAU*r;for(let s=0;s<2;s++)for(let i=0;i<44;i++){const d=((i/44*loop+this.roll)%loop+loop)%loop;let y,z,a=0;
      if(d<F){y=.18;z=-F/2+d}else if(d<F+Math.PI*r){a=(d-F)/r;z=F/2+Math.sin(a)*r;y=.18+r-Math.cos(a)*r}else if(d<F*2+Math.PI*r){a=Math.PI;z=F/2-(d-F-Math.PI*r);y=.18+r*2}else{a=Math.PI+(d-F*2-Math.PI*r)/r;z=-F/2+Math.sin(a)*r;y=.18+r-Math.cos(a)*r}
      this.links.setMatrixAt(s*44+i,M.makeRotationX(-a).setPosition((s*2-1)*3.9,y,z))}this.links.instanceMatrix.needsUpdate=true}
  drive(dt,wish,sprint,jump,target){
    const {city,fx,sfx,vel,r,k,active}=this,type=r.kind,jet=type==='jet',tank=type==='tank',bike=type==='bike';let p=this.pos.clone(),was=this.grounded;const old=this.face;this.boost=Math.max(0,this.boost-dt);this.bump-=dt;this.free-=dt;this.recoil=toward(this.recoil,0,dt*2.8);const ahead=()=>V(-Math.sin(this.face),0,-Math.cos(this.face));
    if(this.boost>0&&wish.lengthSq()===0)wish=ahead();let fast=sprint||this.boost>0?r.top:r.cruise;if(this.boost>0)fast*=1.15;let way=ahead(),goal=0;const spin=()=>angdiff(old,this.face)/Math.max(dt,.001);
    if(jet){const look=this.look.clone();look.y=clamp(look.y,-.85,.85);const f=V(look.x,0,look.z).normalize(),side=f.clone().cross(UP),go=wish.dot(f),strafe=wish.dot(side),aim=V();
      if(active){if(go>0)aim.copy(look).multiplyScalar(go*fast);else aim.copy(f).multiplyScalar(go*18);aim.addScaledVector(side,strafe*r.cruise*.6);if(jump)aim.y+=30}else aim.y=p.y-city.floorAt(p.x,p.z,p.y)<25?-14:-55;
      vel.lerp(aim,1-Math.exp(-dt*2.4));if(active&&this.fold===1)this.face=rotToward(this.face,Math.atan2(-f.x,-f.z),dt*r.turn);this.sp=Math.hypot(vel.x,vel.z);this.nose=lerp(this.nose,clamp(vel.y/Math.max(vel.length(),30),-.8,.8),1-Math.exp(-dt*5));this.lean=lerp(this.lean,clamp(spin()*.45-strafe*.55,-1.1,1.1),1-Math.exp(-dt*5));way=ahead();if(r.heli)this.nose=lerp(this.nose,active?-clamp(vel.dot(way)/r.top,-1,1)*.42:0,1-Math.exp(-dt*6))}
    else{this.sp=vel.x*way.x+vel.z*way.z;const wl=wish.length();
      if(wl>.1){let off=angdiff(this.face,Math.atan2(-wish.x,-wish.z));const back=Math.abs(off)>2.3&&this.sp<10;if(back){goal=-r.cruise*.5;off=angdiff(this.face,Math.atan2(wish.x,wish.z))}else goal=fast*(tank?1:lerp(1,.45,clamp(Math.abs(off)/1.4,0,1)))*wl;const bite=(tank?1:clamp(Math.abs(this.sp)/9,.25,1))*r.turn*dt;if(was)this.face+=clamp(off,-bite,bite);if(tank&&Math.abs(off)>.7&&!back)goal*=.2}
      let push=(this.boost>0?1.5:1)*fast*(tank?2.2:1.5);if(!was)push*=.3;this.sp=toward(this.sp,goal,dt*(Math.abs(goal)>Math.abs(this.sp)?push:tank?40:30));way=ahead();const flat=V(vel.x,0,vel.z);
      if(was){const f=flat.dot(way);flat.addScaledVector(way,-f).multiplyScalar(Math.exp(-dt*r.grip)).addScaledVector(way,this.sp)}
      if(active&&was&&jump){vel.y=r.hop;this.grounded=was=false;sfx.play('rocket',p,0,.9)}vel.set(flat.x,vel.y-40*(TOWN.pull||1)*dt,flat.z);const slide=Math.abs(flat.dot(way.clone().cross(UP))),yawing=spin();
      this.lean=lerp(this.lean,bike?clamp(yawing*Math.abs(this.sp)*.012,-.75,.75):clamp(yawing*Math.abs(this.sp)*-.0016,-.09,.09),1-Math.exp(-dt*7));this.nose=lerp(this.nose,was?(this.boost>0&&bike?.3:clamp((goal-this.sp)*.0022,-.05,.07)):clamp(vel.y*.012,-.3,.3),1-Math.exp(-dt*6))+(bike?this.recoil*.05:0);this.twist=lerp(this.twist,clamp(yawing*.2,-.5,.5),1-Math.exp(-dt*9));
      if(was&&!tank&&(slide>6||(goal>this.sp+14&&this.sp>4))){fx.emit(fx.dust,r3(1.6*k).add(p).addScaledVector(way,-4.2*k),r3(2).addScaledVector(flat,.15),1.2*k,[.72,.70,.68],1.5,2.2,.5,1.5);if(slide>13)sfx.play('saw',p,-13,.55,.35)}}
    const speed=vel.length();if(this.free<=0&&this.stuck(p)){this.free=.12;const h=p.clone().add(V(0,3.2*k,0));for(const c of city.damage(h,(r.wide+.8)*k,3.4))fx.crumble(c,c.clone().sub(h).normalize().multiplyScalar(12),1);sfx.play('crumble',h,5)}
    for(const ax of['x','z']){const q=p.clone();q[ax]+=vel[ax]*dt;if(this.stuck(q)&&!this.stuck(p)){if(active&&(speed>15||tank||this.boost>0||this.jam>.5)){const d=V(vel.x,0,vel.z).normalize(),h=q.clone().addScaledVector(d,3.6*k).add(V(0,3.6*k,0));for(const c of city.damage(h,(r.wide+1.6)*k,3.2))fx.crumble(c,d.clone().multiplyScalar(speed*.5),1);vel.multiplyScalar(this.boost>0?.97:tank?.93:.8);fx.quake(h,.3);sfx.play('crumble',h,6);sfx.play('boom',h,0,.9,.2);for(let i=0;i<5;i++)fx.emit(fx.spark,h,r3(16).addScaledVector(d,-12),1,[1,.7,.3],.6,0,-16,.5)}else vel[ax]=0;continue}p=q}
    if(active&&this.others.length){const b=this.blocked;this.blocked=this.stuck;p=this.around(p,dt,r.wide);this.blocked=b}
    this.push(p,dt,wish);this.edge(p,dt);const g=jet?city.floorAt(p.x,p.z,p.y):this.ground(p);p.y+=vel.y*dt;
    if(jet){this.grounded=false;if(p.y>175){p.y=175;vel.y=Math.min(vel.y,0)}const low=g+(active?.6:0);if(p.y<=low){p.y=low;vel.y=Math.max(vel.y,0);this.grounded=!active;if(!active)vel.set(0,0,0)}}
    else if(p.y<=g){p.y=g;if(!this.grounded){const f=clamp(-vel.y/28,.2,1.6);fx.quake(p,.5*f*clamp(k,.6,1.6));sfx.play('step',p,5,.8);this.nose-=.1*f;this.ring(14,p,13*f,2*k,2.2);if(g>0&&tank)for(const c of city.damage(p.clone().add(V(0,-2,0)),5*k,1.6*f))fx.crumble(c,V(),1)}vel.y=0;this.grounded=true}else if(p.y-g>.6)this.grounded=false;
    this.pos.copy(p);if(speed>5&&this.bump<=0&&p.y-g<4){this.bump=.07;fx.street.blast(p.clone().addScaledVector(way,3*k),r.wide*k*.85)}
    const t=this.tilt.setFromEuler(E.set(this.nose,this.face,this.lean,'YXZ')),mid=jet?3.4:0;this.ride.quaternion.copy(t);this.ride.position.set(0,mid,0).sub(V(0,mid,0).applyQuaternion(t));if(jet&&active)this.ride.position.y+=Math.sin(performance.now()*.002)*.25;if(bike&&this.nose>.02)this.ride.position.y+=Math.sin(this.nose)*4.7;
    if(this.gear&&this.fold===1){const o=this.gear;o.position.y=toward(o.position.y,p.y-g<4?0:2.6,dt*3);o.visible=o.position.y<2.5}
    for(const [w,rad,steer] of this.wheels){w.rotateX(-this.sp*dt/(rad*k));if(steer&&this.fold===1)setE(w.parent,0,this.twist,0)}if(r.heli){this.whirl=lerp(this.whirl||0,active||p.y-g>2?26:0,1-Math.exp(-dt*1.6));this.parts2??=this.r2();this.parts2[0].rotateY(dt*this.whirl);this.parts2[1].rotateX(dt*this.whirl)}if(r.bit){this.drill=Math.max(active?2+Math.abs(this.sp)*.25:0,(this.drill||0)-dt*22);(this.parts2??=this.r2())[2].rotateZ(-dt*this.drill)}if(this.links){this.roll-=this.sp*dt/k;if(Math.abs(this.sp)>.1)this.treads()}
    const to=target.clone().sub(p).add(V(0,-6*k,0));this.aim=rotToward(this.aim,Math.atan2(-to.x,-to.z),dt*(tank?2.8:9));if(this.fold<1||!active)return;
    this.root.position.copy(p);this.root.updateMatrixWorld(true);
    if(this.turret){setE(this.turret,0,this.aim-this.face,0);const o=this.gimbals[0];this.gunUp=lerp(this.gunUp||0,clamp(Math.atan2(to.y,Math.hypot(to.x,to.z)),-.18,1),1-Math.exp(-dt*9));setE(o,this.gunUp,0,0);this.gunZ??=o.position.z;o.position.z=this.gunZ+this.recoil*1.8}
    else for(const o of this.gimbals){const d=o.parent.worldToLocal(target.clone()).sub(o.position);if(d.length()>2){M.lookAt(V(),d,UP);o.quaternion.setFromRotationMatrix(M)}}
    const go=clamp(Math.abs(this.sp)/r.top,0,1.2);this.puff-=dt;
    if(r.heli){this.hum='rotor';sfx.loop('rotor',-9+go*5,.9+go*.3)}else if(jet){this.hum='jet';sfx.loop('jet',-19+go*11,.7+go*.7)}else if(tank){this.hum='treads';sfx.loop('treads',-17+go*8,.75+go*.6)}else{this.hum='motor';sfx.loop('motor',-17+go*9,(bike?.75:1.05)+go*1.35+(this.boost>0?.25:0))}
    if(this.puff<=0){this.puff=.05;const burn=(sprint&&speed>12)||this.boost>0||(jet&&(speed>20||jump)),rear=V(0,0,1).applyQuaternion(t);for(const q of this.pipes){const w=this.ride.localToWorld(q.clone());if(tank){if(rnd()<.3)fx.emit(fx.smoke,w,r3(1).add(V(0,6,0)),.9,[.16,.15,.15],1.6,2,1.2,1)}else if(burn)fx.emit(fx.fire,w,rear.clone().multiplyScalar(14).addScaledVector(vel,.75),(jet?.9:.6)*k,jet?[.25,.4,.9]:[.4,.36,.32],.2,.6,0,1)}}
  }
}
