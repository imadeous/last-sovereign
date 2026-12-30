// Settlements and highways on the ground: streets, gardens and paving, the highways between towns, and the life on them. Drawing only
/* ---------- where buildings face ---------- */
const SEG=(x,z,ax,az,bx,bz)=>{const u=bx-ax,v=bz-az,m=clamp(((x-ax)*u+(z-az)*v)/(u*u+v*v||1),0,1),X=ax+u*m,Z=az+v*m;return[hyp(x-X,z-Z),X,Z,m]};
// a street that would run into a river stops on the bank
const drySeg=s=>{const l=hyp(s[2]-s[0],s[3]-s[1]),n=Math.ceil(l),wet=i=>{const x=s[0]+(s[2]-s[0])*i/n,z=s[1]+(s[3]-s[1])*i/n;for(const[a,b]of[[0,0],[2.6,0],[-2.6,0],[0,2.6],[0,-2.6]])if(G.T[cellOf(clamp(x+a,1,WORLD-1),clamp(z+b,1,WORLD-1))]===1)return true;return false};let b0=0,b1=-1,a=-1;for(let i=0;i<=n+1;i++){if(i<=n&&!wet(i)){if(a<0)a=i}else if(a>=0){if(i-1-a>b1-b0)b0=a,b1=i-1;a=-1}}
  if(b0===0&&b1===n)return s;if(b1-b0<4)return null;const at=i=>[s[0]+(s[2]-s[0])*i/n,s[1]+(s[3]-s[1])*i/n];return[...at(b0),...at(b1)]};
const streetsOf=t=>t.sw||(t.sw=t.streets.map(([a,b,c,d])=>drySeg([t.x+a*CS,t.z+b*CS,t.x+c*CS,t.z+d*CS])).filter(Boolean));
const nearStreet=(t,x,z)=>{let b=null;for(const s of streetsOf(t)){const d=SEG(x,z,...s);if(!b||d[0]<b[0])b=d}return b};
// front doors look at the nearest street; in villages and gardens houses stand a little askew
function faceOf(t,k,x,z,w,h,rot,id){const s=nearStreet(t,x,z);if(!s||k==='port'||k.startsWith('wind'))return rot*Math.PI/2;let a=Math.round(Math.atan2(-(s[1]-x),s[2]-z)/(Math.PI/2));if(w!==h&&(a-rot)%2)a=rot+(Math.abs((((a-rot)%4)+4)%4-1)<.1&&id%2?2:0);
  const j=/cottage|farm/.test(k)?.2:/house/.test(k)?.1:0;return a*Math.PI/2+((id*37%100)/100-.5)*2*j}
const facing=b=>{if(!b.d.civ||!b.town||b.town.wk)return b.rot*Math.PI/2;return b.fa??(b.fa=faceOf(b.town,b.k,b.x,b.z,b.w,b.h,b.rot,b.cx*7+b.cy*13))};
/* ---------- the visible course of a highway: from street end to street end, in easy curves ---------- */
const freeEnds=t=>t.fe||(t.fe=(()=>{const S=streetsOf(t),E=[];S.forEach((s,i)=>{for(const e of[0,1]){const x=s[e*2],z=s[e*2+1];if(S.some((q,j)=>j!==i&&SEG(x,z,...q)[0]<3))continue;const ox=s[2-e*2],oz=s[3-e*2],l=hyp(x-ox,z-oz)||1;E.push([x,z,(x-ox)/l,(z-oz)/l])}});return E})());
// Roads are woven in order of age. One that meets an older road joins it at a junction, shares its tar, and branches off again.
// vis: pts = the way the traffic goes, all of it; draw = the stretches this road adds {L, a, b, o}: ends 0 open, 1 town street, 2 village track, -1 junction; o = where on the way it starts
const roadOf=l=>{if(!l.vis||l.visV!==G.linkV)weave();return l.vis||(l.vis={pts:l.pts,len:l.len,draw:[],dep:[]})};
const landOK=(x,z)=>{for(const[i,j]of[[0,0],[3,0],[-3,0],[0,3],[0,-3],[2,2],[-2,2],[2,-2],[-2,-2]]){const k=cellOf(clamp(x+i,1,WORLD-1),clamp(z+j,1,WORLD-1));if(G.bg[k]||G.T[k]===1)return false}return true};
const landLine=(a,b)=>{const n=Math.ceil(hyp(b[0]-a[0],b[1]-a[1])/1.5);for(let k=0;k<=n;k++)if(!landOK(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))return false;return true};
const steps=P=>{const Q=[[P[0][0],P[0][1]]];for(let i=1;i<P.length;i++){const p=P[i-1],q=P[i],d=hyp(q[0]-p[0],q[1]-p[1]),m=Math.max(1,Math.round(d/1.7));if(d<.05)continue;for(let k=1;k<=m;k++)Q.push([p[0]+(q[0]-p[0])*k/m,p[1]+(q[1]-p[1])*k/m])}return Q};
const measure=Q=>{let c=0;Q[0][2]=0;for(let i=1;i<Q.length;i++)Q[i][2]=c+=hyp(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]);return c};
// spread the bends out, as a road engineer would: least change of direction from point to point
const ease=(Q,hold)=>{for(let r=0;r<600;r++)for(let i=2;i<Q.length-2;i++){if(hold[i])continue;const p=Q[i],a=Q[i-2],b=Q[i-1],c=Q[i+1],d=Q[i+2],x=p[0]+((b[0]+c[0])*4-a[0]-d[0]-6*p[0])*.15,z=p[1]+((b[1]+c[1])*4-a[1]-d[1]-6*p[1])*.15;if(landOK(x,z)){p[0]=x;p[1]=z}}};
// nearest tar of the older roads: [distance, x, z, road, stretch, index]
const nearTar=(E,x,z,lim=30)=>{let b=null,bd=lim;for(const e of E)for(let i=0;i<e.L.length-1;i++){const p=e.L[i];if(Math.abs(p[0]-x)>bd+2.5||Math.abs(p[1]-z)>bd+2.5)continue;const q=e.L[i+1],s=SEG(x,z,p[0],p[1],q[0],q[1]);if(s[0]<bd){bd=s[0];b=[s[0],s[1],s[2],e,i]}}return b};
function weave(){const E=[],live=new Set(),used=new Set();for(const l of G.links){l.visV=G.linkV;if(l.sea||l.pts.length<2){l.vis=l.vis||{pts:l.pts,len:l.len,draw:[],dep:[]};continue}
    if(!l.vis||!l.vis.dep.every(v=>live.has(v)))l.vis=lay(l,E,used);live.add(l.vis);if(l.vis.A)used.add(l.vis.A);if(l.vis.B)used.add(l.vis.B);if(!l.dead)for(const d of l.vis.draw){d.v=l.vis;d.l=l;E.push(d)}}V.tarE=E}
