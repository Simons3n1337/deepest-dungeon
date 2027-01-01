// One surface shader for everything: baked soft light + live moon and lamps with real shadows + lit haze. Colours stay linear until the final grade.
import { Effect } from "@babylonjs/core/Materials/effect"; import { SPAN, FRONT, STRIP, BOTH, LOOSE } from "./cloth.js";
import { TONES_VERT, TONES_FRAG } from "./tones.js"; import { VISAGE_VERT, MARK_VERT, MARK_FRAG, MARK } from "./visage.js";
const S = Effect.ShadersStore;
const f = x => x.toFixed(4);
const CARRY = `#ifdef CARRY
// The strings swing the cloth as if the legs hung straight down, then raised legs carry it along (cloth.js). wears(5) = how much and which way the left and the right thigh are raised, seen from the hips. Bones: 1 hips, 45, 49 thighs, 46, 50 calves
attribute vec4 carryl, carryr, carryw;
mat4 bone(int b){ int x = b*3, y = int(world0.x + .5); vec4 k = texelFetch(tBones, ivec2(x, y), 0), l = texelFetch(tBones, ivec2(x + 1, y), 0), m = texelFetch(tBones, ivec2(x + 2, y), 0); return mat4(k.x, l.x, m.x, 0., k.y, l.y, m.y, 0., k.z, l.z, m.z, 0., k.w, l.w, m.w, 1.); }
void carry(inout vec3 p, inout vec3 n){ vec4 g = wears(5); vec2 a = vec2(length(g.xy), length(g.zw)), u = normalize(position.xz); if (a.x + a.y < 1e-3) return;
  mat4 H = bone(1), A = bone(45), B = bone(49); mat3 R = transpose(mat3(H)); vec3 q = R*(p - H[3].xyz), m = R*n;
  // which leg: a narrow strip in the middle belongs to both, a wide one once both thighs are up. There the cloth spans from thigh to thigh, and what has no leg under it hangs from the belt
  float two = min(a.x, a.y)*smoothstep(${f(BOTH[0])}, ${f(BOTH[1])}, -max(dot(H[1].xyz, A[1].xyz), dot(H[1].xyz, B[1].xyz))), s = mix(${f(STRIP[0])}, ${f(STRIP[1])}, two), at = atan(-position.x, abs(position.z)), L = smoothstep(-s, s, at); vec2 mine = vec2(L, 1. - L);
  vec2 T = a*smoothstep(${f(SPAN[0])}, ${f(SPAN[1])}, vec2(dot(g.xy, u), dot(g.zw, u))/max(a, vec2(1e-4)))*(1. - two*(1. - smoothstep(${f(FRONT[0])}, ${f(FRONT[1])}, -u.y))), off = vec2(carryl.w, carryr.w) - .3*(1. - min(vec2(1.), 2.*mine));
  q += carryl.xyz*max(0., off.x - dot(q, carryl.xyz))*T.x; q += carryr.xyz*max(0., off.y - dot(q, carryr.xyz))*T.y;      // never nearer to the skin than a little: skin and cloth are carried alike, so that can be settled here
  vec4 w = carryw*(T*mine).xyxy*(1. - two*${f(LOOSE[1])}*(1. - smoothstep(0., ${f(LOOSE[0])}, abs(at)))); mat4 A2 = bone(46), B2 = bone(50), M = H*(1. - w.x - w.y - w.z - w.w) + A*w.x + B*w.y + A2*w.z + B2*w.w; p = (M*vec4(q, 1.)).xyz; n = mat3(M)*m;
  // at the sides, where the cloth goes over from lying on the thigh to hanging beside it, every point stays outside its own patch of skin, wherever that has gone
  float z = two*(1. - smoothstep(.57, .77, -u.y))*smoothstep(-.57, -.26, -u.y); if (z > 1e-3) { vec4 v = carryw*mine.xyxy, k = L > .5 ? vec4(carryl.xyz, off.x) : vec4(carryr.xyz, off.y); mat4 F = H*(1. - v.x - v.y - v.z - v.w) + A*v.x + B*v.y + A2*v.z + B2*v.w; vec3 o = normalize(mat3(F)*k.xyz), r = (F*vec4(q + k.xyz*(k.w - dot(q, k.xyz)), 1.)).xyz; p += o*max(0., dot(r - p, o))*z; } }
#endif
`;
S.worldVertexShader = `precision highp float;
#define UNDER .03
 attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
#ifdef BODY
uniform vec3 eye; flat varying vec4 GEAR; flat varying vec2 GEAR5;
#endif
#ifdef ADDED
flat varying float GEAR;
#endif
#ifdef UV2
attribute vec2 uv2;
#endif
uniform mat4 world, viewProjection; varying vec3 P, N; varying vec2 U, U2;
#ifdef MUD
varying float BY;
#endif
#ifdef PLANT
#ifdef JOIN
attribute vec3 foot; varying vec3 FT;
#endif
attribute vec4 world0, world1, world2, world3, color; varying vec4 VC; varying float TI, UPH, GONE; uniform float time; uniform vec3 goneA, goneB;
// wind: the whole crown leans and comes back slowly, every bough trembles a little on its own
vec3 sway(vec3 p, vec3 o, float k){ float a = dot(o.xz, vec2(.071, .053)), g = sin(time*.52 + a)*.6 + sin(time*.91 + a*2.3)*.4; vec3 q = vec3(sin(time*1.7 + p.x*.9 + p.y*.7), sin(time*1.35 + p.z*1.1 + p.x*.4), sin(time*1.9 + p.z*.8 - p.y*.6)); return p + k*(vec3(.17, 0., .09)*(g + .5) + q*vec3(.035, .045, .035)); }
#endif

#ifdef SKINNED
attribute vec4 matricesIndices, matricesWeights; attribute vec4 world0; uniform highp sampler2D tBones; varying float ROW;
mat4 pose(){ int y = int(world0.x + .5); mat4 m = mat4(0.); for (int i = 0; i < 4; i++) { float w = matricesWeights[i]; if (w <= 0.) continue; int x = int(matricesIndices[i] + .5)*3; vec4 a = texelFetch(tBones, ivec2(x, y), 0), b = texelFetch(tBones, ivec2(x + 1, y), 0), c = texelFetch(tBones, ivec2(x + 2, y), 0); m += w*mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); } return m; }
#ifdef BODY
uniform highp sampler2D tSwell;
#endif
vec4 wears(int k){ return texelFetch(tBones, ivec2(246 + k, int(world0.x + .5)), 0); }
#ifdef BODY
// under clothes the body gets thicker and smoother: legs, feet, chest, wrists, hands, head (ears lie flat under a helmet), shoulders (the sleeve lies flat under plates), each lying over the ones before
void dress(inout vec3 p, inout vec3 n){ vec4 a = wears(0); float s[7]; s[0] = a.x; s[1] = a.y; s[2] = a.z; s[3] = a.w; s[4] = wears(1).x; s[5] = wears(1).y; s[6] = wears(1).w; vec3 d = vec3(0.), e = vec3(0.); for (int i = 0; i < 7; i++) { if (s[i] < .5) continue; int at = int(world0.y + .5) + ((int(s[i] + .5) - 1)*int(world0.z + .5) + gl_VertexID)*2; vec4 u = texelFetch(tSwell, ivec2(at & 2047, at >> 11), 0), v = texelFetch(tSwell, ivec2((at & 2047) + 1, at >> 11), 0); d = d*(1. - u.w) + u.xyz; e = e*(1. - u.w) + v.xyz; } p += d; n += e; }
#endif
${CARRY}#define WORLD pose()
#elif defined(PLANT)
#define WORLD mat4(world0, world1, world2, world3)
#else
#define WORLD world
#endif
#if defined(LIDS) || defined(GAZE)
// living eyes: everybody blinks and looks about in their own rhythm; wears(4).w holds them shut (0 open, 1 closed)
uniform vec4 eyeAt; uniform float lidTab[26], faceT;
float hs(float n){ return fract(sin(n*12.9898 + 4.1)*43758.5453); }
float wink(float q){ return smoothstep(0., .065, q)*(1. - smoothstep(.10, .25, q)); }
float blinking(float who){ if (faceT < 0.) return 0.; /* held still for a portrait */ float T = 3.9 + 1.9*hs(who), u = faceT/T + hs(who + 3.)*9., k = floor(u), q = (u - k)*T - .4 - 2.6*hs(k + who*13.); return max(wink(q), step(.80, hs(k*1.7 + who))*wink(q - .34)); }
#endif
#ifdef LIDS
// LIDS 1: skin, LIDS 2: lashes, which go with the edge as a whole. The lid is told from the brow by its distance from the middle of the eye
void lids(inout vec3 p){ vec3 d = vec3(abs(p.x) - eyeAt.x, p.y - eyeAt.y, eyeAt.z - p.z); if (abs(d.x) > .0179 || abs(d.y) > .030 || d.z < 0. || d.z > .032) return; float shut = max(blinking(world0.x), clamp(wears(4).w, 0., 1.)); if (shut < .004) return;
  float x = clamp(d.x/.003 + 6., 0., 11.999), f = fract(x); int i = int(x); float up = mix(lidTab[i], lidTab[i + 1], f), lo = mix(lidTab[i + 13], lidTab[i + 14], f), gap = up - lo, r = length(d.yz), a = atan(d.y, d.z), m = gap/max(gap, .06), meet = .20 + .38*smoothstep(.0020, .0170, d.x) + .22*smoothstep(-.0040, -.0170, d.x);
  float w = smoothstep(lo + gap*.40, lo + gap*.80, a)*m, low = (1. - smoothstep(lo + gap*.12, lo + gap*.40, a))*smoothstep(lo - .50, lo - .05, a)*m;
#if LIDS == 1
  w *= 1. - smoothstep(.0215, .0290, r); low *= 1. - smoothstep(.0215, .0290, r);
#endif
  a += gap*shut*(meet*low - (1.02 - meet)*w); float ball = sqrt(max(eyeAt.w*eyeAt.w - d.x*d.x, 0.)); r = mix(r, max(r, ball + .0013), w*min(1., shut*3.)*step(ball*.80, r)); 
#if LIDS == 2
  r = mix(r, ball + .0034 + .35*(r - ball), w*shut); a += .030*w*shut*m;                                  // shut: the lashes lie on the edge of the lid
#endif
  p.y = eyeAt.y + r*sin(a); p.z = eyeAt.z - r*cos(a); }
#endif
#ifdef GAZE
vec2 gaze(float who){ if (faceT < 0.) return vec2(0.); vec2 g[2]; float T = 1.5 + 1.1*hs(who + 7.), u = faceT/T + hs(who + 5.)*9., k = floor(u); for (int i = 0; i < 2; i++) { float n = k - 1. + float(i); vec2 v = vec2(hs(n*3.1 + who), hs(n*5.7 + who + 2.))*2. - 1.; g[i] = v*step(.38, hs(n*7.3 + who)); } return mix(g[0], g[1], smoothstep(0., .055, (u - k)*T))*vec2(.0150, .0055)*(1. - clamp(wears(4).w, 0., 1.)); }
#endif
${TONES_VERT}${VISAGE_VERT}${MARK_VERT}void main(){ mat4 W_ = WORLD; vec3 pp = position, nn = normal;
#ifdef BODY
dress(pp, nn); GEAR = wears(2); GEAR5 = wears(3).xy;
#endif
#ifdef ADDED
GEAR = wears(ADDED/4)[ADDED%4] - 1.;
#endif
#ifdef LIDS
lids(pp);
#endif
#ifdef VISAGE
visage(pp, nn);
#endif
vec4 w = W_*vec4(pp, 1.);
#ifdef PLANT
#ifndef HOUSE
w.xyz = sway(w.xyz, world3.xyz, color.a);
#endif
VC = color;
#ifdef JOIN
FT = foot;
#endif
 UPH = w.y - world3.y; GONE = (abs(world3.x - goneA.x) + abs(world3.z - goneA.y) < .05 ? goneA.z : 0.) + (abs(world3.x - goneB.x) + abs(world3.z - goneB.y) < .05 ? goneB.z : 0.); TI = fract(sin(dot(floor(world3.xz*8.), vec2(12.99, 78.23)))*43758.5);
#endif
P = w.xyz; N = mat3(W_)*nn;
#ifdef CARRY
carry(w.xyz, N); P = w.xyz;
#endif
#ifdef MUD
BY = W_[3].y;
#endif
#ifdef SKINNED
ROW = world0.x;
#ifdef TONES
tones(world0.w);
#endif
${MARK.vert}#endif
 U = uv; U2 = vec2(0.);
#ifdef GAZE
if (normal.z < 0.) U += gaze(world0.x);
#endif
#ifdef LANDS
U = w.xz*.3125 + vec2(.1, .67);
#endif
#ifdef UV2
U2 = uv2;
#endif
#ifdef LANDS
U2 = .5 + w.xz/24.;
#endif
gl_Position = viewProjection*w;
#ifdef BODY
  // a leg just under the skirt is sorted as if it were a little further away, so a knee pressing into the cloth never shows through it (45, 49 thighs, 46, 50 calves), a raised thigh further still. A leg that carries the cloth (wears(5)) is well under it and hardly needs that
  vec2 leg = vec2(0.); for (int i = 0; i < 4; i++) { int b = int(matricesIndices[i] + .5); float w1 = matricesWeights[i]; if (b == 45 || b == 49) leg[b == 45 ? 0 : 1] += w1*(1. + 1.7*smoothstep(.64, .80, position.y)); else if (b == 46 || b == 50) leg[b == 46 ? 0 : 1] += w1*.45; }
  if (leg.x + leg.y > .01 && wears(1).z > .5) { vec4 g = wears(5); vec2 a = min(vec2(1.), vec2(length(g.xy), length(g.zw))), away = mix(leg*(.13 + .22*smoothstep(.74, .90, position.y)*smoothstep(.75, .25, (W_*vec4(0., 1., 0., 0.)).y)), min(leg, vec2(1.))*UNDER, a); vec4 q = viewProjection*vec4(w.xyz + normalize(w.xyz - eye)*(away.x + away.y), 1.); gl_Position.z = q.z/q.w*gl_Position.w; }
#endif
}`;
S.depthVertexShader = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec3 P; varying vec2 U;
#ifdef PLANT
attribute vec4 world0, world1, world2, world3, color; varying vec4 VC; varying float TI, UPH; uniform float time;
// wind: the whole crown leans and comes back slowly, every bough trembles a little on its own
vec3 sway(vec3 p, vec3 o, float k){ float a = dot(o.xz, vec2(.071, .053)), g = sin(time*.52 + a)*.6 + sin(time*.91 + a*2.3)*.4; vec3 q = vec3(sin(time*1.7 + p.x*.9 + p.y*.7), sin(time*1.35 + p.z*1.1 + p.x*.4), sin(time*1.9 + p.z*.8 - p.y*.6)); return p + k*(vec3(.17, 0., .09)*(g + .5) + q*vec3(.035, .045, .035)); }
#endif

