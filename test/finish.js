// corrida inteira pelo servidor com um piloto automático: largada, chegada, resultado e revanche
import assert from 'assert';import {spawn} from 'child_process';import {io} from 'socket.io-client';
import {pts,N,nearest} from '../public/track.js';
const srv=spawn('node',['server.js'],{env:{...process.env,PORT:'3996'}});await new Promise(r=>srv.stdout.once('data',r));
try{
  const [a,b]=[0,1].map(()=>io('http://localhost:3996',{transports:['websocket']})),call=(s,e,d)=>new Promise(r=>s.emit(e,d,r));
  const {code}=await call(a,'create',{car:'supra',laps:1});await call(b,'join',{code,car:'raijin'});
  let snap,early=0;const res=[];a.on('snap',m=>{snap=m;if(m.t<0)early=Math.max(early,...m.cars.map(c=>Math.hypot(c.s.u,c.s.v)))});
  [a,b].forEach((s,i)=>s.on('results',r=>res[i]=r));a.emit('start');let seq=0;
  const stuck=[0,0],resets=[0,0];
  const drive=(c,k)=>{const s=c.s,i=(nearest(s.x,s.z).i+9)%N,want=Math.atan2(pts[i][0]-s.x,pts[i][1]-s.z),e=Math.atan2(Math.sin(want-s.a),Math.cos(want-s.a));
    if(snap.t>2&&Math.hypot(s.u,s.v)<2){if(++stuck[k]>120){resets[k]++;stuck[k]=0}}else stuck[k]=0;
    return {steer:Math.max(-1,Math.min(1,e*2.5)),gas:s.u<13?.6:0,brake:s.u>16?.5:0,auto:true,up:0,dn:0,rev:0,res:resets[k]}};
  const t=setInterval(()=>{seq++;if(!snap)return;[a,b].forEach((s,i)=>s.emit('input',{seq,in:drive(snap.cars.find(c=>c.slot===i),i)}))},1000/60);
  for(let k=0;k<200&&!(res[0]&&res[1]);k++)await new Promise(r=>setTimeout(r,1000));clearInterval(t);
  assert(early<.2,'ninguém larga antes: '+early);assert.deepEqual(res[0],res[1]);assert(res[0],'sem resultado '+JSON.stringify(snap.cars.map(c=>[c.cp,c.s.u|0])));assert(res[0].list.every(x=>x.time>20&&x.best>0),'tempos');
  console.log('chegada ok',res[0].list.map(x=>`${x.car} ${x.time.toFixed(2)}s`).join(' | '));
  snap=null;a.emit('start');await new Promise(r=>setTimeout(r,1000));assert(snap&&snap.t<-3,'revanche na mesma sala');console.log('revanche ok');
  a.close();b.close();
}finally{srv.kill()}
process.exit(0);
