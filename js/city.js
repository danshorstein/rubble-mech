// The breakable city: one grid of 4 m cells, two kilometres across. Same rules as the Mac game; the drawing is rebuilt for phones.
// Every building is planned at the start (size, shape, colour). Its 4 m pieces are only worked out when you get near or hit it.
// Nothing is ever forgotten, so what you knock down stays down. Close buildings are drawn piece by piece, the rest as plain blocks with painted windows.
import {THREE,S,BLOCK,STREET,PITCH,clamp,rng,V,Q,G,U,TEX,TAU,SUN,TOWN,LOOK,FLAGS,surface} from './core.js';import {coast,NEON} from './themes.js';
// wall picture, tint, facade type, glass, chance a room is lit
const C=0,B=1,M=2,P=3;
const fill=(l,n)=>Array.from({length:n},(_,i)=>l[i%l.length]); // the shaders expect 13 styles and 6 paints
const STYLES=TOWN.styles?fill(TOWN.styles,13):[[C,[.72,.74,.76],0,[.05,.07,.08],.16],[B,[.95,.72,.62],1,[.04,.05,.06],.22],[M,[.55,.58,.62],2,[.05,.10,.13],.2],[P,[.86,.80,.70],1,[.05,.06,.07],.18],[M,[.62,.62,.62],3,[.08,.08,.07],.14],[P,[.95,.95,.93],0,[.04,.06,.08],.16],[M,[.34,.42,.50],2,[.03,.13,.22],.24],[B,[.52,.42,.38],1,[.04,.05,.06],.26],[M,[.40,.46,.44],2,[.04,.12,.11],.2],[C,[.86,.80,.70],4,[.05,.06,.07],.2],[B,[.90,.78,.62],5,[.05,.06,.07],.24],[P,[.60,.66,.70],4,[.04,.07,.09],.2],[M,[.62,.44,.34],2,[.10,.07,.05],.22]];
const PAINTS=TOWN.paints?fill(TOWN.paints,6):[[1,1,1],[1.05,.95,.82],[.80,.88,1],[.95,.78,.68],[.78,.82,.80],[1.1,1.05,.95]];
const ROUGH=[.85,.9,.6,.88];
// real walls are never as bright as a box of crayons: pull every tint part of the way to grey
{const k=TOWN.mute??(TOWN.night?1:.58),dim=TOWN.night?1:.93;for(const s of STYLES){const l=s[1][0]*.3+s[1][1]*.59+s[1][2]*.11;s[1]=s[1].map(x=>(l+(x-l)*k)*dim)}}
// weather: rain streaks, blotches, a dirty foot, floor lines and panels that do not quite match. Near and far walls use the same sum, so nothing pops
const AGED=/*glsl*/`
void aged(inout vec3 col,inout float rough,float st){float u=vW.x+vW.z,v=vW.y,px=max(fwidth(u),fwidth(v)),fine=1.-smoothstep(.05,.30,px),mid=1.-smoothstep(.6,3.,px);
  float big=n2(vec2(u*.0053+st*.13,v*.0071)),run=n2(vec2(u*.049+st*.31,v*.0031)),run2=n2(vec2(u*.093,v*.0083+st*.2)),pat=n2(vec2(u,v)*.071+st*.37);
  vec3 was=col;col*=mix(.76,1.12,big)*mix(.90,1.07,pat);float s=smoothstep(.50,.72,run*.55+run2*.5);col*=1.-.38*s;col=mix(col,col*vec3(1.04,.98,.90),big);
  col*=1.+(h13(vec3(floor(u*.25),floor(v*.25),st))-.5)*.13*mid;float j=abs(fract(v*.25+.5)-.5)*4.,w=abs(fract(u*.25+.5)-.5)*4.;col*=1.-.42*fine*smoothstep(.045,.015,j);col*=1.-.22*fine*smoothstep(.035,.012,w);
  float under=smoothstep(1.1,.0,fract(v*.25)*-4.+4.);col*=1.-.20*mid*under*(.4+run2);
  col*=mix(.58,1.,smoothstep(-1.5,8.,v+pat*5.));rough=mix(rough,.95,s*.6);${TOWN.pull?'col=mix(was,col,.45);':''}}
`;
const lin=c=>c.map(x=>Math.pow(x,2.2));
const BIT=[1,2,4,8,16,32,16,32,4,8,2,1,2,1,4,8,32,16,32,16,4,8,1,2]; // which side of a turned piece faces each way
const FACE=[[0,1],[1,0],[0,-1],[-1,0]]; // which way a turned wall looks (x,z)

