// Sound: a small synthesiser, no audio files. A sound is a list of layers, made when it is played.
// layer: k 'n' noise or 'sine','square','sawtooth','triangle' | f [start,end] Hz (for noise: the filter) | l length s | v loudness |
//        d delay s | a attack s | t filter 'lowpass','bandpass','highpass' | q filter sharpness | j random pitch spread (0.1 = 10%)
// opts:  gap = shortest time in ms before the same sound may start again
const SFX={},LOOPS={};
const sfx=(name,layers,opts={})=>{SFX[name]={L:layers,gap:opts.gap??70,big:/^(boom|crash|gun_(b_)?(cannon|he|light|medium|heavy|arty|destro))/.test(name)}}; // big ones still get through when a battle is loud
const S={ctx:null,on:true,last:{},voices:0,
  start(){if(!this.ctx)try{this.ctx=new(window.AudioContext||webkitAudioContext)();const n=this.ctx.sampleRate*2,b=this.buf=this.ctx.createBuffer(1,n,this.ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;this.out=this.ctx.createGain();this.out.gain.value=.3;const c=this.ctx.createDynamicsCompressor();this.out.connect(c);c.connect(this.ctx.destination)}catch{}if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume()},
  ok(k,g){const t=performance.now();if(!this.on||!this.ctx||t-(this.last[k]||0)<g)return false;this.last[k]=t;return true},
  // v 0..1 loudness, pan -1..1 left to right
  play(name,v=1,pan=0){const s=SFX[name];if(!s||v<=.01||this.voices>(s.big?56:36)||!this.ok(name,s.gap))return false;const c=this.ctx,t0=c.currentTime;let out=this.out;if(pan&&c.createStereoPanner){out=c.createStereoPanner();out.pan.value=clamp(pan,-.8,.8);out.connect(this.out)}
    for(const L of s.L){const t=t0+(L.d||0),g=c.createGain(),j=1+(Math.random()*2-1)*(L.j??.06),f0=Math.max(20,L.f[0]*j),f1=Math.max(20,(L.f[1]??L.f[0])*j),pk=Math.max(.0011,L.v*v);let o;
      if(L.k==='n'){o=c.createBufferSource();o.buffer=this.buf;o.loop=true;const q=c.createBiquadFilter();q.type=L.t||'lowpass';q.Q.value=L.q||.7;q.frequency.setValueAtTime(f0,t);q.frequency.exponentialRampToValueAtTime(f1,t+L.l);o.connect(q).connect(g);o.start(t,Math.random())}
      else{o=c.createOscillator();o.type=L.k;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+L.l);o.connect(g);o.start(t)}
      g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(pk,t+(L.a||.004));g.gain.exponentialRampToValueAtTime(.001,t+(L.a||.004)+L.l);g.connect(out);this.voices++;o.onended=()=>{this.voices--;g.disconnect()};o.stop(t+(L.a||.004)+L.l+.02)}return true},
  noise(k,f,len,v,gap){if(!SFX['_'+k+f])sfx('_'+k+f,[{k:'n',f:[f,60],l:len,v:1}],{gap});this.play('_'+k+f,v)},
  tone(k,fs,v=.25,gap=80){if(!SFX['_'+k])sfx('_'+k,fs.map((f,i)=>({k:'square',f:[f],l:.12,v:.4,d:i*.09,j:0})),{gap});this.play('_'+k,v)},
  first(...n){return n.find(k=>SFX[k])},
  // what happens in the battle, heard from where the camera looks. The most specific name that exists is played
  events(ev){if(!this.on||!this.ctx)return;for(const e of ev){if(e.x===undefined)continue;const d=hyp(e.x-V.cam.x,e.z-V.cam.z),v=clamp(1.15-d/75,0,1);if(v<=0||G.vis[cellOf(e.x,e.z)]!==2)continue;const pan=clamp((e.x-V.cam.x)/60,-1,1),u=e.u;let n=null;
      if(e.t==='trace'||e.t==='muzzle')n=this.first('gun_'+(u&&u.isB?'b_':'')+(u&&u.k),'gun_'+e.k);           // gun_medium, else gun_cannon
      else if(e.t==='boom')n=this.first('boom_'+(u||e.b||{}).k,'boom_'+(e.b?'bld':u?u.arm==='ship'?'ship':u.arm==='air'?'air':'veh':'big'),e.big?'boom_big':'boom');
      else if(e.t==='hit')n=this.first(wet(e.x,e.z)&&!(e.y>1.6)&&e.s>.5?'hit_sea':'hit_'+e.k,'hit_'+e.k,'hit');else n=this.first(e.t+'_'+((u||e.b||{}).k),e.t); // die, pop, heal, place, rank
      if(n)this.play(n,v,pan)}},
  // running sounds (engines, rotors, sea, wind): LOOPS[name]={L:[layers], level(near)=>0..1, max}. near(test,range) gives how close the nearest matching unit is, 0..1
  hum(dt){if(!this.on||!this.ctx||!G||this.ctx.state!=='running'){this.hush();return}if((this.hT=(this.hT||0)-dt)>0)return;this.hT=.2;const near=(f,r=60)=>{let b=0;for(const u of G.units)if(u.show&&f(u)){const q=1-hyp(u.x-V.cam.x,u.z-V.cam.z)/r;if(q>b)b=q}return b};
    for(const k in LOOPS){const o=LOOPS[k];let w=UI.paused?0:clamp(o.level(near)||0,0,1)*(o.max??.2)*clamp(1.5-V.cam.d/160,.25,1);if(w<.004&&!o.n)continue;if(!o.n){const c=this.ctx,g=c.createGain();g.gain.value=0;g.connect(this.out);o.n={g,s:o.L.map(L=>{const h=c.createGain();h.gain.value=L.v;let s;if(L.k==='n'){s=c.createBufferSource();s.buffer=this.buf;s.loop=true;const q=c.createBiquadFilter();q.type=L.t||'lowpass';q.Q.value=L.q||.7;q.frequency.value=L.f[0];s.connect(q).connect(h)}else{s=c.createOscillator();s.type=L.k;s.frequency.value=L.f[0];s.connect(h)}h.connect(g);
          if(L.am){const m=c.createOscillator(),mg=c.createGain();m.frequency.value=L.am[0];mg.gain.value=L.v*L.am[1];m.connect(mg).connect(h.gain);m.start()}s.start();return s})}}  // am: [Hz, depth] beats, for rotors and pistons
      o.n.g.gain.setTargetAtTime(w,this.ctx.currentTime,.25)}},
  hush(){for(const k in LOOPS){const o=LOOPS[k];if(o.n&&this.ctx)o.n.g.gain.setTargetAtTime(0,this.ctx.currentTime,.1)}}};