#ifdef SKINNED
attribute vec4 matricesIndices, matricesWeights; attribute vec4 world0; uniform highp sampler2D tBones; varying float ROW;
mat4 pose(){ int y = int(world0.x + .5); mat4 m = mat4(0.); for (int i = 0; i < 4; i++) { float w = matricesWeights[i]; if (w <= 0.) continue; int x = int(matricesIndices[i] + .5)*3; vec4 a = texelFetch(tBones, ivec2(x, y), 0), b = texelFetch(tBones, ivec2(x + 1, y), 0), c = texelFetch(tBones, ivec2(x + 2, y), 0); m += w*mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); } return m; }
#ifdef BODY
uniform highp sampler2D tSwell;
#endif
vec4 wears(int k){ return texelFetch(tBones, ivec2(246 + k, int(world0.x + .5)), 0); }
#ifdef BODY
// under clothes the body gets thicker and smoother: legs, feet, chest, wrists, hands, head (ears lie flat under a helmet), shoulders (the sleeve lies flat under plates), each lying over the ones before
void dress(inout vec3 p, inout vec3 n){ vec4 a = wears(0); float s[7]; s[0] = a.x; s[1] = a.y; s[2] = a.z; s[3] = a.w; s[4] = wears(1).x; s[5] = wears(1).y; s[6] = wears(1).w; vec3 d = vec3(0.), e = vec3(0.); for (int i = 0; i < 7; i++) { if (s[i] < .5) continue; int at = int(world0.y + .5) + ((int(s[i] + .5) - 1)*int(world0.z + .5) + gl_VertexID)*2; vec4 u = texelFetch(tSwell, ivec2(at & 2047, at >> 11), 0), v = texelFetch(tSwell, ivec2((at & 2047) + 1, at >> 11), 0); d = d*(1. - u.w) + u.xyz; e = e*(1. - u.w) + v.xyz; } p += d; n += e; }
#endif
${CARRY}#define WORLD pose()
#elif defined(PLANT)
#define WORLD mat4(world0, world1, world2, world3)
#else
#define WORLD world
#endif
void main(){
#ifdef SKINNED
ROW = world0.x;
#endif
vec3 pp = position;
#ifdef BODY
vec3 nn = vec3(0.); dress(pp, nn);
#endif
vec4 w = WORLD*vec4(pp, 1.);
#ifdef PLANT
#ifndef HOUSE
w.xyz = sway(w.xyz, world3.xyz, color.a);
#endif
#endif

#ifdef CARRY
vec3 none = vec3(0.); carry(w.xyz, none);
#endif
P = w.xyz; U = uv; gl_Position = viewProjection*w; }`;
S.depthFragmentShader = `precision highp float; varying vec3 P; varying vec2 U; uniform vec3 org, dir; uniform float ortho;
#ifdef ALPHA
uniform sampler2D tAlb;
#endif
void main(){
#ifdef ALPHA
if (texture2D(tAlb, U).a < ALPHA) discard;
#endif
float d = ortho > .5 ? dot(P - org, dir) : length(P - org); gl_FragColor = vec4(d, 0., 0., 1.); }`;
const common = `precision highp float;
#define NL 8
uniform vec3 eye, lp[NL], lc[NL], lr, moonDir, moonCol, fillDir, fillCol, hazeSky, openSky; uniform float sig, moonMul, hzTop;
#define PI 3.14159265
float hg(float c){ const float g = .35; return (1. - g*g)/(4.*PI*pow(1. + g*g - 2.*g*c, 1.5)); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 haze(vec3 col, vec3 r, float t){                                   // light caught by the mist: moon, sky and every lamp, solved along the view ray
  vec3 d = r/max(t, 1e-4); t = 45.*(1. - exp(-t/45.)) + t*.10; if (d.y > 0.) t = min(t, max(0., (hzTop - eye.y)/max(d.y, 1e-4)));      // the mist lies on the land, thick near you, thinner far away, so that hills still show
  float T = exp(-sig*t); vec3 J = moonMul*(hazeSky + moonCol*hg(dot(d, moonDir)) + fillCol*hg(dot(d, fillDir))); vec3 s = J*(1. - T);
  for (int i = 0; i < NL; i++) { if (lc[i].x + lc[i].y <= 0.) continue; vec3 q = eye - lp[i]; float rr = i == 0 ? lr.x : i == 2 ? lr.z : i == 3 ? .01 : lr.y; float b = dot(q, d), h = sqrt(max(dot(q, q) - b*b, 0.) + rr); s += lc[i]*sig/(4.*PI)*(atan((t + b)/h) - atan(b/h))/h*exp(-sig*max(0., -b)); }
  return col*T + s; }`;
S.worldFragmentShader = common + `
#ifdef HOUSE
#define MOONOFF + normalize(N)*.07
#else
#define MOONOFF
#endif
#ifdef LEAFY
#define NS 5
#define NF 4
#else
#define NS 12
#define NF 8
#endif
#ifndef GROW
#define GROW .28
#endif
#ifdef SKINNED
#define NEARLAMP .22
#else
#define NEARLAMP .01
#endif
varying vec3 P, N; varying vec2 U, U2;
#ifdef SKINNED
varying float ROW;
#endif
uniform sampler2D tMoon; uniform samplerCube tLan, tPly; uniform vec3 moonOrg, moonX, moonY; uniform float moonHalf, plyOn; uniform vec4 wave; uniform float waveK;   /* wave: the light of a new level rolling over the ground. xyz = where, w = how far */  uniform sampler2D tFar, tShade; uniform vec3 farOrg; uniform float farHalf;
#ifdef PLANT
#ifdef HOUSE
uniform float time;
#endif
varying vec4 VC; varying float TI, UPH, GONE; uniform sampler2D tMoss;
#ifdef JOIN
varying vec3 FT;
#endif
 uniform vec3 who;
#endif
 uniform float lmMaxA, lmMaxB;
#ifdef BODY
flat varying vec4 GEAR; flat varying vec2 GEAR5; uniform highp sampler2DArray tGear, tGearN;
#endif
#ifdef ADDED
flat varying float GEAR; uniform highp sampler2DArray tGear, tGearN;
#endif
#ifdef TEX
uniform sampler2D tAlb;
#endif
#ifdef NORMALMAP
uniform sampler2D tNor;
#endif
#if defined(LIGHTMAP) || defined(GROUND) || defined(FROMGROUND)
uniform sampler2D tLmA, tLmB;
#endif
#ifdef GROUND
uniform sampler2D tAlb, tGrass, tNor, tGrassN, tSplat, tMirror, tLitter, tLitterN, tLa, tLb, tLn, tRock; uniform vec2 screen;
#endif
#ifdef MUD
varying float BY;
#endif
#ifdef SOLID
uniform vec3 solid;
#endif
#ifdef EMIT
uniform float emit;
#endif
vec2 vogel(int i, float a){ float r = sqrt((float(i) + .5)/12.), t = float(i)*2.39996 + a; return r*vec2(cos(t), sin(t)); }
#ifdef FINESHADOW
vec2 fine(int i, float a){ if (i < 16) { float t = float(i)*.3927; return (i - i/2*2 == 0 ? 1.12 : i - i/4*4 == 1 ? .72 : .36)*vec2(cos(t), sin(t)); } float k = float(i - 16), r = sqrt((k + .5)/40.), t = k*2.39996 + a; return r*vec2(cos(t), sin(t)); }
#endif
float moonSh(vec3 p, float a){ vec3 q = p - moonOrg; vec2 c = vec2(dot(q, moonX), dot(q, moonY))/moonHalf; float e = smoothstep(.86, .97, max(abs(c.x), abs(c.y))), s = 0., f = 1.;
  if (e < 1.) { float z = dot(q, -moonDir) - .035;
#ifdef FINESHADOW
    for (int i = 0; i < 16; i++) s += step(z, texture2D(tMoon, c*.5 + .5 + fine(i, a)*.0011).r);
    if (s < .5 || s > 15.5) s /= 16.; else { s = 0.; for (int i = 16; i < 56; i++) s += step(z, texture2D(tMoon, c*.5 + .5 + fine(i, a)*.0011).r); s /= 40.; } } s = mix(s, 1., e);
#else
    for (int i = 0; i < NS; i++) s += step(z, texture2D(tMoon, c*.5 + .5 + vogel(i, a)*.0011).r); s /= float(NS); } s = mix(s, 1., e);
#endif
  q = p - farOrg; c = vec2(dot(q, moonX), dot(q, moonY))/farHalf; float o = max(abs(c.x), abs(c.y)); if (o < .98) { float z = dot(q, -moonDir) - .11; f = 0.; for (int i = 0; i < NF; i++) f += step(z, texture2D(tFar, c*.5 + .5 + vogel(i, a)*.0016).r); f = mix(f/float(NF), 1., smoothstep(.85, .98, o)); }
  return min(s, f); }
