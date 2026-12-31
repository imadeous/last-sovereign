// Game rules: map, pathfinding, economy, production, combat, towns, AI. No drawing in this file.
const CS=2, DT=1/15;let N=320, WORLD=N*CS, MID=N/2; // map size is chosen before each battle
let G=null;
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const cellOf=(x,z)=>(Math.max(0,Math.min(N-1,z/CS|0)))*N+Math.max(0,Math.min(N-1,x/CS|0));
const cx=c=>(c%N+.5)*CS, cz=c=>((c/N|0)+.5)*CS;
const hyp=(a,b,c=0)=>Math.sqrt(a*a+b*b+c*c), clamp=(v,a,b)=>v<a?a:v>b?b:v;
const angd=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
const emit=(t,o)=>{if(G.events.length<900)G.events.push({t,...o})};
const say=(p,msg,x,z,snd)=>{if(p.human)emit('say',{msg,x,z,snd,to:p.i})};
// what each human player has uncovered. Rules must ask for the player's own map, never for the one on screen (G.vis)
const visOf=p=>p.vis||G.vis0,knowsB=(p,b)=>!!((b.sn||0)>>p.i&1);

/* ---------- map ---------- */
const addNode=(k,x,y,a,q,R)=>G.nodes.push({isN:1,id:G.id++,k,x:(x+.5)*CS,z:(y+.5)*CS,amt:a,max:a,q,actT:-99,clk:R()*20,act:0});
const addFarm=(k,x,y,v,q)=>G.towns.push({id:G.towns.length,wk:k,sea:k==='windsea',v,cx:x,cy:y,x:(x+.5)*CS,z:(y+.5)*CS,home:0,q,p:null,prog:0,by:null,blds:[],r:17});
const addTown=(x,y,home,kind,q,slot,port,seed)=>G.towns.push({id:G.towns.length,cx:x,cy:y,x:(x+.5)*CS,z:(y+.5)*CS,home,q,p:null,prog:0,by:null,blds:[],r:KIND[kind].r,kind,slot,port,n:NAMES[(G.nameN=(G.nameN??seed%NAMES.length)+1)%NAMES.length],acc:0,eco:8,since:0,fear:-99,lit:false,linked:false,ferry:false,free:false,grid:null,dockB:null,streets:[],plan:[],why:{}});
function classicMap(R,seed){
  const T=G.T, rot=(x,y,q)=>{for(let i=0;i<q;i++)[x,y]=[N-1-y,x];return[x,y]};
  // T: 0 land, 1 water, 2 rock, 3 trees
  const ph=[R()*9,R()*9,R()*9,R()*9];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const dx=x-MID+.5,dy=y-MID+.5,d=hyp(dx,dy),a=DM.atan2(dy,dx);
    const edge=Math.min(x,y,N-1-x,N-1-y), coast=18+3*DM.sin(x*.075+ph[0])+2.6*DM.sin(y*.09+ph[1]);
    const lake=27+3*DM.sin(a*3+ph[2])+2*DM.sin(a*7);
    const wob=5*DM.sin(d*.062+ph[3]);
    const river=Math.min(Math.abs(dx-(Math.abs(dy)>14?wob:0)),Math.abs(dy-(Math.abs(dx)>14?wob:0)));
    if(edge<coast||d<lake||river<5.3)T[y*N+x]=1;
  }
  // shared layout for one quarter, turned four ways so every alliance starts even
  const L={base:[52,52],
    nodes:[['met',35,56,9000],['met',57,35,9000],['oil',70,51,8000],['oil',38,94,8000],['rem',100,72,3600],['ura',90,98,3600],
      ['met',120,40,12000],['met',42,126,12000],['oil',136,70,10000],['oil',78,134,10000],['rem',128,126,5000],['ura',136,100,5000]],
    towns:[[40,74,1,'town',1],[84,36,0,'city',1],[66,82,0,'village'],[112,57,0,'town'],[60,112,0,'village'],[110,110,0,'city']],
    wind:[[86,56],[100,134]], sea:[[112,8,0],[8,112,1]]};
  const poi=[];
  G.start=[];
  for(let q=0;q<4;q++){
    G.start.push(rot(...L.base,q));poi.push([...rot(...L.base,q),15]);
    for(const[k,x,y,a]of L.nodes){const[nx,ny]=rot(x,y,q);poi.push([nx,ny,6]);G.nodes.push({isN:1,id:G.id++,k,x:(nx+.5)*CS,z:(ny+.5)*CS,amt:a,max:a,q,actT:-99,clk:R()*20,act:0})}
    for(const[k,l]of[['wind',L.wind],['windsea',L.sea]])for(const[x,y,v]of l){const[nx,ny]=rot(x,y,q);if(k==='wind')poi.push([nx,ny,8]);G.towns.push({id:G.towns.length,wk:k,sea:k==='windsea',v:(v||0)^(q&1),cx:nx,cy:ny,x:(nx+.5)*CS,z:(ny+.5)*CS,home:0,q,p:null,prog:0,by:null,blds:[],r:17})}
    L.towns.forEach(([x,y,h,kind,port],slot)=>{const[nx,ny]=rot(x,y,q);poi.push([nx,ny,KIND[kind].zone+2]);G.towns.push({id:G.towns.length,cx:nx,cy:ny,x:(nx+.5)*CS,z:(ny+.5)*CS,home:h,q,p:null,prog:0,by:null,blds:[],r:KIND[kind].r,kind,slot,port:port||0,n:NAMES[(q*6+slot+(seed%4)*6)%24],acc:0,eco:8,since:0,fear:-99,lit:false,linked:false,ferry:false,free:false,grid:null,dockB:null,streets:[],plan:[],why:{}})})
  }
  G.towns.push({id:G.towns.length,wk:'windsea',sea:true,big:1,v:0,cx:MID,cy:MID,x:MID*CS,z:MID*CS,home:0,q:-1,p:null,prog:0,by:null,blds:[],r:24});
  // bridges
  for(const dir of[0,1])for(const off of[-118,-80,-42,42,80,118]){
    const c=MID+off; let lo=MID-1,hi=MID-1; const at=(i,j)=>dir?T[i*N+j]:T[j*N+i]; // dir 0 = road runs along x, river runs along z
    const wet=q=>at(q,c)===1||at(q,c+1)===1||at(q,c+2)===1||at(q,c-1)===1;for(let q=0;q<16;q++)if(wet(MID+q)&&wet(MID+q+1)){lo=hi=MID+q;break}else if(wet(MID-q)&&wet(MID-q-1)){lo=hi=MID-q;break}
    while(wet(lo))lo--;while(wet(hi))hi++;lo++;hi--; const cells=[];for(let i=lo;i<=hi;i++)for(let j=c-1;j<=c+2;j++)cells.push(dir?i*N+j:j*N+i);
    const mid=(lo+hi+1)/2*CS, cc=(c+1)*CS;
    const b={isB:1,bridge:1,id:G.id++,k:'bridge',d:{n:'Bridge',hp:2600,vis:0},p:null,x:dir?cc:mid,z:dir?mid:cc,w:dir?4:hi-lo+1,h:dir?hi-lo+1:4,dir,len:(hi-lo+1)*CS,cells,hp:2600,max:2600,done:1,arm:'bld',cx:dir?c-1:lo,cy:dir?lo:c-1};
    G.bridges.push(b); poi.push([dir?c:lo-3,dir?lo-3:c,6],[dir?c:hi+3,dir?hi+3:c,6]);
  }
  // rock and forest, mirrored too
  for(let i=0;i<95;i++){const x=22+R()*130,y=22+R()*130,rock=R()<.4,s=1.5+R()*2.6;
    for(let q=0;q<4;q++){const[a,b]=rot(x,y,q);if(poi.some(p=>hyp(p[0]-a,p[1]-b)<p[2]+s))continue;
      for(let yy=Math.floor(b-s);yy<=b+s;yy++)for(let xx=Math.floor(a-s);xx<=a+s;xx++){const c=yy*N+xx;if(hyp(xx-a,yy-b)<s*(.75+R()*.35)&&T[c]===0)T[c]=rock?2:3}}}
  G.H=softHills(T,poi,rng(seed+99),.42);
}
function newGame({players,seed=7,map}){
  if(map)seed=map.seed;const own=!!map&&mapOwn(map);if(map)map={...map,own};setSize(map?SIZES[map.size][0]:320);const R=rng(seed);
  G={seed,R,fb:3,t:0,tick:0,players:[],units:[],blds:[],nodes:[],towns:[],pit:new Map(),cvo:new Map(),shots:[],events:[],id:1,ver:1,over:null,
     T:new Uint8Array(N*N),gp:new Uint8Array(N*N),np:new Uint8Array(N*N),bg:new Array(N*N).fill(null),
     fields:new Map(),vis:new Uint8Array(N*N),bridges:[],reveal:0,links:[],linkV:0,noLink:new Map(),hw:new Uint8Array(N*N)};
  G.map=map||null;if(own){const M=genMap(map,R);G.T=M.T;G.H=M.H;G.start=M.start;G.bridges=M.br.map(b=>mkBridge(b.d,b.c,b.lo,b.hi));for(const[k,x,y,a,q]of M.nodes)addNode(k,x,y,a,q,R);for(const[x,y,w,q]of M.wind)addFarm(w?'windsea':'wind',x,y,R()*2|0,q);for(const[x,y,home,kd,q]of M.towns)addTown(x,y,home,kd,q,G.towns.length,1,seed)}
  else classicMap(R,seed);const T=G.T;
  rebuildNav();G.vis0=null;if(!players.some(o=>o.human)){G.vis.fill(2);G.vis0=G.vis}
  players.forEach((o,i)=>{const p={i,al:o.al,A:ALLIANCES[o.al],human:!!o.human,diff:o.diff||1,q:o.q??i,res:{oil:320,ura:20,met:480,rem:20},cap:0,pop:0,
      que:{bld:[],def:[],inf:[],veh:[],hangar:[],aero:[],nav:[]},tech:{inf:[0,0,0],veh:[0,0,0],air:[0,0,0],nav:[0,0,0]},lab:[],labStall:'',rate:{},grid:0,ready:{},low:false,boost:1,em:1,wind:0,use:0,stall:{},cnt:{},dead:false,kills:0,lost:0,made:0,alertT:-99,ai:{},vis:o.human?new Uint8Array(N*N):null,name:o.name||''};if(p.vis&&!G.vis0)G.vis0=G.vis=p.vis;
    G.players.push(p);
    const[bx,by]=G.start[p.q]; p.bx=(bx+.5)*CS;p.bz=(by+.5)*CS;
    addBuilding('hq',p,bx-2,by-2,true);
    for(const k of['ltruck','ltruck'])spawnNear(k,p,p.bx,p.bz+8);
    for(let j=0;j<6;j++)spawnNear('rifle',p,p.bx+(j-3)*1.4,p.bz-8);
    spawnNear('humvee',p,p.bx+7,p.bz-7);
  });
  for(const t of G.towns)if(t.wk){const n=t.big?[[-6,-4],[0,-6],[6,-4],[-6,4],[0,6],[6,4]]:t.sea?[[-9,-2],[-3,2],[3,-2],[9,2]]:[[-4,-2],[0,2],[4,-2],[-4,4],[4,4]];
    for(const[a,c]of n){const x=t.cx+(t.v?c:a),y=t.cy+(t.v?a:c);for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)T[(y+j)*N+x+i]=t.sea?1:0;const b=addBuilding(t.wk,null,x,y,true);b.town=t;t.blds.push(b)}}
  survey();G.hold=1;layoutTowns(R);G.hold=0;
  const cv=G.cv=new Uint8Array(N*N);for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){const c=y*N+x;if(T[c]===0)for(const[i,j]of NB)if(T[c+j*N+i]>1){cv[c]=1;break}}
  rebuildNav();recount();fogTick();
  return G;
}
function rebuildNav(){const{T,gp,np,bg}=G,bp=G.bp||(G.bp=new Uint8Array(N*N));
  for(let c=0;c<N*N;c++){const b=bg[c];gp[c]=(T[c]===0&&(!b||b.d.soft||b.d.gate))?1:0;np[c]=(T[c]===1&&!b)?1:0}
  for(const b of G.bridges)if(b.hp>0)for(const c of b.cells)gp[c]=1;
  for(let i=0;i<N;i++)for(const c of[i,(N-1)*N+i,i*N,i*N+N-1])gp[c]=np[c]=0; // a closed border saves edge checks
  const dp=G.dp||(G.dp=new Uint8Array(N*N)),deep=deepSea();for(let c=0;c<N*N;c++){bp[c]=gp[c]|np[c];dp[c]=deep[c]&np[c]}G.ver++;const wc=G.wc||(G.wc=new Uint8Array(N*N));wc.fill(0);const cm=G.cm||(G.cm=new Float32Array(N*N));cm.fill(0);const wb=G.wb||(G.wb=new Uint8Array(N*N));wb.fill(0);for(let c=N;c<N*N-N;c++)if(gp[c]&&!bg[c])for(let j=-1;j<2&&!wb[c];j++)for(let i=-1;i<2;i++){const b=bg[c+j*N+i];if(b&&!b.d.bar&&!b.d.soft&&!b.bridge){wb[c]=1;break}} // beside a building
  for(const b of G.blds)if(b.d.cov){cm[b.cy*N+b.cx]=b.d.cov;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)wc[(b.cy+j)*N+b.cx+i]=1}} // old routes stay usable and are refreshed a few per step
const passable=(mv,c)=>mv===0?G.gp[c]:mv===1?G.np[c]:mv===2?(G.gp[c]|G.np[c]):mv===4?G.dp[c]:1;
// Deep water: at least KEEL cells from any land, and wide enough to be open sea, so rivers, creeks and ponds never count. Large ships stay on it.
const KEEL=6;let deepC=null,deepT=null;
function deepSea(){if(deepT===G.T)return deepC;deepT=G.T;const D=new Uint8Array(N*N).fill(KEEL),q=[];for(let c=0;c<N*N;c++)if(G.T[c]!==1){D[c]=0;q.push(c)}for(const b of G.bridges)for(const c of b.cells)if(D[c]){D[c]=0;q.push(c)} // nor under bridges: the masts would not pass
  for(let h=0;h<q.length;h++){const c=q[h],v=D[c]+1,x=c%N,y=c/N|0;if(v<KEEL)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=N||Y>=N)continue;const k=Y*N+X;if(D[k]>v){D[k]=v;q.push(k)}}}
  const O=new Uint8Array(N*N),L=new Uint8Array(N*N);for(let c=N;c<N*N-N;c++){if(L[c]||D[c]<KEEL)continue;const s=[c];L[c]=1;for(let h=0;h<s.length;h++)for(const k of[s[h]-1,s[h]+1,s[h]-N,s[h]+N])if(k>=0&&k<N*N&&!L[k]&&D[k]>=KEEL){L[k]=1;s.push(k)}if(s.length>=240)for(const k of s)O[k]=1}return deepC=O}
// a big ship that finds itself in the shallows (fresh from the yard) may still steer there, but only to get out
const depthOf=(mv,c)=>mv===4&&!G.dp[c]&&G.np[c]?1:mv;
const deepRim=()=>{const o=[];for(let c=N;c<N*N-N;c++)if(G.dp[c]&&!(G.dp[c-1]&&G.dp[c+1]&&G.dp[c-N]&&G.dp[c+N]))o.push(c);return o};
// deep water close to a yard, and a way out to it
const deepBy=b=>{const c=nearPass(1,cellOf(b.x,b.z),6),d=nearPass(4,cellOf(b.x,b.z),16),S=seaLab().S;return c>=0&&d>=0&&S[c]===S[d]};
function nearPass(mv,c,maxR=14){if(passable(mv,c))return c;const x=c%N,y=c/N|0;
  for(let r=1;r<=maxR;r++){let best=-1,bd=1e9;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const a=x+i,b=y+j;if(a<0||b<0||a>=N||b>=N)continue;const k=b*N+a;if(passable(mv,k)){const d=i*i+j*j;if(d<bd){bd=d;best=k}}}if(best>=0)return best}return -1;}

/* ---------- flow fields: one distance map per destination, shared by every unit going there ---------- */
const NB=[[1,0,10],[-1,0,10],[0,1,10],[0,-1,10],[1,1,14],[1,-1,14],[-1,1,14],[-1,-1,14]];
const BQ=Array.from({length:16},()=>new Int32Array(16384)),BN=new Int32Array(16);
function flood(P,d,seeds){d.fill(65535);BN.fill(0);let left=0;const push=(b,c)=>{let q=BQ[b];if(BN[b]>=q.length){const n=new Int32Array(q.length*2);n.set(q);q=BQ[b]=n}q[BN[b]++]=c;left++};
  for(const s of seeds)if(s>=0){d[s]=0;push(0,s)}
  for(let cur=0;left>0&&cur<65000;cur++){const b=cur&15;for(let qi=0;qi<BN[b];qi++){const c=BQ[b][qi];left--;if(d[c]!==cur)continue;const v=cur+10,w=cur+14,E=P[c+1],W=P[c-1],S=P[c+N],Q=P[c-N],bv=v&15,bw=w&15;
      if(E&&d[c+1]>v){d[c+1]=v;push(bv,c+1)}if(W&&d[c-1]>v){d[c-1]=v;push(bv,c-1)}if(S&&d[c+N]>v){d[c+N]=v;push(bv,c+N)}if(Q&&d[c-N]>v){d[c-N]=v;push(bv,c-N)}
      if(E&&S&&P[c+N+1]&&d[c+N+1]>w){d[c+N+1]=w;push(bw,c+N+1)}if(E&&Q&&P[c-N+1]&&d[c-N+1]>w){d[c-N+1]=w;push(bw,c-N+1)}if(W&&S&&P[c+N-1]&&d[c+N-1]>w){d[c+N-1]=w;push(bw,c+N-1)}if(W&&Q&&P[c-N-1]&&d[c-N-1]>w){d[c-N-1]=w;push(bw,c-N-1)}}
    BN[b]=0}}
function field(mv,key,seedFn){const k=mv+'|'+key,P=mv===0?G.gp:mv===1?G.np:mv===4?G.dp:G.bp;let f=G.fields.get(k);
  if(f){f.use=G.tick;if(f.ver!==G.ver&&G.fb>0){G.fb--;f.ver=G.ver;flood(P,f.d,seedFn())}return f.d}
  if(G.fb<=0)return null;G.fb--;let d;
  if(G.fields.size>64){let o=null,ot=1e9;for(const[a,b]of G.fields)if(b.use<ot){ot=b.use;o=a}d=G.fields.get(o).d;G.fields.delete(o)}
  d=d||new Uint16Array(N*N);flood(P,d,seedFn());G.fields.set(k,{d,use:G.tick,ver:G.ver});return d;}
