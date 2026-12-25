// largada, sons de prova e tela de resultados
const $=i=>document.getElementById(i);
document.head.insertAdjacentHTML('beforeend',`<style>
#count{position:fixed;top:24vh;width:100%;text-align:center;font:italic 900 min(26vmin,220px) Impact,sans-serif;text-shadow:0 6px 24px #000;pointer-events:none}
#count.go{color:#c6ff1a}#count.tick{animation:tick .9s ease-out}@keyframes tick{0%{transform:scale(2.2);opacity:0}25%{transform:scale(1);opacity:1}80%{opacity:1}100%{opacity:0;transform:scale(.8)}}
#results{position:fixed;right:4vw;top:50%;transform:translateY(-50%);width:min(430px,88vw);max-height:92vh;overflow:auto;background:#080b14e8;border-top:5px solid #c6ff1a;padding:22px;font-family:Bahnschrift,"Arial Narrow",sans-serif;animation:slide .7s ease-out}
#results h2{font:italic 900 40px Impact,sans-serif;margin:0 0 10px}#results.win h2{color:#c6ff1a}@keyframes slide{from{opacity:0;transform:translate(80px,-50%)}}
#results div{display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px solid #fff2}#results button{margin:14px 8px 0 0}
</style>`);
document.body.insertAdjacentHTML('beforeend','<div id="count"></div><div id="results" hidden></div>');
let ac;
export function beep(freq,dur=.18,when=0,vol=.2){
  ac??=new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+when;
  o.type='square';o.frequency.value=freq;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur);
}
let shown='';
export function countdown(t){
  const v=t==null||t<-3||t>1?'':t<0?String(Math.ceil(-t)):'GO!';
  if(v===shown)return;shown=v;const e=$('count');e.textContent=v;e.className='';if(!v)return;
  void e.offsetWidth;e.className='tick'+(v==='GO!'?' go':'');v==='GO!'?beep(880,.6):beep(440);
}
export const fmt=t=>t==null?'não terminou':`${t/60|0}:${(t%60).toFixed(2).padStart(5,'0')}`;
export function hideResults(){$('results').hidden=true}
export function showResults({title,win,message,rows,buttons}){
  const r=$('results');r.hidden=false;r.className=win?'win':'';r.innerHTML='';
  const add=(tag,text,to=r)=>{const e=document.createElement(tag);e.textContent=text;to.append(e);return e};
  add('h2',title);if(message)add('p',message);
  for(const [k,v] of rows){
    const d=add('div','');add('span',k,d);const b=add('b','',d);
    if(typeof v!=='number'){b.textContent=v;continue}
    const t0=performance.now(),run=now=>{const f=Math.min(1,(now-t0)/1200);b.textContent=Math.round(v*f).toLocaleString('pt-BR');if(f<1)requestAnimationFrame(run)};requestAnimationFrame(run);
  }
  for(const [label,fn] of buttons)add('button',label).onclick=fn;
  if(win)[523,659,784,1047].forEach((f,i)=>beep(f,i===3?.7:.2,i*.16,.15));
}
