// Civilians: settlements with layouts, trust, power, trade, highways and ferries. Rules only, no drawing.
const KIND={village:{n:'Village',r:15,zone:7,hold:5,w:.5,max:8},town:{n:'Town',r:20,zone:10,hold:7,w:1.1,max:13},city:{n:'City',r:26,zone:13,hold:11,w:1.9,max:26}};
const NAMES=['Amara Bay','Oldbridge','Sefton Mill','Kestrel Point','Harrow Down','Nova Lira','Port Selene','Tamsin','Ridgeway','Coral Landing','Eastmere','Vellmar','Port Isolde','Fennick','Greywater','Lantern Quay','Dunmore Vale','Aurelia','Port Calder','Mossby','Hollin Cross','Seabright','Westhaven','Meridia','Ashford Reach','Candle Hill','Marrow Glen','Silverstrand','Thornby','Quill Harbor','Larkmoor','Stonewick','Emberly','Juniper Falls','Halden','Rosmere','Tidewell','Brightwater','Copperfield','Osprey Ness'];
const FREE_GOAL=8; // independent settlements needed for the second objective
const LOUD={factory:1,refMet:1,refOil:1,refUra:1,power:1,barracks:1,hangar:1,dockyard:1,data:.4,hq:.5};
// what stands where. core, middle, edge = how close to the centre
const MIX={village:[['hall',1],['cottage',5],['farm',2],['shop',1]],
  town:[[['hall',.8],['market',1],['shop',1.5],['flats',1]],[['row',2],['house',2],['shop',1],['school',.7],['flats',1]],[['house',3],['cottage',2],['park',.7],['fuel',.5]]],
  city:[[['tower',3],['office',2],['hall',.5],['market',.7]],[['flats',3],['office',.8],['tower',.6],['shop',1],['park',.7],['school',.5]],[['row',3],['house',1.5],['flats',1],['fuel',.5],['park',.5]]]};
function settle(kind,R){ // offsets from the centre, in cells; streets are lines [x0,y0,x1,y1]
  const K=KIND[kind],Z=K.zone,used=new Set(),out=[],st=[],one={},pk=L=>{let s=0;for(const[,w]of L)s+=w;let r=R()*s;for(const[k,w]of L){r-=w;if(r<=0)return k}return L[0][0]};
  if(kind==='village'){const b=(R()*3|0)-1;st.push([-Z,0,0,0],[0,0,Z,b*2],[0,0,b,-Z+1]);if(R()<.6)st.push([0,0,-b,Z-1])}
  else if(kind==='town'){const s=R()<.5?4:-4;st.push([-Z,0,Z,0],[0,-Z,0,Z],[-Z+2,s*1.25,Z-2,s*1.25]);if(R()<.5)st.push([s,-Z+3,s,0])}
  else for(const l of[-7,0,7])st.push([-Z,l,Z,l],[l,-Z,l,Z]);
  const near=(x,y,m)=>{for(const[a,b,c,d]of st){const u=c-a,v=d-b,t=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v),0,1);if(hyp(x-a-u*t,y-b-v*t)<m)return true}return false};
  const spots=[];for(let y=-Z;y<=Z;y++)for(let x=-Z;x<=Z;x++){const d=hyp(x,y);if(d<=Z)spots.push([x,y,d+R()*(kind==='village'?5:3)])}spots.sort((a,b)=>a[2]-b[2]);
  for(const[x,y]of spots){if(out.length>=K.max)break;const dd=hyp(x,y)/Z,M=kind==='village'?MIX.village:MIX[kind][dd<.42?0:dd<.74?1:2];let k=pk(M);if((k==='hall'||k==='school'||k==='fuel')&&one[k])k=kind==='village'?'cottage':'flats';if(kind==='village'&&k==='farm'&&dd<.5)k='cottage';
    const d=BLDS[k],w=d.w,h=d.h;let ok=true;for(let j=-1;j<=h&&ok;j++)for(let i=-1;i<=w&&ok;i++){const inside=i>=0&&j>=0&&i<w&&j<h;if(used.has((y+j)*64+x+i)||inside&&(near(x+i+.5,y+j+.5,1.35)||hyp(x+i+.5,y+j+.5)>Z+.5))ok=false}
    if(!ok)continue;if(!near(x+w/2,y+h/2,kind==='village'?4.2:4))continue;one[k]=1;for(let j=0;j<h;j++)for(let i=0;i<w;i++)used.add((y+j)*64+x+i);out.push([k,x,y,R()*4|0,R()*3|0])}
  return{out,st}}