/* ---------- shared: weapons without a sound of their own ---------- */
sfx('gun_mg',[{k:'n',f:[2600,300],l:.07,v:.24}],{gap:55});sfx('gun_flak',[{k:'n',f:[1900,200],l:.1,v:.3},{k:'triangle',f:[180,70],l:.07,v:.25}],{gap:60});sfx('gun_snipe',[{k:'n',f:[5200,200],l:.18,v:.34},{k:'n',f:[900,90],l:.5,v:.12,d:.05}],{gap:90});
sfx('gun_cannon',[{k:'n',f:[1100,60],l:.3,v:.7},{k:'sine',f:[130,38],l:.28,v:.6}],{gap:90});sfx('gun_he',[{k:'n',f:[800,50],l:.45,v:.75},{k:'sine',f:[95,30],l:.4,v:.7}],{gap:90});sfx('gun_rocket',[{k:'n',f:[1500,350],l:.5,v:.45,t:'bandpass',q:.8,a:.02}],{gap:90});
sfx('hit',[{k:'n',f:[700,60],l:.3,v:.5}],{gap:110});sfx('boom',[{k:'n',f:[1000,50],l:.6,v:1},{k:'sine',f:[80,28],l:.5,v:.7}],{gap:90});sfx('boom_big',[{k:'n',f:[700,40],l:1.2,v:1.1},{k:'sine',f:[62,24],l:1,v:.9}],{gap:90});
/* ========== PERSONNEL sounds ========== */
// rifle: a dry crack with a short tail. Machine gun: lower and heavier, so a long burst becomes a steady hammering
sfx('gun_rifle',[{k:'n',f:[3400,700],l:.045,v:.26,j:.14},{k:'n',f:[1300,220],l:.11,v:.13,d:.012,j:.14},{k:'triangle',f:[210,80],l:.05,v:.12}],{gap:60});
sfx('gun_mgun',[{k:'n',f:[1900,260],l:.075,v:.3,j:.1},{k:'triangle',f:[150,58],l:.075,v:.32,j:.08},{k:'n',f:[4200,2600],l:.02,v:.07,d:.05,t:'bandpass',q:2}],{gap:72});
sfx('gun_sailor',[{k:'n',f:[2700,500],l:.05,v:.2,j:.12},{k:'triangle',f:[240,100],l:.04,v:.1}],{gap:70});sfx('gun_frog',[{k:'n',f:[1300,300],l:.05,v:.17,j:.12},{k:'sine',f:[190,90],l:.05,v:.12}],{gap:70});
// suppressed: the bolt clicks louder than the shot
sfx('gun_spec',[{k:'n',f:[850,240],l:.055,v:.17,j:.1},{k:'n',f:[3000,2200],l:.016,v:.09,d:.028,t:'bandpass',q:3},{k:'sine',f:[140,70],l:.05,v:.1}],{gap:70});
// sniper: a hard crack, then the echo rolls away, then the bolt
sfx('gun_snipe',[{k:'n',f:[5000,500],l:.09,v:.42},{k:'sine',f:[170,48],l:.16,v:.34},{k:'n',f:[1100,130],l:.75,v:.17,d:.06,a:.03},{k:'n',f:[2600,2300],l:.02,v:.05,d:.72,t:'bandpass',q:5},{k:'n',f:[2000,1700],l:.025,v:.05,d:.86,t:'bandpass',q:5}],{gap:110});
// grenade launcher: a hollow thump. Mortar: the bomb slides down, then the tube rings
sfx('gun_gren',[{k:'sine',f:[260,84],l:.13,v:.5},{k:'n',f:[620,180],l:.13,v:.4},{k:'n',f:[2100,1800],l:.02,v:.06,d:.2,t:'bandpass',q:4}],{gap:90});
sfx('gun_mortar',[{k:'sine',f:[180,52],l:.24,v:.62},{k:'n',f:[720,90],l:.26,v:.5},{k:'triangle',f:[410,372],l:.3,v:.07,d:.01,j:.03}],{gap:110});
// rocket: a snap, then the motor rushes off
sfx('gun_rock',[{k:'n',f:[2600,500],l:.07,v:.45},{k:'sine',f:[120,45],l:.16,v:.35},{k:'n',f:[1700,420],l:.62,v:.4,d:.04,a:.05,t:'bandpass',q:.8}],{gap:110});
// a soldier goes down: gear rattles, then a soft thud. No cries
sfx('die',[{k:'n',f:[1500,700],l:.06,v:.1,t:'bandpass',q:1.5,j:.25},{k:'n',f:[2300,1500],l:.03,v:.05,d:.2,t:'bandpass',q:3,j:.3},{k:'n',f:[330,70],l:.16,v:.34,d:.42,j:.2},{k:'sine',f:[84,46],l:.12,v:.22,d:.42,j:.15}],{gap:130});
// first aid: a strap torn open and a snip. Repairs: metal on metal
sfx('heal_medic',[{k:'n',f:[2100,3300],l:.15,v:.1,a:.03,t:'bandpass',q:1.4,j:.2},{k:'n',f:[4300,3900],l:.025,v:.05,d:.36,t:'bandpass',q:4,j:.2}],{gap:1500});sfx('heal_crew',SFX.heal_medic.L,{gap:1500});
sfx('heal_eng',[{k:'triangle',f:[1480,1390],l:.09,v:.07,j:.16},{k:'sine',f:[2570,2500],l:.07,v:.035,j:.16},{k:'n',f:[2400,1500],l:.03,v:.08,t:'bandpass',q:2}],{gap:1150});sfx('heal_sailor',SFX.heal_eng.L,{gap:1150});
sfx('heal',[{k:'sine',f:[520,560],l:.12,v:.03,a:.03}],{gap:1600});
sfx('chute',[{k:'n',f:[320,900],l:.16,v:.3,a:.06},{k:'n',f:[900,260],l:.4,v:.16,d:.18,a:.03}],{gap:160}); // cloth fills with air
LOOPS.weld={L:[{k:'n',f:[3300],v:.5,t:'bandpass',q:1.2,am:[23,.8]},{k:'n',f:[900],v:.25,am:[11,.6]}],level:near=>near(u=>u.k==='eng'&&u.wz>.5&&Math.sin(V.time*2.1+u.id)>-.45,42),max:.13};
LOOPS.boots={L:[{k:'n',f:[420],v:.8,am:[2.7,1]},{k:'n',f:[1500],v:.16,t:'bandpass',q:1,am:[5.4,1]}],level:near=>near(u=>u.arm==='inf'&&u.moving&&u.d.mv===0,34),max:.06}; // boots and gear, only when the camera is close

