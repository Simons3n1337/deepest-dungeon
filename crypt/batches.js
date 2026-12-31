// A shaft can contain several hundred thousand triangles of carved stone.
// Only submit pieces in the camera frustum or within either shadow light.
// The same matrices are used in both passes, including off-screen casters.
export function carvingBounds(mesh, list) {
  const box=mesh.getBoundingInfo().boundingBox;
  const {center:p,extendSize:h}=box;
  const bounds=list.map(e=>{
    const sx=e.s*(e.sx??1), sy=e.s*(e.sy??1), sz=e.s*(e.sz??1);
    const c=Math.cos(e.a),s=Math.sin(e.a);
    return {
      x:e.x+c*sx*p.x+s*sy*p.z, y:e.z+sz*p.y, z:-e.y-s*sx*p.x+c*sy*p.z,
      r:e.lie ? Infinity : .15+Math.hypot(sx*h.x,sy*h.z,sz*h.y)
    };
  });
  return {bounds,eligible:[],active:new Int32Array(list.length).fill(-1)};
}

export function clipPlanes(V) {
  const planes=[];
  for(const axis of [0,1]) for(const sign of [-1,1]) {
    const x=V[3]+sign*V[axis], y=V[7]+sign*V[4+axis], z=V[11]+sign*V[8+axis];
    const d=Math.hypot(x,y,z);
    planes.push({x:x/d,y:y/d,z:z/d,w:(V[15]+sign*V[12+axis])/d});
  }
  return planes;
}
function lit(p,l) {
  if(!l) return false;
  const x=p.x-l.at.x,y=p.y-l.at.y,z=p.z-l.at.z;
  return x*x+y*y+z*z<=(p.r+l.reach)**2;
}
function onScreen(p,planes) {
  for(const f of planes) if(f.x*p.x+f.y*p.y+f.z*p.z+f.w < -p.r) return false;
  return true;
}
export function batchStones(M,planes,a,b) {
  let n=0, changed=false;
  for(const i of M.eligible) {
    const p=M.bounds[i];
    if(planes && !onScreen(p,planes) && !lit(p,a) && !lit(p,b))continue;
    if(M.active[n]!==i) {
      changed=true;
      M.active[n]=i;
      writeTransform(M,n,M.list[i]);
    }
    n++;
  }
  if(changed || M.n!==n || !M.ready) {
    M.ready=true;
    upload(M,n);
  }
}
export function writeTransform(M,n,e) {
  const c=Math.cos(e.a), s=Math.sin(e.a), k=e.s, kx=k*(e.sx??1), ky=k*(e.sy??1), o=n*16, B=M.buf;
  if(M.tint) {
    const t=e.tint,j=n*4;
    M.tint[j]=t?.[0]??1; M.tint[j+1]=t?.[1]??1; M.tint[j+2]=t?.[2]??1; M.tint[j+3]=1;
  }
  if(e.lie) {
    B.set([k,0,0,0, 0,0,-k,0, 0,k,0,0, e.x,e.z,-e.y,1],o);
    return;
  }
  // tilted back about its own long side: the lid of a chest
  if(e.tip) {
    const u=Math.cos(e.tip), w=Math.sin(e.tip);
    B.set([c*k,0,-s*k,0, -w*s*k,u*k,-w*c*k,0, u*s*k,w*k,u*c*k,0, e.x,e.z,-e.y,1],o);
    return;
  }
  B[o]=c*kx; B[o+1]=0; B[o+2]=-s*kx; B[o+3]=0;
  B[o+4]=0; B[o+5]=k*(e.sz??1); B[o+6]=0; B[o+7]=0;
  B[o+8]=s*ky; B[o+9]=0; B[o+10]=c*ky; B[o+11]=0;
  B[o+12]=e.x; B[o+13]=e.z; B[o+14]=-e.y; B[o+15]=1;
}
export function upload(M,n) {
  M.n=n;
  for(const m of M.meshes) {
    m.thinInstanceCount=n;
    m.setEnabled(n>0);
    if(n) {
      m.thinInstanceBufferUpdated('matrix');
      if(M.tint)m.thinInstanceBufferUpdated('stoneTint');
    }
  }
}
