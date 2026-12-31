// Computer commanders. They only act on what their own scouts, soldiers and spies have seen.
// intel -> doctrine -> battalions -> operations, with forts, spies, aircraft and ships beside them.
const ROLE={rifle:'line',gren:'line',mgun:'supp',mortar:'supp',rock:'at',snipe:'snipe',medic:'aid',eng:'eng',spec:'spec',humvee:'scout',apc:'supv',mgtank:'supv',light:'fast',medium:'tank',heavy:'tank',arty:'arty',laa:'aa',haa:'aa',sam:'aa',lheli:'heli',heli:'heli',hheli:'heli',auav:'heli'};
const RANKS={tank:0,supv:1,fast:1,scout:1,line:2,supp:2,spec:2,at:3,aid:4,aa:4,eng:5,snipe:5,arty:6,heli:7}; // front to back
// a battalion is a recipe of roles. ter = the ground it likes: open, wood, town
const BAT={
  armor: {n:'Armored battalion',      r:{tank:5,supv:2,fast:2,aa:1,eng:1},         ter:{open:1.5,wood:.5,town:.7}},
  mixed: {n:'Combined arms battalion',r:{line:4,supp:3,at:3,tank:3,supv:1,aid:1,aa:1},ter:{open:1,wood:1,town:1.5}},
  siege: {n:'Siege battalion',        r:{arty:3,tank:3,supp:3,at:1,aa:1,eng:1},    ter:{open:1.2,wood:.7,town:1}},
  raid:  {n:'Raiding party',          r:{fast:3,scout:2,supv:1},                   ter:{open:1.4,wood:.6,town:.8}},
  jaeger:{n:'Light infantry battalion',r:{supp:3,at:4,line:3,snipe:2,spec:1,aid:1},ter:{open:.6,wood:1.9,town:1.4}},
  air:   {n:'Helicopter wing',        r:{heli:5},                                  ter:{open:1,wood:1.3,town:1}},
  drop:  {n:'Airborne battalion',     r:{line:3,supp:3,at:3,spec:1},               ter:{open:1,wood:1,town:1}},
  recce: {n:'Recce patrol',           r:{scout:2,line:2},                          ter:{open:1,wood:1,town:1}},
  probe: {n:'Probing party',          r:{line:3,supv:1,supp:1},                    ter:{open:1,wood:1,town:1}},
  hit:   {n:'Guerrilla team',         r:{fast:3,supp:1,at:1},                      ter:{open:1,wood:1,town:1}},
  guard: {n:'Garrison',               r:{supp:2,at:2,line:1},                      ter:{open:1,wood:1,town:1}}};
// doctrine by alliance. w = taste for battalions, agg = share of the enemy's strength it wants before attacking, fort = love of defenses
const DOC={
  spear:{n:'armored spearhead',w:{armor:3.4,mixed:1.6,siege:1.2,raid:1.4,jaeger:.4,air:.6,drop:.3},agg:.95,fort:.8,flank:.35,plan:['factory','data','hangar']},
  combi:{n:'combined arms',    w:{armor:1.6,mixed:3,siege:2,raid:.8,jaeger:.9,air:1,drop:.7},      agg:1.1, fort:1.1,flank:.5, plan:['data','hangar','hospital']},
  blitz:{n:'fast raids',       w:{armor:2,mixed:1,siege:.6,raid:3,jaeger:.7,air:1,drop:.5},        agg:.75,fort:.6,flank:.8, plan:['factory','data','hangar']},
  swarm:{n:'infantry waves',   w:{armor:.6,mixed:2.6,siege:.9,raid:.7,jaeger:3,air:.5,drop:.8},    agg:.9, fort:.8,flank:.7, plan:['barracks','hospital','data']},
  fort: {n:'fortress and guns',w:{armor:1,mixed:1.6,siege:3.2,raid:.6,jaeger:2,air:.6,drop:.4},     agg:1.3, fort:1.9,flank:.3, plan:['data','hospital','factory']},
  sky:  {n:'air assault',      w:{armor:.9,mixed:1.5,siege:.7,raid:.8,jaeger:.8,air:3,drop:2.4},   agg:1,   fort:.9,flank:.6, plan:['hangar','data','aero']},
  sea:  {n:'coastal war',      w:{armor:1,mixed:2,siege:1.2,raid:1,jaeger:1.3,air:1,drop:1.6},     agg:1,   fort:1, flank:.6, plan:['data','dockyard','hangar']}};
const DOCOF={NACF:'spear',AASL:'swarm',EDC:'combi',LGA:'blitz',SCDU:'swarm',IHC:'fort',NMA:'sea',EPRU:'sky',AJMC:'sky'};
const AI_PLAN=[['refMet',1],['refOil',1],['barracks',1],['factory',1],['power',1],['refMet',2],['*',0],['data',1],['cpost',1],['ware',1],['*',1],['refUra',1],['hospital',1],['hangar',1],['*',2],['factory',2],['refOil',2],['barracks',2],['power',2],['aero',1],['dockyard',1],['factory',3],['barracks',3]];
// on maps with much water the dockyard comes early
const AI_SEA=AI_PLAN.filter(q=>q[0]!=='dockyard');AI_SEA.splice(13,0,['dockyard',1]);
const IC=8;let IG=WORLD/IC; // coarse grid each commander uses to know what it can see
const rnd=n=>G.R()*n, pickW=L=>{let s=0;for(const[,w]of L)s+=w;let r=rnd(s);for(const[k,w]of L){r-=w;if(r<=0)return k}return L[0]&&L[0][0]};
const worth=u=>u.isB?(u.d.gun?u.d.m*1.7*(u.p&&u.p.low?.2:1):0):(u.d.dmg?u.d.m:0)*(.35+.65*u.hp/u.max)*(1+.3*u.rank);
const power=us=>{let s=0;for(const u of us)s+=worth(u);return s};
const mid=us=>{let x=0,z=0,n=0;for(const u of us)if(!u.boarded&&u.d.mv!==3||us.length<3){x+=u.x;z+=u.z;n++}if(!n)for(const u of us){x+=u.x;z+=u.z;n++}return[x/n,z/n]};

function aiInit(p){const sk=p.diff<.8?0:p.diff<1.2?1:2;
  return p.ai={rich:0,sk,doc:DOC[DOCOF[p.A.id]]||DOC.combi,calm:[1200,990,810][sk],small:[900,750,600][sk],spyN:[1000,800,620][sk],pilN:660,phase:'build',sec:{},tac:{},lastTac:'',waves:[],hits:[],ave:null,aveT:0,blitz:null,ctT:0,smT:0,recT:0,see:new Uint8Array(IG*IG),last:new Float32Array(IG*IG).fill(-999),b:new Map(),u:new Map(),mix:{inf:1,light:.5,heavy:.5,air:.1,ship:0},foe:{},bats:[],ops:0,scouts:[],learn:{},walled:{},wallA:{},wallT:0,road:null,
    town:12,scT:0,opT:0,spyT:0,airT:0,seaT:0,defT:0,fixT:0,upT:0,bal:0,grdT:0,hit:null,counter:0,cut:0}}

/* ---------- intel ---------- */
function aiSee(p,A,mine){const S=A.see,t=G.t;S.fill(0);const all=p.reveal>t;
  const st=(x,z,r)=>{const a=x/IC,b=z/IC,q=r/IC,x0=Math.max(0,a-q|0),x1=Math.min(IG-1,a+q|0),y0=Math.max(0,b-q|0),y1=Math.min(IG-1,b+q|0);for(let y=y0;y<=y1;y++)for(let i=x0;i<=x1;i++){const dx=i+.5-a,dy=y+.5-b;if(dx*dx+dy*dy<q*q+.3)S[y*IG+i]=1}};
  if(all)S.fill(1);else{for(const u of mine)st(u.x,u.z,u.d.vis*CS);for(const b of G.blds)if(b.p===p)st(b.x,b.z,b.d.vis*CS)}
  for(let i=0;i<S.length;i++)if(S[i])A.last[i]=t;
  const at=(x,z)=>S[clamp(z/IC|0,0,IG-1)*IG+clamp(x/IC|0,0,IG-1)];
  for(const b of G.blds)if(b.p&&b.p!==p&&!b.d.wall&&(b.d.civ||!shielded(b))&&at(b.x,b.z)){const o=A.b.get(b.id);if(o)o.t=t,o.p=b.p;else A.b.set(b.id,{e:b,p:b.p,x:b.x,z:b.z,t})}
  for(const[id,o]of A.b)if((o.e.gone||o.e.p===p||!o.e.p)&&(at(o.x,o.z)||t-o.t>240))A.b.delete(id); // ruins stay on the map until someone looks again
  const m={inf:0,light:0,heavy:0,air:0,ship:0};let n=0;
  for(const u of G.units)if(u.p!==p&&at(u.x,u.z)&&(!hid(u)||seenBy(p,u))){const o=A.u.get(u.id);if(o){o.x=u.x;o.z=u.z;o.t=t}else A.u.set(u.id,{e:u,p:u.p,x:u.x,z:u.z,t});if(u.d.dmg){m[u.arm]+=u.d.m;n+=u.d.m}}
  for(const q in A.foe)A.foe[q].seen=0;
  for(const[id,o]of A.u){if(o.e.dead||t-o.t>50){A.u.delete(id);continue}const f=A.foe[o.p.i]||(A.foe[o.p.i]={p:o.p,est:0,seen:0,x:0,z:0,base:false,grudge:0,lookT:-999});f.seen+=worth(o.e)}
  for(const q in A.foe){const f=A.foe[q];f.est=Math.max(f.seen,f.est*.997)}
  if(n>40)for(const k in m)A.mix[k]=A.mix[k]*.97+m[k]/n*.03*3;
  for(const o of A.b.values())if(!o.e.d.civ){const f=A.foe[o.p.i]||(A.foe[o.p.i]={p:o.p,est:0,seen:0,x:0,z:0,base:false,grudge:0,lookT:-999});if(!f.base||o.e.k==='hq'){f.base=true;f.x=o.x;f.z=o.z}}
  for(const q in A.foe)if(A.foe[q].p.dead)delete A.foe[q]}
const guns=(A,x,z,r,air)=>{let s=0;for(const o of A.b.values())if(o.e.d.gun&&!o.e.gone&&hyp(o.x-x,o.z-z)<r&&(air===undefined||o.e.d.hit.includes(air?'a':'g')))s+=o.e.d.m*1.7;return s};
const foes=(A,x,z,r,aa)=>{let s=0;for(const o of A.u.values())if(hyp(o.x-x,o.z-z)<r&&(!aa||(o.e.d.hit||'').includes('a')&&o.e.d.wh!=='mg'&&o.e.d.w!=='mg'))s+=worth(o.e);return s};
const danger=(A,x,z,r)=>guns(A,x,z,r,false)+foes(A,x,z,r), flakAt=(A,x,z)=>guns(A,x,z,34,true)+foes(A,x,z,30,true);
// what kind of ground is this?
function terrain(x,z,r=34){let w=0,wa=0,b=0,n=0;for(let i=0;i<48;i++){const a=i*2.4,q=r*Math.sqrt((i+.5)/48),c=cellOf(x+DM.cos(a)*q,z+DM.sin(a)*q),t=G.T[c];n++;if(t>1)w++;else if(t===1)wa++;if(G.bg[c])b++}
  return{wood:w/n,water:wa/n,town:b/n,k:b/n>.14?'town':w/n>.09?'wood':'open',narrow:wa/n>.3}}
const bridgeNear=(x,z,r)=>G.bridges.some(b=>hyp(b.x-x,b.z-z)<r+b.len/2);

/* ---------- moving a battalion as one body ---------- */
function deploy(us,x,z,face,shape,attack=true,pace=0){if(!us.length)return;
  const L=[...us].sort((a,b)=>(RANKS[ROLE[a.k]]??3)-(RANKS[ROLE[b.k]]??3)||b.d.r-a.d.r),n=L.length,big=L.reduce((m,u)=>Math.max(m,u.d.mv===3?0:u.d.r),.45);
  const W=shape==='column'?(n>24?4:3):Math.max(3,Math.ceil(Math.sqrt(n)*(shape==='line'?2:shape==='loose'?1.7:1.5))),gap=shape==='loose'?1.6:.7,cs=DM.cos(face),sn=DM.sin(face);
  const c0=nearPass(0,cellOf(x,z),20),X=c0<0?x:cx(c0),Z=c0<0?z:cz(c0),key='c'+cellOf(X,Z);let i=0,dep=0;const deep=[];
  while(i<n){const row=[];let rk=RANKS[ROLE[L[i].k]]??3,wide=0;while(i<n&&row.length<W&&((RANKS[ROLE[L[i].k]]??3)-rk<=1||shape==='column')){row.push(L[i]);wide=Math.max(wide,L[i].d.r);i++}
    const s=wide*2+gap;row.forEach((u,j)=>{const lat=((j%2?1:-1)*Math.ceil(j/2))*s;deep.push([u,-dep-(shape==='wedge'?Math.abs(lat)*.55:0),lat])});dep+=s}
  for(const[u,d,l]of deep){let sx=clamp(X+(d+dep*.3)*cs-l*sn,3,WORLD-3),sz=clamp(Z+(d+dep*.3)*sn+l*cs,3,WORLD-3);
    if(u.d.mv!==3){let c=nearPass(u.d.nv,cellOf(sx,sz),5);if(c<0)c=nearPass(u.d.nv,cellOf(X,Z),20);if(shape==='loose'&&u.arm==='inf')c=coverSpot(c);if(c>=0&&c!==cellOf(sx,sz)){sx=cx(c);sz=cz(c)}}
    u.o={t:attack&&u.d.dmg?'amove':'move',x:sx,z:sz,key,gx:X,gz:Z,gr:Math.sqrt(n)*(big*2+gap)*.7+2};u.tg=null;u.los=undefined;u.stuck=0;u.pace=pace}}
