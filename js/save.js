// Who is playing, their coins, what they own and what they have done. Kept in this browser and, when signed in,
// in the page's private store, so the phone and the computer share it. Each device counts its own earnings,
// and coins are always worked out from those, so playing on two devices can never lose or double anything.
const KEY='rubble-save-v1',read=k=>{try{return localStorage.getItem(k)}catch(e){return null}},write=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const newId=()=>'d'+Math.random().toString(36).slice(2,9);
let DEV=read('rubble-device'),slot=KEY,odd=false,spare=[];
const blank=i=>({name:'Player '+(i+1),nt:0,own:{},done:{},seen:{},paint:'red',coat:{},pt:0,dev:{}});
const tidy=s=>{const o={v:1,cur:Math.min(2,Math.max(0,s?.cur|0)),p:[]};for(let i=0;i<3;i++)o.p.push({...blank(i),...(s?.p?.[i]||{})});return o};
let state=tidy(null);
export const me=()=>state.p[state.cur];
const mine=()=>me().dev[DEV]??={n:0,e:0,s:{},b:{}};
export const ACH=[
  {id:'crunch',name:'First crunch',about:'Break your first piece of a building',pay:50,goal:1,of:'cells'},
  {id:'crew',name:'Wrecking crew',about:'Break 1,000 pieces',pay:100,goal:1000,of:'cells'},
  {id:'dozer',name:'Bulldozer',about:'Break 10,000 pieces',pay:400,goal:10000,of:'cells'},
  {id:'quake',name:'Walking earthquake',about:'Break 100,000 pieces',pay:2500,goal:100000,of:'cells'},
  {id:'timber',name:'Timber!',about:'Make a building topple',pay:100,goal:1,of:'falls'},
  {id:'lumber',name:'Lumberjack',about:'Topple 25 buildings',pay:300,goal:25,of:'falls'},
  {id:'domino',name:'Domino champion',about:'Topple 200 buildings',pay:1500,goal:200,of:'falls'},
  {id:'tall',name:'Skyscraper scraper',about:'Drop a piece of tower over 80 meters tall',pay:300,goal:80,of:'tallest',best:1,unit:' m'},
  {id:'chain',name:'Chain reaction',about:'Break 400 pieces in 3 seconds',pay:300,goal:400,of:'combo',best:1},
  {id:'cars',name:'Parking ticket',about:'Flatten 25 cars',pay:100,goal:25,of:'car'},
  {id:'jam',name:'No more traffic',about:'Flatten 300 cars',pay:600,goal:300,of:'car'},
  {id:'lights',name:'Lights out',about:'Knock over 100 street lamps',pay:150,goal:100,of:'lamp'},
  {id:'garden',name:'Terrible gardener',about:'Flatten 200 trees',pay:250,goal:200,of:'p_oak'},
  {id:'cloud',name:'Head in the clouds',about:'Fly 150 meters up',pay:100,goal:150,of:'high',best:1,unit:' m'},
  {id:'cannonball',name:'Cannonball',about:'Drop 100 meters and land on your feet',pay:200,goal:100,of:'drop',best:1,unit:' m'},
  {id:'pilot',name:'Frequent flyer',about:'Fly 10 kilometers',pay:300,goal:10,of:'fly',unit:' km'},
  {id:'road',name:'Road trip',about:'Drive 10 kilometers in any vehicle',pay:300,goal:10,of:'ride',unit:' km'},
  {id:'tour',name:'Sightseer',about:'Visit 12 neighborhoods',pay:200,goal:12,seen:'h'},
  {id:'map',name:'Knows every street',about:'Visit 81 neighborhoods, in any city',pay:2500,goal:81,seen:'h'},
  {id:'edge',name:'Edge of town',about:'Reach the very edge of the city',pay:150,goal:1,of:'edge'},
  {id:'mark',name:'Famous for a minute',about:'Wreck a landmark',pay:250,goal:1,of:'marks'},
  {id:'marks',name:'Not on the postcard',about:'Wreck 10 landmarks',pay:1500,goal:10,of:'marks'},
  {id:'half',name:'Bad neighbor',about:'Smash half of a neighborhood',pay:300,goal:1,of:'half'},
  {id:'flat',name:'Flat as a pancake',about:'Smash nine tenths of a neighborhood',pay:1000,goal:1,of:'flat'},
  {id:'buyer',name:'First customer',about:'Buy something in the shop',pay:50,goal:1,own:''},
  {id:'crewed',name:'Test driver',about:'Pilot four different mechs',pay:300,goal:4,seen:'m'},
  {id:'wheels',name:'Shape shifter',about:'Drive four different vehicles',pay:300,goal:4,seen:'v'},
  {id:'walk',name:'Stretch your legs',about:'Climb out and walk around',pay:50,goal:1,seen:'foot'},
  {id:'pests',name:'Pest control',about:'Bowl over 10 army guys',pay:100,goal:10,of:'army'},
  {id:'squad',name:'Is that all you’ve got?',about:'Bowl over 150 army guys',pay:500,goal:150,of:'army'},
  {id:'brigade',name:'One-mech army',about:'Bowl over 1,000 army guys',pay:2500,goal:1000,of:'army'},
  {id:'travel',name:'World tour',about:'Visit four different cities',pay:400,goal:4,seen:'c'},
  {id:'globe',name:'To the moon and back',about:'Visit all seven cities',pay:1000,goal:7,seen:'c'},
  {id:'ouch',name:'Ouch',about:'Flatten 30 cactuses in Desert City',pay:250,goal:30,of:'p_cactus'},
  {id:'totems',name:'Totem tumble',about:'Knock over 25 totem poles in Jungle City',pay:250,goal:25,of:'p_totem'},
  {id:'power',name:'Power cut',about:'Smash 40 solar panels on the Moon Base',pay:250,goal:40,of:'p_solar'},
  {id:'paddle',name:'Paddling pool',about:'Wade into the sea at the Beach',pay:100,goal:1,seen:'sea'},
  {id:'shade',name:'No more shade',about:'Flatten 60 sunshades at the Beach',pay:250,goal:60,of:'p_umbrella'},
  {id:'melt',name:'Meltdown',about:'Flatten 25 snowmen in Snow Town',pay:250,goal:25,of:'p_man'},
  {id:'ads',name:'Skip the ads',about:'Smash 50 billboards in Neon Night',pay:300,goal:50,of:'p_sign'},
  {id:'loaded',name:'Fully loaded',about:'Own every weapon in the shop',pay:3000,goal:33,own:'w'},
  {id:'recruit',name:'New recruit',about:'Buy a new mech',pay:250,goal:1,own:'k'},
  {id:'hangar',name:'Full house',about:'Own all three mechs from the shop',pay:2000,goal:3,own:'k'},
  {id:'rush',name:'Rush hour',about:'Stop 25 cars, buses and trucks while they are moving',pay:200,goal:25,of:'traffic'},
  {id:'bus',name:'Missed the bus',about:'Flatten 10 buses',pay:250,goal:10,of:'bus'},
  {id:'hen',name:'Feathers everywhere',about:'Surprise 15 chickens',pay:150,goal:15,of:'hen'},
  {id:'golden',name:'Golden goose chase',about:'Find a golden chicken',pay:500,goal:1,of:'goldhen'},
  {id:'tester',name:'Try everything',about:'Fire 10 different weapons',pay:300,goal:10,seen:'g'},
  {id:'expert',name:'Weapons expert',about:'Fire 30 different weapons',pay:1000,goal:30,seen:'g'}];
