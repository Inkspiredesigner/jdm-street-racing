import {pts,nearest,heading,HALF,N} from './track.js';
export const DT=1/60;
export const CARS={
 raijin:{len:4.6,wid:1.78,eye:[-.4,1.14,-.42],assist:4,kf:39000,kr:36000,af:16000,ar:8000,bias:.66,gf:1,gr:1.03,lock:.53,lsd:.3,m:1560,a:1.2,b:1.46,w:.75,h:.5,R:.32,front:.35,final:3.54,gears:[3.83,2.36,1.69,1.31,1,.79],
  torque:[[800,180],[2000,260],[3200,340],[4400,392],[5600,370],[6800,330],[8000,260]],max:8000},
 mustang:{assist:12,eye:[.36,1.09,-.35],len:4.65,wid:1.86,hand:3000,kf:42000,kr:40000,af:17000,ar:9000,bias:.66,gf:1.04,gr:1.02,lock:.6,lsd:.45,
  m:1630,a:1.11,b:1.46,w:.76,h:.5,R:.343,front:0,final:3.55,gears:[2.97,2.07,1.43,1,.8,.63],
  torque:[[800,330],[2000,440],[3000,490],[4250,522],[5200,480],[6250,440],[6500,400]],max:6500},
 charger:{assist:12,eye:[.38,1.14,-.3],len:5.28,wid:1.95,hand:3200,cd:.56,iz:2.1,kf:38000,kr:36000,af:13000,ar:7000,bias:.68,gf:.93,gr:.94,lock:.55,lsd:.35,
  m:1750,a:1.28,b:1.69,w:.76,h:.55,R:.355,front:0,final:3.54,gears:[2.66,1.91,1.39,1],
  torque:[[800,480],[2000,610],[3200,650],[4000,620],[4600,570],[5500,440]],max:5500},
 supra:{len:4.52,wid:1.81,assist:15,eye:[.35,1.08,-.38],hand:3000,kf:40000,kr:41000,af:15000,ar:9500,bias:.63,gf:1.03,gr:1.0,lock:.58,lsd:.45,
  m:1510,a:1.24,b:1.31,w:.76,h:.47,R:.325,front:0,final:3.13,gears:[3.83,2.36,1.69,1.31,1,.79],
  torque:[[800,200],[2000,310],[3000,420],[3600,440],[4800,420],[5600,396],[6400,340],[7000,280]],max:7000},
 kaze:{len:4.3,wid:1.85,eye:[-.4,1.14,-.42],assist:10,kf:35000,kr:38000,af:13000,ar:10500,bias:.61,gf:1.02,gr:.99,lock:.57,lsd:.5,m:1510,a:1.24,b:1.31,w:.76,h:.48,R:.32,front:0,final:3.27,gears:[3.83,2.36,1.69,1.31,1,.79],
  torque:[[800,190],[2000,300],[3600,430],[4800,427],[5600,410],[6800,330],[7200,290]],max:7200}};
