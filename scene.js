/* 3D flight for keni.barwick.net. Needs assets/three.r128.min.js, plus progress() and LABELS from index.html. */
{
const T=window.THREE,cv=document.getElementById('sky');let rd=null;
try{rd=T&&new T.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'})}catch(_){}
if(rd){
const still=matchMedia('(prefers-reduced-motion:reduce)'),small=innerWidth<820;
const C=h=>new T.Color(h).convertSRGBToLinear(),V=(x,y,z)=>new T.Vector3(x,y,z),{sin,cos,abs,PI,min,max,floor,pow,hypot}=Math;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const hdr=rd.capabilities.isWebGL2&&!!rd.getContext().getExtension('EXT_color_buffer_float');
rd.shadowMap.enabled=true;rd.shadowMap.type=T.PCFSoftShadowMap;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.8,1600);
const sun=new T.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.mapSize.setScalar(small?2048:4096);
Object.assign(sun.shadow.camera,{left:-52,right:52,top:52,bottom:-52,near:1,far:230});sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;sc.add(sun,sun.target);

/* ---------- noise and shared shader code ---------- */
const NS=256,nd=new Uint8Array(NS*NS*4);
for(let c=0;c<4;c++){const f=new Float32Array(NS*NS);let amp=1,tot=0;
 for(let per=8;per<=128;per*=2){const g=new Float32Array(per*per).map(rnd),s=per/NS;
  for(let y=0;y<NS;y++)for(let x=0;x<NS;x++){const u=x*s,v=y*s,i=floor(u),j=floor(v),a=u-i,b=v-j,p=a*a*(3-2*a),q=b*b*(3-2*b),i1=(i+1)%per,j1=(j+1)%per;
   f[y*NS+x]+=amp*mix(mix(g[j*per+i],g[j*per+i1],p),mix(g[j1*per+i],g[j1*per+i1],p),q)}
  tot+=amp;amp*=.55}
 let lo=9,hi=-9;for(const v of f){lo=min(lo,v);hi=max(hi,v)}for(let i=0;i<f.length;i++)nd[i*4+c]=255*(f[i]-lo)/(hi-lo)}
const noise=new T.DataTexture(nd,NS,NS,T.RGBAFormat);noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;noise.generateMipmaps=true;noise.anisotropy=8;noise.needsUpdate=true;
const U={uN:{value:noise},uSD:{value:V(0,1,0)},uSC:{value:new T.Color()},uFog:{value:new T.Color()},uT:{value:0},uNight:{value:0}};
const HEAD=`uniform sampler2D uN;uniform vec3 uSD,uSC,uFog;uniform float uT,uNight;varying vec3 vWW;
vec4 ns(vec2 p){return texture2D(uN,p);}
vec2 slope(vec2 p,float e){return vec2(ns(p+vec2(e,0.)).r-ns(p-vec2(e,0.)).r,ns(p+vec2(0.,e)).g-ns(p-vec2(0.,e)).g);}
vec3 air(vec3 c,vec3 w){vec3 d=w-cameraPosition;float L=length(d);d/=L;float f=1.-exp(-pow(L*.0031,1.5)*exp(-max(0.,w.y)*.012));
return mix(c,mix(uFog,uFog*.6+uSC*.55,.7*pow(max(dot(d,uSD),0.),5.)),f);}
`;
/* wraps a material with world position, atmosphere and optional hooks */
const fx=(m,key,o={})=>{m.customProgramCacheKey=()=>'fx-'+key;m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,o.u||{});
 s.vertexShader='varying vec3 vWW;uniform float uT;\n'+(o.vh||'')+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(o.v||'')).replace('#include <fog_vertex>','vWW=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz;'+(o.v2||''));
 let f=s.fragmentShader;if(o.flatN)f=f.replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;');
 s.fragmentShader=HEAD+(o.fh||'')+f.replace('#include <color_fragment>','#include <color_fragment>\n'+(o.c||'')).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(o.r||'')).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(o.n||'')).replace('#include <fog_fragment>',(o.e||'')+'gl_FragColor.rgb=air(gl_FragColor.rgb,vWW);')};return m};
const glsl=h=>{const k=C(h);return`vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`};

/* ---------- route and ground ---------- */
const STEP=70,zOf=p=>p<1?mix(44,0,p):-STEP*(p-1),px=z=>16*sin(z*.021)+8*sin(z*.009+1),alt=z=>10.5+1.2*sin(z*.045);
const zL=i=>-STEP*i-31,lx=i=>max(px(zL(i))+11.5,px(-STEP*i)+15.5),rx=z=>px(z)-3-21*cos(2*PI*(z+31)/STEP);
const gh=(x,z)=>{const d=abs(x-px(z));let h=1.3*sin(x*.06+z*.035)+1.1*sin(z*.05-x*.03)+1.2;
 h+=sm(38,150,d)*(13+9*sin(x*.028+z*.017)+6*sin(z*.041-x*.02))+sm(130,230,d)*(16+14*sin(z*.013+x*.004)+7*sin(z*.05));
 const i=Math.round((-z-31)/STEP),k=i>=0&&i<10?hypot((x-lx(i))*.85,z-zL(i)):99;h=mix(0,h,sm(13,26,k));
 return mix(-1.6,h,sm(2.2,7,abs(x-rx(z))))};
const lms=Array.from({length:10},(_,i)=>new T.Vector2(lx(i),zL(i)));
{const nx=small?120:210,nz=small?380:660,z0=300,z1=-1000,P=[],I=[];
for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const s=i/nx*2-1,z=mix(z0,z1,j/nz),x=px(z)+Math.sign(s)*pow(abs(s),1.8)*330;P.push(x,gh(x,z),z)}
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;I.push(a,a+1,b,b,a+1,b+1)}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
if(g.attributes.normal.getY(5)<0){g.setIndex(I.reverse());g.computeVertexNormals()}
const m=fx(new T.MeshStandardMaterial({color:0xffffff,roughness:.95,envMapIntensity:.85}),'land',{u:{uL:{value:lms}},fh:'uniform vec2 uL[10];float gRow;float gAmp;vec2 gDir;\n',c:`
vec2 w=vWW.xz;vec2 q=vec2(w.x*.93+w.y*.36,w.y*.93-w.x*.36);q+=1.6*vec2(sin(q.y*.11),sin(q.x*.13));
float ro=floor(q.y/15.);q.x+=mod(ro*8.,21.);vec2 ce=vec2(floor(q.x/21.),ro);
float r=fract(sin(dot(ce,vec2(12.98,78.23)))*4375.5);vec2 f=vec2(q.x-ce.x*21.,q.y-ro*15.);
float ed=min(min(f.x,21.-f.x),min(f.y,15.-f.y));float dist=length(vWW-cameraPosition);
vec4 n1=ns(w*.011),n2=ns(w*.07),n3=ns(w*.43),n4=ns(w*1.9);
bool wheat=r>=.58&&r<.74,rape=r>=.74&&r<.82,plough=r>=.82&&r<.92,grass=r<.36;
vec3 k=grass?${glsl('#6d9440')}:r<.48?${glsl('#8aa84e')}:r<.58?${glsl('#4d7a38')}:wheat?${glsl('#cdb068')}:rape?${glsl('#dcc83c')}:plough?${glsl('#8d6a48')}:${glsl('#7f9d55')};
k*=.72+.36*n1.r+.24*n2.g;k=mix(k,k*vec3(1.16,1.04,.7),smoothstep(.45,.8,n2.b)*.55);
bool alongX=fract(r*7.)>.5;float t=alongX?f.x:f.y;float fade=1.-smoothstep(28.,120.,dist);
gRow=0.;gAmp=0.;gDir=alongX?vec2(.93,.36):vec2(-.36,.93);
if(!grass){float fr=plough?6.5:9.;gRow=cos(t*fr);gAmp=(plough?.5:.24)*fade;k*=1.+(sin(t*fr))*.13*fade;
 float tl=abs(fract(t/4.2)-.5)*4.2;float tr=smoothstep(.12,.05,abs(tl-.24));k=mix(k,${glsl('#93805a')}*(.7+.4*n3.r),tr*.55*(1.-smoothstep(60.,150.,dist)));}
else{k*=.9+.2*n3.g;k=mix(k,${glsl('#e9e2b0')},smoothstep(.78,.86,n4.b)*step(.55,n2.r)*.35*fade);}
k*=.82+.36*mix(.5,n4.r,fade*.8+.2);
float verge=smoothstep(.95,.5,ed);k=mix(k,${glsl('#4c6b33')}*(.7+.6*n3.b),verge);
float lane=(mod(ro,3.)<.5)?smoothstep(.62,.5,abs(f.y-1.5)):0.;k=mix(k,${glsl('#9a8f7c')}*(.75+.4*n3.r),lane*.9);
float lm=0.;for(int i=0;i<10;i++){float e=length((w-uL[i])*vec2(.9,1.));lm=max(lm,smoothstep(15.5,12.5,e+n3.r*2.));}
k=mix(k,${glsl('#7d9a4c')}*(.72+.4*n3.r+.12*sign(sin(w.x*2.4))*fade),lm);gAmp*=1.-max(lm,verge);
k=mix(k,${glsl('#46683a')}*(.6+.7*n2.r),smoothstep(9.,20.,vWW.y+n1.g*6.));
float bank=smoothstep(.1,-.6,vWW.y+n3.r*.25);k=mix(k,${glsl('#a8966c')}*(.7+.5*n4.g),bank);k*=1.-.45*smoothstep(-.5,-.85,vWW.y);
float cl=smoothstep(.5,.72,ns(w*.0042+uT*.0009).b);k*=1.-.42*cl*(1.-uNight);
diffuseColor.rgb=k;`,n:`vec2 sl=slope(vWW.xz*.43,.012)*1.1+slope(vWW.xz*1.9,.016)*.7;sl*=1.-smoothstep(25.,140.,length(vWW-cameraPosition));sl+=gDir*gRow*gAmp;
normal=normalize(normal-mat3(viewMatrix)*vec3(sl.x,0.,sl.y)*.75);`});
const t=new T.Mesh(g,m);t.receiveShadow=true;sc.add(t);
/* river */
const Q=[],K=[];let n=0;for(let z=280;z>-960;z-=3){Q.push(rx(z)-6.4,-.72,z,rx(z)+6.4,-.72,z);if(n)K.push(n*2-2,n*2-1,n*2,n*2,n*2-1,n*2+1);n++}
const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(Q,3));wg.setIndex(K);wg.computeVertexNormals();
const wm=new T.Mesh(wg,fx(new T.MeshStandardMaterial({color:C('#1f4640'),roughness:.09,metalness:0,envMapIntensity:1}),'river',{c:'diffuseColor.rgb*=.7+.6*ns(vWW.xz*.05).r;',
n:`vec2 a=slope(vWW.xz*.09+vec2(uT*.006,uT*.017),.012)*1.2+slope(vWW.xz*.31-vec2(uT*.011,uT*.02),.012)*.7;a*=1.-.8*smoothstep(20.,160.,length(vWW-cameraPosition));normal=normalize(normal+mat3(viewMatrix)*vec3(a.x,0.,a.y)*.24);`}));wm.receiveShadow=true;sc.add(wm)}