function layoutTowns(R){const T=G.T,plans={};for(const t of G.towns)if(!t.wk){const id=t.slot;const P=plans[id]||(plans[id]=settle(t.kind,R));const own=t.home?G.players.find(p=>p.q===t.q):null,turn=(x,y)=>{for(let i=0;i<t.q;i++)[x,y]=[-y,x];return[x,y]};
    t.streets=P.st.map(([a,b,c,d])=>[...turn(a,b),...turn(c,d)]);t.plan=[];const Z=KIND[t.kind].zone;
    for(let y=-Z-1;y<=Z+1;y++)for(let x=-Z-1;x<=Z+1;x++){const c=(t.cy+y)*N+t.cx+x;if(hyp(x,y)<Z+1&&T[c]>1)T[c]=0}
    for(const[k,x,y,r,v]of P.out){let kk=k,d=BLDS[k];const[mx,my]=turn(x+d.w/2,y+d.h/2);let w=d.w,h=d.h,rot=d.w===d.h?r:(r&1)*2;if(t.q&1&&w!==h){kk=k+'_z';[w,h]=[h,w]}const X=Math.round(t.cx+mx-w/2),Y=Math.round(t.cy+my-h/2);let ok=true;for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(T[(Y+j)*N+X+i]===1||G.bg[(Y+j)*N+X+i])ok=false;if(!ok)continue;t.plan.push([kk,X,Y,rot+(w!==d.w?1:0),v]);raise(t,t.plan[t.plan.length-1],own)}
    t.p=own;if(own){t.acc=72;t.eco=30;t.since=0}
    if(t.port){ // walk to the sea and put the ferry terminal on the shore
      const dx=[-1,0,1,0],dy=[0,-1,0,1];let bs=1e9,at=null;for(let i=0;i<4;i++)for(let n=6;n<44;n++){const x=t.cx+dx[i]*n,y=t.cy+dy[i]*n;if(x<4||y<4||x>N-5||y>N-5)break;if(T[y*N+x]===1){if(n<bs){bs=n;at=[x,y,i]}break}}
      if(at){const[x,y,i]=at,X=x-1,Y=y-1;let ok=true;for(let j=0;j<3;j++)for(let k=0;k<3;k++)if(G.bg[(Y+j)*N+X+k])ok=false;if(ok){for(let j=0;j<3;j++)for(let k=0;k<3;k++)if(T[(Y+j)*N+X+k]>1)T[(Y+j)*N+X+k]=0;t.plan.push(['port',X,Y,[2,3,0,1][i],0]);raise(t,t.plan[t.plan.length-1],own);t.dock=[x+dx[i]*4,y+dy[i]*4];t.pier=[x-dx[i],y-dy[i]]}else t.port=0}else t.port=0}}}
function raise(t,s,p){const b=addBuilding(s[0],p,s[1],s[2],true);b.town=t;b.rot=s[3];b.v=s[4];b.slot=s;t.blds.push(b);return b}
const zoneOf=(x,y,m=0)=>{for(const t of G.towns)if(!t.wk&&t.blds.length&&hyp(x-t.cx-.5,y-t.cy-.5)<KIND[t.kind].zone+m)return t;return null};
const capOf=b=>b.town&&!b.town.wk?b.d.cap*Math.min(1,.55+b.town.acc*.0075):b.d.cap||0;
const demand=t=>KIND[t.kind].w*.42; // energy a second a lit settlement uses

/* ---------- the law of armed conflict ----------
   distinction: civilians, hospitals, medics, rescue crews and airmen who have bailed out may not be targeted
   proportionality: homes lost to stray fire are a violation, not a crime. objects civilians need: their power stations */
