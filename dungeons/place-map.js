// Passage, room and highlighted edge. New places default to grey stone.
const colours = new Map([
  ['crypt',  ['#55595e', '#82878b', '#c8cbcd']],
  ['mine',   ['#795137', '#a67449', '#dba668']],
  ['barrow', ['#53646a', '#748b89', '#b6c8b7']],
  ['cellar', ['#744333', '#a56142', '#e3a673']]
]);

// Numbered floors hide the whole exit until the player enters its room.
// Keep hidden corners out of the scale and the leader lines as well.
function mapExtent(H,ways) {
  if(ways.length===H.ways.length)return H.size;
  let left=Infinity, bottom=Infinity, right=-Infinity, top=-Infinity;
  for(const p of [...H.rooms,...ways]){
    const [x0,y0,x1,y1]=p.box;
    left=Math.min(left,x0);bottom=Math.min(bottom,y0);
    right=Math.max(right,x1);top=Math.max(top,y1);
  }
  // Match the margin in hollow().
  return [left-1.5,bottom-1.5,right+1.5,top+1.5];
}

// On both flights the narrow, bright end is the high end. Leave the
// flat landing and turn plain. Short flights get fewer distinct treads.
function drawFlight(g,q,X,Y,scale) {
  const lower=q.pts[q.stairs===1?1:2],upper=q.pts[q.stairs===1?2:1];
  const x=X(lower[0]),y=Y(lower[1]),dx=X(upper[0])-x,dy=Y(upper[1])-y;
  const length=Math.hypot(dx,dy), width=q.w*scale;
  const n=Math.max(2,Math.min(7,Math.floor(length/2.5)));
  const pitch=length/n, half=.44*width;
  g.save();
  g.translate(x,y);g.rotate(Math.atan2(dy,dx));
  g.fillStyle='#171d22';
  g.fillRect(0,-half,length,2*half);
  for(let i=0;i<n;i++){
    const t=i/(n-1),w=half*(.94-.36*t);
    const thick=Math.min(1.7,pitch*.50);
    g.fillStyle=i===n-1?'#fff2c7':'#deb778';
    g.fillRect((i+.5)*pitch-thick/2,-w,thick,2*w);
  }
  g.restore();
}