function ringCells(b,mv){const o=[];for(let y=b.cy-1;y<=b.cy+b.h;y++)for(let x=b.cx-1;x<=b.cx+b.w;x++){if(x<0||y<0||x>=N||y>=N)continue;const c=y*N+x;if(passable(mv,c))o.push(c)}
  if(!o.length){const c=nearPass(mv,cellOf(b.x,b.z),24);if(c>=0)o.push(c)}return o;}
function lineClear(mv,x0,z0,x1,z1){const d=hyp(x1-x0,z1-z0),n=Math.ceil(d/.9);for(let i=1;i<=n;i++){const t=i/n;if(!passable(mv,cellOf(x0+(x1-x0)*t,z0+(z1-z0)*t)))return false}return true;}
// direction toward a goal; goal = {x,z,key,seeds?,b?}
function heading(u,g){let mv=u.d.nv;const out=depthOf(mv,cellOf(u.x,u.z))!==mv,dx=g.x-u.x,dz=g.z-u.z,dd=hyp(dx,dz)||1;
  if(mv===3)return[dx/dd,dz/dd,dd];
  if((G.tick+u.id)%6===0||u.los===undefined)u.los=dd<26&&!g.b&&lineClear(mv,u.x,u.z,g.x,g.z);
  if(u.los)return[dx/dd,dz/dd,dd];
  if(out){mv=1;u.los=false}const f=out?field(1,'deep',deepRim):field(mv,g.key,()=>g.b?ringCells(g.b,mv):[nearPass(mv,cellOf(g.x,g.z))]);if(!f)return[dx/dd,dz/dd,dd];
  let c=cellOf(u.x,u.z);
  if(f[c]===65535){const n=passable(mv,c)?-1:nearPass(mv,c,3);if(n>=0&&f[n]<65535){const a=cx(n)-u.x,b=cz(n)-u.z,l=hyp(a,b)||1;return[a/l,b/l,dd]}u.noway=1;return[dx/dd,dz/dd,dd]}
  u.noway=0;
  if(f[c]===0){return[dx/dd,dz/dd,dd]}
  for(let s=0;s<2;s++){const x=c%N,y=c/N|0;let bd=f[c],bc=c;for(let i=0;i<8;i++){const a=x+NB[i][0],b=y+NB[i][1];if(a<0||b<0||a>=N||b>=N)continue;const e=b*N+a;if(f[e]<bd&&(i<4||(passable(mv,y*N+a)&&passable(mv,b*N+x)))){bd=f[e];bc=e}}c=bc}
  const a=cx(c)-u.x,b=cz(c)-u.z,l=hyp(a,b)||1;return[a/l,b/l,dd];}

/* ---------- buildings ---------- */
function addBuilding(k,p,x,y,instant){const d=BLDS[k];const mul=p&&!d.civ?1:1;
  const b={isB:1,id:G.id++,k,d,p,cx:x,cy:y,w:d.w,h:d.h,x:(x+d.w/2)*CS,z:(y+d.h/2)*CS,hp:d.hp*mul,max:d.hp*mul,arm:'bld',done:instant?1:.02,cd:0,ta:0,rally:null,seen:false,off:0,lvl:1,up:null,actT:-99,clk:G.R()*20,act:0,tg:null,gone:0,shotT:-99,hitT:-99,xp:undefined,rank:0,y:0,dead:0,cargo:null,arms:null,armV:-1,town:null,rot:0,v:0,slot:null,mend:0,slow:d.bar||d.civ?0:1+d.w*d.h*.25};
  G.blds.push(b);for(let yy=y;yy<y+d.h;yy++)for(let xx=x;xx<x+d.w;xx++)G.bg[yy*N+xx]=b;
  if(d.carry)b.cargo=[];if(!d.civ&&!G.hold){rebuildNav();recount()} return b;}
function canPlace(k,p,x,y){const d=BLDS[k];let sea=0,land=0;
  for(let yy=y;yy<y+d.h;yy++)for(let xx=x;xx<x+d.w;xx++){if(xx<1||yy<1||xx>=N-1||yy>=N-1)return false;const c=yy*N+xx;if(G.bg[c]||G.T[c]>1)return false;
    if(G.T[c]===1){if(G.gp[c])return false;sea++}else land++; if(p.human&&visOf(p)[c]===0)return false;}
  if(d.sea){if(!(sea>=d.w*d.h*.6))return false;let shore=land>0;for(let yy=y-1;yy<=y+d.h&&!shore;yy++)for(let xx=x-1;xx<=x+d.w;xx++)if(G.T[yy*N+xx]===0)shore=true;if(!shore)return false}
  else if(sea)return false;
  for(const n of G.nodes)if(n.amt>0&&Math.abs(n.x/CS-(x+d.w/2))<d.w/2+2.4&&Math.abs(n.z/CS-(y+d.h/2))<d.h/2+2.4)return false;
  for(const u of G.units)if(u.d.mv!==3&&u.x/CS>=x&&u.x/CS<x+d.w&&u.z/CS>=y&&u.z/CS<y+d.h&&u.p!==p)return false;
  if(d.gun)for(const h of G.blds)if(h.k==='hospital'&&h.p===p&&Math.abs(h.cx+1.5-x-d.w/2)<5&&Math.abs(h.cy+1.5-y-d.h/2)<5)return false; // a hospital must not shield weapons
  if(!d.sea&&!d.bar&&steep(x,y,d.w,d.h)>1.1)return false; // too steep to build on
  const zt=zoneOf(x+d.w/2,y+d.h/2,1);if(zt&&d.gun)return false; // no weapons among civilians
  if(!d.bar&&!d.civ)for(let yy=y;yy<y+d.h;yy++)for(let xx=x;xx<x+d.w;xx++)if(G.hw[yy*N+xx])return false;
  if(k==='grid'||k==='depot'||k==='hospital'||k==='aero'||d.bar)for(const t of G.towns)if(!t.wk&&t.p===p&&hyp(x-t.cx,y-t.cy)<KIND[t.kind].zone+14)return true;
  if(k==='cpost')for(const t of G.towns)if(!t.wk&&t.p===p&&t.blds.length&&hyp((x+d.w/2)*CS-t.x,(y+d.h/2)*CS-t.z)<(KIND[t.kind].zone+POST_R)*CS)return true; // a post in a settlement of ours needs no link to the base
  return inCmd(k,p,x,y);}
function inCmd(k,p,x,y){const d=BLDS[k],m=d.sea?14:d.bar?12:k==='cpost'?8:0;for(const b of G.blds)if(b.p===p&&(b.k==='hq'||b.k==='cpost')&&b.done>=1&&hyp(b.x/CS-x-d.w/2,b.z/CS-y-d.h/2)<=cmdR(b)+m)return true;
  for(const t of G.towns)if(t.post&&t.p===p&&!t.post.gone&&t.post.p===p&&hyp(t.x/CS-x-d.w/2,t.z/CS-y-d.h/2)<=KIND[t.kind].zone+POST_Z+m)return true;return false}
// finished buildings wait for a spot while the next one in the queue goes on
const isReady=(p,k)=>p.que[queOf(k)].some(o=>o.k===k&&o.f>=1),nextReady=(p,t)=>{const o=p.que[t].find(o=>o.f>=1);if(o)p.ready[t]=o.k;else delete p.ready[t]};
function place(p,k,x,y){const tab=BLDS[k].tab;const q=p.que[tab],i=q.findIndex(o=>o.k===k&&o.f>=1);if(i<0||!canPlace(k,p,x,y))return false;
  q.splice(i,1);nextReady(p,tab);
  const b=addBuilding(k,p,x,y);emit('place',{x:b.x,z:b.z,p});
  for(const u of G.units)if(u.d.mv!==3&&u.p===p)unstick(u);
  return b;}
// barriers: a list of corners becomes a line of tiles, paid for one tile at a time
function lineCells(P){const o=[],S=new Set(),add=(x,y)=>{const c=y*N+x;if(!S.has(c)){S.add(c);o.push([x,y])}};if(P.length)add(...P[0]);
  for(let i=1;i<P.length;i++){let[x,y]=P[i-1];const[a,b]=P[i],dx=Math.abs(a-x),dy=Math.abs(b-y),sx=a>x?1:-1,sy=b>y?1:-1;let e=dx-dy,g=0;while((x!==a||y!==b)&&g++<400){const t=e*2;if(t>-dy){e-=dy;x+=sx}if(t<dx){e+=dx;y+=sy}add(x,y)}}return o}
function buildLine(p,k,cells){if(!allowed(p,k))return 0;const d=BLDS[k];let n=0;G.hold=1;for(const[x,y]of cells){if(!canPlace(k,p,x,y))continue;if(!pay(p,d.m,d.e))break;const b=addBuilding(k,p,x,y);b.done=.02-Math.min(3,n*.05);n++}G.hold=0;
  if(n){rebuildNav();recount();for(const u of G.units)if(u.d.mv!==3)unstick(u)}return n}
const solid=(p,x,y)=>{const b=G.bg[y*N+x];return b&&b.p===p&&b.d.wall&&!b.d.soft&&!b.d.gate?b:null};
function gateFit(b){const p=b.p;return solid(p,b.cx-1,b.cy)&&solid(p,b.cx+1,b.cy)?'gate':solid(p,b.cx,b.cy-1)&&solid(p,b.cx,b.cy+1)?'gatez':''}
function drop1(b){b.gone=1;G.blds.splice(G.blds.indexOf(b),1);G.bg[b.cy*N+b.cx]=null}
function toGate(b){const k=gateFit(b),p=b.p;if(!k||!pay(p,BLDS[k].m,BLDS[k].e*p.em))return null;const x=b.cx-(k==='gate'?1:0),y=b.cy-(k==='gate'?0:1);G.hold=1;for(let i=0;i<3;i++)drop1(G.bg[(y+(k==='gate'?0:i))*N+x+(k==='gate'?i:0)]);const g=addBuilding(k,p,x,y);G.hold=0;rebuildNav();recount();emit('place',{x:g.x,z:g.z,p});return g}
function toTower(b){const p=b.p;if(!solid(p,b.cx,b.cy)||!pay(p,BLDS.wtower.m,BLDS.wtower.e*p.em))return null;G.hold=1;drop1(b);const g=addBuilding('wtower',p,b.cx,b.cy);G.hold=0;rebuildNav();recount();emit('place',{x:g.x,z:g.z,p});return g}
const shut=(u,c)=>{const b=G.bg[c];return b&&b.d.gate&&b.p!==u.p?b:null};
function unstick(u){const c=cellOf(u.x,u.z);if(!passable(depthOf(u.d.nv,c),c)){const n=nearPass(u.d.nv,c);if(n>=0){u.x=u.px=cx(n);u.z=u.pz=cz(n)}}}
function sell(b){if(!b.p||b.d.civ||b.k==='hq')return;b.p.res.met+=(b.d.m||0)*.5*b.hp/b.max;killB(b,null,true)}
function killB(b,by,sold){if(b.gone)return;
  if(b.bridge){b.hp=0;rebuildNav();emit('boom',{x:b.x,z:b.z,s:4,big:1});const s=new Set(b.cells);for(const u of[...G.units])if(u.d.mv===0&&s.has(cellOf(u.x,u.z)))kill(u,by);const h=G.players[0];if(h&&h.human)say(h,'A bridge is down',b.x,b.z);return}
  if(b.cargo&&b.cargo.length)for(const u of b.cargo.splice(0)){u.perch=0;if(b.p.dead){u.dead=1;b.p.pop--}else{u.hp*=.5;u.x=u.px=b.x+(G.R()-.5)*3;u.z=u.pz=b.z+(G.R()-.5)*3;u.o={t:'idle'};G.units.push(u)}}
  b.gone=1;b.hp=0;G.blds.splice(G.blds.indexOf(b),1);for(let yy=b.cy;yy<b.cy+b.h;yy++)for(let xx=b.cx;xx<b.cx+b.w;xx++)G.bg[yy*N+xx]=null;
  if(b.town)b.town.blds.splice(b.town.blds.indexOf(b),1);
  if(!G.hold){rebuildNav();recount()}emit(sold?'sold':'boom',{x:b.x,z:b.z,s:b.d.gen?1.6:b.w*1.1,big:b.w>1,bld:!b.d.wall,tall:b.d.gen?7:0,b});
  if(b.p&&!sold){b.p.lost++;if(b.d.gen)say(b.p,'A wind turbine is down. Fuel use rises',b.x,b.z,'warn');else if(b.d.civ)say(b.p,'Civilian homes destroyed. Population limit falls',b.x,b.z,'warn');else if(!b.d.wall)say(b.p,b.d.n+' destroyed',b.x,b.z,'warn')}
  if(by&&by.p){by.p.kills++;if(b.p!==by.p)judge(b,by)}}
function recount(){G.mil=G.blds.filter(b=>b.p&&!b.d.civ&&!b.d.wall&&!shielded(b));for(const p of G.players){p.cap=0;p.cnt={};p.use=0;p.rate={};p.grid=0;p.wind=0;p.hqL=1;p.ware=0}
  for(const b of G.blds)if(b.p){if(b.k==='hq')b.p.hqL=Math.max(b.p.hqL,b.lvl);b.p.cap+=capOf(b);b.p.wind+=b.d.gen||0;b.p.cnt[b.k]=(b.p.cnt[b.k]||0)+1;b.p.use+=b.d.use||0;b.p.rate[b.k]=(b.p.rate[b.k]||0)+LVL(b);if(b.k==='power'&&b.done>=1)b.p.grid+=GRID*LVL(b);if(b.d.store&&b.done>=1)b.p.ware=Math.max(b.p.ware,b.lvl)}
  for(const t of G.towns)if(t.lit&&t.p)t.p.use+=demand(t);for(const p of G.players)p.cap=Math.min(MAX_POP,Math.round(p.cap));}
// building levels
function upgrade(b){if(!b.p||b.lvl>2||b.up||b.done<1||!UPTEXT[b.k]||(b.lvl===2&&!has(b.p,'data')))return false;b.up={f:0};return true}
function upTick(p,dt){p.upStall='';for(const b of G.blds){if(b.p!==p||!b.up)continue;const c=upCost(b),f=Math.min(1-b.up.f,dt*(p.low?.35:1)/(c.t*PACE));if(pay(p,c.m*f,c.e*f*p.em)){b.up.f+=f;if(b.up.f>.9999){b.up=null;b.lvl++;const k=b.max;b.max*=1.25;b.hp+=b.max-k;recount();emit('place',{x:b.x,z:b.z,p});emit('rank',{x:b.x,z:b.z,y:3});say(p,b.d.n+' is now level '+b.lvl,b.x,b.z,'ready')}}else p.upStall='Upgrade needs '+(pool(p,'M')<c.m*f?'metal':'energy')}
  // unit upgrades, one at a time
  const q=p.lab[0];p.labStall='';if(!q)return;const l=p.tech[q.c][q.i],c=techCost(q.c,l),f=Math.min(1-q.f,dt*(p.low?.35:1)*Math.max(1,p.rate.data||1)/(c.t*PACE));
  if(!techOk(p,q.c,q.i,true))p.labStall='Upgrade paused: '+techNeed(p,q.c,q.i);else if(pay(p,c.m*f,c.e*f*p.em)){q.f+=f;if(q.f>.9999){p.lab.shift();const o=[p.tech[q.c][0],p.tech[q.c][1],p.tech[q.c][2]];p.tech[q.c][q.i]++;for(const u of allOf(p))if(u.d.cat===q.c){const r=[(1+.15*(o[0]+1))/(1+.15*o[0]),(1+.18*(o[1]+1))/(1+.18*o[1]),(1+.1*(o[2]+1))/(1+.1*o[2])][q.i];if(q.i===0){u.dmg*=r;u.rng*=(1+.04*(o[0]+1))/(1+.04*o[0])}else if(q.i===1){u.max*=r;u.hp*=r}else u.sp*=r}say(p,TECH[q.c].n[q.i]+' upgraded to level '+(p.tech[q.c][q.i]+1),null,null,'ready')}}else p.labStall='Upgrade needs '+(pool(p,'M')<c.m*f?'metal':'energy');}
function*allOf(p){for(const b of G.blds)if(b.p===p&&b.cargo)yield*b.cargo;for(const u of G.units)if(u.p===p){yield u;if(u.cargo)yield*u.cargo}}
function techNeed(p,c,i){const l=p.tech[c][i];if(l>1)return'fully upgraded';const b={inf:['barracks'],veh:['factory'],air:['hangar','aero'],nav:['dockyard']}[c];if(!b.some(k=>p.cnt[k]))return'needs '+BLDS[b[0]].n.toLowerCase();if(l===1&&!p.cnt.data)return'needs data center';return''}
const techOk=(p,c,i,running)=>!techNeed(p,c,i)&&(running||!p.lab.some(q=>q.c===c&&q.i===i));
function research(p,c,i){if(!techOk(p,c,i)||p.lab.length>5)return false;p.lab.push({c,i,f:0});return true}
function unresearch(p,c,i){const j=p.lab.findIndex(q=>q.c===c&&q.i===i);if(j<0)return;const q=p.lab[j],k=techCost(c,p.tech[c][i]);p.res.met+=k.m*q.f;p.res.oil+=k.e*q.f;p.lab.splice(j,1)}
const haulCap=u=>u.d.haul*(1+.25*u.p.tech.veh[2]);
const has=(p,k)=>!k||(p.cnt[k]||0)>0;

/* ---------- units ---------- */
function mkUnit(k,p,x,z){const d=UNITS[k],t=p.A.trait,h=p.tech[d.cat],m=s=>(t.cat===d.cat&&t.stat===s?t.m:1)*(s==='hp'?1+.18*h[1]:s==='dmg'?1+.15*h[0]:s==='sp'?1+.1*h[2]:s==='rng'?1+.04*h[0]:1);
  const u={id:G.id++,k,d,p,x,z,px:x,pz:z,a:0,pa:0,ta:0,pta:0,y:0,hp:d.hp*m('hp'),max:d.hp*m('hp'),sp:d.sp*m('sp'),dmg:(d.dmg||0)*m('dmg'),rng:(d.rng||0)*m('rng'),arm:d.arm,cd:0,o:{t:'idle'},tg:null,stuck:0,xp:0,rank:0,moving:0,drop:0,landT:-9,val:0,hov:0,back2:null,sw:undefined,bt:null,pace:0,claim:0,perch:0,gb:null,gbT:0,fx:0,fz:0,cvT:0,cop:null,sneak:0,st0:'normal',copT:0,cp:null,cs:-1,cso:null,csT:0,csL:0,csIn:0,dash:0,st:'normal',fm:'',fp:0,hb:null,life:0,drT:0,scout:0,run:0,fixer:0,aid:null,aidT:0,adrift:0,sarT:0,sarB:null,sarX:0,sarZ:0,para:0,need:0,nb:null,apron:0,team:0,wake:0,pose:0,pm:'auto',psT:0,stl:0,gait:0,wk:(G.id*1.7)%6.283,pz2:0,px0:x,pz0:z,jam:0,ws:0,avA:0,avK:1,sq:0,jx:0,jz:0,
    load:0,res:null,job:null,want:null,ref:null,back:0,wt:0,cargo:null,ammo:0,fly:0,sv:0,bc:-1,vw:null,wkv:null,home:null,pad:0,ext:0,rl:0,bank:0,los:undefined,noway:0,vx:0,vz:0,lx:undefined,lz:undefined,ax:undefined,az:undefined,shotT:-99,hitT:-99,dead:0,boarded:0,py:0,
    ez:1,wz:0,hT:-99,fT:-99,fS:0,fK:'', // only for the picture: at ease, at work, last treatment, last shot
    flr:d.flr||0,flX:0,sd:1,isB:0,isN:0,gone:0,w:0,h:0,gv:0,gk:-9,mvT:-99,rx:x,rz:z,ix:0,ry:0,gy:undefined,rb:0,odo:0,show:false};
  if(d.carry)u.cargo=[];if(d.plane){u.ammo=d.ammo;u.fly=0}else if(d.mv===3)u.y=d.alt;
  G.units.push(u);p.pop++;return u;}
