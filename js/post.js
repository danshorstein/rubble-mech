// Final picture: soft edges, glow round bright things, film colour, gentle darkening at the corners.
import {THREE,Q,LEVELS,TOWN} from './core.js';
const [EXPO,CONTRAST,COLOUR,BLOOM]=TOWN.post;
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post{
  constructor(r){this.r=r;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.scene=new THREE.Scene();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2));this.q=new THREE.Mesh(g);this.q.frustumCulled=false;this.scene.add(this.q);
    const m=(f,u)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 v;'+f,uniforms:u,depthTest:false,depthWrite:false});
    this.down=m('uniform sampler2D t;uniform vec2 o;uniform float cut;void main(){vec3 c=min(texture2D(t,v+o*vec2(-1.,-1.)).rgb,vec3(24.))+min(texture2D(t,v+o*vec2(1.,-1.)).rgb,vec3(24.))+min(texture2D(t,v+o*vec2(-1.,1.)).rgb,vec3(24.))+min(texture2D(t,v+o).rgb,vec3(24.));c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*(cut>0.?smoothstep(cut,cut*2.5,l):1.),1.);}',{t:{value:null},o:{value:new THREE.Vector2()},cut:{value:0}});
    this.up=m('uniform sampler2D t,b;uniform vec2 o;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+vec2(o.x,0.)).rgb*2.+texture2D(t,v-vec2(o.x,0.)).rgb*2.+texture2D(t,v+vec2(0.,o.y)).rgb*2.+texture2D(t,v-vec2(0.,o.y)).rgb*2.;c+=texture2D(t,v+o).rgb+texture2D(t,v-o).rgb+texture2D(t,v+vec2(o.x,-o.y)).rgb+texture2D(t,v+vec2(-o.x,o.y)).rgb;gl_FragColor=vec4(c/16.+texture2D(b,v).rgb,1.);}',{t:{value:null},b:{value:null},o:{value:new THREE.Vector2()}});
    this.end=m(`uniform sampler2D t,b;uniform vec2 o;uniform float bloom,time;
      #include <tonemapping_pars_fragment>
      void main(){vec3 c=texture2D(t,v).rgb;vec3 s=(texture2D(t,v+vec2(o.x,0.)).rgb+texture2D(t,v-vec2(o.x,0.)).rgb+texture2D(t,v+vec2(0.,o.y)).rgb+texture2D(t,v-vec2(0.,o.y)).rgb)*.25;c=max(c+clamp((c-s)*.35,-.08,.08),0.);c+=texture2D(b,v).rgb*bloom;
      c=AgXToneMapping(c);c=pow(max(c,0.),vec3(1./2.2));c=(c-.46)*${CONTRAST.toFixed(3)}+.46;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,${COLOUR.toFixed(3)});vec2 p=v-.5;c*=1.-dot(p,p)*.55;c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5)-.5)*.018;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,{t:{value:null},b:{value:null},o:{value:new THREE.Vector2()},bloom:{value:BLOOM},time:{value:0},toneMappingExposure:{value:EXPO}});
    this.main=null;this.chain=[]}
  size(w,h){if(this.main&&this.main.width===w&&this.main.height===h&&this.main.samples===Q.msaa)return;this.main?.dispose();this.chain.forEach(x=>x.dispose());const half={type:THREE.HalfFloatType,generateMipmaps:false};this.main=new THREE.WebGLRenderTarget(w,h,{...half,samples:Q.msaa});this.chain=[];let a=w,b=h;for(let i=0;i<5;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.chain.push(new THREE.WebGLRenderTarget(a,b,{...half,depthBuffer:false}))}this.ups=this.chain.slice(1,-1)}
  pass(m,to,clear=true){this.q.material=m;this.r.setRenderTarget(to);this.r.render(this.scene,this.cam)}
  draw(scene,cam,time){const r=this.r,c=this.chain;r.setRenderTarget(this.main);r.render(scene,cam);
    let src=this.main;for(let i=0;i<c.length;i++){const u=this.down.uniforms;u.t.value=src.texture;u.o.value.set(.5/src.width,.5/src.height).multiplyScalar(1);u.cut.value=i===0?2.2:0;this.pass(this.down,c[i]);src=c[i]}
    // climb back up through a spare set, so no picture is read while it is written
    if(!this.spare||this.spare.of!==this.main){this.spare?.list.forEach(x=>x.dispose());this.spare={of:this.main,list:c.slice(0,4).map(t=>new THREE.WebGLRenderTarget(t.width,t.height,{type:THREE.HalfFloatType,depthBuffer:false}))}}
    for(let i=3;i>=0;i--){const u=this.up.uniforms;u.t.value=src.texture;u.b.value=c[i].texture;u.o.value.set(1/src.width,1/src.height);this.pass(this.up,this.spare.list[i]);src=this.spare.list[i]}
    const e=this.end.uniforms;e.t.value=this.main.texture;e.b.value=src.texture;e.o.value.set(1/this.main.width,1/this.main.height);e.time.value=time%10;this.pass(this.end,null)}
}
