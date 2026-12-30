// Online lobby: host a match, share its ID, take a seat.
const LB={tr:null,host:false,code:'',order:[],peers:[],go:null,want:0};
const CODE='ABCDEFGHJKMNPQRSTUVWXYZ23456789',newCode=()=>{const a=new Uint32Array(5);crypto.getRandomValues(a);return[...a].map(v=>CODE[v%CODE.length]).join('')},cleanCode=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
const inClaude=()=>!!(window.claude&&typeof window.claude.use==='function'),soon=(p,ms,m)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error(m)),ms))]);

/* ---------- two ways to reach each other, same shape: set(my data), peers(), on(fn), leave() ---------- */
// inside Claude: everyone who has this page open and is signed in and invited
async function roomLine(code){const room=await soon(window.claude.use('room'),15000,'off');if(!room)throw new Error('off');const r=await soon(room.join('ls-'+code.toLowerCase()),15000,'slow');let L=[],me=null,fn=null,up=true;
  const read=P=>{L=[];for(const p of P)if(p.sameTab)me=p.peer;else if(p.kind!=='agent')L.push({id:p.peer,data:p.presence||{}})};
  r.onPeers(c=>{read(c.peers);if(fn)fn()},()=>{up=false});r.onConnection(v=>{up=v},()=>{up=false});
  for(let i=0;i<50&&!me;i++){read(r.peers());if(!me)await new Promise(f=>setTimeout(f,100))}
  return{me:()=>me,set:d=>{r.presence(d).catch(()=>{})},peers:()=>L,on:f=>{fn=f},ok:()=>up,leave:()=>{fn=null;r.leave().catch(()=>{})}}}
// on the open web: every player dials out to public relay servers (MQTT 5 over secure WebSocket), so mobile networks that refuse
// direct links between phones still work. All relays are used side by side: a match needs only one that everybody can reach.
// What passes through is encrypted with a key made from the match ID.
const RELAYS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://mqtt.eclipseprojects.io:443/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const utf8=new TextEncoder(),mqStr=s=>{const b=utf8.encode(s);return[b.length>>8,b.length&255,...b]};
function mqPack(type,head,body){const n=head.length+(body?body.length:0),l=[];let v=n;do{let d=v%128;v=Math.floor(v/128);if(v)d|=128;l.push(d)}while(v);const o=new Uint8Array(1+l.length+n);o[0]=type;o.set(l,1);o.set(head,1+l.length);if(body)o.set(body,1+l.length+head.length);return o}
// a length of one to four bytes: [value, next position], null when more bytes must come first
function mqLen(b,i){let v=0,m=1;for(let k=0;k<4;k++){if(i>=b.length)return null;const d=b[i++];v+=(d&127)*m;if(!(d&128))return[v,i];m*=128}throw new Error('bad')}
// one relay, redialled for as long as the match lasts. hear(bytes) gets each message, state() is called when it comes or goes
function relay(url,topic,id,hear,state){const R={up:false,tried:false,send:null,end:null};let ws,tm,ping,wait=1000,buf=new Uint8Array(0),got=0,shut=false;
  const drop=()=>{clearTimeout(tm);clearInterval(ping);const w=ws;ws=null;R.up=false;R.tried=true;if(w){w.onopen=w.onmessage=w.onclose=w.onerror=null;try{w.close()}catch{}}if(!shut){tm=setTimeout(dial,wait);wait=Math.min(wait*2,10000);state()}};
  const packet=(t,b)=>{const k=t>>4;if(k===2){if(b[1]>=128)return drop();ws.send(mqPack(0x82,[0,1,0,...mqStr(topic+'/+'),4]))}
    else if(k===9){if(b[b.length-1]>=128)return drop();R.up=R.tried=true;wait=1000;clearTimeout(tm);state()}
    else if(k===3){let i=2+(b[0]<<8|b[1]);if(t&6)i+=2;const p=mqLen(b,i);if(p)hear(b.slice(p[1]+p[0]))}else if(k===14)drop()};
  function dial(){buf=new Uint8Array(0);got=performance.now();try{ws=new WebSocket(url,'mqtt')}catch{ws=null;return drop()}ws.binaryType='arraybuffer';tm=setTimeout(drop,10000);
    ws.onopen=()=>{ws.send(mqPack(0x10,[...mqStr('MQTT'),5,2,0,60,0,...mqStr('ls'+id)]));ping=setInterval(()=>{if(performance.now()-got>50000)return drop();if(ws&&ws.readyState===1)ws.send(new Uint8Array([0xc0,0]))},20000)};
    ws.onclose=ws.onerror=drop;
    ws.onmessage=e=>{if(!(e.data instanceof ArrayBuffer))return;got=performance.now();const m=new Uint8Array(e.data),j=new Uint8Array(buf.length+m.length);j.set(buf);j.set(m,buf.length);buf=j;
      try{while(ws&&buf.length>1){const l=mqLen(buf,1);if(!l||buf.length<l[1]+l[0])break;const t=buf[0],b=buf.slice(l[1],l[1]+l[0]);buf=buf.slice(l[1]+l[0]);packet(t,b)}}catch{drop()}}}
  R.send=bytes=>{if(R.up&&ws&&ws.readyState===1&&ws.bufferedAmount<200000)ws.send(mqPack(0x30,[...mqStr(topic+'/'+id),0],bytes))};
  R.end=()=>{shut=true;if(ws&&ws.readyState===1)try{ws.send(new Uint8Array([0xe0,0]))}catch{}drop()};dial();return R}
