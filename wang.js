// Wang tiles: the 11-tile, 4-colour set that can only ever tile without repeating.
// Tiles are laid with backtracking so that touching edges always share a colour. [west, north, east, south]: 0 white, 1 red, 2 blue, 3 green
const WANG=[[3,1,1,1],[3,2,1,2],[3,1,3,3],[2,0,2,1],[2,2,2,0],[0,0,0,1],[0,1,3,2],[1,2,0,2],[1,2,1,0],[1,3,3,2],[3,1,0,1]],WN=64,WPX=160,WVAR=2,WSIZE=13;
const wangSets=(()=>{let memo=null;return()=>{if(memo)return memo; // every way to stack four strips of rows, with dead ends removed
  let id=0;const trim=E=>{for(;;){const o=new Set,i=new Set;for(const e of E){o.add(e.f);i.add(e.t)}const F=E.filter(e=>o.has(e.t)&&i.has(e.f));if(F.length===E.length)return F;E=F}},slim=E=>{const m=new Map,g=s=>{if(!m.has(s))m.set(s,'_'+id+++' ');return m.get(s)};for(const e of E){e.f=g(e.f);e.t=g(e.t)}return E};
  const base=k=>WANG.map((t,i)=>({f:t[0]+' ',t:t[2]+' ',n:t[1],s:t[3],c:[i]})).filter(e=>k===(e.f==='2 ')),comp=(A,B)=>{const by=[[],[],[],[]],o=[];for(const b of B)by[b.n].push(b);for(const a of A)for(const b of by[a.s])o.push({f:a.f+b.f,t:a.t+b.t,n:a.n,s:b.s,c:a.c.concat(b.c)});return trim(o)};
  const strip=k=>{let E=base(true);while(k--)E=comp(E,base(false));return slim(E)};let S=[[4,strip(3)],[5,strip(4)]];for(let r=0;r<2;r++){const M=[];for(const[h,X]of S)for(const[,Y]of S){const c=comp(X,Y);if(c.length)M.push([h,slim(c)])}S=M}
  return memo=S.map(([h,E])=>{const ix=new Map,I=s=>{if(!ix.has(s))ix.set(s,ix.size);return ix.get(s)},F=E.map(e=>[I(e.f),I(e.t),e.n,e.c]),out=Array.from({length:ix.size},()=>[]);for(const e of F)out[e[0]].push(e);return{h,n:ix.size,E:F,out}})}})();
function wangLay(seed,W=WN){const G4=wangSets();
  const fit=(g,nc,R)=>{const al=[];al[W]=new Uint8Array(g.n).fill(1);for(let x=W-1;x>=0;x--){const a=new Uint8Array(g.n),b=al[x+1];let any=0;for(const e of g.E)if(b[e[1]]&&(!nc||e[2]===nc[x]))a[e[0]]=any=1;if(!any)return null;al[x]=a}
    const st=[];for(let i=0;i<g.n;i++)if(al[0][i])st.push(i);let s=st[R()*st.length|0];const o=[];for(let x=0;x<W;x++){const L=g.out[s].filter(e=>al[x+1][e[1]]&&(!nc||e[2]===nc[x])),e=L[R()*L.length|0];o.push(e[3]);s=e[1]}return o};
  for(let k=0;k<40;k++){const R=rng(seed*31+k*7919+1),St=[];let rows=0,n=0;
    while(rows<W&&n++<260){const top=St[St.length-1],nc=top&&top.c.map(c=>WANG[c[c.length-1]][3]);let f=null;if(!top||top.tr++<4)for(const g of[...G4].map(g=>[R(),g]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]))if(f=fit(g,nc,R)){St.push({c:f.map(c=>c.slice(0,g.h)),tr:0,h:g.h});rows+=g.h;break}
      if(!f&&St.length)rows-=St.pop().h} // dead end: take the last strip up and try another
    if(rows>=W){const o=new Uint8Array(W*W);let y=0;for(const s of St)for(let j=0;j<s.h&&y<W;j++,y++)for(let x=0;x<W;x++)o[y*W+x]=s.c[x][j];return o}}
  return new Uint8Array(W*W)}
// one picture per tile. Whatever touches an edge depends only on that edge's colour, so neighbours join without a seam
function wangAtlas(cloud,S){const P=WPX,W=11*P,H=WVAR*P,A=new Uint8Array(W*H*4),q=(x,y,c)=>{x=(x%1+1)%1*S;y=(y%1+1)%1*S;const i=x|0,j=y|0,u=x-i,v=y-j,a=(m,n)=>cloud[((n%S)*S+m%S)*4+c];return((a(i,j)*(1-u)+a(i+1,j)*u)*(1-v)+(a(i,j+1)*(1-u)+a(i+1,j+1)*u)*v)/255-.5},R=rng(4242),off=()=>[R(),R()],hz=[0,1,2,3].map(off),vt=[0,1,2,3].map(off),sm=t=>t*t*(3-2*t),a=.07*WSIZE,b=.2*WSIZE;
  for(let k=0;k<WVAR;k++)for(let t=0;t<11;t++){const T=WANG[t],mid=off();for(let y=0;y<P;y++)for(let x=0;x<P;x++){const u=x/(P-1),v=y/(P-1),S2=v>.5,E=u>.5,U=E?u-1:u,V=S2?v-1:v,ax=sm(clamp(1-2*Math.abs(U)*1.25,0,1)),ay=sm(clamp(1-2*Math.abs(V)*1.25,0,1)),h=hz[S2?T[3]:T[1]],g=vt[E?T[2]:T[0]],w=[ay*(1-ax),ax*(1-ay),(1-ax)*(1-ay)],wc=ax*ay,l=Math.hypot(...w,wc),i=((k*P+y)*W+t*P+x)*4;
      const f=(m,c)=>{let s=0;if(w[0]>.003)s+=w[0]*q(h[0]+u*m,h[1]+V*m,c);if(w[1]>.003)s+=w[1]*q(g[0]+U*m,g[1]+v*m,c);if(w[2]>.003)s+=w[2]*q(mid[0]+u*m,mid[1]+v*m,c);return 255*clamp(.5+s/l,0,1)};A[i]=f(a,0);A[i+1]=f(b,1);A[i+2]=f(a,2);A[i+3]=255*wc/l}}return{A,W,H}}
