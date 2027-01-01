import * as THREE from 'three';
// 共享 uniform: 激光扫描网格
export const coatU = { uCoat: { value: 1 } };
export const laser = { uScanY: { value: 99 }, uScanA: { value: 0 }, uScanC: { value: new THREE.Color(0, 3, 9) } };
// 微表面: 喷砂颗粒 / 轴向拉丝, 用物体空间噪声扰动法线 (零件无 UV 也可用), 远看自动淡出防闪烁
export function micro(m, { amp = .06, freq = 6, brush = 0, scale = 1000, scan = false } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, laser);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvOP=position*' + scale.toFixed(2) + '; vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP; varying vec3 vWP; uniform float uScanY,uScanA; uniform vec3 uScanC;
      vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx)-.5; }
      vec3 vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h33(i),h33(i+vec3(1,0,0)),f.x),mix(h33(i+vec3(0,1,0)),h33(i+vec3(1,1,0)),f.x),f.y),mix(mix(h33(i+vec3(0,0,1)),h33(i+vec3(1,0,1)),f.x),mix(h33(i+vec3(0,1,1)),h33(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 q=${brush === 2 ? 'vec3(vOP.x,length(vOP.yz),0.)' : brush ? 'vOP*vec3(.04,1.,1.)' : 'vOP'}*${freq.toFixed(3)}; float fw=length(fwidth(q)); float k=${amp.toFixed(3)}*(1.-smoothstep(.55,1.8,fw)); if(k>.0005) normal=normalize(normal+vn3(q)*k*2.); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      ${scan ? `{ float d=abs(vWP.y-uScanY); float band=exp(-pow(max(vWP.y-uScanY,0.)*3.2,2.))*step(uScanY,vWP.y+.004); vec3 g=abs(fract(vWP*16.)-.5); float ln=max(smoothstep(.43,.49,g.x),max(smoothstep(.43,.49,g.y),smoothstep(.43,.49,g.z))); totalEmissiveRadiance+=uScanC*uScanA*(exp(-d*d*9000.)*1.6+ln*band*.45); }` : ''}`);
  };
  m.customProgramCacheKey = () => `mic${amp}_${freq}_${brush}_${scale}_${scan}`; return m;
}
const std = (c, metalness, roughness, x = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle(c), metalness, roughness, ...x });
export function glassMat({ tint = '#000000', base = .10, ior = 2.1, irid = 1, rough = .03, boost = 1, coat = 0 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setStyle(tint), metalness: 0, roughness: rough, ior, iridescence: irid, iridescenceIOR: 1.9, iridescenceThicknessRange: [190, 190], transparent: true, depthWrite: false, envMapIntensity: boost });
  // 反射不随透明度衰减: 反射越亮, 覆盖度越高
  m.onBeforeCompile = s => { s.uniforms.uCoat = coatU.uCoat; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCoat;').replace('#include <opaque_fragment>', `${coat ? `{ float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.); vec3 cc=mix(vec3(.02,.26,.42),vec3(.62,.25,.10),smoothstep(-.45,.55,normal.x+normal.y*.35)); cc=mix(cc,vec3(.22,.08,.42),smoothstep(.55,.95,1.-nv)); outgoingLight+=uCoat*cc*${coat.toFixed(2)}*(.35+.65*pow(1.-nv,1.2)); }` : ''} float L=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); diffuseColor.a=clamp(${base.toFixed(3)}+L*.55,.02,1.); gl_FragColor=vec4(outgoingLight/diffuseColor.a,diffuseColor.a);`); };
  m.customProgramCacheKey = () => `glass${base}_${coat}`; return m;
}
export const glow = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle(c).multiplyScalar(i) });
export function library() {
  const ti = micro(std('#B8B7B2', .92, .33), { amp: .045, freq: 8 });
  return { titanium: ti, gold_anodized: micro(std('#DDB268', .80, .38), { amp: .032, freq: 9 }), crimson_anodized: micro(std('#B22626', .66, .34), { amp: .022, freq: 9 }),
    ofhc_copper: micro(std('#D08457', .95, .25), { amp: .05, freq: 5, brush: 2 }), black_crystal: micro(std('#1A1B1E', .15, .42), { amp: .016, freq: 9 }), spring_steel: std('#C4C7CC', .95, .2),
    sapphire: glassMat({ base: .08, boost: 1.5, coat: .55 }), brushed_aluminium: micro(std('#C4C7CC', .9, .27), { amp: .11, freq: 9, brush: 1 }), gold: std('#D6A856', .95, .25),
    solder_mask_black: micro(std('#15161A', .1, .46), { amp: .04, freq: 8 }), q1_obsidian: micro(std('#101116', .35, .22), { amp: .012, freq: 9 }), laser_grey: std('#CDD0D6', .1, .55), ceramic_dark: std('#4E463E', .1, .5), tin_silver: std('#C8CACE', .9, .3), ferrite: std('#2C2D31', .3, .5),
    led_blue: glow('#28AAFF', 1), led_amber: glow('#FFB040', 1), cut_titanium: std('#A9ACB1', .5, .4), cut_gold_anodized: std('#E2CF9C', .5, .42), cut_ofhc_copper: std('#E0A07C', .6, .4), cut_black_crystal: std('#3A3C42', .2, .5) };
}
// 体积光锥: 预乘输出, 亮底/暗底通用
export function beamMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    uniforms: { c: { value: new THREE.Color(0, .6, 1) }, a: { value: 0 }, k: { value: 1 }, ph: { value: 0 }, len: { value: 1 }, r1: { value: .6 }, r0: { value: .165 } },
    vertexShader: `uniform float r0,r1; varying vec3 vN,vV; varying float vX; varying vec2 vU; void main(){ vec3 P=position; P.xz=normalize(P.xz)*mix(r0,r1,uv.y); vec4 p=modelViewMatrix*vec4(P,1.); vN=normalMatrix*normal; vV=-p.xyz; vX=uv.y; vU=uv; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform vec3 c; uniform float a,k,ph,len; varying vec3 vN,vV; varying float vX; varying vec2 vU; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float e=pow(f,1.6); float x=vX*len; float fall=exp(-x*.85)*smoothstep(1.,.55,vX)*smoothstep(0.,.02,vX); float w=.82+.18*sin(x*26.-ph*6.2831); float A=clamp(a*e*fall*w,0.,1.); gl_FragColor=vec4(c*A*1.6,A*k); }` });
}
export const fresMat = (o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: { c0: { value: new THREE.Color(.75, .8, .88) }, c1: { value: new THREE.Color(.05, .9, 3.2) }, a: { value: 1 }, k: { value: .5 } },
  vertexShader: `attribute float aT; varying float vT; varying vec3 vN,vV; void main(){ vT=aT; vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }`,
  fragmentShader: `uniform vec3 c0,c1; uniform float a,k; varying float vT; varying vec3 vN,vV; void main(){ vec3 n=normalize(vN); float f=1.-abs(dot(n,normalize(vV))); float r=pow(f,2.6); float hl=pow(max(dot(n,normalize(vec3(-.45,.75,.5))),0.),40.); vec3 c=mix(c0,c1,vT); float A=clamp((r*.85+.05+hl*.8)*a,0.,1.); gl_FragColor=vec4(c*A+vec3(hl*.9*a),A*k); }`, ...o });
