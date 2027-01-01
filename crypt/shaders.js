// One surface shader for the vault: light from any number of torches, each with its own plan of what it can see, soft light baked into the points, dark mist. Colours stay linear until the final grade.
import { Effect } from "@babylonjs/core/Materials/effect"; import { SPAN, FRONT, STRIP, BOTH, LOOSE } from "./cloth.js";
import { TONES_VERT, TONES_FRAG } from "../tones.js"; import { VISAGE_VERT, MARK_VERT, MARK_FRAG, MARK } from "../visage.js";
import { moltenGLSL, heatGLSL } from './melt-shader.js';
import { airGLSL, lowMistGLSL } from './air.js';
import { EARLY_HEIGHT_RANGE } from './light.js';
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
 attribute vec3 position;
#ifdef TONE
attribute vec4 tone;
varying vec3 painted;
varying float stoneOpen;
#ifdef LAID
attribute vec4 cellHome;
flat varying vec3 stoneHome;
#else
attribute vec4 world0, world1, world2, world3, stoneTint;
// AT is a single instance origin. Interpolating it rounds pixels on
// the shaft rim to opposite sides of the ember and haze boundary.
flat varying vec3 AT;
#endif
#endif
#ifdef CARVED
attribute vec4 normal;
#ifndef INWALL
varying vec2 LOOK;
#endif
#ifdef HOT_KERB
flat varying vec2 inward;
#endif
#else
attribute vec3 normal;
#endif
attribute vec2 uv;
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
#ifdef PLANT
#ifdef JOIN
attribute vec3 foot; varying vec3 FT;
#endif
attribute vec4 world0, world1, world2, world3, color; varying vec4 VC; flat varying vec3 AT; varying float TI, UPH; uniform float time;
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
#elif defined(PLANT) || defined(CARVED)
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
${TONES_VERT}${VISAGE_VERT}${MARK_VERT}void main(){ mat4 W_ = WORLD; vec3 pp = position, nn = normal.xyz;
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
w.xyz = sway(w.xyz, world3.xyz, color.a); VC = color; AT = world3.xyz;
#ifdef JOIN
FT = foot;
#endif
 UPH = w.y - world3.y; TI = fract(sin(dot(floor(world3.xz*8.), vec2(12.99, 78.23)))*43758.5);
#endif
P = w.xyz;
#ifdef TONE
painted = tone.rgb * 2.;
stoneOpen = tone.a;
#ifdef LAID
stoneHome = cellHome.xyz;
#else
painted *= stoneTint.rgb;
AT = world3.xyz;
#ifndef INWALL
// Local +Z points out of a buttress. SNORM8 stores centimetres / 127.
LOOK = normalize(world2.xyz).xz * normal.w * 1.27;
#endif
#ifdef HOT_KERB
  inward=normalize(world2.xz);
#ifdef CORNER
  inward=normalize(inward-normalize(world0.xz));
#endif
#endif
// The mason can stretch a carved piece on an individual axis.
nn /= max(vec3(1e-8), vec3(dot(world0.xyz,world0.xyz),dot(world1.xyz,world1.xyz),dot(world2.xyz,world2.xyz)));
#endif
#endif
 N = mat3(W_)*nn;
#ifdef CARRY
carry(w.xyz, N); P = w.xyz;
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
#if defined(EMBER) && defined(PLANT)
U = w.xz/12.;      // one sheet over 12 x 12 m, laid by the world
#elif defined(WORLDUV) && defined(PLANT)
U = vec2(dot(w.xyz, normalize(world0.xyz)), -dot(w.xyz, normalize(world1.xyz)))/WORLDUV;      // rock runs on from piece to piece, wherever they stand
#endif
#ifdef UV2
U2 = uv2;
#endif
gl_Position = viewProjection*w;
#ifdef BODY
  // a leg just under the skirt is sorted as if it were a little further away, so a knee pressing into the cloth never shows through it (45, 49 thighs, 46, 50 calves), a raised thigh further still. A leg that carries the cloth (wears(5)) is well under it and hardly needs that
  vec2 leg = vec2(0.); for (int i = 0; i < 4; i++) { int b = int(matricesIndices[i] + .5); float w1 = matricesWeights[i]; if (b == 45 || b == 49) leg[b == 45 ? 0 : 1] += w1*(1. + 1.7*smoothstep(.64, .80, position.y)); else if (b == 46 || b == 50) leg[b == 46 ? 0 : 1] += w1*.45; }
  if (leg.x + leg.y > .01 && wears(1).z > .5) { vec4 g = wears(5); vec2 a = min(vec2(1.), vec2(length(g.xy), length(g.zw))), away = mix(leg*(.13 + .22*smoothstep(.74, .90, position.y)*smoothstep(.75, .25, (W_*vec4(0., 1., 0., 0.)).y)), min(leg, vec2(1.))*UNDER, a); vec4 q = viewProjection*vec4(w.xyz + normalize(w.xyz - eye)*(away.x + away.y), 1.); gl_Position.z = q.z/q.w*gl_Position.w; }
#endif
}`;
S.depthVertexShader = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec3 P; varying vec2 U;
#ifdef CARVED
attribute vec4 world0, world1, world2, world3;
#elif defined(PLANT)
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
#elif defined(PLANT) || defined(CARVED)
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
w.xyz = sway(w.xyz, world3.xyz, color.a);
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
uniform vec3 eye, fog; uniform float sig; uniform vec4 ember; uniform float emberY;
#define PI 3.14159265
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }
${airGLSL}`;
S.worldFragmentShader = common + `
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
#define NEARLAMP .50
#else
#define NEARLAMP .60
#endif
varying vec3 P, N;
#ifdef TEMPER
uniform sampler2D tForge;
#endif
#ifdef TONE
varying vec3 painted;
varying float stoneOpen;
#ifdef LAID
flat varying vec3 stoneHome;
#else
flat varying vec3 AT;
#ifndef INWALL
varying vec2 LOOK;
#endif
#ifdef HOT_KERB
flat varying vec2 inward;
#endif
#endif
#endif
#if defined(GLOOM_HALLS) || defined(GLOOM_FLOOR)
#define PLAYER_POOL
#endif
#if defined(TONE) || defined(PLANT) || defined(PLAYER_POOL)
uniform vec3 who;
#endif
#if defined(TONE) || defined(BOOT_CONTACT)
uniform highp sampler2D tBones;
uniform vec4 heelL, heelR, toeL, toeR;
// A point on a boot sole in the pose that the game draws this frame.
vec3 solePoint(vec4 rest) {
  int x = int(rest.w);
  vec4 p = vec4(rest.xyz, 1.);
  return vec3(dot(texelFetch(tBones, ivec2(x, 0), 0), p),
              dot(texelFetch(tBones, ivec2(x+1, 0), 0), p),
              dot(texelFetch(tBones, ivec2(x+2, 0), 0), p));
}
float soleShade(vec3 point, vec3 a, vec3 b) {
  vec2 v = b.xz - a.xz;
  float t = clamp(dot(point.xz-a.xz, v)/max(dot(v,v), .0001), 0., 1.);
  vec3 r = point - mix(a,b,t);
  // The farther the boot lifts off this tread, the fainter its contact.
  float d2 = dot(r.xz,r.xz);
  return (.59*exp(-155.*d2) + .25*exp(-35.*d2)) * exp(-48.*r.y*r.y);
}
#endif
 varying vec2 U, U2;
#ifdef SKINNED
varying float ROW;
#endif
uniform samplerCube tLan, tPly; uniform highp sampler2D tLights, tCells, tDistrict; uniform sampler2D tVis; uniform highp sampler2DArray tShade; uniform vec4 grid, shade4; uniform vec2 shNo, shK; uniform vec3 amb0, amb1; uniform float time;
#ifdef GLOOM_FLOOR
uniform vec4 mateLamp[3];
#endif
#ifdef STAGE
uniform float stage; uniform vec3 stageAt[2];
#endif
#if defined(EARLY_GROUND) || defined(GLOOM_FLOOR)
float groundMetres(float blue){ return blue * ${f(EARLY_HEIGHT_RANGE)}; }
#endif
${lowMistGLSL}
#ifdef PLAYER_POOL
uniform vec3 gloomPool;
#endif
#ifdef GLOOM_HALLS
uniform vec4 gloomRooms[GLOOM_HALLS];
// Measure the fade from the room bounds at the mouth of a passage.
float inDarkHall(vec2 p) {
  float nearest=1.e5;
  for(int i=0;i<GLOOM_HALLS;i++){
    vec4 r=gloomRooms[i];
    vec2 gap=abs(p-r.xy)-r.zw;
    nearest=min(nearest,max(gap.x,gap.y));
  }
  return 1.-smoothstep(.15,2.85,nearest);
}
#endif
#if defined(EARLY_GROUND) && !defined(SKINNED) && !defined(GLOOM_FLOOR)
// A curved wall can cross several cells of the same single-level hollow.
// Blend only the ambient colour in world space. Keep the lamp flags and
// the visibility lookups discrete. Empty neighbours contribute no weight.
vec4 earlyLight(ivec2 cell) {
  vec4 light=texelFetch(tDistrict,cell,0);
  return vec4(light.rgb,step(.5,light.a));
}
vec3 hollowAmbient(vec2 pos,vec3 fallback) {
  vec2 p=clamp((pos-grid.xy)/6.-.5,vec2(0.),grid.zw-1.);
  ivec2 a=ivec2(p), b=min(a+1,ivec2(grid.zw)-1);
  vec2 f=smoothstep(vec2(.2),vec2(.8),fract(p));
  vec4 n=mix(earlyLight(a),earlyLight(ivec2(b.x,a.y)),f.x);
  vec4 s=mix(earlyLight(ivec2(a.x,b.y)),earlyLight(b),f.x);
  vec4 value=mix(n,s,f.y);
  return value.a>.0001 ? value.rgb/value.a : fallback;
}
#endif
#ifdef PLANT
flat varying vec3 AT;
#endif
#ifdef PLANT
varying vec4 VC; varying float TI, UPH; uniform sampler2D tMoss;
#ifdef CLEAN
#define MOSSLESS true
#else
#define MOSSLESS false
#endif
#ifdef JOIN
varying vec3 FT;
#endif
#endif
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
#ifdef SOLID
uniform vec3 solid;
#endif
#ifdef EMIT
uniform float emit;
#endif
vec2 vogel(int i, float a){ float r = sqrt((float(i) + .5)/12.), t = float(i)*2.39996 + a; return r*vec2(cos(t), sin(t)); }
float shadowDisk(samplerCube m, vec3 v, float a, float w){ float d = length(v); vec3 n = v/d, t = normalize(abs(n.y) < .9 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))), b = cross(n, t); float s = 0.; for (int i = 0; i < NS; i++) { vec2 o = vogel(i, a)*w; float z = textureCube(m, n + t*o.x + b*o.y).r; s += z <= 0. ? 1. : step(d - .03 - d*.012, z); } return s/float(NS); }
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
vec3 lin(vec3 c){ return mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 bump(vec3 n, vec3 tn, float k){ vec3 a = dFdx(P), b = dFdy(P); vec2 u = dFdx(U)*vec2(1., -1.), v = dFdy(U)*vec2(1., -1.); vec3 bp = cross(b, n), ap = cross(n, a); vec3 T = bp*u.x + ap*v.x, B = bp*u.y + ap*v.y; float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); tn = tn*2. - 1.; return normalize(n + (normalize(T*s*tn.x + B*s*tn.y + n*tn.z) - n)*k); }
#ifdef JOIN
vec3 bumpAt(vec3 n, vec3 tn, float k, vec2 ja, vec2 jb){ vec3 a = dFdx(P), b = dFdy(P); vec2 u = ja*vec2(1., -1.), v = jb*vec2(1., -1.); vec3 bp = cross(b, n), ap = cross(n, a); vec3 T = bp*u.x + ap*v.x, B = bp*u.y + ap*v.y; float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); tn = tn*2. - 1.; return normalize(n + (normalize(T*s*tn.x + B*s*tn.y + n*tn.z) - n)*k); }
#endif

float cubeSh(samplerCube m, vec3 v, float a, float w) {
#ifdef SOFT_STONE
  float closeBy = 1. - smoothstep(2.5, 3.5, length(v));
  if (closeBy > 0.) {
    float width = w * (1. + .5 * closeBy);
    float angle = mix(a, .5 + .012 * a, closeBy);
    float s = shadowDisk(m, v, angle, width);
    if (s <= 0. || s >= 1.) return s;
    float other = shadowDisk(m, v, angle + 2.0943951, width)
                + shadowDisk(m, v, angle - 2.0943951, width);
    return mix(s, (s + other) / 3., closeBy);
  }
#endif
  return shadowDisk(m, v, a, w);
}
#ifdef GLOOM_FLOOR
// Keep the same 13 samples across the penumbra. A thin caster or a
// slit of light can fall between all five points of the central cross.
float beltShadow(vec3 ray, float d, vec3 normal){
  vec3 z=ray/max(d,.0001);
  vec3 x=normalize(cross(z,abs(z.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)));
  vec3 y=cross(z,x);
  float width=.008+.010/(1.+d);
  vec3 u=x*width,v=y*width;
  // Each tap aims at a different point on the receiver. Compare with
  // its distance on the tangent plane, especially on a floor seen
  // almost edge-on by the low wick. Leave one texel for quantisation.
  float cosine=max(.055,-dot(normal,z));
  float limit=d-.012-d*.0029/cosine;
  vec2 slope=vec2(dot(normal,u),dot(normal,v))*(d/cosine);
  float a=step(limit,textureCube(tPly,z).r)+step(limit+slope.x,textureCube(tPly,z+u).r)
         +step(limit-slope.x,textureCube(tPly,z-u).r)+step(limit+slope.y,textureCube(tPly,z+v).r)
         +step(limit-slope.y,textureCube(tPly,z-v).r);
  for(int i=0;i<8;i++){
    vec2 p=vogel(i,.39);
    a+=step(limit+dot(slope,p),textureCube(tPly,z+u*p.x+v*p.y).r);
  }
  return a/13.;
}
#endif
${TONES_FRAG}${MARK_FRAG}void main(){
  vec3 r = P - eye; float dist = length(r);
${moltenGLSL}
#if defined(LEAFY) && defined(PLANT) && !defined(BLADE)
  if (UPH > .35) { float open = smoothstep(1.2, 1.7, dist); vec3 h = who - eye; float hh = dot(h, h); if (hh > .3 && hh < 200.) { float t = dot(r, h)/hh; if (t > 0. && t < 1.) open = min(open, smoothstep(0., .20, length(r - h*t) - mix(1.25, .62, t))*step(t, .97) + step(.97, t)); } if (open < 1. && ign(gl_FragCoord.xy) >= open) discard; }      // leaves step aside in front of the camera and between it and the player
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
#if defined(CLOTH) || defined(SHEETS)      // SHEETS: a creature with cloth that is one sheet, seen from both sides
  float inside = step(dot(n, fn), -.06); if (inside > .5) { n = -n;
#ifdef THIN
    under = .90;      // the underside of a wing
#else
    under = .34;
#endif
  }                    // the inside of a sleeve or a skirt: lining, in the dark
  { float k = dot(n, fn); if (k < .12) n = normalize(n + fn*(.12 - k)); }
#elif defined(SKINNED) && !defined(ALPHA)
  { float k = dot(n, fn); if (k < .12) n = normalize(n + fn*(.12 - k)); }   // skin rolled over at a joint is lit like the skin beside it, never as if it faced away
#else
  if (dot(n, fn) < 0.) { n = -n; under = .35; }
#endif
#endif
  vec3 alb = vec3(.5), base; vec3 refl = vec3(0.);
#ifdef THIN      // skin so thin that a lamp behind it shines through: the picture's alpha is 1/2 there, 0 where it gives light of its own
  float skinThin=0.;
#endif
#ifdef TEX
  vec4 tx = texture2D(tAlb, U);
#ifdef TONES
${MARK.before}  tx.rgb = toned(tx.rgb, U);
${MARK.after}#endif
  alb = lin(tx.rgb);
#ifdef THIN
  skinThin=clamp(2.-2.*tx.a,0.,1.)*step(.47,tx.a);
#endif
#ifdef ALPHA
  float al = tx.a*(1. + max(0., log2(max(length(dFdx(U*ASIZE)), length(dFdy(U*ASIZE)))))*GROW); al = (al - ALPHA)/max(fwidth(al), 1e-3) + .5; if (al < .05) discard;
#endif
#endif
#ifdef JOIN
  vec2 ja = dFdx(FT.xy), jb = dFdy(FT.xy); float jw = 0.; if (FT.z > .002) { vec3 q = lin(textureGrad(tAlb, FT.xy, ja, jb).rgb); jw = clamp(FT.z*1.5 - .25 + (dot(q, vec3(1.)) - dot(alb, vec3(1.)))*1.4*FT.z*(1. - FT.z), 0., 1.); alb = mix(alb, q, jw); }      // the collar of a limb shows the bark it grew out of
#endif
#ifdef LEAFY
  alb *= mix(vec3(.76, .88, .90), vec3(1.40, 1.26, .78), clamp(VC.b + (TI - .5)*.35, 0., 1.));      // no two boughs quite the same green
#elif defined(PLANT)
  { float g = VC.g < .004 || MOSSLESS ? 0. : smoothstep(.52, .60, VC.g*.80 + (vn(P*1.5) - .5)*.85 + (vn(P*6.) - .5)*.26 + (dot(alb, vec3(.333)) - .06)*2.2); alb *= .82 + .36*VC.b; vec3 mx = P*1.35, ma = dFdx(mx), mb = dFdy(mx), mw = pow(abs(normalize(N)), vec3(4.)), ms = vec3(0.); if (g > .003) { mw /= mw.x + mw.y + mw.z; ms = lin(textureGrad(tMoss, mx.zy, ma.zy, mb.zy).rgb*mw.x + textureGrad(tMoss, mx.xz, ma.xz, mb.xz).rgb*mw.y + textureGrad(tMoss, mx.xy, ma.xy, mb.xy).rgb*mw.z); }      // laid on from outside, so it never stretches and runs over every joint
#ifdef JOIN
  if (UPH < .56) alb = mix(alb, vec3(.034, .029, .023), .80*smoothstep(.30, .02, UPH + (vn(P*3.) - .5)*.34 + (vn(P*11.) - .5)*.16));
#endif
  alb = mix(alb, ms*.72, g*.92); }        // moss grows in patches with a ragged edge
#endif
#ifdef BODY
  // what is painted on the body, from the innermost layer to the outermost
  float cover = 0., iron = 0.; vec3 cn = vec3(.5, .5, 1.); for (int i = 0; i < 6; i++) { float l = (i < 4 ? GEAR[i] : GEAR5[i - 4]) - 1.; if (l < -.5) continue; vec4 g = texture(tGear, vec3(U, l)); if (g.a < .003) continue; alb = mix(alb, lin(g.rgb), g.a); vec4 gn = texture(tGearN, vec3(U, l)); cn = mix(cn, gn.xyz, g.a); iron = mix(iron, 1. - gn.a, g.a); cover = max(cover, g.a); }      // the fourth number of a bump picture: 1 cloth and leather, 0 bare metal
#endif
#ifdef ADDED
  alb = lin(texture(tGear, vec3(U, GEAR)).rgb); float iron = 0.;
#endif
#ifdef EMBER
  { vec2 e = P.xz/12.; vec2 o = vec2(vn(vec3(e*2.2, time*.035)), vn(vec3(e*2.2 + 7., time*.03)))*.15; alb = lin(texture2D(tAlb, e + o).rgb);      // crust that drifts very slowly
    float heat = smoothstep(.30, .66, vn(vec3(P.xz/8., time*.012))); alb *= mix(vec3(1.), mix(vec3(.20, .07, .04), vec3(1.12), heat), smoothstep(.03, .20, alb.r)); }      // here fresh and hot, there almost gone cold
#endif
#ifdef HUE
  alb *= HUE;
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
#elif defined(SOFT_STONE)
  // Filtering across a crack averages opposing normals. A short
  // average should catch less light, even when it points at a lamp.
  vec3 stoneSample = texture2D(tNor, U).xyz;
  float stoneWeight = mix(1., min(1., length(stoneSample*2.-1.)), NORMALMAP);
  n = bump(n, stoneSample, NORMALMAP);
#elif defined(NORMALMAP)
  n = bump(n, texture2D(tNor, U).xyz, NORMALMAP);
#endif
#ifdef MUD
  { float m = clamp((vn(P*4.5)*.5 + vn(P*9.)*.25 + vn(P*18.)*.125 + .06)*1.1 - 2.5*P.y + .02, 0., 1.)*.82; alb = mix(alb, vec3(.036, .030, .025), m); }
#endif

  // which torches reach this spot: every cell of the vault keeps its own short list, so there can be as many torches as we like
#ifdef LAID
  vec2 home = stoneHome.xy, q0 = home + clamp(P.xz-home,-2.42,2.42);
#elif defined(PLANT) || defined(CARVED)
  vec3 gn = normalize(N); if (dot(gn, fn) < 0.) gn = -gn; vec2 home = AT.xz, q0 = P.xz + gn.xz*.22;
#ifdef INWALL
  q0 = home + clamp(P.xz - home, -2.42, 2.42);      // a wall belongs to its room, also the parts that reach back into the stone
#else
#ifdef CARVED
  q0 += LOOK;
#endif
  home = q0;
#endif
#else
  vec2 home = P.xz + n.xz*.1, q0 = home;
#endif
  ivec2 ce = ivec2(floor((home - grid.xy)/6.));
#ifdef EARLY_GROUND
  int floorNo = 0;
#elif defined(LAID)
  int floorNo = int(stoneHome.z);
#elif defined(INWALL)
  int floorNo = int(floor(AT.y/6. + .1));
#else
  int floorNo = int(floor((P.y + n.y*.12)/6. + .001));
#endif
#ifdef SOFT_STONE
  // Keep the unit direction for the cell and storey lookup above.
  n *= stoneWeight;
#endif
  float a = ign(gl_FragCoord.xy)*6.2832; vec3 L = vec3(0.), soft = vec3(0.), gloss = vec3(0.), gdir = vec3(0.), wp = P + fn*.012; float open = 1., contact = 1., footLight = 1.;
#ifdef TEMPER
  vec3 scaleWearHeat = texture2D(tForge, U2).rgb;
  float metal = scaleWearHeat.r, wear = scaleWearHeat.g, temper = scaleWearHeat.b;
  float high = smoothstep(.10,.86,UPH);
#endif
#ifdef PLANT
  open = VC.r;
#elif defined(TONE)
  open = stoneOpen;
#endif
  int row = floorNo*int(grid.w) + ce.y;
  bool valid = ce.x >= 0 && ce.y >= 0 && floorNo >= 0 && ce.x < int(grid.z) && ce.y < int(grid.w) && row < textureSize(tDistrict,0).y;
  float platform=0.;
  vec3 ambient = amb0, liftUp = amb1;
#ifndef SKINNED
  if (valid) {
    vec4 roomLight = texelFetch(tDistrict, ivec2(ce.x,row), 0);
    if (roomLight.a > .5) {
      platform=mod(roomLight.a,4.)-1.;
#ifndef GLOOM_FLOOR
#ifdef EARLY_GROUND
      ambient=hollowAmbient(P.xz,roomLight.rgb);
#else
      ambient=roomLight.rgb;
#endif
      liftUp=ambient*.41;
#endif
#if defined(LAID) || defined(INWALL)
      // Only a wall needs the 58 cm inset. Sampling different points
      // along an open join split even a single lamp into two shadows.
      int sides=int(roomLight.a*.25);
      vec2 lo=vec2((sides&1)!=0?3.:2.42,(sides&8)!=0?3.:2.42);
      vec2 hi=vec2((sides&2)!=0?3.:2.42,(sides&4)!=0?3.:2.42);
#if defined(LAID) && !defined(CLIFF)
      // A jamb can share a cell with an open stair. Keep the lookup
      // in front of its upright face, free along the length of the wall.
      vec2 face=smoothstep(vec2(.85),vec2(.99),abs(fn.xz));
      lo=mix(lo,vec2(2.42),face);
      hi=mix(hi,vec2(2.42),face);
#endif
      q0=home+clamp(P.xz-home,-lo,hi);
#endif
    }
  }
#endif
#if defined(FLOOR) || defined(SKINNED) || defined(STANDS)
  { vec4 f2 = texture(tShade, vec3((P.xz - shade4.xy)/shade4.zw, float(floorNo)));
#ifdef EARLY_GROUND
    float height=P.y-groundMetres(f2.b);
    // Do not project the base of a standing stone up onto its flat top.
    f2.g=mix(f2.g,1.,smoothstep(.10,.48,height));
#ifdef LAID
    // A second mask belongs to the top of a support, not to the
    // floor beneath it or the vertical sides of the slab.
    float upper=mix(1.,f2.a,smoothstep(.15,.32,height)*smoothstep(.5,.8,fn.y));
    open*=upper;
    footLight*=mix(1.,upper,.75);
#endif
#else
    float height=P.y-6.*float(floorNo);
    // Only the top of the dais and props rooted there take that imprint.
    // Avoid wrapping a dark band around vertical faces at the same height.
#ifdef STANDS
    if(platform>0. && abs(AT.y-6.*float(floorNo)-platform)<.025)height-=platform;
#elif defined(LAID)
    if(platform>0. && fn.y>.65 && abs(height-platform)<.055)height=0.;
#endif
#endif
#ifdef STANDS
    float f = f2.r;
#else
    float f = f2.r*f2.g;
#endif
#if defined(FLOOR) || defined(STANDS)
    // The red channel belongs to walls and column feet. The green
    // imprint is cast by the props standing on this particular storey.
    footLight*=mix(mix(1.,f2.r,.45)*mix(1.,f2.g,.75),1.,smoothstep(.025,.20,height));
#endif
    open *= mix(f, 1., smoothstep(0., 1.6, height)); }
#endif
  // World axes here are east and north. Each edge and corner goes to
  // the common subset of lights, with no second loop or extra samples.
  vec2 within=(P.xz-grid.xy-(vec2(ce)+.5)*6.)*vec2(1.,-1.);
  vec2 rim=smoothstep(vec2(2.10),vec2(3.),abs(within));
  int xBit=within.x<0.?1:2, yBit=within.y<0.?4:8;
  int corner=16 << ((within.x<0.?0:1)+(within.y<0.?0:2));
  int columns=textureSize(tVis,0).x/80;
#ifndef SKINNED
  // Keep the flame and the player at their original brightness. Direct
  // light falls away faster over the next three metres. A little more
  // reaches upward-facing stone, so a tread reads against its riser.
  float floorBounce=smoothstep(.15,.95,fn.y);
  float tail=mix(.26,1.,.21*floorBounce);
#endif
#ifdef CLIFF
  // Shared rock face, separate lamp lists. At the join both lists
  // have half weight. Use one list outside the 1.2 m shoulders.
  float hRock = P.y - float(floorNo)*6.;
  float edgeDist = min(hRock, 6.-hRock);
  float crossFade = 0.;
  int adjacent = row + (hRock < 3. ? -int(grid.w) : int(grid.w));
  if (valid && edgeDist < 1.2 && adjacent >= 0 && adjacent < textureSize(tDistrict,0).y) {
    if (texelFetch(tDistrict,ivec2(ce.x,adjacent),0).a > .5)
      crossFade = 1. - smoothstep(-1.2,1.2,edgeDist);
  }
  for (int layer=0; layer<2; ++layer) {
    if (layer==1 && crossFade==0.) break;
    int lightRow = layer==0 ? row : adjacent;
    float weight = layer==0 ? 1.-crossFade : crossFade;
#else
  int lightRow = row;
#endif
  if (valid) for (int k = 0; k < 8; k++) {
    float entry = texelFetch(tCells, ivec2(ce.x*2 + k/4, lightRow), 0)[k % 4]; if (entry<0.) break;
    float no=floor(entry);
    int l=int(no);
    vec4 A = texelFetch(tLights, ivec2(l*2, 0), 0), C = texelFetch(tLights, ivec2(l*2 + 1, 0), 0);
    vec3 q = A.xyz - P; float d2 = dot(q, q), d = sqrt(d2), e = 1. - pow(min(d/A.w, 1.), 4.); if (e <= 0.) continue; e *= e; d2 += NEARLAMP;
    vec2 v = clamp((q0 - A.xz)/A.w*.5 + .5, .008, .992);
    // Adjacent cells can put unrelated lights in the same slot. Keep
    // this sample within one tile of the single-level visibility atlas.
    float s = textureLod(tVis, (v + vec2(float(l % columns), float(l/columns)))/float(columns), 0.).r;
    if (s < .004) continue;
    int missing=int((entry-no)*256.);
    if (missing!=0) {
      float edgeX=(missing&xBit)!=0?0.:1.;
      float edgeY=(missing&yBit)!=0?0.:1.;
      float both=(missing&(xBit|yBit|corner))!=0?0.:1.;
      s*=mix(mix(1.,edgeX,rim.x),mix(edgeY,both,rim.x),rim.y);
    }
#ifdef CLIFF
    s *= weight;
#endif
    float spill=s;
#ifndef SKINNED
    s*=mix(1.,tail,smoothstep(1.50,4.60,d));
#endif
    float fl = 1. + C.a*(.07*sin(time*7.3 + no*2.4) + .06*sin(time*12.7 + no*4.1) + .05*sin(time*3.1 + no)); vec3 c = C.rgb*e*fl;
#ifdef TONE
    // A small warm return within reach of a flame. The torch visibility
    // map still screens rooms and doorways on the other side of a wall.
    float facingStone=dot(n,q)/max(.0001,d);
    float wrap = max(0., (.46 + facingStone) / 1.46);
    // Warm the turning planes of the stone without adding specular
    // highlights on the back of a block or lighting through a wall.
    float turn=(1.-max(0.,facingStone))*(.21+.047*min(0.,facingStone));
    L += c*s*turn/((d2+.44)*PI);
    float bounce = wrap * (1. - smoothstep(1.6, 3.2, d)) / (d2 + .75);
    L += c * s * bounce * .068 * (.8 + .4 * fn.y);
#endif
#ifdef BRAZIER_IRON
  // Soot absorbs the light directly above each bowl. The lip catches it.
  if (distance(AT.xz, A.xz) < .01) {
#ifdef FORGED
    // Broad planes stay blue-black. The burnished corners and the metal
    // facing the coals carry different masks, so the fire can flicker
    // across the lip without turning the whole vessel orange.
    float hammered = mix(.70,1.35,smoothstep(.19,.39,tx.r));
    float wrapped = .74 + .30*max(0.,dot(fn,q)/d);
#ifdef TEMPER
    // The thin bright strokes follow the iron around the bends. Fire
    // scale shields the unpolished areas, even on an upturned plane.
    float reflection = VC.b*(.075 + .66*temper + .71*wear)
                     + high*(.17*temper*temper + .44*wear*temper);
    gloss += c * vec3(.46,.238,.063) * (s * reflection * hammered * wrapped);
    c *= vec3(.067,.041,.026)*(.46+.52*metal+.65*wear);
#else
    gloss += c * vec3(.425,.265,.074) * (s * VC.b * hammered * wrapped);
    c *= vec3(.087,.054,.029);
#endif
#else
    
    float spike = smoothstep(.735, .765, (P.y-AT.y)/(A.y-AT.y));
    float facing = max(dot(fn, q)/d, 0.);
    float bevel = smoothstep(.03, .57, dot(gn,q)/d);
    float shine = max(facing*facing, .70*bevel);
    gloss += c * vec3(.215,.126,.065) * (s * spike * shine);
    float lip = smoothstep(.85, .96, fn.y);
    c *= vec3(1., .72, .40) * mix(.055, .35, lip);
#endif
  }
#endif
    soft += c*mix(s,spill,.65)*(.5 + .5*dot(n, q)/d)/(d2 + 2.5);
#ifdef THIN
    L += c*s*skinThin*max(0.,-dot(n,q)/d)*vec3(1.16,.70,.44)*.50/(d2*PI);
#endif
    float w = max(dot(n, q)/d, 0.); if (w <= 0.) continue;
#ifndef FLATLIT
    if (no == shNo.x) s *= mix(1., cubeSh(tLan, wp - A.xyz, a, .03), shK.x); else if (no == shNo.y) s *= mix(1., cubeSh(tPly, wp - A.xyz, a, .03), shK.y);
#endif
    L += c*w*s/(d2*PI);
#ifdef SHINE
#ifdef SHINEALL
    { vec3 hv = normalize(q/d + V); gloss += c*s/d2*pow(max(dot(n, hv), 0.), SHINE)*w; }
#else
    { vec3 g = c*(s*w/d2); gloss += g; gdir += q*(g.r/d); }      // stone and wood: one gloss, from where most of the light comes
#endif
#endif
  }
#ifdef CLIFF
  }
#endif
#ifdef GLOOM_FLOOR
  vec3 toLamp=hipLight.xyz-P;
  float r2=dot(toLamp,toLamp), lampRange=sqrt(max(r2,.00001)), veilLight=0.;
  float fadeLamp=1.-smoothstep(5.5,11.8,lampRange);
  if(fadeLamp>0.){
    vec3 l=toLamp/lampRange;
    float facing=dot(fn,l);
    vec3 ray=wp-hipLight.xyz;
    veilLight=beltShadow(ray,length(ray),fn);
    float diffuse=max(0.,dot(n,l)*.86+.14);
    float glow=veilLight*hipLight.w*fadeLamp;
    vec3 oil=vec3(1.,.598,.264)*glow;
    float strength=2.14/(1.65+.54*r2);
#ifdef SKINNED
    // Do not bleach the tunic or the hand that passes the lantern.
    if(ROW<.5)strength*=.34;
#endif
    float wrapLight=.076+.049*max(0.,fn.y);
    L+=oil*strength*(diffuse+wrapLight)*(.32+.68*smoothstep(-.4,.15,facing));
#ifdef THIN
    L+=oil*strength*skinThin*max(0.,-dot(n,l))*vec3(1.18,.70,.43)*.66;
#endif
#ifdef SHINE
    vec3 highlight=oil*strength*max(0.,dot(n,l));
#ifdef SHINEALL
    gloss+=highlight*.60*pow(max(0.,dot(n,normalize(l+V))),SHINE);
#else
    gloss+=highlight*.6;
    gdir+=l*highlight.r*.6;
#endif
#endif
  }
  // the lanterns of the others: no shadows, so what looks away from them stays dark and nothing shines through a wall
  for(int i=0;i<3;i++){
    vec4 mate=mateLamp[i];if(mate.w<=0.)continue;
    vec3 to=mate.xyz-P;float q2=dot(to,to),q1=sqrt(max(q2,.00001)),near=1.-smoothstep(4.2,9.2,q1);if(near<=0.)continue;
    vec3 l=to/q1;float lit=max(0.,dot(n,l)*.86+.14)*smoothstep(-.05,.22,dot(fn,l));
    float strength=1.9/(1.65+.54*q2);
#ifdef SKINNED
    strength*=.42;
#endif
    L+=vec3(1.,.598,.264)*mate.w*near*strength*lit;
  }
#endif
  L *= mix(.34, 1., smoothstep(.0, .55, open));
  L += soft*.15*(.25 + .75*open);
#ifndef EMBER
#if defined(PLANT) || defined(CARVED)
  vec2 bedOrigin=AT.xz;
#else
  vec2 bedOrigin=home;
#endif
  if(P.y<14.){
    float exposed=bedExposure(P.xz,bedOrigin,fn);
    // Flux from the exposed bed is strongest on downward-facing planes.
    // Vertical faces pick up some warmth. The deck above stays cool.
    float fall=(1.-smoothstep(.0,14.,P.y)) / (1.+.077*max(0.,P.y));
    float underside=.24*(1.-smoothstep(.05,.72,n.y))+.89*max(0.,-n.y);
    L += vec3(1.09,.165,.027)*exposed*fall*underside*(.32+.68*open);
  }
#endif
  L *= footLight;
  float fill=1.;
#ifndef SKINNED
  // Reduce ambient most on undersides. In the dimmest patches, let
  // existing reflected light show the painted door, wall and floor.
  float quiet=1.-smoothstep(0.,.155,dot(L,vec3(.2126,.7152,.0722)));
  float orient=.30+.18*fn.y;
  fill=mix(orient,1.,.65*quiet)+.12*floorBounce*quiet;
#endif
#ifdef PLAYER_POOL
  // Only the indirect light changes. The anchor is at the player's chest.
#ifdef GLOOM_FLOOR
  const float gloom=1.;
#else
  float gloom=inDarkHall(P.xz);
#endif
  float nearLight=0.;
  if(gloom>0.){
    vec3 gap=P-who;
    gap.y=max(0.,abs(gap.y)-1.4);
    nearLight=pow(1.-smoothstep(gloomPool.y,gloomPool.z,length(gap)),.68);
#ifdef GLOOM_FLOOR
    // A high, cool wash leaves a few facets readable beyond the wick.
    float sky=.73+.34*fn.y+.32*max(0.,dot(n,vec3(-.44,.75,.49)));
    vec3 cold=vec3(.56,.85,1.35)*mix(gloomPool.x,.055,nearLight)*sky;
#ifdef SKINNED
    if(ROW>.5)nearLight*=1.-smoothstep(6.,12.,length(gap));
#endif
#else
    vec3 cold=vec3(.71,.93,1.21)*mix(gloomPool.x,.182,nearLight);
#endif
    ambient=mix(ambient,cold,gloom);
    liftUp=mix(liftUp,cold*.41,gloom);
  }
#endif
  L += fill*(ambient + liftUp*(.5 + .5*n.y))*(.18 + .82*open);
  
#ifdef TEMPER
  float edge = wear * (.32+.68*high) * (.55+VC.g);
  vec3 oxide = mix(vec3(.89,.94,1.02),vec3(1.34,.83,.57),smoothstep(.05,.46,temper));
  float shadowSteel = (.23+.47*VC.g)*(1.-high);
  alb *= oxide * (.34+.64*VC.g+2.55*metal*metal+2.4*edge+shadowSteel);
  gloss *= .52 + .54*metal + .48*wear;
#elif defined(FORGED)
  alb *= vec3(.91,.91,.94)*(.56+3.1*VC.g);
#endif
  vec3 col = alb*L*mix(1., under, .6);
#if defined(SHINE) && !defined(SHINEALL)
  gloss *= pow(max(dot(n, normalize(gdir + V*(length(gdir) + 1e-5))), 0.), SHINE);
#endif
#ifdef SHINE
#ifdef BODY
  gloss *= 1. - .85*cover + 2.6*iron;
#endif
#ifdef ADDED
  gloss *= iron;
#endif
  col += gloss*SHINEK*open*footLight;
#endif
#ifdef SKINNED
  // Row zero is the player, even when a crowd shares this material.
  // Lift the dyed fabric and turning planes in shadow. A black texel
  // stays black and a lit one keeps its own torch colour.
  float fabric=ROW<.5?1.:0.;
#ifdef MOB
  // An animal gets part of the same lift, so that belly and raised legs keep their shape in a dark room.
  fabric=MOB;
#endif
#ifdef PLAYER_POOL
  // Let dark clothes return just the local pool. Only the player has
  // the constant lift when the pool has faded away.
  fabric=max(fabric,gloom*nearLight);
#ifdef MOB
  // Far from the lantern an animal in the dark is a shape, no more.
  fabric=MOB*mix(1.,nearLight,gloom);
#endif
#endif
  if(fabric>0.) {
    const vec3 luma=vec3(.2126,.7152,.0722);
    vec3 dye=mix(sqrt(alb),alb*inversesqrt(dot(alb,luma)+.006),.53);
    float edge=1.-clamp(abs(dot(n,V)),0.,1.);
    vec3 bounce=dye*vec3(.96,1.,1.05)*(.95+.40*n.y)*(.063+.074*edge*edge);
#ifdef ALPHA
    bounce*=.25;  // fine hair already catches much of the room light
#endif
    // Over twice the lift, smoothstep removes at most 3/4 of the
    // incoming slope. A step towards a lamp always brightens the cloth.
    float limit=max(.00001,2.*dot(bounce,luma));
    col+=fabric*bounce*(1.-smoothstep(0.,limit,dot(col,luma)));
  }
#endif
#ifndef EMBER
  { float m = max(col.r, max(col.g, col.b)); if (m > .42) col *= (.42 + (m - .42)/(1. + (m - .42)*1.1))/m; }      // right beside a flame: bright, never burnt out
#endif
#ifdef MOBGLOW
#ifdef THIN
  col += alb*MOBGLOW*max(0.,1. - 2.*texture2D(tAlb, U).a);
#else
  col += alb*MOBGLOW*(1. - texture2D(tAlb, U).a);      // an animal's eyes and embers: the picture's alpha says where
#endif
#endif
#ifdef EMBER
  col = alb*emit*(.45 + 1.1*vn(vec3(P.xz*.35, time*.12))*vn(vec3(P.xz*1.4, time*.3)));
#elif defined(HOTONLY)
  col += alb*emit*smoothstep(.02, .16, alb.r - alb.b);      // only what glows gives light, the black lumps don't
#elif defined(EMIT)
  col += alb*emit;
#endif
  
#if defined(TONE) || defined(BOOT_CONTACT)
  vec3 rBoot = P - who + vec3(0., 1.25, 0.);
  if (fn.y > .65 && dot(rBoot,rBoot) < 1.) {
    contact *= 1. - .27*exp(-8.*dot(rBoot.xz,rBoot.xz) - 13.*rBoot.y*rBoot.y);
    contact *= 1. - soleShade(P, solePoint(heelL), solePoint(toeL));
    contact *= 1. - soleShade(P, solePoint(heelR), solePoint(toeR));
  }
  col *= contact;
#endif
#ifdef FIREWOOD
  // The split, exposed coals and ash share a single filtered mask. The
  // underside of each billet gets redder as it meets the glowing bed.
  float crust = tx.r*tx.r * mix(.24,1.,smoothstep(.05,.81,fn.y));
  float heat = VC.b * (1. + .046*sin(time*3.4 + AT.x + P.x*7.));
  float bank = VC.g * (.35 + 1.65*tx.g);
  vec3 coal = vec3(.41, .034, .005) * (bank * (1.-smoothstep(.15,.55,tx.r)) + .29*tx.g*tx.g)
            + vec3(2.35, .46, .026)*tx.b;
  col = (.0014 + .088*crust) * (L*vec3(.53,.87,1.12) + .36 + crust*1.85) + coal*heat;
#endif
#ifdef STAGE
  // the character window lights its one person by itself: two lamps and an even sky, none of the dark down here
  if (stage > .5) { vec3 T = vec3(.40,.41,.44)*(.8 + .2*n.y)*mix(1., under, .6); for (int i = 0; i < 2; i++) { vec3 q = stageAt[i] - P; float d2 = dot(q, q); T += (i == 0 ? vec3(37.,30.,22.) : vec3(17.,21.,30.))*max((dot(n, q)/sqrt(d2) + .2)/1.2, 0.)/(d2*PI); } col = alb*T;
#ifdef ALPHA
    gl_FragColor = vec4(col, clamp(al, 0., 1.));
#else
    gl_FragColor = vec4(col, 1.);
#endif
    return; }
#endif
${heatGLSL}
  col = haze(col, P, dist, -V);
#ifdef GLOOM_FLOOR
  col=lowMist(col,P,dist,soft,veilLight,time);
#endif
#ifdef ALPHA
  gl_FragColor = vec4(col, clamp(al, 0., 1.));
#else
  gl_FragColor = vec4(col, 1.);
#endif
}`;
// ---- fire: painted in a few flat colours, always turned to the viewer; kind 0 flame, .75 wick glow, 1 lamp glow, 2 spark
S.fireVertexShader = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 what; uniform mat4 viewProjection; uniform vec3 eye; uniform float time; varying vec2 U; varying vec4 W; varying float D;
void main(){ vec3 f = eye - position; vec3 r = normalize(vec3(f.z, 0., -f.x)), u = vec3(0., 1., 0.); U = uv; W = what; vec3 p = position; float s = what.y;
  if (what.x < -.5) p += normalize(f)*.115;
  if (what.x > .5 && what.x < 1.5) { vec3 v = normalize(f); u = cross(v, r); 
    // Candle glow is already sized to the wick. Leave the last
    // component for its brightness, and keep it close to the wax.
    if(what.x<.9)p+=v*.015;
    else {p+=v*.12; s*=what.w;} }
  if (what.x > 1.5) { float t = fract(time*(.22 + .13*fract(what.z*7.1))
      + what.z + .069*sin(what.z*14.1));
    float reach = .3 + t;
    vec3 drift = vec3(.13*cos(what.z*40. + time*1.3), .0, -.11*sin(what.z*55. + time*1.1));
    u = (u + r*dot(drift,r)*reach*2.7)*(1.55 + .56*fract(what.z*9.3));
    r *= .70;
    p += vec3(sin(what.z*40. + time*1.3)*.10*(.3 + t), .15 + t*1.25, cos(what.z*55. + time*1.1)*.10*(.3 + t)); s *= 1. - t; }
  p += r*uv.x*s*(what.x < .5 ? what.w : 1.) + u*uv.y*s; D = length(eye - p); gl_Position = viewProjection*vec4(p, 1.); }`;
S.fireFragmentShader = `precision highp float; varying vec2 U; varying vec4 W; varying float D; uniform float time, sig;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
void main(){ float T = exp(-sig*D); vec3 c = vec3(0.); float al = 0., fl = 1. + .07*sin(time*7.3 + W.z*2.4) + .06*sin(time*12.7 + W.z*4.1);
  if (W.x < .5) { float y = U.y*.5 + .5, t = time*1.15 + W.z*3.7; float n = n2(vec2(U.x*1.7 + W.z*9., y*2.3 - t*1.9)), m = n2(vec2(U.x*3.9 - W.z*5., y*4.6 - t*3.1)); float x = U.x + (n - .5)*1.15*y + (m - .5)*.35*y; al = smoothstep(.0, .05, y); float w = .62*pow(max(0., 1. - y), .75)*sqrt(smoothstep(.0, .26, y)); float h = (w - abs(x))/.62 + (m - .5)*.34*smoothstep(.1, .5, y) - .10*y;
    
      if (W.y > .18) {
        float phase = t*3.48 + 1.8*W.z;
        float tip = .929 + .037*sin(phase) + .022*sin(t*5.2-W.z);
        float p = clamp((y-.42)/(tip-.42), 0., 1.);
        float wind = .24*sin(phase*.79-4.9*p) + .14*sin(phase*1.41-6.1*p+W.z);
        float axis = y*wind + .095*p*p*cos(t*2.35+W.z*9.);
        float radius = (tip-y)*(.99-.29*p+.11*sin(phase*.86-2.2*p));
        float blend = smoothstep(.40,.64,y);
        w = mix(.62*h + abs(x), radius, blend);
        x = mix(x, U.x-axis, blend);
        h = (w-abs(x))/.62;
      }
      float e = max(fwidth(h), .004); vec3 k = vec3(.62, .085, .012); k = mix(k, vec3(1.35, .33, .035), smoothstep(.10 - e, .15 + e, h)); k = mix(k, vec3(2.3, .95, .16), smoothstep(.27 - e, .33 + e, h)); k = mix(k, vec3(3.3, 2.2, .80), smoothstep(.50 - e, .58 + e, h)); 
      float fringe = W.y > .18 ? mix(.07, clamp(.88*e,.018,.12), smoothstep(.52,.72,y)) : .07;
      al = smoothstep(.0, fringe, h)*smoothstep(.02, .10, y); 
    if (W.y > .18) {
      float heat = h + .083*(m-.5) + .051*(n-.5);
      k = mix(vec3(.63,.079,.010), vec3(1.40,.32,.031), smoothstep(.01-e,.25+e,heat));
      k = mix(k, vec3(2.26,.94,.13), smoothstep(.14-e,.46+e,heat));
      k = mix(k, vec3(3.35,2.24,.79), smoothstep(.32-e,.71+e,heat));
      
      // Separate the broad leading flame from the smaller flames licking
      // round the logs. The pale core and red fold travel with the flow.
      float large = smoothstep(.29,.40,W.y);
      float hand = sin(W.z*7.7+1.4);
      float centre = x + .21*(m-.5) - .13*hand - .18*(n-.5);
      float taper = (.30+.11*large+.07*hand) - y*.62;
      float tongue = taper - abs(centre) + .21*(n-.5) + .082*(m-.5);
      float aa = max(fwidth(tongue)*1.10,.014);
      float core = smoothstep(-aa,aa,tongue) * smoothstep(.09,.28,h);
      float line = x + hand*(.56*w+.03) + .36*(m-.5);
      float fold = .105+.034*hand - abs(line) - .07*y;
      float fa = max(fwidth(fold),.008);
      float foldMask = smoothstep(-fa,fa,fold)*smoothstep(.085,.29,y)*(1.-core);
      k *= mix(vec3(.94,.78,.62),vec3(1.01,1.,1.),large);
      k = mix(k,min(k*vec3(1.46,1.70,2.04),vec3(3.29,2.18,.79)),.69*core);
      k = mix(k,k*vec3(.86,.43,.22),foldMask*.77);
      k *= .91 + .18*m;
    }
    c = k*1.25; c *= mix(1., .55, smoothstep(.5, 1., y)); }
  else if (W.x < 1.5) { float r = length(U); c = vec3(1., .42, .12)*pow(max(0., 1. - r), 2.6)*.115*fl*(W.x<.9 ? W.w : 1.); }
  else { 
    float head = U.y*.5 + .5;
    vec2 uv = vec2((U.x + .12*U.y*U.y) / (.47 + .44*head), U.y);
    float edge = min(.42, .5*fwidth(uv.x) + .09);
    al = (1. - smoothstep(.81-edge, 1., length(uv))) * smoothstep(0., .54, head);
    c = mix(vec3(1.6,.24,.028), vec3(3.15,1.08,.18), head); }
  gl_FragColor = vec4(c*T*(W.x > .5 && W.x < 1.5 ? 1. : al), al*T); }`;
// ---- picture finish: the same glow, film curve and colour grade as the Blender pictures ----
S.brightFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) s += min(max(texture2D(textureSampler, vUV + (vec2(float(x), float(y))*2. - 1.)*px).rgb - .45, 0.), 8.); gl_FragColor = vec4(s*.25, 1.); }`;
S.blurFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 stepv; uniform float sigma; void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -12; i <= 12; i++) { float x = float(i)*sigma*.24, k = exp(-.5*x*x/(sigma*sigma)); s += texture2D(textureSampler, vUV + stepv*x).rgb*k; w += k; } gl_FragColor = vec4(s/w, 1.); }`;
S.copyFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; void main(){ gl_FragColor = texture2D(textureSampler, vUV); }`;
S.gradeFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler, tScene, tB1, tB2; uniform float ex, glow, time, shaft;
void main(){ vec3 a = texture2D(tScene, vUV).rgb + glow*(texture2D(tB1, vUV).rgb*.9 + texture2D(tB2, vUV).rgb*.8 + texture2D(textureSampler, vUV).rgb*.8); vec3 x = a*ex*.62; x = clamp(x*(2.51*x + .03)/(x*(2.43*x + .59) + .14), 0., 1.);
  float l = dot(x, vec3(1./3.)); x += pow(1. - l, 3.)*mix(vec3(-.0015, .0005, .004),vec3(-.004, .001, .010), shaft); x = clamp(l + (x - l)*1.08, 0., 1.); x = mix(x*12.92, 1.055*pow(max(x, vec3(1e-9)), vec3(1./2.4)) - .055, step(.0031308, x));
  float n = fract(52.9829189*fract(dot(gl_FragCoord.xy + time*5.588, vec2(.06711056, .00583715)))); gl_FragColor = vec4(x + (n - .5)/255., 1.); }`;