/* ========== end PERSONNEL ========== */
//
/* ========== VEHICLES sounds ========== */
// guns, from the lightest to the heaviest: more low end and a longer tail as they grow
sfx('gun_humvee',[{k:'n',f:[2400,420],l:.05,v:.26},{k:'triangle',f:[210,90],l:.05,v:.18}],{gap:75});
sfx('gun_apc',[{k:'n',f:[1900,300],l:.07,v:.3},{k:'triangle',f:[160,65],l:.07,v:.28}],{gap:90});
sfx('gun_mgtank',[{k:'n',f:[1700,260],l:.06,v:.32},{k:'triangle',f:[135,55],l:.07,v:.32},{k:'n',f:[1300,240],l:.05,v:.22,d:.055}],{gap:85});
sfx('gun_light',[{k:'n',f:[2100,160],l:.16,v:.5},{k:'sine',f:[175,55],l:.16,v:.5},{k:'n',f:[700,110],l:.4,v:.16,d:.05}],{gap:90});
sfx('gun_medium',[{k:'n',f:[1400,80],l:.26,v:.66},{k:'sine',f:[125,38],l:.28,v:.68},{k:'n',f:[480,70],l:.7,v:.2,d:.07}],{gap:90});
sfx('gun_heavy',[{k:'n',f:[1100,60],l:.34,v:.74},{k:'sine',f:[98,28],l:.42,v:.85},{k:'n',f:[950,60],l:.3,v:.5,d:.045},{k:'n',f:[340,50],l:1.1,v:.26,d:.1}],{gap:110});
sfx('gun_arty',[{k:'n',f:[900,50],l:.42,v:.8},{k:'sine',f:[84,24],l:.55,v:.9},{k:'n',f:[300,45],l:1.5,v:.32,d:.12},{k:'n',f:[1500,500],l:.12,v:.12,t:'bandpass',q:2,d:.75}],{gap:120});
sfx('gun_laa',[{k:'n',f:[2100,260],l:.08,v:.28},{k:'triangle',f:[190,75],l:.07,v:.26}],{gap:75});
sfx('gun_haa',[{k:'n',f:[1600,170],l:.1,v:.32},{k:'triangle',f:[140,55],l:.09,v:.34},{k:'n',f:[1200,160],l:.08,v:.22,d:.06}],{gap:95});
sfx('gun_sam',[{k:'n',f:[500,90],l:.22,v:.5},{k:'n',f:[700,2200],l:.5,v:.42,t:'bandpass',q:.7,a:.05,d:.04},{k:'n',f:[1800,300],l:1.3,v:.28,t:'bandpass',q:.6,d:.4,a:.1}],{gap:150});
sfx('deploy',[{k:'triangle',f:[120,210],l:.9,v:.1,a:.12,j:.02},{k:'n',f:[700,500],l:.9,v:.06,t:'bandpass',q:3,a:.1},{k:'n',f:[420,80],l:.14,v:.35,d:1.5},{k:'sine',f:[90,45],l:.16,v:.35,d:1.5}],{gap:400});
sfx('boom_veh',[{k:'n',f:[1300,60],l:.5,v:.95},{k:'sine',f:[86,28],l:.5,v:.75},{k:'n',f:[2400,900],l:.18,v:.2,t:'bandpass',q:4,d:.07},{k:'n',f:[1700,700],l:.22,v:.13,t:'bandpass',q:5,d:.38},{k:'n',f:[380,60],l:1.2,v:.28,d:.12}],{gap:90});
sfx('boom_heavy',[{k:'n',f:[900,45],l:.9,v:1.05},{k:'sine',f:[66,23],l:.9,v:.9},{k:'n',f:[1900,600],l:.26,v:.2,t:'bandpass',q:4,d:.12},{k:'n',f:[1100,60],l:.5,v:.45,d:.3},{k:'n',f:[260,40],l:1.9,v:.34,d:.2}],{gap:120});
// engines: heavy tracks grumble and clatter, wheels hum, a turret motor whirs softly
LOOPS.tracks={L:[{k:'sawtooth',f:[41],v:.16,am:[10.5,.5]},{k:'n',f:[210],v:.85,am:[10.5,.4]},{k:'n',f:[1500],v:.16,t:'bandpass',q:2.5,am:[15,.85]}],level:near=>near(u=>u.moving&&isTrk(u),52),max:.17};
LOOPS.wheels={L:[{k:'triangle',f:[78],v:.26,am:[21,.3]},{k:'n',f:[380],v:.5,am:[21,.2]}],level:near=>near(u=>u.moving&&VEH[u.k]&&!isTrk(u),45),max:.12};
LOOPS.turret={L:[{k:'triangle',f:[290],v:.2,am:[31,.25]},{k:'n',f:[900],v:.12,t:'bandpass',q:4}],level:near=>V.cam.d<70?near(u=>u.sus&&u.sus.tw>.5&&u.d.r>1.05,34):0,max:.05};

