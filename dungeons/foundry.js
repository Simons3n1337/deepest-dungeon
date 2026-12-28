import { Mesh, VertexData } from '@babylonjs/core';
import { beds } from './bath.js';
import { keepClear } from './stone-clearance.js';

// Coordinates here are kit space after import: X, height, distance towards
// the spout (-Y on the plan). The bail hangs from the original chain.
const angle=35*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
const pivot=1.12, floor=(-.32-2.20)/1.25, tau=2*Math.PI;
function turn(a,i,h){
  const y=a[i+1]-h,z=a[i+2];
  a[i+1]=h+c*y-s*z; a[i+2]=s*y+c*z;
}

function vessel(p,bin,pour) {
  let off=p.at;
  const take=(A,n)=>{const a=new A(bin,off,n);off+=a.byteLength;return a};
  const v=new VertexData();
  // Same casting for both pots. Leave the axle, pins and handle still.
  v.positions=take(Float32Array,p.verts*3).slice();
  v.normals=take(Float32Array,p.verts*3).slice();
  v.uvs=take(Float32Array,p.verts*2);
  v.colors=Float32Array.from(take(Uint8Array,p.verts*4),x=>x/255);
  v.indices=take(Uint32Array,p.tris*3);
  v.uvs2=new Float32Array(p.verts*2);
  for(let i=0;i<p.verts;i++){
    const j=i*3, moves=i<425 || i>=743;
    v.uvs2[i*2]=v.positions[j];v.uvs2[i*2+1]=v.positions[j+2];
    v.colors[i*4+1]=moves?v.positions[j+1]:-1;
    v.colors[i*4+2]=.5;v.colors[i*4+3]=0;
    if(pour && moves){turn(v.positions,j,pivot);turn(v.normals,j,0)}
  }
  return v;
}

// One mesh from the bath to the impact. The fall narrows as it accelerates.
// Ring coordinates give the shader a continuous distance along the pour.
function metal(pour){
  const v=new VertexData(), pos=[],nor=[],uv=[],col=[],idx=[];
  function point(x,y,z,nx,ny,nz,u,t,type){
    pos.push(x,y,z);nor.push(nx,ny,nz);uv.push(u,t);col.push(type,0,0,0);
    return pos.length/3-1;
  }
  function lathe(rows,n,fn){
    for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
      const a=i*tau/n,q=fn(rows[j],Math.cos(a),Math.sin(a),i/n,a);
      if(i && j)idx.push(q-n-2,q-n-1,q,q-n-2,q,q-1);
    }
  }
  const h=pour ? .978 : 1.55;
  // Cut the tilted pot at a horizontal plane, following the taper inside.
  lathe([0,1],36,(r,x,z,u)=>{
    let a=1.056;
    if(pour)for(let k=0;k<4;k++){
      const y=pivot+(h-pivot+s*a*z)/c;
      a=y<.28 ? .42+1.39*y : y<.85 ? .81+.35*(y-.28) : .997+.083*(y-.85);
    }
    const X=x*a*r,Z=pour ? (z*a*r+s*(h-pivot))/c : z*a*r;
    return point(X,h,Z,0,1,0,X,Z,0);
  });
  if(pour) {
    // Bridge the rolled lip and flatten as the flow fans out of the spout.
    const path=[[.94,.91,.18,.085],[1.021,1.09,.16,.098],[1.002,1.25,.14,.106],
      [.91,1.41,.132,.093],[.809,1.515,.128,.081],[.59,1.568,.128,.075],
      [.41,1.614,.114,.080],[.16,1.637,.098,.083],[-.50,1.65,.084,.076],
      [-1.34,1.65,.073,.065],[floor+.12,1.65,.069,.061],[floor+.03,1.65,.15,.13],[floor-.01,1.65,.31,.29]];
    lathe(path,14,([y,z,w,d],x,b,u)=>{
      const f=Math.max(.02,Math.min(1,(1.64-z)*3.2)),g=Math.sqrt(1-f*f);
      return point(x*w,y+b*d*f,z+b*d*g,x,b*f,b*g,u,1-y,1);
    });
    // Broken crown and short tongues, anchored at the point of impact.
    lathe([[0,0],[.12,.06],[.24,.014],[.33,-.02]],28,([r,y],x,z,u,a)=>{
      const wave=Math.sin(a*5+.6)+.61*Math.sin(a*9);
      const R=r*(1+.17*wave);
      return point(R*x,floor+y*(1+.52*wave),1.65+R*z,x,.6,z,u,r,2);
    });
    for(let i=0;i<9;i++){
      const a=i*2.399,t=.13+.072*Math.sin(6.7*i+.5),d=.12+.08*Math.sin(2.7*i);
      lathe([[.09,-.01,.047],[.12+d*.32,t*.69,.019],[.17+d,t,0]],5,([r,y,w],x,z,u)=>
        point(r*Math.cos(a)+w*x,floor+y,1.65+r*Math.sin(a)+w*z,x,0,z,u,y,2));
    }
  }
  v.positions=pos;v.normals=nor;v.uvs=uv;v.colors=col;v.indices=idx;
  return v;
}

export function foundry({scene,mat,T,at,info,bin,byPiece,meshes,casts,rooms,seed}){
  function add(name,list,v,material,solid=false){
    const m=new Mesh(name+'_'+material.name,scene);
    v.applyToMesh(m);m.hasVertexAlpha=false;m.material=material;
    m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true;
    m.metadata={plant:true};
    const group=byPiece[name]??={list,buf:new Float32Array(list.length*16),n:0,meshes:[]};
    m.thinInstanceSetBuffer('matrix',group.buf,16,false);
    group.meshes.push(m);meshes.push(m);
    if(solid)casts.push(m);
    // Keep the eye on this side of the stream, even on a low orbit
    // from the lip of the pool. Only the iron casts a shadow.
    if(solid || name==='cpour')keepClear({pos:v.positions,idx:v.indices},list);
  }
  let iron,flow;
  const p=info.parts.find(p=>p.plant==='crucible'&&p.mat==='iron');
  for(const name of ['cpour','crucible']){
    const list=at[name];
    if(!list?.length)continue;
    const pour=name==='cpour';
    iron??=mat('kiln',['PLANT','CLEAN','TEX','UV2','STANDS','CRUCIBLE','NORMALMAP .85','SHINEALL','SHINE 22.','SHINEK .07'],
        {tAlb:T('t_iron.png'),tNor:T('t_iron_n.png'),tMoss:T('t_moss.png')});
    flow??=mat('cast',['PLANT','LIQUID']);
    add(name,list,vessel(p,bin,pour),iron,true);
    add(name,list,metal(pour),flow);
  }
  return beds({scene,mat,at,rooms,seed,add});
}
