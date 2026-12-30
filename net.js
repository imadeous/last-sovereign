// Online matches. Nobody sends the battle itself: every device runs the same one, and each player's orders are shared a moment
// before they take effect. A step only runs once everybody's orders for it have arrived, so all stay on the same page.
const NET={on:false,TL:3,D:2,calm:0,seat:0,seats:[],done:-1,pend:[],msg:''};
// a fingerprint of the rules: two players on different versions must not start together
let ruleH='';const ruleHash=()=>{if(ruleH)return ruleH;let h=2166136261;const eat=s=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)};for(const f of[step,think,physics,go,steer,engage,fire,hurt,takeCover,findCover,posture,opStep,planOp,ai,drive,campaign,battalions,civTick,genMap,newGame,produce,execCmd,orderMove,orderForm,task,startSar,sar,sarLand,sarHome,beach,beachAt,pickUp,boardBoat,orderLand,seaLab,seaWar,seaLoad,...Object.values(CMD)])eat(String(f));eat(JSON.stringify([UNITS,BLDS,DMG]));return ruleH=(h>>>0).toString(36)};
// a fingerprint of the battle at this moment
function stateHash(){let h=2166136261;const n=v=>{h=Math.imul(h^(v|0),16777619)};n(G.id);n(G.units.length);n(G.blds.length);n(G.shots.length);for(const u of G.units){n(u.id);n(u.x*4096);n(u.z*4096);n(u.hp*64);n(u.a*4096)}for(const b of G.blds)n(b.hp*16);for(const p of G.players){n(p.res.met*64);n(p.res.oil*64);n(p.pop);n(p.kills)}return h>>>0}
const others=()=>NET.seats.filter(s=>s.i!==NET.seat&&s.x===null);

function netStart(tr,seat,list){Object.assign(NET,{on:true,tr,seat,done:-1,pend:[],own:new Map(),mineAt:new Map(),n:1,hash:[],bad:false,D:2,calm:0,late:{},lateT:-1,wait:0,over:false,sent:'',t0:performance.now(),lead:0});
  // per seat: n = orders known up to this turn, q = those orders, a = what they have received, x = turn after which the computer plays
  NET.seats=list.map(s=>({i:s.i,name:s.name,peer:s.peer,n:1,q:new Map(),a:{},l0:0,x:null,raw:null,seen:performance.now(),gone:0,h:[]}));clearInterval(NET.tm);NET.tm=setInterval(netPump,100)}
function netStop(){if(!NET.on)return;NET.on=false;clearInterval(NET.tm);const t=NET.tr;NET.tr=null;if(t){t.set({ls:{s:NET.seat,bye:1}});setTimeout(()=>t.leave(),500)}}
const seatOf=i=>NET.seats.find(s=>s.i===i);

// what I tell the others: my orders they may not have yet, how far I have heard each of them, and who has left
function netState(){const O=others(),base=Math.min(NET.n,...O.map(s=>s.a[NET.seat]??1)),c=[];for(const[t,q]of NET.own){if(t<=base)NET.own.delete(t);else c.push([t,q])}
  const a={};for(const s of NET.seats)if(s.i!==NET.seat)a[s.i]=s.n;const m={s:NET.seat,n:NET.n,b:base,c,a,l:NET.late,h:NET.hash,k:performance.now()/1000|0};
  const d=NET.seats.filter(s=>s.x!==null);if(d.length)m.d=Object.fromEntries(d.map(s=>[s.i,s.x]));
  const w=NET.seats.filter(s=>s.i!==NET.seat&&s.raw&&(s.x!==null?NET.done<=s.x+6:s.gone||performance.now()-s.seen>2500)).map(s=>s.raw);if(w.length)m.w=w.slice(0,2);return m}
function netSend(){if(!NET.on||!NET.tr)return;const m=netState(),k=JSON.stringify(m);if(k===NET.sent)return;NET.sent=k;NET.tr.set({ls:m})}
function takeOrders(s,m){if(!(m.n>s.n)||!(m.b<=s.n)||!Array.isArray(m.c))return;for(const e of m.c)if(Array.isArray(e)&&e[0]>s.n&&e[0]<=m.n&&Array.isArray(e[1]))s.q.set(e[0],e[1].slice(0,60));s.n=m.n;s.raw={s:m.s,n:m.n,b:m.b,c:m.c}}
function netHear(peer,m){if(!NET.on||!m||typeof m!=='object')return;const s=NET.seats.find(q=>q.peer===peer);if(!s||s.i===NET.seat||m.s!==s.i||s.last===m)return;s.last=m;s.seen=performance.now();if(m.bye){s.gone=s.gone||performance.now();return}s.gone=0;if(s.x!==null)return;
  takeOrders(s,m);if(m.a&&typeof m.a==='object')s.a=m.a;if(m.l&&typeof m.l==='object')s.l=m.l;
  if(Array.isArray(m.w))for(const r of m.w){const k=r&&seatOf(r.s);if(k&&k.i!==NET.seat&&k.x===null)takeOrders(k,r)}
  if(m.d&&typeof m.d==='object')for(const i in m.d){const k=seatOf(+i);if(!k)continue;if(k.i===NET.seat){NET.kicked=true;continue}if(k.x===null&&typeof m.d[i]==='number')k.x=m.d[i]}
  if(Array.isArray(m.h))for(const[t,v]of m.h){const mine=NET.hash.find(e=>e[0]===t);if(mine&&mine[1]!==v&&!NET.bad){NET.bad=true;NET.badAt=t}}}