const shielded=e=>e.isB?e.k==='hospital'||e.k==='grid'||e.k==='depot'||!!e.town&&!e.town.wk:e.k==='medic'||!!e.d.sar||e.k==='crew'||!!e.val||!!e.adrift;
const aimedAt=(by,e)=>!!by.o&&by.o.e===e||by.tg===e;
const LAW={home:'Destroying civilian homes',hosp:'Destroying a hospital',medic:'Killing medical personnel',pilot:'Killing an airman out of combat',wreck:'Killing shipwrecked sailors',grid:'Cutting civilian power',stray:'Homes lost to careless fire',strayMed:'Medical staff lost to careless fire'};
function judge(e,by){const p=by.p;if(!p||p===e.p||p.dead||!shielded(e))return;const aim=aimedAt(by,e);
  if(e.isB&&e.town){if(e.k==='park')return;aim?crime(p,LAW.home,e):minor(p,LAW.stray,e,9)}else if(e.k==='hospital')aim?crime(p,LAW.hosp,e):minor(p,LAW.strayMed,e,14);else if(e.k==='grid'||e.k==='depot')minor(p,LAW.grid,e,aim?16:6);
  else if(e.val||e.adrift)aim?crime(p,e.val?LAW.pilot:LAW.wreck,e):minor(p,LAW.strayMed,e,6);else aim?crime(p,LAW.medic,e):minor(p,LAW.strayMed,e,6)}
function minor(p,txt,e,n){p.minor=(p.minor||0)+1;p.guilt=Math.min(160,(p.guilt||0)+n);if(G.t-(p.minorT||-99)>12){p.minorT=G.t;say(p,'Violation of the laws of war: '+txt.toLowerCase(),e.x,e.z,'warn')}}
// a war crime turns whole settlements away at once: one, then two, then three
function crime(p,txt,e){if(G.t-(p.crimeT||-99)<8){p.guilt=Math.min(160,(p.guilt||0)+12);return}p.crimeT=G.t;p.crimes=(p.crimes||0)+1;const n=Math.min(3,p.crimes),L=G.towns.filter(t=>!t.wk&&t.p===p&&t.blds.length&&!t.home).sort((a,b)=>a.acc-b.acc),gone=L.slice(0,n);
  for(const t of gone){t.free=false;const s=p.human;p.human=false;lose(t,p);p.human=s;t.shunT=G.t+120}if(gone.length<n)for(const t of G.towns)if(t.home&&t.p===p){t.free=false;t.acc=Math.max(5,t.acc-45)}
  say(p,'War crime: '+txt.toLowerCase()+'. '+(gone.length?gone.map(t=>t.n).join(', ')+(gone.length>1?' have':' has')+' broken with us':'Our home town is outraged'),e.x,e.z,'warn')}

// harm to civilians. Aimed fire counts fully, stray fire a little
function harm(b,by,amt){const p=by&&by.p,t=b.town;if(!t||t.wk||!p)return;const aimed=by.o&&by.o.e===b||by.tg===b;if(b.p===p||!aimed&&b.p!==p&&amt<1)return;if(b.p!==p){p.guilt=Math.min(160,(p.guilt||0)+amt*(aimed?.05:.006));if(aimed&&p.human&&G.t-(p.shameT||-99)>20){p.shameT=G.t;say(p,'We are firing on civilians. Our own people will turn away from us',b.x,b.z,'warn')}}
  if(t.p&&t.p!==p)t.fear=G.t}
