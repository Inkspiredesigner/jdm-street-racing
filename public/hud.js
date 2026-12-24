import {pts} from './track.js';
import {rank} from './drift.js';
const $=i=>document.getElementById(i),fmt=t=>t==null?'–':`${t/60|0}:${(t%60).toFixed(2).padStart(5,'0')}`;
const css=document.createElement('style');css.textContent=`
#race,#drift,#gauge,#map,#popup{position:fixed;pointer-events:none;font-family:"Bahnschrift","Arial Narrow",sans-serif;font-style:italic;text-shadow:0 2px 5px #000}
#gauge{right:2vmin;bottom:2vmin;width:min(30vmin,300px)}#map{left:2vmin;bottom:2vmin;width:min(24vmin,230px)}
#race{right:2vmin;top:2vmin;background:#080b12a6;border-right:4px solid #c6ff1a;padding:8px 16px;text-align:right;white-space:pre;font-size:clamp(13px,2vmin,19px);line-height:1.45}
#drift{top:12vh;left:50%;transform:translateX(-50%);text-align:center;min-width:240px}
#dScore{font-size:clamp(30px,6vmin,58px);font-weight:900;color:#fff}#dMult{color:#c6ff1a;font-size:clamp(20px,3.5vmin,32px);margin-left:10px}
#dAngle{font-size:16px;color:#3de8ff}#dRank{font-weight:900;font-size:clamp(18px,3vmin,28px);color:#c6ff1a}
#popup{top:28vh;width:100%;text-align:center;font-size:clamp(22px,4vmin,40px);font-weight:900;opacity:0}
#popup.show{animation:pop 1.8s ease-out}@keyframes pop{0%{opacity:0;transform:scale(.6)}12%{opacity:1;transform:scale(1.12)}75%{opacity:1;transform:scale(1)}100%{opacity:0;transform:translateY(-20px)}}
.bump{animation:bump .35s}@keyframes bump{50%{transform:scale(1.6);color:#3de8ff}}.long #dScore{animation:glow .8s infinite alternate}@keyframes glow{to{text-shadow:0 0 18px #c6ff1a}}
#hud{top:2vmin;left:2vmin;bottom:auto!important;font-size:12px!important;opacity:.75}`;
document.head.append(css);
document.body.insertAdjacentHTML('beforeend',`<div id="race" hidden></div><div id="drift" hidden><div id="dRank"></div><span id="dScore"></span><span id="dMult"></span><div id="dAngle"></div></div><div id="popup"></div><canvas id="map" width="300" height="300" hidden></canvas><canvas id="gauge" width="360" height="360" hidden></canvas>`);
const g=$('gauge').getContext('2d'),m=$('map').getContext('2d');
// pista desenhada uma vez fora da tela
const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),mx=(Math.min(...xs)+Math.max(...xs))/2,mz=(Math.min(...zs)+Math.max(...zs))/2;
const k=200/Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs)),toMap=(x,z)=>[150-(x-mx)*k,150-(z-mz)*k];
const base=document.createElement('canvas');base.width=base.height=300;{const c=base.getContext('2d');c.fillStyle='#080b12b0';c.beginPath();c.arc(150,150,146,0,7);c.fill();c.strokeStyle='#c6ff1a';c.lineWidth=4;c.stroke();
  c.beginPath();pts.forEach(([x,z])=>c.lineTo(...toMap(x,z)));c.closePath();c.lineJoin='round';c.strokeStyle='#fff';c.lineWidth=9;c.stroke();const s=toMap(...pts[0]);c.fillStyle='#c6ff1a';c.fillRect(s[0]-7,s[1]-3,14,6)}
