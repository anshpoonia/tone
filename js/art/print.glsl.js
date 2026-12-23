// Inks, plates, dots, paper. Turns flat colour and light into something that looks printed.
import { DECK } from './cast.glsl.js';

export const FLAT_V = `precision highp float; layout(location=0) in vec2 aP; void main(){ gl_Position=vec4(aP*2.-1.,0.,1.); }`;
export const FLAT_F = `precision highp float; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ a=b=vec4(0.); }`;

// Sprites live in the art buffer too, so they get the same line and dots as everything else.
export const SPRITE_V = `precision highp float; uniform vec4 uAt; uniform float uSpin,uPage; out vec2 vQ; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; q*=1.5; vQ=q; float c=cos(uSpin),s=sin(uSpin); q*=uAt.zw; q=mat2(c,s,-s,c)*q; gl_Position=vec4(uAt.xy+q*vec2(1./uPage,1.),0.,1.); }`;
export const WORD_F = `${DECK}
in vec2 vQ; uniform float uWord[3],uAge,uId,uLoud; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; p-=a; return length(p-d*clamp(dot(p,d)/dot(d,d),0.,1.)); }
float letter(vec2 p,int w){ float d=9.; const vec4 S[12]=vec4[12](vec4(-1,1,0,1),vec4(0,1,1,1),vec4(-1,0,0,0),vec4(0,0,1,0),vec4(-1,-1,0,-1),vec4(0,-1,1,-1),vec4(-1,1,-1,0),vec4(-1,0,-1,-1),vec4(1,1,1,0),vec4(1,0,1,-1),vec4(0,0,1,1),vec4(0,0,-1,-1)); for(int i=0;i<12;i++) if(((w>>i)&1)==1) d=min(d,seg(p,S[i].xy,S[i].zw)); return d; }
float word(vec2 q){ float d=9.; q.y-=.16*q.x; q.x-=.12*q.y; for(int i=0;i<3;i++){ float fi=float(i), z=.36-.055*fi; vec2 p=(q-vec2(-.72+.76*fi-.05*fi*fi,.03*fi))/z; p.x*=1.25; d=min(d,(letter(p,int(uWord[i]))-.34)*z); } return d; }
void main(){ vec2 q=vQ; float a=atan(q.y,q.x*.72)/TAU, n=17., f=abs(fract(a*n)-.5)*2., k=floor(a*n); float R=(.74+.38*h11(k+uSeed)*uLoud)*mix(1.,.62,f); float r=length(q*vec2(.72,1.05)); float pop=min(1.,uAge*9.); r/=mix(.35,1.,pop); 
  float d=word(q/mix(.6,1.,pop)), e=9.; for(int i=1;i<=6;i++) e=min(e,word((q+vec2(-.022,.03)*float(i))/mix(.6,1.,pop)));
  vec3 c; float t=1.,id; if(d<0.){ c=mix(ACCENT,PAPER,smoothstep(-.35,.4,q.y)); if(d>-.03) c=PAPER; t=mix(.55,1.,smoothstep(-.5,.2,q.y)); id=3.; } else if(e<0.){ c=INK; t=0.; id=2.; } else if(r<R){ c=r<R*.8?POP:PAPER; t=r<R*.8?mix(1.,.45,r/R):1.; id=r<R*.8?1.:4.; } else discard;
  oA=vec4(c,t*.94); oB=vec4(0.,0.,2.,uId+id*.125); }`;
export const SPLAT_F = `${DECK}
in vec2 vQ; uniform float uAge,uId; uniform int uTint; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void main(){ vec2 q=vQ; float g=min(1.,uAge*7.), d=length(q)-.3*g, a=atan(q.y,q.x)/TAU; for(int i=0;i<14;i++){ float fi=float(i), h=h11(fi+uSeed*3.1), an=(fi+h)/14.*TAU, l=(.42+.8*h11(fi*1.7+uSeed))*g; vec2 u=vec2(cos(an),sin(an)); float al=clamp(dot(q,u),0.,l); d=min(d,length(q-u*al)-mix(.12,.012,al/l)*(.5+h)); d=min(d,length(q-u*l*1.12)-.05*h); } d+=.03*sin(a*TAU*9.); if(d>0.) discard; vec3 c=uTint==0?INK:uTint==1?POP:ACCENT; oA=vec4(c,uTint==0?0.:.9+.0*q.x); oB=vec4(0.,0.,3.,uId); }`;

