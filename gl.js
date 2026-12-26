'use strict';
/* The graphics of the city, in plain WebGL 2: ground, shadows, buildings, lettering, trees and cabs. app.js decides what stands where. */
const CROWN = 1.65, TOWER = 34, HILL = 32, SIDE = .9, RADIUS = .5, FLOOR = 2.6, BAND = .6; /* in flight a band with the names is repeated down the tower, one for every FLOOR.
    the sign at the top of a graded building; the tallest tower that can stand under a sign; the highest ground a district can stand on; the width of a building */
const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform mat4 u_vp; uniform vec3 u_eye; uniform vec4 u_sel; uniform vec2 u_dir; uniform float u_t; uniform float u_far; uniform vec3 u_haze; uniform float u_night; uniform float u_ex; uniform vec2 u_isle; uniform vec2 u_room; uniform vec4 u_block; uniform float u_blockk;
#define LIFT (u_ex*${(HILL / TOWER).toFixed(4)})
float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
/* buildings between the eye and the chosen one step down */
float low(vec2 p){ if(u_blockk>0.){ vec2 q=p-clamp(p,u_block.xy,u_block.zw); float b=dot(q,u_dir); if(b>.1&&b<26.&&length(q-u_dir*b)<6.) return 1.-.97*u_blockk; } vec2 d=p-u_sel.xy; float a=dot(d,u_dir); float l=length(d-u_dir*a); return (length(d)>.3&&a>-.35&&a<16.&&l<1.45+a*.12)?1.-u_sel.z:1.; }
/* and so do those that the eye would bump into */
float room(vec2 p,float h){ float d=distance(u_eye,vec3(p.x,min(h,u_eye.y),p.y)); return smoothstep(u_room.x,u_room.y,d); }
float grow(vec2 p){ float t=clamp(u_t*1.7-(p.x/u_isle.x*.5+.5)*.55-rnd(p)*.15,0.,1.); return t*t*(3.-2.*t); }
vec3 air(vec3 c,vec3 w){ float d=distance(w,u_eye)/u_far; return mix(c,u_haze,.62*smoothstep(1.15,3.6,d)); }
`;
const SH = {
  /* flat things on the ground: a rectangle each */
  flatV: COMMON + `in vec2 a_c; in vec4 i_r; in vec4 i_k; uniform vec3 u_g[8]; out vec3 v_w; flat out vec3 v_k;
void main(){ vec2 p=mix(i_r.xy,i_r.zw,a_c*.5+.5); v_w=vec3(p.x,i_k.x+i_k.z*LIFT,p.y); v_k=u_g[int(i_k.y+.5)]; gl_Position=u_vp*vec4(v_w,1.); }`,
  flatF: COMMON + `in vec3 v_w; flat in vec3 v_k; out vec4 o; void main(){ o=vec4(air(v_k,v_w),1.); }`,
  seaV: COMMON + `in vec2 a_c; out vec3 v_w; void main(){ v_w=vec3(a_c.x*2600.,-1.6,a_c.y*2600.); gl_Position=u_vp*vec4(v_w,1.); }`,
  seaF: COMMON + `in vec3 v_w; uniform vec3 u_g[8]; out vec4 o;
void main(){ vec2 p=v_w.xz; float fw=length(fwidth(p)); float a=sin(p.x*.55+sin(p.y*.31)*2.1)+sin(p.y*.9+sin(p.x*.23)*1.7); float w=smoothstep(1.25,1.9,a)*(1.-smoothstep(.5,2.5,fw));
  vec2 q=abs(p)-u_isle-vec2(7.,6.); float shore=length(max(q,0.)); vec3 c=mix(u_g[1],u_g[0],smoothstep(0.,60.,shore)); o=vec4(air(mix(c,u_haze,w*.22),v_w),1.); }`,
  landV: COMMON + `in vec3 a_v; in float a_k; uniform vec3 u_g[8]; out vec3 v_w; flat out vec3 v_k; void main(){ v_w=a_v; v_k=u_g[int(a_k+.5)]; gl_Position=u_vp*vec4(a_v,1.); }`,
  landF: COMMON + `in vec3 v_w; flat in vec3 v_k; out vec4 o; void main(){ o=vec4(air(v_k,v_w),1.); }`,
  /* a building: i_h is the height of its sign, its tower before and after a change (0 to 1); i_c its color before and after. u_ex: how far towers rise, less when the eye is near */
  boxV: COMMON + `in vec3 a_v; in vec3 a_n; in vec2 i_p; in vec4 i_h; in vec4 i_c; uniform vec3 u_pal[18]; uniform float u_show[18]; uniform float u_shade; uniform vec2 u_sun; uniform ivec2 u_mark; uniform float u_rise;
