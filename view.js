// Three.js drawing: instanced models, terrain, water, shadows, particles, camera.
const V={cam:{x:80,z:80,d:78,yaw:0,tx:80,tz:80,td:78,tyaw:0},time:0};
const GLSL=`precision highp float;precision highp int;`;
const SUN=[-.52,.72,.46];
const FRAG_COMMON=`uniform sampler2D uFog,uNoise,uCloud;uniform float uT,uLit,uW;const vec3 SUN=normalize(vec3(${SUN}));
float seen(vec2 w){return uLit>.5?1.:texture(uFog,w/uW).r;}
vec3 shroud(vec3 c,float f){float k=smoothstep(.02,.4,f)*.52+smoothstep(.45,.98,f)*.48;return mix(vec3(.055,.06,.055),c*mix(vec3(.8,.86,.95),vec3(1.),k),k);}`;
const FS_UNIT=GLSL+FRAG_COMMON+`in vec3 vN,vO,vW,vC,vB;in vec4 vE;flat in vec4 vM;in float vG;out vec4 o;uniform vec3 uCam[36],uFac[12],cameraPosition;uniform float uDbg;
void main(){int pk=int(vM.y+.5),pal=pk%16,m=int(vM.x+.5);vec3 n=normalize(vN),c=vC;float glow=0.;
 if(m==1){vec2 q=vec2(vO.x+vO.y*.7,vO.z+vO.y*.55);float a=texture(uNoise,q*.15+.13).r,b=texture(uNoise,q*.17+.57).g;int cp=min(pal,11)*3;c=uCam[cp];if(a>.56)c=uCam[cp+1];else if(b>.6)c=uCam[cp+2];c=mix(uCam[cp],c,pk>=32?.8:pk>=16?.62:.34);} // vehicles wear a quiet pattern, soldiers a strong one
 else if(m==2)c=uFac[min(pal,11)];
 else if(m==3){glow=.85;}
 else if(m==4){float s=fract((vE.x-vM.w)*4.5);c*=s<.35?.7:1.9;}
 else if(m==6){float k=.5+.5*sin(vM.w*4.+vO.x*2.);c*=.3+1.1*k;glow=.25+.65*k;}
 else if(m==7){c=fract((vE.x+vE.y)*2.6)<.5?vec3(.93,.74,.16):vec3(.12,.12,.11);}

 float px=max(fwidth(vO.x),max(fwidth(vO.y),fwidth(vO.z))),u=abs(n.x)>abs(n.z)?vO.z:vO.x,hgt=vO.y;vec3 vd=normalize(cameraPosition-vW);float gls=0.,thin=0.;bool side=abs(n.y)<.5;
 vec3 cl=texture(uCloud,vec2(u*.23+vO.y*.04,vO.y*.2+u*.05)).rgb;
 if(m==1&&pk>=16&&pk<32&&side){float f=clamp(1.5-px*26.,0.,1.);c*=1.+.13*sin(u*25.)*f;c*=.93+.14*cl.r;}
 if(m==5){bool red=c.r>c.b*1.32&&c.r<.86;float f=clamp(1.5-px*9.,0.,1.);
  if(side){if(red&&f>0.){vec2 b=vec2(u*3.1,hgt*7.);b.x+=.5*mod(floor(b.y),2.);vec2 q=fract(b);float mo=step(q.x,.07)+step(q.y,.13);c=mix(c,c*mix(.84+.3*fract(sin(dot(floor(b),vec2(12.9,78.2)))*437.),1.32,min(mo,1.)),f*.8);}else c*=.88+.22*cl.g;
   vec2 k=vec2(u*1.5,vE.y*1.55-.06),g=fract(k),id=floor(k);float aa=max(px*1.8,.02),h=fract(sin(dot(id+floor(vO.xz*.5),vec2(12.9,78.2)))*43758.5);
   vec2 e=vec2(abs(g.x-.5),abs(g.y-.55));float fr=(1.-smoothstep(.29,.29+aa,e.x))*(1.-smoothstep(.32,.32+aa,e.y)),in_=(1.-smoothstep(.235,.235+aa,e.x))*(1.-smoothstep(.27,.27+aa,e.y));
   float ok=step(.25,vE.x)*step(.25,vE.z-vE.x)*step(.2,vE.w-vE.y)*step(.5,vE.z);fr*=ok;in_*=ok;
   c*=1.-.32*ok*(1.-smoothstep(.0,.1,abs(g.y-.93)))*step(e.x,.33);c=mix(c,vec3(.86,.85,.8),ok*(1.-smoothstep(.035,.035+aa,abs(g.y-.2)))*step(e.x,.34)); // sill and the shade under the lintel
   c=mix(c,vec3(.8,.79,.74),fr);vec3 gl=mix(vec3(.10,.15,.19),vec3(.28,.4,.48),smoothstep(.25,.85,g.y));if(h<.3)gl=mix(gl,vec3(.72,.68,.58),step(.5+h*.6,g.y)*.75);if(h>.8){gl=vec3(1.,.84,.5)*(.75+.25*g.y);}
   float mu=step(abs(g.x-.5),.018+px*.5)*f;gl=mix(gl,vec3(.75,.74,.7),mu*.8);c=mix(c,gl,in_);if(h>.8)glow=.42*in_;else gls=in_*.7;}
  else c*=.86+.24*texture(uCloud,vO.xz*.3).r;}
 else if(m==8){vec3 a=texture(uCloud,vO.xz*.36+vO.y*.31).rgb,b=mix(texture(uCloud,vec2(u*1.1,vO.y*1.25)+a.xy*.12).rgb,texture(uCloud,vO.xz*1.05+a.yx*.12).rgb,smoothstep(.45,.75,abs(n.y)));float f=clamp(1.5-px*5.,0.,1.);bool blade=vE.w<19.;if(blade){f*=.25;n=normalize(mix(n,vec3(0.,1.,0.),.35));c*=.92;}n=normalize(n+(b.rgb-.5)*vec3(1.5,1.,1.5)*f);bool snow=c.b>c.g;c*=.72+.3*a.r+.34*(b.g-.4)*f;if(b.r<.36)c*=mix(1.,.78,f);c=mix(c,c*vec3(1.12,1.1,.86),smoothstep(.1,.9,n.y)*.5);if(snow)c=mix(c,vec3(.93,.96,1.),smoothstep(.3,.8,n.y+(a.g-.5)*.8)*.75);
  if(!blade&&vO.y>.35&&abs(dot(normalize(vN),vd))<.42&&b.b<.52&&f>.2)discard;thin=.5;}
 else if(m==9){float f=clamp(1.5-px*7.,0.,1.);vec2 b=vec2(u*3.1,hgt*7.);b.x+=.5*mod(floor(b.y),2.);vec2 q=fract(b);c*=mix(1.,mix(.82+.34*fract(sin(dot(floor(b),vec2(12.9,78.2)))*437.),1.35,min(step(q.x,.07)+step(q.y,.13),1.)),f*.85)*(.9+.2*cl.r);}
 else if(m==10){float f=clamp(1.5-px*8.,0.,1.),w2=abs(n.x)>abs(n.z)?vO.z:vO.x,rw=hgt*8.5,cq=w2*5.2+.5*mod(floor(rw),2.);vec2 q=vec2(fract(cq),fract(rw));float h=fract(sin(dot(floor(vec2(cq,rw)),vec2(12.9,78.2)))*437.);c*=mix(1.,(.8+.36*h)*(1.-.42*smoothstep(.28,.0,q.y+.14*abs(q.x-.5)))*(1.-.2*step(abs(q.x-.5),.0)),f);c*=.86+.26*cl.g;if(cl.b>.68)c=mix(c,vec3(.36,.4,.24),.35);}
 else if(m==11){float f=clamp(1.5-px*18.,0.,1.),rb=sin((side?u:vO.x)*19.);c*=1.+.2*rb*f;n=normalize(n+(abs(n.x)>abs(n.z)?vec3(0,0,1):vec3(1,0,0))*cos((side?u:vO.x)*19.)*.3*f);c=mix(c,vec3(.42,.25,.15),smoothstep(.62,.86,cl.r+(side?.12*smoothstep(1.,.0,hgt):0.))*.5);}
 else if(m==12||m==14){vec3 a=texture(uCloud,(side?vec2(u,hgt):vO.xz)*.33).rgb,b=texture(uCloud,(side?vec2(u,hgt):vO.xz)*1.35).rgb;float f=clamp(1.5-px*10.,0.,1.);c*=.9+.14*a.r+.12*(b.g-.5)*f;if(side)c*=1.-.3*smoothstep(.5,.8,texture(uCloud,vec2(u*.7,hgt*.05)).g)*smoothstep(0.,.8,vE.w<19.?1.-vE.y/max(vE.w,.1)+.3:1.);
  if(m==14&&!side){vec2 j=abs(fract(vO.xz/1.5)-.5);float jl=smoothstep(.485,.497,max(j.x,j.y));c*=1.-.42*jl*f;c*=1.-.14*smoothstep(.66,.86,a.g);float ck=abs(b.r-.5)+abs(a.b-.5)*.5;c*=1.-.3*(1.-smoothstep(.0,.022,ck))*f;}
  else if(vE.z<19.&&min(vE.z,vE.w)>1.6){vec2 j=abs(fract(vE.xy/1.4)-.5);c*=1.-.25*smoothstep(.484,.497,max(j.x,j.y))*f;}}
 else if(m==13){float f=clamp(1.5-px*12.,0.,1.),pl=(side?hgt:vO.z)*6.;c*=mix(1.,(.84+.3*fract(sin(floor(pl)*78.2)*437.))*(1.-.4*step(fract(pl),.1)),f)*(.88+.24*cl.r);}
 else if(m==15)gls=1.;
 float d=min(min(vE.x,vE.z-vE.x),min(vE.y,vE.w-vE.y)),w=fwidth(d);float e=(1.-smoothstep(.018,.018+max(w*1.3,.018),d))*clamp(1.4-w*16.,0.,1.);
 if(m!=3&&m!=8&&m<13)c=mix(c,c*1.35+.07,e*.6);
 // fine surface work: panel lines, rivets, slab joints, streaks. It fades out before it would shimmer.
 float nr=clamp(1.5-w*30.,0.,1.);if(nr>0.&&vE.z<19.&&m!=3&&m!=5&&m!=6){vec2 f=vE.zw;float mn=min(f.x,f.y);
  if((m==1||m==2)&&mn>.3){vec2 g=abs(fract(vE.xy/.62)-.5)*.62;if(f.x>1.1&&g.x>.297||f.y>1.1&&g.y>.297)c*=mix(1.,.6,nr);
   bool ax=min(vE.x,f.x-vE.x)<min(vE.y,f.y-vE.y);float al=ax?vE.y:vE.x,rv=length(vec2(d-.07,(fract(al/.17)-.5)*.17));c*=1.+nr*(rv<.016?.45:rv<.026?-.35:0.);}
  else if(m==0&&mn>9.2){vec2 g=abs(fract(vE.xy)-.5);if(g.x>.485||g.y>.485)c*=mix(1.,.68,nr);}}
 if(m!=3&&m!=6&&m!=8&&abs(n.y)<.6)c*=1.-.11*smoothstep(.52,.72,texture(uNoise,vec2(vO.x+vO.z,vO.y*.18)*.21).r);
 float cloth=pk>=48&&vO.y>2.6?1.:0.;if(cloth>.5&&(m==0||m==2)){float a=atan(vO.z,vO.x)*3.1831,s=abs(fract(a)-.5),aw=min(fwidth(s),.2);c*=1.-.2*smoothstep(.3,.5,s)*(1.-smoothstep(.02,.12,aw))-.07*sin(a*6.2832*3.+vO.y*9.)*smoothstep(3.6,3.,vO.y);
  vec2 g=abs(fract(vec2(length(vO.xz)*7.,a*3.))-.5);c*=1.+.09*step(.44,max(g.x,g.y))*clamp(1.4-aw*22.,0.,1.);} // stitched seams, gathered skirt, ripstop weave
 c*=.93+.14*texture(uNoise,vO.xz*.9+vO.y).b;
 float df=max(dot(n,SUN),0.),up=n.y*.5+.5;vec3 L=vec3(1.18,1.08,.9)*df+mix(vec3(.34,.31,.29),vec3(.5,.56,.64),up);
 L+=cloth*vec3(.62,.56,.4)*max(dot(-n,SUN)*.8+.25,0.);vec3 hv=normalize(vd+SUN);float sp=pow(max(dot(n,hv),0.),22.)*.16*step(.01,df);
 L*=mix(.66,1.,smoothstep(-.1,1.1,vG));vec3 r=c*mix(L+thin*vec3(.34,.38,.14)*max(dot(-n,SUN)+.35,0.),vec3(1.35),glow)+sp*(m==8?.25:1.);
 if(gls>0.){vec3 rf=reflect(-vd,n);float fz=.16+.84*pow(1.-max(dot(n,vd),0.),3.);vec3 sk=mix(vec3(.3,.31,.27),mix(vec3(.72,.8,.86),vec3(.36,.56,.78),clamp(rf.y,0.,1.)),smoothstep(-.12,.12,rf.y));sk+=.22*(texture(uCloud,rf.xz*.35+uT*.002).r-.4)*step(0.,rf.y);r=mix(r,sk,gls*clamp(fz+.12,0.,.85));r+=gls*vec3(1.,.93,.75)*pow(max(dot(rf,SUN),0.),90.)*1.4;}
 if(pal>=12){float k=pal==14?.3:pal==13?.72:.93;float n1=texture(uNoise,vO.xz*.21+vO.y*.13).r;r=mix(r,mix(vec3(.055,.05,.047),vec3(.2,.12,.075),smoothstep(.52,.75,n1))*(.55+.6*max(dot(normalize(vN),SUN),0.)),k);} // burnt
 if(pal==9||pal==10)r=mix(r,uFac[pal],.62);
 if(uDbg>.5){vec3 h=fract(sin(vec3(vM.z,vM.z+41.,vM.z+97.)*12.9898)*43758.5453);vec3 b=vB/max(fwidth(vB),vec3(1e-5));float k=1.-smoothstep(.4,1.3,min(b.x,min(b.y,b.z)));r=mix((h*.75+.2)*(df*.5+.6),vec3(.03),k*.75);}
 o=vec4(shroud(r,max(seen(vW.xz),pal==9||pal==10?1.:0.)),1.);}`;
const FS_SHADOW=GLSL+`in vec3 vW;out vec4 o;void main(){o=vec4(.03,.04,.07,.4);}`;