export const PRINT_F = `${DECK}
in vec2 vUv; uniform sampler2D uA,uB; uniform vec2 uPx,uSlip; uniform float uDot,uLine,uBoil,uWob,uHalo,uMono,uFade,uGrit; uniform int uStyle,uImpact; uniform vec3 uHaloC; out vec4 o;
vec4 B(vec2 p){ return texelFetch(uB,ivec2(clamp(p,vec2(0.),1./uPx-1.)),0); }
vec4 A(vec2 p){ return texture(uA,p*uPx); }
// How much of this spot is covered by the screen, for a wanted darkness k. Angles are the real ones.
float dots(vec2 p,float a,float z,float k){ vec2 g=fract(rot(a)*p/z)-.5; float r=.74*pow(clamp(k,0.,1.),.62), w=.9/z; return k<.02?0.:smoothstep(r+w,r-w,length(g)); }
float bars(float x,float z,float k){ float d=abs(fract(x/z)-.5)*2., w=1.8/z; return k<.02?0.:smoothstep(k+w,k-w,d); }
float hatch(vec2 p,float k,float z){ vec2 j=p+(vec2(vnoise(p*.02+uBoil),vnoise(p*.02+9.+uBoil))-.5)*z*2.4; float a=bars(dot(j,vec2(.62,.78)),z,k*.62)*step(.28,vnoise(j*vec2(.045,.02)+3.)+k*.4), b=bars(dot(j,vec2(-.7,.71)),z*1.15,(k-.5)*.8)*step(.3,vnoise(j*vec2(.03,.05))+k*.3); return max(a,b); }
float screen_(vec2 p,float k,vec2 n,float a){ if(uStyle==0) return dots(p,a,uDot,k); if(uStyle==1) return bars(dot(p,vec2(sin(a),cos(a))),uDot*.82,k); if(uStyle==2) return hatch(p,k,uDot*.85); vec2 q=p+n*uDot*5.; return bars(q.y+.35*q.x+7.*sin(q.x*.011),uDot*.62,k*.95); }
void main(){
  vec2 px=gl_FragCoord.xy, wob=(vec2(vnoise(px*.011+uBoil*7.3),vnoise(px*.011-uBoil*5.1+40.))-.5)*uWob*2.; vec2 q=px+wob; vec4 b=B(q); bool hero=b.z<50.;
  float lw=uLine*(.62+.85*vnoise(px*.007+uBoil*.37))*(hero?1.2:.85), e=0., thin=0., halo=0.;
  for(int i=0;i<12;i++){ float a=(float(i)+.5)*.5235988; vec2 u=vec2(cos(a),sin(a)); vec4 s=B(q+u*lw); float df=abs(s.w-b.w)>.06?1.:0.; if(min(s.z,b.z)<50.&&abs(s.z-b.z)>.05*min(s.z,b.z)+.1) df=1.; e+=df; if(df<.5&&length(s.xy-b.xy)>.62) thin+=1.; }
  if(!hero&&uHalo>0.) for(int i=0;i<10;i++){ float a=float(i)*.6283185; vec4 s=B(q+vec2(cos(a),sin(a))*uHalo); halo+=s.z<50.&&s.z>3.5?1.:0.; }
  float ink=smoothstep(.6,2.6,e); ink=max(ink,smoothstep(1.5,4.,thin)*.85);
  vec2 slip=uSlip*(hero?.45:1.); vec4 m=A(q); vec3 c=vec3(A(q+slip).r,m.g,A(q-slip).b); float t=m.a>.97?2.:m.a/.94, glow=t>1.5?1.:0., k=glow>.5?0.:1.-t;
  if(m.a<.01){ c=INK; k=1.; }
  vec3 shade=mix(c*c*.5,DARK*.75,.4), lit=min(vec3(1.),mix(c,PAPER,.55)+.05);
  if(b.w<.5) k=0.; else if(glow<.5){ c=mix(c,shade,screen_(px,smoothstep(.12,.86,k),b.xy,1.309)); c=mix(c,INK,screen_(px+3.7,smoothstep(.62,1.,k),b.xy,.2618)); c=mix(c,lit,screen_(px+1.9,smoothstep(.2,.0,k)*(hero?.42:.2)*step(.55,c.r+c.g+c.b),b.xy,.7854)); }
  if(halo>.5) { c=mix(c,uHaloC,smoothstep(.5,2.,halo)); }
  float worn=vnoise(px*.9+uSeed)*vnoise(px*.05); float solid=ink*(1.-.25*uGrit*step(.42,worn)); 
  if(uMono>0.){ float L=dot(c,vec3(.3,.59,.11)); c=mix(c,mix(INK,PAPER,smoothstep(.16,.62,L)),uMono); }
  c=mix(c,INK,solid); if(uFade>0.) c=mix(c,PAPER,uFade);
  if(uImpact>0){ float L=dot(mix(m.rgb,m.rgb,1.),vec3(.35,.5,.15))*(glow>.5?1.4:clamp(t,.2,1.)); bool up=L>.34; if(uImpact==1) c=ink>.4?PAPER:up?INK:mix(INK,PAPER,.0); if(uImpact==1&&ink<.4&&up&&hero) c=ACCENT; if(uImpact==2) c=ink>.4?INK:up?PAPER:ACCENT; if(uImpact==3) c=ink>.4?PAPER:up?POP:INK; glow=.0; }
  float grain=(h21(px)-.5)*.045+(vnoise(px*.35)-.5)*.03; c*=1.+grain*uGrit; o=vec4(c,glow*(1.-ink)); }`;

