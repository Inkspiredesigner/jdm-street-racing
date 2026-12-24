import * as THREE from 'three';
import {GLTFLoader} from '/three/examples/jsm/loaders/GLTFLoader.js';
import {spawn,step,DT,CARS} from './physics.js';
import {pts,N,HALF,heading,nearest} from './track.js';
const $=i=>document.getElementById(i),sock=io();
const R=new THREE.WebGLRenderer({antialias:true});R.toneMapping=THREE.ACESFilmicToneMapping;R.shadowMap.enabled=true;document.body.prepend(R.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(68,1,.08,1500);
const resize=()=>{const q=+$('quality').value;R.setPixelRatio(Math.min(devicePixelRatio,[.75,1,2][q]));R.setSize(innerWidth,innerHeight);sun.castShadow=q>0;sun.shadow.mapSize.set(q>1?4096:2048,q>1?4096:2048);sun.shadow.map?.dispose();sun.shadow.map=null;cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};
const sky=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
  vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;void main(){gl_FragColor=vec4(mix(vec3(.75,.82,.9),vec3(.08,.25,.6),pow(max(d.y,0.),.5)),1.);}'}));
const envScene=new THREE.Scene();envScene.add(sky.clone());scene.environment=new THREE.PMREMGenerator(R).fromScene(envScene,0,.1,1000).texture;scene.add(sky);
const sun=new THREE.DirectionalLight('#fff1d8',2.6);Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,far:200});sun.shadow.bias=-.0003;scene.add(sun,sun.target);
onresize=$('quality').onchange=resize;resize();
const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.6,...o});
function noise(base,amp,rep){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  for(let x=0;x<256;x+=2)for(let y=0;y<256;y+=2){const v=(Math.random()-.5)*amp;g.fillStyle=`rgb(${base.map(b=>b+v|0)})`;g.fillRect(x,y,2,2)}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);t.colorSpace=THREE.SRGBColorSpace;return t;
}
const add=(m,x,y,z,p=scene)=>{m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m};
const box=(w,h,d,m,x,y,z,p)=>add(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m),x,y,z,p);
const ground=add(new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),mat('#fff',{map:noise([70,105,50],50,[200,200])})),60,-.03,20);ground.rotation.x=-Math.PI/2;
// asfalto como faixa contínua com textura e relevo
function ribbon(from,to,y,m){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<=N;i++){const [x,z]=pts[i%N],a=heading(i%N);for(const o of [from,to]){pos.push(x+Math.cos(a)*o,y,z-Math.sin(a)*o);uv.push(o/6,i/5)}if(i<N){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  m.side=THREE.DoubleSide;add(new THREE.Mesh(g,m),0,0,0).castShadow=false;
}
const asphalt=noise([65,66,70],45,[1,1]);
ribbon(-HALF,HALF,0,mat('#fff',{map:asphalt,bumpMap:asphalt,bumpScale:.6,roughness:.85}));
for(const s of [-1,1])ribbon(s*(HALF-.35),s*HALF,.01,mat('#eee'));
const gravel=noise([168,148,112],70,[1,1]);
for(const k of [-1,1]){
  ribbon(k*HALF,k*(HALF+4),-.01,mat('#fff',{map:gravel,roughness:1}));
  const rail=[];for(let i=0;i<=N;i+=2){const [x,z]=pts[i%N],a=heading(i%N),o=k*(HALF+5.1);rail.push(new THREE.Vector3(x+Math.cos(a)*o,.6,z-Math.sin(a)*o))}
  for(const y of [-.15,.2]){const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail),600,.09,6),mat('#b9c0c8',{metalness:.9,roughness:.35}));add(m,0,y,0)}
}
const inst=(geo,m,list)=>{const o=new THREE.InstancedMesh(geo,m,list.length),d=new THREE.Object3D();list.forEach(([x,y,z,a],i)=>{d.position.set(x,y,z);d.rotation.y=a||0;d.updateMatrix();o.setMatrixAt(i,d.matrix)});o.castShadow=o.receiveShadow=true;scene.add(o)};
const at_=(i,o,y)=>{const [x,z]=pts[i],a=heading(i);return [x+Math.cos(a)*o,y,z-Math.sin(a)*o,a]};
const curbs=[[],[]],posts=[],trunks=[],crowns=[],tires=[];
for(let i=0;i<N;i+=2){
  const turn=Math.abs(Math.atan2(Math.sin(heading((i+6)%N)-heading(i)),Math.cos(heading((i+6)%N)-heading(i))));
  if(turn>.08)for(const k of [-1,1]){curbs[i/2%2].push(at_(i,k*(HALF-.1),.025));if(i%4==0)for(let h=0;h<3;h++)tires.push(at_(i,k*(HALF+5.7),.15+h*.28))}
  if(i%10==0){const p=at_(i,(HALF+14+i%7*3)*(i%20?1:-1),1);if(nearest(p[0],p[2]).d>HALF+9){trunks.push(p);crowns.push([p[0],4.5,p[2]])}}
  if(i%40==0)posts.push(at_(i,HALF+6,4));
}
const curbGeo=new THREE.BoxGeometry(.8,.04,N/600*4.2);
inst(curbGeo,mat('#c8202c'),curbs[0]);inst(curbGeo,mat('#eee'),curbs[1]);
inst(new THREE.CylinderGeometry(.45,.45,.26,14),mat('#111',{roughness:1}),tires);
inst(new THREE.CylinderGeometry(.25,.35,2.4,8),mat('#53402c'),trunks);inst(new THREE.IcosahedronGeometry(2.6,1),mat('#2b5e33',{roughness:1,flatShading:true}),crowns);
inst(new THREE.CylinderGeometry(.12,.18,8,8),mat('#99a',{metalness:.8}),posts);inst(new THREE.BoxGeometry(1.2,.3,.5),mat('#fff',{emissive:'#fff6d8',emissiveIntensity:2}),posts.map(p=>[p[0],8,p[2],p[3]]));
// boxes, arquibancada e pórtico de largada
const concrete=mat('#c9ccd2'),dark_=mat('#20242c'),glass_=mat('#6fa8c8',{metalness:.9,roughness:.08});
for(let k=0;k<12;k++){const z=18+k*6;box(8,4,5.8,concrete,HALF+12,2,z);box(.1,2.6,4.6,dark_,HALF+7.95,1.3,z);box(8.4,1.6,5.9,glass_,HALF+12,4.8,z);box(10,.25,6,concrete,HALF+11.4,5.75,z)}
for(let k=0;k<6;k++){box(2,.5+k*.8,70,concrete,-HALF-9-k*2,(.5+k*.8)/2,55);box(1,.35,68,mat(k%2?'#1d4fa0':'#c8202c'),-HALF-9-k*2,.7+k*.8,55)}
for(let z=22;z<=90;z+=17)box(.3,9,.3,dark_,-HALF-21,4.5,z);box(16,.3,72,mat('#e8eaee'),-HALF-15,9,55);
for(const k of [-1,1])box(.5,7,.5,dark_,k*(HALF+1),3.5,3);box(HALF*2+2.5,1,.6,dark_,0,6.8,3);
for(let k=-4;k<=4;k++)box(.45,.45,.2,mat('#f22',{emissive:'#f11',emissiveIntensity:2}),k*1.1,6.8,2.65);
for(let k=0;k<28;k++){const a=k/28*Math.PI*2,h=40+k*37%45;add(new THREE.Mesh(new THREE.ConeGeometry(90,h,7),mat('#40586a',{roughness:1,flatShading:true})),60+Math.cos(a)*520,h/2-4,20+Math.sin(a)*520)}
box(HALF*2,.02,1.5,mat('#fff'),pts[0][0],.02,pts[0][1]).rotation.y=heading(0);

