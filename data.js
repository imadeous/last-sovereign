// Trigonometry worked out from plain arithmetic, so every phone and browser gets exactly the same digits.
// Online matches depend on this: each device runs the whole battle by itself.
const DM=(()=>{const red=x=>{const n=Math.round(x*.6366197723675814);return[n,(x-n*1.5707963267341256)-n*6.077100506506192e-11]};
  const ks=x=>{const z=x*x;return x+z*x*(-1.66666666666666324348e-1+z*(8.33333333332248946124e-3+z*(-1.98412698298579493134e-4+z*(2.75573137070700676789e-6+z*(-2.50507602534068634195e-8+z*1.58969099521155010221e-10)))))};
  const kc=x=>{const z=x*x;return 1-(z*.5-z*z*(4.16666666666666019037e-2+z*(-1.38888888888741095749e-3+z*(2.48015872894767294178e-5+z*(-2.75573143513906633035e-7+z*(2.08757232129817482790e-9-z*1.13596475577881948265e-11))))))};
  const sin=x=>{const[n,r]=red(x),q=n&3;return q===0?ks(r):q===1?kc(r):q===2?-ks(r):-kc(r)},cos=x=>{const[n,r]=red(x),q=n&3;return q===0?kc(r):q===1?-ks(r):q===2?-kc(r):ks(r)};
  const T=[3.33333333333329318027e-1,-1.99999999998764832476e-1,1.42857142725034663711e-1,-1.11111104054623557880e-1,9.09088713343650656196e-2,-7.69187620504482999495e-2,6.66107313738753120669e-2,-5.83357013379057348645e-2,4.97687799461593236017e-2,-3.65315727442169155270e-2,1.62858201153657823623e-2];
  const at=x=>{let b=0;if(x>2.4375){b=1.5707963267948966;x=-1/x}else if(x>1.1875){b=.982793723247329;x=(x-1.5)/(1+1.5*x)}else if(x>.6875){b=.7853981633974483;x=(x-1)/(x+1)}else if(x>.4375){b=.4636476090008061;x=(2*x-1)/(2+x)}const z=x*x;let s=0;for(let i=10;i>=0;i--)s=s*z+T[i];return b+(x-x*z*s)};
  const atan2=(y,x)=>{if(x===0&&y===0)return 0;const a=Math.abs(y),b=Math.abs(x);let r=b===0?1.5707963267948966:at(a/b);if(x<0)r=3.141592653589793-r;return y<0?-r:r};
  const log=x=>{let k=0;while(x>1.4142135623730951){x/=2;k++}while(x<.7071067811865476){x*=2;k--}const s=(x-1)/(x+1),z=s*s;let r=0;for(let i=21;i>0;i-=2)r=r*z+1/i;return 2*s*r+k*.6931471805599453};
  const exp=x=>{const k=Math.round(x/.6931471805599453),r=x-k*.6931471805599453;let s=1;for(let i=16;i>0;i--)s=1+s*r/i;let p=1;for(let i=Math.abs(k);i>0;i--)p*=2;return k<0?s/p:s*p};
  const pow=(x,y)=>x<=0?(y===0?1:0):exp(y*log(x));
  return{sin,cos,atan2,pow}})();
// LAST SOVEREIGN - all tunable game data lives here.
const RES = {
  oil: {n:'Oil',     pool:'E', val:1, col:'#2b2b30'},
  ura: {n:'Uranium', pool:'E', val:4, col:'#b7d334'},
  met: {n:'Metal',   pool:'M', val:1, col:'#b5653a'},
  rem: {n:'REM',     pool:'M', val:4, col:'#d78bd0'},
};
const MAX_POP = 1000;

