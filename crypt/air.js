// The two kinds of air use the same eye-to-surface segment as the room
// fog. Nothing is drawn through nearer masonry and neither needs a depth
// texture. Input positions are in plan coordinates (z up).
export const airUniforms = ['shaftRect', 'foot0','span0','tint0','foot1','span1','tint1'];

export const airGLSL = `
uniform vec4 shaftRect, foot0, span0, tint0, foot1, span1, tint1;

// Shear out the lean of the light, clip in height and against the
// enclosing cylinder, then integrate only the visible stretch. The
// interval starts at zero when the eye passes inside the cone.
float scatter(vec3 ray, float dist, vec4 foot, vec4 span) {
  float h=(eye.y-foot.z)*foot.w, dh=ray.y*foot.w;
  float lo=0., hi=dist;
  if (abs(dh) > .000001) {
    float a=-h/dh, b=(1.-h)/dh;
    lo=max(lo,min(a,b)); hi=min(hi,max(a,b));
    if (hi<=lo) return 0.;
  } else if (h<0. || h>1.) return 0.;
  vec2 q=eye.xz-foot.xy-span.xy*h;
  vec2 v=ray.xz-span.xy*dh;
  float dv=dot(v,v), dr=span.w-span.z;
  float radius=span.z+dr*h, slope=dr*dh;
  float bound=radius+max(slope*lo,slope*hi);
  if (dv>.0000001) {
    float mid=-dot(q,v)/dv;
    vec2 nearest=q+v*mid;
    float d2=bound*bound-dot(nearest,nearest);
    if (d2<=0.) return 0.;
    float halfWidth=sqrt(d2/dv);
    lo=max(lo,mid-halfWidth); hi=min(hi,mid+halfWidth);
    if (hi<=lo) return 0.;
  }
  // Five midpoint samples across the chord. A squared falloff has
  // zero slope at the edge, including the end against the ground.
  float stepSize=(hi-lo)*.2, total=0.;
  for(int i=0;i<5;i++){
    float s=lo+(float(i)+.5)*stepSize;
    float u=h+s*dh, r=max(.01,radius+s*slope);
    vec2 d=q+v*s;
    float w=max(0.,1.-dot(d,d)/(r*r));
    total+=w*w*smoothstep(0.,.20,u)*(.28+.72*u)/r;
  }
  return .068*stepSize*total*exp(-sig*lo);
}

// The same arcade pier faces hot air on one side and cool air on the
// other. Its origin admits the recessed faces. Use the actual plane of
// each face for the direction, so paint bumps cannot turn the light on.
float bedExposure(vec2 p,vec2 origin,vec3 plane) {
  vec2 low=p-shaftRect.xy, high=shaftRect.zw-p;
  vec2 inset=min(low,high);
  float edge=min(inset.x,inset.y);
  if(edge>=.6) return 1.;
  bool anchored=all(greaterThanEqual(origin,shaftRect.xy)) && all(lessThanEqual(origin,shaftRect.zw));
  if(edge<=0. && !anchored) return 0.;
  // Fade back to the full bed over the inner half of a pier. At a
  // corner both walls have to admit the light.
  vec2 facing=mix(-plane.xz,plane.xz,lessThan(low,high));
  vec2 side=mix(smoothstep(vec2(-.1),vec2(.5),facing),
                vec2(1.),smoothstep(vec2(0.),vec2(.6),inset));
  // A stone rooted in the next room only gets light where it enters
  // the shaft. A short fade avoids a hard cut on a coplanar edge.
  return side.x*side.y*(anchored ? 1. : smoothstep(0.,.05,edge));
}

// Clip the finite eye-to-fragment segment against the two horizontal
// slabs of the shaft. Distances are fractions from the eye. A parallel
// axis inside its slab places no restriction on the other axis.
vec2 shaftSpan(vec2 p) {
  vec2 a=eye.xz, lo=shaftRect.xy, hi=shaftRect.zw;
  vec2 amin=min(a,p), amax=max(a,p);
  if(lo.x>=hi.x || any(lessThan(amax,lo)) || any(greaterThan(amin,hi)))return vec2(0.);
  if(all(greaterThanEqual(amin,lo)) && all(lessThanEqual(amax,hi)))return vec2(0.,1.);
  vec2 delta=p-a;
  bvec2 parallel=equal(delta,vec2(0.));
  vec2 inv=1./mix(delta,vec2(1.),parallel);
  vec2 u=(lo-a)*inv, v=(hi-a)*inv;
  vec2 enter=mix(min(u,v),vec2(0.),parallel), leave=mix(max(u,v),vec2(1.),parallel);
  return vec2(max(0.,max(enter.x,enter.y)),min(1.,min(leave.x,leave.y)));
}

vec3 shaftFog(vec3 col,vec3 f,vec3 p,float dist) {
  if(min(p.y,eye.y)<24.) {
    vec2 span=shaftSpan(p.xz);
    float path=(span.y-span.x)*dist;
    if(path>1.) {
      float height=mix(eye.y,p.y,span.y);
      float hot=(1.-smoothstep(6.,24.,height))*smoothstep(1.,23.,path);
      // Compose from the surface towards the eye. Only the middle
      // segment gets the hot colour and its reduced density.
      if(span.y<1.)col=mix(f,col,exp(-sig*dist*(1.-span.y)));
      col=mix(col,mix(f,vec3(.096,.017,.007),hot),(1.-exp(-sig*path))*(1.-hot/3.));
      if(span.x>0.)col=mix(f,col,exp(-sig*dist*span.x));
      return col;
    }
  }
  return mix(col,f,1.-exp(-sig*dist));
}

vec3 haze(vec3 col, vec3 p, float dist, vec3 ray) {
  vec3 f=mix(fog,ember.rgb,ember.a*exp(-max(p.y-emberY,0.)/11.));
#ifdef GLOOM_FLOOR
  // Cool distance separates the silhouettes without illuminating them.
  col=mix(col,vec3(.009,.018,.036),1.-exp(-.027*max(0.,dist-2.8)));
#else
  col=shaftFog(col,f,p,dist);
#endif
  if(tint0.w>0.) col+=tint0.rgb*(tint0.w*scatter(ray,dist,foot0,span0));
  if(tint1.w>0.) col+=tint1.rgb*(tint1.w*scatter(ray,dist,foot1,span1));
  return col;
}`;