const clamp=(x,a,b)=>x<a?a:x>b?b:x, RPM=30/Math.PI;
function curve(t,x){let i=1;while(i<t.length-1&&t[i][0]<x)i++;const [a,b]=[t[i-1],t[i]];return a[1]+(b[1]-a[1])*clamp((x-a[0])/(b[0]-a[0]),0,1)}
export function spawn(type,slot){
  const i=N-8,a=heading(i),s=slot?-3:3;
  return {type,x:pts[i][0]+Math.cos(a)*s,z:pts[i][1]-Math.sin(a)*s,a,u:0,v:0,r:0,h:0,dh:0,p:0,dp:0,q:0,dq:0,
    we:90,om:[0,0,0,0],T:[70,70,70,70],Fz:[0,0,0,0],slip:[0,0,0,0],gear:1,sy:[0,0,0,0],st:0,up:0,dn:0,cut:0,rev:0,res:0,gs:0,bk:0};
}
export function step(s,inp){
  const c=CARS[s.type],L=c.a+c.b,dt=DT/16,g=9.81,Iw=1.3,Ie=.25,n=c.gears.length;
  const stopped=Math.hypot(s.u,s.v)<.6, shift=g=>{if(g!==s.gear){s.gear=g;s.cut=.18}};
  if(inp.up>s.up){if(s.gear>=0)shift(Math.min(n,s.gear+1));else if(stopped)shift(1)}
  if(inp.dn>s.dn){if(s.gear>0)shift(s.gear-1);else if(stopped)shift(-1)}
  if(inp.rev>s.rev&&stopped)shift(-1);
  if(inp.res>s.res){const i=nearest(s.x,s.z).i;Object.assign(s,{x:pts[i][0],z:pts[i][1],a:heading(i),u:0,v:0,r:0,om:[0,0,0,0],sy:[0,0,0,0],gear:1,st:0,we:90,gs:0,cut:0,dh:0,dp:0,dq:0})}
  s.up=inp.up|0;s.dn=inp.dn|0;s.rev=inp.rev|0;s.res=inp.res|0;
  // pedais progressivos
  s.gs+=clamp(clamp(+inp.gas||0,0,1)-s.gs,-10*DT,4*DT);
  s.bk+=clamp(clamp(+inp.brake||0,0,1)-s.bk,-12*DT,7*DT);
  const brake=s.bk, gas0=s.gs*(s.gear<0?clamp((8.3+s.u)/2,0,1):1); // ré limitada a ~30 km/h
  for(let k=0;k<16;k++){
    const want=clamp(+inp.steer||0,-1,1),rate=want*s.st<0||Math.abs(want)<Math.abs(s.st)?5:3; // volta e contraesterço mais rápidos
    s.st+=clamp(want-s.st,-rate*dt,rate*dt);
    // ângulo de derrapagem: só em drift há mais esterço de contraesterço e ajuda contra rodada
    const beta=s.u>0&&Math.hypot(s.u,s.v)>5?Math.atan2(s.v,s.u):0, slide=Math.max(0,Math.abs(beta)-.15);
    s.lk=c.lock/(1+Math.abs(s.u)/45)+(s.st*beta>0?Math.min(.35,slide):0);
    const delta=s.st*s.lk;
    const rpm=s.we*RPM, speed=Math.hypot(s.u,s.v);
    if(inp.auto&&s.gear>0&&s.cut<=0){
      const road=Math.abs(s.u)/c.R*c.final*RPM;
      if(road*c.gears[s.gear-1]>c.max*.93&&s.gear<n){s.gear++;s.cut=.25}
      else if(s.gear>1&&road*c.gears[s.gear-2]<c.max*.6){s.gear--;s.cut=.25}
    }
    s.cut=Math.max(0,s.cut-dt);
    const ratio=s.gear?(s.gear<0?-3.4:c.gears[s.gear-1])*c.final:0;
    let gas=s.cut>0||rpm>c.max?0:gas0;
    gas*=1-clamp((Math.abs(beta)-.7),0,.75); // corta torque quando o ângulo passa do ponto
    if(rpm<900)gas=Math.max(gas,(900-rpm)/600);
    let Te=curve(c.torque,rpm)*gas-(20+rpm*.006)*(1-gas);
    // embreagem: automática perto da marcha lenta, mais o pedal
    const engage=(s.cut>0?0:clamp((rpm-950)/1500,0,1))*(1-clamp(+inp.clutch||0,0,1));
    const drive=[c.front/2,c.front/2,(1-c.front)/2,(1-c.front)/2];
    const wt=s.om.reduce((t,o,i)=>t+o*drive[i],0)*ratio;
    let Tc=0;
    if(ratio){const I=1/(1/Ie+ratio*ratio/(2*Iw));Tc=clamp((s.we-wt)*I/dt*.2+Te*.8,-600*engage,600*engage)}
    s.we=clamp(s.we+(Te-Tc)/Ie*dt,60,c.max/RPM*1.03);
    const tq=drive.map(d=>Tc*ratio*.9*d);
    for(const j of [0,2]){ // diferencial autoblocante em cada eixo
      const cap=drive[j]?60+c.lsd*Math.abs(tq[j]+tq[j+1]):0, lock=clamp((s.om[j]-s.om[j+1])*Iw/dt*.1,-cap,cap);
      tq[j]-=lock;tq[j+1]+=lock;
    }
    // suspensão independente e barras estabilizadoras
    const P=[[c.a,c.w],[c.a,-c.w],[-c.b,c.w],[-c.b,-c.w]];
    const dz=P.map(([x,y])=>s.h-s.p*x+s.q*y);
    P.forEach(([x,y],i)=>{
      const front=i<2,kS=front?c.kf:c.kr,vel=s.dh-s.dp*x+s.dq*y;
      s.Fz[i]=Math.max(0,c.m*g*(front?c.b:c.a)/L/2-kS*dz[i]-3600*vel+Math.max(0,-dz[i]-.07)*90000-(front?c.af:c.ar)*(dz[i]-dz[i^1]));
    });
    const surf=1-.45*clamp(((s.d??0)-HALF+.5)/1.5,0,1);
    let Fx=0,Fy=0,Mz=0;
    P.forEach(([x,y],i)=>{
      const d=i<2?delta:0,cs=Math.cos(d),sn=Math.sin(d),wx=s.u-s.r*y,wy=s.v+s.r*x;
      const vl=wx*cs+wy*sn,vt=-wx*sn+wy*cs,ref=Math.max(Math.abs(vl),4);
      const sx=(s.om[i]*c.R-vl)/ref/.11,syT=-vt/ref/(i<2?.14:.13);
      s.sy[i]+=(syT-s.sy[i])*Math.min(1,ref/.35*dt); // comprimento de relaxação do pneu
      const sy=s.sy[i],sl=Math.hypot(sx,sy);
      const temp=clamp(1-((s.T[i]-85)/150)**2,.75,1);
      const mu=(i<2?c.gf:c.gr)*1.18*surf*temp*(1-s.Fz[i]*.000028);
      const F=mu*s.Fz[i]*Math.sin(1.45*Math.atan(1.5*sl));
      const fl=sl?F*sx/sl:0,ft=sl?F*sy/sl:0;
      const bx=fl*cs-ft*sn,by=fl*sn+ft*cs;Fx+=bx;Fy+=by;Mz+=x*by-y*bx;
      s.om[i]+=(tq[i]-fl*c.R)/Iw*dt;
      let Tb=brake*3600*(i<2?c.bias:1-c.bias);
      if(i>1&&inp.hand)Tb+=c.hand??2600;
      const db=Tb/Iw*dt;
      s.om[i]=Math.abs(s.om[i])<=db?0:s.om[i]-Math.sign(s.om[i])*db;
      s.slip[i]=Math.min(sl,5);
      s.T[i]+=(Math.abs(fl*(s.om[i]*c.R-vl))+Math.abs(ft*vt))*.00009*dt-(s.T[i]-40)*(.01+speed*.0006)*dt;
    });
    const drag=(c.cd??.42)*speed,roll=clamp(s.u*2,-1,1)*c.m*g*(s.off?.08:.013),down=.35*s.u*s.u;
    const ax=(Fx-drag*s.u-roll)/c.m,ay=(Fy-drag*s.v)/c.m;
    s.u+=(ax+s.r*s.v)*dt;s.v+=(ay-s.r*s.u)*dt;s.r+=Mz/(c.m*(c.iz??1.6))*dt;
    const sumF=s.Fz.reduce((a,b)=>a+b);
    s.dh+=((sumF-c.m*g)/c.m-down/c.m)*dt;
    s.dp+=(-P.reduce((t,w,i)=>t+w[0]*s.Fz[i],0)-Fx*c.h)/(c.m*1.8)*dt;
    s.dq+=(P.reduce((t,w,i)=>t+w[1]*s.Fz[i],0)+Fy*c.h)/(c.m*.45)*dt;
    s.h+=s.dh*dt;s.p+=s.dp*dt;s.q+=s.dq*dt;
    if(s.r*beta<0)s.r*=1-Math.min(.5,c.assist*Math.max(0,Math.abs(beta)-.6)*dt);
    if(s.r*beta<0&&Math.abs(beta)>0.88)s.r*=1-Math.min(.5,80*(Math.abs(beta)-0.88)*dt);
    s.a+=s.r*dt;
    const sn=Math.sin(s.a),cs=Math.cos(s.a);
    s.x+=(s.u*sn+s.v*cs)*dt;s.z+=(s.u*cs-s.v*sn)*dt;
  }
  // grama e muro
  const near=nearest(s.x,s.z);s.off=near.d>HALF;s.i=near.i;s.d=near.d;
  const [qx,qz]=pts[near.i],ux=(s.x-qx)/(near.d||1),uz=(s.z-qz)/(near.d||1),fs=Math.sin(s.a),fc=Math.cos(s.a);
  const lim=HALF+4.95-Math.abs(fs*ux+fc*uz)*c.len/2-Math.abs(fc*ux-fs*uz)*c.wid/2; // para a lataria no guard-rail
  if(near.d>lim){
    const [px,pz]=pts[near.i],nx=(s.x-px)/near.d,nz=(s.z-pz)/near.d,sn=Math.sin(s.a),cs=Math.cos(s.a);
    let vx=s.u*sn+s.v*cs,vz=s.u*cs-s.v*sn;const out=vx*nx+vz*nz;
    s.x=px+nx*lim;s.z=pz+nz*lim;
    if(out>0){const keep=1-Math.min(.2,out*.02);vx=(vx-1.3*out*nx)*keep;vz=(vz-1.3*out*nz)*keep;s.u=vx*sn+vz*cs;s.v=vx*cs-vz*sn;s.r*=.8}
  }
  return s;
}