// a wall between the camera and the mech folds away, so you always see yourself. Its shadow stays
const CUT=/*glsl*/`if(uCut>0.){vec3 ab=uCutB-uCutA;float d=distance(iA.xyz,uCutA+ab*clamp(dot(iA.xyz-uCutA,ab)/dot(ab,ab),0.,1.));P=mix(iA.xyz,P,smoothstep(uCut-1.,uCut+1.5,d));}
`;
export const VERT=/*glsl*/`uniform vec3 uCutA,uCutB;uniform float uCut;attribute vec4 iA,iB;attribute vec3 aId;varying vec3 vId,lp,ln,lcam;varying vec2 vU;flat varying vec4 inst;`;
const BODY=/*glsl*/`{float a=iA.w*1.5707963,c=cos(a),s=sin(a);lp=P;ln=N;vId=aId;vU=uv;inst=iB;inst.x+=iA.y*64.;vec3 rel=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz)-iA.xyz;lcam=vec3(c*rel.x-s*rel.z,rel.y,s*rel.x+c*rel.z);
if(iA.w<0.)P=vec3(0.);P=vec3(c*P.x+s*P.z,P.y,-s*P.x+c*P.z)+iA.xyz;N=vec3(c*N.x+s*N.z,N.y,-s*N.x+c*N.z);}`;
const FRAG=/*glsl*/`
uniform sampler2D tSign;uniform highp sampler2DArray tWall,tWallN;uniform vec3 uTint[13],uGlass[13],uPaint[6];uniform vec4 uKind[13];
void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){
  int id=int(vId.r*5.+.5);float floorNo=floor(inst.x/64./4.);int mask=int(mod(inst.x,64.)+.5);mask=BROKEN==1?int(iMask+.5):0;int trim=int(iMask+.5)/64;mask=mask-(mask/64)*64;int st=int(mod(inst.w,16.)+.5),pt=int(inst.w/16.);float edge=9.,seedR=inst.y;suv=vU;
  #if BROKEN==1
  if(mask>0){
    if((mask&1)!=0)edge=min(edge,2.-lp.x);if((mask&2)!=0)edge=min(edge,2.+lp.x);if((mask&4)!=0)edge=min(edge,2.-lp.y);if((mask&8)!=0)edge=min(edge,2.+lp.y);if((mask&16)!=0)edge=min(edge,2.-lp.z);if((mask&32)!=0)edge=min(edge,2.+lp.z);
    vec3 q=lp+seedR*91.;float r=n3(q*1.1)*.95+n3(q*3.7)*.5+n3(q*11.)*.16;if(edge<r*(id==2?2.6:1.)-.12)discard;edge-=r;}
  #endif
  float grime=mix(.72,1.06,n3(vW*vec3(.11,.035,.11)+60.))*mix(.8,1.04,n3(vW*vec3(1.6,.12,1.6)+90.));
  if(id==2){ // fake rooms behind the glass
    vec3 nn=normalize(ln),rd=normalize(lp-lcam);vec3 t3=abs(nn.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);
    vec3 p=vec3(dot(lp,t3),lp.y,0.),d=vec3(dot(rd,t3),rd.y,max(-dot(rd,nn),.02));vec3 far=vec3(d.x>0.?2.:-2.,d.y>0.?1.95:-1.65,5.);vec3 k=(far-p)/(d+vec3(equal(d,vec3(0.)))*1e-4);float t=min(k.x,min(k.y,k.z));vec3 hp=p+d*t;
    float seed=h13(vec3(seedR*97.,floorNo*53.,3.));vec3 paint=mix(vec3(.55,.5,.43),vec3(.32,.38,.42),fract(seed*7.));
    if(t==k.y)paint=d.y>0.?vec3(.7):vec3(.22,.17,.13);else if(t==k.z)paint*=.8*(.55+.45*step(.25,h13(floor(vec3(hp.x*1.2,hp.y*1.4+4.,seed*40.)))));
    float lit=step(1.-uKind[st].y,seed)*(mask>0?0.:1.);vec3 lamp=mix(vec3(1.,.72,.42),vec3(.85,.93,1.),step(.6,fract(seed*13.)));float shade=exp(-hp.z*.22);
    float blind=step(lp.y,1.9-fract(seed*5.)*2.2*step(.55,fract(seed*3.)));if(floorNo<.5){blind=0.;lit=max(lit,step(.38,seed)*(mask>0?0.:1.)*.8);}
    vec3 room=paint*(.075*shade+lit*lamp*(.75+.6*smoothstep(2.4,0.,length(hp-vec3(0.,1.9,2.2)))));float slat=mix(.8,step(.28,fract(lp.y*7.)),1.-smoothstep(.02,.09,fwidth(lp.y)));if(floorNo<.5)blind=1.;room=mix(mix(vec3(.30,.29,.26),vec3(.26,.20,.13),step(.5,fract(seed*17.)))*(.10+lit*.55)*(.55+.45*slat),room,blind);
    #if NIGHT
      room*=1.25;if(lit>.5&&fract(seed*31.)>.72)room*=neon(floor(seed*577.))*1.5+.06;
    #endif
    vec3 v=normalize(cameraPosition-vW);float fres=pow(1.-clamp(-dot(rd,nn),0.,1.),4.);
    col=uGlass[st];metal=.75;rough=.07;mirror=1.;glow=room*(1.-fres)*1.1;
    bump=vec3((n3(lp*.9+seedR*50.)-.5)*.03,(n3(lp*.9+9.+seedR*50.)-.5)*.03,1.);
  }else{
    float layer=uKind[st].x;
    if(id==0){col=texture(tWall,vec3(vU,layer)).rgb*uTint[st]*uPaint[pt];bump=texture(tWallN,vec3(vU,layer)).xyz*2.-1.;rough=uKind[st].z;}
    else if(id==3){col=vec3(.09,.10,.11);rough=.38;metal=.85;}
    else if(id==4){col=texture(tWall,vec3(vU,4.)).rgb*.8;rough=.95;
      #if SEA
        col=mix(col,vec3(.62,.55,.45),.65);
      #endif
      ${LOOK.roof||''}
    }
    else{col=texture(tWall,vec3(vU,0.)).rgb*.62;bump=texture(tWallN,vec3(vU,0.)).xyz*2.-1.;rough=.85;}
    col*=grime;if(abs(ln.y)<.5&&id!=4)aged(col,rough,float(st));
    ${LOOK.wall?`if(abs(ln.y)<.5&&id<4){float along=vW.x+vW.z,st1=float(st);${LOOK.wall}}`:''}
    #if !NIGHT
      if(mask==0&&inst.z<.3&&floorNo<.5){ // shops: a sign over the window, cloth over the door
        float sg=fract(seedR*7.31+.07),s2=fract(sg*37.),k2=floor(s2*16.),out1=max(lp.x,lp.z),u1=vW.x+vW.z,fine=1.-smoothstep(.08,.5,fwidth(u1));vec3 paint=k2<3.?vec3(.22,.032,.028):k2<6.?vec3(.028,.075,.15):k2<9.?vec3(.03,.10,.06):k2<13.?vec3(.045,.045,.05):vec3(.36,.25,.10);
        if(id==3&&out1>2.12&&sg>.35){col=sg>.66?mix(paint,vec3(.60,.56,.48),step(.5,fract(u1*1.25))*fine):paint*1.2;rough=.95;metal=0.;}
        else if(id==0&&sg>.42&&lp.y>1.02&&lp.y<1.88&&abs(ln.y)<.5){vec2 q=vec2(abs(ln.x)>.5?-lp.z:lp.x,lp.y-1.02)/vec2(3.7,.86)+vec2(.5,0.);if(q.x>.0&&q.x<1.&&(abs(ln.x)>.5?lp.x:lp.z)>1.5){vec4 t=texture2D(tSign,vec2(q.x,(q.y+k2)/16.));col=mix(paint*(.8+.3*n3(vW*1.3)),k2>12.?vec3(.03):vec3(.74,.68,.54),t.r);rough=.45;metal=0.;}}}
    #endif
    #if NIGHT
      if(mask==0&&inst.z<.3){vec3 tube=neon(float(st+pt*3));float by=floorNo*.37+inst.w;
        if((trim&1)!=0)glow+=tube*smoothstep(1.72,1.9,min(lp.x,lp.z))*1.9;
        if((trim&2)!=0&&lp.y>1.45)glow+=tube*1.9*smoothstep(1.45,1.6,lp.y)*(ln.y>.5?smoothstep(1.62,1.72,(trim&1)!=0?max(lp.x,lp.z):lp.z):1.);
        if(floorNo<.5&&lp.y>.95&&max(lp.x,lp.z)>1.6){float sg=h13(vec3(floor(vW.x*.125),floor(vW.z*.125),3.));vec2 w=vec2((abs(ln.x)>.5?lp.z:lp.x)+sg*30.,lp.y);float bars=step(.32,n2(vec2(floor(w.x*2.2)*.13,sg)))*step(1.15,lp.y)*step(lp.y,1.75);glow+=neon(floor(sg*41.))*(.22+bars*1.5)*step(.25,sg);}}
    #endif
    if(mask>0){float b=smoothstep(.55,0.,edge);col=mix(col,texture(tWall,vec3(vU*2.,0.)).rgb*.62,b);rough=mix(rough,1.,b);metal*=1.-b;}
    col*=mix(1.,.13,clamp(inst.z,0.,1.)*(.5+.5*n3(vW*.7+40.)));
    occ=mix(.62,1.,smoothstep(1.35,1.95,max(abs(lp.z),abs(lp.x))));
    #if SNOW
      if(ln.y>.6&&mask==0&&(id==4||max(lp.x,lp.z)>1.75||n3(vW*.9)>.62)){float s=n3(vW*.8);col=vec3(.80,.86,.95)*(.85+.15*s);rough=.85;metal=0.;occ=1.;bump=vec3((s-.5)*.5,(n3(vW*.8+7.)-.5)*.5,1.);}
    #endif
  }
  if(inst.z<-.5){float k=n3(vW*1.7);col=vec3(.42,.70,.90)*(.55+.6*k);rough=.1;metal=0.;glow=vec3(.03,.09,.15);mirror=.35;bump=vec3((k-.5)*.6,(n3(vW*1.7+9.)-.5)*.6,1.);}
}`;
// shop names, painted once: sixteen boards under each other
const SHOPS=TOWN.shops||['BAKERY','PIZZA','TOY SHOP','HARDWARE','BOOKS','LAUNDRY','FLOWERS','MARKET','GROCERY','COFFEE','SHOES','MUSIC','ARCADE','DONUTS','TACOS','PET SHOP'];
function signs(){const c=document.createElement('canvas');c.width=512;c.height=1024;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,512,1024);x.textAlign='center';x.textBaseline='middle';
  SHOPS.forEach((t,i)=>{const y=1024-(i+.5)*64;x.strokeStyle='#777';x.lineWidth=2;x.strokeRect(9,y-25,494,50);x.fillStyle='#fff';x.font=(i%3===0?'700 40px Georgia,serif':i%3===1?'800 40px "Arial Narrow",Arial,sans-serif':'italic 700 40px Georgia,serif');x.fillText(t,256,y+2,440)});
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;t.anisotropy=4;return t}
export class Batch{ // many copies of one shape in one draw
  constructor(geo,mat,cap,parent){const g=new THREE.InstancedBufferGeometry();g.index=geo.index;for(const n in geo.attributes)g.setAttribute(n,geo.attributes[n]);this.g=g;this.cap=0;this.n=0;this.grow(cap);g.instanceCount=0;
    const m=this.mesh=new THREE.Mesh(g,mat);m.frustumCulled=false;m.matrixAutoUpdate=false;m.receiveShadow=true;m.visible=false;if(parent)parent.add(m)}
  grow(cap){const old=this.a;this.a=new Float32Array(cap*9);if(old)this.a.set(old);const b=this.b=new THREE.InstancedInterleavedBuffer(this.a,9);b.setUsage(THREE.DynamicDrawUsage);this.g.setAttribute('iA',new THREE.InterleavedBufferAttribute(b,4,0));this.g.setAttribute('iB',new THREE.InterleavedBufferAttribute(b,4,4));this.g.setAttribute('iM',new THREE.InterleavedBufferAttribute(b,1,8));this.g._maxInstanceCount=undefined;this.cap=cap}
  push(x,y,z,r,mask,rnd,char,st){if(this.n>=this.cap)this.grow(this.cap*2);const a=this.a,i=this.n++*9;a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=r;a[i+4]=0;a[i+5]=rnd;a[i+6]=char;a[i+7]=st;a[i+8]=mask}
  put(a0,a1,a2,a3,a4,a5,a6,a7,a8){if(this.n>=this.cap)this.grow(this.cap*2);const a=this.a,i=this.n++*9;a[i]=a0;a[i+1]=a1;a[i+2]=a2;a[i+3]=a3;a[i+4]=a4;a[i+5]=a5;a[i+6]=a6;a[i+7]=a7;a[i+8]=a8}
  send(){this.g.instanceCount=this.n;this.mesh.visible=this.n>0;if(this.n){this.b.clearUpdateRanges();this.b.addUpdateRange(0,this.n*9);this.b.needsUpdate=true}}
}
export const shadowOnly=m=>{ // drawn into the shadow map and nowhere else
  m.castShadow=true;let n=0;m.onBeforeShadow=()=>{m.geometry.instanceCount=m.userData.n};m.onBeforeRender=()=>{n=m.geometry.instanceCount;m.geometry.instanceCount=0};return m};