function spawnNear(k,p,x,z){const mv=UNITS[k].mv;let c=nearPass(mv,cellOf(x,z),30);const u=mkUnit(k,p,c<0?x:mv===3?x:cx(c)+(G.R()-.5),c<0?z:mv===3?z:cz(c)+(G.R()-.5));return u;}
function kill(u,by){if(u.dead)return;if(by)judge(u,by);u.dead=1;u.hp=0;u.p.pop--;u.p.lost++;if(!u.d.mv&&u.arm!=='inf')pit(u.x,u.z);if(u.cargo)for(const c of u.cargo.filter(c=>!c.dead)){if(u.arm==='air'&&c.arm==='inf'&&!u.p.dead&&u.y>3&&G.R()<.45){const a=G.R()*6.28;jump(c,u,u.x+DM.cos(a)*5,u.z+DM.sin(a)*5);continue}if(u.arm==='ship'&&c.arm==='inf'&&!u.p.dead&&G.R()<.55){overboard(c,u);continue}c.dead=1;u.p.pop--}
  emit(u.arm==='inf'?'die':u.d.tiny?'pop':'boom',{x:u.x,y:u.y,z:u.z,s:u.d.r,u,px:by?by.x:u.x,pz:by?by.z:u.z,w:by&&by.d?(by.d.wh||by.d.w):''});
  if(u.d.crew&&!u.p.dead&&!u.over){const[ck,n]=u.d.crew,air=u.arm==='air';let s=0,sea=0;for(let i=0;i<n-u.need;i++)if(G.R()<(air?.55:.7)){const a=G.R()*6.28,r=air?G.R()*2:u.d.r+1+G.R()*2.5,x=clamp(u.x+DM.cos(a)*r,3,WORLD-3),z=clamp(u.z+DM.sin(a)*r,3,WORLD-3),wet=G.T[cellOf(x,z)]===1&&!G.gp[cellOf(x,z)],w=wet||air?mkUnit(ck,u.p,x,z):spawnNear(ck,u.p,x,z);w.hp=w.max*(wet?.5:.7);s++;if(air){w.val=1;w.y=w.py=Math.max(3,u.y);w.para=1;const c=wet?nearPass(0,cellOf(x,z),8):-1;w.jx=c<0?x:cx(c);w.jz=c<0?z:cz(c);if(wet&&c<0)sea++}else if(wet){w.adrift=1;sea++}}
    if(s)say(u.p,(ck==='pilot'?s>1?s+' airmen':'Pilot':s>1?s+' survivors':'Survivor')+(sea?' in the water. A rescue helicopter or boat can save them':air?' bailed out. Send a team or a helicopter to bring them home':' ashore'),u.x,u.z,'warn')}
  if(by&&by.p!==u.p){by.p.kills++;if(by.xp!==undefined){by.xp+=u.d.m;const need=by.d.m*(by.rank?7:3);if(by.rank<2&&by.xp>need){by.rank++;by.max*=1.25;by.hp=Math.min(by.max,by.hp+by.max*.4);by.dmg*=1.25;emit('rank',{x:by.x,z:by.z,y:by.y})}}}}
function overboard(c,u){const a=G.R()*6.28,r=u.d.r+1+G.R()*3;c.boarded=0;c.sarB=null;c.x=c.px=clamp(u.x+DM.cos(a)*r,3,WORLD-3);c.z=c.pz=clamp(u.z+DM.sin(a)*r,3,WORLD-3);c.y=c.py=0;c.o={t:'idle'};c.tg=null;c.hp=Math.max(1,c.hp*.5);const k=cellOf(c.x,c.z);if(G.T[k]===1&&!G.gp[k])c.adrift=c.d.mv===2?0:1;else unstick(c);G.units.push(c)}
// crews: a finished boat, ship or aircraft waits at its yard until the people who run it have come aboard
const crewFree=(p,ck)=>G.units.filter(u=>u.p===p&&u.k===ck&&!u.dead&&!u.para&&!u.boarded&&!u.perch&&!u.adrift&&!u.val&&u.st!=='hold'&&(u.o.t==='idle'||u.o.t==='aid'||u.o.t==='report'));
const crewDue=(p,ck)=>{let n=0;for(const t of['hangar','aero','nav'])for(const q of p.que[t]){const c=UNITS[q.k].crew;if(c&&c[0]===ck)n+=c[1]}for(const u of G.units)if(u.p===p&&u.need&&!u.dead&&u.d.crew[0]===ck)n+=u.need;return n};
function crewUp(p,ck){{const Q=p.que.inf;let at=1;for(let i=1;i<Q.length;i++)if(Q[i].k===ck&&at<=crewDue(p,ck)){if(i>at)Q.splice(at,0,Q.splice(i,1)[0]);at++}}let n=crewDue(p,ck)-G.units.reduce((c,u)=>c+(u.p===p&&u.k===ck&&!u.dead&&!u.boarded&&!u.adrift&&!u.val&&u.st!=='hold'?1:0),0)-p.que.inf.filter(q=>q.k===ck).length;if(n<=0||!allowed(p,ck))return 0;n=Math.min(n,12);for(let i=0;i<n;i++)p.que.inf.splice(Math.min(1+i,p.que.inf.length),0,{k:ck,f:0});return n}
function crewed(p,k,bs){const[ck,n]=UNITS[k].crew,L=crewFree(p,ck);let b=null,at=null,bd=1e9;for(const x of bs){const c=L.filter(u=>edist(u,x)<3.4);if(c.length>=n)return[x,c.slice(0,n)];let d=x.primary?-50:0;const s=L.map(u=>hyp(u.x-x.x,u.z-x.z)).sort((a,b)=>a-b).slice(0,n);d+=s.length?s.reduce((a,b)=>a+b,0)/s.length:0;if(d<bd){bd=d;b=x}}
  if(b&&(G.tick%15)===0)for(const u of L.sort((x,y)=>hyp(x.x-b.x,x.z-b.z)-hyp(y.x-b.x,y.z-b.z)).slice(0,n)){if(u.o.t!=='report'||u.o.e!==b){u.o={t:'report',e:b,T:G.t};u.los=undefined}else u.o.T=G.t}
  if(L.length<n&&G.t>(p.crT||0)){p.crT=G.t+6;crewUp(p,ck)}return null}
// Aircraft roll out empty. Their pilots run over from the barracks and climb in; until then the machine stays where it is
function pilotsTo(p){let S=null;for(const a of G.units){if(a.p!==p||!a.need||a.dead)continue;const ck=a.d.crew[0];S=S||crewFree(p,ck).filter(u=>u.o.t!=='report');let n=a.need;for(const u of G.units)if(u.p===p&&u.o.t==='report'&&u.o.e===a&&!u.dead)n--;
    while(n>0&&S.length){let b=0,bd=1e9;S.forEach((u,i)=>{const d=hyp(u.x-a.x,u.z-a.z);if(d<bd){bd=d;b=i}});const u=S.splice(b,1)[0];u.o={t:'report',e:a,T:G.t};u.los=undefined;u.tg=null;n--}
    if(n>0&&G.t>(p.crT||0)){p.crT=G.t+6;crewUp(p,ck)}}}
function runTo(u,dt){const e=u.o.e,b=e.d.plane&&e.home&&!e.home.gone?e.home:null;if(!e.need){u.o={t:'idle'};return}const dx=e.x-u.x,dz=e.z-u.z,l=hyp(dx,dz)||1;
  if(!u.apron&&!(b?edist(u,b)<1.7:l<e.d.r+1.6)){go(u,b?{x:b.x,z:b.z,key:'b'+b.id,b}:{x:e.x,z:e.z,key:'c'+cellOf(e.x,e.z)},dt);return}
  u.apron=1;u.moving=1;u.pose=0;const s=Math.min(l,u.sp*1.15*dt);u.x+=dx/l*s;u.z+=dz/l*s;u.a=DM.atan2(dz,dx);if(l>.9)return; // the last steps go across the apron
  u.dead=1;u.p.pop--;e.need--;emit('board',{x:e.x,z:e.z,u:e});if(!e.need){if(!e.d.plane){const h=e.nb,B=h&&!h.gone?h:null,r=B&&B.rally||{x:e.x+(G.R()-.5)*6,z:e.z+5};e.ax=e.x;e.az=e.z;orderMove([e],r.x+(G.R()-.5)*4,r.z+(G.R()-.5)*4,true)}e.nb=null}}
// out of the door: drift down under a parachute to a landing spot
function jump(c,a,x,z){c.boarded=0;c.perch=0;c.x=c.px=a.x;c.z=c.pz=a.z;c.y=c.py=Math.max(3,a.y-.8);c.a=c.pa=a.a;c.para=1;c.jx=clamp(x,3,WORLD-3);c.jz=clamp(z,3,WORLD-3);c.o={t:'idle'};c.tg=null;c.dead=0;G.units.push(c)}
function falling(u,dt){u.y-=2.6*dt;u.moving=0;const x=u.jx-u.x,z=u.jz-u.z,l=hyp(x,z);if(l>.1){const s=Math.min(l,4.8*dt);u.x+=x/l*s;u.z+=z/l*s;u.a+=clamp(angd(u.a,DM.atan2(z,x)),-dt,dt)}
  if(u.y<=.12){u.y=0;u.para=0;u.ax=u.x;u.az=u.z;const c=cellOf(u.x,u.z);if(G.T[c]===1&&!G.gp[c]){if(u.d.mv!==2||u.val)u.adrift=1}else{unstick(u);if(u.val&&!u.p.human)goHome(u)}}}
function orderPara(us,x,z){let n=0;for(const u of us)if(u.d.mv===3&&u.cargo&&u.cargo.some(c=>c.arm==='inf')){u.o={t:'para',x,z,hx:u.d.orbit&&u.ax!==undefined?u.ax:u.x,hz:u.d.orbit&&u.az!==undefined?u.az:u.z,j:0,w:0,n:0};u.drop=0;n++}return n}
function para(u,dt){const o=u.o,dd=hyp(o.x-u.x,o.z-u.z);if(!o.j&&dd<(u.d.orbit?4+Math.min(20,u.cargo.length)*.06*u.sp:1.6))o.j=1;if(!o.j||u.d.orbit)go(u,o.j?{x:u.x+DM.cos(u.a)*20,z:u.z+DM.sin(u.a)*20,key:''}:{x:o.x,z:o.z,key:''},dt);if(!o.j)return;
  o.w-=dt;if(o.w>0)return;o.w=u.d.orbit?.12:.42;const i=u.cargo.findIndex(c=>c.arm==='inf');if(i<0){orderMove([u],o.hx,o.hz);return}const c=u.cargo.splice(i,1)[0],k=o.n++,a=k*2.4,r=.6+1.25*Math.sqrt(k);jump(c,u,o.x+DM.cos(a)*r,o.z+DM.sin(a)*r)}
// bring a downed airman out: carriers pick them up, everyone else walks them home
function orderExtract(us,e){let n=0;for(const u of us){if(u===e||u.d.plane||u.d.orbit||u.d.mv===1||u.adrift||u.para)continue;const air=u.d.mv===3;if(u.d.carry&&(air||!e.adrift)&&loadOf(u)<u.d.carry){if(!n||!e.aid||e.aid.dead||e.aid.o.e!==e)e.aid=u;u.o={t:'sar',e,hx:u.x,hz:u.z,home:null,w:0,solo:!u.d.sar};u.los=undefined;n++}else if(!air&&!e.adrift&&!u.d.haul){u.o={t:'extract',e};u.los=undefined;n++}}return n}
function extract(u,dt){const e=u.o.e;if(!lost(u.p,e)||e.adrift){u.o={t:'idle'};return}const c=nearPass(u.d.nv,cellOf(e.x,e.z),5);if(hyp(e.x-u.x,e.z-u.z)>2.8+u.d.r){if(c<0){u.o={t:'idle'};return}go(u,{x:cx(c),z:cz(c),key:'c'+c},dt);return}
  goHome(e);const b=e.o.e,T=G.units.filter(q=>q.p===u.p&&q.o.t==='extract'&&q.o.e===e),s=Math.min(e.sp,...T.map(q=>q.sp));if(!b){u.o={t:'idle'};return}orderMove(T,b.x,b.z+b.h*CS/2+5,true);for(const q of[...T,e])q.pace=s;say(u.p,'We have the pilot. Heading home',e.x,e.z,'ready')}
function sarGround(u,dt){const o=u.o;if(o.home){const h=o.home;if(!alive(h)||h.p!==u.p){u.o={t:'idle'};return}if(edist(u,h)<3.2){for(const c of u.cargo)c.val=0;say(u.p,'Pilot home and ready to fly again',h.x,h.z,'ready');const x=o.hx,z=o.hz;unload(u);orderMove([u],x,z);return}go(u,{x:h.x,z:h.z,key:'b'+h.id,b:h},dt);return}
  const e=o.e;if(!lost(u.p,e)||e.adrift){u.o={t:'idle'};return}if(hyp(e.x-u.x,e.z-u.z)<2.2+u.d.r){e.boarded=1;e.o={t:'idle'};u.cargo.push(e);let b=null,bd=1e9;for(const x of G.blds)if(x.p===u.p&&x.done>=1&&(x.k==='hospital'||x.k==='hq'||x.k==='hangar'||x.k==='aero')){const d=hyp(x.x-u.x,x.z-u.z);if(d<bd){bd=d;b=x}}if(b){o.home=b;u.los=undefined}else u.o={t:'idle'};return}
  const c=nearPass(u.d.nv,cellOf(e.x,e.z),5);if(c<0){u.o={t:'idle'};return}go(u,{x:cx(c),z:cz(c),key:'c'+c},dt)}
function goHome(w){let b=null,bd=1e9;for(const x of G.blds)if(x.p===w.p&&(x.k==='hangar'||x.k==='aero'||x.k==='hq')){const d=hyp(x.x-w.x,x.z-w.z);if(d<bd){bd=d;b=x}}if(b){w.o={t:'home',e:b};w.los=undefined}}
// a barrier only helps against fire from its far side
function shield(e,by){const h=cellOf(e.x,e.z);if(!G.wc[h]&&!G.wb[h]||!by||by.x===undefined)return 0;const dx=by.x-e.x,dz=by.z-e.z,l=hyp(dx,dz)||1;for(const q of[1.5,2.6]){const k=G.cm[cellOf(e.x+dx/l*q,e.z+dz/l*q)];if(k)return k}
  if(G.wb[h])for(const q of[1.3,2.2]){const b=G.bg[cellOf(e.x+dx/l*q,e.z+dz/l*q)];if(b&&!b.d.bar&&!b.d.soft&&!b.bridge)return .5}return 0} // round the corner of a building
// share of the damage that gets through to a soldier standing here, with (by) shooting. 1 is open ground
function cover(e,by){const c=cellOf(e.x,e.z),b=G.bg[c];if(b&&b.k==='trench')return .5;const s=shield(e,by);return s&&by.d&&by.d.arc&&by.arm==='inf'?Math.max(s,.85):s|| // mortar bombs drop behind walls and sandbags
    (G.pit.has(c)?.6:G.cv[c]?.65:1)}
// one of our own parked vehicles between a soldier and the shooter
function hull(e,by){if(!by||by.x===undefined)return 1;const dx=by.x-e.x,dz=by.z-e.z,l=hyp(dx,dz)||1;let q=1;around(e.x+dx/l*2.2,e.z+dz/l*2.2,1.8,v=>{if(v!==e&&v.p===e.p&&!v.d.mv&&v.arm!=='inf'){const X=v.x-e.x,Z=v.z-e.z,f=(X*dx+Z*dz)/l,s=Math.abs(X*dz-Z*dx)/l;if(f>.8&&f<4.2&&s<1.3&&f<l)q=.55}});return q}
function pit(x,z){const c=cellOf(x,z);if(G.T[c]!==0||G.bg[c])return;G.pit.delete(c);G.pit.set(c,1);if(G.pit.size>260)G.pit.delete(G.pit.keys().next().value)}
/* ---------- the instinct to take cover: armed infantry in a fight move to the best spot nearby they can still shoot from ---------- */
const covered=(u,by)=>Math.min(cover(u,by),hull(u,by));
const claimed=(u,c)=>{const o=G.cvo.get(c);return o&&o!==u&&!o.dead&&o.cs===c};
function findCover(u,e){const f=G.t-u.hitT<2&&u.fx?{x:u.fx,z:u.fz}:e,now=covered(u,f),o=u.o,c0=cellOf(u.x,u.z),X=c0%N,Y=c0/N|0;let ax=u.x,az=u.z,lim=9;
  if(o.t==='idle'&&u.ax!==undefined){ax=u.ax;az=u.az;lim=14}else if(o.t==='guard'){ax=o.x;az=o.z;lim=16}else if(o.t==='form'){[ax,az]=slotAt(o.F,u);lim=7}
  const near=(x,z,r)=>{let n=false;around(x,z,r,v=>{if(v.p!==u.p&&v.d.dmg&&!v.d.mv&&hyp(v.x-x,v.z-z)<r)n=true});return n}; // never run into the enemy's arms
  let best=-1,bs=now-.1;const P={x:0,z:0,p:u.p},half=e.isB?Math.max(e.w,e.h)*CS/2:e.d.r,d0=hyp(e.x-u.x,e.z-u.z),tr=(k,q)=>{const x=cx(k),z=cz(k),d=hyp(x-u.x,z-u.z);if(q+d*.024>=bs||hyp(x-ax,z-az)>lim)return;const r=hyp(e.x-x,e.z-z);if(r-half>u.rng-.6||r<Math.min(d0-.5,Math.max(7,d0-4))||u.d.min&&r-half<u.d.min+1||claimed(u,k))return;const s=q+d*.024+Math.max(0,d0-r)*.012;if(s<bs&&!near(x,z,Math.min(d0-1,7))&&lineClear(0,u.x,u.z,x,z)){bs=s;best=k}};
  for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){const a=X+i,b=Y+j;if(a<2||b<2||a>N-3||b>N-3)continue;const k=b*N+a,t=G.bg[k];if(!G.gp[k])continue;if(t){if(t.k==='trench'&&t.p===u.p)tr(k,.5);continue}if(!G.wc[k]&&!G.wb[k]&&!G.cv[k]&&!G.pit.has(k))continue;P.x=cx(k);P.z=cz(k);tr(k,cover(P,f))}
  around(u.x,u.z,8,v=>{if(v.p!==u.p||v.d.mv||v.arm==='inf'||v.moving||v.d.haul)return;const dx=f.x-v.x,dz=f.z-v.z,l=hyp(dx,dz)||1,h=v.d.hl*.75+1.1,k=cellOf(v.x-dx/l*h,v.z-dz/l*h);if(!G.gp[k]||G.bg[k])return;P.x=cx(k);P.z=cz(k);if(hull(P,f)<1)tr(k,.55)});
  return best}
