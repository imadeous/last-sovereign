// Sound: a small synthesiser, no audio files. A sound is a list of layers, made when it is played.
// layer: k 'n' noise or 'sine','square','sawtooth','triangle' | f [start,end] Hz (for noise: the filter) | l length s | v loudness |
//        d delay s | a attack s | t filter 'lowpass','bandpass','highpass' | q filter sharpness | j random pitch spread (0.1 = 10%)
// opts:  gap = shortest time in ms before the same sound may start again
const SFX={},LOOPS={};
const sfx=(name,layers,opts={})=>{SFX[name]={L:layers,gap:opts.gap??70}};
const S={ctx:null,on:true,last:{},voices:0,
  start(){if(!this.ctx)try{this.ctx=new(window.AudioContext||webkitAudioContext)();const n=this.ctx.sampleRate*2,b=this.buf=this.ctx.createBuffer(1,n,this.ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;this.out=this.ctx.createGain();this.out.gain.value=.3;const c=this.ctx.createDynamicsCompressor();this.out.connect(c);c.connect(this.ctx.destination)}catch{}if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume()},
  ok(k,g){const t=performance.now();if(!this.on||!this.ctx||t-(this.last[k]||0)<g)return false;this.last[k]=t;return true},
  // v 0..1 loudness, pan -1..1 left to right
  play(name,v=1,pan=0){const s=SFX[name];if(!s||v<=.01||this.voices>42||!this.ok(name,s.gap))return false;const c=this.ctx,t0=c.currentTime;let out=this.out;if(pan&&c.createStereoPanner){out=c.createStereoPanner();out.pan.value=clamp(pan,-.8,.8);out.connect(this.out)}
    for(const L of s.L){const t=t0+(L.d||0),g=c.createGain(),j=1+(Math.random()*2-1)*(L.j??.06),f0=Math.max(20,L.f[0]*j),f1=Math.max(20,(L.f[1]??L.f[0])*j),pk=Math.max(.0011,L.v*v);let o;
      if(L.k==='n'){o=c.createBufferSource();o.buffer=this.buf;o.loop=true;const q=c.createBiquadFilter();q.type=L.t||'lowpass';q.Q.value=L.q||.7;q.frequency.setValueAtTime(f0,t);q.frequency.exponentialRampToValueAtTime(f1,t+L.l);o.connect(q).connect(g);o.start(t,Math.random())}
      else{o=c.createOscillator();o.type=L.k;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+L.l);o.connect(g);o.start(t)}
      g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(pk,t+(L.a||.004));g.gain.exponentialRampToValueAtTime(.001,t+(L.a||.004)+L.l);g.connect(out);this.voices++;o.onended=()=>{this.voices--;g.disconnect()};o.stop(t+(L.a||.004)+L.l+.02)}return true},
  noise(k,f,len,v,gap){if(!SFX['_'+k+f])sfx('_'+k+f,[{k:'n',f:[f,60],l:len,v:1}],{gap});this.play('_'+k+f,v)},
  tone(k,fs,v=.25,gap=80){if(!SFX['_'+k])sfx('_'+k,fs.map((f,i)=>({k:'square',f:[f],l:.12,v:.4,d:i*.09,j:0})),{gap});this.play('_'+k,v)},
  first(...n){return n.find(k=>SFX[k])},
  // what happens in the battle, heard from where the camera looks. The most specific name that exists is played
  events(ev){if(!this.on||!this.ctx)return;for(const e of ev){if(e.x===undefined)continue;const d=hyp(e.x-V.cam.x,e.z-V.cam.z),v=clamp(1.15-d/75,0,1);if(v<=0||G.vis[cellOf(e.x,e.z)]!==2)continue;const pan=clamp((e.x-V.cam.x)/60,-1,1),u=e.u;let n=null;
      if(e.t==='trace'||e.t==='muzzle')n=this.first('gun_'+(u&&u.k),'gun_'+e.k);           // gun_medium, else gun_cannon
      else if(e.t==='boom')n=this.first('boom_'+(u&&u.k),'boom_'+(e.b?'bld':u?u.arm==='ship'?'ship':u.arm==='air'?'air':'veh':'big'),e.big?'boom_big':'boom');
      else if(e.t==='hit')n=this.first('hit_'+e.k,'hit');else n=this.first(e.t+'_'+(u&&u.k),e.t); // die, pop, heal, place, rank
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

/* ========== end PERSONNEL ========== */
//
/* ========== VEHICLES sounds ========== */

/* ========== end VEHICLES ========== */
//
/* ========== AIRCRAFT sounds ========== */

/* ========== end AIRCRAFT ========== */
//
/* ========== VESSELS sounds ========== */

/* ========== end VESSELS ========== */
//
/* ========== BUILDINGS sounds ========== */

/* ========== end BUILDINGS ========== */
//
/* ========== ENVIRONMENT sounds ========== */

/* ========== end ENVIRONMENT ========== */