/* ========== end VEHICLES ========== */
//
/* ========== AIRCRAFT sounds ========== */
// missiles: the pylon clunk, then the motor lights and tears away. Bigger aircraft carry deeper ones
for(const[k,q,v]of[['heli',1,.42],['hheli',.85,.46],['auav',1.1,.36],['inter',1.25,.36],['fight',1.1,.4],['hfight',.95,.42]])sfx('gun_'+k,[{k:'triangle',f:[210*q,90],l:.05,v:v*.5},{k:'n',f:[700*q,2600*q],l:.16,v:v*.8,t:'bandpass',q:.7,a:.02,d:.04},{k:'n',f:[2200*q,260],l:.75,v,t:'bandpass',q:.6,a:.03,d:.14},{k:'n',f:[260*q,70],l:.55,v:v*.9,d:.06}],{gap:110});
sfx('gun_lheli',[{k:'n',f:[2300,420],l:.05,v:.2},{k:'triangle',f:[240,110],l:.04,v:.14}],{gap:55});
sfx('gun_gunship',[{k:'n',f:[900,55],l:.55,v:.7},{k:'sine',f:[92,30],l:.42,v:.62},{k:'n',f:[2400,700],l:.05,v:.25},{k:'triangle',f:[640,520],l:.12,v:.05,d:.32}],{gap:160});
// a falling bomb: the shackle opens, then a soft whistle that sinks
for(const[k,q]of[['bomber',1],['sbomb',.86]])sfx('gun_'+k,[{k:'triangle',f:[170,80],l:.06,v:.22},{k:'sine',f:[1250*q,430*q],l:1.05,v:.085,a:.22,j:.05},{k:'n',f:[1700*q,500*q],l:1.0,v:.1,t:'bandpass',q:5,a:.25}],{gap:240});
sfx('flare',[{k:'n',f:[3200,900],l:.1,v:.26},{k:'n',f:[3000,1500],l:.7,v:.1,t:'bandpass',q:.8,a:.04,d:.05},{k:'n',f:[2800,900],l:.09,v:.18,d:.12}],{gap:140});
// hit in the air, and the crash that follows
sfx('boom_air',[{k:'n',f:[1500,70],l:.5,v:.85},{k:'sine',f:[110,34],l:.4,v:.55},{k:'n',f:[2600,500],l:.35,v:.16,t:'bandpass',q:2.5,d:.08},{k:'sawtooth',f:[190,62],l:1.3,v:.05,a:.2,d:.15}],{gap:110});
sfx('crash_air',[{k:'n',f:[850,45],l:.9,v:1},{k:'sine',f:[70,26],l:.7,v:.75},{k:'n',f:[1900,350],l:.6,v:.2,t:'bandpass',q:3,d:.1},{k:'n',f:[1200,300],l:.5,v:.14,t:'bandpass',q:4,d:.4}],{gap:120});
sfx('crash_big',[{k:'n',f:[650,38],l:1.5,v:1.1},{k:'sine',f:[56,22],l:1.2,v:.9},{k:'n',f:[1500,240],l:.9,v:.24,t:'bandpass',q:2.5,d:.12},{k:'n',f:[380,60],l:1.3,v:.4,d:.45}],{gap:160});
sfx('crash_sea',[{k:'n',f:[1300,240],l:1.1,v:.7,a:.03},{k:'sine',f:[78,28],l:.5,v:.55},{k:'n',f:[2400,900],l:1.2,v:.16,t:'bandpass',q:.7,d:.25,a:.2}],{gap:140});
// jets passing over the camera
sfx('flyby_jet',[{k:'n',f:[2300,340],l:1.7,v:.3,t:'bandpass',q:.7,a:.45,j:.12},{k:'n',f:[320,80],l:2.0,v:.42,a:.55},{k:'sawtooth',f:[330,150],l:1.3,v:.022,a:.4}],{gap:500});
sfx('flyby_big',[{k:'n',f:[1200,220],l:2.4,v:.26,t:'bandpass',q:.6,a:.7,j:.1},{k:'n',f:[210,55],l:2.8,v:.5,a:.7}],{gap:700});
// engines: rotor beat for light and heavy helicopters, propellers, jets and small drones
const LHEL=/^(lheli|heli|rescue|theli)$/,HHEL=/^(hheli|cheli)$/,PROP=/^(tplane|gunship)$/,DRON=/^(uav|auav|qdrone)$/;
LOOPS.rotor={L:[{k:'n',f:[340],q:.8,v:.8,am:[11.5,.85]},{k:'triangle',f:[58],v:.32,am:[11.5,.7]},{k:'n',f:[2100],t:'bandpass',q:3,v:.05}],level:n=>n(u=>LHEL.test(u.k),52),max:.18};
LOOPS.rotorBig={L:[{k:'n',f:[230],q:.9,v:1,am:[7.2,.95]},{k:'triangle',f:[41],v:.45,am:[7.2,.8]},{k:'n',f:[1500],t:'bandpass',q:3,v:.05}],level:n=>n(u=>HHEL.test(u.k),58),max:.19};
LOOPS.props={L:[{k:'n',f:[300],q:1,v:.6,am:[23,.5]},{k:'triangle',f:[72],v:.32,am:[3.1,.3]},{k:'triangle',f:[73.6],v:.28}],level:n=>n(u=>PROP.test(u.k),58),max:.2};
LOOPS.jets={L:[{k:'n',f:[820],t:'bandpass',q:.6,v:.6},{k:'n',f:[170],v:.9}],level:n=>n(u=>u.d.plane&&u.fly>0,46),max:.22};
LOOPS.drones={L:[{k:'triangle',f:[148],v:.2,am:[17,.3]},{k:'n',f:[1100],t:'bandpass',q:4,v:.12}],level:n=>n(u=>DRON.test(u.k),24),max:.09};