// true = this step is spent on getting to cover or fighting from it
function takeCover(u,dt,slow){const o=u.o,d=u.d;
  if(u.cs<0){if(!slow||G.t<u.cvT||!alive(u.tg)||u.tg.p===u.p||u.st!=='normal'&&u.st!=='aggr'||edist(u,u.tg)>u.rng)return false;const t=o.t;if(t==='form'?!(o.F.halt||o.F.done):t==='atk'?d.c4&&(o.e.isB||o.e.arm==='ship'):t!=='idle'&&t!=='amove'&&t!=='guard'&&t!=='snd')return false;
    const c=findCover(u,u.tg);u.cvT=G.t+(c<0?2.6:1)+G.R()*1.6;if(c<0)return false;u.cs=c;u.cso=o;u.csT=G.t;u.csL=G.t;u.csIn=c===cellOf(u.x,u.z)?1:0;G.cvo.set(c,u);u.los=undefined;u.avA=0;u.avK=1}
  const out=(w=1.5)=>{u.cs=-1;u.cvT=G.t+w;u.los=undefined;u.stuck=0;return false};
  if(o!==u.cso||u.st!=='normal'&&u.st!=='aggr')return out(0);const x=cx(u.cs),z=cz(u.cs),q=hyp(x-u.x,z-u.z);
  if(o.t==='form'&&!(o.F.halt||o.F.done))return out();
  if(!u.csIn){if(q<.55||q<1.3&&u.sq>.3){u.csIn=1;u.csL=G.t}else if(G.t-u.csT>4.5||!G.gp[u.cs])return out(3);else{u.dash=1;go(u,{x,z,key:'c'+u.cs},dt);u.dash=0;return true}}
  if(q>2.4)return out();
  if(o.t==='atk')u.tg=o.e;if(!alive(u.tg)||edist(u,u.tg)>u.rng)u.tg=o.t==='atk'?null:slow?acquire(u,u.rng):null;
  if(u.tg){u.csL=G.t;engage(u,dt,false)}
  if(slow){if(G.t-u.csL>(o.t==='atk'?.4:1.8)){if(o.t==='idle'){u.ax=u.x;u.az=u.z}return out(.8)}const f=G.t-u.hitT<1.5&&u.fx?{x:u.fx,z:u.fz}:u.tg;if(f&&G.t-u.csT>2.5&&covered(u,f)>.9)return out(.4)} // flanked: look for something better
  return true}
// best spot near a soldier with something solid between them and (x,z)
function coverFrom(u,x,z,R=4,taken){const c=cellOf(u.x,u.z),X=c%N,Y=c/N|0;let b=-1,bs=1e9;for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const k=(Y+j)*N+X+i;if(X+i<2||Y+j<2||X+i>N-3||Y+j>N-3||!G.gp[k]||taken&&taken.has(k))continue;const t=G.bg[k];let q=0;if(t){if(t.k==='trench'&&t.p===u.p)q=.5;else continue}else if(G.wc[k])q=shield({x:cx(k),z:cz(k)},{x,z});if(!q&&G.cv[k])q=.75;if(!q)continue;const s=q*22+hyp(i,j)*1.6;if(s<bs){bs=s;b=k}}return b}
function orderCover(us,b){const T=new Set();let ex=0,ez=0,bd=70;for(const e of G.units)if(e.p!==b.p&&e.d.dmg&&(!b.p.human||visOf(b.p)[cellOf(e.x,e.z)]===2)){const d=hyp(e.x-b.x,e.z-b.z);if(d<bd){bd=d;ex=e.x;ez=e.z}}
  if(bd===70){const dx=b.x-b.p.bx,dz=b.z-b.p.bz,l=hyp(dx,dz)||1;ex=b.x+dx/l*60;ez=b.z+dz/l*60}
  for(const u of us.sort((p,q)=>hyp(p.x-b.x,p.z-b.z)-hyp(q.x-b.x,q.z-b.z))){const c=coverFrom({x:b.x,z:b.z,p:b.p},ex,ez,2+Math.ceil(us.length*.7),T);if(c<0){orderMove([u],b.x,b.z);continue}T.add(c);u.o={t:'move',x:cx(c),z:cz(c),key:'c'+c,gx:cx(c),gz:cz(c),gr:.6};u.tg=null;u.los=undefined;u.stuck=0;u.pace=0;u.job=null;u.cvT=G.t+30}}
// kneel or lie down. The player can fix a posture; on Auto soldiers decide for themselves
function posture(u,dt){const d=u.d,c=cellOf(u.x,u.z);u.stl=u.moving?0:u.stl+dt;if(d.arc&&u.moving&&u.cd<1.8)u.cd=1.8;let w=0; // a mortar has to be set down first
  if(u.para||u.adrift)w=0;else if(d.mv===2&&G.T[c]===1&&!G.gp[c])w=2; // swimming
  else if(u.pm!=='auto')w=u.pm==='stand'?0:u.pm==='prone'&&d.dmg&&!d.arc?2:1;
  else if(u.stl>.45){const b=G.bg[c],near=alive(u.tg)?edist(u,u.tg):99,hot=G.t-u.hitT<5,act=near<=u.rng||G.t-u.shotT<2.5;
    if(u.cop&&u.cop.st!=='act')w=hot||u.cop.mi==='recon'&&u.cop.st==='watch'&&d.dmg?2:1;else if(b&&b.k==='trench')w=0;else if((u.o.t==='aid'||u.o.t==='fix')&&u.o.e||d.arc&&(act||hot))w=1;else if(G.wc[c]||G.wb[c]&&act&&u.cs>=0)w=1;else if(act&&d.dmg&&G.pit.has(c))w=2;
    else if(!d.dmg)w=hot?1:0;else if(act||hot)w=near<6||near<99&&isAir(u.tg)||u.k==='rock'||u.k==='gren'||u.st==='guer'?1:hot||u.k==='snipe'||u.k==='mgun'||u.st==='hold'?2:1;
    else w=u.st==='hold'||u.stl>4&&u.o.t==='guard'?1:0}
  if(w!==u.pose&&(!w||u.pm!=='auto'||G.t>u.psT)){u.pose=w;u.psT=G.t+1.6}}
const LOW=[1,.85,.7]; // a smaller target is hit less. In cover, keeping low helps a little more
function hurt(e,amt,by){if(e.gone||e.dead||e.hp<=0)return;if(e.town)harm(e,by,amt);else if(by&&by.p&&by.p!==e.p&&shielded(e)&&aimedAt(by,e))by.p.guilt=Math.min(160,(by.p.guilt||0)+amt*.06);if(e.arm==='inf'){{const q=covered(e,by),w=e.pose||0;amt*=q<1?q*(1-w*.1):LOW[w]}if(by&&by.x!==undefined){e.fx=by.x;e.fz=by.z}}e.hp-=amt;e.hitT=G.t;
  const p=e.p;if(p&&by&&by.p!==p){if(e.isB||e.d.haul){if(G.t-p.alertT>14){p.alertT=G.t;say(p,e.isB?(e.d.civ?'Our people are under attack':'Our base is under attack'):'Haulers under attack',e.x,e.z,'warn')}p.alert={x:e.x,z:e.z,t:G.t}}
    e.hb=by;if(!e.isB&&!e.d.haul&&e.o.t==='idle'&&!quiet(e)&&!e.tg&&by.hp>0&&canHit(e,by))e.tg=by}
  if(e.hp<=0)e.isB?killB(e,by):kill(e,by);}
const edist=(u,e)=>e.isB?hyp(Math.max(Math.abs(u.x-e.x)-e.w*CS/2,0),Math.max(Math.abs(u.z-e.z)-e.h*CS/2,0)):Math.max(0,hyp(u.x-e.x,u.z-e.z)-e.d.r);
const isAir=e=>!e.isB&&e.d.mv===3&&!(e.d.plane&&!e.fly);
// a jet on the ground is as soft as a truck
const armOf=e=>e.arm==='air'&&!isAir(e)?'light':e.arm;
function canHit(u,e){const h=u.d.hit;return!!h&&(isAir(e)?h.includes('a'):h.includes('g'))}

/* ---------- spatial hash ---------- */
const HS=4;let HN=WORLD/HS,hHead=new Int32Array(HN*HN);let hNext=new Int32Array(4096);
let HX=new Float32Array(0),HZ=HX,HL_=HX,HA=new Uint8Array(0); // flat copies: most neighbours are ruled out without touching the unit itself
function hashUnits(){hHead.fill(-1);const U=G.units;if(hNext.length<U.length)hNext=new Int32Array(U.length*2);if(HX.length<U.length){const n=U.length*2;HX=new Float32Array(n);HZ=new Float32Array(n);HL_=new Float32Array(n);HA=new Uint8Array(n)}
  for(let i=0;i<U.length;i++){const u=U[i],h=clamp(u.z/HS|0,0,HN-1)*HN+clamp(u.x/HS|0,0,HN-1);hNext[i]=hHead[h];hHead[h]=i;u.ix=i;HX[i]=u.x;HZ[i]=u.z;HL_[i]=u.d.hl;HA[i]=u.d.mv===3?u.d.plane?2:1:0}}
function around(x,z,r,fn){const a=clamp((x-r)/HS|0,0,HN-1),b=clamp((x+r)/HS|0,0,HN-1),c=clamp((z-r)/HS|0,0,HN-1),d=clamp((z+r)/HS|0,0,HN-1),U=G.units;
  for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)for(let k=hHead[j*HN+i];k>=0;k=hNext[k]){const u=U[k];if(u&&!u.dead)fn(u)}}

/* ---------- orders ---------- */
// parking places round a point: big hulls first in the middle, smaller units fill in around them, nobody on top of anybody
function slots(us,x,z){const out=[],H=new Map(),W={},hk=(a,b)=>(a/6|0)*4096+(b/6|0);let far=0;
  const clear=(a,b,l)=>{for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const L=H.get(hk(a+i*6,b+j*6));if(L)for(const q of L)if(hyp(q[0]-a,q[1]-b)<q[2]+l+.25)return false}return true};
  for(const u of us){const l=u.d.hl,sp=l*2+(u.arm==='inf'?.75:.4),w=W[sp]||(W[sp]={r:0,i:0,j:0});let s=null;
    while(!s&&w.r<70){const r=w.r,i=w.i,j=w.j;if(++w.i>r){w.i=-r;if(++w.j>r){w.r++;w.i=w.j=-w.r}}if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const a=x+i*sp,b=z+j*sp;
      if(a<2||b<2||a>WORLD-2||b>WORLD-2||u.d.mv!==3&&!passable(u.d.nv,cellOf(a,b))||!clear(a,b,l))continue;s=[a,b]}
    s=s||[x,z];out.push(s);const k=hk(s[0],s[1]);H.has(k)?H.get(k).push([s[0],s[1],l]):H.set(k,[[s[0],s[1],l]]);far=Math.max(far,hyp(s[0]-x,s[1]-z))}
  return[out,far+1.5];}
function orderMove(us,x,z,attack){const by={};if(us.length>2&&us.some(u=>u.fm)){const g={};for(const u of us)if(u.fm&&!u.d.plane&&!u.d.orbit)(g[u.d.nv]=g[u.d.nv]||[]).push(u);const k=new Set();for(const m in g)if(g[m].length>2&&orderForm(g[m],x,z,attack))g[m].forEach(u=>k.add(u));us=us.filter(u=>!k.has(u))}for(const u of us)(by[u.d.nv]=by[u.d.nv]||[]).push(u);
  for(const m in by){const g=by[m].sort((a,b)=>b.max-a.max);let tx=x,tz=z;if(+m!==3){const c=nearPass(+m,cellOf(x,z),40);if(c<0)continue;if(c!==cellOf(x,z)){tx=cx(c);tz=cz(c)}}
    const[s,gr]=slots(g,tx,tz),key='c'+cellOf(tx,tz);
    g.forEach((u,i)=>{u.o={t:attack?'amove':'move',x:s[i][0],z:s[i][1],key,gx:tx,gz:tz,gr};u.tg=null;u.los=undefined;u.stuck=0;u.job=null;u.back=0;u.pace=0})}}
function orderAttack(us,e){const fight=us.length>1&&us.some(u=>canHit(u,e));for(const u of us){if(u.d.c4&&(e.isB||e.arm==='ship')&&!e.d.civ||canHit(u,e)){u.o={t:'atk',e};u.tg=e;u.los=undefined;u.back=0}else if((u.k==='eng'||u.k==='spy'||u.k==='pilot'&&(e.k==='hangar'||e.k==='aero'))&&e.isB&&!e.bridge&&!e.d.civ)u.o={t:'enter',e};else if(u.d.mv===3&&!u.d.dmg&&fight)continue; // unarmed aircraft stay out of it
    else{orderMove([u],e.x,e.z,true);u.o.tgt=e}}}
// the job is done: stay right here instead of walking on to where the target used to be
function halt(u){u.o={t:'idle'};u.tg=null;u.los=undefined;u.stuck=0;u.pace=0;if(!u.d.orbit){u.moving=0;u.ax=u.x;u.az=u.z}}
function orderHaul(us,n){for(const u of us)if(u.d.haul){if(u.res&&u.res!==n.k)u.load=0;u.job=n;u.want=n.k;u.wish=null;u.pkT=0;u.o={t:'haul'};u.los=undefined}}
function orderFix(us,e){for(const u of us)if(u.k==='eng'){u.o={t:'fix',e};u.los=undefined}}
const load1=u=>u.arm==='inf'?1:6,loadOf=a=>a.cargo.reduce((n,u)=>n+load1(u),0);
const canBoard=(a,u)=>a.need?false:a.isB?!!a.cargo&&u.arm==='inf'&&!!u.d.dmg&&!u.d.arc:a.cargo&&u!==a&&u.d.mv!==3&&u.d.mv!==1&&!u.d.carry&&(u.arm==='inf'||a.d.lift);
function orderBoard(us,a){if(a.d.mv===1)pickUp(us.filter(u=>canBoard(a,u)),a);for(const u of us)if(canBoard(a,u)){u.o={t:'board',e:a};u.los=undefined;u.job=null}}
function dropOff(a){if(a.d.mv===1){if(a.cargo.length)orderLand([a],a.x,a.z);return}if(a.d.orbit){orderPara([a],a.x+DM.cos(a.a)*14,a.z+DM.sin(a.a)*14);return}if(a.d.mv===3){a.drop=1;a.o={t:'idle'}}else unload(a)}
function unload(a){if(!a.cargo)return;for(const u of a.cargo)u.perch=0;if(a.d.mv===3&&a.cargo.some(u=>nearPass(u.d.nv,cellOf(a.x,a.z),5)<0)){say(a.p,'Cannot land here',a.x,a.z,'warn');return}
  for(const u of a.cargo){const w=u.arm==='inf'?3:6;u.x=u.px=a.x+(G.R()-.5)*w;u.z=u.pz=a.z+(G.R()-.5)*w;u.y=0;u.o={t:'idle'};u.tg=null;G.units.push(u);unstick(u)}a.cargo=[]}
// an infantry team of three or more can send up one small drone; each operator needs time to recharge
const teamOf=us=>us.filter(u=>u.arm==='inf'&&!u.perch&&!u.val&&u.k!=='spy');
const DRONES=6,dronesUp=p=>G.units.reduce((n,u)=>n+(u.p===p&&u.k==='qdrone'?1:0),0);
function launchDrone(us,x,z){const T=teamOf(us),l=T.find(u=>u.drT<G.t);if(us.filter(u=>u.arm==='inf').length<3||!l)return null;const p=l.p,d=UNITS.qdrone;if(dronesUp(p)>=DRONES||!pay(p,d.m,d.e))return null;l.drT=G.t+50;const u=mkUnit('qdrone',p,l.x,l.z);u.y=u.py=1.3;u.a=u.pa=l.a;u.life=G.t+75;u.home=l;if(x===undefined){x=l.x+DM.cos(l.a)*24;z=l.z+DM.sin(l.a)*24}orderMove([u],clamp(x,4,WORLD-4),clamp(z,4,WORLD-4));return u}
function stop(us){for(const u of us){u.o={t:'idle'};u.tg=null;u.job=null}}

/* ---------- the sea as a road: landing craft and boats meet people at a beach and put them ashore on another ---------- */
// which cells of water, and which of land, hang together
function seaLab(){if(G.lab&&G.lab.v===G.ver)return G.lab;const f=P=>{const L=new Int16Array(N*N),st=[];let id=0;for(let c=0;c<N*N;c++){if(!P[c]||L[c])continue;id=Math.min(id+1,32000);L[c]=id;st.push(c);while(st.length){const q=st.pop();for(const k of[q-1,q+1,q-N,q+N])if(P[k]&&!L[k]){L[k]=id;st.push(k)}}}return L};return G.lab={v:G.ver,S:f(G.np),L:f(G.gp)}}
// a big hull needs a shore without houses or piers in the way
const pier=c=>{for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const b=G.bg[c+j*N+i];if(b&&!b.d.soft)return true}return false};
// the water cell nearest to (x,z) that touches land. u: the craft that has to get there, land: number of the land it must touch (0 any), off: places already taken
function beachAt(x,z,u,land=0,R=40,off=[]){const Q=seaLab(),c0=nearPass(1,cellOf(u.x,u.z),6),X=clamp(x/CS|0,2,N-3),Y=clamp(z/CS|0,2,N-3);if(c0<0)return null;const sea=Q.S[c0];let b=null,bd=1e9;
  for(let r=0;r<=R&&r*r<=bd;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i+=(j===-r||j===r)?1:2*r||1){const a=X+i,e=Y+j;if(a<2||e<2||a>N-3||e>N-3)continue;const c=e*N+a,d=i*i+j*j;if(d>=bd||Q.S[c]!==sea)continue;if(u.d.hl>2.5&&pier(c))continue;
      for(const k of[c-1,c+1,c-N,c+N])if(G.gp[k]&&G.T[k]===0&&(!land||Q.L[k]===land)&&!off.some(o=>hyp(o.x-cx(c),o.z-cz(c))<4.4)){b={x:cx(c),z:cz(c),bc:k};bd=d;break}}
  return b}
