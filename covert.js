// Covert operations: a small infantry team that nobody has noticed sends up its drone, looks, and picks a job that suits its people.
const MIS={recon:['Recon','watching the enemy'],snipe:['Sniper hunt','picking off soldiers one by one'],ambush:['Ambush','waiting for vehicles'],raid:['Raid','hitting a weaker squad'],sabotage:['Sabotage','going for a building'],seize:['Seizure','taking a building with the engineer'],infil:['Infiltration','slipping the spy in']};
const REACHOF={snipe:20.5,rock:13.6,gren:11,mortar:16,mgun:11.2,rifle:10.5,spec:12.5};
const OPS=()=>G.cops||(G.cops=[]);
// how close an enemy must be to notice someone. 0: in plain sight
const hid=e=>e.d.stealth?6:e.sneak&&G.t-e.shotT>3.5&&G.t-e.hitT>3?10:0;
const mixOf=us=>{const c={n:us.length,at:0,he:0,c4:0,snipe:0,mg:0,eng:0,spy:0,medic:0,gun:0};for(const u of us){if(u.d.dmg)c.gun++;if(u.k==='rock')c.at++;if(u.k==='gren')c.he++;if(u.d.c4)c.c4++;if(u.k==='snipe')c.snipe++;if(u.k==='mgun')c.mg++;if(u.k==='eng')c.eng++;if(u.k==='spy')c.spy++;if(u.k==='medic')c.medic++}return c};
const might=us=>us.reduce((s,u)=>s+(u.d.dmg?u.d.m*(.4+.6*u.hp/u.max):0),0);
const teamMid=us=>{let x=0,z=0;for(const u of us){x+=u.x;z+=u.z}return[x/us.length,z/us.length]};
// only what this side can really see right now, or buildings it has already found
function contacts(p,op){const U=[],B=[],M=[];if(p.human){for(const e of G.units)if(e.p!==p&&!e.dead&&visOf(p)[cellOf(e.x,e.z)]===2&&(!hid(e)||seenBy(p,e)))U.push(e);for(const b of G.mil)if(b.p!==p&&knowsB(p,b)&&!b.gone)B.push(b)}
  else if(p.ai&&p.ai.u){for(const o of p.ai.u.values())if(G.t-o.t<4&&alive(o.e))U.push(o.e);for(const o of p.ai.b.values())if(!o.e.gone&&o.e.p&&o.e.p!==p&&!o.e.d.civ&&!o.e.d.wall&&!shielded(o.e))B.push(o.e)}
  if(op){for(const e of U)op.mem.set(e,{d:e.d,hp:e.hp,max:e.max,x:e.x,z:e.z,t:G.t});for(const[e,o]of op.mem)if(!alive(e)||G.t-o.t>35)op.mem.delete(e);else if(o.t<G.t)M.push(o)}return{U,B,M}} // M: seen a moment ago, may still be there
const threat=(C,x,z,r)=>{let s=0;for(const e of C.U)if(e.d.dmg&&!isAir(e)&&hyp(e.x-x,e.z-z)<r)s+=e.d.m*(.4+.6*e.hp/e.max);for(const e of C.M)if(e.d.dmg&&e.d.mv!==3&&hyp(e.x-x,e.z-z)<r)s+=e.d.m*.7;for(const b of C.B)if(b.d.gun&&hyp(b.x-x,b.z-z)<r+4)s+=b.d.m*1.5;return s};
const noticed=op=>{let f=op.us.some(u=>G.t-u.hitT<4);if(!f){const[x,z]=teamMid(op.us);around(x,z,36,e=>{if(e.p!==op.p&&e.tg&&e.tg.cop===op)f=true})}return f};
const phase=(op,s)=>{op.st=s;op.t=G.t};

function leaveOps(us){for(const u of us)if(u.cop){const op=u.cop;op.us=op.us.filter(q=>q!==u);free(u);u.copT=G.t+60}}
function free(u){u.cop=null;u.sneak=0;if(u.st==='quiet'||u.st==='normal')u.st=u.st0||'normal'}
function startOp(us,o={}){us=us.filter(u=>u.arm==='inf'&&!u.dead&&!u.boarded&&!u.perch&&!u.val&&!u.adrift&&!u.para&&!u.cop).slice(0,10);if(us.length<3||!mixOf(us).gun)return null;const[x,z]=teamMid(us),op={id:G.id++,p:us[0].p,us,x,z,n0:us.length,used:0,p0:might(us),st:'wait',t:G.t,mi:null,T:null,tx:0,tz:0,k:0,W:null,dr:null,won:0,hist:new Set(),mem:new Map(),cool:75,re:0,end:0,...o};
  for(const u of us){u.cop=op;u.st0=u.st;u.st='quiet';u.sneak=1;u.fm='';u.o={t:'idle'};u.tg=null;u.cs=-1}OPS().push(op);return op}
