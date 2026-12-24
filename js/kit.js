// Builds machine parts from code: bevelled boxes, tubes, plates and stretched skins, with the same marks the ready-made parts carry
// (aId: what it is made of, how worn the edge is, whether it is glass). Used for the shop mechs and for the bigger things weapons throw.
import {THREE,TAU} from './core.js';
export const RED=0,YEL=.2,DARK=.4,STEEL=.6,RUB=.8,GLOW=1; // main paint, second paint, dark metal, bright metal, rubber, light
const v3=a=>new THREE.Vector3(a[0],a[1],a[2]),rad=Math.PI/180,E=new THREE.Euler();
const AX={z:new THREE.Matrix4(),x:new THREE.Matrix4().makeRotationY(Math.PI/2),y:new THREE.Matrix4().makeRotationX(-Math.PI/2)};
export const ring=(w,h,y=0,q=.72)=>[[0,y-h],[q*w,y-q*h],[w,y],[q*w,y+q*h],[0,y+h]]; // half an oval, bottom to top
export class Kit{
  constructor(){this.p=[];this.n=[];this.u=[];this.a=[];this.i=[];this.m=new THREE.Matrix4();this.glass=0}
  at(p,tilt,fn){const keep=this.m;this.m=keep.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(E.set((tilt?.[0]||0)*rad,(tilt?.[1]||0)*rad,(tilt?.[2]||0)*rad,'YXZ')).setPosition(p[0],p[1],p[2]));fn(this);this.m=keep;return this}
  turn(mat,p,fn){const keep=this.m;this.m=keep.clone().multiply(new THREE.Matrix4().makeTranslation(p[0],p[1],p[2])).multiply(mat);fn(this);this.m=keep;return this}
  face(id,l,nors,wear=0){ // 3 or 4 corners; nors is one direction, or one for each corner
    const o=this.p.length/3,one=nors.isVector3,q=one?nors:nors[0],flip=l[1].clone().sub(l[0]).cross(l[2].clone().sub(l[0])).dot(q)<0,big=l.length>3&&l[1].distanceToSquared(l[0])<1e-9?l[2].clone().sub(l[0]).cross(l[3].clone().sub(l[0])).dot(q)<0:flip;
    l.forEach((c,k)=>{const nr=one?nors:nors[k],x=Math.abs(q.x),y=Math.abs(q.y),z=Math.abs(q.z),w=c.clone().applyMatrix4(this.m),d=nr.clone().transformDirection(this.m);let a,b;if(x>y&&x>z){a=-c.z*Math.sign(q.x);b=-c.y}else if(y>=z){a=c.x;b=c.z}else{a=c.x*Math.sign(q.z);b=-c.y}
      this.p.push(w.x,w.y,w.z);this.n.push(d.x,d.y,d.z);this.u.push(a*.25,b*.25);this.a.push(id,wear,this.glass)});
    if(big)this.i.push(o,o+2,o+1);else this.i.push(o,o+1,o+2);if(l.length>3)big?this.i.push(o,o+3,o+2):this.i.push(o,o+2,o+3)}
  b(id,s,p,bev=.12,tilt){return this.at(p,tilt,()=>{const h=[s[0]/2,s[1]/2,s[2]/2],b=Math.min(bev,Math.min(...h)*.9),P=()=>[0,0,0];
    for(let f=0;f<6;f++){const x=f>>1,g=f%2?-1:1,u=(x+1)%3,w=(x+2)%3,nr=P();nr[x]=g;this.face(id,[[-1,-1],[1,-1],[1,1],[-1,1]].map(k=>{const q=P();q[x]=g*h[x];q[u]=k[0]*(h[u]-b);q[w]=k[1]*(h[w]-b);return v3(q)}),v3(nr))}
    if(b<=.001)return;for(let x=0;x<3;x++){const u=(x+1)%3,w=(x+2)%3;for(const su of[-1,1])for(const sw of[-1,1]){const nr=P();nr[u]=su;nr[w]=sw;this.face(id,[[-1,0],[1,0],[1,1],[-1,1]].map(k=>{const q=P();q[x]=k[0]*(h[x]-b);q[u]=su*(h[u]-(k[1]?b:0));q[w]=sw*(h[w]-(k[1]?0:b));return v3(q)}),v3(nr).normalize(),1)}}
    for(let i=0;i<8;i++){const g=[i&1?1:-1,i&2?1:-1,i&4?1:-1];this.face(id,[0,1,2].map(k=>v3([0,1,2].map(j=>g[j]*(h[j]-(j===k?0:b))))),v3(g).normalize(),1)}})}
  lathe(id,prof,p,axis='z',seg=20,wear=0){return this.turn(AX[axis]||axis,p,()=>{for(let i=0;i<prof.length-1;i++){const a=prof[i],b=prof[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,sx=(b[1]-a[1])/l,sz=-(b[0]-a[0])/l,flat=Math.abs(sx)<.05,w=Math.abs(sx)>.2&&Math.abs(sz)>.2?wear:0;
    for(let k=0;k<seg;k++){const c=[k,k+1].map(j=>[Math.cos(j*TAU/seg),Math.sin(j*TAU/seg)]),pt=(q,r)=>new THREE.Vector3(q[0]*r[0],q[1]*r[0],r[1]),nr=q=>flat?new THREE.Vector3(0,0,sz):new THREE.Vector3(q[0]*sx,q[1]*sx,sz).normalize();
      if(a[0]<1e-4)this.face(id,[pt(c[0],a),pt(c[1],b),pt(c[0],b)],[nr(c[0]),nr(c[1]),nr(c[0])],w);else if(b[0]<1e-4)this.face(id,[pt(c[0],a),pt(c[1],a),pt(c[1],b)],[nr(c[0]),nr(c[1]),nr(c[1])],w);else this.face(id,[pt(c[0],a),pt(c[1],a),pt(c[1],b),pt(c[0],b)],[nr(c[0]),nr(c[1]),nr(c[1]),nr(c[0])],w)}}})}
  t(id,r,l,p,axis='z',bev=.06,seg=20){const b=Math.max(bev,1e-3),h=l/2;return this.lathe(id,[[0,-h],[r-b,-h],[r,-h+b],[r,h-b],[r-b,h],[0,h]],p,axis,seg,1)}
  ball(id,r,p,n=14,squash=1){const l=[];for(let i=0;i<=n/2;i++){const a=-Math.PI/2+Math.PI*i/(n/2);l.push([Math.max(0,Math.cos(a)*r),Math.sin(a)*r*squash])}return this.lathe(id,l,p,'y',n)}
  cone(id,r,l,p,tilt,seg=12){return this.at(p,tilt,()=>this.lathe(id,[[0,0],[r,0],[r*.55,l*.5],[0,l]],[0,0,0],'y',seg))} // points up unless tilted
  rod(a,b,r){const A=v3(a),d=v3(b).sub(A),l=d.length(),z=d.clone().normalize(),x=z.clone().cross(Math.abs(z.z)<.9?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0)).normalize(),M=new THREE.Matrix4().makeBasis(x,z.clone().cross(x),z),at=k=>A.clone().addScaledVector(d,k).toArray();
    this.t(DARK,r*1.7,l*.55,at(.28),M,.04,12);this.t(STEEL,r,l*.5,at(.75),M,.02,12);this.t(DARK,r*1.9,r*2.4,a,'x',.03,12);return this.t(DARK,r*1.7,r*2.2,b,'x',.03,12)}
  bolts(a,b,n,axis='z',r=.09){for(let i=0;i<n;i++){const k=i/Math.max(n-1,1);this.t(STEEL,r,.12,[0,1,2].map(j=>a[j]+(b[j]-a[j])*k),axis,.03,6)}return this}
  plate(id,pts,y0,y1,p=[0,0,0],tilt){return this.at(p,tilt,()=>{const mx=pts.reduce((t,q)=>t+q[0],0)/pts.length,mz=pts.reduce((t,q)=>t+q[1],0)/pts.length,V=(q,y)=>new THREE.Vector3(q[0],y,q[1]),up=new THREE.Vector3(0,1,0),dn=new THREE.Vector3(0,-1,0);
    pts.forEach((a,i)=>{const b=pts[(i+1)%pts.length];let nx=b[1]-a[1],nz=a[0]-b[0];const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;if(nx*(a[0]-mx)+nz*(a[1]-mz)<0){nx=-nx;nz=-nz}this.face(id,[V(a,y0),V(b,y0),V(b,y1),V(a,y1)],new THREE.Vector3(nx,0,nz),.6);this.face(id,[V([mx,mz],y1),V(a,y1),V(b,y1)],up);this.face(id,[V([mx,mz],y0),V(a,y0),V(b,y0)],dn)})})}
  // skin stretched over cross-sections: each is [z, half outline from the bottom middle round to the top middle]
  loft(cuts,ids,ends=true){const V=(q,z,s)=>new THREE.Vector3(q[0]*s,q[1],z);for(let i=0;i<cuts.length-1;i++){const a=cuts[i],b=cuts[i+1],n=a[1].length,mid=new THREE.Vector3(0,[...a[1],...b[1]].reduce((t,q)=>t+q[1],0)/(n*2),(a[0]+b[0])/2);
      for(let j=0;j<n-1;j++)for(const s of[-1,1]){const p=[V(a[1][j],a[0],s),V(a[1][j+1],a[0],s),V(b[1][j+1],b[0],s),V(b[1][j],b[0],s)],nr=p[2].clone().sub(p[0]).cross(p[3].clone().sub(p[1])).normalize();if(nr.length()<.5)continue;if(nr.dot(p[0].clone().add(p[2]).multiplyScalar(.5).sub(mid))<0)nr.negate();this.face(ids[j],p,nr)}}
    if(ends)for(const [c,s0] of[[cuts[0],-1],[cuts[cuts.length-1],1]]){const mid=new THREE.Vector3(0,c[1].reduce((t,q)=>t+q[1],0)/c[1].length,c[0]);for(let j=0;j<c[1].length-1;j++)for(const s of[-1,1])if(c[1][j][0]+c[1][j+1][0]>.001)this.face(ids[j],[mid,V(c[1][j],c[0],s),V(c[1][j+1],c[0],s)],new THREE.Vector3(0,0,s0))}return this}
  wheel(r,w,fat=.3,lugs=16){this.t(RUB,r,w,[0,0,0],'x',Math.min(fat,w*.4),30);this.t(STEEL,r*.6,w*1.04,[0,0,0],'x',.08,24);this.t(DARK,r*.5,w*1.1,[0,0,0],'x',.04,22);this.t(YEL,r*.2,w*1.22,[0,0,0],'x',.06,14);for(let i=0;i<6;i++)this.b(STEEL,[w*1.16,r*1.06,r*.13],[0,0,0],.03,[i*30,0,0]);
    for(let i=0;i<lugs;i++){const a=TAU*i/lugs;this.b(RUB,[w*.94,r*.12,r*.18],[0,Math.sin(a)*r*.985,Math.cos(a)*r*.985],.04,[-a/rad+90,0,0])}return this}
  done(){const g=new THREE.BufferGeometry(),f=(k,l,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(l,n));f('position',this.p,3);f('normal',this.n,3);f('uv',this.u,2);f('aId',this.a,3);g.setIndex(this.i);g.computeBoundingSphere();return g}
}
export const both=f=>{f(-1);f(1)};