function coverSpot(c){if(c<0||G.cv[c]||G.wc[c])return c;const x=c%N,y=c/N|0;for(let r=1;r<4;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const k=(y+j)*N+x+i;if((G.cv[k]||G.wc[k]||G.bg[k]&&G.bg[k].k==='trench')&&G.gp[k]&&G.R()<.6)return k}return c}
function shapeFor(b,x,z){if(bridgeNear(x,z,14))return'column';const t=terrain(x,z,22);if(t.k==='wood'||t.k==='town')return'loose';return b.k==='armor'||b.k==='raid'?'wedge':b.k==='siege'||b.k==='guard'?'line':'wedge'}
const paceOf=us=>{let m=99;for(const u of us)if(u.d.mv!==3&&u.k!=='arty')m=Math.min(m,u.sp);return m<99?m*1.03:0};
// pick a side to come from. Known guns and troops push it around the flank; other prongs push it apart
function approach(p,A,T,flank,taken){const h=nearPass(0,cellOf(p.bx,p.bz),12);if(h<0)return false;const f=field(0,'c'+h,()=>[h]);if(!f)return null; // distances from home: closed walls do not hide a target
  const a0=DM.atan2(p.bz-T.z,p.bx-T.x);let best=null,bs=1e9;
  for(let i=-6;i<=6;i++){const a=a0+i*.32;for(const R of[44,58]){const x=T.x+DM.cos(a)*R,z=T.z+DM.sin(a)*R;if(x<30||z<30||x>WORLD-30||z>WORLD-30)continue;const c=nearPass(0,cellOf(x,z),4);if(c<0||f[c]===65535)continue;
    let s=f[c]*.2*(flank?.4:1)+danger(A,cx(c),cz(c),28)*(flank?.35:.12)+Math.abs(i)*(flank?-5:7)+rnd(10)+secCost(A,T,a)*(flank?1.3:.6);for(const q of taken||[])s+=Math.max(0,1.8-Math.abs(angd(a,q)))*90;if(s<bs){bs=s;best={x:cx(c),z:cz(c),a}}}}
  return best||false}

/* ---------- battalions ---------- */
function roster(A,k){const m=A.mix,arm=m.light+m.heavy,o={};for(const r in BAT[k].r){let q=BAT[k].r[r];if(r==='aa')q*=clamp(.5+m.air*5,.5,3);if(r==='at'||r==='tank')q*=clamp(.65+arm*.8,.65,1.5);if(r==='supp'||r==='supv')q*=clamp(.6+m.inf*.9,.6,1.5);o[r]=q}return o}
function newBat(p,A){const min=G.t/60,data=has(p,'data'),L=[],n={};for(const b of A.bats)n[b.k]=(n[b.k]||0)+1;
  const f=mainFoe(p,A),t=f?terrain(f.x,f.z,60):{k:'open'},mdl=f?terrain((f.x+p.bx)/2,(f.z+p.bz)/2,70):{k:'open'},turrets=f?guns(A,f.x,f.z,60,false):0;
  for(const k in A.doc.w){if(k==='siege'&&!data||k==='air'&&!has(p,'hangar')||k==='drop'&&(!has(p,'hangar')||A.sk<1||min<5)||k==='raid'&&n.raid)continue;if(!has(p,'factory')&&(k==='armor'||k==='raid'||k==='siege'))continue;
    let w=A.doc.w[k]*BAT[k].ter[t.k]*Math.sqrt(BAT[k].ter[mdl.k])*(A.learn[k]||1)/(1+1.3*(n[k]||0));
    if(k==='siege')w*=clamp(.4+turrets/500,.4,3);if(k==='raid')w*=turrets>900?.6:1.2;if(k==='air')w*=clamp(1.4-(f?flakAt(A,f.x,f.z):0)/900,.15,1.4);if(A.cut&&k!=='air'&&k!=='drop')w*=.3;L.push([k,w])}
  const k=pickW(L)||'mixed',sc=clamp((.55+min*.085)*(.7+.3*p.diff)*(k==='raid'?.8:k==='drop'?1:1.1)*Math.sqrt(p.cap/250+.4)*(p.diff<.8?.75:1),.6,4.2),r=roster(A,k),want={};let size=0;
  for(const q in r){want[q]=Math.max(k==='drop'?r[q]:r[q]>=1?1:0,Math.round(r[q]*(k==='drop'?1.1:sc)));want[q]=Math.round(want[q]);size+=want[q]}
  const b={k,us:[],want,size,st:'form',t0:G.t,t:G.t,p0:0,x:0,z:0,op:null,T:null,sp:0,seen:false,lift:null};const av=avenues(p,A),a=av.length?av[A.bats.length%Math.min(3,av.length)].d:threatDir(p,A)+(A.bats.length%3-1)*.7,R=30;b.x=p.bx+DM.cos(a)*R;b.z=p.bz+DM.sin(a)*R;A.bats.push(b);return b}
const threatDir=(p,A)=>{const f=mainFoe(p,A);return A.hit&&G.t-A.hit.t<90?DM.atan2(A.hit.z-p.bz,A.hit.x-p.bx):f?DM.atan2(f.z-p.bz,f.x-p.bx):DM.atan2(WORLD/2-p.bz,WORLD/2-p.bx)};
function mainFoe(p,A){let b=null,bs=1e9;for(const q in A.foe){const f=A.foe[q];if(!f.base)continue;const s=hyp(f.x-p.bx,f.z-p.bz)*(1+f.est/4000)/(1+f.grudge);if(s<bs){bs=s;b=f}}return b}
const lack=b=>{const c={};for(const u of b.us){const r=ROLE[u.k];c[r]=(c[r]||0)+1}const o=[];for(const r in b.want){const n=b.want[r]-(c[r]||0);if(n>0)o.push([r,n])}return o};
function join(b,u){b.us.push(u);u.bt=b;const a=rnd(6.28),q=2+rnd(5);u.pace=0;orderMove([u],b.x+DM.cos(a)*q,b.z+DM.sin(a)*q,true)}
function dissolve(A,b){for(const u of b.us)if(u.bt===b){u.claim=0;u.sneak=0;u.bt=null;u.pace=0;u.st='normal'}b.us=[];b.st='gone'}
const learnB=(A,b,v)=>{if(!b.mis||b.mis==='strike')learn(A,b.k,v);if(b.tac)A.tac[b.tac]=clamp((A.tac[b.tac]||1)*v,.4,2.2)};
const learn=(A,k,v)=>{A.learn[k]=clamp((A.learn[k]||1)*v,.35,2.6)};

function battalions(p,A,mine){A.push=A.phase==='invade';for(const b of A.bats)b.us=b.us.filter(u=>!u.dead&&u.hp>0&&u.bt===b&&u.p===p);
  const free=mine.filter(u=>!u.bt&&u.d.dmg&&u.d.mv!==1&&!u.d.plane&&!u.d.orbit&&ROLE[u.k]||!u.bt&&(u.k==='medic'||u.k==='eng')&&!u.fixer),forming=A.bats.filter(b=>b.st==='form');
  if(G.t>150&&forming.length<1+(A.sk>0&&p.pop>90?1:0)+(p.pop>220?1:0)+(p.pop>420?1:0)&&A.bats.filter(b=>b.k!=='guard'&&!b.mis).length<3+A.sk+(p.pop/85|0))forming.push(newBat(p,A));
  for(const b of forming){for(const[r,n]of lack(b)){let k=n;for(const u of free){if(!k)break;if(!u.bt&&ROLE[u.k]===r&&!(u.o.t==='amove'&&u.claim>G.t)){join(b,u);k--}}}
    const age=G.t-b.t0;if(age>40)for(const u of free)if(!u.bt&&b.us.length<b.size&&u.claim<G.t&&(b.k!=='air'&&u.d.mv!==3)&&(b.k!=='drop'||u.arm==='inf'))join(b,u);
    if(b.us.length>=b.size*.9||age>75&&b.us.length>=b.size*.6||age>140&&b.us.length>=4){b.st='ready';b.t=G.t}else if(age>200)dissolve(A,b)}
  for(const b of A.bats)if(b.us.length||b.st==='form')drive(p,A,b);else if(b.st!=='gone'){if(b.mis==='probe')probed(p,A,b,1.6);if(b.st==='assault'||b.st==='march'||b.st==='siege')learnB(A,b,.72);b.st='gone'}
  A.bats=A.bats.filter(b=>b.st!=='gone')}

// one battalion, one second
function drive(p,A,b){const t=G.t-b.t;if(b.st==='form'||!b.us.length)return;const us=b.us,[mx,mz]=mid(us);b.mx=mx;b.mz=mz;
  if(b.st==='ready'){if(!b.mis&&!b.hold&&G.t>(b.avT||0)){b.avT=G.t+45;const av=avenues(p,A);if(av.length){const i=A.bats.filter(q=>q.st==='ready').indexOf(b),v=av[Math.max(0,i)%Math.min(3,av.length)],c=nearPass(0,cellOf(p.bx+DM.cos(v.d)*30,p.bz+DM.sin(v.d)*30),10);if(c>=0){b.x=cx(c);b.z=cz(c)}}}if((G.tick+b.size)%90<15)for(const u of us)if(u.o.t==='idle'&&hyp(u.x-b.x,u.z-b.z)>16)orderMove([u],b.x+rnd(8)-4,b.z+rnd(8)-4,true);return}
  if(b.st==='hold'){if((G.tick+b.size)%75<15){const idle=us.filter(u=>u.o.t==='idle'&&hyp(u.x-b.x,u.z-b.z)>14);if(idle.length)deploy(idle,b.x,b.z,b.face,'loose')}return}
  if(b.st==='load')return b.sea?seaLoad(p,A,b,t):loadUp(p,A,b,t);
  const T=b.T;if(!T){b.st='ready';b.t=G.t;return}
  if(b.st==='march'){const S=b.legs[0],n=us.filter(u=>hyp(u.x-S.x,u.z-S.z)<20+us.length*.35).length,hot=us.filter(u=>u.tg).length;
    if(n>us.length*(b.legs.length>1?.5:.72)||t>b.eta){b.legs.shift();b.t=G.t;if(b.legs.length)march(b,A);else{b.st='staged';for(const u of us)u.pace=0}return}
    if(hot>us.length*.4){const f=foes(A,mx,mz,34)+guns(A,mx,mz,24,false),me=power(us);if(f>me*1.7&&A.sk>0)return retreat(p,A,b)}
    if((G.tick+b.size)%120<15){const idle=us.filter(u=>u.o.t==='idle'&&hyp(u.x-S.x,u.z-S.z)>24);if(idle.length)deploy(idle,S.x,S.z,S.a,'column',true)}return}
  if(b.mis==='covert'&&(b.st==='staged'||b.st==='march'&&(hyp(T.x-mx,T.z-mz)<72||us.some(u=>G.t-u.hitT<3)&&hyp(T.x-mx,T.z-mz)<130))){b.cop=startOp(us,{hint:T,far:110});b.st='covert';b.t=G.t;return}
  if(b.st==='covert'){if(!b.cop||b.cop.end){if(b.cop&&b.cop.won)learnB(A,b,1.2);return withdraw(p,A,b)}return}
  if(b.mis==='recce'&&b.st==='staged'){if(t>10)withdraw(p,A,b);return}
  if((b.st==='march'||b.st==='staged')&&!b.mis&&A.sk>0&&!(b.drT>G.t)&&hyp(T.x-mx,T.z-mz)<120){b.drT=G.t+80;if(pool(p,'M')>80)launchDrone(us,T.x,T.z)}
  if(b.st==='staged'){const o=b.op,go=!o||o.go||o.bats.every(q=>!q.us.length||q.st==='staged'||q.st==='siege'||q.st==='assault'||q.st==='gone'||q.st==='home')||t>(A.sk>1?40:28);if(!go)return;if(o&&!o.go){o.go=true;o.goT=G.t}
    b.t=G.t;const ar=us.filter(u=>u.d.arc);b.st=ar.length>1&&guns(A,T.x,T.z,60,false)>0?'siege':'assault';b.next=0;return}
  if(b.st==='siege'){ // guns first, everyone else screens them
    const ar=us.filter(u=>u.d.arc);let g=null,bd=1e9;for(const o of A.b.values())if(o.e.d.gun&&!o.e.gone&&o.e.d.hit.includes('g')){const d=hyp(o.x-mx,o.z-mz);if(d<75&&d<bd){bd=d;g=o}}
    if(!g||!ar.length||t>70){b.st='assault';b.t=G.t;b.next=0;return}
    for(const u of ar)if(u.o.t!=='atk'||!alive(u.o.e))orderAttack([u],g.e);
    if(G.t>b.next){b.next=G.t+9;const a=DM.atan2(g.z-mz,g.x-mx),q=Math.max(0,bd-27);deploy(us.filter(u=>!u.d.arc),mx+DM.cos(a)*Math.min(q,14),mz+DM.sin(a)*Math.min(q,14),a,'line')}return}
  if(b.st==='assault'){const me=power(us),f=foes(A,mx,mz,36)+guns(A,mx,mz,24,false);
    // small teams have a job and a way out: look, bite, leave
    if(b.mis==='probe'){b.met=Math.max(b.met||0,f);if(us.some(u=>u.tg)&&!b.con)b.con=G.t;if(me<b.p0*.62||b.con&&G.t-b.con>13||t>34){probed(p,A,b,1);return withdraw(p,A,b)}}
    if(b.mis==='hit'){if(us.some(u=>u.tg)&&!b.con)b.con=G.t;if(T.e&&T.e.gone&&!b.won){b.won=1;learnB(A,b,1.2)}if(me<b.p0*.55||b.con&&G.t-b.con>24||b.won||t>45||f>me*2&&t>5){if(!b.won&&me<b.p0*.55)learnB(A,b,.85);return withdraw(p,A,b)}}
    if(b.mis==='strike'&&(T.e.gone||t>95)){learnB(A,b,T.e.gone?1.25:.9);return withdraw(p,A,b)}
    if(A.sk>0&&!(A.push&&me>b.p0*.22)&&(me<b.p0*.42&&f>me*1.1||f>me*(2.3+A.sk*.3)&&t>6)){learnB(A,b,.8);return retreat(p,A,b)}
    if(G.t<b.next)return;b.next=G.t+5;let e=null,bs=1e9;if((b.mis==='hit'||b.mis==='strike')&&T.e&&!T.e.gone&&(b.mis==='hit'||guns(A,mx,mz,22,false)<me*.35))e=A.b.get(T.e.id)||{e:T.e,x:T.e.x,z:T.e.z};else // nearest worthwhile building, guns before the rest
    for(const o of A.b.values())if(!o.e.gone&&o.p===(T.p||o.p)&&!o.e.d.civ&&!T.town){const d=hyp(o.x-mx,o.z-mz)*(o.e.d.gun?.6:b.k==='raid'||b.k==='drop'?(o.e.d.takes||o.e.k==='power'?.5:1.2):o.e.d.makes?.8:o.e.k==='hq'?.9:1);if(d<bs&&d<120){bs=d;e=o}}
    const near=foes(A,mx,mz,30);if(!e&&!T.town){if(t>14&&near<60){A.b.forEach((o,id)=>{if(o.e.gone)A.b.delete(id)});learnB(A,b,1.25);b.st='home';b.t=G.t;deploy(us,b.x,b.z,DM.atan2(b.z-mz,b.x-mx),'column')}else for(const u of us)if(u.o.t==='idle')orderMove([u],T.x+rnd(16)-8,T.z+rnd(16)-8,true);return}
    if(T.town&&!e){if(T.town.p===p||t>75){learnB(A,b,1.15);b.st='home';b.t=G.t;deploy(us,b.x,b.z,0,'column')}else for(const u of us)if(u.o.t==='idle')orderMove([u],T.x+rnd(14)-7,T.z+rnd(14)-7,true);return}
    const a=DM.atan2(e.z-mz,e.x-mx),lead=us.filter(u=>u.d.dmg&&!u.d.arc&&!u.tg&&(u.o.t==='idle'||!b.first));b.first=1;if(lead.length)deploy(lead,e.x-DM.cos(a)*(e.e.w+3),e.z-DM.sin(a)*(e.e.h+3),a,terrain(e.x,e.z,20).k==='open'?'line':'loose');
    for(const u of us){if(u.d.arc){if(u.o.t!=='atk'||!alive(u.o.e))orderAttack([u],e.e)}
      else if(u.k==='eng'){if(u.o.t!=='enter'&&near<120&&!e.e.d.gun&&!e.e.d.civ&&e.e.k!=='hq'&&hyp(u.x-e.x,u.z-e.z)<45)orderAttack([u],e.e);else if(u.o.t==='idle')orderMove([u],mx-DM.cos(a)*8,mz-DM.sin(a)*8)}
      else if(u.k==='medic'&&u.o.t==='idle')orderMove([u],mx-DM.cos(a)*3,mz-DM.sin(a)*3);
      else if(u.k==='spec'&&!u.tg&&hyp(u.x-e.x,u.z-e.z)<26)orderAttack([u],e.e)}
    if(A.sk>0)focus(p,us);return}
  if(b.st==='home'&&(t>70||hyp(mx-b.x,mz-b.z)<22)){if(b.mis&&b.mis!=='strike')return dissolve(A,b);b.mis=b.tac=null;if(us.length>=b.size*.6){b.st='ready';b.t=G.t;b.T=null;b.op=null}else dissolve(A,b)}}