// a station also ties into its owner's nearest wind farm, and the farm's output is shared between the settlements on it
const farmGen=f=>f.blds.reduce((n,b)=>n+(b.done>=1&&!b.gone&&b.hp>0?b.d.gen||0:0),0);
// stations join the nearest source one after another: a plant or farm itself, or a station that is already fed. No loops, and every line leads back to a source
const fedBy=(roots,fed,x,z,hop)=>{let s=null,d=1e9,h=0;for(const r of roots){const q=hyp(r.x-x,r.z-z);if(q<d){d=q;s=r;h=0}}for(const b of fed){const q=hyp(b.x-x,b.z-z);if(q<d){d=q;s=b;h=b[hop]+1}}return s&&{s,d,h}};
function feed(S,roots,src,hop){const L=[...S],fed=[];for(const b of L){b[src]=null;b[hop]=0}while(L.length){let bi=-1,be=null;for(let i=0;i<L.length;i++){const f=fedBy(roots,fed,L[i].x,L[i].z,hop);if(f&&(!be||f.d<be.d)){be=f;bi=i}}if(bi<0)break;const b=L.splice(bi,1)[0];b[src]=be.s;b[hop]=be.h;fed.push(b)}return fed}
const stations=p=>G.blds.filter(b=>b.k==='grid'&&b.p===p&&b.done>=1),plants=p=>G.blds.filter(b=>b.k==='power'&&b.p===p&&b.done>=1);
// what a new station here would hang on
function feedAt(p,x,z){const S=stations(p),a=fedBy(plants(p),S.filter(b=>b.src),x,z,'hop'),b=fedBy(G.towns.filter(f=>f.wk&&f.p===p&&f.out>0),S.filter(b=>b.wsrc),x,z,'whop');return!a?b:!b?a:b.h<a.h||b.h===a.h&&b.d<a.d?b:a}
const stOut=b=>Math.max(b.src?hopOut(b.hop):0,b.wf?hopOut(b.whop):0);
function windLinks(){const F=G.towns.filter(f=>f.wk&&f.p&&(f.out=farmGen(f))>0);for(const f of F)f.left=f.out;for(const b of G.blds)if(b.k==='grid')b.wf=b.src=b.wsrc=null;
  for(const p of G.players){const S=stations(p);if(!S.length)continue;feed(S,plants(p),'src','hop');for(const b of feed(S,F.filter(f=>f.p===p),'wsrc','whop'))b.wf=b.wsrc.wk?b.wsrc:b.wsrc.wf}}
