// One local GIF decoder for both hosts. Exclude comments, application extensions
// and unrelated trailing bytes. Cache only icon-size frames, not full-size bitmaps.
function readStatusGif(data,{keepClean=true,validateOnly=false}={}){
 const fail=()=>{throw Error('Invalid or unsupported GIF')};
 if(!(data instanceof Uint8Array)||data.length>16*1024*1024)fail();
 let p=0;
 function take(n){if(n<0||p+n>data.length)fail();const s=data.subarray(p,p+n);p+=n;return s}
 function byte(){if(p>=data.length)fail();return data[p++]}
 function word(){return byte()+256*byte()}
 function table(flags){return flags&128?take(6<<(flags&7)):null}
 function blocks(collect){
   const start=p;let length=0;
   for(let n=byte();n;n=byte()){take(n);length+=n}
   if(!collect)return;
   const bytes=new Uint8Array(length);let pos=0;
   for(let i=start;data[i];){const size=data[i++];bytes.set(data.subarray(i,i+size),pos);i+=size;pos+=size}
   return bytes;
 }
 if(!['GIF87a','GIF89a'].includes(String.fromCharCode(...take(6))))fail();
 const width=word(),height=word(),opts=byte();
 if(!width||!height||width*height>16777216)fail();
 take(2);
 const main=table(opts),frames=[],parts=[data.subarray(0,p)];
 let ctl=null,total=0;
 while(true){
   const start=p,tag=byte();
   if(tag===59){parts.push(data.subarray(start,p));break}
   if(tag===33){
     const ext=byte();
     if(ext!==249){blocks(false);continue}
     if(ctl||byte()!==4)fail();
     const flags=byte(),delay=word(),index=byte();
     if(byte()!==0)fail();
     ctl={clear:(flags>>2)&7,transparent:flags&1?index:-1,ms:delay<2?100:delay*10};
     parts.push(data.subarray(start,p));continue;
   }
   if(tag!==44)fail();
   const x=word(),y=word(),w=word(),h=word(),flags=byte(),pal=table(flags)||main,min=byte();
   total+=w*h;
   if(!w||!h||x+w>width||y+h>height||!pal||min<2||min>8||frames.length>=1500||total>100000000)fail();
   frames.push({x,y,w,h,pal,min,interlaced:!!(flags&64),clear:0,transparent:-1,ms:100,...ctl,bytes:blocks(true)});
   parts.push(data.subarray(start,p));ctl=null;
 }
 if(!frames.length||ctl)fail();
 const size=Math.min(192,Math.floor(Math.sqrt(4194304/frames.length)));
 const ratio=size/Math.max(width,height),dw=Math.max(1,Math.round(width*ratio)),dh=Math.max(1,Math.round(height*ratio));
 const left=Math.floor((size-dw)/2),top=Math.floor((size-dh)/2);
 const canvas=new Uint8Array(size*size*4),prefix=new Uint16Array(4096),suffix=new Uint8Array(4096),stack=new Uint8Array(4097);
 const indices=new Uint8Array(frames.reduce((m,f)=>Math.max(m,f.w*f.h),0));
 function unpack({bytes,min,w,h}){
   const clear=1<<min,end=clear+1,count=w*h;
   let ended=false,bit=0,width=min+1,next=end+1,last=-1,at=0,first=0;
   while(bit+width<=bytes.length*8){
     const pos=bit>>3;
     let code=((bytes[pos]|bytes[pos+1]<<8|bytes[pos+2]<<16)>>(bit&7))&((1<<width)-1);
     bit+=width;
     if(code===clear){width=min+1;next=end+1;last=-1;continue}
     if(code===end){ended=true;break}
     const original=code;
     let n=0;
     if(code===next&&last!==-1){stack[n++]=first;code=last}
     else if(code>=next)fail();
     while(code>=clear){
       if(code<=end||code>=next||n>=4096)fail();
       stack[n++]=suffix[code];code=prefix[code]
     }
     first=code;stack[n++]=code;
     if(at+n>count)fail();
     while(n)indices[at++]=stack[--n];
     if(last>=0&&next<4096){
       prefix[next]=last;suffix[next]=first;next++;
       if(next===(1<<width)&&width<12)width++;
     }
     last=original;
   }
   if(at!==count||!ended)fail();
 }
 const images=[],deadlines=[];let duration=0;
 for(const f of frames){
   unpack(f);
   const restore=f.clear===3?canvas.slice():null;
   let rows;
   if(f.interlaced){
     rows=new Uint32Array(f.h);let k=0;
     for(const [start,step]of [[0,8],[4,8],[2,4],[1,2]])for(let y=start;y<f.h;y+=step)rows[y]=k++;
   }
   function paint(erase){
     for(let y=0;y<dh;y++){
       const sy=Math.floor((y+.5)*height/dh)-f.y;
       if(sy<0||sy>=f.h)continue;
       const offset=(rows?rows[sy]:sy)*f.w;
       for(let x=0;x<dw;x++){
         const sx=Math.floor((x+.5)*width/dw)-f.x;
         if(sx<0||sx>=f.w)continue;
         const j=4*((top+y)*size+left+x);
         if(erase){canvas.fill(0,j,j+4);continue}
         const color=indices[offset+sx];
         if(color===f.transparent)continue;
         const k=color*3;if(k+2>=f.pal.length)fail();
         canvas[j]=f.pal[k];canvas[j+1]=f.pal[k+1];canvas[j+2]=f.pal[k+2];canvas[j+3]=255;
       }
     }
   }
   paint(false);
   if(!validateOnly){images.push(canvas.slice());deadlines.push(duration+=f.ms)}
   if(f.clear===2)paint(true);else if(restore)canvas.set(restore);
 }
 let clean;
 if(keepClean){
   clean=new Uint8Array(parts.reduce((n,b)=>n+b.length,0));
   let offset=0;
   for(const part of parts){clean.set(part,offset);offset+=part.length}
 }
 if(validateOnly)return {clean};
 return {size,duration,count:images.length,clean,
   frame(time){
     const now=Math.max(0,time)%duration;
     let lo=0,hi=images.length-1;
     while(lo<hi){const m=(lo+hi)>>1;if(now<deadlines[m])hi=m;else lo=m+1}
     return {index:lo,bytes:images[lo],delay:deadlines[lo]-now};
   }};
}
if(typeof module!=='undefined'&&module.exports)module.exports=readStatusGif;