out vec3 v_w; out vec3 v_l; flat out vec3 v_n; flat out vec3 v_k; flat out vec4 v_h; flat out float v_m;
vec3 tone(float c){ int k=int(c+.5); return u_show[k]>.5?u_pal[k]:mix(u_pal[1],u_pal[2],.35); }
void main(){ float t=grow(i_p); float h=(i_h.x+mix(i_h.y,i_h.z,t)*u_ex)*mix(1.,t,u_rise); float g=mix(i_c.w,i_c.z,t)*LIFT; float s=low(i_p)*room(i_p,h+g); h=max(h*s,.02); vec3 p=vec3(i_p.x+a_v.x*${SIDE},a_v.y*h,i_p.y+a_v.z*${SIDE});
  v_k=mix(tone(i_c.x),tone(i_c.y),t); v_n=a_n; v_h=vec4(h,i_h.x,rnd(i_p),i_c.y); v_l=vec3(a_v.x*a_n.z-a_v.z*a_n.x,h-p.y,a_v.x*abs(a_n.y)); v_l.z=a_n.y>.5?a_v.z:v_l.z; if(a_n.y>.5) v_l.x=a_v.x;
  v_m=gl_InstanceID==u_mark.x?2.:gl_InstanceID==u_mark.y?1.:0.; if(u_shade>.5) p=vec3(p.x+u_sun.x*p.y,.014,p.z+u_sun.y*p.y); p.y+=g; v_w=p; gl_Position=u_vp*vec4(p,1.); }`,
  boxF: COMMON + `in vec3 v_w; in vec3 v_l; flat in vec3 v_n; flat in vec3 v_k; flat in vec4 v_h; flat in float v_m; uniform float u_shade; uniform float u_band; uniform vec3 u_hot; uniform vec3 u_pane; uniform vec3 u_lamp; uniform vec3 u_ink; out vec4 o;
void main(){ if(u_shade>.5){ o=vec4(0.,0.,0.,u_night>.5?.34:.3); return; }
  vec3 c=v_k; float e;
  if(v_n.y>.5){ vec2 q=.5-abs(vec2(v_l.x,v_l.z)); float d=min(q.x,q.y),f=fwidth(d); e=d; c*=1.-.16*(1.-smoothstep(.03-f*.7,.03+f*.7,d)); }
  else { float d=v_l.y-v_h.y, f=d/.17; vec2 g=vec2((v_l.x+.5)*4.,f); vec2 fw=fwidth(g);
    float below=mod(d,${FLOOR.toFixed(2)})-${(FLOOR - BAND).toFixed(2)}; bool band=u_band>.5&&below>0.&&d>0.; if(band) c*=1.-.28*(1.-smoothstep(.0,.012+fwidth(d),min(below,${BAND.toFixed(2)}-below)));
    if(f>0.&&!band){ vec2 q=abs(fract(g)-.5); vec2 aa=max(fw*.6,vec2(.01)); float win=(1.-smoothstep(.27-aa.x,.27+aa.x,q.x))*(1.-smoothstep(.3-aa.y,.3+aa.y,q.y)); float far=smoothstep(.35,.9,max(fw.x,fw.y));
      vec3 dark=mix(v_k,u_pane,.5), glass=u_night>.5?mix(dark,u_lamp,step(.45,rnd(floor(g)+v_h.z*91.))*.8):dark; vec3 blur=u_night>.5?mix(v_k,mix(dark,u_lamp,.44),.36):mix(v_k,dark,.36); c=mix(mix(v_k,glass,win),blur,far); }
    float line=1.-smoothstep(.0,.012+fwidth(d),abs(d)); c*=1.-.28*line; c*=1.-.1*(1.-smoothstep(.0,.02+fwidth(v_l.y),v_l.y));
    float s=v_n.z>.5?.97:v_n.x<-.5?.9:v_n.x>.5?.8:.84; c*=mix(s,min(1.,s+.04),u_night); c*=mix(.72,1.,smoothstep(0.,mix(.55,5.,smoothstep(3.,12.,v_h.x)),v_h.x-v_l.y)); e=min(.5-abs(v_l.x),v_l.y/${SIDE}); c*=1.-.1*(1.-smoothstep(.0,.012+fwidth(v_l.x),.5-abs(v_l.x))); }
  if(v_m>.5){ float w=fwidth(e); float b=1.-smoothstep(max(.009,w*1.8),max(.012,w*2.6),e); c=mix(c,v_m>1.5?u_hot:u_ink,b); }
  o=vec4(air(c,v_w),1.); }`,
  /* a task that was not tried: a round building. u_part: 0 the sign, solid; 1 the shaft under it, of glass; 2 its shadow */
  tubeV: COMMON + `in vec3 a_v; in vec3 a_n; in vec2 i_p; in vec4 i_h; in vec4 i_c; uniform vec3 u_pal[18]; uniform float u_show[18]; uniform float u_part; uniform vec2 u_sun; uniform ivec2 u_mark; uniform float u_rise;