function lay(l,E,used){const end=(t,p)=>{let b=null,bs=1e9;for(const e of freeEnds(t)){const d=hyp(e[0]-p[0],e[1]-p[1]),k=d+((p[0]-e[0])*e[2]+(p[1]-e[1])*e[3]<0?5:0)+(used.has(e)?3:0);if(d<17&&k<bs&&landLine([e[0]+e[2]*3,e[1]+e[3]*3],p)){bs=k;b=e}}return b},n=l.pts.length,A=end(l.a,l.pts[0]),B=end(l.b,l.pts[n-1]);let P=l.pts.map(p=>[p[0],p[1]]);
  const join=e=>[[e[0]-e[2]*1.6,e[1]-e[3]*1.6],[e[0],e[1]],[e[0]+e[2]*2,e[1]+e[3]*2]],trim=(L,e)=>{const o=L[0];while(L.length>1&&(hyp(L[0][0]-e[0],L[0][1]-e[1])<5||(L[0][0]-e[0])*e[2]+(L[0][1]-e[1])*e[3]<1.5&&hyp(L[0][0]-e[0],L[0][1]-e[1])<14)&&landLine([e[0]+e[2]*2,e[1]+e[3]*2],L[1]))L.shift();return L};
  if(A)P=[...join(A),...trim(P,A)];if(B){P.reverse();P=[...join(B),...trim(P,B)];P.reverse()}
  // over a river: straight along the middle of the bridge, and square on to it at both ends
  const spans=[];for(const b of G.bridges){const h=b.len/2,far=h+5,uv=p=>b.dir?[p[1]-b.z,p[0]-b.x]:[p[0]-b.x,p[1]-b.z],at=u=>b.dir?[b.x,b.z+u]:[b.x+u,b.z];let i=-1,j=-1;P.forEach((p,k)=>{const[u,v]=uv(p);if(Math.abs(u)<far&&Math.abs(v)<5){if(i<0)i=k;j=k}});if(i<0||!P.slice(i,j+1).some(p=>G.T[cellOf(p[0],p[1])]===1))continue;const e=uv(P[i])[0]<uv(P[j])[0]?-1:1,a=i>0?[at(e*far)]:[],z=j<P.length-1?[at(-e*far)]:[];P.splice(i,j-i+1,...a,at(e*h),at(-e*h),...z);spans.push([b,h+4.6])}
  const span=p=>spans.some(([b,r])=>Math.abs(b.dir?p[1]-b.z:p[0]-b.x)<r&&Math.abs(b.dir?p[0]-b.x:p[1]-b.z)<.05);
  // even steps, then let it relax; bridges and the street ends stay put, and it never relaxes into water or a house
  const Q=steps(P),nr=(p,e)=>e&&hyp(p[0]-e[0],p[1]-e[1])<2.4,fix=Q.map((p,i)=>!i||i===Q.length-1||nr(p,A)||nr(p,B)||span(p)||G.T[cellOf(p[0],p[1])]===1);
  for(let r=0;r<14;r++)for(let i=1;i<Q.length-1;i++){if(fix[i])continue;const p=Q[i],x=p[0]*.4+(Q[i-1][0]+Q[i+1][0])*.3,z=p[1]*.4+(Q[i-1][1]+Q[i+1][1])*.3;if(landOK(x,z)){p[0]=x;p[1]=z}}
  // where does it run beside, along or across an older road?
  const M=Q.length,T=Q.map(p=>nearTar(E,p[0],p[1])),D=T.map(t=>t?t[0]:99),R=[];for(let i=0;i<M;i++)if(D[i]<6.5){let j=i;for(let k=i;k<M&&k-j<9;k++)if(D[k]<6.5)j=k;R.push([i,j]);i=j}
  const S=[];for(const[i,j]of R){if(i>2&&j<M-3&&j-i<13){let k=i;for(let q=i;q<=j;q++)if(D[q]<D[k])k=q;const t=T[k],e=t[3].L,u=e[t[4]],v=e[t[4]+1],a=Q[Math.max(0,k-2)],b=Q[Math.min(M-1,k+2)],cr=Math.abs((v[0]-u[0])*(b[1]-a[1])-(v[1]-u[1])*(b[0]-a[0]))/((hyp(v[0]-u[0],v[1]-u[1])*hyp(b[0]-a[0],b[1]-a[1]))||1);const side=q=>Math.sign((v[0]-u[0])*(Q[q][1]-u[1])-(v[1]-u[1])*(Q[q][0]-u[0]));if(D[k]<1.2&&cr>.64&&side(i)!==side(j)&&!onDeck(Q[k][0],Q[k][1]))continue}S.push([i,j])} // a real crossing goes straight over
  const dep=new Set(),draw=[],W=[];let at=0;const share=(i,j)=>{for(let k=i;k<=j;k++)if(T[k]){dep.add(T[k][3].v);W.push([T[k][1],T[k][2]])}};
  // a stretch of its own from sample i to j; J0, J1: it leaves / meets older tar there, square on
  const own=(i,j,J0,J1)=>{let a=i,b=j,q=null,r=null;const good=k=>T[k]&&D[k]>8.5&&D[k]<16&&!onDeck(T[k][1],T[k][2])&&landLine([T[k][1],T[k][2]],Q[k]);
    if(J0){for(a=i;a<=j&&!good(a);)a++;if(a>j)return false;q=T[a]}if(J1){for(b=j;b>=a&&!good(b);)b--;if(b<a||b===a&&J0)return false;r=T[b]}
    if(J0)share(i,a-1);const L=steps([...(q?[[q[1],q[2]]]:[]),...Q.slice(a,b+1),...(r?[[r[1],r[2]]]:[])]),m=L.length;if(m<3)return false;
    ease(L,L.map((p,k)=>k<2||k>m-3||span(p)||G.T[cellOf(p[0],p[1])]===1||q&&k<4||r&&k>m-5||!q&&nr(p,A)||!r&&nr(p,B)));
    const kind=(t,e)=>!e?0:t.kind==='village'?2:1;measure(L);const d={L,a:q?-1:kind(l.a,A),b:r?-1:kind(l.b,B),w:W.length};if(q)dep.add(q[3].v);if(r)dep.add(r[3].v);draw.push(d);for(const p of L)W.push([p[0],p[1]]);if(J1)share(b+1,j);return true};
  for(const[i,j]of S){if(i>at&&!own(at,i-1,at>0,true))share(at,i-1);share(i,j);at=j+1}if(at<M&&!own(at,M-1,at>0,false))share(at,M-1);
  for(const e of E)for(const d of draw)if(!dep.has(e.v)&&d.L.some(p=>nearTar([e],p[0],p[1],5)))dep.add(e.v);
  // the way for traffic: no doubled points, corners at junctions taken a little wide
  const F=[],idx=[];W.forEach((p,k)=>{const o=F[F.length-1];if(!o||hyp(p[0]-o[0],p[1]-o[1])>.35)F.push(p);idx[k]=F.length-1});if(F.length<2)F.push([F[0][0]+.5,F[0][1]]);const H=F.map(p=>[p[0],p[1]]);
  for(let r=0;r<2;r++)for(let i=1;i<H.length-1;i++){const a=(H[i-1][0]+H[i+1][0])/2,b=(H[i-1][1]+H[i+1][1])/2;if(!onDeck(H[i][0],H[i][1])&&hyp(a-H[i][0],b-H[i][1])<1.5){H[i][0]=(H[i][0]+a)/2;H[i][1]=(H[i][1]+b)/2}}
  const len=measure(H);for(const d of draw)d.o=H[idx[d.w]][2];return{pts:H,len,A,B,draw,dep:[...dep]}}
