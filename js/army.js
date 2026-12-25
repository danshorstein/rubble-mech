// The little army guys. They run after you, shoot, and cannot hurt you: bullets ping off, rockets go pop.
// Bump or blast one and he topples over, lies down and vanishes in a puff. They never shoot at you when you are out on foot.
import {THREE,V,r3,rr,rnd,clamp,lerp,TAU,PITCH,Q,phone,surface} from './core.js';import {depth} from './themes.js';import {Batch} from './city.js';
const TALL=1.45;
function body(){ // colour in r (0 uniform, 1 dark, 2 skin, 3 gun), moving part in g (1 and 2 legs, 3 arms and gun), rocket man's tube in b
  const pos=[],nor=[],id=[],idx=[],put=(g,c,part,b=0)=>{const n=pos.length/3,p=g.attributes.position,q=g.attributes.normal,ix=g.index;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(q.getX(i),q.getY(i),q.getZ(i));id.push(c/5,part/5,b)}if(ix)for(let i=0;i<ix.count;i++)idx.push(n+ix.getX(i));else for(let i=0;i<p.count;i++)idx.push(n+i)};
  const cap=(r,l,x,y,z,rx=0,rz=0)=>new THREE.CapsuleGeometry(r,l,3,8).rotateX(rx).rotateZ(rz).translate(x,y,z),box=(x,y,z,a,b,c)=>new THREE.BoxGeometry(x,y,z).translate(a,b,c);
  for(const s of[-1,1]){put(cap(.115,.55,s*.14,.55,0),0,s<0?1:2);put(box(.2,.17,.36,s*.14,.09,-.05),1,s<0?1:2)}
  put(cap(.24,.36,0,1.2,0),0,0);put(box(.52,.12,.42,0,.96,0),1,0);put(box(.4,.44,.2,0,1.28,.26),1,0);put(new THREE.SphereGeometry(.17,12,9).translate(0,1.68,0),2,0);put(new THREE.SphereGeometry(.235,14,8,0,TAU,0,Math.PI*.55).translate(0,1.7,0),0,0);put(new THREE.CylinderGeometry(.265,.275,.05,14).translate(0,1.69,-.01),0,0);
  for(const s of[-1,1])put(cap(.082,.42,s*.24,1.3,-.2,-1.15,s*-.12),0,3);put(new THREE.SphereGeometry(.08,8,6).translate(.1,1.26,-.44),2,3);
  put(box(.07,.12,.62,.13,1.34,-.45),3,3);put(box(.045,.045,.4,.13,1.37,-.92),3,3);put(box(.06,.2,.08,.13,1.22,-.38),3,3);put(new THREE.CylinderGeometry(.1,.1,1.25,12).rotateX(Math.PI/2).translate(.24,1.56,-.12),3,3,1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('aId',new THREE.Float32BufferAttribute(id,3));g.setIndex(idx);return g}
