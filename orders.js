// Orders, stances and formations. Rules only, no drawing.
const STANCES={normal:['Normal','Fights what comes near. Infantry take cover nearby while firing.'],aggr:['Aggressive','Spots farther and chases enemies down.'],push:['Push','Keeps advancing while firing, without stopping for cover. Infantry aim worse on the move.'],hold:['Hold ground','Never leaves its spot, not even for cover. Fires at anything in range.'],guer:['Guerilla','Shoots, slips away and shoots again. Withdraws when badly hurt.'],quiet:['Hold fire','Shoots only when you order it.'],flee:['Escape','Avoids all fighting and runs for home.']};
const SHAPES={line:['Line','Every gun faces the front.'],dline:['Double line','Second rank fires through the gaps.'],col:['Column','Fast on roads and bridges.'],dcol:['Double column','Quick, with guns on both sides.'],box:['Box','Armor all round, support safe inside.'],fbox:['Filled box','Tight block, toughest on the outside.'],arrow:['Arrow','Armor breaks through at the tip.'],tri:['Triangle','A deep wedge that is hard to flank.']};
const TASKS={guard:['Guard','Tap a unit, building or place to protect.'],recce:['Recce','Tap a place to scout. Your units avoid fights, then come back and report.'],explore:['Explore','Your units uncover the map by themselves.'],snd:['Search and destroy','Tap an area to sweep for enemies.'],covert:['Covert ops','Three to ten soldiers go unseen, send up their drone and pick a job that suits the team. Forward teams left idle do this by themselves. Hold ground stops it.']};
const POSES={auto:['Auto','Soldiers stand to move, then kneel or lie down when the shooting starts.'],stand:['Stand','Stays on its feet. Fastest, and easiest to hit.'],kneel:['Kneel','Kneels, and moves at a crouch. Takes 15% less damage, moves slower.'],prone:['Prone','Lies down and crawls. Takes 30% less damage, moves very slowly.']};
const quiet=u=>u.st==='quiet'||u.st==='flee';

/* ---------- formation shapes ---------- */
// how much shelter each kind of unit needs: 0 takes the hits, 1 must be kept safe
const SHELTER={tank:0,supv:.12,fast:.2,line:.4,spec:.42,supp:.46,scout:.5,at:.58,heli:.6,aa:.76,snipe:.84,eng:.9,aid:.92,arty:.96};
const shelterOf=u=>u.d.haul||u.d.carry&&!u.d.dmg?1:u.arm==='ship'?1-u.max/2000:SHELTER[ROLE[u.k]]??.8;
// places in the shape: [forward, sideways, exposure], in steps
function shapeCells(f,n,soft){const P=[];soft=Math.min(soft,n-3);
  if(f==='line'){const W=Math.min(n,24);for(let i=0;i<n;i++){const r=i/W|0,w=Math.min(W,n-r*W),l=(i%W)-(w-1)/2;P.push([-r,l,1-r*.35-Math.abs(l)/W*.2])}}
  else if(f==='dline'){const W=Math.ceil(n/2);for(let i=0;i<n;i++){const r=i<W?0:1,w=r?n-W:W,l=(r?i-W:i)-(w-1)/2;P.push([-r*1.15,l+(r&&(n&1)===0?.5:0),r?.35-Math.abs(l)/W*.1:1-Math.abs(l)/W*.2])}}
  else if(f==='col'||f==='dcol'){const w=f==='col'?1:2,L=Math.ceil(n/w);for(let i=0;i<n;i++){const r=i/w|0,e=Math.max(1-r/L*2.2,(r+1)/L*1.6-.7,0);P.push([-r-(w>1&&i%2?.35:0),w>1?(i%2?.95:-.95):0,r===0?1.1:e])}}
  else if(f==='box'){const m=Math.max(4,n-soft),a=m/4;let k=0;for(let i=0;i<m;i++){const s=i/m*4,q=s|0,t=(s-q-.5)*a,h=a/2;P.push(q===0?[h,t,1.1]:q===1?[-t,h,.9]:q===2?[-h,-t,.8]:[t,-h,.9])}for(const g=Math.ceil(Math.sqrt(n-m)||1);k<n-m;k++)P.push([((g-1)/2-(k/g|0))*.8,((k%g)-(g-1)/2)*.8,0])}
  else if(f==='fbox'){const W=Math.ceil(Math.sqrt(n)),H=Math.ceil(n/W);for(let i=0;i<n;i++){const r=i/W|0,w=Math.min(W,n-r*W),c=i%W,e=Math.min(r,H-1-r,c,w-1-c);P.push([-r,c-(w-1)/2,1-e*.4+(r===0?.1:0)])}}
  else if(f==='arrow'){const m=n-soft;for(let i=0;i<m;i++){const k=Math.ceil(i/2),s=i%2?1:-1;P.push([-k*.72,s*k*.86,1.1-k/m*.9])}for(let i=0;i<soft;i++){const r=Math.floor((Math.sqrt(8*i+1)-1)/2),j=i-r*(r+1)/2;P.push([-1.7-r*.95,(j-r/2)*.95,0])}}
  else{let i=0;const R=Math.ceil((Math.sqrt(8*n+1)-1)/2);for(let r=0;i<n;r++){const w=Math.min(r+1,n-i);for(let j=0;j<w;j++,i++)P.push([-r*.92,j-(w-1)/2,r===0?1.1:j===0||j===w-1?.9-r/R*.2:r===R-1?.6:.2])}}
  const c=P.reduce((a,p)=>a+p[0],0)/n;for(const p of P)p[0]-=c;return P}