// rockets and tank guns pick the best armor in reach together instead of each its own
function focus(p,us){let c=null,cv=0;const at=us.filter(u=>u.d.w==='rocket'||u.d.w==='cannon');if(at.length<3)return;for(const u of at){const e=u.tg;if(e&&!e.isB&&e.p!==p&&e.arm!=='inf'){const v=e.d.m*(1.6-e.hp/e.max);if(v>cv){cv=v;c=e}}}
  if(c)for(const u of at)if(u.tg&&u.tg!==c&&canHit(u,c)&&edist(u,c)<=u.rng)u.tg=c}
function march(b,A){const S=b.legs[0];b.eta=hyp(S.x-b.mx,S.z-b.mz)/4.2+30;deploy(b.us,S.x,S.z,S.a,shapeFor(b,S.x,S.z),true,A.sk>0?paceOf(b.us):0)}
function retreat(p,A,b){b.st='home';b.t=G.t;A.back=(A.back||0)+1;const h=G.blds.find(q=>q.p===p&&q.k==='hospital');b.x=h?h.x+6:p.bx+rnd(10);b.z=h?h.z+6:p.bz+12;for(const u of b.us)u.pace=0;orderMove(b.us,b.x,b.z,false);if(b.op)b.op.go=true}

/* ---------- small teams and what they learn ---------- */
const secOf=a=>((Math.round(a/(Math.PI/4))%8)+8)%8;
// how strong each side of an enemy base proved to be when it was probed
function secCost(A,T,a){const S=T.p&&A.sec[T.p.i];if(!S)return 0;const o=S[secOf(a)];return o&&G.t-o.t<420?Math.min(110,o.v*.09):28}
function probed(p,A,b,k){const T=b.T;if(!T||!T.p||b.told)return;b.told=1;const S=A.sec[T.p.i]||(A.sec[T.p.i]={}),x=b.mx||T.x,z=b.mz||T.z,q=secOf(T.a??DM.atan2(z-T.z,x-T.x));S[q]={v:Math.max(b.met||0,guns(A,x,z,40,false)+foes(A,x,z,44))*k,t:G.t};A.probes=(A.probes||0)+1}
function withdraw(p,A,b){b.st='home';b.t=G.t;const c=nearPass(0,cellOf(p.bx+rnd(16)-8,p.bz+rnd(16)-8),12);b.x=c<0?p.bx:cx(c);b.z=c<0?p.bz:cz(c);for(const u of b.us){u.pace=0;u.st='normal'}orderMove(b.us,b.x,b.z,false)}
// borrow a handful of soldiers from the pool. Everyone else goes on building strength
function party(p,A,mine,k,n){const like={recce:{scout:5,fast:3,line:2},probe:{line:3,supv:4,supp:3,fast:2,scout:2,at:2},hit:{fast:5,scout:3,spec:4,snipe:3,at:3,supp:3,supv:3}}[k];
  const L=mine.filter(u=>(!u.bt||u.bt.st==='form')&&u.d.dmg&&like[ROLE[u.k]]&&!(u.claim>G.t)&&u.hp>u.max*.6&&!u.perch&&!u.tg).map(u=>[u,like[ROLE[u.k]]+rnd(2)-hyp(u.x-p.bx,u.z-p.bz)*.015]).sort((a,b)=>b[1]-a[1]);if(L.length<n)return null;
  const mech=L[0][0].arm!=='inf',us=L.filter(a=>(a[0].arm!=='inf')===mech).slice(0,n).map(a=>a[0]);if(us.length<n)for(const[u]of L)if(us.length<n&&!us.includes(u))us.push(u);
  const b={k,mis:k,tac:k,us,want:{},size:n,st:'ready',t0:G.t,t:G.t,p0:power(us),x:p.bx,z:p.bz,op:null,T:null,sp:0,seen:false,lift:null};for(const u of us){if(u.bt)u.bt.us=u.bt.us.filter(o=>o!==u);u.bt=b;u.pace=0}A.bats.push(b);return b}
// the campaign: build, then feel the enemy out, then limited operations, and only with real superiority an invasion
function campaign(p,A,mine){const F=mainFoe(p,A),own=power(mine.filter(u=>u.d.mv!==1)),c=p.cnt,known=F&&G.t-F.lookT<150,S=F&&A.sec[F.p.i],prob=S?Object.values(S).filter(o=>G.t-o.t<420).length:0;A.own=own;
  if(F){if(A.see[clamp(F.z/IC|0,0,IG-1)*IG+clamp(F.x/IC|0,0,IG-1)])F.lookT=G.t;for(const o of A.b.values())if(o.p===F.p&&G.t-o.t<2&&!o.e.d.civ)F.lookT=G.t}
  const base=!!c.factory&&!!c.power&&(c.refMet||0)>1&&(A.sk<1||!!c.data)&&(c.sentry||0)+(c.cannon||0)>1&&own>[700,1150,1500][A.sk],early=A.hit&&G.t-A.hit.t<200&&A.beat?90:0;
  if(A.phase==='build'&&G.t>A.small&&c.factory&&c.power&&own>380)A.phase='probe';
  if(A.phase==='probe'&&(G.t>A.calm-early&&base&&(prob>0||G.t>A.calm+90)||G.t>A.calm+240))A.phase='war';
  const need=F?F.est+guns(A,F.x,F.z,70,false)*.8:0;
  if(A.phase==='war'&&F&&G.t>A.calm+[360,290,230][A.sk]&&own>1600&&(known&&own>need*[1.7,1.45,1.35][A.sk]||G.t>A.calm+900&&own>need)){A.phase='invade';A.invT=G.t}
  if(A.phase==='invade'&&(!F||own<need*.8&&G.t-A.invT>60)&&G.t<A.calm+1500)A.phase='war';
  // small teams, one at a time
  if(A.phase==='build'){if(G.t>[420,330,260][A.sk]&&G.t>A.recT&&own>260){A.recT=G.t+[200,150,110][A.sk];recce(p,A,mine)}return}
  if(F&&G.t>(A.cvT||0)&&!A.bats.some(b=>b.mis==='covert')){A.cvT=G.t+(covertTeam(p,A,mine,F)?[210,150,105][A.sk]*(.8+rnd(.5)):15)} // covert teams keep their own clock
  if(G.t<A.smT||A.bats.filter(b=>b.mis&&b.mis!=='strike'&&b.mis!=='covert').length>=(A.sk>1?2:1))return;
  if(!F){recce(p,A,mine);A.smT=G.t+50;return}
  const L=[['recce',known?.4:2.2],['probe',prob<2?3:prob<4?1.4:.5],['hit',1.1+A.doc.w.raid*.55+(A.phase==='war'?.4:0)]].map(([k,w])=>[k,w*(A.tac[k]||1)*(k===A.lastS?.45:1)]),k=pickW(L);A.lastS=k;let ok=false;
  if(k==='recce')ok=recce(p,A,mine);else if(k==='probe')ok=probe(p,A,mine,F);else{const n=4+(A.sk>0&&G.R()<.4?2:0),T=softSpot(p,A,F,false,1);if(T){const b=party(p,A,mine,'hit',n);if(b){ok=!!send(p,A,b,T,null,true);if(!ok)dissolve(A,b)}}}
  A.smT=G.t+(ok?[95,65,45][A.sk]:12)*(.8+rnd(.5))}
// a mixed handful of soldiers who work unseen near the enemy and choose their own targets
function covertTeam(p,A,mine,F){const L=mine.filter(u=>u.arm==='inf'&&u.d.mv===0&&(u.d.dmg||u.k==='eng'&&!u.fixer||u.k==='medic')&&(!u.bt||u.bt.st==='form')&&!(u.claim>G.t)&&u.hp>u.max*.6&&!u.perch&&!u.tg&&!u.cop&&u.o.t!=='board'),us=[],k={};{const w=new Map(L.map(u=>[u,u.d.m*(.6+rnd(.8))]));L.sort((a,b)=>w.get(b)-w.get(a))}for(const u of L)if(us.length<4+A.sk&&(k[u.k]||0)<2){us.push(u);k[u.k]=(k[u.k]||0)+1}if(us.length<4||us.filter(u=>u.d.dmg).length<3)return false;
  const T=softSpot(p,A,F,false,1)||{x:F.x,z:F.z,p:F.p},b={k:'covert',mis:'covert',tac:'covert',us,want:{},size:us.length,st:'ready',t0:G.t,t:G.t,p0:power(us),x:p.bx,z:p.bz,op:null,T:null,sp:0,seen:false,lift:null};for(const u of us){if(u.bt)u.bt.us=u.bt.us.filter(o=>o!==u);u.bt=b;u.pace=0}A.bats.push(b);if(!send(p,A,b,T,null,true)){dissolve(A,b);return false}for(const u of us){u.sneak=1;u.st='quiet'}return true}
function recce(p,A,mine){let b=null,bs=-1;const look=(x,z,w)=>{const v=(G.t-A.last[clamp(z/IC|0,0,IG-1)*IG+clamp(x/IC|0,0,IG-1)])*w;if(v>bs){bs=v;b=[x,z]}};for(let q=0;q<4;q++)if(q!==p.q)look((G.start[q][0]+.5)*CS,(G.start[q][1]+.5)*CS,1);for(const q in A.foe){const f=A.foe[q];if(f.base)look(f.x,f.z,1.6)}
  if(!b)return false;const u=party(p,A,mine,'recce',3);if(!u)return false;const r=send(p,A,u,{x:b[0],z:b[1]},null,true);if(!r){dissolve(A,u);return false}for(const o of u.us)o.st='quiet';return true}
