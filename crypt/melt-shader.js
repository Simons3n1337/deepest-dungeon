// Treat liquid as a light source in linear colour. The opaque metal still
// writes depth, so the stream, lip and bars occlude one another normally.
export const moltenGLSL = `
#ifdef BATH
  {
    vec2 p=P.xz;
    vec2 d=vec2(sin(p.y*1.04+time*.29)+.42*sin(p.x*2.7+time*.36),
                cos(p.x*1.19-time*.22)+.54*cos(p.y*2.6-time*.62));
    vec2 shore=smoothstep(vec2(0.),VC.rg*.8,min(U,1.-U));
    vec3 paint=texture2D(tAlb,U+d*VC.rg*.086*shore).rgb;
    float pulse=1.+.135*sin(p.y*2.4+p.x+time*.67+d.x);
    float side=min(shore.x,shore.y);
    float lava=smoothstep(.44,.94,paint.r);
    vec3 scale=vec3(1.15,.73,.265)*vec3(.62+.38*side,.36+.64*side,.25+.75*side);
    vec3 hot=paint*paint*mix(vec3(.29,.48,.54),pulse*scale,lava);
    gl_FragColor=vec4(mix(fog,hot,exp(-sig*dist)),1.);
    return;
  }
#endif
#ifdef LIQUID
  {
    float a=U.x*6.2831853;
    float t=U.y*7.-time*6.1;
    float wave=.5+.5*sin(a*3.+t*.55+sin(a+t*.28));
    float face=abs(dot(normalize(N),-r/dist));
    float gold=smoothstep(.04,1.,face)*(.68+.32*wave);
    if(VC.r<.5) {
      gold=.62+.18*sin(U.y*6.-time*.6+sin(U.x*3.))+.18*sin(time*.8+U.x*4.);
    } else if(VC.r>1.5) {
      gold=.48+.32*sin(a*2.-time*5.+P.x*6.);
    } else {
      gold+=.18*smoothstep(.74,.97,sin(t+a*2.+wave*3.));
    }
    vec3 hot=mix(vec3(1.09,.079,.005),vec3(2.4,1.13,.14),gold);
    gl_FragColor=vec4(mix(fog,hot,exp(-sig*dist)),1.);
    return;
  }
#endif
`;

export const heatGLSL = `
#ifdef HOT_KERB
  {
    float h=P.y-AT.y;
    float high=1.-smoothstep(-.3,.28,h);
    float face=max(0.,dot(fn.xz,inward));
    float top=smoothstep(.1,.34,dot(P.xz-AT.xz,inward));
    float spill=high*(face+.69*max(0.,-fn.y))+.09*top;
    float drift=.91+.09*sin(dot(P.xz,vec2(1.83,1.52))+.68*time);
    col+=vec3(.76,.15,.012)*spill*(.075+alb.r*2.95)*drift;
  }
#endif
#ifdef CRUCIBLE
  // U2 and VC.g are the original horizontal section and height, so the
  // scale and oxide stains stay on the vessel when it tips on the pins.
  if(VC.g>-.5){
    float h=VC.g, a=atan(U2.x,U2.y+.00001);
    float grain=clamp(.24+tx.r*1.35,.24,1.2);
    float low=1.-smoothstep(.0,.68,h);
    col=col*vec3(.71,.74,.83)+grain*vec3(.147,.021,.005)*(.16+low*.68+max(0.,-n.y)*.45);
    float oxide=.5+.29*sin(a*4.+TI*5.)+.21*sin(a*7.-TI);
    float rim=smoothstep(1.648,1.689,h)+.11*smoothstep(1.42,1.636,h);
    float phase=a*4.+TI*3.+sin(a*3.+TI)*.76+.06*sin(h*21.+a);
    float w=.033+.074*oxide;
    float streak=(1.-smoothstep(w,w+.071,abs(sin(phase))))*smoothstep(.63+.65*oxide,1.54,h);
    col+=vec3(1.,.165,.019)*grain*(rim*(.18+.64*oxide)+streak*.42);
  }
#endif
`;