// put every unit where it does the most good
function arrange(F){const us=F.us,veh=us.filter(u=>u.arm!=='inf'),inf=us.filter(u=>u.arm==='inf').sort((a,b)=>shelterOf(a)-shelterOf(b)),big=veh.reduce((m,u)=>Math.max(m,u.d.hl),0),C=veh.map(u=>({us:[u],s:shelterOf(u),fast:ROLE[u.k]==='fast'||ROLE[u.k]==='scout'}));
  const team=veh.length?4:1;for(let i=0;i<inf.length;i+=team){const g=inf.slice(i,i+team);C.push({us:g,s:g.reduce((a,u)=>a+shelterOf(u),0)/g.length})}
  const step=F.step=veh.length?big*2+.8:1.75,P=shapeCells(F.f,C.length,C.filter(c=>c.s>.7).length);C.sort((a,b)=>a.s-b.s);P.sort((a,b)=>b[2]-a[2]);C.forEach((c,i)=>c.p=P[i]);
  if(F.f!=='col'&&F.f!=='dcol')for(const c of C)if(c.fast){let b=null;for(const q of C)if(!q.fast&&q.s<.65&&q.p[2]>.3&&Math.abs(q.p[1])>Math.abs(c.p[1])+.6&&(!b||Math.abs(q.p[1])>Math.abs(b.p[1])))b=q;if(b)[b.p,c.p]=[c.p,b.p]} // quick vehicles guard the wings
  const cs=Math.cos(F.a),sn=Math.sin(F.a),lat=u=>(u.z-F.z)*cs-(u.x-F.x)*sn,G_={};for(const c of C){const k=Math.round(c.s*8)+'|'+Math.round(c.p[2]*2);(G_[k]=G_[k]||[]).push(c)}
  for(const k in G_){const A=G_[k],p=A.map(c=>c.p).sort((a,b)=>a[1]-b[1]);A.sort((a,b)=>lat(a.us[0])-lat(b.us[0]));A.forEach((c,i)=>c.p=p[i])} // like for like: no crossing over
  F.slot=new Map();F.half=1;const O=[...C].sort((a,b)=>b.p[0]-a.p[0]||a.p[1]-b.p[1]);O.forEach((c,i)=>{c.us.forEach((u,j)=>{const n=c.us.length,q=Math.max(.62,step*.2),dx=n>1?(j<2?q:-q):0,dl=n>1?(j%2?q:-q):0;F.slot.set(u,[c.p[0]*step+dx,c.p[1]*step+dl,((O.length-1)/2-i)*step+dx,dl])});F.half=Math.max(F.half,Math.abs(c.p[1])*step+step*.5)});F.n=us.length}