// carros modelados no Blender (tools/cars.py)
const dash=document.createElement('canvas');dash.width=512;dash.height=192;const dg=dash.getContext('2d'),dashT=new THREE.CanvasTexture(dash);dashT.colorSpace=THREE.SRGBColorSpace;dashT.flipY=false;
const loader=new GLTFLoader(),models={};
const FILES={raijin:'r34',kaze:'kaze'};
for(const t in CARS)loader.load(`models/${FILES[t]}.glb`,m=>models[t]=m.scene,undefined,()=>say('Falha ao carregar o modelo '+FILES[t]));
function makeCar(type){
  if(!models[type])return;
  const c=CARS[type],g=new THREE.Group(),body=models[type].clone(true);g.add(body);
  const wheel=body.getObjectByName('wheel'),sw=body.getObjectByName('steering')||new THREE.Group();wheel?.removeFromParent();
  const lights={brakelight:[],reverselight:[]},glass=[],interior=body.getObjectByName('interior');
  body.traverse(o=>{if(!o.isMesh)return;if(o.name.startsWith('cut')){o.visible=false;return}o.castShadow=o.receiveShadow=true;
    if(lights[o.material.name]){const m=o.material=o.material.clone(),brake=m.name==='brakelight';
      if(m.emissive.getHex()===0||FILES[type]==='r34'){m.emissive.set(brake?'#ff1808':'#ffffff');m.emissiveMap=brake?m.map:null}
      lights[m.name].push(m)}
    else if(o.material.name.startsWith('glass_')){o.material=o.material.clone();o.castShadow=false;glass.push([o.material,o.material.opacity])}
    if(o.name==='screen')o.material=new THREE.MeshBasicMaterial({map:dashT,side:THREE.DoubleSide})});
  const wheels=[[c.a,c.w,1,'wheel_fl'],[c.a,-c.w,-1,'wheel_fr'],[-c.b,c.w,1,'wheel_rl'],[-c.b,-c.w,-1,'wheel_rr']].map(([z,x,side,name])=>{
    const hub=new THREE.Group(),spin=new THREE.Group(),own=body.getObjectByName(name);
    let m;
    if(wheel){m=wheel.clone(true);m.position.set(0,0,0);m.scale.x=side;hub.position.set(x,c.R,z)}
    else if(own){g.updateMatrixWorld(true);own.getWorldPosition(hub.position);m=own;m.removeFromParent();m.position.set(0,0,0)}
    if(m){m.traverse(o=>o.castShadow=true);spin.add(m)}
    hub.add(spin);g.add(hub);return {hub,spin};
  });
  scene.add(g);return {g,body,sw,wheels,lights,glass,interior};
}
const skid=new THREE.InstancedMesh(new THREE.PlaneGeometry(.24,.6).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#08080a',transparent:true,opacity:.55,depthWrite:false}),3000);
skid.count=0;skid.frustumCulled=false;scene.add(skid);let sk=0;const dummy=new THREE.Object3D();
const smoke=Array.from({length:60},()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.25,8,6),new THREE.MeshBasicMaterial({color:'#ddd',transparent:true,opacity:0,depthWrite:false}));scene.add(m);return m});let sm=0;
function draw(o,s,dt){
  o.g.position.set(s.x,0,s.z);o.g.rotation.y=s.a;o.body.position.y=s.h;o.body.rotation.set(s.p,0,s.q);
  o.wheels.forEach((w,i)=>{
    w.hub.rotation.y=i<2?s.st*CARS[s.type].lock/(1+Math.abs(s.u)/45):0;w.spin.rotation.x+=s.om[i]*dt;
    if(s.slip[i]>1.2&&Math.hypot(s.u,s.v)>3){
      w.hub.getWorldPosition(dummy.position);dummy.position.y=.015;dummy.rotation.y=s.a+Math.atan2(s.v,Math.max(Math.abs(s.u),1));dummy.updateMatrix();
      skid.setMatrixAt(sk++%3000,dummy.matrix);skid.count=Math.min(sk,3000);skid.instanceMatrix.needsUpdate=true;
      if(s.slip[i]>2){const p=smoke[sm++%60];p.position.copy(dummy.position).y=.2;p.material.opacity=.35;p.scale.setScalar(1)}
    }
  });
  o.sw.rotation.z=-s.st*4;
  for(const m of o.lights.brakelight)m.emissiveIntensity=s.bk>.05?3:.15;
  for(const m of o.lights.reverselight)m.emissiveIntensity=s.gear<0?3:0;
}

