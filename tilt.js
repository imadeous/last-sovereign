// Tilt-shift: the lens of a miniature photographer. The band you are working in stays sharp; the far and near ground melt into soft discs of light.
// It works on the finished picture. Only the two blurred bands are touched, and the blur itself runs on a small copy, so it costs little.
const TILT_N=['Off','Soft','Strong'],TILT_K=[0,.6,1.5];
V.tilt={on:1,k:0,tooSlow:false,g:null};
{const VS=`#version 300 es
out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,HD=`#version 300 es
precision highp float;uniform sampler2D uT;uniform vec2 uS;uniform vec4 uF;in vec2 vU;out vec4 o;
// uF: middle of the sharp band, its half height, where the blur is full (all as parts of the height), largest disc in pixels of the picture
// the near side starts later and blurs less: that is where the player's own units stand
float coc(float y){float d=y-uF.x;return d>0.?smoothstep(uF.y,uF.z,d)*uF.w:smoothstep(uF.y+.09,uF.z+.09,-d)*uF.w*.45;}`,
FS={
 // a smaller copy, averaged properly so that thin wires do not flicker
 small:HD+`void main(){vec2 d=uS;o=.25*(texture(uT,vU+d*vec2(-1.,-1.))+texture(uT,vU+d*vec2(1.,-1.))+texture(uT,vU+d*vec2(-1.,1.))+texture(uT,vU+d));}`,
 // a disc of samples on a sunflower spiral, bright spots count for more, as they do through a real lens
 disc:HD+`void main(){float r=coc(vU.y);vec4 s=texture(uT,vU);float w=1.;for(int i=1;i<23;i++){float f=float(i),a=f*2.39996,q=sqrt(f/22.);vec4 c=texture(uT,vU+vec2(cos(a),sin(a))*q*r*uS);float l=dot(c.rgb,vec3(.3,.59,.11)),k=1.+2.5*l*l*l;s+=c*k;w+=k;}o=s/w;}`,
 // back over the sharp picture; small amounts of blur fade in instead of jumping
 lay:HD+`uniform sampler2D uB;uniform vec2 uE;void main(){float r=coc(vU.y),m=smoothstep(.35,2.2,r);vec4 b=.25*(texture(uB,vU+uE*vec2(-.5,-.5))+texture(uB,vU+uE*vec2(.5,-.5))+texture(uB,vU+uE*vec2(-.5,.5))+texture(uB,vU+uE*.5));o=mix(texture(uT,vU),b,m);}`};
const make=(g)=>{const sh=(t,s)=>{const q=g.createShader(t);g.shaderSource(q,s);g.compileShader(q);if(!g.getShaderParameter(q,g.COMPILE_STATUS))throw Error('tilt: '+g.getShaderInfoLog(q));return q},R={W:0,H:0,vao:g.createVertexArray(),P:{},tex:[],fb:[]};
  for(const k in FS){const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,VS));g.attachShader(p,sh(g.FRAGMENT_SHADER,FS[k]));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error('tilt: '+g.getProgramInfoLog(p));R.P[k]={p,u:Object.fromEntries(['uT','uB','uS','uF','uE'].map(n=>[n,g.getUniformLocation(p,n)]))}}return R};
const fit=(g,R,W,H,w,h)=>{for(const t of R.tex)g.deleteTexture(t);for(const f of R.fb)g.deleteFramebuffer(f);R.tex=[];R.fb=[];Object.assign(R,{W,H,w,h});
  for(let i=0;i<3;i++){const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,i?w:W,i?h:H,0,g.RGBA,g.UNSIGNED_BYTE,null);for(const[a,b]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,a,b);R.tex.push(t);
    if(i){const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);R.fb.push(f)}}g.bindFramebuffer(g.FRAMEBUFFER,null)};
// after the scene is drawn. clear: the player is placing something and needs every edge
V.tiltShift=function(dt,clear){const T=V.tilt,far=clamp((V.cam.d-90)/140,0,1),want=T.tooSlow?0:TILT_K[T.on]*(1-.45*far)*(clear?0:1);T.k+=(want-T.k)*(1-Math.exp(-dt*5));if(T.k<.03)return;
  const g=V.r.getContext(),cv=V.r.domElement,W=cv.width,H=cv.height;if(!W||!H||g.isContextLost())return;
  try{
    const R=T.g=T.g||make(g),n=V.dpr>1.3?4:2,w=Math.max(1,Math.ceil(W/n)),h=Math.max(1,Math.ceil(H/n));
    g.activeTexture(g.TEXTURE0);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);if(R.W!==W||R.H!==H||R.w!==w)fit(g,R,W,H,w,h);
    // the sharp band sits in the middle of what the panels leave free
    const mid=1-(V.h-(UI.demo?0:UI.padB||0))*.5/V.h,F=[mid,clamp(.27-.075*T.k,.15,.25),.58,Math.min(V.h,1100)*.0088*T.k*V.dpr],lo=clamp(Math.floor((mid-F[1]-.09)*H),0,H),hi=clamp(Math.ceil((mid+F[1])*H),0,H),m=n*2+Math.ceil(F[3]);
    g.disable(g.DEPTH_TEST);g.disable(g.STENCIL_TEST);g.disable(g.BLEND);g.disable(g.CULL_FACE);g.colorMask(true,true,true,true);g.depthMask(false);g.bindVertexArray(R.vao);
    const B=[[0,Math.min(H,lo+m)],[Math.max(0,hi-m),H]];g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindTexture(g.TEXTURE_2D,R.tex[0]);for(const[a,b]of B)if(b>a)g.copyTexSubImage2D(g.TEXTURE_2D,0,0,a,0,a,W,b-a);
    g.enable(g.SCISSOR_TEST);const pass=(k,fb,src,vw,vh,sx,sy,mg)=>{const{p,u}=R.P[k];g.useProgram(p);g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,vw,vh);g.bindTexture(g.TEXTURE_2D,src);g.uniform1i(u.uT,0);g.uniform2f(u.uS,sx,sy);g.uniform4f(u.uF,...F);
      for(const[a,b]of[[0,lo+mg],[hi-mg,H]]){const y0=Math.max(0,Math.floor(a*vh/H)),y1=Math.min(vh,Math.ceil(b*vh/H));if(y1>y0){g.scissor(0,y0,vw,y1-y0);g.drawArrays(g.TRIANGLES,0,3)}}};
    pass('small',R.fb[0],R.tex[0],w,h,n/4/W,n/4/H,m-n);pass('disc',R.fb[1],R.tex[1],w,h,1/W,1/H,n);
    {const{p,u}=R.P.lay;g.useProgram(p);g.uniform1i(u.uB,1);g.uniform2f(u.uE,1/w,1/h);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,R.tex[2]);g.activeTexture(g.TEXTURE0);pass('lay',null,R.tex[0],W,H,1/W,1/H,0)}
    g.disable(g.SCISSOR_TEST);g.depthMask(true);g.bindVertexArray(null)
  }catch(e){console.warn(e);T.tooSlow=true}
  V.r.resetState()};
}