function endOp(op){for(const u of op.us)if(u.cop===op){free(u);u.copT=G.t+op.cool}op.end=1}
const sayOp=(op,m,x,z,s='ready')=>{const n=op.us.length&&op.us[0].team&&op.us.every(u=>u.team===op.us[0].team)?'Team '+op.us[0].team:'Covert team';say(op.p,n+': '+m,x,z,s)};

// where to look first: known enemies nearby, or else the side we know least about
function lookAt(op,x,z){const C=contacts(op.p,op);let b=null,bd=op.far||115;for(const e of[...C.U,...C.B]){if(!e.isB&&shielded(e))continue;const d=hyp(e.x-x,e.z-z);if(d<bd){bd=d;b=e}}if(b)return[DM.atan2(b.z-z,b.x-x),Math.min(48,Math.max(16,bd))];
  if(op.hint)return[DM.atan2(op.hint.z-z,op.hint.x-x),46];let a=0,bs=-1e9;const out=DM.atan2(z-op.p.bz,x-op.p.bx);for(let i=0;i<12;i++){const q=i*.5236,X=x+DM.cos(q)*45,Z=z+DM.sin(q)*45;if(X<8||Z<8||X>WORLD-8||Z>WORLD-8)continue;const s=(op.p.human?(visOf(op.p)[cellOf(X,Z)]===0?2:visOf(op.p)[cellOf(X,Z)]===1?1:0):1)+DM.cos(q-out)*1.3+G.R()*.4;if(s>bs){bs=s;a=q}}return[a,45]}
const flyTo=(op,x,z)=>{if(alive(op.dr)&&!(op.dr.life<G.t))orderMove([op.dr],clamp(x,4,WORLD-4),clamp(z,4,WORLD-4))};

// the team's people decide the job: every option is weighed against what stands around the target
function planOp(op){const C=contacts(op.p,op),m=mixOf(op.us),me=Math.max(1,might(op.us)),[x,z]=teamMid(op.us),tol=m.medic?1.2:1;let best=null,bs=1.1;
  const opt=(mi,e,s,v)=>{const d=hyp(e.x-x,e.z-z);if(op.hist.has(e.id)||d>(op.far||80))return;s-=v/me*.9+d*.014;if(s>bs){bs=s;best=[mi,e]}};
  for(const e of C.U){if(shielded(e)||e.d.tiny||isAir(e)||e.arm==='ship'||G.T[cellOf(e.x,e.z)]===1)continue;const v=threat(C,e.x,e.z,17);
    if(e.arm==='inf'){if(m.snipe&&v<me*2.6*tol)opt('snipe',e,3+Math.min(1,e.d.m/60)+(m.snipe-1)*.3+v/me*.45,v);if(m.gun>2&&v<me*.8*tol)opt('raid',e,2.5+m.mg*.3+m.he*.15,v)}
    else{const at=m.at+m.he*.4+m.c4*.4;if(at>=1&&v<me*1.2*tol)opt('ambush',e,2.4+(e.d.haul?1.1:0)+at*.35,v)}}
  for(const b of C.B){if(b.k==='hq')continue;const v=threat(C,b.x,b.z,20),w=(b.d.takes?1:b.k==='power'||b.k==='data'?1.1:b.d.makes?.6:0)-(b.d.gun?.4:0);
    if(m.spy&&(b.d.takes||b.k==='power'||b.k==='data'))opt('infil',b,3.7+w*.4+v/me*.6,v);
    if(m.eng&&!b.d.gun&&v<me*.65*tol)opt('seize',b,3.7+w*.5,v);
    if(m.c4&&v<me*1.1*tol)opt('sabotage',b,3.3+w+m.c4*.3,v);else if(m.at+m.he>1&&v<me*.9*tol)opt('sabotage',b,2.1+w+(m.at+m.he)*.15,v)}
  op.C=C;if(best){[op.mi,op.T]=best}else{let e=null,bd=1e9;for(const q of[...C.B,...C.U,...C.M]){const d=hyp(q.x-x,q.z-z);if(d<bd&&d<(op.far||90)&&q.d.mv!==3){bd=d;e=q}}op.mi='recon';op.T=null;op.see=e||null;if(!e)return false}
  const t=op.T||op.see;op.tx=t.x;op.tz=t.z;return true}
