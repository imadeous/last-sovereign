// What an explosion leaves behind: craters that cool from hot char into dark dirt with a dent, and pieces thrown out of the blast.
V.sc=[];V.db=[];V.scMax=420;V.dbMax=700;
const DIRT_=[.2,.145,.095];
/* ---------- craters ---------- */
// s is the size of the blast; r is the lip of the hole, thrown earth reaches 2.2 times as far
V.scar=function(x,z,s,o={}){if(x<1||z<1||x>WORLD-1||z>WORLD-1)return;const c=cellOf(x,z);if(G.T[c]===1)return;const b=G.bg[c];if(b&&b!==o.b&&!b.d.soft&&!b.d.bar)return;
  let r=(o.b?Math.min(4.2,1.1*Math.sqrt(s)+Math.min(o.b.w,o.b.h)*.38):.5+.95*Math.sqrt(s)*(s<.7?.75:1))*rr(.88,1.14);const seen=G.vis[c]===2,L=V.sc;
  for(const q of L){const d=hyp(q.x-x,q.z-z);if(q.end||d>Math.max(q.r,r)*.62)continue; // hit the same spot again: dig it deeper instead of stacking holes
    if(q.r>r*1.5){q.t=Math.min(q.t,14);return}q.x+=(x-q.x)*.35;q.z+=(z-q.z)*.35;q.r=Math.min(5,Math.max(q.r,r)*1.07);q.dp=Math.min(1.35,q.dp+.12);q.t=0;q.seen=q.seen||seen;return}
  let live=0,small=-1,sv=1e9;for(let i=0;i<L.length;i++)if(!L[i].end){live++;const v=L[i].r*30-L[i].t*.25;if(v<sv){sv=v;small=i}}if(live>=V.scMax-30&&small>=0)L[small].end=5;if(L.length>=V.scMax)L.splice(L.findIndex(q=>q.end),1);
  L.push({x,z,r,t:0,dp:rr(.85,1.1)*(s<.7?.75:1),q:Math.random(),a:rr(0,6.28),seen,end:0});
  const R=r*1.25;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const k=V.chunkAt(x+i*R,z+j*R);if(k&&k.b.length)k.b=k.b.filter(p=>hyp(p[1]-x,p[2]-z)>R)}}; // the grass is gone
V.chunkAt=(x,z)=>{const n=N/16;return V.chunks&&V.chunks[clamp(z/32|0,0,n-1)*n+clamp(x/32|0,0,n-1)]};
/* ---------- debris ---------- */
// kind: 0 earth, 1 metal, 2 masonry
V.throwOut=function(x,y,z,s,o={}){const k=Math.sqrt(s),far=V.cam.d>120?.45:1,room=1-V.db.length/V.dbMax,air=y>2.5,sea=!air&&wet(x,z);if(room<=0||s<.4)return;
  const put=(kind,n,c,sz,out,up,w=0)=>{for(let i=Math.max(1,Math.round(n*far*Math.min(1,room*1.6)));i>0&&V.db.length<V.dbMax;i--){const a=rr(0,6.28),v=rr(.35,1)*out,m=rr(.75,1.2),h=rr(.4,1)**1.4;V.db.push({x:x+rr(-1,1)*(w+.3*k),y:Math.max(.15,y)+rr(0,.5)*k+rr(0,w*.5),z:z+rr(-1,1)*(w+.3*k),vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:rr(.45,1)*up,s:sz*(.5+h),st:kind===1?rr(1.2,2.6):rr(.8,1.35),fl:kind===1?rr(.18,.5):rr(.6,1),ya:a,pi:rr(0,6.28),wy:rr(-7,7),wp:rr(-13,13),c:[c[0]*m,c[1]*m,c[2]*m],kind,q:Math.random(),t:0,rest:0,life:rr(2.6,5.2)+(sz>.2?1:0),tr:Math.random()<.3&&sz>.12})}};
  if(!air&&!sea&&!o.b){const i=((z|0)*N*2+(x|0))*4,D=V.colD,g=D?[D[i]/255,D[i+1]/255,D[i+2]/255]:DIRT_,mix=DIRT_.map((d,j)=>d*.72+g[j]*.28);put(0,5+s*7,mix,.11+.08*k,2.2+3.3*k,5+3.4*k)}
  if(o.u){const C=hex(ALLIANCES[o.u.p.al].camo[0]),d=C.map(v=>v*.55+.05);put(1,3+s*4,d,.13+.09*k,3+3.4*k,5+4*k);put(1,2+s*3,[.11,.105,.1],.1+.07*k,3+4*k,6+4*k)}
  else if(o.big&&!o.b||air)put(1,3+s*3,[.17,.165,.16],.12+.06*k,3+3*k,4+3*k);
  if(o.b){const w=Math.min(o.b.w,o.b.h)*CS*.32,c=o.b.d.civ?[.5,.4,.32]:[.42,.41,.38];put(2,9+s*7,c,.18+.1*k,2.6+2.6*k,5+3.4*k,w);put(1,4+s*3,[.16,.155,.15],.16+.07*k,3+3*k,6+3.6*k,w)}};