out vec3 v_w; out vec3 v_l; flat out float v_up; flat out vec3 v_k; flat out vec4 v_h; flat out float v_m;
vec3 tone(float c){ int k=int(c+.5); return u_show[k]>.5?u_pal[k]:mix(u_pal[1],u_pal[2],.35); }
void main(){ float t=grow(i_p); float h=(i_h.x+mix(i_h.y,i_h.z,t)*u_ex)*mix(1.,t,u_rise); float g=mix(i_c.w,i_c.z,t)*LIFT; h=max(h*low(i_p)*room(i_p,h+g),.02); float cut=max(h-i_h.x,0.);
  float y=u_part<.5?mix(cut,h,a_v.y):u_part<1.5?cut*a_v.y:h*a_v.y; vec3 p=vec3(i_p.x+a_v.x*${RADIUS},y,i_p.y+a_v.z*${RADIUS});
  v_k=mix(tone(i_c.x),tone(i_c.y),t); v_up=a_n.y; v_h=vec4(h,i_h.x,rnd(i_p),0.); v_l=vec3(a_v.x,h-y,a_v.z); v_m=gl_InstanceID==u_mark.x?2.:gl_InstanceID==u_mark.y?1.:0.;
  if(u_part>1.5) p=vec3(p.x+u_sun.x*p.y,.014,p.z+u_sun.y*p.y); p.y+=g; v_w=p; gl_Position=u_vp*vec4(p,1.); if(u_part>.5&&u_part<1.5&&(a_n.y>.5||cut<.01)) gl_Position=vec4(2.,2.,2.,1.); }`,
  tubeF: COMMON + `in vec3 v_w; in vec3 v_l; flat in float v_up; flat in vec3 v_k; flat in vec4 v_h; flat in float v_m; uniform float u_part; uniform float u_band; uniform vec3 u_hot; uniform vec3 u_pane; uniform vec3 u_lamp; uniform vec3 u_ink; out vec4 o;
void main(){ if(u_part>1.5){ o=vec4(0.,0.,0.,u_night>.5?.16:.11); return; } vec3 c=v_k; float al=1.,e;
  if(v_up>.5){ float d=1.-length(v_l.xz); e=d*.5; c*=1.-.16*(1.-smoothstep(.05,.05+fwidth(d)*1.4,d)); }
  else { vec2 n=normalize(v_l.xz); float s=.86+.13*dot(n,normalize(vec2(-.5,.8))); float dy=fwidth(v_l.y);
    if(u_part<.5){ c*=s*(1.-.1*(1.-smoothstep(.0,.02+dy,v_l.y)))*(1.-.24*(1.-smoothstep(.0,.014+dy,abs(v_h.y-v_l.y)))); e=min(v_l.y,abs(v_h.y-v_l.y)); }
    else { float d=v_l.y-v_h.y; float below=mod(d,${FLOOR.toFixed(2)})-${(FLOOR - BAND).toFixed(2)}; bool band=u_band>.5&&below>0.; float rim=1.-abs(dot(n,normalize(u_eye.xz-v_w.xz))); al=.34+.34*rim*rim; e=9.;
      vec2 g=vec2((atan(v_l.x,v_l.z)/6.28319+.5)*14.,d/.17); vec2 fw=vec2(length(fwidth(v_l.xz))*2.228,dy/.17); vec2 q=abs(fract(g)-.5),aa=max(fw*.6,vec2(.01)); float win=(1.-smoothstep(.27-aa.x,.27+aa.x,q.x))*(1.-smoothstep(.3-aa.y,.3+aa.y,q.y)), far=smoothstep(.35,.9,max(fw.x,fw.y));
      vec3 dark=mix(v_k,u_pane,.5); float lamp=u_night*step(.45,rnd(floor(g)+v_h.z*91.)); vec3 pane=mix(dark,u_lamp,lamp*.8); float pa=mix(.5,.72,lamp);
      if(band){ al=.95; c*=s*(1.-.24*(1.-smoothstep(.0,.014+dy,min(below,${BAND.toFixed(2)}-below)))); } else { c=mix(mix(v_k,pane,win),mix(v_k,mix(dark,u_lamp,u_night*.44),.36),far)*s; al=mix(mix(al,max(al,pa),win),al+.17,far); }
      c*=mix(.8,1.,smoothstep(0.,3.,v_h.x-v_l.y)); } }
  if(v_m>.5&&u_part<.5){ float w=fwidth(e); c=mix(c,v_m>1.5?u_hot:u_ink,1.-smoothstep(max(.014,w*1.8),max(.02,w*2.6),e)); }
  o=vec4(air(c,v_w),al); }`,
  /* lettering: a_a is the middle of the building (or of the word on the road), its height and color; a_b the place on the sheet, the size, and the sign with where it is written */
  inkV: COMMON + `in vec2 a_c; in vec4 a_a; in vec4 a_b; uniform float u_pass; uniform float u_yaw; uniform vec3 u_pal[18]; uniform float u_show[18]; uniform vec2 u_q; uniform float u_flip; uniform float u_px; uniform vec3 u_road; uniform float u_side;
