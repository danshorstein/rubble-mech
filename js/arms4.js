// The prize weapon, built from mini game pieces: two doors in space. What goes in one comes out of the other.
import {THREE,V,r3,rr,rnd,TAU,Q,smooth} from './core.js';
export const NAMES5={91:'Wormhole Launcher'},WAIT5={91:7};
const UP=V(0,1,0);
export function extend5(W){const P=W.prototype,before=P.fire3,warm=P.warm2;
P.door=function(r,c){const n=new THREE.Group(),ring=new THREE.Mesh(this.doorG??=new THREE.TorusGeometry(1,.07,10,48),new THREE.MeshBasicMaterial({color:new THREE.Color(...c),toneMapped:false})),mid=new THREE.Mesh(this.doorC??=new THREE.CircleGeometry(.97,40),this.mat.black),swirl=new THREE.Mesh(this.discG??=new THREE.PlaneGeometry(1,1),this.holeMat);swirl.scale.setScalar(2.5);swirl.position.z=.03;mid.material.side=THREE.DoubleSide;n.add(ring,mid,swirl);n.scale.setScalar(.01);n.r=r;n.traverse(o=>o.frustumCulled=false);this.scene.add(n);return n};
P.warm2=function(p){const undo=warm.call(this,p),n=this.door(1,[1,1,1]);n.position.copy(p);n.scale.setScalar(.001);return()=>{undo();this.scene.remove(n)}};
P.fire3=function(slot,m,d,target,flat){if(slot!==91)return before.call(this,slot,m,d,target,flat);
  const {city,fx,sfx,mech,scene}=this,T=.45,LONG=5.5,a=target.clone().addScaledVector(d,3),b=a.clone().addScaledVector(flat,95).setY(Math.max(95,a.y+60)),BLUE=[.4,1.6,5],GOLD=[5,1.9,.3];let t=0,next=0,open=false,inn,out,count=0;const seed=new THREE.Mesh(this.geo[3],this.mat[3]);scene.add(seed);mech.recoil=1;sfx.play('charge',m,9,1.2);sfx.play('groan',m,4,1.8);
  this.live.push(dt=>{t+=dt;if(t<T){seed.position.lerpVectors(m,a,t/T);return false}
    if(!open){open=true;scene.remove(seed);inn=this.door(15,BLUE);out=this.door(15,GOLD);inn.position.copy(a);inn.lookAt(m);out.position.copy(b);out.rotation.x=Math.PI/2;for(const [p,c] of[[a,[.5,.8,1]],[b,[1,.7,.3]]])fx.flash(p,24,70,c,.6);sfx.play('sonic',a,9,.7);fx.quake(a,.3)}
    const s=t-T,k=smooth(0,.5,s)*(1-smooth(LONG-.5,LONG,s));inn.scale.setScalar(Math.max(.01,15*k));out.scale.setScalar(Math.max(.01,15*k));inn.children[2].rotation.z-=dt*3;out.children[2].rotation.z+=dt*3;next-=dt;
    if(next<=0&&s<LONG-.6){next=.12;const r=5+s*2.6,q=a.clone().add(r3(r*.7)).addScaledVector(d,s*2.5);q.y=Math.max(2,q.y);const l=city.damage(q,Math.min(9,r),3);count+=l.length;fx.street.blast(q,Math.min(10,r));
      l.forEach((c,i)=>{if(i%3===0){const v=a.clone().sub(c).multiplyScalar(1.6);fx.throw(c,v.add(r3(3)),rr(.7,1.5));fx.emit(fx.spark,c,a.clone().sub(c).multiplyScalar(2),1.2,[.5,.8,1.6],.5,0,0,0)}});if(l.length){sfx.play('crumble',q,5,.9,.09);sfx.play('glass',q,1,1,.15)}
      for(let i=0;i<3;i++){const g=b.clone().add(V(rr(-9,9),-1,rr(-9,9)));fx.throw(g,V(rr(-4,4),-40,rr(-4,4)),rr(1,2.2))}for(let i=0;i<8*Q.puffs;i++)fx.emit(fx.shard,b.clone().add(V(rr(-10,10),-1,rr(-10,10))),V(rr(-5,5),-45,rr(-5,5)),1.4,[.6,.5,.45],1.8,0,-20,0);
      const h=b.clone().add(V(rr(-13,13),-2,rr(-13,13))),far=city.ray(h,V(0,-1,0),200),e=h.clone().setY(Math.max(1,h.y-far-1));this.debris(city.damage(e,5.5,2),e,V(0,8,0),true);fx.street.blast(e,6);fx.emit(fx.dust,e,r3(6).setY(4),5,[.68,.61,.53],2.4,1.6,.4,1);if(rnd()<.4){sfx.play('boom',e,3,1.1,.2);fx.quake(e,.12)}}
    if(s<LONG)return false;scene.remove(inn);scene.remove(out);fx.flash(a,20,50,[.5,.8,1],.4);return true})}}