float cubeSh(samplerCube m, vec3 v, float a, float w){ float d = length(v); vec3 n = v/d, t = normalize(abs(n.y) < .9 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))), b = cross(n, t); float s = 0.;
#ifdef FINESHADOW
  for (int i = 0; i < 56; i++) { if (i == 16) { if (s < .5 || s > 15.5) return s/16.; s = 0.; } vec2 o = fine(i, a)*w; float z = textureCube(m, n + t*o.x + b*o.y).r; s += z <= 0. ? 1. : step(d - .03 - d*.012, z); } return s/40.; }
#else
  for (int i = 0; i < NS; i++) { vec2 o = vogel(i, a)*w; float z = textureCube(m, n + t*o.x + b*o.y).r; s += z <= 0. ? 1. : step(d - .03 - d*.012, z); } return s/float(NS); }
#endif
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
vec3 lin(vec3 c){ return mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 bump(vec3 n, vec3 tn, float k){ vec3 a = dFdx(P), b = dFdy(P); vec2 u = dFdx(U)*vec2(1., -1.), v = dFdy(U)*vec2(1., -1.); vec3 bp = cross(b, n), ap = cross(n, a); vec3 T = bp*u.x + ap*v.x, B = bp*u.y + ap*v.y; float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); tn = tn*2. - 1.; return normalize(n + (normalize(T*s*tn.x + B*s*tn.y + n*tn.z) - n)*k); }
#ifdef JOIN
vec3 bumpAt(vec3 n, vec3 tn, float k, vec2 ja, vec2 jb){ vec3 a = dFdx(P), b = dFdy(P); vec2 u = ja*vec2(1., -1.), v = jb*vec2(1., -1.); vec3 bp = cross(b, n), ap = cross(n, a); vec3 T = bp*u.x + ap*v.x, B = bp*u.y + ap*v.y; float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); tn = tn*2. - 1.; return normalize(n + (normalize(T*s*tn.x + B*s*tn.y + n*tn.z) - n)*k); }
#endif
${TONES_FRAG}${MARK_FRAG}void main(){
#ifdef MOUTH
  { vec2 q = P.xz - MOUTH.xy; if (abs(dot(q, MOUTHA)) < MOUTH.z && abs(dot(q, vec2(-MOUTHA.y, MOUTHA.x))) < MOUTH.w) discard; }      // the shaft of the crypts (mouth.js)
#endif
  vec3 r = P - eye; float dist = length(r);
#if defined(PLANT) && !defined(LEAFY) && !defined(HOUSE)
  if (GONE > 0. && ign(gl_FragCoord.xy) >= 1. - GONE*(1. - smoothstep(.14, .34, VC.r))) discard;      // the bare branches in there are painted as dark as the hollow and go with it, the trunk stays
#endif
#if defined(LEAFY) && defined(PLANT) && !defined(BLADE)
  if (UPH > .35) { float open = smoothstep(1.2, 1.7, dist); vec3 h = who - eye; float hh = dot(h, h); if (hh > .3 && hh < 200.) { float t = dot(r, h)/hh; if (t > 0. && t < 1.) open = min(open, smoothstep(0., .20, length(r - h*t) - mix(1.25, .62, t))*step(t, .97) + step(.97, t)); } open = min(open, 1. - GONE);
    if (open < 1. && ign(gl_FragCoord.xy) >= open) discard; }      // leaves step aside in front of the camera and between it and the player. The crown the camera has got into goes as a whole (GONE, from touch in nature.js), nobody was ever meant to see its hollow
#ifdef FIN
  { float k = abs(dot(normalize(cross(dFdx(P), dFdy(P))), r/dist)); if (k < .19 && UPH > 6.) discard; }      // a bough seen on its edge would stand up like a fin
#endif
#endif
  vec3 V = -r/dist, fn = normalize(cross(dFdx(P), dFdy(P))); if (dot(fn, V) < 0.) fn = -fn;
  vec3 n = normalize(N); float under = 1.;
#ifdef UPLIT
  n = vec3(0., 1., 0.);
#endif
#if !defined(UPLIT) && !defined(LEAFY)
#ifdef CLOTH
  float inside = step(dot(n, fn), -.06); if (inside > .5) { n = -n; under = .34; }                    // the inside of a sleeve or a skirt: lining, in the dark
  { float k = dot(n, fn); if (k < .12) n = normalize(n + fn*(.12 - k)); }
#elif defined(SKINNED) && !defined(ALPHA)
  { float k = dot(n, fn); if (k < .12) n = normalize(n + fn*(.12 - k)); }   // skin rolled over at a joint is lit like the skin beside it, never as if it faced away
#else
  if (dot(n, fn) < 0.) { n = -n; under = .35; }
#endif
#endif
  vec3 alb = vec3(.5), base; vec3 refl = vec3(0.);
#ifdef TEX
  vec4 tx = texture2D(tAlb, U);
#ifdef TONES
${MARK.before}  tx.rgb = toned(tx.rgb, U);
${MARK.after}#endif
  alb = lin(tx.rgb);
#ifdef ALPHA
  float al = tx.a*(1. + max(0., log2(max(length(dFdx(U*ASIZE)), length(dFdy(U*ASIZE)))))*GROW); al = (al - ALPHA)/max(fwidth(al), 1e-3) + .5; if (al < .05) discard;
#endif
#endif
#ifdef JOIN
  vec2 ja = dFdx(FT.xy), jb = dFdy(FT.xy); float jw = 0.; if (FT.z > .002) { vec3 q = lin(textureGrad(tAlb, FT.xy, ja, jb).rgb); jw = clamp(FT.z*1.5 - .25 + (dot(q, vec3(1.)) - dot(alb, vec3(1.)))*1.4*FT.z*(1. - FT.z), 0., 1.); alb = mix(alb, q, jw); }      // the collar of a limb shows the bark it grew out of
#endif
#ifdef HUE
  alb *= HUE;
#endif
#ifdef DEEP
  { float k = smoothstep(DEEP, .25, UPH); alb *= k*k; }      // no light finds its way down a shaft
#endif
#ifdef LEAFY
  alb *= mix(vec3(.76, .88, .90), vec3(1.40, 1.26, .78), clamp(VC.b + (TI - .5)*.35, 0., 1.));      // no two boughs quite the same green
#elif defined(PLANT)
#ifdef CLEAN
  alb *= .82 + .36*VC.b;
#else
  { float g = VC.g < .004 ? 0. : smoothstep(.52, .60, VC.g*.80 + (vn(P*1.5) - .5)*.85 + (vn(P*6.) - .5)*.26 + (dot(alb, vec3(.333)) - .06)*2.2); alb *= .82 + .36*VC.b; vec3 mx = P*1.35, ma = dFdx(mx), mb = dFdy(mx), mw = pow(abs(normalize(N)), vec3(4.)), ms = vec3(0.); if (g > .003) { mw /= mw.x + mw.y + mw.z; ms = lin(textureGrad(tMoss, mx.zy, ma.zy, mb.zy).rgb*mw.x + textureGrad(tMoss, mx.xz, ma.xz, mb.xz).rgb*mw.y + textureGrad(tMoss, mx.xy, ma.xy, mb.xy).rgb*mw.z); }      // laid on from outside, so it never stretches and runs over every joint
#ifdef JOIN
  if (UPH < .56) alb = mix(alb, vec3(.034, .029, .023), .80*smoothstep(.30, .02, UPH + (vn(P*3.) - .5)*.34 + (vn(P*11.) - .5)*.16));
#endif
  alb = mix(alb, ms*.72, g*.92); }        // moss grows in patches with a ragged edge
#endif
#endif
#ifdef BODY
  // what is painted on the body, from the innermost layer to the outermost
  float cover = 0., iron = 0.; vec3 cn = vec3(.5, .5, 1.); for (int i = 0; i < 6; i++) { float l = (i < 4 ? GEAR[i] : GEAR5[i - 4]) - 1.; if (l < -.5) continue; vec4 g = texture(tGear, vec3(U, l)); if (g.a < .003) continue; alb = mix(alb, lin(g.rgb), g.a); vec4 gn = texture(tGearN, vec3(U, l)); cn = mix(cn, gn.xyz, g.a); iron = mix(iron, 1. - gn.a, g.a); cover = max(cover, g.a); }      // the fourth number of a bump picture: 1 cloth and leather, 0 bare metal
#endif
#ifdef ADDED
  alb = lin(texture(tGear, vec3(U, GEAR)).rgb); float iron = 0.;
#endif
#ifdef SOLID
  alb = solid;
#endif
#ifdef CLOTH
  alb *= mix(1., .30, inside);
#endif
#ifdef UPLIT
  alb *= .622;
#endif
#ifdef BODY
  n = bump(n, mix(texture2D(tNor, U).xyz, cn, cover), mix(NORMALMAP, .60, cover));
#elif defined(ADDED)
  if (inside < .5) { vec4 gn = texture(tGearN, vec3(U, GEAR)); n = bump(n, gn.xyz, .55); iron = 1. - gn.a; }
#elif defined(JOIN)
  { vec3 m = bump(n, texture2D(tNor, U).xyz, NORMALMAP); if (jw > 0.) m = normalize(mix(m, bumpAt(n, textureGrad(tNor, FT.xy, ja, jb).xyz, NORMALMAP, ja, jb), jw)); n = m; }
#elif defined(NORMALMAP)
  n = bump(n, texture2D(tNor, U).xyz, NORMALMAP);
#endif
#ifdef MUD
  { float m = clamp((vn(P*4.5)*.5 + vn(P*9.)*.25 + vn(P*18.)*.125 + .06)*1.1 - 2.5*(P.y - BY) + .02, 0., 1.)*.82; alb = mix(alb, vec3(.036, .030, .025), m); }
#endif
  float wet = 0.; vec2 LU = vec2(P.x + 340.5, 125.5 - P.z)/720.; vec4 sh = texture2D(tShade, LU);
#ifdef GROUND
  vec3 la = texture2D(tLa, LU).rgb, lb = texture2D(tLb, LU).rgb, ln = texture2D(tLn, LU).rgb; vec2 he = smoothstep(vec2(0.), vec2(.10), U2)*smoothstep(vec2(0.), vec2(.10), 1. - U2); float hk = he.x*he.y, w1 = vn(P*.9), w2 = vn(P*3.7), w3 = vn(P*.11), rag = (w1 - .5)*.55 + (w2 - .5)*.40;
  n = normalize(vec3(ln.r*2. - 1., 0., ln.g*2. - 1.)); { vec2 q = ln.rg*2. - 1.; n = normalize(vec3(q.x, sqrt(max(.02, 1. - dot(q, q))), q.y)); }
  vec3 sp = texture2D(tSplat, U2).rgb*hk; sp.r = mix(1. - smoothstep(.30, .66, la.r + rag), sp.r, hk);
  vec3 dirt = lin(texture2D(tAlb, U).rgb)*mix(vec3(2.7, 2.35, 1.95), vec3(1.), hk), gr = lin(mix(texture2D(tGrass, U).rgb, texture2D(tGrass, U.yx*.37 + .3).rgb, .45*smoothstep(8., 45., dist)))*vec3(.96, 1.17, .80); gr *= mix(vec3(.86, .92, .92), vec3(1.16, 1.08, .86), w3);
  float mo = smoothstep(.25, .75, lb.g + rag*.7); { float g1 = dot(gr, vec3(.3, .6, .1)); gr = mix(gr, mix(g1*vec3(1.50, 1.02, .58), g1*vec3(1.28, .72, .92), smoothstep(.45, .70, vn(P*.31))), mo*.82); }
  { float fu = dot(P.xz, vec2(.139, .990))*5.7, k = smoothstep(.35, .65, lb.b + rag*.5); vec3 so = dirt*vec3(.40, .33, .29)*(.70 + .38*sin(fu)); gr = mix(gr, so, k); n = normalize(n + vec3(.139, 0., .990)*cos(fu)*.34*k*smoothstep(50., 15., dist)); }
  { float k = smoothstep(.30, .70, lb.r + rag*.6); vec3 sa = (dot(dirt, vec3(.33))*.75 + .012)*vec3(6.6, 5.3, 3.5); sa *= .86 + .28*w1; gr = mix(gr, sa, k); dirt = mix(dirt, sa, k*.8); }
  alb = mix(dirt, gr, sp.r); alb = mix(alb, vec3(.012, .011, .010), sp.b*.62); alb = mix(alb, vec3(.010, .011, .013), sp.g*.8);
  float lit = smoothstep(.30, .62, sh.g + (vn(P*1.3) - .5)*.34 + (vn(P*5.) - .5)*.22 + la.g*.62)*(1. - sp.g)*smoothstep(.2, .7, sp.r + .25); alb = mix(alb, lin(texture2D(tLitter, U).rgb), lit); n = bump(n, mix(mix(texture2D(tNor, U).xyz, texture2D(tGrassN, U).xyz, sp.r), texture2D(tLitterN, U).xyz, lit), .8 - .8*sp.g); wet = clamp(sp.g*5. - 3.6, 0., 1.);
  { float k = smoothstep(.36, .62, la.b + rag*.5); if (k > .002) { vec3 m = pow(abs(n), vec3(3.)); m /= m.x + m.y + m.z; vec3 q = P*.27, a1 = dFdx(q), b1 = dFdy(q); vec3 ro = lin(textureGrad(tRock, q.zy, a1.zy, b1.zy).rgb*m.x + textureGrad(tRock, q.xz, a1.xz, b1.xz).rgb*m.y + textureGrad(tRock, q.xy, a1.xy, b1.xy).rgb*m.z); alb = mix(alb, ro*(.72 + .5*vn(P*vec3(.35, 1.3, .35))), k); } }
#endif
  vec3 amb = openSky*moonMul, bounce = vec3(0.);
#ifdef GROUND
  float hol = mix(ln.b, 1., hk);
#else
  const float hol = 1.;
#endif
#ifdef PLANT
  amb *= VC.r*(.56 + .30*n.y + .26*dot(n, normalize(vec3(moonDir.x, .15, moonDir.z))));
#ifdef LEAFY
  amb *= 1.18;
#endif
#ifdef LOW
  amb *= mix(sh.r, 1., smoothstep(.8, 4.5, UPH));
#endif
#endif
#ifdef LIGHTMAP
  { vec3 a = texture2D(tLmA, U2).rgb, b = texture2D(tLmB, U2).rgb; amb = a*a*lmMaxA*moonMul*under; bounce = b*b*lmMaxB; }
#endif
#if defined(GROUND) || defined(FROMGROUND)
  { vec2 q = vec2(P.x + 12., P.z + 12.)/24.; vec3 a = texture2D(tLmA, q).rgb, b = texture2D(tLmB, q).rgb; vec2 e = smoothstep(vec2(0.), vec2(.06), q)*smoothstep(vec2(0.), vec2(.06), 1. - q); float k = e.x*e.y; amb = mix(openSky*hol, a*a*lmMaxA, k)*moonMul; bounce = b*b*lmMaxB*k; amb *= sh.r; }
#endif
#ifdef FROMGROUND
#ifndef UPLIT
  amb *= .62 + .38*n.y; 
#endif
#endif
#ifdef DARKCARD
  amb *= .55;
#endif
  float a = ign(gl_FragCoord.xy)*6.2832; vec3 L = amb + bounce, gloss = vec3(0.); vec3 wp = P + fn*.012;
#ifdef SKINWARM
#ifdef BODY
  float wrapK = .32*(1. - cover);
#else
  float wrapK = .32;
#endif
#else
  const float wrapK = 0.;
#endif
#ifdef LEAFY
  { wp = P + n*.12 + moonDir*.10; float d = dot(n, moonDir), nl = max(0., d*.75 + .25), thru = pow(max(dot(-V, moonDir), 0.), 4.)*.9; L += moonCol*moonMul*(nl + thru)/PI*moonSh(wp MOONOFF, a)*(.35 + .65*VC.r); }
#else
#ifdef JOIN
  wp += normalize(N)*.07;      // round wood seen by the wide shadow map: keep clear of its own steps
#endif
  float nl = max((dot(n, moonDir) + wrapK)/(1. + wrapK), 0.); if (nl > 0.) L += moonCol*moonMul*nl/PI*moonSh(wp MOONOFF, a);
#endif
#if !defined(LIGHTMAP) && !defined(GROUND) && !defined(UPLIT)
  { float f = max(dot(n, fillDir), 0.)/PI*.5;
#ifdef PLANT
  f *= VC.r;
#endif
  L += fillCol*moonMul*f; }
#endif
  for (int i = 0; i < NL; i++) { vec3 q = lp[i] - P; float d2 = max(dot(q, q), NEARLAMP), w = max((dot(n, q)/sqrt(d2) + wrapK)/(1. + wrapK), 0.); if (w <= 0. || lc[i].x + lc[i].y <= 0.) continue; float s = 1.;
    if (i == 0) { float uy = -q.y/sqrt(d2); s = cubeSh(tLan, wp - lp[0], a, .035)*(1. - smoothstep(.58, .82, uy))*(1. - .85*smoothstep(.74, .93, -uy)); }
#ifndef CARRIED
    #ifdef SKINNED
    if (i == 3 && ROW > .5) s = cubeSh(tPly, wp - lp[3], a, .03);
#else
    if (i == 3) s = cubeSh(tPly, wp - lp[3], a, .03);
#endif
#endif
    L += lc[i]*w*s/(d2*PI);
#ifdef SHINE
    { vec3 hv = normalize(q/sqrt(d2) + V); gloss += lc[i]*s/d2*pow(max(dot(n, hv), 0.), SHINE)*w; }
#endif
  }
  if (waveK > .001) { vec2 o = P.xz - wave.xz; float d = length(o), an = atan(o.y, o.x), e = wave.w + sin(an*5. + wave.w*.7)*.16 + sin(an*13. - wave.w)*.09 + (vn(vec3(P.xz*1.7, wave.w*.6)) - .5)*.9, q = e - d, f = q > 0. ? exp(-q*.95) : exp(q*7.), t = .55 + .9*vn(vec3(P.xz*vec2(7., 7.), wave.w*2.3)); L += vec3(5.4, 2.7, .85)*waveK*f*t*(.45 + .55*max(n.y, 0.))*exp(-max(0., P.y - wave.y)*.55)*smoothstep(0., 1.2, wave.w); }
#if defined(HOUSE)
  L += vec3(1., .47, .165)*VC.a*VC.a*3.4*(.90 + .10*sin(P.x*.7 + time*5.3)*sin(time*3.1 + P.z));      // its own windows and lamps, baked
#elif defined(GROUND)
  L += vec3(1., .47, .165)*sh.b*sh.b*1.25*(.6 + .4*n.y);
#elif defined(PLANT)
  L += vec3(1., .47, .165)*sh.b*sh.b*1.1*smoothstep(4.5, .3, UPH);
#endif
#ifdef SKINWARM
#ifdef BODY
  float bare = 1. - cover;
#else
  const float bare = 1.;
#endif
  { vec3 hue = dot(L, vec3(.30, .55, .15))*vec3(1.24, .95, .70); L = mix(L, hue, SKINWARM*bare); }   // blood under the skin: moonlight never turns it grey
#endif
  vec3 col = alb*L;
#ifdef SHINE
#ifdef BODY
  gloss *= 1. - .85*cover + 2.6*iron;
#endif
#ifdef ADDED
  gloss *= iron;
#endif
  col += gloss*SHINEK;
#endif
#if defined(BODY) || defined(ADDED)
  if (iron > .01) { vec3 R = reflect(-V, n), hv = normalize(moonDir + V); col += iron*sqrt(alb)*(openSky*moonMul*(.06 + .94*smoothstep(-.30, .80, R.y))*.17 + moonCol*moonMul*pow(max(dot(n, hv), 0.), 22.)*.30*moonSh(wp, a)); }      // worn iron: a little of the sky, and the moon on the rims
#endif
#ifdef STEEL
  { float hi = max(alb.r, max(alb.g, alb.b)), lo = min(alb.r, min(alb.g, alb.b)), bare = 1. - smoothstep(.16, .42, (hi - lo)/max(hi, 1e-3)); vec3 R = reflect(-V, n), hv = normalize(moonDir + V);   // bare metal mirrors the sky and catches the moon, leather and wood do not
    col += bare*sqrt(hi)*(openSky*moonMul*(.10 + .90*smoothstep(-.35, .75, R.y))*STEEL + moonCol*moonMul*pow(max(dot(n, hv), 0.), 36.)*.55*moonSh(wp, a)); }
#endif
#ifdef LIT
  col += alb*emit*pow(clamp(VC.b*2., 0., 1.), 2.2);      // some rooms have one candle, some a fire
#elif defined(EMIT)
  col += alb*emit;
#endif
#ifdef GROUND
  if (wet > 0.) { float F = (.045 + .955*pow(1. - max(dot(vec3(0., 1., 0.), V), 0.), 5.))*wet; vec3 m = texture2D(tMirror, gl_FragCoord.xy/screen).rgb; col = mix(col, m, F); }
#endif
  col = haze(col, r, dist);
#ifdef ALPHA
  gl_FragColor = vec4(col, clamp(al, 0., 1.));
#else
  gl_FragColor = vec4(col, 1.);
#endif
#ifdef HOLES
  gl_FragColor = gl_FrontFacing ? vec4(vec3(.02), 1.) : vec4(9., 0., 9., 1.);   // test view: any surface seen from its inside is pink
#endif
}`;
S.skyVertexShader = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; uniform vec3 eye; varying vec3 D; void main(){ D = position; gl_Position = viewProjection*vec4(position*400. + eye, 1.); }`;
S.skyFragmentShader = common + `varying vec3 D; uniform sampler2D tSky; uniform float skyMax, drift;
void main(){ vec3 d = normalize(D); vec3 c = textureLod(tSky, vec2(fract(.5 + atan(d.x, -d.z)/(2.*PI) + drift), .5 - asin(clamp(d.y, -1., 1.))/PI), 0.).rgb; gl_FragColor = vec4(haze(c*c*skyMax*moonMul, d*400., 400.), 1.); }`;
// ---- picture finish: the same glow, film curve and colour grade as the Blender pictures ----
S.brightFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) s += min(max(texture2D(textureSampler, vUV + (vec2(float(x), float(y))*2. - 1.)*px).rgb - .45, 0.), 8.); gl_FragColor = vec4(s*.25, 1.); }`;
S.blurFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 stepv; uniform float sigma; void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -12; i <= 12; i++) { float x = float(i)*sigma*.24, k = exp(-.5*x*x/(sigma*sigma)); s += texture2D(textureSampler, vUV + stepv*x).rgb*k; w += k; } gl_FragColor = vec4(s/w, 1.); }`;
S.copyFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; void main(){ gl_FragColor = texture2D(textureSampler, vUV); }`;
S.gradeFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler, tScene, tB1, tB2; uniform float ex, glow, time;
void main(){ vec3 a = texture2D(tScene, vUV).rgb + glow*(texture2D(tB1, vUV).rgb*.9 + texture2D(tB2, vUV).rgb*.8 + texture2D(textureSampler, vUV).rgb*.8); vec3 x = a*ex*.62; x = clamp(x*(2.51*x + .03)/(x*(2.43*x + .59) + .14), 0., 1.);
  float l = dot(x, vec3(1./3.)); x += pow(1. - l, 3.)*vec3(-.004, .001, .010); x = clamp(l + (x - l)*1.08, 0., 1.); x = mix(x*12.92, 1.055*pow(max(x, vec3(1e-9)), vec3(1./2.4)) - .055, step(.0031308, x));
  float n = fract(52.9829189*fract(dot(gl_FragCoord.xy + time*5.588, vec2(.06711056, .00583715)))); gl_FragColor = vec4(x + (n - .5)/255., 1.); }`;