// how much of a stretch is built so far
const built=(l,d)=>{if(l.f>=1)return d.L;const m=l.vis.len*l.f+4-d.o;return d.L.filter(p=>p[2]<=m)};
/* ---------- junctions: every place where one road meets or crosses another ---------- */
const JR=9.5,JN=24;
function junctions(){const J=[],B=[];for(const l of G.links)if(!l.sea&&!l.dead)for(const d of roadOf(l).draw){const L=built(l,d);if(L.length>1)B.push({L,d,l,x0:Math.min(...L.map(p=>p[0]))-1,x1:Math.max(...L.map(p=>p[0]))+1,z0:Math.min(...L.map(p=>p[1]))-1,z1:Math.max(...L.map(p=>p[1]))+1})}
  const add=(x,z)=>{if(!J.some(j=>hyp(j.x-x,j.z-z)<2.5))J.push({x,z})};
  for(const b of B){if(b.d.a<0)add(b.L[0][0],b.L[0][1]);if(b.d.b<0&&b.L.length===b.d.L.length)add(b.L[b.L.length-1][0],b.L[b.L.length-1][1])}
  for(let i=0;i<B.length;i++)for(let j=0;j<i;j++){const a=B[i],b=B[j];if(a.x0>b.x1||b.x0>a.x1||a.z0>b.z1||b.z0>a.z1)continue;for(let p=0;p<a.L.length-1;p++)for(let q=0;q<b.L.length-1;q++){const[A,C,D,E]=[a.L[p],a.L[p+1],b.L[q],b.L[q+1]];if(Math.abs(A[0]-D[0])>4||Math.abs(A[1]-D[1])>4)continue;const rx=C[0]-A[0],rz=C[1]-A[1],sx=E[0]-D[0],sz=E[1]-D[1],k=rx*sz-rz*sx;if(Math.abs(k)<1e-6)continue;const t=((D[0]-A[0])*sz-(D[1]-A[1])*sx)/k,u=((D[0]-A[0])*rz-(D[1]-A[1])*rx)/k;if(t>=0&&t<=1&&u>=0&&u<=1)add(A[0]+rx*t,A[1]+rz*t)}}
  for(const j of J){j.S=[];let arm=0;for(const b of B){if(j.x<b.x0-JR||j.x>b.x1+JR||j.z<b.z0-JR||j.z>b.z1+JR)continue;const n=b.L.length,e=b.L[n-1][2],lo=b.d.a<0?2.5:0,hi=b.d.b<0&&n===b.d.L.length?e-2.5:1e9;let any=0,last=null;for(let i=0;i<n;i++){let p=b.L[i];if(p[2]<lo||p[2]>hi)continue;if(last&&p[2]-last[2]<3&&i<n-1&&!(b.L[i+1][2]>hi))continue;if(last&&SEG(j.x,j.z,last[0],last[1],p[0],p[1])[0]<JR+3){j.S.push([last[0],last[1],p[0],p[1],last[2],arm,b.d.a<0&&last[2]<14?1:b.d.b<0&&e-last[2]<14?-1:0]);any=1}last=p}if(any)arm++}}
  return J}
/* ---------- streets, gardens and paving: one mesh, shaped in the shader so nothing has a hard corner ---------- */
const LOT={cottage:[0,.5],house:[0,.55],row:[0,.5],flats:[1,.45],tower:[1,.6],office:[1,.6],shop:[1,.5],hall:[1,.7],school:[1,.5],farm:[2,.6],park:[0,.7],fuel:[3,.5],market:[1,.5]};
const wetAt=p=>G.T[cellOf(p[0],p[1])]===1;
const onDeck=(x,z)=>G.bridges.some(b=>Math.abs(b.dir?z-b.z:x-b.x)<b.len/2+1.6&&Math.abs(b.dir?x-b.x:z-b.z)<3.8);
const ribbonVS=GLSL+HGT+`in vec3 position;in vec4 aS,aQ;in vec3 aC;uniform mat4 projectionMatrix,viewMatrix;out vec3 vW;out vec4 vS;flat out vec4 vQ;out vec3 vC;void main(){vW=position;vW.y+=hgt(vW.xz);vS=aS;vQ=aQ;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);gl_Position.z-=(aS.z>1.5&&aS.z<2.5?0.:2.2)/gl_Position.w;}`;
// shared look of asphalt: grain, patches, and a tint that is the same at one spot whichever road is drawn there, so joints do not show
const ASPHALT=`vec3 asph(vec2 p){float a=texture(uNoise,p*.09).r,b=texture(uCloud,p*.42).g,c=texture(uCloud,p*.05+.3).r,g=clamp(1.4-max(fwidth(p.x),fwidth(p.y))*7.,0.,1.);vec3 k=vec3(.345,.338,.32)*(.86+.24*a+.12*(c-.5));k*=1.+(b-.5)*.22*g;k*=mix(1.,.84,smoothstep(.60,.64,c)*.8);float cr=abs(texture(uCloud,p*.21+.17).b-.5)+abs(b-.5)*.35;return k*(1.-.3*(1.-smoothstep(.0,.03,cr))*g);}
 vec3 pave(vec2 p){float g=clamp(1.5-max(fwidth(p.x),fwidth(p.y))*7.,0.,1.);vec2 q=p*1.25;q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);float h=fract(sin(dot(floor(q),vec2(12.9,78.2)))*437.),n=texture(uNoise,p*.09).r;return vec3(.60,.575,.515)*(.84+.24*n)*(1.+(h-.5)*.16*g)*(1.-.24*smoothstep(.44,.48,max(f.x,f.y))*g);}
 float bx(float d,float r){float w=max(fwidth(d),.02);return 1.-smoothstep(r-w*.5,r+w*.5,abs(d));}`;