/* ---------- foliage: leaf cards on instanced trees and hedges ---------- */
const nearLM=(x,z,r)=>{const i=Math.round((-z-31)/STEP);return i>=0&&i<10&&hypot(x-lx(i),z-zL(i))<r};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const tx=(c,srgb=true)=>{const t=new T.CanvasTexture(c);if(srgb)t.encoding=T.sRGBEncoding;t.anisotropy=8;return t};
const chunks=[];
{const [c,g]=canvas(256,256);for(let i=0;i<230;i++){const a=rnd()*2*PI,r=Math.sqrt(rnd())*104,v=130+rnd()*125|0;g.save();g.translate(128+cos(a)*r,128+sin(a)*r);g.rotate(rnd()*6);g.fillStyle=`rgb(${v},${v},${v*.88|0})`;g.beginPath();g.ellipse(0,0,8+rnd()*8,4+rnd()*4,0,0,7);g.fill();g.restore()}
const leaf=tx(c);
const lm=fx(new T.MeshStandardMaterial({map:leaf,alphaTest:.42,side:T.DoubleSide,vertexColors:true,roughness:.85,envMapIntensity:.8}),'leaf',{flatN:true,v:'transformed.xz+=vec2(sin(uT*1.3+instanceMatrix[3].x),cos(uT*1.1+instanceMatrix[3].z))*.018*position.y;',
e:'{vec3 vd=normalize(vWW-cameraPosition);gl_FragColor.rgb+=diffuseColor.rgb*uSC*(.1+.45*pow(max(dot(vd,uSD),0.),3.))*vec3(1.1,1.,.5);}'});
const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leaf,alphaTest:.42,side:T.DoubleSide});
const crown=(lobes,n,sz)=>{const P=[],N=[],UV=[],K=[],I=[],cy=lobes.reduce((s,l)=>s+l[1],0)/lobes.length;const top=max(...lobes.map(l=>l[1]+l[3])),bot=min(...lobes.map(l=>l[1]-l[3]));
 for(let i=0;i<n;i++){const l=lobes[i%lobes.length],d=V(rnd()*2-1,rnd()*2-1,rnd()*2-1).normalize(),r=l[3]*(.62+.38*rnd()),p=V(l[0],l[1],l[2]).addScaledVector(d,r);
 const f=d.clone().add(V(rnd()-.5,rnd()-.2,rnd()-.5).multiplyScalar(1.3)).normalize(),u=V(0,1,0).cross(f).normalize(),v=f.clone().cross(u),s=sz*(.75+rnd()*.5),a=rnd()*6,U=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a)).multiplyScalar(s),W=v.clone().multiplyScalar(cos(a)).addScaledVector(u,-sin(a)).multiplyScalar(s);
 const nn=p.clone().sub(V(0,cy-.25,0)).normalize().lerp(d,.45).normalize(),ao=mix(.42,1.08,sm(bot,top,p.y))*mix(.75,1,(r/l[3]-.62)/.38),b=i*4;
 [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([i,j])=>{const q=p.clone().addScaledVector(U,i).addScaledVector(W,j);P.push(q.x,q.y,q.z);N.push(nn.x,nn.y,nn.z);UV.push((i+1)/2,(j+1)/2);K.push(ao,ao,ao)});I.push(b,b+1,b+2,b,b+2,b+3)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.setIndex(I);return g};
const q=small?.6:1,kinds=[crown([[0,2.1,0,1.05],[.7,1.7,.2,.8],[-.65,1.75,-.25,.85],[.1,1.65,-.7,.75],[-.1,1.6,.7,.78]],150*q|0,.42),crown([[0,1.5,0,.75],[.1,2.3,0,.72],[0,3.1,.05,.6],[0,3.8,0,.38]],120*q|0,.36),crown([[0,1.6,0,.95],[.45,2.15,.1,.7],[-.4,2,.25,.62]],110*q|0,.4),crown([[0,.38,0,.5],[.45,.32,.1,.42],[-.45,.34,-.1,.44]],small?14:24,.3)];
const tg=new T.CylinderGeometry(.09,.17,1.7,7);tg.translate(0,.75,0);const tm=fx(new T.MeshStandardMaterial({color:C('#5d4a38'),roughness:1}),'plain');
const col=['#5f8a3c','#789c48','#4b7534','#8fa651','#557d42','#a2a04c'].map(C),B={},O=new T.Object3D();
const put=(kind,x,z,s,y=gh(x,z))=>{const k=floor(-z/90)+'|'+kind;(B[k]=B[k]||{kind,z:(floor(-z/90)+.5)*-90,a:[]}).a.push([x,y,z,s])};
const edge=(x,z)=>{let a=x*.93+z*.36,b=z*.93-x*.36;const a0=a;a+=1.6*sin(b*.11);b+=1.6*sin(a0*.13);const ro=floor(b/15);a+=((ro*8)%21+21)%21;const fx=((a%21)+21)%21,fy=b-ro*15;return[min(fx,21-fx,fy,15-fy),ro,fy]};
const nT=small?1300:3000,nH=small?5000:15000;let k=0,n=0;
while(k<nT&&n++<120000){const z=mix(170,-820,rnd()),x=px(z)+(rnd()*2-1)*(rnd()<.6?70:150),[ed]=edge(x,z),wood=sin(x*.05+2)*sin(z*.043)>.7;if((ed>.6&&!wood)||nearLM(x,z,15.5)||abs(x-rx(z))<7||(abs(x-px(z))<4&&z<50))continue;put(rnd()<.62?0:rnd()<.35?1:2,x,z,.6+rnd()*.65);k++}
k=n=0;while(k<nH&&n++<400000){const z=mix(130,-790,rnd()),x=px(z)+(rnd()*2-1)*78,[ed]=edge(x,z);if(ed>.38||nearLM(x,z,14.5)||abs(x-rx(z))<6.6)continue;put(3,x,z,.75+rnd()*.6);k++}
for(let i=0;i<10;i++)for(let j=0;j<9;j++){const a=-2.6+j*.62+rnd()*.2;if(sin(a)*13>8||i===6||(i===0&&cos(a)<-.1))continue;put(rnd()<.6?2:0,lx(i)+cos(a)*12.5,zL(i)+sin(a)*12.8,.55+rnd()*.35)}
for(const key in B){const b=B[key],m=new T.InstancedMesh(kinds[b.kind],lm,b.a.length),tr=b.kind<3&&new T.InstancedMesh(tg,tm,b.a.length);
 b.a.forEach(([x,y,z,s],i)=>{O.position.set(x,y-.05,z);O.scale.set(s,s*(.9+rnd()*.25),s);O.rotation.y=rnd()*6;O.updateMatrix();m.setMatrixAt(i,O.matrix);m.setColorAt(i,col[rnd()*6|0].clone().multiplyScalar(1.1+rnd()*.45));if(tr)tr.setMatrixAt(i,O.matrix)});
 m.customDepthMaterial=dm;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;sc.add(m);chunks.push([m,b.z,b.kind]);if(tr){tr.frustumCulled=false;sc.add(tr);chunks.push([tr,b.z,b.kind])}}}

/* ---------- soft cumulus ---------- */
{const A=[],S=[],n=small?34:58;for(let i=0;i<n;i++){const z=mix(-900,260,i/n)+rnd()*14,sd=i%2?1:-1,x=px(z)+sd*(26+rnd()*120),y=27+rnd()*22,s=3+rnd()*4;
for(let j=0;j<13;j++){const u=(j/12*2-1),h=(1-u*u)*rnd();A.push(x+u*s*2.6+rnd(),y+h*s*.95,z+(rnd()-.5)*s*1.5);S.push(s*(.75+.55*(1-u*u))*(.8+rnd()*.4),rnd(),h)}}
const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('c',new T.InstancedBufferAttribute(new Float32Array(A),3));g.setAttribute('s',new T.InstancedBufferAttribute(new Float32Array(S),3));
const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`attribute vec3 c,s;varying vec3 vWW,vS;varying vec2 v;varying vec2 vL;uniform vec3 uSD;void main(){v=position.xy;vS=s;mat3 r=transpose(mat3(viewMatrix));vWW=c+(r[0]*position.x+r[1]*position.y*.78)*s.x;vL=(mat3(viewMatrix)*uSD).xy;gl_Position=projectionMatrix*viewMatrix*vec4(vWW,1.);}`,
fragmentShader:HEAD+`varying vec3 vS;varying vec2 v,vL;void main(){vec2 p=v*.16+vS.yy*vec2(7.3,3.1)+uT*.0012;float n=ns(p).r*.65+ns(p*2.7).g*.35;float d=length(v)+(n-.5)*1.05;float a=smoothstep(.95,.3,d)*.72;if(a<.01)discard;
float l=clamp(.45+.4*dot(v,vL)+.35*vS.z+.3*(n-.5)+.12*v.y,0.,1.);vec3 col=mix(uFog*.62+vec3(.05,.07,.1)*(1.-uNight),uSC*1.05+uFog*.3,l);if(uNight>.5)col*=.55;gl_FragColor=vec4(air(col,vWW),a);}`});
const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=3;sc.add(o)}