// each soldier gets a spot at the reach of their own weapon, in cover, away from other eyes
function placeOp(op){const T=op.T||op.see,C=contacts(op.p,op),[mx,mz]=teamMid(op.us),a0=DM.atan2(mz-op.tz,mx-op.tx),half=T.isB?Math.max(T.w,T.h)*CS/2:0,got=[];
  for(const u of op.us){const back=!u.d.dmg,r=op.mi==='recon'?u.k==='snipe'?25:22:(back?u.k==='eng'&&op.mi==='seize'||u.k==='spy'?14:19:(REACHOF[u.k]||11))+half;let b=null,bs=1e9;
    for(let i=0;i<18;i++){const a=a0+(i%2?1:-1)*Math.ceil(i/2)*.14,q=r*(i%3===2?.93:1),x=op.tx+DM.cos(a)*q,z=op.tz+DM.sin(a)*q;if(x<6||z<6||x>WORLD-6||z>WORLD-6||!passable(0,cellOf(x,z))||G.bg[cellOf(x,z)])continue;let s=cover({x,z,p:u.p},{x:op.tx,z:op.tz})*3+Math.abs(a-a0)*.8+hyp(x-u.x,z-u.z)*.02;
      for(const g of got)if(hyp(g[0]-x,g[1]-z)<2.1)s+=5;for(const e of C.U)if(e.d.dmg&&e!==T){const d=hyp(e.x-x,e.z-z);if(d<12)s+=(12-d)*.5}for(const e of C.B)if(e.d.gun&&hyp(e.x-x,e.z-z)<e.d.rng+1)s+=op.mi==='sabotage'&&e===T?0:2.5;if(s<bs){bs=s;b=[x,z]}}
    if(!b){const c=nearPass(0,cellOf(op.tx+DM.cos(a0)*r,op.tz+DM.sin(a0)*r),8);b=c<0?[u.x,u.z]:[cx(c),cz(c)]}got.push(b);u.cp=b;orderMove([u],b[0],b[1],false)}
  op.eta=Math.max(...op.us.map(u=>hyp(u.x-u.cp[0],u.z-u.cp[1])/u.sp))*1.7+8;phase(op,'move')}
const canDo=(op,u)=>{const m=op.mi,T=op.T;return m==='snipe'?u.k==='snipe':m==='infil'?u.k==='spy':m==='seize'?u.k==='eng':m==='sabotage'?u.d.c4||(u.k==='gren'||u.k==='rock')&&canHit(u,T):m==='ambush'?canHit(u,T)&&(u.k!=='rifle'&&u.k!=='mgun'||T.d.haul||T.arm==='light'):canHit(u,T)};
// quiet jobs keep everyone else silent until someone notices them
function strike(op){const soft=op.mi==='snipe'||op.mi==='infil';let one=0;for(const u of op.us){if(canDo(op,u)&&!(op.mi==='seize'&&one)&&!(op.mi==='infil'&&one)){u.st='normal';orderAttack([u],op.T);u.pace=0;one++}else if(!soft)u.st='normal'}
  if(alive(op.dr))flyTo(op,op.tx,op.tz);phase(op,'act');return one}
function exfil(op,why){op.why=why;for(const u of op.us){u.st='quiet';u.sneak=1;u.tg=null}const L=op.us.filter(u=>u.o.t!=='enter');if(L.length)orderMove(L,op.x,op.z,false);phase(op,'back')}
function closeOp(op){const lost=op.n0-op.used-op.us.length,w=op.won,L=lost>0?', '+lost+' lost':', no losses',s=op.mi==='recon'?op.seen||'nothing found':w?w+(op.mi==='sabotage'?' building'+(w>1?'s':'')+' destroyed':op.mi==='seize'?' building captured':op.mi==='infil'?' target infiltrated':' target'+(w>1?'s':'')+' down')+L:'back without a result'+L;if(op.mi)sayOp(op,MIS[op.mi][0].toLowerCase()+' over, '+s,op.x,op.z,lost>w?'warn':'ready');endOp(op)}