V.init=function(canvas){
  const r=V.r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,stencil:true,powerPreference:'high-performance'});r.setClearColor(0x0f1110,1);
  V.scene=new THREE.Scene();V.camera=new THREE.PerspectiveCamera(32,1,4,520);
  // tiling smooth noise; sampling it with hard pixels gives digital camouflage
  const S=64,nd=new Uint8Array(S*S*4),R=rng(5),lay=(f)=>{const g=Array.from({length:f*f},()=>R());return(x,y)=>{const a=x/S*f,b=y/S*f,i=a|0,j=b|0,u=a-i,v=b-j,s=t=>t*t*(3-2*t),q=(m,n)=>g[(n%f)*f+m%f];return(q(i,j)*(1-s(u))+q(i+1,j)*s(u))*(1-s(v))+(q(i,j+1)*(1-s(u))+q(i+1,j+1)*s(u))*s(v)}};
  const a1=lay(8),a2=lay(16),b1=lay(8),b2=lay(16),c2=lay(32);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=(y*S+x)*4;nd[i]=255*(a1(x,y)*.65+a2(x,y)*.35);nd[i+1]=255*(b1(x,y)*.65+b2(x,y)*.35);nd[i+2]=255*(c2(x,y)*.5+R()*.5);nd[i+3]=255}
  V.noise=new THREE.DataTexture(nd,S,S,THREE.RGBAFormat,THREE.UnsignedByteType);V.noise.wrapS=V.noise.wrapT=THREE.RepeatWrapping;V.noise.magFilter=V.noise.minFilter=THREE.NearestFilter;V.noise.needsUpdate=true;
  V.cloud=cloudTex();
  V.fogA=new Uint8Array(N*N*4).fill(255);V.fog=new THREE.DataTexture(V.fogA,N,N,THREE.RGBAFormat,THREE.UnsignedByteType);V.fog.magFilter=V.fog.minFilter=THREE.LinearFilter;V.fog.needsUpdate=true;
  const cam=[],fac=[];for(const A of ALLIANCES){for(const c of A.camo)cam.push(new THREE.Vector3(...hex(c)));fac.push(new THREE.Vector3(...hex(A.col)))}for(let i=0;i<9;i++)cam.push(new THREE.Vector3(.7,.7,.65));fac.push(new THREE.Vector3(.35,.9,.4),new THREE.Vector3(.95,.25,.2),new THREE.Vector3(.62,.62,.58)); // 9 valid spot, 10 blocked spot, 11 unclaimed
  V.U={uT:{value:0},uFog:{value:V.fog},uNoise:{value:V.noise},uLit:{value:0},uCam:{value:cam},uFac:{value:fac},uDbg:{value:0},uCloud:{value:V.cloud},uW:{value:WORLD},uHgt:{value:null},uPx:{value:1}};VG.init();V.U.uGeo={value:VG.tex};V.U.uAni={value:ANI.tex};
  const mk=(vs,fs,o,u={})=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:fs,uniforms:{...V.U,...u},...o});V.mk=mk;
  V.mat=mk(VS_VIRT(GLSL),FS_UNIT,{side:THREE.DoubleSide},{uShadow:{value:0}});
  V.shm=mk(VS_VIRT(GLSL),FS_SHADOW,{side:THREE.DoubleSide,transparent:true,depthWrite:false,stencilWrite:true,stencilRef:0,stencilFunc:THREE.EqualStencilFunc,stencilZPass:THREE.IncrementStencilOp},{uShadow:{value:1}});
  V.body=new Layer(V.scene,V.mat);V.shade=new Layer(V.scene,V.shm,2);if(matchMedia('(pointer:coarse)').matches)VG.budget=300000;
  V.VM={};V.calm=matchMedia('(prefers-reduced-motion:reduce)').matches;V.B={};const reg=(k,f,fl,cls=0)=>{const m=V.VM[k]=new VModel(f,fl,cls);V.B[k]={add:(...a)=>VG.draw(m,...a)}};
  for(const k in UM)if(UNITS[k])reg(k,UM[k],(UNITS[k].plane||UNITS[k].orbit?1:0)+(UNITS[k].mv===3?2:0)+(UNITS[k].cat==='inf'?8:0)+(UNITS[k].mv!==3&&(UNITS[k].w==='cannon'||UNITS[k].w==='he')&&UNITS[k].cat!=='inf'?128:0),1);for(const k in BM)if(!k.endsWith('_'))reg(k,BM[k],4,2);for(const k in PM)if(!k.endsWith('_'))reg(k,PM[k],k==='canopy'?14:/^cit/.test(k)?8:4,k==='canopy'?1:0);
  // particles
  V.fxMax=2600;V.fx=[];const g=new THREE.InstancedBufferGeometry(),cp=[],cn=[];for(let a=0;a<3;a++)for(const s of[-1,1])for(const[u,w]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){const p=[0,0,0],n=[0,0,0];p[a]=s*.5;p[(a+1)%3]=u*.5;p[(a+2)%3]=w*.5;n[a]=s;cp.push(...p);cn.push(...n)}
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(cp),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(cn),3));V.fa=new Float32Array(V.fxMax*4);V.fb=new Float32Array(V.fxMax*4);V.fc=new Float32Array(V.fxMax*4);V.fA=['iP','iQ','iR'].map((n,i)=>{const a=new THREE.InstancedBufferAttribute([V.fa,V.fb,V.fc][i],4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);return a});V.fg=g;
  V.fm=new THREE.Mesh(g,mk(GLSL+HGT+`in vec3 position,normal;in vec4 iP,iQ,iR;uniform mat4 projectionMatrix,viewMatrix;out vec3 vN,vC;out float vL;
    void main(){vec3 p=position*vec3(iR.x,iP.w,iP.w);float a=iR.y,b=iR.z;p.xy=vec2(p.x*cos(b)-p.y*sin(b),p.x*sin(b)+p.y*cos(b));p.xz=vec2(p.x*cos(a)-p.z*sin(a),p.x*sin(a)+p.z*cos(a));vN=normal;vC=iQ.rgb;vL=iQ.a;gl_Position=projectionMatrix*viewMatrix*vec4(p+iP.xyz+vec3(0.,hgt(iP.xz),0.),1.);}`,
    GLSL+`in vec3 vN,vC;in float vL;out vec4 o;void main(){float l=.62+.5*max(dot(vN,normalize(vec3(${SUN}))),0.);o=vec4(vC*mix(l,1.25,vL),1.);}`,{side:THREE.DoubleSide}));V.fm.frustumCulled=false;V.scene.add(V.fm);if(matchMedia('(pointer:coarse)').matches)V.pfMax=520;V.initPuffs();V.initScars();
};
/* ---------- the land ---------- */
const UNDER={temperate:['grass','grass','flowers','bush','grass','stones'],jungle:['fern','bush','fern','grass','flowers'],alpine:['grass','flowers','stones','bush','grass'],desert:['drygrass','stones','drygrass','drybush'],savanna:['drygrass','drygrass','drybush','grass','stones'],snow:['snowbush','stones','drygrass'],tropic:['fern','grass','flowers','bush'],urban:['grass','stones','drygrass','bush']},SHORE={temperate:['reeds','reeds','grass','stones'],desert:['stones','drygrass'],snow:['stones','snowbush','stones'],tropic:['reeds','fern','stones'],jungle:['reeds','fern'],savanna:['reeds','drygrass','stones']};
V.newMap=function(){
  if(V.fogA.length!==N*N*4){V.fog.dispose();V.fogA=new Uint8Array(N*N*4);V.fog=new THREE.DataTexture(V.fogA,N,N,THREE.RGBAFormat,THREE.UnsignedByteType);V.fog.magFilter=V.fog.minFilter=THREE.LinearFilter;V.U.uFog.value=V.fog}V.fog.needsUpdate=true;V.U.uW.value=WORLD;V.lines=null;
  {const a=new Float32Array(N*N*4),H=G.H;if(H)for(let i=0;i<N*N;i++)a[i*4]=H[i];if(V.hT)V.hT.dispose();const t=V.hT=new THREE.DataTexture(a,N,N,THREE.RGBAFormat,THREE.FloatType);t.magFilter=t.minFilter=THREE.NearestFilter;t.needsUpdate=true;V.U.uHgt.value=t;let m=0;if(H)for(const h of H)if(h>m)m=h;V.top=m;
   const b=new Uint8Array(N*N*4).fill(128);if(H)for(let y=2;y<N-2;y++)for(let x=2;x<N-2;x++){const c=y*N+x,g=d=>((H[c+d]-H[c-d])*.5+(H[c+2*d]-H[c-2*d])*.25)/2/CS;b[c*4]=clamp(127.5+g(1)*31.9,0,255);b[c*4+1]=clamp(127.5+g(N)*31.9,0,255)}if(V.sT)V.sT.dispose();const s=V.sT=new THREE.DataTexture(b,N,N,THREE.RGBAFormat,THREE.UnsignedByteType);s.magFilter=s.minFilter=THREE.LinearFilter;s.needsUpdate=true}
  for(const o of[V.land,V.sea])if(o){V.scene.remove(o);o.geometry.dispose();o.material.dispose()}if(V.colT)V.colT.dispose();for(const b of V.br||[])for(const E of new Set(b.m.root)){if(E.pages&&!E.freed){VG.free.push(...E.pages);VG.loaded-=E.pages.length;E.freed=1}}const GM=groundMesh();V.landTris=GM.tris;
  const T=G.T,M=N*2,col=new Uint8Array(M*M*4),R=rng(G.seed+1),bi=[0,1,2,3].map(q=>{const p=G.players.find(p=>p.q===q);return BIOMES[p?p.A.biome:'temperate']});V.bi=bi;
  const quad0=(x,y)=>x<MID?(y<MID?0:3):(y<MID?1:2);const gr=Array.from({length:81*81},()=>R()),nz=(x,y)=>{const a=x/M*80,b=y/M*80,i=a|0,j=b|0,u=a-i,v=b-j;return(gr[j*81+i]*(1-u)+gr[j*81+i+1]*u)*(1-v)+(gr[j*81+81+i]*(1-u)+gr[j*81+82+i]*u)*v};
  const warp=(x,y)=>[x+(nz(x*2%M,y*2)-.5)*34*(N/320),y+(nz((x*2+M/2)%M,(y*2+M/3)%M)-.5)*34*(N/320)],quad=G.map&&G.map.own?(x,y)=>quad0(...warp(x,y)):quad0;V.quad=quad;
  const mixq=(x,y)=>{const[a,b]=warp(x,y),u=clamp((a-MID)/14+.5,0,1),v=clamp((b-MID)/14+.5,0,1);return[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v]};const roads=[];for(const t of G.towns){if(t.sea)continue;let b=G.bridges.reduce((a,c)=>hyp(c.x-t.x,c.z-t.z)<hyp(a.x-t.x,a.z-t.z)?c:a);roads.push([t.x,t.z,b.x,b.z]);const s=G.start[t.q];if(t.home)roads.push([t.x,t.z,(s[0]+.5)*CS,(s[1]+.5)*CS])}
  const dseg=(x,z,[a,b,c,d])=>{const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);return hyp(x-a-u*t,z-b-v*t)};
  const pal={};for(const[q,b]of bi.entries())pal[q]=[hex(b[0]),hex(b[1])];const SAND=hex('#c8b88a'),MUD=hex('#6f6a50'),WOOD=hex('#3f4a2c'),ROCK=hex('#6e6a60');
  const put=(i,e,f)=>{for(let j=0;j<3;j++)col[i+j]+=(e[j]*255-col[i+j])*f};
  const own=!!(G.map&&G.map.own),H=G.H,SNOW=hex('#bcc5cc'),cold=n=>/temperate|alpine|snow|urban/.test(n),colds=[0,1,2,3].map(q=>{const p=G.players.find(p=>p.q===q);return cold(p?p.A.biome:'temperate')});
  for(let y=0;y<M;y++)for(let x=0;x<M;x++){const i=(y*M+x)*4,c=(y>>1)*N+(x>>1),k=clamp(nz(x,y)*1.5-.25,0,1);if(own){const q=mixq(x/2,y/2);for(let j=0;j<3;j++){let s=0;for(let e=0;e<4;e++)if(q[e])s+=q[e]*(pal[e][0][j]*(1-k)+pal[e][1][j]*k);col[i+j]=255*s}}else{const[A,B]=pal[quad(x>>1,y>>1)];for(let j=0;j<3;j++)col[i+j]=255*(A[j]*(1-k)+B[j]*k)}col[i+3]=255;
    const wm=GM.m[(2*y+1)*GM.S+2*x+1];if(wm>.08)put(i,SAND,.6*clamp((wm-.08)/.2,0,1));if(wm>.6)put(i,MUD,.75*clamp((wm-.6)/.2,0,1));if(T[c]===3)put(i,WOOD,.35);else if(T[c]===2)put(i,ROCK,H&&H[c]>3?.8:.12+.4*k);if(H&&H[c]>.4){const h=hAt(x+.5,y+.5),sl=hyp(hAt(x+2,y+.5)-hAt(x-1,y+.5),hAt(x+.5,y+2)-hAt(x+.5,y-1))/3;put(i,ROCK,clamp((sl-.55)*1.6,0,.85));if(h>9&&colds[quad(x>>1,y>>1)])put(i,SNOW,clamp((h-9.5+nz(x*3%M,y*3%M)*3-sl*1.2)/2.5,0,.92))}}
  // paint roads, towns and ore only where they are
  const area=(x0,z0,x1,z1,fn)=>{for(let y=Math.max(0,z0|0);y<=Math.min(M-1,z1);y++)for(let x=Math.max(0,x0|0);x<=Math.min(M-1,x1);x++)fn((y*M+x)*4,x+.5,y+.5,x,y)},done=new Uint8Array(M*M),DIRT=hex('#8a7a5c'),PAVE=hex('#8f8878');
  for(const s of roads)area(Math.min(s[0],s[2])-4,Math.min(s[1],s[3])-4,Math.max(s[0],s[2])+4,Math.max(s[1],s[3])+4,(i,a,b,x,y)=>{if(!done[i>>2]&&dseg(a,b,s)<2.1+nz(x,y)){done[i>>2]=1;put(i,DIRT,.55)}});
  for(const t of G.towns)if(!t.sea)area(t.x-30,t.z-30,t.x+30,t.z+30,(i,a,b,x,y)=>{const r=t.wk?6:KIND[t.kind].zone*2;if(hyp(a-t.x,b-t.z)<r+nz(x,y)*5-1)put(i,PAVE,t.kind==='city'?.6:t.kind==='town'?.42:.22)});
  for(const o of G.nodes){const e=hex({met:'#8a4e30',rem:'#9a6f97',ura:'#7f8a3a',oil:'#2b2925'}[o.k]);area(o.x-9,o.z-9,o.x+9,o.z+9,(i,a,b,x,y)=>{const d=hyp(a-o.x,b-o.z);if(d<6+nz(x,y)*3)put(i,e,.6*clamp((8-d)/4,0,1))})}
  {const L=wangLay(G.seed),a=new Uint8Array(WN*WN*4);for(let i=0;i<WN*WN;i++){a[i*4]=L[i];a[i*4+1]=R()*WVAR|0;a[i*4+3]=255}V.wangL=L;if(V.wangT)V.wangT.dispose();const t=V.wangT=new THREE.DataTexture(a,WN,WN,THREE.RGBAFormat,THREE.UnsignedByteType);t.magFilter=t.minFilter=THREE.NearestFilter;t.needsUpdate=true;
   if(!V.wat){const{A,W,H}=wangAtlas(V.cloud.image.data,V.cloud.image.width),t=V.wat=new THREE.DataTexture(A,W,H,THREE.RGBAFormat,THREE.UnsignedByteType);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true}
   // broad patches come from this map's own noise, so they never repeat either
   const g=fbm(rng(G.seed+77));for(let y=0;y<M;y+=4)for(let x=0;x<M;x+=4)col[(y*M+x)*4+3]=255*clamp(g(x*.012,y*.012,4)*.75+.5,0,1);for(let y=0;y<M;y++)for(let x=0;x<M;x++){const X=x&~3,Y=y&~3,X1=Math.min(X+4,M-4),Y1=Math.min(Y+4,M-4),u=(x&3)/4,w=(y&3)/4,q=(a,b)=>col[(b*M+a)*4+3];if((x&3)||(y&3))col[(y*M+x)*4+3]=(q(X,Y)*(1-u)+q(X1,Y)*u)*(1-w)+(q(X,Y1)*(1-u)+q(X1,Y1)*u)*w}}
  V.colD=col;const ct=V.colT=new THREE.DataTexture(col,M,M,THREE.RGBAFormat,THREE.UnsignedByteType);ct.magFilter=ct.minFilter=THREE.LinearFilter;ct.needsUpdate=true;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(GM.P),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(GM.Q),3));g.setAttribute('aB',new THREE.BufferAttribute(new Float32Array(GM.C),1));
  V.land=new THREE.Mesh(g,V.mk(GLSL+`in vec3 position,normal;in float aB;uniform mat4 projectionMatrix,viewMatrix;out vec3 vW,vN,vB;void main(){vB=vec3(aB<.5,aB>.5&&aB<1.5,aB>1.5);vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    GLSL+FRAG_COMMON+`in vec3 vW,vN,vB;out vec4 o;uniform sampler2D uCol,uWang,uWat,uSlo;uniform float uDbg;void main(){vec2 p=vW.xz;vec4 c4=texture(uCol,p/uW);vec3 c=c4.rgb;float ca=c4.a;vec2 wp=p/13.,wi=floor(wp),wf=wp-wi,vx=floor(wp+.5),lp=p-vx*13.;vec4 id=texelFetch(uWang,ivec2(wi)&63,0)*255.;vec4 wt=textureLod(uWat,(floor(id.rg+.5)+(wf*159.+.5)/160.)/vec2(11.,2.),0.);vec2 ho=fract(sin(vec2(dot(vx,vec2(12.9,78.2)),dot(vx,vec2(39.3,11.1))))*437.5);
     vec3 k2=wt.rgb+wt.a*(vec3(texture(uCloud,lp*.07+ho).r,texture(uCloud,lp*.2+ho).g,texture(uCloud,lp*.07+ho).b)-.5),k3=k2.ggg,k1=vec3(ca);vec2 sg=(texture(uSlo,p/uW).rg-.5)*8.;vec3 Nn=normalize(mix(normalize(vN),normalize(vec3(-sg.x,1.,-sg.y)),smoothstep(-.02,.06,vW.y)));float fw=max(fwidth(p.x),fwidth(p.y)),f3=clamp(1.5-fw*3.2,0.,1.),f2=clamp(1.5-fw*.45,0.,1.);bool snowy=min(c.r,c.b)>.6,sandy=c.r>c.g*1.12||snowy;c*=.86+.3*(k1.r-.4)+.26*(k2.r-.45)*f2;c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,snowy?.6:.86);float sl=clamp((1.-Nn.y)*2.6-.12,0.,1.);if(vW.y>.3){vec3 rk=texture(uCloud,vec2(p.x*.09+p.y*.05,vW.y*.34)).rgb;c*=1.+sl*.75*(rk.r-.47);c*=1.-.22*sl*step(.62,rk.g);}c*=1.+(snowy?.07:sandy?.16:.3)*(k3.r-.47)*f3;if(!sandy){c=mix(c,c*vec3(1.16,1.05,.72),smoothstep(.55,.85,k1.g)*.38);c=mix(c,c*vec3(.72,.9,.62),smoothstep(.56,.8,k2.b)*.42*f2);}float l=max(dot(Nn,SUN),0.);c*=vec3(1.1,1.02,.88)*(vW.y>.05?mix(l,l*l*1.35,.6):l)*1.12+vec3(.34,.37,.42);c*=mix(.66,1.,smoothstep(-.44,-.08,vW.y+(k2.r-.5)*.2));c*=mix(.55,1.,smoothstep(-1.6,0.,vW.y));if(uDbg>.5){vec3 b=vB/max(fwidth(vB),vec3(1e-5));c=mix(c*.75,vec3(1.),.65*(1.-smoothstep(.3,1.2,min(b.x,min(b.y,b.z)))));}o=vec4(shroud(c,seen(p)),1.);}`,{side:THREE.DoubleSide},{uCol:{value:ct},uSlo:{value:V.sT},uWang:{value:V.wangT},uWat:{value:V.wat}}));V.land.frustumCulled=false;V.scene.add(V.land);
  const sg=new THREE.BufferGeometry(),q=WORLD*1.5,o=-WORLD*.5+0;sg.setAttribute('position',new THREE.BufferAttribute(new Float32Array([o,-.46,o,o,-.46,q,q,-.46,q,o,-.46,o,q,-.46,q,q,-.46,o]),3));
  // water depth near the shore (red) and distance from land (green)
  {const S=N*2,a=new Uint8Array(S*S*4),q=new Int32Array(N*N),D=new Float32Array(N*N).fill(99);let h=0,t=0;for(let c=0;c<N*N;c++)if(T[c]!==1){D[c]=0;q[t++]=c}while(h<t){const c=q[h++],x=c%N,y=c/N|0;if(D[c]>=24)continue;for(let i=0;i<4;i++){const X=x+NB[i][0],Y=y+NB[i][1];if(X<0||Y<0||X>=N||Y>=N)continue;const k=Y*N+X;if(D[k]>D[c]+1){D[k]=D[c]+1;q[t++]=k}}}
   for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=(y*S+x)*4,wm=GM.m[(2*y+1)*GM.S+2*x+1],s=clamp((wm-.5)/.45,0,1);a[i]=255*s*s*(3-2*s);const X=(x-.5)/2,Y=(y-.5)/2,x0=clamp(X|0,0,N-2),y0=clamp(Y|0,0,N-2),u=clamp(X-x0,0,1),w=clamp(Y-y0,0,1);a[i+1]=Math.min(255,((D[y0*N+x0]*(1-u)+D[y0*N+x0+1]*u)*(1-w)+(D[y0*N+N+x0]*(1-u)+D[y0*N+N+x0+1]*u)*w)*10.6);a[i+3]=255}
   const tx=V.shoreT=new THREE.DataTexture(a,S,S,THREE.RGBAFormat,THREE.UnsignedByteType);tx.magFilter=tx.minFilter=THREE.LinearFilter;tx.needsUpdate=true}
  V.sea=new THREE.Mesh(sg,V.mk(GLSL+`in vec3 position;uniform mat4 projectionMatrix,viewMatrix;out vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    GLSL+FRAG_COMMON+`in vec3 vW;out vec4 o;uniform sampler2D uShore;uniform vec3 cameraPosition;
    void main(){vec2 p=vW.xz;bool off=p.x<0.||p.y<0.||p.x>uW||p.y>uW;vec2 D=off?vec2(1.):texture(uShore,p/uW).rg;float dep=max(D.r*1.9-.46,0.),far=smoothstep(.05,.85,D.g),t=uT,fw=max(fwidth(p.x),fwidth(p.y));
     float f1=clamp(1.5-fw*.55,0.,1.),f2=clamp(1.5-fw*1.6,0.,1.);
     vec3 a=texture(uCloud,p*.021+t*vec2(.006,.004)).rgb,b=texture(uCloud,p*.058+t*vec2(-.011,.013)).rgb,c1=texture(uCloud,p*.17+t*vec2(.021,-.017)).rgb,c2=texture(uCloud,p*.41+t*vec2(-.05,.032)).rgb;
     float sw=sin(p.x*.34+p.y*.21-t*.9+a.r*5.)+.6*sin(p.x*-.19+p.y*.41-t*.7+b.g*4.);vec2 g=(a.rg-.5)*.18+(b.gb-.5)*.3+vec2(.034,.028)*sw*f1+((c1.rb-.5)*.34)*f1+((c2.rg-.5)*.3)*f2;vec3 n=normalize(vec3(g.x,1.,g.y)),v=normalize(cameraPosition-vW);
     float s=smoothstep(.0,1.25,dep)*(.3+.7*smoothstep(.03,.3,D.g+(a.g-.5)*.16));vec3 c=mix(vec3(.42,.72,.64),vec3(.085,.37,.45),s);c=mix(c,vec3(.035,.17,.26),far*.9);c*=.92+.34*(a.b-.4)+.26*(b.r-.5)+.045*sw;
     float ca=1.-abs(c1.g+c2.b-1.)*2.6;c+=vec3(.5,.62,.5)*pow(max(ca,0.),3.)*(1.-s)*.2*f1; // light dancing on the bottom
     vec3 r=reflect(-v,n);float fr=.05+.95*pow(1.-max(dot(n,v),0.),4.);vec3 sky=mix(vec3(.72,.8,.85),vec3(.32,.52,.72),clamp(r.y,0.,1.));sky+=.25*(texture(uCloud,p*.004+r.xz*.25+t*.0015).r-.45);c=mix(c,sky,clamp(fr+.1,0.,.8));
     vec3 h=normalize(v+SUN);float sp=max(dot(n,h),0.);c+=vec3(1.,.93,.76)*(pow(sp,220.)*1.5*f1+pow(sp,40.)*.24);
     float w=dep*1.55-t*.11+a.r*.9+b.g*.5,ln=smoothstep(.72,.98,fract(-w))*(1.-smoothstep(.12,.95,dep)),ed=1.-smoothstep(.02,.17+.12*b.b,dep),lace=smoothstep(.34,.62,c1.r*.55+c2.g*.45);
     float cap=far*smoothstep(.735,.8,a.g*.35+b.r*.4+c1.b*.25)*.65,fo=clamp(max(ed*.95,ln*.8)*mix(.55,1.,lace)*mix(1.,lace,.7)+cap*lace,0.,1.);c=mix(c,vec3(.93,.97,.96),fo*.88);
     float al=mix(.42,.95,smoothstep(0.,1.05,dep));al=max(max(al,fr),fo*.95);o=vec4(shroud(c,off?0.:seen(p)),al);}`,{transparent:true,depthWrite:false},{uShore:{value:V.shoreT}}));V.sea.frustumCulled=false;V.sea.renderOrder=1;V.scene.add(V.sea);
  // scenery
  const CK=N/16;V.chunks=Array.from({length:CK*CK},(_,i)=>({x:((i%CK)+.5)*16*CS,z:((i/CK|0)+.5)*16*CS,a:[],b:[]}));V.props=[];const chunk=(x,z)=>V.chunks[(clamp(z/32|0,0,CK-1))*CK+clamp(x/32|0,0,CK-1)],names=[0,1,2,3].map(q=>{const p=G.players.find(p=>p.q===q);return p?p.A.biome:'temperate'});
  for(let c=0;c<N*N;c++){const q=quad(c%N,c/N|0),x=c%N,y=c/N|0;if(T[c]===3||T[c]===2&&R()<(G.H&&G.H[c]>3?.13:.62)){const k=T[c]===2?(R()<.5?'rockA':'rockB'):bi[q][2]+['','2','3'][R()*3|0],o=[k,cx(c)+(R()-.5)*.9,cz(c)+(R()-.5)*.9,R()*6.28,0];V.props.push(o);chunk(o[1],o[2]).a.push(o)}
    else if(T[c]===0&&x>1&&y>1&&x<N-2&&y<N-2){let e=0,w=0;for(let i=0;i<8;i++){const k=T[c+NB[i][1]*N+NB[i][0]];if(k>1)e=1;else if(k===1)w=1}const P=w?.34:e?.42:.075;if(R()>P)continue;const L=w?SHORE[names[q]]||SHORE.temperate:UNDER[names[q]]||UNDER.temperate,o=[L[R()*L.length|0],cx(c)+(R()-.5)*1.5,cz(c)+(R()-.5)*1.5,R()*6.28,c];chunk(o[1],o[2]).b.push(o)}}
  for(const n of G.nodes){n.pts=[];const c=n.k==='oil'?3:17;for(let i=0;i<c;i++){const a=n.k==='oil'?i*2.09+.6:i*2.4,r=n.k==='oil'?3.5:.9+Math.sqrt(i)*1.05;n.pts.push([n.x+Math.cos(a)*r,n.z+Math.sin(a)*r,R()*6])}}
  V.br=G.bridges.map(b=>({b,m:new VModel(q=>bridgeModel(q,b),0)}));
  V.roadV=-1;V.deco=null;V.fx.length=V.pf.length=V.gd.length=V.sc.length=V.db.length=V.fires.length=V.later.length=V.dead.length=V.trs.length=0;V.syncFog();};