// Plan coordinates are metres, north up. The height changes along the
// corridors belong to this same map, including the 3 m mine entrance.
export function drawPlaceMap(chart, plan, player, floorLevels="") {
  const { H, D } = plan;
  const visibleWays=player.foundDown ? H.ways : H.ways.filter(w=>w.stairs!==-1);
  const [x0, y0, x1, y1] = mapExtent(H,visibleWays);
  const width = Math.round(innerWidth * .72), height = Math.round(innerHeight * .78);
  const dpi = Math.min(2, devicePixelRatio || 1);
  chart.width = Math.round(width * dpi);
  chart.height = Math.round(height * dpi);
  const g = chart.getContext('2d');
  g.scale(dpi, dpi);
  const serif = '"Palatino Linotype", Palatino, Georgia, serif';
  const compact = width < 520 || height < 300;
  const top = compact ? 40 : 64, bottom = 16;
  const numbered=!!D.floor;
  const labelled=!compact || (numbered && width>=340 && height>=180);
  const margin=labelled ? Math.min(166, width*.23) : 12;
  const scale = Math.min((width - 2*margin)/(x1-x0), (height-top-bottom)/(y1-y0));
  const X = x => width/2 + (x-(x0+x1)/2)*scale;
  const Y = y => (height+top-bottom)/2 - (y-(y0+y1)/2)*scale;
  const [floor, room, edge] = colours.get(plan.early) ?? colours.get('crypt');
  const path = (pts,close) => {
    const p = new Path2D();
    for(const [x,y] of pts)p.lineTo(X(x),Y(y));
    if(close)p.closePath();
    return p;
  };
  const rooms = H.rooms.map(q=>({q,p:path(q.poly,true)}));
  const ways = visibleWays.map(q=>({w:q.w*scale,p:path(q.pts,false)}));
  const here = H.who(player.x,player.y);
  const title = here.name ?? 'Passage';
  const show=q=>!numbered || q.start || (q.goal && player.foundDown);
  const names=numbered?H.rooms.filter(show).map(q=>q.name):[title];
  chart.setAttribute('aria-label',[D.name,floorLevels,...names].filter(Boolean).join(' · '));
  g.lineJoin='round';g.lineCap='round';
  // Paint all outlines before filling the interior. This leaves an
  // uninterrupted opening wherever a tunnel meets a chamber.
  for(const [pad,colour] of [[4,'#080e13'],[1.4,edge],[0,floor]]){
    g.fillStyle=g.strokeStyle=colour;
    for(const {p,w} of ways){g.lineWidth=w+pad*2;g.stroke(p)}
    for(const {p} of rooms){
      if(pad){g.lineWidth=pad*2;g.stroke(p)}
      g.fill(p);
    }
  }
  for(const {q,p} of rooms){
    g.fillStyle=here===q?edge:room;
    g.fill(p);
    for(const [x,y,r] of q.posts??[]){
      g.fillStyle='#192027';g.beginPath();g.arc(X(x),Y(y),r*scale,0,Math.PI*2);g.fill();
    }
  }
  for(const w of visibleWays)if(w.stairs===1 || w.stairs===-1)drawFlight(g,w,X,Y,scale);
  if(labelled){
    g.strokeStyle='#b1905650';g.lineWidth=1;
    if(!compact){g.beginPath();g.moveTo(20,54);g.lineTo(width-20,54);g.stroke()}
    g.font=(compact?'12px ':'14px ')+serif;g.textBaseline='middle';
    // Link each label to its side of the room. Keep neighbouring
    // names apart when two chambers share a height.
    const boxes=rooms.map(({q})=>{
      const xs=q.poly.map(([x])=>X(x)),ys=q.poly.map(([,y])=>Y(y));
      return {q,left:Math.min(...xs),right:Math.max(...xs),up:Math.min(...ys),down:Math.max(...ys)};
    });
    // A leader must also clear the paths between the rooms. Work in
    // CSS pixels here so a single thin vertical connector counts too.
    const paths=numbered ? visibleWays.flatMap(w=>w.pts.slice(1).map(([x,y],i)=>{
      const [a,b]=w.pts[i],r=w.w*scale/2;
      return {left:X(Math.min(a,x))-r,right:X(Math.max(a,x))+r,
        up:Y(Math.max(b,y))-r,down:Y(Math.min(b,y))+r};
    })) : [];
    for(const side of [-1,1]){
      const labels=[];
      const x2=side<0 ? X(x0)-15 : X(x1)+15;
      const available=Math.min(x2,width-x2)-16,leading=compact?14:16;
      for(const {q,left,right,up,down} of boxes){
        const x=(left+right)/2,mid=(up+down)/2;
        if(!show(q) || (x<width/2?-1:1)!==side)continue;
        const split=q.name.match(/^(The Way into) (.+)$/);
        const lines=split && g.measureText(q.name).width>available*1.04
          ? [split[1],split[2]] : [q.name];
        const pad=lines.length===2?leading/2:0, minY=top+6+pad,maxY=height-19-pad;
        const others=boxes.filter(o=>o.q!==q&&(side<0?o.left<x:o.right>x));
        const routes=paths.filter(o=>side<0?o.left<left:o.right>right);
        let y=mid,ty=mid,bend;
        for(const walls of (routes.length ? [others.concat(routes),others] : [others])){
          const clear=v=>v>=minY && v<=maxY && walls.every(o=>v<o.up-6||v>o.down+6);
          const direct=[0,-.18,.18,-.27,.27,-.34,.34].map(d=>mid+d*(down-up)).find(clear);
          if(direct!==undefined){y=ty=direct;break}
          if(!numbered)break;
          const rows=walls.flatMap(o=>[Math.max(minY,o.up-7),Math.min(maxY,o.down+7)])
            .filter(clear).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid));
          if(rows.length){
            ty=rows[0];y=mid+Math.sign(ty-mid)*(down-up)*.30;
            bend=x+side*(right-left)*.44;
            break;
          }
        }
        labels.push({q,x:x+side*(right-left)*.25,y,ty,bend,lines,pad});
      }
      labels.sort((a,b)=>a.ty-b.ty);
      let prev=top-16;
      for(const a of labels){a.ty=Math.max(a.ty,prev+22+a.pad);prev=a.ty+a.pad}
      prev=height+3;
      for(const a of labels.reverse()){a.ty=Math.min(a.ty,prev-22-a.pad);prev=a.ty-a.pad}
      for(const {q,x,y,ty,bend,lines,pad} of labels){
        g.strokeStyle=here===q?'#f5d399':'#abb3b57d';
        g.beginPath();g.moveTo(x,y);if(bend!==undefined)g.lineTo(bend,ty);g.lineTo(x2-side*9,ty);g.lineTo(x2,ty);g.stroke();
        g.textAlign=side<0?'right':'left';g.fillStyle=here===q?'#ffdda0':'#d3d9d7';
        lines.forEach((line,i)=>g.fillText(line,x2+side*6,ty-pad+leading*i,available));
      }
    }
  }
  g.textAlign='left';g.textBaseline='middle';g.fillStyle='#f0c987';
  g.font=(compact?'16px ':'21px ')+serif;
  const y=compact?21:29;
  g.fillText(D.name,18,y,width-(compact||numbered?62:212));
  if(floorLevels){
    const used=g.measureText(D.name).width;
    g.font=(compact?'12px ':'15px ')+serif;
    if(used+g.measureText(floorLevels).width+98<=width){
      g.textAlign='right';g.fillStyle='#c2ccd1';
      g.fillText(floorLevels,width-58,y);
    }
  }
  if(!compact && !numbered){
    g.textAlign='right';g.font='14px '+serif;g.fillStyle='#c2ccd1';
    g.fillText(title,width-60,y,146);
  }
  g.textAlign='center';g.fillStyle='#cda670';g.font='bold 12px '+serif;
  g.fillText('N',width-28,y+7);
  g.beginPath();g.moveTo(width-28,y-15);g.lineTo(width-24,y-3);g.lineTo(width-28,y-6);g.lineTo(width-32,y-3);g.closePath();g.fill();
  g.save();g.translate(X(player.x),Y(player.y));g.rotate(player.h);
  if(compact)g.scale(.76,.76);
  g.strokeStyle='#151515';g.fillStyle='#fff9e6';g.lineWidth=2.3;
  g.beginPath();g.moveTo(0,-11);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);g.closePath();
  g.stroke();g.fill();g.restore();
}