function civTick(dt){windLinks();const U=new Map();for(const p of G.players)U.set(p,{sum:0,n:0,free:0,post:[],fuel:[],grid:[],loud:[],hosp:[],aero:[],bar:[]});
  for(const b of G.blds){const o=b.p&&U.get(b.p);if(!o||b.done<1)continue;if(b.k==='grid')o.grid.push(b);else if(b.k==='cpost')o.post.push(b);else if(b.k==='depot')o.fuel.push(b);else if(b.k==='hospital')o.hosp.push(b);else if(b.k==='aero')o.aero.push(b);else if(b.d.bar)o.bar.push(b);if(LOUD[b.k])o.loud.push(b)}
  const near=(L,t,r)=>{let n=0;for(const b of L)if(hyp(b.x-t.x,b.z-t.z)<r*CS)n+=LOUD[b.k]||1;return n};
  for(const t of G.towns){if(t.wk||!t.blds.length)continue;const p=t.p;if(!p){t.eco=Math.max(0,t.eco-dt*.1);t.lit=t.windy=false;t.pw=0;t.depot=null;t.post=null;t.fuelled=false;continue}
    const o=U.get(p),K=KIND[t.kind],Z=K.zone,g=o.grid.reduce((a,b)=>hyp(b.x-t.x,b.z-t.z)<GRID_R*CS&&(!a||stOut(b)>stOut(a))?b:a,null);t.grid=g;t.post=o.post.find(b=>hyp(b.x-t.x,b.z-t.z)<(Z+POST_R)*CS)||null;const wf=g&&g.wf,q=demand(t);t.windy=!!wf&&wf.left>=q&&!((p.offT||0)>G.t)&&(!g.src||p.low||g.whop<=g.hop);if(t.windy)wf.left-=q;t.lit=!!g&&(t.windy||!p.low&&!!g.src);t.pw=!t.lit?0:hopOut(t.windy?g.whop:g.hop);
    let fd=null,fq=1e9;for(const b of o.fuel){const q=hyp(b.x-t.x,b.z-t.z);if(q<(FUEL_R+(b.lvl-1)*6)*CS&&q<fq){fq=q;fd=b}}t.depot=fd;t.fuelled=!!fd&&!!(p.cnt.refOil||p.cnt.refUra)&&p.res.oil>5;if(t.fuelled)p.res.oil-=K.w*.03*dt;
    const w=t.why={};w.fuel=t.fuelled?9:0;w.power=t.lit?18*t.pw:G.t-t.since<240?0:-22;w.walls=Math.min(14,near(o.bar,t,Z+7)*.8);w.care=near(o.hosp,t,Z+16)?10:0;w.air=near(o.aero,t,Z+26)?4:0;w.post=t.post?10:0;w.noise=-Math.min(46,near(o.loud,t,Z+6)*11)*(t.post?.5:1);w.road=t.linked?6:0;w.war=G.t-(t.fear||-99)<40?-14:0;
    const goal=clamp(50+w.power+w.fuel+w.walls+w.care+w.air+w.noise+w.road+w.war+w.post,0,100);t.acc=clamp(t.acc+clamp(goal-t.acc,-.32*dt,.26*dt),t.free?35:0,100);
    const up=t.lit&&t.acc>45?(.12+(t.linked?.1:0)+(t.ferry?.06:0)+(t.fuelled?.07+(t.depot.lvl-1)*.02:0))*(t.acc/70)*t.pw:-.12;t.eco=clamp(t.eco+up*dt,0,100);
    if(!t.free&&t.eco>=100&&t.acc>=65){t.free=true;say(p,t.n+' is independent again',t.x,t.z,'ready')}if(t.free)o.free++;
    const inc=K.w*t.eco*.0042*(t.linked?1.25:1)*(t.free?1.4:1)*dt;p.res.met+=inc;p.res.oil+=inc*.6;o.sum+=t.eco*K.w;o.n+=K.w;
    if(t.lit&&t.acc>40&&G.t-(t.fear||-99)>45){t.mend=(t.mend||0)+dt*t.pw;for(const b of t.blds)if(b.hp<b.max)b.hp=Math.min(b.max,b.hp+dt*6*t.pw); // people repair, then rebuild
      if(t.mend>38){t.mend=0;const s=t.plan.find(s=>!t.blds.some(b=>b.slot===s));if(s){const d=BLDS[s[0]];let ok=true;for(let j=0;j<d.h;j++)for(let i=0;i<d.w;i++)if(G.bg[(s[2]+j)*N+s[1]+i])ok=false;for(const u of G.units)if(u.d.mv!==3&&u.x/CS>=s[1]&&u.x/CS<s[1]+d.w&&u.z/CS>=s[2]&&u.z/CS<s[2]+d.h)ok=false;if(ok){const b=raise(t,s,p);b.done=.02;b.slow=6;rebuildNav();recount()}}}}
    if(t.acc<=0&&!t.home){lose(t,p);continue}if(t.acc<22&&!t.cry&&G.t>60){t.cry=1;say(p,t.n+' is losing faith in us',t.x,t.z,'warn')}else if(t.acc>35)t.cry=0}
  // guilt is paid one settlement at a time
  for(const p of G.players){const o=U.get(p);p.eco=o.n?o.sum/Math.max(o.n,6):0;p.free=o.free;if(!p.indep&&o.free>=FREE_GOAL){p.indep=true;say(p,'The economy stands again. Our people are truly independent',null,null,'ready')}
    if(p.guilt>0&&!p.dead){let t=p.shame;if(!t||t.p!==p||p.shameN<=0){const L=G.towns.filter(q=>!q.wk&&q.p===p&&q.blds.length&&q!==t).sort((a,b)=>b.acc-a.acc);t=p.shame=L[0]||(t&&t.p===p?t:null);p.shameN=16;if(t)say(p,'News of civilian deaths reaches '+t.n,t.x,t.z,'warn')}if(t){const k=Math.min(p.guilt,.9*dt);t.acc=Math.max(t.free?35:0,t.acc-k);p.guilt-=k;p.shameN-=k}else p.guilt=0}}
  recount();joinUp()}
function lose(t,p){t.p=null;t.prog=0;t.by=null;t.acc=0;t.lit=false;t.pw=0;t.depot=null;t.post=null;t.fuelled=false;t.shun=p;t.shunT=G.t+50;for(const b of t.blds)b.p=null;for(const l of G.links)if(l.a===t||l.b===t)l.dead=1;recount();say(p,t.n+' has turned us away. It must be liberated again',t.x,t.z,'warn')}
function freed(t,p,old){t.acc=old?34:46;t.since=G.t;t.fear=-99;t.free=false;t.eco=Math.max(t.eco||0,6)}

