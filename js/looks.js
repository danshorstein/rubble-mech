// What makes the ground, walls, roofs, parks, hills and sky of the newer cities different, as small pieces of shader.
// ground(): sets `k` (how much of the road is covered) and `cover` (with what). over = how far outside the city, lane = distance from the wheel tracks.
export const LOOKS={
  desert:{
    ground:`float out1=smoothstep(-1.,3.,max(over.x,over.y));k=max(out1,smoothstep(.40,.62,n*.62+m*.3+smoothstep(1.7,6.4,lane)*.22));float dune=n2(vW.xz*.0021),rip=sin(vW.x*1.7+vW.z*.9+n2(vW.xz*.021)*34.)*.5+.5;
      vec3 cover=texture2D(tG,vW.xz*.11).rgb*mix(vec3(1.22,.84,.52),vec3(1.34,1.00,.68),lump)*(.80+.28*dune)*(1.-.10*rip*out1);`,
    bump:`bump.xy+=vec2(.30,.16)*(rip-.5)*out1;`,
    roof:`col=mix(col,vec3(.56,.41,.26),.55+.3*n3(vW*.6));`,
    wall:`float drift=smoothstep(2.6,0.,vW.y+n2(vec2(along*.05,.2))*3.4-1.2);col=mix(col,vec3(.58,.41,.24),drift*.8);`,
    lawn:`col=texture2D(tNoise,vW.xz*.4).rrr*.12+mix(vec3(.50,.35,.20),vec3(.62,.46,.28),n);rough=.95;float p=length(max(abs(at)-vec2(4.5,2.),0.))-4.4+n2(vW.xz*.05)*1.6;vec3 g=mix(vec3(.10,.17,.03),vec3(.18,.24,.06),m);col=mix(g,col,smoothstep(1.6,4.5,p+m*2.));if(p<0.){float w=n2(vW.xz*.09+uTime*.012),w2=n2(vW.xz*.09-vec2(uTime*.014,0.));col=mix(vec3(.05,.22,.20),vec3(.01,.10,.12),smoothstep(0.,-2.6,p));rough=.05;suv=vW.xz;bump=vec3((w-.5)*.35,(w2-.5)*.35,1.);mirror=.6;}`,
    hills:`float bed=n2(vec2(vW.y*.021,a*.6+.2));col=mix(vec3(.50,.25,.12),vec3(.66,.42,.24),bed)*(.72+.5*b);col=mix(col,vec3(.60,.42,.25)*(.8+.3*c),smoothstep(.80,.93,g.y));col*=.86+.14*step(.3,fract(vW.y*.085+b));`,
    rise:(up,r)=>{const t=r**2.4*330,s=54,q=t/s,f=q-Math.floor(q);return up*(8+(Math.floor(q)+Math.min(1,Math.max(0,(f-.62)/.3)))*s)},
    sky:(up,n,e)=>{const h=Math.exp(-up*4.2),c=Math.max(0,Math.min(1,(n-.56)*5))*.35*(1-h);return[.10+.62*h+c,.23+.44*h+c,.56+.10*h+c*.95]}},
  jungle:{
    ground:`float out1=smoothstep(-1.,3.,max(over.x,over.y));k=max(out1,smoothstep(.47,.66,n*.68+m*.3+smoothstep(1.7,6.4,lane)*.20));vec3 cover=mix(mix(vec3(.055,.105,.02),vec3(.115,.165,.035),m),vec3(.13,.085,.045),smoothstep(.52,.70,n2(vW.xz*.034+.3)))*(.55+.9*n2(vW.xz*.083+.2));`,
    roof:`{float a=n3(vW*.35),b=n3(vW*1.7+9.);col=mix(col*.8,mix(vec3(.05,.095,.02),vec3(.12,.16,.04),b),smoothstep(.36,.56,a+b*.15));}`,
    wall:`{float v1=n2(vec2(along*.031+st1*.07,.13)),v2=n2(vec2(along*.083,vW.y*.012)),hang=smoothstep(.50,.66,v1*.75+v2*.42-abs(fract(vW.y*.031+v1*3.)-.5)*.32),low=smoothstep(15.,0.,vW.y+v1*17.-6.);float ivy=clamp(max(hang,low)*1.4-n2(vec2(along,vW.y)*.117)*.75,0.,1.);ivy=smoothstep(.22,.5,ivy);
      float leaf=n2(vec2(along,vW.y)*.173);col=mix(col,mix(vec3(.018,.040,.010),vec3(.075,.115,.028),leaf),ivy);rough=mix(rough,.85,ivy);metal*=1.-ivy;glow*=1.-ivy;col=mix(col,vec3(.10,.12,.055),.35*smoothstep(.45,.75,v2)*(1.-ivy));}`,
    lawn:`col=mix(vec3(.045,.10,.015),vec3(.11,.17,.03),n)*(.6+.8*n2(vW.xz*.083+.3));rough=.95;float p=length(max(abs(at)-vec2(3.,1.),0.))-4.+n2(vW.xz*.06)*2.2;col=mix(vec3(.11,.075,.04),col,smoothstep(.0,1.6,p));if(p<0.){col=mix(vec3(.05,.10,.05),vec3(.012,.035,.025),smoothstep(0.,-2.,p));rough=.06;mirror=.8;float pad=step(.62,n2(floor(vW.xz*.8)*.13));col=mix(col,vec3(.07,.18,.04),pad*step(length(fract(vW.xz*.8)-.5),.44));}`,
    hills:`col=mix(vec3(.030,.075,.018),vec3(.085,.14,.035),c)*(.6+.8*b);col=mix(col,vec3(.17,.15,.12)*(.7+.6*c),smoothstep(.62,.45,g.y));`,
    rise:(up,r)=>up*(24+330*r**2.6),
    sky:(up,n,e)=>{const h=Math.exp(-up*3.4),c=Math.max(0,Math.min(1,(n-.47)*6))*(.35+.65*Math.min(1,up*5)),b=.72+.5*Math.min(1,up*2);const k=[.16+.54*h,.34+.42*h,.58+.18*h];return k.map((x,i)=>x+([1.02,1.03,1.0][i]*b-x)*c*.85)}},
  moon:{
    ground:`float out1=smoothstep(-1.,3.,max(over.x,over.y));k=max(out1,smoothstep(.36,.62,n*.6+m*.34+smoothstep(1.5,6.4,lane)*.26));float gr=texture2D(tG,vW.xz*.09).g;vec3 cover=vec3(.36,.355,.35)*(gr*1.25+.12)*mix(.72,1.12,lump);vec2 dent=vec2(0.);
      if(out1>.0)for(int i=0;i<3;i++){float sz=i==0?92.:i==1?37.:15.;vec2 c0=floor(vW.xz/sz);vec3 h=vec3(h13(vec3(c0,float(i)+1.)),h13(vec3(c0,float(i)+5.)),h13(vec3(c0,float(i)+9.)));vec2 q=(fract(vW.xz/sz)-.5-(h.xy-.5)*.42);float rr=.10+.18*h.z,d1=length(q)/rr;if(h.z>.25&&d1<1.5){float in1=smoothstep(1.,.2,d1),rim=smoothstep(.62,.95,d1)*smoothstep(1.45,1.,d1);cover*=1.-.30*in1+.25*rim;dent+=normalize(q+1e-4)*(d1<1.?-.85*smoothstep(.15,.85,d1):.7*smoothstep(1.45,1.05,d1));}}`,
    bump:`bump.xy+=vec2(-dent.x,dent.y)*out1;`,
    roof:`{vec2 q=fract(vW.xz*.25);col=mix(vec3(.42,.43,.45),vec3(.30,.31,.33),step(.5,fract(dot(floor(vW.xz*.25),vec2(.5)))))*(.7+.3*smoothstep(0.,.04,min(q.x,q.y)))*(.8+.3*n3(vW*.7));}`,
    wall:`{float dst=smoothstep(3.4,0.,vW.y+n2(vec2(along*.06,.4))*3.-1.);col=mix(col,vec3(.24,.235,.23),dst*.75);}`,
    lawn:`float gr=n2(vW.xz*.31);col=vec3(.30,.295,.29)*(.55+.7*gr);rough=1.;float ring1=abs(d-9.);col=mix(vec3(.17,.175,.18)*(.8+.4*n),col,smoothstep(9.,9.2,d));col=mix(col,vec3(.75,.42,.05),smoothstep(.35,.25,ring1));col=mix(col,vec3(.72),step(abs(at.x),.35)*step(abs(at.y),3.)+step(abs(abs(at.x)-1.8),.35)*step(abs(at.y),3.)*0.);glow=vec3(1.4,.9,.4)*step(length(vec2(ring1,mod(atan(at.y,at.x)*3.8197,1.)*2.36-1.18)),.28);`,
    hills:`col=vec3(.34,.335,.33)*(.55+.45*b+.35*c);col*=.9+.2*smoothstep(.7,.95,g.y);`,
    rise:(up,r)=>up*(10+250*r**2.2),
    sky:(up,n,e)=>e<0?[.34,.335,.33]:[.36,.37,.42],
    space:`c=e*step(-.02,v.y)*0.+vec3(.0016,.0018,.003);vec3 sp=floor(v*210.);float st=fract(sin(dot(sp,vec3(12.98,78.23,37.71)))*43758.5);c+=vec3(1.3,1.35,1.5)*step(.9966,st)*smoothstep(.45,.08,length(fract(v*210.)-.5))*(.4+fract(st*917.)*1.6);
      float mw=smoothstep(.34,.0,abs(dot(v,normalize(vec3(.5,.62,.4)))))*texture2D(tNoise,v.xz*.7+v.y*.3).r;c+=vec3(.020,.022,.034)*mw*mw*3.;
      c+=uDiscC*(pow(s,2600.)*uDisc.x+pow(s,180.)*uDisc.y+pow(s,20.)*uDisc.z);
      vec3 ew=normalize(vec3(-.30,.36,-.88)),ex=normalize(cross(vec3(0.,1.,0.),ew)),ey=cross(ew,ex);vec2 q=vec2(dot(v,ex),dot(v,ey))/.125;float r2=dot(q,q),front=step(0.,dot(v,ew));if(front>.5&&r2<1.45){vec3 nn=q.x*ex+q.y*ey-ew*sqrt(max(0.,1.-r2));float li=smoothstep(-.12,.5,dot(nn,normalize(uSun+vec3(-.4,.5,.9))));
        if(r2<1.){vec2 g=vec2(atan(q.x,sqrt(max(1e-4,1.-r2)))*.17+.3+uTime*.0004,q.y*.17);float land=smoothstep(.50,.56,texture2D(tNoise,g*.9).r),cl=smoothstep(.50,.72,texture2D(tNoise,g*vec2(1.3,2.3)+.4).r*.7+texture2D(tNoise,g*3.1).r*.35);vec3 e1=mix(vec3(.012,.07,.24),mix(vec3(.06,.15,.035),vec3(.30,.22,.11),smoothstep(.55,.72,texture2D(tNoise,g*2.3).r)),land);e1=mix(e1,vec3(.85),smoothstep(.78,.9,abs(q.y)));e1=mix(e1,vec3(.95),cl);e1+=vec3(.08,.22,.55)*pow(r2,3.)*.9;c=e1*li*2.4+vec3(.001);}
        else c+=vec3(.10,.32,.9)*exp(-(sqrt(r2)-1.)*26.)*li*1.3;}`}};
