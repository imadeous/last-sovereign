// Adaptive tessellation and virtual geometry.
//
// 1. A model is a list of shapes (box, cylinder, blob), not triangles. tess() turns one shape into triangles for a
//    given allowed error in world units: curves get as many segments as that error needs, flat faces stay flat.
// 2. Shapes are grouped, each group has six detail levels, and every level is cut into clusters of up to 85 triangles.
// 3. Clusters live in pages of one GPU texture. They are built and loaded when something on screen needs them, and the
//    least recently used ones make room. Until a page arrives, the always-loaded coarse version is drawn.
// 4. Each frame picks the coarsest level whose error stays under about one pixel, skips clusters that are off screen,
//    and draws everything in one call. If the triangle budget is passed, the allowed error grows a little.
const ERR=[.0035,.013,.046,.162,.486,1.46], ROOT=3, CT=85, CV=CT*3;
const AX={x:[1,0,0],y:[0,1,0],z:[0,0,1]};
const vsub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],vlen=a=>Math.hypot(a[0],a[1],a[2]),vnrm=a=>{const l=vlen(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},vcr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],vdot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mad=(p,a,s)=>[p[0]+a[0]*s,p[1]+a[1]*s,p[2]+a[2]*s];

// Moving parts. Every movement is one row of a small table on the GPU, so animation costs nothing per frame in script.
// row: type, pivot xyz | axis xyz, speed | amount, phase, clock (0 game time, 1 the object's own clock), needed upgrade
// types: 1 turret, 2 spin, 3 rock, 4 slide, 5 loop, 6 door (slides by how far the building's door is open), 17 hinge, 7 wheel, 14 barrel in a turret (amount = how far it runs back, phase = 0 every shot, 1 or 2 every other shot)
// 15 gun or launcher that is raised by its own amount (axis x = where its turret turns, speed = recoil), 16 grows upward (a load). Both follow bits 18-22 of the flags
// people: 8 thigh, 9 shin, 10 body, 11 swinging arm, 12 head, 13 both arms with the weapon. Their joints are worked out together in VS_VIRT
const ANI={n:1,map:new Map(),data:new Float32Array(256*32*4),tex:null,id(r){const k=r.map(v=>Math.round(v*1e3)).join();let i=this.map.get(k);if(i===undefined){i=this.n++;if(i>2047)return 0;this.map.set(k,i);this.data.set(r,i*16);if(this.tex)this.tex.needsUpdate=true}return i}};
class Build{
  constructor(mach=0){this.parts=[];this.mach=mach;this.an=null;this.need=0;this.wh=0;this.ox=0;this.oy=0;this.oz=0;this.ry=0;this.k=1;this.kk=null;this.bv=.13;this.bc=.055;this.fine=0}
  on(part,px=0,pz=0){if(part===P_TUR)this.an={t:1,p:[px,0,pz]};else if(part===P_ROT)this.spin('y',px,0,pz,31);else if(part===P_RAD)this.spin('y',px,0,pz,.9);else if(part===P_LL||part===P_LR)this.an=this.limbOf(8,part===P_LL?1:-1);else this.an=null;return this}
  limbOf(t,side=0,p=[0,0,0]){return{t,p,a:[0,0,1],sp:this.k,amp:side}}
  shin(){this.an=this.limbOf(9,this.an.amp);return this} // from the knee down
  // held out in front, kept level when the body leans or lies down. hang: how far the weapon drops when nobody is near, kick: how far the muzzle jumps, elev: raised to aim
  arms(){this.an=this.limbOf(13,this.hang||0);this.an.a=[this.jump??.09,this.elev||0,0];return this}
  when(n){this.wh=n;return this}                         // soldiers: 1 only while not at work, 2 only while at work (kneeling with tools, mortar set up), 0 always
  still(){this.an={t:0,p:[0,0,0]};return this}           // stands on the ground beside the soldier instead of moving with the body
  swing(p,side){this.an=this.limbOf(11,side,p);return this}
  spin(ax,x,y,z,sp,ph=0){this.an={t:2,p:[x,y,z],a:AX[ax]||ax,sp,ph};return this}      // full turns
  rock(ax,x,y,z,sp,amp,ph=0){this.an={t:3,p:[x,y,z],a:AX[ax]||ax,sp,amp,ph};return this} // back and forth
  slide(d,sp,ph=0){this.an={t:4,p:[0,0,0],a:d,sp,amp:1,ph,sl:1};return this}             // straight, back and forth
  loop(d,sp,ph=0){this.an={t:5,p:[0,0,0],a:d,sp,amp:1,ph,sl:1};return this}              // conveyor
  door(d){this.an={t:6,p:[0,0,0],a:d,sp:0,amp:1,sl:1};return this}                         // opens when a unit comes out
  roll(x,y,z,r){this.an={t:7,p:[x,y,z],a:[0,0,1],amp:r*this.k};return this}               // wheel turned by distance
  lift(x,y,amp,tx=0,back=0,side=0){this.an={t:15,p:[x,y,0],a:[tx,0,0],sp:back*this.k,amp,ph:side};return this} // raised about x,y by up to amp radians
  fill(y){this.an={t:16,p:[0,y,0]};return this}
  hinge(p,amp){this.an={t:17,p,a:[0,0,1],amp};return this}                                 // a door or ramp that the object opens itself: 0 shut, 1 open (sent as its turret angle)
  off(){this.an=null;return this}
  kick(d,side=0,dir=[-1,0,0]){this.kk=d?[d,side,dir]:null;return this}                      // parts of a turret that run back when it fires
  lv(n,kind=0){this.need=n?kind*4+n:0;return this}  // only drawn from this upgrade level. kind: 0 armor or building, 1 weapon, 2 engine
  at(x,y,z,ry=0){this.ox=x;this.oy=y;this.oz=z;this.ry=ry;return this}
  put(t,mat,col,o){if(mat===M_FIX){if(col===GL)mat=M_GLASS;else if(col===CON||col===CON2)mat=M_CONC}
   const k=this.k,cs=Math.cos(this.ry),sn=Math.sin(this.ry),ox=this.ox,oy=this.oy,oz=this.oz;
    const T=v=>[(v[0]*cs-v[2]*sn+ox)*k,(v[1]+oy)*k,(v[0]*sn+v[2]*cs+oz)*k],D=v=>[v[0]*cs-v[2]*sn,v[1],v[0]*sn+v[2]*cs];
    const geo=o(T,D);let id=0,s=this.an;if(this.kk&&s&&s.t===1)s={t:14,p:s.p,a:this.kk[2],amp:this.kk[0]*k,ph:this.kk[1]};if(this.man&&!s){let x=0,y=0,z=0;for(const p of geo.pts){x+=p[0];y+=p[1];z+=p[2]}const n=geo.pts.length*k;x/=n;y/=n;z/=n;
      s=this.limbOf(this.man===2&&y>1&&(x>.22||x>.15&&Math.abs(z)<.05&&y>1.2)?13:y>1.55&&hyp(x,z)<.26?12:10)}if(s&&s.t===13&&!s.a[0]&&!this.an)s.a=[this.jump??.09,this.elev||0,0],s.amp=this.hang||0;if(s||this.need){const S=s||{t:0,p:[0,0,0]},P=T(S.p),A=D(S.a||[0,1,0]),m=S.sl?k:1;id=ANI.id([S.t,...(S.sl?[0,0,0]:P),A[0]*m,A[1]*m,A[2]*m,S.sp||0,S.amp||0,S.ph||(this.man&&this.wh)||0,this.mach,this.need])}
    const q={t,id,lvl:this.need,mat,col:typeof col==='string'?hex(col):col||[.5,.5,.5],part:this.an?1:0,k,...geo};
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of q.pts)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}q.far=!!this.far;q.lo=lo;q.hi=hi;q.size=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);if(this.fine)q.size=Math.min(q.size,this.fine); // fittings and seams go as soon as they would be thinner than a pixel, however long they are
    this.parts.push(q);return this}
  // box centred on x,z standing on y. o: tx,tz top size factor; sx top shift; fz front width; ry turn; rz tilt; bv rounding
  box(x,y,z,l,h,w,mat,col='#888888',o={}){const fz=o.fz??1,tx=o.tx??1,tz=o.tz??1,s=o.sx||0,r=o.ry||0,q=o.rz||0,cr=Math.cos(r),sr=Math.sin(r),cq=Math.cos(q),sq=Math.sin(q);
    const F=(i,j,k)=>{const X=(i-.5)*l*(j?tx:1)+(j?s:0),Y=j*h,Z=(k-.5)*w*(j?tz:1)*(i?fz:1),X1=X*cq-Y*sq,Y1=X*sq+Y*cq;return[x+X1*cr-Z*sr,y+Y1,z+X1*sr+Z*cr]};
    return this.put(0,mat,col,T=>{const pts=[];for(let n=0;n<8;n++)pts.push(T(F(n&1,n>>1&1,n>>2&1)));return{pts,bot:!!(o.bot||y>.5),bv:o.bv??this.bv,bc:this.bc}})}
  cyl(x,y,z,r,l,ax,mat,col='#888888',n=10,r2=r){return this.put(1,mat,col,(T,D)=>{const A=D(ax==='x'?[1,0,0]:ax==='y'?[0,1,0]:[0,0,1]),U=D(ax==='x'?[0,1,0]:ax==='y'?[0,0,1]:[1,0,0]),W=vcr(A,U),c=T([x,y,z]),k=this.k,m=Math.max(r,r2)*k,pts=[];
      for(const a of[-1,1])for(const u of[-1,1])for(const w of[-1,1])pts.push(mad(mad(mad(c,A,a*l*k/2),U,u*m),W,w*m));return{pts,c,A,U,W,r:r*k,r2:r2*k,l:l*k}})}
  // round bar between two points, with its own thickness at each end
  limb(a,c,r,r2,mat,col='#888888'){const d=vsub(c,a),l=vlen(d)||.001,A0=vnrm(d),U0=vnrm(Math.abs(A0[1])<.9?vcr(A0,[0,1,0]):vcr(A0,[1,0,0]));return this.put(1,mat,col,(T,D)=>{const A=D(A0),U=D(U0),W=vcr(A,U),o=T(mad(a,d,.5)),k=this.k,m=Math.max(r,r2)*k,pts=[];for(const s of[-1,1])for(const u of[-1,1])for(const w of[-1,1])pts.push(mad(mad(mad(o,A,s*l*k/2),U,u*m),W,w*m));return{pts,c:o,A,U,W,r:r*k,r2:r2*k,l:l*k}})}
  // solid from its own 8 corners, ordered back/front, low/high, near/far
  hexa(pts,mat,col='#888888',o={}){return this.put(0,mat,col,T=>({pts:pts.map(T),bot:true,bv:o.bv??.1,bc:o.bc??.04}))}
  // side profile: length range at the bottom and top, heights, widths at the bottom and top, front width factor
  prof(xb0,xb1,xt0,xt1,y0,y1,wb,wt,mat,col='#888888',o={}){const f=o.fw??1,z=o.z||0,P=[];for(let n=0;n<8;n++){const i=n&1,j=n>>1&1,k=(n>>2&1)-.5;P.push([j?(i?xt1:xt0):(i?xb1:xb0),j?y1:y0,z+k*(j?wt:wb)*(i?f:1)])}return this.hexa(P,mat,col,o)}
  // smooth body along x through cross sections [x, centre y, half height, half width]. sq above 2 makes it boxier
  loft(S,mat,col='#888888',o={}){S=[...S].sort((a,b)=>a[0]-b[0]);return this.put(3,mat,col,(T,D)=>{const pts=[];let m=0;for(const s of S){m=Math.max(m,s[2],s[3]);for(const a of[-1,1])for(const b of[-1,1])pts.push(T([s[0],s[1]+a*s[2],(o.z||0)+b*s[3]]))}return{pts,S,T,R:m*this.k,sq:o.sq||2.3,z:o.z||0}})}
  // sewn cloth dome: n panels that belly out between their seams. t runs from the vent (0) to the skirt (1). g(i) picks panels, off lifts it off the cloth
  dome(y,R,H,n,t0,t1,mat,col,o={}){return this.put(4,mat,col,T=>{const pts=[];for(const a of[-1,1])for(const b of[0,1])for(const d of[-1,1])pts.push(T([a*R,y+(b?H:-.2*H),d*R]));return{pts,bot:1,y,R,H,n,t0,t1,g:o.g||(()=>1),off:o.off||0,one:!!o.one,T}})}
  // rounded lump centred on x,y,z. o: rough surface noise, rock = faceted, sq = squareness (2 ball, 4 pillow), floor = flat underside
  blob(x,y,z,l,h,w,mat,col='#888888',o={}){return this.put(2,mat,col,(T,D)=>{const k=this.k,c=T([x,y,z]),R=[l*k/2,h*k/2,w*k/2],X=D([1,0,0]),Z=D([0,0,1]),pts=[];for(const a of[-1,1])for(const b of[-1,1])for(const d of[-1,1])pts.push(mad(mad([c[0],c[1]+b*R[1],c[2]],X,a*R[0]),Z,d*R[2]));
      const sd=(x*7.3+y*3.1+z*5.7+l*11)%50;let pl=null;if(o.rock){pl=[];const q=rng(sd*977+1|0);for(let i=0;i<13;i++){const v=vnrm([q()-.5,q()*.9-.3,q()-.5]);pl.push([...v,.62+q()*.36])}}return{pts,c,R,X,Z,sd,rough:o.rough||0,pl,sq:o.sq||2,floor:o.floor}})}
}
/* ---------- adaptive tessellation ---------- */
const segs=(r,e)=>Math.min(48,Math.max(5,Math.ceil(Math.PI/Math.acos(Math.max(-1,1-Math.min(e/Math.max(r,1e-4),1))))));
const arc=(b,e)=>b*(1-Math.cos(Math.PI/8))<=e?1:b*(1-Math.cos(Math.PI/16))<=e?2:4; // steps for a quarter-turn edge
const grid=(r,e)=>{for(const n of[2,3,4,6,8])if(r*(1-Math.cos(Math.PI/4/n))<=e)return n;return 10};
const bevel=(q,e)=>{if(q.b0===undefined){const p=q.pts,L=(a,b)=>vlen(vsub(p[a],p[b]));let m=1e9;for(const[a,b]of[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]])m=Math.min(m,L(a,b));q.b0=Math.min(m*q.bv,q.bc*q.k)}return q.b0*.41>e?q.b0:0};
function tessCount(q,e){if(q.size<e*1.6)return 0;if(q.t===0){const b=bevel(q,e),f=q.bot?12:10;if(!b)return f;const m=arc(b,e);return f+(q.bot?12:8)*2*m+(q.bot?8:4)*m*m}
  if(q.t===4){const[m,r]=domeN(q,e);let k=0;for(let i=0;i<q.n;i++)if(q.g(i))k++;return k*m*r*2*(q.one||e>.1?1:2)}
  if(q.t===3){const n=loftN(q,e);return (q.S.length-1)*n[1]*n[0]*2+n[0]*2}
  if(q.t===1){const n=segs(Math.max(q.r,q.r2),e),b=cb(q,e);return n*4-4+(b?n*4:0)}const n=grid(Math.max(...q.R),e);return 12*n*n}