const landOf=(x,z)=>{const c=nearPass(0,cellOf(x,z),6);return c<0?0:seaLab().L[c]};
// the craft comes to the shore nearest to the people who want to board
function pickUp(us,a){if(!us.length||a.o.t==='sar')return;if(a.o.t==='land')a.o={t:'idle'};let x=0,z=0;for(const u of us){x+=u.x;z+=u.z}x/=us.length;z/=us.length;const others=G.units.filter(q=>q!==a&&q.p===a.p&&q.d.mv===1&&q.o.t==='idle'&&hyp(q.x-x,q.z-z)<60),b=beachAt(x,z,a,us.every(u=>u.d.mv===2)?0:landOf(us[0].x,us[0].z),60,others);
  if(!b){a.bc=-1;say(a.p,'No beach near enough to load',a.x,a.z,'warn');return}a.bc=b.bc;if(hyp(b.x-a.x,b.z-a.z)>1.5)orderMove([a],b.x,b.z)}
function boardBoat(u,e,dt){const d=hyp(e.x-u.x,e.z-u.z);if(d<e.d.hl+2.4+u.d.hl&&e.sv<1.2){aboard(e,u);return}
  if(e.bc<0||hyp(cx(e.bc)-e.x,cz(e.bc)-e.z)>5&&e.o.t==='idle'){if((G.tick+u.id)%15===0&&e.o.t==='idle')pickUp([u],e);if(e.bc<0){u.o={t:'idle'};return}}
  if(d<16&&u.d.mv===2)return void go(u,{x:e.x,z:e.z,key:'c'+cellOf(e.x,e.z)},dt);
  if(hyp(cx(e.bc)-u.x,cz(e.bc)-u.z)>.8)go(u,{x:cx(e.bc),z:cz(e.bc),key:'c'+e.bc},dt)}
// put everyone aboard ashore at the beach nearest to (x,z); from there they go on to that spot
function orderLand(us,x,z){const T=[],c=cellOf(x,z),dry=G.T[c]!==1,L=dry?landOf(x,z):0;let n=0;for(const u of us){if(u.d.mv!==1||!u.cargo||!u.cargo.length)continue;const b=beachAt(x,z,u,L,60,T)||beachAt(x,z,u,0,60,T);if(!b){say(u.p,'No beach near enough to land',u.x,u.z,'warn');continue}T.push(b);u.o={t:'land',st:'go',x:b.x,z:b.z,bc:b.bc,tx:dry?x:undefined,tz:z,w:0,t0:G.t,out:[]};u.bc=b.bc;u.tg=null;u.los=undefined;u.stuck=0;u.pace=0;n++}return n}
// steps: go, turn (bow to the beach), ramp, out
function beach(u,dt){const o=u.o,bx=cx(o.bc),bz=cz(o.bc);if(o.st==='go'){const d=hyp(o.x-u.x,o.z-u.z);if(d<1.3||d<6&&u.sq>.3){o.st='turn';o.w=0}else{go(u,{x:o.x,z:o.z,key:'c'+cellOf(o.x,o.z)},dt);if(u.noway&&G.t-o.t0>4||G.t-o.t0>240)u.o={t:'idle'}}return}
  o.w+=dt;if(o.st==='turn'){const da=angd(u.a,DM.atan2(bz-u.z,bx-u.x));u.a+=clamp(da,-1.3*dt,1.3*dt);if(Math.abs(da)<.12||o.w>3){o.st='out';o.w=u.d.lift?-.9:0;emit('ramp',{x:u.x,z:u.z,u})}return}
  if(o.w<0)return;
  if(u.cargo.length){const m=u.cargo.shift(),lab=seaLab().L,L=lab[o.bc],X=o.bc%N,Y=o.bc/N|0,rl=u.d.hl+m.d.hl+.6,fx=u.x+DM.cos(u.a)*rl,fz=u.z+DM.sin(u.a)*rl;let c=-1,bd=1e9;o.w=m.arm==='inf'?-.22:-.8; // the free spot nearest to the foot of the ramp
    for(let j=-7;j<=7;j++)for(let i=-7;i<=7;i++){if(X+i<2||Y+j<2||X+i>N-3||Y+j>N-3)continue;const k=(Y+j)*N+X+i;const q0=hyp(cx(k)-fx,cz(k)-fz);if(q0>=bd||lab[k]!==L||G.T[k]!==0||G.bg[k]||hyp(cx(k)-u.x,cz(k)-u.z)<u.d.hl+m.d.hl*.8)continue;let ok=true;around(cx(k),cz(k),4,q=>{if(q.d.mv!==3&&q!==u&&hyp(q.x-cx(k),q.z-cz(k))<q.d.hl+m.d.hl)ok=false});if(ok){c=k;bd=q0}}
    if(c<0)c=o.bc;m.boarded=0;m.perch=0;m.x=m.px=cx(c);m.z=m.pz=cz(c);m.y=m.py=0;m.a=m.pa=m.ta=m.pta=u.a;m.o={t:'idle'};m.tg=null;m.los=undefined;m.ax=m.x;m.az=m.z;G.units.push(m);if(u.d.sar){m.sarB=null;if(m.adrift)m.adrift=0}o.out.push(m);return}
  if(o.w<.5)return;const L=o.out.filter(m=>!m.dead&&m.o.t==='idle');if(o.tx!==undefined&&L.length)orderMove(L,o.tx,o.tz,true);u.o={t:'idle'};u.ax=u.x;u.az=u.z}

/* ---------- economy and production ---------- */
// uranium and REM stand in for oil and metal once those run out. A unit of them covers RARE units, more with a warehouse
const RARE=6,rareOf=p=>RARE*(p.ware?1.15+.1*p.ware:1);
const pool=(p,k)=>k==='E'?p.res.oil+p.res.ura*rareOf(p):p.res.met+p.res.rem*rareOf(p);
function take(p,a,b,v){const x=Math.min(p.res[a],v);p.res[a]-=x;v-=x;if(v>0)p.res[b]=Math.max(0,p.res[b]-v/rareOf(p))}
function pay(p,m,e){if(pool(p,'M')<m||pool(p,'E')<e)return false;take(p,'met','rem',m);take(p,'oil','ura',e);return true}
const defOf=k=>UNITS[k]||BLDS[k];
const queOf=k=>{const u=UNITS[k];return u?(u.cat==='air'?u.bld:u.cat):BLDS[k].tab};
function allowed(p,k){const d=defOf(k);if(BLDS[k])return has(p,'hq')&&(has(p,d.req)||k==='grid'&&p.wind>0);return has(p,d.bld)&&has(p,d.req)&&(!d.deep||deepYard(p))}
const deepYard=p=>G.blds.some(b=>b.p===p&&b.k==='dockyard'&&b.done>=1&&deepBy(b));
function enqueue(p,k,n=1){if(!allowed(p,k))return false;const q=p.que[queOf(k)];if(BLDS[k]&&q.length>=queueMax(p))return false;for(let i=0;i<n&&q.length<60;i++)q.push({k,f:0});if(UNITS[k]&&UNITS[k].crew){const c=UNITS[k].crew[0],a=crewUp(p,c);if(a&&p.human)say(p,(c==='crew'?a>1?a+' boat crews':'A boat crew':a+' '+c+(a>1?'s':''))+' added to training',null,null,'ready')}return true}
function cancel(p,k){const t=queOf(k),q=p.que[t];let i=q.length-1;while(i>=0&&(q[i].k!==k||q[i].f>=1))i--;if(i<0)i=q.findIndex(o=>o.k===k);if(i<0)return;const it=q[i],d=defOf(k);p.res.met+=d.m*it.f;p.res.oil+=d.e*it.f*p.em;q.splice(i,1);if(BLDS[k])nextReady(p,t)}
function produce(p,dt){if(G.tick%15===p.i%15)pilotsTo(p);
  for(const t in p.que){const q=p.que[t];p.stall[t]='';if(!q.length)continue;const it=BLDS[q[0].k]?q.find(o=>o.f<1):q[0];if(!it)continue;const d=defOf(it.k);
    if(!allowed(p,it.k)){p.stall[t]='No production building';continue}
    if(it.f>=1){if(finish(p,it.k))q.shift();else if(d.crew){const c=d.crew,h=crewFree(p,c[0]).length;p.stall[t]=h>=c[1]?'Crew on the way':'Needs '+crewWord(...c)+(allowed(p,c[0])?'':'. Build '+(has(p,'barracks')?BLDS[UNITS[c[0]].req].n:'a barracks').toLowerCase())}continue}
    const n=(UNITS[it.k]?p.rate[d.bld]||0:1+.57*((p.rate.hq||1)-1))*p.boost;
    if(UNITS[it.k]&&p.pop>=p.cap){p.stall[t]='Population limit';if(p.human&&G.t-(p.popT||-99)>25){p.popT=G.t;say(p,'Population limit reached. Secure more towns',null,null,'warn')}continue}
    if(d.mv===3&&(d.bld==='aero'||d.bld==='hangar')){const[n,m]=airRoom(p,d.bld);if(n>=m){p.stall[t]=BLDS[d.bld].n+' full, '+n+' of '+m;continue}}
    const f=Math.min(1-it.f,dt*n*(p.low?.35:1)*(p.human?1:p.diff)/(d.t*PACE));
    if(pay(p,d.m*f,d.e*f*p.em)){it.f=it.f+f>.9999?1:it.f+f;if(it.f>=1&&BLDS[it.k]){nextReady(p,t);say(p,d.n+' ready to place',null,null,'ready')}}else p.stall[t]=pool(p,'M')<d.m*f?'Need metal':'Need energy';
  }}
function finish(p,k){const d=UNITS[k],bs=G.blds.filter(b=>b.p===p&&b.k===d.bld&&b.done>=1&&(!d.deep||deepBy(b)));if(!bs.length)return false;let b;
  if(d.crew&&d.mv!==3){const c=crewed(p,k,bs);if(!c)return false;b=c[0];for(const m of c[1]){m.dead=1;p.pop--}}else{p.rr=(p.rr||0)+1;b=bs.find(b=>b.primary)||bs[p.rr%bs.length]}let u;
  if(d.plane){u=mkUnit(k,p,b.x,b.z);u.home=null;u.fly=0;u.need=d.crew?d.crew[1]:0;setPad(u)}
  else if(d.mv===3&&d.crew){const n=G.units.reduce((n,q)=>n+(q.nb===b&&q.need&&!q.dead?1:0),0),x=b.x-3.6+(n%4)*3.4,z=b.z+b.h*CS/2+2.6+(n>>2)*3.4,c=nearPass(0,cellOf(clamp(x,4,WORLD-4),clamp(z,4,WORLD-4)),12);u=mkUnit(k,p,c<0?x:cx(c),c<0?z:cz(c));u.y=u.py=0;u.a=u.pa=1.57;u.need=d.crew[1];u.nb=b}
  else{const fy=b.k==='factory';u=fy?spawnNear(k,p,b.x+b.w*CS/2+1.2,b.z+(G.R()-.5)*2):spawnNear(k,p,b.x+(d.mv===3?0:(G.R()-.5)*3),b.z+b.h*CS/2+1.5);if(fy)u.a=u.pa=u.ta=u.pta=0;if(d.mv===3){u.x=u.px=b.x+(b.k==='hangar'?1.9:0);u.z=u.pz=b.z}
    if(d.haul){u.o={t:'haul'}}else{if(d.mv===1)emit('launch',{x:u.x,z:u.z,u});const r=b.rally||{x:b.x+(G.R()-.5)*6,z:b.z+b.h*CS/2+7};orderMove([u],r.x+(G.R()-.5)*4,r.z+(G.R()-.5)*4,true)}}
  emit('door',{x:b.x,z:b.z,b});p.made++;if(p.human)emit('made',{k,to:p.i});return true;}
const PARK=.95; // jets stand at an angle, so noses and tails do not touch
function setPad(u){const bs=G.blds.filter(b=>b.p===u.p&&b.k==='aero'&&b.done>=1);
  for(const b of bs)for(let s=0;s<padsOf(b);s++)if(!G.units.some(o=>o!==u&&!o.dead&&o.home===b&&o.pad===s)){u.home=b;u.pad=s;if(!u.fly){[u.x,u.z]=padPos(b,s);u.px=u.x;u.pz=u.z;u.a=u.pa=PARK}return true}
  u.home=null;return false;}
// parking: two rows of 3, 4 or 5 places by level. [aircraft we have, aircraft we have room for]
const padsOf=b=>4+2*Math.min(3,b.lvl||1);
function airRoom(p,k){let n=0,m=0;for(const b of G.blds)if(b.p===p&&b.k===k&&b.done>=1)m+=padsOf(b);for(const u of G.units)if(u.p===p&&u.d.mv===3&&u.d.bld===k&&!u.dead)n++;return[n,m]}
const padPos=(b,s)=>{const c=padsOf(b)/2,q=[4,3,2.45][c-3];return[b.x-.25*(c-3)+(s%c-(c-1)/2)*q,b.z-1.7+(s/c|0)*4.2]};

function haul(u,dt){const p=u.p;
  if(u.back){ // carrying a load home
    if(!u.ref||u.ref.gone||u.ref.p!==p||(G.tick+u.id)%45===0){let b=null,bd=1e9;const R=G.blds.filter(r=>r.p===p&&r.done>=1&&r.d.takes&&r.d.takes.includes(u.res));u.rl=R.reduce((m,r)=>Math.max(m,LVL(r)),1);for(const r of R.length?G.blds:[])if(r.p===p&&r.done>=1&&(r.d.store||r.d.takes&&r.d.takes.includes(u.res))){const d=hyp(r.x-u.x,r.z-u.z);if(d<bd){bd=d;b=r}}u.ref=b;if(!b){u.moving=0;return}}
    if(edist(u,u.ref)<2.6){u.moving=0;u.wt=(u.wt||0)+dt;if(u.wt>1){p.res[u.res]+=u.load*(u.ref.d.store?u.rl:LVL(u.ref))*(p.human?1:.5+.5*p.diff);u.ref.actT=G.t;if(u.ref.d.store)emit('door',{x:u.ref.x,z:u.ref.z,b:u.ref});u.load=0;u.back=0;u.wt=0;u.los=undefined;if(u.wish&&G.nodes.some(n=>n.k===u.wish&&n.amt>0&&knows(p,n))){u.want=u.wish;u.wish=null;u.job=null}}}
    else go(u,{x:u.ref.x,z:u.ref.z,key:'b'+u.ref.id,b:u.ref},dt);
  }else{
    if(!u.job||u.job.amt<=0){u.job=pickNode(u);if(!u.job){if(u.load>0)u.back=1;u.moving=0;return}}
    const n=u.job;
    if(hyp(n.x-u.x,n.z-u.z)<4.4+(u.id%3)*.4){u.moving=0;u.res=n.k;n.actT=G.t;const g=Math.min(dt*(u.d.haul>100?28:18),n.amt,haulCap(u)-u.load);u.load+=g;n.amt-=n.k==='ura'||n.k==='rem'?g*.5:g; // rich ore: these deposits last twice as long
     if(u.load>=haulCap(u)-.01||n.amt<=0){u.back=1;u.ref=null;u.los=undefined}}
    else go(u,{x:n.x,z:n.z,key:'n'+n.id},dt);
  }}
// trucks only know what their side has seen. The nearest metal and oil to headquarters are on the survey maps from the start
const knows=(p,n)=>n.home===p.i||(p.human?visOf(p)[cellOf(n.x,n.z)]>0:!!p.ai&&!!p.ai.last&&p.ai.last[clamp(n.z/IC|0,0,IG-1)*IG+clamp(n.x/IC|0,0,IG-1)]>-900);
function survey(){for(const p of G.players)for(const k of['met','oil']){let b=null,bd=1e9;for(const n of G.nodes)if(n.k===k&&n.home===undefined){const d=hyp(n.x-p.bx,n.z-p.bz);if(d<bd){bd=d;b=n}}if(!b)continue;b.home=p.i;if(p.human)for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++)if(hyp(i,j)<6.4){const c=cellOf(b.x+i*CS,b.z+j*CS);const v=visOf(p);if(!v[c])v[c]=1}}}
function pickNode(u){const p=u.p,ok={},K={};if(u.pkT>G.t)return null;for(const n of G.nodes)if(n.amt>0&&knows(p,n))K[n.k]=1;const all={};for(const b of G.blds)if(b.p===p&&b.d.takes)for(const r of b.d.takes){all[r]=1;if(K[r])ok[r]=1}
  if(u.want&&all[u.want]&&!ok[u.want])u.wish=u.want; // go back to this once some is found
  let want=u.want;if(!want||!ok[want]){const c={oil:0,ura:0,met:0,rem:0};for(const o of G.units)if(o.p===p&&o.d.haul&&o.want)c[o.want]++;
    c.met*=.6;c.oil*=.9;let b=1e9;want=null;for(const r of['met','oil','ura','rem'])if(ok[r]&&c[r]<b&&(r==='met'||r==='oil'||p.ai.rich||c.met>1&&(c.oil>1||!ok.oil))){b=c[r];want=r}if(!want)for(const r in ok){want=r;break}if(!want){u.pkT=G.t+1;u.want=null;let r=null;for(const k in all)r=r||k;if(p.human&&r&&!(p.seekT>G.t)){p.seekT=G.t+75;say(p,'Trucks are waiting. Scout to find more '+RES[u.wish||r].n.toLowerCase(),u.x,u.z,'warn')}return null}}
  let best=null,bd=1e9;for(const n of G.nodes)if(n.k===want&&n.amt>0&&knows(p,n)){const d=hyp(n.x-(u.ref&&!u.ref.gone?u.ref.x:p.bx),n.z-(u.ref&&!u.ref.gone?u.ref.z:p.bz));if(d<bd){bd=d;best=n}}
  if(best)u.want=want;else u.want=null;return best;}

/* ---------- movement ---------- */
// collision shapes: a capsule along the hull. [half length, half width]; soldiers are circles
const HULL={ltruck:[1.55,.76],htruck:[2,.88],humvee:[1.5,.7],apc:[1.75,.78],mgtank:[1.5,.82],light:[1.6,.83],medium:[1.9,1],heavy:[2.3,1.3],arty:[1.95,.97],laa:[1.5,.68],haa:[1.8,.94],sam:[1.95,.83],
  qdrone:[.5,.5],uav:[2.4,2.4],auav:[2.4,2.4],lheli:[2.1,2.1],heli:[2.7,2.7],hheli:[2.7,2.7],rescue:[2.7,2.7],rboat:[2,.85],theli:[2.7,2.7],cheli:[3.6,2.4],tplane:[3.5,3.5],inter:[2.4,2],fight:[2.2,1.9],hfight:[2.7,2.2],gunship:[3.5,3.5],bomber:[3.2,3.2],sbomb:[3.3,3.3],patrol:[1.9,.8],lcraft:[3.5,1.42],cutter:[3.9,1.12],destro:[5.5,1.38]};
