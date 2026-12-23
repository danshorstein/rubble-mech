// Ties it together: start-up, camera, controls, quality and the speed readout.
import {THREE,V,clamp,lerp,smooth,TAU,Q,LEVELS,U,SUN,TOWN,TEX,load,onProgress,phone,STREET,PITCH} from './core.js';
import {City} from './city.js';import {Fx} from './fx.js';import {Street} from './street.js';import {Mech,CREW} from './mech.js';import {Army} from './army.js';import {Weapons,NAMES,WAIT} from './weapons.js';import {Sound} from './sound.js';import {Post} from './post.js';
import * as Save from './save.js';import * as Shop from './shop.js';import {MARKS} from './city.js';import {LIST,TI,depth} from './themes.js';
const $=i=>document.getElementById(i),qs=new URLSearchParams(location.search);let touch=phone;document.body.classList.toggle('touch',touch);
const say=(t,bad)=>{$('note').textContent=t;$('note').classList.toggle('bad',!!bad)};
let saved=null;try{saved=localStorage.getItem('rubble-quality')}catch(e){}const pick0=qs.get('q')||saved;if(LEVELS[pick0]){Object.assign(Q,LEVELS[pick0]);Q.name=pick0}
const cv=$('cv');let R;
try{R=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',stencil:false,alpha:false})}catch(e){say('This browser could not start 3D graphics. Try Safari or Chrome with everything up to date.',true);throw e}
R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;R.shadowMap.enabled=true;R.shadowMap.type=THREE.BasicShadowMap;R.info.autoReset=false;
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();G.lost=true;$('start').hidden=false;say('The graphics chip ran out of memory and stopped the picture. Reload the page and choose Low.',true)});
const G=window.game={playing:false,lost:false,time:0};G.over=false;const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(66,1,.5,TOWN.range),post=new Post(R),sfx=new Sound();sfx.cam=cam;
const sun=new THREE.DirectionalLight(new THREE.Color(...TOWN.sun),TOWN.bright);scene.add(sun,sun.target);sun.castShadow=true;
let city,fx,street,mech,guns,army,pilot,lastMech,near=null,scale=1;const garage=[];

// ---------- size, quality, pace ----------
const STEPS=[1,.8,.62];let step=0,late=0,held=0,calm=5,lastStep=0,capped=false;
function fit(){const w=innerWidth,h=innerHeight,full=Math.min(devicePixelRatio||1,2),px=Math.min(Q.px,w*h*full*full)*STEPS[step],k=Math.min(full,Math.sqrt(px/(w*h))),out=Math.min(full,Math.max(k,1));R.setPixelRatio(1);R.setSize(Math.round(w*out),Math.round(h*out),false);cv.style.width=w+'px';cv.style.height=h+'px';scale=k/full;post.size(Math.round(w*k),Math.round(h*k));cam.aspect=w/h}
function shadows(){const s=sun.shadow;s.map?.dispose();s.map=null;s.mapSize.set(Q.shadow,Q.shadow);const c=s.camera;c.left=c.bottom=-Q.range;c.right=c.top=Q.range;c.near=1;c.far=420;c.updateProjectionMatrix();s.bias=0;s.normalBias=.06;U.uRange.value=Q.range}
function quality(n,keep=true){Object.assign(Q,LEVELS[n]);Q.name=n;step=0;held=late=0;capped=false;if(keep)try{localStorage.setItem('rubble-quality',n)}catch(e){}scene.traverse(o=>{if(o.material)o.material.needsUpdate=true});shadows();fit();if(city)city.dirty=true;for(const b of document.querySelectorAll('[data-q]'))b.setAttribute('aria-pressed',b.dataset.q===n)}
function pace(ms){held+=ms/1000;late=lerp(late,ms>19?1:0,.05);if(G.fixed||held<1.2||document.hidden)return;
  if(late>.3&&step<2&&!capped){if(step<lastStep&&held<4)calm=Math.min(calm*2,40);lastStep=step;step++;held=late=0;fit()}
  else if(late>.9&&step===2&&!capped&&held>3){const s=stat.recent.slice(-60).sort((a,b)=>a-b),mid=s[s.length>>1];if(mid>31.5&&mid<35.2&&s[6]>30){capped=true;step=0;held=late=0;fit()}} // the phone itself is holding us to 30
  else if(late<.04&&step>0&&held>calm){lastStep=step;step--;held=late=0;fit()}}