/* ========== end AIRCRAFT ========== */
//
/* ========== VESSELS sounds ========== */
// guns: a boat's machine gun carries over water, the cutter's twin guns thump, the destroyer's gun rolls away for a second
sfx('gun_patrol',[{k:'n',f:[2100,260],l:.085,v:.26},{k:'triangle',f:[150,70],l:.06,v:.16}],{gap:60});
sfx('gun_cutter',[{k:'n',f:[1500,170],l:.13,v:.34},{k:'triangle',f:[150,52],l:.11,v:.34},{k:'n',f:[700,120],l:.3,v:.07,d:.06}],{gap:75});
sfx('gun_destro',[{k:'n',f:[900,55],l:.5,v:.8},{k:'sine',f:[88,27],l:.55,v:.8},{k:'n',f:[2600,500],l:.06,v:.3},{k:'n',f:[320,60],l:1.5,v:.2,d:.12,a:.08}],{gap:120});
// a shell or rocket that comes down in the sea: a thud, then the column of water falling back
sfx('hit_sea',[{k:'sine',f:[110,38],l:.2,v:.4},{k:'n',f:[900,2600],l:.3,v:.22,t:'bandpass',q:.6,a:.05},{k:'n',f:[3000,700],l:.75,v:.13,t:'bandpass',q:.5,d:.28,a:.12}],{gap:130});
// a ship going down: the blast, plates groaning, water rushing in, bubbles
sfx('boom_ship',[{k:'n',f:[850,45],l:.9,v:.95},{k:'sine',f:[72,25],l:.8,v:.8},{k:'sawtooth',f:[92,58],l:1.3,v:.05,d:.7,a:.35,j:.12},{k:'triangle',f:[210,120],l:1.1,v:.07,d:1.1,a:.4,j:.15},{k:'n',f:[500,1400],l:1.9,v:.2,t:'bandpass',q:.7,d:.5,a:.6},{k:'sine',f:[150,330],l:.12,v:.1,d:2.1,j:.3},{k:'sine',f:[130,300],l:.12,v:.1,d:2.35,j:.3},{k:'sine',f:[170,390],l:.12,v:.08,d:2.55,j:.3}],{gap:260});
for(const k of['patrol','rboat'])sfx('boom_'+k,[{k:'n',f:[1100,60],l:.55,v:.8},{k:'sine',f:[90,32],l:.4,v:.55},{k:'n',f:[700,1700],l:.9,v:.16,t:'bandpass',q:.7,d:.3,a:.25}],{gap:160});
// leaving the yard: ships give one low, short blast of the horn, small boats a soft double blip
sfx('trade',[{k:'sawtooth',f:[98,96],l:1.5,v:.05,a:.12,j:.01},{k:'triangle',f:[147,145],l:1.5,v:.07,a:.12,j:.01},{k:'sine',f:[49],l:1.6,v:.15,a:.12,j:.01}],{gap:4000});
sfx('launch',[{k:'sawtooth',f:[146,143],l:.9,v:.06,a:.09,j:.01},{k:'sawtooth',f:[185,181],l:.9,v:.045,a:.09,j:.01},{k:'sine',f:[73],l:1,v:.16,a:.09,j:.01}],{gap:1500});
for(const k of['patrol','rboat'])sfx('launch_'+k,[{k:'triangle',f:[392],l:.13,v:.14,a:.02,j:.01},{k:'triangle',f:[392],l:.17,v:.14,a:.02,d:.24,j:.01}],{gap:1500});
// the bow door: winch, chain, and the plate meeting the sand
sfx('ramp',[{k:'sawtooth',f:[70,105],l:.7,v:.05,a:.08},{k:'n',f:[2400,1700],l:.7,v:.08,t:'bandpass',q:3,a:.05},{k:'n',f:[500,70],l:.22,v:.42,d:.78},{k:'triangle',f:[190,120],l:.28,v:.13,d:.78}],{gap:500});
// engines: outboards buzz, ships rumble. A loop is loud only while something on screen is under way; at rest it idles
{const under=(ks,q)=>u=>ks.includes(u.k)&&(q?u.moving||u.sv>.6:1);
 LOOPS.outboard={max:.17,L:[{k:'sawtooth',f:[78],v:.12,am:[13,.35]},{k:'triangle',f:[157],v:.12,am:[26,.4]},{k:'n',f:[950],v:.09,t:'bandpass',q:.8}],level:n=>Math.max(n(under(['patrol','rboat'],1),55),n(under(['patrol','rboat']),32)*.22)};
 LOOPS.shipDiesel={max:.2,L:[{k:'sine',f:[46],v:.5,am:[5.2,.3]},{k:'triangle',f:[69],v:.2,am:[10.4,.35]},{k:'n',f:[170],v:.3,am:[5.2,.4]}],level:n=>Math.max(n(under(['cutter','destro','lcraft'],1),70),n(under(['cutter','destro','lcraft']),45)*.3)};
 LOOPS.bowWave={max:.13,L:[{k:'n',f:[760],v:.4,t:'bandpass',q:.5,am:[.45,.35]},{k:'n',f:[2400],v:.08,t:'highpass',am:[.7,.5]}],level:n=>n(u=>u.d.mv===1&&u.sv>u.sp*.5,48)}}