// Brick's weapons used to cost coins. They are free now, so those purchases stop counting and the coins come back by themselves.
const FREE=/^w[4-9]$/;
const PAY={arsenal:1000,...Object.fromEntries(ACH.map(a=>[a.id,a.pay]))},count=(o,k)=>Object.keys(o).filter(x=>x.startsWith(k)&&!FREE.test(x)).length;
export const value=(a,p=me())=>a.seen?count(p.seen,a.seen):'own' in a?count(p.own,a.own):Object.values(p.dev).reduce((t,d)=>a.best?Math.max(t,d.b?.[a.of]||0):t+(d.s?.[a.of]||0),0);
export const coins=(p=me())=>Math.max(0,Math.floor(Object.values(p.dev).reduce((t,d)=>t+(d.e||0),0)+Object.keys(p.done).reduce((t,k)=>t+(PAY[k]||0),0)-Object.entries(p.own).reduce((t,[k,x])=>t+(FREE.test(k)?0:x),0)));
let dirty=false;
export const earn=n=>{mine().e+=n;dirty=true},track=(k,n=1)=>{const s=mine().s;s[k]=(s[k]||0)+n;dirty=true},best=(k,v)=>{const b=mine().b;if(v>(b[k]||0)){b[k]=Math.round(v*10)/10;dirty=true}},see=k=>{if(!me().seen[k]){me().seen[k]=1;dirty=true;return true}return false};
export const owns=id=>id in me().own,buy=(id,price)=>{if(owns(id)||coins()<price)return false;me().own[id]=price;store();return true};
export const coat=(kind,p=me())=>kind==='brick'?p.paint:p.coat?.[kind]||'red';
export const paint=(id,kind='brick')=>{if(kind==='brick')me().paint=id;else me().coat={...me().coat,[kind]:id};me().pt=Date.now();store()},rename=n=>{me().name=n.slice(0,16)||me().name;me().nt=Date.now();store()};
export const players=()=>state.p,current=()=>state.cur,switchTo=i=>{store();state.cur=i;dirty=true;store()};
export function fresh(){const won=[];for(const a of ACH)if(!me().done[a.id]&&value(a)>=a.goal){me().done[a.id]=Date.now();won.push(a);dirty=true}return won}
export function store(){if(dirty||!read(slot)){mine().n++;dirty=false}const s=JSON.stringify(state);write(slot,s);if(!odd&&spare.length&&read(KEY)===s){for(const k of spare)try{localStorage.removeItem(k)}catch(e){}spare=[]}changed=true}
const merge=(a,b)=>{b=tidy(b);a.p.forEach((p,i)=>{const q=b.p[i];for(const k in q.own)p.own[k]=k in p.own?Math.min(p.own[k],q.own[k]):q.own[k];for(const k in q.done)p.done[k]=Math.min(p.done[k]||9e15,q.done[k]);for(const k in q.seen)p.seen[k]=1;if(q.nt>p.nt){p.nt=q.nt;p.name=q.name}if(q.pt>p.pt){p.pt=q.pt;p.paint=q.paint;p.coat={...q.coat}}for(const d in q.dev)if(!p.dev[d]||q.dev[d].n>p.dev[d].n)p.dev[d]=q.dev[d]})};
// Safari once handed back an empty save although the real one was still on the disk, and the game wrote a blank one over it.
// So: a device that has played before but finds no save never touches the main slot. It counts as a new device and saves next to it,
// and the next time the main save can be read the two are added together.
{const open=k=>{try{const s=JSON.parse(read(k));return s?.p?s:null}catch(e){return null}},main=open(KEY);
  try{spare=Object.keys(localStorage).filter(k=>k.startsWith(KEY+'-'))}catch(e){}
  if(main)state=tidy(main);for(const k of spare){const s=open(k);if(s){merge(state,s);if(!main)state.cur=tidy(s).cur}}
  if(main&&spare.length)dirty=true;
  if(!DEV){DEV=newId();write('rubble-device',DEV);if(!main)write(KEY,JSON.stringify(state))}
  else if(!main){odd=true;DEV=newId();slot=KEY+'-'+DEV}}
// ---------- the private store ----------
let ref=null,busy=false,changed=false;export let where='this device';let told=()=>{};export const onLoad=f=>{told=f};
export async function sync(){ // read first, always; add what the other device did; then save the two together
  if(!ref||busy)return;busy=true;try{const s=await ref.get();if(!s.exists&&s.metadata?.fromCache)return;const was=JSON.stringify(state.p);if(s.exists)merge(state,JSON.parse(s.data().save));if(JSON.stringify(state.p)!==was){write(slot,JSON.stringify(state));told()}if(s.metadata?.fromCache)return;const now=JSON.stringify({v:1,p:state.p});if(!s.exists||s.data().save!==now)await ref.set({save:now});changed=false;where='your account'}catch(e){console.warn('save',e?.message)}finally{busy=false}}
(async()=>{try{const [db,user]=await Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user')]);if(!db||!user)return;const id=await user.id();if(!id)return;ref=db.doc('data/users/'+id+'/rubble');await sync();setInterval(()=>{if(changed)sync()},25000)}catch(e){}})();
