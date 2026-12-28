// One iron mesh, shared by both fires. Local Y is height above the plinth.
// Keep the original three contact points, 38 cm fuel bed and wick at 1.42.
import { Mesh, VertexData } from '@babylonjs/core'
import { bowlRows, barUV, bossUV, temper } from './temper.js'

export function ironwork(scene, mat, texture) {
  const pos=[], uv=[], finish=[], color=[], indices=[]
  const tau=Math.PI*2, foot=-.5
  const rotate=(a,r,h,t=0)=>[r*Math.cos(a)-t*Math.sin(a), h, r*Math.sin(a)+t*Math.cos(a)]
  // Split at plane changes. The two paint channels follow the section,
  // so a worn bevel stays attached through the bend at knee and rim.
  function face(corners, polish, fire=0, shade=1) {
    const start=pos.length/3
    for (const [xyz,u,v,w=1,mark] of corners) {
      pos.push(...xyz)
      uv.push(u,v)
      finish.push(mark[0]/1024,mark[1]/512)
      color.push(shade,polish*w,fire*w,0)
    }
    for (let k=1;k+1<corners.length;k++) indices.push(start,start+k,start+k+1)
  }

  // Spin each successive pair of points in the profile. A narrow, bright
  // bevel turns back into a black inner lip below the top of the wood.
  function turn(n,profile,rows) {
    const dt=tau/n
    let dist=0
    for (let j=1;j<profile.length;j++) {
      const [r,h]=profile[j-1], [R,H,polish,fire,shade]=profile[j]
      const end=dist+Math.hypot(R-r,H-h)
      const point=(k,r,y,v,row)=>{
        const a=foot+(k-.5)*dt, w=.85+.19*Math.sin(a*4+.4)+.16*Math.sin(a*7)
        return [rotate(a,r,y),k*3/n,v*1.35,w,[k*1024/n,rows[row]]]
      }
      for(let k=0;k<n;k++) {
        const corners=[point(k,r,h,dist,j-1),point(k,R,H,end,j)]
        if(R>0) corners.push(point(k+1,R,H,end,j))
        if(r>0) corners.push(point(k+1,r,h,dist,j-1))
        face(corners,polish,fire,shade)
      }
      dist=end
    }
  }
  turn(18,[
    [0,.595],[.145,.595,.05,0,.51],[.218,.622,.14,0,.64],
    [.329,.716,.22,.006,.78],[.411,.867,.32,.034,.92],
    [.411,.885,.10,.018,.69],[.441,.897,.26,.025],
    [.458,.924,.62,.078],[.458,1.005,.32,.052],
    [.469,1.022,.64,.19],[.463,1.044,.81,.52],[.443,1.051,.97,1.04],
    [.401,1.051,.28,.35],[.374,.956,.04,.05,.79],[.35,.916,.03,0,.66]
  ],bowlRows)
  // The heel of the bowl sits in the three arms. A rolled tie joins the
  // arms just above the feet and disappears into the inside of each leg.
  turn(15,[
    [.196,.245],[.232,.245,.09],[.246,.258,.25],
    [.246,.302,.35],[.231,.315,.74,.018],[.196,.315,.34],[.196,.245,.14]
  ],[262,259,254,241,236,232,262])

  // Horizontal slices of a rectangular forged bar with four clipped edges.
  const cut=[[1,-.60],[1,.60],[.65,1],[-.65,1],[-1,.60],[-1,-.60],[-.65,-1],[.65,-1]]
  function arm(a,profile,slot,short=false) {
    let prev, walk=0
    for(let j=0;j<profile.length;j++) {
      const [r,h,dr,dt,shine=.28,warm=.008]=profile[j]
      if (j) walk+=Math.hypot(r-profile[j-1][0],h-profile[j-1][1])
      const row=cut.map(([u,v],i)=>[rotate(a,r+dr*u,h,dt*v),i*.044,walk*1.48,1,barUV(slot,short,h,i)])
      if (prev) for(let i=0;i<8;i++){
        const k=(i+1)%8
        const edge=i%2, inner=i===4, w=edge ? .92 : i===0 ? .31 : .53
        // Break the U seam on the inside of the strap.
        const end=(p)=>[p[0],(i+1)*.044,p[2],1,barUV(slot,short,p[0][1],i+1)]
        face([prev[i],row[i],end(row[k]),end(prev[k])],
          shine*w+(edge ? .28 : 0),warm*(inner ? 1.52 : edge ? 1.08 : i===0 ? .17 : .54),inner ? .69 : .96)
      }
      else face(row,.09,0,.56)
      prev=row
    }
    face(prev.slice().reverse(),.72,.23)
  }
  function rivet(a,h,slot) {
    const ring=(r,w)=>Array.from({length:7},(_,i)=>{
      const b=tau*i/7, x=w*Math.sin(b), y=w*Math.cos(b)
      return [rotate(a,r,h+y,x),.38+2*x,.15+2*y,1,bossUV(slot,x,y)]
    })
    const base=ring(.474,.036), top=ring(.502,.023)
    for (let i=0;i<7;i++) {
      const k=(i+1)%7, lit=Math.max(0,Math.cos((i+.5)*tau/7))
      face([base[i],base[k],top[k],top[i]],.26+.72*lit,.037+.31*lit)
    }
    face(top,.48,.062)
  }

  for(let k=0;k<3;k++){
    const a=foot+k*tau/3, bend=[-.015,.011,.002][k]
    // Feet spread out where the weight meets the stone. The same bar
    // climbs up the bowl, passes the rivet and curls in over the flame.
    arm(a,[
      [.372,0,.081,.066],[.372,.044,.081,.066,.24,0],
      [.359,.071,.074,.054,.77,.033],[.311,.092,.057,.042,.53,.013],
      [.23,.274,.040,.034],[.186,.45,.036,.042],
      [.191,.579,.043,.061],[.265,.658,.048,.077],
      [.327,.722,.047,.072],[.405,.865,.036,.055],
      [.456,.94,.026,.057],[.459,1.008,.026,.053,.51,.074],
      [.485,1.064,.024,.044,.68,.24],[.51+bend,1.122,.017,.031,.78,.36],
      [.475+bend,1.222-bend*1.35,.004,.004,.88,.53]
    ],k)
    rivet(a,.965,k)
    arm(a+tau/6,[
      [.436,.98,.024,.045],[.446,1.036,.025,.039,.41,.13],
      [.465,1.087,.017,.026,.64,.29],[.445-bend,1.16+bend,.004,.004,.86,.48]
    ],k,true)
  }
  const v=new VertexData(), m=new Mesh('brazier_iron',scene)
  v.positions=pos; v.uvs=uv; v.colors=color; v.indices=indices; v.normals=[]
  VertexData.ComputeNormals(pos,indices,v.normals,{useRightHandedSystem:true})
  const defs=['PLANT','CLEAN','STANDS','TEX','BRAZIER_IRON','FORGED',
    'SHINEALL','SHINE 16.','SHINEK .057'], maps={tAlb:texture('t_iron.png')}
  if (new URLSearchParams(location.search).get('hearth')!=='old') {
    v.uvs2=finish
    defs.push('UV2','TEMPER')
    maps.tForge=temper(scene)
  }
  v.applyToMesh(m)
  m.material=mat('forged iron',defs,maps)
  return m
}