// ---------- neighbourhoods ----------
export const HOOD=4; // blocks along each side of a neighbourhood
const KINDS={ // floors, building styles, how the land is shared out
  core:{style:[2,6,8,12,0,9,2,6],h:r=>13+r()*12+Math.pow(r(),1.6)*20,lots:[0,0,2,3,4,7,5]},
  mid:{style:null,h:r=>r.range(5,13)+Math.pow(r(),2.2)*26,lots:[0,1,2,3,4,5,6,7,8]},
  old:{style:[1,7,10,5,3,1,7],h:r=>r.range(4,8)+Math.pow(r(),3)*6,lots:[9,9,3,5,6,9]},
  dock:{style:[4,9,0,1,12],h:r=>r.range(2,4.5)+(r()<.08?9:0),lots:[2,5,0,5,2]},
  garden:{style:[3,5,10,11,1],h:r=>r.range(2,4.4)+(r()<.1?12:0),lots:[10,10,10,7,10]}};
const LOTS=[[[1,1,7,7]],[[1,1,7,7]],[[0,0,9,9]],[[0,0,9,4],[0,5,4,4],[5,5,4,4]],[[0,0,4,9],[5,0,4,4],[5,5,4,4]],[[0,0,9,4],[0,5,9,4]],[[0,0,5,5],[6,0,3,5],[0,6,5,3],[6,6,3,3]],[[0,0,4,4],[5,0,4,4],[0,5,4,4],[5,5,4,4]],[[0,0,4,4],[5,0,4,4],[0,5,4,4],[5,5,4,4]],
  [[0,0,3,4],[3,0,3,4],[6,0,3,4],[0,5,3,4],[3,5,3,4],[6,5,3,4]],[[0,0,3,3],[6,0,3,3],[0,6,3,3],[6,6,3,3],[3,3,3,3]]];
if(TOWN.kinds)for(const k in KINDS)KINDS[k]=TOWN.kinds[k];
const NAMES=TOWN.names||{core:['Downtown','Bank Street','Tower Hill','Glass Mile','High Point','Skyline Row','Summit Square','Exchange','Crown Plaza','Silver Heights','Steelgate','Cloud Corner'],
  mid:['Midtown','Station Cross','Market Row','Kingsway','Union Square','Theater District','Riverside','Canal Street','Westgate','Eastgate','Civic Center','Arcade','Bridge End','Museum Mile','Lincoln Square','Parkside','Grand Avenue','Fountain Court','Hotel Row','Clock Tower','Northgate','Southgate','Orchestra Hall','Library Square'],
  old:['Old Town','Brick Lane','Baker Street','Lantern Alley','Cobble Hill','Printers Row','Chimney Corner','Mill End','Tailor Square','Bell Yard','Cooper Lane','Copper Kettle','Fiddlers Green','Candle Court','Saddlers Row','Weavers Field'],
  dock:['Dockyards','Freight Yard','Warehouse Row','Iron Wharf','Crane Side','Container Port','Foundry','Timber Yard','Pier Nine','Cold Store','Rail Depot','Salt Works','Rope Walk','Boiler Works','Shipwright','Scrap Alley'],
  garden:['Garden Heights','Maple Grove','Sunny Side','Willow Bend','Rose Hill','Oak Park','Cherry Blossom','Meadow Lane','Apple Orchard','Birch Wood','Duck Pond','Honey Hill','Picnic Green','Clover Field','Robin Nest','Tulip Terrace']};
export const MARKS={pyramid:'the Great Pyramid',twins:'the Twin Towers',arch:'the Giant Arch',stadium:'the Stadium',spire:'the Needle',hotel:'the Grand Hotel',castle:'the Giant Sand Castle',light:'the Lighthouse',keep:'Frost Castle',ice:'the Ice Palace',clock:'the Clock Tower',robot:'the Giant Robot',gate:'the Neon Gate',palace:'the Golden Palace',sphinx:'the Great Sphinx',temple:'the Lost Temple',idol:'the Stone Giant',rocket:'the Moon Rocket',dish:'the Giant Dish',biodome:'the Bubble Garden'};

// a whole building seen from far away: one block with painted windows
const BLOCKV=/*glsl*/`{lp=vec3((P.x+.5)*iA.z,P.y*(iB.x-iM),(P.z+.5)*iA.w);ln=N;size=vec3(iA.z,iB.x-iM,iA.w);inst=iB;P=vec3(iA.x+(P.x)*iA.z,iM+P.y*(iB.x-iM),iA.y+P.z*iA.w);}`;
const BLOCKF=/*glsl*/`
uniform highp sampler2DArray tWall;uniform vec3 uTint[13],uGlass[13],uPaint[6];uniform vec4 uKind[13];uniform float uType[13];
void surf(inout vec3 col,inout float rough,inout float metal,inout vec3 glow,inout float occ,inout vec3 bump,inout float mirror,inout vec2 suv){
  int st=int(mod(inst.w,16.)+.5),pt=int(inst.w/16.);
  if(ln.y>.5){col=texture(tWall,vec3(vW.xz*.25,4.)).rgb*.62;rough=.95;
    #if SNOW
      col=vec3(.80,.86,.95)*(.85+.15*n3(vW*.8));
    #elif SEA
      col=mix(col,vec3(.62,.55,.45),.65);
    #endif
    ${LOOK.roof||''}
    return;}
  vec2 p=vec2(abs(ln.x)>.5?lp.z:lp.x,lp.y)/4.,f=fract(p),w=fwidth(p);bool sheet=uType[st]==2.;vec2 a=sheet?vec2(.05,.14):vec2(.22,.27),b=sheet?vec2(.95,.98):vec2(.78,.84);
  vec2 e=max(w,.02);vec2 in2=smoothstep(a-e,a+e,f)*(1.-smoothstep(b-e,b+e,f));vec2 avg=b-a;in2=mix(in2,avg,smoothstep(.25,.7,w));float win=in2.x*in2.y*step(1.,lp.y*.25+.35);
  float grime=mix(.72,1.06,n3(vW*vec3(.11,.035,.11)+60.));col=texture(tWall,vec3(p,uKind[st].x)).rgb*uTint[st]*uPaint[pt]*grime;rough=uKind[st].z;aged(col,rough,float(st));
  float seed=h13(vec3(floor(p),inst.y*90.+ln.x*3.+ln.z*7.));vec3 g=uGlass[st];col=mix(col,g*1.6+.012,win);metal=win*.6;rough=mix(rough,.16,win);occ=mix(1.,.8,win);
  glow=mix(vec3(1.,.72,.42),vec3(.85,.93,1.),step(.6,fract(seed*13.)))*step(1.-uKind[st].y,seed)*win*.3*(1.-smoothstep(.3,1.2,max(w.x,w.y))*.55);
  ${LOOK.wall?`{float along=vW.x+vW.z,st1=float(st);${LOOK.wall}}`:''}
  #if NIGHT
    glow*=1.9;if(fract(seed*31.)>.72)glow*=neon(floor(seed*577.))*1.5+.06;float wide=max(w.x,w.y)*4.,along=abs(ln.x)>.5?min(lp.z,size.z-lp.z):min(lp.x,size.x-lp.x);
    glow+=neon(float(st+pt*3))*1.7*max(1.-smoothstep(.25,.35+wide,along),1.-smoothstep(.55,.65+wide,size.y-lp.y))*mix(1.,.55,smoothstep(1.,6.,wide));
  #endif
}`;

