// Some carved faces reach well past the plan's 40 cm wall. Keep the
// camera clear of their real silhouettes. Share one front and back depth
// grid across every placement of a carving. A ring stays open in the middle.
import { place, obb } from './solids.js';

const rate=8; // cells per metre
function profile({pos,idx}) {
  let x0=Infinity, x1=-Infinity, z0=Infinity, z1=-Infinity, y0=Infinity, y1=-Infinity;
  for(let i=0;i<pos.length;i+=3) {
    x0=Math.min(x0,pos[i]); x1=Math.max(x1,pos[i]);
    y0=Math.min(y0,-pos[i+2]); y1=Math.max(y1,-pos[i+2]);
    z0=Math.min(z0,pos[i+1]); z1=Math.max(z1,pos[i+1]);
  }
  const w=Math.ceil((x1-x0)*rate)+1, h=Math.ceil((z1-z0)*rate)+1;
  const front=new Float32Array(w*h).fill(Infinity), back=new Float32Array(w*h).fill(-Infinity);
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i], b=3*idx[i+1], c=3*idx[i+2];
    let span=0;
    for(let n=0;n<3;n++) {
      const v=pos[a+n], u=pos[b+n], t=pos[c+n];
      span=Math.max(span,Math.max(v,u,t)-Math.min(v,u,t));
    }
    const steps=Math.max(1,Math.ceil(span*rate*1.6));
    for(let j=0;j<=steps;j++) for(let k=0;k<=steps-j;k++) {
      const f=j/steps,g=k/steps,l=1-f-g;
      const col=Math.floor((l*pos[a]+f*pos[b]+g*pos[c]-x0)*rate);
      const row=Math.floor((l*pos[a+1]+f*pos[b+1]+g*pos[c+1]-z0)*rate);
      const d=-(l*pos[a+2]+f*pos[b+2]+g*pos[c+2]), p=Math.max(0,row)*w+Math.max(0,col);
      front[p]=Math.min(front[p],d);
      back[p]=Math.max(back[p],d);
    }
  }
  const midX=(x0+x1)/2, midY=(y0+y1)/2;
  function covers(x,y,z) {
    const col=Math.floor((x-x0)*rate), row=Math.floor((z-z0)*rate);
    for(let v=Math.max(0,row-1);v<=Math.min(h-1,row+1);v++){
      for(let u=Math.max(0,col-1);u<=Math.min(w-1,col+1);u++){
        const i=v*w+u;
        if(y>=front[i]-.16 && y<=back[i]+.16)return true;
      }
    }
    return false;
  }
  return {midX,midY,hx:(x1-x0)/2,hy:(y1-y0)/2,z0,z1,covers};
}

export function keepClear(data,instances) {
  const shape=profile(data);
  for(const p of instances) {
    const cos=Math.cos(p.a), sin=Math.sin(p.a);
    const sx=p.s*(p.sx??1), sy=p.s*(p.sy??1), sz=p.s*(p.sz??1);
    const u=shape.midX*sx,v=shape.midY*sy;
    const block=obb(p.x+u*cos-v*sin,p.y+u*sin+v*cos,p.a,
      shape.hx*sx,shape.hy*sy,p.z+shape.z1*sz,p.z+shape.z0*sz);
    place(block,{eye:true, stone:(dx,dy,z)=>shape.covers((dx+u)/sx,(dy+v)/sy,(z-p.z)/sz)});
  }
}