V.syncFog=function(){const v=G.vis,a=V.fogA;let ch=0;for(let i=0;i<v.length;i++){const w=v[i]===2?255:v[i]?112:0,o=a[i*4];if(o!==w){const n=Math.abs(w-o)<26?w:o+(w>o?40:-26);a[i*4]=n<0?0:n>255?255:n;ch=1}}if(ch)V.fog.needsUpdate=true};
/* ---------- particles ---------- */
const FX=(x,y,z,vx,vy,vz,s,ds,life,c,gl=0,g=0,len=0,yaw=0,pit=0)=>{if(V.fx.length<V.fxMax)V.fx.push({x,y,z,vx,vy,vz,s,ds,life,t:life,c,gl,g,len,yaw,pit})};
const FIRE=[[1,.86,.42],[1,.55,.16],[.85,.28,.08]],SMK=[[.2,.19,.18],[.3,.29,.27],[.13,.12,.12]];
const rr=(a,b)=>a+Math.random()*(b-a);
// Soft puffs: camera-facing, lit by the sun, worn away by noise as they age. kind 0 smoke/steam/dust, 1 fire that cools into smoke, 2 flash of light
V.pf=[];V.gd=[];V.fires=[];V.later=[];V.pfMax=900;V.shake=0;
const PUFF=(kind,x,y,z,vx,vy,vz,s0,s1,life,c,a=.8,drag=1.2,lift=0,wait=0)=>{if(V.pf.length<V.pfMax)V.pf.push({kind,x,y,z,vx,vy,vz,s0,s1,life,t:-wait,c,a,drag,lift,r:Math.random()*6.28,w:rr(-.7,.7),q:Math.random()})};
const GROUND=(kind,x,z,s0,s1,life,c,a,y=.07)=>{if(V.gd.length>170)V.gd.splice(V.gd.findIndex(g=>g.kind===0),1);V.gd.push({kind,x,y,z,s0,s1,life,t:0,c,a,r:Math.random()*6.28,q:Math.random()})}; // 0 scorch, 1 shockwave, 2 glow
const C_BLK=[.2,.19,.18],C_GRY=[.36,.35,.33],C_DST=[.62,.54,.41],C_STM=[.93,.95,.96],C_WTR=[.8,.9,.93];
const wet=(x,z)=>x>0&&z>0&&x<WORLD&&z<WORLD&&G.T[cellOf(x,z)]===1&&!G.gp[cellOf(x,z)];
const spark=(x,y,z,s,n)=>{for(let i=0;i<n;i++){const a=rr(0,6.28),v=rr(3,9)*Math.sqrt(s),u=rr(2,8)*Math.sqrt(s);FX(x,y+.3,z,Math.cos(a)*v,u,Math.sin(a)*v,rr(.05,.1),0,rr(.35,.9),[1,rr(.6,.9),.35],1,13,.22,-a,1)}};
V.boom=function(x,y,z,s,o={}){const k=Math.sqrt(s),air=y>2.5,sea=!air&&wet(x,z),m=V.pf.length>V.pfMax*.7?.5:1,N0=n=>Math.max(1,Math.round(n*m));
  const near=clamp(1-hyp(x-V.cam.x,z-V.cam.z)/(V.cam.d*1.1),0,1);if(s>.9)V.shake=Math.min(1.4,V.shake+near*s*.16);
  PUFF(2,x,y+.6*k,z,0,0,0,2.6*k,4.4*k,.13,[1,.9,.66],1);if(!air)GROUND(2,x,z,5*k,6.5*k,.32,[1,.62,.24],.85);
  for(let i=0;i<N0(3+s*3.2);i++){const a=rr(0,6.28),v=rr(.4,2.3)*k;PUFF(1,x+Math.cos(a)*.25*k,y+rr(.2,.9)*k,z+Math.sin(a)*.25*k,Math.cos(a)*v,rr(1,3.4)*k,Math.sin(a)*v,rr(.5,.8)*k,rr(1.5,2.3)*k,rr(.55,1.0)*(.75+.3*k),C_BLK,.95,2.4,.7)}
  if(s<.4)return;
  for(let i=0;i<N0(1+s*2);i++)PUFF(0,x+rr(-.5,.5)*k,y+rr(.5,1.4)*k,z+rr(-.5,.5)*k,rr(-.5,.8),rr(1.2,2.6),rr(-.5,.5),.8*k,rr(2.2,3.4)*k,rr(1.6,3)*(.7+.3*k),[.21,.2,.19],.55,1.3,.5,rr(.22,.55));
  spark(x,y,z,s,N0(5+s*5));
  if(sea){for(let i=0;i<N0(5+s*3);i++)PUFF(.3,x+rr(-.4,.4)*k,-.2,z+rr(-.4,.4)*k,rr(-1,1),rr(4,8)*k,rr(-1,1),.5*k,1.7*k,rr(.7,1.2),C_WTR,.8,2.2,-3.4);GROUND(1,x,z,.6*k,5*k,.9,C_WTR,.5,-.36)}
  else if(!air){GROUND(1,x,z,.5*k,5.6*k,.34,[1,.9,.75],.5);if(!o.b)V.scar(x,z,s,o);
    for(let i=0;i<N0(5+s*2.4);i++){const a=i*2.4,v=rr(3,5)*k;PUFF(0,x,.35,z,Math.cos(a)*v,.35,Math.sin(a)*v,.5*k,1.9*k,rr(.8,1.4),C_DST,.5,3,.1)}}
  V.throwOut(x,y,z,s,o);
  if(o.wreck&&!air&&!sea&&V.fires.length<26)V.fires.push({x,z,s:k*.75,t:rr(6,11)});
  if(o.bld){const w=s*.8;for(let i=0;i<Math.min(7,2+s);i++)V.later.push({t:.12+i*.17+rr(0,.1),x:x+rr(-w,w),y:rr(.3,1.6)+(o.tall?o.tall*(1-i/3):0),z:z+rr(-w,w),s:rr(.7,1.5)*Math.min(1.7,k)});for(let i=0;i<N0(14);i++){const a=i*.45;PUFF(0,x+Math.cos(a)*w*.6,.5,z+Math.sin(a)*w*.6,Math.cos(a)*rr(2,5),rr(.3,1.2),Math.sin(a)*rr(2,5),1.4,rr(3,4.6),rr(2,3.4),C_DST,.55,1.6,.15)}V.fires.push({x,z,s:Math.min(2.2,k),t:rr(14,22)});}if(o.b&&!air&&!sea)V.scar(x,z,s,o)};
