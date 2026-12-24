import * as THREE from 'three';
import {mergeGeometries} from '/three/examples/jsm/utils/BufferGeometryUtils.js';
import {pts,N,HALF,heading,nearest} from './track.js';
const TAU=Math.PI*2;
// elevação só visual: a física continua plana e idêntica à do servidor
export const H=i=>{const t=i/N*TAU;return 8*(1-Math.cos(t))+1.8*(Math.sin(3*t)-0)};
export function road(x,z,a){
  const {i}=nearest(x,z),h=heading(i),dx=x-pts[i][0],dz=z-pts[i][1];
  const next=pts[(i+1)%N],len=Math.hypot(next[0]-pts[i][0],next[1]-pts[i][1]);
  const f=(dx*Math.sin(h)+dz*Math.cos(h))/len,dy=(H(i+1)-H(i-1))/2;
  return [H(i)+dy*f,-Math.atan(dy/len*Math.cos(a-h))];
}
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
function canvas(w,h,draw,rep){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep)}return t;
}
const speckle=(base,amp)=>(g,w,h)=>{for(let x=0;x<w;x+=2)for(let y=0;y<h;y+=2){const v=(rnd()-.5)*amp;g.fillStyle=`rgb(${base.map(b=>b+v|0)})`;g.fillRect(x,y,2,2)}};
const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.9,...o});
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const noise=(x,z)=>(Math.sin(x*.031+Math.sin(z*.017)*2)+Math.sin(z*.043+x*.011)+Math.sin((x+z)*.09)*.35)/2.35*.5+.5;