function opStep(op){const p=op.p,t=G.t-op.t,had=op.us.length;op.us=op.us.filter(u=>!u.dead&&u.cop===op&&!u.boarded);if(op.us.length<(op.mi==='infil'||op.mi==='seize'?1:2)||p.dead){if(op.us.length&&op.st!=='back'){exfil(op,'losses');return}if(!op.us.length){op.end=1;if(op.mi&&had)say(p,'We lost contact with a covert team',op.tx,op.tz,'warn');return}}
  const hot=noticed(op),[mx,mz]=teamMid(op.us);for(const e of op.us)if(op.st!=='act'||op.mi==='snipe'||op.mi==='infil')e.sneak=1;
  if(op.st==='wait'){if(hot){if(t>4)endOp(op);return}if(t<1.5)return;const[a,d]=lookAt(op,mx,mz);op.W=[0,1.05,-1.05,3.14].map((k,i)=>[mx+DM.cos(a+k)*(i?Math.max(26,d*.8):d),mz+DM.sin(a+k)*(i?Math.max(26,d*.8):d)]);op.dr=launchDrone(op.us,...op.W[0]);op.k=0;op.wt=G.t;if(op.asked)sayOp(op,op.dr?'going covert, drone is up':'going covert without a drone',mx,mz);phase(op,'look');return}
  if(op.st==='look'){if(hot){op.us.forEach(u=>u.st='normal');endOp(op);return}const dn=alive(op.dr);if(dn&&(op.dr.o.t==='idle'&&G.t-op.wt>3||G.t-op.wt>9)){op.k++;op.wt=G.t;if(op.k<4)flyTo(op,...op.W[op.k])}
    planOp(op);if(dn&&op.k<4&&t<36&&!(op.k>0&&planOp(op)&&op.mi!=='recon'))return;if(!dn&&t<5)return;
    if(!planOp(op)){if(!dn||op.k>=4||t>36){op.mi=null;op.cool=160;if(op.asked)sayOp(op,'nothing in reach, standing by',mx,mz);endOp(op)}return}
    sayOp(op,MIS[op.mi][0].toLowerCase()+', '+MIS[op.mi][1],op.tx,op.tz);placeOp(op);return}
  const C=contacts(p,op),me=might(op.us),T=op.T;
  if(op.st==='move'){if(T&&(!alive(T)||T.p===p)){op.T=null;if(op.re++<2&&planOp(op))placeOp(op);else exfil(op,'gone');return}
    if(hot){const v=threat(C,mx,mz,24);if(T&&v<me*1.1&&hyp(T.x-mx,T.z-mz)<30)strike(op);else exfil(op,'spotted');return}
    if(T&&!T.isB&&hyp(T.x-op.tx,T.z-op.tz)>6&&(C.U.includes(T))){op.tx=T.x;op.tz=T.z;if(op.re++<4){placeOp(op);return}}
    const in_=op.us.filter(u=>u.o.t==='idle'||hyp(u.x-u.cp[0],u.z-u.cp[1])<2.2).length;
    if(alive(op.dr)&&(G.tick/15|0)%6===0)flyTo(op,op.tx,op.tz);else if(!alive(op.dr)&&!(op.d2>G.t)){op.d2=G.t+20;op.dr=launchDrone(op.us,op.tx,op.tz)}
    if(in_>=op.us.length*.75||t>op.eta){if(op.mi==='recon')phase(op,'watch');else if(threat(C,op.tx,op.tz,17)>me*(op.mi==='snipe'||op.mi==='infil'?3.2:1.7)){op.hist.add(T.id);op.T=null;if(op.re++<4&&planOp(op))placeOp(op);else exfil(op,'too strong')}else if(!strike(op))exfil(op,'no one')}return}
  if(op.st==='watch'){let n=0,b=0;for(const e of[...C.U,...C.M])if(e.d.mv!==3&&hyp(e.x-op.tx,e.z-op.tz)<45)n++;for(const e of C.B)if(hyp(e.x-op.tx,e.z-op.tz)<45)b++;op.sn=Math.max(op.sn||0,n);op.sb=Math.max(op.sb||0,b);op.seen=op.sn+' unit'+(op.sn===1?'':'s')+' and '+op.sb+' building'+(op.sb===1?'':'s')+' seen';
    if(hot)return exfil(op,'spotted');if(t>6&&planOp(op)&&op.mi!=='recon'){sayOp(op,MIS[op.mi][0].toLowerCase()+', '+MIS[op.mi][1],op.tx,op.tz);placeOp(op);return}op.mi='recon';if(t>16)exfil(op,'done');return}
  if(op.st==='act'){const soft=op.mi==='snipe'||op.mi==='infil',near=threat(C,mx,mz,soft?14:20),tol=op.us.some(u=>u.k==='medic')?.5:.65;if(hot&&soft&&!op.loud){op.loud=1;for(const u of op.us)if(u.d.dmg)u.st='normal'}
    if(T&&(!alive(T)||T.p===p)){op.won++;if(op.mi==='seize'||op.mi==='infil')op.used++;op.hist.add(T.id);const ok=op.won<3&&me>op.p0*tol&&!(soft&&hot)&&t<60&&op.mi!=='seize'&&op.mi!=='infil';op.T=null;const was=op.mi;if(ok&&planOp(op)&&op.mi===was&&hyp(op.tx-mx,op.tz-mz)<34){op.T.isB?placeOp(op):strike(op)}else{op.mi=was;exfil(op,'done')}return}
    if(op.mi==='infil'&&!op.us.some(u=>u.k==='spy')){op.won=1;op.used=1;return exfil(op,'done')}if(op.mi==='seize'&&!op.us.some(u=>u.k==='eng'))return exfil(op,'losses');
    if(me<op.p0*tol||near>me*(soft?1.6:1.9)||t>{snipe:26,ambush:22,raid:26,sabotage:42,seize:30,infil:36}[op.mi])return exfil(op,'enough');
    if((G.tick/15|0)%4===0)for(const u of op.us)if(u.o.t==='idle'&&canDo(op,u)&&op.mi!=='seize'&&op.mi!=='infil')orderAttack([u],T);return}
  if(op.st==='back'){if(hot)for(const u of op.us)if(u.d.dmg&&u.o.t==='idle')u.st='normal';if(op.us.every(u=>u.o.t==='idle')||hyp(mx-op.x,mz-op.z)<6||t>90)closeOp(op)}}