async function webLine(code){const C=window.crypto&&crypto.subtle;if(!C)throw new Error('sec');const hash=async s=>new Uint8Array(await C.digest('SHA-256',utf8.encode(s))),hex=b=>[...b].map(v=>v.toString(16).padStart(2,'0')).join('');
  const topic='lastsovereign/'+hex((await hash('ls-room-'+code)).slice(0,10)),key=await C.importKey('raw',await hash('ls-key-'+code),'AES-GCM',false,['encrypt','decrypt']),id=hex(crypto.getRandomValues(new Uint8Array(8)));
  const M=new Map(),left=new Set(),rs=[];let my={},fn=null,q=0,last=0,tm=null,wake=null,closed=false;const hit=()=>{if(fn)fn()};
  const seal=async o=>{const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await C.encrypt({name:'AES-GCM',iv},key,utf8.encode(JSON.stringify(o)))),r=new Uint8Array(12+c.length);r.set(iv);r.set(c,12);return r};
  const bye=await seal({id,x:1}); // ready beforehand: a closing page has no time to encrypt
  const hear=async(i,b)=>{let m;try{m=JSON.parse(new TextDecoder().decode(await C.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))))}catch{return}
    if(closed||!m||typeof m.id!=='string'||m.id===id||left.has(m.id))return;if(m.x){left.add(m.id);M.delete(m.id);return hit()}
    let p=M.get(m.id);const isNew=!p;if(isNew){if(M.size>=12)return;M.set(m.id,p={q:-1,data:{},via:[],seen:0})}p.via[i]=p.seen=performance.now();if(!(m.q>p.q))return;p.q=m.q;p.data=m.d&&typeof m.d==='object'?m.d:{};if(isNew)push(true);hit()};
  // one relay is enough while everybody is heard on it; otherwise, and every two seconds, use them all
  const out=async all=>{if(closed)return;last=performance.now();const m=await seal({id,q:++q,d:my}),P=[...M.values()],n=performance.now();if(closed)return;const one=!all&&P.length&&P.every(p=>n-p.seen<1500)?rs.find((r,i)=>r.up&&P.every(p=>n-(p.via[i]||-1e9)<6000)):null;for(const r of one?[one]:rs)r.send(m)};
  const push=all=>{if(all)return void out(true);if(tm)return;tm=setTimeout(()=>{tm=null;out(false)},Math.max(0,90-(performance.now()-last)))};
  const beat=setInterval(()=>{const n=performance.now();for(const[k,p]of M)if(n-p.seen>40000){M.delete(k);hit()}out(true)},2000);
  const gone=e=>{if(!e.persisted)for(const r of rs)r.send(bye)};addEventListener('pagehide',gone);
  const leave=()=>{if(closed)return;closed=true;fn=null;clearInterval(beat);clearTimeout(tm);removeEventListener('pagehide',gone);for(const r of rs){r.send(bye);r.end()}};
  RELAYS.forEach((u,i)=>rs.push(relay(u,topic,id,b=>hear(i,b),()=>{if(closed)return;if(rs.some(r=>r.up))push(true);if(wake)wake()})));
  try{await soon(new Promise((y,n)=>{wake=()=>{if(rs.some(r=>r.up))y();else if(rs.length===RELAYS.length&&rs.every(r=>r.tried))n(new Error(navigator.onLine===false?'net':'slow'))}}),12000,navigator.onLine===false?'net':'slow')}catch(e){leave();throw e}wake=null;
  return{me:()=>id,set:d=>{my={...my,...d};for(const k in my)if(my[k]===null)delete my[k];push()},peers:()=>[...M].map(([id,p])=>({id,data:p.data})),on:f=>{fn=f},ok:()=>rs.some(r=>r.up),leave}}

