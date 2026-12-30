// Everything a player can do, as small messages. Online, only these travel; every device then carries them out at the same moment.
const r2=v=>Math.round(v*100)/100;
// unit lists as text: sorted ids, each as the gap to the one before
const packIds=us=>{const L=[...new Set(us.map(u=>u.id))].sort((a,b)=>a-b);let o='',p=0;for(const i of L){const d=i-p;p=i;o+=d<36?d.toString(36):'~'+d.toString(36)+'.'}return o};
const unpackIds=s=>{const o=new Set();let p=0;for(let i=0;i<s.length;i++){let d;if(s[i]==='~'){const e=s.indexOf('.',i);if(e<0)break;d=parseInt(s.slice(i+1,e),36);i=e}else d=parseInt(s[i],36);if(!(d>=0))break;p+=d;o.add(p)}return o};
const findId=i=>typeof i!=='number'?null:G.units.find(u=>u.id===i&&!u.dead)||G.blds.find(b=>b.id===i&&!b.gone)||G.nodes.find(n=>n.id===i)||G.bridges.find(b=>b.id===i)||null;
function needOf(p,k){const d=defOf(k);if(BLDS[k]&&!has(p,'hq'))return'Headquarters';if(UNITS[k]&&!has(p,d.bld))return BLDS[d.bld].n;if(d.req&&!has(p,d.req))return BLDS[d.req].n;if(d.deep&&!deepYard(p))return'Dockyard beside deep water';return''}
const inMap=v=>typeof v==='number'&&v>-1&&v<WORLD+1,myB=(p,i)=>{const b=findId(i);return b&&b.isB&&b.p===p&&!b.d.civ?b:null};
const CMD={
  mv(p,us,x,z,a){if(!inMap(x)||!inMap(z))return;const L=us.filter(u=>u.d.mv===1&&u.d.lift&&u.cargo.length); // loaded landing craft told to go to dry land put everyone ashore there
    if(L.length&&G.T[cellOf(x,z)]!==1){orderLand(L,x,z);us=us.filter(u=>!L.includes(u))}if(us.length)orderMove(us,x,z,!!a)},
  atk(p,us,i){const e=findId(i);if(e&&!e.isN&&(e.p!==p||e.bridge))orderAttack(us,e)},
  task(p,us,k,x,z,i){if(!TASKS[k]||k==='covert')return;const e=findId(i);orderTask(us,k,inMap(x)?x:undefined,inMap(z)?z:undefined,e&&e.p===p&&!e.isN?e:null)},
  covert(p,us){return orderCovert(us)},
  para(p,us,x,z){if(inMap(x)&&inMap(z))return orderPara(us,x,z)},
  ext(p,us,i){const e=findId(i);return e&&!e.isB&&!e.isN&&e.p===p?orderExtract(us,e):0},
  board(p,us,i){const e=findId(i);if(!e||e.p!==p||!e.cargo)return;us=us.filter(u=>canBoard(e,u));if(e.isB)us=us.sort((a,b)=>(b.k==='snipe')-(a.k==='snipe')||a.id-b.id).slice(0,e.d.carry-e.cargo.length);orderBoard(us,e)},
  fix(p,us,i){const e=findId(i);if(e&&!e.isN&&(e.p===p||e.bridge))orderFix(us,e)},
  haul(p,us,i){const e=findId(i);if(e&&e.isN)orderHaul(us,e)},
  cover(p,us,i){const e=findId(i);if(e&&e.isB&&e.p===p)orderCover(us.filter(u=>u.arm==='inf'),e)},
  home(p,us){us.filter(u=>u.val).forEach(goHome)},
  stop(p,us){stop(us)},
  st(p,us,k){if(!STANCES[k])return;for(const u of us){u.st=k;if(quiet(u))u.tg=null}},
  pm(p,us,k){if(POSES[k])for(const u of us)if(u.arm==='inf')u.pm=k},
  fm(p,us,k){if(!k||SHAPES[k])setForm(us,k||'')},
  team(p,us,n,only){if(!(n>=0&&n<10))return;if(only)for(const u of G.units)if(u.p===p&&u.team===n)u.team=0;for(const u of us)u.team=n},
  drone(p,us){return launchDrone(us)},
  drop(p,us){us.filter(u=>u.cargo).forEach(dropOff)},
  // no units from here on
  out(p,i){const b=myB(p,i);if(b&&b.cargo)dropOff(b)},
  up(p,i){const b=myB(p,i);return b?upgrade(b):false},
  gate(p,i){const b=myB(p,i);return b&&gateFit(b)?toGate(b):null},
  tower(p,i){const b=myB(p,i);return b?toTower(b):null},
  mend(p,i){const b=myB(p,i);return b?repair(b):0},
  sell(p,i){const b=myB(p,i);if(b)sell(b)},
  rally(p,i,x,z){const b=myB(p,i);if(b&&inMap(x)&&inMap(z))b.rally={x,z}},
  enq(p,k,n){if(!UNITS[k]&&!BLDS[k]||defOf(k).tiny||needOf(p,k))return false;return enqueue(p,k,clamp(n|0,1,5))},
  can(p,k){if(UNITS[k]||BLDS[k])cancel(p,k)},
  res(p,c,i){return TECH[c]&&i>=0&&i<3?research(p,c,i|0):false},
  unres(p,c,i){if(TECH[c])unresearch(p,c,i|0)},
  place(p,k,x,y){return BLDS[k]?place(p,k,x|0,y|0):false},
  line(p,k,f){if(!BLDS[k]||!BLDS[k].wall||!Array.isArray(f)||f.length>80)return 0;const P=[];for(let i=0;i+1<f.length;i+=2)P.push([clamp(f[i]|0,1,N-2),clamp(f[i+1]|0,1,N-2)]);return buildLine(p,k,lineCells(P).slice(0,240))}};
const UNITCMD=new Set('mv atk task covert para ext board fix haul cover home stop st pm fm team drone drop'.split(' ')),FREECMD=new Set(['pm','team','drone','covert']);
// carry out one message for the player in this seat. Only their own units and buildings ever listen
function execCmd(c,seat){const p=G.players[seat];if(!p||p.dead||!Array.isArray(c)||!Object.prototype.hasOwnProperty.call(CMD,c[0]))return;
  if(UNITCMD.has(c[0])){if(typeof c[1]!=='string')return;const S=unpackIds(c[1]),us=G.units.filter(u=>u.p===p&&S.has(u.id)&&!u.dead&&!u.need);if(!us.length)return 0;if(!FREECMD.has(c[0]))leaveOps(us);return CMD[c[0]](p,us,...c.slice(2))}
  return CMD[c[0]](p,...c.slice(1))}