// One small batch per visible skylight. The first quad lies flat behind
// the bars. The rest are dust flecks with independent paths and periods.
const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform vec4 foot, span, tint;
uniform mat4 viewProjection;
uniform vec3 eye;
uniform float time;
varying vec2 v;
varying float light, sky;
void main(){
  v=uv;
  if(position.z<0.){
    vec2 p=foot.xy+span.xy+uv*span.w;
    float y=foot.z+1./foot.w;
    gl_Position=viewProjection*vec4(p.x,y,p.y,1.);
    sky=1.; light=step(eye.y,y);
  }else{
    float seed=position.z;
    float h=fract(seed-time*(.035+.045*fract(seed*17.))*foot.w);
    vec2 drift=.07*vec2(sin(time*.41+seed*37.),cos(time*.28+seed*23.));
    vec2 d=position.xy+drift;
    vec2 p=foot.xy+span.xy*h+d*mix(span.z,span.w,h);
    vec3 world=vec3(p.x,foot.z+h/foot.w,p.y);
    float distanceToEye=length(world-eye);
    float radius=.006+.010*fract(41.*seed);
    vec4 projected=viewProjection*vec4(world,1.);
    // Use the two projection row lengths so flecks also work looking
    // straight up, without a singular cross product at the opening.
    vec3 row=vec3(viewProjection[0].x,viewProjection[1].x,viewProjection[2].x);
    vec3 col=vec3(viewProjection[0].y,viewProjection[1].y,viewProjection[2].y);
    projected.xy+=min(radius,.005*distanceToEye)*uv*vec2(length(row),length(col));
    gl_Position=projected;
    sky=0.;
    light=smoothstep(.35,1.8,distanceToEye)*exp(-.045*distanceToEye)
      *smoothstep(.02,.23,h)*(1.-smoothstep(.90,1.,h))
      *max(0.,1.-dot(d,d))*(.36+.19*sin(seed*87.+time*.95))*tint.w;
  }
}`;
const fragmentSource = `
precision highp float;
uniform vec4 tint;
varying vec2 v;
varying float light, sky;
void main(){
  float d=dot(v,v);
  if(sky>.5){
    float a=light*(1.-smoothstep(.98,1.,d));
    vec3 colour=mix(tint.rgb,vec3(1.),.14*max(0.,1.-d));
    gl_FragColor=vec4(1.3*colour*a,a);
  }else{
    gl_FragColor=vec4(tint.rgb*light*(1.-smoothstep(.03,1.,d)),0.);
  }
}`;

const vec=(x=0,y=0,z=0,w=0)=>({x,y,z,w});
export function makeAir({scene,Mesh,VertexData,ShaderMaterial,Constants,rooms,cell,beams}) {
  const options=new URLSearchParams(location.search);
  const shaft=rooms.find(r=>r.kind==='shaft');
  const bounds=shaft && options.get('haze')!=='0'
    ? vec(shaft.i*6-3,3-(shaft.j+shaft.d)*6,(shaft.i+shaft.w)*6-3,3-shaft.j*6)
    : vec(1,1,-1,-1);
  const sources=options.get('beam')==='0'?[]:beams.slice(0,2);
  const dark=vec();
  const apertures=sources.map(({x,y,x1=x,y1=y,z0,z1,r0,r1,col,k=1},i)=>{
    const foot=vec(x,-y,z0,1/(z1-z0)),span=vec(x1-x,y-y1,r0,r1),tint=vec(...col,k);
    const room=cell(Math.round(x/6),Math.round(y/6),Math.floor((z0+.05)/6))?.r;
    const positions=[],uvs=[],indices=[];
    function quad(x,y,h) {
      const n=positions.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        positions.push(x,y,h);uvs.push(u,v);
      }
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    quad(0,0,-1);
    // Keep room generation independent of the number of flecks.
    let seed=8191+i;
    const random=()=>(seed=seed*16807%2147483647)/2147483647;
    const count=Math.min(104,Math.ceil(8*(z1-z0)));
    for(let n=0;n<count;n++){
      const a=6.2831853*random(),r=.87*Math.sqrt(random());
      quad(r*Math.cos(a),r*Math.sin(a),random());
    }
    const mesh=new Mesh('skylight'+i,scene), data=new VertexData();
    data.positions=positions;data.uvs=uvs;data.indices=indices;data.applyToMesh(mesh);
    const mat=new ShaderMaterial('skylight',scene,{vertexSource,fragmentSource},{
      attributes:['position','uv'],uniforms:['viewProjection','eye','time','foot','span','tint'],
      needAlphaBlending:true
    });
    mat.backFaceCulling=false;mat.disableDepthWrite=true;mat.alphaMode=Constants.ALPHA_PREMULTIPLIED;
    mat.setVector4('foot',foot);mat.setVector4('span',span);mat.setVector4('tint',tint);
    mesh.material=mat;mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;
    mesh.alphaIndex=8;mesh.setEnabled(false);
    return {room,foot,span,tint,mesh,mat,active:false};
  });
  function dress(m){
    m.setVector4('shaftRect',bounds);
    for(let i=0;i<2;i++){
      const a=apertures[i];
      m.setVector4('foot'+i,a?.foot??dark);
      m.setVector4('span'+i,a?.span??dark);
      m.setVector4('tint'+i,a?.active?a.tint:dark);
    }
  }
  function update(materials,visible,eye,time) {
    for(const [i,a] of apertures.entries()){
      const active=a.tint.w>0 && (a.room===undefined || visible.has(a.room));
      if(a.active!==active){
        a.active=active;
        a.mesh.setEnabled(active);
        for(const m of materials)m.setVector4('tint'+i,active?a.tint:dark);
      }
      if(active){a.mat.setVector3('eye',eye);a.mat.setFloat('time',time)}
    }
  }
  return {dress,update,bounds,apertures};
}

// A dark floor has a moving pool and a thin bank of ground fog.
// Integrate the knee-high profile to the first opaque surface. An
// antiderivative avoids slices even when the eye drops below a lintel.
export const lowMistGLSL = `
#ifdef GLOOM_FLOOR
uniform vec4 hipLight;
float wisp(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 a=vec4(i.x,i.x+1.,i.x,i.x+1.);
  vec4 b=vec4(i.y,i.y,i.y+1.,i.y+1.);
  vec4 v=fract((a*vec4(.1031)+b*vec4(.1737))+.13);
  v=fract((v*v+19.19)*v*13.7);
  return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
}
float veilIntegral(float y){
  float t=clamp(y,0.,1.);
  return min(0.,y)+t*(1.-t*t*(1.-.5*t));
}
vec3 lowMist(vec3 col,vec3 p,float dist,vec3 indirect,float visibility,float seconds){
  // Sample the floor on the visible side of the contact. This also keeps
  // a wall from picking up the height of a room behind it.
  vec3 ray=(eye-p)/max(.001,dist);
  vec2 foot=p.xz+ray.xz*min(.13,dist);
  float g=groundMetres(textureLod(tShade,vec3((foot-shade4.xy)/shade4.zw,0.),0.).b);
  float bottom=p.y-g;
  if(min(bottom,eye.y-g)>1.1)return col;
  float len=min(8.,dist);
  vec3 end=p+ray*len;
  vec2 mid=foot+ray.xz*min(len*.44,1.8);
  float g1=groundMetres(textureLod(tShade,vec3((end.xz-shade4.xy)/shade4.zw,0.),0.).b);
  vec2 s=mid+vec2(.082,-.042)*seconds;
  float drift=wisp(mat2(.41,.19,-.19,.41)*s)*2.-1.;
  float roll=wisp(mat2(-.26,.94,-.94,-.26)*s+drift*.36+vec2(.02,.044)*seconds)*2.-1.;
  float h=.81+.18*drift+.10*roll;
  float a=max(-.06,bottom)/h,b=max(-.06,end.y-g1)/h;
  float mean=abs(a-b)<.002 ? 1.-smoothstep(0.,1.,.5*(a+b)) :
    clamp((veilIntegral(b)-veilIntegral(a))/(b-a),0.,1.);
  float fogDepth=mean*len*(.088+.036*drift+.016*roll);
  vec2 v=mid-hipLight.xz;
  float d2=dot(v,v);
  float amber=visibility*hipLight.w*(1.-smoothstep(24.,121.,d2))/(1.+.29*d2);
  vec3 tint=vec3(.013,.023,.036)+amber*vec3(.22,.112,.036)
           +.28*indirect/(vec3(.58)+indirect);
  // The bank is as far away as the floor below it. Give it the same cool
  // distance, or a lit bank at the end of a passage outshines everything.
  tint=mix(tint,vec3(.009,.018,.036),1.-exp(-.075*max(0.,dist-5.)));
  return mix(col,tint,1.-exp(-fogDepth));
}
#endif
`;

// One rigid, six-sided oil lantern. Local zero is the hook on the belt.
// Its metal and graded horn panes share a single opaque mesh.
export function makeBeltLantern({scene,Mesh,VertexData,ShaderMaterial,Constants,Vector3,org,rigs}){
  const pos=[],uv=[],tone=[],idx=[],tau=Math.PI*2;
  const quad=(a,b,c,d,ink,kind=0)=>{
    const start=pos.length/3;
    for(const v of [a,b,c,d]){pos.push(...v);tone.push(...ink,kind)}
    uv.push(0,0,1,0,1,1,0,1);idx.push(start,start+1,start+2,start,start+2,start+3);
  };
  const iron=[.016,.011,.010], bronze=[.19,.079,.023],glint=[.48,.23,.068];
  const side=(i,y,r)=>[Math.cos(tau*i/6)*r,y,Math.sin(tau*i/6)*r];
  function course(a,b,r,s,ink,kind=0){
    for(let i=0;i<6;i++)quad(side(i,a,r),side(i+1,a,r),side(i+1,b,s),side(i,b,s),ink,kind);
  }
  // An upturned cup, corner ribs, flared hood, punched vents and hanger.
  course(-.226,-.218,.014,.047,iron);
  course(-.218,-.205,.047,.070,bronze);
  course(-.205,-.194,.070,.071,iron);
  course(-.194,-.19,.071,.061,glint);
  course(-.19,-.089,.061,.057,[1,1,1],1);
  course(-.09,-.082,.069,.076,bronze);
  course(-.082,-.075,.076,.076,iron);
  course(-.075,-.071,.076,.071,glint);
  course(-.071,-.048,.071,.035,iron);
  course(-.048,-.035,.035,.029,bronze,2);
  course(-.035,-.028,.034,.023,iron);
  course(-.028,-.027,.023,0,glint);
  for(let i=0;i<6;i++){
    const rib=(j,y,r)=>side(i+j*.086,y,r);
    for(const j of [-1,0])quad(rib(j,-.195,.067),rib(j+1,-.195,.067),rib(j+1,-.085,.064),rib(j,-.085,.064),j<0?iron:bronze);
  }
  const link=(a,b)=>{const r=.023+.004*Math.cos(b);return [r*Math.cos(a),r*Math.sin(a)-.014,.004*Math.sin(b)]};
  for(let i=0;i<10;i++)for(let j=0;j<4;j++){
    const p=(u,v)=>link((i+u)*tau/10,(j+v)*tau/4);
    quad(p(0,0),p(1,0),p(1,1),p(0,1),j===1?glint:iron);
  }
  const mesh=new Mesh('belt lantern',scene),v=new VertexData();
  v.positions=pos;v.uvs=uv;v.indices=idx;v.applyToMesh(mesh);
  mesh.setVerticesData('enamel',new Float32Array(tone),false,4);
  mesh.isPickable=false;
  const casing=new ShaderMaterial('horn and iron',scene,{
    vertexSource:`precision highp float;
      attribute vec3 position;attribute vec2 uv;attribute vec4 enamel;
      uniform mat4 worldViewProjection;
      varying vec2 U;varying vec4 C;
      void main(){U=uv;C=enamel;gl_Position=worldViewProjection*vec4(position,1.);}`,
    fragmentSource:`precision highp float;
      varying vec2 U;varying vec4 C;uniform float pulse;
      void main(){
        float x=abs(2.*U.x-1.),y=U.y;
        vec3 col=C.rgb;
        if(C.a>.5 && C.a<1.5){
          float rim=smoothstep(.04,.19,y)*(1.-smoothstep(.72,1.,y))*(1.-smoothstep(.54,.97,x));
          float soot=smoothstep(.78,.97,y+.07*sin(8.*U.x));
          float wick=(1.-smoothstep(.09,.31,abs(x-.08)+abs(y-.40)*.74));
          col=mix(vec3(.87,.175,.023),vec3(2.35,.91,.16),rim)+wick*vec3(1.6,1.75,.65);
          col*=1.-.58*soot;
        }else if(C.a>1.5)col=mix(C.rgb,vec3(1.,.29,.032),1.-smoothstep(.15,.26,x+abs(y-.5)*.49));
        gl_FragColor=vec4(col*pulse,1.);
      }`},{attributes:['position','uv','enamel'],uniforms:['worldViewProjection','pulse']});
  casing.backFaceCulling=false;mesh.material=casing;
  const dust=makeMotes({scene,Mesh,VertexData,ShaderMaterial,Constants,org});
  const down=new Vector3(0,-.139,0);
  const light={x:0,y:0,z:0,w:1};
  const own={swing:0,velocity:0};
  // Hangs a lantern on somebody's belt and lets it swing with their step.
  function hang(mesh,me,sway,dt,time,cut){
    const rig=rigs[me.sex],j=rig.I.pelvis,H=rig.H[j],R=me.Rm,m=j*9;
    // The animation stores the pre-landing hip offset in h1. Apply the
    // same leg compression and sit-back as the two-bone knee solve.
    const hp=me.h1,drop=me.q>.0005 ? .74*Math.tanh(me.q/.74) : 0,yaw=me.h+.5*(me.dl+me.dr);
    const c=Math.cos(yaw),s=Math.sin(yaw),u=H[0]+hp[0],v=H[2]+hp[2]+drop*.30*(1-me.move);
    const left=me.sex==='m'?-.206:-.177,up=.054,back=.105;
    const at=i=>R[m+i]*left+R[m+i+1]*up+R[m+i+2]*back;
    mesh.position.set(me.x+c*u-s*v+at(0),me.y+H[1]+hp[1]-drop+at(3),me.z+s*u+c*v+at(6));
    // Damped pendulum driven by the real gait phase, with inertia at stops.
    const target=.028*Math.sin(time*1.93)+.32*me.move*Math.sin(me.ph*tau)-.1*me.airk;
    if(cut){sway.swing=sway.velocity=0}
    const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
    for(let i=0;i<n;i++){sway.velocity+=((target-sway.swing)*96-10*sway.velocity)*h;sway.swing+=sway.velocity*h}
    mesh.rotation.set(Math.max(-.49,Math.min(.49,sway.swing)),-yaw,-.19-.045*Math.cos(time*2.2));
  }
  function update(me,dt,time,cut,eye,ground){
    hang(mesh,me,own,dt,time,cut);
    Vector3.TransformCoordinatesToRef(down,mesh.computeWorldMatrix(true),org);
    mesh.setEnabled(me.visible);
    // Keep the flame on the player's side if its swing reaches a wall.
    const dx=org.x-me.x,dz=org.z-me.z;
    for(let i=0;i<4 && ground.field(org.x,-org.z)<.11;i++){
      org.x-=dx*.2;org.z-=dz*.2;
    }
    const pulse=1+.027*Math.sin(time*6.7)+.019*Math.sin(time*11.2+.65)+.016*Math.sin(time*2.15);
    light.x=org.x;light.y=org.y;light.z=org.z;light.w=pulse;
    casing.setFloat('pulse',pulse);
    dust(time,eye);
  }
  // The others down here carry one as well. Theirs light up what is near
  // them (mateLamp in shaders.js), without shadows: the three nearest.
  const MATES=3,FAR=30,mates=new Map(),lamps=new Array(MATES*4).fill(0),spot=new Vector3();
  function others(people,dt,time,eye){
    for(const [p,m] of mates)if(!people.includes(p)){m.mesh.dispose();mates.delete(p)}
    const lit=[];
    for(const p of people){
      let m=mates.get(p);
      if(!m){m={mesh:mesh.clone('lantern of another'),swing:0,velocity:0,seed:mates.size*2.3};mates.set(p,m)}
      const on=!!(p.visible&&p.Rm&&p.h1),d=on?Math.hypot(p.x-eye.x,p.z-eye.z):1e9;
      m.mesh.setEnabled(on&&d<FAR*2);
      if(!on||d>FAR*2)continue;
      hang(m.mesh,p,m,dt,time+m.seed,false);
      Vector3.TransformCoordinatesToRef(down,m.mesh.computeWorldMatrix(true),spot);
      lit.push({d,x:spot.x,y:spot.y,z:spot.z,w:(1-Math.max(0,Math.min(1,(d-FAR*.7)/(FAR*.3))))*(1+.03*Math.sin(time*6.1+m.seed*5)+.02*Math.sin(time*10.7+m.seed))});
    }
    lit.sort((a,b)=>a.d-b.d);
    for(let i=0;i<MATES;i++){const l=lit[i];lamps[i*4]=l?.x??0;lamps[i*4+1]=l?.y??0;lamps[i*4+2]=l?.z??0;lamps[i*4+3]=l?.w??0}
    return lamps;
  }
  return {mesh,light,update,others,lamps,mates};
}

function makeMotes({scene,Mesh,VertexData,ShaderMaterial,Constants,org}){
  const m=new Mesh('airborne ash',scene),v=new VertexData(),pos=[],uv=[],idx=[];
  for(let i=0;i<68;i++){
    const b=pos.length/3;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(i,0,0);uv.push(x,y)}
    idx.push(b,b+1,b+2,b,b+2,b+3);
  }
  v.positions=pos;v.uvs=uv;v.indices=idx;v.applyToMesh(m);
  m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.alphaIndex=7;
  const mat=new ShaderMaterial('dust in lamplight',scene,{
    vertexSource:`precision highp float;
    attribute vec3 position;attribute vec2 uv;
    uniform mat4 viewProjection;uniform vec3 lamp,eye;uniform float time;
    varying vec2 U;varying float light;
    void main(){
      float i=position.x;
      vec3 seed=fract(sin((i+.32)*vec3(42.67,19.41,86.51))*731.73);
      vec3 drift=vec3(.19*sin(time*.61+i),-.038*time+.12*cos(time*.74+i),.16*sin(time*.37+2.*i));
      vec3 p=lamp+mod(seed*6.+drift-lamp+3.,6.)-3.;
      vec3 f=eye-p,r=normalize(vec3(f.z,0.,-f.x)),up=cross(normalize(f),r);
      float size=mix(.003,.010,seed.y);
      vec3 offset=(r*(uv.x*.8+uv.y*.26)+up*uv.y)*size;
      U=uv;light=(1.-smoothstep(.48,2.96,length(p-lamp)))*smoothstep(.5,1.4,length(f))*(.53+.22*sin(time+i));
      gl_Position=viewProjection*vec4(p+offset,1.);
    }`,
    fragmentSource:`precision highp float;varying vec2 U;varying float light;
    void main(){gl_FragColor=vec4(vec3(.87,.55,.24)*(light*(1.-smoothstep(.1,1.,dot(U,U)))),0.);}`
  },{attributes:['position','uv'],uniforms:['viewProjection','lamp','eye','time'],needAlphaBlending:true});
  mat.backFaceCulling=false;mat.alphaMode=Constants.ALPHA_PREMULTIPLIED;mat.disableDepthWrite=true;
  mat.setVector3('lamp',org);m.material=mat;
  return (time,eye)=>{mat.setFloat('time',time);mat.setVector3('eye',eye)};
}