for(const k in UNITS){const d=UNITS[k],h=HULL[k]||[d.r,d.r];d.hl=h[0];d.hw=h[1];d.mass=d.cat==='inf'?1:d.mv===3?h[0]*3:d.arm==='ship'?h[0]*12:h[0]*h[1]*6}
const REACH={0:2.4,1:4.5,2:4.5,3:3.7};
// contact between two hulls: HIT[0..1] points from o to u, HIT[2] is the distance between the centre lines
const HIT=[1,0,0],cl1=v=>v<-1?-1:v>1?1:v;
function contact(u,o){const a=u.d.hl-u.d.hw,b=o.d.hl-o.d.hw,rx=u.x-o.x,rz=u.z-o.z;let px=rx,pz=rz;
  if(a>.01||b>.01){const ux=DM.cos(u.a)*a,uz=DM.sin(u.a)*a,ox=DM.cos(o.a)*b,oz=DM.sin(o.a)*b,A=a*a||1e-6,E=b*b||1e-6,B=ux*ox+uz*oz,c=ux*rx+uz*rz,f=ox*rx+oz*rz,D=A*E-B*B;
    let s=D>1e-4?cl1((B*f-c*E)/D):0,t=(B*s+f)/E;if(t<-1||t>1){t=cl1(t);s=cl1((B*t-c)/A)}if(a<=.01)s=0;if(b<=.01)t=0;px=rx+ux*s-ox*t;pz=rz+uz*s-oz*t}
  let l=hyp(px,pz);HIT[2]=l;if(l<.03){px=rx;pz=rz;l=hyp(px,pz);if(l<.03){px=DM.cos(u.id);pz=DM.sin(u.id);l=1}}HIT[0]=px/l;HIT[1]=pz/l;return HIT[2]}
// soldiers may touch what they board, treat, rescue or mine
const linked=(u,o)=>u.o.e===o&&(u.o.t!=='atk'||u.d.c4)||o.o.e===u&&(o.o.t!=='atk'||o.d.c4);
// look ahead: follow the unit in front, pass slow or parked ones, keep to one side when meeting head-on, give way at crossings
function steer(u,dx,dz,s,dd){const d=u.d,air=d.mv===3,look=(d.arm==='ship'?6:1.4)+s*.8,R=d.hl+look+REACH[d.mv],mx=u.x+dx*R*.5,mz=u.z+dz*R*.5,h=R*.5+1,U=G.units,ly=air?1:0;let k=1,best=1e9,ang=0;
  const a=clamp((mx-h)/HS|0,0,HN-1),b=clamp((mx+h)/HS|0,0,HN-1),c=clamp((mz-h)/HS|0,0,HN-1),e=clamp((mz+h)/HS|0,0,HN-1);
  for(let j=c;j<=e;j++)for(let i=a;i<=b;i++)for(let n=hHead[j*HN+i];n>=0;n=hNext[n]){if(HA[n]!==ly)continue;const rx=HX[n]-u.x,rz=HZ[n]-u.z,f=rx*dx+rz*dz,z=HL_[n];if(f<=0||f>dd+z||f-d.hl-z>look)continue;const l=rz*dx-rx*dz;if(l>d.hw+z+.15||l<-d.hw-z-.15)continue;const o=U[n];if(o===u||o.dead||ly&&Math.abs(o.y-u.y)>2||o===u.tg)continue;const q=o.d.hl-o.d.hw,ca=DM.cos(o.a),sa=DM.sin(o.a),w=d.hw+o.d.hw+Math.abs(sa*dx-ca*dz)*q+.15,gap=f-d.hl-o.d.hw-Math.abs(ca*dx+sa*dz)*q;
    if(Math.abs(l)>w||gap>look||u.o.F&&u.o.F===o.o.F||linked(u,o))continue;
    if(o.moving){const vx=o.vx||0,vz=o.vz||0,v=hyp(vx,vz),rv=vx*dx+vz*dz;
      if(rv>v*.5&&rv>s*.7){if(gap<.9)k=Math.min(k,Math.max(.25,rv/s*(gap<.3?.8:1)));continue}
      if(Math.abs(rv)<v*.5){if(o.d.mass>d.mass*1.2||o.d.mass>d.mass*.8&&o.id>u.id)k=Math.min(k,Math.max(.3,.35+gap/look*.6));continue}}
    else if(o.p===u.p&&o.d.mass*3<d.mass&&o.o.t==='idle')continue; // they will step aside
    if(gap<best){best=gap;const side=o.moving&&Math.abs(l)<w*.7?-1:l>0?-1:l<0?1:u.id&1?1:-1;ang=side*Math.min(1.15,DM.atan2(w-l*-side,Math.max(gap+d.hl*.5,.8)))}}
  if(ang&&!air){const p=d.hl+1.4,mv=depthOf(d.nv,cellOf(u.x,u.z)),free=t=>{const C=DM.cos(t),S=DM.sin(t);return passable(mv,cellOf(clamp(u.x+(dx*C-dz*S)*p,1,WORLD-1),clamp(u.z+(dx*S+dz*C)*p,1,WORLD-1)))};if(!free(ang)){if(free(-ang))ang=-ang;else{ang=0;k=Math.min(k,.5)}}}
  u.avA=ang;u.avK=k}
function go(u,g,dt){let[dx,dz,dd]=heading(u,g);u.moving=1;let s=u.sp;if(u.arm==='inf'&&u.pm!=='auto'&&u.pose)s*=u.pose===2&&!(G.T[cellOf(u.x,u.z)]===1)?.35:u.pose===1?.65:1;
  const pc=u.o.t==='form'?u.fp:u.pace;if(pc&&s>pc&&!u.dash)s=pc;if(u.dash)s*=1.2;
  if((G.tick+u.id)%(G.units.length>500?5:3)===0)steer(u,dx,dz,s,dd);if(u.avA){const C=DM.cos(u.avA),S=DM.sin(u.avA),x=dx*C-dz*S;dz=dx*S+dz*C;dx=x}u.ws=u.d.ac?Math.min(s,(G.tick-u.gk>2?0:u.gv)+u.d.ac*dt):s;s*=u.sq>.4?1:u.avK;
  const want=DM.atan2(dz,dx),turn=u.d.tr||(u.arm==='inf'?14:u.arm==='ship'?clamp(3.1/u.d.hl,.6,1.7):4.5),da=angd(u.a,want);u.a+=clamp(da,-turn*dt,turn*dt);
  if(u.arm!=='inf'){const k=Math.max(0,DM.cos(da));s*=u.arm==='ship'?.35+.65*k:.15+.85*k}
  if(u.d.mv===0&&G.hw[cellOf(u.x,u.z)])s*=1.25;
  if(u.arm==='ship'){const ac=u.sp/(u.d.hl*.8);if(!g.b)s=Math.min(s,Math.sqrt(3.2*ac*dd)+.5);u.sv+=clamp(s-u.sv,-1.6*ac*dt,ac*dt);s=u.sv}else if(dd<1.5&&!g.b)s*=Math.max(.35,dd/1.5);
  if(u.d.ac){s=u.gv=Math.min(s,(G.tick-u.gk>2?0:u.gv)+u.d.ac*dt);u.gk=G.tick;u.mvT=G.t} // engines need a moment to pull away
  const mx=u.arm==='inf'||u.d.mv===3?dx:DM.cos(u.a)*.6+dx*.4,mz=u.arm==='inf'||u.d.mv===3?dz:DM.sin(u.a)*.6+dz*.4;
  u.vx=mx*s;u.vz=mz*s;return dd;}
function physics(u,dt){if(u.need)return;if(u.apron){if(u.o.t==='report')return;u.apron=0}const d=u.d,pl=!!d.plane;if(pl&&(u.fly<1||u.y<3))return;if(!u.moving&&!u.sq&&u.sv<=0&&u.wake<G.tick&&(G.tick+u.id)%3)return;let vx=u.moving?u.vx||0:0,vz=u.moving?u.vz||0:0;if(!u.moving&&u.sv>0){u.sv=Math.max(0,u.sv-1.6*u.sp/(d.hl*.8)*dt);vx=DM.cos(u.a)*u.sv;vz=DM.sin(u.a)*u.sv}
  // hulls are solid: whoever is lighter gives way, and nobody drives on into the one in front
  let sx=0,sz=0;const air=d.mv===3,big=!d.mv&&d.hw>.6,R=d.hl+(air?3.7:REACH[d.mv]),want=hyp(vx,vz);
  const a=clamp((u.x-R)/HS|0,0,HN-1),b=clamp((u.x+R)/HS|0,0,HN-1),c=clamp((u.z-R)/HS|0,0,HN-1),e=clamp((u.z+R)/HS|0,0,HN-1),U=G.units;
  for(let j=c;j<=e;j++)for(let i=a;i<=b;i++)for(let k=hHead[j*HN+i];k>=0;k=hNext[k]){if(k===u.ix||HA[k]>0!==air)continue;const X=u.x-HX[k],Z=u.z-HZ[k],far=d.hl+HL_[k]+(big?.52:.1);if(X*X+Z*Z>far*far)continue;const o=U[k];if(o===u||o.dead||air&&(Math.abs(u.y-o.y)>2||o.d.plane&&!o.fly)||linked(u,o))continue;
    const min=(d.hw+o.d.hw+(big&&o.d.hw>.6?.5:.08))*(1-.25*Math.max(u.sq,o.sq)),l=contact(u,o);if(l>=min)continue;o.wake=G.tick+4;const nx=HIT[0],nz=HIT[1],mine_=o.p===u.p;
    let sh=o.d.mass/(d.mass+o.d.mass);if(mine_&&o.moving!==u.moving)sh=u.moving?sh*.6:1-(1-sh)*.6;
    const pen=(min-l)*sh;sx+=nx*pen;sz+=nz*pen;const v=vx*nx+vz*nz;if(v<0){const q=v*(mine_?Math.min(1,sh*1.3):1);vx-=nx*q;vz-=nz*q}}
  if(pl){const m=hyp(sx,sz),q=m>.2?.2/m:1;u.x+=sx*q;u.z+=sz*q;return}if(!want&&!sx&&!sz&&!u.sq&&!u.moving&&(air||passable(d.nv,cellOf(u.x,u.z)))){u.px0=u.x;u.pz0=u.z;if(!u.arm||u.arm==='inf'||air)return}
  // a jam that will not clear: squeeze past each other for a moment rather than stand there forever
  if(u.moving&&u.ws>.8&&!air){const adv=hyp(u.x-u.px0,u.z-u.pz0);if(adv<u.ws*dt*.2)u.sq=Math.min(u.tg?.3:1,u.sq+(u.jam=Math.min(2.5,(u.jam||0)+dt))*.02*(u.jam>1.6));else{u.jam=Math.max(0,u.jam-dt*.7);if(!u.jam)u.sq=Math.max(0,u.sq-dt)}}else if(u.sq>0)u.sq=Math.max(0,u.sq-dt);u.px0=u.x;u.pz0=u.z;
  if(!air&&d.mv!==1){const b=G.bg[cellOf(u.x,u.z)];if(b&&b.d.soft&&b.done>=1){let k=1;if(b.k==='trench')k=u.arm==='inf'?.8:.4;else if(u.arm==='inf'){k=b.p===u.p?.65:.25;if(b.p!==u.p&&u.moving&&(G.tick+u.id)%8===0)hurt(u,2.4,b)}else{k=.7;if(b.p!==u.p)hurt(b,dt*(u.arm==='heavy'?500:150),u)}vx*=k;vz*=k}}
  if(big&&G.wb[cellOf(u.x,u.z)]){const X=-DM.sin(u.a),Z=DM.cos(u.a);for(const f of[-.6,.6])for(const q of[-1,1]){const x=u.x+DM.cos(u.a)*d.hl*f+X*q*d.hw,z=u.z+DM.sin(u.a)*d.hl*f+Z*q*d.hw,b=G.bg[cellOf(clamp(x,1,WORLD-1),clamp(z,1,WORLD-1))];if(b&&!b.d.soft&&!b.bridge&&!b.d.gate){sx-=X*q*.07;sz-=Z*q*.07}}} // keep the flanks off the house walls
  const sm=hyp(sx,sz),mxs=u.moving?.45:.3;if(sm>mxs){sx*=mxs/sm;sz*=mxs/sm}
  let nx=u.x+vx*dt+sx*.85,nz=u.z+vz*dt+sz*.85;nx=clamp(nx,1,WORLD-1);nz=clamp(nz,1,WORLD-1);
  if(air){u.x=nx;u.z=nz;HX[u.ix]=nx;HZ[u.ix]=nz;return}
  const mv=depthOf(d.nv,cellOf(u.x,u.z)),ok=(x,z)=>{const c=cellOf(x,z);if(!passable(mv,c))return false;const g=shut(u,c);if(g&&!shut(u,cellOf(u.x,u.z))){if(canHit(u,g)){u.gb=g;u.gbT=G.t+2}return false}return true};
  if(ok(nx,nz)){u.x=nx;u.z=nz}else if(ok(nx,u.z))u.x=nx;else if(ok(u.x,nz))u.z=nz;
  else{if(!passable(mv,cellOf(u.x,u.z)))unstick(u);}HX[u.ix]=u.x;HZ[u.ix]=u.z;
  if(u.moving&&u.noway){const bl=G.bg[cellOf(u.x+vx*.35,u.z+vz*.35)];if(bl&&bl.p&&bl.p!==u.p&&!bl.d.soft&&canHit(u,bl)){u.gb=bl;u.gbT=G.t+2}}
}

/* ---------- combat ---------- */
function seenBy(p,e){if(e.isB)return true;const r=hid(e);if(!r)return true;let s=false;around(e.x,e.z,r,u=>{if(u.p===p)s=true});if(!s&&!e.d.stealth)for(const b of G.mil)if(b.p===p&&b.d.gun&&hyp(b.x-e.x,b.z-e.z)<r+1){s=true;break}return s||G.t-(e.shotT??-9)<2;}
function acquire(u,r){let best=null,bs=-1;const w=DMG[u.d.wh||u.d.w];
  around(u.x,u.z,r,e=>{if(e.p===u.p||!canHit(u,e)||shielded(e))return;const d=edist(u,e);if(d>r)return;if(u.d.min&&d<u.d.min)return;if((e.d.stealth||e.sneak)&&!seenBy(u.p,e))return;
    const v=w[armOf(e)]*(e.d.dmg?2:1)*(1.6-d/r)*(1.3-.3*e.hp/e.max);if(v>bs){bs=v;best=e}});
  if(best)return best;
  if(u.d.hit.includes('g')){let bd=r;for(const b of G.mil){if(b.gone||b.p===u.p||Math.abs(b.x-u.x)>r+6||Math.abs(b.z-u.z)>r+6)continue;const d=edist(u,b)-(b.d.gun?6:0);if(d<bd&&edist(u,b)<=r&&!(u.d.min&&d<u.d.min)){bd=d;best=b}}}
  return best;}
function fire(u,e,isB){const d=u.d,w=d.wh||d.w,dmg=(isB?d.dmg*(1+.25*(u.lvl-1)):u.dmg*(hAt(u.x,u.z)-hAt(e.x,e.z)>1.3&&u.d.mv!==3&&!isAir(e)?1.15:1)*(u.st==='push'&&!d.tur&&(u.o.t==='amove'||u.o.t==='form'&&!u.o.F.done)?.65:1)),n=d.twin?2:1,h=isB?2.2:u.d.mv===3?u.y:u.perch?4.6:u.arm==='inf'?[1.2,.9,.36][u.pose]:u.arm==='ship'?1.8:1.5,ta=isB||d.tur?u.ta:u.a,gx=d.gx,len=gx?gx[1]:isB?1.4:d.mv===3?(w==='rocket'?.2:w==='he'?d.plane?0:.65*d.r:d.r*.8):d.r*(d.tur?1.5:1),pyl=!isB&&d.mv===3&&w==='rocket'?(u.sd=-u.sd)*d.r*.65:0,stick=!isB&&d.plane&&w==='he'?(d.ammo-u.ammo-(d.ammo-1)/2)*1.2:0,ux=gx?u.x+DM.cos(u.a)*gx[0]:u.x,uz=gx?u.z+DM.sin(u.a)*gx[0]:u.z;
  u.shotT=G.t;const ex=stick?e.x+DM.cos(u.a)*stick:e.x,ez=stick?e.z+DM.sin(u.a)*stick:e.z,ey=(e.y||0)+(e.isB?1:e.pose===2?.25:.7);
  for(let i=0;i<n;i++){const o=n>1?(i-.5)*.9:pyl,x=ux+DM.cos(ta)*len-DM.sin(ta)*o,z=uz+DM.sin(ta)*len+DM.cos(ta)*o;
    if(w==='mg'||w==='snipe'||w==='flak'){emit('trace',{x,y:h,z,tx:ex+(G.R()-.5)*.8,ty:ey,tz:ez+(G.R()-.5)*.8,k:w,u});hurt(e,dmg*DMG[w][armOf(e)]*(.85+G.R()*.3),u)}
    else{const dist=hyp(ex-x,ez-z),sp=w==='rocket'?d.plane?52:24:d.arc?20:42,bomb=d.plane&&w==='he';emit('muzzle',{x,y:h,z,a:ta,k:w,u});
      G.shots.push({x,y:h,z,sx:x,sy:h,sz:z,tx:ex,ty:ey,tz:ez,e,t:0,T:bomb?.45+h*.05:Math.max(.08,dist/sp),dmg,w,spl:d.spl||0,arc:bomb?h*.2:d.arc?dist*.28:w==='he'?1.8:0,by:u,k:bomb?'bomb':w})}}}
