// Everything solid: the alien, its tendrils, the crowd, the ink blob and the knot.
export const DECK = `precision highp float; precision highp int; precision highp sampler2D;
uniform vec3 uC[8]; uniform sampler2D uSpec,uWave; uniform float uRow,uT,uS,uBeat,uKick,uSnare,uHat,uBass,uMid,uHigh,uEnergy,uVoice,uTens,uSeed,uAsp,uLoudness;
#define TAU 6.2831853
#define INK uC[0]
#define PAPER uC[1]
#define DARK uC[2]
#define FIELD uC[3]
#define MAIN uC[4]
#define ACCENT uC[5]
#define POP uC[6]
#define SKIN uC[7]
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
// x: 0 bass .. 1 treble. age: seconds ago (up to four).
float spec(float x,float age){ return texture(uSpec,vec2(clamp(x,.01,.99)*.94+.02,fract((uRow-.5-clamp(age,0.,4.)*30.)/128.))).r; }
float soft(float x,float age){ return (spec(x-.05,age)+2.*spec(x-.02,age+.02)+2.*spec(x+.02,age)+spec(x+.05,age+.02))/6.; }
float wave(float x,int plate){ return texture(uWave,vec2(x,(float(plate)+.5)/4.)).r; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
`;

export const FIGURE_V = `${DECK}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aB;
uniform sampler2D uBones; uniform mat4 uVP; uniform vec3 uEye; uniform int uPart,uCrowd;
out vec3 vR,vN,vW; out float vZ; flat out float vI;
mat4 bone(int i,int row){ return mat4(texelFetch(uBones,ivec2(i*4,row),0),texelFetch(uBones,ivec2(i*4+1,row),0),texelFetch(uBones,ivec2(i*4+2,row),0),texelFetch(uBones,ivec2(i*4+3,row),0)); }
void main(){
  int row=0; vec3 at=vec3(0); float yaw=0.,sz=1.; vI=0.;
  if(uCrowd>0){ int i=gl_InstanceID; float r=floor(sqrt(float(i)*1.05)); float n=2.*r+1., c=float(i)-r*r*.952; r=float(i/13); c=float(i%13)-6.; vec2 h=h22(vec2(float(i),uSeed)); row=int(h.x*3.99); at=vec3((c+(mod(r,2.)*.5)+h.y*.3)*2.15,0.,-r*2.5+h.x*.6); yaw=(h.y-.5)*.5-c*.03; sz=.92+.2*h.x; vI=float(i+1); at.y=-.08*r; }
  vec3 p,n; mat4 m;
  if(uPart==0){ m=bone(int(aB.x),row)*(1.-aB.z)+bone(int(aB.y),row)*aB.z; } else m=bone(14,row);
  p=(m*vec4(aP,1.)).xyz*sz; n=mat3(m)*aN; p.xz=rot(yaw)*p.xz; n.xz=rot(yaw)*n.xz; p+=at;
  vR=aP; vN=n; vW=p; gl_Position=uVP*vec4(p,1.); vZ=gl_Position.w;
}`;

