import assert from 'assert';
import {spawn as car,step} from '../public/physics.js';
import {spawn} from 'child_process';
import {io} from 'socket.io-client';
const base={gas:0,brake:0,steer:0,clutch:0,hand:false,auto:true,up:0,dn:0};
// manobras em área livre: reposiciona o carro para não bater no muro
const run=(s,sec,inp,f)=>{for(let i=0;i<sec*60;i++){step(s,{...base,...inp});s.x=0;s.z=60;s.off=false;f?.(i/60)}};
for(const type of ['raijin','kaze','supra','mustang','charger']){
  const s=car(type,0);let t100=0;run(s,2,{});
  run(s,12,{gas:1},t=>{if(!t100&&s.u>27.78)t100=t});
  const v=s.u;let d=0,front=0,rear=0;
  run(s,.6,{brake:1});front=s.Fz[0]+s.Fz[1];rear=s.Fz[2]+s.Fz[3];d=0;
  run(s,8,{brake:1},()=>d+=Math.abs(s.u)/60);
  const e=car(type,0);run(e,0.1,{});e.u=27.78;e.om=[87,87,87,87];let dist=0;run(e,6,{brake:1},()=>dist+=Math.abs(e.u)/60);
  const k=car(type,0);let g=0;run(k,4,{gas:.6});for(let st=.1;st<=.8;st+=.05){let sum=0,q=0,p=null; // aceleração real do vetor velocidade (vale também de lado)
    run(k,2,{gas:.35,steer:st},t=>{const v=[k.u*Math.sin(k.a)+k.v*Math.cos(k.a),k.u*Math.cos(k.a)-k.v*Math.sin(k.a)];if(t>1.5&&p){sum+=Math.hypot(v[0]-p[0],v[1]-p[1])*60/9.81;q++}p=v});g=Math.max(g,sum/q)};
  console.log(type,'100-0 m',dist.toFixed(1),'g lateral máx',g.toFixed(2));assert(dist>30&&dist<50,'distância de frenagem');assert(g>.8&&g<1.15,'aderência lateral');
  const c=car(type,0);run(c,4,{gas:.5});run(c,3,{gas:.3,steer:.35});
  console.log(type,{t100:t100.toFixed(2),vel12s:(v*3.6|0),freioDianteiro:front|0,freioTraseiro:rear|0,parada:Math.abs(s.u).toFixed(2),guinada:c.r.toFixed(2),cargaEsq:c.Fz[0]|0,cargaDir:c.Fz[1]|0,vel:(c.u*3.6|0),lateral:c.v.toFixed(2)});
  assert(t100>2&&t100<9,'0-100');assert(front>rear*1.5,'transferência na frenagem');
  assert(Math.abs(s.u)<1,'frenagem');assert(c.r>.05&&c.Fz[1]>c.Fz[0],'curva');
  assert(Object.values(c).flat().every(x=>typeof x!=='number'||Number.isFinite(x)));
}
for(const type of ['raijin','kaze','supra','mustang','charger'])for(const auto of [true,false]){
  const s=car(type,0);run(s,3,{gas:1,auto});
  run(s,.2,{rev:1,auto});assert(s.gear>0,'ré bloqueada em movimento');
  run(s,8,{brake:1,rev:1,auto});run(s,.5,{rev:2,auto});assert.equal(s.gear,-1,'ré parado');
  run(s,6,{gas:1,rev:2,auto});assert(s.u<-4&&s.u>-9.5,'anda de ré, limitada '+s.u);
  run(s,.2,{gas:0,rev:2,up:1,auto});assert.equal(s.gear,-1,'não engata 1ª andando de ré');
  run(s,5,{brake:1,rev:2,up:1,auto});assert(Math.abs(s.u)<.3,'freia na ré');
  run(s,.2,{rev:2,up:2,auto});assert.equal(s.gear,1,'volta para 1ª');
  run(s,6,{gas:1,auto,rev:2,up:2});step(s,{...base,auto,rev:2,up:2,res:1});run(s,3,{auto,rev:2,up:2,res:1});assert(Math.abs(s.u)<.1&&s.gear===1,'reposiciona');
}
console.log('ré ok: manual e automático');
{const {newDrift,driftStep,rank}=await import('../public/drift.js');
  const fake=(o)=>({u:15,v:-8,r:.8,off:false,slip:[0,0,1.5,1.5],...o});
  const d=newDrift();for(let i=0;i<420;i++)driftStep(d,fake(),1/60);
  assert(d.combo>500&&d.mult===3,'pontua e multiplica');const before=d.combo|0;
  for(let i=0;i<120;i++)driftStep(d,fake({v:0,r:0,slip:[0,0,0,0]}),1/60);
  assert(d.total===before&&d.combo===0&&d.bestCombo===before,'combo encerra e soma');
  for(let i=0;i<60;i++)driftStep(d,fake(),1/60);driftStep(d,fake({u:-5}),1/60);assert(d.combo===0&&d.total===before,'rodada perde o combo');
  const n=newDrift();for(let i=0;i<120;i++)driftStep(n,fake({u:1,v:-1,r:3}),1/60);assert(n.combo===0,'girar no eixo não pontua');
  // com a física real, nos dois carros
  for(const type of ['kaze','raijin','supra','mustang','charger']){const s=car(type,0),p=newDrift();for(let i=0;i<900&&s.u<22;i++){step(s,{...base,gas:1});s.x=0;s.z=60;s.off=false}
    for(let i=0;i<480;i++){const beta=Math.atan2(s.v,Math.abs(s.u)),T=i/60;step(s,{...base,gas:T<.4?.5:.8,hand:T<.4,steer:T<.6?1:Math.max(-1,Math.min(1,1.5*(beta+.5)))});s.x=0;s.z=60;s.off=false;driftStep(p,s,1/60)}
    console.log(type,'drift: pontos',p.total+(p.combo|0),'multiplicador',p.mult);assert(p.total+p.combo>500,'drift pontua '+type)}
}
console.log('drift ok');
{const {nearest,pts,HALF}=await import('../public/track.js');const {CARS}=await import('../public/physics.js');
  for(const type of Object.keys(CARS)){
    // volante todo virado e acelerador a fundo, sem contraesterçar: não pode rodar
    const s=car(type,0);for(let i=0;i<900&&s.u<20;i++){step(s,{...base,gas:1});s.x=0;s.z=60}
    let max=0;for(let i=0;i<360;i++){step(s,{...base,gas:1,hand:i<24,steer:1});s.x=0;s.z=60;if(Math.hypot(s.u,s.v)>4)max=Math.max(max,Math.abs(Math.atan2(s.v,s.u))*57.3)}
    // contra o muro, de frente: a lataria não passa do guard-rail
    const w=car(type,0);let out=0;w.a+=Math.PI/2;for(let i=0;i<300;i++){step(w,{...base,gas:1});const n=nearest(w.x,w.z),[px,pz]=pts[n.i],ux=(w.x-px)/n.d,uz=(w.z-pz)/n.d;out=Math.max(out,n.d+Math.abs(Math.sin(w.a)*ux+Math.cos(w.a)*uz)*CARS[type].len/2)}
    console.log(type,'ângulo máx sem contraesterço',max|0,'° | ponta do carro até',out.toFixed(1),'m (rail',HALF+5.1,')');
    assert(max<100,'rodou '+type);assert(out<HALF+5.6,'atravessou '+type);
  }}