/* ---------- the dead: bodies, wrecks, crashes, sinking ships, ruins ---------- */
V.dead=[];const LIM={inf:150,veh:46,air:24,ship:12,bld:26,rub:60,chip:60};
const bury=o=>{let n=0,f=-1;for(let i=0;i<V.dead.length;i++)if(V.dead[i].c===o.c){n++;if(f<0)f=i}if(n>=LIM[o.c])V.dead.splice(f,1);o.t=0;V.dead.push(o);return o};
const lvUp=u=>{const t=u.p.tech[u.d.cat];return t[1]+t[0]*4+t[2]*16};
V.fall=function(e){const u=e.u,dx=u.x-e.px,dz=u.z-e.pz,l=hyp(dx,dz)||1,hot=/he|rocket|cannon|charge/.test(e.w||''),facing=Math.cos(u.a)*dx/l+Math.sin(u.a)*dz/l; // facing > 0: hit from behind
  bury({c:'inf',k:u.k,al:u.p.al,up:lvUp(u),x:u.x,z:u.z,y:0,a:hot?Math.atan2(-dz,-dx):u.a+rr(-.5,.5),sg:hot?1:facing>.15?-1:facing<-.15?1:Math.random()<.5?1:-1,hot,vx:hot?dx/l*rr(2,4.5):0,vz:hot?dz/l*rr(2,4.5):0,vy:hot?rr(4,6.5):0,roll:0,rs:hot?rr(-3,3):rr(-.5,.5),q:u.pz2>1.4?1.5:0,wet:wet(u.x,u.z),kn:u.pz2>.6||Math.random()<.4,lay:u.pz2>1.4&&!hot,life:rr(15,20)})};
V.wreck=function(e){const u=e.u,d=u.d,s=d.r,flying=d.mv===3&&u.y>2;
  if(flying){const jet=d.plane||d.orbit;V.boom(u.x,u.y,u.z,s*.55,{u});const sp=jet?u.sp*.85:u.moving?u.sp*.6:1.5;bury({c:'air',k:u.k,al:u.p.al,up:lvUp(u),x:u.x,y:u.y,z:u.z,a:u.a,vx:Math.cos(u.a)*sp,vz:Math.sin(u.a)*sp,vy:jet?1:-.5,jet,spin:jet?rr(-.5,.5):rr(3.2,5.5)*(Math.random()<.5?-1:1),roll:u.rb||0,rs:jet?rr(1.1,2.6)*(Math.random()<.5?-1:1):0,q:0,s,down:0,tc:0,life:rr(9,13)});return}
  if(d.mv===1){V.boom(u.x,.4,u.z,s*.9,{big:1});bury({c:'ship',k:u.k,al:u.p.al,up:lvUp(u),x:u.x,z:u.z,y:-.42,a:u.a,rs:(Math.random()<.5?-1:1)*rr(.6,1.1),q0:rr(.12,.34)*(Math.random()<.5?-1:1),s,tc:0,n:0,life:7+s*1.6});return}
  const hot=/he|rocket|cannon|charge/.test(e.w||''),tank=/mgtank|light|medium|heavy|arty|haa/.test(u.k),pop=tank&&Math.random()<.55,flip=!tank&&s<1.2&&hot&&Math.random()<.5;V.boom(u.x,u.y||0,u.z,s,{big:s>1.3,wreck:1,u});
  const w=bury({c:'veh',k:u.k,al:u.p.al,up:lvUp(u),x:u.x,z:u.z,y:0,a:u.a,ta:pop?99:d.tur?u.ta-u.a:0,vy:hot?rr(1.5,3):rr(.6,1.4),roll:0,goal:flip?(Math.random()<.5?-1:1)*rr(1.45,1.62):rr(-.07,.07),flip,s,pal:13,life:rr(20,28),cook:Math.random()<.4?rr(1.2,3.5):0});if(d.mv===3)w.ta=0;
  if(pop)bury({c:'veh',top:1,k:u.k,al:u.p.al,up:lvUp(u),x:u.x,z:u.z,y:.1,a:u.a+(u.ta-u.a),ta:-99,...(q=>({vx:Math.cos(q)*rr(2.6,4.4),vz:Math.sin(q)*rr(2.6,4.4)}))(rr(0,6.28)),vy:rr(7,11),roll:0,rs:rr(2.5,5)*(Math.random()<.5?-1:1),as:rr(-3,3),s,h:s*.95,pal:13,life:rr(18,24)});
  };
V.ruin=function(b){const W=b.w*CS/2,H=b.h*CS/2;if(b.d.bar){if(b.d.soft)return;for(let i=0;i<2;i++)bury({c:'chip',k:'rubble',al:14,x:b.x+rr(-.5,.5),z:b.z+rr(-.5,.5),y:-.25,a:rr(0,6),sc:0,life:rr(14,22)});for(let i=0;i<7;i++)PUFF(0,b.x+rr(-1,1),rr(.2,1.2),b.z+rr(-1,1),rr(-1.6,1.6),rr(.3,1),rr(-1.6,1.6),.5,1.9,rr(1,1.8),C_DST,.5,2);return}
  bury({c:'bld',k:skin(b),al:b.p?b.p.al:11,up:(b.lvl-1)*21,x:b.x,z:b.z,y:0,a:b.rot*Math.PI/2,clk:b.clk,ta:b.ta||0,W,H,tall:b.d.gen||b.k==='tower'||b.k==='office',fall:0,vf:0,life:3.4,tc:0});
  const n=Math.max(2,Math.round(W*H*.9));for(let i=0;i<Math.min(11,n);i++)bury({c:'rub',k:'rubble',al:14,x:b.x+rr(-.8,.8)*W,z:b.z+rr(-.8,.8)*H,y:0,a:rr(0,6.28),wait:.7+rr(0,.5),life:rr(38,52)})};
V.stepDead=function(dt){const B=V.B,D=V.dead;for(let i=D.length-1;i>=0;i--){const o=D[i];if((o.t+=dt)>o.life){D.splice(i,1);continue}if(!on(o.x,o.z,140))continue;if(G.vis[cellOf(o.x,o.z)]!==2&&o.c!=='air')continue;const sink=Math.max(0,o.t-o.life+3)/3;
  if(o.c==='inf'){let lift=0;if(o.hot&&o.vy!==null){o.vy-=17*dt;o.y+=o.vy*dt;o.x+=o.vx*dt;o.z+=o.vz*dt;o.roll+=o.rs*dt;o.q=Math.min(1.5,o.q+dt*3.6);if(o.y<=0&&o.vy<0){o.y=0;o.q=1.5;o.vy=null;PUFF(0,o.x,.2,o.z,0,.4,0,.4,1.2,.7,C_DST,.4)}}
      else if(o.lay){o.q=1.5;o.sg=-1;o.roll+=((o.rs*.6)-o.roll)*Math.min(1,dt*3)}else if(!o.hot){const d=o.kn?.32:0,t=Math.max(0,o.t-d);o.kd=o.kn?Math.min(1,o.t/.28)*(1-Math.min(1,t/.5))*.42:0;const f=Math.min(1,t/.62);o.q=1.5*(f*f)*(f<1?1:1)-(f>=1?Math.max(0,.09*Math.sin(Math.min(1,(t-.62)/.18)*Math.PI)):0);o.roll+=((o.rs*.6)-o.roll)*Math.min(1,dt*3)}
      lift=.17*Math.sin(Math.min(1.5,o.q))-(o.kd||0)-sink*.45;const wy=o.wet?-.55-Math.min(.6,o.t*.08):0;B[o.k].add(o.x,o.y+lift+wy,o.z,o.a,o.al,o.sg*o.q,o.roll,1,o.up,8|1|16);continue}
  if(o.c==='veh'){if(o.vy!==null){o.vy-=16*dt;o.y+=o.vy*dt;if(o.vx){o.x+=o.vx*dt;o.z+=o.vz*dt}if(o.top){o.roll+=o.rs*dt;o.a+=o.as*dt}else o.roll+=(o.goal-o.roll)*Math.min(1,dt*(o.flip?5:9));if(o.y<=0&&o.vy<0){const hard=o.vy<-4;o.y=0;if(hard&&o.top&&!o.b2){o.b2=1;o.vy*=-.24;o.rs*=.4;spark(o.x,.3,o.z,.5,5)}else{o.vy=null;if(o.top)o.goal=Math.cos(o.roll)>0?Math.round(o.roll/6.283)*6.283+.14:Math.round((o.roll-3.14)/6.283)*6.283+3.0}for(let k=0;k<5;k++)PUFF(0,o.x+rr(-1,1)*o.s,.2,o.z+rr(-1,1)*o.s,rr(-2,2),.4,rr(-2,2),.5,1.6,rr(.7,1.1),C_DST,.45,2.5)}}
      else o.roll+=(o.goal-o.roll)*Math.min(1,dt*8);
      if(o.cook&&o.t>o.cook){o.cook=0;V.boom(o.x,.8,o.z,o.s*.45);S.noise('boom',1300,.4,.35,120)}
      let x=o.x,z=o.z,y=o.y-sink*1.5;if(o.top){const c=Math.cos(o.roll),q=Math.sin(o.roll);y+=.28*o.s-o.h*c;x+=-Math.sin(o.a)*o.h*-q;z+=Math.cos(o.a)*o.h*-q;y+=0}else if(o.flip)y+=Math.abs(Math.sin(o.roll))*o.s*.62;
      B[o.k].add(x,y,z,o.a,o.t<.12?o.al:o.pal,o.ta,o.roll,1,o.up,4|1);continue}
  if(o.c==='air'){if(!o.down){if(o.jet){o.vy-=6.5*dt;o.roll+=o.rs*dt;const h=hyp(o.vx,o.vz);o.q=Math.atan2(o.vy,h)}else{o.vy=Math.max(-9,o.vy-5.5*dt);o.a+=o.spin*Math.min(1,.3+o.t)*dt;o.vx*=1-dt*.3;o.vz*=1-dt*.3;o.q=-.16-Math.min(.25,o.t*.12);o.roll=Math.sin(o.t*4)*.22}
        o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;o.tc+=dt;while(o.tc>.035){o.tc-=.035;PUFF(0,o.x+rr(-.2,.2),o.y+.6,o.z+rr(-.2,.2),rr(-.3,.3),.5,rr(-.3,.3),.4,rr(1.3,2.1),rr(1.2,2),C_BLK,.6,.8,.2);if(Math.random()<.6)PUFF(1,o.x+rr(-.3,.3),o.y+.5,o.z+rr(-.3,.3),o.vx*.5,.4,o.vz*.5,.45,.2,.35,C_BLK,.95)}
        if(o.y<=0){o.y=0;o.down=1;o.t=Math.max(o.t,o.life-9);o.sea=wet(o.x,o.z);V.boom(o.x,0,o.z,o.s*1.15,{big:1,wreck:!o.sea});S.noise('boom',800,1,clamp(1.1-hyp(o.x-V.cam.x,o.z-V.cam.z)/75,0,1)+.001,60);o.q=o.jet?-.3:-.12;o.roll=(o.roll%6.283>0?1:-1)*rr(.3,.75);o.d0=o.t}
        B[o.k].add(o.x,o.y,o.z,o.a,o.t<.4?o.al:13,o.q,o.roll,1,o.up,2|1|16);continue}
      const f=o.sea?Math.min(1,(o.t-o.d0)/2.5)*2.6:0;B[o.k].add(o.x,.15-f-sink*1.4,o.z,o.a,12,o.q,o.roll,1,o.up,1|16);continue}
  if(o.c==='ship'){const f=o.t/o.life,e=f*f*(3-2*f);o.tc+=dt;if(o.tc>.09){o.tc=0;const r=rr(-1,1)*o.s,x=o.x+Math.cos(o.a)*r,z=o.z+Math.sin(o.a)*r;if(f<.72){PUFF(1,x,.7-e*2,z,0,1.6,0,.6,.3,.7,C_BLK,.95,.5,.8);PUFF(0,x,1.2-e*2,z,.5,1.9,rr(-.1,.2),.6,2.4,3,C_BLK,.55,.4,.25)}PUFF(.3,x+rr(-1,1),-.4,z+rr(-1,1),0,rr(.6,1.6),0,.25,.8,.8,C_WTR,.6,1.5,-1.5);if(Math.random()<.3)GROUND(1,x,z,.4,2.6+o.s,2,C_WTR,.45,-.36)}
      if(o.n<2&&f>.16+o.n*.2){o.n++;V.boom(o.x+Math.cos(o.a)*rr(-1,1)*o.s,.4,o.z+Math.sin(o.a)*rr(-1,1)*o.s,o.s*.5);S.noise('boom',900,.6,.4,120)}
      B[o.k].add(o.x,o.y-e*(3.2+o.s*1.7)+Math.sin(o.t*1.5)*.05,o.z,o.a,f>.12?13:o.al,o.q0*e*1.6,o.rs*Math.min(1,e*1.7),1,o.up,1|16);continue}
  if(o.c==='bld'){if(o.t>.25){o.vf+=9*dt;o.fall+=o.vf*dt}const sh=o.fall<6?.07:0;o.tc+=dt;if(o.tc>.06&&o.fall<7){o.tc=0;for(let k=0;k<2;k++){const a=rr(0,6.28);PUFF(0,o.x+Math.cos(a)*o.W,rr(.2,1.2),o.z+Math.sin(a)*o.H,Math.cos(a)*rr(1.5,4),rr(.3,1.4),Math.sin(a)*rr(1.5,4),1,rr(2.6,4),rr(1.6,2.8),C_DST,.6,1.6,.12)}}
      if(o.fall<8)B[o.k].add(o.x+rr(-sh,sh),-o.fall,o.z+rr(-sh,sh),o.a,13,0,o.clk,1,o.up);continue}
  // rubble and broken wall pieces
  if(o.wait&&o.t<o.wait)continue;B.rubble.add(o.x,(o.y||0)-sink*1.1,o.z,o.a,14)}};