const cb=(q,e)=>{const b=Math.min(.06*q.k,Math.min(q.r,q.r2)*.18,q.l*.2);return b*.41>e?b:0};
const domeN=(q,e)=>[e<.012?4:e<.04?2:1,Math.max(1,Math.ceil((q.t1-q.t0)*(e<.012?11:e<.04?8:e<.1?5:3)))];
const domeP=(q,i,u,t,off)=>{const p=.1+t*1.62,a=(i+u)/q.n*Math.PI*2,b=Math.sin(u*Math.PI),k=t*t,r=(q.R+off)*Math.sin(p)*(1+(.03+.075*k)*b-.035*k),y=q.y+(q.H+off)*Math.cos(p)*(1+.05*b*(1-t))+(t>.8?(t-.8)*.75*q.H*b*.6:0);return q.T([Math.cos(a)*r,y,Math.sin(a)*r])};
const loftN=(q,e)=>[Math.max(6,segs(q.R,e)&~1),e<.012?4:e<.03?3:e<.09?2:1];
function tess(q,e,O){ // appends vertices [p, n, x, W, y, H] to O.v ; x..H place the point on its face so the shader can paint worn edges
  if(q.size<e*1.6)return;const V3=(p,n,x,w,y,h)=>O(q,p,n,x,w,y,h),tri=(a,b,c)=>{V3(...a);V3(...b);V3(...c)},NOE=[10,20,10,20],EDG=[.027,1,.027,1];
  if(q.t===0){const P=q.pts,at=(i,j,k)=>P[i+j*2+k*4],b=bevel(q,e),nb=!q.bot,m=b?arc(b,e):0;
    const FN=(a,b,c,d)=>{let n=vcr(vsub(c,a),vsub(d,b));return vnrm(n)},mid=P.reduce((s,p)=>mad(s,p,.125),[0,0,0]);
    const face=(ax,s)=>{const u=(ax+1)%3,v=(ax+2)%3,id=(x,y)=>{const c=[0,0,0];c[ax]=s;c[u]=x;c[v]=y;return c},A=at(...id(0,0)),B=at(...id(1,0)),C=at(...id(1,1)),D=at(...id(0,1));let n=FN(A,B,C,D);if(vdot(n,vsub(A,mid))+vdot(n,vsub(C,mid))<0)n=[-n[0],-n[1],-n[2]];return{ids:[id(0,0),id(1,0),id(1,1),id(0,1)],n}};
    const F=[0,1,2].map(a=>[face(a,0),face(a,1)]);
    const vt=(c,o)=>{let p=at(...c);const n=[0,0,0];for(let a=0;a<3;a++){if(o[a])for(let i=0;i<3;i++)n[i]+=F[a][c[a]].n[i]*o[a];const g=a===1&&nb&&c[1]===0?0:b;if(g){const d=[...c];d[a]=1-d[a];p=mad(p,vnrm(vsub(at(...d),at(...c))),g*(1-o[a]))}}return[p,vnrm(n)]};
    for(let a=0;a<3;a++)for(let s=0;s<2;s++){if(a===1&&s===0&&nb)continue;const o=[0,0,0];o[a]=1;const f=F[a][s],v=f.ids.map(c=>vt(c,o)),w=Math.max(vlen(vsub(v[1][0],v[0][0])),vlen(vsub(v[2][0],v[3][0]))),h=Math.max(vlen(vsub(v[3][0],v[0][0])),vlen(vsub(v[2][0],v[1][0]))),W=w+2*b,H=h+2*b,E=[[b,W,b,H],[b+w,W,b,H],[b+w,W,b+h,H],[b,W,b+h,H]],X=i=>[v[i][0],f.n,...E[i]];tri(X(0),X(1),X(2));tri(X(0),X(2),X(3))}
    if(b){for(let a=0;a<3;a++)for(let i=0;i<2;i++)for(let j=0;j<2;j++){const u=(a+1)%3,v=(a+2)%3,c0=[0,0,0];c0[u]=i;c0[v]=j;const c1=[...c0];c1[a]=1;if(nb&&a!==1&&c0[1]===0)continue;
        for(let s=0;s<m;s++){const o=t=>{const r=[0,0,0];r[u]=Math.cos(t*Math.PI/2/m);r[v]=Math.sin(t*Math.PI/2/m);return r},A=vt(c0,o(s)),B=vt(c1,o(s)),C=vt(c1,o(s+1)),D=vt(c0,o(s+1));tri([...A,...EDG],[...B,...EDG],[...C,...EDG]);tri([...A,...EDG],[...C,...EDG],[...D,...EDG])}}
      const sub=(c,x,y,z,d)=>{if(d<=1){tri(...[x,y,z].map(o=>[...vt(c,o),...EDG]));return}const h=(p,r)=>vnrm([p[0]+r[0],p[1]+r[1],p[2]+r[2]]),a=h(x,y),b2=h(y,z),g=h(z,x);sub(c,x,a,g,d/2);sub(c,a,y,b2,d/2);sub(c,g,b2,z,d/2);sub(c,a,b2,g,d/2)};
      for(let n=0;n<8;n++){const c=[n&1,n>>1&1,n>>2&1];if(nb&&!c[1])continue;sub(c,[1,0,0],[0,1,0],[0,0,1],m)}}
    return}
  if(q.t===1){const n=segs(Math.max(q.r,q.r2),e),b=cb(q,e),fat=1+(1-Math.cos(Math.PI/n))*.5,h=q.l/2,sl=(q.r-q.r2)/q.l,rad=a=>{const c=Math.cos(a),s=Math.sin(a);return[q.U[0]*c+q.W[0]*s,q.U[1]*c+q.W[1]*s,q.U[2]*c+q.W[2]*s]};
    const R=[];for(let i=0;i<=n;i++)R.push(rad(i/n*Math.PI*2));const pt=(i,s,r)=>mad(mad(q.c,q.A,s),R[i],r*fat),nA=[-q.A[0],-q.A[1],-q.A[2]];
    for(let i=0;i<n;i++){const j=i+1,N=t=>vnrm(mad(R[t],q.A,sl)),a=[pt(i,-h+b,q.r),N(i),10,20,b,q.l],c=[pt(j,-h+b,q.r),N(j),10,20,b,q.l],d=[pt(j,h-b,q.r2),N(j),10,20,q.l-b,q.l],f=[pt(i,h-b,q.r2),N(i),10,20,q.l-b,q.l];tri(a,c,d);tri(a,d,f);
      if(b)for(const[s,r,ax]of[[-h,q.r,nA],[h,q.r2,q.A]]){const o=t=>vnrm(mad(R[t],ax,1)),S=s>0?-1:1;tri([pt(i,s+S*b,r),o(i),...EDG],[pt(j,s+S*b,r),o(j),...EDG],[pt(j,s,r-b),o(j),...EDG]);tri([pt(i,s+S*b,r),o(i),...EDG],[pt(j,s,r-b),o(j),...EDG],[pt(i,s,r-b),o(i),...EDG])}
      if(i>0&&i<n-1){tri([pt(0,-h,q.r-b),nA,...NOE],[pt(i,-h,q.r-b),nA,...NOE],[pt(j,-h,q.r-b),nA,...NOE]);tri([pt(0,h,q.r2-b),q.A,...NOE],[pt(i,h,q.r2-b),q.A,...NOE],[pt(j,h,q.r2-b),q.A,...NOE])}}
    return}
  if(q.t===4){const[m,r]=domeN(q,e),t=j=>q.t0+(q.t1-q.t0)*j/r;for(const sd of q.one||e>.1?[1]:[1,-1]){const off=q.off+(sd<0?-.02:0),P=(i,u,v)=>{const p=domeP(q,i,u,v,off),h=.02;let N=vnrm(vcr(vsub(domeP(q,i,u,Math.min(1,v+h),off),domeP(q,i,u,Math.max(0,v-h),off)),vsub(domeP(q,i,u+.04,v,off),domeP(q,i,u-.04,v,off))));if(N[0]*p[0]+N[2]*p[2]+N[1]*(p[1]-q.y*q.k+.3)<0)N=[-N[0],-N[1],-N[2]];return[p,[N[0]*sd,N[1]*sd,N[2]*sd],...NOE]};
      for(let i=0;i<q.n;i++)if(q.g(i))for(let j=0;j<r;j++)for(let k=0;k<m;k++){const a=P(i,k/m,t(j)),b=P(i,(k+1)/m,t(j)),c=P(i,(k+1)/m,t(j+1)),d=P(i,k/m,t(j+1));tri(a,b,c);tri(a,c,d)}}return}
  if(q.t===3){const[n,m]=loftN(q,e),S=q.S,L=S.length,at=u=>{const i=Math.min(L-2,u|0),t=u-i,a=S[Math.max(0,i-1)],b=S[i],c=S[i+1],d=S[Math.min(L-1,i+2)];if(m===1)return b.map((v,j)=>v+(c[j]-v)*t);return b.map((v,j)=>{if(j===0)return v+(c[0]-v)*t;const s0=(c[j]-a[j])/Math.max(.001,c[0]-a[0])*(c[0]-b[0]),s1=(d[j]-v)/Math.max(.001,d[0]-b[0])*(c[0]-b[0]),t2=t*t,t3=t2*t;return Math.max(j>1?.004:-99,(2*t3-3*t2+1)*v+(t3-2*t2+t)*s0+(3*t2-2*t3)*c[j]+(t3-t2)*s1)})};
    const N=(L-1)*m,pt=(i,j)=>{const s=at(clamp(i/m,0,L-1)),a=j/n*Math.PI*2,c=Math.cos(a),d=Math.sin(a),r=Math.pow(Math.abs(c)**q.sq+Math.abs(d)**q.sq,-1/q.sq);return q.T([s[0],s[1]+c*r*s[2],q.z+d*r*s[3]])};
    const G=[];for(let i=0;i<=N;i++)for(let j=0;j<=n;j++){const p=pt(i,j),t=vsub(pt(i+.3,j),pt(i-.3,j)),s=vsub(pt(i,j+.4),pt(i,j-.4));let w=vnrm(vcr(s,t));const c=q.T([at(i/m)[0],at(i/m)[1],q.z]);if(vdot(w,vsub(p,c))<0)w=[-w[0],-w[1],-w[2]];G.push([p,w,...NOE])}
    for(let i=0;i<N;i++)for(let j=0;j<n;j++){const o=i*(n+1)+j;tri(G[o],G[o+1],G[o+n+2]);tri(G[o],G[o+n+2],G[o+n+1])}
    for(const[i,f]of[[0,-1],[N,1]]){const s=at(i/m),c=q.T([s[0],s[1],q.z]),nn=vnrm(vsub(q.T([f,0,0]),q.T([0,0,0])));for(let j=0;j<n;j++){const o=i*(n+1)+j;tri([c,nn,...NOE],[G[o][0],nn,...NOE],[G[o+1][0],nn,...NOE])}}return}
  const n=grid(Math.max(...q.R),e),f=d=>{let r=1;if(q.pl){r=9;for(const p of q.pl){const t=p[0]*d[0]+p[1]*d[1]+p[2]*d[2];if(t>.05)r=Math.min(r,p[3]/t)}r=Math.min(r,1.05)}else{if(q.sq>2)r=Math.pow(Math.abs(d[0])**q.sq+Math.abs(d[1])**q.sq+Math.abs(d[2])**q.sq,-1/q.sq);if(q.rough)r*=1+q.rough*(Math.sin(d[0]*4.1+q.sd)*Math.sin(d[1]*3.7+q.sd*2)+.6*Math.sin(d[2]*6.3+q.sd*3)*Math.cos(d[0]*5.9))}
      let y=d[1]*r*q.R[1];if(q.floor!==undefined)y=Math.max(y,-q.R[1]*q.floor);return mad(mad([q.c[0],q.c[1]+y,q.c[2]],q.X,d[0]*r*q.R[0]),q.Z,d[2]*r*q.R[2])};
  const vx=d=>{const p=f(d),t=vnrm(Math.abs(d[1])>.8?vcr(d,[1,0,0]):vcr(d,[0,1,0])),s=vcr(d,t),a=vsub(f(vnrm(mad(d,t,.07))),f(vnrm(mad(d,t,-.07)))),b=vsub(f(vnrm(mad(d,s,.07))),f(vnrm(mad(d,s,-.07))));let N=vnrm(vcr(a,b));if(vdot(N,vsub(p,q.c))<0)N=[-N[0],-N[1],-N[2]];return[p,N,...NOE]};
  for(let a=0;a<3;a++)for(const s of[-1,1]){const G=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const d=[0,0,0];d[a]=s;d[(a+1)%3]=Math.tan((i/n-.5)*Math.PI/2);d[(a+2)%3]=Math.tan((j/n-.5)*Math.PI/2);G.push(vx(vnrm(d)))}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=j*(n+1)+i;tri(G[o],G[o+1],G[o+n+2]);tri(G[o],G[o+n+2],G[o+n+1])}}
}
/* ---------- pages on the GPU ---------- */
const PS=2048, PZ=32768; // corners sit on a grid of 1/2048, up to 16 units from the model's centre
const VG={W:2048,H:768,free:[],ents:[],frame:0,tau:1.2,budget:460000,tris:0,shown:0,clusters:0,full:0,loaded:0,debug:false,work:0,lim:4,last:0,low:0,lowT:0, // low: finest level allowed while the page memory is full
  
  init(){const T=(d,w,h)=>{const t=new THREE.DataTexture(d,w,h,THREE.RGBAIntegerFormat,THREE.UnsignedIntType);t.internalFormat='RGBA32UI';return t}; // a triangle takes 48 bytes: three texels of whole numbers
    this.tex=T(new Uint32Array(this.W*this.H*4),this.W,this.H);this.tex.magFilter=this.tex.minFilter=THREE.NearestFilter;this.tex.needsUpdate=true;
    ANI.tex=new THREE.DataTexture(ANI.data,256,32,THREE.RGBAFormat,THREE.FloatType);ANI.tex.magFilter=ANI.tex.minFilter=THREE.NearestFilter;ANI.tex.needsUpdate=true;
    this.buf=new Uint32Array(256*4);this.src=T(this.buf,256,1);this.at=new THREE.Vector2();this.pages=this.H*8;for(let i=this.pages-1;i>=0;i--)this.free.push(i)},
  upload(pg){this.at.set((pg&7)*256,pg>>3);V.r.state.activeTexture(V.r.getContext().TEXTURE0); // three.js skips this when the page texture is already bound, and the copy would land in another texture
    V.r.copyTextureToTexture(this.at,this.src,this.tex)},
  load(E){const out=[];let n=0,B=this.buf;B.fill(0);const pages=[],cnt=[];const flush=()=>{if(!n)return true;const pg=this.take();if(pg<0)return false;this.upload(pg);pages.push(pg);cnt.push(n);n=0;return true};let bad=false;
    const put=(q,p,N,x,w,y,h)=>{if(bad)return;const i=n*4,c=n%3,s=Math.abs(N[0])+Math.abs(N[1])+Math.abs(N[2])||1;let a=N[0]/s,b=N[2]/s;if(N[1]<0){const t=a;a=(1-Math.abs(b))*(a<0?-1:1);b=(1-Math.abs(t))*(b<0?-1:1)}
      const f=v=>clamp(Math.round(v*PS)+PZ,0,65535),k=v=>clamp(Math.round(v*200),0,4095);
      B[i]=f(p[0])|f(p[1])<<16;B[i+1]=f(p[2])|k(x)<<16;const Y=k(y);B[i+1]|=(Y&15)<<28;B[i+2]=Math.round((a*.5+.5)*4095)|Math.round((b*.5+.5)*4095)<<12|(Y>>4)<<24;
      if(c===0){const C=q.col;B[i+3]=Math.round(C[0]*255)|Math.round(C[1]*255)<<8|Math.round(C[2]*255)<<16|q.mat<<24}else B[i+3]=c===1?k(w)|k(h)<<12:q.id;
      if(++n===CV&&!flush())bad=true};
    for(const q of E.parts)tess(q,E.err,put);if(!bad&&!flush())bad=true;if(bad){this.free.push(...pages);return false}
    E.pages=pages;E.cnt=cnt;E.tris=cnt.reduce((a,b)=>a+b,0)/3;E.used=this.frame;this.loaded+=pages.length;if(!E.keep)this.ents.push(E);return true},
  take(){if(!this.free.length){this.ents.sort((a,b)=>b.used-a.used);let got=0;while(got<64&&this.ents.length&&this.ents[this.ents.length-1].used<this.frame-20){const E=this.ents.pop();got+=E.pages.length;this.loaded-=E.pages.length;this.free.push(...E.pages);E.pages=null}if(!got)return -1}return this.free.pop()},
  want(E){E.used=this.frame;if(E.pages)return true;if(this.work>this.lim||E.fail>this.frame)return false;const t=performance.now(),ok=this.load(E);this.work+=performance.now()-t+.05;if(!ok){E.fail=this.frame+60;if(this.frame>this.lowT){this.low=Math.min(2,this.low+1);this.lowT=this.frame+30}}return ok}};