/* ---------- highways and ferry lanes ---------- */
let TMP=new Uint16Array(N*N);
function joinUp(){const L=G.links,n0=L.length;G.links=L.filter(l=>!l.dead&&l.a.p&&l.a.p===l.b.p&&l.a.blds.length&&l.b.blds.length&&(!l.sea||l.a.dockB&&!l.a.dockB.gone&&l.b.dockB&&!l.b.dockB.gone));let ch=G.links.length!==n0;
  for(const l of G.links)if(l.f<1){l.f=Math.min(1,l.f+.07);if(l.f>=1){ch=true}G.linkV++}
  for(const t of G.towns)if(t.port&&(!t.dockB||t.dockB.gone))t.dockB=t.blds.find(b=>b.k==='port')||null;
  for(const p of G.players){if(p.dead||(G.tick/15|0)%3!==p.i%3)continue;const S=G.towns.filter(t=>!t.wk&&t.p===p&&t.blds.length&&t.acc>28);if(S.length<2)continue;
    for(const sea of[0,1]){const Q=sea?S.filter(t=>t.dockB):S;if(Q.length<2)continue;const root=new Map(Q.map(t=>[t,t])),find=t=>{while(root.get(t)!==t)t=root.get(t);return t};for(const l of G.links)if(l.sea===sea&&root.has(l.a)&&root.has(l.b))root.set(find(l.a),find(l.b));
      let b=null,bd=sea?1e9:340;for(const x of Q)for(const y of Q){if(x.id>=y.id||find(x)===find(y)||G.noLink.get(x.id+'|'+y.id+'|'+sea)>G.t)continue;const d=hyp(x.x-y.x,x.z-y.z);if(d<bd){bd=d;b=[x,y]}}
      if(b){const pts=lane(b[0],b[1],sea);if(pts){G.links.push({a:b[0],b:b[1],sea,pts,len:pts[pts.length-1][2],f:.05,p,id:G.id++});ch=true;say(p,sea?'A ferry now sails between '+b[0].n+' and '+b[1].n:'A highway now joins '+b[0].n+' and '+b[1].n,b[1].x,b[1].z,'ready')}else G.noLink.set(b[0].id+'|'+b[1].id+'|'+sea,G.t+60);break}}}
  if(ch){G.linkV++;G.hw.fill(0);for(const t of G.towns){t.linked=false;t.ferry=false}for(const l of G.links){if(l.sea)l.a.ferry=l.b.ferry=true;else{l.a.linked=l.b.linked=true;if(l.f>=1)for(const[x,z]of l.pts){const c=cellOf(x,z);for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)G.hw[c+j*N+i]=1}}}}}
// the street end of a settlement that points toward another one
function exit_(t,o){let b=null,bs=-1e9;const l=hyp(o.cx-t.cx,o.cy-t.cy)||1;for(const[a,c,d,e]of t.streets)for(const[x,y]of[[a,c],[d,e]]){const r=hyp(x,y);if(r<KIND[t.kind].zone*.6)continue;const s=(x*(o.cx-t.cx)+y*(o.cy-t.cy))/l/r*10+r*.1;if(s>bs){bs=s;b=[Math.round(t.cx+x*(1+.6/r)),Math.round(t.cy+y*(1+.6/r))]}}return b||[t.cx,t.cy]}
let OPEN=new Uint8Array(N*N),SHY=null,shyT=null;
// highways keep off the banks (distance to water: 0 on it, 3 clear of it) and take a bridge along its middle
function shy(){if(shyT===G.T)return SHY;shyT=G.T;SHY=new Uint8Array(N*N).fill(3);for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(G.T[y*N+x]===1)for(let j=-2;j<3;j++)for(let i=-2;i<3;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=N||Y>=N)continue;const d=Math.max(Math.abs(i),Math.abs(j)),c=Y*N+X;if(d<SHY[c])SHY[c]=d}return SHY}
function dryOnly(P,m){const S=shy();for(let c=0;c<P.length;c++)if(S[c]<m)P[c]=0;for(const b of G.bridges){const d=b.dir,n=d?b.h:b.w;for(let q=-4;q<n+4;q++)for(let k=-1;k<5;k++){const x=b.cx+(d?k:q),y=b.cy+(d?q:k),c=y*N+x;if(x<0||y<0||x>=N||y>=N)continue;if(k===1||k===2)P[c]=G.gp[c]&&(G.T[c]!==1||q>=0&&q<n)?1:0;else P[c]=0}}}
function lane(a,b,sea){let P=sea?G.np:G.gp,s,e;if(sea){s=nearPass(1,a.dock[1]*N+a.dock[0],9);e=nearPass(1,b.dock[1]*N+b.dock[0],9)}
  else{const x=exit_(a,b),y=exit_(b,a);s=nearPass(0,x[1]*N+x[0],5);e=nearPass(0,y[1]*N+y[0],5);OPEN.set(G.gp);for(const t of G.towns)if(!t.wk){const Z=KIND[t.kind].zone;for(let j=-Z;j<=Z;j++)for(let i=-Z;i<=Z;i++)if(hyp(i,j)<=Z)OPEN[(t.cy+j)*N+t.cx+i]=0} // around settlements, never through gardens
    for(const b of G.blds)if(!b.d.civ)for(let j=-1;j<=b.h;j++)for(let i=-1;i<=b.w;i++)OPEN[(b.cy+j)*N+b.cx+i]=0;}
  const ends=()=>{for(const c of[s,e])for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)if(G.gp[c+j*N+i]&&G.T[c+j*N+i]!==1)OPEN[c+j*N+i]=1};
  if(s<0||e<0)return null;if(!sea){P=OPEN;for(const m of[3,2]){dryOnly(OPEN,m);ends();flood(OPEN,TMP,[e]);if(TMP[s]!==65535)break;OPEN.set(G.gp)}if(TMP[s]===65535){dryOnly(OPEN,1);flood(OPEN,TMP,[e])}}else flood(P,TMP,[e]);if(TMP[s]===65535)return null;
  return trace(P,s,e)}