/* ---------- the lobby itself ---------- */
const myName=()=>String($('nick').value||'').trim().slice(0,16)||'Commander';
const say_=t=>{$('omsg').textContent=t||''};
const WHY={off:'Online play is not available here. Everyone must be signed in to Claude, and invited to this game by its owner.',slow:'None of the match servers answered. Your internet may be fine: a VPN, ad blocker, private DNS or the network itself can block them. Try again, or try another network.',net:'Your device says it is offline. Connect to the internet and try again.',sec:'Online play needs the secure address. Open this page with https:// and try again.',none:'No open match has that ID. Check it with the host.',full:'That match is already full.',old:'You and the host have different versions of the game. Both should reload the page.',closed:'The host closed the match.'};
function showLobby(on){$('setup').hidden=on;$('online').hidden=!on;document.querySelector('#menu p').hidden=on;if(on){$('nick').value=store.get('nick','');lobbyDraw()}}
async function openLine(host,code){LB.busy=true;lobbyDraw();say_(host?'Opening a match':'Looking for the match');try{store.set('nick',myName());const tr=LB.tr=inClaude()?await roomLine(code):/^http/.test(location.protocol)?await webLine(code):await Promise.reject(new Error('off'));
    Object.assign(LB,{host,code,order:[],go:null,busy:false,since:performance.now(),al:opt.al});tr.on(lobbyHear);if(host)hostSay();else tr.set({g:{name:myName(),al:LB.al,h:ruleHash()}});say_('');lobbyHear();clearInterval(LB.tm);LB.tm=setInterval(lobbyHear,500);return true}
  catch(e){LB.tr=null;LB.busy=false;say_(WHY[e.message]||WHY.slow);lobbyDraw();return false}}
function closeLine(why){clearInterval(LB.tm);const t=LB.tr;LB.tr=null;LB.busy=false;if(t)t.leave();say_(WHY[why]||'');lobbyDraw()}
// the host keeps the list of seats; everybody else only asks
function seatList(){const L=[{p:LB.tr.me(),name:myName(),al:LB.al}],used=new Set([LB.al]);LB.order=LB.order.filter(id=>LB.peers.some(p=>p.id===id&&p.data.g));for(const p of LB.peers)if(p.data.g&&!LB.order.includes(p.id))LB.order.push(p.id);
  for(const id of LB.order){if(L.length>opt.riv)break;const g=LB.peers.find(p=>p.id===id).data.g;if(g.h!==ruleHash()){L.old=1;continue}let al=ALLIANCES[g.al]?g.al|0:0;while(used.has(al))al=(al+1)%ALLIANCES.length;used.add(al);let nm=String(g.name||'Player').slice(0,16);if(L.some(q=>q.name===nm))nm=nm.slice(0,14)+' '+(L.length+1);L.push({p:id,name:nm,al})}return L}