class VModel{ // shapes -> groups -> levels
  constructor(fn,flags=0,cls=0){this.cls=cls;const b=new Build(flags&4?1:0);fn(b);const P=b.parts.filter(q=>!q.far),FAR=b.parts.filter(q=>q.far);this.flags=flags;let r=0,h=0;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];this.P=P;
    for(const q of P){for(const p of q.pts){r=Math.max(r,hyp(p[0],p[2]));h=Math.max(h,p[1])}if(!q.lvl)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],q.lo[i]);hi[i]=Math.max(hi[i],q.hi[i])}}this.r=r;this.h=h;this.lo=lo;this.hi=hi;
    this.g=[];const split=(L,mx=9)=>{if(L.length<=mx)return this.g.push(this.group(L));const c=q=>[0,1,2].map(i=>(q.lo[i]+q.hi[i])/2),C=L.map(c);let ax=0,bw=-1;for(let i=0;i<3;i++){const v=C.map(p=>p[i]),w=Math.max(...v)-Math.min(...v);if(w>bw){bw=w;ax=i}}const S=[...L].sort((a,b)=>c(a)[ax]-c(b)[ax]),m=S.length>>1;split(S.slice(0,m),mx);split(S.slice(m),mx)};
    const small=q=>q.size<=ERR[2]*1.6;for(const L of[P.filter(q=>!q.lvl&&!q.part),P.filter(q=>!q.lvl&&q.part),P.filter(q=>q.lvl)]){const A=L.filter(q=>!small(q)),B=L.filter(small);if(A.length)split(A);if(B.length)split(B,26)}
    this.G=[0,1,2].map(l=>this.g.filter(g=>g.mx>=ERR[l]*1.6)); // what is left to draw at each level: from afar the small groups cost nothing at all
    this.G1=this.G[1].filter(g=>g.mx>.0601); // and the smallest go half a level earlier
    // the coarse versions stay loaded for good; upgrade parts are kept apart so plain units never pay for them
    const mk=(L,F)=>{const o=[];for(let l=ROOT;l<ERR.length;l++){const E=F&&l>ROOT?{parts:F,err:this.cls?.05:.3,pages:null,keep:1}:{parts:L,err:ERR[l],pages:null,keep:1};if(F&&l>ROOT+1){o.push(o[1]);continue}VG.load(E);if(!E.pages||!E.pages.length)Object.assign(E,o[l-ROOT-1]||E);if(!E.pages){E.pages=[];E.cnt=[];E.tris=0}const q=o[o.length-1];if(q&&!F&&this.cls&&E.tris<Math.min(this.cls>1?110:84,q.tris)&&E!==q){VG.free.push(...E.pages);VG.loaded-=E.pages.length;o.push(q);continue}o.push(E)}return o};
    const U=P.filter(q=>q.lvl);this.far=FAR.length>0;this.root=mk(P.filter(q=>!q.lvl),this.far?FAR:null);this.extra=U.length?mk(U):null}
  get full(){return this.fu??=this.P.reduce((a,q)=>a+tessCount(q,.002),0)} // counted only for the statistics
  get base(){return this.ba??=this.P.reduce((a,q)=>a+(q.lvl?0:tessCount(q,.002)),0)}
  group(L){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];let mv=false;for(const q of L){mv=mv||!!q.part;for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],q.lo[i]);hi[i]=Math.max(hi[i],q.hi[i])}}const c=[0,1,2].map(i=>(lo[i]+hi[i])/2);return{up:!!L[0].lvl,mx:Math.max(...L.map(q=>q.size)),c,r:hyp(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2+(mv?2.5:0),lv:[0,1,2].map(l=>({parts:L,err:ERR[l],pages:null,used:0,fail:0}))}}}