/* ---------- model helpers ---------- */
const mc={},lit=[];
const SOLID={c:'{vec4 g=ns(vWW.xz*.13+vWW.y*vec2(.11,.17));vec4 h=ns(vWW.xz*.9+vWW.y*vec2(.7,.9));diffuseColor.rgb*=(.84+.2*g.r+.14*h.g)*mix(.55,1.,smoothstep(-.1,1.5,vWW.y));}',r:'roughnessFactor=clamp(roughnessFactor*(.85+.3*ns(vWW.xz*.5+vWW.y*.4).b),.04,1.);'};
const M=(h,o={})=>{const k=h+JSON.stringify(o);if(!mc[k]){mc[k]=fx(new T.MeshStandardMaterial({color:C(h),roughness:.7,...o}),'solid',SOLID)}return mc[k]};
const add=(g,geo,m,x=0,y=0,z=0,a=0,b=0,c=0)=>{const o=new T.Mesh(geo,typeof m=='string'?M(m):m);o.position.set(x,y,z);o.rotation.set(a,b,c);o.castShadow=o.receiveShadow=true;g.add(o);return o};
const box=(g,w,h,d,m,x,y,z,ry=0)=>add(g,new T.BoxGeometry(w,h,d),m,x,y+h/2,z,0,ry);
const cyl=(g,a,b,h,m,x,y,z,n=28)=>add(g,new T.CylinderGeometry(a,b,h,n),m,x,y+h/2,z);
const beam=(g,a,b,r,m)=>{const d=b.clone().sub(a),o=add(g,new T.CylinderGeometry(r,r,d.length(),6),m);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o};
const glow=(h,k)=>{const m=fx(new T.MeshStandardMaterial({color:C(h),emissive:C(h),emissiveIntensity:.15}),'plain');lit.push([m,k]);return m};
const LAMP=glow('#ffd9a0',7),HEAD_L=glow('#fff3d8',8),TAIL=glow('#ff3020',5),RUN=glow('#ffe9b8',6);
/* facades: colour, roughness/metalness, relief and night windows */
const facade=glass=>{const S=512,n=4,a=canvas(S,S),r=canvas(S,S),b=canvas(S,S),l=canvas(S,S),q=S/n;
a[1].fillStyle='#fff';a[1].fillRect(0,0,S,S);r[1].fillStyle='rgb(0,205,0)';r[1].fillRect(0,0,S,S);b[1].fillStyle='#fff';b[1].fillRect(0,0,S,S);l[1].fillStyle='#000';l[1].fillRect(0,0,S,S);
for(let i=0;i<9000;i++){const v=225+rnd()*30|0;a[1].fillStyle=`rgba(${v},${v},${v},.5)`;a[1].fillRect(rnd()*S,rnd()*S,3,2)}
for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=i*q+(glass?5:26),y=j*q+(glass?16:22),w=q-(glass?10:52),h=q-(glass?22:44),v=40+rnd()*38|0;
a[1].fillStyle=`rgb(${v},${v+14},${v+26})`;a[1].fillRect(x,y,w,h);r[1].fillStyle='rgb(0,18,170)';r[1].fillRect(x,y,w,h);b[1].fillStyle='#222';b[1].fillRect(x,y,w,h);
if(rnd()<.35){a[1].fillStyle='rgba(214,208,194,.75)';a[1].fillRect(x,y,w,h*(.2+rnd()*.5))}
if(!glass){a[1].fillStyle='#e8e6e0';a[1].fillRect(x+w/2-2,y,4,h);a[1].fillRect(x-7,y+h,w+14,7);a[1].fillStyle='rgba(0,0,0,.28)';a[1].fillRect(x,y,w,6)}
if(rnd()>.45){const g=l[1].createLinearGradient(0,y,0,y+h);g.addColorStop(0,rnd()>.3?'#ffdca0':'#dfe9ff');g.addColorStop(1,'#a8703a');l[1].fillStyle=g;l[1].fillRect(x+2,y+2,w-4,h-4)}}
return[a,r,b,l].map(([c],i)=>{const t=tx(c,i===0||i===3);t.wrapS=t.wrapT=T.RepeatWrapping;return t})};
const FA=facade(false),FG=facade(true),wms={},GL={'#9cc4cf':1,'#c9d8e6':1,'#dfe8ea':1,'#a9c9bd':1};
const wins=(g,w,h,d,col,x,y,z,k=3.2)=>{const ge=new T.BoxGeometry(w,h,d),u=ge.attributes.uv,q=v=>max(1,Math.round(v/k*4))/4;
for(let i=0;i<24;i++){const f=i>>2;if(f===2||f===3)u.setXY(i,.01,.01);else u.setXY(i,u.getX(i)*q(f<2?d:w),u.getY(i)*q(h))}
const t=GL[col]?FG:FA,m=wms[col]||(wms[col]=fx(new T.MeshStandardMaterial({color:C(col),map:t[0],roughnessMap:t[1],metalnessMap:t[1],roughness:1,metalness:1,bumpMap:t[2],bumpScale:.045,emissive:0xffffff,emissiveMap:t[3],emissiveIntensity:0,envMapIntensity:1.3}),'solid',SOLID));
if(h>5)for(let i=0;i<3;i++)box(g,w*(.14+rnd()*.12),.3+rnd()*.35,w*.18,'#8d979d',x+(rnd()-.5)*w*.6,y+h,z+(rnd()-.5)*d*.5);
box(g,w+.12,.14,d+.12,'#cfcac0',x,y+h-.07,z);return add(g,ge,m,x,y+h/2,z)};
const ringN=(I,n,m)=>{for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1;I.push(a,b,a+n+1,b,b+n+1,a+n+1)}};
const finish=(P,UV,I,n,m)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.setIndex(I);g.computeVertexNormals();
const N=g.attributes.normal;for(let j=0;j<m;j++){const a=j*(n+1),b=a+n,v=V(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,v.x,v.y,v.z);N.setXYZ(b,v.x,v.y,v.z)}return g};
/* smooth body through [z, half width, half height, centre y] sections */
const loft=(S,n=40,e=.78,sub=6)=>{const R=[];for(let j=0;j<S.length-1;j++)for(let k=0;k<sub;k++){const t=k/sub,s=S[j],s2=S[j+1],a=S[max(0,j-1)],b=S[min(S.length-1,j+2)];
R.push(s.map((v,i)=>{if(!i)return mix(v,s2[0],t);const d=(s2[0]-s[0])||1,m0=j?(s2[i]-a[i])/((s2[0]-a[0])||1)*d:(s2[i]-v),m1=j<S.length-2?(b[i]-v)/((b[0]-s[0])||1)*d:(s2[i]-v),t2=t*t,t3=t2*t,lo=min(v,s2[i]),hi=max(v,s2[i]);
return min(hi,max(lo,(2*t3-3*t2+1)*v+(t3-2*t2+t)*m0+(3*t2-2*t3)*s2[i]+(t3-t2)*m1))}))}R.push(S[S.length-1]);
const P=[],UV=[],I=[],z0=S[0][0],z1=S[S.length-1][0];R.forEach(s=>{for(let i=0;i<=n;i++){const a=i/n*2*PI,c=cos(a),q=sin(a);P.push(Math.sign(c)*pow(abs(c),e)*s[1],s[3]+Math.sign(q)*pow(abs(q),e)*s[2],s[0]);UV.push((s[0]-z0)/(z1-z0),i/n)}});ringN(I,n,R.length);return finish(P,UV,I,n,R.length)};
/* aerofoil surface through {x,y,z (leading edge),c (chord),t} sections */
const foil=(S,n=30)=>{const P=[],UV=[],I=[],x0=S[0].x,x1=S[S.length-1].x;S.forEach(s=>{for(let i=0;i<=n;i++){const a=i/n*2*PI,k=(1+cos(a))/2,yt=5*s.t*(.2969*Math.sqrt(k)-.126*k-.3516*k*k+.2843*k**3-.1036*k**4);P.push(s.x,s.y+(sin(a)>=0?1:-1)*yt*s.c+.018*s.c*sin(k*PI),s.z+k*s.c);UV.push((s.x-x0)/(x1-x0),1-k)}});ringN(I,n,S.length);const g=finish(P,UV,I,n,S.length);return g};
const phys=(o,key='paint')=>fx(new T.MeshPhysicalMaterial({roughness:.38,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.15,side:T.DoubleSide,...o}),key);