// camo: base, second, third colour. trait: {cat, stat, m} multiplies one stat for one unit category.
const ALLIANCES = [
  {id:'NACF', n:'North American Continental Force', col:'#2f66d8', camo:['#bda67a','#8a7d52','#7c6547'], biome:'temperate', trait:{cat:'veh',stat:'hp',m:1.12}, tn:'Vehicles have 12% more armor'},
  {id:'AASL', n:'Andean-Amazonian League',          col:'#1fa84f', camo:['#6b7a3c','#2f4527','#8a6a3a'], biome:'jungle',    trait:{cat:'inf',stat:'sp',m:1.2},  tn:'Infantry move 20% faster'},
  {id:'EDC',  n:'European Defense Coalition',       col:'#f2c81e', camo:['#7f8662','#3c4636','#5b4a38'], biome:'alpine',    trait:{cat:'veh',stat:'dmg',m:1.1}, tn:'Vehicles hit 10% harder'},
  {id:'LGA',  n:'Levantine-Gulf Alliance',          col:'#f0741d', camo:['#d8bd86','#a98754','#8a6a45'], biome:'desert',    trait:{cat:'veh',stat:'sp',m:1.15}, tn:'Vehicles move 15% faster'},
  {id:'SCDU', n:'Sahel-Coastal Defense Union',      col:'#8d49cf', camo:['#b98d50','#6b6a35','#74452a'], biome:'savanna',   trait:{cat:'inf',stat:'hp',m:1.2},  tn:'Infantry have 20% more health'},
  {id:'IHC',  n:'Indo-Himalayan Coalition',         col:'#25b7d9', camo:['#d5dbdd','#8b98a0','#565e62'], biome:'snow',      trait:{cat:'inf',stat:'rng',m:1.12},tn:'Infantry shoot 12% farther'},
  {id:'NMA',  n:'Nusantara Maritime Alliance',      col:'#a6d92b', camo:['#5f8468','#2f5a55','#7e8f5a'], biome:'tropic',    trait:{cat:'nav',stat:'hp',m:1.25}, tn:'Ships have 25% more armor'},
  {id:'EPRU', n:'Pacific Rim Union',                col:'#d92a2a', camo:['#666f75','#363d42','#8f8a7a'], biome:'urban',     trait:{cat:'air',stat:'dmg',m:1.15},tn:'Aircraft hit 15% harder'},
  {id:'AJMC', n:'ASEAN Joint Maritime Command',     col:'#ee5fa7', camo:['#7d8c4a','#44603a','#a28a55'], biome:'tropic',    trait:{cat:'air',stat:'hp',m:1.2},  tn:'Aircraft have 20% more armor'},
];
const BIOMES = { // ground a, ground b, tree model
  temperate:['#8c8b52','#7a7f49','oak'], jungle:['#5f7a3a','#4f6b34','palm'], alpine:['#7f8f63','#6d8058','pine'],
  desert:['#d2b27a','#c49f66','cactus'], savanna:['#b99a55','#a88a48','acacia'], snow:['#c4ccd1','#a7b3ba','snowpine'],
  tropic:['#7d9a4c','#6c8a45','palm'], urban:['#8d8c80','#7d7c71','oak'],
};

// Warhead (row) against armor class (column).
const DMG = {
  mg:    {inf:1,   light:.5,  heavy:.12, air:.55, ship:.25, bld:.2},
  cannon:{inf:.4,  light:1,   heavy:.9,  air:0,   ship:.9,  bld:.7},
  rocket:{inf:.25, light:1.1, heavy:1.2, air:1,   ship:1,   bld:.8},
  he:    {inf:1.2, light:.75, heavy:.45, air:0,   ship:.7,  bld:1.3},
  snipe: {inf:4,   light:.12, heavy:.03, air:0,   ship:.03, bld:.03},
  flak:  {inf:.6,  light:.4,  heavy:.1,  air:1.3, ship:.2,  bld:.15},
  charge:{inf:.3,  light:1,   heavy:1.2, air:0,   ship:3,   bld:3},
};