/* ---------- the one draw call ---------- */
const HGT=`uniform highp sampler2D uHgt;uniform float uW;float hgt(vec2 p){vec2 q=clamp(p*.5-.5,vec2(0.),vec2(uW*.5-1.001));ivec2 i=ivec2(q);vec2 f=q-vec2(i);return mix(mix(texelFetch(uHgt,i,0).r,texelFetch(uHgt,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHgt,i+ivec2(0,1),0).r,texelFetch(uHgt,i+ivec2(1,1),0).r,f.x),f.y);}
`;
const VS_VIRT=GL0=>GL0+HGT+`in vec3 position;in vec4 iP,iQ,iR;uniform highp usampler2D uGeo;uniform highp sampler2D uAni;uniform mat4 projectionMatrix,viewMatrix;uniform float uT,uShadow;
out vec3 vN,vO,vW,vC,vB;out vec4 vE;flat out vec4 vM;flat out vec2 vK;out float vG;
vec3 turn(vec3 p,vec3 k,float a){float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
// a soldier's joints, in units of the unscaled figure. s: 0 standing, 1 kneeling, 2 prone. am: how hard he runs. x thigh, y knee bend
vec2 legA(float sd,float am,float ph,float s,float limp){float f=ph+(sd<0.?3.1416:0.),cr=min(s,1.),pr=max(s-1.,0.);
 vec2 u=vec2(am*(.12+.62*sin(f))+cr*.55,am*(.18+1.25*max(0.,cos(f+.3)))+cr*1.);u=mix(u,sd>0.?vec2(1.5,1.5):vec2(-.08,1.27),cr*(1.-min(am*1.8,1.)));
 return mix(u,vec2(-1.47,.02),pr)+limp*(sd>0.?vec2(.5,1.1):vec2(.1,.35));}
float reach(vec2 q){float a=.41*cos(q.x),c=cos(q.x-q.y);return max(a+.09,a+.42*c+.1*max(c,0.));}
void main(){int vi=int(position.x+.5);vN=vO=vW=vC=vB=vec3(0.);vE=vM=vec4(0.);vG=0.;
 vK=vec2(iQ.w<0.?-iQ.w:1e3,floor((iR.w+.5)/64.));{int f=int(iR.z);if((f&78)==4&&iP.y>-.2)vK.y+=64.;} /* 64: rooted in the ground */ // vK: height built so far, and the state of the building (damage 0 to 15, lights *16)
 if(vi>=int(iR.y+.5)){gl_Position=vec4(2.,2.,2.,1.);return;} // unused slots in a part-filled cluster
 int pg=int(iR.x+.5);int tc=vi%3;ivec2 at=ivec2((pg&7)*256+vi-tc,pg>>3);uvec4 V4=texelFetch(uGeo,at+ivec2(tc,0),0);uint qc=texelFetch(uGeo,at,0).w,qw=texelFetch(uGeo,at+ivec2(1,0),0).w;int id=int(texelFetch(uGeo,at+ivec2(2,0),0).w);
 vec4 A=vec4((vec3(float(V4.x&65535u),float(V4.x>>16),float(V4.y&65535u))-32768.)/2048.,0.);uint qn=V4.z&16777215u;
 vec2 o=vec2(float(qn&4095u),float(qn>>12))/4095.*2.-1.;vec3 n=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x<0.?-1.:1.,n.z<0.?-1.:1.);n=normalize(n);
 vec3 p=A.xyz;float mat=float(qc>>24);bool turret=false,road=mat==4.;float lie=0.;int fl=int(iR.z);if((fl&2)!=0)vK.y=0.; // flags are whole numbers up to 2^23, where adding .5 would round. Aircraft use the state bits for gear and bomb bays
 float rec=max(iQ.w-1.,0.),side=rec>1.5?1.:0.;rec-=2.*side; // how far the gun has run back, and which barrel fired
 vC=vec3(float(qc&255u),float((qc>>8)&255u),float((qc>>16)&255u))/255.;vE=vec4(float((V4.y>>16)&4095u),float(V4.y>>28|(V4.z>>24)<<4),float(qw&4095u),float((qw>>12)&4095u))/200.;
 if(id>0){ivec2 q=ivec2((id&63)*4,id>>6);vec4 a0=texelFetch(uAni,q,0),a1=texelFetch(uAni,q+ivec2(1,0),0),a2=texelFetch(uAni,q+ivec2(2,0),0);int t=int(a0.x+.5),nd=int(a2.w+.5);
  if(nd>0&&((int(iR.w+.5)>>((nd>>2)*2))&3)<(nd&3)){gl_Position=vec4(2.,2.,2.,1.);return;} // this upgrade is not built yet
  float ck=iQ.x>11.5&&iQ.x<12.5?a2.y:(a2.z>.5?iQ.z:uT)*a1.w+a2.y; // nothing turns on a burnt wreck

  float wk=(fl&28)==8?mod(floor(max(iQ.z,0.)/2048.),16.)/15.:0.;if((t==0||t>=8&&t<14)&&a2.y>.5&&(a2.y<1.5)==(wk>.5)){gl_Position=vec4(2.,2.,2.,1.);return;} // tools that are put down or taken out
  if(t==14){if(a2.y<.5||abs(a2.y-1.-side)<.5)p+=a1.xyz*a2.x*rec;t=1;}
  turret=t==1||t==15;road=road||t==7;if(t==15){float an=a2.x*float((fl>>18)&31)/31.;if(a2.y<.5||abs(a2.y-1.-side)<.5)p.x-=a1.w*rec;p.xy=rot(p.xy-a0.yz,an)+a0.yz;n.xy=rot(n.xy,an);if((fl&16)==0&&abs(iQ.y)<50.){p.xz=rot(p.xz-a1.xy,iQ.y)+a1.xy;n.xz=rot(n.xz,iQ.y);}}
  else if(t==17){float a=(fl&16)==16?0.:clamp(iQ.y,0.,1.)*a2.x;p=turn(p-a0.yzw,a1.xyz,a)+a0.yzw;n=turn(n,a1.xyz,a);}
  else if(t==16){float f=float((fl>>18)&31)/31.;if(f<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}p.y=a0.z+(p.y-a0.z)*f;p.xz*=vec2(1.,.55+.45*f);}
  else if(t==1){if((fl&16)==0&&abs(iQ.y)<50.){p.xz=rot(p.xz-a0.yw,iQ.y)+a0.yw;n.xz=rot(n.xz,iQ.y);}}
  else if(t==4)p+=a1.xyz*sin(ck);else if(t==5)p+=a1.xyz*(fract(ck)-.5);else if(t==6)p+=a1.xyz*clamp(iQ.y,0.,1.);
  else if(t>=8){bool dead=(fl&16)==16;float k=a1.w,sd=a2.x,s=dead?0.:clamp(mod(iQ.y,4.),0.,2.),am=dead?0.:mod(floor(max(iQ.z,0.)/8.),16.)/15.,ph=dead?0.:mod(iQ.z,8.),limp=dead?min(abs(iQ.y)/1.5,1.)*(iQ.y>0.?1.:.3):0.;
   float cr=min(s,1.),pr=max(s-1.,0.);lie=pr;vec2 L=legA(1.,am,ph,s,0.),R=legA(-1.,am,ph,s,0.);
   // at ease: weight on one leg, a look around, the weapon low. Every soldier has his own rhythm
   float sn=floor(max(iQ.y,0.)/4.),T=uT*(.8+.06*sn)+sn*17.3,ez=dead?0.:mod(floor(max(iQ.z,0.)/128.),16.)/15.*(1.-wk),i0=ez*(1.-min(am*3.,1.))*(1.-pr),sw=clamp(1.7*sin(T*.23+sin(T*.11)),-1.,1.)*i0*(1.-cr);
   float dl=dead?min(abs(iQ.y)/1.5,1.):0.,bk=iQ.y>0.?1.:0.,rs=iQ.z>0.?1.:-1.;
   L+=vec2(.2,.42)*max(-sw,0.);R+=vec2(.2,.42)*max(sw,0.);vec2 H0=vec2(0.,.93),H=vec2(-.28*pr,max(max(reach(L),reach(R)),.17)+am*(1.-pr)*.05*abs(sin(ph+.6)));vec3 q=p/k;
   if(t<10){vec2 A=legA(sd,am,ph,s,limp)+vec2(.2,.42)*max(-sw*sd,0.),K0=vec2(.05,.52);float f=.5+.5*sin(ph+(sd<0.?3.1416:0.));
    if(t==9){q.xy=rot(q.xy-K0,A.x-A.y);n.xy=rot(n.xy,A.x-A.y);float b=sd*am*pr*2.1*f;q.z-=sd*.135;q.xz=rot(q.xz,b);n.xz=rot(n.xz,b);q.z+=sd*.135;q.xy+=rot(K0-H0,A.x);}else{q.xy=rot(q.xy-H0,A.x);n.xy=rot(n.xy,A.x);}
    float y=-sd*pr*(.14+am*1.15*f);q.z-=sd*.12;q.xz=rot(q.xz,y);n.xz=rot(n.xz,y);q.z+=sd*.12;q.xy+=H;}
   else{float lean=mix(am*(.16+.32*cr)+cr*(1.-min(am*1.8,1.))*.1,1.27,pr)+(1.-pr)*(wk*(.3+.03*sin(uT*3.1+sn))+i0*.022*sin(T*1.5)),a=0.;vec2 J=vec2(0.,1.42);
    if(t==11){J=a0.yz/k;a=-sd*am*.75*sin(ph)*(1.-pr)+2.7*pr+(1.-pr)*(wk*(.85+(sd>0.?.3*sin(uT*7.3+sn):.12*sin(uT*2.2+sn)))+i0*.07*sin(T*.9+sd))+dl*mix(sd*rs>0.?2.7:.5,sd*rs>0.?2.2:-.35,bk);}else if(t==12){J.y=1.52;a=lean*.88-wk*.45*(1.-pr)+dl*mix(.25,-.2,bk);float y=ez*(1.-min(am*3.,1.))*(1.-.5*pr)*.85*clamp(1.8*sin(T*.41+1.6*sin(T*.19)),-1.,1.)+dl*.7*rs;q.xz=rot(q.xz,y);n.xz=rot(n.xz,y);}else if(t==13){float up=1.-.8*i0*smoothstep(.8,.97,sin(T*.21));a=lean-.24*am*(1.-cr)+(1.-pr)*(sd*max(ez*up*(1.-.5*cr),wk*.7)+a1.y*(1.-ez)*(1.-min(am*3.,1.)))+dl*mix(1.3,-1.3,bk);if(sd<0.){float y=-.14*ez*up*(1.-pr);q.xz=rot(q.xz,y);n.xz=rot(n.xz,y);}q.x+=.1*am*pr*sin(ph)-.085*rec;a+=a1.x*rec;}if(t!=11)lean-=.07*rec*(1.-pr);
    q.xy=rot(q.xy-J,a)+J;n.xy=rot(n.xy,a);float w=(.13-.05*pr)*am*sin(ph);q.xz=rot(q.xz,w);n.xz=rot(n.xz,w);q.xy=rot(q.xy-H0,-lean)+H;n.xy=rot(n.xy,-lean);}
   q.z+=sw*.055*min(q.y/.93,1.2);
   p=q*k;}
  else if(t>0){float a=t==2?ck:t==3?a2.x*sin(ck):-iQ.z/a2.x;p=turn(p-a0.yzw,a1.xyz,a)+a0.yzw;n=turn(n,a1.xyz,a);}}
 if(mat==8.){float h=max(p.y-.45,0.);p.x+=(sin(uT*1.25+iP.x*.31+p.z*1.4)+.5*sin(uT*2.9+iP.z*.7+p.y*2.))*.026*h;p.z+=sin(uT*1.6+iP.z*.27+p.x*1.7)*.02*h;} // leaves move in the wind
 if((fl&16)==0&&abs(iQ.y)>50.&&(iQ.y>50.)==turret){gl_Position=vec4(2.,2.,2.,1.);return;} // a wreck without its turret, or the turret alone
 if((fl&1)==1){p.zy=rot(p.zy,iQ.z);n.zy=rot(n.zy,iQ.z);}if(fl>=8388608&&iQ.z>.5){float k=floor(iQ.z),q=k/512.-1.,r=(iQ.z-k)*4.-2.;p.zy=rot(p.zy,r);n.zy=rot(n.zy,r);p.xy=rot(p.xy,q);n.xy=rot(n.xy,q);} // ships roll and pitch
 if((fl&16)==16){p.xy=rot(p.xy,iQ.y);n.xy=rot(n.xy,iQ.y);}
 if(fl>=256&&fl<8388608&&!road){vec2 g=vec2(float((fl>>8)&31)-16.,float((fl>>13)&31)-16.)*.005;float w=smoothstep(.25,.7,p.y);p.y+=clamp(dot(p.xz,g),-.3,.3)*w;p.xz-=g*p.y*w;} // springs: the hull leans, wheels and tracks stay down
 if((fl&128)!=0){vec2 g=vec2(cos(iQ.y),sin(iQ.y));p.y+=clamp(dot(p.xz,g),-2.6,2.6)*.05*rec;p.xz-=g*.07*rec;} // the hull rocks back

 if((fl&12)==12){ // a parachute. iQ.z: 0 to 1 filling with air, 1 to 2 falling in after landing. iQ.y: its own rhythm
  float w=smoothstep(1.7,3.4,p.y),op=min(iQ.z,1.),fa=max(iQ.z-1.,0.),an=atan(p.z,p.x),s=iQ.y;
  p.xz*=mix(1.,mix(.13,1.,op)+.1*sin(op*3.1416)*op,w)*(1.+w*op*(1.-fa)*(.022*sin(uT*2.7+s)+.02*sin(an*3.+uT*3.9+s)*smoothstep(3.,2.2,abs(p.y-1.2))));p.y+=(1.-op)*w*.55;
  if(fa>0.){float h=1.-pow(1.-fa,2.2);if(uShadow>.5&&fa>.55){gl_Position=vec4(2.,2.,2.,1.);return;}p.y=mix(p.y,.1+.045*A.y+.2*w*(.5+.5*sin(an*5.+p.x*3.+s))*(1.-.5*fa),h);p.x+=h*(1.1+1.6*w);p.xz*=1.+.12*h*w;n=normalize(mix(n,vec3(.25*sin(an*5.+s),1.,.25*cos(p.x*4.+s)),h*.8));}
  else{vec2 g=vec2(.085*sin(uT*1.15+s),.07*sin(uT*.9+s*1.7))*(1.+1.4*(1.-op));p.y-=1.4;p.xy=rot(p.xy,g.x);n.xy=rot(n.xy,g.x);p.zy=rot(p.zy,g.y);n.zy=rot(n.zy,g.y);p.y+=1.4;}}
 vO=A.xyz;if(iQ.w>=0.)p.y-=(1.-min(iQ.w,1.))*7.;p.xz=rot(p.xz,iP.w);n.xz=rot(n.xz,iP.w);float hb=hgt(iP.xz);vG=p.y;if(uShadow>.5)p.y=min(p.y,vK.x);
 if((fl&64)==64||(fl&14)==0||lie>0.)p.y+=((fl&8)==8?lie:1.)*clamp(dot(p.xz,vec2(hgt(iP.xz+vec2(1.,0.))-hgt(iP.xz-vec2(1.,0.)),hgt(iP.xz+vec2(0.,1.))-hgt(iP.xz-vec2(0.,1.)))*.5),-1.5,1.5); // vehicles lean with the slope
 p+=vec3(iP.x,iP.y+hb,iP.z);if((fl&32)==32&&A.y<.03&&(iQ.w>.99||iQ.w<0.))p.y=hgt(p.xz)-.06; // foundations reach down to the ground
 float g=(fl&2)==2?hb:iP.y+hb;bool sh=uShadow>.5;
 if(sh){float h=max(p.y-g,0.);p.xz-=vec2(${SUN[0]},${SUN[2]})/${SUN[1]}*h;p.y=max(hgt(p.xz)+((fl&38)==0?iP.y:0.),-.42)+.05;}
 int c=vi%3;vB=vec3(c==0,c==1,c==2);vN=n;vW=p;vM=vec4(mat,iQ.x+16.*float((fl>>2)&3),iR.x,fl>=8388608?uT:iQ.z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(sh)gl_Position.z-=1.4/gl_Position.w;}`;