function probe(p,A,mine,F,side){const S=A.sec[F.p.i]||{},e=edgeOf(p,A,F);if(!e)return false;let a=side;if(a===undefined){const a0=DM.atan2(p.bz-e.z,p.bx-e.x);let bs=-1e9;for(let i=-3;i<=3;i++){const q=a0+i*.785,o=S[secOf(q)],s=(o?Math.min(500,G.t-o.t):420)-Math.abs(i)*70+rnd(90);if(s>bs){bs=s;a=q}}}
  const n=A.sk>1?6:5,b=party(p,A,mine,'probe',n);if(!b)return false;const T={x:e.x,z:e.z,p:F.p,a},ok=send(p,A,b,T,null,true,[a+Math.PI]);if(!ok)dissolve(A,b);return!!ok}
const edgeOf=(p,A,f)=>{let e=null,bd=1e9;for(const o of A.b.values())if(o.p===f.p&&!o.e.gone&&!o.e.d.civ){const d=hyp(o.x-p.bx,o.z-p.bz);if(d<bd){bd=d;e=o}}return e};

/* ---------- operations ---------- */
function send(p,A,b,T,op,flank,taken){if(b.k==='air'){b.legs=[];b.T=T;b.op=op;b.p0=power(b.us);b.st='assault';b.t=G.t;b.first=0;b.next=0;return true}
  if(b.k==='drop'){b.T=T;b.op=op;b.st='load';b.t=G.t;b.lift=null;return true}
  const S=approach(p,A,T,flank,taken);if(S===null)return null;if(S===false){A.cut=G.t;return false}
  const face=DM.atan2(T.z-S.z,T.x-S.x);b.T=T;b.op=op;b.p0=power(b.us);b.st='march';b.t=G.t;b.first=0;[b.mx,b.mz]=mid(b.us);b.legs=[{x:S.x,z:S.z,a:face}];
  if(flank){const vx=T.x+DM.cos(S.a)*92,vz=T.z+DM.sin(S.a)*92,c=vx>24&&vz>24&&vx<WORLD-24&&vz<WORLD-24?nearPass(0,cellOf(vx,vz),5):-1;if(c>=0&&hyp(b.mx-S.x,b.mz-S.z)>120)b.legs.unshift({x:cx(c),z:cz(c),a:face})}
  if(taken)taken.push(S.a);march(b,A);A.ops++;return true}
// soft targets for raiders, pilots and paratroopers
function softSpot(p,A,f,air,out){let b=null,bs=-1e9;for(const o of A.b.values()){if(o.p!==f.p||o.e.gone||o.e.d.wall)continue;const v=(o.e.d.takes?120:o.e.k==='power'?170:o.e.k==='data'?120:o.e.d.gen?70:o.e.d.makes?80:o.e.d.gun?5:o.e.d.civ?-90:50)-(air?flakAt(A,o.x,o.z)*.35:danger(A,o.x,o.z,30)*.3)+rnd(50)-(out?hyp(o.x-f.x,o.z-f.z)*-.6:0);if(v>bs){bs=v;b=o}}return b&&{x:b.x,z:b.z,p:f.p,e:b.e}}
const busyBat=b=>b.st==='march'||b.st==='staged'||b.st==='siege'||b.st==='assault'||b.st==='load';
function operations(p,A){for(const w of[...A.waves])if(G.t>=w.t){A.waves.splice(A.waves.indexOf(w),1);const b=w.b;if(b.st==='ready'&&b.us.length>2&&(alive(w.T.e)||A.b.size)){b.tac=w.tac;b.op=w.op;if(w.op&&!w.op.go)w.op.bats.push(b);send(p,A,b,w.T,w.op,w.flank,w.taken);b.hold=0}else b.hold=0}
  if(A.phase==='build'||A.phase==='probe'||G.t<A.opT)return;A.opT=G.t+3;const R=A.bats.filter(b=>b.st==='ready'&&!b.mis&&!b.hold);if(!R.length)return;
  let f=mainFoe(p,A);if(!f)return;
  if(A.sk>0)for(const q in A.foe){const o=A.foe[q];if(o.base&&o.est<f.est*.5&&hyp(o.x-p.bx,o.z-p.bz)<hyp(f.x-p.bx,f.z-p.bz)*1.4)f=o}
  const inv=A.phase==='invade',out=A.bats.filter(busyBat).reduce((n,b)=>n+power(b.us),0),cap=A.own*(inv?[.6,.75,.8]:[.32,.45,.5])[A.sk]-out; // never the whole army: the rest guards home
  // raiders, helicopters and paratroopers work on their own clock
  if(G.t>(A.rdT||0))for(const b of R)if(b.k==='raid'||b.k==='air'||b.k==='drop'){const T=softSpot(p,A,f,b.k!=='raid');if(!T||power(b.us)>cap+200)continue;if(b.k==='raid'&&danger(A,T.x,T.z,30)>power(b.us)*1.5&&G.t-b.t<90)continue;if(b.k==='air'&&flakAt(A,T.x,T.z)>power(b.us)*.9&&G.t-b.t<80)continue;b.tac='raid';if(send(p,A,b,T,null,true)){if(b.k==='raid')b.mis='strike';A.rdT=G.t+[100,65,45][A.sk];return}}
  if(seaRaid(p,A,R,f,cap)){A.opT=G.t+[60,45,35][A.sk];return}
  const M=R.filter(b=>BAT[b.k].r.tank||b.k==='jaeger'||b.k==='mixed').sort((a,b)=>power(b.us)-power(a.us));if(!M.length)return;
  const e=edgeOf(p,A,f);
  if(!e){let q=null,qs=-1;for(let i=0;i<24;i++){const x=clamp(f.x+rnd(260)-130,24,WORLD-24),z=clamp(f.z+rnd(260)-130,24,WORLD-24),v=G.t-A.last[(z/IC|0)*IG+(x/IC|0)];if(v>qs&&nearPass(0,cellOf(x,z),3)>=0){qs=v;q=[x,z]}}if(q){M[0].tac='sweep';send(p,A,M[0],{x:q[0],z:q[1]},null,false)}return} // nothing left on the map: sweep for survivors
  const T={x:e.x,z:e.z,p:f.p},bd=hyp(e.x-p.bx,e.z-p.bz),tw=G.towns.find(t=>t.p===f.p&&!t.sea&&t.blds.length&&hyp(t.x-p.bx,t.z-p.bz)<bd*.75);
  // only as many battalions as the plan allows; at least the smallest one if it leaves enough behind
  const pick=n=>{const o=[];let s=0;for(const b of M){const v=power(b.us);if(o.length<n&&(s+v<=cap)){o.push(b);s+=v}}if(!o.length){const b=M[M.length-1];if(power(b.us)<cap*1.35+120)o.push(b)}return o};
  const S=A.sec[f.p.i]||{},soft=Math.min(...Object.values(S).filter(o=>G.t-o.t<420).map(o=>o.v),1e9),wall=guns(A,T.x,T.z,46,false)+f.est*.55,need=Math.min(wall,soft<1e9?soft*1.25+f.est*.3:1e9)*A.doc.agg*(A.counter>G.t?.6:1)*(inv?.5:1)*[1,1,1.1][A.sk],G2=pick(inv?5:2+(A.sk>1?1:0)),me=power(G2.flatMap(b=>b.us)),wait=G.t-Math.min(...M.map(b=>b.t)),able=me>need||wait>[200,150,120][A.sk]&&me>need*.7;
  if(!G2.length)return;const sg=M.find(b=>b.k==='siege'&&power(b.us)<cap+200),tgt=softSpot(p,A,f,false),W=A.doc,L=[];
  if(inv)L.push(['invade',6]);if(able){if(G2.length>1){L.push(['pincer',1.2+W.flank*1.6],['waves',W===DOC.swarm?3:1.2])}else if(G2[0].us.length>13)L.push(['waves',W===DOC.swarm?2.4:.9]);L.push(['feint',.7+W.flank],['assault',1])}
  if(sg)L.push(['siege',1.2+guns(A,T.x,T.z,60,false)/500]);if(tgt&&danger(A,tgt.x,tgt.z,30)<me*1.2)L.push(['strike',1.7]);if(tw)L.push(['towns',able?.7:1.8]);
  if(!L.length)return;for(const l of L)l[1]*=(A.tac[l[0]]||1)*(l[0]===A.lastTac?.35:1);const k=pickW(L),op={bats:[],go:false,k},tk=[];
  const go=(b,T,flank,o=op)=>{b.tac=k;if(o)o.bats.push(b);const r=send(p,A,b,T,o,flank,tk);if(!r){if(o)o.bats.pop();b.tac=null;if(r===null)A.opT=G.t+1}return r};
  if(k==='invade'||k==='pincer')G2.forEach((b,i)=>go(b,T,i>0||G.R()<W.flank));
  else if(k==='assault')go(G2[0],T,A.sk>0&&G.R()<W.flank);
  else if(k==='siege')go(sg,T,false);
  else if(k==='towns')go(M[M.length-1],{x:tw.x,z:tw.z,p:f.p,town:tw},false);
  else if(k==='strike'){const b=G2[G2.length-1];if(go(b,tgt,true))b.mis='strike'}
  else if(k==='waves'){const Q=G2.length>1?G2:halve(A,G2[0]),gap=[38,30,24][A.sk],fl=G.R()<W.flank;go(Q[0],T,fl,null);Q.slice(1).forEach((b,i)=>{b.hold=1;A.waves.push({t:G.t+gap*(i+1),b,T,op:null,flank:fl,tac:k})});if(Q[0].st==='ready')for(const w of A.waves.splice(0))w.b.hold=0}
  else if(k==='feint'){const a=DM.atan2(p.bz-T.z,p.bx-T.x)+(G.R()<.5?1:-1)*1.2;probe(p,A,G.units.filter(u=>u.p===p),f,a);const b=G2[0];b.hold=1;A.waves.push({t:G.t+14,b,T,op:null,flank:true,taken:[a],tac:k})}
  if(op.bats.length||A.waves.length){A.lastTac=k;A.log=(A.log||[]);A.log.push([G.t|0,k,op.bats.reduce((n,b)=>n+b.us.length,0)||G2[0].us.length]);if(op.bats.length)A.op=op;A.counter=0;A.opT=Math.max(A.opT,G.t+(inv?[60,40,28]:[120,85,60])[A.sk]*(.8+rnd(.5)))}}
function halve(A,b){const q={...b,us:[],size:b.size>>1,t0:G.t};b.us.filter((u,i)=>i&1).forEach(u=>{u.bt=q;q.us.push(u)});b.us=b.us.filter(u=>u.bt===b);b.size-=q.size;A.bats.push(q);return[b,q]}
// paratroopers
function loadUp(p,A,b,t){let h=b.lift;if(h&&!alive(h)){dissolve(A,b);return}
  if(!h){h=G.units.find(u=>u.p===p&&u.k==='theli'&&!u.bt&&u.o.t==='idle'&&!u.cargo.length);if(!h){if(!p.que.hangar.some(q=>q.k==='theli'))enqueue(p,'theli');if(t>90){b.st='march';b.k='mixed';b.legs=[{x:b.x,z:b.z,a:0}];b.eta=5;b.t=G.t}return}b.lift=h;h.bt=b;b.fly=0;const s=nearPass(0,cellOf(b.x,b.z),8);orderMove([h],cx(s),cz(s))}
  if(!b.fly){const w=b.us.filter(u=>u!==h&&!h.cargo.includes(u));if(h.o.t==='idle')for(const u of w)if(u.o.t!=='board')orderBoard([u],h);
    if(h.cargo.length>=Math.min(12,b.us.length)||t>45&&h.cargo.length>4){b.fly=1;for(const u of w){u.bt=null}b.us=[...h.cargo];const a=rnd(6.28);let L=null,bs=1e9;for(let i=0;i<10;i++){const x=b.T.x+DM.cos(a+i*.63)*24,z=b.T.z+DM.sin(a+i*.63)*24,c=nearPass(0,cellOf(x,z),4);if(c<0)continue;const s=flakAt(A,cx(c),cz(c))+danger(A,cx(c),cz(c),20);if(s<bs){bs=s;L=[cx(c),cz(c)]}}if(!L){dissolve(A,b);h.bt=null;return}b.lz=L;orderMove([h],...L);h.drop=0}else if(t>80){for(const u of h.cargo)u.bt=null;dropOff(h);h.bt=null;dissolve(A,b)}return}
  if(b.fly===1&&(hyp(h.x-b.lz[0],h.z-b.lz[1])<5||h.o.t==='idle')){b.fly=2;orderPara([h],b.lz[0],b.lz[1]);b.t=G.t}
  else if(b.fly===2&&(!h.cargo.length&&G.t-b.t>4||G.t-b.t>16)){h.bt=null;b.lift=null;orderMove([h],p.bx+8,p.bz+8);if(!b.us.some(u=>G.units.includes(u))){dissolve(A,b);return}b.p0=power(b.us);b.st='assault';b.t=G.t;b.next=0;b.first=0;A.ops++}}