// the player's teams at a forward post do this by themselves; near home, or told to hold, they stay on guard
function autoOps(p){if(p.dead)return;const L=G.units.filter(u=>u.p===p&&u.arm==='inf'&&!u.cop&&!u.perch&&!u.boarded&&!u.val&&!u.adrift&&!u.para&&u.d.mv===0&&u.o.t==='idle'&&!u.tg&&(u.st==='normal'||u.st==='aggr'||u.st==='guer')&&u.pm==='auto'&&!u.fm&&u.stl>10&&G.t-u.hitT>12&&G.t-u.shotT>8&&!(u.copT>G.t));if(L.length<3||OPS().filter(o=>o.p===p).length>=3)return;
  const used=new Set();for(const u of L){if(used.has(u))continue;const g=u.team?L.filter(q=>q.team===u.team&&hyp(q.x-u.x,q.z-u.z)<20):L.filter(q=>!q.team&&!used.has(q)&&hyp(q.x-u.x,q.z-u.z)<9);g.forEach(q=>used.add(q));if(g.length<3||g.length>10||u.team&&g.length<G.units.filter(q=>q.p===p&&q.team===u.team).length)continue;
    const[x,z]=teamMid(g);let ok=true;for(const b of G.blds)if(b.p===p&&!b.d.bar&&hyp(b.x-x,b.z-z)<30){ok=false;break}if(!ok)continue;let big=0;around(x,z,12,q=>{if(q.p===p&&!q.d.mv&&q.arm!=='inf'&&!q.d.haul)big++;else if(q.p!==p&&q.d.dmg)ok=false});if(big||!ok)continue;
    if(startOp(g,{far:75}))return}}
function orderCovert(us){leaveOps(us);us=us.filter(u=>u.arm==='inf');if(us.length>10)return'Covert teams are ten soldiers at most.';const op=startOp(us,{asked:1,far:130});return op?'':'A covert team needs three soldiers or more, at least one of them armed.'}
function covertStep(){const L=OPS();if(G.tick%15===7){for(const op of[...L])opStep(op);if(L.some(o=>o.end))G.cops=L.filter(o=>!o.end)}if(G.tick%60===31)for(const p of G.players)if(p.human)autoOps(p)}
