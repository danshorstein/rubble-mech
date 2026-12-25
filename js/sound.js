// Plays the Mac game's sounds. Nothing starts until the first tap, as phones insist.
import {clamp,rnd,TOWN} from './core.js';
const BANK={boom:2,big:1,cannon:1,gat:1,crumble:2,step:2,rocket:1,glass:2,groan:1,clank:1,zap:1,ice:2},ONE=['morph','sub','charge','rail','squeak','piano','bowl','pins','disco','buzz','roar','tink','sonic','saw','horn','train','pop','slice','cluck','rotor_loop','laser_loop','engine_loop','motor_loop','jet_loop','treads_loop','wind_loop',TOWN.air||(TOWN.sea?'waves':TOWN.snow?'frost':TOWN.night?'hum':'city'),'splash'];
const AIR=['city','waves','frost','hum','desert','jungle'];
export class Sound{
  constructor(){this.ctx=null;this.buf={};this.last={};this.loops={};this.cam=null;this.on=true;this.live=0}
  start(){
    if(this.ctx){this.ctx.resume?.();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{const c=this.ctx=new C();c.resume?.();const g=this.out=c.createGain();g.gain.value=.55;const l=c.createDynamicsCompressor();l.threshold.value=-14;l.ratio.value=8;l.attack.value=.004;l.release.value=.2;g.connect(l);l.connect(c.destination)}catch(e){this.ctx=null;return}
    const get=n=>fetch('./assets/snd/'+n+'.mp3').then(r=>r.arrayBuffer()).then(b=>new Promise((ok,no)=>this.ctx.decodeAudioData(b,ok,no)));
    for(const k in BANK){this.buf[k]=[];for(let i=0;i<BANK[k];i++)get(k+'_'+i).then(b=>this.buf[k].push(b)).catch(()=>{})}
    for(const k of ONE)get(k).then(b=>{if(k.endsWith('_loop')||AIR.includes(k))this.spin(k.replace('_loop',''),b);else this.buf[k]=[b]}).catch(()=>{});
  }
  spin(k,b){const s=this.ctx.createBufferSource(),g=this.ctx.createGain();s.buffer=b;s.loop=true;g.gain.value=AIR.includes(k)?(k==='waves'?.16:k==='frost'||k==='desert'?.09:k==='jungle'?.12:.05):0;s.connect(g);g.connect(this.out);s.start();this.loops[k]=[s,g]}
  play(k,p,db=0,pitch=1,gap=.05){const c=this.ctx,l=this.buf[k];if(!c||!this.on||!l||!l.length||this.live>22)return;const t=c.currentTime;if(t-(this.last[k]??-9)<gap)return;this.last[k]=t;const cam=this.cam,d=cam?cam.position.distanceTo(p):10,v=Math.pow(10,(db-7)/20)*clamp(34/(34+d),0,1);if(v<.006)return;
    const s=c.createBufferSource();s.buffer=l[rnd()*l.length|0];s.playbackRate.value=pitch*(.93+rnd()*.14);const g=c.createGain();g.gain.value=v;s.connect(g);let o=g;if(c.createStereoPanner&&cam){const n=c.createStereoPanner(),e=cam.matrixWorld.elements;n.pan.value=clamp(((p.x-cam.position.x)*e[0]+(p.z-cam.position.z)*e[2])/(d+12),-1,1)*.7;g.connect(n);o=n}o.connect(this.out);this.live++;s.onended=()=>{this.live--;s.disconnect();o.disconnect();g.disconnect()};s.start();
    if(k==='boom'||k==='big')this.play('sub',p,db-6,1,.14)}
  loop(k,db,pitch=1){const l=this.loops[k];if(!l)return;const v=db<=-70||!this.on?0:Math.pow(10,(db-2)/20);l[1].gain.value+=(v-l[1].gain.value)*.25;l[0].playbackRate.value=pitch}
  mute(on){this.on=on;if(this.out)this.out.gain.value=on?.55:0}
  hush(q){if(this.ctx)q?this.ctx.suspend?.():this.ctx.resume?.()}
}