/* ---------- scouts ---------- */
function recon(p,A,mine){A.scouts=A.scouts.filter(u=>alive(u)&&u.p===p);const n=A.scouts.filter(u=>!u.d.orbit).length;
  if(n<1+(A.sk>1?1:0)){const u=mine.find(u=>u.k==='humvee'&&!u.scout&&(!u.bt||u.bt.st==='form'))||(G.t>45?mine.find(u=>u.k==='rifle'&&!u.bt&&!u.scout&&u.o.t==='idle'):null);if(u){u.scout=1;if(u.bt){u.bt.us=u.bt.us.filter(o=>o!==u)}u.bt=A;A.scouts.push(u)}}
  for(const u of mine)if(u.k==='uav'&&!u.scout){u.scout=1;u.bt=A;A.scouts.push(u)}
  for(const u of A.scouts){const run=u.hp<u.max*.45&&!u.d.orbit;if(run&&u.run!==1){u.run=1;orderMove([u],p.bx,p.bz);continue}if(u.run===1){if(u.o.t==='idle'){u.run=0;u.hp=Math.min(u.max,u.hp+u.max*.05)}continue}
    if(u.o.t!=='idle'||u.d.orbit&&u.wt>G.t)continue;if(u.d.orbit)u.wt=G.t+14;
    let b=null,bs=-1e9;const look=(x,z,v)=>{const age=Math.min(300,G.t-A.last[clamp(z/IC|0,0,IG-1)*IG+clamp(x/IC|0,0,IG-1)]);if(age<18)return;const s=v*age/60-hyp(x-u.x,z-u.z)*.045-danger(A,x,z,30)*(u.d.orbit?.002:.006)+rnd(3);if(s>bs){bs=s;b=[x,z]}};
    for(let q=0;q<4;q++)if(q!==p.q)look((G.start[q][0]+.5)*CS,(G.start[q][1]+.5)*CS,4.5);for(const q in A.foe){const f=A.foe[q];if(f.base){look(f.x+rnd(50)-25,f.z+rnd(50)-25,4)}}
    for(const t of G.towns)if(!t.sea||u.d.mv===3)look(t.x,t.z,1.6);for(const g of G.bridges)look(g.x,g.z,1.2);
    if(b){const c=u.d.mv===3?null:nearPass(0,cellOf(b[0],b[1]),16);const x=c==null||c<0?b[0]:cx(c),z=c==null||c<0?b[1]:cz(c);
      if(!u.d.orbit){const a=DM.atan2(u.z-z,u.x-x);orderMove([u],x+DM.cos(a)*13,z+DM.sin(a)*13)}else orderMove([u],x,z)}}}

/* ---------- forts ---------- */
const dark=p=>{let b=null,v=0;for(const t of G.towns)if(!t.wk&&t.p===p&&t.blds.length&&!t.grid&&!(t.gridT>G.t)&&KIND[t.kind].w*(t.acc+20)>v){v=KIND[t.kind].w*(t.acc+20);b=t}return b};
const dry=p=>{let b=null,v=0;for(const t of G.towns)if(!t.wk&&t.p===p&&t.blds.length&&t.lit&&!t.depot&&!(t.fuelT>G.t)&&KIND[t.kind].w*t.acc>v){v=KIND[t.kind].w*t.acc;b=t}return b};
// the road an attacker would really take, from the flow field around our own headquarters
function road(p,A){if(A.road&&G.t-A.road.t<40)return A.road;const hq=G.blds.find(b=>b.p===p&&b.k==='hq');if(!hq)return null;const c0=cellOf(hq.x,hq.z),f=field(0,'b'+hq.id,()=>ringCells(hq,0));if(!f)return A.road;
  const f0=mainFoe(p,A),d=threatDir(p,A);let sx=f0?f0.x:p.bx+DM.cos(d)*120,sz=f0?f0.z:p.bz+DM.sin(d)*120;if(A.hit&&G.t-A.hit.t<120&&G.R()<.5){sx=p.bx+DM.cos(d)*90;sz=p.bz+DM.sin(d)*90}
  let c=nearPass(0,cellOf(sx,sz),24);if(c<0||f[c]===65535)return A.road;let g=0;const P=[];while(f[c]>40&&g++<900){const x=c%N,y=c/N|0;let b=c;for(const[i,j]of NB){const k=(y+j)*N+x+i;if(f[k]<f[b])b=k}if(b===c)break;c=b;if(f[c]<330)P.push(c)}
  if(P.length<6)return A.road;const at=v=>P.reduce((a,b)=>Math.abs(f[b]-v)<Math.abs(f[a]-v)?b:a),m=at(170),o=at(230),n=at(130);return A.road={t:G.t,m,a:DM.atan2((o/N|0)-(n/N|0),o%N-n%N)}}
// every way an enemy could come: from known bases, from unexplored starts, over each nearby bridge, and wherever we were hit before
function avenues(p,A){if(A.ave&&G.t<A.aveT)return A.ave;A.aveT=G.t+35;const hq=G.blds.find(b=>b.p===p&&b.k==='hq');if(!hq)return A.ave||[];const f=field(0,'b'+hq.id,()=>ringCells(hq,0));if(!f)return A.ave||[];A.hits=A.hits.filter(h=>G.t-h.t<600);
  const S=[],O=[];for(const q in A.foe){const e=A.foe[q];if(e.base)S.push([e.x,e.z,3+e.grudge*1.5])}for(let q=0;q<4;q++)if(q!==p.q){const x=(G.start[q][0]+.5)*CS,z=(G.start[q][1]+.5)*CS;if(!S.some(s=>hyp(s[0]-x,s[1]-z)<70))S.push([x,z,G.t-A.last[(z/IC|0)*IG+(x/IC|0)]<200?.3:1.1])}
  for(const h of A.hits)S.push([h.ox,h.oz,h.v/220*(1-(G.t-h.t)/700)]);for(const g of G.bridges)if(g.hp>0&&hyp(g.x-p.bx,g.z-p.bz)<200)S.push([g.x,g.z,.6]);
  for(const[x,z,w]of S){let c=nearPass(0,cellOf(clamp(x,4,WORLD-4),clamp(z,4,WORLD-4)),24);if(c<0||f[c]===65535)continue;let g=0;const P=[];while(f[c]>40&&g++<1400){const X=c%N,Y=c/N|0;let b=c;for(const[i,j]of NB){const k=(Y+j)*N+X+i;if(f[k]<f[b])b=k}if(b===c)break;c=b;if(f[c]<330)P.push(c)}if(P.length<6)continue;
    const at=v=>P.reduce((a,b)=>Math.abs(f[b]-v)<Math.abs(f[a]-v)?b:a),m=at(170),o=at(230),n=at(130),s=O.find(v=>hyp(v.m%N-m%N,(v.m/N|0)-(m/N|0))<10);if(s){s.w+=w;continue}O.push({m,w,x:cx(m),z:cz(m),a:DM.atan2((o/N|0)-(n/N|0),o%N-n%N),d:DM.atan2(cz(m)-p.bz,cx(m)-p.bx)})}
  for(const v of O){v.g=0;for(const b of G.blds)if(b.p===p&&b.d.gun&&hyp(b.x-v.x,b.z-v.z)<28)v.g+=b.d.m;for(const h of A.hits)if(h.air)v.w*=.97}
  O.sort((a,b)=>b.w/(1+b.g/260)-a.w/(1+a.g/260));return A.ave=O}
// what has been thrown at us lately, by kind. Later attacks count for more
function pressure(A){const m={inf:0,light:0,heavy:0,air:0,ship:0};let n=0;for(const h of A.hits){const k=1-(G.t-h.t)/650;for(const a in h.m){m[a]+=h.m[a]*k;n+=h.m[a]*k}}for(const a in m)m[a]=n?m[a]/n:0;m.n=n;return m}
function aiPlace(p,k){const d=BLDS[k],hq=G.blds.find(b=>b.p===p&&b.k==='hq');if(!hq)return null;const A=p.ai.doc?p.ai:aiInit(p),R=G.R;
  if(k==='grid'||k==='depot'){const t=k==='grid'?dark(p):dry(p);if(!t)return null;const Z=KIND[t.kind].zone;for(let i=0;i<90;i++){const q=R()*6.283,r=Z+2+R()*6,x=Math.round(t.cx+DM.cos(q)*r),y=Math.round(t.cy+DM.sin(q)*r);if(canPlace(k,p,x,y))return[x,y]}return null}
  if(k==='ware'){ // halfway to the deposit that is farthest from its refinery
    let b=null,bd=26;for(const n of G.nodes)if(n.amt>0&&knows(p,n)){let d=1e9;for(const r of G.blds)if(r.p===p&&r.d.takes&&r.d.takes.includes(n.k))d=Math.min(d,hyp(r.x-n.x,r.z-n.z));if(d<200&&d>bd&&hyp(n.x-p.bx,n.z-p.bz)<150){bd=d;b=n}}if(b)for(let i=0;i<120;i++){const q=.95-i*.005,x=Math.round((p.bx+(b.x-p.bx)*q)/CS+(R()-.5)*12-d.w/2),y=Math.round((p.bz+(b.z-p.bz)*q)/CS+(R()-.5)*12-d.h/2);if(canPlace(k,p,x,y))return[x,y]}}
  const free=(x,y)=>{if(LOUD[k]&&zoneOf(x+d.w/2,y+d.h/2,7))return false;if(!d.sea)for(let yy=y-1;yy<=y+d.h;yy++)for(let xx=x-1;xx<=x+d.w;xx++)if(G.bg[yy*N+xx])return false;return true};
  if(d.gun&&k!=='samsite'){A.aveT=Math.min(A.aveT,G.t+4);for(const r of avenues(p,A).slice(0,3))for(let i=0;i<90;i++){const side=(i&1?1:-1)*(2.5+R()*(3+i*.09)),dep=(R()-.6)*(5+i*.1),x=Math.round(r.m%N+DM.cos(r.a)*dep-DM.sin(r.a)*side-d.w/2),y=Math.round((r.m/N|0)+DM.sin(r.a)*dep+DM.cos(r.a)*side-d.h/2);if(canPlace(k,p,x,y)&&free(x,y))return[x,y]}}
  if(k==='cpost'){ // forward posts: in a settlement of ours that lies outside our range, toward deposits we know but cannot reach, else out along the avenues
    const T=G.towns.filter(t=>!t.wk&&t.p===p&&t.blds.length&&t.acc>40&&!t.post&&!inCmd('refMet',p,t.cx,t.cy)).map(t=>[t,KIND[t.kind].w+G.nodes.reduce((n,q)=>n+(q.amt>0&&knows(p,q)&&hyp(q.x-t.x,q.z-t.z)<(KIND[t.kind].zone+20)*CS&&!inCmd('refMet',p,q.x/CS-1.5,q.z/CS-1.5)?3:0),0)]).sort((a,b)=>b[1]-a[1])[0];
    if(T&&R()<.6){const t=T[0],Z=KIND[t.kind].zone;for(let i=0;i<90;i++){const q=R()*6.283,r=Z+R()*(POST_R-2),x=Math.round(t.cx+DM.cos(q)*r),y=Math.round(t.cy+DM.sin(q)*r);if(canPlace(k,p,x,y))return[x,y]}}
    const far=G.nodes.filter(n=>n.amt>0&&knows(p,n)&&!inCmd('refMet',p,n.x/CS-1.5,n.z/CS-1.5)).sort((a,b)=>hyp(a.x-p.bx,a.z-p.bz)-hyp(b.x-p.bx,b.z-p.bz)).slice(0,2).map(n=>DM.atan2(n.z-p.bz,n.x-p.bx)),V=[...far,...avenues(p,A).map(v=>v.d)];for(let i=0;i<220;i++){const a=(V.length?V[i%V.length]:R()*6.28)+(R()-.5)*(.4+i*.012),r=33-i*.07-R()*4,b=G.blds.filter(b=>b.p===p&&b.k==='cpost').some(b=>hyp(b.cx-hq.cx-2-DM.cos(a)*r,b.cy-hq.cy-2-DM.sin(a)*r)<17),x=Math.round(hq.cx+1+DM.cos(a)*r),y=Math.round(hq.cy+1+DM.sin(a)*r);if(!b&&canPlace(k,p,x,y)&&free(x,y))return[x,y]}return null}
  let slip=null;const av=avenues(p,A)[0],toC=d.gun&&av?av.d:threatDir(p,A);for(let i=0;i<260;i++){const r=d.sea?26+R()*30:(d.gun?7:5)+R()*(8+i*.05),a=d.gun?toC+(R()-.5)*2.4:R()*6.283,x=Math.round(hq.cx+2+DM.cos(a)*r-d.w/2),y=Math.round(hq.cy+2+DM.sin(a)*r-d.h/2);if(canPlace(k,p,x,y)&&free(x,y)){if(k!=='dockyard'||deepBy({x:(x+d.w/2)*CS,z:(y+d.h/2)*CS}))return[x,y];slip=slip||[x,y]}}return slip}
function fortify(p,A,M){const min=G.t/60,c=p.cnt,q=p.que.def;if(q.length||!has(p,'barracks')||!has(p,'factory')&&M<200)return;const k=A.doc.fort*[.55,.9,1.15][A.sk],hot=A.hit&&G.t-A.hit.t<150?1.5:1,Q=pressure(A),bad=Math.min(5,Q.n/420),air=Math.max(A.mix.air,Q.air),tank=Q.n>120?(Q.light+Q.heavy)*.75+(A.mix.light+A.mix.heavy)*.25:A.mix.light+A.mix.heavy,g=(c.sentry||0),n=(c.cannon||0),s=(c.samsite||0);
  if(g<1)return enqueue(p,'sentry');if(M<170||min<3)return;
  const want=Math.min(20,(min-2)*.62*k*hot+bad*k);
  if(allowed(p,'samsite')&&s<Math.min(6,air*14*k+(min>9?1:0)))return enqueue(p,'samsite');
  if(g+n<want)return enqueue(p,allowed(p,'cannon')&&n<g*(1.9*tank+.15)?'cannon':'sentry');
  if(A.sk>0&&g+n>=2)bulwark(p,A,M)}