/* ========== end VESSELS ========== */
//
/* ========== BUILDINGS sounds ========== */
sfx('place',[{k:'n',f:[420,60],l:.4,v:.55},{k:'sine',f:[84,40],l:.3,v:.5},{k:'n',f:[2600,900],l:.09,v:.12,d:.16,t:'bandpass',q:2}],{gap:120}); // a slab goes down
sfx('built',[{k:'triangle',f:[392],l:.16,v:.2,j:0},{k:'triangle',f:[587],l:.3,v:.2,d:.13,j:0},{k:'n',f:[500,80],l:.3,v:.35}],{gap:250});
sfx('sold',[{k:'n',f:[900,120],l:1.1,v:.4,a:.05},{k:'square',f:[190,60],l:.12,v:.1,d:.15},{k:'n',f:[2400,700],l:.12,v:.16,d:.4,t:'bandpass',q:3},{k:'n',f:[380,50],l:.6,v:.5,d:.8}],{gap:200}); // taken apart
sfx('door',[{k:'n',f:[700,1100],l:.7,v:.13,a:.12,t:'bandpass',q:2.5},{k:'n',f:[240,70],l:.16,v:.34,d:.72}],{gap:350}); // rolling door
sfx('door_barracks',[{k:'n',f:[600,160],l:.14,v:.22},{k:'n',f:[1500,500],l:.06,v:.1,d:.1}],{gap:350});sfx('door_aero',[{k:'n',f:[500,1500],l:1.3,v:.12,a:.5}],{gap:500});sfx('door_dockyard',[{k:'sine',f:[118,112],l:.8,v:.22,a:.08},{k:'triangle',f:[176,170],l:.8,v:.1,a:.08}],{gap:900});
sfx('boom_bld',[{k:'n',f:[850,40],l:1.4,v:1.05},{k:'sine',f:[58,22],l:1.1,v:.85},{k:'n',f:[320,60],l:1.9,v:.55,d:.35,a:.2},{k:'n',f:[1900,500],l:.5,v:.16,d:.6,t:'bandpass',q:1.2},{k:'n',f:[1500,400],l:.4,v:.12,d:1.05,t:'bandpass',q:1.4}],{gap:120}); // blast, then the walls come down
for(const k of['wall','fwall','mfence','wfence','sandbag','barbed','trench'])sfx('boom_'+k,/wall/.test(k)?[{k:'n',f:[620,60],l:.5,v:.6},{k:'n',f:[1500,300],l:.3,v:.2,d:.12}]:[{k:'n',f:[900,120],l:.28,v:.35},{k:'n',f:[2600,900],l:.12,v:.08,t:'bandpass',q:3}],{gap:110}); // a length of wall is not a whole house
sfx('gun_b_sentry',[{k:'n',f:[2100,260],l:.075,v:.27},{k:'triangle',f:[150,70],l:.05,v:.18}],{gap:60});
sfx('gun_b_cannon',[{k:'n',f:[950,50],l:.42,v:.78},{k:'sine',f:[112,30],l:.38,v:.7},{k:'n',f:[2300,900],l:.08,v:.12,d:.42,t:'bandpass',q:3}],{gap:100}); // the breech clanks after the shot
sfx('gun_b_samsite',[{k:'n',f:[420,2100],l:.22,v:.3,t:'bandpass',q:.8},{k:'n',f:[1700,260],l:1.0,v:.42,t:'bandpass',q:.7,d:.08,a:.05}],{gap:120});
{const nb=(f,r)=>{let q=0;for(const b of G.blds)if(b.act>.05&&!b.gone&&f(b)){const d=1-hyp(b.x-V.cam.x,b.z-V.cam.z)/r;if(d>q&&G.vis[cellOf(b.x,b.z)]===2)q=Math.max(q,d*Math.min(1,b.act))}return clamp((78-V.cam.d)/40,0,1)*q}; // only when the camera is close
const site=()=>{let q=0;for(const b of G.blds)if((b.done<1&&!b.d.bar)||b.up||b.mend&&G.t-b.hitT>8)if(G.vis[cellOf(b.x,b.z)]===2)q=Math.max(q,1-hyp(b.x-V.cam.x,b.z-V.cam.z)/40);return clamp((85-V.cam.d)/40,0,1)*q};
LOOPS.power={max:.16,level:()=>nb(b=>b.k==='power'||b.k==='grid'||b.k==='data',26),L:[{k:'sine',f:[100],v:.5},{k:'triangle',f:[50],v:.4},{k:'n',f:[420],v:.12,t:'bandpass',q:2}]};
LOOPS.refine={max:.2,level:()=>nb(b=>!!b.d.takes,26),L:[{k:'n',f:[1500],v:.16,t:'bandpass',q:.9,am:[.4,.6]},{k:'n',f:[150],v:.7,am:[2.2,.35]}]};
LOOPS.works={max:.24,level:()=>nb(b=>b.act>.6&&(b.k==='factory'||b.k==='dockyard'||b.k==='hangar'),28),L:[{k:'n',f:[1150],v:.3,t:'bandpass',q:6,am:[1.6,1]},{k:'n',f:[170],v:.6,am:[1.6,.8]},{k:'triangle',f:[62],v:.25}]};
LOOPS.site={max:.2,level:site,L:[{k:'n',f:[3000],v:.1,t:'bandpass',q:1.5,am:[7,.9]},{k:'n',f:[900],v:.3,t:'bandpass',q:7,am:[2.7,1]},{k:'triangle',f:[72],v:.22,am:[11,.3]}]}}