class Layer{ // instance list: one entry per visible cluster
  constructor(scene,mat,order=0,cap=1024){this.n=0;this.tris=0;this.mesh=new THREE.Mesh(undefined,mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=order;this.grow(cap);scene.add(this.mesh)}
  grow(c){const g=new THREE.InstancedBufferGeometry(),ix=new Float32Array(CV*3);for(let i=0;i<CV;i++)ix[i*3]=i;g.setAttribute('position',new THREE.BufferAttribute(ix,3));
    ['P','Q','R'].forEach(k=>{const a=new Float32Array(c*4);if(this[k])a.set(this[k]);this[k]=a;const b=this['i'+k]=new THREE.InstancedBufferAttribute(a,4);b.setUsage(THREE.DynamicDrawUsage);g.setAttribute('i'+k,b)});this.cap=c;if(this.g)this.g.dispose();this.g=g;this.mesh.geometry=g}
  add(E,x,y,z,a,pal,tur,ph,rise,fl,lv){for(let c=0;c<E.pages.length;c++){if(this.n>=this.cap)this.grow(this.cap*2);const i=this.n++*4,P=this.P,Q=this.Q,R=this.R;P[i]=x;P[i+1]=y;P[i+2]=z;P[i+3]=a;Q[i]=pal;Q[i+1]=tur;Q[i+2]=ph;Q[i+3]=rise;R[i]=E.pages[c];R[i+1]=E.cnt[c];R[i+2]=fl;R[i+3]=lv}this.tris+=E.tris}
  flush(){this.g.instanceCount=this.n;this.mesh.visible=this.n>0;if(this.n)this.iP.needsUpdate=this.iQ.needsUpdate=this.iR.needsUpdate=true}
}
// choose level and clusters for one object
VG.draw=function(m,x,y,z,a,pal,tur=0,ph=0,rise=1,up=0,fl=m.flags){const xt=up&63,M=V.vp,hh=hAt(x,z),cyy=y+hh+m.h*.5,w=M[3]*x+M[7]*cyy+M[11]*z+M[15];if(w<1)return;const px=V.pxu/w,R=hyp(m.r,m.h*.5)*px+2,sx=((M[0]*x+M[4]*cyy+M[8]*z+M[12])/w*.5+.5)*V.w,sy=(.5-(M[1]*x+M[5]*cyy+M[9]*z+M[13])/w*.5)*V.h,sh=(m.h+(m.flags&2?y:0))*px/V.dpr,r=R/V.dpr;
  if(sx<-r-sh||sx>V.w+r+sh||sy<-r-sh||sy>V.h+r+sh)return;this.shown++;if(this.debug)this.full+=xt?m.full:m.base;const n0=V.body.tris+V.shade.tris;
  const e=(m.cls===1?Math.min(this.tau,1.2+(this.tau-1.2)*.34*this.crowd):m.cls===2?Math.min(this.tau,1.2+(this.tau-1.2)*.5):this.tau)/px;let l=0;while(l<5&&ERR[l+1]<=e)l++;if(m.cls===1)l=Math.min(l,this.crowd>1.5?ROOT+1:ROOT);else if(m.cls===2)l=Math.min(l,ROOT+1);if(l<this.low)l=this.low;const G=l<2&&e>.022?m.G1:m.G[l]||m.g;let ok=l<ROOT;const cs=Math.cos(a),sn=Math.sin(a),edge=sx<r||sx>V.w-r||sy<r||sy>V.h-r;
  if(ok)for(const g of G)if(g.up&&!xt)continue;else if((l<2&&!g.lv[0].pages&&!g.lv[1].pages&&!g.lv[2].pages&&this.want(g.lv[2]),!this.want(g.lv[l]))){let c=l+1;while(c<ROOT&&!g.lv[c].pages)c++;if(c>=ROOT){let f=l-1;while(f>=0&&!g.lv[f].pages)f--;if(f<0){ok=false;break}c=f}g.use=c}else g.use=l;
  if(ok)for(const g of G){if(g.up&&!xt)continue;const c=g.c,gx=x+c[0]*cs-c[2]*sn,gz=z+c[0]*sn+c[2]*cs,gy=y+hh+c[1];
      if(edge){const W=M[3]*gx+M[7]*gy+M[11]*gz+M[15],q=g.r*V.pxu/W/V.dpr,u=((M[0]*gx+M[4]*gy+M[8]*gz+M[12])/W*.5+.5)*V.w,v=(.5-(M[1]*gx+M[5]*gy+M[9]*gz+M[13])/W*.5)*V.h;if(u<-q||u>V.w+q||v<-q||v>V.h+q)continue}
      const E=g.lv[g.use];E.used=this.frame;V.body.add(E,x,y,z,a,pal,tur,ph,rise,fl,up)}
  else V.body.add(m.root[Math.max(0,l-ROOT)],x,y,z,a,pal,tur,ph,rise,fl,up);
  if(!ok&&xt&&m.extra)V.body.add(m.extra[Math.max(0,l-ROOT)],x,y,z,a,pal,tur,ph,rise,fl,up);
  const s=this.crowd>1.5&&m.cls===1&&!m.far?1:l<(m.far?1:2)?0:Math.min(2,Math.max(m.far?1:0,l-ROOT+1));V.shade.add(m.root[s],x,y,z,a,pal,tur,ph,rise,fl,up);if(xt&&m.extra&&l<ROOT)V.shade.add(m.extra[s],x,y,z,a,pal,tur,ph,rise,fl,up);this.by[m.cls]+=V.body.tris+V.shade.tris-n0};
VG.by=[0,0,0];
VG.crowd=1;VG.begin=function(){let n=0;for(const u of G.units)if(u.show)n++;this.by=[0,0,0];this.crowd=n>420?2.4:n>200?1.4:1;this.frame++;this.work=0;{const t=performance.now();this.lim=clamp((t-this.last)*.15,4,14);this.last=t}if(this.low&&this.frame>this.lowT+240&&this.free.length>500){this.low--;this.lowT=this.frame}this.shown=0;this.full=0;V.body.n=V.shade.n=0;V.body.tris=V.shade.tris=0};
VG.end=function(){V.body.flush();V.shade.flush();this.clusters=V.body.n;const t=this.tris=V.body.tris+V.shade.tris;this.tau=t>this.budget?Math.min(16,this.tau*clamp(Math.sqrt(t/this.budget),1.02,1.7)):t<this.budget*.8?Math.max(1.2,this.tau*.985):this.tau};
/* ---------- adaptive ground: big flat tiles inland, small ones where the shore curves ---------- */
function groundMesh(){const T=G.T,S=WORLD*2+1,wt=(x,y)=>x<0||y<0||x>=N||y>=N||T[y*N+x]===1?1:0,B=t=>[(1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6],m=new Float32Array(S*S),h=new Float32Array(S*S);
  const F=[];for(let i=0;i<S;i++){const u=i/4-.5,f=Math.floor(u);F.push([f,B(u-f)])}
  const U=new Int8Array((N+2)*(N+2)); // 0 or 1 where a whole neighbourhood is land or water, 2 where they mix
  for(let y=-1;y<=N;y++)for(let x=-1;x<=N;x++){let n=0;for(let b=0;b<4;b++)for(let a=0;a<4;a++)n+=wt(x-1+a,y-1+b);U[(y+1)*(N+2)+x+1]=n===0?0:n===16?1:2}
  for(let j=0;j<S;j++){const[y,by]=F[j];for(let i=0;i<S;i++){const[x,bx]=F[i],k=U[(y+1)*(N+2)+x+1];if(k<2){m[j*S+i]=k;continue}let s=0;for(let b=0;b<4;b++)for(let a=0;a<4;a++)if(wt(x-1+a,y-1+b))s+=bx[a]*by[b];m[j*S+i]=s}}
  // the coast is drawn from a softened outline, so the steps of the cell grid never show
  {const r=3,L=new Float32Array(S);for(let z=0;z<2;z++)for(const[A,B]of[[1,S],[S,1]])for(let j=0;j<S;j++){const o=j*B;let q=0;for(let i=0;i<S;i++)L[i]=m[o+i*A];for(let i=-r;i<=r;i++)q+=L[clamp(i,0,S-1)];for(let i=0;i<S;i++){m[o+i*A]=q/(2*r+1);q+=L[Math.min(S-1,i+r+1)]-L[Math.max(0,i-r)]}}}
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const o=j*S+i,t=clamp((m[o]-.47)/.5,0,1);h[o]=(G.H&&t<1?hAt(i/2,j/2):0)-1.9*t*t*(3-2*t)}
  const mark=new Uint8Array(S*S),leaf=[];const split=(x,y,s)=>{const a=h[y*S+x],b=h[y*S+x+s],c=h[(y+s)*S+x],d=h[(y+s)*S+x+s];let err=0;const st=Math.max(1,Math.min(4,s>>2));for(let j=0;j<=s&&err<=.13;j+=st)for(let i=0;i<=s;i+=st){const u=i/s,v=j/s,e=Math.abs(h[(y+j)*S+x+i]-((a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v));if(e>err)err=e}
    if(err>(a+b+c+d>.2?.13:.04)&&s>2){const q=s/2;split(x,y,q);split(x+q,y,q);split(x,y+q,q);split(x+q,y+q,q)}else{leaf.push([x,y,s]);mark[y*S+x]=mark[y*S+x+s]=mark[(y+s)*S+x]=mark[(y+s)*S+x+s]=1}};
  const BL=[];for(let y=0;y<S-1;y+=128)for(let x=0;x<S-1;x+=128){const n=leaf.length;split(x,y,128);BL.push([x/2,y/2,n,leaf.length])}
  let P,Q,C,tris=0;const V1=(i,j,c)=>{const g=(a,b)=>h[clamp(b,0,S-1)*S+clamp(a,0,S-1)],w=g(i,j)>.15?4:1,nx=(g(i-w,j)-g(i+w,j))/w,nz=(g(i,j-w)-g(i,j+w))/w,l=hyp(nx,1,nz);P.push(i/2,g(i,j),j/2);Q.push(nx/l,1/l,nz/l);C.push(c)};
  // one piece of ground per 64 x 64 units, so what is off screen is not drawn
  const parts=BL.map(([bx,bz,l0,l1])=>{P=[];Q=[];C=[];for(let li=l0;li<l1;li++){const[x,y,s]=leaf[li],R=[];for(let i=0;i<s;i++)if(mark[y*S+x+i])R.push([x+i,y]);for(let i=0;i<s;i++)if(mark[(y+i)*S+x+s])R.push([x+s,y+i]);for(let i=s;i>0;i--)if(mark[(y+s)*S+x+i])R.push([x+i,y+s]);for(let i=s;i>0;i--)if(mark[(y+i)*S+x])R.push([x,y+i]);
    const f=(a,b,c)=>{V1(...a,0);V1(...b,1);V1(...c,2)};if(R.length===4){f(R[0],R[1],R[2]);f(R[0],R[2],R[3]);for(let i=4;i<R.length;i++)f(R[0],R[i-1],R[i])}else{const c=[x+s/2,y+s/2];R.forEach((p,i)=>f(c,p,R[(i+1)%R.length]))}} // fan to every neighbour corner: no cracks
    let lo=9,hi=-9;for(let i=1;i<P.length;i+=3){lo=Math.min(lo,P[i]);hi=Math.max(hi,P[i])}tris+=C.length/3;return{P,Q,C,b:[bx,lo,bz,bx+64,hi,bz+64]}});
  return{parts,m,S,tris}}