// barrier belts across the road: wire outside, then a wall with a gate and sniper towers, then a trench for the garrison
function dugIn(p,A){for(const b of A.bats)if(b.k==='guard'&&b.st==='hold'&&!b.bags&&G.t-b.t0>25&&pool(p,'M')>160&&b.us.length>2){b.bags=1;const c=DM.cos(b.face),s=DM.sin(b.face),x=b.x/CS+c*3,y=b.z/CS+s*3,n=buildLine(p,'sandbag',lineCells([[Math.round(x-s*-3),Math.round(y+c*-3)],[Math.round(x-s*3),Math.round(y+c*3)]]));if(n){const w=G.bg[Math.round(y)*N+Math.round(x)];if(w&&w.k==='sandbag')orderCover([...b.us],w)}return}}
function bulwark(p,A,M){if(G.t<A.wallT||M<190)return;A.wallT=G.t+18;const V=avenues(p,A).map(r=>{const k=Object.keys(A.walled).find(k=>{const[a,b]=k.split('|');return hyp(a-r.m%N,b-(r.m/N|0))<11});return[r,k,k?A.walled[k]:0]}),pick=V.find(v=>v[2]<4&&(v[1]||Object.keys(A.walled).length<3+A.sk*2)&&v[0].w>.8);if(!pick)return;const[r,wk]=pick,[X,Y]=wk?wk.split('|').map(Number):[r.m%N,r.m/N|0];if(wk&&A.wallA[wk]===undefined)A.wallA[wk]=r.a;const wa=wk?A.wallA[wk]:r.a,c=DM.cos(wa),s=DM.sin(wa),id=X+'|'+Y,st=pick[2];A.wallA[id]=wa;
  const at=(d,l)=>[Math.round(X+c*d-s*l),Math.round(Y+s*d+c*l)],w=has(p,'data')&&M>700?'fwall':has(p,'factory')?'wall':'mfence';
  if(st===0){if(!allowed(p,w)||M<BLDS[w].m*17+120)return;const L=lineCells([at(6,-8),at(6,8)]),n=buildLine(p,w,L);A.walled[id]=1;if(n>6)for(const i of[8,7,9,6,10]){const b=L[i]&&solid(p,...L[i]);if(b&&gateFit(b)){if(!toGate(b))break;return}}
    for(const i of[8,7,9]){const b=L[i]&&solid(p,...L[i]);if(b){drop1(b);rebuildNav();return}}} // no straight run for a gate: leave a gap
  else if(st===1){for(const l of[-5,5]){for(const d of[0,1,-1]){const b=solid(p,...at(6,l+d));if(b){toTower(b);break}}}A.walled[id]=2}
  else if(st===2){buildLine(p,'barbed',lineCells([at(11,-9),at(11,9)]));A.walled[id]=3}
  else{buildLine(p,'trench',lineCells([at(2,-6),at(2,6)]));A.walled[id]=4}}
function manTowers(p,A,mine){for(const b of G.blds)if(b.p===p&&b.k==='wtower'&&b.cargo.length<2&&!(b.manT>G.t)){const u=mine.find(u=>u.k==='snipe'&&(!u.bt||u.bt.st==='form')&&u.o.t!=='board')||(b.cargo.length?null:mine.find(u=>(u.k==='mgun'||u.k==='rock')&&(!u.bt||u.bt.st==='form')&&u.o.t!=='board'));if(u){if(u.bt)u.bt.us=u.bt.us.filter(o=>o!==u);u.bt=A;u.claim=G.t+60;b.manT=G.t+25;orderBoard([u],b)}else b.manT=G.t+10}
  for(const u of mine)if(u.bt===A&&!u.scout&&!u.perch&&u.o.t==='idle')u.bt=null}
// small dug-in garrisons in the towns and at the crossings nearest the enemy
function garrisons(p,A,mine){if(G.t<A.grdT||A.sk<1||G.t<270)return;A.grdT=G.t+30;const H=A.bats.filter(b=>b.k==='guard'),max=Math.min(6,1+(p.pop/45|0));if(H.length>=max)return;const d=threatDir(p,A),S=[];
  for(const t of G.towns)if(t.p===p&&!t.sea)S.push([t.x,t.z,hyp(t.x-p.bx-DM.cos(d)*90,t.z-p.bz-DM.sin(d)*90)-(t.wk?0:15)]);for(const v of avenues(p,A).slice(0,4))S.push([v.x-DM.cos(v.d)*5,v.z-DM.sin(v.d)*5,40-v.w*14]);for(const g of G.bridges)if(g.hp>0){const q=hyp(g.x-p.bx,g.z-p.bz);if(q<230){const e=bridgeEnd({x:p.bx,z:p.bz},g),a=DM.atan2(p.bz-e[1],p.bx-e[0]);S.push([e[0]+DM.cos(a)*9,e[1]+DM.sin(a)*9,q*.5])}}
  S.sort((a,b)=>a[2]-b[2]);const s=S.find(s=>!H.some(b=>hyp(b.x-s[0],b.z-s[1])<26));if(!s)return;const us=mine.filter(u=>(!u.bt||u.bt.st==='form')&&u.arm==='inf'&&u.d.dmg&&u.claim<G.t).sort((a,b)=>hyp(a.x-s[0],a.z-s[1])-hyp(b.x-s[0],b.z-s[1])).slice(0,5);if(us.length<4)return;
  const b={k:'guard',us,want:{},size:5,st:'hold',t0:G.t,t:G.t,p0:power(us),x:s[0],z:s[1],face:d,op:null,T:null,seen:true};for(const u of us){if(u.bt)u.bt.us=u.bt.us.filter(o=>o!==u);u.bt=b;u.st='hold'}deploy(us,b.x,b.z,d,'loose');A.bats.push(b)}
// note who hit us, from which side and with what
function remember(p,A,a){const L=[...A.u.values()].filter(o=>o.e.d.dmg&&G.t-o.t<6&&hyp(o.x-a.x,o.z-a.z)<48);if(!L.length)return;const v=L.reduce((n,o)=>n+worth(o.e),0),m={};for(const o of L)m[o.e.arm]=(m[o.e.arm]||0)+worth(o.e);let x=0,z=0;for(const o of L){x+=o.x/L.length;z+=o.z/L.length}
  const d=DM.atan2(z-p.bz,x-p.bx),h=A.hits.find(h=>G.t-h.t<45&&Math.abs(angd(h.d,d))<.8);if(h){h.t=G.t;if(v>h.v){h.v=v;h.m=m}return}
  const c=nearPass(0,cellOf(clamp(p.bx+DM.cos(d)*105,6,WORLD-6),clamp(p.bz+DM.sin(d)*105,6,WORLD-6)),20);A.hits.push({t:G.t,d,v,m,ox:c<0?x:cx(c),oz:c<0?z:cz(c),air:(m.air||0)>v*.7,p:L[0].p});A.aveT=0;if(A.hits.length>14)A.hits.shift();
  for(const k in A.mix)A.mix[k]=A.mix[k]*.75+(m[k]||0)/v*.25}
// a massed rush on the base. Hold it with everything near, then hit back while the attacker's own house stands empty
function blitz(p,A,mine){let near=0,fast=0;const who={};for(const o of A.u.values())if(G.t-o.t<8&&hyp(o.x-p.bx,o.z-p.bz)<105){const w=worth(o.e);near+=w;if(o.e.arm!=='inf')fast+=w;who[o.p.i]=(who[o.p.i]||0)+w}const own=A.own||power(mine);let B=A.blitz;
  if(!B){if(near>Math.min([950,700,600][A.sk],Math.max(320,own*(fast>near*.6?.22:.32)))){let q=null;for(const k in who)if(q===null||who[k]>who[q])q=k;B=A.blitz={t:G.t,peak:near,own,low:0,p:G.players[q]};A.blitzN=(A.blitzN||0)+1;
      if(near>own*.45)for(const b of A.bats)if((b.st==='march'||b.st==='staged')&&b.tac!=='counter'&&!b.mis)retreat(p,A,b)}else return}
  B.peak=Math.max(B.peak,near);const t=G.t-B.t,f=A.foe[B.p.i];
  if(!(B.rt>G.t)){B.rt=G.t+12;const o=[...A.u.values()].filter(o=>o.p===B.p&&G.t-o.t<8&&hyp(o.x-p.bx,o.z-p.bz)<105);if(o.length)remember(p,A,o[rnd(o.length)|0])}
  if(has(p,'barracks')&&p.que.inf.length<4+A.sk*2&&near>own*.4)enqueue(p,fast>near*.5?'rock':'mgun'); // emergency levy
  if(!p.que.def.length&&A.sk>0)enqueue(p,fast>near*.5&&allowed(p,'cannon')?'cannon':'sentry');
  const broke=near<B.peak*.45,empty=A.sk>0&&t>10&&f&&near>f.est*.55&&own>near*1.25; // their army is here, so it is not there
  if((broke||empty)&&!B.done&&G.t>A.ctT&&f&&!B.p.dead&&(own>B.peak*[.9,.55,.45][A.sk]||empty)){if(strikeBack(p,A,mine,B,f,broke)){B.done=1;A.ctT=G.t+[220,150,110][A.sk]}}
  B.low=near<B.peak*.2?B.low+1:0;if(B.low>8||t>160)A.blitz=null}
function strikeBack(p,A,mine,B,f,broke){const own=power(mine),cap=own*(broke?[.35,.5,.6]:[.2,.3,.38])[A.sk],P=mine.filter(u=>u.d.dmg&&ROLE[u.k]&&!u.d.plane&&!u.d.orbit&&u.d.mv!==1&&u.d.mv!==3&&!u.perch&&!u.boarded&&u.bt!==A&&u.hp>u.max*.45&&u.k!=='arty'&&(!u.bt||['form','ready','home'].includes(u.bt.st)&&!u.bt.hold)&&(broke||!u.tg)).sort((a,b)=>(b.arm!=='inf')*2+b.sp*.1-(a.arm!=='inf')*2-a.sp*.1);
  const us=[];let s=0;for(const u of P){if(s+worth(u)>cap)continue;us.push(u);s+=worth(u);if(us.length>=70)break}if(us.length<6||s<220)return false;
  const e=f.base&&edgeOf(p,A,f),wall=e?guns(A,e.x,e.z,46,false):0,soft=f.base&&softSpot(p,A,f,false),strong=e&&s>wall*1.1+f.seen*.3;let T=strong?{x:e.x,z:e.z,p:f.p}:soft?soft:null;
  if(!T){const o=[...A.u.values()].filter(o=>o.p===f.p).sort((a,b)=>hyp(b.x-p.bx,b.z-p.bz)-hyp(a.x-p.bx,a.z-p.bz))[0];if(!o)return false;T={x:o.x,z:o.z,p:f.p}} // base unknown: chase them back the way they came
  const n={};for(const u of us)n[ROLE[u.k]]=(n[ROLE[u.k]]||0)+1;const b={k:(n.tank||0)+(n.fast||0)+(n.supv||0)>us.length*.6?'armor':'mixed',tac:'counter',us:[],want:{},size:us.length,st:'ready',t0:G.t,t:G.t,p0:s,x:p.bx,z:p.bz,op:null,T:null,sp:0,seen:false,lift:null};
  for(const u of us){if(u.bt)u.bt.us=u.bt.us.filter(o=>o!==u);u.bt=b;u.claim=0;u.st='normal';b.us.push(u)}A.bats.push(b);if(!strong&&T.e)b.mis='strike';
  const r=send(p,A,b,T,null,G.R()<.35+A.doc.flank*.4,[]);if(!r){dissolve(A,b);return false}(A.log=A.log||[]).push([G.t|0,'counter',us.length]);if(A.phase==='build')A.phase='probe';return true}
function defend(p,A,mine){blitz(p,A,mine);const a=p.alert;if(!a||G.t-a.t>4)return;A.hit={x:a.x,z:a.z,t:G.t};if(hyp(a.x-p.bx,a.z-p.bz)<130)remember(p,A,a);if(G.t<A.defT)return;A.defT=G.t+[6,4,3][A.sk];const home=hyp(a.x-p.bx,a.z-p.bz),f=foes(A,a.x,a.z,42);for(const q in A.foe)if([...A.u.values()].some(o=>o.p===A.foe[q].p&&hyp(o.x-a.x,o.z-a.z)<40))A.foe[q].grudge=Math.min(1.5,A.foe[q].grudge+.1);
  if(home>130&&f>900)return;const C=mine.filter(u=>u.d.dmg&&!u.d.plane&&!u.d.orbit&&u.d.mv!==1&&u.bt!==A&&!(u.tg&&u.o.t!=='idle')&&(!u.bt||u.bt.st==='form'||u.bt.st==='ready'||u.bt.st==='home'||u.bt.st==='hold'&&hyp(u.x-a.x,u.z-a.z)<45||(home<60||A.blitz)&&u.bt.st==='march'&&u.bt.tac!=='counter'&&hyp(u.x-a.x,u.z-a.z)<170)).sort((x,y)=>hyp(x.x-a.x,x.z-a.z)-hyp(y.x-a.x,y.z-a.z));
  let s=0;const go=[];for(const u of C){if(hyp(u.x-a.x,u.z-a.z)>(home<60?200:90))break;go.push(u);s+=worth(u);if(s>f*(A.blitz?2.6:1.5)+90)break} // enough to win, not the whole army
  if(go.length){const[x,z]=mid(go);deploy(go,a.x,a.z,DM.atan2(a.z-z,a.x-x),terrain(a.x,a.z,18).k==='open'?'line':'loose');if(s>f*1.8&&f>150){A.counter=G.t+50;A.beat=1}}}