/* ---------- Piper PA-28, nose towards -z ---------- */
const spin=[],GT=(()=>{const [c,g]=canvas(128,128),q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'#fff');q.addColorStop(.12,'rgba(255,255,255,.75)');q.addColorStop(.4,'rgba(255,255,255,.14)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128);return tx(c)})();
const flare=(g,h,x,y,z,s)=>{const o=new T.Sprite(new T.SpriteMaterial({map:GT,color:C(h),blending:T.AdditiveBlending,depthWrite:false,transparent:true}));o.position.set(x,y,z);o.scale.setScalar(s);g.add(o);return o};
const body=[[-2.12,.03,.03,-.03],[-2.1,.17,.16,-.03],[-2,.31,.25,-.04],[-1.75,.385,.31,-.04],[-1.2,.425,.345,-.02],[-.8,.45,.375,0],[0,.465,.385,.01],[.7,.445,.37,.03],[1.3,.35,.3,.07],[2.2,.19,.2,.125],[2.9,.085,.14,.165],[3.06,.02,.05,.17]];
const MAG='#b30d5a',NAVY='#14284a';
const skin=(()=>{const W=2048,H=1024,[c,g]=canvas(W,H),X=z=>(z+2.12)/5.18*W,Y=a=>H*(1-a/(2*PI));g.fillStyle='#f6f6f1';g.fillRect(0,0,W,H);
g.fillStyle='#dfe1df';g.fillRect(0,Y(2*PI-.55),W,Y(PI+.55)-Y(2*PI-.55));
const band=(f,h,col)=>{g.fillStyle=col;for(const side of[0,1])for(const o of[-H,0,H]){g.beginPath();for(let i=0;i<=80;i++){const z=-2.12+i/80*5.18,t=f(z)+h(z),a=side?PI-t:t;g.lineTo(X(z),Y(a)+o)}for(let i=80;i>=0;i--){const z=-2.12+i/80*5.18,t=f(z)-h(z),a=side?PI-t:t;g.lineTo(X(z),Y(a)+o)}g.fill()}};
band(z=>-.02+.36*sm(.2,3,z),z=>.05+.3*sm(.5,3,z),MAG);band(z=>-.17+.12*sm(.2,3,z)-.12*sm(.8,3,z),z=>.022+.03*sm(1,3,z),NAVY);
g.lineWidth=1.6;for(const z of[-1.93,-1.2,-.62,.72,1.3,1.78,2.25,2.66]){g.strokeStyle='rgba(30,40,55,.42)';g.beginPath();g.moveTo(X(z),0);g.lineTo(X(z),H);g.stroke();g.fillStyle='rgba(40,50,60,.28)';for(let y=4;y<H;y+=9)for(const o of[-5,5]){g.beginPath();g.arc(X(z)+o,y,1.15,0,7);g.fill()}}
g.strokeStyle='rgba(25,35,50,.6)';g.lineWidth=2.4;for(const [z0,z1,a0,a1] of[[-.42,.42,-.55,.95],[1.0,1.42,-.25,.35]])for(const o of[0,-H])g.strokeRect(X(z0),Y(a1)-o*0+(a1>0?0:o),X(z1)-X(z0),(a1-0)/(2*PI)*H),g.strokeRect(X(z0),0,X(z1)-X(z0),-a0/(2*PI)*H);
g.fillStyle='rgba(20,24,30,.85)';for(let i=0;i<5;i++)for(const a of[-.62,PI+.62])g.fillRect(X(-1.62+i*.07),(Y(a)+H)%H-14,6,30);
const q=g.createLinearGradient(X(-1.7),0,X(.4),0);q.addColorStop(0,'rgba(60,50,40,.28)');q.addColorStop(1,'rgba(60,50,40,0)');g.fillStyle=q;g.fillRect(X(-1.7),Y(2*PI-.7),X(.4)-X(-1.7),Y(PI+.7)-Y(2*PI-.7));return tx(c)})();
const wtex=(L,wing)=>{const W=2048,H=512,[c,g]=canvas(W,H),X=x=>(x+L)/(2*L)*W,Y=k=>k*H;g.fillStyle='#f6f6f1';g.fillRect(0,0,W,H);
for(const s of[-1,1]){const r=(a,b,k0,k1,col)=>{g.fillStyle=col;g.fillRect(min(X(s*a),X(s*b)),Y(k0),abs(X(b)-X(a)),Y(k1-k0))};
if(wing){r(3.28,L,0,1,MAG);r(3.2,3.24,0,1,NAVY);r(.46,.84,.12,.93,'#2c2f33')}
g.strokeStyle='rgba(20,30,45,.65)';g.lineWidth=3;const ln=(a,k,b,l)=>{g.beginPath();g.moveTo(X(s*a),Y(k));g.lineTo(X(s*b),Y(l));g.stroke()};
if(wing){ln(.42,.76,3.42,.76);ln(1.95,.76,1.95,1);ln(3.42,.76,3.42,1);ln(.5,.76,.5,1)}else{ln(.1,.8,1.1,.8);ln(1.1,.8,1.1,1)}
g.fillStyle='rgba(40,50,60,.3)';for(let x=.5;x<L-.1;x+=wing?.38:.32)for(let y=6;y<H*.74;y+=10){g.beginPath();g.arc(X(s*x),y,1.2,0,7);g.fill()}for(const k of[.18,.42,.72])for(let x=.4;x<L-.1;x+=.02){g.beginPath();g.arc(X(s*x),Y(k),1.1,0,7);g.fill()}
if(wing){g.fillStyle='rgba(30,34,40,.7)';g.beginPath();g.arc(X(s*1.35),Y(.3),9,0,7);g.fill()}}return tx(c)};
const paint=phys({map:skin}),wingP=phys({map:wtex(3.72,1)}),tailP=phys({map:wtex(1.44,0)}),mag=phys({color:C(MAG)}),white=phys({color:C('#f6f6f1')}),dark=M('#1b1f25',{roughness:.6}),steel=M('#b9c0c6',{metalness:.9,roughness:.28}),
glass=fx(new T.MeshPhysicalMaterial({color:C('#0d1c26'),roughness:.03,metalness:.1,clearcoat:1,transparent:true,opacity:.5,envMapIntensity:1.7,side:T.DoubleSide,depthWrite:false}),'paint');
const makePlane=()=>{const p=new T.Group();add(p,loft(body,56),paint);
const G=add(p,loft([[-1.0,.36,.02,.33],[-.42,.415,.235,.43],[.1,.415,.265,.44],[.75,.375,.215,.41],[1.32,.2,.03,.34]],44),glass);G.castShadow=false;G.renderOrder=2;
add(p,loft([[-.46,.2,.012,.672],[-.36,.3,.035,.686],[.1,.325,.045,.702],[.75,.285,.045,.62],[1.4,.2,.07,.36],[2.1,.08,.05,.26]],36),white);
[-1,1].forEach(s=>[[-.4,.024],[.2,.02],[.77,.03]].forEach(([z,r])=>beam(p,V(s*.425,.27,z-(z<-.3?.06:0)),V(s*.305,.685,z+.03),r,white)));beam(p,V(0,.36,-.93),V(0,.67,-.42),.014,white);
/* cabin */
box(p,.78,.03,1.7,dark,0,.3,.1);add(p,loft([[-.86,.3,.05,.36],[-.62,.35,.075,.39],[-.58,.34,.03,.39]],20),dark);
[-1,1].forEach(s=>{box(p,.27,.34,.1,'#6a5644',s*.19,.3,.2);box(p,.27,.32,.1,'#6a5644',s*.19,.3,.78);if(s<0){add(p,new T.SphereGeometry(.115,20,16),'#c79a7e',s*.19,.52,.04).scale.set(.85,1.05,.95);add(p,new T.SphereGeometry(.125,20,12,0,7,0,1.25),'#4a3b30',s*.19,.525,.055);add(p,new T.SphereGeometry(.15,18,12),'#f2f4f5',s*.19,.3,.08).scale.set(1.1,.8,.75);[-1,1].forEach(e=>add(p,new T.CylinderGeometry(.045,.045,.04,14),'#22384f',s*.19+e*.105,.52,.05,0,0,PI/2));add(p,new T.TorusGeometry(.115,.012,6,18,PI),'#22384f',s*.19,.525,.05)}});
/* wing, tail */
const h=[[3.78,.155,-.06,.2,.06],[3.72,.145,-.2,.46,.11],[3.55,.13,-.27,.58,.12],[1.9,-.09,-.46,.9,.15],[.8,-.225,-.52,1,.15],[.4,-.275,-.74,1.24,.15]],F=a=>a.map(([x,y,z,c,t])=>({x,y,z,c,t}));
add(p,foil(F([...h.map(q=>[-q[0],q[1],q[2],q[3],q[4]]),...h.slice().reverse()])),wingP);
const k=[[1.44,.17,2.72,.2,.05],[1.4,.17,2.62,.42,.09],[.1,.17,2.54,.56,.1]];add(p,foil(F([...k.map(q=>[-q[0],q[1],q[2],q[3],q[4]]),...k.slice().reverse()])),tailP);
const f=add(p,foil(F([[-.1,0,1.75,1.2,.05],[.1,0,1.98,1.0,.075],[.35,0,2.22,.8,.09],[1.02,0,2.62,.46,.09],[1.09,0,2.72,.3,.05]])),mag,0,.22,0);f.rotation.z=PI/2;
/* undercarriage */
const spat=loft([[-.3,.01,.02,0],[-.24,.07,.1,0],[-.08,.105,.135,0],[.12,.09,.11,.015],[.36,.035,.045,.05],[.42,.005,.01,.055]],22,.95),ty=new T.TorusGeometry(.105,.048,12,26);
[[-1.12,.12],[1.12,.12],[0,-1.58]].forEach(([x,z])=>{add(p,spat,white,x,-.71,z);add(p,ty,dark,x,-.78,z,0,PI/2);beam(p,V(x,-.2,z-.02),V(x,-.66,z),.032,steel);beam(p,V(x,-.2,z-.02),V(x,-.45,z),.046,white)});
/* nose, aerials, exhaust, pitot */
[-1,1].forEach(s=>add(p,new T.SphereGeometry(.09,18,12),dark,s*.19,.03,-2.065).scale.set(1.15,.62,.4));add(p,new T.SphereGeometry(.09,18,12),HEAD_L,0,-.17,-2.06).scale.set(.8,.6,.35);
beam(p,V(.16,-.3,-1.35),V(.2,-.47,-1.22),.03,steel);beam(p,V(.05,.69,.35),V(.05,.98,.52),.008,dark);beam(p,V(0,.42,1.35),V(0,.62,1.5),.012,white);beam(p,V(-1.75,-.13,-.1),V(-1.75,-.27,-.12),.012,steel);beam(p,V(-1.75,-.27,-.12),V(-1.75,-.27,-.32),.009,steel);
[-1,1].forEach(s=>add(p,new T.SphereGeometry(.035,12,8),glow(s<0?'#ff1c1c':'#10ff50',9),s*3.79,.15,-.08));return p};

/* ---------- merge static meshes so each landmark is a handful of draws ---------- */
const merge=g=>{g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert(),by=new Map(),rm=[];
const walk=o=>{if(o.userData.dyn)return;if(o.isMesh&&!o.isInstancedMesh){const k=o.material.uuid+o.castShadow+o.renderOrder;if(!by.has(k))by.set(k,[]);by.get(k).push(o);rm.push(o)}o.children.forEach(walk)};g.children.forEach(walk);
for(const L of by.values()){const P=[],N=[],T2=[],I=[];let b=0;for(const o of L){const q=o.geometry,m=inv.clone().multiply(o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(m),p=q.attributes.position,n=q.attributes.normal,u=q.attributes.uv,v=V(0,0,0),flip=m.determinant()<0;
for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);P.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();N.push(v.x,v.y,v.z);u?T2.push(u.getX(i),u.getY(i)):T2.push(0,0)}
const ix=q.index,c=ix?ix.count:p.count;for(let i=0;i<c;i+=3){const a=[0,1,2].map(j=>b+(ix?ix.getX(i+j):i+j));I.push(a[0],a[flip?2:1],a[flip?1:2])}b+=p.count}
const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(P,3));q.setAttribute('normal',new T.Float32BufferAttribute(N,3));q.setAttribute('uv',new T.Float32BufferAttribute(T2,2));q.setIndex(I);
const o=new T.Mesh(q,L[0].material);o.castShadow=L[0].castShadow;o.receiveShadow=true;o.renderOrder=L[0].renderOrder;g.add(o)}
rm.forEach(o=>o.parent.remove(o));return g};
const plane=merge(makePlane()),prop=new T.Group();
{const bl=foil([{x:.08,y:0,z:-.05,c:.1,t:.3},{x:.4,y:0,z:-.075,c:.15,t:.14},{x:.75,y:0,z:-.06,c:.12,t:.1},{x:.9,y:0,z:-.03,c:.06,t:.08}],16);[0,1].forEach(i=>{const a=new T.Group(),b=add(a,bl,dark);b.rotation.x=PI/2-.5;a.rotation.z=i*PI+PI/2;prop.add(a)});
const sp=new T.LatheGeometry([[0,.34],[.05,.32],[.1,.25],[.145,.12],[.16,0]].map(a=>new T.Vector2(a[0],a[1])).reverse(),30);add(prop,sp,mag,0,0,0,-PI/2);prop.position.set(0,-.03,-2.12);plane.add(prop);
const [c,g]=canvas(512,512);g.translate(256,256);for(let i=0;i<240;i++){const a=i/240*2*PI,k=pow(abs(cos(a+.3)),6);g.rotate(2*PI/240);const q=g.createLinearGradient(0,0,250,0);q.addColorStop(0,'rgba(30,34,40,.05)');q.addColorStop(.6,`rgba(40,44,50,${.1+k*.2})`);q.addColorStop(.93,`rgba(60,60,60,${.06+k*.14})`);q.addColorStop(.95,`rgba(255,220,120,${.12+k*.2})`);q.addColorStop(1,'rgba(255,220,120,0)');g.fillStyle=q;g.beginPath();g.moveTo(0,0);g.lineTo(250,-4.6);g.lineTo(250,4.6);g.fill()}
const d=new T.Mesh(new T.CircleGeometry(.92,64),new T.MeshBasicMaterial({map:tx(c),transparent:true,side:T.DoubleSide,depthWrite:false}));d.position.set(0,-.03,-2.16);d.renderOrder=4;plane.add(d);plane.disc=d}
const nav=[flare(plane,'#ff2020',-3.8,.15,-.1,.6),flare(plane,'#18ff58',3.8,.15,-.1,.6),flare(plane,'#ffffff',0,.3,3.1,.5)],strobe=[flare(plane,'#ffffff',-3.82,.16,-.02,2.2),flare(plane,'#ffffff',3.82,.16,-.02,2.2)],beacon=flare(plane,'#ff2010',0,1.36,2.86,1.1);
plane.scale.setScalar(.93);sc.add(plane);
/* GPS track */
{const Q=[],K=[];let n=0;for(let z=44;z>-700;z-=1.5){const a=px(z);Q.push(a-.075,alt(z)-1.5,z,a+.075,alt(z)-1.5,z);if(n)K.push(n*2-2,n*2-1,n*2,n*2,n*2-1,n*2+1);n++}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(Q,3));g.setIndex(K);sc.add(new T.Mesh(g,fx(new T.MeshBasicMaterial({color:C('#d6147a'),side:T.DoubleSide,transparent:true}),'track',{c:'diffuseColor.rgb*=.8+1.1*pow(.5+.5*sin(vWW.z*.22+uT*2.4),12.);diffuseColor.a=smoothstep(4.,11.,length(vWW-cameraPosition))*.92;'})))}

