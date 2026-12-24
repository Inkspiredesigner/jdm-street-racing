// pontuação de drift: lógica pura, um objeto por jogador
export const newDrift=()=>({total:0,combo:0,mult:1,single:0,bestSingle:0,bestCombo:0,active:false,time:0,idle:0,angle:0,side:0,swaps:0,speed:0,event:null});
export function driftStep(d,s,dt){
  const speed=Math.hypot(s.u,s.v),beta=Math.atan2(s.v,s.u),angle=Math.abs(beta)*180/Math.PI;
  d.event=null;d.angle=speed>5?angle:0;
  const lost=d.combo>0&&((speed>6&&angle>75)||Math.abs(s.r)>2.6||(d.speed-speed)>2.5||s.off);
  d.speed=speed;
  if(lost){d.event={type:'lost',points:d.combo|0};reset(d);return d}
  const slip=Math.max(s.slip[2],s.slip[3]);
  d.active=!s.off&&s.u>0&&speed>7&&angle>12&&angle<=75&&Math.abs(s.r)>.12&&slip>.5;
  if(d.active){
    const side=Math.sign(beta);if(d.side&&side!==d.side)d.swaps++;d.side=side;
    d.time+=dt;d.idle=0;
    d.mult=Math.min(8,1+Math.floor(d.time/3)+d.swaps);
    const p=Math.min(angle,55)*speed*.35*dt;d.single+=p;d.combo+=p*d.mult;
  }else if(d.combo>0){
    d.idle+=dt;if(d.idle>.4)d.single=0;
    if(d.idle>1.5||speed<6){const points=d.combo|0;d.total+=points;d.bestCombo=Math.max(d.bestCombo,points);d.event={type:'bank',points};reset(d)}
  }
  d.bestSingle=Math.max(d.bestSingle,d.single|0);
  return d;
}
function reset(d){Object.assign(d,{combo:0,mult:1,single:0,time:0,idle:0,side:0,swaps:0,active:false})}
export const rank=p=>p>=20000?'ULTIMATE DRIFT':p>=8000?'AWESOME DRIFT':p>=3000?'GREAT DRIFT':p>=500?'DRIFT':'';
