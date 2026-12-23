// Backdrops. Each one is a different way of drawing the sound that is playing right now.
// Contract: write flat colour + light (0 ink .. 1 lit, above 1 glows) and an id. The print pass adds line, dots and paper.
import { DECK } from './cast.glsl.js';

export const BACK_V = `precision highp float; uniform vec4 uBox; uniform float uAsp; out vec2 vP; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vP=vec2(p.x*uAsp,p.y); gl_Position=vec4(p,.9999,1.); }`;

export const HEAD = `${DECK}
in vec2 vP; uniform float uId,uChroma[12],uBlink,uZoom; uniform vec2 uLook; uniform sampler2D uInk; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void put(vec3 c,float t,float id){ oA=vec4(c,t>1.?1.:clamp(t,0.,1.)*.94); oB=vec4(0.,0.,60.,uId+7.+.125*mod(id,7.)); }
float mir(float x){ return abs(fract(x)*2.-1.); }
vec3 ladder(float x){ x=fract(x)*4.; return x<1.?MAIN:x<2.?POP:x<3.?ACCENT:FIELD; }
`;

const BODY = {
  // Focus lines: every ray is a frequency, bass at the bottom, treble at the top.
  burst: `void main(){ vec2 p=vP-vec2(.0,.08); float r=length(p), a=atan(p.x,-p.y)/TAU, tw=floor(uT*3.)*.11; float n=44., k=floor((a+.5)*n), f=abs(fract((a+.5)*n)-.5)*2.; float m=mir((k+.5)/n); float s=spec(1.-m,0.), e=.42+1.5*s*s+.18*uKick; 
    float edge=e-f*f*.22*e; vec3 c=mix(DARK,FIELD,step(.5,fract(k*.5))*.55); float t=mix(1.,.34,smoothstep(.2,2.,r)), id=0.;
    if(r<edge){ c=mix(MAIN,ACCENT,smoothstep(.2,1.,r/edge)); t=mix(1.,.5,smoothstep(.4,1.,r/edge)); id=1.; }
    if(r<edge*.62){ c=mod(k,2.)<1.?ACCENT:mix(ACCENT,PAPER,.45); t=1.; id=2.; }
    float q=floor((a+.5)*190.), h=h21(vec2(q,tw+uSeed)), w=abs(fract((a+.5)*190.)-.5)*2.; if(h>.62){ float st=1.05+1.1*h11(q+tw)-.35*uKick-.4*uTens; if(w<smoothstep(st,st+1.1,r)*.95) { c=INK; t=0.; id=3.; } }
    put(c,t,id); }`,
  // An alien sea. The nearest wave is now, the horizon is four seconds ago.
  sea: `void main(){ vec2 p=vP; p.y+=.02*sin(uS*.5); float hz=.12; vec3 c=mix(FIELD,DARK,smoothstep(-.1,1.1,p.y)); float t=mix(.95,.42,smoothstep(hz,1.1,p.y)), id=0.;
    vec2 q=p-vec2(-uAsp*.42,.52); float R=.36+.03*uBass, d=length(q); vec2 rq=rot(-.42)*q; float ring=length(rq*vec2(1.,4.6)); 
    for(int i=0;i<3;i++){ float m=length(p-vec2(uAsp*(.45+.2*float(i)),.72-.17*float(i)))-(.05+.035*h11(float(i)+uSeed)); if(m<0.){ c=PAPER; t=.9+m*4.; id=5.; } }
    if(d<R){ vec3 n=vec3(q/R,sqrt(1.-d*d/(R*R))); t=clamp(.15+.95*dot(n,normalize(vec3(.75,.35,.55))),.0,1.); float b=fbm(vec2(rq.x*1.5,rq.y*9.)+uSeed); c=mix(MAIN,ACCENT,smoothstep(.35,.62,b)); id=1.; }
    if(ring>R*1.35&&ring<R*2.15&&(rq.y<0.||d>R)){ float u=(ring/R-1.35)/.8; c=fract(u*4.+.1)<.24?INK:mix(PAPER,ACCENT,u); t=.95; id=2.; }
    float st=step(.9965,h21(floor(p*70.)+uSeed)); if(st>.5&&id<.5&&p.y>hz) { c=PAPER; t=2.; }
    for(int i=0;i<26;i++){ float fi=float(i), z=1.05+fi*.2+fi*fi*.014; float base=hz-1.22/z; if(p.y>base+1.15/z) continue; float x=p.x*z*.3+.12*sin(fi*.7+uSeed); float s=soft(1.-exp(-abs(x)*1.05),fi*.13); float h=(s*s*1.05+.09*sin(x*4.2+fi*1.3+uS*1.2)*(.35+uEnergy)+.03*sin(x*11.-fi*2.1-uS*1.9))/z*smoothstep(4.2,1.4,abs(x)); float y=base+h; 
      if(p.y<y){ float dd=(y-p.y)*z, far=smoothstep(4.,22.,fi); float sel=mod(fi,3.); c=sel<1.?MAIN:sel<2.?mix(MAIN,POP,.55):mix(MAIN,DARK,.45); c=mix(c,FIELD,far*.85); t=1.-smoothstep(.04,.5,dd)*.8; if(dd<.05+.1*s*s){ c=mix(ACCENT,PAPER,step(dd,.03+.05*s*s)); c=mix(c,FIELD,far*.6); t=1.; } id=1.+mod(fi,2.)*step(fi,9.)+1.; if(dd<.014&&fi<11.) t=0.; break; } }
    put(c,t,id); }`,
  // Three printing plates: bass, mid and treble. Where they overlap they print dark, as real inks do.
  plates: `void main(){ vec2 p=vP; float x=p.x/uAsp*.5+.5; vec3 c=PAPER; float t=.97,id=0., cover=0., near=9.; vec3 ink=vec3(1.); float lv[3]; lv[0]=uBass; lv[1]=uMid; lv[2]=uHigh;
    for(int j=0;j<3;j++){ float w=wave(x,j)*(.52-.1*float(j))*(.35+.65*lv[j]), y=w+(float(1-j))*.1; float th=.06+.2*lv[j]*(1.-.55*abs(p.x/uAsp)); float d=abs(p.y-y)-th; near=min(near,d); if(d<0.){ ink*=j==0?mix(MAIN,vec3(1),.05):j==1?mix(POP,vec3(1),.05):mix(ACCENT,vec3(1),.05); cover+=1.; id+=pow(2.,float(j)); } }
    if(cover>0.) { c=cover>2.5?INK:ink; t=cover>1.5?.55:.93; } else { float k=near*11.-uS*.9, band=floor(k); c=mod(band,2.)<1.?PAPER:mix(PAPER,FIELD,.8); t=mix(1.,.5,smoothstep(.0,1.1,near)); id=5.+mod(band,2.); if(fract(k)<.09+.1*smoothstep(1.,.0,near)) t=0.; }
    put(c,t,id); }`,
  // Flying through the last four seconds of the song. Each ring kept the shape of its moment.
  tunnel: `void main(){ vec2 p=vP-vec2(.26*sin(uS*.31),.17*cos(uS*.23)); float r=length(p), a=atan(p.y,p.x)/TAU; float z=.5/max(r,.004), age=clamp(z*.3,0.,3.6); float s=soft(mir(a*2.+.25),age); r*=1.+.42*s-.16; z=.5/max(r,.004); float run=z*4.2+uS*1.6+uBeat*.5; float tw=a+z*.035*sin(uS*.2)+.015*uS; float ring=floor(run), f=fract(run), sec=floor(tw*16.), chk=mod(ring,6.)<1.?mod(sec,2.):0.; float m=mod(mod(ring,2.)+chk,2.);
    float w=mod(floor(ring*.5),4.); vec3 c=m<1.?mix(DARK,INK,.35):w<1.?ACCENT:w<2.?MAIN:w<3.?POP:FIELD; float t=m<1.?mix(.62,.2,smoothstep(1.,5.,z)):clamp(1.12-z*.17,0.,1.), id=mod(ring,2.)*2.+chk; if(m>.5&&f>.72) t*=.5; if(m>.5&&soft(mir(a*2.+.25),age)>.62&&z<5.) t=2.; if(m<.5&&abs(fract(tw*32.)-.5)>.485-.006*z) { c=FIELD; t=.8; }
    if(z>5.5){ c=INK; t=0.; id=0.; } put(c,t,id); }`,
  // A vibrating plate. One pair of modes for each note of the scale, weighted by the chord that is sounding.
  plate: `void main(){ vec2 p=vP*(1.02+.05*uKick); p=rot(.785*step(.5,fract(uSeed*.37)))*p; float v=0.,sum=.001; for(int i=0;i<12;i++){ float n=float(1+i%5)+1., m=float(2+(i*7)%6)+float(i/5); if(abs(n-m)<.5) m+=2.; float w=uChroma[i]; w*=w; vec2 q=p*1.35; v+=w*(cos(n*q.x*1.6)*cos(m*q.y*1.6)-cos(m*q.x*1.6)*cos(n*q.y*1.6)); sum+=w; } v/=sum*.75; float g=abs(v); float w=.1+.1*uBass; 
    vec3 c=v>0.?MAIN:DARK; float t=v>0.?mix(.4,1.,smoothstep(.1,1.1,g)):mix(.85,.3,smoothstep(.1,1.,g)); float id=v>0.?1.:0.; float k=g*6.-uS*.35; if(fract(k)<.16) c=mix(c,v>0.?POP:FIELD,.85); 
    if(g<w){ c=mix(PAPER,ACCENT,step(w*.5,g)); t=g<w*.5?1.:.95; id=g<w*.5?3.:2.; } put(c,t,id); }`,
  // Kirby dots: black circles crowding around energy.
  krackle: `float ridge(vec2 p){ vec2 q=rot(.5)*p; return q.y+.5*(fbm(p*1.1+vec2(uS*.05,uSeed))-.5)+.12*sin(q.x*2.+uS*.4); }
void main(){ vec2 p=vP; vec2 q=rot(.5)*p; float line=ridge(p), band=abs(line); vec2 slope=vec2(ridge(p+vec2(.03,0.))-line,ridge(p+vec2(0.,.03))-line)/.03; float x=clamp(q.x/uAsp*.4+.5,0.,1.); float e=spec(x,0.), hot=.16+.62*e*e+.1*uKick; float u=band/hot; 
    vec3 c=u<.35?PAPER:u<.75?ACCENT:u<1.2?POP:u<2.?MAIN:mix(mix(FIELD,MAIN,.3),DARK,smoothstep(2.2,6.5,u)); float t=u<.35?2.:u<2.?1.-.25*fract(u*1.6):mix(1.,.45,smoothstep(2.,6.,u)), id=u<.35?1.:u<.75?2.:u<1.2?3.:u<2.?4.:0.;
    float k=9.; for(int s=0;s<3;s++){ float sc=s==0?4.5:s==1?8.:14.; vec2 g=p*sc+float(s)*7.3, i=floor(g); for(int y=-1;y<=1;y++) for(int xx=-1;xx<=1;xx++){ vec2 o=i+vec2(xx,y), h=h22(o+uSeed); vec2 cc=o+.2+.6*h; vec2 w=(cc-float(s)*7.3)/sc; float b=abs(line+dot(slope,w-p))/hot; float want=exp(-pow((b-2.)/.75,2.))+.75*exp(-pow((b-3.8)/1.1,2.)); float R=.52*want*(.55+.6*h.x)*(1.+.35*uKick); k=min(k,(length(g-cc)-R)/sc); } }
    if(k<0.){ c=INK; t=0.; id=5.; } else if(u>2.){ float st=step(.992,h21(floor(p*46.)+uSeed)); if(st>.5){ c=PAPER; t=2.; } } put(c,t,id); }`,
  // A halo behind the hero: its rim is the waveform, its echoes are the last few beats.
  disc: `void main(){ vec2 p=vP-vec2(0.,.1); float r=length(p), a=atan(p.x,p.y)/TAU; float w=(wave(mir(a)*.5,0)*.05+wave(mir(a),1)*.028)*(.3+uEnergy), R=.66+.12*uBass; float d=r-R-w; vec3 c=mix(DARK,FIELD,smoothstep(1.7,.3,r)); float t=mix(1.,.3,smoothstep(.5,2.1,r)),id=0.;
    float e=fract(uBeat), er=R+.05+e*1.5; for(int i=0;i<4;i++){ float q=er-R+float(i)*1.5; } float k=(r-R)/.34-e, ring=floor(k); if(d>0.){ float s=spec(clamp((r-R)/1.2,0.,1.),0.); if(mod(ring+floor(uBeat),2.)<1.) c=mix(c,DARK,.55); if(fract(k)>.9) { c=MAIN; t=.9; } id=1.+mod(ring,2.); }
    if(d<0.){ c=mix(ACCENT,POP,smoothstep(.3,-1.1,p.y+.1)); t=mix(.5,1.,smoothstep(-.75,.35,p.y)); id=4.; float b=p.y; if(b<0.&&fract(b*13.+uS*.25)<smoothstep(0.,-.7,b)*.85) { c=mix(DARK,FIELD,.5); id=5.; t=.8; } } put(c,t,id); }`,
  // The eye. Iris fibres are the spectrum, the pupil opens with the bass.
  eye: `void main(){ vec2 p=rot(-.1)*vP/vec2(1.08,1.); float o=max(0.,1.-uBlink), w=1.55, x=p.x/w; float up=.74*o*sqrt(max(0.,1.-x*x))*(1.+.25*x), dn=-.62*o*sqrt(max(0.,1.-x*x))*(1.-.3*x); vec3 c=SKIN; float t=.9,id=0.; bool in_=p.y<up&&p.y>dn&&abs(x)<1.;
    if(!in_){ float d=p.y>0.?p.y-up:dn-p.y; if(abs(x)>1.) d=length(vec2((abs(x)-1.)*w,p.y)); float k=d*7.-.3*sin(p.x*2.); t=mix(1.,.28,smoothstep(.0,1.,d)); c=mix(SKIN,DARK,smoothstep(.25,1.3,d)); if(d<.075+.05*(p.y>0.?1.:0.)) { c=INK; t=0.; } else if(fract(k)<.13*(1.-smoothstep(.3,1.,d))) t=0.; id=1.; vec2 g=p*7.; vec2 h=h22(floor(g)+uSeed); if(length(fract(g)-.5-(h-.5)*.4)<.32*h.x*smoothstep(.3,1.1,d)) { c=mix(POP,INK,.2); id=2.; } }
    else { c=PAPER; t=clamp(1.25-1.3*abs(p.y-.02)-max(0.,p.y)*.5,.3,1.); id=3.; vec2 q=p-uLook*vec2(.42,.14)-vec2(0.,.02); float r=length(q), a=atan(q.y,q.x)/TAU, R=.56; if(r<R){ float n=72., k=floor(a*n), s=spec(mir((k+.5)/n+.25),0.), pu=.13+.2*uBass+.04*uKick; float f=abs(fract(a*n)-.5)*2.; float l=pu+(R-pu)*(.18+.86*s); id=4.; c=r<l?(mod(k,2.)<1.?ACCENT:mix(ACCENT,PAPER,.35)):MAIN; t=r<l?1.:.75-.35*smoothstep(l,R,r); if(r<l&&f>.86) c=POP; if(r>R-.055) { c=INK; t=0.; } if(r<pu){ c=INK; t=0.; } else if(r<pu+.03) { c=POP; t=2.; } float rk=(r-pu)/(R-pu); if(length(q-vec2(-.2,.24))<.1||length(q-vec2(.19,-.2))<.045){ c=PAPER; t=1.; id=5.; } } else { float v=vnoise(vec2(atan(p.y,p.x)*9.,r*3.+uSeed)); if(abs(v-.5)<.022&&r>.72) { c=POP; t=.8; } } if(p.y>up-.11) t*=.3; }
    put(c,t,id); }`,
  // The grin. Its bite is the equalizer.
  grin: `void main(){ vec2 p=vP; float w=uAsp*.9, x=p.x/w; float bend=.34*x*x-.06; float y=p.y-bend; float h=(.16+.5*uVoice+.12*uKick)*pow(max(0.,1.-pow(abs(x),2.6)),.6); vec3 c=SKIN; float t=.9,id=0.; float d=abs(y)-h; if(abs(x)>1.) d=length(vec2((abs(x)-1.)*w,max(0.,abs(y))));
    if(d>0.){ t=mix(1.,.22,smoothstep(.12,.95,d)); c=mix(SKIN,DARK,smoothstep(.2,1.1,d)); id=1.; if(d<.055){ c=INK; t=0.; } else if(d<.16){ c=POP; t=y>0.?1.:.5; id=2.; if(y>0.&&abs(x+.22)<.17&&abs(d-.1)<.02) c=PAPER; } else if(fract(d*5.)<.12*(1.-smoothstep(.3,.8,d))) t=0.; vec2 g=p*6.; vec2 hh=h22(floor(g)+uSeed); if(d>.3&&length(fract(g)-.5)<.36*hh.x*smoothstep(.3,.9,d)) { c=INK; t=0.; } }
    else { float n=18., i=floor((x*.5+.5)*n), f=fract((x*.5+.5)*n), s=spec((i+.5)/n,0.); float cut=-1.+2.*(.12+.76*s); float yy=y/max(h,.001); id=3.; float g=.035/ max(h,.05); c=DARK*.3; t=0.; if(abs(f-.5)<.47){ float cr=smoothstep(.0,.25,.47-abs(f-.5)); if(yy<cut-g*2.){ c=mix(ACCENT,PAPER,smoothstep(-1.,1.,yy)); t=1.+.6*step(.55,s); id=4.+mod(i,2.); if(f<.16) t=.55; } else if(yy>cut+g*2.){ c=PAPER; t=mix(.6,1.,cr); id=4.+mod(i,2.); if(f>.84) t=.45; } } }
    put(c,t,id); }`,
  // Ink in water, for music without a grid.
  wash: `void main(){ vec2 uv=vec2(vP.x/uAsp,vP.y)*.5+.5; vec4 d=texture(uInk,uv); vec2 e=vec2(1./320.,0.); vec3 c=PAPER; float t=1.,id=0.; float a=d.x,b=d.y,k=d.z; float gx=texture(uInk,uv+e.xy).x+texture(uInk,uv+e.xy).y+texture(uInk,uv+e.xy).z-a-b-k; c=mix(c,mix(PAPER,MAIN,.92),smoothstep(.1,.5,a)); c=mix(c,ACCENT,smoothstep(.12,.55,b)*.92); float m=max(max(a,b),k); t=1.-.55*smoothstep(.3,1.3,a+b)-.0; c=mix(c,DARK,smoothstep(.2,.8,k)); t-=.5*smoothstep(.3,1.1,k); t-=clamp(gx*2.2,-.3,.35); id=a>.3?1.:0.; id=b>.33?2.:id; id=k>.42?3.:id;
    float y=vP.y+.9, l=0.; for(int j=0;j<3;j++){ float ly=-.62-.09*float(j)+wave(uv.x,j)*.07*(.3+uEnergy); l=max(l,smoothstep(.007,.0,abs(vP.y-ly)-.002)); } if(l>.5) t=0.; put(c,t,id); }`,
};
export const BACKS = Object.fromEntries(Object.entries(BODY).map(([k, v]) => [k, HEAD + v]));

