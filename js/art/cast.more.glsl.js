// Paint for the other characters. Same contract as the alien: flat colour, light, id.
import { DECK } from './cast.glsl.js';

export const TROUPE_F = `${DECK}
in vec3 vR,vN,vW; in float vZ; flat in float vI; uniform int uPart,uWho; uniform vec3 uEye,uKey; uniform mat4 uView; uniform float uBlink,uMouth,uThird,uJoy,uId; uniform vec2 uLook;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
vec3 c; float t,ink,gl,id;
float almond(vec2 p,float w,float h){ p=abs(p); float r=(w*w+h*h)/(2.*h); return length(p+vec2(0.,r-h))-r; }
float seg(vec3 p,vec3 a,vec3 b){ p-=a; b-=a; return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.)); }
// Teeth: the lower row is the equalizer.
bool teeth(vec2 p,float w,float h,float n,vec3 lo,vec3 up){ float x=p.x/w; float dm=max(abs(p.y)-h*sqrt(max(0.,1.-x*x*.8)),abs(p.x)-w); if(dm>.02) return false; if(dm>0.){ ink=1.; return true; } h*=sqrt(max(0.,1.-x*x*.8)); float i=floor((x*.5+.5)*n), s=spec((i+.5)/n,0.), f=fract((x*.5+.5)*n), y=(p.y+h)/(2.*h+1e-4); c=INK; t=.3; ink=0.; if(abs(f-.5)<.42){ float k=.2+.62*s; if(y<k-.05){ c=mix(lo,PAPER,smoothstep(.1,.9,y)); gl=.8; t=1.; } else if(y>k+.05){ c=up; t=1.; } } return true; }

void bones(vec3 r,float ax){
  if(uPart==0){ bool arm=ax>.62&&r.y>2.4; float axis=abs(r.y-(3.76-(ax-.5)*.465));
    if(arm&&ax>2.16){ c=PAPER; id=2.; if(abs(fract(ax*8.)-.5)<.11&&ax>2.44) ink=1.; }
    else if(arm&&ax>2.){ c=ACCENT; id=3.; }
    else if(r.y>2.36&&(arm||r.y>2.42||ax>.5)){ c=mix(DARK,INK,.45); if(r.y<2.6&&!arm){ c=ACCENT; id=3.; ink=.5*step(.72,fract(atan(r.z,r.x)*7.)); }
      else if(arm){ float k=min(abs(ax-1.36),min(abs(ax-.72),abs(ax-1.94))); if(r.z>-.02&&axis<.05+.05*smoothstep(.16,.04,k)&&k>.03) { c=PAPER; id=6.; } }
      else if(r.z>.08&&r.y<3.72&&r.y>2.68){ float y=r.y+.28*ax*ax*1.6, b=(y-2.72)*5.6, f=fract(b); float s=spec(clamp(floor(b)/6.,0.,1.),0.); if(ax<.034||(f<.5&&ax<.17+.2*smoothstep(2.6,3.4,r.y)&&r.y>2.86)){ c=s>.62?ACCENT:PAPER; id=6.; t=max(t,.75); if(s>.62) gl=.6; } }
      if(r.y>3.92&&length(r.xz-vec2(0.,-.02))<.22){ c=INK; t=.1; } }
    else if(r.y<.52){ id=4.; c=r.y<.1?PAPER:MAIN; if(r.y>.1&&r.y<.135) ink=1.; if(r.z>.02&&r.z<.34&&abs(ax-.34)<.09&&fract(r.z*13.)<.35) c=PAPER; }
    else { c=mix(DARK,INK,.6); id=5.; float k=min(abs(r.y-1.36),min(abs(r.y-2.2),abs(r.y-.62))); if(r.z>.05&&abs(ax-.3)<.05+.045*smoothstep(.16,.04,k)&&k>.03&&r.y<2.24) { c=PAPER; id=6.; } }
  } else if(uPart==1){ c=PAPER; id=6.; if(r.y<.0) { c=INK; t=.05; }
    vec2 e=vec2(ax,r.y)-vec2(.235,.73); float de=length(e*vec2(1.,1.06+.25*sign(e.y)*e.x*4.))-.158; float open=1.-uBlink;
    if(r.z>.15&&de<0.){ c=INK; t=.12; float sg=sign(r.x); vec2 q=vec2(e.x*sg,e.y)-uLook*.045; float rr=length(q*vec2(1.,1./max(.12,open))), R=.045+.05*uBass; if(rr<R){ c=ACCENT; gl=.9; } else if(rr<R+.026&&uThird>.35){ c=POP; gl=.7; } }
    else if(r.z>.3&&length((vec2(ax,r.y)-vec2(.03,.5))*vec2(1.5,1.))<.075+.03*step(r.y,.5)*0.){ c=INK; t=.1; }
    else if(r.z>.18&&ax<.31&&teeth(vec2(r.x,r.y-.31-.12*r.x*r.x),.29,.075+.07*uMouth,11.,ACCENT,PAPER)){}
    else { float cr=abs(r.x-.16-.05*sin(r.y*17.)-.03*sin(r.y*41.)); if(r.y>.98&&cr<.011) ink=1.; if(r.z<.2&&ax>.4&&r.y>.6&&r.y<.95) t*=.6; }
  } else { c=MAIN; id=7.; if(ax>.72){ float q=length(r.yz-vec2(.7,0.)); c=q<.09?PAPER:q<.18+.05*uBass?POP:INK; if(q>.09&&q<.18+.05*uBass) gl=.5; if(q>.235) c=MAIN; } else if(ax>.52&&r.y<1.05&&ax<.6) c=INK; }
}

// What is on tonight: a face, a scope, bars, a test card. Static when the song holds its breath.
void screen_(vec2 q){ float sc=step(.24,fract(q.y*13.)), ch=mod(floor(uBeat/8.),4.); vec3 bg=mix(INK,DARK,.6); c=bg; t=.35; gl=0.; vec3 on=ACCENT; float hit=0.; float roll=fract(uT*.3)*2.6-1.3; if(uTens>.42){ float n=h21(floor(q*vec2(24.,17.))+floor(uT*24.)); c=n>.55?PAPER:n>.3?FIELD:INK; gl=n>.3?.8:0.; return; }
  if(ch<.5||uEnergy<.2){ float o=max(.06,1.-uBlink); vec2 e=vec2(abs(q.x)-.42,(q.y-.22-uLook.y*.12)); e.x=abs(q.x-uLook.x*.14)-.4; vec2 b=abs(e)-vec2(.12,.27*o); hit=step(max(b.x,b.y),0.); float w=wave(q.x*.4+.5,1)*(.12+.3*uMouth), y=-.45+.16*uJoy*(q.x*q.x*4.-.4)+w; hit=max(hit,step(abs(q.y-y),.075)*step(abs(q.x),.52)); on=hit>.5&&q.y>0.?PAPER:ACCENT; }
  else if(ch<1.5){ float a=atan(q.y,q.x)/TAU, w=wave(abs(a)*2.,1)*.25+wave(abs(a)*2.,0)*.2; hit=step(abs(length(q*vec2(1.2,1.))-.55-w),.07); on=POP; hit=max(hit,step(length(q*vec2(1.2,1.)),.12+.18*uKick)); }
  else if(ch<2.5){ float n=10., i=floor((q.x*.5+.5)*n), s=spec((i+.5)/n,0.); hit=step(q.y*.5+.5,.08+.85*s)*step(.16,fract((q.x*.5+.5)*n))*step(.2,fract(q.y*7.)); on=q.y>.35?POP:q.y>-.2?ACCENT:MAIN; }
  else { float i=floor((q.x*.5+.5)*6.+uT*.5); float k=mod(i,6.); on=k<1.?PAPER:k<2.?ACCENT:k<3.?FIELD:k<4.?POP:k<5.?MAIN:SKIN; hit=1.; if(q.y<-.55){ on=mod(i,2.)<1.?INK:PAPER; } if(length(q*vec2(1.3,1.))<.42){ on=length(q*vec2(1.3,1.))<.36-.1*uKick?DARK:PAPER; } }
  if(hit>.5){ c=on*mix(.72,1.,sc); gl=.8; } if(abs(q.y-roll)<.05) { c=mix(c,PAPER,.45); gl=.6; } }

void channel(vec3 r,float ax){
  if(uPart==0){ bool arm=ax>.62&&r.y>2.4;
    if(arm&&ax>2.16){ c=PAPER; id=2.; } else if(arm&&ax>2.04){ c=PAPER; id=3.; } else if(arm&&ax>1.98){ c=ACCENT; id=2.; gl=.4; }
    else if(r.y>2.36&&(arm||r.y>2.42||ax>.5)){ c=MAIN; id=1.; if(!arm&&r.z>.05&&r.y>2.95){ float v=(r.y-2.95)*.27; if(ax<v){ c=PAPER; id=6.; if(ax<.05+.05*smoothstep(3.8,3.,r.y)){ float b=floor((r.y-2.9)*9.); c=mod(b,2.)<1.?ACCENT:POP; if(spec(clamp(b/9.,0.,1.),0.)>.55) gl=.6; id=3.; } } else if(ax<v+.1){ c=mix(MAIN,INK,.45); id=5.; } } else if(!arm&&r.z>.1&&length(vec2(r.x-.0,r.y-2.78))<.035) { c=PAPER; } if(!arm&&r.z>.1&&abs(r.x-.3)<.09&&abs(r.y-3.38)<.03) { c=POP; } }
    else if(r.y<.52){ id=4.; c=r.y<.09?PAPER:(r.z>.18||r.y<.2?INK:PAPER); t=c==INK?.5:t; if(r.y>.09&&r.y<.12) ink=1.; }
    else { c=mix(MAIN,INK,.42); id=5.; if(abs(ax-.33)<.02&&r.z>.1) t*=.5; }
  } else if(uPart==1){ c=ACCENT; id=6.; vec2 q=(r.xy-vec2(0.,.74))/vec2(.6,.43); vec2 a=abs(q); float rr=length(max(a-.78,0.))/.22; bool in_=max(a.x,a.y)<1.&&rr<1.;
    if(r.y<.14) { c=INK; t=.2; } else if(r.z>.3&&in_){ id=2.; screen_(q*1.04); } else if(r.z>.3&&max(a.x,a.y)<1.13){ c=INK; t=.2; id=3.; } else if(r.z<-.35){ c=DARK; id=5.; if(fract(r.y*9.)<.4&&ax<.4&&r.z<-.55) ink=1.; } else if(r.y>1.24&&fract(ax*11.)<.35&&ax<.45&&r.z<.2&&r.z>-.3) ink=1.;
  } else { c=INK; t=.5; id=7.; if(ax>.9) { c=POP; t=max(t,.8); } if(r.y>1.2){ c=PAPER; t=.9; } }
}

void cosmo(vec3 r,float ax){
  if(uPart==0){ bool arm=ax>.62&&r.y>2.4; c=PAPER; id=1.; float d=dot(vec2(ax,r.y)-vec2(.5,3.76),vec2(.9067,-.4217));
    if(r.z<-.4&&ax<.5&&r.y>2.5){ c=mix(FIELD,PAPER,.2); id=5.; if(abs(ax-.2)<.022||abs(r.y-3.3)<.022) ink=1.; if(length(vec2(ax-.33,r.y-3.55))<.06){ c=POP; gl=uKick>.4?.9:0.; } }
    else if(arm){ if(d>1.86){ c=MAIN; id=2.; } else if(abs(d-1.71)<.075||abs(d-.52)<.075){ c=ACCENT; id=3.; } else if(d>.62&&d<.76) c=MAIN; else if(d<.36&&d>.05&&length(vec2(d-.2,r.z))<.11&&r.y>3.7) c=POP; else if(d>.76&&d<1.6&&fract(d*9.)<.14) t*=.55; }
    else if(r.y<.52){ id=4.; c=r.y<.12?INK:MAIN; if(r.y>.3) { c=ACCENT; id=3.; } }
    else if(r.y<2.36){ float k=r.y; if(abs(k-1.82)<.08||abs(k-.62)<.07){ c=ACCENT; id=3.; } else if(k>1.12&&k<1.62&&fract(k*8.)<.16) t*=.55; else if(ax>.52) c=MAIN; }
    else { if(abs(r.y-2.52)<.07){ c=MAIN; id=3.; } if(r.z>.42&&ax<.3&&abs(r.y-3.28)<.21){ id=6.; vec2 q=vec2(r.x/.24,(r.y-3.28)/.15); c=DARK; t=.8; if(max(abs(q.x),abs(q.y))<1.){ c=INK; float i=floor((q.x*.5+.5)*7.), s=spec((i+.5)/7.,0.); if(fract((q.x*.5+.5)*7.)>.2&&q.y*.5+.5<.1+.85*s){ c=mod(i,3.)<1.?ACCENT:mod(i,3.)<2.?POP:SKIN; gl=.8; } } } }
  } else if(uPart==1){ c=PAPER; id=6.; vec2 q=(r.xy-vec2(0.,.74))/vec2(.6,.47); float k=length(q);
    if(r.y<.13){ c=ACCENT; id=3.; if(fract(atan(r.z,r.x)*4.)<.3) c=INK; } else if(r.z>0.&&k<1.){ id=2.; float y=q.y; c=mix(DARK,INK,smoothstep(-.6,.7,y)); t=.55; float hz=-.12+.16*q.x*q.x; float i=floor((q.x*.5+.5)*22.), s=spec(abs((i+.5)/22.*2.-1.),0.); if(y<hz){ c=y>hz-.05?PAPER:mix(MAIN,FIELD,smoothstep(hz,-1.,y)); t=.9; if(y>hz-.05) gl=.6; if(fract((y-hz)*7.)<.2) c=INK; } else if(y<hz+.05+.75*s*s&&fract((q.x*.5+.5)*22.)>.22){ c=mix(ACCENT,POP,smoothstep(0.,.6,y-hz)); gl=.8; }
      vec2 e=vec2(abs(q.x-uLook.x*.1)-.3,q.y-.38-uLook.y*.08); float o=max(.1,1.-uBlink); if(length(e*vec2(1.,1./o))<.115+.03*uThird){ c=PAPER; gl=1.; }
      vec2 g=rot(.7)*q; if(abs(g.y-.72)<.035&&abs(g.x)<.34||(abs(g.y-.82)<.02&&abs(g.x)<.2)){ c=PAPER; t=1.; gl=0.; id=5.; } }
    else if(r.z>-.05&&k<1.2){ c=ACCENT; id=3.; } else if(abs(r.x)<.09&&r.y>.9&&r.z<.35){ c=MAIN; id=7.; }
  } else { c=ACCENT; id=7.; if(r.y>1.3&&r.z>-.0){ c=PAPER; gl=.7; } else if(ax>.86) { c=length(r.yz-vec2(.72,-.05))<.12?POP:INK; } }
}

void grim(vec3 r,float ax){
  float fur=step(.62,vnoise(r.xy*vec2(26.,9.)+r.z*7.));
  if(uPart==0){ bool arm=ax>.62&&r.y>2.4; c=SKIN; id=2.;
    if(arm&&ax>2.16){ c=mix(SKIN,DARK,.35); if(ax>2.7) { c=PAPER; id=6.; } }
    else if(arm&&ax>.98){ if(fur>.5) t*=.45; if(abs(ax-1.98)<.07) { c=ACCENT; id=3.; t=max(t,.6); if(fract(atan(r.z,r.y-3.05)*2.5)<.4) c=PAPER; } }
    else if(r.y>2.36&&(arm||r.y>2.42||ax>.5)){ c=MAIN; id=1.; if(r.y<2.6&&!arm){ c=INK; id=3.; if(ax<.12&&r.z>0.){ c=ACCENT; t=1.; gl=uKick>.5?.7:0.; } } else if(r.z>0.&&ax<.07+.2*smoothstep(2.7,3.7,r.y)){ c=mix(SKIN,PAPER,.45); id=6.; if(fur>.5) t*=.5; } else if(r.z>0.&&!arm&&abs(ax-.4)<.05&&fract(r.y*5.)<.45) c=ACCENT; else if(r.z<-.1&&!arm){ vec2 q=(r.xy-vec2(0.,3.2)); float w=length(q)-.24; if(abs(w)<.035||(abs(rot(uT*.4)*q).x<.03&&w<0.)) c=ACCENT; } }
    else if(r.y<.52){ id=4.; c=r.z>.42?PAPER:mix(SKIN,DARK,.4); if(r.z>.42&&fract(ax*9.)<.25) ink=1.; if(r.y<.08) c=INK; }
    else { c=mix(DARK,INK,.2); id=5.; if(r.y<1.05){ c=mix(SKIN,DARK,.15); id=2.; if(fur>.5) t*=.5; } else if(r.y<1.14&&fract(ax*11.+r.z*9.)<.5) c=INK; if(r.z>.1&&length(vec2(r.x-.32,r.y-1.5))<.12){ c=POP; if(fract((r.x+r.y)*14.)<.3) ink=.5; } }
  } else if(uPart==1){ c=SKIN; id=6.; float horn=min(seg(vec3(ax,r.y,r.z),vec3(.36,1.18,.02),vec3(.72,1.5,-.02)),min(seg(vec3(ax,r.y,r.z),vec3(.72,1.5,-.02),vec3(.86,1.92,.12)),seg(vec3(ax,r.y,r.z),vec3(.86,1.92,.12),vec3(.74,2.28,.3))));
    if(horn<.2&&r.y>1.26-.2*(ax-.36)&&ax>.24){ float k=r.y*5.+ax*2.; id=3.; float s=spec(clamp((r.y-1.25)*.95,0.,1.),0.); c=fract(k)<.3?INK:mix(PAPER,ACCENT,smoothstep(1.7,2.3,r.y)); if(fract(k)>=.3&&s>.6) { c=ACCENT; gl=.6; } }
    else if(seg(vec3(ax,r.y,r.z),vec3(.24,.3,.62),vec3(.27,.56,.72))<.075&&r.y<.6){ c=PAPER; t=max(t,.8); id=2.; }
    else if(ax>.7&&r.y<1.15&&r.y>.6){ if(r.z>-.12) c=POP; } else {
      if(r.z<.35&&fur>.5) t*=.5; float mz=length((r.xy-vec2(0.,.4))/vec2(.46,.3)); if(r.z>.32&&mz<1.){ c=mix(SKIN,PAPER,.55); id=5.; }
      if(r.z>.3){ vec2 e=rot(-.38)*(vec2(ax,r.y)-vec2(.27,.79)); float h=.1*max(.0,1.-uBlink)*(1.+.3*uJoy), de=almond(e,.19,max(h,.012)); if(de<.024){ ink=1.; if(de<0.&&h>.02){ ink=0.; float sg=sign(r.x); vec2 q=vec2((ax-.27)*sg,r.y-.79)-uLook*vec2(.06,.02); c=abs(q.x)<.018+.05*uBass*(1.-abs(q.y)*8.)?INK:length(q)<.1?ACCENT:PAPER; gl=1.; t=1.; if(c==INK) gl=0.; } }
        if(length((vec2(ax,r.y)-vec2(0.,.62))*vec2(.75,1.))<.075-.3*max(0.,.62-r.y)){ c=INK; t=.4; if(length(r.xy-vec2(-.04,.65))<.02) { c=PAPER; t=1.; } } else if(teeth(vec2(r.x,r.y-.37-.28*r.x*r.x),.33,.02+.115*uMouth,13.,POP,PAPER)){} }
      if(r.y<.02){ c=mix(SKIN,DARK,.3); } }
  } else { c=ACCENT; id=7.; float q=length(r.yz-vec2(.7,0.)); if(ax>.86){ c=q<.09?PAPER:q<.18+.05*uBass?POP:INK; if(q>.09&&q<.18+.05*uBass) gl=.5; if(q>.235) c=ACCENT; } }
}

void main(){
  vec3 n=normalize(vN), v=normalize(uEye-vW), r=vR, k=normalize(uKey); c=MAIN; id=1.; ink=0.; gl=0.; float ax=abs(r.x);
  float d=dot(n,k); t=clamp(.52+.55*d,0.,1.); float rim=smoothstep(.62,.9,1.-max(dot(n,v),0.))*smoothstep(-.1,.7,dot(n,normalize(vec3(-k.x*1.2,.25,-.7))));
  if(uWho==1) bones(r,ax); else if(uWho==2) channel(r,ax); else if(uWho==3) cosmo(r,ax); else grim(r,ax);
  if(vI>.5){ float far=smoothstep(12.,38.,vZ); c=mix(c,mix(DARK,INK,.35),.35+.6*far); if(gl>.3) c=mix(ACCENT,c,.3); t*=1.-.4*far; }
  if(gl<.3){ c=mix(c,mix(PAPER,ACCENT,.35),rim*.85); t=max(t,rim*.95); } if(ink>.7){ c=INK; t=0.; } else if(ink>.3) t*=.55; else if(gl>.3) t=2.+gl;
  oA=vec4(c,t>1.?1.:t*.94); oB=vec4((mat3(uView)*n).xy,vZ,uId+id*.125+(vI>.5?1.5*mod(vI,4.):0.));
}`;