export const FIGURE_F = `${DECK}
in vec3 vR,vN,vW; in float vZ; flat in float vI; uniform int uPart; uniform vec3 uEye,uKey; uniform mat4 uView; uniform float uBlink,uMouth,uThird,uJoy,uId; uniform vec2 uLook;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
float almond(vec2 p,float w,float h){ p=abs(p); float r=(w*w+h*h)/(2.*h); return length(p+vec2(0.,r-h))-r; }
void main(){
  vec3 n=normalize(vN), v=normalize(uEye-vW), c=MAIN, r=vR; float id=1., ink=0., gl=0.; vec3 k=normalize(uKey);
  float d=dot(n,k), t=clamp(.52+.55*d,0.,1.), rim=smoothstep(.62,.9,1.-max(dot(n,v),0.))*smoothstep(-.1,.7,dot(n,normalize(vec3(-k.x*1.2,.25,-.7))));
  if(uPart==0){
    float ax=abs(r.x); bool arm=ax>.62&&r.y>2.4;
    if(arm&&ax>2.16){ c=SKIN; id=2.; }
    else if(arm&&ax>2.0){ c=ACCENT; id=3.; ink=step(.72,fract(atan(r.z,r.y-3.05)*3.)); ink*=.5; }
    else if(r.y>2.36&&(arm||r.y>2.42||ax>.5)){
      if(r.y<2.6&&!arm){ c=ACCENT; id=3.; ink=.5*step(.72,fract(atan(r.z,r.x)*7.)); }
      else { c=MAIN; if(arm&&ax>1.05&&ax<1.32){ c=ACCENT; }
        // the chest print is a live scope
        if(!arm&&r.z>.12&&uPart==0){ vec2 q=(r.xy-vec2(0.,3.36))/vec2(.29,.2); if(max(abs(q.x),abs(q.y))<1.){ float w=wave(q.x*.5+.5,1)*.62; c=abs(q.y-w)<.17?POP:INK; if(abs(q.y-w)<.17) gl=.6; t=max(t,.7); } else if(max(abs(q.x)-.05,abs(q.y)-.07)<1.) ink=1.;
          float pk=abs(length((r.xy-vec2(0.,2.55))/vec2(.62,.62))-.42)-.02; if(pk<0.&&r.y<2.92&&r.y>2.62) ink=1.;
          float s=min(abs(ax-.1-.02*sin(r.y*9.))-.018,9.); if(s<0.&&r.y>3.6&&r.y<3.92) { c=PAPER; } }
      }
      if(r.y>3.92&&length(r.xz-vec2(0.,-.02))<.22) { c=INK; t=.1; }
    }
    else if(r.y<.52){ id=4.; c=r.y<.1?PAPER:(r.z>.2?ACCENT:POP); if(r.y>.1&&r.y<.135) ink=1.; if(r.z>.02&&r.z<.34&&abs(ax-.34)<.09&&fract(r.z*13.)<.35) c=PAPER; }
    else { c=mix(DARK,INK,.25); id=5.; if(abs(r.x)>.33&&abs(r.z+.02)<.045) c=ACCENT; }
  } else if(uPart==1){
    c=SKIN; id=6.; vec2 p=r.xy; float ax=abs(r.x);
    if(r.y<.02){ c=INK; t=.05; }
    if(vI>.5&&((ax>.53&&abs(r.y-.7)<.33&&abs(r.z)<.33)||(r.y>.72&&abs(r.z)<.17&&length(vec2(ax,(r.y-.7)*.9))>.63))){ c=ACCENT; id=7.; }
    // cheek and skull markings
    float mk=length((vec2(ax,r.y)-vec2(.0,1.45))*vec2(1.,.62)); if(r.z<.45&&fract(mk*7.)<.32&&r.y>.95) { c=mix(SKIN,INK,.55); }
    if(r.z>.1){
      float sg=sign(r.x); vec2 e=rot(-.42)*(vec2(ax,p.y)-vec2(.245,.7)); float open=max(.0,1.-uBlink), hgt=.125*mix(open,1.25*open,uJoy); float de=almond(e,.215,max(hgt,.012));
      if(de<.022){ ink=1.; if(de<-.004&&hgt>.03){ ink=0.; vec2 q=(vec2(ax*1.,p.y)-vec2(.245,.7)); q.x*=sg; q-=uLook*.05; float rr=length(q)/.115; float a=atan(q.y,q.x)/TAU; float fib=spec(abs(fract(a+.25)*2.-1.),0.);
          c=rr<.34+.22*uBass?INK:rr<.56+.5*fib?ACCENT:PAPER; t=1.; gl=rr<.34+.22*uBass||rr>.56+.5*fib?0.:1.; if(length(q-vec2(-.035,.045))<.022){ c=PAPER; } } }
      vec2 f=p-vec2(0.,1.03); float th=.055*(.25+uThird); float dt=almond(f.yx,.1,max(th,.012)); if(dt<.018){ ink=1.; if(dt<0.&&th>.02){ ink=0.; float rr=length(f)/.06; c=rr<.45?INK:POP; t=1.; gl=1.; } }
      // the grin: one tooth per band
      float w=.27+.05*uJoy, x=p.x/w; float y=p.y-.335-.34*p.x*p.x-.02*uJoy; float h=(.022+.125*uMouth)*sqrt(max(0.,1.-x*x)); float dm=max(abs(y)-h,(abs(x)-1.)*w);
      if(dm<.02&&abs(x)<1.08){ ink=1.; if(dm<0.){ float i=floor((x*.5+.5)*12.), s=spec((i+.5)/12.,0.), fx=fract((x*.5+.5)*12.); float yy=(y+h)/(2.*h+1e-4); ink=0.; c=INK; t=.3; if(abs(fx-.5)<.41){ float ct=.22+.62*s; if(yy<ct-.05){ c=mix(ACCENT,PAPER,smoothstep(.1,.9,yy)); gl=.8; t=1.; } else if(yy>ct+.05){ c=PAPER; t=1.; } } } }
      if(length(vec2(ax-.055,p.y-.5))<.016) ink=1.;
    }
  } else {
    c=ACCENT; id=7.; float ax=abs(r.x); if(ax>.72){ float q=length(r.yz-vec2(.7,0.)); c=q<.09?PAPER:q<.18+.05*uBass?POP:INK; if(q>.09&&q<.18+.05*uBass) gl=.5; if(q>.235) c=ACCENT; } else if(ax>.52&&r.y<1.05&&ax<.6) c=INK;
  }
  if(vI>.5){ float far=smoothstep(12.,38.,vZ); c=mix(c,mix(DARK,INK,.35),.35+.6*far); if(gl>.3) c=mix(ACCENT,c,.3); t*=1.-.4*far; }
  c=mix(c,mix(PAPER,ACCENT,.35),rim*.85); t=max(t,rim*.95); if(ink>.7){ c=INK; t=0.; } else if(ink>.3) t*=.55;
  if(gl>.3) t=2.+gl; // lit from inside, skip shading
  oA=vec4(c,t>1.?1.:t*.94); oB=vec4((mat3(uView)*n).xy,vZ,uId+id*.125+(vI>.5?1.5*mod(vI,4.):0.));
}`;