const FORMS=()=>G.forms||(G.forms=[]);
function orderForm(us,x,z,attack,face){const f=us.find(u=>u.fm).fm,mv=us[0].d.mv,[mx,mz]=mid(us),n=mv===3?-1:nearPass(mv,cellOf(x,z),40);if(mv!==3&&n<0)return false;const gx=n<0||n===cellOf(x,z)?x:cx(n),gz=n<0||n===cellOf(x,z)?z:cz(n);let sx=mx,sz=mz;if(mv!==3){const c=nearPass(mv,cellOf(mx,mz),12);if(c>=0&&c!==cellOf(mx,mz)){sx=cx(c);sz=cz(c)}}
  const F={id:G.id++,us:[...us],f,mv,x:sx,z:sz,gx,gz,key:'c'+cellOf(gx,gz),attack:!!attack,a:face??(hyp(gx-sx,gz-sz)>2?Math.atan2(gz-sz,gx-sx):us[0].a),v:0,done:hyp(gx-sx,gz-sz)<1.5,halt:false,col:false,tight:1,re:0,go:{x:sx,z:sz,id:G.id,d:{mv,r:1},los:undefined,noway:0}};
  F.turn=face===undefined&&!F.done;F.pace=us.reduce((m,u)=>Math.min(m,u.sp),99);arrange(F);for(const u of us){u.o={t:'form',F};u.tg=null;u.los=undefined;u.stuck=0;u.job=null;u.back=0;u.pace=0;u.ax=undefined}FORMS().push(F);return true}
function formStep(dt){const L=FORMS();for(let i=L.length-1;i>=0;i--){const F=L[i];F.us=F.us.filter(u=>!u.dead&&u.o.F===F&&!u.boarded);if(F.us.length<2){for(const u of F.us)u.o=F.done?{t:'idle'}:{t:F.attack?'amove':'move',x:F.gx,z:F.gz,key:F.key,gx:F.gx,gz:F.gz,gr:3};L.splice(i,1);continue}
    if(F.us.length!==F.n&&G.t>F.re){F.re=G.t+3;F.pace=F.us.reduce((m,u)=>Math.min(m,u.sp),99);arrange(F)} // close ranks
    if(F.done){F.v=0;continue}
    if((G.tick+F.id)%5===0){let l=0,c=0;for(const u of F.us){const[x,z]=slotAt(F,u);l+=Math.min(14,hyp(x-u.x,z-u.z));if(alive(u.tg)&&edist(u,u.tg)<=u.rng)c++}F.lag=l/F.us.length;F.halt=F.attack&&F.us[0].st!=='push'&&c>=Math.max(1,F.us.length*.2);
      if(F.mv!==3){const free=s=>{let d=0;for(;d<F.half;d+=1.5){const x=F.x-Math.sin(F.a)*s*d,z=F.z+Math.cos(F.a)*s*d;if(!passable(F.mv,cellOf(x,z)))break}return d/F.half};const k=(free(1)+free(-1))/2;F.col=F.col?k<.8:k<.42;F.tight=clamp(k,.5,1)}} // squeeze through gaps, fall into file on bridges
    const g=F.go;g.x=F.x;g.z=F.z;const[dx,dz,dd]=heading(g,{x:F.gx,z:F.gz,key:F.key});if(dd<1.3){F.done=true;F.v=0;continue}const w=Math.atan2(dz,dx),da=angd(F.a,w);F.a+=clamp(da,-1.5*dt,1.5*dt);
    F.v=F.halt?0:F.pace*clamp(1.3-(F.lag||0)/7,.12,1)*(Math.abs(da)>1.1?.25:1)*(F.mv===0&&G.hw[cellOf(F.x,F.z)]?1.2:1);const nx=F.x+dx*F.v*dt,nz=F.z+dz*F.v*dt;if(F.mv===3||passable(F.mv,cellOf(nx,nz))){F.x=nx;F.z=nz}else{const c=nearPass(F.mv,cellOf(F.x,F.z),3);if(c>=0){F.x+=(cx(c)-F.x)*.1;F.z+=(cz(c)-F.z)*.1}}}}