V.events=function(ev){for(const e of ev){if(e.x!==undefined&&G.vis[cellOf(e.x,e.z)]!==2){if((e.t==='boom'||e.t==='hit')&&!(e.y>2.5)&&e.s>=.4&&(!e.u||e.u.d.mv===0))V.scar(e.x,e.z,e.s,e);continue} // fought out of sight, found later
  if(e.t==='trace'||e.t==='muzzle')V.fired(e);
  switch(e.t){
  case'trace':{const dx=e.tx-e.x,dy=e.ty-e.y,dz=e.tz-e.z,l=hyp(dx,dy,dz)||1,sp=95,a=Math.atan2(dz,dx),b=Math.asin(dy/l),c=e.k==='flak'?[1,.7,.3]:[1,.92,.55];FX(e.x,e.y,e.z,dx/l*sp,dy/l*sp,dz/l*sp,e.k==='flak'?.13:.08,0,Math.max(.03,l/sp-.01),c,1,0,e.k==='snipe'?4:1.7,a,b);PUFF(2,e.x+Math.cos(a)*.2,e.y,e.z+Math.sin(a)*.2,0,0,0,.55,.8,.06,[1,.8,.42],.95);
    if(e.k==='flak'&&e.ty>4){if(Math.random()<.4){PUFF(1,e.tx+rr(-1,1),e.ty+rr(-.7,.7),e.tz+rr(-1,1),0,0,0,.35,.9,.3,C_BLK,.9);PUFF(0,e.tx,e.ty,e.tz,.2,.3,0,.5,1.4,1.1,C_BLK,.55)}}else if(Math.random()<.35){if(wet(e.tx,e.tz))PUFF(.3,e.tx,-.3,e.tz,0,2.4,0,.2,.6,.45,C_WTR,.7,2,-3);else PUFF(0,e.tx,.25,e.tz,rr(-.4,.4),1.1,rr(-.4,.4),.2,.75,.5,C_DST,.55);spark(e.tx,e.ty*.4,e.tz,.12,1)}break}
  case'muzzle':{const c=Math.cos(e.a),q=Math.sin(e.a),k=e.k==='he'?1.35:1;PUFF(2,e.x+c*.3,e.y,e.z+q*.3,0,0,0,1.1*k,1.9*k,.09,[1,.82,.45],1);for(let i=0;i<3;i++)PUFF(1,e.x+c*i*.28,e.y,e.z+q*i*.28,c*rr(3,7),rr(0,.6),q*rr(3,7),.24*k,.75*k,rr(.14,.26),C_GRY,.9,6);for(let i=0;i<3;i++)PUFF(0,e.x+c*.3,e.y,e.z+q*.3,c*rr(1,4)+rr(-.7,.7),rr(.2,.9),q*rr(1,4)+rr(-.7,.7),.35*k,1.35*k,rr(.7,1.3),[.6,.58,.55],.42,3,.3);if(e.k!=='rocket'&&e.y<3)GROUND(2,e.x,e.z,2.6*k,3*k,.1,[1,.6,.25],.4);break}
  case'hit':V.boom(e.x,Math.max(0,e.y-.5),e.z,e.s);break;case'boom':if(e.u)V.wreck(e);else{V.boom(e.x,(e.y||0),e.z,e.s,e);if(e.b)V.ruin(e.b)}break;
  case'die':if(e.u)V.fall(e);for(let i=0;i<4;i++)FX(e.x,.6,e.z,rr(-1.4,1.4),rr(1,3),rr(-1.4,1.4),rr(.08,.16),0,rr(.4,.8),i%2?[.42,.12,.1]:[.35,.33,.26],0,9);PUFF(0,e.x,.4,e.z,0,.5,0,.4,1.1,.7,C_DST,.45);break;
  case'pop':PUFF(2,e.x,e.y,e.z,0,0,0,.6,1,.1,[1,.9,.6],1);for(let i=0;i<5;i++)FX(e.x,e.y,e.z,rr(-3,3),rr(0,3),rr(-3,3),rr(.05,.1),0,rr(.5,.9),[.2,.2,.2],0,12);PUFF(0,e.x,e.y,e.z,0,.4,0,.3,.9,.8,C_BLK,.5);break;
  case'chute':for(let i=0;i<5;i++)PUFF(0,e.x+rr(-.6,.6),e.y+.5-i*.6,e.z+rr(-.6,.6),0,-1.2,0,.5,.8,1.4,C_STM,.6,.3);break;
  case'heal':FX(e.x+rr(-.4,.4),(e.y||1)+.4,e.z+rr(-.4,.4),0,1.4,0,.16,-.1,.7,[.4,.95,.5],1);break;
  case'rank':for(let i=0;i<10;i++)FX(e.x+rr(-.6,.6),(e.y||0)+1.5,e.z+rr(-.6,.6),0,rr(1,3),0,.14,0,.9,[1,.85,.3],1);break;
  case'place':for(let i=0;i<12;i++){const a=i*.524;PUFF(0,e.x+Math.cos(a)*2,.3,e.z+Math.sin(a)*2,Math.cos(a)*2.4,.4,Math.sin(a)*2.4,.7,2.2,rr(.8,1.4),C_DST,.5,2)}break;}}};
const cloudTex=()=>{ // smooth tiling cloud noise
  const S=128,R=rng(77),nd=new Uint8Array(S*S*4),oct=f=>{const g=Array.from({length:f*f},()=>R());return(x,y)=>{const a=x/S*f,b=y/S*f,i=a|0,j=b|0,u=a-i,v=b-j,s=t=>t*t*(3-2*t),q=(m,n)=>g[(n%f)*f+m%f];return(q(i,j)*(1-s(u))+q(i+1,j)*s(u))*(1-s(v))+(q(i,j+1)*(1-s(u))+q(i+1,j+1)*s(u))*s(v)}};
  const L=[0,1,2].map(()=>[oct(4),oct(8),oct(16),oct(32)]);for(let y=0;y<S;y++)for(let x=0;x<S;x++)for(let c=0;c<4;c++)nd[(y*S+x)*4+c]=c===3?255:255*clamp((L[c][0](x,y)*.42+L[c][1](x,y)*.3+L[c][2](x,y)*.18+L[c][3](x,y)*.1-.5)*1.7+.5,0,1);
  const t=new THREE.DataTexture(nd,S,S,THREE.RGBAFormat,THREE.UnsignedByteType);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t};
V.initPuffs=function(){const t=V.cloud;
  const mk=(n,vs,fs,order)=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]),3));const A=['iP','iQ','iR'].map(k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a});
    const m=new THREE.Mesh(g,V.mk(GLSL+vs,GLSL+fs,{transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}));m.frustumCulled=false;m.renderOrder=order;V.scene.add(m);return{g,A,m}};
  const head=HGT+`in vec3 position;in vec4 iP,iQ,iR;uniform mat4 projectionMatrix,viewMatrix;out vec2 vU,vR;out vec4 vQ,vI;out float vY;`;
  V.PM=mk(V.pfMax,head+`void main(){vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float c=cos(iR.x),s=sin(iR.x);vU=position.xy;vR=vec2(c*vU.x-s*vU.y,s*vU.x+c*vU.y);vQ=iQ;vI=iR;vec3 p=iP.xyz+(rt*vU.x+up*vU.y)*iP.w;vY=p.y;p.y+=hgt(iP.xz);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   `uniform sampler2D uCloud;in vec2 vU,vR;in vec4 vQ,vI;in float vY;out vec4 o;
   void main(){float r2=dot(vU,vU);if(r2>1.)discard;float age=vI.y,kind=vI.z,ground=kind>.2&&kind<.4?smoothstep(-.5,.2,vY):smoothstep(0.,.9,vY);
    if(kind>1.5){float g=pow(1.-sqrt(r2),2.)*vQ.a*(1.-age)*ground;o=vec4(vQ.rgb*g*1.6+vec3(pow(g,3.)),g*.25);return;}
    vec2 q=vR*.21+vec2(vI.w,vI.w*7.3);vec3 n=texture(uCloud,q+age*.05).rgb,n2=texture(uCloud,q*2.7-age*.09).rgb;float cl=n.r*.65+n2.g*.35,h=sqrt(1.-r2);
    float dn=h*1.15+(cl-.5)*1.5-.28-age*age*.95,al=smoothstep(0.,.42,dn)*ground;if(al<.004)discard;
    vec3 N=normalize(vec3(vU*.9+(n.gb-.5)*1.7,h+.25));vec3 L=normalize(vec3(-.55,.62,.5));float lt=.4+1.05*max(dot(N,L),0.)+.5*(cl-.5);
    vec3 c=vQ.rgb*lt;float a=al*vQ.a*(1.-smoothstep(.55,1.,age));
    if(kind>.5){float heat=clamp(1.18-age*1.75+(cl-.5)*1.25+h*.25,0.,1.3);vec3 f=mix(vec3(.5,.07,.015),vec3(1.,.36,.06),smoothstep(.18,.55,heat));f=mix(f,vec3(1.,.8,.34),smoothstep(.5,.85,heat));f=mix(f,vec3(1.,.97,.85),smoothstep(.9,1.2,heat));float k=smoothstep(.1,.42,heat);o=vec4(mix(c*a,f*al*1.1,k),mix(a,al*.82,k));return;}
    o=vec4(c*a,a);}`,5);
  V.GM=mk(180,head+`void main(){float c=cos(iR.x),s=sin(iR.x);vU=position.xy;vR=vec2(c*vU.x-s*vU.y,s*vU.x+c*vU.y);vQ=iQ;vI=iR;vY=iP.y;vec2 g=iP.xz+vU*iP.w;gl_Position=projectionMatrix*viewMatrix*vec4(g.x,iP.y+hgt(g),g.y,1.);gl_Position.z-=2.4/gl_Position.w;}`,
   `uniform sampler2D uCloud;in vec2 vU,vR;in vec4 vQ,vI;in float vY;out vec4 o;void main(){float r=length(vU);if(r>1.)discard;float age=vI.y,n=texture(uCloud,vR*.3+vI.w).r;
    if(vI.z<.5){float a=smoothstep(1.,.25,r+(n-.5)*1.1)*smoothstep(1.,.72,r)*vQ.a*(1.-smoothstep(.7,1.,age));o=vec4(vQ.rgb*a,a);}
    else if(vI.z<1.5){float a=smoothstep(.62,.9,r)*smoothstep(1.,.93,r)*vQ.a*(1.-age)*(.6+.8*n);o=vec4(vQ.rgb*a,a*.5);}
    else{float a=pow(1.-r,1.8)*vQ.a*(1.-age);o=vec4(vQ.rgb*a,0.);}}`,1.5)};
V.stepPuffs=function(dt){V.shake*=Math.exp(-dt*5.5);
  for(let i=V.later.length-1;i>=0;i--){const l=V.later[i];if((l.t-=dt)<=0){V.later.splice(i,1);V.boom(l.x,l.y,l.z,l.s);S.noise('boom',1100,.5,.5*clamp(1.1-hyp(l.x-V.cam.x,l.z-V.cam.z)/75,0,1)+.001,90)}}
  for(let i=V.fires.length-1;i>=0;i--){const f=V.fires[i];f.t-=dt;if(f.t<=0){V.fires.splice(i,1);continue}if(G.vis[cellOf(f.x,f.z)]!==2||!on(f.x,f.z,80))continue;const k=f.s*Math.min(1,f.t/3);if(Math.random()<dt*9)PUFF(1,f.x+rr(-.6,.6)*k,.25,f.z+rr(-.6,.6)*k,rr(-.2,.3),rr(1.1,2)*Math.sqrt(k),rr(-.2,.2),.55*k,.25*k,rr(.45,.8),C_BLK,.9,.6,.8);if(Math.random()<dt*3.6)PUFF(0,f.x+rr(-.4,.4)*k,1.1*k,f.z+rr(-.4,.4)*k,.7,rr(1.7,2.6),rr(-.15,.25),.4*k,rr(1.3,2)*k,rr(2.2,3.4),C_BLK,.42,.35,.25);if(Math.random()<dt*2)spark(f.x,.4,f.z,.15,1)}
  const m=V.vp,P=V.pf;for(let i=P.length-1;i>=0;i--){const p=P[i];p.t+=dt;if(p.t<0){p.dz=1e9;continue}if(p.t>=p.life){P[i]=P[P.length-1];P.pop();continue}const d=Math.exp(-p.drag*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d+p.lift*dt;p.x+=(p.vx+.25)*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.dz=m[3]*p.x+m[7]*p.y+m[11]*p.z}
  P.sort((a,b)=>b.dz-a.dz);const W=(L,X,n)=>{const[a,b,c]=X.A.map(q=>q.array);let i=0;for(const p of L){if(i>=n*4)break;if(p.t<0)continue;const f=p.t/p.life,g=1-(1-f)*(1-f);a[i]=p.x;a[i+1]=p.y;a[i+2]=p.z;a[i+3]=p.s0+(p.s1-p.s0)*g;b[i]=p.c[0];b[i+1]=p.c[1];b[i+2]=p.c[2];b[i+3]=p.a*(p.kind<.5&&X===V.PM?Math.min(1,f*9):1);c[i]=p.r;c[i+1]=f;c[i+2]=p.kind;c[i+3]=p.q;i+=4}X.g.instanceCount=i/4;X.m.visible=i>0;for(const q of X.A)q.needsUpdate=true};W(P,V.PM,V.pfMax);
  for(let i=V.gd.length-1;i>=0;i--){const g=V.gd[i];g.t+=dt;if(g.t>=g.life)V.gd.splice(i,1)}W(V.gd,V.GM,180)};
// how hard a building is working, 0 to about 1.2: drives its machines
const busy=b=>{if(b.done<1)return 0;const p=b.p;if(b.d.gen)return 1;if(!p)return b.d.civ?.6:0;if(p.low)return 0;if(b.d.takes)return G.t-b.actT<14?1.1:.3;if(b.d.makes){const q=p.que[queOf(Object.keys(UNITS).find(k=>UNITS[k].bld===b.k))];return q&&q.length&&!p.stall[b.k==='hangar'?'hangar':b.k==='aero'?'aero':UNITS[q[0].k].cat]?1.15:.3}if(b.k==='power')return .5+.6*Math.min(1,p.use/Math.max(.1,p.grid));return .9};
const SMOKE={refMet:[[-1.9,5.2,1.8,0],[-.8,4.1,1.8,0],[.2,4.6,2.3,0,1]],factory:[[-3.2,5.2,-1.9,0],[-2.4,4.6,-1.9,0],[-1.6,5,-1.9,0,1]],refOil:[[2.3,4.15,-2.3,2],[-.1,4.6,1.2,1]],refUra:[[-1.2,3.2,-1.4,1],[-1.2,3.2,1.3,1]],power:[[-2.9,5.8,-1.9,0],[-1.7,5.8,-1.9,0],[2.5,1.8,1.7,1]]}; // x, y, z, kind (0 smoke, 1 steam, 2 flame), from level
/* ---------- each frame ---------- */
const MUL=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
V.size=function(w,h,dpr){V.w=w;V.h=h;V.dpr=dpr;V.r.setPixelRatio(dpr);V.r.setSize(w,h,false);V.camera.aspect=w/h;V.camera.fov=w<h?40:32;V.camera.updateProjectionMatrix()};
V.aim=function(dt){const c=V.cam,k=1-Math.exp(-dt*11);c.tx=clamp(c.tx,6,WORLD-6);c.tz=clamp(c.tz,6,WORLD-6);c.td=clamp(c.td,13,230);c.x+=(c.tx-c.x)*k;c.z+=(c.tz-c.z)*k;c.d+=(c.td-c.d)*k;c.yaw+=(c.tyaw-c.yaw)*k;
  const p=.96,h=Math.cos(p)*c.d,C=V.camera,gh=hAt(c.x,c.z);c.y=c.y===undefined?gh:c.y+(gh-c.y)*(1-Math.exp(-dt*4));C.position.set(c.x+Math.sin(c.yaw)*h,c.y+Math.sin(p)*c.d,c.z+Math.cos(c.yaw)*h);const q=V.calm?0:V.shake*c.d*.006,sx=Math.sin(V.time*61)*q,sz=Math.cos(V.time*53)*q;C.position.x+=sx;C.position.z+=sz;C.lookAt(c.x+sx,c.y,c.z+sz);C.updateMatrixWorld();V.vp=MUL(C.projectionMatrix.elements,C.matrixWorldInverse.elements);V.pxu=V.h*V.dpr/(2*Math.tan(C.fov*Math.PI/360));V.U.uPx.value=V.pxu};
V.project=function(x,y,z){y+=hAt(x,z);const m=V.vp,w=m[3]*x+m[7]*y+m[11]*z+m[15];return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5+.5)*V.w,(.5-(m[1]*x+m[5]*y+m[9]*z+m[13])/w*.5)*V.h,w]};
V.ground=function(px,py){const C=V.camera,p=C.position,e=C.matrixWorld.elements,t=Math.tan(C.fov*Math.PI/360),a=(px/V.w*2-1)*t*C.aspect,b=(1-py/V.h*2)*t,d=[e[0]*a+e[4]*b-e[8],e[1]*a+e[5]*b-e[9],e[2]*a+e[6]*b-e[10]],dy=Math.min(d[1],-.05);let s=-p.y/dy;if(V.top>.3){let a=(V.top-p.y)/dy,b=s;const st=Math.max(.02,1.1/hyp(d[0],dy,d[2]));for(let t=a;t<b;t+=st)if(p.y+dy*t<=hAt(p.x+d[0]*t,p.z+d[2]*t)){b=t;a=t-st;for(let i=0;i<5;i++){const m=(a+b)/2;p.y+dy*m<=hAt(p.x+d[0]*m,p.z+d[2]*m)?b=m:a=m}break}s=b}return[p.x+d[0]*s,p.z+d[2]*s]};
const on=(x,z,m)=>{const q=V.project(x,0,z);return q[2]>0&&q[0]>-m&&q[0]<V.w+m&&q[1]>-m&&q[1]<V.h+m};
V.groundY=function(u){const c=cellOf(u.rx,u.rz),tb=G.bg[c];if(tb&&tb.k==='trench')return u.arm==='inf'?-.62:-.18;if(G.T[c]!==1)return 0;if(u.d.mv===1)return -.42;if(G.gp[c])return .47;return u.adrift?-1.12+Math.sin(V.time*2+u.id)*.07:-.95};
const skin=b=>{const k=b.k.replace('_z','');return b.v===1&&BM[k+'2']?k+'2':k};
// a barrier tile reaches out to its neighbours, so a drawn line becomes one continuous wall
function arms(b,B,rise){if(b.armV!==G.ver){b.armV=G.ver;b.arms=[];const J=(i,j)=>{const o=G.bg[(b.cy+j)*N+b.cx+i];return o&&o!==b&&o.d.bar&&o.p===b.p&&!!o.d.soft===!!b.d.soft&&(!b.d.soft||o.k===b.k)?o:null};
    if(!b.d.gate)for(const[i,j,a]of[[1,0,0],[0,1,Math.PI/2],[1,1,Math.PI/4],[-1,1,Math.PI*.75],[-1,0,Math.PI],[0,-1,-Math.PI/2]]){const o=J(i,j);if(!o)continue;const back=i<0&&!j||j<0;if(back&&!(o.d.gate||o.k==='wtower'))continue;if(i&&j&&(J(i,0)||J(0,j)))continue;const k=b.k==='wtower'?(o.d.gate||o.k==='wtower'?'wall':o.k):b.k;if(b.k==='wtower'&&back)continue;b.arms.push(['a_'+k,a,i&&j?1.414:1,i,j])}}
  for(const[k,a,l,i,j]of b.arms)for(let n=0;n<(l>1?2:1);n++)B[k].add(b.x+i*(l>1?.5+n:1),0,b.z+j*(l>1?.5+n:1),a,b.p.al,0,0,Math.max(.02,rise),0,36)}
/* ---------- streets, highways, ferry lanes: one ribbon mesh ---------- */
V.roads=function(){V.roadV=G.linkV;const P=[],S=[],quad=(a,b,w,y,k,s0,s1,na,nb)=>{const v=(p,n,e,s)=>{P.push(p[0]+n[0]*w*e,y,p[1]+n[1]*w*e);S.push(e*w,s,k)};v(a,na,-1,s0);v(a,na,1,s0);v(b,nb,1,s1);v(a,na,-1,s0);v(b,nb,1,s1);v(b,nb,-1,s1)};
  const line=(L,w,y,k)=>{const n=L.map((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=hyp(dx,dz)||1;return[-dz/l,dx/l]});for(let i=0;i<L.length-1;i++)quad(L[i],L[i+1],w,y,k,L[i][2],L[i+1][2],n[i],n[i+1])};
  const T=[];for(const t of G.towns)if(!t.wk){for(const[a,b,c,d]of t.streets){const l=hyp(c-a,d-b)*CS,n=Math.max(1,Math.ceil(l/2.5)),L=[];for(let i=0;i<=n;i++)L.push([t.x+(a+(c-a)*i/n)*CS,t.z+(b+(d-b)*i/n)*CS,l*i/n]);T.push([L,t.kind==='village'?1:0])}if(t.pier){const l=hyp(t.pier[0]-t.cx,t.pier[1]-t.cy)*CS,L=[],n=Math.max(6,Math.ceil(l/2.5));for(let i=0;i<=n;i++)L.push([t.x+(t.pier[0]-t.cx)*CS*i/n,t.z+(t.pier[1]-t.cy)*CS*i/n,l*i/n]);T.push([L,0])}}
  for(const[L,v]of T)if(!v)line(L,2.55,.035,3);for(const[L,v]of T)line(L,v?1.35:1.65,.045,v?4:0);
  for(const l of G.links){const L=l.pts.filter(p=>p[2]<=l.len*l.f+4);if(L.length>1)line(L,l.sea?.5:2.05,l.sea?-.37:.05,l.sea?2:1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setAttribute('aS',new THREE.BufferAttribute(new Float32Array(S),3));
  if(!V.rm){V.rm=new THREE.Mesh(g,V.mk(GLSL+HGT+`in vec3 position,aS;uniform mat4 projectionMatrix,viewMatrix;out vec3 vW,vS;void main(){vW=position;vW.y+=hgt(vW.xz);vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);gl_Position.z-=(aS.z>1.5&&aS.z<2.5?0.:2.2)/gl_Position.w;}`,
    GLSL+FRAG_COMMON+`in vec3 vW,vS;out vec4 o;void main(){vec2 p=vW.xz;float k=vS.z,x=abs(vS.x),n=texture(uNoise,p*.09).r,al=1.;vec3 c=vec3(.235,.235,.23)*(.82+.4*n);float w=max(fwidth(vS.x),.03);
     if(k<.5){c=mix(c,vec3(.78,.76,.7),(1.-smoothstep(.05,.05+w,x))*step(.5,fract(vS.y/2.4))*.75);}
     else if(k<1.5){c=mix(c,vec3(.86,.85,.8),1.-smoothstep(.06,.06+w,abs(x-1.8)));c=mix(c,vec3(.93,.74,.2),(1.-smoothstep(.07,.07+w,x))*step(.42,fract(vS.y/4.2)));}
     else if(k<2.5){c=vec3(.8,.92,.95);al=step(.55,fract(vS.y/3.2-uT*.25))*(1.-smoothstep(.1,.2,x))*.55;if(al<.01)discard;}
     else if(k<3.5){c=vec3(.62,.6,.55)*(.86+.28*n);vec2 g=abs(fract(p*.9)-.5);if(max(g.x,g.y)>.465)c*=.86;}
     else{c=vec3(.5,.43,.32)*(.8+.45*n);al=1.-smoothstep(.95,1.35,x+n*.3);}
     c*=vec3(1.08,1.02,.92);o=vec4(shroud(c,seen(p)),al);}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide}));V.rm.frustumCulled=false;V.rm.renderOrder=1.2;V.scene.add(V.rm)}else{V.rm.geometry.dispose&&V.rm.geometry.dispose();V.rm.geometry=g}V.rm.visible=P.length>0};