/* ========== end BUILDINGS ========== */
//
/* ========== ENVIRONMENT sounds ========== */
// what lies around the camera: share of sea, share of wood, and whether the land is hot and dry. Worked out at most five times a second
const ENV={sea:0,wood:0,dry:0,t:-1,fight:0,look(){if(this.t===V.time)return this;this.t=V.time;let s=0,w=0;const r=10+V.cam.d*.18;for(let i=0;i<20;i++){const a=i*2.4,q=r*Math.sqrt((i+.5)/20),x=V.cam.x+Math.cos(a)*q,z=V.cam.z+Math.sin(a)*q;if(x<0||z<0||x>=WORLD||z>=WORLD){s++;continue}const k=G.T[cellOf(x,z)];if(k===1)s++;else if(k===3)w++}this.sea+=(s/20-this.sea)*.3;this.wood+=(w/20-this.wood)*.3;
  const c=V.quad?V.quad(clamp(V.cam.x/CS|0,0,N-1),clamp(V.cam.z/CS|0,0,N-1)):0,p=G.players.find(p=>p.q===c);this.land=p?p.A.biome:'temperate';this.dry=/desert|savanna/.test(this.land)?1:0;this.fight=Math.max(0,this.fight-.03);if(V.shake>.05||V.pf&&V.pf.length>90)this.fight=1;return this},
  low(){return clamp(1.35-V.cam.d/110,0,1)}}; // single birds and insects are only heard close to the ground
