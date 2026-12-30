// Search and rescue. A free rescue craft takes a medic and up to two special operatives along, if they are near enough, and goes for
// airmen who bailed out and sailors in the water. On land it sets down, the operatives cover both sides and the medic brings the airman in.
// steps (u.o.st): muster, go, land, home
const SAR_R=150,lost=(p,e)=>e.p===p&&!e.dead&&!e.boarded&&!e.para&&(e.adrift||e.val);
const saving=(u,e)=>u&&!u.dead&&u.o.t==='sar'&&u.o.e===e;
const isBoat=u=>u.d.mv===1;
function sarFind(u,x,z){let b=null,bd=1e9;for(const e of G.units)if(lost(u.p,e)&&!(e.o.t==='home'&&e.pace)&&!(e.aid&&e.aid!==u&&saving(e.aid,e))&&!(e.sarT>G.t&&(isBoat(u)||!e.adrift))){
    const d=hyp(e.x-x,e.z-z);if(d>SAR_R)continue;if(isBoat(u)&&nearPass(1,cellOf(e.x,e.z),e.adrift?3:6)<0)continue;const v=hyp(e.x-u.x,e.z-u.z)-(e.adrift?40:0);if(v<bd){bd=v;b=e}}return b}
// a transport helicopter stands in when the player has no rescue craft free to go
const standIn=u=>u.k==='theli'&&!u.cargo.length&&u.o.t==='idle'&&!u.bt&&!G.units.some(q=>q.p===u.p&&q.d.sar&&q.st!=='hold'&&!q.dead);
function sarLook(u){if(u.st==='hold'||u.drop||u.landT>=G.t||loadOf(u)>=u.d.carry||!(u.d.sar||standIn(u)))return false;const e=sarFind(u,u.x,u.z);if(!e)return false;startSar(u,e);return true}
// who can come along: people standing free, not part of a numbered team, a covert team or an enemy battalion
const sarFree=(u,m)=>m.p===u.p&&(m.k==='medic'||m.k==='spec')&&!m.dead&&!m.para&&!m.perch&&!m.adrift&&!m.boarded&&!m.cop&&!m.team&&!m.bt&&!m.sarB&&!m.tg&&m.st!=='hold'&&(m.o.t==='idle'||m.o.t==='aid')&&G.t-m.hitT>6;
function startSar(u,e){e.aid=u;const o=u.o={t:'sar',st:'go',e,hx:u.x,hz:u.z,home:null,w:0,T:[],t0:G.t,off:0};u.los=undefined;u.back2=null;
  const room=u.d.carry-loadOf(u)-2,left=e.adrift?e.hp/e.max/.0055:999,L=G.units.filter(m=>sarFree(u,m)&&hyp(m.x-u.x,m.z-u.z)<70).sort((a,b)=>hyp(a.x-u.x,a.z-u.z)-hyp(b.x-u.x,b.z-u.z)||a.id-b.id);
  if(!L.length||room<1||left<hyp(e.x-u.x,e.z-u.z)/u.sp+35)return; // no time or nobody to take: go at once
  const a=L.find(m=>m.k==='medic')||L[0],near=L.filter(m=>m===a||hyp(m.x-a.x,m.z-a.z)<26),T=[...near.filter(m=>m.k==='medic').slice(0,1),...near.filter(m=>m.k==='spec').slice(0,2)].slice(0,room),c=nearPass(isBoat(u)?1:0,cellOf(a.x,a.z),isBoat(u)?9:5);if(c<0)return;
  o.st='muster';o.x=cx(c);o.z=cz(c);o.T=T;for(const m of T){m.sarB=u;m.sarX=m.x;m.sarZ=m.z;walkTo(m,u,o.x,o.z)}
  say(u.p,'Rescue team forming: '+T.map(m=>m.d.n.toLowerCase()).join(', '),a.x,a.z)}
