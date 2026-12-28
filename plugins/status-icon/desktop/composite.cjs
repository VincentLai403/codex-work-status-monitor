'use strict';
const {inflateSync}=require('node:zlib');
const {mask}=require('./raster.cjs');
const {createPose}=require('../ui/motion.js')(null);
const {field,rgba,color,W,H}=require('./colour.cjs');
const limit=n=>Math.min(1,Math.max(0,n)),round=Math.round;
const ease=p=>{p=limit(p);return p*p*(3-2*p)};
const events=['bolt','reason','marker'];
function indicators(v,status){
 const working=status.active>0;
 const auto=[working&&status.signal?.current&&status.signal.fast===true,working, status.active>=2];
 return events.map((name,i)=>v[name]==='always'||(v[name]==='auto'&&!!auto[i]));
}
function actualSize(v){
 const a=v.size;
 return round(v.source!=='keyboard'?a*1.25:a<=44?a*100/44:100+100*(1-Math.exp((44-a)/69))/(1-Math.exp(-76/69)));
}
function verticalShift(value=50){return (50-value)/50*(value<50?.24:.14)}
function geometry(v,scale){
 const n=round(actualSize(v)*scale),k=v.signalSize/100,unit=k*n;
 const rotate=v.source==='custom'&&v.ownMode==='spin'?Math.ceil(.208*n):0;
 const jump=['dog','custom'].includes(v.source)&&v.ownMode==='jump'?Math.ceil(n*v.jump/100):0;
 const button=round(24*scale),gap=round(4*scale),tools=2*button+gap;
 const chip=(v.widthOn?v.width:54)*unit/100,aux=unit*.22;
 const width=Math.ceil(Math.max(n+2*rotate,tools,chip+.595*unit)+4);
 const y=button+gap+rotate+jump+2,x=round((width-n)/2);
 // Keep the avatar and its hit targets stationary over the full vertical range.
 const offset=verticalShift(v.vertical);
 const barY=round(y+n*1.092+rotate+n*(.096+Math.max(0,k-1)*.074+offset));
 const height=Math.ceil(y+rotate+n*1.84+4);
 return {width,height,n,x,y,center:width/2,barY,unit,chip,aux,jump,rotate,button,gap,
   controls:[round((width-tools)/2),round((width+gap)/2)],widthOfStrip:chip+.595*unit};
}
function hit(g,px,py){
 if(py>=1&&py<g.button+4){
   for(let i=0;i<2;i++)if(px>=g.controls[i]-1&&px<g.controls[i]+g.button+1)return i?'lock':'close';
 }
 const half=Math.max(g.n*.5+g.rotate,g.button+g.gap);
 if(Math.abs(px-g.center)<=half+2&&py>=g.button&&py<=g.y+g.n+g.rotate+2)return 'drag';
 return '';
}
let atlas,table,head,N;
const frames=new Map();
function sprite(key,i=0){
 const id=key+':'+i;
 if(frames.has(id))return frames.get(id);
 if(!atlas){
   atlas=require('node:fs').readFileSync(require.resolve('../assets/sprites.bin'));
   head=atlas.indexOf(10)+1;
   const meta=JSON.parse(atlas.subarray(0,head));N=meta.size;table=meta.index;
   if(N!==256)throw Error('Bad sprite size');
 }
 const [offset,count]=table[key][i];
 // A single output chunk avoids inflating to temporary chunks and joining them.
 const f=inflateSync(atlas.subarray(head+offset,head+offset+count),{chunkSize:4*N*N+1,maxOutputLength:4*N*N});
 if(f.length!==4*N*N)throw Error('Bad sprite');
 for(let p=4;p<f.length;p++)f[p]+=f[p-4];
 // Only the nine fixed glyphs benefit from a full-resolution cache.
 if(table[key].length===1)frames.set(id,f);
 return f;
}
// All blending below uses premultiplied BGRA. Source photos and sprites are straight RGBA.
function blit(out,j,r,g,b,a){
 if(!(a>0))return;
 a=Math.min(1,a);const rem=1-a;
 out[j]=round(b*a+out[j]*rem);out[j+1]=round(g*a+out[j+1]*rem);
 out[j+2]=round(r*a+out[j+2]*rem);out[j+3]=round(255*a+out[j+3]*rem)
}
function photo(out,geom,src,angle,squash,lift,opacity){
 const {width,n,x:left,y:top}=geom;
 const d=Math.sqrt(src.length/4),r=n/2,theta=angle*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta);
 const pad=angle?geom.rotate:0,factor=d/n;
 const samples=factor>3?3:factor>1.25?2:1;
 for(let y=-pad;y<n+pad;y++)for(let x=-pad;x<n+pad;x++){
   let a=0,red=0,green=0,blue=0;
   for(let py=0;py<samples;py++)for(let px=0;px<samples;px++){
     const dx=x+(px+.5)/samples-r,dy=y+(py+.5)/samples-r;
     const u=((ca*dx+sa*dy)/(1+.5*squash)+r)*factor-.5;
     const v=((ca*dy-sa*dx-r)/(1-squash)+n)*factor-.5;
     const baseX=Math.floor(u),baseY=Math.floor(v);
     for(let sy=baseY;sy<=baseY+1;sy++)for(let sx=baseX;sx<=baseX+1;sx++){
       if(sx<0||sy<0||sx>=d||sy>=d)continue;
       const j=4*(sy*d+sx);
       const w=(1-Math.abs(u-sx))*(1-Math.abs(v-sy))*src[j+3];
       a+=w;red+=w*src[j];green+=w*src[j+1];blue+=w*src[j+2];
     }
   }
   if(a)blit(out,4*((top+y-lift)*width+left+x),red/a,green/a,blue/a,a*opacity/(255*samples*samples));
 }
}
function glyph(out,g,mask,tone,hue,opacity){
 for(let y=0;y<g.n;y++)for(let x=0;x<g.n;x++){
   const i=y*g.n+x,j=4*((g.y+y)*g.width+g.x+x);
   const a=mask[i];
   const shade=Math.max(x?mask[i-1]:0,x+1<g.n?mask[i+1]:0,mask[i-g.n]||0,mask[i+g.n]||0);
   if(shade)blit(out,j,7,10,17,.27*shade*(1-a/255)*opacity/255);
   if(!a)continue;
   const c=tone||rgba,k=tone?0:4*(Math.floor(y*H/g.n)*W+Math.floor(x*W/g.n));
   blit(out,j,255+(c[k]-255)*hue,255+(c[k+1]-255)*hue,255+(c[k+2]-255)*hue,a*opacity/255)
 }
}
const aspects={capsule:[1.2,.96],star:[1.07,1.03],flower:[.99,.99],shield:[1,.99],paw:[1.02,1],circle:[.97,.97]};
function paintShape(out,g,name,cx,cy,w,h,tone,mat,opacity){
 if(opacity<=.001||w<.5||h<.5)return;
 const mask=['circle','capsule','bar'].includes(name)?null:sprite(name);
 const left=Math.max(0,Math.floor(cx-w/2-1)),top=Math.max(0,Math.floor(cy-h/2-1));
 const right=Math.min(g.width,Math.ceil(cx+w/2+1)),bottom=Math.min(g.height,Math.ceil(cy+h/2+1));
 const half=h/2;
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
   const dx=x+.5-cx,dy=y+.5-cy,u=dx/w+.5,v=dy/h+.5;
   let alpha;
   if(mask){
     if(u<=0||u>=1||v<=0||v>=1)continue;
     let sum=0;
     for(let sy=-1;sy<=1;sy+=2)for(let sx=-1;sx<=1;sx+=2){
       const tx=Math.floor((u+sx*.25/w)*N),ty=Math.floor((v+sy*.25/h)*N);
       if(tx>=0&&ty>=0&&tx<N&&ty<N)sum+=mask[4*(tx+ty*N)+3];
     }
     alpha=sum/1020;
   }else{
     const tx=Math.max(0,Math.abs(dx)-(w-h)/2);
     alpha=limit(half+.5-Math.sqrt(tx*tx+dy*dy));
   }
   if(!alpha)continue;
   const c=tone||rgba,k=tone?0:4*(round(limit(v)*(H-1))*W+round(limit(u)*(W-1)));
   let shade=0,sat=1;
   if(mat==='frosted'){
     const noise=((x*41+y*67+x*y*7)&31)/31;
     shade=.14+.1*(1-v)+noise*.075;sat=.85;
   }
   const white=255*limit(shade),scale=(1-limit(shade))*sat;
   blit(out,4*(y*g.width+x),c[k]*scale+white,c[k+1]*scale+white,c[k+2]*scale+white,opacity*alpha);
 }
}
const sleepCycle=2000*Math.PI/2.38;
const sleepSpeed=[.55,.76,1,1.27,1.62];
// The native window copies each frame on present. Snapshot consumers still
// get an independent Buffer unless they explicitly opt into reuse.
function painter({reuseOutput=false}={}){
 const clock=createPose();
 let lastLevel=-1;
 let prev,oldKey='',since=0,elapsed=0,phase=.355,base=null,blendStart=0,to,from,position;
 let lastIcon,lastAngle,bits,output,sheetKey,lastIndex=-1,spriteLayer;
 const scaled=new Map();
 function releaseSprites(){
   scaled.clear();sheetKey=null;lastIndex=-1;spriteLayer=null;
 }
 function release(){
   releaseSprites();output=null;bits=null;lastIcon=null;
   frames.clear();atlas=table=null;
 }
 function paint(now,v,status,g,pixels,hover=0,hot=''){
   const busy=status.active>0,key=v.source+'-'+Number(busy),step=Math.max(0,Math.min(100,now-(prev??now)));
   const changed=key!==oldKey;
   if(changed){since=now;elapsed=0;base=oldKey.startsWith('keyboard')&&key.startsWith('keyboard')?(busy?'rise':'rest'):null;oldKey=key}
   prev=now;
   const measured=status.signal?.level;
   const usable=n=>Number.isInteger(n)&&n>=0&&n<7;
   if(usable(measured))lastLevel=measured;
   else if(usable(status.signal?.displayLevel))lastLevel=status.signal.displayLevel;
   const level=lastLevel;
   const flags=indicators(v,status).map(Number);
   // On first use there is no previous color. Wait for a reading rather than inventing a tier.
   if(level<0)flags[1]=0;
   const [b,r,m]=flags;
   const shift=r?(b-m)*.1375:0;
   const target=[b,r,m,shift,r?v.widthOn?v.width/200+.055:.325:b&&m ? .0275 : -.11];
   if(to&&target.slice(0,3).every((x,i)=>x===to[i])&&target[4]!==to[4]){
     // Width is a continuous control, never apply visibility easing to its new gap.
     to[4]=target[4];from[4]=target[4];if(position)position[4]=target[4];
   }
   if(!to||to.some((x,i)=>x!==target[i])){
     from=position||target;to=target;blendStart=now;
   }
   const transition=now-blendStart<490&&to.some((v,i)=>v!==from[i]);
   const fraction=transition?ease((now-blendStart)/490):1;
   position=from.map((a,i)=>a+(to[i]-a)*fraction);
   const [bolt,bar,marker,move,gap]=position;
   const {width,height,n,center,aux,barY,chip,unit}=g;
   const length=width*height*4;
   const out=output?.length===length?output.fill(0):Buffer.alloc(length);
   if(reuseOutput)output=out;
   const iconInk=color(v,'icon',level),barInk=color(v,'bar',level),markInk=color(v,'marker',level);
   const rainbow=(!iconInk&&v.source==='gpt'&&(busy||now-since<660))||(!barInk&&bar>0)||(!markInk&&marker>0);
   if(rainbow){phase=(phase+step/(1000*(v.paceOn?v.pace:8.6)))%1;field(phase)}
   const alpha=v.opacity/100;
   const dog=v.source==='keyboard',custom=v.source==='dog'||(v.source==='custom'&&!!pixels);
   const p=clock.frame(now,custom?{...v,custom:true}:v,busy,changed);
   let sleeping=false;
   if(dog){
     const tm=now-since;
     if(base&&tm>=(busy?560:720)){base=null;elapsed=0}
     sleeping=!busy&&!base;
     if(!base)elapsed+=step*(busy?[.58,.78,1,1.24,1.53][v.keyRate-1]:sleepSpeed[v.sleepRate-1]);
     const sheet=base||(busy?'type':'sleep');
     const warm=table?null:sprite(sheet,0);
     const count=table[sheet].length;
     const index=base?Math.min(count-1,Math.floor(tm/40)):busy?Math.floor(elapsed*2.42/3000*count)%count:Math.round(elapsed*count/sleepCycle)%count;
     const key=sheet+'/'+n+'/'+alpha;
     if(key!==sheetKey){releaseSprites();sheetKey=key}
     // Only cache one complete loop at its rendered size, never whole windows.
     // Big or one-shot poses reuse a single transparent scratch layer.
     if(lastIndex!==index){
       const bytes=n*n*4,keep=!base&&count*bytes<=8*1024*1024;
       let layer=scaled.get(index);
       if(!layer){
         layer=!keep&&spriteLayer?.length===bytes?spriteLayer.fill(0):Buffer.alloc(bytes);
         photo(layer,{width:n,n,x:0,y:0},index===0&&warm?warm:sprite(sheet,index),0,0,0,alpha);
         if(keep)scaled.set(index,layer);
       }
       spriteLayer=layer;lastIndex=index;
     }
     for(let row=0;row<n;row++)spriteLayer.copy(out,4*((row+g.y)*width+g.x),4*row*n,4*(row+1)*n);
   }else if(custom){
     if(sheetKey)releaseSprites();
     photo(out,g,v.source==='dog'?sprite('portrait'):pixels,p.angle,p.squash,round(p.up*v.jump*n/100),p.weight*alpha);
   }else{
     if(sheetKey)releaseSprites();
     if(lastIcon!==n||lastAngle!==p.angle){bits=mask(n,p.angle);lastAngle=p.angle;lastIcon=n}
     glyph(out,g,bits,iconInk,p.hue,p.weight*alpha);
   }
   const cx=center+move*unit;
   const opacity=(mat,frost)=>mat==='solid'?1:1-frost/100;
   paintShape(out,g,'bar',cx,barY,chip*(.62+.38*bar),unit*.137,barInk,v.material,alpha*bar*opacity(v.material,v.veil));
   paintShape(out,g,'bolt',cx-gap*unit-aux*.5,barY,aux,aux,[255,218,66],'solid',alpha*bolt);
   const [mw,mh]=aspects[v.shape];
   paintShape(out,g,v.shape,cx+gap*unit+aux*.5,barY,aux*mw,aux*mh,markInk,v.coat,alpha*marker*opacity(v.coat,v.frosted));
   if(hover>0)for(let i=0;i<2;i++){
     const selected=hot===(i?'lock':'close'),d=g.button,cx=g.controls[i]+d/2,y=d/2+2;
     paintShape(out,g,'circle',cx,y,d,d,selected?i?[62,128,201]:[197,52,67]:[42,46,59],'solid',hover*.98);
     paintShape(out,g,i?(v.locked?'lock':'free'):'close',cx,y,d*.67,d*.67,[255,255,255],'solid',hover);
   }
   // Status transitions never inherit the idle dog's low-power cadence.
   // Each layer still advances from elapsed time, independently of draw frequency.
   const delay=transition?1000/60:sleeping?Math.min(1000/30,sleepCycle/(table.sleep.length*sleepSpeed[v.sleepRate-1])):dog||p.angle||p.up?23:35;
   return {bitmap:out,phase:rainbow?phase:null,animate:dog||rainbow||p.animate||transition,delay,transition,sleeping};
 }
 paint.release=release;
 return paint;
}
module.exports={painter,geometry,hit,indicators,actualSize};