const meshOf=(D,fs,order,u)=>{const g=new THREE.BufferGeometry(),at=(n,a,s)=>g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(a),s));at('position',D.P,3);at('aS',D.S,4);at('aQ',D.Q,4);at('aC',D.C,3);const m=new THREE.Mesh(g,V.mk(ribbonVS,GLSL+FRAG_COMMON+ASPHALT+fs,{transparent:true,depthWrite:false,side:THREE.DoubleSide},u));m.frustumCulled=false;m.renderOrder=order;V.scene.add(m);return m};
const refill=(m,D)=>{const g=new THREE.BufferGeometry(),at=(n,a,s)=>g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(a),s));at('position',D.P,3);at('aS',D.S,4);at('aQ',D.Q,4);at('aC',D.C,3);m.geometry.dispose&&m.geometry.dispose();m.geometry=g};
const SEGN=16;
const roomAt=(x,z,r)=>{for(let i=0;i<16;i++)for(const q of[r,r*.6]){const X=x+Math.cos(i*.393)*q,Z=z+Math.sin(i*.393)*q,c=cellOf(X,Z);if(G.bg[c]||G.T[c]===1)return false}return true};
V.paveTowns=function(){const D={P:[],S:[],Q:[],C:[]},T=G.towns.filter(t=>!t.wk),A=new Float32Array(SEGN*2*Math.max(1,T.length)*4);
  const quad=(p,s,q,c)=>{for(const i of[0,1,2,1,3,2]){D.P.push(...p[i]);D.S.push(...s[i]);D.Q.push(...q);D.C.push(...c)}};
  T.forEach((t,ti)=>{const vil=t.kind==='village',S=streetsOf(t).map(s=>[...s,vil?1.3:1.7,0]);
    if(t.pier)S.push([t.x,t.z,t.x+(t.pier[0]-t.cx)*CS,t.z+(t.pier[1]-t.cy)*CS,vil?1.3:1.7,0]);
    if(!vil)for(const e of freeEnds(t))if(!G.links.some(l=>!l.sea&&(roadOf(l).A===e||roadOf(l).B===e))&&roomAt(e[0]-e[2]*.8,e[1]-e[3]*.8,3.3)&&!(t.pier&&hyp(e[0]-t.x-(t.pier[0]-t.cx)*CS,e[1]-t.z-(t.pier[1]-t.cy)*CS)<8))S.push([e[0]-e[2]*.8,e[1]-e[3]*.8,e[0]-e[2]*.8,e[1]-e[3]*.8,2.75,1]); // a place to turn round
    S.length=Math.min(S.length,SEGN);S.forEach((s,i)=>{const o=(ti*SEGN*2+i)*4,q=o+SEGN*4;A[o]=s[0];A[o+1]=s[1];A[o+2]=s[2];A[o+3]=s[3];A[q]=s[4];A[q+1]=s[5]});t.sn=S.length;
    for(const wide of vil?[0]:[1,0])for(const[k0,X,Y,rot]of t.plan){const k=k0.replace('_z',''),L=LOT[k]&&(wide?[0,t.kind==='city'?2.7:1.7]:LOT[k]);if(!L)continue;const d=BLDS[k0],w=d.w*CS,h=d.h*CS,x=(X+d.w/2)*CS,z=(Y+d.h/2)*CS,a=faceOf(t,k0,x,z,d.w,d.h,rot,X*7+Y*13),c=Math.cos(a),s=Math.sin(a),sw=Math.abs(Math.sin(a))>.7,hx=(sw?h:w)/2+L[1],hz=(sw?w:h)/2+L[1],m=1.4,G0=V.dirtC(x,z),grass=[.46,.58,.27],soil=[.58,.45,.29],col=L[0]===2?soil:L[0]?[1,1,1]:grass.map((v,i)=>v*(wide?.45:.62)+G0[i]*(wide?.56:.42));
      const n=2,at=(i,j)=>{const lx=(i/n*2-1)*(hx+m),lz=(j/n*2-1)*(hz+m);return[[x+lx*c-lz*s,.03,z+lx*s+lz*c],[lx,lz,wide?24:20+L[0],(X*7+Y*13)%10]]};for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=[at(i,j),at(i+1,j),at(i,j+1),at(i+1,j+1)];quad(q.map(v=>v[0]),q.map(v=>v[1]),[hx,hz,wide?-9:L[1],0],col)}}
    const seen=new Set(),g=3;for(const s of S.slice(0,SEGN)){const l=hyp(s[2]-s[0],s[3]-s[1]),n=Math.max(1,Math.ceil(l/1.5));for(let i=0;i<=n;i++){const x=s[0]+(s[2]-s[0])*i/n,z=s[1]+(s[3]-s[1])*i/n,r=s[4]+2.1;for(let v=Math.floor((z-r)/g);v<=(z+r)/g;v++)for(let u=Math.floor((x-r)/g);u<=(x+r)/g;u++)seen.add(u*4096+v)}}
    for(const c of seen){const u=Math.floor(c/4096),v=c-u*4096;let mask=0;S.forEach((s,i)=>{if(SEG((u+.5)*g,(v+.5)*g,...s)[0]<6.3)mask|=1<<i});const p=[[u,v],[u+1,v],[u,v+1],[u+1,v+1]].map(([a,b])=>[a*g,.042,b*g]);quad(p,p.map(()=>[0,0,10,0]),[ti,t.sn,vil?1:t.kind==='city'?2:0,mask],[1,1,1])}});
  if(V.segT)V.segT.dispose&&V.segT.dispose();const tx=V.segT=new THREE.DataTexture(A,SEGN*2,Math.max(1,T.length),THREE.RGBAFormat,THREE.FloatType);tx.magFilter=tx.minFilter=THREE.NearestFilter;tx.needsUpdate=true;if(V.townM){V.townM.material.uniforms.uSeg.value=tx;refill(V.townM,D);V.townM.visible=D.P.length>0;return}
  V.townM=meshOf(D,`uniform highp sampler2D uSeg;uniform sampler2D uGnd,uGrd;in vec3 vW,vC;in vec4 vS;flat in vec4 vQ;out vec4 o;void main(){vec2 p=vW.xz;float n=texture(uNoise,p*.09).r,m=texture(uCloud,p*.23).g,al=1.;vec3 c,gn=texture(uGnd,p/uW).rgb,gd=texture(uGrd,p*.105).rgb; // the land here and its grain
   if(vS.z>19.){vec2 q=abs(vS.xy)-(vQ.xy-.9);float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-.9,k=vS.z-20.;
     if(k<.5||k>1.5&&k<2.5||k>3.5){float n3=texture(uNoise,p*.31).g,e=sd+(m-.5)*1.+(n-.5)*.5+(n3-.5)*.55;al=1.-smoothstep(-.75,.3,e+(gd.r-.5)*1.3);c=mix(vC,gn,k>3.5?.55:.4)*(.52+.84*gd.r)*(.86+.3*m);al*=k>3.5?.8:.95;if(k<.5){float st=(1.-smoothstep(.17,.24,abs(vS.x-.12)))*step(.2,vS.y),r=step(.16,fract(vS.y*1.7));c=mix(c,mix(vec3(.58,.54,.46),gn,.3)*(.85+.3*n),st*r*.9);}
       c*=1.-.3*exp(-max(length(max(q+vQ.z+.9,0.)),0.)*2.2);}
     else{float e=sd+(m-.5)*.3;al=1.-smoothstep(-.08,.12,e);c=k<1.5?mix(pave(vS.xy),gn,.3):asph(p)*1.25;c=mix(c,gn*(.6+.7*gd.g),smoothstep(-.75,.05,e+(m-.5)*.9)*.75);c*=1.-.26*exp(-max(length(max(q+vQ.z+.9,0.)),0.)*2.2);}
   }else{float d=1e3,n1=1e3,n2=1e3,x1=0.,s1=0.,l1=0.;int N=int(vQ.y+.5),R=int(vQ.x+.5),K=int(vQ.w+.5);
     for(int i=0;i<${SEGN};i++){if(i>=N)break;if((K>>i&1)==0)continue;vec4 g=texelFetch(uSeg,ivec2(i,R),0),h=texelFetch(uSeg,ivec2(i+${SEGN},R),0);vec2 ab=g.zw-g.xy,a=p-g.xy;float l=max(length(ab),.001);vec2 u=ab/l;float t=clamp(dot(a,u),0.,l),q=length(a-u*t),e=q-h.x,f=clamp(.5+.5*(d-e)/1.5,0.,1.);d=mix(d,e,f)-1.5*f*(1.-f)*step(d,50.);
       if(h.y<.5){if(q<n1){n2=n1;n1=q;x1=a.x*u.y-a.y*u.x;s1=t;l1=l;}else n2=min(n2,q);}}
     if(vQ.z>.5&&vQ.z<1.5){float n3=texture(uNoise,p*.31).g,e=d+(m-.5)*.8+(n-.5)*.4+(n3-.5)*.5;al=(1.-smoothstep(-.6,.3,e+(gd.g-.5)*1.1))*.95;c=mix(vec3(.62,.53,.39),gn,.45)*(.55+.9*gd.g)*(.82+.3*m);float rt=exp(-pow((abs(x1)-.62)/.2,2.));c*=1.-.24*rt*(.6+.8*n3);c=mix(c,gn*(.52+.84*gd.r),.6*(1.-smoothstep(.12,.4,abs(x1)+(m-.5)*.5))*smoothstep(2.,3.,n2));}
     else{float w=max(fwidth(d),.02);vec3 r=asph(p);r*=1.-.16*smoothstep(-.5,-.05,d);float open=smoothstep(3.7,3.9,n2);r*=1.-.08*exp(-pow((abs(x1)-.8)/.22,2.));
       r=mix(r,vec3(.80,.78,.71),bx(x1,.055)*step(.5,fract(s1/2.4))*open*step(1.4,s1)*step(s1,l1-1.4)*.8);
       float z=step(2.35,n2)*step(n2,3.3)*step(n1,1.5);r=mix(r,vec3(.84,.83,.78)*(.86+.24*m),z*step(.5,fract(x1/.62+.25))*.85); // crossings
       r=mix(r,vec3(.80,.78,.71),step(3.42,n2)*step(n2,3.6)*step(n1,1.5)*.7);
       if(vQ.z>1.5)r=mix(r,vec3(.80,.78,.71),bx(abs(x1)-1.5,.04)*open*.45);
       vec3 s=mix(pave(p),gn,.28);s=mix(s,gn*(.55+.8*gd.r),smoothstep(.62,1.05,d+(m-.5)*.7+(gd.r-.5)*.5)*.8);c=mix(r,vec3(.70,.68,.62)*(.9+.2*n),smoothstep(-w*.5,w*.5,d));c=mix(c,s,smoothstep(.13-w*.5,.13+w*.5,d));c*=1.-.2*(1.-smoothstep(.13,.3,d))*step(.13,d);float e=d+(m-.5)*.5+(gd.r-.5)*.3;al=1.-smoothstep(.9,1.25,e);}}
   if(al<.01)discard;c*=vec3(1.08,1.02,.92);o=vec4(shroud(c,seen(p)),al);}`,1.2,{uSeg:{value:tx},uGrd:{value:V.grd}});V.townM.visible=D.P.length>0};