export class Army{
  constructor(scene,city,fx,sfx){Object.assign(this,{scene,city,fx,sfx,men:[],pings:[],rockets:[],on:true,wait:4,time:0,onDown:null});this.max=phone?14:24;
    this.mat=surface({name:'army',vert:'attribute vec4 iA,iB;attribute float iM;attribute vec3 aId;varying vec3 vId;',body:/*glsl*/`{int part=int(aId.g*5.+.5);vId=aId;float w=sin(iB.y)*iB.z;if(part==1||part==2){float a=(part==1?w:-w)*.95,c=cos(a),s=sin(a);P.y-=.95;P.yz=vec2(c*P.y-s*P.z,s*P.y+c*P.z);P.y+=.95;N.yz=vec2(c*N.y-s*N.z,s*N.y+c*N.z);}
      if(part==3){float a=mix(iB.w>0.?1.6:0.,0.,1.-min(iB.w*3.,1.)),c=cos(a),s=sin(a);P.y-=1.4;P.yz=vec2(c*P.y-s*P.z,s*P.y+c*P.z);P.y+=1.4;}
      if(aId.b>.5&&iM<.5)P=vec3(0.,1.,0.);P.y+=abs(w)*.07;P*=iB.x;{float a=iB.w*1.5,c=cos(a),s=sin(a);P.yz=vec2(c*P.y-s*P.z,s*P.y+c*P.z);N.yz=vec2(c*N.y-s*N.z,s*N.y+c*N.z);P.y+=iB.w*.28*iB.x;}
      float c=cos(iA.w),s=sin(iA.w);P=vec3(c*P.x+s*P.z,P.y,-s*P.x+c*P.z)+iA.xyz;N=vec3(c*N.x+s*N.z,N.y,-s*N.x+c*N.z);}`,
      frag:'varying vec3 vId;void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){int id=int(vId.r*5.+.5);col=id==0?vec3(.09,.17,.035):id==1?vec3(.045,.05,.022):id==2?vec3(.62,.36,.22):vec3(.02);rough=id==3?.35:.7;metal=id==3?.6:0.;}'});
    const b=this.set=new Batch(body(),this.mat,32,city.root);b.mesh.castShadow=true;b.mesh.customDepthMaterial=this.mat.userData.depth;
    this.rg=new THREE.CapsuleGeometry(.16,.8,3,8);this.rm=new THREE.MeshBasicMaterial({color:new THREE.Color(5,1.6,.4),toneMapped:false})}
  warm(p){this.set.put(p.x,p.y-3,p.z,0,.01,0,0,0,1);this.set.send();const n=new THREE.Mesh(this.rg,this.rm);n.position.copy(p);n.scale.setScalar(.01);this.scene.add(n);return()=>{this.set.n=0;this.set.send();this.scene.remove(n)}}
  clear(){this.men.length=0;for(const r of this.rockets)this.scene.remove(r.n);this.rockets.length=0;this.pings.length=0;this.set.n=0;this.set.send()}
  spawn(at,yaw){ // a squad comes round a corner somewhere near, never right in front of your nose
    const c=this.city;for(let tries=0;tries<14;tries++){const a=yaw+Math.PI+rr(.5,2.6)*(rnd()<.5?1:-1),d=rr(45,85);let x=c.gx(at.x+Math.sin(a)*d),z=c.gz(at.z+Math.cos(a)*d);if(rnd()<.5)x=Math.floor(x/PITCH)*PITCH+2;else z=Math.floor(z/PITCH)*PITCH+2;if(x<1||z<1||x>=c.nx-1||z>=c.nz-1)continue;const p=V(c.wx(x),0,c.wz(z));if(c.solid(V(p.x,1,p.z)))continue;
      const n=Math.min(this.max-this.men.length,5+(rnd()*4|0));for(let i=0;i<n;i++){const q=p.clone().add(V(rr(-4,4),0,rr(-4,4)));if(c.solid(V(q.x,1,q.z)))q.copy(p);if(depth(q.x,q.z)>1.2)continue;this.men.push({p:q,a:0,ph:rnd()*9,run:0,fall:0,s:TALL*rr(.92,1.08),far:rr(17,36),turn:rnd()*TAU,gun:rr(1,3),shots:0,big:i%5===4?1:0,down:0,vy:0,stuck:0,side:rnd()<.5?1:-1,speed:rr(9,12.5)})}return true}return false}
  blast(p,r){for(const m of this.men){if(m.down)continue;const dx=m.p.x-p.x,dy=m.p.y+1.2-p.y,dz=m.p.z-p.z,q=r+.9;if(dx*dx+dz*dz<q*q&&Math.abs(dy)<q+1.5)this.tip(m)}}
  tip(m){m.down=.001;m.shots=0;const fx=this.fx;for(let i=0;i<4;i++)fx.emit(fx.dust,m.p.clone().add(V(0,1,0)),r3(3).add(V(0,2,0)),1,[.66,.6,.52],1.1,1.6,.3,1.6);this.sfx.play('tink',m.p,2,.7,.05);this.onDown?.()}
  tick(dt,mech,yaw,cam){
    const {city,fx,sfx}=this;this.time+=dt;if(!this.on){if(this.men.length||this.rockets.length)this.clear();return}
    const foot=mech.human,k=mech.k,at=mech.pos,chest=at.clone().add(V(0,(foot?9:mech.veh?4:9)*k,0));this.wait-=dt;if(this.wait<=0){this.wait=rr(3,6);if(this.men.length<=this.max-4)this.spawn(at,yaw)}
    const reach=(foot?2:5)*k;for(let i=this.men.length-1;i>=0;i--){const m=this.men[i],dx=at.x-m.p.x,dz=at.z-m.p.z,l=Math.hypot(dx,dz)||1;
      if(m.down){m.down+=dt;m.fall=Math.min(1,m.fall+dt*4.5);m.run=0;if(m.down>1.5){for(let j=0;j<5;j++)fx.emit(fx.dust,m.p.clone().add(V(0,.6,0)),r3(2.5).add(V(0,2,0)),1.3,[.9,.88,.84],.9,1.7,.8,1.6);this.men.splice(i,1)}continue}
      if(l>150){this.men.splice(i,1);continue}
      const scared=!foot&&l<reach+5&&at.y-m.p.y<9*k;let gx,gz,go=0;if(scared){gx=-dx/l;gz=-dz/l;go=1.35;m.far=rr(18,38)}else{const a=m.turn+this.time*.05*m.side,tx=at.x+Math.sin(a)*m.far-m.p.x,tz=at.z+Math.cos(a)*m.far-m.p.z,tl=Math.hypot(tx,tz)||1;gx=tx/tl;gz=tz/tl;if(m.moving?tl>3:tl>11)go=1;m.moving=!!go}
      if(m.shots>0||m.stuck>0&&go===0)go=0;if(go){if(m.stuck>0){m.stuck-=dt;const x=gx;gx=gz*m.side;gz=-x*m.side}const v=m.speed*go*dt,ok=(x,z)=>!city.at(x,m.p.y+1,z);let moved=false;if(ok(m.p.x+gx*v+Math.sign(gx)*.7,m.p.z)){m.p.x+=gx*v;moved=Math.abs(gx)>.35}if(ok(m.p.x,m.p.z+gz*v+Math.sign(gz)*.7)){m.p.z+=gz*v;moved=moved||Math.abs(gz)>.35}if(!moved&&m.stuck<=0){m.stuck=rr(.8,2);if(rnd()<.4)m.side*=-1}}
      const w=go?Math.atan2(-gx,-gz):Math.atan2(-dx,-dz);let da=(w-m.a)%TAU;if(da>Math.PI)da-=TAU;if(da<-Math.PI)da+=TAU;m.a+=da*Math.min(1,dt*9);m.run=lerp(m.run,go?1:0,Math.min(1,dt*10));m.ph+=dt*(foot&&!go?7:15);if(foot&&!go)m.run=.12;
      const f=city.floorAt(m.p.x,m.p.z,m.p.y)-Math.min(1.3,depth(m.p.x,m.p.z)*.5);if(m.p.y>f){m.vy-=25*dt;m.p.y=Math.max(f,m.p.y+m.vy*dt)}else{m.p.y=f;m.vy=0}
      m.gun-=dt;if(m.gun<=0&&!foot&&!scared&&l<95){if(m.shots===0){const e=m.p.clone().add(V(0,2,0)),d=chest.clone().sub(e),dd=d.length();d.normalize();if(city.ray(e,d,dd)<dd-4){m.gun=rr(.6,1.4);m.far=Math.max(12,m.far-3);continue}m.shots=m.big?1:3+(rnd()*2|0)}
        this.shoot(m,chest,k,mech);m.shots--;m.gun=m.shots>0?.13:m.big?rr(3.5,6):rr(1.2,3)}}
    for(let i=this.pings.length-1;i>=0;i--){const q=this.pings[i];if((q.t-=dt)>0)continue;this.pings.splice(i,1);const p=q.o.clone().add(mech.pos);for(let j=0;j<3;j++)fx.emit(fx.spark,p,r3(9).addScaledVector(q.d,-9),.8,[1.6,1.2,.5],.3,0,-14,.5);sfx.play('tink',p,3,1,.06)}
    for(let i=this.rockets.length-1;i>=0;i--){const r=this.rockets[i];r.t+=dt;const to=chest.clone().sub(r.p),l=to.length();to.normalize().add(V(Math.sin(r.t*9+r.s)*.35,Math.cos(r.t*8+r.s)*.3,Math.sin(r.t*7)*.3));if(!foot&&r.t<3)r.v.lerp(to.multiplyScalar(40),Math.min(1,dt*3));r.p.addScaledVector(r.v,dt);r.n.position.copy(r.p);r.n.quaternion.setFromUnitVectors(V(0,1,0),r.v.clone().normalize());if(rnd()<.7)fx.emit(fx.smoke,r.p,r3(.4),.35,[.85,.84,.82],1.1,1.8,.3,1);
      const hit=l<3.4*k+1,wall=city.solid(r.p)||r.p.y<.2;if(!hit&&!wall&&r.t<4.5)continue;this.scene.remove(r.n);this.rockets.splice(i,1);for(let j=0;j<4;j++)fx.emit(fx.fire,r.p,r3(5),1,[.4,.36,.3],.35,1.4,1,2);for(let j=0;j<4;j++)fx.emit(fx.smoke,r.p,r3(4),1,[.7,.68,.66],1.2,1.8,.5,1.4);fx.flash(r.p,9,18,[1,.6,.25],.15);sfx.play('boom',r.p,-9,1.9,.1);if(hit)sfx.play('clank',r.p,-2,1.7)}
    const b=this.set;b.n=0;for(const m of this.men){const s=m.down>1.25?m.s*Math.max(.02,1-(m.down-1.25)*4):m.s;b.put(m.p.x,m.p.y,m.p.z,m.a,s,m.ph,m.run,m.fall,m.big)}b.send();
  }
  shoot(m,chest,k,mech){const {fx,sfx}=this,f=V(-Math.sin(m.a),0,-Math.cos(m.a)),e=m.p.clone().addScaledVector(f,1.6).add(V(0,2,0));fx.emit(fx.fire,e,f.clone().multiplyScalar(5),.35,[.5,.4,.3],.08,.5,0,1);
    if(m.big){if(this.rockets.length>5)return;const n=new THREE.Mesh(this.rg,this.rm);n.frustumCulled=false;this.scene.add(n);this.rockets.push({p:e,v:chest.clone().sub(e).normalize().multiplyScalar(22).add(V(0,8,0)),t:0,s:rnd()*9,n});sfx.play('rocket',e,-5,1.6);return}
    const at=chest.clone().add(r3(3*k)),d=at.clone().sub(e),l=Math.max(1,d.length()-2.6*k);d.normalize();fx.emit(fx.spark,e,d.clone().multiplyScalar(130),1.7,[1.6,1.25,.4],l/130,0,0,0);this.pings.push({t:l/130,o:e.clone().addScaledVector(d,l).sub(mech.pos),d});sfx.play('gat',e,-8,1.7,.07)}
}