// rede
const off={x:0,z:0};let sess,racing=false,me,cars={},pending=[],seq=0,view=0,snap,at=0,rtt=0,audio;
const say=t=>$('info').textContent=t;
const entered=r=>{if(r.error)return say(r.error);sess=r};
$('create').onclick=()=>sock.emit('create',{car:$('car').value,laps:+$('laps').value},entered);
$('join').onclick=()=>sock.emit('join',{car:$('car').value,code:$('code').value.trim()},entered);
$('start').onclick=()=>sock.emit('start');
sock.on('room',r=>{$('start').hidden=sess?.slot!==0;$('start').disabled=r.players.length<2;say(`Sala ${r.code} (${r.laps} voltas)\n`+r.players.map(p=>`Jogador ${p.slot+1}: ${p.car==='raijin'?'Skyline R34':'Kaze'}${p.online?'':' (reconectando)'}`).join('\n'))});
sock.on('connect',()=>sess&&sock.emit('rejoin',sess,r=>r.error&&location.reload()));
setInterval(()=>{const t=performance.now();sock.connected&&sock.emit('ping2',()=>rtt=performance.now()-t)},1000);
sock.on('go',()=>{
  Object.values(cars).forEach(c=>scene.remove(c.g));cars={};me=snap=null;pending=[];seq=0;up=dn=rev=res=0;off.x=off.z=0;racing=true;skid.count=sk=0;$('menu').hidden=true;
  audio??=makeAudio();audio.c.resume();
});
sock.on('snap',m=>{
  snap=m;at=performance.now();
  for(const c of m.cars){
    cars[c.slot]??=makeCar(c.s.type);if(!cars[c.slot])return;
    if(c.slot===sess.slot){ // reconciliação: parte do estado do servidor e repete o que ainda não foi confirmado
      pending=pending.filter(p=>p.seq>m.ack);const old=me;me=structuredClone(c.s);
      for(const p of pending)step(me,m.t<0?{...p.in,gas:0,brake:1}:p.in);
      // erro de predição: corrige suavemente em vez de saltar
      if(old){off.x+=old.x-me.x;off.z+=old.z-me.z;window.__gear=me.gear;window.__u=me.u;window.__remote=m.cars.find(c=>c.slot!==sess.slot)?.s;window.__err=Math.hypot(old.x-me.x,old.z-me.z);if(Math.hypot(off.x,off.z)>4)off.x=off.z=0}
    }
  }
});
sock.on('results',r=>{
  racing=false;$('menu').hidden=false;audio?.set(0,0,0,0,false);
  say(r.reason||r.times.slice().sort((a,b)=>(a.time??1e9)-(b.time??1e9)).map((t,i)=>`${i+1}º Jogador ${t.slot+1}: ${t.time==null?'não terminou':t.time.toFixed(2)+' s'}`).join('\n'));
});