S.waterVertexShader = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; varying vec3 P; void main(){ P = position; gl_Position = viewProjection*vec4(position, 1.); }`;
S.waterFragmentShader = common + `varying vec3 P; uniform sampler2D tDeep, tSky; uniform float skyMax, time, which;
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }

void main(){ vec3 r = P - eye; float dist = length(r); vec3 V = -r/dist; vec2 LU = vec2(P.x + 340.5, 125.5 - P.z)/720.; vec4 t = texture2D(tDeep, LU); vec2 o = max(-LU, LU - 1.); float d = mix(((which > .5 ? t.g : t.r) - .5)*8., 4., smoothstep(0., .03, max(o.x, o.y))); if (d < -.02) discard;
  float calm = which > .5 ? .38 : 1., fa = 1./(1. + dist*.025); vec2 g = vec2(0.); vec2 q = P.xz + 1.3*vec2(vn(vec3(P.xz*.13, time*.05)), vn(vec3(P.zx*.13, time*.05)));
  g += vec2(.8, .6)*cos(dot(q, vec2(.8, .6))*.55 + time*.75)*.055; g += vec2(-.35, .94)*cos(dot(q, vec2(-.35, .94))*.95 - time*.95)*.05; g += (vec2(vn(vec3(q*1.1 + time*.22, time*.25)), vn(vec3(q.yx*1.1 - time*.18, time*.25))) - .5)*.34*fa; g += (vec2(vn(vec3(q*3.1 - time*.3, 1.)), vn(vec3(q.yx*3.1 + time*.3, 2.))) - .5)*.22*fa*fa;
  vec3 n = normalize(vec3(g.x*calm, 1., g.y*calm)); float F = .03 + .97*pow(1. - max(dot(n, V), 0.), 5.); vec3 e = reflect(-V, n); e.y = abs(e.y) + .02; e = normalize(e);
  vec3 sk = textureLod(tSky, vec2(fract(.5 + atan(e.x, -e.z)/(2.*PI)), .5 - asin(clamp(e.y, -1., 1.))/PI), 2.).rgb; sk = sk*sk*skyMax*moonMul; vec3 light = (openSky + moonCol*max(moonDir.y, 0.)/PI)*moonMul;
  vec3 col = mix(light*mix(vec3(.10, .15, .13), vec3(.018, .042, .055), smoothstep(.1, 2.6, d)), sk, F*.9); float gl = pow(max(dot(normalize(V + moonDir), n), 0.), 220.); col += moonCol*moonMul*gl*1.6*calm;
  float nz = vn(vec3(P.xz*.45, time*.06)), rag = vn(vec3(P.xz*2.6, time*.25)), foam = 0.; if (which < .5) { float wv = sin(d*5.2 + time*.85 + nz*5.); foam = smoothstep(.72, .97, wv)*smoothstep(1.35, .25, d)*smoothstep(.34, .60, rag); foam = max(foam, smoothstep(.16, .03, d + (rag - .5)*.16)*.8); } else foam = smoothstep(.07, .01, d + (rag - .5)*.05)*.35;
  col = mix(col, light*vec3(.72, .76, .78), foam*.8); gl_FragColor = vec4(haze(col, r, dist), clamp(smoothstep(0., .75, d)*.90 + F*.6 + foam, 0., 1.)); }`;
S.bakeVertexShader = `precision highp float; attribute vec3 position, normal; attribute vec2 uv; attribute vec4 color, world0, world1; uniform float rows; varying vec2 U; varying vec3 N; varying vec4 VC;
void main(){ float t = world0.x; vec3 f = vec3(sin(t), 0., cos(t)), r = vec3(-f.z, 0., f.x); vec2 q = vec2(dot(position, r)/world0.w*.5 + .5, (position.y - world1.x)/world1.y); U = uv; N = normal; VC = color; gl_Position = vec4((vec2(world0.y, world0.z) + q)/vec2(8., rows)*2. - 1., clamp(dot(position, f)/40., -.99, .99), 1.); }`;
S.bakeFragmentShader = `precision highp float; varying vec2 U; varying vec3 N; varying vec4 VC; uniform sampler2D tAlb;
vec3 lin(vec3 c){ return mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.04045, c)); }
void main(){ vec4 t = texture2D(tAlb, U);
#ifdef ALPHA
if (t.a < ALPHA) discard;
#endif
#ifdef FACING
gl_FragColor = vec4(normalize(N)*.5 + .5, 1.);
#else
vec3 a = lin(t.rgb);
#ifdef LEAFY
a *= mix(vec3(.76, .88, .90), vec3(1.40, 1.26, .78), VC.b);
#else
a *= .82 + .36*VC.b;
#endif
gl_FragColor = vec4(sqrt(a*VC.r), 1.);
#endif
}`;
S.cardVertexShader = `precision highp float; attribute vec3 position; attribute vec4 world0, world1, world2; uniform mat4 viewProjection; uniform vec3 eye; uniform float rows; varying vec3 P; varying vec2 U; varying float UPH, TI; flat varying vec2 TURN;
void main(){ vec3 d = world0.xyz - eye; float s = world0.w; vec2 f = normalize(d.xz); float a = floor((atan(f.x, f.y) - world1.y)/6.2831853*8. + .5); a = mod(a, 8.); P = world0.xyz + vec3(-f.y, 0., f.x)*position.x*world1.z*s + vec3(0., (world1.w + position.y*world2.x)*s, 0.); UPH = position.y; TURN = vec2(cos(world1.y), sin(world1.y));
U = (vec2(a, world1.x) + vec2(position.x*.5 + .5, position.y))/vec2(8., rows); TI = fract(sin(dot(floor(world0.xz*8.), vec2(12.99, 78.23)))*43758.5); gl_Position = viewProjection*vec4(P, 1.); }`;
S.cardFragmentShader = common + `varying vec3 P; varying vec2 U; varying float UPH, TI; flat varying vec2 TURN; uniform sampler2D tAlb, tNor;
void main(){ vec3 r = P - eye; float dist = length(r); vec3 V = -r/dist; vec4 t = texture2D(tAlb, U); vec2 sz = vec2(textureSize(tAlb, 0)); float lod = max(0., log2(max(length(dFdx(U*sz)), length(dFdy(U*sz))))); float al = t.a*(1. + lod*.22); al = (al - .45)/max(fwidth(al), 1e-3) + .5; if (al < .05) discard;
  vec3 alb = t.rgb/max(t.a, .06); alb *= alb; alb *= mix(vec3(.88, .94, .95), vec3(1.18, 1.12, .90), TI); vec4 q = texture2D(tNor, U); vec3 o = normalize(q.xyz/max(q.a, .06)*2. - 1. + vec3(0., .001, 0.)), n = vec3(TURN.x*o.x + TURN.y*o.z, o.y, -TURN.y*o.x + TURN.x*o.z);
  vec3 L = openSky*moonMul*1.18*(.56 + .30*n.y + .26*dot(n, normalize(vec3(moonDir.x, .15, moonDir.z)))); L *= mix(.62, 1., smoothstep(0., .35, UPH)); float nl = max(0., dot(n, moonDir)*.75 + .25), thru = pow(max(dot(-V, moonDir), 0.), 4.)*.9; L += moonCol*moonMul*(nl + thru)/PI*.62; L += fillCol*moonMul*max(dot(n, fillDir), 0.)/PI*.5;
  for (int i = 0; i < NL; i++) { if (i == 3 || lc[i].x + lc[i].y <= 0.) continue; vec3 k = lp[i] - P; float d2 = max(dot(k, k), 4.); L += lc[i]*max(dot(n, k)/sqrt(d2), 0.)/(d2*PI); }
  gl_FragColor = vec4(haze(alb*L, r, dist), clamp(al, 0., 1.)); }`;
S.flameVertexShader = `precision highp float; attribute vec3 position; attribute vec4 world0, world1; uniform mat4 viewProjection; uniform vec3 eye; varying vec3 P; varying vec2 U; varying float SEED; void main(){ vec3 d = world0.xyz - eye; vec2 f = normalize(d.xz); U = position.xy; SEED = world1.x; P = world0.xyz + vec3(-f.y, 0., f.x)*position.x*world0.w*.55 + vec3(0., position.y*world0.w*1.35, 0.); gl_Position = viewProjection*vec4(P - normalize(P - eye)*.25, 1.); }`;
S.flameFragmentShader = common + `varying vec3 P; varying vec2 U; varying float SEED; uniform float time;
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }

void main(){ float y = U.y, t = time*.80 + SEED, h = -1.; float x = U.x + (vn(vec3(y*2.3 - t*1.2, SEED, 0.)) - .5)*.34*y;
  for (int i = 0; i < 5; i++) { float k = float(i), g = vn(vec3(k*5.1 + SEED, t*(.9 + .13*k), 3.)), top = (i == 0 ? .74 : .34 + .10*mod(k, 2.)) + .34*g, c0 = i == 0 ? 0. : (k - 2.5)*.29 + .05*sin(t*1.3 + k*2.), yy = y/top; if (yy > 1.) continue; float bend = (vn(vec3(y*3. - t*1.5, k*7. + SEED, 1.)) - .5)*.40*yy, w = (i == 0 ? .42 : .25)*pow(1. - yy, .72)*smoothstep(-.35, .16, yy); h = max(h, (1. - abs(x - c0*(1. - .45*yy) - bend)/max(w, .001))*(1.10 - .30*yy) - yy*.30 + (i == 0 ? .12 : 0.)); }
  h += (vn(vec3(x*6.5, y*4.6 - t*2.3, SEED)) - .5)*.55; h -= smoothstep(.10, 0., y)*.35; if (h < .02) discard; vec3 c = mix(vec3(.55, .05, .01), vec3(1.6, .34, .03), smoothstep(.08, .22, h)); c = mix(c, vec3(3.0, 1.15, .14), smoothstep(.30, .42, h)); c = mix(c, vec3(4.2, 2.7, .85), smoothstep(.62, .78, h)); vec3 r = P - eye; float dist = length(r); gl_FragColor = vec4(haze(c, r, dist), smoothstep(.02, .14, h)*.94); }`;
S.smokeVertexShader = `precision highp float; attribute vec3 position; attribute vec4 world0; uniform mat4 viewProjection; uniform vec3 eye; uniform float time; varying vec3 P; varying vec2 U; varying float A, SEED;
void main(){ float f = fract(world0.w), t = fract(time*.055 + f), s = .22 + 1.55*pow(t, .8); SEED = world0.w*17.; A = smoothstep(0., .10, t)*pow(1. - t, 1.4); vec3 c = world0.xyz + vec3(t*t*3.6 + .25*sin(time*.4 + SEED)*t, t*6.2, t*t*1.5 + .25*cos(time*.33 + SEED)*t); vec2 d = normalize(c.xz - eye.xz); U = position.xy; P = c + vec3(-d.y, 0., d.x)*position.x*s + vec3(0., position.y*s, 0.); gl_Position = viewProjection*vec4(P, 1.); }`;
S.smokeFragmentShader = common + `varying vec3 P; varying vec2 U; varying float A, SEED; uniform float time;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
void main(){ float r = length(U); if (r > 1.) discard; float n = n2(U*2.1 + SEED + time*.07)*.62 + n2(U*4.6 - SEED - time*.05)*.38, a = smoothstep(1., .10, r + (n - .5)*.80)*A*.85; if (a < .004) discard;
  vec3 c = (hazeSky*1.25 + openSky*.10)*moonMul*(.80 + .7*n + .30*U.y), q = P - eye; float dist = length(q); gl_FragColor = vec4(haze(c, q, dist), a); }`;
S.veilVertexShader = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 viewProjection; varying vec3 P; varying vec2 U; void main(){ P = position; U = uv; gl_Position = viewProjection*vec4(P, 1.); }`;
S.veilFragmentShader = common + `varying vec3 P; varying vec2 U; uniform float time;
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }

void main(){ vec2 q = (U - vec2(.5, .42))*vec2(3., 4.2); float t = time*.16, l = length(q), a = l*1.1 - t*1.2; q = mat2(cos(a), -sin(a), sin(a), cos(a))*q; vec2 o = vec2(vn(vec3(q*1.1, t)), vn(vec3(q*1.1 + 9., t))); float n = vn(vec3(q*1.5 + o*2.4, t*1.3)), m = 1. - abs(n*2. - 1.); float v = smoothstep(.62, .95, m); vec3 c = mix(vec3(.003, .012, .012), vec3(.014, .10, .075), smoothstep(.25, .85, n)); float th = smoothstep(.86, .99, m)*(.55 + .9*vn(vec3(q*5., t))); c += vec3(.16, .95, .62)*th*smoothstep(2.6, .3, l); c += vec3(.05, .30, .20)*v*.45; c += vec3(.10, .50, .34)*exp(-l*l*2.2)*.45; vec3 r = P - eye; float dist = length(r); gl_FragColor = vec4(haze(c, r, dist), 1.); }`;