const along=(L,s)=>{let a=0,b=L.length-1;while(b-a>1){const m=a+b>>1;L[m][2]<=s?a=m:b=m}const p=L[a],q=L[b],f=clamp((s-p[2])/Math.max(.01,q[2]-p[2]),0,1);return[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,Math.atan2(q[1]-p[1],q[0]-p[0])]};
const CARS=['car1','car2','car3','car1','car2','car5','car3','car4'];
V.civics=function(dt,B){if(V.roadV!==G.linkV)V.roads();const T=V.time,lit=(x,z)=>G.vis[cellOf(x,z)]===2;
  if(!V.deco){V.deco=[];const R=rng(5);for(const t of G.towns)if(!t.wk){const D=[];t.streets.forEach(([a,b,c,d],si)=>{const l=hyp(c-a,d-b)*CS,ux=(c-a)*CS/l,uz=(d-b)*CS/l;let k=0;for(let s=3;s<l-2;s+=t.kind==='village'?11:6.5){const e=k++&1?1:-1,x=t.x+a*CS+ux*s-uz*2.25*e,z=t.z+b*CS+uz*s+ux*2.25*e;if(G.bg[cellOf(x,z)]||t.streets.some(([p,q,r,w],j)=>j!==si&&(()=>{const u=(r-p)*CS,v=(w-q)*CS,X=x-t.x-p*CS,Z=z-t.z-q*CS,m=clamp((X*u+Z*v)/(u*u+v*v),0,1);return hyp(X-u*m,Z-v*m)<2.2})()))continue;const r=R();D.push([r<.5?'lamp':r<.86?'stree':'bench',x,z,Math.atan2(-ux*e,uz*e)])}});V.deco.push([t,D])}}
  for(const[t,D]of V.deco){if(!on(t.x,t.z,160+3500/V.cam.d))continue;if(V.cam.d<150)for(const[k,x,z,a]of D)if(G.vis[cellOf(x,z)]&&on(x,z,60))B[k==='lamp'?(t.lit?'lamp1':'lamp0'):k].add(x,0,z,a,11);
    if(!t.blds.length||V.cam.d>125||t.fight||G.t-t.fear<25)continue; // people shelter while there is fighting
    const calm=t.p?.45+t.acc/140+t.eco/220:.3,Z=t.kind==='city'?26:t.kind==='town'?14:7,n=Z*calm|0;
    for(let i=0;i<n;i++){const S=t.streets[i%t.streets.length],l=hyp(S[2]-S[0],S[3]-S[1])*CS,sp=.9+(i%5)*.13,s=(T*sp+i*17.77)%(l*2),back=s>l,q=back?l*2-s:s,ux=(S[2]-S[0])*CS/l,uz=(S[3]-S[1])*CS/l,e=i&1?1:-1,x=t.x+S[0]*CS+ux*q-uz*2.05*e,z=t.z+S[1]*CS+uz*q+ux*2.05*e;if(!lit(x,z)||!on(x,z,30)||G.bg[cellOf(x,z)])continue;B['cit'+(1+(i*7+(i>>2))%4)].add(x,.02,z,Math.atan2(uz,ux)+(back?Math.PI:0),11,0,64+(T*sp*3.1+i)%6.283)}
    const m=(t.kind==='city'?9:t.kind==='town'?4:1)*calm|0;for(let i=0;i<m;i++){const S=t.streets[(i*3+1)%t.streets.length],l=hyp(S[2]-S[0],S[3]-S[1])*CS,s=(T*4.2+i*13.7)%(l*2),back=s>l,q=back?l*2-s:s,ux=(S[2]-S[0])*CS/l,uz=(S[3]-S[1])*CS/l,e=back?-1:1,x=t.x+S[0]*CS+ux*q-uz*.8*e,z=t.z+S[1]*CS+uz*q+ux*.8*e;if(lit(x,z)&&on(x,z,50))B[CARS[i%8]].add(x,.05,z,Math.atan2(uz,ux)+(back?Math.PI:0),11,0,0,1,0,68)}}
  for(const l of G.links){if(l.f<1)continue;if(l.sea){const D=l.len/3.6,w=9,c=(T+l.id*7)%(2*(D+w)),go=c<D+w,s=clamp((go?c:c-D-w)*3.6,0,l.len),[x,z,a]=along(l.pts,go?s:l.len-s);if(lit(x,z)&&on(x,z,120)){B.ferry.add(x,-.4+Math.sin(T*1.2+l.id)*.05,z,a+(go?0:Math.PI),l.p.al);if(s>1&&s<l.len-1&&Math.random()<dt*8)GROUND(1,x-Math.cos(a)*(go?2.6:-2.6),z-Math.sin(a)*(go?2.6:-2.6),.4,2,1.6,C_WTR,.45,-.37)}continue}
    if(V.cam.d>150)continue;const n=Math.ceil(l.len/26*(.5+(l.a.eco+l.b.eco)/130));for(let i=0;i<n;i++)for(const e of[1,-1]){const s=(T*8.5+i*l.len/n+(e<0?9:0))%l.len,[x,z,a]=along(l.pts,e>0?s:l.len-s);if(!lit(x,z)||!on(x,z,50))continue;const c=cellOf(x,z),y=G.T[c]===1&&G.gp[c]?.5:.06;if(G.T[c]===1&&!G.gp[c])continue;const f=a+(e<0?Math.PI:0);B[CARS[(i*2+(e>0?0:3))%8]].add(x-Math.sin(f)*.95,y,z+Math.cos(f)*.95,f,11,0,0,1,0,68)}}
  if(!V.lines||T-V.lineT>2){V.lineT=T;V.network()}
  for(const[k,x,z,a]of V.lines)if(G.vis[cellOf(x,z)]&&on(x,z,90))B[k].add(x,0,z,a,11)};
/* ---------- power lines and fuel pipelines: drawn as ribbons that never get thinner than a pixel ---------- */
const onStreet=(x,z,r=2.7)=>{for(const t of G.towns)if(!t.wk&&hyp(t.x-x,t.z-z)<70)for(const[a,b,c,d]of t.streets){const u=(c-a)*CS,v=(d-b)*CS,X=x-t.x-a*CS,Z=z-t.z-b*CS,m=clamp((X*u+Z*v)/(u*u+v*v||1),0,1);if(hyp(X-u*m,Z-v*m)<r)return true}return false};
const onRoad=(x,z,r=3,now=0)=>{for(const l of G.links)if(!l.sea&&!l.dead)for(const p of l.pts)if((!now||p[2]<=l.len*l.f+4)&&Math.abs(p[0]-x)<r+3&&Math.abs(p[1]-z)<r+3&&hyp(p[0]-x,p[1]-z)<r)return true;return onStreet(x,z)};
const poleOk=(x,z)=>{const c=cellOf(x,z),X=c%N,Y=c/N|0;if(X<2||Y<2||X>N-3||Y>N-3||G.T[c]===1||G.hw[c])return false;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(G.bg[c+j*N+i])return false;for(const n of G.nodes)if(n.amt>0&&hyp(n.x-x,n.z-z)<7)return false;return!onRoad(x,z)};
// a pipe route that walks round buildings, dives under roads and prefers open ground
function pipeRoute(ax,az,bx,bz){const m=16,A=[ax/CS|0,az/CS|0],Z=[bx/CS|0,bz/CS|0],x0=Math.max(1,Math.min(A[0],Z[0])-m),y0=Math.max(1,Math.min(A[1],Z[1])-m),x1=Math.min(N-2,Math.max(A[0],Z[0])+m),y1=Math.min(N-2,Math.max(A[1],Z[1])+m),W=x1-x0+1,H=y1-y0+1,D=new Float32Array(W*H).fill(1e9),F=new Int32Array(W*H).fill(-1),Q=[],q0=(A[1]-y0)*W+A[0]-x0,q1=(Z[1]-y0)*W+Z[0]-x0;D[q0]=0;Q[0]=[q0];
  for(let d=0;d<Q.length;d++){const L=Q[d];if(!L)continue;for(const q of L){if((D[q]|0)!==d)continue;if(q===q1){d=1e9;break}const x=q%W,y=q/W|0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){if(!i&&!j)continue;const X=x+i,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;const c=(Y+y0)*N+X+x0,b=G.bg[c],end=hyp(X+x0-A[0],Y+y0-A[1])<3.5||hyp(X+x0-Z[0],Y+y0-Z[1])<2.5;if(b&&!end)continue;const w=(i&&j?14:10)*(b?1:G.T[c]===2?6:G.T[c]===1?3:G.T[c]===3?1.6:1)*(G.hw[c]?3:1),k=D[q]+w,o=Y*W+X;if(k<D[o]){D[o]=k;F[o]=q;(Q[k|0]=Q[k|0]||[]).push(o)}}}}
  if(D[q1]>=1e9)return[[ax,az],[bx,bz]];const P=[];for(let q=q1;q>=0;q=F[q])P.push([(q%W+x0+.5)*CS,((q/W|0)+y0+.5)*CS]);P.reverse();return P}