// m = metal-equivalent, e = energy, t = seconds, sp = speed, rng = range, cd = seconds between shots,
// hit = what it can shoot (g ground, a air), mv: 0 land, 1 water, 2 both, 3 air.
const UNITS = {
  rifle: {n:'Rifleman',         cat:'inf',m:12, e:2, t:3,  hp:60, sp:4.6,r:.42,rng:11,dmg:7,  cd:.55,w:'mg',    hit:'ga',vis:8, d:'Cheap line infantry. Best in numbers.'},
  mgun:  {n:'Machine gunner',   cat:'inf',m:22, e:3, t:5,  hp:85, sp:4,  r:.45,rng:12,dmg:7,  cd:.22,w:'mg',    hit:'ga',vis:8, d:'Tears through infantry.'},
  gren:  {n:'Grenadier',        cat:'inf',m:24, e:4, t:5,  hp:70, sp:4.4,r:.42,rng:12,dmg:26, cd:1.8,w:'he',    hit:'g', vis:8, spl:2.4,d:'Splash damage against crowds and buildings.'},
  mortar:{n:'Mortar gunner',    cat:'inf',m:50, e:8, t:9,  hp:60, sp:3.7,r:.42,rng:17,min:7,dmg:28,cd:3.6,w:'he', hit:'g', vis:8, spl:2.8,arc:1,req:'factory',d:'Lobs bombs over walls and out of reach of sentry guns. Has to stop and set up. Helpless up close.'},
  rock:  {n:'Rocketeer',        cat:'inf',m:30, e:6, t:6,  hp:65, sp:4,  r:.44,rng:15,dmg:42, cd:2.4,w:'rocket',hit:'ga',vis:9, d:'Kills tanks and aircraft. Weak to infantry.'},
  snipe: {n:'Sniper',           cat:'inf',m:45, e:6, t:9,  hp:50, sp:4,  r:.42,rng:23,dmg:32, cd:2.6,w:'snipe', hit:'g', vis:13,req:'data',d:'One shot, one soldier, from far away.'},
  medic: {n:'Combat medic',     cat:'inf',m:28, e:5, t:7,  hp:70, sp:4.8,r:.42,vis:8, heal:'inf',d:'Goes to injured infantry nearby by itself and heals them, then returns to its post.'},
  eng:   {n:'Combat engineer',  cat:'inf',m:35, e:8, t:8,  hp:60, sp:4.4,r:.42,vis:7, heal:'veh',d:'Repairs damaged buildings and vehicles nearby by itself. Mends bridges and captures enemy buildings.'},
  spy:   {n:'Spy',              cat:'inf',m:60, e:10,t:12, hp:45, sp:5,  r:.4, vis:9, req:'data',stealth:1,d:'Unseen until close. Steals from refineries, sabotages the rest.'},
  spec:  {n:'Special operative',cat:'inf',m:80, e:14,t:14, hp:150,sp:5.6,r:.44,rng:14,dmg:15, cd:.3, w:'mg',    hit:'ga',vis:12,req:'data',c4:1,d:'Elite. Plants charges on buildings.'},
  frog:  {n:'Frogman',          cat:'inf',m:45, e:8, t:9,  hp:90, sp:4.4,r:.42,rng:9, dmg:9,  cd:.4, w:'mg',    hit:'ga',vis:8, mv:2,c4:1,stealth:1,req:'dockyard',d:'Swims. Plants charges on ships and buildings.'},

  pilot: {n:'Pilot',            cat:'inf',m:40, e:8, t:9,  hp:60, sp:5,  r:.4, vis:8, req:'hangar',d:'Flies your manned aircraft. Can also slip into an enemy hangar or aerodrome and steal one.'},
  sailor:{n:'Sailor',           cat:'inf',m:28, e:4, t:6,  hp:75, sp:4.6,r:.42,rng:10,dmg:7,cd:.5,w:'mg',hit:'ga',vis:9,mv:2,heal:'ship',req:'dockyard',d:'Crews your ships. Swims, repairs nearby ships and can hold offshore farms.'},
  crew:  {n:'Boat crew',        cat:'inf',m:26, e:4, t:6,  hp:80, sp:5.6,r:.42,vis:9,mv:2,heal:'inf',req:'dockyard',d:'Crews patrol and rescue boats. Fast swimmer who heals infantry on land and water.'},

  ltruck:{n:'Light truck',      cat:'veh',m:45, e:8, t:7,  hp:170,sp:9,  r:.95,vis:6, arm:'light',haul:60,ac:10,tr:4,d:'Fast hauler. Carries 60.'},
  htruck:{n:'Heavy truck',      cat:'veh',m:110,e:18,t:13, hp:380,sp:6.8,r:1.25,vis:6,arm:'light',haul:180,ac:6,tr:2.8,d:'Slow hauler. Carries 180.'},
  humvee:{n:'Humvee',           cat:'veh',m:50, e:10,t:7,  hp:190,sp:11, r:.95,rng:12,dmg:8,  cd:.2, w:'mg',    hit:'ga',vis:12,arm:'light',tur:1,ac:14,tr:4.5,d:'Fast scout with a machine gun.'},
  apc:   {n:'APC',              cat:'veh',m:80, e:16,t:10, hp:360,sp:8.6,r:1.15,rng:12,dmg:12,cd:.3, w:'mg',    hit:'ga',vis:9, arm:'light',tur:1,carry:8,ac:9,tr:3.4,d:'Carries 8 infantry under armor.'},
  mgtank:{n:'Machine gun tank', cat:'veh',m:85, e:18,t:10, hp:340,sp:7.4,r:1.05,rng:13,dmg:10,cd:.12,w:'mg',    hit:'ga',vis:9, arm:'light',tur:1,ac:10,tr:3.4,d:'Twin heavy machine guns. Shreds infantry.'},
  light: {n:'Light tank',       cat:'veh',m:90, e:20,t:10, hp:380,sp:8.6,r:1.1,rng:14,dmg:32, cd:1.5,w:'cannon',hit:'g', vis:9, arm:'light',tur:1,ac:12,tr:3.8,tt:3.2,d:'Quick raider. Hits from behind hurt heavier tanks 25% more, so drive round them.'},
  medium:{n:'Medium tank',      cat:'veh',m:150,e:32,t:15, hp:640,sp:6.6,r:1.25,rng:15,dmg:52,cd:1.8,w:'cannon',hit:'g', vis:9, arm:'heavy',tur:1,ac:7,tr:2.8,tt:2.6,d:'The backbone of any army.'},
  heavy: {n:'Heavy tank',       cat:'veh',m:290,e:65,t:26, hp:1300,sp:4.6,r:1.6,rng:16,dmg:64,cd:1.9,w:'cannon',hit:'g', vis:9, arm:'heavy',tur:1,twin:1,req:'data',ac:4.5,tr:2,tt:1.9,d:'Two cannons fire together. Slow and very tough, but weaker from behind.'},
  arty:  {n:'Mobile artillery', cat:'veh',m:180,e:40,t:18, hp:260,sp:5,  r:1.3,rng:34,min:9,dmg:85,cd:4.7,w:'he', hit:'g', vis:8, arm:'light',spl:4.2,arc:1,req:'data',ac:5,tr:2,su:1.8,d:'Outranges every defense. Needs two seconds to set up after moving, and is helpless up close.'},
  laa:   {n:'Light AA gun',     cat:'veh',m:80, e:16,t:9,  hp:230,sp:9,  r:1,  rng:18,dmg:11, cd:.2, w:'flak',  hit:'ga',vis:11,arm:'light',tur:1,ac:11,tr:4.2,d:'Fast air cover.'},
  haa:   {n:'Heavy AA gun',     cat:'veh',m:150,e:30,t:14, hp:520,sp:6,  r:1.3,rng:21,dmg:20, cd:.16,w:'flak',  hit:'ga',vis:11,arm:'heavy',tur:1,ac:7,tr:2.8,d:'Four autocannons on tracks.'},
  sam:   {n:'AA missile',       cat:'veh',m:170,e:36,t:16, hp:240,sp:6.4,r:1.25,rng:32,dmg:130,cd:3.2,w:'rocket',hit:'a',vis:14,arm:'light',tur:1,req:'data',ac:7,tr:3,d:'Long-range missiles that flares do not fool. Air targets only.'},

  qdrone:{n:'Team drone', cat:'air',bld:'team',m:12,e:4,t:1,hp:22,sp:9,r:.4,vis:15,arm:'air',mv:3,alt:5,orbit:5,tiny:1,d:'Launched by an infantry team. Flies for 75 seconds and sees far.'},
  uav:   {n:'Surveillance UAV', cat:'air',bld:'hangar',m:45,e:14,t:8,hp:80,sp:13,r:1.1,vis:22,arm:'air',mv:3,alt:11,orbit:9,d:'Circles over a spot and sees very far. Unarmed.'},
  auav:  {n:'Attack UAV',       cat:'air',bld:'hangar',m:110,e:34,t:13,hp:120,sp:13,r:1.2,rng:18,dmg:42,cd:2.4,w:'rocket',hit:'g',vis:16,arm:'air',mv:3,alt:10,orbit:9,tur:1,req:'data',d:'Circles its target and drops guided missiles.'},
  lheli: {n:'Light MG helicopter',cat:'air',bld:'hangar',m:95,e:30,t:11,hp:200,sp:14,r:1.2,rng:13,dmg:8,cd:.12,w:'mg',hit:'ga',vis:12,arm:'air',mv:3,flr:1,alt:6.5,d:'Fast and cheap. Hunts infantry and other helicopters.'},
  heli:  {n:'Attack helicopter',cat:'air',bld:'hangar',m:190,e:70,t:18,hp:330,sp:12,r:1.4,rng:16,dmg:38,cd:1,w:'rocket',hit:'ga',vis:12,arm:'air',mv:3,flr:2,alt:7.5,d:'Hovers and hunts armor. Its missiles rarely catch a jet.'},
  hheli: {n:'Heavy attack helicopter',cat:'air',bld:'hangar',m:310,e:110,t:26,hp:620,sp:10,r:1.6,rng:18,dmg:46,cd:.75,w:'rocket',hit:'ga',vis:12,arm:'air',mv:3,flr:3,alt:7.5,req:'data',d:'Armored, with twice the missiles.'},
  rescue:{n:'Rescue helicopter',cat:'air',bld:'hangar',m:90,e:30,t:11,hp:300,sp:13,r:1.4,vis:12,arm:'air',mv:3,flr:3,alt:6.5,heal:'inf',carry:8,sar:1,d:'Goes for shipwrecked sailors and downed airmen by itself. Takes a free medic and two special operatives along if they are near. Carries 8.'},
  theli: {n:'Transport helicopter',cat:'air',bld:'hangar',m:110,e:36,t:12,hp:380,sp:13,r:1.4,vis:10,arm:'air',mv:3,flr:2,alt:6.5,carry:12,d:'Lands 12 infantry anywhere, or drops them by parachute.'},
  cheli: {n:'Heavy transport helicopter',cat:'air',bld:'hangar',m:200,e:70,t:18,hp:650,sp:10,r:1.9,vis:10,arm:'air',mv:3,flr:3,alt:7.5,carry:24,lift:1,req:'data',d:'Lifts vehicles: up to 4, or 24 infantry.'},
  tplane:{n:'Transport plane',cat:'air',bld:'aero',m:240,e:90,t:20,hp:620,sp:15,r:2.6,vis:11,arm:'air',mv:3,flr:3,alt:13,orbit:17,carry:20,d:'Drops 20 infantry by parachute anywhere. Troops board at an aerodrome.'},
  inter: {n:'Interceptor',      cat:'air',bld:'aero',m:170,e:75,t:16,hp:210,sp:32,r:1.5,rng:24,dmg:95,cd:.6,w:'rocket',hit:'a',vis:14,arm:'air',mv:3,alt:13,plane:1,ammo:6,scr:1,d:'Fastest jet. Scrambles by itself against enemy aircraft. Send it somewhere and it guards that sky for a while. Flares do not fool its missiles.'},
  fight: {n:'Fighter jet',      cat:'air',bld:'aero',m:220,e:90,t:20,hp:290,sp:27,r:1.5,rng:19,dmg:86,cd:.7,w:'rocket',hit:'ga',vis:13,arm:'air',mv:3,alt:12,plane:1,ammo:4,scr:1,d:'Good against air and ground. Guards the place you send it to.'},
  hfight:{n:'Heavy fighter jet',cat:'air',bld:'aero',m:310,e:125,t:26,hp:420,sp:25,r:1.7,rng:20,dmg:92,cd:.55,w:'rocket',hit:'ga',vis:13,arm:'air',mv:3,alt:12,plane:1,ammo:8,req:'data',d:'Carries eight missiles into the fight.'},
  gunship:{n:'Gunship',         cat:'air',bld:'aero',m:420,e:160,t:34,hp:900,sp:12,r:2.6,rng:22,dmg:58,cd:.62,w:'he',hit:'g',vis:15,arm:'air',mv:3,flr:3,alt:13,orbit:15,tur:1,spl:3,req:'data',d:'Circles a target and pounds it from the side. Needs escort.'},
  bomber:{n:'Bomber',           cat:'air',bld:'aero',m:320,e:130,t:28,hp:420,sp:19,r:2,rng:14,dmg:190,cd:.12,w:'he',hit:'g',vis:11,arm:'air',mv:3,alt:13,plane:1,ammo:5,spl:4.5,d:'Drops a line of bombs in one pass. Levels buildings, towns and bridges.'},
  sbomb: {n:'Stealth bomber',   cat:'air',bld:'aero',m:520,e:210,t:42,hp:420,sp:19,r:2.6,rng:14,dmg:245,cd:.06,w:'he',hit:'g',vis:12,arm:'air',mv:3,alt:15,plane:1,ammo:8,spl:5,stealth:1,req:'data',d:'Almost invisible until its bombs fall.'},

  patrol:{n:'Patrol boat',      cat:'nav',m:70, e:18,t:9,  hp:260, sp:10,r:1.2,rng:14,dmg:11,cd:.2,w:'mg',   hit:'ga',vis:12,arm:'ship',mv:1,tur:1,gx:[.62,.9],d:'Fast open boat for raids and scouting.'},
  rboat: {n:'Rescue boat',      cat:'nav',m:60, e:14,t:8,  hp:300, sp:11,r:1.3,vis:13,arm:'ship',mv:1,heal:'inf',carry:10,sar:1,d:'Unarmed. Pulls people out of the water by itself and fetches airmen near the shore, with a medic and special operatives if they are near.'},
  lcraft:{n:'Landing craft',    cat:'nav',m:110,e:24,t:12, hp:700, sp:7.4,r:2,vis:9,arm:'ship',mv:1,carry:18,lift:1,d:'Carries 3 vehicles or 18 infantry across the sea. Select troops and tap it to load, then tap any shore to land them. Unarmed, so send an escort.'},
  cutter:{n:'Cutter',           cat:'nav',deep:1,m:180,e:40,t:17, hp:750, sp:7.4,r:2.2,rng:18,dmg:24,cd:.3,w:'flak',  hit:'ga',vis:14,arm:'ship',mv:1,tur:1,gx:[1.95,1.4],d:'Escort ship. Strong against aircraft. Keeps to deep water, away from shores and rivers.'},
  destro:{n:'Stealth destroyer',cat:'nav',deep:1,m:380,e:95,t:32, hp:1500,sp:5.4,r:3,rng:38,dmg:115,cd:3.4,w:'he',hit:'g',vis:15,arm:'ship',mv:1,tur:1,gx:[3.55,2.4],spl:3.5,arc:1,req:'data',d:'Shells targets far inland. Cannot shoot at aircraft, so keep a cutter beside it. Keeps to deep water, away from shores and rivers.'},
};
// who has to be aboard before it can leave: boats a boat crew, ships sailors, manned aircraft pilots. Drones fly themselves
const CREW={patrol:['crew',1],rboat:['crew',1],lcraft:['sailor',1],cutter:['sailor',2],destro:['sailor',4],lheli:['pilot',1],heli:['pilot',1],hheli:['pilot',2],rescue:['pilot',1],theli:['pilot',1],cheli:['pilot',2],tplane:['pilot',2],inter:['pilot',1],fight:['pilot',1],hfight:['pilot',1],gunship:['pilot',2],bomber:['pilot',2],sbomb:['pilot',2]};
for(const k in UNITS)if(UNITS[k].flr)UNITS[k].d+=` Flares fool ${UNITS[k].flr===1?'one missile':UNITS[k].flr+' missiles'}, then reload.`;
const crewWord=(k,n)=>k==='crew'?(n>1?n+' boat crews':'a boat crew'):(n>1?n:'a')+' '+k+(n>1?'s':'');
for (const k in CREW) { UNITS[k].crew=CREW[k]; UNITS[k].d+=' Needs '+crewWord(...CREW[k])+'.'; }
for (const k in UNITS) { const u=UNITS[k]; u.k=k; u.e=Math.round(u.e*1.7); u.sp=+(u.sp*(u.mv===3?1.25:1.2)).toFixed(2); u.arm=u.arm||'inf'; u.mv=u.mv||0; u.nv=u.deep?4:u.mv; u.bld=u.bld||{inf:'barracks',veh:'factory',nav:'dockyard'}[u.cat]; }