// áudio: ordens de um seis cilindros, ruído de admissão, pneus e vento (síntese, sem gravações)
function makeAudio(){
  const c=new AudioContext(),out=c.createDynamicsCompressor();out.connect(c.destination);
  const buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate);buf.getChannelData(0).forEach((_,i,d)=>d[i]=Math.random()*2-1);
  const gain=(to=out)=>{const g=c.createGain();g.gain.value=0;g.connect(to);return g};
  const filt=(type,f,q,to)=>{const n=c.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n};
  const eg=gain(),lp=filt('lowpass',800,2,eg),sh=c.createWaveShaper();sh.curve=Float32Array.from({length:512},(_,i)=>Math.tanh((i/256-1)*2.5));sh.connect(lp);
  const amps=[0,.5,.35,1,.2,.3,.7,.1,.15,.35,.05,.1,.25],wave=c.createPeriodicWave(Float32Array.from(amps),new Float32Array(amps.length));
  const oscs=[0,7].map(d=>{const o=c.createOscillator();o.setPeriodicWave(wave);o.detune.value=d;o.connect(sh);o.start();return o});
  const noise=(f,q,type)=>{const s=c.createBufferSource(),g=gain();s.buffer=buf;s.loop=true;s.connect(filt(type,f,q,g));s.start();return g};
  const intake=noise(500,1,'bandpass'),tire=noise(1100,9,'bandpass'),wind=noise(350,.5,'lowpass');
  const to=(p,v)=>p.setTargetAtTime(v,c.currentTime,.03);
  const whine=gain(),wo=c.createOscillator();wo.type='triangle';wo.connect(whine);wo.start();
  return {c,set(rpm,gas,slip,speed,on,reverse){
    to(wo.frequency,120+speed*95);to(whine.gain,on&&reverse&&speed>.3?.07:0);
    for(const o of oscs)to(o.frequency,Math.max(10,rpm/60)); // harmônico 3 = frequência de explosão
    to(lp.frequency,300+rpm*.35+gas*1800);to(eg.gain,on?.12+gas*.16:0);to(intake.gain,on?gas*rpm/60000:0);
    to(tire.gain,on&&speed>4?Math.min(.5,Math.max(0,slip-.9)*.35):0);to(wind.gain,on?Math.min(.3,speed*speed*.00007):0);
  }};
}

