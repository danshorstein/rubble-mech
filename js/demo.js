// ?demo: the game plays itself after Start, for speed tests at real frame rate
export function demo(g){let at=0;document.getElementById('read').classList.add('open');
  g.demo=()=>{if(g.time<at)return;at=g.time+1.5;const c=g.city,l=c.builds.filter(b=>b.left>20&&!b.falling&&Math.hypot(b.cx-g.mech.pos.x,b.cz-g.mech.pos.z)<130),b=l[Math.random()*l.length|0],p=g.mech.pos;
    if(b)g.look(Math.atan2(p.x-c.wx(b.x0+b.w/2),p.z-c.wz(b.z0+b.d/2)),Math.random()*.4);g.choose(Math.random()*g.mech.guns.length|0);g.bot={w:[Math.random()*2-1,Math.random()*1.6-.4],run:Math.random()<.5,fire:true,jump:Math.random()<.15};if(Math.random()<.1)g.morph();if(Math.random()<.1)g.mech.lift()}}