V.network=function(){let key=G.ver+'|'+G.linkV;for(const t of G.towns)if(!t.wk)key+=(t.grid?t.grid.id:0)+','+(t.depot?t.depot.id:0)+(t.fuelled?'f':'')+';';for(const b of G.blds)if(b.k==='grid'&&b.wf)key+=b.id+'w'+b.wf.id+' ';for(const b of G.blds)if((b.k==='grid'||b.k==='depot'||b.k==='power'||b.k==='refOil'||b.k==='refUra')&&b.done>=1)key+=b.id+' ';if(V.lines&&V.netK===key)return;V.netK=key;V.lines=[];const P=[],D=[],E=[];
  const seg=(a,b,r,k,s0=0,s1=0)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];for(const[p,e,s]of[[a,-1,s0],[a,1,s0],[b,1,s1],[a,-1,s0],[b,1,s1],[b,-1,s1]]){P.push(...p);D.push(...d);E.push(e,r,k,s)}};
  const near=(b,ks)=>{let w=null,wd=1e9;for(const q of G.blds)if(ks.includes(q.k)&&q.p===b.p&&q.done>=1){const d=hyp(q.x-b.x,q.z-b.z);if(d<wd){wd=d;w=q}}return w};
  // corners that take a line round any settlement standing in its way
  const round=(a,b,dep=0)=>{const l=hyp(b.x-a.x,b.z-a.z);if(dep>3||l<20)return[];const ux=(b.x-a.x)/l,uz=(b.z-a.z)/l;let hit=null,hs=1e9;for(const t of G.towns)if(!t.wk&&t.blds.length){const r=KIND[t.kind].zone*CS,s=(t.x-a.x)*ux+(t.z-a.z)*uz,o=-(t.x-a.x)*uz+(t.z-a.z)*ux;if(s<4||s>l-4||Math.abs(o)>r*.92||hyp(a.x-t.x,a.z-t.z)<r+1||hyp(b.x-t.x,b.z-t.z)<r+1)continue;if(s<hs){hs=s;hit=[t,r,o]}}
    if(!hit)return[];const[t,r,o]=hit;for(const sd of o>0?[-1,1]:[1,-1]){const x=t.x-uz*sd*(r+7),z=t.z+ux*sd*(r+7);if(x<8||z<8||x>WORLD-8||z>WORLD-8||G.T[cellOf(x,z)]===1)continue;const m={x,z};return[...round(a,m,dep+1),m,...round(m,b,dep+1)]}return[]};
  const line=(a,b,town)=>{const K=[[a.x,a.z,a.k==='power'?3.4:2.7]],W=[a,...(town?[]:round(a,b)),b];for(let j=1;j<W.length;j++)leg(K,W[j-1],W[j],town||j<W.length-1);hang(K,b,town)};
  const leg=(K,a,b,town)=>{const l=hyp(b.x-a.x,b.z-a.z)||1,ux=(b.x-a.x)/l,uz=(b.z-a.z)/l,n=Math.max(1,Math.round(l/11));
    for(let i=1;i<n+(town?1:0);i++){let best=null,bc=1e9;for(const e of[0,1.6,-1.6,3.2,-3.2,4.6,-4.6])for(const o of[0,2,-2,4,-4,6.5,-6.5,9,-9]){const c=Math.abs(e)*.8+Math.abs(o);if(c>=bc)continue;const x=a.x+ux*(l*i/n+e)-uz*o,z=a.z+uz*(l*i/n+e)+ux*o;if(poleOk(x,z)){bc=c;best=[x,z]}}if(best)K.push([best[0],best[1],5.3,1])}};
  const hang=(K,b,town)=>{if(!town)K.push([b.x,b.z,2.7]);
    // wide water: the line comes down at the shore and carries on as a cable under the sea
    for(let i=K.length-1;i>0;i--){const p=K[i-1],q=K[i],w=hyp(q[0]-p[0],q[1]-p[1]);if(w<26)continue;const wet=f=>G.T[cellOf(p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f)]===1;let a=0,b=1;const s=1/w;while(a<1&&!wet(a))a+=s;while(b>0&&!wet(b))b-=s;if(b-a<.5)continue;const at=f=>[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,-.7,0,1];K.splice(i,0,at(Math.min(1,a+s)),at(Math.max(0,b-s)))}
    K.forEach((p,i)=>{if(!p[3])return;const q=K[i-1],r=K[i+1]||p,s=Math.atan2(r[1]-q[1],r[0]-q[0]);p[4]=s;V.lines.push(['pylon',p[0],p[1],s])});
    for(let i=1;i<K.length;i++){const p=K[i-1],q=K[i],w=hyp(q[0]-p[0],q[1]-p[1]);if(p[4]===1&&!p[3]&&q[4]===1&&!q[3])continue;const h0=hAt(p[0],p[1]),h1=hAt(q[0],q[1]);for(const t of[0,1])for(const s of[-1,1]){const at=(o)=>{const a=o[3]?o[4]:Math.atan2(q[1]-p[1],q[0]-p[0]),e=o[3]?1.05:.35;return[o[0]-Math.sin(a)*e*s,o[1]+Math.cos(a)*e*s,o[3]?(t?5.25:4.35):o[2]+t*.25]},A=at(p),B=at(q),M=6;let L=null;for(let k=0;k<=M;k++){const f=k/M,y=(h0+A[2])*(1-f)+(h1+B[2])*f-w*.055*4*f*(1-f),x=A[0]+(B[0]-A[0])*f,z=A[1]+(B[1]-A[1])*f,c=[x,p[3]&&q[3]?Math.max(y,hAt(x,z)+1.6):y,z];if(L)seg(L,c,.022,0);L=c}}}};
  const pipe=(a,b,on)=>{const R=pipeRoute(a[0],a[1],b[0],b[1]),L=[];for(let i=0;i<R.length;i++){const[x,z]=R[i];if(i&&i<R.length-1){const p=R[i-1],q=R[i+1];if(Math.abs((q[0]-x)-(x-p[0]))+Math.abs((q[1]-z)-(z-p[1]))<.01&&i%3)continue}L.push([x,z])}
    // finer steps, so the pipe hugs the ground and can dip under a road
    let o=null,s=0,n=0;for(let i=1;i<L.length;i++){const p=L[i-1],q=L[i],w=hyp(q[0]-p[0],q[1]-p[1]),m=Math.max(1,Math.ceil(w/1.4));for(let k=i>1?1:0;k<=m;k++){const f=k/m,x=p[0]+(q[0]-p[0])*f,z=p[1]+(q[1]-p[1])*f,c=cellOf(x,z),low=G.T[c]===1||onRoad(x,z,2.8,1),y=hAt(x,z)+(low?-.5:.42),e=[x,y,z];if(o){const l=hyp(x-o[0],z-o[2]);if(l<.01)continue;seg(o,e,.17,on?1:3,s,s+l);const sh=l=>[l[0]-SUN[0]/SUN[1]*.42,hAt(l[0],l[2])+.05,l[2]-SUN[2]/SUN[1]*.42];if(!low&&o[1]>hAt(o[0],o[2]))seg(sh(o),sh(e),.17,2);s+=l;if(!low&&++n%3===0)seg([x,hAt(x,z)-.1,z],[x,hAt(x,z)+.4,z],.09,4)}o=e}}};
  for(const b of G.blds)if(b.k==='grid'&&b.done>=1){const w=near(b,['power']);if(w)line(w,b);if(b.wf){let m=null,md=1e9;for(const q of b.wf.blds)if(!q.gone){const d=hyp(q.x-b.x,q.z-b.z);if(d<md){md=d;m=q}}if(m)line(m,b)}for(const t of G.towns)if(t.grid===b){const a=Math.atan2(b.z-t.z,b.x-t.x),r=KIND[t.kind].zone*CS*.8;line(b,{x:t.x+Math.cos(a)*r,z:t.z+Math.sin(a)*r},1)}}
    else if(b.k==='depot'&&b.done>=1){const w=near(b,['refOil','refUra']);if(w)pipe([w.x,w.z+w.h],[b.x,b.z],1);for(const t of G.towns)if(t.depot===b){const a=Math.atan2(b.z-t.z,b.x-t.x);let e=null;for(let r=KIND[t.kind].zone*CS*.62;r<KIND[t.kind].zone*CS+14&&!e;r+=1.5)for(const q of[0,.25,-.25,.5,-.5]){const x=t.x+Math.cos(a+q)*r,z=t.z+Math.sin(a+q)*r;if(poleOk(x,z)){e=[x,z];break}}if(!e)continue;pipe([b.x,b.z],e,t.fuelled);V.lines.push(['valve',e[0],e[1],a])}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setAttribute('aD',new THREE.BufferAttribute(new Float32Array(D),3));g.setAttribute('aE',new THREE.BufferAttribute(new Float32Array(E),4));
  if(!V.nm){V.nm=new THREE.Mesh(g,V.mk(GLSL+`in vec3 position,aD;in vec4 aE;uniform mat4 projectionMatrix,viewMatrix;uniform float uPx;out vec3 vW;out vec4 vE;void main(){vec4 v=viewMatrix*vec4(position,1.);vec3 d=mat3(viewMatrix)*aD,s=cross(normalize(d+vec3(1e-5)),normalize(v.xyz));s=length(s)<1e-4?vec3(1.,0.,0.):normalize(s);float r=max(aE.y,(aE.z<.5?.42:aE.z>3.5?.5:1.)*-v.z/uPx);v.xyz+=s*aE.x*r;vW=position;vE=aE;gl_Position=projectionMatrix*v;if(aE.z>1.5&&aE.z<2.5)gl_Position.z-=1.2/gl_Position.w;}`,
    GLSL+FRAG_COMMON+`in vec3 vW;in vec4 vE;out vec4 o;void main(){float k=vE.z,x=vE.x,f=seen(vW.xz);if(f<.06)discard;vec3 c=vec3(.09,.09,.085);float al=1.;
     if(k<.5)al=.9;else if(k<1.5||k>2.5&&k<3.5){float l=sqrt(max(1.-x*x,0.));c=vec3(.7,.68,.6)*(.42+.62*l)+.25*pow(max(1.-abs(x+.3)*2.,0.),3.);float s=fract(vE.w/5.);c=mix(c,vec3(.8,.42,.13)*(.45+.6*l),step(s,.09));c*=1.-.35*step(abs(fract(vE.w/2.5)-.5),.02);if(k<2.)c+=vec3(.35,.2,.05)*smoothstep(.86,1.,sin(vE.w*.9-uT*4.))*l;}
     else if(k<2.5){c=vec3(.03,.04,.07);al=.38;}else c=vec3(.33,.34,.33)*(1.-.3*x);
     o=vec4(shroud(c,f),al);}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide}));V.nm.frustumCulled=false;V.nm.renderOrder=1.3;V.scene.add(V.nm)}else{V.nm.geometry.dispose();V.nm.geometry=g}V.nm.visible=P.length>0};
// how far a gun has run back since it last fired: a jolt, then a slower return. kind: [jolt, return] in seconds
V.chutes=[]; // canopies lying where they came down
const KICK={cannon:[.045,.6],he:[.06,1.05],mg:[.02,.075],flak:[.02,.11],snipe:[.03,.4],rocket:[.05,.45]};
const recoil=u=>{const t=V.time-u.fT,K=KICK[u.fK];if(!K||!(t>=0)||t>K[0]+K[1])return 0;let r=t<K[0]?t/K[0]:1-(t-K[0])/K[1];if(t>=K[0])r=r*r*(3-2*r);return r<.01?0:r*.98+(u.fS?2:0)};
// a crew with nothing to shoot at keeps looking around
const scan=(u,idle,dt)=>{u.sc=Math.max(0,Math.min(1,(u.sc||0)+(idle?dt*.25:-dt*5)));return u.sc?u.sc*u.sc*(.42*Math.sin(V.time*.33+u.id*1.7)+.16*Math.sin(V.time*.83+u.id)):0};
V.fired=function(e){const u=e.u;if(!u)return;if(u.fT!==V.time)u.fS=u.fS?0:1;u.fT=V.time;u.fK=e.k;const near=V.cam.d<62&&V.fx.length<V.fxMax*.6;if(!near)return;const a=e.a??Math.atan2(e.tz-e.z,e.tx-e.x),c=Math.cos(a),s=Math.sin(a),air=u.d.mv===3,big=e.k==='cannon'||e.k==='he';
  if((e.k==='mg'||e.k==='flak'||e.k==='snipe')&&Math.random()<(e.k==='snipe'?1:.55)){const b=u.arm==='inf'?.55:.9,k=e.k==='flak'?1.5:1,v=rr(1.3,2.4);FX(e.x-c*b,e.y-.05,e.z-s*b,-s*v+rr(-.3,.3),air?.2:rr(1.2,2.2),c*v+rr(-.3,.3),.045*k,0,rr(.6,1),[.93,.7,.28],.15,8,.1*k,rr(0,6),rr(-1,1))} // spent cases
  if(big&&u.arm!=='inf'&&!air&&!u.isB&&!wet(e.x,e.z))for(let i=0;i<6;i++){const q=a+rr(-1.9,1.9),v=rr(1.5,3.6);PUFF(0,e.x-c*.4+Math.cos(q)*.3,.15,e.z-s*.4+Math.sin(q)*.3,Math.cos(q)*v,rr(.1,.5),Math.sin(q)*v,.25,rr(.9,1.5),rr(.6,1.1),C_DST,.34,2.6,.1)} // dust jumps under the muzzle
  if(e.k==='rocket'&&!air){const b=u.arm==='inf'?1.1:u.d.r?u.d.r*1.5:1.8;for(let i=0;i<4;i++)PUFF(i?0:2,e.x-c*b,e.y+(i?0:.05),e.z-s*b,-c*rr(3,7),rr(-.3,.5),-s*rr(3,7),i?.22:.5,i?rr(.9,1.5):.9,i?rr(.5,.9):.07,i?[.82,.8,.76]:[1,.72,.36],i?.5:.9,3.2,.1)}}; // back-blast
V.frame=function(dt,al,ghost){
  V.time+=dt;V.U.uT.value=V.time%1000;V.aim(dt);V.U.uDbg.value=VG.debug?1:0;const B=V.B;VG.begin();const pad=70+4000/V.cam.d;
  for(const u of G.units){const ox=u.rx,oz=u.rz,x=u.rx=u.px+(u.x-u.px)*al,z=u.rz=u.pz+(u.z-u.pz)*al;if(u.arm!=='inf'&&!u.d.mv){const q=hyp(x-ox,z-oz);if(q<4)u.odo=(u.odo+q*(Math.cos(u.a)*(x-ox)+Math.sin(u.a)*(z-oz)<0?-1:1))%4000}u.show=false;if(!on(x,z,pad))continue;if(G.vis[cellOf(x,z)]!==2)continue;if((u.d.stealth||u.sneak)&&UI.me&&u.p!==UI.me&&!seenBy(UI.me,u))continue;u.show=true;
    const a=u.pa+angd(u.pa,u.a)*al,ta=u.d.tur?u.pta+angd(u.pta,u.ta)*al-a+(u.d.mv===3?0:scan(u,!u.tg&&!u.moving&&G.t-u.shotT>5&&!UI.paused,dt)):0,rc=recoil(u);let y,ph=0;
    if(u.d.mv===3){y=(u.py??u.y)+(u.y-(u.py??u.y))*al;if(u.d.plane){y+=.55;ph=u.fly?(u.rb=(u.rb||0)+(clamp((u.bank||0)*.32,-.7,.7)-(u.rb||0))*.1):0}else if(u.d.orbit)ph=u.rb=(u.rb||0)+(clamp((u.bank||0)*.5,-.55,.55)-(u.rb||0))*.08;else y+=y>2?Math.sin(V.time*2+u.id)*.18:0}
    else{const g=V.groundY(u);u.gy=u.gy===undefined?g:u.gy+(g-u.gy)*Math.min(1,dt*8);y=u.gy;if(u.para){const h=(u.py??u.y)+(u.y-(u.py??u.y))*al;y=h;u.gy=undefined;u.cT=(u.cT||0)+(UI.paused?0:dt);B.canopy.add(x,h,z,u.a,u.p.al,u.id*2.4%6.28,Math.min(1,Math.pow(Math.min(1,u.cT/.95),1.6)))}else if(u.cT){u.cT=0;if(V.chutes.length<60)V.chutes.push({x,z,a:0,al:u.p.al,s:u.id*2.4%6.28,t:0,sea:wet(x,z)})}if(u.arm==='inf'){const q=u.para||UI.paused?0:Math.min(1.2,hyp(x-ox,z-oz)),v=dt>0?q/dt:0;u.gait+=((u.moving||v>.6?Math.min(1,.25+v/5):0)-u.gait)*Math.min(1,dt*9);const w=u.para?.3:u.pose;u.pz2+=clamp(w-u.pz2,-dt*3.4,dt*3.4);u.wk=(u.wk+q*(u.pz2>1.4?4.5:2.6))%6.283;ph=u.gait>.04?8*Math.round(u.gait*15)+u.wk:0;if(u.pose===2&&!u.adrift&&y<-.6&&u.d.mv===2)y=Math.max(y,-.34)}if(u.arm==='ship')y+=Math.sin(V.time*1.3+u.id)*.06}
    u.ry=y;if(u.arm!=='inf'&&!u.d.mv)ph=u.odo;const tc=u.p.tech[u.d.cat];B[u.k].add(x,y,z,a,u.p.al,u.arm==='inf'?u.pz2:ta,ph,1+rc,tc[1]+tc[0]*4+tc[2]*16,u.para?10:undefined);
    if(rc!==0||V.time-u.fT<1.3){const k=u.fK;if((k==='cannon'||k==='he'&&u.d.r>1)&&u.d.mv===0&&Math.random()<dt*11){const l=u.d.r*(u.d.arc?2.1:1.55),q=a+ta;PUFF(0,x+Math.cos(q)*l,y+(u.d.arc?2:u.d.r*.95),z+Math.sin(q)*l,rr(-.1,.2),.55,rr(-.1,.1),.09,.42,rr(.6,1),[.78,.77,.74],.34,1,.3)}} // the barrel smokes for a moment
    if(u.d.haul&&u.load>u.d.haul*.3){const c=u.d.haul>100?.62:1.36;FXbox(x-Math.cos(a)*c,y+(u.d.haul>100?1.02:.98),z-Math.sin(a)*c,a,RES[u.res]?.col)}
    if(u.arm!=='inf'&&u.arm!=='air'&&u.hp<u.max*.4&&Math.random()<dt*5)PUFF(0,x,y+1,z,rr(-.1,.4),1.5,rr(-.2,.2),.35,1.3,1.6,C_BLK,.5,.6,.2);if(u.moving&&u.arm!=='inf'&&u.d.mv===0&&Math.random()<dt*3)PUFF(0,x-Math.cos(a)*u.d.r,.2,z-Math.sin(a)*u.d.r,0,.35,0,.3,1.1,.9,C_DST,.32);
    if(u.d.mv===1&&u.moving&&Math.random()<dt*9)GROUND(1,x-Math.cos(a)*u.d.r*1.1,z-Math.sin(a)*u.d.r*1.1,.3,1.7,1.5,C_WTR,.5,-.37);if((u.fly||u.k==='gunship')&&Math.random()<dt*22)PUFF(0,x-Math.cos(a)*1.6,y+.1,z-Math.sin(a)*1.6,0,0,0,.18,.42,.7,C_STM,.3);}
  for(const b of G.blds){if(!on(b.x,b.z,pad+120))continue;if(!(UI.me&&knowsB(UI.me,b))&&UI.me&&b.p!==UI.me&&(b.p?G.vis[cellOf(b.x,b.z)]!==2:G.vis[cellOf(b.x,b.z)]===0))continue;b.show=true;const rise=b.done<1?b.done:1;b.act+=(busy(b)-b.act)*Math.min(1,dt*1.5);b.clk=(b.clk+dt*b.act)%6000;if(b.done<=0)continue;if(b.d.bar)arms(b,B,rise);
    if(b.cargo)b.cargo.forEach((u,i)=>{const n=b.cargo.length,tc=u.p.tech.inf;u.rx=b.x+(n>1?(i-.5)*.9:0);u.rz=b.z+(n>1?(i-.5)*.5:0);B[u.k].add(u.rx,3.72,u.rz,u.a,u.p.al,0,0,1+recoil(u),tc[1]+tc[0]*4+tc[2]*16)});
    if(b.lift===undefined){let m=-9;for(let j=0;j<=b.h;j++)for(let i=0;i<=b.w;i++)m=Math.max(m,hAt((b.cx+i)*CS,(b.cy+j)*CS));b.lift=b.d.sea||b.d.bar?0:Math.max(0,m-hAt(b.x,b.z))}
    B[b.mk||(b.mk=skin(b))].add(b.x,b.lift,b.z,b.rot*Math.PI/2,b.p?b.p.al:11,b.d.gun?b.ta+scan(b,!b.tg&&!UI.paused&&b.done>=1&&!(b.p&&b.p.low),dt):0,b.clk,b.d.gun&&rise>=1?1+recoil(b):rise,(b.lvl-1)*21,b.d.sea?4:36);
    if(b.hp<b.max*.5&&Math.random()<dt*4)PUFF(0,b.x+rr(-1,1)*b.w*.6,2,b.z+rr(-1,1)*b.h*.6,.3,1.8,0,.7,2.4,2.6,C_BLK,.55,.4,.2);if(b.hp<b.max*.3&&Math.random()<dt*7)PUFF(1,b.x+rr(-1,1)*b.w*.5,1.2,b.z+rr(-1,1)*b.h*.5,0,1.6,0,.6,.35,.7,C_BLK,.9,.5,.8);
    if(b.done>=1&&b.act>.15){const r=dt*b.act,S=SMOKE[b.k];if(S)for(const[sx,sy,sz,k,lv]of S)if(b.lvl>(lv||0)&&Math.random()<r*(k===1?4.5:k===2?9:3.6))k===1?PUFF(0,b.x+sx+rr(-.25,.25),sy,b.z+sz+rr(-.25,.25),.4,1.3,rr(-.1,.2),.5,1.9,2.6,C_STM,.42,.4,.1):k===2?PUFF(1,b.x+sx,sy,b.z+sz,.3,1.7,rr(-.2,.2),.28,.14,.5,C_BLK,.95,.4,.6):PUFF(0,b.x+sx,sy,b.z+sz,.5,1.5,rr(0,.2),.32,1.35,2.6,[.3,.29,.28],.5,.35,.1);
      if(b.k==='factory'&&b.act>.7&&Math.random()<dt*5)for(let i=0;i<7;i++)FX(b.x+3.9,.8,b.z+2.1,rr(-2,2),rr(1,4),rr(-2,2),.09,0,rr(.2,.5),[1,.92,.6],1,9)}}
  V.civics(dt,B);
  for(const t of G.towns)if(t.p&&!t.sea&&t.wk&&t.blds.length&&on(t.x,t.z,60))B.flag.add(t.x,0,t.z,0,t.p.al);
  for(const n of G.nodes){if(n.amt<=0||!on(n.x,n.z,160))continue;n.act+=((G.t-n.actT<3?1.5:.75)-n.act)*Math.min(1,dt);n.clk=(n.clk+dt*n.act)%6000;const c=Math.ceil(n.pts.length*Math.min(1,n.amt/n.max+.1));for(let i=0;i<c&&i<n.pts.length;i++){const p=n.pts[i];B['n_'+n.k].add(p[0],0,p[1],p[2],0,0,n.clk+i*1.9)}}
  {const near=V.cam.d<78;for(const k of V.chunks){if(!on(k.x,k.z,120+26000/V.cam.d))continue;for(const p of k.a)if(on(p[1],p[2],70))B[p[0]].add(p[1],p[4],p[2],p[3],0);if(near)for(const p of k.b)if(!G.bg[p[4]]&&!G.hw[p[4]]&&G.vis[p[4]]&&on(p[1],p[2],30))B[p[0]].add(p[1],0,p[2],p[3],0)}}
  for(let i=V.chutes.length-1;i>=0;i--){const c=V.chutes[i];c.t+=UI.paused?0:dt;if(c.t>9){V.chutes.splice(i,1);continue}if(on(c.x,c.z,40)&&G.vis[cellOf(c.x,c.z)]===2)B.canopy.add(c.x,(c.sea?-.85:0)-Math.max(0,c.t-6.5)*.16,c.z,c.a,c.al,c.s,1+Math.min(1,c.t/1.9))}
  V.stepDead(UI.paused?0:dt);
  if(ghost)B[ghost.k].add(ghost.x,.02,ghost.z,0,ghost.ok?9:10);
  for(const b of V.br)VG.draw(b.m,b.b.x,0,b.b.z,0,0,0,0,b.b.hp>0?1:.78);VG.end();
  V.stepScars(dt);V.stepPuffs(dt);
  let n=0;const F=V.fx;for(let i=F.length-1;i>=0;i--){const p=F[i];p.t-=dt;if(p.t<=0){F[i]=F[F.length-1];F.pop();continue}if(p.tr&&Math.random()<dt*22)PUFF(0,p.x,p.y,p.z,0,.2,0,.14,.6,.8,C_BLK,.5);p.vy-=p.g*dt;p.x+=p.vx*dt;p.y=Math.max(p.len?-9:-.4,p.y+p.vy*dt);p.z+=p.vz*dt;p.s=Math.max(.01,p.s+p.ds*dt)}
  const put=(x,y,z,s,c,gl,len,yaw,pit)=>{if(n>=V.fxMax)return;const i=n++*4;V.fa[i]=x;V.fa[i+1]=y;V.fa[i+2]=z;V.fa[i+3]=s;V.fb[i]=c[0];V.fb[i+1]=c[1];V.fb[i+2]=c[2];V.fb[i+3]=gl;V.fc[i]=len;V.fc[i+1]=yaw;V.fc[i+2]=pit};
  for(const p of F){const f=Math.min(1,p.t/p.life*2.2),s=p.s*(p.len?1:f);put(p.x,p.y,p.z,s,p.c,p.gl,p.len||s,p.len?p.yaw:p.x,p.pit)}
  for(const q of V.cargo){const h=hex(q[4]);put(q[0],q[1],q[2],.5,h,0,.9,q[3],0)}V.cargo.length=0;
  for(const s of G.shots){if(G.vis[cellOf(s.x,s.z)]!==2)continue;const f=s.t/s.T,vy=(s.ty-s.sy)+Math.cos(f*Math.PI)*Math.PI*s.arc,dx=s.tx-s.sx,dz=s.tz-s.sz;put(s.x,s.y,s.z,s.k==='rocket'?.17:s.k==='bomb'?.36:.2,s.k==='rocket'?[.9,.88,.8]:s.k==='bomb'?[.2,.22,.2]:[1,.8,.4],s.k==='cannon'?1:0,s.k==='rocket'?.8:.55,Math.atan2(dz,dx),Math.atan2(vy,hyp(dx,dz)));if(s.k==='rocket'&&F.length<V.fxMax-200){V.trail(s);PUFF(2,s.x,s.y,s.z,0,0,0,.55,.62,.05,[1,.7,.35],1)}}
  V.drawTrails();
  V.fg.instanceCount=n;V.fm.visible=n>0;for(const a of V.fA)a.needsUpdate=true;
  V.r.render(V.scene,V.camera);};
/* ---------- rocket trails: one unbroken ribbon of smoke per rocket, widening and drifting as it ages ---------- */
V.trs=[];const TRL=3.4,TRN=1500;
V.trail=function(s){const t=V.time,y=s.y+hAt(s.x,s.z);let q=s.trl;if(!q){q=s.trl={p:[],s:Math.random()*9};V.trs.push(q);if(V.trs.length>70)V.trs.shift();q.p.push([s.x,y,s.z,t,0]);q.p.push([s.x,y,s.z,t,0]);return}
  const P=q.p,b=P[P.length-2],e=P[P.length-1],l=hyp(s.x-b[0],y-b[1],s.z-b[2]);e[0]=s.x;e[1]=y;e[2]=s.z;e[3]=t;e[4]=b[4]+l;if(l>(V.trs.length>24?2.6:1.5))P.push([s.x,y,s.z,t,e[4]])};
V.drawTrails=function(){const T=V.time;for(let i=V.trs.length-1;i>=0;i--){const P=V.trs[i].p;while(P.length>2&&T-P[1][3]>TRL)P.shift();if(T-P[P.length-1][3]>TRL)V.trs.splice(i,1)}
  if(!V.trs.length){if(V.tm)V.tm.visible=false;return}
  if(!V.tm){const g=V.tg=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,-1,0,1,1,0,0,1,0]),3));V.tA=['iA','iB','iC','iD','iE'].map(k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(TRN*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a});
    V.tm=new THREE.Mesh(g,V.mk(GLSL+`in vec3 position;in vec4 iA,iB,iC,iD,iE;uniform mat4 projectionMatrix,viewMatrix;uniform float uPx;out vec4 vT;out vec3 vP;
     vec3 drift(vec3 p,float a,float s){return p+vec3(.3*a+sin(s*.33+iE.w)*.16*a,.16*a+sin(s*.21+iE.w*2.)*.1*a,cos(s*.27+iE.w*3.)*.16*a);}
     void main(){float k=position.x,a=mix(iA.w,iB.w,k),s=mix(iC.w,iD.w,k);vec3 p=drift(mix(iA.xyz,iB.xyz,k),a*3.4,s),d=mat3(viewMatrix)*(k<.5?iC.xyz:iD.xyz);vec4 v=viewMatrix*vec4(p,1.);vec3 sd=cross(normalize(d+vec3(1e-5)),normalize(v.xyz));sd=length(sd)<1e-3?vec3(1.,0.,0.):normalize(sd);
      float w=max(.13+.62*sqrt(a),1.3*-v.z/uPx);v.xyz+=sd*position.y*w;vT=vec4(position.y,a,s,iE.w);vP=p;gl_Position=projectionMatrix*v;}`,
     GLSL+FRAG_COMMON+`in vec4 vT;in vec3 vP;out vec4 o;void main(){float y=vT.x,a=vT.y,f=seen(vP.xz);if(f<.3)discard;vec2 q=vec2(vT.z*.045+vT.w,y*.13+vT.w*.7);float n=texture(uCloud,q).r*.65+texture(uCloud,q*vec2(2.3,2.6)+a*.05).g*.35;
      float body=1.-y*y,dn=smoothstep(0.,.55,body+(n-.5)*(.5+a*1.5)-a*.35),al=dn*mix(.8,.5,a)*(1.-smoothstep(.45,1.,a));al*=mix(1.,smoothstep(.25,.6,n),a*.8);al*=smoothstep(0.,1.6,vT.z);if(al<.005)discard;
      float lt=.78+.3*clamp(-y*.6+(n-.5)*1.4,-1.,1.);vec3 c=mix(vec3(.93,.92,.9),vec3(.7,.7,.7),smoothstep(0.,.5,a))*lt;c=mix(vec3(1.,.72,.38),c,smoothstep(0.,.025,a));o=vec4(c*al,al);}`,
     {transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}));V.tm.frustumCulled=false;V.tm.renderOrder=4;V.scene.add(V.tm)}
  const[A,B,C,D,E]=V.tA.map(a=>a.array);let n=0;for(const q of V.trs){const P=q.p,dir=i=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)];return[b[0]-a[0],b[1]-a[1],b[2]-a[2]]};let d0=dir(0);for(let i=1;i<P.length&&n<TRN;i++){const a=P[i-1],b=P[i],d1=dir(i),k=n++*4;A[k]=a[0];A[k+1]=a[1];A[k+2]=a[2];A[k+3]=Math.min(1,(T-a[3])/TRL);B[k]=b[0];B[k+1]=b[1];B[k+2]=b[2];B[k+3]=Math.min(1,(T-b[3])/TRL);C[k]=d0[0];C[k+1]=d0[1];C[k+2]=d0[2];C[k+3]=a[4];D[k]=d1[0];D[k+1]=d1[1];D[k+2]=d1[2];D[k+3]=b[4];E[k+3]=q.s;d0=d1}}
  V.tg.instanceCount=n;V.tm.visible=n>0;for(const a of V.tA)a.needsUpdate=true};
V.cargo=[];const FXbox=(x,y,z,a,c)=>{if(c&&V.cargo.length<400)V.cargo.push([x,y,z,a,c])};
/* ---------- build-card pictures ---------- */
V.thumbs=function(pal){const r=V.r,W=176,H=128,sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(24,W/H,.5,200),out={};V.U.uLit.value=1;r.setClearColor(0,0);r.setPixelRatio(1);r.setSize(W,H,false);
  const L=new Layer(sc,V.mat,0,64),dbg=V.U.uDbg.value;V.U.uDbg.value=0;VG.frame+=100;
  for(const k of[...Object.keys(UNITS),...Object.keys(BLDS)]){const d=defOf(k),m=V.VM[k];if(!m||d.civ)continue;L.n=0;VG.work=-1e9;VG.frame++;for(const g of m.g)!g.up&&VG.want(g.lv[1])?L.add(g.lv[1],0,0,0,UNITS[k]?-.62:0,pal,0,d.cat==='inf'?0:2,1,m.flags,0):0;if(d.wall&&d.tab)for(const s of[-1,1])for(const w of['a_'+k,k])for(const g of V.VM[w].g)if(!g.up&&VG.want(g.lv[1]))L.add(g.lv[1],w===k?s*2:s,0,0,0,pal,0,0,1,4,0);L.flush();
    const mx=d.wall?2.1:Math.max(-m.lo[0],m.hi[0]),my=m.hi[1],mz=Math.max(-m.lo[2],m.hi[2]);
    const R=Math.max(hyp(mx,mz)*(UNITS[k]?.86:.92),my*.8),D=R/Math.tan(.21)*1.04;cam.position.set(D*.42,D*.52+my*.42,D*.74);if(!UNITS[k])cam.position.set(D*.38,D*.62,D*.68);cam.lookAt(0,my*.42,0);if(d.cat==='inf'){const e=1.85,D2=e*.46/.2126;cam.position.set(D2*.5,e*.64+D2*.26,D2*.8);cam.lookAt(0,e*.62,0)}cam.updateMatrixWorld();r.render(sc,cam);
    const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').drawImage(r.domElement,0,0,W,H);out[k]=c.toDataURL('image/png')}
  V.U.uDbg.value=dbg;L.g.dispose();
  V.U.uLit.value=0;r.setClearColor(0x0f1110,1);if(V.w)V.size(V.w,V.h,V.dpr);return out};