// controles
const K={};let rev=0,res=0,up=0,dn=0,auto=true,prev=[],tele=false;const look={y:0,p:-.3},free=new THREE.Vector3();
onkeydown=e=>{
  K[e.code]=true;if(e.repeat)return;
  if(e.code=='KeyR')rev++;if(e.code=='Backspace'){e.preventDefault();res++}if(e.code=='KeyE')up++;if(e.code=='KeyQ')dn++;if(e.code=='KeyM')auto=!auto;if(e.code=='KeyT')tele=!tele;
  if(e.code=='KeyC'){view=(view+1)%4;if(view==3)free.copy(cam.position)}
};
onkeyup=e=>K[e.code]=false;
onmousemove=e=>{if(e.buttons&&view==3){look.y-=e.movementX*.004;look.p=Math.max(-1.4,Math.min(1.4,look.p-e.movementY*.004))}};
function input(){
  const g=navigator.getGamepads()[0],b=i=>g?.buttons[i]?.value||0,hit=i=>{const n=b(i)>.5,h=n&&!prev[i];prev[i]=n;return h};
  if(hit(5))up++;if(hit(4))dn++;if(hit(2))rev++;if(hit(8))res++;if(hit(3))view=(view+1)%3;
  const k=(a,c)=>K[a]||K[c]?1:0,x=g?.axes[0]||0;
  return {steer:Math.abs(x)>.08?-x:k('KeyA','ArrowLeft')-k('KeyD','ArrowRight'),gas:Math.max(k('KeyW','ArrowUp'),b(7)),brake:Math.max(k('KeyS','ArrowDown'),b(6)),
    clutch:Math.max(k('ShiftLeft','ShiftRight'),b(1)),hand:!!(K.Space||b(0)>.5),auto,up,dn,rev,res};
}
let last=performance.now(),acc=0,input0={gas:0,brake:0};
R.setAnimationLoop(now=>{
  const dt=Math.min(.1,(now-last)/1000);last=now;acc+=dt;
  while(acc>=DT){acc-=DT;if(racing&&me&&sock.connected){const i=input0=input(),m={seq:++seq,in:i};pending.push(m);if(pending.length>120)pending.shift();sock.emit('input',m);step(me,snap.t<0?{...i,gas:0,brake:1}:i)}}
  for(const p of smoke){p.material.opacity=Math.max(0,p.material.opacity-dt*.4);p.scale.addScalar(dt*2.5)}
  if(!me){cam.position.set(30,18,-40);cam.lookAt(0,0,40);return R.render(scene,cam)}
  for(const c of snap.cars){
    const o=cars[c.slot];
    if(c.slot===sess.slot){const d=Math.exp(-10*dt);off.x*=d;off.z*=d;draw(o,{...me,x:me.x+off.x,z:me.z+off.z},dt);continue}
    // compensação de latência: extrapola pela idade do pacote e suaviza
    const s=c.s,age=Math.min(.2,(now-at+rtt/2)/1000),k=1-Math.exp(-15*dt);
    const x=s.x+(s.u*Math.sin(s.a)+s.v*Math.cos(s.a))*age,z=s.z+(s.u*Math.cos(s.a)-s.v*Math.sin(s.a))*age,a=s.a+s.r*age;
    const v=o.view??={...s,x,z,a};const nx=v.x+(x-v.x)*k,nz=v.z+(z-v.z)*k,na=v.a+(a-v.a)*k;Object.assign(v,s,{x:nx,z:nz,a:na});draw(o,v,dt);
  }
  const mine=cars[sess.slot],f=new THREE.Vector3(Math.sin(me.a),0,Math.cos(me.a)),pos=mine.g.position.clone();
    if(view===0){cam.position.copy(mine.body.localToWorld(new THREE.Vector3(-.4,1.14,-.42)));cam.lookAt(mine.body.localToWorld(new THREE.Vector3(-.4,.82,4)))}
  else if(view===1){cam.position.copy(mine.body.localToWorld(new THREE.Vector3(0,1.15,.9)));cam.lookAt(pos.clone().addScaledVector(f,20).setY(.6))}
  else if(view===2){cam.position.lerp(pos.clone().addScaledVector(f,-7).setY(2.6),1-Math.exp(-7*dt));cam.lookAt(pos.clone().addScaledVector(f,5).setY(.8))}
  else{const d=new THREE.Vector3(Math.sin(look.y)*Math.cos(look.p),Math.sin(look.p),Math.cos(look.y)*Math.cos(look.p)),side=new THREE.Vector3(-d.z,0,d.x).normalize(),m=((K.KeyI?1:0)-(K.KeyK?1:0))*30*dt;
    free.addScaledVector(d,m).addScaledVector(side,((K.KeyL?1:0)-(K.KeyJ?1:0))*30*dt);cam.position.copy(free);cam.lookAt(free.clone().add(d))}
  // cockpit: mostra o interior e clareia os vidros só para quem está dentro
  for(const o of Object.values(cars)){const inside=o===mine&&view===0;if(o.interior)o.interior.visible=inside;for(const [m,a] of o.glass)m.opacity=inside?.07:a}
  window.__cars=cars;window.__slot=sess.slot;
  sun.position.copy(pos).add(new THREE.Vector3(40,70,25));sun.target.position.copy(pos);
  const rpm=me.we*30/Math.PI,gear=me.gear<0?'R':me.gear||'N',kmh=Math.abs(me.u)*3.6|0;
  dg.fillStyle='#05070c';dg.fillRect(0,0,512,192);dg.textAlign='center';dg.lineWidth=4;
  for(const [x,v,max,div,label] of [[96,rpm,9000,1000,'x1000'],[416,kmh,300,50,'km/h']]){
    const ang=t=>Math.PI*(.75+1.5*t);dg.strokeStyle='#789';dg.beginPath();dg.arc(x,96,82,ang(0),ang(1));dg.stroke();dg.fillStyle='#fff';dg.font='16px system-ui';
    for(let n=0;n<=max;n+=div){const a=ang(n/max);dg.fillText(div>100?n/1000:n,x+Math.cos(a)*62,101+Math.sin(a)*62)}
    dg.fillText(label,x,150);dg.strokeStyle='#f43';dg.beginPath();dg.moveTo(x,96);const a=ang(Math.min(1,v/max));dg.lineTo(x+Math.cos(a)*76,96+Math.sin(a)*76);dg.stroke();
  }
  dg.fillStyle='#fd4';dg.font='bold 72px system-ui';dg.fillText(gear,256,100);dg.font='18px system-ui';dg.fillText('pneus '+me.T.map(t=>t|0).join(' '),256,160);dashT.needsUpdate=true;
  audio.set(rpm,input0.gas,Math.max(...me.slip),Math.abs(me.u),racing,me.gear<0);
  const cp=snap.cars.find(c=>c.slot===sess.slot).cp,other=snap.cars.find(c=>c.slot!==sess.slot);
  $('hud').textContent=(snap.t<0?`Largada em ${Math.ceil(-snap.t)}\n`:`Volta ${Math.min(snap.laps,((cp-1)/4|0)+1)}/${snap.laps}  Posição ${!other||cp>=other.cp?1:2}º  ${snap.t.toFixed(1)} s\n`)+`${kmh} km/h  marcha ${gear}  ${rpm|0} rpm  ${auto?'automático':'manual'}  ping ${rtt|0} ms`+(tele?`\ncarga N ${me.Fz.map(n=>n|0).join(' ')}\nescorregamento ${me.slip.map(n=>n.toFixed(2)).join(' ')}`:'');
  R.render(scene,cam);
});
