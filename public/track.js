const P=[[0,0],[0,120],[40,180],[120,190],[170,140],[120,80],[160,20],[220,-20],[200,-100],[100,-120],[20,-90]];
export const N=600, HALF=9;
const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
export const pts=Array.from({length:N},(_,i)=>{
  const u=i/N*P.length,k=u|0,q=j=>P[(k+j+P.length)%P.length];
  return [0,1].map(x=>cr(q(-1)[x],q(0)[x],q(1)[x],q(2)[x],u-k));
});
export function nearest(x,z){
  let i=0,d=1e18;
  pts.forEach((p,j)=>{const e=(p[0]-x)**2+(p[1]-z)**2;if(e<d){d=e;i=j}});
  return {i,d:Math.sqrt(d)};
}
export const heading=i=>{const a=pts[i],b=pts[(i+1)%N];return Math.atan2(b[0]-a[0],b[1]-a[1])};