// from s downhill to e over the distances just flooded into TMP
function trace(P,s,e){
  const C=[s];let c=s,g=0;while(c!==e&&g++<1500){const x=c%N,y=c/N|0;let bc=c,bv=TMP[c];for(let i=0;i<8;i++){const k=(y+NB[i][1])*N+x+NB[i][0];if(TMP[k]<bv&&(i<4||P[y*N+x+NB[i][0]]&&P[(y+NB[i][1])*N+x])){bv=TMP[k];bc=k}}if(bc===c)return null;c=bc;C.push(c)}
  // pull the route straight where nothing is in the way, then round the corners
  const clear=(p,q)=>open([cx(p),cz(p)],[cx(q),cz(q)]),open=([x0,z0],[x1,z1])=>{const n=Math.ceil(hyp(x1-x0,z1-z0)/.9);for(let k=1;k<=n;k++)if(!P[cellOf(x0+(x1-x0)*k/n,z0+(z1-z0)*k/n)])return false;return true},K=[C[0]];let i=0;while(i<C.length-1){let j=Math.min(C.length-1,i+34);while(j>i+1&&!clear(C[i],C[j]))j=i+((j-i)*.7|0)||i+1;K.push(C[j]);i=j}
  let L=K.map(c=>[cx(c),cz(c)]);for(let r=0;r<2;r++){const o=[L[0]];for(let k=0;k<L.length-1;k++){const[p,q]=[L[k],L[k+1]],m=L[k+2];o.push([p[0]*.78+q[0]*.22,p[1]*.78+q[1]*.22]);const u=[p[0]*.22+q[0]*.78,p[1]*.22+q[1]*.78];o.push(u);if(m&&!open([u[0],u[1]],[q[0]*.78+m[0]*.22,q[1]*.78+m[1]*.22]))o.push([q[0],q[1]])}o.push(L[L.length-1]);L=o}
  const o=[];let s0=0,last=null;for(const[x,z]of L){if(last){const d=hyp(x-last[0],z-last[1]);if(d<.4)continue;const n=Math.max(1,Math.ceil(d/4));for(let k=1;k<=n;k++)o.push([last[0]+(x-last[0])*k/n,last[1]+(z-last[1])*k/n,s0+d*k/n]);s0+=d}else o.push([x,z,0]);last=[x,z]}return o.length>1?o:null}