LOOPS.env_wind={L:[{k:'n',f:[260],v:.55,am:[.13,.5]},{k:'n',f:[620],t:'bandpass',q:.6,v:.22,am:[.21,.7]}],max:.13,level:()=>{const e=ENV.look();return .35+.45*clamp(hAt(V.cam.x,V.cam.z)/9,0,1)+(e.land==='snow'||e.land==='alpine'?.25:0)+.25*e.wood}};
LOOPS.env_sea={L:[{k:'n',f:[420],v:.7,am:[.11,.65]},{k:'n',f:[1700],t:'bandpass',q:.5,v:.2,am:[.17,.85]}],max:.26,level:()=>{const s=ENV.look().sea;return s<.03?0:s<.5?s*2:1.25-s*.5}};
// singing birds, gulls and insects: no running sound, only a clock that now and then plays one. They fall silent in a fight
LOOPS.env_life={L:[],level:()=>{const e=ENV.look(),q=ENV.low();if(q<=0||e.fight>0)return 0;const r=Math.random(),pan=Math.random()*1.4-.7,v=q*(.4+Math.random()*.5);
  if(e.sea>.12&&e.sea<.8&&r<.022)S.play('gull',v*.7,pan);else if(e.wood>.08&&!e.dry&&e.land!=='snow'&&r<.03+e.wood*.1)S.play(e.land==='jungle'||e.land==='tropic'?(r<.03?'bird_c':'bird_d'):r<.03?'bird_a':'bird_b',v,pan);else if(e.dry&&e.sea<.3&&r<.09)S.play('cricket',v,pan);return 0}};
sfx('bird_a',[0,.11,.2,.34,.43].map((d,i)=>({k:'sine',f:i&1?[3300,2700]:[2500,3250],l:.08,v:.07,d,a:.015,j:.05})),{gap:900});
sfx('bird_b',[{k:'sine',f:[2900,2250],l:.17,v:.07,a:.03,j:.04},{k:'sine',f:[2250,2200],l:.26,v:.06,d:.21,a:.03,j:.04}],{gap:1100});
sfx('bird_c',[0,.24,.48,.72].map((d,i)=>({k:'triangle',f:[900+i*130,1500+i*150],l:.17,v:.06,d,a:.04,j:.03})),{gap:1600});
sfx('bird_d',[0,.07,.14,.21,.28,.35].map(d=>({k:'sine',f:[2000,1650],l:.045,v:.06,d,a:.01,j:.03})),{gap:1300});
sfx('gull',[0,.3,.55].map((d,i)=>({k:'triangle',f:[1350-i*90,820],l:.2,v:.055,d,a:.05,j:.05})),{gap:2600});
sfx('cricket',[0,.05,.1,.15,.3,.35,.4,.45].map(d=>({k:'sine',f:[4100],l:.028,v:.035,d,a:.008,j:.012})),{gap:650});
sfx('birds_up',[0,.07,.13,.2,.28,.37,.47,.58,.7].map((d,i)=>({k:'n',f:[1500,500],t:'bandpass',q:.9,l:.06,v:.22-i*.018,d,a:.012})).concat([{k:'sine',f:[2600,1900],l:.09,v:.05,d:.1,a:.01},{k:'sine',f:[2800,2000],l:.09,v:.05,d:.32,a:.01}]),{gap:3000});

/* ========== end ENVIRONMENT ========== */
/* ---------- the mix: one table that keeps families level after measuring them all (tools: loud.py). Small arms < launchers < tank guns < heavy guns < explosions ---------- */
for(const[k,f]of Object.entries({gun_mortar:.45,gun_gren:.52,gun_snipe:.72,gun_light:.85,gun_medium:.85,gun_b_cannon:.92,gun_heavy:1.08,gun_arty:1.15,gun_destro:1.15,boom_heavy:1.25,boom_ship:1.15,boom_big:1.1,door_dockyard:.45,hit_sea:.75,hit:1.3}))SFX[k].L=SFX[k].L.map(l=>({...l,v:l.v*f}));