export const HAIR_F = `${DECK}
in vec3 vN,vW; in vec2 vP; in float vZ; flat in float vK; uniform int uWho; uniform vec3 uEye,uKey; uniform mat4 uView; uniform float uId; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void main(){ vec3 n=normalize(vN),v=normalize(uEye-vW),k=normalize(uKey); float t=clamp(.5+.55*dot(n,k),0.,1.), rim=smoothstep(.6,.9,1.-max(dot(n,v),0.)); vec3 c; bool lit=false;
  if(uWho==1){ c=vP.y>.72?PAPER:vP.y>.36?ACCENT:POP; lit=vP.y>.72; }
  else if(uWho==2){ c=vP.y>.93?POP:mix(PAPER,INK,.25); lit=vP.y>.93; }
  else if(uWho==3){ c=fract(vP.y*13.)<.5?MAIN:PAPER; float g=fract(uBeat-vP.y*1.2); if(abs(g-.5)<.09){ c=ACCENT; lit=true; } }
  else { c=mix(SKIN,DARK,smoothstep(.2,1.,vP.y)*.75); if(fract(vP.x*5.+vP.y*3.)<.25) t*=.4; if(vK<.5&&vP.y>.82) c=ACCENT; }
  if(!lit) c=mix(c,ACCENT,rim*.35); oA=vec4(c,lit?1.:max(t,rim*.8)*.94); oB=vec4((mat3(uView)*n).xy,vZ,uId+1.+.125*mod(vK,4.)); }`;