const stat=G.stat={recent:[],all:0,n:0,slow:0,worst:0,worst5:0,at:0,fall:0,fallN:0,play:0,tris:0,calls:0};
function measure(ms){const s=stat;s.recent.push(ms);if(s.recent.length>180)s.recent.shift();if(!G.playing)return;s.play+=ms/1000;s.all+=ms;s.n++;if(s.play>3&&ms>s.worst){s.worst=ms;s.worstAt=s.play}if(s.play>3&&ms>50)s.slow++;if(city.sections.length){s.fall+=ms;s.fallN++}
  s.at-=ms;if(s.at<0){s.at=500;const a=s.recent.slice(-90),avg=a.reduce((x,y)=>x+y,0)/a.length,mx=Math.max(...a);$('fps').textContent=Math.round(1000/avg)+' fps';$('more').textContent=`now ${mx.toFixed(0)} ms, worst ever ${s.worst.toFixed(0)} ms at ${Math.floor((s.worstAt||0)/60)}:${String(Math.floor((s.worstAt||0)%60)).padStart(2,'0')}, over 50 ms: ${s.slow}\nwhole run ${(1000*s.n/s.all).toFixed(0)} fps, towers falling ${s.fallN?(1000*s.fallN/s.fall).toFixed(0)+' fps':'none yet'}\n${Q.name}, sharpness ${Math.round(scale*100)}%${capped?', phone capped at 30':''}, ${(s.tris/1e6).toFixed(2)}M triangles, ${s.calls} draws, ${Math.floor(s.play/60)}:${String(Math.floor(s.play%60)).padStart(2,'0')}`}}

// ---------- controls ----------
const keys={};let yaw=0,pitch=.08,sx=0,sy=0,stickId=null,aimId=null,ax0=0,ay0=0,fireMouse=false,fireId=null,runOn=false,jumpId=null,tapped=-9,locked=false,zoom=0,zoomOn=false;G.bot=null;
const turn=(dx,dy,k)=>{const q=cam.fov/66;yaw-=dx*k*q;pitch=clamp(pitch-dy*k*.92*q,-.6,1.15)};
function choose(i){if(mech.human||i<0||i>=mech.guns.length)return;mech.slot=mech.guns[i];guns.heat=0;bar()}
const cycle=d=>mech.human||choose((mech.guns.indexOf(mech.slot)+d+mech.guns.length)%mech.guns.length);
function morph(){if(mech.morph()){guns.board();if(mech.veh)Save.see('v'+mech.kind);bar()}}
// ---------- climbing out, and into another machine ----------
const falling=[];
function use(m){mech.solidLook(1);mech.active=false;mech.still=0;mech=m;m.active=true;m.still=0;m.dash=0;pilot.root.visible=m===pilot;if(m!==pilot){lastMech=m;Save.see('m'+m.kind)}near=null;guns.board(m);zoomOn=false;peak=m.pos.y;air=false;bar()}
function swap(){
  if(mech===pilot){if(near){const m=near;use(m);sfx.play('clank',m.pos,5);sfx.play('groan',m.pos,-2,2.2);fx.quake(m.pos,.2)}return}
  const m=mech,reach=(m.veh?m.r.wide+.8:3.4)*m.k+1.5;let spot=m.pos.clone();for(let i=0;i<8;i++){const a=yaw+Math.PI/2+i*TAU/8,q=m.pos.clone().add(V(Math.sin(a)*reach,0,Math.cos(a)*reach));if(!city.solid(q.clone().setY(q.y+1))&&!city.solid(q.clone().setY(q.y+2.5))){spot=q;break}}
  m.fly=false;pilot.pos.copy(spot).y+=.5;pilot.vel.set(0,0,0);pilot.grounded=false;pilot.face=pilot.aim=pilot.hipYaw=yaw;use(pilot);Save.see('foot');sfx.play('clank',spot,2,.8);pitch=clamp(pitch,-.1,.25);
  falling.length=0;let wait=.6;for(const o of garage)if(o!==m&&o.pos.distanceTo(pilot.pos)>75){falling.push([o,wait]);wait+=.7}} // machines left far away are dropped in close by