/* ---------- spies, engineers, stolen aircraft ---------- */
function espionage(p,A,mine){if(G.t<A.spyT||A.sk<1&&G.t<720)return;A.spyT=G.t+4;const f=mainFoe(p,A);
  // engineers mend what is broken, bridges too when the army is cut off
  const en=mine.filter(u=>u.k==='eng'&&(!u.bt||u.fixer));if(en.length){let w=null;if(A.cut&&G.t-A.cut<60){w=G.bridges.filter(b=>b.hp<=0).sort((a,b)=>hyp(a.x-p.bx,a.z-p.bz)-hyp(b.x-p.bx,b.z-p.bz))[0]}w=w||G.blds.find(b=>b.p===p&&b.done>=1&&b.hp<b.max*.75&&!b.d.wall&&!b.d.civ&&danger(A,b.x,b.z,24)<60);const u=en.find(u=>u.o.t==='idle'||u.o.t==='amove'||u.o.t==='aid'&&!u.o.e.isB);if(w&&u){u.fixer=1;orderFix([u],w)}}
  else if(A.cut&&G.t-A.cut<60&&!p.que.inf.some(q=>q.k==='eng'))p.que.inf.unshift({k:'eng',f:0});
  const ghosts=mine.filter(u=>u.k==='spy'||u.k==='pilot'&&!u.val&&!u.adrift&&u.o.t!=='report'&&!crewDue(p,'pilot'));if(has(p,'data')&&f&&f.base){const n=ghosts.filter(u=>u.k==='spy').length+p.que.inf.filter(q=>q.k==='spy').length;if(n<A.sk+(A.sk>1&&p.pop>200?1:0)&&pool(p,'M')>150&&G.t>(A.spyN||0)){A.spyN=G.t+[200,110,70][A.sk];enqueue(p,'spy')}
    if(A.sk>1&&has(p,'hangar')&&!ghosts.some(u=>u.k==='pilot')&&G.t>(A.pilN||420)&&[...A.b.values()].some(o=>o.e.k==='aero'||o.e.k==='hangar')){A.pilN=G.t+260;enqueue(p,'pilot')}}
  for(const u of ghosts){if(u.o.t==='enter'||!f)continue;const L=[...A.b.values()].filter(o=>o.p===f.p&&!o.e.gone&&!o.e.d.civ&&!o.e.d.wall&&!o.e.d.gun);if(!L.length)continue;
    if(u.k==='pilot'){const o=L.find(o=>o.e.k==='aero'||o.e.k==='hangar');if(o)orderAttack([u],o.e);continue}
    if(u.wt===0){u.wt=G.t;const a=DM.atan2(p.bz-f.z,p.bx-f.x)+rnd(2)-1,c=nearPass(0,cellOf(f.x+DM.cos(a)*52,f.z+DM.sin(a)*52),14);if(c>=0)orderMove([u],cx(c),cz(c));continue} // wait outside until it counts
    const strike=A.op&&A.op.go&&G.t-A.op.goT<25&&A.op.bats.some(b=>b.T&&b.T.p===f.p);if(u.o.t!=='idle'&&!strike)continue;if(!strike&&G.t-u.wt<100)continue;
    const by=(...k)=>L.find(o=>k.includes(o.e.k)),stale=G.t-Math.max(...L.map(o=>o.t))>50,o=strike?by('power','hq','factory','barracks'):pool(p,'M')<150?by('refMet','refOil','refUra'):stale?by('data'):null;orderAttack([u],(o||L[rnd(L.length)|0]).e)}}

/* ---------- aircraft and ships ---------- */
function airWar(p,A,mine){if(G.t<A.airT||A.phase==='build'||A.phase==='probe')return;A.airT=G.t+[14,9,6][A.sk];const J=mine.filter(u=>u.d.plane&&!u.fly&&u.ammo>=u.d.ammo&&u.o.t==='idle'&&u.d.hit.includes('g')),f=mainFoe(p,A);if(f&&J.length>=(A.sk>0?2:1)){
    const near=A.op&&A.op.go&&G.t-A.op.goT<50?A.op.bats.find(b=>b.us.length&&b.T):null;let b=null,bs=-1e9;for(const o of A.b.values())if(o.p===f.p&&!o.e.gone&&!o.e.d.wall&&!o.e.d.civ){const v=(o.e.k==='power'?150:o.e.k==='data'?130:o.e.d.takes?110:o.e.d.makes?100:o.e.d.gun?90:60)+(near&&hyp(o.x-near.T.x,o.z-near.T.z)<45?o.e.d.gun?190:70:0)-flakAt(A,o.x,o.z)*(A.sk>0?.28:.05)/Math.max(1,J.length*.4)+rnd(50);if(v>bs){bs=v;b=o}}if(b&&bs>-60)orderAttack(J,b.e)}
  // interceptors cover the troops in the field when the enemy flies
  if(A.mix.air>.03){const b=A.bats.find(b=>(b.st==='assault'||b.st==='siege'||b.st==='march')&&b.us.length>3&&b.mx!==undefined),L=b?mine.filter(u=>u.k==='inter'&&!u.fly&&u.ammo>=u.d.ammo&&u.o.t==='idle'):[];if(L.length>1)orderMove(L.slice(0,2),b.mx,b.mz)} // one always stays home
  for(const g of mine)if(g.k==='gunship'||g.k==='auav'){if(g.bt&&g.bt!==A||g.o.t==='atk')continue;const b=A.bats.find(b=>b.st==='assault'||b.st==='siege');if(b&&b.us.length){let e=null,bd=60;for(const o of A.b.values())if(!o.e.gone&&!o.e.d.civ){const d=hyp(o.x-b.mx,o.z-b.mz);if(d<bd){bd=d;e=o}}if(e&&flakAt(A,e.x,e.z)<900)orderAttack([g],e.e)}else if(g.o.t==='idle'&&hyp(g.x-p.bx,g.z-p.bz)>40)orderMove([g],p.bx+10,p.bz)}}
// while still preparing, nobody goes looking for land or farms on a rival's doorstep
const tooNear=(p,A,t)=>G.t<A.small&&G.players.some(q=>q!==p&&!q.dead&&hyp(t.x-q.bx,t.z-q.bz)<Math.max(105,hyp(t.x-p.bx,t.z-p.bz)*.7));
// how much of the middle of the map is sea: decides whether a commander bothers with ships and landings
const seaShare=()=>{if(G.seaS===undefined){let w=0,n=0;for(let y=N*.12|0;y<N*.88;y+=3)for(let x=N*.12|0;x<N*.88;x+=3){n++;if(G.T[y*N+x]===1)w++}G.seaS=w/n}return G.seaS};
const seaGoing=A=>A.doc===DOC.sea||seaShare()>.19;
// how near ships can get to a building we know of: looked up once, a few new ones each time, because it is slow far from the coast
function shoreBy(A,b,o){const W=A.wet||(A.wet=new Map());let c=W.get(b.id);if(c===undefined){if(o.n<=0)return -2;o.n--;c=nearPass(1,cellOf(b.x,b.z),17);W.set(b.id,c)}return c}
function seaWar(p,A,mine){if(G.t<A.seaT)return;A.seaT=G.t+[16,11,8][A.sk];const S=mine.filter(u=>u.d.mv===1&&u.d.dmg);if(!S.length)return;
  const dock=G.blds.find(b=>b.p===p&&b.k==='dockyard'&&b.done>=1);
  for(const u of S)if(dock&&u.hp<u.max*.42&&hyp(u.x-dock.x,u.z-dock.z)>16&&!(u.wt>G.t)){u.wt=G.t+45;orderMove([u],dock.x+rnd(8)-4,dock.z+dock.h*CS/2+3)} // the yard repairs them
  const B=S.filter(u=>u.o.t==='idle'&&!(u.wt>G.t)&&u.hp>u.max*.6);if(!B.length)return;
  // a convoy at sea comes first
  const cv=A.bats.find(b=>b.sea&&b.craft&&b.craft.some(alive));if(cv){const l=cv.craft.find(alive);if(cv.sail){orderMove(B.filter(u=>!u.d.min).slice(0,4),cv.beach.x,cv.beach.z,true);return}if(hyp(B[0].x-l.x,B[0].z-l.z)>20){orderMove(B.slice(0,3),l.x,l.z,true);return}}
  let t=null,bd=1e9;for(const o of G.towns)if(o.sea&&o.p!==p&&o.blds.length&&(!o.p||G.t>A.small)&&!tooNear(p,A,o)){const d=hyp(o.x-B[0].x,o.z-B[0].z)+(o.p?60:0);if(d<bd){bd=d;t=o}}
  if(t&&(!t.p||B.length>2)){orderMove(B.filter(u=>u.k!=='destro').concat(B).slice(0,3),t.x,t.z,true);return}
  if(A.phase!=='war'&&A.phase!=='invade')return;
  // enemy ships we know of, then whatever stands within reach of the water. Destroyers shell from far out, the others stand by them
  let e=null,bs=1e9;for(const o of A.u.values())if(o.e.d.mv===1&&!o.e.dead&&!shielded(o.e)){const d=hyp(o.x-B[0].x,o.z-B[0].z);if(d<bs&&d<110){bs=d;e=o}}
  if(e&&(B.length>1||e.e.d.m<=B[0].d.m)){orderMove(B,e.x,e.z,true);return}
  const D=B.filter(u=>u.k==='destro'),R=B.filter(u=>u.k!=='destro');
  if(D.length&&S.length>1){let w=null,ws=-1e9;const lim={n:3};for(const o of A.b.values()){if(o.e.gone||o.e.d.wall||o.e.d.civ||shielded(o.e))continue;const c=shoreBy(A,o.e,lim);if(c<0)continue;const v=(o.e.d.gun?150:o.e.d.makes||o.e.k==='power'?120:o.e.k==='hq'?90:60)-hyp(o.x-D[0].x,o.z-D[0].z)*.6-guns(A,cx(c),cz(c),21,false)*.12;if(v>ws){ws=v;w=[o,c]}}
    if(w){orderAttack(D,w[0].e);if(R.length)orderMove(R,D[0].x+(cx(w[1])-D[0].x)*.5,D[0].z+(cz(w[1])-D[0].z)*.5,true);return}}
  if(R.length>2){let q=null,qs=1e9;const lim={n:3};for(const o of A.b.values()){const c=o.e.gone||o.e.d.wall||o.e.d.civ||shielded(o.e)?-1:shoreBy(A,o.e,lim);if(c<0||hyp(cx(c)-o.x,cz(c)-o.z)>15)continue;const d=hyp(o.x-R[0].x,o.z-R[0].z)+guns(A,o.x,o.z,20,false)*.15;if(d<qs){qs=d;q=o}}if(q)orderMove(R,q.x,q.z,true)}}
/* ---------- landings: a battalion goes by sea and comes ashore where nobody is waiting ---------- */
const crafts=(p,A)=>G.units.filter(u=>u.p===p&&u.k==='lcraft'&&!u.dead&&!u.bt&&!u.cargo.length&&(u.o.t==='idle'||u.o.t==='move')&&u.hp>u.max*.5);
function seaRaid(p,A,R,f,cap){if(!seaGoing(A)||G.t<(A.ldT||0))return false;const C=crafts(p,A);if(!C.length)return false;A.ldT=G.t+14;
  const M=R.filter(b=>b.k!=='air'&&b.k!=='drop'&&b.k!=='raid'&&power(b.us)<cap+260);if(!M.length)return false;const mp=Math.max(...M.map(b=>power(b.us))),T=[softSpot(p,A,f,false,1),softSpot(p,A,f,false)].filter(Boolean).sort((a,b)=>danger(A,a.x,a.z,34)-danger(A,b.x,b.z,34))[0];if(!T||danger(A,T.x,T.z,34)>mp*1.25)return false; // somewhere they can hold
  // a few stretches of coast near the target: the quietest one wins
  let B=null,bs=1e9;for(let i=0;i<9;i++){const a=i*.698,r=i?30:0,x=T.x+DM.cos(a)*r,z=T.z+DM.sin(a)*r;if(x<8||z<8||x>WORLD-8||z>WORLD-8)continue;const L=landOf(T.x,T.z),b=beachAt(x,z,C[0],L,20);if(!b)continue;const d=hyp(b.x-T.x,b.z-T.z);if(d>66)continue;const s=danger(A,b.x,b.z,24)+d*2.2+rnd(30);if(s<bs){bs=s;B=b}}
  if(!B)return false;const b=M.reduce((a,c)=>power(c.us)>power(a.us)?c:a);if(bs>power(b.us)*1.1)return false;
  const take=C.slice(0,3),own=nearPass(0,cellOf(b.mx??b.x,b.mz??b.z),10);if(own<0||!beachAt(cx(own),cz(own),C[0],seaLab().L[own],60))return false;
  // fill the holds: armor first, foot soldiers in the room that is left
  const L=[...b.us].filter(u=>canBoard(take[0],u)).sort((x,y)=>load1(y)-load1(x)||y.d.m-x.d.m||x.id-y.id),H=take.map(()=>[]),q=take.map(()=>0);for(const u of L){const l=load1(u);let i=q.findIndex(v=>v+l<=take[0].d.carry-(l>1?6:0));if(i<0)i=q.findIndex(v=>v+l<=take[0].d.carry);if(i>=0){q[i]+=l;H[i].push(u)}}
  const go=H.flat();if(go.length<6||power(go)<420)return false;for(const u of b.us)if(!go.includes(u)){u.bt=null;u.pace=0}
  b.us=go;b.T=T;b.op=null;b.tac='landing';b.st='load';b.t=G.t;b.sea=1;b.sail=0;b.beach=B;b.craft=take.filter((c,i)=>H[i].length);take.forEach((c,i)=>{if(H[i].length){c.bt=b;orderBoard(H[i],c)}});return true}