// The dye that `wash` looks at: carried by a curl field, fed by notes.
export const DYE = `${DECK}
in vec2 vUv; uniform sampler2D uOld; uniform float uDt,uChroma[12]; uniform vec4 uDrop[4]; uniform vec2 uPush; out vec4 o;
float psi(vec2 p){ return fbm(p*2.2+vec2(uS*.06,-uS*.04))+.45*fbm(p*5.1-vec2(uS*.08,0.)); }
void main(){ vec2 asp=vec2(1.6,1.), p=vUv*asp; float e=.012; vec2 v=vec2(psi(p+vec2(0,e))-psi(p-vec2(0,e)),psi(p-vec2(e,0))-psi(p+vec2(e,0)))/(2.*e); v=v*(.05+.1*uEnergy)+vec2(.012,-.01); vec4 c=texture(uOld,vUv-v*uDt/asp); vec2 px=1./vec2(textureSize(uOld,0)); vec4 b=(texture(uOld,vUv-v*uDt/asp+px*vec2(1,0))+texture(uOld,vUv-v*uDt/asp-px*vec2(1,0))+texture(uOld,vUv-v*uDt/asp+px*vec2(0,1))+texture(uOld,vUv-v*uDt/asp-px*vec2(0,1)))*.25; c=mix(c,b,.03)*exp(-uDt*.11);
  for(int i=0;i<4;i++){ vec2 q=p-uDrop[i].xy*asp; float r=length(q)*(1.+.5*vnoise(q*22.+float(i)*3.)); float g=uDrop[i].z*smoothstep(.12,.0,r)*uDt*14.; int k=int(uDrop[i].w); if(k==0) c.x+=g; else if(k==1) c.y+=g; else c.z+=g; } o=min(c,1.6); }`;