// a shell that comes in over the engine deck: thin armor there
const rear=s=>{const e=s.e;if(s.spl||e.isB||e.arm!=='heavy'||e.d.mv||!(e.hp>0)||e.gone)return 0;const x=s.tx-s.sx,z=s.tz-s.sz;return x*DM.cos(e.a)+z*DM.sin(e.a)>.6*hyp(x,z)?1:0};
// flares: a helicopter or big slow aircraft fools one missile per flare. Interceptors, missile vehicles and missile sites are not fooled; flak, machine guns and a volley of missiles still get through
const DECOY={hp:0,gone:1,dead:1};
function flare(s){const e=s.e;s.fl=1;if(!e.flr||s.by.k==='inter'||s.by.k==='sam'||s.by.k==='samsite'||!isAir(e)||e.dead)return;e.flr--;e.flX=0;emit('flare',{x:e.x,y:e.y,z:e.z,a:e.a,u:e});s.sx=s.x;s.sy=s.y;s.sz=s.z;const a=e.a+(e.flr%2?2.4:-2.4);s.tx=e.x+DM.cos(a)*5;s.tz=e.z+DM.sin(a)*5;s.ty=Math.max(2.6,e.y-2.5);s.t=0;s.T=.45;s.arc=0;s.e=DECOY}
function stepShots(dt){const S=G.shots;for(let i=S.length-1;i>=0;i--){const s=S[i];s.t+=dt;if(!s.fl&&s.w==='rocket'&&!s.spl&&s.e.flr&&s.t/s.T>.5&&s.t<s.T)flare(s);const f=Math.min(1,s.t/s.T);if(!s.spl&&s.e.hp>0&&!s.e.gone){s.tx=s.e.x;s.tz=s.e.z;s.ty=(s.e.y||0)+.8}
    s.x=s.sx+(s.tx-s.sx)*f;s.z=s.sz+(s.tz-s.sz)*f;s.y=s.sy+(s.ty-s.sy)*f+DM.sin(f*Math.PI)*s.arc;
    if(f>=1){S[i]=S[S.length-1];S.pop();const bk=rear(s);emit('hit',{x:s.x,y:s.y,z:s.z,s:s.spl?s.spl*.4:.5,k:s.w,rear:bk});
      if(s.spl>=2&&s.y<2.5)pit(s.x,s.z);
      if(s.spl){around(s.x,s.z,s.spl+2,e=>{if(isAir(e))return;const d=edist({x:s.x,z:s.z},e);if(d<s.spl&&(e.p!==s.by.p))hurt(e,s.dmg*DMG[s.w][armOf(e)]*(1-.6*d/s.spl),s.by)});
        const L=[...G.bridges],R=Math.ceil((s.spl+2)/CS),X=s.x/CS|0,Y=s.z/CS|0,Q=new Set();for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++)if(X+i>=0&&Y+j>=0&&X+i<N&&Y+j<N){const b=G.bg[(Y+j)*N+X+i];if(b&&!Q.has(b)){Q.add(b);L.push(b)}}for(let i=0;i<L.length;i++){const b=L[i];if(Math.abs(b.x-s.x)>s.spl+(b.bridge?60:7)||Math.abs(b.z-s.z)>s.spl+(b.bridge?60:7))continue;if(b.hp>0&&b.p!==s.by.p&&!(b.bridge&&s.e!==b)){const d=edist({x:s.x,z:s.z},b);if(d<s.spl*.7)hurt(b,s.dmg*DMG[s.w].bld*(b.d.civ&&s.e!==b?.25:1)*(1-.5*d/s.spl),s.by)}}}
      else if(s.e.hp>0&&!s.e.gone)hurt(s.e,s.dmg*(s.e.d.plane&&isAir(s.e)&&s.by.d.mv===3&&!s.by.d.plane?.4:1)*DMG[s.w][armOf(s.e)]*(bk?1.25:1),s.by)}}}
const alive=e=>e&&!e.gone&&!e.dead&&e.hp>0;
function engage(u,dt,chase){ // aim at u.tg, shoot when able; returns true while busy
  const e=u.tg;if(!alive(e)||e.p===u.p||!canHit(u,e)){u.tg=null;return false}
  const d=edist(u,e),want=DM.atan2(e.z-u.z,e.x-u.x);
  if(d<=u.rng&&!(u.d.min&&d<u.d.min)){
    let off;if(u.d.tur){const da=angd(u.ta,want);const w=(u.d.tt||3.6)*dt;u.ta+=clamp(da,-w,w);off=Math.abs(da)}else{const da=angd(u.a,want),w=(u.d.su?1.8:7)*dt;if(!u.moving)u.a+=clamp(da,-w,w);off=u.d.mv===3?0:Math.abs(da)}
    const ps=u.st==='push'&&!u.d.tur;if(u.cd<=0&&(off<.25||ps)&&!(u.d.su&&G.t-u.mvT<u.d.su)&&(u.d.tur||!u.moving||u.d.mv===3||ps)){fire(u,e);u.cd=u.d.cd*(.92+G.R()*.16)}
    return true}
  if(chase){go(u,e.isB?{x:e.x,z:e.z,key:'b'+e.id,b:e}:{x:e.x,z:e.z,key:'c'+cellOf(e.x,e.z)},dt);return true}
  u.tg=null;return false;}

// medics, engineers and boat crews look after whoever and whatever is hurt around their post, then walk back to it
const AID_R=24,tends=(u,e,on)=>{const h=u.d.heal;return e!==u&&e.p===u.p&&e.hp>0&&e.hp<e.max*(on?.9999:.985)&&!e.gone&&!e.dead&&(e.isB?h==='veh'&&e.done>=1:!e.boarded&&!e.perch&&(h==='inf'?e.arm==='inf':h==='ship'?e.arm==='ship':e.arm!=='inf'&&e.arm!=='air'&&e.arm!=='ship'))};
function patient(u,x,z){let best=null,bs=1e9;const tr=e=>{if(!tends(u,e))return;const q=hyp(e.x-x,e.z-z)-(e.isB?e.w*CS/2:0);if(q>AID_R||u.d.heal!=='inf'&&G.t-(e.hitT||-99)<3)return; // nobody welds under fire
    if(!e.isB&&e.aid&&e.aid!==u&&!e.aid.dead&&e.aid.o.t==='aid'&&e.aid.o.e===e)return;const v=e.hp/e.max+q/AID_R*.5+hyp(e.x-u.x,e.z-u.z)/AID_R*.35+(e.d.wall?.6:0);if(v<bs){bs=v;best=e}};
  around(x,z,AID_R,tr);if(u.d.heal==='veh')for(const b of G.blds)if(b.p===u.p&&b.hp<b.max)tr(b);return best}
function tend(u,dt){const o=u.o;if(!tends(u,o.e,1)||hyp(o.e.x-o.hx,o.e.z-o.hz)>AID_R*1.35+(o.e.isB?6:0)||o.bad>4){const n=o.bad>4?null:patient(u,o.hx,o.hz);if(n){o.e=n;n.aid=u;o.c=undefined;o.w=0}else{if(hyp(u.x-o.hx,u.z-o.hz)>2)orderMove([u],o.hx,o.hz);else u.o={t:'idle'};u.aidT=G.t+(o.bad>4?12:1);return}}
  const e=o.e;if((e.isB?edist(u,e):hyp(e.x-u.x,e.z-u.z)-e.d.r)<(e.isB?2.2:1.5)){o.bad=o.w=0;u.a=DM.atan2(e.z-u.z,e.x-u.x);e.hp=Math.min(e.max,e.hp+dt*(e.isB?24:e.arm==='inf'?9:18));if((G.tick+u.id)%12===0)emit('heal',e.isB?{x:u.x,z:u.z,y:1.2,u}:{x:e.x,z:e.z,y:1,u});return}
  if(e.isB)go(u,{x:e.x,z:e.z,key:'b'+e.id,b:e},dt);else{if(o.c===undefined||hyp(cx(o.c)-e.x,cz(o.c)-e.z)>1.6){o.c=nearPass(u.d.nv,cellOf(e.x,e.z),4);if(o.c<0){o.bad=9;return}}go(u,hyp(e.x-u.x,e.z-u.z)<3.5?{x:e.x,z:e.z,key:'c'+o.c}:{x:cx(o.c),z:cz(o.c),key:'c'+o.c},dt)}
  o.w=(o.w||0)+dt;if(u.noway)o.bad=(o.bad||0)+dt;if(o.w>22)o.bad=9}
function think(u,dt){const o=u.o,d=u.d;u.moving=0;if(u.cd>0)u.cd-=dt;
  if(u.para)return falling(u,dt);
  if(u.need){u.o={t:'idle'};u.tg=null;u.y=0;u.fly=0;if(u.home&&!u.home.gone){const[x,z]=padPos(u.home,u.pad);u.x=x;u.z=z}else if(d.plane)setPad(u);return}
  if(u.val&&!u.adrift&&(G.tick+u.id)%10===0){let foe=null,own=0;around(u.x,u.z,7,e=>{if(e===u||e.arm!=='inf'||e.para)return;if(e.p===u.p){if(!e.val)own=1}else if(e.d.dmg&&hyp(e.x-u.x,e.z-u.z)<2.4)foe=e});if(foe&&!own){u.dead=1;u.p.pop--;say(u.p,'Our pilot has been captured',u.x,u.z,'warn');say(foe.p,'We captured an enemy pilot',u.x,u.z,'ready');return}}
  if(u.adrift){const c=cellOf(u.x,u.z);if(G.T[c]!==1||G.gp[c]){u.adrift=0;u.o={t:'idle'};if(u.val&&!u.p.human)goHome(u);return} // reached land
    u.hp-=u.max*.0055*dt;if(u.hp<=0){kill(u,null);return}if((G.tick+u.id)%30===0||u.sw===undefined)u.sw=nearPass(0,c,7);if(u.sw>=0){const x=cx(u.sw)-u.x,z=cz(u.sw)-u.z,l=hyp(x,z)||1;u.a=DM.atan2(z,x);u.x+=x/l*.8*dt;u.z+=z/l*.8*dt;u.moving=1}return}
  if(d.plane)return plane(u,dt);
  if(d.flr&&u.flr<d.flr&&(u.flX+=dt)>=FLARE_T){u.flX=0;u.flr++}
  const slow=(G.tick+u.id)%8===0;
  if(d.heal&&(G.tick+u.id)%5===0){const h=dt*5*(d.heal==='inf'?11:16);let best=null,b=1;around(u.x,u.z,6.5,e=>{if(e.p===u.p&&e!==u&&(d.heal==='inf'?e.arm==='inf':d.heal==='ship'?e.arm==='ship':e.arm!=='inf'&&e.arm!=='air')&&e.hp<e.max&&e.hp/e.max<b){b=e.hp/e.max;best=e}});
    if(!best&&d.heal==='veh')for(const e of G.blds)if(e.p===u.p&&e.hp<e.max&&e.done>=1&&Math.abs(e.x-u.x)<12&&edist(u,e)<3){best=e;break}
    if(best){best.hp=Math.min(best.max,best.hp+h);if(G.tick%3===0)emit('heal',{x:best.x,z:best.z,y:best.isB?3:1,u})}}
  if(u.life&&G.t>u.life){const h=alive(u.home)?u.home:null;if(!h||G.t>u.life+20||hyp(h.x-u.x,h.z-u.z)<1.6){u.dead=1;u.p.pop--;return}go(u,{x:h.x,z:h.z,key:''},dt);u.y+=clamp(1.4-u.y,-2*dt,2*dt)*(hyp(h.x-u.x,h.z-u.z)<7?1:0);return}
  if(d.mv===3){const low=d.carry&&!d.orbit&&(u.landT>G.t||u.drop);u.y+=clamp((low?.35:u.hov>G.t?2.8:d.alt)-u.y,-5*dt,4*dt);if(u.drop){if(!u.cargo.length)u.drop=0;else if(u.y<.8){u.drop=0;unload(u);u.landT=G.t+.6;if(u.back2){const b=u.back2;u.back2=null;if(!u.cargo.length)orderMove([u],b[0],b[1])}}return}
    const E=d.orbit&&d.dmg&&o.t!=='move'&&(o.t==='atk'?o.e:u.tg),ring=E&&alive(E)&&E.p!==u.p&&edist(u,E)<u.rng+1; // armed drones and gunships never hover: they fire while flying round the target
    if(d.orbit&&(o.t==='idle'||ring)){if(d.dmg){if(o.t==='atk')u.tg=o.e;else if(slow&&!alive(u.tg))u.tg=acquire(u,u.rng);if(u.tg)engage(u,dt,false)}if(u.ax===undefined){u.ax=u.x+DM.cos(u.a+1.57)*d.orbit;u.az=u.z+DM.sin(u.a+1.57)*d.orbit}
      const t=u.tg&&alive(u.tg)?u.tg:{x:u.ax,z:u.az},dx=u.x-t.x,dz=u.z-t.z,l=hyp(dx,dz)||1,off=clamp((d.orbit-l)/d.orbit,-.9,.9),a=DM.atan2(dz,dx)+Math.PI/2-off*1.1,da=angd(u.a,a);u.a+=clamp(da,-1.3*dt,1.3*dt);u.bank=clamp(da,-1,1)*1.3+.5;u.moving=1;u.vx=DM.cos(u.a)*u.sp*.8;u.vz=DM.sin(u.a)*u.sp*.8;return}
    if(d.orbit)u.bank=0}
  if(u.gb){if(!alive(u.gb)||G.t>u.gbT||o.t==='move'||o.t==='idle')u.gb=null;else if(edist(u,u.gb)<=u.rng){u.gbT=G.t+2;u.tg=u.gb;engage(u,dt,false);return}} // something is in the way: shoot it
  if(u.st!=='normal'&&(stance(u,dt,slow)||u.o!==o))return;
  if(u.arm==='inf'&&d.dmg&&d.mv===0&&(u.cs>=0||slow)&&takeCover(u,dt,slow))return;
  switch(u.o.t){
  case'form':return inForm(u,dt,slow);
  case'guard':case'recce':case'explore':case'snd':return task(u,dt,slow);
  case'haul':return haul(u,dt);
  case'atk':{const e=o.e;if(!alive(e)||e.p===u.p){halt(u);return}
    if(d.c4&&(e.isB||e.arm==='ship'&&d.mv===2)){if(edist(u,e)<1.8){u.wt=(u.wt||0)+dt;if(u.wt>1.6){u.wt=0;emit('boom',{x:e.x,z:e.z,y:0,s:1.6});hurt(e,(u.k==='spec'?260:220)*DMG.charge[e.arm]*.55,u)}}else go(u,e.isB?{x:e.x,z:e.z,key:'b'+e.id,b:e}:{x:e.x,z:e.z,key:'c'+cellOf(e.x,e.z)},dt);return}
    u.tg=e;if(d.min&&edist(u,e)<d.min){go(u,{x:u.x*2-e.x,z:u.z*2-e.z,key:'c'+cellOf(clamp(u.x*2-e.x,4,WORLD-4),clamp(u.z*2-e.z,4,WORLD-4))},dt);return}
    engage(u,dt,true);return}
  case'enter':{const e=o.e;if(!alive(e)||e.p===u.p){u.o={t:'idle'};return}
    if(edist(u,e)<1.7){if(u.k==='eng'){if(e.k==='hq'&&e.hp>e.max*.5){say(u.p,'Damage the headquarters below half before capturing it',e.x,e.z);u.o={t:'idle'};return}const old=e.p;if(e.cargo)for(const m of e.cargo.splice(0)){m.perch=0;m.x=m.px=e.x+(G.R()-.5)*3;m.z=m.pz=e.z+(G.R()-.5)*3;m.y=0;m.o={t:'idle'};m.tg=null;G.units.push(m);unstick(m)}e.p=u.p;e.rally=null;e.up=null;recount();say(u.p,e.d.n+' captured',e.x,e.z,'ready');if(old)say(old,e.d.n+' was captured',e.x,e.z,'warn')}
      else if(u.k==='pilot'){const L=G.units.filter(x=>x.home===e&&!x.fly&&!x.dead);u.dead=1;u.p.pop--;let n;if(L.length){n=L[0];n.p.pop--;n.p=u.p;n.need=0;n.p.pop++;n.home=null;n.fly=.02;n.o={t:'idle'};n.tg=null}else{n=spawnNear(e.k==='aero'?'fight':'heli',u.p,e.x,e.z);n.x=n.px=e.x;n.z=n.pz=e.z;if(n.d.plane)n.fly=.02}say(u.p,'We stole '+(/^[aeiou]/i.test(n.d.n)?'an ':'a ')+n.d.n.toLowerCase(),e.x,e.z,'ready');say(e.p,(/^[aeiou]/i.test(n.d.n)?'An ':'A ')+n.d.n.toLowerCase()+' was stolen from our '+e.d.n.toLowerCase(),e.x,e.z,'warn');return}
      else{const v=e.p;if(e.d.takes){let s=0;for(const r of e.d.takes){const x=v.res[r]*.45;v.res[r]-=x;u.p.res[r]+=x;s+=x}say(u.p,'Spy stole '+Math.round(s)+' from a refinery',e.x,e.z,'ready')}else if(e.k==='data'){u.p.reveal=G.t+60;v.offT=G.t+45;say(u.p,'Enemy network breached. The whole map is visible for a minute',null,null,'ready')}else{v.offT=G.t+40;say(u.p,'Enemy energy grid sabotaged for 40 seconds',e.x,e.z,'ready')}say(v,'A spy got into our '+e.d.n.toLowerCase(),e.x,e.z,'warn')}
      u.dead=1;u.p.pop--;return}
    go(u,{x:e.x,z:e.z,key:'b'+e.id,b:e},dt);return}
  case'home':{const e=o.e;if(!alive(e)||e.p!==u.p){u.o={t:'idle'};return}if(edist(u,e)<1.7){if(u.val){u.val=0;say(u.p,'Pilot home and ready to fly again',e.x,e.z,'ready')}u.o={t:'idle'};return}go(u,{x:e.x,z:e.z,key:'b'+e.id,b:e},dt);return}
  case'aid':return tend(u,dt);
  case'sar':return sar(u,dt);
  case'land':return beach(u,dt);
  case'para':return para(u,dt);
  case'extract':return extract(u,dt);
  case'report':if(alive(o.e)&&!o.e.isB)return runTo(u,dt);if(!alive(o.e)||G.t-o.T>4){u.o={t:'idle'};return}if(edist(u,o.e)>2.4)go(u,{x:o.e.x,z:o.e.z,key:'b'+o.e.id,b:o.e},dt);return;
  case'fix':{const e=o.e;if(e.gone||e.dead||e.hp>=e.max){u.o={t:'idle'};return}const dd=e.bridge&&e.hp<=0?bridgeEnd(u,e):null;
    if(edist(u,e)<(dd?3.4:2.4)){e.hp=Math.min(e.max,e.hp+dt*(e.bridge?130:26));if(G.tick%8===0)emit('heal',{x:u.x,z:u.z,y:1.2});if(e.bridge&&!e.up&&e.hp>0){e.fixing=(e.fixing||0)+dt;if(e.fixing<8){e.hp=0;}else{e.fixing=0;e.hp=e.max*.4;rebuildNav();say(u.p,'Bridge repaired',e.x,e.z,'ready')}}return}
    if(dd)go(u,{x:dd[0],z:dd[1],key:'c'+cellOf(...dd)},dt);else go(u,e.isB?{x:e.x,z:e.z,key:(e.bridge?'g':'b')+e.id,b:e}:{x:e.x,z:e.z,key:'c'+cellOf(e.x,e.z)},dt);return}
  case'board':{const e=o.e;if(!alive(e)||loadOf(e)+load1(u)>e.d.carry){u.o={t:'idle'};return}
    if(e.d.orbit){let b=null,bd=1e9;for(const x of G.blds)if(x.p===u.p&&x.k==='aero'&&x.done>=1){const d=hyp(x.x-u.x,x.z-u.z);if(d<bd){bd=d;b=x}}if(!b){u.o={t:'idle'};return}if(edist(u,b)<2.6){if(hyp(e.x-b.x,e.z-b.z)<70){e.cargo.push(u);u.boarded=1;u.tg=null;u.o={t:'idle'}}else{u.moving=0;if(e.o.t==='idle')orderMove([e],b.x,b.z)}}else go(u,{x:b.x,z:b.z,key:'b'+b.id,b},dt);return}if(e.d.mv===1)return boardBoat(u,e,dt);if(e.isB){if(edist(u,e)<1.6){e.cargo.push(u);u.boarded=1;u.perch=1;u.tg=null;u.x=u.px=e.x;u.z=u.pz=e.z;u.o={t:'idle'}}else go(u,{x:e.x,z:e.z,key:'b'+e.id,b:e},dt);return}if(edist(u,e)<9&&e.d.mv===3&&e.o.t==='idle')e.landT=G.t+1.2;if(edist(u,e)<1.6+u.d.r&&e.y<1.2){e.cargo.push(u);u.boarded=1;u.o={t:'idle'};return}go(u,{x:e.x,z:e.z,key:'c'+cellOf(e.x,e.z)},dt);return}
  case'move':case'amove':{if(o.tgt&&(!alive(o.tgt)||o.tgt.p===u.p)){halt(u);return}
    if(d.dmg&&!u.scout&&!quiet(u)){const S=u.st,ex=S==='aggr'?11:S==='hold'||S==='push'?0:3;if(slow&&!alive(u.tg)&&(o.t==='amove'||d.tur||d.mv===3))u.tg=acquire(u,o.t==='amove'?u.rng+ex:u.rng);
      if(u.tg&&o.t==='amove'&&S==='push')engage(u,dt,false);else if(u.tg&&o.t==='amove'){if(engage(u,dt,ex>0&&edist(u,u.tg)<u.rng+ex+1))return}
      else if(u.tg)engage(u,dt,false)}
    const dd=go(u,o,dt),near=hyp(o.gx-u.x,o.gz-u.z);
    if(!u.tg&&d.tur)u.ta+=clamp(angd(u.ta,u.a),-2*dt,2*dt);
    if((G.tick+u.id)%10===0){const mv=hyp(u.x-(u.lx??1e3),u.z-(u.lz??1e3));u.lx=u.x;u.lz=u.z;u.stuck=mv<u.sp*.12?u.stuck+1:0}
    if(dd<.5+d.r*.3||(u.stuck>1&&near<o.gr+2&&(d.mv||G.T[cellOf(u.x,u.z)]!==1))||(u.stuck>24&&!u.tg)){u.o={t:'idle'};u.moving=0;u.stuck=0;if(d.orbit){u.ax=o.gx;u.az=o.gz}else{u.ax=u.x;u.az=u.z}}
    return}
  default: // idle: guard the spot
    if(d.lift&&d.mv===1&&u.bc>=0&&u.sv<.4&&hyp(cx(u.bc)-u.x,cz(u.bc)-u.z)<3.6)u.a+=clamp(angd(u.a,DM.atan2(cz(u.bc)-u.z,cx(u.bc)-u.x)),-1.2*dt,1.2*dt); // bow to the beach while loading
    if(d.haul&&!u.p.human||d.haul&&u.job){u.o={t:'haul'};return}
    if(u.arm==='inf'&&slow&&d.mv===0&&!u.tg&&u.st!=='hold'&&G.t-u.hitT<1.2&&G.t>u.cvT&&!u.perch){u.cvT=G.t+9;const c=coverFrom(u,u.fx,u.fz);if(c>=0&&c!==cellOf(u.x,u.z)){u.o={t:'move',x:cx(c),z:cz(c),key:'c'+c,gx:cx(c),gz:cz(c),gr:.6};u.los=undefined;return}}
    if((d.sar||u.k==='theli')&&(G.tick+u.id)%10===0&&sarLook(u))return;
    if(d.heal&&u.arm==='inf'&&!u.perch&&u.st!=='hold'&&(G.tick+u.id)%12===0&&!(u.aidT>G.t)){const e=patient(u,u.x,u.z);if(e){e.aid=u;u.los=undefined;u.o={t:'aid',e,hx:u.x,hz:u.z};return}}
    if(d.dmg&&!quiet(u)){const S=u.st;if(slow&&!alive(u.tg))u.tg=acquire(u,d.min||S==='hold'?u.rng:u.rng+(S==='aggr'?11:2));if(u.tg){if(u.ax===undefined){u.ax=u.x;u.az=u.z}engage(u,dt,S!=='hold'&&hyp(u.x-u.ax,u.z-u.az)<(S==='aggr'?32:9));return}
      if(d.tur)u.ta+=clamp(angd(u.ta,u.a),-1.5*dt,1.5*dt)}
  }}