out vec2 v_t; flat out vec4 v_k; flat out float v_e;
void main(){ int w=int(a_b.w+.5); int g=w&511; int kind=(w>>9)&3; float soft=float((w>>11)&1); float em=a_b.z; vec2 r=vec2(cos(u_q.x),-sin(u_q.x)),n=vec2(sin(u_q.x),cos(u_q.x)); if(kind==2){ r=vec2(cos(u_q.y),-sin(u_q.y)); n=vec2(sin(u_q.y),cos(u_q.y)); }
  vec2 c=a_c*.5+.5; float u=a_b.x+(c.x*64.-8.)/48.*em, v=a_b.y+(c.y*64.-46.)/48.*em; vec3 p; float q_=floor(a_a.w/32.); float up=floor(a_a.z/4.), G=up/1000.*LIFT, h_=a_a.z-up*4.; float H=G+(kind==3?h_-1.:h_+q_/4096.*u_ex);
  if(kind==0) p=vec3(a_a.x+r.x*u+n.x*v,H+.005,a_a.y+r.y*u+n.y*v); else if(kind==3) p=vec3(a_a.x+u*u_flip,H,a_a.y+v*u_flip); else p=vec3(a_a.x+r.x*u+n.x*(${SIDE / 2}+.004),H-v,a_a.y+r.y*u+n.y*(${SIDE / 2}+.004));
  if((w>>12&1)==1){ /* on a round building the front turns towards the reader and follows the curve */ if(kind==0){ n=vec2(sin(u_yaw),cos(u_yaw)); r=vec2(n.y,-n.x); p=vec3(a_a.x+r.x*u+n.x*v,H+.005,a_a.y+r.y*u+n.y*v); } else { vec2 m=normalize(u_eye.xz-a_a.xy); float th=u/${RADIUS}; n=m*cos(th)+vec2(m.y,-m.x)*sin(th); p=vec3(a_a.x+n.x*${RADIUS + .006},H-v,a_a.y+n.y*${RADIUS + .006}); } }
  gl_Position=u_vp*vec4(p,1.); float px=em*u_px/max(gl_Position.w,.001); float al=smoothstep(4.2,6.6,px); if(kind!=3) al*=step(.99,low(a_a.xy)*room(a_a.xy,H))*step(.999,u_t); if(kind!=3&&kind!=0) al*=step(.0,H-G-v); if(kind==2) al*=u_side; if(u_pass>0.&&(kind==0||kind==3)) al=0.; if(kind==1||kind==2) al*=step(0.,dot(n,u_eye.xz-p.xz));
  v_e=px/48.; v_t=(vec2(float(g&15),float(g>>4))+c)/16.; vec3 k; if(kind==3) k=u_road; else { int q=int(a_a.w-q_*32.+.5); vec3 b=u_show[q]>.5?u_pal[q]:mix(u_pal[1],u_pal[2],.35); vec3 l=pow(b,vec3(2.2)); k=dot(l,vec3(.2126,.7152,.0722))>.24?vec3(.055,.1,.125):vec3(1.); }
  v_k=vec4(k,al*(soft>.5?.8:1.)); if(al<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
  inkF: `#version 300 es
precision highp float; in vec2 v_t; flat in vec4 v_k; flat in float v_e; uniform sampler2D u_sdf; out vec4 o;
void main(){ float d=texture(u_sdf,v_t).r; vec2 f=fwidth(v_t)*1024.; float w=clamp(.7*max(f.x,f.y)/16.,.012,.32); float a=smoothstep(.75-w,.75+w,d+clamp(.03*(1.-v_e*3.),0.,.03)); if(a*v_k.a<.01) discard; o=vec4(v_k.rgb,a*v_k.a); }`,
  /* trees and cabs share a small mesh program */
  propV: COMMON + `in vec3 a_v; in vec3 a_n; in float a_k; in vec4 i_p; uniform vec3 u_pk[4]; uniform float u_clock; out vec3 v_w; flat out vec3 v_k;
void main(){ vec3 p=a_v; vec2 at=i_p.xy; if(i_p.w!=0.){ float h=u_isle.x+2.; at.x=mod(at.x+h+u_clock*i_p.w*1.6,2.*h)-h; } float up=floor(i_p.z/4.); if(i_p.w==0.) p*=i_p.z-up*4.;
  v_w=vec3(at.x+p.x,p.y+up/1000.*LIFT,at.y+p.z); float s=.72+.28*clamp(dot(normalize(a_n),normalize(vec3(-.45,.8,.5))),0.,1.); v_k=u_pk[int(a_k+.5)]*s; gl_Position=u_vp*vec4(v_w,1.); }`,
  /* the ground of a district, with its walls towards the avenues */
  hillV: COMMON + `in vec3 a_v; in vec3 a_n; in vec4 i_r; in vec2 i_k; out vec3 v_w; flat out vec3 v_n; out float v_y; void main(){ float t=clamp(u_t*1.3,0.,1.); float h=mix(i_k.x,i_k.y,t*t*(3.-2.*t))*LIFT; vec2 p=mix(i_r.xy,i_r.zw,a_v.xz+.5); v_w=vec3(p.x,a_v.y*h-.03,p.y); v_y=v_w.y; v_n=a_n; gl_Position=u_vp*vec4(v_w,1.); }`,
  hillF: COMMON + `in vec3 v_w; flat in vec3 v_n; in float v_y; uniform vec3 u_g[8]; out vec4 o; void main(){ vec3 c=u_g[3]; if(v_n.y<.5){ float u=abs(v_n.x)>.5?v_w.z:v_w.x; vec2 g=vec2(u*.7+step(.5,fract(v_y*.7))*.5,v_y*1.4),f=fwidth(g),q=abs(fract(g)-.5); float j=(1.-smoothstep(.0,.04+f.x,.5-q.x))+(1.-smoothstep(.0,.05+f.y,.5-q.y)); c=u_g[6]*(v_n.z>.5?1.12:v_n.x<-.5?1.:.86)*(1.-.22*min(j,1.)*(1.-smoothstep(.2,.7,max(f.x,f.y))))*mix(.72,1.,smoothstep(0.,4.,v_y)); } o=vec4(air(c,v_w),1.); }`,
  /* the sky behind everything, and the hawk: x to the right, y up, z towards the tail */
  skyV: COMMON + `in vec2 a_c; uniform mat3 u_cam; uniform vec2 u_lens; out vec3 v_d; void main(){ v_d=u_cam*vec3(a_c*u_lens,-1.); gl_Position=vec4(a_c,.99999,1.); }`,
  skyF: COMMON + `in vec3 v_d; uniform vec3 u_top; out vec4 o; void main(){ vec3 d=normalize(v_d); float y=max(d.y,0.); vec3 c=mix(u_haze,u_top,smoothstep(0.,.55,y)); vec2 q=d.xz/(y+.12)*1.4; float n=sin(q.x*1.3+sin(q.y*.9)*1.4)+sin(q.y*2.1+sin(q.x*.7+1.)*1.8)*.6; c=mix(c,mix(vec3(1.),u_haze,u_night),smoothstep(.75,1.7,n)*smoothstep(.02,.2,y)*mix(.55,.12,u_night)); if(u_night>.5) c+=step(.9975,rnd(floor(d.xz/(y+.3)*140.)))*.5*smoothstep(.05,.3,y); o=vec4(c,1.); }`,
  hawkV: COMMON + `in vec3 a_v; in float a_k; uniform mat3 u_m; uniform vec3 u_at; uniform vec2 u_flap; uniform float u_shade; uniform vec3 u_pk[6]; out vec3 v_w; flat out vec3 v_k;
void main(){ vec3 p=a_v; float w=max(abs(p.x)-.05,0.); if(a_k<1.5) p.y+=w*u_flap.x+w*w*u_flap.y; v_w=u_at+u_m*p; if(u_shade>.5) v_w=vec3(v_w.x+.42*v_w.y,.016,v_w.z-.3*v_w.y); v_k=u_pk[int(a_k+.5)]; gl_Position=u_vp*vec4(v_w,1.); }`,
  hawkF: COMMON + `in vec3 v_w; flat in vec3 v_k; uniform float u_shade; out vec4 o; void main(){ if(u_shade>.5){ o=vec4(0.,0.,0.,.35); return; } vec3 n=normalize(cross(dFdx(v_w),dFdy(v_w))); if(dot(n,u_eye-v_w)<0.) n=-n; float s=.62+.42*max(dot(n,normalize(vec3(-.45,.85,.4))),0.); vec3 c=n.y<-.2?mix(v_k,vec3(.93,.86,.74),.55):v_k; o=vec4(c*s,1.); }`,
  propF: COMMON + `in vec3 v_w; flat in vec3 v_k; out vec4 o; void main(){ o=vec4(air(v_k,v_w),1.); }` };

/* ---------- letters as distance fields, so that they stay sharp at any size ---------- */
const SIGNS = [...new Set(Array.from({ length: 95 }, (_, k) => String.fromCharCode(32 + k)).join('') + '°²µ·¾½¼×áãçéñóąüö–—’‘“”…−')], WIDTH = [{}, {}], CODE_OF = new Map(SIGNS.map((c, k) => [c, k]));
const FACE = ['600', '800'].map(w => `${w} 48px "Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif`);
function letters() {
  const S = 64, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(1024 * 1024), INF = 1e20; c.width = c.height = S;
  const f = new Float64Array(S), v = new Uint16Array(S), z = new Float64Array(S + 1);
  const edt1 = (g, o, st) => { v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = g[o]; for (let q = 1, k = 0, s = 0; q < S; q++) { f[q] = g[o + q * st]; const q2 = q * q; do { const r = v[k]; s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } for (let q = 0, k = 0; q < S; q++) { while (z[k + 1] < q) k++; const r = v[k]; g[o + q * st] = f[r] + (q - r) * (q - r); } };
  const edt = g => { for (let i = 0; i < S; i++) edt1(g, i, S); for (let i = 0; i < S; i++) edt1(g, i * S, 1); };
  FACE.forEach((font, w) => SIGNS.forEach((ch, k) => {
    x.font = font; WIDTH[w][ch] = x.measureText(ch).width / 48; x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); x.fillStyle = '#000'; x.textBaseline = 'alphabetic'; x.fillText(ch, 8, 46);
    const d = x.getImageData(0, 0, S, S).data, a = new Float64Array(S * S), b = new Float64Array(S * S); for (let i = 0; i < S * S; i++) { const t = 1 - d[i * 4] / 255; a[i] = t === 1 ? 0 : t === 0 ? INF : Math.max(0, .5 - t) ** 2; b[i] = t === 1 ? INF : t === 0 ? 0 : Math.max(0, t - .5) ** 2; } edt(a); edt(b);
    const n = k + w * SIGNS.length, ox = (n & 15) * S, oy = (n >> 4) * S; for (let i = 0; i < S * S; i++) out[(oy + (i / S | 0)) * 1024 + ox + i % S] = Math.max(0, Math.min(255, Math.round(255 * (.75 - (Math.sqrt(a[i]) - Math.sqrt(b[i])) / 16))));
  }));
  return out;
}
const measure = (s, w) => { let n = 0; const W_ = WIDTH[w]; for (const c of s) n += W_[c] ?? .5; return n; };
/* text into lines no wider than max (in units of the letter size) */
function wrap(s, w, max) { const L = []; let l = '', n = 0; const sp = WIDTH[w][' ']; for (const word of s.split(/\s+/)) { const m = measure(word, w); if (l && n + sp + m > max) { L.push(l); l = word; n = m; } else { n += (l ? sp : 0) + m; l = l ? l + ' ' + word : word; } } if (l) L.push(l); return L; }

/* ---------- the machine ---------- */
let gl, PG = {}, VA = {}, BUF = {}, TEX, INST, SQ, RD, AT; /* SQ and RD: which buildings are square and which round; AT: the place of a building in its list */
const mat = { mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  view(e, t) { const f = norm3([t[0] - e[0], t[1] - e[1], t[2] - e[2]]), s = norm3(cross(f, [0, 1, 0])), u = cross(s, f); return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot3(s, e), -dot3(u, e), dot3(f, e), 1]); },
  lens(fov, asp, n, f, sx, sy) { const q = 1 / Math.tan(fov / 2); return new Float32Array([q / asp, 0, 0, 0, 0, q, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); } };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm3 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function prog(name, V, F, at) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } PG[name] = { p, u };
}
const buffer = (data, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
/* list: [buffer, stride in floats, [[place, size, offset, per instance], ...]] */
function vao(list) { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [b, st, at] of list) { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [l, n, o, d] of at) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st * 4, o * 4); gl.vertexAttribDivisor(l, d ? 1 : 0); } } gl.bindVertexArray(null); return v; }
const tube = (n = 14) => { const o = []; for (let k = 0; k < n; k++) { const a = k / n * 6.28319, b = (k + 1) / n * 6.28319, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)]; for (const [p, y] of [[A, 0], [B, 0], [B, 1], [A, 0], [B, 1], [A, 1]]) o.push(p[0], y, p[1], p[0], 0, p[1]); for (const p of [[0, 0], A, B]) o.push(p[0], 1, p[1], 0, 1, 0); } return new Float32Array(o); };
const cube = () => { const o = [], face = (n, a, b) => { for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 1, 2].map(k => (n[k] + a[k] * s + b[k] * t) / 2); o.push(p[0], p[1] + .5, p[2], ...n); } }; face([0, 0, 1], [1, 0, 0], [0, 1, 0]); face([1, 0, 0], [0, 0, -1], [0, 1, 0]); face([0, 0, -1], [-1, 0, 0], [0, 1, 0]); face([-1, 0, 0], [0, 0, 1], [0, 1, 0]); face([0, 1, 0], [1, 0, 0], [0, 0, -1]); return new Float32Array(o); };