/* ---------- merchant ships ---------- */
// They call at the docks of settlements we hold and swap what we have plenty of for what is running out. No money: goods for goods, and the ship keeps a share.
// Large ships need deep water at the dock; elsewhere a small coaster comes with half the load. Enemy warships near the route turn them back.
const TRADE={met:{n:'metal',v:1,want:360},oil:{n:'oil',v:1,want:240},ura:{n:'uranium',v:RARE,want:24},rem:{n:'REM',v:RARE,want:24}},CUT=.85;
function dealOf(p,load){let lo=null,hi=null,a=.7,b=1.3;for(const k in TRADE){const f=p.res[k]/TRADE[k].want;if(f<a){a=f;lo=k}if(f>b){b=f;hi=k}}if(!lo||!hi)return null;const L=TRADE[lo],H=TRADE[hi],v=Math.min(load,(p.res[hi]-H.want)*H.v),give=Math.floor(v/H.v),get=Math.floor(give*H.v*CUT/L.v);return get>0&&v>=20?{hi,lo,give,get}:null}
function seaway(t){const o=cellOf(cx(t.dock[1]*N+t.dock[0]),cz(t.dock[1]*N+t.dock[0])),e=nearPass(1,o,9);if(e<0)return null;for(const big of[1,0]){if(big&&nearPass(4,e,4)<0)continue;OPEN.set(big?G.dp:G.np);for(const b of G.bridges)for(const c of b.cells)OPEN[c]=0;if(big)for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){const x=e%N+i,y=(e/N|0)+j;if(x>0&&y>0&&x<N-1&&y<N-1&&G.np[y*N+x])OPEN[y*N+x]=1}
    flood(OPEN,TMP,[e]);let s=-1,b=65535;for(let q=3;q<N-3;q++)for(const c of[3*N+q,(N-4)*N+q,q*N+3,q*N+N-4])if(TMP[c]<b&&(!big||G.dp[c])){b=TMP[c];s=c}if(s<0||s===e)continue;const pts=trace(OPEN,s,e);if(pts)return{pts,len:pts[pts.length-1][2],big}}return null}
const wayAt=(L,s)=>{let i=0;while(i<L.length-2&&L[i+1][2]<s)i++;const p=L[i],q=L[i+1],f=clamp((s-p[2])/Math.max(.01,q[2]-p[2]),0,1);return[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]};
function merchants(dt){for(const t of G.towns){if(!t.port)continue;const m=t.mer,p=t.p,open=p&&!p.dead&&t.dockB&&!t.dockB.gone&&t.dockB.done>=1;
    if(!m){if(!open||t.acc<35||G.t<(t.merT||0))continue;t.merT=G.t+6;if(G.t-(t.fear||-99)<40||!dealOf(p,200))continue;if(G.towns.filter(q=>q.p===p&&q.mer).length>2||G.towns.some(q=>q.p===p&&q.mer&&G.t<q.mer.t0+8))continue;const w=seaway(t);if(!w){t.merT=G.t+90;t.shut=1;continue}t.shut=0;t.mer={...w,st:0,s:0,w:0,t0:G.t};continue}
    const[x,z]=wayAt(m.pts,m.s);if(m.st<2&&(!open||(G.tick>>2)%4===0)){let foe=!open;if(!foe)around(x,z,24,u=>{if(u.p!==p&&u.arm==='ship'&&u.d.dmg&&!u.dead)foe=true});if(foe){if(open)say(p,'Enemy ships turned back the merchant bound for '+t.n,x,z,'warn');m.st=2;m.off=1;t.merT=G.t+75;continue}}
    if(m.st===1){m.w+=dt;if(m.w>=14){const d=dealOf(p,m.big?200:100);if(d){p.res[d.hi]-=d.give;p.res[d.lo]+=d.get;t.sold=(t.sold||0)+1;say(p,'Merchant at '+t.n+': '+d.give+' '+TRADE[d.hi].n+' traded for '+d.get+' '+TRADE[d.lo].n,t.dockB.x,t.dockB.z,'ready');emit('trade',{x,z})}m.st=2;t.merT=G.t+40}continue}
    const v=(m.big?5.2:6.4)*Math.min(1,.25+(m.len-m.s)/16);m.s+=(m.st?-v:v)*dt;if(m.st===0&&m.s>=m.len){m.s=m.len;m.st=1;m.w=0;emit('trade',{x,z})}else if(m.st===2&&m.s<=0)t.mer=null}}