/* ---------- highways and ferry lanes: ribbons ---------- */
V.roads=function(){V.roadV=G.linkV;let key='';for(const l of G.links)key+=l.id+',';if(V.townK!==key||!V.townM){V.townK=key;V.paveTowns();V.roadside=null}
  const D={P:[],S:[],Q:[],C:[]},line=(L,w,y,k,len,q)=>{const n=L.map((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=hyp(dx,dz)||1;return[-dz/l,dx/l]}),v=(i,e)=>{D.P.push(L[i][0]+n[i][0]*w*e,y,L[i][1]+n[i][1]*w*e);D.S.push(e*w,L[i][2],k,len);D.Q.push(...q);D.C.push(1,1,1)};for(let i=0;i<L.length-1;i++){if(k===1&&wetAt(L[i])&&wetAt(L[i+1]))continue;v(i,-1);v(i,1);v(i+1,1);v(i,-1);v(i+1,1);v(i+1,-1)}};
  // cells under tar: nothing grows there
  const Z=V.tar=G.hw?Uint8Array.from(G.hw):new Uint8Array(N*N);for(const l of G.links)if(!l.sea&&!l.dead)for(const p of roadOf(l).pts)if(p[2]<=roadOf(l).len*l.f+4)for(let j=-4;j<5;j+=2)for(let i=-4;i<5;i+=2)if(i*i+j*j<17)Z[cellOf(clamp(p[0]+i*.85,1,WORLD-1),clamp(p[1]+j*.85,1,WORLD-1))]=1;
  for(const l of G.links){if(l.sea){const L=l.pts.filter(p=>p[2]<=l.len*l.f+4);if(L.length>1)line(L,.5,-.37,2,l.len,[0,0,0,0]);continue}for(const d of roadOf(l).draw){const L=built(l,d);if(L.length>1)line(L,3.3,.052,1,L[L.length-1][2],[d.a,L.length<d.L.length?0:d.b,0,0])}}
  if(!V.roadM)V.roadM=meshOf(D,`uniform sampler2D uGnd,uGrd;in vec3 vW,vC;in vec4 vS;flat in vec4 vQ;out vec4 o;void main(){vec2 p=vW.xz;float k=vS.z,x=abs(vS.x),al=1.,n=texture(uNoise,p*.09).r,m=texture(uCloud,p*.23).g;vec3 c;
    if(k>1.5){c=vec3(.8,.92,.95);al=step(.55,fract(vS.y/3.2-uT*.25))*(1.-smoothstep(.1,.2,x))*.55;}
    else{float s=vS.y,t=vS.w-s,ea=smoothstep(1.,7.,s),eb=smoothstep(1.,7.,t),A=step(.5,vQ.x),B=step(.5,vQ.y),q=mix(1.,ea,A)*mix(1.,eb,B),half_=mix(1.7,2.08,q),e=x-half_+(m-.5)*.16;
      c=asph(p);c*=1.-.1*exp(-pow((x-.95)/.26,2.));c*=1.-.2*smoothstep(-.4,0.,e);float ln=step(.6,q);c=mix(c,vec3(.84,.82,.76)*(.86+.28*m),bx(x-1.74,.055)*ln*.9);
      float dash=step(.42,fract(s/4.2));c=mix(c,vec3(.86,.66,.2)*(.86+.28*m),bx(x,.065)*dash*ln*.95);
      vec3 gn=texture(uGnd,p/uW).rgb;vec3 g=mix(mix(vec3(.62,.56,.46),vec3(.52,.47,.38),n),gn,.5)*(.55+.8*texture(uGrd,p*.105).g)*(.8+.4*m);float w=max(fwidth(x),.03);c=mix(c,g,smoothstep(-w*.5,w*.5,e));al=1.-smoothstep(.35,1.05,e+(m-.5)*.7+(n-.5)*.4);al*=mix(1.,smoothstep(0.,.35,1.-smoothstep(.0,.2,e)*(1.-q)*.9),1.);
      float va=step(1.5,vQ.x)*(1.-smoothstep(1.,8.,s+(m-.5)*5.)),vb=step(1.5,vQ.y)*(1.-smoothstep(1.,8.,t+(m-.5)*5.)),v=max(va,vb);c=mix(c,mix(vec3(.62,.53,.39),gn,.45)*(.78+.42*m)*(.9+.2*n),v); // tar gives way to a village track
      al*=max(step(vQ.x,-.5),smoothstep(0.,1.4,s+(m-.5)*.8))*max(step(vQ.y,-.5),smoothstep(0.,1.4,t+(m-.5)*.8));}
    if(al<.01)discard;c*=vec3(1.08,1.02,.92);o=vec4(shroud(c,seen(p)),al);}`,1.25,{uGrd:{value:V.grd}});else refill(V.roadM,D);V.roadM.visible=D.P.length>0;V.crossM_()};