/* a red-tailed hawk. Colors: 0 back, 1 wing tips, 2 body, 3 tail, 4 beak, 5 head */
function hawkMesh() {
  const o = [], t = (a, b, c, k) => { for (const p of [a, b, c]) o.push(...p, k); }, quad = (a, b, c, d, k) => { t(a, b, c, k); t(a, c, d, k); };
  const rings = [[-.3, .004, -.015], [-.27, .018, -.005], [-.225, .044, .004], [-.17, .042, 0], [-.08, .072, -.006], [.05, .066, -.004], [.17, .03, 0], [.22, .006, 0]], at = (r, a) => [Math.cos(a) * r[1], r[2] + Math.sin(a) * r[1] * .85, r[0]];
  rings.slice(1).forEach((r, i) => { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832, b = (k + 1) / 8 * 6.2832; quad(at(rings[i], a), at(rings[i], b), at(r, b), at(r, a), i < 1 ? 4 : i < 3 ? 5 : 2); } });
  for (const s of [-1, 1]) {
    const L = [[.04, -.1], [.17, -.145], [.29, -.15], [.41, -.09]], T_ = [[.04, .12], [.17, .11], [.29, .1], [.4, .07]], p = q => [s * q[0], .012, q[1]], m = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
    for (let k = 0; k < 3; k++) { const c = [m(L[k], T_[k], .62), m(L[k + 1], T_[k + 1], .62)]; quad(p(L[k]), p(L[k + 1]), p(c[1]), p(c[0]), 0); quad(p(c[0]), p(c[1]), p(T_[k + 1]), p(T_[k]), 1); }
    for (let k = 0; k < 5; k++) { const e = k / 5, r0 = m(L[3], T_[3], e), r1 = m(L[3], T_[3], e + .17), a = -.42 + k * .27, l = .17 - k * .012; t(p(r0), p([r0[0] + Math.cos(a) * l, r0[1] + Math.sin(a) * l]), p(r1), 1); }
  }
  for (let k = 0; k < 6; k++) { const a = (k / 6 - .5) * .95, b = ((k + 1) / 6 - .5) * .95, f = (c, r) => [Math.sin(c) * r, .004, .14 + Math.cos(c) * r]; quad(f(a, .03), f(b, .03), f(b, .2), f(a, .2), 3); quad(f(a, .2), f(b, .2), f(b, .225), f(a, .225), 1.6); }
  return o;
}
function initGL(canvas, scene) {
  gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance' }); if (!gl) return false;
  prog('flat', SH.flatV, SH.flatF, ['a_c', 'i_r', 'i_k']); prog('sea', SH.seaV, SH.seaF, ['a_c']); prog('land', SH.landV, SH.landF, ['a_v', 'a_k']); prog('box', SH.boxV, SH.boxF, ['a_v', 'a_n', 'i_p', 'i_h', 'i_c']); prog('tube', SH.tubeV, SH.tubeF, ['a_v', 'a_n', 'i_p', 'i_h', 'i_c']); prog('ink', SH.inkV, SH.inkF, ['a_c', 'a_a', 'a_b']); prog('prop', SH.propV, SH.propF, ['a_v', 'a_n', 'a_k', 'i_p']); prog('hill', SH.hillV, SH.hillF, ['a_v', 'a_n', 'i_r', 'i_k']); prog('sky', SH.skyV, SH.skyF, ['a_c']); prog('hawk', SH.hawkV, SH.hawkF, ['a_v', 'a_k']);
  BUF.quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); VA.sea = vao([[BUF.quad, 2, [[0, 2, 0]]]]);
  VA.flat = vao([[BUF.quad, 2, [[0, 2, 0]]], [buffer(new Float32Array(scene.rects)), 8, [[1, 4, 0, 1], [2, 4, 4, 1]]]]); VA.flat.n = scene.rects.length / 8;
  BUF.flat = gl.getParameter(gl.ARRAY_BUFFER_BINDING); BUF.hill = buffer(new Float32Array(scene.hills), gl.DYNAMIC_DRAW);
  VA.land = vao([[buffer(new Float32Array(scene.land)), 4, [[0, 3, 0], [1, 1, 3]]]]); VA.land.n = scene.land.length / 4;
  BUF.cube = buffer(cube()); VA.hill = vao([[BUF.cube, 6, [[0, 3, 0], [1, 3, 3]]], [BUF.hill, 6, [[2, 4, 0, 1], [3, 2, 4, 1]]]]); VA.hill.n = scene.hills.length / 6; INST = scene.boxes; SQ = []; RD = []; AT = scene.round.map((r, i) => (r ? RD : SQ).push(i) - 1); BUF.tube = buffer(tube()); for (const [k, L, m] of [['box', SQ, BUF.cube], ['round', RD, BUF.tube]]) { BUF[k] = buffer(new Float32Array(L.length * 10), gl.DYNAMIC_DRAW); VA[k] = vao([[m, 6, [[0, 3, 0], [1, 3, 3]]], [BUF[k], 10, [[2, 2, 0, 1], [3, 4, 2, 1], [4, 4, 6, 1]]]]); VA[k].n = L.length; } VA.round.v = tube().length / 6; { const m = tube(64); BUF.one = buffer(new Float32Array(10), gl.DYNAMIC_DRAW); VA.one = vao([[buffer(m), 6, [[0, 3, 0], [1, 3, 3]]], [BUF.one, 10, [[2, 2, 0, 1], [3, 4, 2, 1], [4, 4, 6, 1]]]]); VA.one.v = m.length / 6; } /* one: the chosen building, drawn once more with a smooth curve */
  for (const k of ['trees', 'cabs']) { const [mesh, inst] = scene[k]; VA[k] = vao([[buffer(new Float32Array(mesh)), 7, [[0, 3, 0], [1, 3, 3], [2, 1, 6]]], [buffer(new Float32Array(inst)), 4, [[3, 4, 0, 1]]]]); BUF[k] = gl.getParameter(gl.ARRAY_BUFFER_BINDING); VA[k].v = mesh.length / 7; VA[k].n = inst.length / 4; }
  { const m = hawkMesh(); VA.hawk = vao([[buffer(new Float32Array(m)), 4, [[0, 3, 0], [1, 1, 3]]]]); VA.hawk.n = m.length / 4; }
  TEX = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, TEX); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1024, 1024, 0, gl.RED, gl.UNSIGNED_BYTE, scene.sdf); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return true;
}
const words = data => { const b = buffer(data), v = vao([[BUF.quad, 2, [[0, 2, 0]]], [b, 8, [[1, 4, 0, 1], [2, 4, 4, 1]]]]); return { v, b, n: data.length / 8 }; };
const unword = w => { gl.deleteVertexArray(w.v); gl.deleteBuffer(w.b); };
const send = (k, a) => { gl.bindBuffer(gl.ARRAY_BUFFER, BUF[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(a)); };
const sendBoxes = () => { for (const [k, L] of [['box', SQ], ['round', RD]]) { const a = new Float32Array(L.length * 10); L.forEach((i, m) => a.set(INST.subarray(i * 10, i * 10 + 10), m * 10)); send(k, a); } };

/* one picture. V: the view, C: the colors, list: the lettering in sight */
function draw(V, C, list, rounds, late) {
  const use = n => { const { p, u } = PG[n]; gl.useProgram(p); const f = (k, v) => u[k] && gl.uniform1f(u[k], v); gl.uniformMatrix4fv(u.u_vp, false, V.vp); if (u.u_eye) gl.uniform3fv(u.u_eye, V.eye); if (u.u_sel) gl.uniform4f(u.u_sel, ...V.sel); if (u.u_dir) gl.uniform2f(u.u_dir, ...V.dir); if (u.u_block) gl.uniform4f(u.u_block, ...V.block); f('u_blockk', V.blockk); f('u_t', V.t); f('u_far', V.far); f('u_ex', V.ex); if (u.u_isle) gl.uniform2f(u.u_isle, ...V.isle); if (u.u_room) gl.uniform2f(u.u_room, ...V.room); f('u_night', C.night); if (u.u_haze) gl.uniform3fv(u.u_haze, C.haze); if (u.u_g) gl.uniform3fv(u.u_g, C.ground); if (u.u_pal) gl.uniform3fv(u.u_pal, C.pal); if (u.u_show) gl.uniform1fv(u.u_show, V.show); return u; };
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.clearColor(...C.haze, 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  gl.disable(gl.DEPTH_TEST); { const u = use('sky'); gl.uniformMatrix3fv(u.u_cam, false, V.cam); gl.uniform2f(u.u_lens, ...V.lens); gl.uniform3fv(u.u_top, C.sky); gl.bindVertexArray(VA.sea); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.enable(gl.DEPTH_TEST);
  use('sea'); gl.bindVertexArray(VA.sea); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); use('land'); gl.bindVertexArray(VA.land); gl.drawArrays(gl.TRIANGLES, 0, VA.land.n); use('flat'); gl.bindVertexArray(VA.flat); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, VA.flat.n); use('hill'); gl.bindVertexArray(VA.hill); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, VA.hill.n);
  let u; const ink = (L, q = V.q, pass = 0) => { if (!L.length) return; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); u = use('ink'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TEX); gl.uniform1i(u.u_sdf, 0); gl.uniform2f(u.u_q, ...q); gl.uniform1f(u.u_pass, pass); gl.uniform1f(u.u_yaw, V.yaw); gl.uniform1f(u.u_flip, V.flip); gl.uniform1f(u.u_px, V.px); gl.uniform1f(u.u_side, V.side); gl.uniform3fv(u.u_road, C.road); for (const w of L) if (w.n && !(V.hawk && w.box && Math.min(w.box[0] * Math.sin(q[0]), w.box[2] * Math.sin(q[0])) + Math.min(w.box[1] * Math.cos(q[0]), w.box[3] * Math.cos(q[0])) > V.eye[0] * Math.sin(q[0]) + V.eye[2] * Math.cos(q[0]) && pass)) { gl.bindVertexArray(w.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, w.n); } gl.depthMask(true); gl.disable(gl.BLEND); };
  ink(V.ground);
  const box = shade => { u = use('box'); gl.uniform1f(u.u_shade, shade); gl.uniform2f(u.u_sun, .3, -.2); gl.uniform1f(u.u_rise, V.rise); gl.uniform2i(u.u_mark, ...V.mark.map(i => i >= 0 && !V.round[i] ? AT[i] : -1)); gl.uniform1f(u.u_band, V.hawk ? 1 : 0); gl.uniform3fv(u.u_hot, C.hot); gl.uniform3fv(u.u_ink, C.edge); gl.uniform3fv(u.u_pane, C.pane); gl.uniform3fv(u.u_lamp, C.lamp); gl.bindVertexArray(VA.box); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, VA.box.n); };
  const pipe = part => { u = use('tube'); gl.uniform1f(u.u_part, part); gl.uniform2f(u.u_sun, .3, -.2); gl.uniform1f(u.u_rise, V.rise); gl.uniform2i(u.u_mark, ...V.mark.map(i => i >= 0 && V.round[i] ? AT[i] : -1)); gl.uniform1f(u.u_band, V.hawk ? 1 : 0); gl.uniform3fv(u.u_hot, C.hot); gl.uniform3fv(u.u_ink, C.edge); gl.uniform3fv(u.u_pane, C.pane); gl.uniform3fv(u.u_lamp, C.lamp); gl.bindVertexArray(VA.round); gl.drawArraysInstanced(gl.TRIANGLES, 0, VA.round.v, VA.round.n); const i = V.mark[0]; if (part === 0 && i >= 0 && V.round[i]) { send('one', INST.subarray(i * 10, i * 10 + 10)); gl.uniform2i(u.u_mark, 0, -1); gl.bindVertexArray(VA.one); gl.drawArraysInstanced(gl.TRIANGLES, 0, VA.one.v, 1); } };
  gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); box(1); pipe(2); gl.depthMask(true); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND);
  gl.enable(gl.CULL_FACE); box(0); pipe(0); gl.disable(gl.CULL_FACE);
  u = use('prop'); gl.uniform3fv(u.u_pk, C.props); gl.uniform1f(u.u_clock, V.clock); for (const k of ['trees', 'cabs']) { gl.bindVertexArray(VA[k]); gl.drawArraysInstanced(gl.TRIANGLES, 0, VA[k].v, VA[k].n); }
  /* in flight every wall is lettered; from above only the wall that faces the eye */
  if (V.hawk) for (let k = 0; k < 4; k++) ink(list, [(V.q4 + k) * Math.PI / 2, 0], k); else ink(list); ink(rounds);
  if (V.hawk) { u = use('hawk'); gl.uniformMatrix3fv(u.u_m, false, V.hawk.m); gl.uniform3fv(u.u_at, V.hawk.at); gl.uniform2f(u.u_flap, ...V.hawk.flap); gl.uniform1f(u.u_shade, 0); gl.uniform3fv(u.u_pk, C.hawk); gl.bindVertexArray(VA.hawk); gl.drawArrays(gl.TRIANGLES, 0, VA.hawk.n); }
  /* the glass comes last. First only its depth, then its color, so that the eye looks through one shaft at most and sees what is solid behind it */
  gl.enable(gl.CULL_FACE); gl.colorMask(false, false, false, false); pipe(1); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); pipe(1); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); ink(late);
  gl.bindVertexArray(null);
}