function seaLoad(p,A,b,t){b.craft=b.craft.filter(alive);const home=()=>{for(const c of b.craft){c.bt=null;const d=G.blds.find(q=>q.p===p&&q.k==='dockyard');if(d&&!c.cargo.length)orderMove([c],d.x+rnd(8)-4,d.z+d.h*CS/2+4)}b.craft=[]};
  const ab=c=>b.craft.some(q=>q.cargo.includes(c));if(!b.craft.length){b.sea=0;b.us=b.us.filter(u=>!u.dead);dissolve(A,b);return}
  if(!b.sail){const w=b.us.filter(u=>!ab(u));if(w.length&&t<95){if((G.tick+b.size)%60<15)for(const u of w)if(u.o.t==='idle'){const c=b.craft.find(q=>loadOf(q)+load1(u)<=q.d.carry);if(c)orderBoard([u],c)}return}
    const on=b.craft.reduce((n,c)=>n+c.cargo.length,0);if(on<4){for(const c of b.craft)if(c.cargo.length)orderLand([c],c.x,c.z);home();b.sea=0;dissolve(A,b);return}
    for(const u of w){u.bt=null;if(u.o.t==='board')u.o={t:'idle'}}b.us=b.us.filter(u=>!w.includes(u));b.sail=1;b.t=G.t;orderLand(b.craft,b.T.x,b.T.z);const C=b.craft.filter(c=>c.cargo.length),off=[];for(const c of C){const q=beachAt(b.beach.x,b.beach.z,c,0,20,off);if(q){off.push(q);Object.assign(c.o,{x:q.x,z:q.z,bc:q.bc});c.bc=q.bc}}return}
  if(b.craft.some(c=>c.cargo.length||c.o.t==='land')&&t<200)return;
  b.us=b.us.filter(u=>!u.adrift&&!ab(u));home();b.sea=0;if(!b.us.length){dissolve(A,b);return}b.p0=power(b.us);b.st='assault';b.t=G.t;b.next=0;b.first=0;A.ops++;A.landed=(A.landed||0)+1}

/* ---------- once a second ---------- */
function ai(p){const A=p.ai.doc?p.ai:aiInit(p),mine=[],M=pool(p,'M'),E=pool(p,'E'),min=G.t/60;for(const u of G.units)if(u.p===p&&!u.need)mine.push(u);A.rich=min>4;
  aiSee(p,A,mine);
  for(const t of['bld','def'])if(p.ready[t]){const s=aiPlace(p,p.ready[t]);if(s)place(p,p.ready[t],...s);else{if(p.ready[t]==='grid'){const q=dark(p);if(q)q.gridT=G.t+120}if(p.ready[t]==='depot'){const q=dry(p);if(q)q.fuelT=G.t+150}cancel(p,p.ready[t])}}
  if(has(p,'hq')&&!p.que.bld.length)for(let[k,n]of seaShare()>.19?AI_SEA:AI_PLAN){if(k==='*'){k=A.doc.plan[n];n=1+(k==='factory'||k==='barracks'?1:0)}if((p.cnt[k]||0)<n){if(allowed(p,k)){enqueue(p,k);break}else continue}}
  if(has(p,'power')&&!p.que.bld.length&&M>(p.cnt.grid?260:120)&&G.t>70&&(p.cnt.grid||0)<9){const t=dark(p);if(t&&enqueue(p,'grid'))A.lit=t}
  if(has(p,'refOil')&&!p.que.bld.length&&M>420&&p.res.oil>200&&G.t>200&&(p.cnt.depot||0)<5&&dry(p))enqueue(p,'depot');
  if(has(p,'hq'))fortify(p,A,M);
  if(M>150&&A.sk>0){let n=0,w=null,wf=.75;for(const b of G.blds)if(b.p===p){if(b.mend)n++;else if(!b.d.bar&&canMend(b)&&b.hp/b.max<wf){wf=b.hp/b.max;w=b}}if(w&&n<1+A.sk)repair(w)} // patch up the worst hit building
  if(M>380&&E>130&&G.t-A.upT>14/p.diff){A.upT=G.t; // improve what we have
    if(!p.lab.length){const o=[],s={inf:0,veh:0,air:0,nav:0};for(const u of mine)if(u.d.dmg)s[u.d.cat]+=u.d.m;for(const c in s)for(let i=0;i<3;i++)if(s[c]>150&&techOk(p,c,i))o.push([[c,i],s[c]*(i===2?.5:1)]);if(o.length)research(p,...pickW(o))}
    if(!G.blds.some(b=>b.p===p&&b.up)){const o=G.blds.filter(b=>b.p===p&&b.lvl<3&&UPTEXT[b.k]&&!b.d.wall);if(o.length)upgrade(o[rnd(o.length)|0])}}
  if(M>520&&!p.que.bld.length&&G.t>540&&has(p,'data')&&(p.cnt.cpost||0)<1+A.sk+(min>16?1:0)&&G.t>(A.cpT||0)){A.cpT=G.t+150;enqueue(p,'cpost')}
  if(M>1100&&!p.que.bld.length&&has(p,'data')){const k=G.R()<.55?'factory':'barracks';if((p.cnt[k]||0)<6)enqueue(p,k)}
  if(G.t-A.bal>(p.low?4:9)){A.bal=G.t;const T=mine.filter(u=>u.d.haul),lk=E>M*1.6?['met','rem']:M>E*1.6?['oil','ura']:null; // send trucks where the shortage is
    if(lk){const o=T.filter(u=>u.want&&!lk.includes(u.want));const k=has(p,lk[0]==='met'?'refMet':'refUra')&&G.R()<.5?lk[1]:lk[0];if(o.length>2||(o.length&&T.length>4)){const u=o[0],n=G.nodes.filter(n=>n.k===k&&n.amt>0&&knows(p,n)).sort((a,b)=>hyp(a.x-p.bx,a.z-p.bz)-hyp(b.x-p.bx,b.z-p.bz))[0];if(n&&!(u.back&&u.load))orderHaul([u],n)}}}
  const hs=mine.filter(u=>u.d.haul).length,wantH=Math.min(4+min*1.1,13);if(p.cnt.factory&&hs<wantH&&!p.que.veh.some(q=>UNITS[q.k].haul))p.que.veh.unshift({k:min>5?'htruck':'ltruck',f:0});
  recruit(p,A,mine,M,E);
  defend(p,A,mine);recon(p,A,mine);battalions(p,A,mine);manTowers(p,A,mine);if(A.sk>0)dugIn(p,A);garrisons(p,A,mine);campaign(p,A,mine);operations(p,A);espionage(p,A,mine);airWar(p,A,mine);seaWar(p,A,mine);
  // empty towns first, then the enemy's
  if(G.t>A.town){A.town=G.t+14;const free=mine.filter(u=>u.d.dmg&&!u.d.plane&&u.d.mv!==1&&u.d.mv!==3&&u.d.sp>4&&(!u.bt||u.bt.st==='form'));if(free.length>3){let b=null,bd=1e9;for(const t of G.towns)if(!t.p&&t.blds.length&&!t.sea&&!tooNear(p,A,t)&&!(t.claimT>G.t&&t.claimP===p.i)){const d=hyp(t.x-p.bx,t.z-p.bz)+danger(A,t.x,t.z,26)*.5;if(d<bd){bd=d;b=t}}
    if(b){b.claimT=G.t+50;b.claimP=p.i;const sq=free.sort((x,y)=>hyp(x.x-b.x,x.z-b.z)-hyp(y.x-b.x,y.z-b.z)).slice(0,danger(A,b.x,b.z,26)>80?9:5);for(const u of sq){if(u.bt){u.bt.us=u.bt.us.filter(o=>o!==u);u.bt=null}u.claim=G.t+45}orderMove(sq,b.x,b.z,true)}}}
  spotted(p,A)}
const min=()=>G.t/60;
// train what the forming battalions are missing
function recruit(p,A,mine,M,E){const save=!has(p,'factory')?70:p.que.bld.length&&M<120,need={};if(save===true)return;for(const b of A.bats)if(b.st==='form')for(const[r,n]of lack(b))need[r]=(need[r]||0)+n;for(const t of['inf','veh','hangar'])for(const q of p.que[t]){const r=ROLE[q.k];if(need[r])need[r]--}
  const d=has(p,'data'),m=A.mix,W=r=>need[r]>0?need[r]+.5:0,any=!Object.values(need).some(n=>n>0);
  if(M>(save||25)&&p.que.inf.length<2+(p.cnt.barracks||0)&&p.pop<p.cap)enqueue(p,pickW([['rifle',(1+W('line')*.8+(any?2:0))/(1+min(p)*.12)],['gren',W('line')*.6+(any?1:0)],['mgun',W('supp')*1.3+(any?1+m.inf:0)],['mortar',has(p,'factory')?W('supp')*.35+(any?.3+m.inf*.4:0):0],['rock',W('at')*1.3+(any?1+m.light+m.heavy+m.air:0)],['medic',W('aid')],['eng',W('eng')*.8],...(d?[['snipe',W('snipe')+(G.blds.some(b=>b.p===p&&b.k==='wtower'&&b.cargo.length<2)?1.2:0)],['spec',W('spec')]]:[])]));
  if(M>60&&p.que.veh.length<1+(p.cnt.factory||0)&&p.cnt.factory)enqueue(p,pickW([['light',.6+W('fast')*1.4+(d?0:W('arty')*.4)],['humvee',.2+W('scout')+(A.scouts.length?0:3)],['mgtank',.4+W('supv')*(.7+m.inf)],['apc',W('supv')*.25],['medium',1+W('tank')*1.2],['laa',.1+W('aa')*(d?.6:1.2)],...(d?[['heavy',.3+W('tank')*(M>300?1:.35)],['arty',W('arty')*2],['haa',W('aa')*.6],['sam',W('aa')*m.air*3]]:[])]));
  const nA=mine.reduce((n,u)=>n+(u.arm==='air'&&!u.d.plane?1:0),0);if(M>150&&E>70&&!p.que.hangar.length&&p.cnt.hangar&&nA<16){const uav=mine.some(u=>u.k==='uav');if(!uav&&A.sk>0)enqueue(p,'uav');else if(M>200&&E>80&&(W('heli')||nA<4+p.pop/60))enqueue(p,pickW([['lheli',1+m.inf],['heli',1.5+m.heavy*2],...(d?[['hheli',1.6],['auav',1.2]]:[])]))}
  if(M>260&&E>120&&!p.que.aero.length&&p.cnt.aero)enqueue(p,pickW([['inter',.4+m.air*5],['fight',1.6],['bomber',2],...(d?[['hfight',1.2],...(M>520?[['gunship',1],['sbomb',1]]:[])]:[])]));
  if(M>260&&!p.que.hangar.length&&p.cnt.hangar&&mine.some(u=>u.adrift||u.val)&&!mine.some(u=>u.k==='rescue'))enqueue(p,'rescue');
  if(M>200&&!p.que.nav.length&&p.cnt.dockyard&&mine.some(u=>u.adrift)&&!mine.some(u=>u.d.sar))enqueue(p,'rboat');
  if(M>150&&!p.que.nav.length&&p.cnt.dockyard&&A.phase!=='build'&&seaGoing(A)&&!p.que.nav.some(q=>q.k==='lcraft')){const lc=mine.filter(u=>u.k==='lcraft').length,w=mine.filter(u=>u.d.cat==='nav'&&u.d.dmg).length;if(lc<(A.sk>0?3:2)&&w>=Math.min(2,lc))enqueue(p,'lcraft')}
  if(M>240&&!p.que.nav.length&&p.cnt.dockyard&&mine.filter(u=>u.d.cat==='nav'&&u.d.dmg).length<(A.doc===DOC.sea?14:seaShare()>.3?10:7)){const n=k=>mine.filter(u=>u.k===k).length;enqueue(p,pickW([['patrol',2/(1+n('patrol')*.6)],['cutter',!deepYard(p)?0:(2+m.air*4+n('destro')*.6)/(1+n('cutter')*.4)],['destro',d&&deepYard(p)?2.2/(1+n('destro')*.35):0]]))}}
// tell the player what their own people can see coming
function spotted(p,A){for(const h of G.players)if(h.human&&h!==p&&!h.dead)for(const b of A.bats)if(!((b.sn||0)>>h.i&1)&&b.us.length>(b.mis?2:3)&&(b.st==='march'||b.st==='staged'||b.st==='assault'||b.st==='siege')){let n=0;for(const u of b.us)if(visOf(h)[cellOf(u.x,u.z)]===2)n++;if(n>=Math.max(3,b.us.length*.3)){b.sn|=1<<h.i;say(h,p.A.id+' '+(b.tac==='counter'?'counterattack coming':(BAT[b.k]?BAT[b.k].n.toLowerCase():b.k==='covert'?'covert team':'team')+' spotted')+', '+(b.us.length<8?b.us.length:'about '+Math.round(b.us.length/5)*5)+' strong',b.mx,b.mz,'warn')}}}
