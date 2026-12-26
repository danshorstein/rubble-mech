// The mini games. Each makes an object with setup, tick(dt, press, from, dir, cam), score, time (the clock ran out), clear, and solid if things stand in the way.
import {THREE,V,r3,rr,rnd,rng,TAU,S,TOWN,STREET,PITCH,clamp,lerp,smooth,angdiff} from './core.js';import {TOP,HALF,sign,glowM} from './board.js';
const UP=V(0,1,0);
class Game{
  constructor(play){Object.assign(this,{play,fx:play.fx,sfx:play.sfx,guns:play.guns,scene:play.scene,own:[],t:0});this.box=[-HALF-18,HALF+18,-HALF-18,HALF+18];this.p=V(0,TOP,-HALF-6);this.yaw=Math.PI;this.pitch=-.05}
  put(o,x,y,z){o.position.set(x,y,z);this.scene.add(o);this.own.push(o);return o}
  prop(n,x,y,z,paint){const o=this.guns.prop(n,paint);o.position.set(x,y,z);this.own.push(o);return o}
  drop(o){this.scene.remove(o);const i=this.own.indexOf(o);if(i>=0)this.own.splice(i,1)}
  clear(){for(const o of this.own)this.scene.remove(o);this.own=[]}
  end(n,[b,s,g],line){this.play.finish(n>=g?3:n>=s?2:n>=b?1:0,line)}
  spark(p,n,c=[1,.8,.3]){for(let i=0;i<n;i++)this.fx.emit(this.fx.spark,p,r3(18),1.2,c,.8,0,-14,.5)}
}
// ---------- bowling: four frames, two balls each ----------
class Bowling extends Game{
  constructor(p){super(p);this.box=[-24,24,-HALF-18,-HALF+14];this.eye=[14,36,34,0];this.pitch=-.22}
  setup(){for(const s of[-1,1]){const g=new THREE.Mesh(new THREE.BoxGeometry(1.4,2.4,150),glowM(s>0?[.2,1.2,1.8]:[1.8,.4,1.2]));this.put(g,s*31,TOP+1.2,2)}const l=new THREE.Mesh(new THREE.PlaneGeometry(60,.8).rotateX(-Math.PI/2),glowM([2,1.6,.3]));this.put(l,0,TOP+.15,-HALF+19);
    this.total=0;this.frame=1;this.ballN=0;this.pins=[];this.ball=null;this.rack();this.line=[];for(let i=0;i<12;i++)this.line.push(this.put(new THREE.Mesh(Bowling.g??=new THREE.SphereGeometry(.5,8,6),glowM([1.6,1.5,.7])),0,-99,0))}
  rack(){for(const p of this.pins)this.drop(p.n);this.pins=[];for(let r=0;r<4;r++)for(let i=0;i<=r;i++){const x=(i-r/2)*9.6,z=-6+r*8.4;this.pins.push({n:this.prop('pin',x,TOP,z),x,x0:x,z,vx:0,vz:0,up:true,a:0,d:0})}this.ballN=0}
  score(){return`Frame ${Math.min(4,this.frame)} of 4, ball ${this.ballN+1}. Pins: ${this.total}`}
  tick(dt,press,from,d){this.t+=dt;const m=this.play.mech,a=Math.atan2(d.x,Math.max(.25,d.z)),dir=V(Math.sin(a),0,Math.cos(a)),free=!this.ball&&!this.rest;this.line.forEach((o,i)=>{o.visible=free;o.position.set(m.pos.x+dir.x*(10+i*7),TOP+.8,m.pos.z+dir.z*(10+i*7))});
    if(press&&free){const n=this.prop('bowl',m.pos.x+dir.x*8,TOP+4.6,m.pos.z+dir.z*8);this.ball={n,x:n.position.x,z:n.position.z,vx:dir.x*78,vz:dir.z*78};m.recoil=.8;this.sfx.play('bowl',n.position,10);this.sfx.play('cannon',m.pos,3,.8);this.first=true}
    const b=this.ball;if(b){b.x+=b.vx*dt;b.z+=b.vz*dt;if(Math.abs(b.x)>26){b.x=Math.sign(b.x)*26;b.vx*=-.55;this.sfx.play('clank',b.n.position,3,.8)}b.n.position.set(b.x,TOP+4.6,b.z);b.n.rotateOnWorldAxis(V(b.vz,0,-b.vx).normalize(),Math.hypot(b.vx,b.vz)*dt/4.6);
      for(const p of this.pins)if(p.up){const dx=p.x-b.x,dz=p.z-b.z,l=Math.hypot(dx,dz);if(l<6.4){const nx=dx/l,nz=dz/l,v=b.vx*nx+b.vz*nz;if(v>0){this.knock(p,nx*v*1.15,nz*v*1.15);b.vx-=nx*v*.22;b.vz-=nz*v*.22}}}
      if(b.z>46||this.t-(b.t??=this.t)>6){this.drop(b.n);this.ball=null;this.rest=1.3}}
    const sway=Math.sin(this.t*(.7+this.frame*.12))*(Math.min(4,this.frame)-1)*4.5;for(const p of this.pins)if(p.up){p.x=p.x0+sway;p.n.position.x=p.x} // from frame two the pins slide from side to side
    for(const p of this.pins){if(p.up)continue;const v=Math.hypot(p.vx,p.vz);if(v>.1){for(const q of this.pins)if(q.up&&v>7){const dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz);if(l<4.9){const nx=dx/l,nz=dz/l,u=Math.max(v*.5,p.vx*nx+p.vz*nz)*.74;this.knock(q,nx*u,nz*u);p.vx*=.55;p.vz*=.55}}const k=Math.max(0,1-26*dt/v);p.x+=p.vx*dt;p.z+=p.vz*dt;p.vx*=k;p.vz*=k}
      p.a=Math.min(Math.PI/2,p.a+dt*(2+p.a*5));p.n.position.set(p.x,TOP+Math.sin(p.a)*2.4+Math.max(0,Math.sin(Math.min(1,p.d+=dt*1.6)*Math.PI))*5,p.z);p.n.quaternion.setFromAxisAngle(p.ax,p.a)}
    if(this.rest&&(this.rest-=dt)<=0){this.rest=0;const left=this.pins.filter(p=>p.up).length,down=this.pins.length-left;this.total+=down;if(this.ballN===0&&!left){this.play.talk('STRIKE! +3 bonus pins');this.total+=3}else if(!left)this.play.talk('Spare! +1 bonus pin');if(!left&&this.ballN)this.total+=1;if(!left)this.guns.confetti(V(0,TOP+14,8),30,30);
      if(!left||this.ballN===1){this.frame++;if(this.frame>4)return this.time();this.rack()}else{this.ballN=1;for(const p of this.pins)if(!p.up)this.drop(p.n);this.pins=this.pins.filter(p=>p.up)}}}
  knock(p,vx,vz){p.up=false;p.vx=vx;p.vz=vz;const l=Math.hypot(vx,vz)||1;p.ax=V(vz/l,0,-vx/l);if(this.first){this.sfx.play('pins',p.n.position,11);this.first=false}this.spark(p.n.position.clone().add(V(0,6,0)),4,[1,1,.8])}
  time(){this.end(this.total,[18,32,42],`${this.total} points`)}
}
// ---------- ring race: real rooftops, no board ----------
class Rings extends Game{
  constructor(p){super(p);this.box=null;const c=p.city,[bx,bz]=TOWN.home,r=rng(41);this.path=[];let a=0;const mid=(x,z)=>V(c.wx(STREET+x*PITCH+4),0,c.wz(STREET+z*PITCH+4));const way=[[0,-1],[1,-2],[2,-3],[3,-3],[4,-2],[4,-1],[5,0],[4,1],[3,2],[2,2],[1,3],[0,2],[-1,1],[0,0]];
    let y=34;for(const [x,z] of way){const q=mid(bx+x,bz+z);let top=0;for(let i=-2;i<3;i++)for(let j=-2;j<3;j++){const g=(c.gz(q.z)+j)*c.nx+c.gx(q.x)+i;top=Math.max(top,(c.H[g]||0)*S)}y=clamp(clamp(top+15,26,150),y-34,y+34);if(top+13>y){q.x=c.wx(STREET+(bx+x)*PITCH-3)}q.y=y;this.path.push(q)}
    const s=this.path[0];this.p=V(c.wx(STREET+bx*PITCH-3),0,c.wz(STREET+(bz)*PITCH+4));this.yaw=Math.atan2(-(s.x-this.p.x),-(s.z-this.p.z));this.pitch=.1}
  setup(){this.i=0;const g=new THREE.TorusGeometry(10,.8,10,40);this.rings=this.path.map((q,i)=>{const n=this.put(new THREE.Mesh(g,glowM([.3,.5,.7])),q.x,q.y,q.z),a=this.path[i-1]||this.p,b=this.path[i+1]||q,d=b.clone().sub(a);n.rotation.y=Math.atan2(d.x,d.z);return n});this.arrow=this.put(new THREE.Mesh(new THREE.ConeGeometry(1.1,3.6,10).rotateX(Math.PI/2),glowM([2.6,1.5,.2])),0,0,0);this.light()}
  light(){this.rings.forEach((n,i)=>{n.visible=i>=this.i;n.material.color.setRGB(...(i===this.i?[3.4,1.9,.25]:i===this.i+1?[.3,1.1,1.6]:[.1,.22,.32]))})}
  score(){return`Rings ${this.i} of ${this.path.length}`}
  tick(dt){this.t+=dt;const m=this.play.mech,c=m.pos.clone().add(V(0,8*m.k,0));if(this.play.wait>0){m.pos.x=this.p.x;m.pos.z=this.p.z;m.vel.x=m.vel.z=0}const q=this.path[this.i];if(!q){this.arrow.visible=false;return}this.rings[this.i].scale.setScalar(1+Math.sin(this.t*6)*.05);this.arrow.position.copy(c).add(V(0,11*m.k,0));this.arrow.lookAt(q);
    if(this.play.wait<=0&&!this.play.done&&c.distanceTo(q)<11.5){this.sfx.play('tink',q,12,1+this.i*.06);this.spark(q,30);this.fx.flash(q,16,40,[1,.7,.2],.3);this.i++;this.light();if(this.i===this.path.length){const s=this.play.g.secs-this.play.left;this.play.finish(s<=60?3:s<=80?2:1,`All ${this.i} rings in ${s.toFixed(1)} seconds`)}}}
  time(){this.play.finish(0,`Time ran out at ring ${this.i} of ${this.path.length}`)}
}
// ---------- chicken roundup: they run away from you, so stand where you do not want them to go ----------
class Roundup extends Game{
  constructor(p){super(p);this.R=20;this.p=V(0,TOP,-HALF);this.eye=[14,34,38,0];this.pitch=-.35}
  setup(){const r=rng(this.play.n9=(this.play.n9||0)+7);this.c=V(0,TOP,18);const ring=new THREE.Mesh(new THREE.RingGeometry(this.R-1,this.R,48).rotateX(-Math.PI/2),glowM([.3,2.2,.7]));this.put(ring,this.c.x,TOP+.2,this.c.z);this.prop('coop',0,TOP,18).scale.setScalar(1.1);
    for(let i=0;i<16;i++){const a=i*TAU/16;if(i%4===0)continue;const f=this.prop('fence',this.c.x+Math.sin(a)*this.R,TOP,this.c.z+Math.cos(a)*this.R);f.rotation.y=a;f.scale.x=.9}
    this.hens=Array.from({length:12},(_,i)=>{let x,z;do{x=r.range(-62,62);z=r.range(-58,62)}while(Math.hypot(x-this.c.x,z-this.c.z)<34);const gold=i===11,n=this.prop('hen',x,TOP,z,gold?[1,.6,.08]:[[.86,.84,.78],[.5,.22,.1],[.12,.11,.12]][i%3]);n.scale.setScalar(.8);return{n,x,z,a:r()*TAU,v:0,in:false,gold,q:r()*9}});this.got=0}
  score(){return`Chickens home: ${this.got} of 12`}
  tick(dt){this.t+=dt;const m=this.play.mech,go=this.play.wait<=0;for(const h of this.hens){h.q-=dt;const dx=h.x-m.pos.x,dz=h.z-m.pos.z,l=Math.hypot(dx,dz)||1,far=h.gold?34:30;let want=h.a,sp=0;
      if(h.in){if(h.q<0){h.q=rr(1,3);h.a=rnd()*TAU}sp=3;const cx=this.c.x-h.x,cz=this.c.z-h.z;if(Math.hypot(cx,cz)>this.R-5)want=h.a=Math.atan2(cx,cz)}
      else if(go&&l<far){want=Math.atan2(dx,dz);sp=lerp(h.gold?30:25,12,l/far);if(rnd()<dt*.7)this.sfx.play('cluck',h.n.position,4,rr(1,1.4),.12)}else{if(h.q<0){h.q=rr(1,3.5);h.a=rnd()*TAU}sp=3.2}
      const e=HALF-5;if(!h.in){let bx=0,bz=0;if(Math.abs(h.x)>e-9)bx=-Math.sign(h.x);if(Math.abs(h.z)>e-9)bz=-Math.sign(h.z);if(bx||bz){const w=V(Math.sin(want),0,Math.cos(want));if(bx&&w.x*bx<0)w.x*=-.15;if(bz&&w.z*bz<0)w.z*=-.15;if(w.length()<.3)w.set(bx,0,bz).add(V(-dz/l,0,dx/l));want=Math.atan2(w.x,w.z)}}
      h.a+=clamp(angdiff(h.a,want),-dt*9,dt*9);h.v=lerp(h.v,sp,1-Math.exp(-dt*7));h.x=clamp(h.x+Math.sin(h.a)*h.v*dt,-e,e);h.z=clamp(h.z+Math.cos(h.a)*h.v*dt,-e,e);const hop=Math.abs(Math.sin(this.t*(4+h.v*.5)+h.q))*Math.min(1.6,h.v*.09);h.n.position.set(h.x,TOP+hop,h.z);h.n.rotation.y=h.a+Math.PI;
      if(!h.in&&go&&!this.play.done&&Math.hypot(h.x-this.c.x,h.z-this.c.z)<this.R-1.5){h.in=true;this.got++;this.sfx.play('tink',h.n.position,9,1+this.got*.05);this.spark(h.n.position.clone().add(V(0,4,0)),14,[.4,1,.5]);if(this.got===12)this.time()}}}
  time(){this.end(this.got,[4,8,11],`${this.got} of 12 chickens are home`)}
}
// ---------- car basketball ----------
const CARP=[[.8,.05,.05],[.05,.3,.85],[.95,.6,.03],[.1,.55,.15],[.6,.1,.6]];
class Hoops extends Game{
  constructor(p){super(p);this.box=[-50,50,-HALF-18,-HALF+30];this.eye=[14,27,34,7];this.pitch=.02}
  setup(){this.got=0;this.cars=[];this.cool=0;const rim=new THREE.Mesh(new THREE.TorusGeometry(9,.7,10,40).rotateX(Math.PI/2),glowM([3.4,1.1,.15])),net=new THREE.Mesh(new THREE.CylinderGeometry(9,6,9,20,3,true),glowM([.9,.9,.9],{wireframe:true,transparent:true,opacity:.6})),back=new THREE.Mesh(new THREE.BoxGeometry(26,17,1),glowM([.16,.2,.28])),sq=sign('✪',{color:'#ffb454'});net.position.y=-4.6;back.position.set(0,8,10.5);sq.position.set(0,8,9.8);sq.rotation.y=Math.PI;sq.scale.setScalar(12);const h=this.h=new THREE.Group();h.add(rim,net,back,sq);this.put(h,0,TOP+26,10);this.c=V(0,TOP+26,10);
    this.dots=Array.from({length:22},()=>this.put(new THREE.Mesh(Hoops.g??=new THREE.SphereGeometry(.45,8,6),glowM([1.7,1.5,.6])),0,-99,0))}
  score(){return`Baskets: ${this.got}`}
  launch(d){const e=Math.asin(clamp(d.y,-1,1))+.66,f=V(d.x,0,d.z).normalize();return f.multiplyScalar(Math.cos(e)*66).setY(Math.sin(e)*66+13)} // always thrown well above where you look, so the hoop stays in view
  tick(dt,press,from,d){this.t+=dt;this.cool-=dt;const m=this.play.mech,lv=this.got,c=this.c;const amp=Math.min(34,lv*5),z=10+((lv*17)%40)-8;c.x=Math.sin(this.t*(.5+lv*.03))*amp;c.z=lerp(c.z,z,1-Math.exp(-dt*3));c.y=TOP+24+((lv*7)%13);this.h.position.lerp(c,1-Math.exp(-dt*6));const a=m.pos.clone().add(V(0,13*m.k,0)),v=this.launch(d);
    this.dots.forEach((o,i)=>{const t=.12+i*.13;o.position.copy(a).addScaledVector(v,t);o.position.y-=22*t*t;o.visible=o.position.y>TOP&&this.cool<.35});
    if(press&&this.cool<=0){this.cool=.6;const n=this.prop('windup',a.x,a.y,a.z,CARP[rnd()*5|0]);n.scale.setScalar(1.5);this.cars.push({n,v,s:r3(5),t:0});m.recoil=.7;this.sfx.play('cannon',a,5,1.2);this.sfx.play('horn',a,-4,1.4)}
    for(let i=this.cars.length-1;i>=0;i--){const k=this.cars[i],p=k.n.position,y0=p.y;k.t+=dt;k.v.y-=44*dt;p.addScaledVector(k.v,dt);k.n.rotation.x+=k.s.x*dt;k.n.rotation.z+=k.s.z*dt;const h=this.h.position;
      if(!k.in&&y0>h.y&&p.y<=h.y&&Math.hypot(p.x-h.x,p.z-h.z)<8.4){k.in=true;k.v.x*=.1;k.v.z*=.1;if(!this.play.done){this.got++;this.sfx.play('tink',p,12,1.3);this.sfx.play('disco',p,-8,1.5);this.spark(p.clone(),30,[1,.6,.2]);this.guns.confetti(p.clone(),14,18)}}
      else if(!k.in&&!k.b&&Math.abs(p.x-h.x)<13&&p.y>h.y&&p.y<h.y+17&&k.v.z>0&&p.z>h.z+9.6&&p.z<h.z+13){k.b=1;k.v.z*=-.35;k.v.x*=.6;this.sfx.play('clank',p,8,.9)}
      if(p.y<TOP+1){p.y=TOP+1;k.v.y=Math.abs(k.v.y)*.35;k.v.x*=.6;k.v.z*=.6;k.s.multiplyScalar(.5)}if(k.t>4.5){for(let j=0;j<6;j++)this.fx.emit(this.fx.dust,p,r3(4),2,[.8,.8,.8],1.2,1.4,.3,1);this.drop(k.n);this.cars.splice(i,1)}}}
  time(){this.end(this.got,[3,7,11],`${this.got} ${this.got===1?'car':'cars'} through the hoop`)}
}
export const GAMES=[
 {id:'bowl',name:'Mech Bowling',secs:90,goal:'Four frames. Gold is 42 points',how:'Aim with the dots, then fire. Strikes earn 3 extra. After the first frame, the pins start to move.',make:p=>new Bowling(p)},
 {id:'ring',name:'Rooftop Ring Race',secs:120,goal:'Fly through 14 rings. Gold is 60 seconds',how:'Fly! Follow the orange arrow from ring to ring.',make:p=>new Rings(p)},
 {id:'hens',name:'Chicken Roundup',secs:90,goal:'Get the chickens home. Gold is 11 of 12',how:'They run away from you. Use that to herd them into the green ring.',make:p=>new Roundup(p)},
 {id:'hoop',name:'Car Basketball',secs:60,goal:'Cars go in the hoop. Gold is 11',how:'The dots show where the car will fly. The hoop starts moving when you score.',make:p=>new Hoops(p)}];