/* ---------- landmarks ---------- */
const CB=loft([[-.66,.24,.06,.3],[-.6,.29,.13,.3],[-.2,.31,.15,.32],[.3,.31,.16,.33],[.6,.29,.15,.34],[.66,.24,.08,.34]],20,.6,4),CG=loft([[-.3,.24,.01,.46],[-.08,.235,.13,.5],[.28,.23,.14,.51],[.56,.22,.01,.47]],16,.6,4),CW=new T.CylinderGeometry(.115,.115,.08,16);
const PG=M('#16222c',{roughness:.05,metalness:.5});const lamps=(o,w,y,z0,z1)=>[-1,1].forEach(s=>{box(o,.1,.06,.03,HEAD_L,s*w,y,z0);box(o,.1,.06,.03,TAIL,s*w,y,z1)});
const wheels=(o,w,Z)=>Z.forEach(z=>[-1,1].forEach(s=>add(o,CW,dark,s*w,.13,z,0,0,PI/2)));
const car=(g,x,z,c,ry=0)=>{const o=new T.Group();add(o,CB,M(c,{roughness:.22,metalness:.25}));add(o,CG,PG);wheels(o,.27,[-.4,.4]);lamps(o,.19,.3,-.66,.66);o.position.set(x,.1,z);o.rotation.y=ry;g.add(o);return o};
const truck=(g,x,z,c,ry=0)=>{const o=new T.Group();box(o,.95,1.2,2.5,M(c,{roughness:.4}),0,.28,.45);box(o,.97,.06,2.52,'#dfe3e4',0,1.46,.45);box(o,.9,.95,.62,'#f3f3ee',0,.25,-1.2);box(o,.8,.34,.04,PG,0,.76,-1.52);box(o,.93,.3,.3,PG,0,.78,-1.3);wheels(o,.42,[-1.2,.7,1.05,1.4]);lamps(o,.33,.4,-1.53,1.71);o.position.set(x,.1,z);o.rotation.y=ry;g.add(o);return o};
const dish=(g,x,y,z,s,ry,m='#eef1f1')=>{const o=new T.Group(),p=[];for(let i=0;i<=14;i++)p.push(new T.Vector2(i/14,pow(i/14,2)*.36));add(o,new T.LatheGeometry(p,44),M(m,{side:T.DoubleSide,roughness:.45}),0,0,0,PI/2.7);const t=add(o,new T.TorusGeometry(1,.022,8,44),'#b7bfc4');t.position.set(0,.36*cos(PI/2.7),.36*sin(PI/2.7));t.rotation.x=PI/2.7-PI/2;for(let i=0;i<3;i++){const a=i*2.1+.5;beam(o,V(cos(a)*.7,.18*cos(1.16)-sin(a)*.7*sin(1.16),.18+sin(a)*.7*cos(1.16)),V(0,.36,.76),.014,'#8a949c')}add(o,new T.CylinderGeometry(.05,.08,.16,14),'#c4126b',0,.36,.76,PI/2.7);o.position.set(x,y,z);o.scale.setScalar(s);o.rotation.y=ry;g.add(o);return o};
const mast=(g,x,z,h,w=.55)=>{const N=8;for(let k=0;k<N;k++){const a=w*(1-k/N*.75),b=w*(1-(k+1)/N*.75),y=k*h/N,Y=(k+1)*h/N,c=k%2?'#f1f1ec':'#c22338';[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([i,j],q,A)=>{const n=A[(q+1)%4];beam(g,V(x+i*a,y,z+j*a),V(x+i*b,Y,z+j*b),.04,c);beam(g,V(x+i*a,y,z+j*a),V(x+n[0]*b,Y,z+n[1]*b),.02,c);beam(g,V(x+n[0]*a,y,z+n[1]*a),V(x+i*b,Y,z+j*b),.02,c);beam(g,V(x+i*b,Y,z+j*b),V(x+n[0]*b,Y,z+n[1]*b),.02,c)})}add(g,new T.SphereGeometry(.1,12,8),TAIL,x,h+.08,z)};
const L=[
g=>{/* airfield, control tower, comms mast */box(g,5,.08,30,'#59616b',-6,0,2);for(let i=0;i<8;i++)box(g,.25,.03,1.7,'#fff',-6,.08,-10+i*3.4);for(let i=0;i<6;i++)box(g,.4,.03,1.8,'#fff',-8+i*.8,.08,15.2);
box(g,9,.06,9,'#8b939b',2.5,0,1);cyl(g,.95,1.25,6.2,'#f4f3ec',1,0,0,8);cyl(g,1.9,1.4,.5,'#c4126b',1,6.2,0,8);cyl(g,2,1.65,1.3,M('#24506b',{roughness:.1,metalness:.4}),1,6.7,0,8);cyl(g,1.7,2.15,.4,'#f4f3ec',1,8,0,8);spin.push([dish(g,1,8.6,0,.8,0),'y',1.1]);
wins(g,5.5,2,3,'#f1ede0',5.6,0,-1.5);const h=add(g,new T.CylinderGeometry(2.3,2.3,4.4,20,1,false,0,PI),'#7fa3b8',4.4,.05,5,0,0,PI/2);h.rotation.set(PI/2,PI/2,0,'YXZ');mast(g,9,-3,11.5);for(let i=0;i<9;i++)[-8.7,-3.3].forEach(x=>add(g,new T.SphereGeometry(.09,8,6),RUN,x,.14,-12+i*3.5));{const p=makePlane();p.scale.setScalar(.8);p.position.set(6.2,.8,4.6);p.rotation.y=2.5;g.add(p)}box(g,8,.05,8,'#8b939b',5,0,4);dish(g,8.7,8,-2.6,.75,.3);dish(g,9.2,6.3,-2.5,.95,-.4)},
g=>{/* wind turbines and pylons */[[-3,-6,12],[3.5,1,10.5],[9,-7,12.5]].forEach(([x,z,h],i)=>{cyl(g,.16,.36,h,'#fbfbf8',x,0,z);box(g,.5,.5,1.3,'#eceff0',x,h-.2,z);const r=new T.Group();add(r,new T.SphereGeometry(.3,12,8),'#ff6a1a');for(let k=0;k<3;k++){const b=new T.Group(),m=add(b,new T.ConeGeometry(.26,4.9,5),'#fbfbf8',0,2.5,0);m.scale.z=.3;b.rotation.z=k*2*PI/3;r.add(b)}r.position.set(x,h+.05,z+.85);r.rotation.z=i;g.add(r);spin.push([r,'z',.9+i*.12])});
const py=(x,z)=>{const c='#76828c';[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([i,j])=>{beam(g,V(x+i,0,z+j),V(x+i*.22,6,z+j*.22),.055,c);beam(g,V(x+i*.22,6,z+j*.22),V(x,8,z),.05,c);beam(g,V(x+i,0,z+j),V(x-i*.6,3,z+j*.6),.03,c)});[4.8,6,7.1].forEach((y,k)=>beam(g,V(x-1.7+k*.3,y,z),V(x+1.7-k*.3,y,z),.055,c))};
py(-3,6);py(9,6);[-1.6,1.6].forEach(o=>[4.8,6].forEach(y=>{const p=new T.QuadraticBezierCurve3(V(-3+o,y,6),V(3+o,y-1.4,6),V(9+o,y,6));add(g,new T.TubeGeometry(p,14,.022,4),'#3a444d')}))},
g=>{/* wealth management: columned hall */box(g,13,.5,8,'#d9d2c0',2,0,0);box(g,12,.5,7.2,'#e8e2d2',2,.5,0);box(g,10,5,5,'#efe9da',2,1,-.4);for(let i=0;i<6;i++){cyl(g,.36,.42,4.4,'#fbf8ef',-2.5+i*1.8,1.25,2.8,18);box(g,1,.25,1,'#fbf8ef',-2.5+i*1.8,1,2.8);box(g,1,.25,1,'#fbf8ef',-2.5+i*1.8,5.6,2.8)}
box(g,11,.8,6.8,'#efe9da',2,5.85,0);const s=new T.Shape();s.moveTo(-5.7,0);s.lineTo(5.7,0);s.lineTo(0,2.2);add(g,new T.ExtrudeGeometry(s,{depth:6.8,bevelEnabled:false}),'#e2dac6',2,6.65,-3.4);box(g,1.5,3.1,.12,'#6d1b3a',2,1,2.15);[-1.7,5.7].forEach(x=>box(g,1.1,1.9,.12,'#3c5f78',x,2,2.12));cyl(g,.05,.05,2.6,'#8a8f94',2,8.8,3);box(g,1.5,.8,.05,'#c4126b',2.8,10.5,3);
[-6,10].forEach(x=>{wins(g,3.6,5.2,5,'#d8b9a0',x,0,-1);})},
g=>{/* client towers */[[-3,-3,3,9,'#dfe8ea'],[1,-5,3.4,14.5,'#9cc4cf'],[5,-3,3,11,'#f0ddc0'],[9,-5,3.2,16,'#c9d8e6'],[2.5,1.5,2.6,6.5,'#f3efe4'],[-1.4,2.4,2.4,4.6,'#e7b9a4'],[7.4,1.6,3,7.6,'#a9c9bd']].forEach(([x,z,w,h,c],i)=>{wins(g,w,h,w,c,x,0,z);box(g,w*.6,.5,w*.6,'#8b98a2',x,h,z);if(i==1||i==3)cyl(g,.04,.09,3,'#c4126b',x,h+.5,z)});box(g,17,.06,14,'#aeb6b6',3,0,-1)},
g=>{/* card-shaped headquarters */[['#e8743b',0,8.5,-2.8],['#24506b',2.6,7.2,0],['#f1ede0',5.2,5.9,2.8]].forEach(([c,x,h,z])=>{box(g,9.4,h,1.3,c,x-1,0,z);box(g,9.44,1,1.34,'#1b2733',x-1,h*.7,z);box(g,1.4,1,.1,'#e2b84a',x-4.2,h*.36,z+.67);for(let i=0;i<4;i++)box(g,1,.24,.1,'#fff',x-1.9+i*1.5,h*.2,z+.67)});box(g,17,.06,12,'#b3bab8',2,0,.5);[-4,-1,2,5,8].forEach((x,i)=>car(g,x,5,['#c4126b','#fff','#4f9cc4','#f5d566','#2b3038'][i]))},
g=>{/* fulfilment warehouse */box(g,17,.06,16,'#a4abad',2,0,1);box(g,15,4.6,8,'#f5f5f1',2,0,-3);box(g,15.1,.9,8.1,'#1a1d21',2,3.7,-3);for(let i=0;i<6;i++)box(g,1.5,2.1,.12,'#5b6871',-3.4+i*2.2,.3,1.05);for(let i=0;i<5;i++)box(g,2,.35,6,'#7f9db0',-3.4+i*2.7,4.6,-3);
[[-3.4,'#1a1d21'],[1,'#c4126b'],[5.4,'#4f9cc4'],[7.6,'#f5d566']].forEach(([x,c])=>truck(g,x,2.7,c,PI));for(let i=0;i<9;i++)box(g,.9,.75,.9,i%3?'#c99a62':'#d9ae78',-5+(i%3)*1,Math.floor(i/3)*.75,6.6)},
g=>{/* motorway with gantry */const o=new T.Group();o.rotation.y=-.42;o.position.set(1,0,0);g.add(o);box(o,10,.1,34,'#4d5560',0,0,0);box(o,.7,.35,34,'#8c9691',0,.1,0);[-4.7,4.7].forEach(x=>box(o,.12,.03,34,'#fff',x,.1,0));[-2.7,2.7].forEach(x=>{for(let i=0;i<11;i++)box(o,.13,.03,1.6,'#fff',x,.1,-15.5+i*3.1)});
[-5.4,5.4].forEach(x=>cyl(o,.16,.16,5.6,'#8a949c',x,0,2));box(o,11.4,.3,.3,'#8a949c',0,5.4,2);[-2.7,2.7].forEach(x=>{box(o,4,2.1,.18,'#1763b0',x,4.6,2.3);box(o,2.6,.22,.05,'#fff',x,6,2.41);box(o,1.9,.22,.05,'#fff',x,5.5,2.41);box(o,.22,.8,.05,'#fff',x-1.55,5,2.41)});
[[-3.7,'#c4126b',4],[-1.7,'#fff',5.5],[1.7,'#f5d566',-5.5],[3.7,'#4f9cc4',-4]].forEach(([x,c,v],i)=>{for(let k=0;k<3;k++){const m=(k+i)%4==0?truck(o,x,0,c,v>0?PI:0):car(o,x,0,c);spin.push([m,'drive',v,k*11+i*4])}})},
g=>{/* national stadium */const p=[[6.2,0],[7.4,0],[7.9,3.4],[7.3,3.9],[4.6,.5]].map(a=>new T.Vector2(a[0],a[1])),b=add(g,new T.LatheGeometry(p,48),M('#e9e6de',{side:T.DoubleSide}),2,0,-1);b.scale.z=.8;const r=add(g,new T.RingGeometry(4.8,6.4,48,1),M('#c93636',{side:T.DoubleSide}),2,2.3,-1,-PI/2);r.scale.y=.8;
const ro=add(g,new T.TorusGeometry(7.2,.42,8,48),'#fbfbf8',2,4,-1,PI/2);ro.scale.y=.8;box(g,7,.1,4.8,'#4f9f45',2,.35,-1);[-3.4,3.4].forEach(x=>box(g,.06,.03,4.2,'#fff',2+x,.45,-1));box(g,.06,.03,4.2,'#fff',2,.45,-1);[-2.1,2.1].forEach(z=>box(g,6.8,.03,.06,'#fff',2,.45,-1+z));
add(g,new T.TorusGeometry(8.6,.2,8,60,PI),'#fff',2,.2,-5,-.18);add(g,new T.TorusGeometry(8,.1,6,60,PI),'#fff',2,.2,-5,-.18);for(let i=0;i<26;i++){const a=i/26*2*PI;box(g,.2,3.4,.3,'#c4126b',2+cos(a)*7.75,0,-1+sin(a)*6.2,-a)}},
g=>{/* high street and a very large smartphone */box(g,17,.1,4,'#7b838a',2,0,4.4);['#b5553f','#e9dcc0','#8c4a3d','#d8c29a'].forEach((c,i)=>{const x=-4.2+i*3,h=4.4+(i%2)*.9;wins(g,2.9,h,4.4,c,x,0,-.6,2.6);const s=new T.Shape();s.moveTo(-2.4,0);s.lineTo(2.4,0);s.lineTo(0,1.5);add(g,new T.ExtrudeGeometry(s,{depth:2.9,bevelEnabled:false}),'#5b4a4a',x-1.45,h,-.6,0,PI/2);box(g,2.6,1.7,.1,'#2b4a5c',x,0,1.65);add(g,new T.BoxGeometry(2.7,.1,1.1),['#1c6b4a','#c4126b','#f5d566','#24506b'][i],x,2,2.1,.35)});
const h=new T.Group();box(h,4.1,8.8,.42,M('#20262e',{roughness:.25,metalness:.3}),0,0,0);box(h,3.8,8.4,.08,new T.MeshStandardMaterial({color:C('#a9dcf2'),emissive:C('#7cc4e6'),emissiveIntensity:.45}),0,.2,.2);box(h,1,.2,.06,'#20262e',0,8.2,.25);for(let i=0;i<12;i++)box(h,.78,.78,.07,['#c4126b','#f5d566','#7fbf5f','#fff','#24506b'][i*2%5],-1.15+(i%3)*1.15,3+Math.floor(i/3)*1.2,.25);box(h,3.4,1.1,.07,'#fff',0,.7,.25);h.position.set(9.6,0,-1);h.rotation.y=-.25;g.add(h);[-3,1,5].forEach((x,i)=>car(g,x,4.4,['#fff','#4f9cc4','#c4126b'][i],PI/2))},
g=>{/* satellite ground station */box(g,16,.06,12,'#b4b9a8',2,0,0);[[-2.5,-3,3],[4,-5,3.8],[8.4,1,2.6]].forEach(([x,z,s],i)=>{cyl(g,.35,.75,s*1.1,'#d5dbdc',x,0,z,10);const d=dish(g,x,s*1.1+.15,z,s,-.4+i*.35);spin.push([d,'sway',.25,i*2,-.4+i*.35])});wins(g,5,2.4,3,'#e9e2cf',1.5,0,3);box(g,5.3,.25,3.3,'#8a5a44',1.5,2.4,3);mast(g,-6,2,9,.5);cyl(g,.05,.05,1.5,'#6b747b',2.6,2.6,3);truck(g,6.5,4.6,'#4a6b4d',.7)}];
const lampPost=(g,x,z)=>{cyl(g,.03,.05,2.1,'#59636b',x,0,z,8);beam(g,V(x,2.08,z),V(x+.35,2.16,z),.02,'#59636b');box(g,.22,.05,.12,LAMP,x+.4,2.12,z)};
const groups=L.map((f,i)=>{const g=new T.Group();f(g);[[-6.5,8.2],[-1.5,8.6],[4,8.6],[9,7.4]].forEach(([x,z])=>i!==6&&lampPost(g,x,z));spin.forEach(s=>s[0].userData.dyn=true);merge(g);g.position.set(lx(i)-1,.03,zL(i));g.rotation.y=-.16;sc.add(g);return g});
/* villages: stone cottages with tiled roofs, and a church in some */
{const W=[],Rf=[],g=new T.Group(),O=new T.Object3D(),shape=new T.Shape();shape.moveTo(-.62,0);shape.lineTo(.62,0);shape.lineTo(0,.55);const rg=new T.ExtrudeGeometry(shape,{depth:1.12,bevelEnabled:false});rg.translate(0,0,-.56);
for(let v=0;v<15;v++){const z=90-v*58+rnd()*20,sd=v%2?1:-1,x0=px(z)+sd*(36+rnd()*34);for(let i=0;i<11;i++){const x=x0+(i%4-1.5)*4.6+rnd()*1.6,zz=z+(floor(i/4)-1)*5.4+rnd()*1.6;if(abs(x-rx(zz))<9||nearLM(x,zz,19))continue;W.push([x,gh(x,zz),zz,(rnd()<.5?0:PI/2)+rnd()*.3,1.5+rnd()*.5,1.9+rnd()*1.2])}
if(v%3===0){const y=gh(x0,z+9);if(abs(x0-rx(z+9))>9&&!nearLM(x0,z+9,20)){wins(g,1.8,4.6,1.8,'#c9bfa6',x0,y-.3,z+9,3);const s=add(g,new T.ConeGeometry(1.25,3.6,4),'#6a7078',x0,y+6.1,z+9,0,PI/4);box(g,2.2,2.6,4.6,'#c9bfa6',x0,y-.3,z+12);const r=add(g,rg,'#6b5a50',x0,y+2.3,z+12);r.scale.set(2,2,4.2)}}}
const wb=new T.BoxGeometry(1,1,1),u=wb.attributes.uv;for(let i=0;i<24;i++){const f=i>>2;u.setXY(i,f===2||f===3?.01:u.getX(i)*.75,f===2||f===3?.01:u.getY(i)*.5)}
const hm=fx(new T.MeshStandardMaterial({map:FA[0],roughness:.9,emissive:0xffffff,emissiveMap:FA[3],emissiveIntensity:0}),'plain');wms.house=hm;
const a=new T.InstancedMesh(wb,hm,W.length),b=new T.InstancedMesh(rg,fx(new T.MeshStandardMaterial({roughness:.9}),'roof',{c:'diffuseColor.rgb*=(.75+.5*ns(vWW.xz*.7).r)*(.9+.12*sin(vWW.y*34.));'}),W.length),ch=new T.InstancedMesh(new T.BoxGeometry(.24,.7,.24),M('#8d5f4c'),W.length);
W.forEach(([x,y,z,r,h,d],i)=>{O.rotation.set(0,r,0);O.position.set(x,y+h/2-.2,z);O.scale.set(1.7,h,d);O.updateMatrix();a.setMatrixAt(i,O.matrix);a.setColorAt(i,C(['#e9e0cc','#d9c7a6','#c98f74','#f0ece2','#b9785f'][rnd()*5|0]));O.position.y=y+h-.22;O.scale.set(1.7,1.55,d);O.updateMatrix();b.setMatrixAt(i,O.matrix);b.setColorAt(i,C(['#8a4a38','#6b5148','#5d5f66','#96583f'][rnd()*4|0]));O.position.set(x+sin(r)*d*.38,y+h+.72,z+cos(r)*d*.38);O.scale.set(1,1,1);O.updateMatrix();ch.setMatrixAt(i,O.matrix)});
[a,b,ch].forEach(m=>{m.castShadow=m.receiveShadow=true;m.frustumCulled=false;sc.add(m)});merge(g);sc.add(g);
/* sheep */
const n=230,sb=new T.InstancedMesh(new T.IcosahedronGeometry(.22,2),M('#ece7da',{roughness:1}),n),sh=new T.InstancedMesh(new T.IcosahedronGeometry(.09,1),dark,n);let k=0,fxx=0,fz=0;for(let t=0;t<6000&&k<n;t++){if(k%16===0){fz=60-rnd()*760;fxx=px(fz)+(rnd()<.5?-1:1)*(14+rnd()*26)}const x=fxx+(rnd()-.5)*11,z=fz+(rnd()-.5)*9;if(abs(x-rx(z))<8||nearLM(x,z,17)){if(rnd()<.05)fz-=9;continue}const y=gh(x,z),r=rnd()*6;O.rotation.set(0,r,0);O.scale.set(.8,.85,1.35);O.position.set(x,y+.26,z);O.updateMatrix();sb.setMatrixAt(k,O.matrix);O.scale.set(1,1,1.3);O.position.set(x+sin(r)*.32,y+.3,z+cos(r)*.32);O.updateMatrix();sh.setMatrixAt(k,O.matrix);k++}sb.count=sh.count=k;[sb,sh].forEach(m=>{m.castShadow=true;m.frustumCulled=false;sc.add(m)})}
/* name flags */
document.fonts.load('700 60px Archivo').catch(()=>{}).then(()=>LABELS.forEach((s,i)=>{const F='700 60px Archivo,Arial,sans-serif',[c,g]=canvas(8,8);g.font=F;const w=Math.ceil(g.measureText(s).width)+64;c.width=w;c.height=116;g.font=F;g.fillStyle='#bd0f62';g.beginPath();g.moveTo(10,0);g.arcTo(w,0,w,104,10);g.arcTo(w,104,0,104,10);g.arcTo(0,104,0,0,10);g.arcTo(0,0,w,0,10);g.fill();g.fillStyle='#fff';g.textBaseline='middle';g.fillText(s,32,56);
const t=tx(c),p=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true}));p.material.color.setScalar(1.05);p.renderOrder=6;p.scale.set(w/104*1.3,1.3*116/104,1);p.position.set(2,[14.4,17.8,13.6,18.9,11.4,8.4,9.6,11.6,12.6,10.8][i]-(small?2:0),0);groups[i].add(p);kick()}));