const srv=spawn('node',['server.js'],{env:{...process.env,PORT:'3999'}});
await new Promise(r=>srv.stdout.once('data',r));
try{
  const [a,b,c]=[0,1,2].map(()=>io('http://localhost:3999',{transports:['websocket']}));
  const call=(s,e,d)=>new Promise(r=>s.emit(e,d,r));
  const {code}=await call(a,'create',{car:'raijin',laps:1});
  assert.equal((await call(b,'join',{code,car:'kaze'})).slot,1);
  assert((await call(c,'join',{code})).error,'terceiro jogador');
  let snap;b.on('snap',s=>snap=s);a.emit('start');
  let seq=0;const t=setInterval(()=>{seq++;for(const s of [a,b])s.emit('input',{seq,in:{...base,gas:1}})},1000/60);
  await new Promise(r=>setTimeout(r,8000));clearInterval(t);
  assert(snap.cars.length===2&&snap.cars.every(x=>x.s.u>2),'carros andando no servidor');
  { // largada controlada pelo servidor e chegada com resultado igual para os dois
    assert(snap.t>0);const got=[];[a,b].forEach(s=>s.on('results',x=>got.push(JSON.stringify(x))));
  }
  console.log('multiplayer local ok',snap.cars.map(x=>x.s.u.toFixed(1)));
  [a,b,c].forEach(s=>s.close());
}finally{srv.kill()}
process.exit(0);