// walk to the craft: beside it on land, or to the shore next to a boat
function walkTo(m,u,x,z){const c=nearPass(m.d.mv,cellOf(x,z),9);if(c>=0){orderMove([m],cx(c),cz(c));m.tg=null}}
const hopR=u=>u.d.r+(isBoat(u)?6.5:2.6);
function hop(u,m){if(m.boarded||m.dead||u.y>1.2||hyp(m.x-u.x,m.z-u.z)>hopR(u)||loadOf(u)>=u.d.carry)return false;aboard(u,m);return true}
function aboard(u,m){m.boarded=1;m.adrift=0;m.o={t:'idle'};m.tg=null;m.pose=0;u.cargo.push(m)}
function eject(u,m,x,z){const i=u.cargo.indexOf(m);if(i<0)return;u.cargo.splice(i,1);m.boarded=0;const c=nearPass(m.d.mv,cellOf(u.x,u.z),9);m.x=m.px=c<0?u.x:cx(c);m.z=m.pz=c<0?u.z:cz(c);m.y=m.py=0;m.o={t:'idle'};m.tg=null;G.units.push(m);unstick(m);walkTo(m,u,x,z)}
const here=m=>!m.dead&&G.units.includes(m);
// fly or sail to a spot; true when there
function reach(u,x,z,r,dt){if(hyp(x-u.x,z-u.z)<r)return true;go(u,isBoat(u)?{x,z,key:'c'+cellOf(x,z)}:{x,z,key:''},dt);return false}
const setDown=u=>{if(!isBoat(u))u.landT=G.t+.6};
// a clear spot a short walk from the survivor, on our side of him
function landing(u,e){const o=u.o;if(o.lz!==undefined&&o.lzE===e)return o.lz;const a=DM.atan2(u.z-e.z,u.x-e.x);let b=-1;for(const w of[0,.7,-.7,1.5,-1.5,2.4,-2.4,3.1]){const x=clamp(e.x+DM.cos(a+w)*7,6,WORLD-6),z=clamp(e.z+DM.sin(a+w)*7,6,WORLD-6),c=cellOf(x,z);if(G.gp[c]&&G.gp[c+1]&&G.gp[c-1]&&G.gp[c+N]&&G.gp[c-N]&&!G.bg[c]&&Math.abs(hAt(x,z)-hAt(e.x,e.z))<2){b=c;break}}o.lzE=e;return o.lz=b<0?nearPass(0,cellOf(e.x,e.z),4):b}
function giveUp(u,e){if(e)e.sarT=G.t+45;u.o.e=null;u.o.st='go'}
function sar(u,dt){const o=u.o;if(!u.d.sar&&u.d.mv===0)return sarGround(u,dt);if(!o.T){o.T=[];o.st=o.st||'go';o.t0=G.t;o.off=0}
  if(o.st==='muster'){const wait=o.T.filter(m=>!u.cargo.includes(m)&&here(m)&&m.sarB===u);if(!lost(u.p,o.e)||!wait.length||G.t-o.t0>26){for(const m of wait)freeSar(m);o.st='go';o.t0=G.t;u.landT=-9;return}
    if(reach(u,o.x,o.z,1.4,dt)){setDown(u);for(const m of wait)if(!hop(u,m)&&m.o.t==='idle'&&(G.tick+m.id)%15===0)walkTo(m,u,u.x,u.z)}return}
  if(o.home||o.st==='home')return sarHome(u,dt);
  if(o.st==='land')return sarLand(u,dt);
  if(o.e&&(!lost(u.p,o.e)||(G.tick+u.id)%10===0&&!here(o.e)))o.e=null;
  if(!o.e){o.w=0;const n=!o.solo&&loadOf(u)<u.d.carry?sarFind(u,o.hx,o.hz):null;if(n){o.e=n;n.aid=u;o.t0=G.t}else if(u.cargo.length){o.st='home';o.t0=G.t}else{u.back2=null;orderMove([u],o.hx,o.hz)}return}
  const e=o.e;if(G.t-o.t0>90||isBoat(u)&&u.noway&&G.t-o.t0>6){giveUp(u,e);return}
  if(!e.adrift&&(isBoat(u)||u.cargo.some(m=>m.sarB===u))&&!o.winch){const c=isBoat(u)?nearPass(1,cellOf(e.x,e.z),8):landing(u,e);if(c>=0){if(reach(u,cx(c),cz(c),1.4,dt)){o.st='land';o.t0=G.t;o.off=0}return}if(isBoat(u)){giveUp(u,e);return}}
  if(isBoat(u)){const c=nearPass(1,cellOf(e.x,e.z),4);if(c<0){giveUp(u,e);return}if(hyp(e.x-u.x,e.z-u.z)>u.d.r+3.4){reach(u,cx(c),cz(c),.5,dt);if(hyp(cx(c)-u.x,cz(c)-u.z)<1.2){o.w+=dt;if(o.w>12)giveUp(u,e)}return}}
  else if(!reach(u,e.x,e.z,.9,dt))return;else u.hov=G.t+.5;
  // a hand in the water makes it quicker
  o.w=(o.w||0)+dt;if(o.w>(u.cargo.some(m=>m.k==='spec')?1.3:2.2)){o.w=0;o.winch=0;aboard(u,e);e.hp=Math.max(e.hp,e.max*(u.cargo.some(m=>m.k==='medic')?.75:.5));emit('heal',{x:u.x,z:u.z,y:u.y+.6});o.e=null;o.t0=G.t}}