/* ---------- sky, light and reflections ---------- */
const SK={a:{value:new T.Color()},b:{value:new T.Color()},g:{value:new T.Color()},disc:{value:1}};
const skyMat=()=>new T.ShaderMaterial({side:T.BackSide,depthWrite:false,blending:T.NoBlending,uniforms:{...U,a:SK.a,b:SK.b,g:SK.g,disc:{value:1}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`uniform vec3 a,b,g,uSD,uSC;uniform sampler2D uN;uniform float uT,uNight,disc;varying vec3 v;void main(){vec3 n=normalize(v);float k=max(dot(n,uSD),0.);float h=max(n.y,0.);
vec3 c=mix(b,a,pow(min(h*1.45,1.),.52));c+=uSC*(.13*pow(k,5.)+.22*pow(k,40.)+.5*pow(k,420.))*(1.-.55*uNight);
if(n.y>.015){vec2 p=n.xz/(n.y+.16)*.085+uT*vec2(.0007,.0004);float q=texture2D(uN,p*vec2(1.,.45)).r*.6+texture2D(uN,p*vec2(3.1,1.2)).g*.4;c=mix(c,mix(b,uSC*.75,.45+.4*k),smoothstep(.5,.85,q)*.55*smoothstep(.015,.2,n.y)*(1.-.75*uNight));}
c=mix(c,g,smoothstep(0.,-.12,n.y));c+=uSC*disc*mix(26.,5.,uNight)*smoothstep(.99955,.99975,k);gl_FragColor=vec4(c,1.);
#include <encodings_fragment>
}`});
const sky=new T.Mesh(new T.SphereGeometry(1200,40,24),skyMat());sky.renderOrder=-1;sky.frustumCulled=false;sc.add(sky);
const esc=new T.Scene(),es=new T.Mesh(new T.SphereGeometry(100,32,20),skyMat());es.material.uniforms.disc={value:0};esc.add(es);const pm=new T.PMREMGenerator(rd);let env=null,envKey=-9;
const stars=(()=>{const P=[],K=[];for(let i=0;i<1400;i++){const a=rnd()*2*PI,y=.05+rnd()*.95,r=Math.sqrt(1-y*y),k=.25+pow(rnd(),5)*2.6;P.push(cos(a)*r*1000,y*1000,sin(a)*r*1000);K.push(k,k,k*1.08)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));const o=new T.Points(g,new T.PointsMaterial({size:1.8,sizeAttenuation:false,vertexColors:true,transparent:true}));o.frustumCulled=false;return o})();sc.add(stars);
/* top, horizon, sun colour, sun strength, exposure, sun height, ground bounce */
const key=(...a)=>a.map(k=>[C(k[0]),C(k[1]),C(k[2]),k[3],k[4],k[5],C(k[6])]);
const DAY=key(['#2f79c8','#c9e0ee','#fff0d6',2.8,.93,.62,'#6f7f4e'],['#3377c0','#d3e0e6','#ffe2b4',2.8,.86,.5,'#7d7c4c'],['#3f78c4','#ffb46e','#ffa04e',3.2,.93,.27,'#7a6242']),NIGHT=key(['#0a1a42','#33588c','#a9c4ff',.62,1.5,.62,'#141f2c'],['#091638','#2c4d7a','#a9c4ff',.6,1.5,.55,'#141f2c'],['#081230','#3d5674','#b9ccfa',.6,1.5,.45,'#141f2c']);
let night=false,expo=1;const theme=()=>{const t=document.documentElement.dataset.theme;night=t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches;stars.visible=night;U.uNight.value=night?1:0;envKey=-9;kick()};
const light=t=>{const K=night?NIGHT:DAY,i=t<.5?0:1,f=t<.5?t*2:t*2-1,a=K[i],b=K[i+1];
SK.a.value.copy(a[0]).lerp(b[0],f);SK.b.value.copy(a[1]).lerp(b[1],f);SK.g.value.copy(a[6]).lerp(b[6],f);U.uSC.value.copy(a[2]).lerp(b[2],f);U.uFog.value.copy(SK.b.value).lerp(SK.a.value,.22);sun.color.copy(U.uSC.value);if(night)U.uSC.value.multiplyScalar(.45);
sun.intensity=mix(a[3],b[3],f);expo=mix(a[4],b[4],f);U.uSD.value.set(-.8,mix(a[5],b[5],f),mix(.38,-.34,f)).normalize();
const e=night?1:sm(.62,1,t)*.5;for(const k in wms)wms[k].emissiveIntensity=e*(k==='house'?1.1:1.25);lit.forEach(([m,k])=>m.emissiveIntensity=.12+e*k);
nav.forEach(n=>n.material.opacity=.45+.55*e);
const k=Math.round(t*24);if(k!==envKey){envKey=k;const old=env;env=pm.fromScene(esc,0,.1,300);sc.environment=env.texture;if(old)old.dispose()}};