// w,h in map cells. use = energy burned per second.
const BLDS = {
  hq:      {n:'Headquarters',    w:4,h:4,hp:3200,vis:15,use:0,cap:20, d:'The seat of your people. You cannot build without it.'},
  refMet:  {n:'Metal/REM refinery',  tab:'bld',w:3,h:3,m:140,e:20,t:12,hp:1100,vis:8,use:0.37,takes:['met','rem'],d:'Refines both metal and rare earths (REM). Comes with a truck.'},
  refOil:  {n:'Oil refinery',    tab:'bld',w:3,h:3,m:130,e:10,t:12,hp:1000,vis:8,use:0.15, takes:['oil'],d:'Turns oil into energy. Comes with a truck.'},
  refUra:  {n:'Uranium refinery',tab:'bld',w:3,h:3,m:260,e:60,t:20,hp:1200,vis:8,use:0.45, takes:['ura'],req:'factory',d:'A little goes a long way: uranium gives six times the energy of oil.'},
  power:   {n:'Power plant',     tab:'bld',w:4,h:3,m:170,e:15,t:14,hp:1200,vis:8,use:0, req:'refOil',d:'Cuts the fuel your base burns by 65%, up to its capacity. Spare power speeds up all production.'},
  ware:    {n:'Warehouse',       tab:'bld',w:4,h:3,m:180,e:25,t:14,hp:1300,vis:9,use:0.2,req:'refMet',store:1,d:'Trucks can unload any resource here, so place it near far deposits. Uranium and REM in good storage last 25% longer.'},
  depot:   {n:'Fuel shed',       tab:'bld',w:3,h:2,m:110,e:20,t:10,hp:650,vis:8,use:0,req:'refOil',d:'Pipes fuel from your refinery to liberated settlements nearby. Fuel lifts trust and speeds up their economy, and uses a little of your oil.'},
  grid:    {n:'Distribution station',tab:'bld',w:2,h:2,m:90,e:20,t:9,hp:600,vis:8,use:0,req:'power',d:'Sends power to liberated settlements nearby. Connects by itself to the nearest power source: a power plant, a wind farm or another station. Each jump from station to station loses a quarter of the output. Power wins trust and restarts their economy.'},
  barracks:{n:'Barracks',        tab:'bld',w:3,h:2,m:110,e:20,t:10,hp:900, vis:8,use:0.22,req:'refMet',makes:1,d:'Trains infantry.'},
  factory: {n:'Factory',         tab:'bld',w:4,h:3,m:220,e:50,t:17,hp:1500,vis:8,use:0.6, req:'refOil',makes:1,d:'Builds vehicles.'},
  data:    {n:'Data center',     tab:'bld',w:3,h:3,m:240,e:90,t:20,hp:900, vis:20,use:1.2,req:'factory',d:'Radar with a long view around it. Unlocks advanced units.'},
  cpost:   {n:'Command post',    tab:'bld',w:2,h:2,m:130,e:30,t:14,hp:1100,vis:13,use:0.2,req:'barracks',d:'Extends the area you can build in. Place it at the edge of your range or in any liberated settlement, then build around it. A settlement with a post trusts you more and minds industry less.'},
  hospital:{n:'Hospital',        tab:'bld',w:3,h:3,m:150,e:40,t:14,hp:900, vis:8,use:0.45, req:'barracks',d:'Heals infantry nearby.'},
  hangar:  {n:'Hangar',          tab:'bld',w:3,h:3,m:230,e:70,t:18,hp:1000,vis:9,use:0.6, req:'factory',makes:1,d:'Builds helicopters and drones. Room for 6, 8 at level 2, 10 at level 3.'},
  aero:    {n:'Aerodrome',       tab:'bld',w:6,h:4,m:340,e:120,t:24,hp:1300,vis:12,use:0.9,req:'data',makes:1,pads:6,d:'Builds and rearms jets and transport planes. Parking for 6, 8 at level 2, 10 at level 3. No free place, no new plane.'},
  dockyard:{n:'Dockyard',        tab:'bld',w:4,h:4,m:240,e:50,t:18,hp:1400,vis:10,use:0.6,req:'factory',makes:1,sea:1,d:'Builds ships and repairs those lying beside it. Place it on the shoreline.'},
// barriers: drawn as lines, paid by the tile. soft = can be crossed
  trench:  {n:'Trench',          tab:'def',w:1,h:1,m:4, e:0,t:1,hp:500, vis:1,use:0,wall:1,bar:1,soft:1,d:'Infantry inside take half damage. Slows vehicles to a crawl.'},
  sandbag: {n:'Sandbags',        tab:'def',w:1,h:1,m:5, e:0,t:1,hp:380, vis:1,use:0,wall:1,bar:1,cov:.5,d:'Chest-high cover. Infantry behind it take half damage.'},
  barbed:  {n:'Barbed wire',     tab:'def',w:1,h:1,m:3, e:0,t:1,hp:120, vis:1,use:0,wall:1,bar:1,soft:1,req:'barracks',d:'Snags and cuts enemy infantry. Vehicles crush it.'},
  wfence:  {n:'Wire fence',      tab:'def',w:1,h:1,m:4, e:0,t:1,hp:170, vis:1,use:0,wall:1,bar:1,req:'barracks',d:'Cheap and quick. Stops people for a moment.'},
  mfence:  {n:'Metal fence',     tab:'def',w:1,h:1,m:8, e:0,t:1,hp:420, vis:1,use:0,wall:1,bar:1,cov:.8,req:'refMet',d:'Steel panels. Holds off infantry and light vehicles.'},
  wall:    {n:'Concrete wall',   tab:'def',w:1,h:1,m:14,e:0,t:1,hp:1000,vis:1,use:0,wall:1,bar:1,cov:.65,req:'factory',d:'Infantry behind it take a third less damage.'},
  fwall:   {n:'Fortified wall',  tab:'def',w:1,h:1,m:30,e:0,t:1,hp:2400,vis:1,use:0,wall:1,bar:1,cov:.5,req:'data',d:'Reinforced and backed with earth. Only heavy guns break it.'},
  gate:    {n:'Gate',            w:3,h:1,m:45,e:5,t:1,hp:1400,vis:3,use:0,wall:1,bar:1,gate:1,d:'Opens for your own side only.'},
  gatez:   {n:'Gate',            w:1,h:3,m:45,e:5,t:1,hp:1400,vis:3,use:0,wall:1,bar:1,gate:1,d:'Opens for your own side only.'},
  wtower:  {n:'Watchtower',      w:1,h:1,m:55,e:5,t:1,hp:1500,vis:7,use:0,bar:1,carry:2,d:'Two infantry can man it and shoot farther. Best with snipers.'},
  sentry:  {n:'Sentry gun',      tab:'def',w:1,h:1,m:80,e:15,t:7, hp:600, vis:10,use:0.18,req:'barracks',gun:1,rng:15,dmg:11,cd:.16,wh:'mg',hit:'ga',d:'Holds the line against infantry.'},
  cannon:  {n:'Gun turret',      tab:'def',w:2,h:2,m:170,e:40,t:13,hp:1300,vis:11,use:0.37,req:'factory',gun:1,rng:19,dmg:85,cd:2,wh:'cannon',hit:'g',d:'Stops armor.'},
  samsite: {n:'SAM site',        tab:'def',w:2,h:2,m:160,e:45,t:13,hp:800, vis:14,use:0.45,req:'data',gun:1,rng:30,dmg:120,cd:2.4,wh:'rocket',hit:'a',d:'Guards the sky. Flares do not fool it.'},
  // civilian buildings: they stand on the map already and nobody can build them. cap = population they support.
  cottage: {n:'Cottage',         civ:1,w:2,h:2,hp:320,vis:4,cap:5},
  house:   {n:'Homes',           civ:1,w:2,h:2,hp:420,vis:4,cap:8},
  row:     {n:'Terrace',         civ:1,w:3,h:2,hp:560,vis:4,cap:10},
  flats:   {n:'Apartments',      civ:1,w:2,h:2,hp:700,vis:4,cap:12},
  tower:   {n:'High-rise',       civ:1,w:2,h:2,hp:950,vis:5,cap:18},
  office:  {n:'Offices',         civ:1,w:2,h:2,hp:900,vis:5,cap:5},
  shop:    {n:'Shops',           civ:1,w:2,h:2,hp:420,vis:4,cap:5},
  hall:    {n:'Town hall',       civ:1,w:3,h:3,hp:900,vis:5,cap:6},
  school:  {n:'School',          civ:1,w:3,h:2,hp:600,vis:4,cap:5},
  farm:    {n:'Farm',            civ:1,w:3,h:3,hp:360,vis:4,cap:5},
  park:    {n:'Park',            civ:1,w:2,h:2,hp:200,vis:3,cap:0},
  fuel:    {n:'Filling station', civ:1,w:2,h:2,hp:300,vis:3,cap:2},
  port:    {n:'Ferry terminal',  civ:1,w:3,h:3,hp:700,vis:6,cap:6},
  wind:    {n:'Wind turbine',    civ:1,w:1,h:1,hp:450,vis:5,cap:0,gen:.55},
  windsea: {n:'Offshore turbine',civ:1,w:1,h:1,hp:600,vis:6,cap:0,gen:.85},
  market:  {n:'Market hall',     civ:1,w:3,h:2,hp:600,vis:4,cap:16},
};
for(const k of['row','school','market'])BLDS[k+'_z']={...BLDS[k],w:BLDS[k].h,h:BLDS[k].w}; // turned a quarter
for (const k in BLDS) BLDS[k].k=k;
const PACE=1.35; // everything takes this much longer to build, train and research
// cells from headquarters or a command post in which its side can build
const cmdR=b=>b.k==='hq'?28+(b.lvl-1)*4:20+(b.lvl-1)*3;
// buildings that can wait in each queue
const queueMax=p=>[1,1,3,5][p.hqL||1];
const FUEL_R=34; // cells a fuel shed reaches
const GRID_R=30; // cells a distribution station reaches
const TABS = [['bld','Base'],['def','Defense'],['inf','Infantry'],['veh','Vehicles'],['air','Air'],['nav','Navy']];

