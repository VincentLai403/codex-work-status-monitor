'use strict';
// Tiny antialiased stroke renderer. Same spark, arcs and motion clock as the editor.
// All channels passed to UpdateLayeredWindow use premultiplied BGRA.
class Path {
 constructor(){this.points=[]}
 moveTo(x,y){this.points.push([x,y])}
 lineTo(x,y){this.points.push([x,y])}
 quadraticCurveTo(x,y,a,b){
  const [u,v]=this.points.at(-1);
  for(let i=1;i<=5;i++){
   const p=i/5,q=1-p;
   this.lineTo(q*q*u+2*q*p*x+p*p*a,q*q*v+2*q*p*y+p*p*b);
  }
 }
 arc(cx,cy,r,a,b){
  const count=Math.max(1,Math.ceil((b-a)*16));
  for(let i=1;i<=count;i++){
   const t=a+(b-a)*i/count;
   this.lineTo(cx+r*Math.cos(t),cy+r*Math.sin(t));
  }
 }
 closePath(){this.lineTo(...this.points[0])}
}
const {draw,createPose,clamp}=require('../ui/motion.js')(Path);
class Lines extends Path {
 constructor(n,deg){
  super();this.n=n;this.a=Math.cos(deg*Math.PI/180);this.b=Math.sin(deg*Math.PI/180);
  this.mask=new Uint8Array(n*n);
 }
 setTransform(a,b,c,d,e,f){this.m=[a,b,c,d,e,f]}
 clearRect(){}
 beginPath(){this.points=[]}
 stroke(path=this){
  const [a,b,c,d,e,f]=this.m,n=this.n,r=this.lineWidth*n/512;
  let prev;
  for(const [u,v] of path.points){
   const x=u*a+v*c+e-n/2,y=u*b+v*d+f-n/2;
   const pt=[x*this.a-y*this.b+n/2,x*this.b+y*this.a+n/2];
   if(prev)this.seg(...prev,...pt,r);
   prev=pt;
  }
 }
 seg(ax,ay,bx,by,r){
  const n=this.n,dx=bx-ax,dy=by-ay,den=dx*dx+dy*dy;
  const x1=Math.max(0,Math.floor(Math.min(ax,bx)-r-.5)),x2=Math.min(n,Math.ceil(Math.max(ax,bx)+r+.5));
  const y1=Math.max(0,Math.floor(Math.min(ay,by)-r-.5)),y2=Math.min(n,Math.ceil(Math.max(ay,by)+r+.5));
  for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
   const i=y*n+x;if(this.mask[i]===255)continue;
   const u=x+.5-ax,v=y+.5-ay,p=den?clamp((dx*u+dy*v)/den):0;
   const alpha=clamp(r+.5-Math.sqrt((u-p*dx)**2+(v-p*dy)**2));
   this.mask[i]=Math.max(this.mask[i],Math.round(255*alpha));
  }
 }
}
function icon(n,pose){
 const c=new Lines(n,pose.angle);
 draw(c,n,pose.shape,'');
 const m=c.mask,buf=Buffer.alloc(n*n*4);
 const g=1-199*pose.hue/255,b=1-186*pose.hue/255;
 // A fine neutral edge keeps the white silhouette legible on a light desktop.
 for(let i=0;i<m.length;i++){
   const alpha=m[i],j=i*4;
   const shadow=Math.max(m[i-1]||0,m[i+1]||0,m[i-n]||0,m[i+n]||0);
   buf[j]=Math.round(b*alpha);buf[j+1]=Math.round(g*alpha);buf[j+2]=alpha;
   buf[j+3]=alpha+Math.round(shadow*.32*(1-alpha/255));
 }
 return buf;
}
const SIDE=96;
function picture(n,src,squash){
 const out=Buffer.alloc(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=((x+.5-n/2)/(1+.5*squash)+n/2)*SIDE/n-.5;
   const v=((y+.5-n)/(1-squash)+n)*SIDE/n-.5;
   const j=4*(y*n+x);
   let b=0,g=0,r=0,a=0;
   for(let sy=Math.floor(v);sy<=v+1;sy++)for(let sx=Math.floor(u);sx<=u+1;sx++){
     if(sx<0||sy<0||sx>=SIDE||sy>=SIDE)continue;
     const k=4*(sy*SIDE+sx);
     const w=(1-Math.abs(sx-u))*(1-Math.abs(sy-v))*src[k+3]/255;
     a+=w*255;r+=w*src[k];g+=w*src[k+1];b+=w*src[k+2];
   }
   out[j]=Math.round(b);out[j+1]=Math.round(g);out[j+2]=Math.round(r);out[j+3]=Math.round(a);
 }
 return out;
}
function painter(){
 const clock=createPose();let cached,signature='',prev;
 return function paint(now,settings,busy,n,image){
   const s=settings,custom=s.custom&&!!image;
   const pose=clock.frame(now,custom||!s.custom?s:{...s,custom:false},busy);
   const key=custom?n+'p'+pose.squash.toFixed(4):
    [n,pose.hue.toFixed(3),pose.shape.toFixed(4),pose.angle.toFixed(2)].join('/');
   const copy=!cached||key!==signature||prev!==image;
   if(copy){
     cached=custom?picture(n,image,pose.squash):icon(n,pose);
     signature=key;prev=image;
   }
   return {bitmap:cached,copy,alpha:s.opacity*pose.weight/100,lift:Math.round(pose.up*s.jump*n/100),animate:pose.animate};
 };
}
function mask(n,angle){
 const c=new Lines(n,angle);draw(c,n,1,'');return c.mask
}
module.exports={painter,SIDE,mask};