/* ---------- drawing ---------- */
V.initScars=function(){const phone=matchMedia('(pointer:coarse)').matches;if(phone){V.scMax=260;V.dbMax=380}
  const inst=(g,n)=>['iP','iQ','iR'].map(k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a});
  const add=(P,Nn,n,vs,fs,o,order)=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));if(Nn)g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(Nn),3));const A=inst(g,n),m=new THREE.Mesh(g,V.mk(vs,fs,o));m.frustumCulled=false;m.visible=false;if(order)m.renderOrder=order;V.scene.add(m);return{g,A,m}};
  // a small grid, so a crater lies along a slope instead of cutting through it
  const P=[],K=4;for(let j=0;j<K;j++)for(let i=0;i<K;i++){const a=i/K*2-1,b=j/K*2-1,c=a+2/K,d=b+2/K;P.push(a,b,0,c,b,0,c,d,0,a,b,0,c,d,0,a,d,0)}
  V.SM=add(P,null,V.scMax,GLSL+HGT+`in vec3 position;in vec4 iP,iQ,iR;uniform mat4 projectionMatrix,viewMatrix;out vec2 vU;out vec3 vW;flat out vec4 vQ,vI;
   void main(){vU=position.xy;vQ=iQ;vI=iR;vec2 g=iP.xz+vU*iP.w;vW=vec3(g.x,hgt(g)+.05,g.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);gl_Position.z-=1.5/gl_Position.w;}`,
  GLSL+FRAG_COMMON+`in vec2 vU;in vec3 vW;flat in vec4 vQ,vI;out vec4 o;uniform vec3 cameraPosition;
   // ground level inside the scar, in units of its outer radius. The lip is at .45
   float H(vec2 p){float n=texture(uCloud,p*.55+vI.xy).r-.5,r=length(p)*(1.+n*.42),b=clamp(1.-r*r/.19,0.,1.);float lip=exp(-pow((r-.47)/.12,2.));return -.31*vQ.y*b*b*(3.-2.*b)+vQ.y*lip*.075+(texture(uCloud,p*1.7+vI.yx).g-.5)*.032*vQ.y*smoothstep(1.,.3,r);}
   void main(){float r0=length(vU);if(r0>1.)discard;float f=seen(vW.xz);if(f<.02)discard;
    // walk the view ray down into the hole, so it has real depth when the camera turns
    vec3 V=normalize(cameraPosition-vW);vec2 st=-V.xz/max(V.y,.35);float d=0.;vec2 p=vU;if(vI.w>.5)for(int i=0;i<6;i++){float h=min(H(p),0.);d+=(-h-d)*.62;p=vU+st*d;}
    const float e=.035;float h=H(p);vec3 n=normalize(vec3(h-H(p+vec2(e,0.)),e*.8,h-H(p+vec2(0.,e))));
    float sh=1.;vec2 sd=SUN.xz/SUN.y;if(vI.w>.5)for(int i=1;i<4;i++){float t=float(i)*.05;sh=min(sh,1.-smoothstep(0.,.05,H(p+sd*t)-h-t*.95));}
    float r=length(p),an=atan(p.y,p.x),c1=texture(uCloud,p*.9+vI.xy).r,c2=texture(uCloud,p*2.6+vI.yx).g,c3=texture(uCloud,vW.xz*.42).b;
    float ray=texture(uCloud,vec2(an*.32+vI.x,vI.y+.1*r)).r*.6+c1*.4,fresh=vQ.x,rn=r+(c1-.5)*.34;
    vec3 dirt=vec3(.2,.148,.1)*(.62+.75*c2)*(.8+.5*c3);dirt=mix(dirt,vec3(.3,.235,.165),smoothstep(.58,.8,c2)*.4*smoothstep(.2,.5,r)); // turned earth with small stones
    vec3 ch=vec3(.055,.048,.043)*(.6+.9*c2);vec3 c=mix(dirt,ch,fresh*smoothstep(.95,.25,rn)*.93);
    float l=max(dot(n,SUN),0.);c*=vec3(1.1,1.02,.88)*l*mix(.3,1.,sh)*1.25+vec3(.34,.37,.42)*(1.+min(h,0.)*2.);c*=mix(1.,.5,clamp(-h*3.6,0.,1.));c*=1.+.55*smoothstep(.02,.07,h)*(1.-fresh*.6);
    float bowl=smoothstep(.62,.4,rn),spray=smoothstep(1.,.35,r+(.62-ray)*1.5)*smoothstep(1.,.8,r0);float a=max(bowl*.96,spray*mix(.5,.86,fresh))*vQ.z;
    vec3 g=vec3(1.,.3,.05)*smoothstep(.66,.8,c2*.75+c1*.25+vQ.w*.1)*vQ.w*smoothstep(.36,.05,r)*1.3;c=shroud(c+g,f);o=vec4(c*a,a);}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor},1.2);
  // a chipped lump: eight uneven faces
  const v=[[.62,.1,.05],[-.55,-.08,.12],[.08,.5,-.1],[-.1,-.46,.06],[.06,.12,.58],[-.05,-.1,-.6]],T=[],Q=[];for(const[a,b,c]of[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]]){const A=v[a],B=v[b],C=v[c],p=B.map((q,i)=>q-A[i]),q=C.map((w,i)=>w-A[i]),n=[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],l=Math.hypot(...n);for(const w of[A,B,C]){T.push(...w);Q.push(n[0]/l,n[1]/l,n[2]/l)}}
  V.DM=add(T,Q,V.dbMax,GLSL+HGT+`in vec3 position,normal;in vec4 iP,iQ,iR;uniform mat4 projectionMatrix,viewMatrix;out vec3 vN,vO;flat out vec4 vQ;flat out float vK;
   vec3 turn(vec3 p){float c=cos(iR.y),s=sin(iR.y);p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);c=cos(iR.x);s=sin(iR.x);p.xz=vec2(p.x*c-p.z*s,p.x*s+p.z*c);return p;}
   void main(){vec3 z=vec3(iR.z,abs(iR.w),1.);vO=position;vQ=iQ;vK=iP.x+iP.z;vN=turn(normal/z);vec3 p=turn(position*z)*iP.w;gl_Position=projectionMatrix*viewMatrix*vec4(p+iP.xyz+vec3(0.,hgt(iP.xz),0.),1.);}`,
  GLSL+FRAG_COMMON+`in vec3 vN,vO;flat in vec4 vQ;flat in float vK;out vec4 o;void main(){vec3 q=vO*1.3+vK;float n=texture(uCloud,q.xy+q.zz*.7).r;if(vQ.a<.995&&n*.9+.05>vQ.a)discard; // crumbles away
   vec3 N=normalize(vN);float l=max(dot(N,SUN),0.);o=vec4(vQ.rgb*(.8+.4*n)*(vec3(1.1,1.02,.88)*l*1.25+vec3(.36,.38,.42)),1.);}`,{side:THREE.DoubleSide})};
V.stepScars=function(dt){const L=V.sc,D=V.db;
  {const[A,B,C]=V.SM.A.map(q=>q.array);let i=0;for(let j=L.length-1;j>=0;j--){const c=L[j];c.t+=dt;if(c.end&&(c.end-=dt)<=0){L.splice(j,1);continue}}
   const px=V.h/(V.cam.d*Math.tan(V.camera.fov*Math.PI/360)*2);for(const c of L){const k=cellOf(c.x,c.z);if(!c.seen){if(G.vis[k]!==2)continue;c.seen=true}if(c.r*px<1.5||!on(c.x,c.z,c.r*px*3))continue;const b=G.bg[k];if(b&&!b.d.soft&&!b.d.bar)continue;
     const age=Math.min(1,c.t/38),e=age*age*(3-2*age),pop=Math.min(1,.35+c.t*6);A[i]=c.x;A[i+1]=0;A[i+2]=c.z;A[i+3]=c.r*2.2*pop;B[i]=1-e;B[i+1]=c.dp*(1-.44*e);B[i+2]=(1-.14*e)*(c.end?Math.min(1,c.end/5):1);B[i+3]=Math.max(0,1-c.t/5);C[i]=c.q*7.31;C[i+1]=c.q*3.17+.4;C[i+2]=c.a;C[i+3]=c.r*px>36?1:0;i+=4}
   V.SM.g.instanceCount=i/4;V.SM.m.visible=i>0;if(i)for(const q of V.SM.A)q.needsUpdate=true}
  const[A,B,C]=V.DM.A.map(q=>q.array);let i=0;for(let j=D.length-1;j>=0;j--){const p=D[j];p.t+=dt;const left=p.life-p.t;if(left<=0||p.x<0||p.z<0||p.x>WORLD||p.z>WORLD){D[j]=D[D.length-1];D.pop();continue}
    if(!p.rest&&dt>0){p.vy-=15*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.ya+=p.wy*dt;p.pi+=p.wp*dt;if(p.tr&&p.t<.8&&Math.random()<dt*16)PUFF(0,p.x,p.y,p.z,0,.15,0,.1+p.s*.5,.45+p.s,.7,p.kind?C_BLK:C_DST,.4);
      const lie=p.s*.3*p.fl;if(p.y<=lie&&p.vy<0){if(wet(p.x,p.z)){PUFF(.3,p.x,-.3,p.z,0,2.4,0,.15,.6,.5,C_WTR,.7,2,-3);D[j]=D[D.length-1];D.pop();continue}
        p.y=lie;if(p.vy<-2.6){p.vy*=-(p.kind===1?.36:.24);p.vx*=.5;p.vz*=.5;p.wp*=.5;p.wy*=.5;if(p.s>.22)PUFF(0,p.x,.12,p.z,0,.3,0,.15,.7,.6,C_DST,.35)}else{p.rest=1;p.pi=Math.round(p.pi/Math.PI)*Math.PI+rr(-.25,.25)}}}
    const f=clamp(left/1.9,0,1);A[i]=p.x;A[i+1]=p.y-(1-f)*p.s*.3;A[i+2]=p.z;A[i+3]=p.s*(.7+.3*f);B[i]=p.c[0];B[i+1]=p.c[1];B[i+2]=p.c[2];B[i+3]=f;C[i]=p.ya;C[i+1]=p.pi;C[i+2]=p.st;C[i+3]=p.fl;i+=4}
  V.DM.g.instanceCount=i/4;V.DM.m.visible=i>0;if(i)for(const q of V.DM.A)q.needsUpdate=true};