// one surface per junction: tar with rounded corners, edge lines that follow it, a stop line on the road that gives way
V.crossM_=function(){const J=V.junc=junctions(),A=new Float32Array(JN*2*Math.max(1,J.length)*4),D={P:[],S:[],Q:[],C:[]},g=3.2;J.forEach((j,ji)=>{const n=Math.min(JN,j.S.length);for(let i=0;i<n;i++)A.set(j.S[i].slice(0,4),(ji*JN*2+i)*4),A.set([j.S[i][4],j.S[i][5],j.S[i][6],0],(ji*JN*2+JN+i)*4);
    for(let v=-3;v<3;v++)for(let u=-3;u<3;u++)for(const[a,b]of[[0,0],[1,0],[0,1],[1,0],[1,1],[0,1]]){const x=(u+a)*g,z=(v+b)*g;D.P.push(j.x+x,.056,j.z+z);D.S.push(x,z,1,0);D.Q.push(ji,n,0,0);D.C.push(1,1,1)}});
  if(V.crossT)V.crossT.dispose&&V.crossT.dispose();const tx=V.crossT=new THREE.DataTexture(A,JN*2,Math.max(1,J.length),THREE.RGBAFormat,THREE.FloatType);tx.magFilter=tx.minFilter=THREE.NearestFilter;tx.needsUpdate=true;
  if(V.crossM){V.crossM.material.uniforms.uSeg.value=tx;refill(V.crossM,D)}else V.crossM=meshOf(D,`uniform highp sampler2D uSeg;uniform sampler2D uGnd,uGrd;in vec3 vW,vC;in vec4 vS;flat in vec4 vQ;out vec4 o;
   void main(){float far=length(vS.xy);if(far>${JR.toFixed(1)})discard;vec2 p=vW.xz;float n=texture(uNoise,p*.09).r,m=texture(uCloud,p*.23).g,d=1e3,arm=-1.,q=1e3,n1=1e3,n2=1e3,x1=0.,s1=0.,f1=0.,qx=0.,qs=0.,qf=0.;int N=int(vQ.y+.5),R=int(vQ.x+.5);
    for(int i=0;i<=${JN};i++){vec4 g=vec4(0.),h=vec4(0.,-9.,0.,0.);if(i<N){g=texelFetch(uSeg,ivec2(i,R),0);h=texelFetch(uSeg,ivec2(i+${JN},R),0);}
     if(h.y!=arm){if(arm>=0.){float e=q-2.08,f=clamp(.5+.5*(d-e)/2.4,0.,1.);d=mix(d,e,f)-2.4*f*(1.-f)*step(d,50.);if(q<n1){n2=n1;n1=q;x1=qx;s1=qs;f1=qf;}else n2=min(n2,q);}arm=h.y;q=1e3;}
     if(i>=N)break;vec2 ab=g.zw-g.xy,a=p-g.xy;float l=max(length(ab),.001);vec2 u=ab/l;float t=clamp(dot(a,u),0.,l),k=length(a-u*t);if(k<q){q=k;qx=a.x*u.y-a.y*u.x;qs=h.x+t;qf=h.z;}}
    float e=d+(m-.5)*.16;vec3 c=asph(p);c*=1.-.1*exp(-pow((n1-.95)/.26,2.))*smoothstep(3.,4.5,n2);c*=1.-.2*smoothstep(-.4,0.,e);
    c=mix(c,vec3(.84,.82,.76)*(.86+.28*m),bx(d+.34,.055)*.9);c=mix(c,vec3(.86,.66,.2)*(.86+.28*m),bx(x1,.065)*step(.42,fract(s1/4.2))*step(4.3,n2)*.95);
    c=mix(c,vec3(.84,.82,.76)*(.86+.28*m),bx(n2-3.5,.16)*step(.5,abs(f1))*step(.12,x1*f1)*step(x1*f1,1.62)*.9);
    vec3 g=mix(mix(vec3(.62,.56,.46),vec3(.52,.47,.38),n),texture(uGnd,p/uW).rgb,.5)*(.55+.8*texture(uGrd,p*.105).g)*(.8+.4*m);float w=max(fwidth(d),.03);c=mix(c,g,smoothstep(-w*.5,w*.5,e));float al=(1.-smoothstep(.35,1.05,e+(m-.5)*.7+(n-.5)*.4))*(1.-smoothstep(${(JR-1).toFixed(1)},${JR.toFixed(1)},far));
    if(al<.01)discard;c*=vec3(1.08,1.02,.92);o=vec4(shroud(c,seen(p)),al);}`,1.27,{uSeg:{value:tx},uGrd:{value:V.grd}});V.crossM.visible=J.length>0};
