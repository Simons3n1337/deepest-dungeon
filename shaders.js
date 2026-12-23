// One surface shader for everything: baked soft light + live moon and lamps with real shadows + lit haze. Colours stay linear until the final grade.
import { Effect } from "@babylonjs/core/Materials/effect";
const S = Effect.ShadersStore;
S.worldVertexShader = `precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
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
#ifdef SKINNED
attribute vec4 matricesIndices, matricesWeights; attribute vec4 world0; uniform highp sampler2D tBones; varying float ROW;
mat4 pose(){ int y = int(world0.x + .5); mat4 m = mat4(0.); for (int i = 0; i < 4; i++) { float w = matricesWeights[i]; if (w <= 0.) continue; int x = int(matricesIndices[i] + .5)*3; vec4 a = texelFetch(tBones, ivec2(x, y), 0), b = texelFetch(tBones, ivec2(x + 1, y), 0), c = texelFetch(tBones, ivec2(x + 2, y), 0); m += w*mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); } return m; }
#ifdef BODY
uniform highp sampler2D tSwell;
#endif
vec4 wears(int k){ return texelFetch(tBones, ivec2(246 + k, int(world0.x + .5)), 0); }
#ifdef BODY
// under clothes the body gets thicker and smoother: legs, feet, chest, wrists, hands, each lying over the ones before
void dress(inout vec3 p, inout vec3 n){ vec4 a = wears(0); float s[5]; s[0] = a.x; s[1] = a.y; s[2] = a.z; s[3] = a.w; s[4] = wears(1).x; vec3 d = vec3(0.), e = vec3(0.); for (int i = 0; i < 5; i++) { if (s[i] < .5) continue; int at = int(world0.y + .5) + ((int(s[i] + .5) - 1)*int(world0.z + .5) + gl_VertexID)*2; vec4 u = texelFetch(tSwell, ivec2(at & 2047, at >> 11), 0), v = texelFetch(tSwell, ivec2((at & 2047) + 1, at >> 11), 0); d = d*(1. - u.w) + u.xyz; e = e*(1. - u.w) + v.xyz; } p += d; n += e; }
#endif
#define WORLD pose()
#else
#define WORLD world
#endif
void main(){ mat4 W_ = WORLD; vec3 pp = position, nn = normal;
#ifdef BODY
dress(pp, nn); GEAR = wears(2); GEAR5 = wears(3).xy;
#endif
#ifdef ADDED
GEAR = wears(4)[ADDED] - 1.;
#endif
vec4 w = W_*vec4(pp, 1.); P = w.xyz; N = mat3(W_)*nn;
#ifdef SKINNED
ROW = world0.x;
#endif
 U = uv; U2 = vec2(0.);
#ifdef UV2
U2 = uv2;
#endif
gl_Position = viewProjection*w;
#ifdef BODY
  // a leg just under the skirt is sorted as if it were a little further away, so a knee pressing into the cloth never shows through it (45, 49 thighs, 46, 50 calves); a raised thigh further still
  float leg = 0.; for (int i = 0; i < 4; i++) { int b = int(matricesIndices[i] + .5); if (b == 45 || b == 49) leg += matricesWeights[i]*(1. + 1.7*smoothstep(.64, .80, position.y)); else if (b == 46 || b == 50) leg += matricesWeights[i]*.45; }
  if (leg > .01 && wears(1).z > .5) { vec4 q = viewProjection*vec4(w.xyz + normalize(w.xyz - eye)*leg*(.13 + .22*smoothstep(.74, .90, position.y)*smoothstep(.75, .25, (W_*vec4(0., 1., 0., 0.)).y)), 1.); gl_Position.z = q.z/q.w*gl_Position.w; }
#endif
}`;
S.depthVertexShader = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec3 P; varying vec2 U;
#ifdef SKINNED
attribute vec4 matricesIndices, matricesWeights; attribute vec4 world0; uniform highp sampler2D tBones; varying float ROW;
mat4 pose(){ int y = int(world0.x + .5); mat4 m = mat4(0.); for (int i = 0; i < 4; i++) { float w = matricesWeights[i]; if (w <= 0.) continue; int x = int(matricesIndices[i] + .5)*3; vec4 a = texelFetch(tBones, ivec2(x, y), 0), b = texelFetch(tBones, ivec2(x + 1, y), 0), c = texelFetch(tBones, ivec2(x + 2, y), 0); m += w*mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); } return m; }
#ifdef BODY
uniform highp sampler2D tSwell;
#endif
vec4 wears(int k){ return texelFetch(tBones, ivec2(246 + k, int(world0.x + .5)), 0); }
#ifdef BODY
// under clothes the body gets thicker and smoother: legs, feet, chest, wrists, hands, each lying over the ones before
void dress(inout vec3 p, inout vec3 n){ vec4 a = wears(0); float s[5]; s[0] = a.x; s[1] = a.y; s[2] = a.z; s[3] = a.w; s[4] = wears(1).x; vec3 d = vec3(0.), e = vec3(0.); for (int i = 0; i < 5; i++) { if (s[i] < .5) continue; int at = int(world0.y + .5) + ((int(s[i] + .5) - 1)*int(world0.z + .5) + gl_VertexID)*2; vec4 u = texelFetch(tSwell, ivec2(at & 2047, at >> 11), 0), v = texelFetch(tSwell, ivec2((at & 2047) + 1, at >> 11), 0); d = d*(1. - u.w) + u.xyz; e = e*(1. - u.w) + v.xyz; } p += d; n += e; }
#endif
#define WORLD pose()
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
vec4 w = WORLD*vec4(pp, 1.); P = w.xyz; U = uv; gl_Position = viewProjection*w; }`;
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
uniform vec3 eye, lp[4], lc[4], lr, moonDir, moonCol, fillDir, fillCol, hazeSky, openSky; uniform float sig, moonMul;
#define PI 3.14159265
float hg(float c){ const float g = .35; return (1. - g*g)/(4.*PI*pow(1. + g*g - 2.*g*c, 1.5)); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 haze(vec3 col, vec3 r, float t){                                   // light caught by the mist: moon, sky and every lamp, solved along the view ray
  vec3 d = r/max(t, 1e-4); vec3 lo = (vec3(-45., -2., -55.) - eye)/d, hi = (vec3(45., 14., 35.) - eye)/d, m = max(lo, hi); t = min(t, max(0., min(m.x, min(m.y, m.z))));
  float T = exp(-sig*t); vec3 J = moonMul*(hazeSky + moonCol*hg(dot(d, moonDir)) + fillCol*hg(dot(d, fillDir))); vec3 s = J*(1. - T);
  for (int i = 0; i < 4; i++) { vec3 q = eye - lp[i]; float rr = i == 0 ? lr.x : i == 1 ? lr.y : i == 2 ? lr.z : .01; float b = dot(q, d), h = sqrt(max(dot(q, q) - b*b, 0.) + rr); s += lc[i]*sig/(4.*PI)*(atan((t + b)/h) - atan(b/h))/h*exp(-sig*max(0., -b)); }
  return col*T + s; }`;