function hostSay(){const S=seatList(),k=JSON.stringify([S,opt.riv,opt.dif,opt.map,LB.go]);LB.seats=S;if(k!==LB.said){LB.said=k;LB.tr.set({m:{h:ruleHash(),seats:S.map(s=>({...s})),riv:opt.riv,dif:opt.dif},go:LB.go})}}
const hostOf=()=>LB.peers.find(p=>p.data&&p.data.m);
function lobbyHear(){const tr=LB.tr;if(!tr)return;LB.peers=tr.peers();
  if(NET.on){for(const p of LB.peers)if(p.data.ls)netHear(p.id,p.data.ls);for(const s of NET.seats)if(s.i!==NET.seat&&!LB.peers.some(p=>p.id===s.peer))netGone(s.peer);if(LB.host&&LB.go&&NET.done>8&&!others().some(s=>s.n<4)){LB.go=null;tr.set({go:null,m:{busy:1}})}return}
  if(LB.host){hostSay();return lobbyDraw()}
  const h=hostOf();if(!h){if(LB.seats)return closeLine('closed');if(performance.now()-LB.since>12000)return closeLine('none');return}
  const m=h.data.m;if(m.busy)return closeLine('full');if(m.h!==ruleHash())return closeLine('old');LB.seats=Array.isArray(m.seats)?m.seats.slice(0,4):[];LB.riv=clamp(m.riv|0,1,3);if(h.data.go)return launch(h.data.go);
  if(!LB.seats.some(s=>s.p===tr.me()))tr.set({g:{name:myName(),al:LB.al,h:ruleHash()}}); // not on the list yet: ask again
  if(!LB.seats.some(s=>s.p===tr.me())&&LB.seats.length>LB.riv&&performance.now()-LB.since>2500)return closeLine('full');lobbyDraw()}
// the host fixes everything the battle depends on, then all build it at once
function hostStart(){const S=LB.seats;if(!LB.host||S.length<2)return;const used=new Set(S.map(s=>s.al)),rest=ALLIANCES.map((_,i)=>i).filter(i=>!used.has(i)).sort(()=>Math.random()-.5),pl=S.map(s=>({al:s.al,name:s.name,p:s.p}));while(pl.length<opt.riv+1)pl.push({al:rest.pop()});
  LB.go={pl,dif:opt.dif,map:{...opt.map}};LB.tr.set({go:LB.go});launch(LB.go)}
function launch(go){const tr=LB.tr,def=mapDef(),m={...def};if(NET.on||LB.starting)return;for(const k in def)if(typeof def[k]==='number'&&typeof go.map[k]==='number')m[k]=BIAS[k]?clamp(go.map[k],0,1):Math.abs(go.map[k]|0);if(MAPS[go.map.type])m.type=go.map.type;if(SIZES[go.map.size])m.size=go.map.size;
  const n=go.pl.length,Q=n===2?[0,2]:[0,1,2,3],pl=go.pl.slice(0,4).map((s,i)=>({al:ALLIANCES[s.al]?s.al|0:i,human:!!s.p,name:s.p?String(s.name).slice(0,16):'',q:Q[i],diff:s.p?1:[.45,1,1.4][clamp(go.dif|0,0,2)]})),seat=go.pl.findIndex(s=>s.p===tr.me());if(seat<0)return closeLine('full');
  LB.starting=true;say_('Shaping the land');S.start();setTimeout(()=>{try{enter(pl,m,seat);const c=ALLIANCES[pl[seat].al];document.documentElement.style.setProperty('--fac',c.col);NET.code=LB.code;NET.kicked=false;netAcc=0;clearInterval(LB.tm);LB.tm=setInterval(lobbyHear,120);
    netStart({set:d=>tr.set(d),ok:tr.ok,leave:()=>{clearInterval(LB.tm);LB.tr=null;LB.seats=null;tr.leave();showLobby(false);showOpt()}},seat,go.pl.map((s,i)=>({i,name:s.name,peer:s.p})).filter(s=>s.peer));tr.set({g:null});note('Match '+LB.code+'. Orders take about half a second to reach everyone.','ready')}finally{LB.starting=false;say_('')}},60)}
// one quiet line on screen when something holds the match up
function netMsg(){const b=$('netmsg');let t='';if(NET.on){if(NET.kicked)t='You were away too long. The computer has taken over your side.';else if(NET.bad)t='The two battles no longer match. Please start a new match.';else if(NET.tr&&!NET.tr.ok()&&NET.wait>1.5)t='Connection lost. Trying to get back';else if(NET.wait>1.2&&!G.over)t='Waiting for '+lateSeats(NET.done+1).map(s=>s.name||'a player').join(' and ')}
  if(t===NET.msg)return;NET.msg=t;b.hidden=!t;b.replaceChildren(t);const L=NET.on&&!NET.bad&&!NET.kicked?lateSeats(NET.done+1).filter(s=>s.x===null&&deciding(s)):[];if(t.startsWith('Waiting')&&L.length){const k=document.createElement('button');k.textContent='Let the computer play';k.onclick=()=>L.forEach(giveToComputer);b.append(k)}}