export const TUBE_V = `${DECK}
layout(location=0) in vec2 aP; uniform sampler2D uTubes; uniform mat4 uVP; out vec3 vN,vW; out vec2 vP; out float vZ; flat out float vK;
vec4 node(float s,int c){ s=clamp(s,0.,1.)*13.; int i=min(int(s),12); float f=s-float(i); vec4 a=texelFetch(uTubes,ivec2(max(i-1,0),c),0),b=texelFetch(uTubes,ivec2(i,c),0),d=texelFetch(uTubes,ivec2(i+1,c),0),e=texelFetch(uTubes,ivec2(min(i+2,13),c),0); return .5*(2.*b+(d-a)*f+(2.*a-5.*b+4.*d-e)*f*f+(3.*b-a-3.*d+e)*f*f*f); }
void main(){ int c=gl_InstanceID; vec4 p=node(aP.y,c); vec3 d=normalize(node(aP.y+.02,c).xyz-node(aP.y-.02,c).xyz+1e-5), x=normalize(cross(d,vec3(.31,.2,.93))), y=cross(x,d); float a=aP.x*TAU; vec3 n=x*cos(a)+y*sin(a); float cap=aP.y>.96?sqrt(max(0.,1.-pow((aP.y-.96)/.04,2.))):1.;
  float bead=1.+.12*sin(aP.y*50.)*step(.12,aP.y); vN=n; vW=p.xyz+n*p.w*cap*bead; vP=aP; vK=float(c); gl_Position=uVP*vec4(vW,1.); vZ=gl_Position.w; }`;

export const TUBE_F = `${DECK}
in vec3 vN,vW; in vec2 vP; in float vZ; flat in float vK; uniform vec3 uEye,uKey; uniform mat4 uView; uniform float uId; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void main(){ vec3 n=normalize(vN),v=normalize(uEye-vW),k=normalize(uKey); float t=clamp(.5+.55*dot(n,k),0.,1.), rim=smoothstep(.6,.9,1.-max(dot(n,v),0.))*smoothstep(-.1,.6,-dot(n,k)+.3); float e=spec(fract(vK*.37)*.9,vP.y*.5); vec3 c=mix(SKIN,mix(POP,ACCENT,step(4.5,vK)),smoothstep(.25,.95,vP.y)); if(vP.y>1.-.75*e&&vP.y>.35) { c=PAPER; t=1.; }
  c=mix(c,ACCENT,rim*.7); oA=vec4(c,max(t,rim)*.94); oB=vec4((mat3(uView)*n).xy,vZ,uId+1.+.125*mod(vK,4.)); }`;

