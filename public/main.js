import * as THREE from 'three';
import {GLTFLoader} from '/three/examples/jsm/loaders/GLTFLoader.js';
import {buildScenery,road,H} from './scenery.js';
import {newDrift,driftStep} from './drift.js';
import {showHud,updateHud} from './hud.js';
import {beep,countdown,showResults,hideResults,fmt as tempo} from './race.js';
import {spawn,step,DT,CARS} from './physics.js';
import {pts,heading} from './track.js';
const $=i=>document.getElementById(i),sock=window.io?window.io({transports:['websocket','polling']}):{on(){},emit(){},connected:false}; // o modo solo não depende disto
const R=new THREE.WebGLRenderer({antialias:true});R.toneMapping=THREE.ACESFilmicToneMapping;R.shadowMap.enabled=true;document.body.prepend(R.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(68,1,.08,1500);
const resize=()=>{const q=+$('quality').value;R.setPixelRatio(Math.min(devicePixelRatio,[.75,1,2][q]));R.setSize(innerWidth,innerHeight);sun.castShadow=q>0;sun.shadow.mapSize.set(q>1?4096:2048,q>1?4096:2048);sun.shadow.map?.dispose();sun.shadow.map=null;cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};
const sky=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
  vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;void main(){gl_FragColor=vec4(mix(vec3(.93,.8,.72),vec3(.14,.34,.68),pow(max(d.y,0.),.5)),1.);}'}));
scene.fog=new THREE.Fog('#b9b4bd',140,1500);sky.material.fog=false;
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
const scenery=buildScenery(scene);
const applyQuality=()=>{resize();scenery.quality(+$('quality').value)};$('quality').onchange=applyQuality;applyQuality();

// carros modelados no Blender (tools/cars.py)
const dash=document.createElement('canvas');dash.width=512;dash.height=192;const dg=dash.getContext('2d'),dashT=new THREE.CanvasTexture(dash);dashT.colorSpace=THREE.SRGBColorSpace;dashT.flipY=false;
const loader=new GLTFLoader(),models={};
const FILES={raijin:'r34',kaze:'kaze',supra:'supra',mustang:'mustang',charger:'charger'};
const NAMES={raijin:'Skyline R34 GT-R',supra:'Toyota Supra MK4',kaze:'Kaze',mustang:'Mustang SVT Cobra R',charger:'Dodge Charger R/T 1970'};
const asked=new Set(),load=t=>{if(!asked.has(t)){asked.add(t);loader.load(`models/${FILES[t]}.glb`,m=>models[t]=m.scene,undefined,()=>(asked.delete(t),say('Falha ao carregar o modelo '+FILES[t])));}};
function makeCar(type){
  if(!models[type])return load(type);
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
const skid=new THREE.InstancedMesh(new THREE.PlaneGeometry(.24,.6).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#08080a',transparent:true,opacity:.7,depthWrite:false}),8000);
skid.count=0;skid.frustumCulled=false;scene.add(skid);let sk=0;const dummy=new THREE.Object3D();
const smoke=Array.from({length:90},()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.25,8,6),new THREE.MeshBasicMaterial({color:'#ddd',transparent:true,opacity:0,depthWrite:false}));scene.add(m);return m});let sm=0;
function draw(o,s,dt){
  const [gy,gp]=road(s.x,s.z,s.a);o.g.position.set(s.x,gy+.02,s.z);o.g.rotation.order='YXZ';o.g.rotation.set(gp,s.a,0);o.body.position.y=s.h;o.body.rotation.set(s.p*1.6,0,s.q*1.6); // movimento da suspensão mais visível
  o.wheels.forEach((w,i)=>{
    w.hub.rotation.y=i<2?s.st*(s.lk??0):0;w.spin.rotation.x+=s.om[i]*dt;
    if(s.slip[i]>1.2&&Math.hypot(s.u,s.v)>3){
      w.hub.getWorldPosition(dummy.position);dummy.position.y=road(s.x,s.z,s.a)[0]+.06;dummy.rotation.y=s.a+Math.atan2(s.v,Math.max(Math.abs(s.u),1));dummy.updateMatrix();
      skid.setMatrixAt(sk++%8000,dummy.matrix);skid.count=Math.min(sk,8000);skid.instanceMatrix.needsUpdate=true;
      if(s.slip[i]>1.3&&i>1){const p=smoke[sm++%90];p.position.copy(dummy.position).y+=.2;p.material.opacity=.35;p.scale.setScalar(1)}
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
sock.on('room',r=>{r.players.forEach(p=>load(p.car));$('start').hidden=sess?.slot!==0;$('start').disabled=r.players.length<2;say(`Sala ${r.code} (${r.laps} voltas)\n`+r.players.map(p=>`Jogador ${p.slot+1}: ${NAMES[p.car]}${p.online?'':' (reconectando)'}`).join('\n'))});
sock.on('connect',()=>sess&&sock.emit('rejoin',sess,r=>r.error&&location.reload()));
setInterval(()=>{const t=performance.now();sock.connected&&sock.emit('ping2',()=>rtt=performance.now()-t)},1000);
sock.on('go',()=>begin());
function begin(){
  finished=false;camA=null;hideResults();$('menu').hidden=true;
  drift=newDrift();showHud(true);
  Object.values(cars).forEach(drop);cars={};me=snap=null;pending=[];seq=0;up=dn=rev=res=0;off.x=off.z=0;racing=true;skid.count=sk=0;$('menu').hidden=true;
  audio??=makeAudio();audio.c.resume();
  if(show){drop(show);show=null}lapStart=0;lastCp=1;lastLap=null;$('pause').hidden=true;paused=false;
}
sock.on('snap',m=>{
  snap=m;at=performance.now();
  for(const c of m.cars){
    cars[c.slot]??=makeCar(c.s.type);
    if(c.slot===mySlot()){ // reconciliação: parte do estado do servidor e repete o que ainda não foi confirmado
      pending=pending.filter(p=>p.seq>m.ack);const old=me;me=structuredClone(c.s);
      for(const p of pending)step(me,m.t<0?{...p.in,gas:0,brake:1}:p.in);
      // erro de predição: corrige suavemente em vez de saltar
      if(old){off.x+=old.x-me.x;off.z+=old.z-me.z;window.__gear=me.gear;window.__u=me.u;window.__remote=m.cars.find(c=>c.slot!==mySlot())?.s;window.__err=Math.hypot(old.x-me.x,old.z-me.z);if(Math.hypot(off.x,off.z)>4)off.x=off.z=0}
    }
  }
});
sock.on('results',r=>{
  if(!me)return;if(!finished)finish();racing=false;
  if(r.reason)return showResults({title:'CORRIDA ENCERRADA',message:r.reason,rows:[],buttons:[['Voltar ao menu',toMenu]]});
  const pos=r.list.findIndex(x=>x.slot===mySlot()),mine=r.list[pos],win=pos===0&&mine.time!=null,host=sess.slot===0;
  showResults({title:win?'VITÓRIA!':'CORRIDA FINALIZADA!',win,message:win?'':'Não foi dessa vez. Peça a revanche!',
    rows:[['Posição final',`${pos+1}º`],['Tempo total',tempo(mine.time)],['Melhor volta',mine.best==null?'–':tempo(mine.best)],['Pontos de drift',mine.drift],['Recorde de drift',record],['Veículo',NAMES[mine.car]],
      ...r.list.map((x,i)=>[`${i+1}º ${x.slot===mySlot()?'Você':'Adversário'} (${NAMES[x.car]})`,`${tempo(x.time)} · ${x.drift} pts`])],
    buttons:[...(host?[['Correr novamente',()=>sock.emit('start')]]:[]),[host?'Voltar ao menu':'Voltar à sala (aguardar anfitrião)',toMenu]]});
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
  // R34: somente trechos gravados (tools/audio.py). Sem os arquivos, o motor fica mudo.
  const rb={loops:[],lift:null,gas:0,liftAt:0},bus=c.createGain();bus.connect(out);
  (async()=>{
    const get=async f=>{const r=await fetch('audio/r34/'+f);if(!r.ok)throw 0;return r};
    const man=await (await get('manifest.json')).json(),load=async f=>c.decodeAudioData(await (await get(f)).arrayBuffer());
    const bufs=await Promise.all(man.loops.map(l=>load(l.file)));rb.lift=await load(man.lift);
    rb.loops=man.loops.map((l,i)=>{const s=c.createBufferSource(),g=gain(bus);s.buffer=bufs[i];s.loop=true;s.connect(g);s.start();return {rpm:l.rpm,s,g}});
  })().catch(()=>console.warn('Gravações do RB26 ausentes: motor do R34 sem som.'));
  // som sintetizado do R34 (código enviado pelo jogador): 2 osciladores + assobio de turbo
  const filtro=c.createBiquadFilter();filtro.type='lowpass';filtro.frequency.value=900;filtro.Q.value=8;
  const motorGain=gain(),turboGain=gain();filtro.connect(motorGain);
  const osc=(type,f,to_)=>{const o=c.createOscillator();o.type=type;o.frequency.value=f;o.connect(to_);o.start();return o};
  const motor1=osc('sawtooth',55,filtro),motor2=osc('square',27.5,filtro),turbo=osc('sine',2000,turboGain);
  function somSintetizado(rpm,acelerando,ligado){
    const t=c.currentTime,freq=30+(rpm/8000)*220;
    motor1.frequency.setTargetAtTime(freq,t,.05);motor2.frequency.setTargetAtTime(freq/2,t,.05);
    filtro.frequency.setTargetAtTime(acelerando?400+(rpm/8000)*2500:600,t,.1);
    motorGain.gain.setTargetAtTime(ligado?(acelerando?.18:.08):0,t,.1);
    const assobia=ligado&&acelerando&&rpm>3000;
    if(assobia)turbo.frequency.setTargetAtTime(2000+(rpm-3000)*.8,t,.1);
    turboGain.gain.setTargetAtTime(assobia?.015:0,t,.2);
  }
  return {c,rb,motorGain,set(rpm,gas,slip,speed,on,reverse,type){
    const r34=type==='raijin',L=rb.loops,sintetico=$('r34snd').value==='synth'||!L.length;
    somSintetizado(rpm,gas>.1,on&&r34&&sintetico);
    L.forEach((l,i)=>{ // cruza os dois loops vizinhos conforme o RPM
      const other=rpm<l.rpm?L[i-1]:L[i+1];
      let w=!other?1:Math.max(0,1-Math.abs(Math.log(rpm/l.rpm)/Math.log(other.rpm/l.rpm)));
      to(l.g.gain,on&&r34&&!sintetico?Math.sin(w*Math.PI/2)*(.45+.55*gas):0);
      to(l.s.playbackRate,Math.min(2,Math.max(.6,rpm/l.rpm)));
    });
    if(on&&r34&&!sintetico&&rb.lift&&rb.gas>.6&&gas<.1&&rpm>4000&&c.currentTime-rb.liftAt>2){
      const s=c.createBufferSource(),g=c.createGain();s.buffer=rb.lift;g.gain.value=.5;s.connect(g).connect(out);s.start();rb.liftAt=c.currentTime}
    rb.gas=gas;
    const synth=on&&!r34;
    to(wo.frequency,120+speed*95);to(whine.gain,synth&&reverse&&speed>.3?.07:0);
    for(const o of oscs)to(o.frequency,Math.max(10,rpm/60)); // harmônico 3 = frequência de explosão
    to(lp.frequency,300+rpm*.35+gas*1800);to(eg.gain,synth?.12+gas*.16:0);to(intake.gain,synth?gas*rpm/60000:0);
    to(tire.gain,on&&speed>4?Math.min(.5,Math.max(0,slip-.9)*.35):0);to(wind.gain,on?Math.min(.3,speed*speed*.00007):0);
  }};
}

// menu e modo solo (independente do servidor)
let solo=null,paused=false,show=null,lapStart=0,lastCp=1,lastLap=null;
const mySlot=()=>sess?.slot??0;
const bestKey=()=>'jdm-best-'+$('car').value,best=()=>{try{return +sessionStorage.getItem(bestKey())||null}catch{return null}};
const panel=id=>{for(const p of ['pMulti','pGarage','pConfig'])$(p).hidden=p!==id};
$('mMulti').onclick=()=>panel('pMulti');$('mGarage').onclick=()=>panel('pGarage');$('mConfig').onclick=()=>panel('pConfig');
$('car').onchange=()=>{if(show){drop(show);show=null}};
function startSolo(){
  if(sess)return say('Você está em uma sala. Recarregue a página para jogar solo.');
  if(!models[$('car').value]){load($('car').value);say('Carregando o carro…');return setTimeout(startSolo,300)}
  begin();me=spawn($('car').value,0);cars[0]=makeCar(me.type);solo={t:-6,cp:1,laps:+$('laps').value};snap={t:-6,laps:solo.laps,cars:[{slot:0,cp:1,s:me}]};
}
$('mSolo').onclick=startSolo;$('restart').onclick=startSolo;$('quit').onclick=()=>location.reload();
const pause=v=>{paused=v;$('pause').hidden=!v;$('restart').hidden=!solo};
$('resume').onclick=()=>pause(false);
function soloStep(i){
  solo.t+=DT;step(me,solo.t<0?{...i,gas:0,brake:1}:i);
  if((me.i*4/600|0)===solo.cp%4)solo.cp++;
  snap={t:solo.t,laps:solo.laps,cars:[{slot:0,cp:solo.cp,s:me}]};
  if((solo.cp-1)/4>=solo.laps){trackLap(solo.cp);finish();soloResults()}
}
function trackLap(cp){
  if(cp!==lastCp&&(cp-1)%4===0&&cp>1){lastLap=snap.t-lapStart;lapStart=snap.t;if(!best()||lastLap<best())try{sessionStorage.setItem(bestKey(),lastLap)}catch{}}
  lastCp=cp;
}

// drift e recordes (guardados no navegador; cada jogador calcula só o próprio carro)
let drift=newDrift(),driftEvent=null,record=0,history=[];
try{history=JSON.parse(localStorage.getItem('jdm-drift-top'))||[];record=history[0]||0}catch{}
function driftTick(){
  if(!me||!snap||snap.t<0||!racing)return;
  driftStep(drift,me,DT);const e=drift.event;if(!e)return;driftEvent=e;
  if(e.type==='bank')saveScore(e.points);
}
function saveScore(p){if(!p)return;history=[...history,p].sort((a,b)=>b-a).slice(0,5);record=history[0];try{localStorage.setItem('jdm-drift-top',JSON.stringify(history))}catch{}}

// encerramento
let finished=false,finishAt=0,camA=null;
function finish(){
  finished=true;finishAt=performance.now();saveScore(drift.combo|0);drift.total+=drift.combo|0;drift.combo=0;showHud(false);$('lights').hidden=true;
  if(!solo)sock.emit('score',drift.total);
}
function soloResults(){
  racing=false;audio.set(0,0,0,0,false);
  const key=`jdm-total-${me.type}-${solo.laps}`;let old=0;try{old=+localStorage.getItem(key)||0}catch{}
  const win=!old||solo.t<old;if(win)try{localStorage.setItem(key,solo.t)}catch{}
  showResults({title:win?'VITÓRIA!':'CORRIDA FINALIZADA!',win,message:win?'Novo recorde pessoal!':`Faltaram ${(solo.t-old).toFixed(2)} s para o seu recorde.`,
    rows:[['Posição final','1º (solo)'],['Tempo total',tempo(solo.t)],['Melhor volta',tempo(best())],['Pontos de drift',drift.total],['Recorde pessoal',tempo(win?solo.t:old)],['Veículo',NAMES[me.type]]],
    buttons:[['Correr novamente',startSolo],['Voltar ao menu',toMenu]]});
}
function toMenu(){
  if(solo)return location.reload();
  hideResults();Object.values(cars).forEach(drop);cars={};me=snap=null;$('menu').hidden=false;$('hud').textContent='';
}

const drop=c=>{scene.remove(c.g);for(const m of [...c.glass.map(g=>g[0]),...c.lights.brakelight,...c.lights.reverselight])m.dispose()};

// controles
const K={};let rev=0,res=0,up=0,dn=0,auto=true,prev=[],tele=false;const look={y:0,p:-.3},free=new THREE.Vector3();
onkeydown=e=>{
  K[e.code]=true;if(e.repeat)return;
  if(e.code=='Escape'&&me)pause(!paused);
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
let fps=60,last=performance.now(),acc=0,input0={gas:0,brake:0};
R.setAnimationLoop(now=>{
  if(now>last)fps+=(1000/(now-last)-fps)*.05;const dt=Math.min(.1,(now-last)/1000);last=now;acc+=dt;
  while(acc>=DT){acc-=DT;if(solo){if(racing&&!paused&&!finished){soloStep(input0=input());driftTick()}}else if(racing&&me&&!finished&&sock.connected){const i=input0=input(),m={seq:++seq,in:i};pending.push(m);if(pending.length>120)pending.shift();sock.emit('input',m);step(me,snap.t<0?{...i,gas:0,brake:1}:i);driftTick()}}
  for(const p of smoke){p.material.opacity=Math.max(0,p.material.opacity-dt*.4);p.scale.addScalar(dt*2.5)}
  if(!me){ // vitrine cinematográfica
    show??=makeCar($('car').value)??null;
    const [x,z]=pts[24],y=H(24),a=heading(24),t=now*.00012;
    if(show){show.g.position.set(x,y+.03,z);show.g.rotation.y=a+.5;if(show.interior)show.interior.visible=false}
    cam.position.set(x+Math.sin(t)*7,y+1.5+Math.sin(t*1.7)*.4,z+Math.cos(t)*7);cam.lookAt(x,y+.6,z);
    cam.setViewOffset(innerWidth,innerHeight,-innerWidth*.16,0,innerWidth,innerHeight);
    sun.position.set(x+30,y+45,z+20);sun.target.position.set(x,y,z);return R.render(scene,cam)}
  if(cam.view?.enabled)cam.clearViewOffset();
  for(const c of snap.cars){
    const o=cars[c.slot];if(!o)continue;
    if(c.slot===mySlot()){const d=Math.exp(-10*dt);off.x*=d;off.z*=d;draw(o,{...me,x:me.x+off.x,z:me.z+off.z},dt);continue}
    // interpola o adversário no relógio do servidor, um pouco no passado, para não tremer
    const at_=o.buf??=[];if(at_.at(-1)?.t!==snap.t){if(at_.at(-1)?.t>snap.t)at_.length=0;at_.push({t:snap.t,s:c.s});if(at_.length>20)at_.shift()}
    const latest=snap.t+(now-at)/1000-.085;o.clock=o.clock==null||Math.abs(o.clock-latest)>.25?latest:o.clock+dt+(latest-o.clock-dt)*.06;
    let k=at_.findIndex(e=>e.t>o.clock);if(k<0)k=at_.length-1;const A=at_[Math.max(0,k-1)],B=at_[k],span=B.t-A.t||1,f=Math.max(0,Math.min(1+.1/span,(o.clock-A.t)/span));
    const lerp=(p,q)=>p+(q-p)*f,turn=Math.atan2(Math.sin(B.s.a-A.s.a),Math.cos(B.s.a-A.s.a));
    draw(o,{...B.s,x:lerp(A.s.x,B.s.x),z:lerp(A.s.z,B.s.z),a:A.s.a+turn*f,h:lerp(A.s.h,B.s.h),p:lerp(A.s.p,B.s.p),q:lerp(A.s.q,B.s.q)},dt);
  }
  const mine=cars[mySlot()];if(!mine)return;const f=new THREE.Vector3(Math.sin(me.a),0,Math.cos(me.a)),pos=mine.g.position.clone();
    if(view===0){cam.position.copy(mine.body.localToWorld(new THREE.Vector3(...CARS[me.type].eye)));cam.lookAt(mine.body.localToWorld(new THREE.Vector3(CARS[me.type].eye[0],.82,4)))}
  else if(view===1){cam.position.copy(mine.body.localToWorld(new THREE.Vector3(0,1.15,.9)));cam.lookAt(pos.clone().addScaledVector(f,20).setY(pos.y+.6))}
  else if(view===2){camA??=me.a;const drive=me.a+(me.u>4?Math.atan2(me.v,me.u)*.5:0);camA+=Math.atan2(Math.sin(drive-camA),Math.cos(drive-camA))*(1-Math.exp(-5*dt));
    cam.position.lerp(pos.clone().add(new THREE.Vector3(Math.sin(camA),0,Math.cos(camA)).multiplyScalar(-6.6-Math.abs(me.u)*.012)).setY(pos.y+2.4),1-Math.exp(-9*dt));cam.lookAt(pos.clone().addScaledVector(f,5).setY(pos.y+.8))}
  else{const d=new THREE.Vector3(Math.sin(look.y)*Math.cos(look.p),Math.sin(look.p),Math.cos(look.y)*Math.cos(look.p)),side=new THREE.Vector3(-d.z,0,d.x).normalize(),m=((K.KeyI?1:0)-(K.KeyK?1:0))*30*dt;
    free.addScaledVector(d,m).addScaledVector(side,((K.KeyL?1:0)-(K.KeyJ?1:0))*30*dt);cam.position.copy(free);cam.lookAt(free.clone().add(d))}
  // apresentação da largada e giro cinematográfico na chegada
  const cine=finished||snap.t<-3;
  if(cine){const e=finished?(now-finishAt)/1000:snap.t+6,ang=me.a+(finished?2.4+e*.28:-.9+e*.55),d=finished?Math.max(4.6,9-e*2):9-e*.9;
    cam.position.lerp(new THREE.Vector3(pos.x+Math.sin(ang)*d,pos.y+(finished?1.3:2.4),pos.z+Math.cos(ang)*d),1-Math.exp(-4*dt));cam.lookAt(pos.x,pos.y+.6,pos.z)}
  // cockpit: mostra o interior e clareia os vidros só para quem está dentro
  for(const o of Object.values(cars)){const inside=o===mine&&view===0&&!cine;if(o.interior)o.interior.visible=inside;for(const [m,a] of o.glass)m.opacity=inside?.07:a}
  window.__cars=cars;window.__slot=mySlot();
  sun.position.copy(pos).add(new THREE.Vector3(40,70,25));sun.target.position.copy(pos);
  const rpm=me.we*30/Math.PI,gear=me.gear<0?'R':me.gear||'N',kmh=Math.abs(me.u)*3.6|0;
  dg.fillStyle='#05070c';dg.fillRect(0,0,512,192);dg.textAlign='center';dg.lineWidth=4;
  for(const [x,v,max,div,label] of [[96,rpm,9000,1000,'x1000'],[416,kmh,300,50,'km/h']]){
    const ang=t=>Math.PI*(.75+1.5*t);dg.strokeStyle='#789';dg.beginPath();dg.arc(x,96,82,ang(0),ang(1));dg.stroke();dg.fillStyle='#fff';dg.font='16px system-ui';
    for(let n=0;n<=max;n+=div){const a=ang(n/max);dg.fillText(div>100?n/1000:n,x+Math.cos(a)*62,101+Math.sin(a)*62)}
    dg.fillText(label,x,150);dg.strokeStyle='#f43';dg.beginPath();dg.moveTo(x,96);const a=ang(Math.min(1,v/max));dg.lineTo(x+Math.cos(a)*76,96+Math.sin(a)*76);dg.stroke();
  }
  dg.fillStyle='#fd4';dg.font='bold 72px system-ui';dg.fillText(gear,256,100);dg.font='18px system-ui';dg.fillText('pneus '+me.T.map(t=>t|0).join(' '),256,160);dashT.needsUpdate=true;
  audio.set(rpm,input0.gas,Math.max(...me.slip),Math.abs(me.u),racing,me.gear<0,me.type);window.__audio=audio;
  const cp=snap.cars.find(c=>c.slot===mySlot()).cp,other=snap.cars.find(c=>c.slot!==mySlot());
  $('hud').textContent=`${solo?'':`ping ${rtt|0} ms  `}${fps|0} FPS  ${auto?'automático':'manual'}`+(tele?`\ncarga N ${me.Fz.map(n=>n|0).join(' ')}\nescorregamento ${me.slip.map(n=>n.toFixed(2)).join(' ')}`:'');
  const t=snap.t,lamp=t<0?0:t<2?2:-1;scenery.light(lamp);countdown(racing&&!finished?t:null);
  const mineSnap=snap.cars.find(c=>c.slot===mySlot());if(!solo&&!finished&&mineSnap.time!=null)finish();
  $('lights').hidden=lamp<0||!racing||finished;[...$('lights').children].forEach((e,i)=>e.style.background=i===lamp?['#f22','#fb0','#2e6'][i]:'#252830');
  if(racing&&!finished){showHud(t>=-3);trackLap(cp);
    drift.event=driftEvent;driftEvent=null;
    updateHud({car:me,other:solo?null:other?.s,kmh:Math.hypot(me.u,me.v)*3.6,rpm,max:CARS[me.type].max,gear,d:drift,record,dt,
      info:{lap:Math.min(snap.laps,((cp-1)/4|0)+1),laps:snap.laps,pos:solo?0:(!other||cp>=other.cp?1:2),cur:Math.max(0,t-lapStart),best:best()}});
  }
  R.render(scene,cam);window.__drift=drift;window.__info={t,x:me.x,z:me.z,u:me.u,calls:R.info.render.calls,tris:R.info.render.triangles};
});