const netGone=peer=>{const s=NET.seats.find(q=>q.peer===peer);if(s&&!s.gone)s.gone=performance.now()};

const lateSeats=T=>NET.seats.filter(s=>s.i!==NET.seat&&(s.x===null?s.n<T:T<=s.x&&s.n<T));
// the lowest seat still here decides when the computer takes over for someone who is gone
function giveToComputer(s){if(s.x===null){s.x=s.n;netSend()}}
const deciding=s=>Math.min(NET.seat,...NET.seats.filter(q=>q!==s&&q.i!==NET.seat&&q.x===null&&!q.gone).map(q=>q.i))===NET.seat;
function netPump(){if(!NET.on)return;const now=performance.now(),L=lateSeats(NET.done+1);if(L.length)NET.wait+=.1;else NET.wait=0;
  for(const s of L)if(s.x===null&&deciding(s)&&(s.gone&&now-s.gone>3000||now-s.seen>45000))giveToComputer(s);netSend();if(document.hidden){netRun(Math.min(1.5,(now-(NET.ht||now))/1000))}NET.ht=now}

// start of a turn: false while someone's orders are still on the way
function netTurn(){const T=G.tick/NET.TL;if(NET.done>=T)return true;const L=lateSeats(T);if(L.length){if(NET.lateT!==T){NET.lateT=T;for(const s of L)NET.late[s.i]=(NET.late[s.i]||0)+1}return false}
  if(T%20===0){NET.hash.push([T,stateHash()]);if(NET.hash.length>3)NET.hash.shift();for(const s of NET.seats)for(const[t,v]of s.h)if(t===T&&v!==NET.hash.at(-1)[1])NET.bad=true}
  for(const s of NET.seats){if(s.i===NET.seat){const M=NET.mineAt.get(T);if(M){NET.mineAt.delete(T);for(const[c,f]of M){const r=execCmd(c,s.i);if(f)try{f(r)}catch(e){console.error(e)}}}continue}
    if(s.x!==null&&T>s.x){if(!s.ai){s.ai=true;const p=G.players[s.i];p.human=false;p.diff=1;for(const q of G.players)say(q,(s.name||p.A.id)+' left. The computer takes over',p.bx,p.bz,'warn')}continue}
    const q=s.q.get(T);if(q){s.q.delete(T);for(const c of q)try{execCmd(c,s.i)}catch(e){console.error(e)}}}
  NET.done=T;
  // my orders for a turn a few steps away. How far depends on my connection: further if the others keep waiting for me
  if(T%25===24){const w=others().reduce((m,s)=>Math.max(m,(s.l&&s.l[NET.seat]||0)-(s.l0||0)),0);for(const s of others())s.l0=s.l&&s.l[NET.seat]||0;if(w>1&&NET.D<6){NET.D++;NET.calm=0}else if(!w&&++NET.calm>5&&NET.D>2){NET.D--;NET.calm=0}}
  const end=T+NET.D;if(end<=NET.n){netSend();return true}const t=NET.n+1,q=[],f=[];let size=JSON.stringify([...NET.own]).length;while(NET.pend.length&&q.length<50){const[c,fn]=NET.pend[0],k=JSON.stringify(c).length+4;if(size+k>2700&&(q.length||size>60))break;size+=k;NET.pend.shift();q.push(c);f.push([c,fn])}
  if(q.length){NET.own.set(t,q);NET.mineAt.set(t,f)}NET.n=end;netSend();return true}
function netRun(dt){const O=others(),lead=O.length?Math.min(...O.map(s=>s.n))-NET.done:0;netAcc=Math.min(netAcc+dt*(lead>NET.D+1?1.6:1),DT*(document.hidden?24:lead>NET.D?9:4));while(netAcc>=DT){if(G.tick%NET.TL===0&&!netTurn()){netAcc=Math.min(netAcc,DT);break}step();netAcc-=DT;if(typeof drain==='function')drain();else G.events.length=0}return clamp(netAcc/DT,0,1)}
let netAcc=0;

// the way in for every tap and click. Offline it happens at once; online it is shared first. fn hears the result
function give(name,us,...a){const f=typeof a[a.length-1]==='function'?a.pop():null,c=[name];if(us)c.push(packIds(us));for(const v of a)c.push(v&&typeof v==='object'&&!Array.isArray(v)?v.id:typeof v==='number'?r2(v):v===undefined?null:v);
  if(NET.on){if(UI.me.dead)return 0;NET.pend.push([JSON.parse(JSON.stringify(c)),f]);return 1}const r=execCmd(JSON.parse(JSON.stringify(c)),UI.me.i);if(f)f(r);return r}