export const BLOB_V = `${DECK}
layout(location=0) in vec2 aP; uniform mat4 uVP; uniform float uCalm; out vec3 vN,vW,vD; out float vZ,vH;
float height(vec3 d){ float h=0.; for(int i=0;i<46;i++){ float f=(float(i)+.5)/46., y=1.-2.*f, a=float(i)*2.39996, q=sqrt(1.-y*y); vec3 s=vec3(cos(a+uT*.12)*q,y,sin(a+uT*.12)*q); float m=max(0.,dot(d,s)); float e=spec(h11(float(i)+7.)*.92,0.); h=max(h,pow(m,90.)*(.12+1.15*e*e)*(1.-uCalm)+pow(m,14.)*.16*e); } float w=sin(d.x*3.+uS*1.1)*sin(d.y*2.6-uS*.8)*sin(d.z*3.2+uS*.9); return 1.+h+w*(.05+.06*uCalm)+.09*uKick; }
void main(){ float a=aP.x*TAU,b=(aP.y-.5)*3.14159; vec3 d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b)); vec3 u=normalize(cross(abs(d.y)>.98?vec3(1,0,0):vec3(0,1,0),d)), w=cross(d,u); float e=.022; float h=height(d); vec3 p=d*h, p1=normalize(d+u*e), p2=normalize(d+w*e); p1*=height(p1); p2*=height(p2); vN=normalize(cross(p1-p,p2-p)); vW=p; vD=d; vH=h; gl_Position=uVP*vec4(p,1.); vZ=gl_Position.w; }`;

export const BLOB_F = `${DECK}
in vec3 vN,vW,vD; in float vZ,vH; uniform vec3 uEye,uKey; uniform mat4 uView; uniform float uId,uBlink,uCalm; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void main(){ vec3 n=normalize(vN),v=normalize(uEye-vW),k=normalize(uKey),r=reflect(-v,n); float t=.02; vec3 c=INK; float f=1.-max(dot(n,v),0.); 
  // glossy ink: hard-edged reflections of a studio that does not exist
  float a=smoothstep(.72,.74,dot(r,k)), b=smoothstep(.1,.12,r.x)*smoothstep(.62,.6,r.x)*smoothstep(-.35,-.33,r.y)*smoothstep(.15,.13,r.y); if(a>.5){ c=PAPER; t=1.; } else if(b>.5){ c=mix(MAIN,POP,.5+.5*r.y); t=.9; } else if(f>.62&&r.x<0.){ c=ACCENT; t=.75; } else if(vH>1.32){ c=mix(ACCENT,POP,smoothstep(1.3,2.,vH)); t=.9; } else { c=mix(INK,DARK,smoothstep(.1,.6,f)); t=.42+.3*f; }
  oA=vec4(c,t*.94); oB=vec4((mat3(uView)*n).xy*.6,vZ,uId+.125); }`;

export const KNOT_V = `${DECK}
layout(location=0) in vec2 aP; uniform sampler2D uRaw; uniform mat4 uVP; uniform float uTau,uEcho; out vec3 vN,vW; out float vZ,vU;
float x(float i){ return texture(uRaw,vec2((i+.5)/1024.,.5)).r; }
float sm(float i){ return (x(i-3.)+2.*x(i-1.5)+3.*x(i)+2.*x(i+1.5)+x(i+3.))/9.; }
vec3 at(float u){ float i=uTau*2.+u*(1016.-uTau*2.); return vec3(sm(i),sm(i-uTau),sm(i-2.*uTau))*1.9; }
void main(){ float u=aP.y; vec3 p=at(u), d=normalize(at(u+.002)-at(u-.002)+1e-5), a=normalize(cross(d,vec3(.3,.5,.81))), b=cross(a,d); float w=aP.x*TAU, end=smoothstep(0.,.04,u)*smoothstep(1.,.96,u); vec3 n=a*cos(w)+b*sin(w); float g=float(gl_InstanceID); vN=n; vW=p*(1.+.0*g)+n*(.035+.055*uEnergy)*end; vU=u; gl_Position=uVP*vec4(vW,1.); vZ=gl_Position.w; }`;

export const KNOT_F = `${DECK}
in vec3 vN,vW; in float vZ,vU; uniform vec3 uEye,uKey; uniform mat4 uView; uniform float uId; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void main(){ vec3 n=normalize(vN),k=normalize(uKey); float t=clamp(.55+.5*dot(n,k),0.,1.); vec3 c=vU<.33?MAIN:vU<.66?ACCENT:POP; oA=vec4(c,t*.94); oB=vec4((mat3(uView)*n).xy,vZ,uId+.25); }`;