// Upgrades. Buildings go from level 1 to 3. Unit upgrades apply to every unit of that kind, old and new.
const LVL=b=>1+.35*(b.lvl-1);
// a station fed by another station passes on less at every jump
const HOP_OUT=.75,HOP_MIN=.4,hopOut=n=>{let o=1;while(n-->0)o*=HOP_OUT;return Math.max(HOP_MIN,o)};
const POST_R=8, POST_Z=14; // cells beyond the houses: where a command post still counts as in the settlement, and how far its influence lets you build
const GRID=2.4; // energy per second one power plant can carry
const upCost=b=>({m:Math.round((b.d.m||320)*.7*b.lvl),e:Math.round((b.d.e||90)*1.1*b.lvl),t:Math.round((b.d.t||22)*(.8+.5*b.lvl))});
const UPTEXT={ware:'uranium and REM last another 10% longer',hq:'longer building queue (3, then 5), builds 20% faster, wider range',cpost:'wider range',refMet:'35% more from every load',refOil:'35% more from every load',refUra:'35% more from every load',power:'35% more capacity',depot:'wider reach, faster recovery',barracks:'trains 35% faster',factory:'builds 35% faster',hangar:'room for 2 more, builds 35% faster',aero:'parking for 2 more, builds and rearms 35% faster',dockyard:'builds 35% faster',data:'35% faster unit upgrades, wider radar',hospital:'heals 35% faster and farther',sentry:'25% more damage, longer range',cannon:'25% more damage, longer range',samsite:'25% more damage, longer range'};
const TECH={ // three tracks per unit kind: weapons, armor, movement
  inf:{m:110,e:35,n:['Infantry weapons','Body armor','Field training']},veh:{m:190,e:60,n:['Vehicle guns','Vehicle armor','Engines']},
  air:{m:210,e:80,n:['Aircraft weapons','Airframes','Jet engines']},nav:{m:200,e:65,n:['Naval guns','Hull armor','Ship engines']}};
const TECHD=['+15% damage and a little range per level','+18% health per level','+10% speed per level'];
const techCost=(c,l)=>({m:Math.round(TECH[c].m*(1+l*1.1)),e:Math.round(TECH[c].e*(1+l*1.1)),t:26+l*20});

// Same fields in the same order for every unit and building: big battles run about twice as fast this way.
{const F='k n cat bld tab m e t hp sp r rng min dmg cd w wh h hit vis req d arm mv nv deep alt tur twin arc spl heal stealth c4 haul carry lift orbit scr plane ammo use cap civ takes store makes pads sea wall gun gen bar soft cov gate tiny crew sar ac tr tt su flr gx'.split(' ');
 for(const S of[UNITS,BLDS])for(const k in S){const o={};for(const f of F)o[f]=S[k][f];S[k]=o}}