// A dais can face any direction. The mason builds its cornices, stair
// ends and the bands on the surrounding walls directly into the room.
// Keep a bit per 12.5 cm cube around those faces. The camera checks this
// once per probe, independent of how many stones make up the room.
export function keepRoomClear({pos,idx}, shelfBase, placements, shell=false) {
  const lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<pos.length;i++){
    const k=i%3;
    lo[k]=Math.min(lo[k],pos[i]);hi[k]=Math.max(hi[k],pos[i]);
  }
  // Ordinary city rooms only need the footing and the projecting ledge.
  // Reserve a single 32-bit height column per grid square for that band.
  // Use the real end stones at doors, leaving the full opening clear.
  if(shelfBase!==undefined){
    lo[1]=Math.max(lo[1],shelfBase);
    hi[1]=Math.min(hi[1],shelfBase+1.15);
    if(hi[1]<lo[1])return 0;
  }
  const pad=shell ? .085 : .12;
  const [x0,z0,y0]=lo.map(n=>Math.floor((n-pad)*rate));
  const [w,h,d]=hi.map((n,k)=>Math.floor((n+pad)*rate)+1-[x0,z0,y0][k]);
  const stride=w*d,bits=new Uint32Array(stride*Math.ceil(h/32));
  // A dent in a nearly upright wall can start just above a head.
  // It obstructs the lens, but cannot act as a ceiling over a jump.
  const caps=shell ? new Uint32Array(bits.length) : null;
  function coversHead(a,b,c) {
    const x=pos[b]-pos[a],y=pos[b+2]-pos[a+2],z=pos[b+1]-pos[a+1];
    const u=pos[c]-pos[a],v=pos[c+2]-pos[a+2],w=pos[c+1]-pos[a+1];
    return (x*v-y*u)**2 > .5*((y*w-z*v)**2+(z*u-x*w)**2);
  }
  for(let i=0;i<idx.length;i+=3) {
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
    const cap=shell && coversHead(a,b,c);
    if(shelfBase!==undefined && (Math.min(pos[a+1],pos[b+1],pos[c+1])>hi[1] ||
       Math.max(pos[a+1],pos[b+1],pos[c+1])<lo[1]))continue;
    // These are courses of rectangular stones. Use the bounds of
    // individual faces to include the small bevels and broken corners.
    const min=k=>Math.floor((Math.min(pos[a+k],pos[b+k],pos[c+k])-pad)*rate);
    const max=k=>Math.floor((Math.max(pos[a+k],pos[b+k],pos[c+k])+pad)*rate);
    const x=min(0)-x0,y=min(2)-y0,z=Math.max(0,min(1)-z0);
    const X=max(0)-x0,Y=max(2)-y0,Z=Math.min(h-1,max(1)-z0);
    // The lining beneath a stair can span six metres in one face.
    // Its bounding box would fill the air above the lower treads.
    // Restrict each column to the plane over its padded footprint.
    if(max(1)-min(1)>rate && Math.max(X-x,Y-y)>rate){
      const ux=pos[b]-pos[a],uy=pos[b+2]-pos[a+2],uz=pos[b+1]-pos[a+1];
      const vx=pos[c]-pos[a],vy=pos[c+2]-pos[a+2],vz=pos[c+1]-pos[a+1];
      const det=ux*vy-uy*vx;
      if(Math.abs(det)>.0001){
        const gx=(uz*vy-uy*vz)/det,gy=(ux*vz-uz*vx)/det;
        const margin=pad+(pad+.5/rate)*(Math.abs(gx)+Math.abs(gy));
        for(let j=y;j<=Y;j++)for(let k=x;k<=X;k++){
          const height=pos[a+1]+gx*((k+x0+.5)/rate-pos[a])+gy*((j+y0+.5)/rate-pos[a+2]);
          const start=Math.max(z,Math.floor((height-margin)*rate)-z0);
          const end=Math.min(Z,Math.floor((height+margin)*rate)-z0);
          for(let l=start;l<=end;l++){
            const offset=(l>>>5)*stride+j*w+k,mask=1<<(l&31);
            bits[offset]|=mask;
            if(cap)caps[offset]|=mask;
          }
        }
        continue;
      }
    }
    for(let slab=z>>>5;slab<=Z>>>5;slab++){
      const mask=(-1<<Math.max(0,z-slab*32)) & (-1>>>Math.max(0,slab*32+31-Z));
      for(let j=y;j<=Y;j++){
        const offset=slab*stride+j*w;
        for(let k=x;k<=X;k++)bits[offset+k]|=mask;
        if(cap)for(let k=x;k<=X;k++)caps[offset+k]|=mask;
      }
    }
  }
  const cx=(lo[0]+hi[0])/2,cy=-(lo[2]+hi[2])/2;
  function occupied(u,v,z){
    const i=Math.floor((u+cx)*rate)-x0,j=Math.floor(-(v+cy)*rate)-y0,k=Math.floor(z*rate)-z0;
    return i>=0&&i<w&&j>=0&&j<d&&k>=0&&k<h&&
      !!(bits[(k>>>5)*stride+j*w+i] & (1<<(k&31)));
  }
  const hx=(hi[0]-lo[0])/2,hy=(hi[2]-lo[2])/2;
  if(placements){
    // One occupancy grid shared by all the rotated bridge towers. A
    // front/back depth interval would also block the open arches.
    for(const e of placements){
      const c=Math.cos(e.a),s=Math.sin(e.a),k=e.s;
      const block=obb(e.x+k*(c*cx-s*cy),e.y+k*(s*cx+c*cy),e.a,
        hx*k,hy*k,e.z+(hi[1]+pad)*k,e.z+(lo[1]-pad)*k);
      place(block,{eye:true,stone:(u,v,z)=>occupied(u/k,v/k,(z-e.z)/k)});
    }
  }else{
    const body=place(obb(cx,cy,0,hx,hy,hi[1]+pad,lo[1]-pad),{eye:true,stone:occupied});
    // A jumper can rise beside a lintel until the head is above it.
    // Check the whole requested span in one column, including the chest.
    if(shell)body.overhead=(u,v,z,top=z)=>{
      const i=Math.floor((u+cx)*rate)-x0,j=Math.floor(-(v+cy)*rate)-y0;
      if(i<0||i>=w||j<0||j>=d)return false;
      const a=Math.max(0,Math.floor(z*rate)-z0),b=Math.min(h-1,Math.floor(top*rate)-z0);
      if(a>b)return false;
      const at=(a>>>5)*stride+j*w+i,low=-1<<(a&31),high=-1>>>(31-(b&31));
      if((a>>>5)===(b>>>5))return !!(caps[at]&low&high);
      return !!((caps[at]&low)|(caps[at+stride]&high));
    };
  }
  return bits.byteLength+(caps?.byteLength??0);
}