S.worldFragmentShader = common + `
#ifdef SKINNED
#define NEARLAMP .22
#else
#define NEARLAMP .01
#endif
varying vec3 P, N; varying vec2 U, U2;
#ifdef SKINNED
varying float ROW;
#endif
uniform sampler2D tMoon; uniform samplerCube tLan, tPly; uniform vec3 moonOrg, moonX, moonY; uniform float moonHalf, plyOn; uniform float lmMaxA, lmMaxB;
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
uniform sampler2D tAlb, tGrass, tNor, tGrassN, tSplat, tMirror; uniform vec2 screen;
#endif
#ifdef SOLID
uniform vec3 solid;
#endif
#ifdef EMIT
uniform float emit;
#endif
vec2 vogel(int i, float a){ float r = sqrt((float(i) + .5)/12.), t = float(i)*2.39996 + a; return r*vec2(cos(t), sin(t)); }
float moonSh(vec3 p, float a){ vec3 q = p - moonOrg; vec2 c = vec2(dot(q, moonX), dot(q, moonY))/moonHalf; if (max(abs(c.x), abs(c.y)) > .98) return 1.; float z = dot(q, -moonDir) - .035, s = 0.; for (int i = 0; i < 12; i++) s += step(z, texture2D(tMoon, c*.5 + .5 + vogel(i, a)*.0011).r); return s/12.; }
float cubeSh(samplerCube m, vec3 v, float a, float w){ float d = length(v); vec3 n = v/d, t = normalize(abs(n.y) < .9 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))), b = cross(n, t); float s = 0.; for (int i = 0; i < 12; i++) { vec2 o = vogel(i, a)*w; float z = textureCube(m, n + t*o.x + b*o.y).r; s += z <= 0. ? 1. : step(d - .03 - d*.012, z); } return s/12.; }
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
vec3 lin(vec3 c){ return mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 bump(vec3 n, vec3 tn, float k){ vec3 a = dFdx(P), b = dFdy(P); vec2 u = dFdx(U)*vec2(1., -1.), v = dFdy(U)*vec2(1., -1.); vec3 bp = cross(b, n), ap = cross(n, a); vec3 T = bp*u.x + ap*v.x, B = bp*u.y + ap*v.y; float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); tn = tn*2. - 1.; return normalize(n + (normalize(T*s*tn.x + B*s*tn.y + n*tn.z) - n)*k); }
void main(){
  vec3 r = P - eye; float dist = length(r); vec3 V = -r/dist, fn = normalize(cross(dFdx(P), dFdy(P))); if (dot(fn, V) < 0.) fn = -fn;
  vec3 n = normalize(N); float under = 1.;
#ifdef UPLIT
  n = vec3(0., 1., 0.);
#endif
#ifndef UPLIT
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
  vec4 tx = texture2D(tAlb, U); alb = lin(tx.rgb);
#ifdef ALPHA
  float al = tx.a*(1. + max(0., log2(max(length(dFdx(U*ASIZE)), length(dFdy(U*ASIZE)))))*.28); al = (al - ALPHA)/max(fwidth(al), 1e-3) + .5; if (al < .05) discard;
#endif
#endif
#ifdef BODY
  // what is painted on the body, from the innermost layer to the outermost
  float cover = 0.; vec3 cn = vec3(.5, .5, 1.); for (int i = 0; i < 6; i++) { float l = (i < 4 ? GEAR[i] : GEAR5[i - 4]) - 1.; if (l < -.5) continue; vec4 g = texture(tGear, vec3(U, l)); if (g.a < .003) continue; alb = mix(alb, lin(g.rgb), g.a); cn = mix(cn, texture(tGearN, vec3(U, l)).xyz, g.a); cover = max(cover, g.a); }
#endif
#ifdef ADDED
  alb = lin(texture(tGear, vec3(U, GEAR)).rgb);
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
  if (inside < .5) n = bump(n, texture(tGearN, vec3(U, GEAR)).xyz, .55);
#elif defined(NORMALMAP)
  n = bump(n, texture2D(tNor, U).xyz, NORMALMAP);
#endif
#ifdef MUD
  { float m = clamp((vn(P*4.5)*.5 + vn(P*9.)*.25 + vn(P*18.)*.125 + .06)*1.1 - 2.5*P.y + .02, 0., 1.)*.82; alb = mix(alb, vec3(.036, .030, .025), m); }
#endif
  float wet = 0.;
#ifdef GROUND
  vec3 sp = texture2D(tSplat, U2).rgb; alb = mix(lin(texture2D(tAlb, U).rgb), lin(texture2D(tGrass, U).rgb), sp.r); alb = mix(alb, vec3(.012, .011, .010), sp.b*.62); alb = mix(alb, vec3(.010, .011, .013), sp.g*.8);
  n = bump(n, mix(texture2D(tNor, U).xyz, texture2D(tGrassN, U).xyz, sp.r), .8 - .8*sp.g); wet = clamp(sp.g*5. - 3.6, 0., 1.);
#endif
  vec3 amb = openSky*moonMul, bounce = vec3(0.);
#ifdef LIGHTMAP
  { vec3 a = texture2D(tLmA, U2).rgb, b = texture2D(tLmB, U2).rgb; amb = a*a*lmMaxA*moonMul*under; bounce = b*b*lmMaxB; }
#endif
#if defined(GROUND) || defined(FROMGROUND)
  { vec2 q = vec2(P.x + 12., P.z + 12.)/24.; vec3 a = texture2D(tLmA, q).rgb, b = texture2D(tLmB, q).rgb; vec2 e = smoothstep(vec2(0.), vec2(.06), q)*smoothstep(vec2(0.), vec2(.06), 1. - q); float k = e.x*e.y; amb = mix(openSky, a*a*lmMaxA, k)*moonMul; bounce = b*b*lmMaxB*k; }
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
  float nl = max(dot(n, moonDir), 0.); if (nl > 0.) L += moonCol*moonMul*nl/PI*moonSh(wp, a);
#if !defined(LIGHTMAP) && !defined(GROUND) && !defined(UPLIT)
  L += fillCol*moonMul*max(dot(n, fillDir), 0.)/PI*.5;
#endif
  for (int i = 0; i < 4; i++) { vec3 q = lp[i] - P; float d2 = max(dot(q, q), NEARLAMP), w = max(dot(n, q)/sqrt(d2), 0.); if (w <= 0. || lc[i].x + lc[i].y <= 0.) continue; float s = 1.;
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
  vec3 col = alb*L;
#ifdef SHINE
#ifdef BODY
  gloss *= 1. - .85*cover;
#endif
  col += gloss*SHINEK;
#endif
#ifdef STEEL
  { float hi = max(alb.r, max(alb.g, alb.b)), lo = min(alb.r, min(alb.g, alb.b)), bare = 1. - smoothstep(.16, .42, (hi - lo)/max(hi, 1e-3)); vec3 R = reflect(-V, n), hv = normalize(moonDir + V);   // bare metal mirrors the sky and catches the moon, leather and wood do not
    col += bare*sqrt(hi)*(openSky*moonMul*(.10 + .90*smoothstep(-.35, .75, R.y))*STEEL + moonCol*moonMul*pow(max(dot(n, hv), 0.), 36.)*.55*moonSh(wp, a)); }
#endif
#ifdef EMIT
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