function bridgeEnd(u,b){const h=b.len/2+1.5,s=b.dir?[[b.x,b.z-h],[b.x,b.z+h]]:[[b.x-h,b.z],[b.x+h,b.z]];return hyp(s[0][0]-u.x,s[0][1]-u.z)<hyp(s[1][0]-u.x,s[1][1]-u.z)?s[0]:s[1]}

const PATROL_T=18,FLARE_T=16; // seconds a fighter guards the place it was sent to; seconds to ready a new flare
function plane(u,dt){const d=u.d,o=u.o;if(!u.home||u.home.gone||u.home.p!==u.p)setPad(u);
  if(!u.fly){if(u.ammo<d.ammo){u.rl=(u.rl||0)+dt*(u.p.low?.4:1)*(u.home?LVL(u.home):1);if(u.rl>2){u.rl=0;u.ammo++}}if(u.hp<u.max)u.hp=Math.min(u.max,u.hp+dt*12);
    if(u.home&&!u.fly){const[x,z]=padPos(u.home,u.pad);u.x=x;u.z=z}
    if(u.ammo>=d.ammo&&(o.t==='atk'||o.t==='amove'||o.t==='move'))u.fly=.01;
    else if(d.scr&&u.ammo>0&&(G.tick+u.id)%15===0){const e=acquireAir(u,34);if(e){u.o={t:'atk',e};u.fly=.01}}
    u.y=0;return}
  u.fly=Math.min(1,u.fly+dt*.7);u.moving=1;let tx,tz,ret=false;
  if(o.t==='atk'&&(!alive(o.e)))u.o=o.pt&&G.t<o.pt.T?o.pt:{t:'idle'}; // back to the patrol after a kill

  if(u.ammo<=0)ret=true;
  if(!ret&&u.o.t==='atk'){tx=o.e.x;tz=o.e.z;u.tg=o.e}
  else if(!ret&&(u.o.t==='move'||u.o.t==='amove')){tx=o.x;tz=o.z;if(hyp(tx-u.x,tz-u.z)<9)u.o=d.w==='rocket'?{t:'pat',x:tx,z:tz,T:G.t+PATROL_T}:{t:'idle'};if((G.tick+u.id)%6===0){const e=acquire(u,Math.max(20,u.rng));if(e)u.o={t:'atk',e,pt:u.o.t==='pat'?u.o:null}}}
  else if(!ret&&u.o.t==='pat'&&G.t<u.o.T){const w=DM.atan2(u.z-u.o.z,u.x-u.o.x)+.9;tx=u.o.x+DM.cos(w)*15;tz=u.o.z+DM.sin(w)*15;if((G.tick+u.id)%6===0){const e=acquire(u,Math.max(24,u.rng+4));if(e)u.o={t:'atk',e,pt:u.o}}}
  else ret=true;
  let alt=d.alt;
  if(ret){if(u.home){[tx,tz]=padPos(u.home,u.pad);const q=hyp(tx-u.x,tz-u.z);alt=Math.min(d.alt,1+q*.35);if(q<3.2){u.fly=0;u.y=0;u.x=tx;u.z=tz;u.a=PARK;u.moving=0;if(u.ammo<=0&&o.t!=='atk')u.o={t:'idle'};return}}else{tx=u.p.bx+DM.cos(G.t*.5+u.id)*16;tz=u.p.bz+DM.sin(G.t*.5+u.id)*16}}
  const dd=hyp(tx-u.x,tz-u.z);let want=DM.atan2(tz-u.z,tx-u.x);
  if(!ret&&u.o.t==='atk'){const da=Math.abs(angd(u.a,want));if(dd<4||da>1.1&&dd<u.sp*.55)u.ext=1;if(dd>Math.max(24,u.sp*.8))u.ext=0;if(u.ext)want=u.a; // too close to turn onto it: fly out and come round again
    if(u.cd<=0&&u.ammo>0&&alive(o.e)&&canHit(u,o.e)&&(dd<=u.rng+(o.e.isB?2:0))&&(da<(d.w==='he'?1.2:.4))){fire(u,o.e);u.cd=d.cd;u.ammo--}}
  const turn=ret&&dd<14?3.6:1.9;const da=clamp(angd(u.a,want),-turn*dt,turn*dt);u.a+=da;u.bank=da/dt;const s=u.sp*(ret&&dd<16?.55:!ret&&u.o.t==='pat'?.7:1)*(.4+.6*u.fly);
  u.x=clamp(u.x+DM.cos(u.a)*s*dt,-6,WORLD+6);u.z=clamp(u.z+DM.sin(u.a)*s*dt,-6,WORLD+6);u.y+=clamp(alt-u.y,-9*dt,(1+8*u.fly)*dt);}
function acquireAir(u,r){let b=null,bd=r;for(const e of G.units)if(e.p!==u.p&&isAir(e)&&!e.dead){const d=hyp(e.x-u.p.bx,e.z-u.p.bz);if(d<bd+20&&hyp(e.x-u.x,e.z-u.z)<bd+20){bd=d;b=e}}return b}

// repair crews of the base: slow, paid in metal, and they take cover while the building is under fire
const MEND=.01,fixCost=b=>Math.ceil((b.d.m||320)*.5*(1-b.hp/b.max)),canMend=b=>b.p&&!b.d.civ&&b.done>=1&&b.hp<b.max-.5;
function repair(b){b.mend=b.mend?0:canMend(b)?1:0;return b.mend}
function mendTick(b,dt){if(!canMend(b)){b.mend=0;return}if(G.t-b.hitT<8)return;const f=Math.min(1-b.hp/b.max,dt*MEND);if(pay(b.p,(b.d.m||320)*.5*f,0))b.hp=Math.min(b.max,b.hp+b.max*f)}
function defenses(dt){for(const b of G.blds){if(b.mend)mendTick(b,dt);if(b.done<1){b.done=Math.min(1,b.done+dt/(1.6+b.slow));if(b.done>=1){recount();if(b.d.takes&&!b.gave){b.gave=1;if(b.p.pop<b.p.cap||b.p.pop<8){const u=spawnNear('ltruck',b.p,b.x,b.z+b.h+3);u.want=b.d.takes[0];u.o={t:'haul'}}}}continue}
    if(b.d.gun&&b.p&&!b.p.low){const rg=b.d.rng*(1+.08*(b.lvl-1));if(b.cd>0)b.cd-=dt;if((G.tick+b.id)%6===0&&!(alive(b.tg)&&edist(b,b.tg)<=rg))b.tg=acquire(b,rg);
      if(alive(b.tg)&&b.tg.p!==b.p){const w=DM.atan2(b.tg.z-b.z,b.tg.x-b.x),da=angd(b.ta,w);b.ta+=clamp(da,-4*dt,4*dt);if(b.cd<=0&&Math.abs(da)<.25&&edist(b,b.tg)<=rg){fire(b,b.tg,1);b.cd=b.d.cd}}}
    if(b.cargo&&b.cargo.some(m=>m.dead))b.cargo=b.cargo.filter(m=>!m.dead);
    if(b.cargo&&b.cargo.length)for(const m of b.cargo){m.pa=m.a;const rg=m.rng*1.35;if(m.cd>0)m.cd-=dt;if((G.tick+m.id)%6===0&&!(alive(m.tg)&&edist(m,m.tg)<=rg))m.tg=acquire(m,rg);if(alive(m.tg)&&m.tg.p!==m.p&&edist(m,m.tg)<=rg){const w=DM.atan2(m.tg.z-m.z,m.tg.x-m.x),da=angd(m.a,w);m.a+=clamp(da,-6*dt,6*dt);if(m.cd<=0&&Math.abs(da)<.25){fire(m,m.tg);m.cd=m.d.cd*(.92+G.R()*.16)}}}
    if(b.k==='dockyard'&&b.p&&!b.p.low&&(G.tick+b.id)%10===0)around(b.x,b.z,27,u=>{if(u.p===b.p&&u.arm==='ship'&&(u.d.deep||hyp(u.x-b.x,u.z-b.z)<15)&&u.hp<u.max&&G.t-u.hitT>4&&!u.moving){u.hp=Math.min(u.max,u.hp+u.max*.01*LVL(b));if(G.R()<.3)emit('heal',{x:u.x,z:u.z,y:1.6})}});
    if(b.k==='hospital'&&!b.p.low&&(G.tick+b.id)%10===0)around(b.x,b.z,15*LVL(b),u=>{if(u.p===b.p&&u.arm==='inf'&&u.hp<u.max){u.hp=Math.min(u.max,u.hp+7*LVL(b));if(G.R()<.3)emit('heal',{x:u.x,z:u.z,y:1})}})}}

/* ---------- towns: hold them to house your army ---------- */
function townTick(dt){for(const t of G.towns){if(!t.blds.length)continue;const c=new Map();around(t.x,t.z,t.r,u=>{if((t.sea?u.d.mv===1||u.d.mv===2:u.d.mv!==3)&&u.d.dmg&&hyp(u.x-t.x,u.z-t.z)<t.r)c.set(u.p,(c.get(u.p)||0)+1)});
    t.fight=c.size>1;if(c.size===1){const p=c.keys().next().value;if(p!==t.p){if(t.by!==p){t.by=p;t.prog=0}if(t.shun===p&&t.shunT>G.t)continue;t.prog+=dt/(t.wk?7:KIND[t.kind].hold);if(t.prog>=1){const old=t.p;t.p=p;t.prog=0;t.by=null;for(const b of t.blds)b.p=p;if(!t.wk)freed(t,p,old);recount();say(p,t.wk?'Wind farm secured. Free power is now '+p.wind.toFixed(1)+' a second':t.n+' liberated. Population limit '+p.cap,t.x,t.z,'ready');if(old)say(old,t.wk?'We lost a wind farm':'We lost '+t.n,t.x,t.z,'warn')}}else{t.prog=0;t.by=null}}else if(!c.size)t.prog=Math.max(0,t.prog-dt/12)}}

/* ---------- fog ---------- */
function fogTick(){for(const p of G.players)if(p.vis&&(p.i*2)%6===G.tick%6)fogOf(p)}
function fogOf(p){const v=p.vis;if(p.reveal>G.t||G.over||p.dead){v.fill(2);return}
  for(let i=0;i<v.length;i++)if(v[i]===2)v[i]=1;
  const st=(x,z,r)=>{const a=x/CS,b=z/CS,x0=Math.max(0,a-r|0),x1=Math.min(N-1,a+r|0),y0=Math.max(0,b-r|0),y1=Math.min(N-1,b+r|0),q=r*r;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=x+.5-a,dy=y+.5-b;if(dx*dx+dy*dy<q)v[y*N+x]=2}};
  for(const u of G.units)if(u.p===p)st(u.x,u.z,u.d.vis);for(const b of G.blds)if(b.p===p)st(b.x,b.z,b.k==='data'&&p.low?8:b.d.vis+(b.cargo&&b.cargo.length?9:0)+(b.lvl-1)*(b.k==='data'?7:1.5));
  for(const b of G.blds)if(v[cellOf(b.x,b.z)]===2){b.sn|=1<<p.i;(b.snP||(b.snP=[]))[p.i]=b.p}}

/* ---------- main step ---------- */
function step(){if(!G)return;const dt=DT;G.t+=dt;G.tick++;G.fb=3;
  const U=G.units;for(const u of U){u.px=u.x;u.pz=u.z;u.pa=u.a;u.pta=u.ta;u.py=u.y}
  hashUnits();
  for(const p of G.players)if(!p.dead){const off=(p.offT||0)>G.t;const rest=Math.max(0,p.use-p.wind),on=Math.min(rest,p.grid),use=(on*.35+rest-on)*dt;p.em=1-Math.min(.4,Math.max(0,p.wind-p.use)*.07);p.boost=p.grid>rest&&!p.low?1+Math.min(.2,.08*p.cnt.power)+(p.indep?.15:0):1;if(p.cnt.hq){const k=p.rate.hq;p.res.met+=dt*k;p.res.oil+=dt*.8*k}
    if(pool(p,'E')>use)take(p,'oil','ura',use);const low=(pool(p,'E')<2&&rest>0)||off;if(low&&!p.low)say(p,off?'Energy grid sabotaged':'Energy is out. Production and defenses are failing',null,null,'warn');p.low=low;produce(p,dt);upTick(p,dt);
    if(!p.human&&(G.tick+p.i*4)%15===0)ai(p)}
  covertStep();sarTick();formStep(dt);for(let i=0;i<U.length;i++){const u=U[i];if(u.dead)continue;think(u,dt);if(u.arm==="inf")posture(u,dt)}
  for(let i=0;i<U.length;i++)if(!U[i].dead)physics(U[i],dt);
  stepShots(dt);defenses(dt);
  if(G.tick%4===0){townTick(dt*4);merchants(dt*4)}if(G.tick%15===0)civTick(1);if(G.tick%2===0)fogTick();
  let w=0;for(let i=0;i<U.length;i++){const u=U[i];if(u.cargo&&u.cargo.some(c=>c.dead))u.cargo=u.cargo.filter(c=>!c.dead);if(!u.dead&&!u.boarded)U[w++]=u;else u.boarded=0}U.length=w;
  if(G.tick%15===0){for(const p of G.players)if(!p.dead){const live=G.blds.some(b=>b.p===p&&(b.k==='hq'||b.d.makes&&!b.d.sea));if(!live)fall(p)}
    const left=G.players.filter(p=>!p.dead),H=G.players.filter(p=>p.human);if(!G.over&&(left.length===1||H.length&&H.every(p=>p.dead))){G.over={win:H.length?H.some(p=>!p.dead):null,p:left[0]};emit('over',{})}}}
function fall(p){p.dead=true;if(p.human)emit('out',{to:p.i});p.lab=[];for(const u of[...G.units])if(u.p===p)kill(u,null);G.hold=1;for(const b of[...G.blds])if(b.p===p){if(b.d.civ)b.p=null;else killB(b,null)}G.hold=0;rebuildNav();for(const t of G.towns)if(t.p===p)t.p=null;recount();for(const q of G.players)say(q,p.A.n+' has fallen',null,null,'warn')}
