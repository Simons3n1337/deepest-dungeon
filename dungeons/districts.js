// The same linear colours and exposure steps as the hall's rule 14.
// A surface keeps its own light when the player crosses a doorway.
import { key } from './architect.js';
import { C, rampHeight } from './solids.js';

const palette = {
  vault: [.76,1.04,1.24], cells: [.56,1.12,1.06], foundry: [1.34,.93,.74],
  quarter: [1.02,1,.94], archive: [.98,.84,1.6], hall: [.74,1.02,1.26],
  throne: [1.22,.88,1.1], deep: [.66,1,1.5]
};
const luminance = c => .2126*c[0] + .7152*c[1] + .0722*c[2];
const clamp = (x,hi) => Math.min(hi,Math.max(0,x));
const steps = [1,1.25,1.5625,1.953125];

// A cheap estimate during construction. The light atlas already contains
// the penumbra cast by the room plan. Probe the floor, then the upright
// surfaces around each walking cell. This uses no on-screen readback.
export function districts({ rooms, fires, all, lists, VI, ROWN, TILE, SH, px, sw, sh, gx, gz, nx, ny, nk, i0, j1, mode, terrain }) {
  const N = TILE*ROWN;
  const atlas = new Float32Array(nx*ny*nk*4);
  const old = mode === 'old';
  function sample(lamps, x,y,z, a,b,c) {
    let light = 0;
    for (const l of lamps) {
      const dx=l.x-x, dy=l.y-y, dz=l.z-z, R=l.reach;
      const d2=dx*dx+dy*dy+dz*dz;
      if (d2 >= R*R) continue;
      const u=clamp(Math.floor((.5-.5*dx/R)*TILE),TILE-1);
      const v=clamp(Math.floor((.5+.5*dy/R)*TILE),TILE-1);
      const vis=VI[((l.no/ROWN|0)*TILE+v)*N + l.no%ROWN*TILE+u]/255;
      const w=(dx*a+dy*b+dz*c)/Math.sqrt(d2+.0001);
      const intensity=l.k*luminance(l.col)*vis*(1-(d2/(R*R))**2)**2;
      light += intensity*(Math.max(0,w)/((d2+.6)*Math.PI) + .075*(1+w)/(d2+3.1));
    }
    return light;
  }

  function probe(q, c, base) {
    const lamps=lists.get(key(c.i,c.j,c.k)) ?? [];
    const need = [], centre = [];
    // Invert the grade curve around the 1% luminance threshold. The
    // albedos stand for midtones at walking distance on stone and wood.
    function test(dx,dy,height,ax,ay,az,paint,patch) {
      const x=c.i*C+dx, y=c.j*C+dy, z=(terrain?terrain.ground(x,y):c.k*C)+height;
      if(terrain && (terrain.field(x,y)<0 || z>=terrain.roof(x,y)))return;
      const open = az ? (() => {
        const col=clamp(Math.floor((x-gx+1)*px),sw-1);
        const row=clamp(Math.floor((-y-gz+1)*px),sh-1);
        const o=((c.k*sh+row)*sw+col)*2;
        return SH[o]*SH[o+1]/65025;
      })() : .88;
      const local=sample(lamps,x,y,z,ax,ay,az)*(.35+.65*open);
      const ambient=(1+.41*(.5+.5*az))*(.18+.82*open);
      // Crypt masonry now uses the same painted sheets as the other rooms.
      const albedo = c.f === 2 ? Math.min(.058,paint) : paint;
      const t=(.014/albedo-local)/(base*ambient);
      need.push(t);
      if (patch) centre.push(t);
    }
    if (c.ramp?.tunnel) {
      // A tunnel has only stair cells and often has no lamp of its own.
      // Test the actual tread elevations and cheek walls on both storeys.
      const r=c.ramp;
      for (const step of [0,1.5,3,4.5,6,7.5,9,10.5,11.2]) {
        const u=r.u0+step, x=r.x+r.dx*u, y=r.y+r.dy*u, z=rampHeight(r,u);
        if (Math.round(x/C)!==c.i || Math.round(y/C)!==c.j) continue;
        for (const v of [-1,0,1]) {
          const h=z+(v ? 1.3 : .14)-c.k*C;
          if(h<0 || h>=C) continue;
          test(x-c.i*C-r.dy*v,y-c.j*C+r.dx*v,h,r.dy*v,-r.dx*v,v ? 0 : 1,v ? .047 : .065,true);
        }
      }
      if (!need.length) return 1;
    } else {
      const floor = c.f === 2 ? .060 : q.path || q.theme === 'vault' ? .071 : .104;
      for (const x of [-2,0,2]) for (const y of [-2,0,2]) test(x,y,.12,0,0,1,floor,x===0 || y===0);
      for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        for (const u of [-1.6,0,1.6]) {
          test(2.42*a-u*b,2.42*b+u*a,1.5,-a,-b,0,.082,u===0);
          test(2.42*a-u*b,2.42*b+u*a,3.8,-a,-b,0,.070,false);
        }
      }
    }
    // A neighbouring cell may enter the picture from either side. Use
    // this cell as a destination too, including a patch at eye height.
    need.sort((a,b)=>a-b);
    centre.sort((a,b)=>a-b);
    if(!need.length)return 1;
    return Math.max(need[Math.floor(.15*need.length)], centre[Math.ceil(.1*centre.length)-1] ?? 1);
  }
  const summary = [0,0,0,0];
  const colours = rooms.map(q => {
    const theme=q.kind==='shaft'?'deep':q.theme;
    const colour=palette[theme] ?? palette.hall;
    const base=.068*(theme==='archive'?1.45:1);
    // Where the fire reaches, its own falloff supplies the warmth.
    // In the shadows use the same ambient across the room, never
    // dipping below the walking and doorway probes.
    const hearth=fires?.has(q.id);
    let need=hearth ? .86 : 1;
    // The local pool replaces the room-wide lift in dark halls.
    if (!q.place?.gloom && !old && mode!=='flat') {
      for (const c of q.cells) {
        if (c.ramp?.tunnel || ((c.f===1 || c.f===2) && !c.stair)) need=Math.max(need,probe(q,c,base));
      }
    }
    const i=steps.findIndex(s=>s>=need), index=i<0?steps.length-1:i;
    const lift=hearth && need<1 ? need : steps[index], gain=base*lift/luminance(colour);
    summary[index]++;
    return { theme, lift, value:old?[.112,.140,.168]:colour.map(v=>v*gain), blue:+(old || theme==='deep') };
  });
  for (const c of all) {
    const q=rooms[c.r], tone=colours[c.r];
    // Give the low crypt vaults and dark foundry stone one more
    // quarter step of reflected light. This goes to the surfaces only,
    // leaving the player's light and the hot core of each lamp alone.
    const extraBounce=!old && mode!=='flat' && (tone.theme==='vault'||tone.theme==='foundry');
    const surface=extraBounce ? tone.value.map(v=>v*1.25) : tone.value;
    // Two extra storeys above the lantern shaft use the same light grid.
    const extra=q.kind==='shaft'?2:0;
    for (let k=c.k+extra;k>=c.k;k--) {
      const j=((k*ny+j1-c.j)*nx+c.i-i0)*4;
      if(k!==c.k && atlas[j+3]!==0)continue;
      atlas.set(surface,j);
      atlas[j+3]=1;
    }
  }
  return {atlas,summary,colours};
}