V.dirtC=function(x,z){const i=((z|0)*N*2+(x|0))*4,D=V.colD;return D&&D[i]!==undefined?[D[i]/255,D[i+1]/255,D[i+2]/255]:[.5,.45,.35]};
const along=(L,s)=>{let a=0,b=L.length-1;while(b-a>1){const m=a+b>>1;L[m][2]<=s?a=m:b=m}const p=L[a],q=L[b],f=clamp((s-p[2])/Math.max(.01,q[2]-p[2]),0,1);return[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,Math.atan2(q[1]-p[1],q[0]-p[0])]};
const CARS=['car1','car2','car3','car1','car2','car5','car3','car4'];
/* ---------- things that stand about ---------- */
V.dress=function(){V.deco=[];const R=rng(5);for(const t of G.towns)if(!t.wk){const D=[],S=streetsOf(t),vil=t.kind==='village',B=V.bi&&V.bi[V.quad(t.x/CS|0,t.z/CS|0)]||{},tr=(B.trees||[]).map(v=>Array.isArray(v)?v[0]:v).filter(k=>V.B[k]),free=(x,z,r)=>!G.bg[cellOf(x,z)]&&G.T[cellOf(x,z)]!==1&&nearStreet(t,x,z)[0]>r;
    S.forEach((s,si)=>{const l=hyp(s[2]-s[0],s[3]-s[1]),ux=(s[2]-s[0])/l,uz=(s[3]-s[1])/l;let k=0;for(let q=3;q<l-2;q+=vil?10:5.4){const e=k++&1?1:-1,o=vil?2:2.25,x=s[0]+ux*q-uz*o*e,z=s[1]+uz*q+ux*o*e;if(G.bg[cellOf(x,z)]||S.some((w,j)=>j!==si&&SEG(x,z,...w)[0]<2.6))continue;const r=R();D.push([k%3===1?'lamp':r<.5?'stree':r<.75?'planter':'bench',x,z,Math.atan2(-ux*e,uz*e)]);
        if(!vil&&R()<.42){const c=q+1.8,X=s[0]+ux*c+uz*1.36*e,Z=s[1]+uz*c-ux*1.36*e;if(!S.some((w,j)=>j!==si&&SEG(X,Z,...w)[0]<4.6)&&c<l-4)D.push([CARS[R()*8|0]==='car4'?'car3':['car1','car2','car3','car5'][R()*4|0],X,Z,Math.atan2(uz,ux)+(e>0?0:Math.PI)])}}}); // parked by the kerb
    for(const[k0,X,Y]of t.plan){const d=BLDS[k0],w=d.w,h=d.h,x=(X+w/2)*CS,z=(Y+h/2)*CS;if(!LOT[k0.replace('_z','')])continue;const n=/cottage|house|farm|park|row/.test(k0)?2:1;for(let i=0;i<n;i++){const a=R()*6.28,q=Math.max(w,h)*CS/2+1+R()*1.3,px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;if(!free(px,pz,3.1))continue;const c=R();D.push([c<.45&&tr.length&&(vil||t.kind==='town')?tr[R()*tr.length|0]:c<.7?'stree':'hedge1',px,pz,R()*6.28])}}
    // plants of the land grow up to the walls and into the gaps between the plots
    const U=UNDER[(V.biN||[])[V.quad(t.x/CS|0,t.z/CS|0)]]||UNDER.temperate;for(const[k0,X,Y]of t.plan){const d=BLDS[k0];if(!LOT[k0.replace('_z','')])continue;const n=vil?7:t.kind==='town'?5:3;for(let i=0;i<n;i++){const s=R()*4|0,f=R()*2-1,e=(i%2?.35:1.2)+R()*(i%2?.4:1.8),px=(X+d.w/2)*CS+(s<2?f*d.w:(s===2?1:-1)*(d.w*CS/2+e)),pz=(Y+d.h/2)*CS+(s>1?f*d.h:(s?1:-1)*(d.h*CS/2+e));if(!nearStreet(t,px,pz)||nearStreet(t,px,pz)[0]<(vil?1.9:2.9)||G.T[cellOf(px,pz)]===1||onSpan(px,pz))continue;const k=U[R()*U.length|0];if(V.B[k])D.push([k,px,pz,R()*6.28])}}
    V.deco.push([t,D])}};
// posts, signs, rails on the outside of bends, lamps near towns, and a road block where work has not finished
V.roadsideOf=function(){const O=[];for(const l of G.links){if(l.sea)continue;const W=roadOf(l);for(const r of W.draw){r.len=r.L[r.L.length-1][2];const L=r.L,oth=V.tarE.filter(e=>e!==r);let k=0;const put=(k_,s,off,turn=0)=>{const[x,z,a]=along(L,s),X=x-Math.sin(a)*off,Z=z+Math.cos(a)*off,c=cellOf(clamp(X,1,WORLD-1),clamp(Z,1,WORLD-1));if(G.T[c]===1||G.bg[c]||nearTar(oth,X,Z,3.2)||V.junc.some(j=>hyp(j.x-X,j.z-Z)<6)||onSpan(X,Z)||onStreet(X,Z,3))return;O.push([k_,X,Z,a+turn,(r.o+s)/W.len,l])};
    if(r.len>30){put('rsign',7.5,-3.2,0);put('rsign',r.len-7.5,3.2,Math.PI)}
    for(let s=9;s<r.len-7;s+=4){const a=along(L,s-3)[2],b=along(L,Math.min(r.len,s+3))[2],bend=angd(a,b),e=k++&1?1:-1;if(Math.abs(bend)>.3){const o=bend>0?-1:1;put('rail',s,2.75*o,o>0?0:Math.PI)}else if(k%2)put('rpost',s,2.7*e);if((s<26||r.len-s<26)&&k%3===0)put('hlamp',s,2.85*e,e>0?Math.PI:0)}}}
  V.roadside=O};
