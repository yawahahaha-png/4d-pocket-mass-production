export const quadVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const blendFS = `uniform sampler2D tA; uniform float w; varying vec2 vUv; void main(){ vec4 c=texture2D(tA,vUv); gl_FragColor=vec4(min(c.rgb,vec3(60.)),clamp(c.a,0.,1.))*w; }`;
export const brightFS = `uniform sampler2D tA; uniform float thr; varying vec2 vUv; void main(){ vec3 c=texture2D(tA,vUv).rgb; float m=max(c.r,max(c.g,c.b)); float sat=(m-min(c.r,min(c.g,c.b)))/max(m,1e-4); m*=.30+.70*smoothstep(.82,.96,sat); gl_FragColor=vec4(c*smoothstep(thr,thr*2.,m),1.); }`;
export const blurFS = `uniform sampler2D tA; uniform vec2 d; varying vec2 vUv; void main(){ vec3 s=texture2D(tA,vUv).rgb*.1964826; 
 s+=(texture2D(tA,vUv+d*1.4117647).rgb+texture2D(tA,vUv-d*1.4117647).rgb)*.2969069; s+=(texture2D(tA,vUv+d*3.2941176).rgb+texture2D(tA,vUv-d*3.2941176).rgb)*.0944704; s+=(texture2D(tA,vUv+d*5.1764706).rgb+texture2D(tA,vUv-d*5.1764706).rgb)*.0103813; gl_FragColor=vec4(s,1.); }`;
// 合成: 显示空间背景(哆啦蓝放射光 / 冷白摄影棚 / 暗场) + ACES 前景 + 内发光光晕
export const finalFS = `
precision highp float; varying vec2 vUv;
uniform sampler2D tFG,tB0,tB1,tB2,tB3; uniform vec3 bgA0,bgA1,bgB0,bgB1; uniform vec2 maskC; uniform float maskR,maskSoft,maskType;
uniform float burst,burstRot,burstGain; uniform vec2 burstC; uniform vec4 ringR; uniform float ringA; uniform float bubbles;
uniform vec4 wm1,wm2; uniform vec2 wmA; uniform vec3 wmCol; uniform vec3 spotCol; uniform vec4 spot; uniform float lightMode,bloom,expo,flash,fade; uniform vec3 flashCol; uniform float vig; uniform vec3 mist,mistT;
vec3 srgb(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
vec3 RRT(vec3 v){ vec3 a=v*(v+.0245786)-.000090537; vec3 b=v*(.983729*v+.4329510)+.238081; return a/b; }
vec3 aces(vec3 c){ const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); return clamp(O*RRT(I*(c*expo/.6)),0.,1.); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float rbox(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float frame(vec2 p,vec4 w){ float d=abs(rbox(p-w.xy,w.zw,min(w.z,w.w)))-min(w.z,w.w)*.17; return 1.-smoothstep(-1.,1.,d); }
vec3 background(vec2 p){
  float y=p.y/1920.; vec3 A=mix(bgA1,bgA0,smoothstep(0.,1.,y)); vec3 B=mix(bgB1,bgB0,smoothstep(0.,1.,y));
  if(burst>.001){ vec2 q=p-burstC; float r=length(q), a=atan(q.y,q.x)+burstRot;
    float s=0.; s+=pow(.5+.5*cos(a*9.),6.)*.55; s+=pow(.5+.5*cos(a*14.+1.7-burstRot*2.6),10.)*.5; s+=pow(.5+.5*cos(a*23.+.6+burstRot*1.7),14.)*.35;
    float reach=exp(-r/(260.+900.*burst)); A+=vec3(.55,.88,1.)*s*reach*burst*burstGain; A+=vec3(.62,.93,1.)*exp(-pow(r/(150.+330.*burst),1.35))*.80*burst;
    for(int i=0;i<4;i++){ float R=i==0?ringR.x:i==1?ringR.y:i==2?ringR.z:ringR.w; float d=abs(r-R); A+=vec3(.72,.97,1.)*(1.-smoothstep(1.8,3.6,d))*ringA*step(1.,R); A+=vec3(.35,.8,1.)*exp(-d/16.)*.28*ringA*step(1.,R); } 
    for(int i=0;i<5;i++){ float fi=float(i); vec2 c=burstC+vec2(cos(fi*2.4+.9),sin(fi*2.4+.9))*(330.+70.*sin(fi*3.1))*bubbles; float R=(44.+38.*fract(fi*.618+.2)); float d=length(p-c); float in_=1.-smoothstep(R-1.5,R,d); A+=in_*(.045+.13*smoothstep(R*.55,R,d))*bubbles; } }
  float m; vec2 mp=p-maskC; if(maskType<.5) m=smoothstep(maskR-maskSoft,maskR+maskSoft,length(mp)); else m=smoothstep(maskR-maskSoft,maskR+maskSoft,p.y+p.x*.18);
  vec3 c=mix(A,B,m);
  float w=max(frame(p,wm1)*wmA.x,frame(p,wm2)*wmA.y); c=mix(c,wmCol,w*(.55+.45*smoothstep(1500.,300.,p.y)));
  float sd=length((p-spot.xy)/vec2(1.,1.25))/spot.z; c=mix(c,spotCol,exp(-sd*sd)*spot.w);
  vec2 v=(p/vec2(1080.,1920.)-.5); c*=1.-vig*dot(v,v);
  return c; }
void main(){ vec2 p=vUv*vec2(1080.,1920.); vec3 bg=background(p); vec4 f=texture2D(tFG,vUv); float a=clamp(f.a,0.,1.); vec3 rgb0=f.rgb/max(a,1e-3); float ms=1.-mist.z*smoothstep(mist.x,mist.y,1920.-p.y); ms*=1.-mistT.z*smoothstep(mistT.y,mistT.x,1920.-p.y); a*=ms;
  vec3 c=srgb(aces(rgb0)); vec3 col=mix(bg,c,a);
  vec3 b=texture2D(tB0,vUv).rgb*.9+texture2D(tB1,vUv).rgb*.9+texture2D(tB2,vUv).rgb*.8+texture2D(tB3,vUv).rgb*.7; b*=bloom*ms; vec3 g=1.-exp(-b); float gm=max(g.r,max(g.g,g.b));
  vec3 hue=b/max(max(b.r,max(b.g,b.b)),1e-4); vec3 onL=mix(col,mix(hue,vec3(1.),.12*gm),gm*.92); vec3 onD=1.-(1.-col)*(1.-g); col=mix(onD,onL,lightMode);
  col=mix(col,flashCol,flash); col*=1.-fade; col+=(hash(gl_FragCoord.xy)-.5)/255.; gl_FragColor=vec4(col,1.); }`;