const FORT=h=>{const w=Math.round(h*.4),t=Math.round(h*.7);return[[0,0,9,9,1],[0,0,9,1,w],[0,8,9,1,w],[0,0,1,9,w],[8,0,1,9,w],[0,0,2,2,t],[7,0,2,2,t],[0,7,2,2,t],[7,7,2,2,t],[2,2,5,5,w+1],[3,3,3,3,h]]};
export class City{
  constructor(scene){
    this.scene=scene;this.root=new THREE.Group();scene.add(this.root);this.builds=[];this.blocks=[];this.hoods=[];this.sections=[];this.wait=new Set();this.total=0;this.gone=0;this.dirty=true;this.castDirty=true;this.mapsDue=0;this.rect=null;this.sky=null;this.fx=null;this.onFall=null;this.onKill=null;this.street=null;
    const un={tSign:{value:signs()},tWall:{value:TEX.walls},tWallN:{value:TEX.wallsN},uTint:{value:STYLES.map(s=>new THREE.Vector3(...lin(s[1])))},uGlass:{value:STYLES.map(s=>new THREE.Vector3(...lin(s[3])))},uKind:{value:STYLES.map(s=>new THREE.Vector4(s[0],s[4],ROUGH[s[0]],0))},uType:{value:STYLES.map(s=>s[2])},uPaint:{value:PAINTS.map(p=>new THREE.Vector3(...lin(p)))}};
    const make=b=>surface({name:'building'+b,vert:VERT.replace('flat varying','attribute float iM;flat varying float iMask;flat varying'),varying:'',body:BODY.replace('inst=iB;','inst=iB;iMask=iM;'),frag:'varying vec3 vId,lp,ln,lcam;varying vec2 vU;flat varying vec4 inst;flat varying float iMask;\n'+AGED+FRAG,uniforms:un,cut:CUT,defines:{BROKEN:b}});
    this.whole=make(0);this.open=make(1);this.block=surface({name:'block',depth:false,vert:'attribute vec4 iA,iB;attribute float iM;varying vec3 lp;flat varying vec3 ln,size;flat varying vec4 inst;',body:BLOCKV,frag:'varying vec3 lp;flat varying vec3 ln,size;flat varying vec4 inst;\n'+AGED+BLOCKF,uniforms:un});
    const bg=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),ix=[...bg.index.array];ix.splice(18,6);bg.setIndex(ix);this.cube=bg; // no underside
    this.sets=new Map();this.shSets=new Map();this.frus=new THREE.Frustum();this.last=V(1e9,0,0);this.lastC=V(1e9,0,0);this.pv=new THREE.Matrix4();this.seen=0;this.vis=[];this.camera=null;
  }
  gx(x){return Math.floor(x/S+this.nx*.5)}gz(z){return Math.floor(z/S+this.nz*.5)}
  wx(g){return(g-this.nx*.5+.5)*S}wz(g){return(g-this.nz*.5+.5)*S}
  blockAt(x,z){const a=clamp(Math.floor((this.gx(x)-2)/PITCH),0,this.cols-1),b=clamp(Math.floor((this.gz(z)-2)/PITCH),0,this.rows-1);return this.blocks[b*this.cols+a]}
  hoodAt(x,z){return this.blockAt(x,z).hood}
  generate(n,seed){
    const r=this.r=rng(seed);this.cols=this.rows=n;this.nx=this.nz=n*PITCH+STREET;U.uGrid.value.set(this.nx,this.nz);this.colB=new Int32Array(this.nx*this.nz).fill(-1);this.H=new Uint8Array(this.nx*this.nz);
    const m=this.across=Math.ceil(n/HOOD),mid=m>>1,peaks=[[mid,mid],[mid-1,mid],[mid,mid-1]];while(peaks.length<9){const p=[r.int(m),r.int(m)];if(peaks.every(q=>Math.abs(q[0]-p[0])+Math.abs(q[1]-p[1])>(peaks.length>6?0:2)))peaks.push(p)}
    const names={};for(const k in NAMES){names[k]=NAMES[k].slice(1);for(let i=names[k].length-1;i>0;i--){const j=r.int(i+1);[names[k][i],names[k][j]]=[names[k][j],names[k][i]]}names[k].unshift(NAMES[k][0])}
    const order=[];for(let z=0;z<m;z++)for(let x=0;x<m;x++)order.push([x,z]);
    for(const [x,z] of order){const d=Math.min(...peaks.map(p=>Math.max(Math.abs(p[0]-x),Math.abs(p[1]-z))));let t=d===0?'core':d===1&&(r()<.62||Math.abs(x-mid)+Math.abs(z-mid)<3)?'mid':null;if(!t){const e=x===0||z===m-1;t=e&&r()<.7?'dock':r.pick(['old','garden','old','mid','garden','dock'])}this.hoods.push({id:this.hoods.length,x,z,type:t,total:0,gone:0,name:'',blocks:[]})}
    const near=this.hoods.slice().sort((a,b)=>Math.hypot(a.x-mid,a.z-mid)-Math.hypot(b.x-mid,b.z-mid)),used={};for(const h of near){const l=names[h.type],i=used[h.type]=(used[h.type]??-1)+1;h.name=l[i%l.length]+(i>=l.length?[' North',' South',' East',' West'][(i/l.length|0)-1&3]:'')}
    for(let bz=0;bz<n;bz++)for(let bx=0;bx<n;bx++){const hood=this.hoods[(bz/HOOD|0)*m+(bx/HOOD|0)],K=KINDS[hood.type],k={i:this.blocks.length,bx,bz,hood,builds:[],park:false,mark:null,items:null,top:0,x:this.wx(STREET+bx*PITCH+4),z:this.wz(STREET+bz*PITCH+4)};this.blocks.push(k);hood.blocks.push(k);
      const inner=bx%HOOD===1+(hood.id%2)&&bz%HOOD===1+((hood.id>>1)%2),clear=bx===n/2&&Math.abs(bz-n/2-4)<4;
      if(TOWN.sea){const e=coast(k.z);if(k.x+28>e-42){k.shore=k.x-30>e?2:1;k.park=true;k.box=new THREE.Box3(V(k.x-26,0,k.z-26),V(k.x+26,26,k.z+26));continue}}
      if(r()<(hood.type==='garden'?.12:hood.type==='dock'?.02:.07)&&!inner){k.park=true}
      else if(inner&&r()<.62&&!clear){const t=TOWN.marks?r.pick(TOWN.marks[hood.type]||TOWN.marks.other):hood.type==='core'?r.pick(['spire','twins','pyramid','arch']):hood.type==='mid'?r.pick(['arch','twins','stadium','spire']):r.pick(['stadium','pyramid','stadium','arch']);k.mark=t;const h={pyramid:16+r.int(8),twins:24+r.int(12),arch:15+r.int(7),stadium:5,spire:28+r.int(9)}[t]??{hotel:15,castle:13,light:14,keep:12,ice:15,clock:16,robot:24,gate:20,palace:12,sphinx:9,temple:11,idol:4,rocket:22,dish:9,biodome:1}[t]+r.int(5);this.plan({x0:STREET+bx*PITCH,z0:STREET+bz*PITCH,w:9,d:9,h,mark:t,style:{pyramid:9,twins:6,arch:3,stadium:0,spire:8,hotel:6,castle:12,light:0,keep:12,ice:11,clock:4,robot:12,gate:0,palace:3,sphinx:12,temple:12,idol:12,rocket:0,dish:3,biodome:0}[t]},k)}
      else for(const l of LOTS[r.pick(K.lots)]){const b={x0:STREET+bx*PITCH+l[0],z0:STREET+bz*PITCH+l[1],w:l[2],d:l[3]};if(hood.type==='garden'&&l[0]===3&&r()<.75)continue;b.h=clamp(Math.floor(K.h(r)),2,38);if(b.w<5&&b.d<5)b.h=Math.min(b.h,26);b.style=K.style?r.pick(K.style):r.int(13);if(b.h>(TOWN.tall?14:19))b.style=r.pick(TOWN.tall||[0,2,6,8,4,9,10,12,5]);this.plan(b,k)}
      const x=k.x,z=k.z;k.box=new THREE.Box3(V(x-26,0,z-26),V(x+26,Math.max(k.top*S+6,16),z+26))}
    this.maps(true);
  }
  markShape(b){const h=b.h;b.boxes={pyramid:[[0,0,9,9,Math.round(h*.22)],[1,1,7,7,Math.round(h*.45)],[2,2,5,5,Math.round(h*.7)],[3,3,3,3,h]],twins:[[0,0,9,9,3],[0,0,4,4,h],[5,5,4,4,h-2],[3,3,3,3,Math.round(h*.62),Math.round(h*.62)-3]],arch:[[0,0,3,9,h],[6,0,3,9,h],[0,0,9,9,h,h-4]],stadium:[[0,0,9,2,5],[0,7,9,2,5],[0,2,2,5,4],[7,2,2,5,4]],spire:[[1,1,7,7,Math.round(h*.3)],[2,2,5,5,Math.round(h*.6)],[3,3,3,3,Math.round(h*.84)],[4,4,1,1,h]],
    hotel:[[0,0,9,9,3],[0,3,9,3,h],[3,0,3,9,h-3]],castle:FORT(h),keep:FORT(h),light:[[1,1,7,7,1],[2,2,5,5,3],[3,3,3,3,h]],ice:[[0,0,9,9,2],[1,1,7,7,Math.round(h*.4)],[1,1,2,2,Math.round(h*.75)],[6,1,2,2,Math.round(h*.6)],[1,6,2,2,Math.round(h*.55)],[6,6,2,2,Math.round(h*.8)],[3,3,3,3,h]],
    clock:[[0,0,9,9,2],[1,1,7,7,4],[3,3,3,3,h],[2,2,5,5,h-1,h-5]],gate:[[0,0,2,9,h],[7,0,2,9,h],[0,1,9,7,h-2,h-5],[0,3,9,3,h-7,h-8]],palace:[[0,0,9,9,3],[0,0,2,2,h],[7,0,2,2,h],[0,7,2,2,h],[7,7,2,2,h],[2,2,5,5,Math.round(h*.5)]],sphinx:[[2,1,5,8,Math.round(h*.45)],[2,0,2,3,2],[5,0,2,3,2],[3,1,3,3,h]],temple:[[0,0,9,9,Math.round(h*.25)],[1,1,7,7,Math.round(h*.5)],[2,2,5,5,Math.round(h*.75)],[3,3,3,3,h]],idol:[[0,0,9,9,1],[1,1,7,7,h]],rocket:[[0,0,9,9,1],[3,3,3,3,h],[1,4,2,1,Math.round(h*.3)],[6,4,2,1,Math.round(h*.3)],[4,1,1,2,Math.round(h*.3)],[4,6,1,2,Math.round(h*.3)]],dish:[[1,1,7,7,2],[2,2,5,5,Math.round(h*.6)],[3,3,3,3,h]],biodome:[[0,0,9,9,h]],
    robot:(u=>[[1,3,3,4,u(.4)],[5,3,3,4,u(.4)],[1,3,7,4,u(.8),u(.38)],[0,4,1,2,u(.76),u(.3)],[8,4,1,2,u(.76),u(.3)],[0,1,1,5,u(.45),u(.35)],[8,1,1,5,u(.45),u(.35)],[3,3,3,3,h,u(.8)]])(v=>Math.round(h*v))}[b.mark]}
  plan(b,k){
    const r=this.r,{w,d,h}=b;if(b.mark)this.markShape(b);else this.shape(b);b.paint=b.mark?0:r.int(6);b.id=this.builds.length;b.block=k;b.hood=k.hood;b.seed=r()*1e9|0;b.rnd0=r();this.builds.push(b);k.builds.push(b);k.top=Math.max(k.top,h);b.area=w*d;b.alive=null;b.due=-1;b.broken=false;b.falling=false;b.rects=null;b.hang=null;b.hollow=b.boxes.some(q=>q[5]);
    let n=0;for(let z=0;z<d;z++)for(let x=0;x<w;x++){let t=0;for(const q of b.boxes)if(x>=q[0]&&z>=q[1]&&x<q[0]+q[2]&&z<q[1]+q[3]){t=Math.max(t,q[4])}if(b.hollow)for(let y=0;y<t;y++)n+=this.inside(b,x,y,z)?1:0;else n+=t;const c=(b.z0+z)*this.nx+b.x0+x;this.H[c]=t;this.colB[c]=b.id}
    b.left=b.cells=n;this.total+=n;k.hood.total+=n;b.cx=this.wx(b.x0+(w-1)*.5);b.cz=this.wz(b.z0+(d-1)*.5);b.rad=Math.hypot(w,d)*S*.5;b.code=b.style+b.paint*16;b.type=STYLES[b.style][2];
    const t=lin(STYLES[b.style][1]),p=lin(PAINTS[b.paint]),kk=STYLES[b.style][2]===2?.10:[.38,.28,.32,.62][STYLES[b.style][0]];b.tone=t.map((c,i)=>Math.sqrt(clamp(c*p[i]*kk,0,1))*255);if(TOWN.night)b.tone=NEON[(b.style+b.paint*3)%6].map(c=>Math.sqrt(c)*255);
  }
  inside(b,x,y,z){return b.boxes.some(q=>y<q[4]&&y>=(q[5]||0)&&x>=q[0]&&z>=q[1]&&x<q[0]+q[2]&&z<q[1]+q[3])}
  wake(b){ // work out the pieces, the first time they are needed
    if(b.alive)return;const {w,d,h}=b,n=w*d*h,r=rng(b.seed);
    b.alive=new Uint8Array(n);b.hp=new Float32Array(n).fill(1);b.shown=new Uint8Array(n);b.kind=new Uint8Array(n);b.rot=new Uint8Array(n);b.rnd=new Float32Array(n);b.char=new Float32Array(n);b.mask=new Uint8Array(n);b.level=new Int32Array(h);b.level0=new Int32Array(h);
    let i=0;for(let y=0;y<h;y++)for(let z=0;z<d;z++)for(let x=0;x<w;x++,i++){b.rnd[i]=r();if(this.inside(b,x,y,z)){b.alive[i]=1;b.level[y]++;b.level0[y]++}}
    b.orig=b.alive.slice();b.list=[];
    for(let j=0;j<n;j++){if(!b.alive[j])continue;const x=j%w,y=j/b.area|0,z=(j/w|0)%d,o=[this.gap(b,x+1,y,z),this.gap(b,x-1,y,z),this.gap(b,x,y,z+1),this.gap(b,x,y,z-1)];let s=0,q=0;
      if(o[2]&&o[0])s=2;else if(o[0]&&o[3]){s=2;q=1}else if(o[3]&&o[1]){s=2;q=2}else if(o[1]&&o[2]){s=2;q=3}else if(o[2])s=1;else if(o[0]){s=1;q=1}else if(o[3]){s=1;q=2}else if(o[1]){s=1;q=3}
      const zone=y===h-1||this.gap(b,x,y+1,z)?1:y===0?2:0;b.kind[j]=zone*3+s;b.rot[j]=q;if(s>0||zone===1||(y>0&&this.gap(b,x,y-1,z))){b.shown[j]=1;b.list.push(j)}
      if(TOWN.night&&b.lit!==false)b.mask[j]=(s===2?64:0)+(zone===1&&s>0?128:0)}
  }
  shape(b){
    const {w,d,h}=b,r=this.r,big=w>=7&&d>=7,part=(lo,hi)=>clamp(Math.round(h*r.range(lo,hi)),1,h);b.boxes=[[0,0,w,d,h]];
    if(big){const m=w>>1;switch(r.int(8)){
      case 0:b.boxes=[[0,0,w,d,part(.55,.8)],[1,1,w-2,d-2,h]];break;case 1:b.boxes=[[0,0,w,d,part(.25,.4)],[1,1,w-2,d-2,part(.55,.75)],[2,2,w-4,d-4,h]];break;
      case 2:b.boxes=[[0,0,w,d,Math.min(h,2+r.int(3))],[0,0,m,m,h],[w-m,d-m,m,m,part(.55,.95)]];break;case 3:b.boxes=[[2,0,w-4,d,h],[0,2,w,d-4,part(.6,1)]];break;
      case 4:b.boxes=[[0,0,w,m,h],[0,0,m,d,part(.4,.9)]];break;case 5:b.boxes=[[0,0,w,3,h],[0,0,2,d,part(.5,.9)],[w-2,0,2,d,part(.5,.9)]];break;case 6:b.boxes=[[0,0,w,d,Math.min(h,2+r.int(4))],[w-m-1,1,m,m+1,h]]}}
    else if(w>=7||d>=7){const cut=r()<.5?5:4;if(r()<.65)b.boxes=w>d?[[0,0,cut,d,h],[cut,0,w-cut,d,part(.4,.9)]]:[[0,0,w,cut,h],[0,cut,w,d-cut,part(.4,.9)]]}
    else if(w>=4&&d>=4&&h>6)switch(r.int(5)){case 0:case 1:b.boxes=[[0,0,w,d,part(.55,.8)],[1,1,w-2,d-2,h]];break;case 2:b.boxes=[[0,0,w,d,part(.5,.85)],[0,0,2,d,h]];break;case 3:b.boxes=[[0,0,w,d,part(.5,.85)],[w-2,d-2,2,2,h]]}
  }
  gap(b,x,y,z){return x<0||z<0||y<0||x>=b.w||z>=b.d||y>=b.h||!b.alive[(y*b.d+z)*b.w+x]}
  posOf(b,i,o=V()){return o.set(this.wx(b.x0+i%b.w),((i/b.area|0)+.5)*S,this.wz(b.z0+(i/b.w|0)%b.d))}
  // the pieces of a broken building that are still standing, as a few plain blocks, for looking at from far away
  far(b){if(!b.broken)return b.boxes;if(b.rects)return b.rects;const {w,d}=b,h=[],l=b.rects=[];for(let z=0;z<d;z++)for(let x=0;x<w;x++)h.push(this.H[(b.z0+z)*this.nx+b.x0+x]);
    for(let z=0;z<d;z++)for(let x=0;x<w;x++){const t=h[z*w+x];if(!t)continue;let a=1,c=1;while(x+a<w&&h[z*w+x+a]===t)a++;grow:while(z+c<d){for(let k=0;k<a;k++)if(h[(z+c)*w+x+k]!==t)break grow;c++}for(let j=0;j<c;j++)for(let k=0;k<a;k++)h[(z+j)*w+x+k]=0;l.push([x,z,a,c,t])}return l}
  near(b,i,d){let x=i%b.w,z=(i/b.w|0)%b.d,y=i/b.area|0;switch(d){case 0:x++;break;case 1:x--;break;case 2:y++;break;case 3:y--;break;case 4:z++;break;default:z--}return x<0||y<0||z<0||x>=b.w||y>=b.h||z>=b.d?-1:(y*b.d+z)*b.w+x}
  maskOf(b,i){let m=0;const {w,d,area,alive,orig}=b,x=i%w,y=i/area|0,z=(i/w|0)%d,t=b.rot[i]*6;
    if(x+1<w&&!alive[i+1]&&orig[i+1])m|=BIT[t];if(x>0&&!alive[i-1]&&orig[i-1])m|=BIT[t+1];if(y+1<b.h&&!alive[i+area]&&orig[i+area])m|=BIT[t+2];if(y>0&&!alive[i-area]&&orig[i-area])m|=BIT[t+3];if(z+1<d&&!alive[i+w]&&orig[i+w])m|=BIT[t+4];if(z>0&&!alive[i-w]&&orig[i-w])m|=BIT[t+5];return m}
  refresh(b,i){if(!b.alive[i])return;b.mask[i]=this.maskOf(b,i);if(!b.shown[i]){b.shown[i]=1;b.list.push(i)}this.dirty=true}
  crack(b){if(b.broken)return;this.wake(b);b.broken=true;this.castDirty=true}
  kill(b,i){this.crack(b);b.alive[i]=0;const y=i/b.area|0;b.level[y]--;b.left--;b.hood.gone++;this.gone++;this.dirty=true;b.rects=null;const x=b.x0+i%b.w,z=b.z0+(i/b.w|0)%b.d,c=z*this.nx+x;
    if(this.H[c]===y+1){let h=y;while(h>0&&!b.alive[i-(y-h+1)*b.area])h--;this.H[c]=h;const q=this.rect??=[x,z,x,z];if(x<q[0])q[0]=x;if(z<q[1])q[1]=z;if(x>q[2])q[2]=x;if(z>q[3])q[3]=z;this.mapsDue=this.mapsDue||.25;const o=b.hang?.get(c);if(o&&o.top===y+1){b.hang.delete(c);this.street.gone(o)}}
    if(this.onKill)this.onKill(b)}
  later(b,t){b.due=t;this.wait.add(b)}
  damage(p,r,power){
    const out=[],touched=new Map(),reach=r+2,reach2=reach*reach,ax=this.gx(p.x-reach),ay=Math.max(0,Math.trunc((p.y-r)/S)),az=this.gz(p.z-reach),ex=this.gx(p.x+reach),ey=Math.trunc((p.y+r)/S),ez=this.gz(p.z+reach);
    for(let z=Math.max(az,0);z<=Math.min(ez,this.nz-1);z++)for(let x=Math.max(ax,0);x<=Math.min(ex,this.nx-1);x++){
      const id=this.colB[z*this.nx+x];if(id<0||this.H[z*this.nx+x]<=ay)continue;const b=this.builds[id],cx=this.wx(x)-p.x,cz=this.wz(z)-p.z;let list=touched.get(id);
      this.wake(b);for(let y=ay;y<=Math.min(ey,b.h-1);y++){const i=(y*b.d+z-b.z0)*b.w+x-b.x0;if(!b.alive[i])continue;const cy=(y+.5)*S-p.y,d2=cx*cx+cy*cy+cz*cz;if(d2>reach2)continue;const d=Math.sqrt(d2);
        b.hp[i]-=power*clamp(1.25-d/reach,0,1)*(.75+b.rnd[i]*.5);b.char[i]=Math.min(1,b.char[i]+.55*(1-d/(r+2.5)));if(b.hp[i]<=0){this.kill(b,i);out.push(V(cx+p.x,cy+p.y,cz+p.z));if(b.due<0)this.later(b,.16)}
        if(!list)touched.set(id,list=[]);list.push(i)}
    }
    for(const [id,l] of touched){const b=this.builds[id],done=new Set();for(const i of l){if(b.alive[i]){if(!done.has(i)){done.add(i);this.refresh(b,i)}}else for(let d=0;d<6;d++){const j=this.near(b,i,d);if(j>=0&&b.alive[j]&&!done.has(j)){done.add(j);this.refresh(b,j)}}}}
    return out;
  }
  freeze(p,r){const out=[],n=Math.ceil(r/S),gx=this.gx(p.x),gz=this.gz(p.z),gy=p.y/S|0;for(let z=Math.max(0,gz-n);z<=Math.min(this.nz-1,gz+n);z++)for(let x=Math.max(0,gx-n);x<=Math.min(this.nx-1,gx+n);x++){const id=this.colB[z*this.nx+x];if(id<0)continue;const b=this.builds[id];this.wake(b);
    for(let y=Math.max(0,gy-n);y<=Math.min(b.h-1,gy+n);y++){const i=(y*b.d+z-b.z0)*b.w+x-b.x0;if(!b.alive[i]||b.char[i]<=-.5||this.posOf(b,i).distanceTo(p)>r+1)continue;b.char[i]=-1;b.hp[i]=Math.min(b.hp[i],.05);out.push([b,i])}}if(out.length)this.dirty=true;return out}
  shatter(b,i){const p=this.posOf(b,i);this.kill(b,i);if(b.due<0)this.later(b,.16);this.around(b,i);return p}
  around(b,i){if(b.alive[i]){this.refresh(b,i);return}for(let d=0;d<6;d++){const j=this.near(b,i,d);if(j>=0)this.refresh(b,j)}}
  tick(dt){
    let done=false;for(const b of this.wait){b.due-=dt;if(b.due<0){if(done||b.falling||this.sections.length>=5)b.due=.02;else{this.wait.delete(b);this.settle(b);done=true}}}
    for(let i=this.sections.length-1;i>=0;i--)if(!this.fall(this.sections[i],dt)){const s=this.sections[i];this.root.remove(s.node);for(const p of s.parts)p.batch.g.dispose();s.b.falling=false;this.later(s.b,.05);this.sections.splice(i,1)}
    if(this.mapsDue>0){this.mapsDue-=dt;if(this.mapsDue<=0)this.maps(false)}
    if(this.sky)this.skyStep(2600);
  }
  settle(b){
    if(!b.left)return;const {area,w,d}=b,al=b.alive;let cut=b.h;for(let y=0;y<b.h;y++)if(b.level[y]<b.level0[y]*.38){cut=y;break}
    const seen=new Uint8Array(al.length),st=[];if(cut>0)for(let i=0;i<area;i++)if(al[i]){seen[i]=1;st.push(i)}
    const go=j=>{if(al[j]&&!seen[j]){seen[j]=1;st.push(j)}};
    while(st.length){const i=st.pop(),x=i%w,y=i/area|0,z=(i/w|0)%d;if(x>0)go(i-1);if(x<w-1)go(i+1);if(z>0)go(i-w);if(z<d-1)go(i+w);if(y>0)go(i-area);if(y+1<cut)go(i+area)}
    const loose=[];for(let i=0;i<al.length;i++)if(al[i]&&!seen[i])loose.push(i);if(!loose.length)return;
    if(loose.length<10){for(const i of loose){this.kill(b,i);this.fx.crumble(this.posOf(b,i),V(),2)}for(const i of loose)this.around(b,i);return}
    this.drop(b,loose);
  }
  drop(b,cells){ // the loose part of a tower becomes one heavy falling piece
    const {area}=b,low=cells[0]/area|0,mid=V(this.wx(b.x0+(b.w-1)*.5),low*S,this.wz(b.z0+(b.d-1)*.5)),node=new THREE.Group();node.position.copy(mid);this.root.add(node);let lean=V();
    for(let i=0;i<area;i++){const j=Math.max(low-1,0)*area+i;if(b.orig[j]&&!b.alive[j]){const q=this.posOf(b,j).sub(mid);lean.x+=q.x;lean.z+=q.z}}if(lean.length()<.5)lean.set(this.r()-.5,0,this.r()-.5);
    const parts=[],by={};for(const i of cells){if(!b.shown[i]){let e=false;for(let d=0;d<6;d++){const j=this.near(b,i,d);if(j<0||!b.alive[j]){e=true;break}}if(!e)continue}(by[b.kind[i]]??=[]).push(i)}
    const far=cells.length>420||Q.lod<40;
    for(const k in by){const l=by[k],bt=new Batch(G[`b${b.type}_${k}_${far&&k%3?1:0}`],this.open,l.length,node);bt.mesh.castShadow=true;bt.mesh.customDepthMaterial=this.open.userData.depth;const at=new Float32Array(l.length*3);
      l.forEach((i,n)=>{const q=this.posOf(b,i).sub(mid);at[n*3]=q.x;at[n*3+1]=q.y;at[n*3+2]=q.z;bt.push(q.x,q.y,q.z,b.rot[i],this.maskOf(b,i),b.rnd[i],b.char[i],b.code)});bt.send();parts.push({batch:bt,at,live:new Uint8Array(l.length).fill(1)})}
    for(const i of cells)this.kill(b,i);if(low>0)for(let i=0;i<area;i++)this.refresh(b,(low-1)*area+i);
    b.falling=true;const axis=V(0,1,0).cross(lean.normalize());
    this.sections.push({b,node,parts,v:.5,top:low,axis,ang:0,w:.015,boom:0,sx:b.w*S,sz:b.d*S,t:0,high:(b.h-low)*S});this.fx.groan(mid,cells.length);if(this.onFall)this.onFall(mid.clone().setY(mid.y+(b.h-low)*S*.5),cells.length,(b.h-low)*S,b);
  }
  fall(s,dt){
    const {b,node}=s;s.t+=dt;s.v=Math.min(s.v+13*(TOWN.pull?.55:1)*dt,34);s.w=Math.min(s.w+.05*dt*(1+s.ang*6),.5);s.ang=Math.min(s.ang+s.w*dt,.62);node.position.y-=s.v*dt;node.quaternion.setFromAxisAngle(s.axis,s.ang);
    while(s.top>0&&b.level[s.top-1]===0)s.top--;const floorY=s.top*S,o=node.position,m=new THREE.Matrix4().makeRotationFromQuaternion(node.quaternion).elements;let hits=0,alive=0;s.boom-=dt;
    for(const part of s.parts){const {at,live,batch}=part;let changed=false;
      for(let n=0;n<live.length;n++){if(!live[n])continue;alive++;const x=at[n*3],y=at[n*3+1],z=at[n*3+2],px=m[0]*x+m[4]*y+m[8]*z+o.x,py=m[1]*x+m[5]*y+m[9]*z+o.y,pz=m[2]*x+m[6]*y+m[10]*z+o.z;
        const over=Math.abs(px-o.x)>s.sx*.5||Math.abs(pz-o.z)>s.sz*.5,ground=over?0:floorY;
        if(py-1.4<ground){live[n]=0;batch.a[n*9+3]=-1;changed=true;hits++;if(hits<10||hits%9===0)this.fx.crumble(V(px,ground+1.5,pz),V(px-o.x,2,pz-o.z).multiplyScalar(.35),1)}
        else if(over&&n%23===Math.trunc(s.t*60)%23){const q=V(px,py,pz),c=this.solid(q);if(c&&c!==b){for(const h of this.damage(q,4,1.3))this.fx.crumble(h,V((px-o.x)*.3,0,(pz-o.z)*.3),1);live[n]=0;batch.a[n*9+3]=-1;changed=true}}}
      if(changed)batch.send()}
    if(hits>0){s.v*=Math.pow(.93,dt*60);if(s.boom<=0){s.boom=.14;this.fx.slam(V(o.x,floorY,o.z),s.sx,s.sz,clamp(alive/300,.3,1.5))}
      if(s.top>0&&hits>b.area/6){const y=s.top-1;for(let i=0;i<b.area;i++){const j=y*b.area+i;if(b.alive[j]&&(y>1||b.rnd[j]>.35)){this.kill(b,j);if(i%5===0)this.fx.crumble(this.posOf(b,j),V(),1)}}
        if(y>0)for(let i=0;i<b.area;i++)this.refresh(b,(y-1)*b.area+i);else if(b.level[0]>0){for(let i=0;i<b.area;i++)this.refresh(b,i);s.top=0}if(y<=1)s.top=0}}
    if(!alive||s.t>14){this.fx.heap(V(o.x,0,o.z),s.sx,s.sz,s.high);return false}return true;
  }
  floorAt(x,z,y){const k9=this.deck;if(k9&&y>k9.top-8)return k9.roof(x,z,y);const a=this.gx(x),c=this.gz(z);if(a<0||c<0||a>=this.nx||c>=this.nz)return 0;const k=c*this.nx+a,id=this.colB[k],t=this.H[k];if(id<0||!t)return 0;const b=this.builds[id],top=Math.min(t-1,Math.trunc((y+1.5)/S)-1);if(!b.alive&&b.hollow)this.wake(b);if(!b.alive)return top>=0?(top+1)*S:0;const i=(c-b.z0)*b.w+a-b.x0;for(let l=top;l>=0;l--)if(b.alive[l*b.area+i])return(l+1)*S;return 0}
  at(x,y,z){const k9=this.deck;if(k9&&y>k9.top-8)return k9.at(x,y,z);const a=this.gx(x),c=this.gz(z);if(y<0||a<0||c<0||a>=this.nx||c>=this.nz)return null;const k=c*this.nx+a,l=y/S|0;if(l>=this.H[k])return null;const b=this.builds[this.colB[k]];if(!b.alive){if(!b.hollow)return b;this.wake(b)}return b.alive[(l*b.d+c-b.z0)*b.w+a-b.x0]?b:null}
  solid(p){return this.at(p.x,p.y,p.z)}
  ray(p,d,most){let t=0;while(t<most){const y=p.y+d.y*t;if(y<0)return t;if(this.at(p.x+d.x*t,y,p.z+d.z*t))return Math.max(t-.5,0);t+=1}return most}
  solidNear(p,r,h){for(const y of[.22,.6,1])for(let i=0;i<8;i++)if(this.at(p.x+Math.cos(TAU*i/8)*r,p.y+h*y,p.z+Math.sin(TAU*i/8)*r))return true;return false}


  // ---------- light maps: heights for reflections, shade from the sun, open sky ----------
  // only the patch that changed is worked out again and sent to the graphics chip
  maps(first){
    const {nx,nz,H}=this;
    if(first){const t=(w,h,lin)=>{const x=new THREE.DataTexture(new Uint8Array(w*h*4),w,h,THREE.RGBAFormat);x.minFilter=x.magFilter=lin?THREE.LinearFilter:THREE.NearestFilter;return x};this.tH=t(nx,nz,false);this.tS=t(nx*2,nz*2,true);this.tO=t(nx,nz,true);U.tHigh.value=this.tH;U.tShade.value=this.tS;U.tSky.value=this.tO;this.SF=new Float32Array(nx*2*nz*2);this.rect=[0,0,nx-1,nz-1]}
    const [x0,z0,x1,z1]=this.rect;this.rect=null;const h=this.tH.image.data;
    for(let z=z0;z<=z1;z++){for(let x=x0;x<=x1;x++){const i=z*nx+x,id=this.colB[i];if(id>=0){const t=this.builds[id].tone;h[i*4]=t[0];h[i*4+1]=t[1];h[i*4+2]=t[2]}h[i*4+3]=Math.min(255,H[i]*S/160*255)}if(!first)this.tH.addUpdateRange((z*nx+x0)*4,(x1-x0+1)*4)}this.tH.needsUpdate=true;
    // walk away from the sun one row at a time; the shadow's top edge sinks as it goes. Stops as soon as a row comes out the same as before
    const w=nx*2,n=nz*2,s=this.tS.image.data,F=this.SF,sh=SUN.x/-SUN.z,drop=2*Math.hypot(1,sh)*SUN.y/Math.hypot(SUN.x,SUN.z);let lo=x0*2-2,hi=x1*2+2;
    for(let z=Math.max(1,z0*2);z<n;z++){const a0=clamp(Math.floor(lo),0,w-1),a1=clamp(Math.ceil(hi),0,w-1),r=((z-1)>>1)*nx,o=(z-1)*w;let same=true;
      for(let x=a0;x<=a1;x++){const u=x+sh;let v=0;if(u<w){const a=Math.min(u|0,w-1),b=Math.min(a+1,w-1),f=u-a;v=Math.max(0,Math.max(H[r+(a>>1)]*S,F[o+a])*(1-f)+Math.max(H[r+(b>>1)]*S,F[o+b])*f-drop)}const i=z*w+x;if(Math.abs(F[i]-v)>.01){same=false;F[i]=v;s[i*4]=Math.min(255,v/160*255)}}
      if(!first&&!same)this.tS.addUpdateRange((z*w+a0)*4,(a1-a0+1)*4);if(!first&&same&&z>z1*2+3)break;lo-=sh;if(z<=z1*2+3)hi=x1*2+2}
    this.tS.needsUpdate=true;const q=[Math.max(0,x0-9),Math.max(0,z0-9),Math.min(nx-1,x1+9),Math.min(nz-1,z1+9)];
    if(first){this.sky=q;this.sky.z=0;this.skyStep(1e9,true)}else if(this.sky){const k=this.sky;k[0]=Math.min(k[0],q[0]);k[1]=Math.min(k[1],q[1]);k[2]=Math.max(k[2],q[2]);k[3]=Math.max(k[3],q[3]);k.z=k[1]}else{this.sky=q;q.z=q[1]}
  }
  skyStep(cells,first){ // some rows of the changed patch each frame
    const k=this.sky,{nx,nz,H}=this,o=this.tO.image.data;let left=cells;
    while(left>0&&k.z<=k[3]){const z=k.z++;left-=k[2]-k[0]+1;for(let x=k[0];x<=k[2];x++)for(let l=0;l<3;l++){const y=l*26;let v=0;
      for(let a=0;a<8;a++){const dx=[1,.7,0,-.7,-1,-.7,0,.7][a],dz=[0,.7,1,.7,0,-.7,-1,-.7][a];let t=0;for(let j=1;j<10;j++){const u=Math.round(x+dx*j),w=Math.round(z+dz*j);if(u<0||w<0||u>=nx||w>=nz)break;const h=H[w*nx+u]*S-y;if(h>0){const e=h/(j*S);if(e>t)t=e}}v+=1-t/Math.sqrt(1+t*t)}
      o[(z*nx+x)*4+l]=clamp(.10+.90*v/8*1.15,0,1)*255}
      if(!first)this.tO.addUpdateRange((z*nx+k[0])*4,(k[2]-k[0]+1)*4)}
    this.tO.needsUpdate=true;if(k.z>k[3])this.sky=null;
  }
  // ---------- choose what to draw ----------
  set(key,geo,mat,shadow){const m=shadow?this.shSets:this.sets;let s=m.get(key);if(!s){s=new Batch(geo,mat,64,this.root);if(shadow){s.mesh.customDepthMaterial=mat.userData.depth;s.mesh.userData.n=0;shadowOnly(s.mesh)}m.set(key,s)}return s}
  draw(cam){
    this.pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);this.frus.setFromProjectionMatrix(this.pv);const vis=this.vis;vis.length=0;let sig=7;for(const k of this.blocks)if(this.frus.intersectsBox(k.box)){vis.push(k);sig=Math.imul(sig,31)+k.i|0}
    const c=cam.position;if(!this.dirty&&sig===this.seen&&c.distanceToSquared(this.last)<9)return;this.seen=sig;this.last.copy(c);
    for(const s of this.sets.values())if(!s.warm)s.n=0;const lod2=Q.lod*Q.lod,N2=Q.near*Q.near,far=this.set('far',this.cube,this.block);let cells=0;
    for(const k of vis){const kd=(k.x-c.x)**2+(k.z-c.z)**2,close=kd<(Q.near+40)**2;
      for(const b of k.builds){if(!b.left)continue;const bx=b.cx-c.x,bz=b.cz-c.z;
        if(!close||bx*bx+bz*bz>N2){for(const q of this.far(b))far.put(this.wx(b.x0+q[0]+(q[2]-1)*.5),this.wz(b.z0+q[1]+(q[3]-1)*.5),q[2]*S,q[3]*S,q[4]*S,b.rnd0,0,b.code,(q[5]||0)*S);continue}
        this.wake(b);const op=b.broken?1:0,m=op?this.open:this.whole,x0=this.wx(b.x0),z0=this.wz(b.z0),{w,d,area}=b;const row=b.rows??=[];let n=0;
        for(let q=0;q<b.list.length;q++){const i=b.list[q];if(!b.alive[i])continue;b.list[n++]=i;const kd=b.kind[i],r=b.rot[i],x=x0+i%w*S,y=((i/area|0)+.5)*S,z=z0+(i/w|0)%d*S,dx=c.x-x,dy=c.y-y,dz=c.z-z;
          if(!op&&(kd===1||kd===7)){const f=FACE[r];if(dx*f[0]+dz*f[1]<-5)continue}
          const lo=kd%3&&dx*dx+dy*dy+dz*dz>lod2?1:0,key=op*2000+b.type*100+kd*10+lo;let s=row[key-op*2000];if(!s||s.op!==op){s=this.set(key,G[`b${b.type}_${kd}_${lo}`],m);s.op=op;row[key-op*2000]=s}s.push(x,y,z,r,b.mask[i],b.rnd[i],b.char[i],b.code);cells++}
        b.list.length=n}}
    for(const s of this.sets.values())s.send();this.cells=cells;if(this.dirty)this.castDirty=true;this.dirty=false;this.street?.draw(vis,c);
  }
  casters(c){ // only what can throw a shadow into the sharp area around you
    if(!this.castDirty&&c.distanceToSquared(this.lastC)<64)return;this.castDirty=false;this.lastC.copy(c);
    if(!this.shade){const m=this.shade=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),1600);m.frustumCulled=false;m.castShadow=true;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.onBeforeShadow=()=>{m.count=m.userData.n};m.onBeforeRender=()=>{m.count=0};this.scene.add(m)}
    const R=V(0,1,0).cross(SUN).normalize(),W=SUN.clone().cross(R),reach=Q.range+12,hit=(x,z,h,rad)=>{const px=x-c.x,pz=z-c.z,a=px*R.x+pz*R.z;if(Math.abs(a)>reach+rad)return false;const b=px*W.x-14*W.y+pz*W.z;if(b-rad>reach||b+h*W.y+rad<-reach)return false;const s=px*SUN.x+pz*SUN.z;return s<215&&s>-190};
    const m=this.shade,x=new THREE.Matrix4();let i=0;for(const s of this.shSets.values())s.n=0;
    for(const k of this.blocks){if(!k.top||!hit(k.x,k.z,k.top*S,27))continue;for(const b of k.builds){if(!b.left||!hit(b.cx,b.cz,b.h*S,b.rad))continue;
      if(!b.broken){for(const q of b.boxes){if(i>=1600)break;const y0=(q[5]||0)*S,h=q[4]*S-.3-y0;m.setMatrixAt(i++,x.makeScale(q[2]*S-1.2,h,q[3]*S-1.2).setPosition(this.wx(b.x0+q[0]+(q[2]-1)*.5),y0+h*.5,this.wz(b.z0+q[1]+(q[3]-1)*.5)))}continue}
      const x0=this.wx(b.x0),z0=this.wz(b.z0);for(const j of b.list){if(!b.alive[j])continue;const kd=b.kind[j];this.set(b.type*100+kd,G[`b${b.type}_${kd}_${kd%3?1:0}`],this.open,true).push(x0+j%b.w*S,((j/b.area|0)+.5)*S,z0+(j/b.w|0)%b.d*S,b.rot[j],0,0,0,0)}}}
    m.userData.n=i;m.instanceMatrix.needsUpdate=true;for(const s of this.shSets.values()){s.send();s.mesh.userData.n=s.n}this.street?.casters(c);
  }
}