function slotAt(F,u){const s=F.slot.get(u);if(!s)return[F.x,F.z];const f=F.col?s[2]:s[0]/F.tight,l=F.col?s[3]:s[1]*F.tight,c=Math.cos(F.a),n=Math.sin(F.a);return[clamp(F.x+f*c-l*n,2,WORLD-2),clamp(F.z+f*n+l*c,2,WORLD-2)]}
function inForm(u,dt,slow){const F=u.o.F,d=u.d,[sx,sz]=slotAt(F,u),q=hyp(sx-u.x,sz-u.z);
  if(d.dmg&&!quiet(u)){const ag=u.st==='aggr';if(slow&&!alive(u.tg))u.tg=acquire(u,u.rng+(ag?8:0));if(u.tg){if(ag&&q<15&&(F.halt||F.done)){if(engage(u,dt,true))return}else if(edist(u,u.tg)<=u.rng){if((F.halt||F.done)&&q<4){engage(u,dt,false);return}if(d.tur||d.mv===3||u.st==='push')engage(u,dt,false)}else u.tg=null}}
  if(q>(u.o.ok?3.2:.7)){u.o.ok=0;const c=cellOf(sx,sz),bad=d.mv!==3&&!passable(d.mv,c);u.fp=Math.max(1.2,F.v+Math.max(0,q-.4)*1.7);go(u,bad?{x:F.gx,z:F.gz,key:F.key}:{x:sx,z:sz,key:F.key},dt);if(!u.tg&&d.tur)u.ta+=clamp(angd(u.ta,u.a),-2*dt,2*dt);if(bad&&F.done&&q<6)u.o.ok=1;
    if((G.tick+u.id)%10===0){const m=hyp(u.x-(u.lx??1e3),u.z-(u.lz??1e3));u.lx=u.x;u.lz=u.z;u.stuck=m<u.sp*.1?u.stuck+1:0;if(F.done&&u.stuck>2&&q<4){u.o.ok=1;u.stuck=0}}}
  else{u.o.ok=F.done?1:0;if(!u.tg||d.tur){u.a+=clamp(angd(u.a,F.a),-4*dt,4*dt);if(!u.tg&&d.tur)u.ta+=clamp(angd(u.ta,u.a),-2*dt,2*dt)}if(F.v>.5){u.fp=F.v;go(u,{x:sx+Math.cos(F.a)*2,z:sz+Math.sin(F.a)*2,key:F.key},dt)}}}
function setForm(us,f){us=us.filter(u=>!u.d.plane&&!u.d.orbit);for(const u of us)u.fm=f;if(!f){for(const u of us)if(u.o.t==='form')u.o=u.o.F.done?{t:'idle'}:{t:u.o.F.attack?'amove':'move',x:u.o.F.gx,z:u.o.F.gz,key:u.o.F.key,gx:u.o.F.gx,gz:u.o.F.gz,gr:Math.sqrt(us.length)*3};return}
  const by={};for(const u of us)(by[u.d.mv]=by[u.d.mv]||[]).push(u);for(const m in by){const g=by[m];if(g.length<3)continue;const F0=g[0].o.F;if(F0&&!F0.done&&g.every(u=>u.o.F===F0)){orderForm(g,F0.gx,F0.gz,F0.attack);continue}
    const[x,z]=mid(g);let e=null,bd=80;for(const q of G.units)if(q.p!==g[0].p&&q.d.dmg&&(!g[0].p.human||G.vis[cellOf(q.x,q.z)]===2)){const d=hyp(q.x-x,q.z-z);if(d<bd){bd=d;e=q}}const a=e?Math.atan2(e.z-z,e.x-x):Math.atan2(g.reduce((s,u)=>s+Math.sin(u.a),0),g.reduce((s,u)=>s+Math.cos(u.a),0));orderForm(g,x,z,true,a)}}

/* ---------- stances that act before anything else. true = this step is spent ---------- */
const refuge=p=>G.blds.find(b=>b.p===p&&b.k==='hospital')||G.blds.find(b=>b.p===p&&b.k==='hq')||{x:p.bx,z:p.bz};
function awayFrom(u,e,dt,l=9){const dx=u.x-e.x,dz=u.z-e.z,q=hyp(dx,dz)||1;for(const t of[0,.7,-.7,1.3,-1.3]){const c=Math.cos(t),s=Math.sin(t),x=clamp(u.x+(dx*c-dz*s)/q*l,4,WORLD-4),z=clamp(u.z+(dx*s+dz*c)/q*l,4,WORLD-4);if(u.d.mv===3||lineClear(u.d.mv,u.x,u.z,x,z)){u.los=true;go(u,{x,z,key:'c'+cellOf(x,z)},dt);if(u.d.tur&&u.d.dmg)engage(u,dt,false);return true}}return false}
function stance(u,dt,slow){const o=u.o,d=u.d;
  if(u.st==='flee'){u.tg=null;if(!slow||u.run>G.t)return false;let e=null,bd=24;around(u.x,u.z,24,q=>{if(q.p!==u.p&&q.d.dmg&&canHit(q,u)){const k=hyp(q.x-u.x,q.z-u.z);if(k<bd){bd=k;e=q}}});if(e||G.t-u.hitT<2){u.run=G.t+5;const h=refuge(u.p);if(hyp(h.x-u.x,h.z-u.z)>14)walk(u,h.x+(G.R()-.5)*10,h.z+8)}return false}
  if(u.st!=='guer'||!d.dmg||o.t==='move'||o.t==='board'||o.t==='enter')return false;
  if(u.hp<u.max*.38&&G.t-u.hitT<4){const h=refuge(u.p);walk(u,h.x+(G.R()-.5)*10,h.z+8);return false}
  const e=u.tg;if(!alive(e))return false;const k=(G.t+u.id*.37)%3.9;return k>2.3&&edist(u,e)<u.rng*.97&&awayFrom(u,e,dt)}