/* ---------- film pipeline: HDR, bloom, ACES, grade, grain ---------- */
const fsc=new T.Scene(),fcam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;fsc.add(quad);
const post=(fragmentShader,uniforms,o={})=>new T.ShaderMaterial({uniforms,fragmentShader:'varying vec2 v;\n'+fragmentShader,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',depthTest:false,depthWrite:false,...o});
const mDown=post('uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=min(texture2D(t,v+o*px).rgb,vec3(24.));if(th>0.){float l=max(s.r,max(s.g,s.b));s*=max(0.,l-th)/max(l,.001);}c+=s;}gl_FragColor=vec4(c*.25,1.);}',{t:{value:null},px:{value:new T.Vector2()},th:{value:0}},{blending:T.NoBlending});
const mUp=post('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 o=vec2(cos(a),sin(a))*px*1.6;c+=texture2D(t,v+o).rgb*2.+texture2D(t,v+vec2(o.x+o.y,o.y-o.x)).rgb;}gl_FragColor=vec4(c/16.*.8,1.);}',{t:{value:null},px:{value:new T.Vector2()}},{blending:T.AdditiveBlending,transparent:true});
const mOut=post(`uniform sampler2D t,b;uniform float ex,s,bl,ni,asp;void main(){vec3 c=texture2D(t,v).rgb+texture2D(b,v).rgb*bl;c*=ex;vec2 q=(v-.5)*vec2(min(asp,1.6)/1.3,1.);c*=1.-.42*smoothstep(.25,1.05,length(q));
c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.08);c=mix(c,c*vec3(.96,1.,1.06),(1.-l)*.5);
c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+s,vec2(12.9898,78.233)))*43758.5453)-.5)*mix(.018,.026,ni);gl_FragColor=vec4(c,1.);}`,{t:{value:null},b:{value:null},ex:{value:1},s:{value:0},bl:{value:.5},ni:{value:0},asp:{value:1}},{blending:T.NoBlending});
let RT=null,MB=[];const pass=(m,to)=>{quad.material=m;rd.setRenderTarget(to);rd.render(fsc,fcam)};
const targets=(w,h)=>{RT&&RT.dispose();MB.forEach(m=>m.dispose());const o={type:hdr?T.HalfFloatType:T.UnsignedByteType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,stencilBuffer:true/* gives a 24-bit depth buffer */};
RT=rd.capabilities.isWebGL2?new T.WebGLMultisampleRenderTarget(w,h,o):new T.WebGLRenderTarget(w,h,o);if(RT.samples)RT.samples=4;MB=[];for(let i=0;i<6;i++){w=max(2,w>>1);h=max(2,h>>1);MB.push(new T.WebGLRenderTarget(w,h,{...o,depthBuffer:false,stencilBuffer:false}))}};

let W=0,H=0,wide=true,p=0,mx=0,my=0,tX=0,tY=0,on=true,raf=0,last=0,time=0,slow=16,cnt=0,level=0,ratio=min(devicePixelRatio||1,small?1.5:1.75);
const size=()=>{const r=cv.parentElement.getBoundingClientRect();W=r.width;H=r.height;if(!W||!H)return;wide=W>820;rd.setPixelRatio(ratio);rd.setSize(W,H,false);targets(cv.width,cv.height);cam.aspect=W/H;cam.fov=wide?38:49;kick()};
const tgt=V(0,0,0),dir=V(0,0,0);
const draw=(dt,lag=dt)=>{
const want=progress();p=still.matches?Math.round(want):p+(want-p)*(1-Math.exp(-lag*3));if(abs(want-p)<1e-4)p=want;
mx+=(tX-mx)*min(1,dt*3);my+=(tY-my)*min(1,dt*3);U.uT.value=time;
const mv=still.matches?0:1,z=zOf(p),x=px(z),y=alt(z)+mv*(.09*sin(time*1.1)+.04*sin(time*2.7)),dx=(px(z-1)-px(z+1))/2,cu=px(z-7)-2*px(z)+px(z+7),h=1-sm(0,1,p);
plane.position.set(x,y,z);plane.rotation.set(mv*.018*sin(time*.8),-Math.atan(dx),-cu*.2+h*.14+mv*.022*sin(time*.7),'YXZ');
prop.rotation.z=mv?time*41:.6;plane.disc.material.opacity=mv;const b=time%1.3;strobe.forEach(s=>s.visible=!!mv&&(b<.05||(b>.14&&b<.18)));beacon.visible=!mv||time%1.1<.16;
for(const s of spin){if(s[1]==='drive'){const r=34;s[0].position.z=((time*s[2]+s[3])%r+r)%r-17}else if(s[1]==='sway')s[0].rotation.y=s[4]+.5*sin(time*s[2]+s[3]);else s[0].rotation[s[1]]=(s[1]==='z'?-1:1)*time*s[2]+1}
const a=mix(-.2,wide?2.28:2.45,h)+mx*.24+mv*.035*sin(time*.23),D=mix(wide?12.8:17.5,wide?9.4:12.8,h),up=mix(3.7,1.0,h)-my*1.4;
cam.position.set(x+sin(a)*D,y+up,z+cos(a)*D);cam.position.y=max(cam.position.y,gh(cam.position.x,cam.position.z)+1.5);
const q=max(0,p-1),i0=min(9,floor(q)),i1=min(9,i0+1),of=mix(lx(i0)-px(-STEP*i0),lx(i1)-px(-STEP*i1),q-i0);
tgt.set(x+mix(of*(wide?.27:.42),0,h),y+mix(-1.7,.1,h),z-mix(14,0,h));cam.lookAt(tgt);
cam.setViewOffset(W,H,wide?-W*mix(.17,.23,h):0,wide?0:H*mix(.23,.2,h),W,H);cam.updateProjectionMatrix();
light(p/10);sky.position.copy(cam.position);stars.position.copy(cam.position);
sun.target.position.set(x+6,0,z-18*(1-h));sun.position.copy(sun.target.position).addScaledVector(U.uSD.value,120);
cam.getWorldDirection(dir);const far=[240,170][level>1?1:0];chunks.forEach(([m,cz,k])=>{const d=(cz-cam.position.z)*Math.sign(dir.z);m.visible=d>-100&&d<(k===3?far*.72:far)});
groups.forEach((g,i)=>g.visible=abs(zL(i)-cam.position.z)<250);
rd.setRenderTarget(RT);rd.clear();rd.render(sc,cam);
rd.autoClear=false;let src=RT,w=cv.width,hh=cv.height;const n=level>2?0:MB.length;
for(let i=0;i<n;i++){const u=mDown.uniforms;u.t.value=src.texture;u.px.value.set(.5/w,.5/hh);u.th.value=i?0:(night?.8:1.15);pass(mDown,MB[i]);src=MB[i];w=src.width;hh=src.height}
for(let i=n-1;i>0;i--){mUp.uniforms.t.value=MB[i].texture;mUp.uniforms.px.value.set(1/MB[i].width,1/MB[i].height);pass(mUp,MB[i-1])}
const u=mOut.uniforms;u.t.value=RT.texture;u.b.value=MB[0].texture;u.bl.value=n?(night?.42:.26):0;u.ex.value=expo;u.s.value=mv?cnt%61:0;u.ni.value=night?1:0;u.asp.value=W/H;pass(mOut,null);rd.autoClear=true;
cv.closest('.stage').classList.add('on')};
/* step quality down only if this device can't keep up */
const drop=()=>{level++;if(level===1)ratio=min(ratio,1.15);else if(level===2){ratio=min(ratio,1);sun.shadow.mapSize.setScalar(1024);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}else if(level===3)ratio*=.8;else{ratio*=.8;sun.castShadow=false}size();cnt=0;slow=16};
const loop=t=>{raf=0;const real=t-last,dt=min(.05,real/1000||.016);last=t;if(!still.matches)time+=dt;draw(dt,min(.3,real/1000||.016));
if(++cnt>25&&real<500){slow=slow*.94+real*.06;if(slow>30&&cnt>70&&level<4)drop()}
if(on&&!document.hidden&&!still.matches)raf=requestAnimationFrame(loop)};
let ready=false;/* let the text paint before the first, expensive frame */
function kick(){if(ready&&!raf&&on&&W&&!document.hidden)raf=requestAnimationFrame(loop)}
theme();size();p=progress();
const go=()=>requestAnimationFrame(()=>setTimeout(()=>{ready=true;kick()},30));document.readyState==='complete'?go():addEventListener('load',go);
const ro=new ResizeObserver(size);ro.observe(cv.parentElement);
const io=new IntersectionObserver(q=>{on=q[0].isIntersecting;kick()});io.observe(cv);
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();on=false;cv.closest('.stage').classList.remove('on')});
document.addEventListener('visibilitychange',kick);addEventListener('scroll',kick,{passive:true});still.addEventListener('change',kick);
if(matchMedia('(hover:hover)').matches)addEventListener('pointermove',q=>{tX=q.clientX/innerWidth*2-1;tY=q.clientY/innerHeight*2-1},{passive:true});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme);const to=new MutationObserver(theme);to.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
}}