V.civics=function(dt,B){if(V.roadV!==G.linkV)V.roads();const T=V.time,lit=(x,z)=>G.vis[cellOf(x,z)]===2;
  if(!V.deco)V.dress();if(!V.roadside)V.roadsideOf();
  for(const[t,D]of V.deco){if(!on(t.x,t.z,160+3500/V.cam.d))continue;if(V.cam.d<150)for(const[k,x,z,a]of D)if(G.vis[cellOf(x,z)]&&on(x,z,60))B[k==='lamp'?(t.lit?'lamp1':'lamp0'):k].add(x,0,z,a,k[0]==='c'&&k[1]==='a'||k==='lamp'||k==='bench'?11:0);
    if(!t.blds.length||V.cam.d>125||t.fight||G.t-t.fear<25)continue; // people shelter while there is fighting
    const calm=t.p?.45+t.acc/140+t.eco/220:.3,Z=t.kind==='city'?26:t.kind==='town'?14:7,n=Z*calm|0,S=streetsOf(t);
    for(let i=0;i<n;i++){const s=S[i%S.length],l=hyp(s[2]-s[0],s[3]-s[1]),sp=.9+(i%5)*.13,q0=(T*sp+i*17.77)%(l*2),back=q0>l,q=back?l*2-q0:q0,ux=(s[2]-s[0])/l,uz=(s[3]-s[1])/l,e=i&1?1:-1,x=s[0]+ux*q-uz*2.2*e,z=s[1]+uz*q+ux*2.2*e;if(!lit(x,z)||!on(x,z,30)||G.bg[cellOf(x,z)])continue;B['cit'+(1+(i*7+(i>>2))%4)].add(x,.02,z,Math.atan2(uz,ux)+(back?Math.PI:0),11,0,64+(T*sp*3.1+i)%6.283)}
    const m=(t.kind==='city'?9:t.kind==='town'?4:1)*calm|0;for(let i=0;i<m;i++){const s=S[(i*3+1)%S.length],l=hyp(s[2]-s[0],s[3]-s[1]),q0=(T*4.2+i*13.7)%(l*2),back=q0>l,q=back?l*2-q0:q0,ux=(s[2]-s[0])/l,uz=(s[3]-s[1])/l;
      // slow down and swing round at the end of the street
      const g=Math.min(q,l-q),end=q<l-q?-1:1,u=clamp(1-g/2.4,0,1),e=(back?-1:1)*Math.cos(u*Math.PI/2)*.8,x=s[0]+ux*q-uz*e,z=s[1]+uz*q+ux*e,A=Math.atan2(uz,ux)+(back?Math.PI:0),into=back===(end<0);if(lit(x,z)&&on(x,z,50))B[CARS[i%8]].add(x,.05,z,A+(into?-1:1)*u*Math.PI/2,11,0,0,1,0,68)}}
  for(const l of G.links){const r=roadOf(l),L=r.pts;if(l.f<1){if(!l.sea){const s=Math.min(r.len,r.len*l.f+3),[x,z,a]=along(L,s);if(lit(x,z)&&on(x,z,60)){B.barr.add(x,onDeck(x,z)?.5:0,z,a,11);for(let i=0;i<3;i++)for(const e of[-1,1]){const[X,Z,b]=along(L,Math.max(0,s-1.5-i*2));B.cone.add(X-Math.sin(b)*2*e,0,Z+Math.cos(b)*2*e,b,11)}}}continue}
    if(l.sea){const D=l.len/3.6,w=9,c=(T+l.id*7)%(2*(D+w)),go=c<D+w,s=clamp((go?c:c-D-w)*3.6,0,l.len),[x,z,a]=along(L,go?s:l.len-s);if(lit(x,z)&&on(x,z,120)){B.ferry.add(x,-.4+Math.sin(T*1.2+l.id)*.05,z,a+(go?0:Math.PI),l.p.al);if(s>1&&s<l.len-1&&Math.random()<dt*8)GROUND(1,x-Math.cos(a)*(go?2.6:-2.6),z-Math.sin(a)*(go?2.6:-2.6),.4,2,1.6,C_WTR,.45,-.37)}continue}
    if(V.cam.d>150)continue;const n=Math.ceil(r.len/26*(.5+(l.a.eco+l.b.eco)/130));for(let i=0;i<n;i++)for(const e of[1,-1]){const s=(T*8.5+i*r.len/n+(e<0?9:0))%r.len,[x,z,a]=along(L,e>0?s:r.len-s);if(!lit(x,z)||!on(x,z,50))continue;const c=cellOf(x,z),y=onDeck(x,z)?.5:.06;if(G.T[c]===1&&!G.gp[c])continue;const f=a+(e<0?Math.PI:0);B[CARS[(i*2+(e>0?0:3))%8]].add(x-Math.sin(f)*.95,y,z+Math.cos(f)*.95,f,11,0,0,1,0,68)}}
  // merchant ships, eased between the steps of the game
  V.mer=V.mer||new Map();for(const t of G.towns){const m=t.mer;if(!m)continue;let g=V.mer.get(t.id);if(!g||g.m!==m)V.mer.set(t.id,g={m});g.rs=g.rs===undefined?m.s:g.rs+(m.s-g.rs)*Math.min(1,dt*5);const[x,z]=wayAt(m.pts,g.rs),q=m.big?5:2.6,A=wayAt(m.pts,clamp(g.rs-q,0,m.len)),C=wayAt(m.pts,clamp(g.rs+q*.6,0,m.len)),want=Math.atan2(C[1]-A[1],C[0]-A[0])+(m.st===2||m.st===1&&m.w>7?Math.PI:0);g.ra=g.ra===undefined?want:g.ra+clamp(angd(g.ra,want),-dt*(m.big?.45:.8),dt*(m.big?.45:.8));if(!lit(x,z)||!on(x,z,120))continue;
    B[m.big?'merch':'coast'].add(x,-.42+Math.sin(T*.9+t.id)*.05,z,g.ra,11);if(m.st!==1&&V.cam.d<170&&Math.random()<dt*9){const l=m.big?6.3:3;GROUND(1,x-Math.cos(g.ra)*l,z-Math.sin(g.ra)*l,.5,m.big?3.4:2.2,2.2,C_WTR,.45,-.37);if(Math.random()<.4)PUFF(0,x-Math.cos(g.ra)*l*.84,m.big?3.5:1.6,z-Math.sin(g.ra)*l*.84,.25,1,.1,m.big?.45:.28,.7,2.4,[.4,.4,.4],.34)}}
  if(V.cam.d<120)for(const[k,x,z,a,f,l]of V.roadside)if(f<=l.f&&!l.dead&&G.vis[cellOf(x,z)]&&on(x,z,40))B[k].add(x,0,z,a,11);
  if(!V.lines||T-V.lineT>2){V.lineT=T;V.network()}
  for(const[k,x,z,a]of V.lines)if(G.vis[cellOf(x,z)]&&on(x,z,90))B[k].add(x,0,z,a,11)};