export function buildScenery(scene){
  const add=m=>{m.receiveShadow=true;scene.add(m);return m};
  function ribbon(from,to,y,m){
    const p=[],uv=[],ix=[];
    for(let i=0;i<=N;i++){const k=i%N,[x,z]=pts[k],a=heading(k);[from,to].forEach((o,s)=>{p.push(x+Math.cos(a)*o,H(k)+y,z-Math.sin(a)*o);uv.push(s,i/8)});if(i<N){const q=i*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
    m.side=THREE.DoubleSide;return add(new THREE.Mesh(g,m));
  }
  // asfalto: trilhos de desgaste, remendos, faixas
  const tarmac=canvas(512,512,(g,w,h)=>{speckle([70,70,74],48)(g,w,h);
    for(const x of [.16,.36,.64,.84]){g.fillStyle='rgba(8,8,10,.22)';g.fillRect(x*w-18,0,36,h)}
    for(let k=0;k<5;k++){g.fillStyle='rgba(25,25,28,.3)';g.fillRect(rnd()*w,rnd()*h,30+rnd()*80,20+rnd()*60)}
    g.fillStyle='#d9d9d2';g.fillRect(12,0,9,h);g.fillRect(w-21,0,9,h);g.fillStyle='#e0a81c';g.fillRect(w/2-9,0,6,h);g.fillRect(w/2+4,0,6,h)},[1,1]);
  ribbon(-HALF,HALF,.02,mat('#fff',{map:tarmac,bumpMap:tarmac,bumpScale:.5,roughness:.78}));
  const gravel=canvas(256,256,speckle([135,125,108],80),[4,1]);
  for(const k of [-1,1])ribbon(k*HALF,k*(HALF+4.2),0,mat('#fff',{map:gravel}));
  // terreno: acompanha a estrada e sobe em encostas
  const W=520,D=580,S=190,tg=new THREE.PlaneGeometry(W,D,S,S).rotateX(-Math.PI/2).translate(80,0,30),P=tg.attributes.position,col=[],c=new THREE.Color();
  const groundY=(x,z)=>{const n=nearest(x,z),far=smooth(HALF+9,HALF+75,n.d);return [H(n.i)-.25+far*(noise(x*2,z*2)*38-6)*smooth(HALF+9,HALF+40,n.d),n.d]};
  for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i),[y,d]=groundY(x,z),edge=smooth(0,60,Math.min(W/2-Math.abs(x-80),D/2-Math.abs(z-30)));
    P.setY(i,y*edge-1.5*(1-edge));c.setHSL(.24+noise(x*5,z*5)*.06,.42,.2+noise(x*9,z*7)*.13);if(y>24&&d>40)c.lerp(new THREE.Color('#6d6a62'),smooth(24,34,y));col.push(c.r,c.g,c.b)}
  tg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));tg.computeVertexNormals();
  add(new THREE.Mesh(tg,mat('#fff',{vertexColors:true,map:canvas(256,256,speckle([215,220,200],75),[90,100])})));
  // montanhas distantes a partir do relevo reduzido
  fetch('models/relief.bin').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>{
    const h=new Float32Array(b),g=new THREE.PlaneGeometry(2600,2600,127,127).rotateX(-Math.PI/2).translate(80,0,30),p=g.attributes.position,cs=[];
    for(let i=0;i<p.count;i++){const m=smooth(330,760,Math.hypot(p.getX(i)-80,p.getZ(i)-30)),y=m*(40+h[i]*260)-12;p.setY(i,y);c.setHSL(.36-h[i]*.05,.28,.13+h[i]*.14+rnd()*.03);cs.push(c.r,c.g,c.b)}
    g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));g.computeVertexNormals();add(new THREE.Mesh(g,mat('#fff',{vertexColors:true,flatShading:true})));
  }).catch(()=>console.warn('relief.bin ausente'));
  // instâncias em 8 setores para o descarte por visibilidade
  const trees=[],grass=[];
  function scatter(geo,m,list,shadow,group){
    const sec=Array.from({length:8},()=>[]);list.forEach(e=>sec[((Math.atan2(e[0]-80,e[2]-30)/TAU+.5)*8|0)%8].push(e));
    const d=new THREE.Object3D(),tint=new THREE.Color();
    for(const l of sec){if(!l.length)continue;const o=new THREE.InstancedMesh(geo,m,l.length);
      l.forEach(([x,y,z,s=1,r=0],i)=>{d.position.set(x,y,z);d.scale.setScalar(s);d.rotation.y=r;d.updateMatrix();o.setMatrixAt(i,d.matrix);o.setColorAt(i,tint.setScalar(.75+rnd()*.45))});
      o.castShadow=!!shadow;o.computeBoundingSphere();add(o);group?.push(o)}
  }
  function spread(count,min,max){const l=[];while(l.length<count){const i=rnd()*N|0,a=heading(i),o=(rnd()<.5?-1:1)*(min+rnd()**1.7*(max-min)),x=pts[i][0]+Math.cos(a)*o,z=pts[i][1]-Math.sin(a)*o,[y,d]=groundY(x,z);if(d>=min-.3)l.push([x,y,z,.6+rnd()*.8,rnd()*TAU])}return l}
  const paint=(g,color)=>{const k=new THREE.Color(color),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)k.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g.index?g.toNonIndexed():g};
  const veg=mat('#fff',{vertexColors:true,flatShading:true});
  const trunk=(h,r)=>paint(new THREE.CylinderGeometry(r*.6,r,h,6).translate(0,h/2,0),'#4a3625');
  const pine=mergeGeometries([trunk(3,.3),...[0,1,2,3].map(k=>paint(new THREE.ConeGeometry(2.6-k*.5,2.8,9).translate(0,3+k*1.4,0),k%2?'#1f4d33':'#17402b'))]);
  const blob=(x,y,z,r,cl)=>paint(new THREE.IcosahedronGeometry(r,1).translate(x,y,z),cl);
  const sakura=mergeGeometries([trunk(3,.35),blob(0,4,0,1.9,'#e7a0b8'),blob(1.3,3.5,.4,1.3,'#f2bdcd'),blob(-1.2,3.6,-.5,1.4,'#d98aa6')]);
  const maple=mergeGeometries([trunk(2.6,.3),blob(0,3.7,0,1.8,'#a83a22'),blob(.9,3.1,-.7,1.2,'#c4571f')]);
  scatter(pine,veg,spread(650,HALF+8,75),true,trees);scatter(sakura,veg,spread(90,HALF+8,30),true);scatter(maple,veg,spread(140,HALF+9,45),true);
  scatter(mergeGeometries([blob(0,.4,0,.8,'#2f6a2c'),blob(.7,.3,.2,.55,'#3d7d33')]),veg,spread(700,HALF+6.5,35));
  scatter(paint(new THREE.DodecahedronGeometry(.8).scale(1,.65,1),'#77736a'),veg,spread(260,HALF+6,40),true);
  const blades=[];for(let k=0;k<9;k++){const a=k*2.4,r=.05+k*.03,h=.3+(k%4)*.11,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.035,0,0,.035,0,0,.09,h,0],3));g.rotateY(a).translate(Math.cos(a)*r,0,Math.sin(a)*r);g.computeVertexNormals();blades.push(paint(g,k%2?'#6f9436':'#4f7d2c'))}
  scatter(mergeGeometries(blades),mat('#fff',{vertexColors:true,side:THREE.DoubleSide}),spread(5000,HALF+4.6,24),false,grass);
  // guard-rail, zebras, marcas de pneu e placas
  const steel=mat('#cfd3d8',{metalness:.85,roughness:.35});
  const at=(i,o,y)=>{const [x,z]=pts[i],a=heading(i);return [x+Math.cos(a)*o,H(i)+y,z-Math.sin(a)*o,1,a]};
  const posts=[],curbs=[[],[]],marks=[];
  for(const k of [-1,1]){const line=[];for(let i=0;i<N;i+=2){const p=at(i,k*(HALF+5.1),.65);line.push(new THREE.Vector3(p[0],p[1],p[2]));if(i%4===0)posts.push(at(i,k*(HALF+5.2),.4))}
    const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line,true),600,.16,5,true);add(new THREE.Mesh(g,steel))}
  scatter(new THREE.BoxGeometry(.14,.9,.14),steel,posts);
  for(let i=0;i<N;i+=2){const turn=Math.atan2(Math.sin(heading((i+6)%N)-heading(i)),Math.cos(heading((i+6)%N)-heading(i)));
    if(Math.abs(turn)>.09){for(const k of [-1,1])curbs[i/2%2].push(at(i,k*(HALF-.35),.04));marks.push(at(i,-Math.sign(turn)*(HALF-3),.05),at(i,-Math.sign(turn)*(HALF-4.6),.05))}}
  const seg=new THREE.BoxGeometry(.7,.03,3.6);scatter(seg,mat('#c8202c'),curbs[0]);scatter(seg,mat('#eee'),curbs[1]);
  scatter(new THREE.BoxGeometry(.22,.005,3.6),mat('#050506',{transparent:true,opacity:.45,depthWrite:false}),marks);
  const sign=(draw,i,side)=>{const t=canvas(256,256,draw),g=new THREE.Group(),[x,y,z,,a]=at(i,side*(HALF+6),0);g.position.set(x,y,z);g.rotation.y=a+Math.PI;
    const face=new THREE.Mesh(new THREE.PlaneGeometry(1.8,1.8),mat('#fff',{map:t,alphaTest:.5,side:THREE.DoubleSide,emissive:'#fff',emissiveMap:t,emissiveIntensity:.15}));face.position.y=2.6;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,2.6,8),steel);pole.position.set(0,1.3,-.05);g.add(face,pole);scene.add(g)};
  const text=(g,s,y,size,color)=>{g.fillStyle=color;g.font=`bold ${size}px sans-serif`;g.textAlign='center';g.fillText(s,128,y)};
  const stop=g=>{g.fillStyle='#c8141c';g.beginPath();g.moveTo(5,30);g.lineTo(251,30);g.lineTo(128,245);g.fill();text(g,'止まれ',95,54,'#fff')};
  const curve=g=>{g.fillStyle='#f5c400';g.beginPath();g.moveTo(128,4);g.lineTo(252,128);g.lineTo(128,252);g.lineTo(4,128);g.fill();text(g,'急カーブ',150,46,'#111')};
  const limit=g=>{g.fillStyle='#fff';g.beginPath();g.arc(128,128,122,0,TAU);g.fill();g.strokeStyle='#c8141c';g.lineWidth=22;g.stroke();text(g,'40',170,120,'#1844a8')};
  [[limit,30,1],[curve,90,-1],[curve,180,1],[limit,250,-1],[curve,330,1],[stop,560,1],[curve,450,-1]].forEach(s=>sign(...s));
  // pórtico com semáforo
  const gantry=new THREE.Group(),[gx,gy,gz,,ga]=at(2,0,0);gantry.position.set(gx,gy,gz);gantry.rotation.y=ga+Math.PI;scene.add(gantry);
  const part=(w,h,d,x,y,m=steel)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,0);o.castShadow=true;gantry.add(o)};
  for(const k of [-1,1])part(.45,7,.45,k*(HALF+1),3.5);part(HALF*2+2.5,.45,.45,0,6.8);part(3.6,1.3,.4,0,5.9,mat('#14161c'));
  const lamps=['#ff1a1a','#ffb400','#19e65a'].map((color,k)=>{const m=mat('#111',{emissive:color,emissiveIntensity:.04}),o=new THREE.Mesh(new THREE.CircleGeometry(.4,24),m);o.position.set((k-1)*1.1,5.9,.21);gantry.add(o);return m});
  return {quality:q=>{for(const o of grass)o.visible=q>0;for(const o of trees)o.castShadow=q>1},light:k=>lamps.forEach((m,i)=>m.emissiveIntensity=i===k?3:.04)};
}