function airDrop(o,round=pilot.pos){for(let n=0;n<70;n++){const a=yaw+Math.PI+(Math.random()*2-1)*(.5+n*.06),d=18+n*.55,q=V(round.x+Math.sin(a)*d,0,round.z+Math.cos(a)*d);if(Math.abs(q.x)>city.nx*2-4||Math.abs(q.z)>city.nz*2-4||city.solidNear(q,4.2*o.k,60)||n<45&&depth(q.x,q.z)>0)continue;if(garage.some(m=>m!==o&&Math.hypot(m.pos.x-q.x,m.pos.z-q.z)<4.5*(m.k+o.k)))continue;if(o.veh&&o.steady)o.morph();o.pos.copy(q).y=150;o.vel.set(0,-55,0);o.grounded=false;o.still=0;o.active=false;sfx.play('rocket',q.setY(30),8,.5);return true}return false}
function take(kind){const m=garage.find(x=>x.kind===kind);if(m===lastMech&&mech===m)return;const from=mech===pilot?lastMech:mech,a=from.pos.clone(),b=m.pos.clone();if(from.veh&&from.steady)from.morph();if(m.veh&&m.steady)m.morph();m.pos.copy(mech.pos);from.pos.copy(m===from?mech.pos:b);for(const o of[m,from]){o.vel.set(0,0,0);o.still=0;o.root.position.copy(o.pos)}m.grounded=from.grounded=false;m.aim=m.face=from.aim;use(m);anchor.copy(m.pos)}
const tapJump=()=>{const t=performance.now();if(t-tapped<380){mech.lift();tapped=-9999}else tapped=t};
const ICON=Shop.ICON;
function bar(){const foot=mech.human;document.body.classList.toggle('foot',foot);if(foot){$('bar').innerHTML='';$('gun').textContent='';return}$('bar').innerHTML=mech.guns.map((g,i)=>`<button type="button" data-i="${i}" aria-label="${NAMES[g]}" aria-pressed="${g===mech.slot}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[g]}"/></svg><i></i></button>`).join('');$('gun').textContent=NAMES[mech.slot];$('morph').firstChild.textContent=mech.veh?'Stand up':mech.r.title;document.body.classList.toggle('bike',mech.veh);document.body.classList.toggle('many',mech.guns.length>5);document.body.classList.toggle('lots',mech.guns.length>10)}
addEventListener('keydown',e=>{if(!G.playing)return;if(/^(Arrow|Space|Tab)/.test(e.code))e.preventDefault();if(e.repeat)return;keys[e.code]=1;if(/^Digit[0-9]$/.test(e.code))choose((+e.code[5]+9)%10);if(e.code==='Minus')choose(10);if(e.code==='Equal')choose(11);if(e.code==='KeyE')swap();if(e.code==='KeyV')morph();if(e.code==='KeyQ')cycle(1);if(e.code==='Space')tapJump();if(e.code==='KeyT')$('read').classList.toggle('open');if(e.code==='KeyP'||e.code==='Escape')pause()});
addEventListener('keyup',e=>{keys[e.code]=0});
const release=()=>{for(const k in keys)keys[k]=0;fireMouse=zoomOn=false;fireId=stickId=aimId=jumpId=null;sx=sy=0;$('stick').classList.remove('on');$('fire').classList.remove('dn')};
addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(G.playing)pause()}});addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{const was=locked;locked=document.pointerLockElement===cv;if(was&&!locked&&G.playing&&!touch)pause()});
const lock=()=>{if(touch||!cv.requestPointerLock)return;try{const p=cv.requestPointerLock();p?.catch?.(()=>{})}catch(e){}};
let ox=0,oy=0;const drag=e=>{const dx=e.clientX-ox,dy=e.clientY-oy,d=Math.hypot(dx,dy)||1,m=Math.min(d,48);sx=dx/d*m/48;sy=-dy/d*m/48;$('knob').style.transform=`translate(${dx/d*m}px,${dy/d*m}px)`};
cv.addEventListener('pointerdown',e=>{if(!G.playing)return;e.preventDefault();if(e.pointerType==='touch'){if(!touch){touch=true;document.body.classList.add('touch')}
    if(e.clientX<innerWidth*.45&&stickId===null){stickId=e.pointerId;ox=e.clientX;oy=e.clientY;const s=$('stick');s.style.left=ox+'px';s.style.top=oy+'px';s.classList.add('on');drag(e)}else if(aimId===null){aimId=e.pointerId;ax0=e.clientX;ay0=e.clientY}}
  else{if(!locked)lock();if(e.button===0)fireMouse=true;if(e.button===2)zoomOn=true}});
addEventListener('pointermove',e=>{if(!G.playing)return;if(e.pointerType==='touch'){if(e.pointerId===stickId)drag(e);else if(e.pointerId===aimId){turn(e.clientX-ax0,e.clientY-ay0,.0056);ax0=e.clientX;ay0=e.clientY}}else if(locked||e.buttons)turn(clamp(e.movementX||0,-150,150),clamp(e.movementY||0,-150,150),locked?.0022:.004)});
const up=e=>{if(e.pointerType!=='touch'){fireMouse=false;zoomOn=false}if(e.pointerId===stickId){stickId=null;sx=sy=0;$('stick').classList.remove('on')}if(e.pointerId===aimId)aimId=null;if(e.pointerId===fireId){fireId=null;$('fire').classList.remove('dn')}if(e.pointerId===jumpId){jumpId=null;$('jump').classList.remove('dn')}};
addEventListener('pointerup',up);addEventListener('pointercancel',up);
$('fire').addEventListener('pointerdown',e=>{e.preventDefault();fireId=e.pointerId;$('fire').classList.add('dn');if(aimId===null){aimId=e.pointerId;ax0=e.clientX;ay0=e.clientY}});
$('jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpId=e.pointerId;$('jump').classList.add('dn');
  if(mech.airborne){if(stickId===null){stickId=e.pointerId;ox=e.clientX;oy=e.clientY;sx=sy=0}}else tapJump()}); // in the air this is Up, under the left thumb: hold to climb, slide to steer
