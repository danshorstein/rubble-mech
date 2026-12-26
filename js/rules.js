// The puzzle rules and the puzzles, with no drawing in here: the game plays them and tools/solve.mjs proves they can be solved.
// The board is 36 by 36 squares of 4 m. x runs east, z runs south, and you start at the south edge looking north.
export const DIR={n:[0,-1],s:[0,1],e:[1,0],w:[-1,0]},BACK={n:'s',s:'n',e:'w',w:'e'};
export const SIZE=36;
const lap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.z<b.z+b.d&&b.z<a.z+a.d;
export const start=L=>({up:Object.fromEntries((L.towers||[]).map(t=>[t.id,true])),cover:{},squash:{},on:Object.fromEntries((L.boxes||[]).map(b=>[b.id,!!b.on])),typed:'',wrong:0,shots:0});
// the ground a falling tower covers, before anything gets in its way
export function strip(t,dir,len=t.h){const [dx,dz]=DIR[dir];return dx?{x:dx>0?t.x+t.w:t.x-len,z:t.z,w:len,d:t.d}:{x:t.x,z:dz>0?t.z+t.d:t.z-len,w:t.w,d:len}}
export const time=h=>1.1+h*.075;                                   // seconds to lie flat
export const reach=(h,gap)=>time(h)*Math.pow(Math.asin(Math.min(1,(gap+.4)/h))/(Math.PI/2),.45); // seconds until the top is this far out
const gapTo=(t,dir,o)=>dir==='e'?o.x-t.x-t.w:dir==='w'?t.x-o.x-o.w:dir==='s'?o.z-t.z-t.d:t.z-o.z-o.d;
// knock one tower over. It lies down until it meets the next tower, and that one falls the same way. Arrow towers only fall along their arrow, steel never falls
export function topple(L,s,id,dir){
  const by=Object.fromEntries(L.towers.map(t=>[t.id,t])),o={...s,up:{...s.up},cover:{...s.cover},squash:{...s.squash}},events=[],line=[{id,dir,at:0}];
  while(line.length){line.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1));const e=line.shift(),t=by[e.id];if(!o.up[t.id]||t.steel)continue;const d=t.arrow||e.dir;o.up[t.id]=false;
    const full=strip(t,d),hit=L.towers.filter(q=>o.up[q.id]&&lap(full,q)).map(q=>({q,gap:gapTo(t,d,q)})),near=Math.min(...hit.map(h=>h.gap),t.h),land=strip(t,d,near);
    events.push({id:t.id,dir:d,at:e.at,len:near});
    for(const h of hit)if(h.gap===near)line.push({id:h.q.id,dir:d,at:e.at+reach(t.h,near)});
    if(near>0){for(const p of L.pads||[])if(lap(land,{x:p.x,z:p.z,w:2,d:2}))o.cover[p.id]=true;for(const c of L.coops||[])if(lap(land,{x:c.x,z:c.z,w:3,d:3}))o.squash[c.id]=true}}
  return{state:o,events}}
export function power(L,s){ // what is live: pads, boxes, gates, lamps
  const v={...Object.fromEntries((L.pads||[]).map(p=>[p.id,!!s.cover[p.id]])),...s.on};
  for(const g of L.gates||[]){const i=g.in.map(k=>v[k]);v[g.id]=g.op==='AND'?i.every(Boolean):g.op==='OR'?i.some(Boolean):g.op==='NOT'?!i[0]:g.op==='XOR'?i.filter(Boolean).length%2===1:i.reduce((n,b)=>n*2+(b?1:0),0)===g.is}
  for(const l of L.lamps||[])v[l.id]=v[l.in];return v}
export const lost=(L,s)=>Object.values(s.squash).some(Boolean);
export function solved(L,s){if(lost(L,s))return false;const v=power(L,s);if(L.word&&s.typed!==L.word)return false;return L.lamps?L.lamps.every(l=>v[l.id]):L.word?true:L.pads.every(p=>s.cover[p.id])}
