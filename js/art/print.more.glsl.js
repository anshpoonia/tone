// Eight more ways to print the same drawing. The line work is shared with the first press.
import { PRINT_F } from './print.glsl.js';
const TOP = PRINT_F.slice(0, PRINT_F.indexOf('void main(){'));

export const PRINT2_F = `${TOP}
float b2(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); }
float bayer(vec2 a){ return b2(a*.5)*.25+b2(a)+.03; }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
void main(){
  vec2 px=gl_FragCoord.xy, raw=px; float cell=1.; if(uStyle==11){ cell=max(3.,floor(uDot*.5)); px=(floor(px/cell)+.5)*cell; }
  vec2 wob=(vec2(vnoise(px*.011+uBoil*7.3),vnoise(px*.011-uBoil*5.1+40.))-.5)*uWob*2.; vec2 q=px+wob; vec4 b=B(q); bool hero=b.z<50.;
  float lw=uLine*(.62+.85*vnoise(px*.007+uBoil*.37))*(hero?1.2:.85), e=0., thin=0., halo=0.; if(uStyle==11) lw=cell*.8; vec3 nb=vec3(0.); float nbl=-1.;
  for(int i=0;i<12;i++){ float a=(float(i)+.5)*.5235988; vec2 u=vec2(cos(a),sin(a)); vec4 s=B(q+u*lw); float df=abs(s.w-b.w)>.06?1.:0.; if(min(s.z,b.z)<50.&&abs(s.z-b.z)>.05*min(s.z,b.z)+.1) df=1.; e+=df; if(df<.5&&length(s.xy-b.xy)>.62) thin+=1.; if(uStyle==9&&df>.5&&i%3==0){ vec4 z=A(q+u*lw*1.7); float l=lum(z.rgb)+.5*(max(z.r,max(z.g,z.b))-min(z.r,min(z.g,z.b))); if(l>nbl){ nbl=l; nb=z.rgb; } } }
  if(!hero&&uHalo>0.) for(int i=0;i<10;i++){ float a=float(i)*.6283185; vec4 s=B(q+vec2(cos(a),sin(a))*uHalo); halo+=s.z<50.&&s.z>3.5?1.:0.; }
  float ink=smoothstep(.6,2.6,e); ink=max(ink,smoothstep(1.5,4.,thin)*.85);
  vec2 slip=uSlip*(hero?.45:1.); vec4 m=A(q); vec3 c=vec3(A(q+slip).r,m.g,A(q-slip).b); float t=m.a>.97?2.:m.a/.94, glow=t>1.5?1.:0., k=glow>.5?0.:1.-t; if(m.a<.01){ c=INK; k=1.; } bool gut=b.w<.5; if(gut) k=0.;
  vec3 shade=mix(c*c*.5,DARK*.75,.4), lit=min(vec3(1.),mix(c,PAPER,.55)+.05); vec3 line=INK; float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
  if(uStyle==4){ // manga: one black, one grey made of dots, and nothing else
    float d=1.-lum(c)*mix(1.,.32,smoothstep(.2,1.,k)); if(gut) d=0.; float dk=step(.8,d); float g=dots(px,.785,uDot*.72,smoothstep(.1,.95,d)*.8); if(!hero) g=mix(g,dots(px,.785,uDot*1.05,smoothstep(.05,.9,d)*.75),.0+step(.5,vnoise(vec2(b.w*3.,1.)))); c=mix(PAPER,INK,max(dk,g)); if(glow>.5&&sat>.2) c=ACCENT; glow*=step(.2,sat); }
  else if(uStyle==5){ // noir: light or no light, and one colour that survived
    float L=lum(c)*mix(1.,.0,smoothstep(.35,.62,k)); float h=hatch(px,smoothstep(.2,.62,k),uDot*.8); vec3 f=sat>.45?mix(c,INK,max(step(.72,k),h*.9)):mix(PAPER,INK,L>.42?h:1.-.0*h); if(L<=.42&&sat<=.45&&k<.4&&!hero) f=mix(INK,PAPER,dots(px,.785,uDot*.7,(1.-k)*.12*lum(c)*4.)); c=gut?PAPER*.0+INK:f; }
  else if(uStyle==6){ // riso: three spot inks, grain instead of dots, never quite aligned
    float n=h21(floor(raw*.62))*.62+vnoise(raw*.45)*.38; if(!gut){ c=mix(PAPER,PAPER*c/max(max(c.r,max(c.g,c.b)),.6)*1.02,.96); c=mix(c,c*mix(DARK,vec3(1.),.12),step(n,smoothstep(.1,1.05,k)*.95)); c=mix(c,PAPER,step(.72,n)*step(k,.35)*.55); c=mix(c,PAPER,step(.83,vnoise(raw*.16)*.6+n*.5)*.5); } }
  else if(uStyle==7){ // clear line: flat colour, one flat shadow, a few patient strokes
    if(!gut&&glow<.5){ float s=smoothstep(.5,.53,k); c=mix(c,mix(c*vec3(.72,.68,.86),DARK,.22),s); float hh=bars(dot(px,vec2(.5,.866)),uDot*.62,smoothstep(.6,1.05,k)*.34); c=mix(c,mix(INK,c,.35),hh); c=mix(c,PAPER,.28*smoothstep(.0,1.,px.y*uPx.y)*(hero?0.:1.)); c=mix(c,lit,step(k,.1)*(hero?.55:.0)); } }
  else if(uStyle==8){ // the Sunday page: four inks, four angles, cheap paper
    if(!gut){ vec3 w=c*mix(1.,.42,smoothstep(.15,1.,k)), y=1.-w; float K=min(y.r,min(y.g,y.b)); y-=K*.55; vec3 o_=PAPER; o_*=mix(vec3(1.),vec3(.99,.86,.1),dots(px,0.,uDot,y.b)); o_*=mix(vec3(1.),vec3(.92,.16,.42),dots(px+uSlip*.6,.2618,uDot,y.g)); o_*=mix(vec3(1.),vec3(.1,.6,.86),dots(px-uSlip*.6,1.309,uDot,y.r)); o_*=mix(vec3(1.),vec3(.12),dots(px+2.,.785,uDot,smoothstep(.3,1.1,K)*.9)); c=o_; } }
  else if(uStyle==9){ // blacklight: velvet, and only the lines are lit
    if(gut) c=INK; else if(glow<.5){ vec3 d=mix(INK,c,.2*(1.-.7*k)); c=mix(d,c*.95,dots(px,.785,uDot*.8,(1.-k)*(hero?.44:.2)*step(.12,lum(c)))); } line=nbl>.12?mix(nb,vec3(1.),.12):ACCENT; ink=max(smoothstep(.6,2.2,e),smoothstep(2.,5.,thin)*.5); if(!hero) ink*=.75; glow=max(glow,ink*2.); halo=0.; }
  else if(uStyle==10){ // linocut: everything starts black, and light is what the knife took away
    vec2 j=px+(vec2(vnoise(px*.03+3.),vnoise(px*.03+17.))-.5)*uDot*1.5, d=hero?j+b.xy*uDot*7.:j; float a=hero?.5:1.1+2.*vnoise(vec2(b.w,2.)); float L=(1.-smoothstep(.08,.98,k))*(.45+.6*lum(c)); if(glow>.5) L=1.; float cutw=clamp(L*1.12,0.,1.)*(.8+.4*vnoise(px*vec2(.05,.012))); float g=1.-bars(dot(d,vec2(sin(a),cos(a))),uDot*.8,1.-cutw); if(L>.86) g=1.-.7*step(.8,vnoise(px*vec2(.012,.16)*1.1))*step(.55,vnoise(px*.012)); vec3 col=sat<.12&&lum(c)>.7?PAPER:c; c=gut?PAPER:mix(INK,col,g); }
  else { // pixels: four by four ordered dither, straight out of 1987
    if(!gut&&glow<.5){ float d=bayer(raw/cell); vec3 z=c; c=mix(z,shade,step(d,smoothstep(.2,.95,k))); if(k<.25&&hero) c=mix(c,lit,step(d,smoothstep(.25,.0,k)*.6)); } ink=step(.5,ink); }
  if(halo>.5) c=mix(c,uHaloC,uStyle==11?step(1.,halo):smoothstep(.5,2.,halo));
  float worn=vnoise(px*.9+uSeed)*vnoise(px*.05), solid=ink*(1.-.25*uGrit*step(.42,worn)); if(uStyle==9) solid=ink;
  if(uMono>0.){ float L=lum(c); c=mix(c,mix(INK,PAPER,smoothstep(.16,.62,L)),uMono); }
  c=mix(c,line,solid); if(uFade>0.) c=mix(c,PAPER,uFade);
  if(uImpact>0){ float L=dot(m.rgb,vec3(.35,.5,.15))*(glow>.5?1.4:clamp(t,.2,1.)); bool up=L>.34; if(uImpact==1) c=ink>.4?PAPER:up?INK:INK; if(uImpact==1&&ink<.4&&up&&hero) c=ACCENT; if(uImpact==2) c=ink>.4?INK:up?PAPER:ACCENT; if(uImpact==3) c=ink>.4?PAPER:up?POP:INK; glow=0.; }
  if(uStyle==11){ vec2 g=fract(raw/cell); c*=1.-.1*step(.86,max(g.x,g.y)); }
  float grain=(h21(raw)-.5)*.045+(vnoise(raw*.35)-.5)*.03; c*=1.+grain*uGrit; o=vec4(c,min(1.,glow)*(uStyle==9?1.:1.-ink)); }`;