// on the ground: cover both sides, bring the airman in, get everyone back aboard
function sarLand(u,dt){const o=u.o,e=o.e,T=o.T.filter(m=>m.sarB===u&&!m.dead);setDown(u);if(!isBoat(u)&&u.y>.8)return;
  if(!o.off){o.off=1;o.by=o.pt=0;o.t1=G.t;let fx=0,fz=0,bd=30,k=0;around(e?e.x:u.x,e?e.z:u.z,30,q=>{if(q.p!==u.p&&q.d.dmg&&visOf(u.p)[cellOf(q.x,q.z)]===2){const d=hyp(q.x-u.x,q.z-u.z);if(d<bd){bd=d;fx=q.x;fz=q.z}}});
    const a=bd<30?DM.atan2(fz-u.z,fx-u.x):e?DM.atan2(e.z-u.z,e.x-u.x):u.a,w=bd<30?.6:1.5;for(const m of T)if(u.cargo.includes(m)){if(m.k==='medic')eject(u,m,e?e.x:u.x,e?e.z:u.z);else{const s=k++%2?-1:1;eject(u,m,u.x+DM.cos(a+w*s)*6.5,u.z+DM.sin(a+w*s)*6.5)}}return}
  const got=!e||u.cargo.includes(e)||!lost(u.p,e)||!here(e);
  if(!got){const md=T.find(m=>m.k==='medic'&&here(m));if(!o.by&&(!md||hyp(md.x-e.x,md.z-e.z)<2.6||G.t-o.t1>9))o.by=G.t;const by=o.by&&G.t-o.by>(md?1.2:0);if(md&&by&&!o.pt){o.pt=1;e.hp=Math.max(e.hp,e.max*.6);emit('heal',{x:e.x,z:e.z,y:1})}if(by&&hop(u,e))return;if(by&&(G.tick+u.id)%15===0){walkTo(e,u,u.x,u.z);if(md)walkTo(md,u,u.x,u.z)}if(G.t-o.t1<28)return;if(!isBoat(u))o.winch=1;else{e.sarT=G.t+45;o.e=null}} // cannot reach us: lift them out from above
  let out=0;for(const m of T)if(!u.cargo.includes(m)&&here(m)){if(hop(u,m))continue;out++;if((G.tick+m.id)%15===0)walkTo(m,u,u.x,u.z)}
  if(out&&G.t-o.t1<44)return;for(const m of T)if(!u.cargo.includes(m))freeSar(m);if(got)o.e=null;o.st='go';o.t0=G.t;u.landT=-9}
function sarHome(u,dt){const o=u.o,B=isBoat(u);if(!alive(o.home)||o.home.p!==u.p){let b=null,bd=1e9;for(const x of G.blds)if(x.p===u.p&&x.done>=1&&(B?x.k==='dockyard':x.k==='hospital'||x.k==='hq'||x.k==='hangar'||x.k==='aero')){const d=hyp(x.x-u.x,x.z-u.z)-(x.k==='hospital'?30:0);if(d<bd){bd=d;b=x}}if(!b){u.o={t:'idle'};return}o.home=b;u.los=undefined}
  const h=o.home;if(B){const c=nearPass(1,cellOf(h.x,h.z+h.h*CS/2+2),14);if(c<0){u.o={t:'idle'};return}if(edist(u,h)>3&&!reach(u,cx(c),cz(c),2,dt)&&G.t-o.t0<150)return}else if(!reach(u,h.x,h.z+h.h*CS/2+3,1.6,dt))return;
  const S=u.cargo.filter(c=>!c.sarB),air=S.some(c=>c.val);for(const c of S)c.val=0;if(S.length)say(u.p,S.length+(S.length>1?' survivors':' survivor')+' brought home'+(air?', ready to fly again':''),h.x,h.z,'ready');
  const hx=o.hx,hz=o.hz;if(!B){dropOff(u);u.back2=[hx,hz];return}
  for(const m of u.cargo){m.boarded=0;m.x=m.px=h.x+(G.R()-.5)*4;m.z=m.pz=h.z+h.h*CS/2+2;m.y=0;m.o={t:'idle'};m.tg=null;G.units.push(m);const c=nearPass(0,cellOf(m.x,m.z),14);if(c>=0){m.x=m.px=cx(c);m.z=m.pz=cz(c)}}u.cargo=[];orderMove([u],hx,hz)}
// back to where they were standing
function freeSar(m){m.sarB=null;if(m.dead||m.o.t!=='idle'&&m.o.t!=='move')return;if(hyp(m.sarX-m.x,m.sarZ-m.z)>3)orderMove([m],m.sarX,m.sarZ)}
// once a second: people whose craft is lost or busy with something else. With an airman beside them they walk him home
function sarTick(){if(G.tick%15)return;for(const m of G.units){const u=m.sarB;if(!u||m.dead||m.para)continue;if(!u.dead&&u.o.t==='sar'||u.drop)continue;
    if(u.dead){let e=null,bd=30;for(const q of G.units)if(lost(m.p,q)&&!q.adrift){const d=hyp(q.x-m.x,q.z-m.z);if(d<bd){bd=d;e=q}}m.sarB=null;if(e){orderExtract([m],e);continue}m.sarB=u}freeSar(m)}}
