'use strict';
// A passive, transient layer. The avatar keeps its own size, drag origin and hit targets.
const {color,field,rgba,W,H}=require('./colour.cjs');
const {round,ceil,min,max,sqrt}=Math;
const clamp=(v,low=0,high=1)=>max(low,min(v,high));
const ease=x=>x*x*(3-2*x);
const defaultText='需要用户确认';
let glyphApi;
function fonts(){
 if(glyphApi)return glyphApi;
 // window.cjs verifies the bundled native binding before its first use.
 const {native}=require('./window.cjs'),ffi=require('./vendor/koffi.node');
 const gdi=ffi.load('gdi32.dll'),user=ffi.load('user32.dll');
 glyphApi={...native,ffi,
   createFont:gdi.func('uintptr_t CreateFontW(int,int,int,int,int,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,const char16_t*)'),
   flush:gdi.func('int GdiFlush()'),background:gdi.func('int SetBkMode(uintptr_t,int)'),
   parameters:user.func('int SystemParametersInfoW(uint32_t,uint32_t,void*,uint32_t)'),
   color:gdi.func('uint32_t SetTextColor(uintptr_t,uint32_t)'),
   draw:user.func('int DrawTextW(uintptr_t,const char16_t*,int,void*,uint32_t)')
 };
 return glyphApi;
}
// Render a local system font into a small grayscale coverage mask. No font file,
// screen pixels, user interactions or window titles are read for text rendering.
function textMask(text,k){
 const api=fonts(),s=k>=3?2:4;
 const fontSize=round(40/3*k*s);
 const dc=api.CreateCompatibleDC(0);
 let font,oldFont,bmp,oldBmp;
 try{
   if(!dc)throw Error('notice DC');
   font=api.createFont(-fontSize,0,0,0,700,0,0,0,1,0,0,4,0,'Microsoft YaHei UI');
   if(!font||!(oldFont=api.SelectObject(dc,font)))throw Error('notice font');
   const rect=new Int32Array(4),flags=0x820; // DT_SINGLELINE | DT_NOPREFIX
   if(!api.draw(dc,text,-1,rect,flags|0x400))throw Error('notice measure');
   const w=clamp(ceil(rect[2]/s)+2,1,2400),h=round(32*k),sw=w*s,sh=h*s;
   const info=new Int32Array(11);info[0]=40;info[1]=sw;info[2]=-sh;info[3]=(32<<16)|1;
   const slot=Buffer.alloc(8);
   bmp=api.CreateDIBSection(dc,info,0,slot,0,0);
   if(!bmp||!(oldBmp=api.SelectObject(dc,bmp))||!slot.readBigUInt64LE())throw Error('notice DIB');
   const view=new Uint8Array(api.ffi.view(slot.readBigUInt64LE(),sw*sh*4));
   view.fill(0);
   api.background(dc,1);api.color(dc,0xffffff);
   rect.set([0,0,sw,sh]);
   if(!api.draw(dc,text,-1,rect,flags|5)||!api.flush())throw Error('notice draw');
   const pixels=Buffer.alloc(w*h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     let sum=0;
     for(let i=0;i<s;i++){
       let p=((y*s+i)*sw+x*s)*4+1;
       for(let j=0;j<s;j++,p+=4)sum+=view[p];
     }
     pixels[y*w+x]=round(sum/(s*s));
   }
   return {pixels,w,h};
 }finally{
   if(oldBmp)api.SelectObject(dc,oldBmp);
   if(oldFont)api.SelectObject(dc,oldFont);
   if(bmp)api.DeleteObject(bmp);
   if(font)api.DeleteObject(font);
   if(dc)api.DeleteDC(dc);
 }
}
function layout(v,n,maxWidth){
 const text=message(v);
 const icon=v.noticeIcon!==false;
 let k=clamp(n/100,.25,6),mask,width;
 for(let i=0;i<3;i++){
   mask=textMask(text,k);width=round((icon?45:28)*k)+mask.w;
   if(width<=maxWidth)break;
   k=max(.25,k*(maxWidth-2)/width);
 }
 return {k,mask,icon,width:min(width,maxWidth),height:mask.h};
}
function toneFor(v,status){
 const good=n=>Number.isInteger(n)&&n>=0&&n<=6;
 const signal=status.signal,level=good(signal?.level)?signal.level:signal?.displayLevel;
 if(!v.noticeColor||v.noticeSync&&!good(level))return [226,29,54];
 return color(v,'notice',level);
}
function render(layout,v,tone,clock,phase){
 const {width:w,height:h,mask,icon,k}=layout,r=h/2;
 const bitmap=Buffer.alloc(w*h*4),frost=v.noticeMat==='frosted';
 const opacity=frost?1-clamp((v.noticeAlpha??25)/100):1;
 const red=tone&&tone[0]===226&&tone[1]===29&&tone[2]===54;
 if(!tone)field(phase??(clock/(1000*(v.paceOn?v.pace:8.6)))%1);
 // Light custom swatches and the pastel rainbow need dark lettering. Keep the
 // text fully opaque even if only the backing material is made transparent.
 const bright=!tone||tone[0]*.299+tone[1]*.587+tone[2]*.114>154;
 const ink=bright?26:255,iconX=k*19,textX=icon?round(32*k):round((w-mask.w)/2);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const fx=x+.5,fy=y+.5,dx=max(0,Math.abs(fx-w/2)-(w-h)/2),dy=fy-r;
   const distance=r+.5-sqrt(dx*dx+dy*dy);
   if(distance<=0)continue;
   const u=fx/w,t=fy/h,edge=1-clamp(distance-k*.74);
   const c=tone||rgba,j=tone?0:4*(round(t*(H-1))*W+round(u*(W-1)));
   const shade=frost?.14+.1*(1-t)+((x*41+y*67+x*y*7)&31)*.075/31:0;
   const white=shade+(1-shade)*edge*.28,scale=(1-white)*(frost?.85:1);
   const d=red?(.48*u+.52*t):0;
   const cr=(c[j]-22*d)*scale+white*255,cg=(c[j+1]-13*d)*scale+white*255,cb=(c[j+2]-12*d)*scale+white*255;
   let coverage=0;
   if(x>=textX&&x<textX+mask.w)coverage=mask.pixels[y*mask.w+x-textX]/255;
   const px=fx-iconX,circle=icon?clamp(7.5*k+.5-sqrt(px*px+dy*dy)):0;
   let mark=0;
   if(circle){
     const stem=dy-clamp(dy,-3.8*k,.6*k),dot=dy-3.4*k;
     mark=max(clamp(.84*k+.5-sqrt(px*px+stem*stem)),clamp(k+.5-sqrt(px*px+dot*dot)));
     coverage=circle*(1-mark);
   }
   const a=clamp(distance),base=(1-coverage)*(opacity+(1-opacity)*mark)*a,foreground=coverage*a;
   const i=(y*w+x)*4;
   bitmap[i]=round(cb*base+ink*foreground);
   bitmap[i+1]=round(cg*base+ink*foreground);
   bitmap[i+2]=round(cr*base+ink*foreground);
   bitmap[i+3]=round(255*(base+foreground));
 }
 return {bitmap,width:w,height:h};
}
function message(v){
 const text=Array.from(String(v.noticeText||'').trim()).slice(0,16).join('')||defaultText;
 return v.language==='en'&&text===defaultText?'Input needed':text;
}
function renderNotice(v,status,n,clock=0,phase=null){
 return render(layout(v,n,2100),v,toneFor(v,status),clock,phase);
}
function monitor(api,g,origin){
 const x=origin.x+g.x,y=origin.y+g.y;
 const rect=new Int32Array([x,y,x+g.n,y+g.n]),info=new Int32Array(10);info[0]=40;
 if(!api.native.GetMonitorInfoW(api.native.MonitorFromRect(rect,2),info))throw Error('notice monitor');
 return {left:info[1],top:info[2],right:info[3],bottom:info[4]};
}
function place(g,origin,bounds,layout,hover){
 const {width,height,k}=layout;
 const gap=round(6*k),left=bounds.left,top=bounds.top;
 const x=clamp(round(origin.x+g.center-width/2),left,bounds.right-width);
 const above=origin.y+g.y-g.jump-g.rotate-round(14*k)-height;
 const tools=origin.y-gap-height;
 // Reserve the same side when hovering to keep the alert from jumping across the avatar.
 let y=hover?min(above,tools):above;
 if(min(above,tools)<top){
   const below=origin.y+g.barY+ceil(g.unit*.13)+gap;
   y=below+height<=bounds.bottom?below:max(top,above);
 }
 return {x,y:clamp(y,top,bounds.bottom-height)};
}
function clientAnimation(){
 const flag=new Int32Array(1);
 return !fonts().parameters(0x1042,0,flag,0)||!!flag[0]; // SPI_GETCLIENTAREAANIMATION
}
function createNotice(api,title,canAnimate=clientAnimation){
 let win,bounds,areaKey,layoutKey,styleKey,box,image,position,lastFrame,reassert=0;
 let progress=0,direction=0,stamp=0;
 function hide(){
   if(position)win?.hide();
   progress=direction=stamp=0;position=null;areaKey=null;
 }
 function close(){hide();win?.close();win=null;image=box=null;layoutKey=null}
 function update({v,status,g,origin,clock,hover,phase}){
   if(!v.show||!v.opacity){hide();return Infinity}
   if(!status.waiting&&!position)return Infinity;
   // Only the request ending fades out. A hide/close command always wins.
   // Reverse the same timeline at the current playhead, even mid-transition.
   const target=Number(!!status.waiting);
   progress=clamp(progress+direction*max(0,clock-stamp)/220);
   stamp=clock;
   if(progress!==target&&!canAnimate())progress=target;
   direction=Math.sign(target-progress);
   if(!target&&!progress){hide();return Infinity}
   if(!win){win=api.create(title+' · 确认');win.lock(false)}
   win.pump();
   const region=[origin.x,origin.y,g.x,g.y,g.n].join('/');
   if(region!==areaKey||clock>=reassert){
     bounds=monitor(api,g,origin);areaKey=region;
     api.native.SetWindowPos(win.hwnd,-1,0,0,0,0,0x13);
     reassert=clock+1800;
   }
   const maxWidth=min(2100,bounds.right-bounds.left);
   const sizeKey=[g.n,maxWidth,v.noticeIcon,message(v)].join('/');
   if(sizeKey!==layoutKey){box=layout(v,g.n,maxWidth);layoutKey=sizeKey;image=null}
   const tone=toneFor(v,status),key=[v.noticeMat,v.noticeAlpha,tone].join('/');
   const repaint=!image||key!==styleKey||(!tone&&clock-lastFrame>=31);
   if(repaint){image=render(box,v,tone,clock,phase);lastFrame=clock;styleKey=key}
   const {x,y}=place(g,origin,bounds,box,hover);
   const fraction=ease(progress);
   const py=clamp(y+round((1-fraction)*box.height*.25),bounds.top,bounds.bottom-box.height);
   const alpha=round(v.opacity*2.55*fraction)/255;
   if(repaint||!position||x!==position.x||py!==position.py||alpha!==position.alpha){
     win.present(image.bitmap,image.width,image.height,x,py,alpha,repaint||!position);
     position={x,py,alpha};
   }
   return direction?16:!tone?33:Infinity;
 }
 return {update,hide,close};
}
module.exports={createNotice,renderNotice};