$('run').addEventListener('pointerdown',e=>{e.preventDefault();runOn=!runOn;$('run').setAttribute('aria-pressed',runOn)});
$('morph').addEventListener('pointerdown',e=>{e.preventDefault();morph()});$('out').addEventListener('pointerdown',e=>{e.preventDefault();swap()});$('fly').addEventListener('pointerdown',e=>{e.preventDefault();mech.lift()});
$('bar').addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(b){e.preventDefault();choose(+b.dataset.i)}});addEventListener('wheel',e=>{if(G.playing&&Math.abs(e.deltaY)>8&&G.time-(cycle.t||0)>.12){cycle.t=G.time;cycle(e.deltaY>0?1:-1)}},{passive:true});
for(const t of['touchstart','touchmove','gesturestart','dblclick'])document.addEventListener(t,e=>{if(G.playing&&e.cancelable&&!e.target.closest('#read,#pause'))e.preventDefault()},{passive:false});
$('read').addEventListener('click',()=>$('read').classList.toggle('open'));$('pause').addEventListener('click',()=>pause());
for(const b of document.querySelectorAll('[data-q]'))b.addEventListener('click',()=>quality(b.dataset.q));
$('sound').addEventListener('click',()=>{sfx.mute(!sfx.on);$('sound').textContent=sfx.on?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',sfx.on)});
$('fresh').addEventListener('click',()=>{Save.store();location.reload()});addEventListener('pagehide',()=>Save.store());document.addEventListener('visibilitychange',()=>{if(document.hidden){Save.store();Save.sync()}});
// ---------- players, coins, good news ----------
const num=n=>Math.floor(n).toLocaleString('en-US');
function travel(t){if(t===TOWN||G.off)return;G.off=true;Save.store();Save.sync();try{localStorage.setItem('rubble-city',t.id);sessionStorage.setItem('rubble-ride',lastMech.kind)}catch(e){}for(const b of $('towns').children)b.setAttribute('aria-pressed',b.textContent===t.name);$('go').disabled=true;$('go').textContent='Off to '+t.name;setTimeout(()=>location.reload(),250)}
function menu(){if(!G.ready||G.off)return;$('towns').hidden=false;$('towns').replaceChildren(...LIST.map(t=>{const b=document.createElement('button');b.type='button';b.textContent=t.name;b.title=t.about;b.setAttribute('aria-pressed',t===TOWN);b.onclick=()=>travel(t);return b}));$('mechs').hidden=false;$('mechs').replaceChildren(...garage.map(m=>{const b=document.createElement('button');b.type='button';b.textContent=CREW[m.kind].name;b.setAttribute('aria-pressed',m===lastMech);b.onclick=()=>{take(m.kind);$('about').textContent=CREW[m.kind].about;menu()};return b}));$('about').textContent=CREW[lastMech.kind].about;$('guys').textContent=army.on?'Army guys on':'Army guys off';$('guys').setAttribute('aria-pressed',army.on);$('store').hidden=false;$('have').textContent=num(Save.coins());$('who').replaceChildren(...Save.players().map((p,i)=>{const b=document.createElement('button');b.type='button';b.textContent=p.name;b.setAttribute('aria-pressed',i===Save.current());b.onclick=()=>{if(i===Save.current())return;$('naming').hidden=true;Save.switchTo(i);wear();rearm();menu()};return b}));const r=document.createElement('button');r.type='button';r.textContent='Rename';r.className='plain';r.onclick=()=>{$('naming').hidden=!$('naming').hidden;$('nick').value=Save.me().name;if(!$('naming').hidden)$('nick').focus()};$('who').append(r)}
$('naming').addEventListener('submit',e=>{e.preventDefault();Save.rename($('nick').value.trim());$('naming').hidden=true;$('nick').blur();menu()});$('store').addEventListener('click',()=>{if(G.ready)Shop.open()});
const wear=id=>{for(const m of garage)m.paint(Shop.PAINTS[id&&m===lastMech?id:Save.coat(m.kind)]||Shop.PAINTS.red)};
$('guys').addEventListener('click',()=>{if(!G.ready)return;army.on=!army.on;try{localStorage.setItem('rubble-army',army.on?'on':'off')}catch(e){}if(!army.on)army.clear();menu()});
function rearm(){for(const m of garage){const l=Shop.guns(m.kind),v=m.veh;if(v)m.other[0]=l;else m.guns=l;const s=v?m.other[1]:m.slot;if(!l.includes(s)){if(v)m.other[1]=l[0];else m.slot=l[0]}}bar()}
const line=[];let shown=0;function toast(big,small){line.push([big,small]);if(shown<2)nextToast()}
function nextToast(){const t=line.shift();if(!t)return;shown++;const p=document.createElement('p'),s=document.createElement('small');p.textContent=t[0];s.textContent=t[1];p.append(s);$('toasts').append(p);setTimeout(()=>{p.remove();shown--;nextToast()},4000)}
const won=a=>{toast(a.name,a.about+'. +'+a.pay+' coins');sfx.play('clank',cam.position,6,1.5)};
function dropIn(h){const c=city,b=h.blocks[h.blocks.length>>1];if(mech===pilot)use(lastMech);falling.length=0;army.clear();if(mech.veh)mech.morph();mech.pos.set(c.wx(STREET+b.bx*PITCH-3),90,c.wz(STREET+b.bz*PITCH+4));mech.vel.set(0,0,0);mech.grounded=false;mech.fly=false;peak=90;anchor.copy(mech.pos);start()}
let peak=0,air=false,hood=null,run3=[],look2=0,lastP=V(),flown=0;
function hooks(){city.onKill=b=>{Save.earn(.25);kills++;if(b.mark&&!b.told&&b.left<b.cells*.45){b.told=true;Save.track('marks');Save.earn(200);toast('You wrecked '+MARKS[b.mark]+'!','+200 coins')}};city.onFall=(p,n,h)=>{Save.track('falls');Save.best('tallest',h);Save.earn(5+n*.05)};army.onDown=()=>{Save.track('army');Save.earn(2)};street.onSmash=k=>{Save.track(k);if(k==='p_palm'||k==='p_pine')Save.track('p_oak');Save.earn(k==='car'?3:1)}}
let kills=0;function news(dt){
  const p=mech.pos;if(!mech.grounded){peak=Math.max(peak,p.y);air=true;if(!mech.human)Save.best('high',p.y)}else{if(air&&!mech.veh&&!mech.human)Save.best('drop',peak-p.y);air=false;peak=p.y}
  const d=Math.hypot(p.x-lastP.x,p.z-lastP.z);if(d<8){if(mech.airborne)Save.track('fly',d/1000);else if(mech.veh)Save.track('ride',d/1000)}lastP.copy(p);
  look2-=dt;if(look2>0)return;look2=.25;if(kills)Save.track('cells',kills);run3.push(kills);kills=0;if(run3.length>12)run3.shift();Save.best('combo',run3.reduce((a,b)=>a+b,0));
  if(Math.max(Math.abs(p.x),Math.abs(p.z))>city.nx*2-12){if(Save.see('edge'))Save.track('edge')}
  const h=city.hoodAt(p.x,p.z);if(h!==hood){hood=h;Save.see('h'+(TI?TI+'_':'')+h.id);if(TOWN.sea&&mech.grounded&&depth(p.x,p.z)>1)Save.see('sea')}for(const q of new Set([h,...[[60,0],[-60,0],[0,60],[0,-60]].map(o=>city.hoodAt(p.x+o[0],p.z+o[1]))])){const f=q.gone/(q.total||1),s=q.step||0,n=f>=.9?3:f>=.5?2:f>=.25?1:0;if(n>s){q.step=n;const c=[0,100,300,1000][n];Save.earn(c);if(n===2)Save.track('half');if(n===3)Save.track('flat');toast(q.name+[' is a quarter smashed',' is half smashed',' is flat'][n-1],'+'+num(c)+' coins')}}
  const pc=100*h.gone/(h.total||1);$('place').textContent=h.name+(pc>=.1?', '+(pc<10?pc.toFixed(1):Math.round(pc))+'% smashed':'');$('cash').textContent=num(Save.coins());for(const a of Save.fresh())won(a);
  if((stored+=.25)>8){stored=0;Save.store()}}
let stored=0;Save.onLoad(()=>{if(!G.ready)return;wear();rearm();menu();if(!$('shop').hidden)Shop.draw()});
function pause(){if(!G.playing)return;G.playing=false;Save.store();Save.sync();menu();$('fresh').hidden=false;$('fresh').textContent='Rebuild '+TOWN.name;release();sfx.hush(true);$('start').hidden=false;$('go').textContent='Keep smashing';document.body.classList.remove('play');if(document.pointerLockElement)document.exitPointerLock()}
$('go').addEventListener('click',()=>start());
function start(){if(!G.ready||G.lost)return;sfx.start();sfx.hush(false);lock();G.playing=true;cam.clearViewOffset();cam.a=0;$('start').hidden=true;document.body.classList.add('play');late=held=0;last=performance.now()}

// ---------- the camera ----------
const EYE=[13.5,18,25,2.2],TALL=[14.5,21,27,2.2],eye=EYE.slice(),anchor=V(),eul=new THREE.Euler(0,0,0,'YXZ'),qa=new THREE.Quaternion();let dist=25,fov=66,ck=1;G.inside=0;
const lookQ=()=>qa.setFromEuler(eul.set(pitch,yaw,0,'YXZ'));
function view(dt){
  const foot=mech.human,goal=mech.veh?mech.r.eye:mech.kind==='titan'?TALL:EYE,k=1-Math.exp(-dt*4);ck=lerp(ck,foot?.2:mech.k,1-Math.exp(-dt*5));const c=ck;for(let i=0;i<4;i++)eye[i]=lerp(eye[i],goal[i],k);const lag=anchor.distanceTo(mech.pos);if(lag<.35*mech.k+mech.vel.length()*dt*1.5)anchor.copy(mech.pos);else anchor.lerp(mech.pos,1-Math.exp(-dt*9));
  const q=lookQ().clone(),lx=V(1,0,0).applyQuaternion(q),lz=V(0,0,1).applyQuaternion(q),chest=anchor.clone(),piv=anchor.clone().addScaledVector(lx,foot?.55:eye[3]*c);chest.y+=foot?1.7:eye[0]*c;piv.y+=foot?2.1:eye[1]*c;if(city.solid(chest)){const o=mech.pos.clone().sub(anchor);chest.add(o);piv.add(o)}if(mech.veh&&city.solid(chest))chest.copy(mech.pos).add(V(0,4*c,0));
  const tall=Math.max(1,Math.min(1.35,1.15/cam.aspect)),way=piv.addScaledVector(lz,(foot?25:eye[2])*c*tall).sub(chest),full=way.length(),dir=way.normalize(),side=dir.clone().cross(V(0,1,0)).normalize(),upv=side.clone().cross(dir);let open=full;
  const w6=Math.min(1.6,2*c);for(const [a,b] of[[0,0],[w6,0],[-w6,0],[0,w6],[0,-w6]]){const s=chest.clone().addScaledVector(side,a).addScaledVector(upv,b);if((a||b)&&city.solid(s))continue;open=Math.min(open,city.ray(s.y+dir.y*full>.3?s:chest,dir,full+1))}
  const room=clamp(open-Math.min(1,c*1.4),.4,60);dist=room<dist?room:lerp(dist,room,1-Math.exp(-dt*3.5));const p=chest.clone().addScaledVector(dir,dist);p.y=Math.max(p.y,foot?.6:1.2);if(city.solid(p))p.copy(chest);for(let i=0;i<8&&city.solid(p);i++)p.y=chest.y-1.5*c*(i+1);if(city.solid(p))G.inside++;
  let see=foot?1:smooth(4*c,13*c,dist)*.85+.15;if(see>.98)see=1;mech.solidLook(see);const s=fx.shake*fx.shake*.35,t=G.time;cam.position.copy(p);cam.quaternion.copy(q).multiply(qa.setFromEuler(eul.set(Math.sin(t*47)*.022*s,Math.sin(t*39+2)*.018*s,Math.sin(t*31+4)*.022*s,'YXZ')));
  const f=lerp(fov,30,zoom),wide=cam.aspect<1?Math.max(f,Math.min(88,2*Math.atan(Math.tan(24*Math.PI/180)/cam.aspect)*180/Math.PI)):f;if(Math.abs(cam.fov-wide)>.01||cam.a!==cam.aspect){cam.fov=wide;cam.a=cam.aspect;cam.updateProjectionMatrix()}
}
function poster(){cam.clearViewOffset();const a=.2+Math.sin(G.idle*.16)*.12,kk=mech.human?.2:mech.k,at=mech.pos.clone().add(V(0,9*kk,0)),d=V(Math.sin(a),-.05,-Math.cos(a)).normalize(),thin=cam.aspect<1;cam.fov=thin?58:46;cam.updateProjectionMatrix();cam.position.copy(at).addScaledVector(d,Math.min((thin?31:27)*kk,city.ray(at,d,60)));cam.position.y=Math.max(cam.position.y,1.6);cam.lookAt(at);if(thin)cam.rotateX(-.16);else cam.setViewOffset(innerWidth,innerHeight,innerWidth*($('shop').hidden?-.2:.2),0,innerWidth,innerHeight)}
const sunSpot=V();function aimSun(){const c=U.uNear.value.copy(mech.pos);const f=V(0,0,-1).applyQuaternion(cam.quaternion).setY(0).normalize();c.addScaledVector(f,Q.range*(mech.human?.15:.42));const g=Q.range*2/Q.shadow*4;c.x=Math.round(c.x/g)*g;c.z=Math.round(c.z/g)*g;c.y=0;sun.target.position.copy(c).setY(14);sun.position.copy(sun.target.position).addScaledVector(SUN,210)}

// ---------- every frame ----------
const target=V();
function tick(dt){
  G.time+=dt;U.uTime.value=G.time;let x=0,y=0,fire=false,run=false,jump=false;const b=G.bot;
  if(b){[x,y]=b.w||[0,0];fire=!!b.fire;run=!!b.run;jump=!!b.jump}else{x=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+sx;y=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+sy;run=!!(keys.ShiftLeft||keys.ShiftRight)||runOn;jump=!!keys.Space||jumpId!==null;fire=(fireMouse&&(locked||touch||!document.pointerLockElement))||fireId!==null||!!keys.KeyF}
  const wish=V(x,0,-y).applyAxisAngle(V(0,1,0),yaw);if(wish.length()>1)wish.normalize();if(wish.length()<.12)wish.set(0,0,0);
  const d=V(0,0,-1).applyQuaternion(lookQ());mech.look=d.clone();const from=cam.position.clone().addScaledVector(d,dist*.9);target.copy(from).addScaledVector(d,city.ray(from,d,320));
  for(let i=falling.length-1;i>=0;i--)if((falling[i][1]-=dt)<=0)airDrop(falling.splice(i,1)[0][0]);
  mech.tick(dt,wish,run,jump,target);if(mech.human&&mech.vel.y<-15)mech.vel.y=-15;for(const m of garage)if(m!==mech)m.tick(dt,wish,false,false,target);for(const h of['engine','motor','jet','treads'])if(h!==mech.hum)sfx.loop(h,-80);if(mech.human){near=null;let best=5;for(const m of garage){const l=Math.hypot(m.pos.x-mech.pos.x,m.pos.z-mech.pos.z)-(m.veh?m.r.wide:3.2)*m.k;if(l<best&&m.grounded&&m.steady&&Math.abs(m.pos.y-mech.pos.y)<6){best=l;near=m}}fire=false}
  guns.tick(dt,fire&&mech.steady,target);army.tick(dt,mech,yaw,cam);city.tick(dt);fx.tick(dt);
  const fast=run&&wish.lengthSq()>0;fov=lerp(fov,fast&&!mech.human?(mech.veh?78:70):66,Math.min(1,dt*4));zoom=lerp(zoom,zoomOn?1:0,1-Math.exp(-dt*12));view(dt);
  news(dt);if(fire&&mech.steady)Save.see('g'+mech.slot);
  const now=mech.guns;for(let i=0;i<now.length;i++){const e=$('bar').children[i]?.lastChild;if(e){const c=WAIT[now[i]]>.4?guns.cool[now[i]]/WAIT[now[i]]:0;e.style.transform=`scaleY(${c.toFixed(2)})`}}
  const say2=mech.human?(near?(touch?'':'Press E to climb into '+near.crew.name):touch?'Walk up to a mech':'Walk up to a mech, then press E'):!Save.me().seen.foot&&stat.play>25&&stat.play<34?(touch?'Tap Get out to try another mech':'Press E to climb out and try another mech'):'';if(say2!==G.hint){G.hint=say2;$('hint').textContent=say2}const can=!mech.human||!!near;if(can!==G.can||mech.human!==G.wasFoot){G.can=can;G.wasFoot=mech.human;$('out').hidden=!can;$('out').firstChild.textContent=mech.human?'Get in':'Get out'}for(const m of garage)m.root.visible=m===mech||(m.pos.distanceToSquared(mech.pos)<260*260&&Math.hypot(m.pos.x-cam.position.x,m.pos.z-cam.position.z)>(m.veh?m.r.wide+2:6)*m.k);
  const fl=mech.airborne;if(fl!==G.fl){G.fl=fl;document.body.classList.toggle('fly',fl);$('fly').setAttribute('aria-pressed',fl);$('jump').firstChild.textContent=fl?'Up':'Jump'}
}
let last=0,quiet=0;G.idle=0;
function render(){cam.updateMatrixWorld();aimSun();city.draw(cam);city.casters(U.uNear.value);R.info.reset();post.draw(scene,cam,G.time);stat.tris=R.info.render.triangles;stat.calls=R.info.render.calls}
G.tickOnly=tick;G.step=(n,dt=1/60)=>{for(let i=0;i<n;i++)tick(dt);render()};G.render=render;
function frame(now){requestAnimationFrame(frame);if(G.lost||G.hold)return;const ms=Math.min(now-last,400);last=now;if(ms<=0)return;
  if(G.playing){if(G.demo)G.demo();measure(ms);pace(ms);const real=Math.min(ms/1000,.1);const n=real>.034?2:1;for(let i=0;i<n;i++)tick(real/n)}
  else{G.idle+=ms/1000;if(!G.over&&(quiet+=ms)<30&&!phone)return;quiet=0;if(!G.over){poster();U.uTime.value+=0}}
  render()}
addEventListener('resize',()=>{if(G.ready)fit()});

(async()=>{
  onProgress(p=>{$('load').style.transform=`scaleX(${p*.9})`});await load();const soon=()=>new Promise(r=>setTimeout(r,20));await soon();
  const pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromEquirectangular(TEX.env).texture;scene.environmentIntensity=TOWN.amb;TEX.env.dispose();pm.dispose();
  fx=new Fx(scene,sfx);city=new City(scene);city.fx=fx;fx.city=city;fx.cam=cam;city.generate(36,+(qs.get('town')||TOWN.seed));await soon();street=new Street(scene,city,fx);fx.street=street;const home=city.blocks[TOWN.home[1]*36+TOWN.home[0]];
  for(const k of['brick','zip','titan','hawk'])garage.push(new Mech(scene,city,fx,sfx,k));pilot=new Mech(scene,city,fx,sfx,'pilot');pilot.paint();pilot.root.visible=pilot.active=false;for(const m of[...garage,pilot]){m.others=garage;m.active=false}mech=lastMech=garage[0];mech.active=true;army=street.army=new Army(scene,city,fx,sfx);try{army.on=localStorage.getItem('rubble-army')!=='off'}catch(e){}
  mech.pos.set(city.wx(STREET+home.bx*PITCH-3),0,city.wz(STREET+home.bz*PITCH+4));yaw=TOWN.look;anchor.copy(mech.pos);[[-5,44],[3,64],[-4,84]].forEach((o,i)=>{const m=garage[i+1];m.pos.copy(mech.pos).add(V(o[0],0,o[1]));m.paint()});guns=new Weapons(scene,city,fx,sfx,mech);guns.shout=t=>toast(t,'Nice shot');for(const [k,f] of[['mech',()=>mech],['lastMech',()=>lastMech],['near',()=>near]])Object.defineProperty(G,k,{get:f});Object.assign(G,{garage,pilot,army,swap,take,airDrop,city,fx,street,guns,cam,scene,R,sfx,post,Q,U,view:()=>({yaw,pitch}),look(y,p){yaw=y;pitch=p},quality,fit,morph,choose,sun,V,THREE});
  Object.assign(G,{wear,rearm,menu,dropIn,toast,Save,Shop});Shop.setup(G,won);hooks();lastP.copy(mech.pos);Save.see('mbrick');Save.see('c'+TOWN.id);wear();rearm();quality(Q.name,false);mech.tick(1/60,V(),false,false,mech.pos.clone().add(V(0,11,-60)));mech.root.updateMatrixWorld(true);for(const m of garage)if(m!==mech)for(let i=0;i<3;i++)m.tick(1/60,V(),false,false,V());pilot.tick(1/60,V(),false,false,V());
  // draw a speck of everything once now, so the first explosion does not stall
  poster();cam.updateMatrixWorld();const far=cam.position.clone().addScaledVector(V(0,0,-1).applyQuaternion(cam.quaternion),20);for(const p of fx.pools)p.add(far,V(),.01,[1,1,1],.4,0,0,1);fx.throw(far,V(),.01);fx.heaps.count=1;fx.heaps.setMatrixAt(0,new THREE.Matrix4().makeScale(.001,.001,.001));for(const p of fx.pools)p.send();fx.rm.forEach(m=>m.count=1);
  const warm=new THREE.Mesh(new THREE.BoxGeometry(.01,.01,.01),guns.mat[0]);warm.position.copy(far);scene.add(warm);for(const m of garage)m.ride.visible=true;pilot.root.visible=true;pilot.pos.copy(mech.pos);pilot.root.position.copy(mech.pos);const undo2=army.warm(far);render();const wb=city.set(1,(await import('./core.js')).G.b0_1_1,city.open);wb.warm=true;wb.mesh.castShadow=true;wb.mesh.customDepthMaterial=city.open.userData.depth;wb.push(far.x,far.y-2,far.z,0,1,.5,.5,0);wb.send();const undo=guns.warm(far);const cull=[];scene.traverse(o=>{if(o.isMesh&&o.frustumCulled){o.frustumCulled=false;cull.push(o)}});render();render();for(const o of cull)o.frustumCulled=true;for(const m of garage)m.ride.visible=false;pilot.root.visible=false;scene.remove(warm);undo();undo2();wb.n=0;wb.warm=false;wb.send();
  $('load').style.transform='scaleX(1)';G.ready=true;try{const k=sessionStorage.getItem('rubble-ride');sessionStorage.removeItem('rubble-ride');if(CREW[k]&&k!=='brick'){take(k);mech.tick(1/60,V(),false,false,V())}}catch(e){}if(qs.has('demo'))(await import('./demo.js')).demo(G);$('go').disabled=false;$('go').textContent='Start smashing';menu();document.body.classList.add('ready');last=performance.now();requestAnimationFrame(frame);
})().catch(e=>{console.error(e);say('Something did not load: '+e.message,true)});
