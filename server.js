import express from 'express';
import {createServer} from 'http';
import {Server} from 'socket.io';
import {spawn,step,DT,CARS} from './public/physics.js';
const app=express(),http=createServer(app),io=new Server(http),rooms=new Map();
app.use(express.static('public'));
app.use('/three',express.static('node_modules/three'));
const lobby=r=>io.to(r.code).emit('room',{code:r.code,laps:r.laps,racing:r.racing,players:r.players.map(p=>({slot:p.slot,car:p.car,online:!!p.sock}))});
io.on('connection',sock=>{
  let r,p;
  const enter=(room,d,ack)=>{
    r=room;p={slot:r.players.some(x=>x.slot===0)?1:0,car:CARS[d?.car]?d.car:'raijin',token:Math.random().toString(36).slice(2),sock,q:[],seq:0};
    r.players.push(p);sock.join(r.code);ack({code:r.code,slot:p.slot,token:p.token});lobby(r);
  };
  sock.on('create',(d,ack)=>{
    if(r||typeof ack!=='function')return;
    let code;do code=Math.random().toString(36).slice(2,7).toUpperCase().padEnd(5,'X');while(rooms.has(code));
    const room={code,players:[],laps:[1,3,5].includes(d?.laps)?d.laps:3,racing:false,t:0};rooms.set(code,room);enter(room,d,ack);
  });
  sock.on('join',(d,ack)=>{
    if(r||typeof ack!=='function')return;
    const room=rooms.get(String(d?.code).toUpperCase());
    if(!room||room.players.length>=2||room.racing)return ack({error:room?'Sala cheia ou em corrida.':'Sala não encontrada.'});
    enter(room,d,ack);
  });
  sock.on('rejoin',(d,ack)=>{
    const room=rooms.get(d?.code),me=room?.players.find(x=>x.token===d.token);
    if(!me)return ack?.({error:'Sala expirada.'});
    r=room;p=me;p.sock=sock;sock.join(r.code);ack?.({racing:r.racing});lobby(r);if(!r.racing&&r.last)sock.emit('results',r.last); // resultado perdido na queda
  });
  sock.on('start',()=>{
    if(!p||p.slot||r.racing||r.players.length<2)return;
    r.last=null;r.racing=true;r.t=-6;r.endAt=null;
    for(const x of r.players)Object.assign(x,{s:spawn(x.car,x.slot),cp:1,time:null,best:null,lapStart:0,laps:0,drift:0,seq:0,got:0,q:[],in:null,primed:false,idle:0});
    io.to(r.code).emit('go');
  });
  sock.on('input',m=>{
    if(!p||!r.racing||!m?.in||!(m.seq>p.got))return;
    p.got=m.seq;if(p.q.length<30)p.q.push(m);
  });
  sock.on('score',v=>{if(p&&r.racing&&Number.isFinite(v))p.drift=Math.max(0,Math.min(1e7,v|0))});
  sock.on('ping2',ack=>typeof ack==='function'&&ack());
  sock.on('disconnect',()=>{
    if(!p||p.sock!==sock)return;
    const room=r,me=p;me.sock=null;lobby(room);
    setTimeout(()=>{
      if(me.sock)return;
      room.players=room.players.filter(x=>x!==me);
      if(room.racing){room.racing=false;io.to(room.code).emit('results',{reason:'Adversário desconectado.'})}
      if(room.players.length)lobby(room);else rooms.delete(room.code);
    },15000);
  });
});
let last=performance.now(),acc=0,n=0;
const IDLE={gas:0,brake:1,steer:0,auto:true,up:0,dn:0};
function tick(r){
  r.t+=DT;
  for(const p of r.players){
    // consome uma entrada por passo de 1/60 s, com pequeno buffer contra jitter
    if(p.q.length>=2)p.primed=true;
    let m=p.primed?p.q.shift():null;
    while(p.q.length>6)m=p.q.shift();
    if(m){p.in=m.in;p.seq=m.seq;p.idle=0}else{p.primed=false;p.idle++}
    const inp=!p.in||p.idle>30?{...IDLE,up:p.s.up,dn:p.s.dn,rev:p.s.rev,res:p.s.res}:p.in;
    step(p.s,r.t<0?{...inp,gas:0,brake:1,res:p.s.res}:p.time!==null?{...inp,gas:0,brake:.4,steer:0,hand:false}:inp);
    if((p.s.i*4/600|0)===p.cp%4)p.cp++;
    const lap=(p.cp-1)/4|0;
    if(lap>p.laps){const t=r.t-p.lapStart;p.laps=lap;p.lapStart=r.t;if(p.best===null||t<p.best)p.best=t}
    if(p.time===null&&(p.cp-1)/4>=r.laps)p.time=r.t;
  }
    const [a,b]=r.players;
  if(a&&b)collide(a.s,b.s); // colisão entre carros, decidida só no servidor
}
// cada carro vale dois círculos (frente e traseira)
function collide(a,b){
  const ends=s=>[-1,1].map(k=>{const o=(CARS[s.type].len/2-.95)*k;return [s.x+Math.sin(s.a)*o,s.z+Math.cos(s.a)*o]});
  let hit=null;
  for(const p of ends(a))for(const q of ends(b)){const dx=q[0]-p[0],dz=q[1]-p[1],d=Math.hypot(dx,dz),over=1.9-d;if(d>0&&over>0&&(!hit||over>hit.over))hit={nx:dx/d,nz:dz/d,over}}
  if(!hit)return;
  const {nx,nz,over}=hit,vel=s=>[s.u*Math.sin(s.a)+s.v*Math.cos(s.a),s.u*Math.cos(s.a)-s.v*Math.sin(s.a)];
  const va=vel(a),vb=vel(b),ma=CARS[a.type].m,mb=CARS[b.type].m,j=Math.max(0,(va[0]-vb[0])*nx+(va[1]-vb[1])*nz)*1.2/(1/ma+1/mb);
  for(const [s,v,k,m] of [[a,va,-1,ma],[b,vb,1,mb]]){
    const x=v[0]+k*j*nx/m,z=v[1]+k*j*nz/m,sn=Math.sin(s.a),cs=Math.cos(s.a);
    s.u=x*sn+z*cs;s.v=x*cs-z*sn;s.x+=k*nx*over/2;s.z+=k*nz*over/2;
  }
}
const round=s=>JSON.parse(JSON.stringify(s,(k,v)=>typeof v==='number'?Math.round(v*1e4)/1e4:v));
const SEEN=['type','x','z','a','u','v','r','h','p','q','om','st','lk','slip','gear','bk','i'];
const view=s=>round(Object.fromEntries(SEEN.map(k=>[k,s[k]])));
function snapshot(r){
    for(const p of r.players)p.sock?.volatile.emit('snap',{t:r.t,ack:p.seq,laps:r.laps,cars:r.players.map(x=>({slot:x.slot,cp:x.cp,time:x.time,s:x===p?round(x.s):view(x.s)}))});
    const done=r.players.every(x=>x.time!==null)||r.players.some(x=>x.time!==null&&r.t-x.time>30);
    if(done)r.endAt??=r.t+2; // espera os pontos de drift chegarem
    if(r.endAt!==null&&r.t>=r.endAt){
      r.racing=false;
      const list=r.players.map(x=>({slot:x.slot,car:x.car,time:x.time,best:x.best,drift:x.drift})).sort((a,b)=>(a.time??1e9)-(b.time??1e9));
      r.last={list};io.to(r.code).emit('results',r.last);lobby(r);
    }
}
setInterval(()=>{
  const now=performance.now();acc=Math.min(.25,acc+(now-last)/1000);last=now;
  while(acc>=DT){
    acc-=DT;n++;
    for(const r of rooms.values()){if(r.racing)tick(r);if(r.racing&&n%2===0)snapshot(r)}
  }
},4);
http.listen(process.env.PORT||3000,()=>console.log('porta '+(process.env.PORT||3000)));