function marker(x,z,a,color,size){const [px,py]=toMap(x,z);m.save();m.translate(px,py);m.rotate(-a);m.fillStyle=color;m.strokeStyle='#000';m.lineWidth=2;m.beginPath();m.moveTo(0,-size);m.lineTo(size*.7,size*.8);m.lineTo(-size*.7,size*.8);m.closePath();m.fill();m.stroke();m.restore()}
let shownRpm=0,shownKmh=0;
const ang=f=>Math.PI*(.75+1.5*Math.max(0,Math.min(1,f)));
function gauge(rpm,kmh,gear,max,dt){
  const e=1-Math.exp(-18*dt);shownRpm+=(rpm-shownRpm)*e;shownKmh+=(kmh-shownKmh)*e;
  const top=9000,red=max*.9,hot=rpm>red;g.clearRect(0,0,360,360);
  g.fillStyle='#080b12b8';g.beginPath();g.arc(180,180,172,0,7);g.fill();
  const arc=(a,b,color,w,r=156)=>{g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(180,180,r,ang(a),ang(b));g.stroke()};
  arc(0,1,'#fff3',12);arc(red/top,1,'#ff3347',12);arc(0,shownRpm/top,hot?'#ff3347':'#c6ff1a',12);
  g.textAlign='center';g.fillStyle='#fff';g.font='italic 700 22px sans-serif';
  for(let n=0;n<=9;n++){const a=ang(n/9);g.fillText(n,180+Math.cos(a)*128,188+Math.sin(a)*128)}
  const a=ang(shownRpm/top);g.strokeStyle='#3de8ff';g.lineWidth=5;g.beginPath();g.moveTo(180+Math.cos(a)*92,180+Math.sin(a)*92);g.lineTo(180+Math.cos(a)*148,180+Math.sin(a)*148);g.stroke();
  g.fillStyle='#fff';g.font='italic 900 84px sans-serif';g.fillText(Math.round(shownKmh),180,204);g.font='italic 700 18px sans-serif';g.fillText('KM/H',180,230);
  g.fillStyle=hot?'#ff3347':'#c6ff1a';g.font='italic 900 58px sans-serif';g.fillText(gear,180,308);
  if(hot&&performance.now()%200<100){g.beginPath();g.arc(180,112,9,0,7);g.fill()}
}
const cache={};const text=(id,v)=>{if(cache[id]!==v)$(id).textContent=cache[id]=v};
function popup(t){const p=$('popup');p.textContent=t;p.classList.remove('show');void p.offsetWidth;p.classList.add('show')}
let lastMult=1,lastRank='';
export function showHud(v){for(const id of ['race','map','gauge'])$(id).hidden=!v;if(!v){$('drift').hidden=true;$('popup').className=''}}
export function updateHud({car,other,kmh,rpm,max,gear,info,d,record,dt}){
  gauge(rpm,kmh,gear,max,dt);
  m.clearRect(0,0,300,300);m.drawImage(base,0,0);if(other)marker(other.x,other.z,other.a,'#ff2e63',11);marker(car.x,car.z,car.a,'#3de8ff',15);
  text('race',`VOLTA ${info.lap}/${info.laps}${info.pos?`   ${info.pos}º LUGAR`:''}\nTEMPO ${fmt(info.cur)}\nMELHOR ${fmt(info.best)}\nDRIFT ${d.total.toLocaleString('pt-BR')}\nMAIOR COMBO ${d.bestCombo.toLocaleString('pt-BR')}\nRECORDE ${record.toLocaleString('pt-BR')}`);
  const on=d.combo>0;$('drift').hidden=!on;
  if(on){
    text('dScore',(d.combo|0).toLocaleString('pt-BR'));text('dMult','x'+d.mult);text('dAngle',`${d.angle|0}°`);
    const r=rank(d.combo);text('dRank',r);if(r&&r!==lastRank&&r!=='DRIFT')popup(r);lastRank=r;
    if(d.mult>lastMult){const e=$('dMult');e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump')}
    $('drift').classList.toggle('long',d.time>5);
  }
  lastMult=d.mult;
  if(d.event)popup(d.event.type==='bank'?`+${d.event.points.toLocaleString('pt-BR')}`:'COMBO PERDIDO');
}
