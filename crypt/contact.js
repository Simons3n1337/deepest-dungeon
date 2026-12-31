// Widen the existing soft imprints once per piece. Stamps sit shoulder
// to shoulder in the sheet, so never blur across a stamp boundary.
// The nearer part of the footprint stays darkest. Radius is in metres.
export function spreadFeet(sheet,kinds,at,radius=.12){
  const copy=new OffscreenCanvas(sheet.width,sheet.height);
  const c=copy.getContext('2d',{willReadFrequently:true});
  c.drawImage(sheet,0,0);
  const src=c.getImageData(0,0,copy.width,copy.height);
  const out=c.createImageData(src.width,src.height);
  out.data.set(src.data);
  const used=new Set();
  for(const name of Object.keys(at)){
    const stamp=kinds[name==='bowl'?'brazier':name]?.shade;
    if(!stamp||used.has(stamp))continue;
    used.add(stamp);
    const [x,y,w,h,,,step]=stamp, range=Math.ceil(radius/step);
    const stride=copy.width;
    // A soft maximum of darkness over a disc. A dark point casts
    // less and less to either side. Preserve holes between table legs.
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const centre=((y+j)*stride+x+i)*4;
      const dark=255-src.data[centre];
      if(dark<8)continue;
      for(let v=Math.max(-range,-j);v<=Math.min(range,h-1-j);v++)
        for(let u=Math.max(-range,-i);u<=Math.min(range,w-1-i);u++){
          const r2=(u*u+v*v)*step*step;
          if(r2>radius*radius)continue;
          const weight=1-.50*r2/(radius*radius);
          const p=centre+4*(v*stride+u),value=255-dark*weight;
          if(out.data[p]>value)out.data[p]=out.data[p+1]=out.data[p+2]=value;
        }
    }
  }
  c.putImageData(out,0,0);
  return copy;
}
