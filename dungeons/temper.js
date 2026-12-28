// The second UV set unwraps one turn of the bowl, the tie, and three
// separate straps. Rows follow the actual changes in section in iron.js.
import { RawTexture, Texture, Constants } from '@babylonjs/core'
export const bowlRows=[222,214,199,162,102,94,86,75,43,36,27,19,10,5,2]
const across=[0,15,20,31,36,51,56,67,72]
export const barUV=(slot,short,h,i)=>[short ? 770+(h-.98)*736 : 16+h*580, 272+80*slot+across[i]]
export const bossUV=(slot,x,y)=>[961+x*805,308+80*slot-y*805]

// Red controls the iron value under the soot, green is burnished metal
// and blue is heat colour. Paint the masks together to keep them in register.
export function temper(scene) {
  const size=1024, ctx=new OffscreenCanvas(size,512).getContext('2d')
  let seed=38172
  const rand=(a,b)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
  const ink=(r,g,b,a=1)=>'rgba('+[r,g,b,a].join(',')+')'
  const fill=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function dab(x,y,rx,ry,slope,c) {
    // Unequal shoulders, a wide heel and a pulled point.
    const corners=[[-1,-.12],[-.65,-.83],[-.18,-1],[.67,-.63],[1,.04],[.40,.79],[-.34,1],[-.82,.54]]
    ctx.fillStyle=c;ctx.beginPath()
    for(const [u,v] of corners){
      const dx=u*rx*rand(.86,1.08)
      ctx.lineTo(x+dx,y+v*ry*rand(.7,1.21)+slope*dx)
    }
    ctx.fill()
  }
  function nick(x,y,w,h,tilt) {
    dab(x,y,w,h,tilt,ink(49,4,9,.68))
    dab(x+w*.04,y+h*.63,w*.78,h*.42,tilt,ink(155,57,38,.68))
    dab(x-w*.18,y+h*.78-tilt*w*.18,w*.36,h*.16,tilt,ink(201,129,46,.78))
  }
  function scuff(x,y,w,tilt) {
    dab(x,y,w,2.1,tilt,ink(37,3,10,.86))
    dab(x+.5,y+1.6,w*.84,1.06,tilt,ink(209,127,49,.95))
  }
  const ramp=(x0,y0,x1,y1,stops)=>{
    const g=ctx.createLinearGradient(x0,y0,x1,y1)
    for (const [t,c] of stops)g.addColorStop(t,c)
    return g
  }
  fill(0,0,size,512,ink(91,5,2))
  fill(0,0,size,225,ramp(0,0,0,225,[
    [0,ink(39,0,40)],[.046,ink(53,5,64)],[.088,ink(165,127,180)],
    [.13,ink(115,43,173)],[.20,ink(75,13,91)],[.30,ink(126,21,34)],
    [.39,ink(72,10,13)],[.44,ink(43,1,1)],[.55,ink(123,9,12)],
    [.73,ink(106,14,4)],[1,ink(50,5,0)]
  ]))
  // Paint across the seam with the same strokes on both ends.
  const wrap=fn=>{
    const start=seed
    for(const x of [-size,0,size]){seed=start;ctx.save();ctx.translate(x,0);fn();ctx.restore()}
  }
  wrap(()=>{
    // Temper colours and patches of fire scale, running under the lip.
    for(let i=0;i<42;i++){
      const x=rand(0,size),y=rand(29,63),r=rand(20,65)
      dab(x,y,r,rand(6,19),rand(-.19,.18),i%3 ? ink(50,5,34,.43) : ink(135,17,158,.43))
    }
    for(let i=0;i<55;i++){
      const x=rand(0,size),y=rand(104,172)
      dab(x,y,rand(18,70),rand(7,22),rand(-.25,.25),i%2 ? ink(63,5,2,.34) : ink(157,9,17,.29))
    }
    // A broad flat from the hammer. Only a few have a bright trailing edge.
    for(const [x,y,w,h,a] of [[85,133,26,12,-.19],[123,125,10,6,.22],
      [207,58,14,7,-.15],[267,125,22,10,.09],[292,141,12,6,-.29],[422,143,23,11,-.14],
      [468,57,14,6,-.21],[517,128,26,11,.05],[548,135,13,8,-.25],[639,61,14,7,.13],
      [759,125,21,11,-.15],[854,65,21,6,-.06],[962,142,30,12,-.34]])nick(x,y,w,h,a)
    for(const [x,y,w,a] of [[136,62,18,-.46],[144,65,11,-.45],[316,54,10,.68],
      [414,64,16,-.55],[420,67,8,-.52],[476,121,15,-.68],[488,117,6,-.73],
      [553,48,13,.44],[566,54,5,.45],[671,153,13,-.27],[804,53,14,-.43],[926,52,9,.66]])scuff(x,y,w,a)
    // The straps shelter the bowl from wear. Each shadow narrows towards the heel.
    for(let k=0;k<3;k++){
      const u=size*(k/3+1/36)
      for(let j=0;j<4;j++)dab(u,96,44-j*6,rand(80,109),0,ink(26,3,14,.32))
    }
    for(let i=0;i<19;i++)dab(rand(0,size),rand(16,34),rand(9,43),rand(4,12),rand(-.18,.16),ink(39,4,34,.79))
    for(const [y,n,r] of [[22,17,34],[34,12,25],[75,10,19],[103,9,15]]){
      for(let i=0;i<n;i++){
        const x=rand(0,size),w=rand(.29*r,r),h=rand(.82,3.8),tilt=rand(-.16,.13)
        dab(x,y,w*1.25,h*1.85,tilt,ink(173,98,y<45?159:54,.68))
        dab(x+w*.10,y-.35,w*.80,h*.64,tilt,ink(230,232,y<45?224:65,.92))
      }
    }
    for(let i=0;i<16;i++)dab(rand(0,size),238,rand(9,39),rand(.8,2.6),.04,ink(166,99,13,.78))
  })
  // Each leg has its own wear. The long straight part remains quiet.
  for(let k=0;k<3;k++){
    const row=272+k*80
    for(const short of [false,true]){
      const x=h=>barUV(k,short,h,0)[0], x0=x(short ? .98 : 0), x1=x(short ? 1.19 : 1.26)
      fill(x0-4,row-3,x1-x0+8,78,ramp(x0,0,x1,0,short?
        [[0,ink(66,8,45)],[.56,ink(143,56,167)],[1,ink(96,24,94)]]:
        [[0,ink(68,3,3)],[.27,ink(92,7,0)],[.51,ink(119,11,8)],
         [.76,ink(61,4,12)],[.87,ink(147,42,128)],[1,ink(89,18,106)]]))
      for(const i of [1,3,5,7]){
        const mid=row+(across[i]+across[i+1])*.5
        for(const h of short?[1.02,1.085,1.132]:[.073,.28,.592,.727,.98,1.069,1.13,1.18]){
          if(rand(0,1)<.25)continue
          const a=x(h)+rand(-12,10),b=mid+rand(-1.6,1.5), w=rand(9,29),s=rand(-.07,.08)
          // A bent knee catches a long stroke on one side. Leave the
          // opposite shoulder in shadow, even at the same height.
          const low=h<.9, lit=!low || ((k+i+(h>.65?2:0))%4)<2
          const alpha=low ? (lit ? .76 : .24) : 1
          const reach=low ? w*1.76 : w
          dab(a,b,reach,rand(1.7,3.3),s,ink(154,94,h>1?152:9,.87*alpha))
          dab(a+2,b-.4,reach*.63,rand(.7,1.75),s,ink(232,222,h>1?204:14,.95*alpha))
        }
      }
    }
    nick(16+580*rand(.57,.74),row+7,10,4,-.17)
    dab(961,row+36,30,28,0,ink(122,40,44))
    dab(960,row+20,17,6,-.2,ink(204,182,154))
    scuff(967,row+33,7,-.36)
  }
  const pixels=ctx.getImageData(0,0,size,512).data
  const t=new RawTexture(new Uint8Array(pixels.buffer),size,512,Constants.TEXTUREFORMAT_RGBA,
    scene,true,false,Texture.TRILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_UNSIGNED_BYTE)
  t.name='Brazier scale, wear and heat'
  t.wrapU=Texture.WRAP_ADDRESSMODE;t.wrapV=Texture.CLAMP_ADDRESSMODE
  t.anisotropicFilteringLevel=4
  return t
}