export const DOWN_F = `precision highp float; in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uTexel; uniform int uFirst; out vec4 o; vec4 g(vec2 d){ vec4 c=texture(uSrc,vUv+d*uTexel); if(uFirst==1){ float l=max(c.r,max(c.g,c.b)); return vec4(c.rgb*(c.a*.42+.035*smoothstep(.8,1.,l)),1.); } return c; } void main(){ o=(g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.25; }`;

// Last step: the page as an object. It gets jolted by the kick, and it can be turned.
export const PAGE_F = `${DECK}
in vec2 vUv; uniform sampler2D uPrint,uGlow,uPrev; uniform float uGlowAmt,uZoom,uTilt,uSplit,uTurn,uAspect,uDim; uniform vec2 uShove; out vec4 o;
vec3 look(vec2 uv){ vec2 d=uv-.5; float s=uSplit*(.35+dot(d,d)*3.); vec2 k=normalize(d+1e-5)*s; vec3 c=vec3(texture(uPrint,uv+k).r,texture(uPrint,uv).g,texture(uPrint,uv-k).b); c+=texture(uGlow,uv).rgb*uGlowAmt; return c; }
void main(){ vec2 p=(vUv-.5)*vec2(uAspect,1.); p=rot(uTilt)*p/uZoom+uShove; vec2 uv=p/vec2(uAspect,1.)+.5; vec3 c=look(clamp(uv,.001,.999)); 
  if(uTurn>0.&&uTurn<1.){ // a cylinder rolling across the sheet
    vec2 q=vUv*vec2(uAspect,1.), dir=normalize(vec2(1.,-.32)); float R=.13, L=uAspect+.32, x=dot(q-vec2(0.,.32*0.),dir), edge=mix(L+.1,-R*3.4-.35,uTurn*uTurn*(3.-2.*uTurn)), d=x-edge; vec3 P=texture(uPrev,vUv).rgb;
    if(d<0.) c=P*(1.-.35*smoothstep(-.35,0.,d)*0.); else if(d<R){ float th=asin(d/R), a=th*R, b=(3.14159265-th)*R; vec2 qa=q+dir*(a-d), qb=q+dir*(b-d); vec2 ua=qa/vec2(uAspect,1.), ub=qb/vec2(uAspect,1.); bool inB=all(greaterThan(ub,vec2(0.)))&&all(lessThan(ub,vec2(1.))), inA=all(greaterThan(ua,vec2(0.)))&&all(lessThan(ua,vec2(1.))); if(inB){ vec3 back=mix(PAPER,texture(uPrev,ub).rgb,.13); c=back*(.62+.38*sin(th)); } else if(inA) c=texture(uPrev,ua).rgb*(1.-.35*d/R); else c*=.55; } else c*=1.-.55*smoothstep(R*3.2,R,d); }
  vec2 v=vUv-.5; c*=1.-dot(v,v)*.42; c*=uDim; c+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)/255.; o=vec4(c,1.); }`;