function walk(u,x,z){const c=u.d.mv===3?cellOf(x,z):nearPass(u.d.mv,cellOf(x,z),30);if(c<0)return;u.o={t:'move',x:cx(c),z:cz(c),key:'c'+c,gx:cx(c),gz:cz(c),gr:5};u.tg=null;u.los=undefined;u.stuck=0;u.pace=0}

/* ---------- standing orders ---------- */
function orderTask(us,t,x,z,e){us=us.filter(u=>!u.d.plane&&!u.d.haul&&!u.perch);const n=us.length,R={seen:new Set(),n,back:0,said:false};us.forEach((u,i)=>{const a=i*2.4,r=e&&e.isB?Math.max(e.w,e.h)+1.5+Math.sqrt(i)*1.4:2.6+Math.sqrt(i)*1.7;u.o=t==='guard'?{t,e:e||null,x,z,ox:Math.cos(a)*r,oz:Math.sin(a)*r}:t==='recce'?{t,x,z,hx:u.x,hz:u.z,k:0,a:i/n*6.28,R,px:0,pz:0,key:''}:t==='explore'?{t,x:undefined,z:0,key:''}:{t,x,z,k:0,px:undefined,pz:0,key:'',R};u.tg=null;u.los=undefined;u.stuck=0;u.pace=0;u.job=null})}
const jam=u=>{if((G.tick+u.id)%10===0){const m=hyp(u.x-(u.lx??1e3),u.z-(u.lz??1e3));u.lx=u.x;u.lz=u.z;u.stuck=m<u.sp*.12?u.stuck+1:0}return u.stuck>6};
const spot=(u,x,z,r=10)=>{x=clamp(x,6,WORLD-6);z=clamp(z,6,WORLD-6);return u.d.mv===3?cellOf(x,z):nearPass(u.d.mv,cellOf(x,z),r)};
function task(u,dt,slow){const o=u.o,d=u.d,armed=d.dmg&&!quiet(u);
  if(o.t==='guard'){if(o.e){if(alive(o.e)&&o.e.p===u.p){o.x=o.e.x;o.z=o.e.z}else o.e=null}
    const gx=o.x+o.ox,gz=o.z+o.oz,q=hyp(gx-u.x,gz-u.z),leash=u.st==='hold'?4:u.st==='aggr'?34:20;
    if(armed){if(slow&&!alive(u.tg)){u.tg=acquire(u,Math.max(u.rng+4,17));const h=o.e&&o.e.hb;if(!u.tg&&h&&alive(h)&&G.t-o.e.hitT<4&&canHit(u,h))u.tg=h}if(u.tg){if(hyp(u.tg.x-o.x,u.tg.z-o.z)>leash+u.rng)u.tg=null;else{engage(u,dt,hyp(u.x-o.x,u.z-o.z)<leash);if(u.moving||edist(u,u.tg||u)<=u.rng&&q<leash)return}}}
    if(q>2.2){const c=spot(u,gx,gz);if(c>=0)go(u,{x:cx(c),z:cz(c),key:'c'+c},dt)}else if(!u.tg)u.a+=clamp(angd(u.a,Math.atan2(o.oz,o.ox)),-3*dt,3*dt);return} // watch outward
  if(o.t==='recce'){if(slow){const vis=u.d.vis*CS;around(u.x,u.z,vis,e=>{if(e.p!==u.p&&seenBy(u.p,e))o.R.seen.add(e)});for(const b of G.mil)if(b.p!==u.p&&hyp(b.x-u.x,b.z-u.z)<vis)o.R.seen.add(b);if(o.k<4&&G.t-u.hitT<1)o.k=4;if(o.k<4&&o.k>0){let bad=false;around(u.x,u.z,13,e=>{if(e.p!==u.p&&e.d.dmg)bad=true});if(bad)o.k=4}}
    const w=o.k===0?[o.x-Math.cos(o.a)*4,o.z-Math.sin(o.a)*4]:o.k<4?[o.x+Math.cos(o.a+o.k*1.7)*17,o.z+Math.sin(o.a+o.k*1.7)*17]:[o.hx,o.hz],c=spot(u,w[0],w[1],16);if(c<0||hyp(cx(c)-u.x,cz(c)-u.z)<2.6||jam(u)){u.stuck=0;if(o.k>=4){o.R.back++;if(!o.R.said){o.R.said=true;const L=[...o.R.seen].filter(alive),b=L.filter(e=>e.isB).length,n=L.length-b;say(u.p,'Recce report: '+(L.length?n+' enemy unit'+(n===1?'':'s')+' and '+b+' building'+(b===1?'':'s')+' seen':'nothing seen'),o.x,o.z,L.length?'warn':'ready')}u.o={t:'idle'};u.ax=undefined}else o.k++;return}
    go(u,{x:cx(c),z:cz(c),key:'c'+c},dt);return}
  if(o.t==='explore'){if(armed&&(d.tur||d.mv===3)){if(slow&&!alive(u.tg))u.tg=acquire(u,u.rng);if(u.tg)engage(u,dt,false)}
    if(o.x===undefined||hyp(o.x-u.x,o.z-u.z)<4||G.vis[cellOf(o.x,o.z)]===2&&slow&&hyp(o.x-u.x,o.z-u.z)<u.d.vis||jam(u)){u.stuck=0;let b=-1,bs=1e9;const O=G.units.filter(q=>q!==u&&q.p===u.p&&q.o.t==='explore'&&q.o.x!==undefined);for(let i=0;i<70;i++){const x=20+G.R()*(WORLD-40),z=20+G.R()*(WORLD-40),c=cellOf(x,z);if(G.vis[c]||!passable(d.mv,c))continue;let s=hyp(x-u.x,z-u.z);for(const q of O)if(hyp(q.o.x-x,q.o.z-z)<50)s+=120;if(s<bs){bs=s;b=c}}
      if(b<0){if(o.none=(o.none||0)+1,o.none>12){say(u.p,'Exploration finished',u.x,u.z,'ready');u.o={t:'idle'}}return}o.none=0;o.x=cx(b);o.z=cz(b);o.key='c'+b;u.los=undefined}
    go(u,o,dt);if(u.noway)o.x=undefined;return}
  // search and destroy
  if(armed){if(slow&&!alive(u.tg))u.tg=acquire(u,u.rng+(u.st==='aggr'?16:10));if(u.tg){o.k=0;if(hyp(u.tg.x-o.x,u.tg.z-o.z)<(u.st==='aggr'?95:62)){if(engage(u,dt,u.st!=='hold'))return}else u.tg=null}}
  if(o.px===undefined||hyp(o.px-u.x,o.pz-u.z)<4||jam(u)){u.stuck=0;if(o.px!==undefined)o.k++;if(o.k>7){if(!o.R.said){o.R.said=true;say(u.p,'Area clear',o.x,o.z,'ready')}u.o={t:'idle'};u.ax=undefined;return}
    let t=null,bd=1e9;for(const e of G.units)if(e.p!==u.p&&!shielded(e)&&canHit(u,e)&&hyp(e.x-o.x,e.z-o.z)<50&&(!u.p.human||G.vis[cellOf(e.x,e.z)]===2)){const k=hyp(e.x-u.x,e.z-u.z);if(k<bd){bd=k;t=e}}if(!t)for(const b of G.mil)if(b.p!==u.p&&hyp(b.x-o.x,b.z-o.z)<50&&(!u.p.human||b.seen)){t=b;break}
    const a=G.R()*6.28,r=o.px===undefined?6:10+G.R()*30,c=spot(u,t?t.x:o.x+Math.cos(a)*r,t?t.z:o.z+Math.sin(a)*r,12);if(c<0)return;o.px=cx(c);o.pz=cz(c);o.key='c'+c;u.los=undefined}
  go(u,{x:o.px,z:o.pz,key:o.key},dt)}