function lobbyDraw(){const on=!!LB.tr&&!LB.busy;$('ofind').hidden=on;$('oroom').hidden=!on;for(const b of $('ofind').querySelectorAll('button,input'))b.disabled=!!LB.busy;if(!on){LB.seats=null;LB.dk='';return}
  const riv=LB.host?opt.riv:LB.riv||1,S=LB.seats||[],k=JSON.stringify([S,riv,LB.host,LB.code]);if(LB.dk===k)return;LB.dk=k;$('ocode').textContent=LB.code;const ul=$('oseats');ul.replaceChildren();
  for(let i=0;i<=riv;i++){const s=S[i],li=document.createElement('li'),d=document.createElement('i'),n=document.createElement('b'),a=document.createElement('span'),me=s&&s.p===LB.tr.me();if(s){d.style.background=ALLIANCES[s.al]?ALLIANCES[s.al].col:'';n.textContent=s.name+(me?' (you)':'');a.textContent=ALLIANCES[s.al]?ALLIANCES[s.al].id:''}else{li.className='open';n.textContent='Open seat';a.textContent='Computer if nobody joins'}li.append(d,n,a);if(me){const c=document.createElement('button');c.textContent='Change alliance';c.onclick=()=>{const used=new Set(S.map(q=>q.al));let v=LB.al;do v=(v+1)%ALLIANCES.length;while(used.has(v)&&v!==LB.al);LB.al=opt.al=v;showOpt();if(LB.host)hostSay();else LB.tr.set({g:{name:myName(),al:v,h:ruleHash()}});LB.dk='';lobbyHear()};li.append(c)}ul.append(li)}
  $('ohost').hidden=!LB.host;$('oguest').hidden=LB.host;[...$('oriv').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===opt.riv-1));$('ogo').disabled=S.length<2;$('ogo').textContent=S.length<2?'Waiting for players':S.length>riv?'Start the match':'Start with '+S.length+' players';if(LB.host&&S.old)say_('A player with an older version is trying to join. They should reload the page.')}
$('oriv').innerHTML=[1,2,3].map(n=>`<button>${n}</button>`).join('');[...$('oriv').children].forEach((b,i)=>b.onclick=()=>{opt.riv=Math.max(i+1,1);showOpt();LB.dk='';lobbyHear()});
$('onl').onclick=()=>showLobby(true);$('oback').onclick=()=>{closeLine();showLobby(false)};$('omake').onclick=()=>openLine(true,newCode());$('ojoin').onclick=()=>{const c=cleanCode($('oid').value);if(c.length<4)return say_('Type the match ID your host shared.');openLine(false,c)};$('oid').onkeydown=e=>{if(e.key==='Enter')$('ojoin').click()};$('ogo').onclick=hostStart;$('oleave').onclick=()=>closeLine();
$('ocopy').onclick=async()=>{const web=!inClaude()&&/^http/.test(location.protocol),t=web?location.origin+location.pathname+'?join='+LB.code:LB.code;try{await navigator.clipboard.writeText(t);say_(web?'Link copied. Send it to your opponents.':'Match ID copied. Send it to your opponents.')}catch{say_(web?t:'Match ID: '+LB.code)}};
{const c=cleanCode(new URLSearchParams(location.search).get('join')||'');if(c){showLobby(true);$('oid').value=c}}
// a phone can hold on to an old copy of the page: ask the site which version is current, and move to it before a battle starts
const BUILD=(document.querySelector('meta[name=build]')||{}).content||'';
async function freshen(){if(!BUILD||inClaude()||!/^http/.test(location.protocol))return;$('ver').hidden=false;$('ver').textContent='Version '+BUILD;
  try{const t=await(await fetch(location.pathname+'?now='+Date.now(),{cache:'no-store'})).text(),m=/name="build" content="(\w+)"/.exec(t),u=new URL(location.href);if(!m||m[1]===BUILD||u.searchParams.get('u')===m[1]||$('menu').hidden||LB.tr||LB.busy)return;u.searchParams.set('u',m[1]);location.replace(u)}catch{}}
freshen();
