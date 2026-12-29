'use strict';
// One non-activating layered window, drawn only in the existing local MCP server.
// No polling for keyboard input, global event hooks, shell or browser process.
const {createHash}=require('node:crypto');
const binary=require.resolve('./vendor/koffi.node');
if(createHash('sha256').update(require('node:fs').readFileSync(binary)).digest('hex')!=='eb0587c804bb76262968bf83028528da4dc2d4322f558845cce205c709e2ba20')throw Error('Display component mismatch');
const ffi=require(binary);
const user=ffi.load('user32.dll'), kernel=ffi.load('kernel32.dll'),gdi=ffi.load('gdi32.dll');
const native={};
for(const [lib,decls] of [
 [kernel,[
 'uintptr_t CreateMutexW(void*, int, const char16_t*)','uint32_t WaitForSingleObject(uintptr_t,uint32_t)',
 'int ReleaseMutex(uintptr_t)','int CloseHandle(uintptr_t)','uint32_t GetLastError()'
 ]],
 [user,[
 'intptr_t SetThreadDpiAwarenessContext(intptr_t)','int GetSystemMetrics(int)','uint32_t GetDpiForWindow(uintptr_t)',
 'uintptr_t MonitorFromRect(void*,uint32_t)','int GetMonitorInfoW(uintptr_t,void*)',
 'uintptr_t CreateWindowExW(uint32_t,const char16_t*,const char16_t*,uint32_t,int,int,int,int,uintptr_t,uintptr_t,uintptr_t,void*)',
 'int SetWindowPos(uintptr_t,intptr_t,int,int,int,int,uint32_t)','int ShowWindow(uintptr_t,int)',
 'int IsWindowVisible(uintptr_t)','int IsWindow(uintptr_t)','int DestroyWindow(uintptr_t)',
 'uintptr_t FindWindowW(const char16_t*,const char16_t*)','int GetWindowRect(uintptr_t,void*)',
 'int GetWindowLongW(uintptr_t,int)','int SetWindowLongW(uintptr_t,int,int)',
 'int UpdateLayeredWindow(uintptr_t,uintptr_t,void*,void*,uintptr_t,void*,uint32_t,void*,uint32_t)',
 'int PeekMessageW(void*,uintptr_t,uint32_t,uint32_t,uint32_t)','intptr_t DispatchMessageW(void*)',
 'uintptr_t SetCapture(uintptr_t)','int ReleaseCapture()','uintptr_t GetCapture()','int GetCursorPos(void*)',
 'uintptr_t GetForegroundWindow()'
 ]],
 [gdi,[
 'uintptr_t CreateCompatibleDC(uintptr_t)','int DeleteDC(uintptr_t)',
 'uintptr_t CreateDIBSection(uintptr_t,void*,uint32_t,void*,uintptr_t,uint32_t)',
 'uintptr_t SelectObject(uintptr_t,uintptr_t)','int DeleteObject(uintptr_t)'
 ]]
]){
 for(const decl of decls)native[decl.match(/ (\w+)\(/)[1]]=lib.func(decl);
}
const TOP=8,LAYER=0x80000,TOOL=0x80,NOACTIVATE=0x08000000,PASS=32,STYLE=TOP|LAYER|TOOL|NOACTIVATE;
const pair=(x,y)=>new Int32Array([x,y]);
function check(ok,label){if(!ok)throw Error(label+' '+native.GetLastError());return ok}
function area(){
 const metric=native.GetSystemMetrics;
 return {left:metric(76),top:metric(77),width:metric(78),height:metric(79)};
}
const limit=(v,l,h)=>Math.max(l,Math.min(h,v));
function place(bounds,n,x,y,lift=0,frame=null){
 const auto=x==null||y==null;
 const left=auto?0:Math.round(bounds.left+(bounds.width-n)*x);
 const top=auto?0:Math.round(bounds.top+(bounds.height-n)*y);
 const rc=new Int32Array([left,top,left+n,top+n]);
 const info=new Int32Array(10);info[0]=40;
 check(native.GetMonitorInfoW(native.MonitorFromRect(rc,auto?1:2),info),'monitor');
 // Reset to the work area above the clock. Dragging may use the entire monitor.
 if(frame){
   const {x:insetX,y:insetY,width,height}=frame;
   const rawX=auto?info[7]-22-width:left-insetX;
   const rawY=auto?info[8]-18-height:top-insetY;
   return {x:limit(rawX,info[1],Math.max(info[1],info[3]-width)),y:limit(rawY,info[2],Math.max(info[2],info[4]-height))};
 }
 if(auto)return {x:info[7]-22-n,y:info[8]-18-n};
 return {x:limit(left,info[1],info[3]-n),y:limit(top,info[2]+lift,info[4]-n)};
}
function normalized(bounds,n,x,y){
 return {x:limit((x-bounds.left)/Math.max(1,bounds.width-n),0,1),y:limit((y-bounds.top)/Math.max(1,bounds.height-n),0,1)};
}
function windowName(dir){
 return 'Codex 工作状态监视 '+createHash('sha256').update(dir.toLowerCase().replaceAll('/','\\')).digest('hex').slice(0,20);
}
function acquire(name){
 const token=check(native.CreateMutexW(null,0,'Local\\'+name),'mutex');
 let owned=false;
 return {claim(){
   if(owned)return true;
   const r=native.WaitForSingleObject(token,0);
   if(r!==0&&r!==128&&r!==258)throw Error('Unable to elect host');
   owned=r===0||r===128;
   return owned;
 },close(){if(owned)native.ReleaseMutex(token);native.CloseHandle(token)}};
}
// The slider section never contains identifiers. The separate effort mailbox holds
// only pending per-turn lookups and disappears when the last local handle closes.
function liveChannel(title,kind='appearance'){
 const create=kernel.func('uintptr_t CreateFileMappingW(intptr_t,void*,uint32_t,uint32_t,uint32_t,const char16_t*)');
 const map=kernel.func('uintptr_t MapViewOfFile(uintptr_t,uint32_t,uint32_t,uint32_t,size_t)');
 const unmap=kernel.func('int UnmapViewOfFile(uintptr_t)');
 const label='Local\\'+title+'-'+kind+'-v1';
 const section=check(create(-1,null,4,0,4096,label),'section');
 let address,mutex,view,seen=0,current=null;
 function close(){
   view=null;
   if(mutex)native.CloseHandle(mutex);
   if(address)unmap(address);
   native.CloseHandle(section);
 }
 try{
   mutex=check(native.CreateMutexW(null,0,label+'-guard'),'section guard');
   address=check(map(section,2,0,0,4096),'section view');
   view=Buffer.from(ffi.view(address,4096));
 }catch(e){close();throw e}
 function lock(ms){
    const code=native.WaitForSingleObject(mutex,ms);
    return code===0||code===128;
 }
 function read(){
   const len=view.readUInt32LE(4);
   return len>0&&len<=4088?JSON.parse(view.toString('utf8',8,8+len)):null;
 }
 function write(event){
   const payload=Buffer.from(JSON.stringify(event));
   if(payload.length>4088)return false;
   if(kind==='effort'||kind==='questions')view.fill(0,8);
   payload.copy(view,8);
   view.writeUInt32LE(payload.length,4);
   view.writeUInt32LE(((view.readUInt32LE(0)+1)>>>0)||1,0);
   return true;
 }
 return {
   publish(event){
     if(!lock(4))return false;
     try{return write(event)}finally{native.ReleaseMutex(mutex)}
   },
   // Atomic edits keep simultaneous prompts from overwriting each other.
   pending(change){
     if((kind!=='effort'&&kind!=='questions')||!lock(10))return false;
     try{
       const queue=read();
       return write(change(Array.isArray(queue)?queue:[]));
     }finally{native.ReleaseMutex(mutex)}
   },
   latest(){
     if(view.readUInt32LE(0)===seen||!lock(0))return current;
     try{
       seen=view.readUInt32LE(0);
       current=read();
     }catch{current=null}finally{native.ReleaseMutex(mutex)}
     return current;
   },close
 };
}
const find=title=>native.FindWindowW('Static',title);
function location(title){
 const hwnd=find(title);
 if(!hwnd||!native.IsWindowVisible(hwnd))return null;
 const r=new Int32Array(4);if(!native.GetWindowRect(hwnd,r))return null;
 const style=native.GetWindowLongW(hwnd,-20);
 return {x:r[0],y:r[1],width:r[2]-r[0],height:r[3]-r[1],pass:!!(style&PASS),topmost:!!(style&TOP),noActivate:!!(style&NOACTIVATE),tool:!!(style&TOOL)};
}
function create(title){
 const oldDpi=native.SetThreadDpiAwarenessContext(-4);
 const hwnd=check(native.CreateWindowExW(STYLE|PASS,'STATIC',title,0x80000100,0,0,1,1,0,0,0,null),'window');
 const msg=Buffer.alloc(48),pointer=new Int32Array(2),zero=pair(0,0);
 let x=0,y=0,w=0,h=0,surface=null,dc=0,bitmap=0,oldBitmap=0,shown=false,unlocked=false,drag=null;
 function release(){
   if(dc){native.SelectObject(dc,oldBitmap);native.DeleteObject(bitmap);native.DeleteDC(dc)}
   surface=null;dc=0;bitmap=0;w=h=0;
 }
 function resize(width,height){
   if(width===w&&height===h)return;
   release();
   if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>2100||height>1500||width*height>2900000)throw Error('Invalid size');
   dc=check(native.CreateCompatibleDC(0),'dc');
   const info=new Int32Array(11);info[0]=40;info[1]=width;info[2]=-height;info[3]=(32<<16)|1;
   const slot=Buffer.alloc(8);
   bitmap=check(native.CreateDIBSection(dc,info,0,slot,0,0),'bitmap');
   const address=check(slot.readBigUInt64LE(),'pixels');
   oldBitmap=check(native.SelectObject(dc,bitmap),'select');
   surface=new Uint8Array(ffi.view(address,width*height*4));
   w=width;h=height;
 }
 function cancel(){
   drag=null;if(native.GetCapture()===hwnd)native.ReleaseCapture();
 }
 function position(){
   native.SetWindowPos(hwnd,-1,x,y,0,0,0x11);
 }
 let pressed='';
 function cursor(){
   return native.GetCursorPos(pointer)?{x:pointer[0]-x,y:pointer[1]-y}:{x:-1,y:-1};
 }
 function pump(hitTest){
   let dropped;
   for(let k=0;k<200&&native.PeekMessageW(msg,hwnd,0,0,1);k++){
     const m=msg.readUInt32LE(8);
     if(m===0x12||m===0x10)continue;
     if(m===0x201&&unlocked){
       const point=cursor(),hit=hitTest?hitTest(point.x,point.y):'drag';
       if(hit==='drag'){drag=[point.x,point.y];native.SetCapture(hwnd)}
       else if(hit==='lock'||hit==='close'){pressed=hit;native.SetCapture(hwnd)}
     }else if(m===0x202&&pressed){
       const point=cursor();
       if(pressed===hitTest?.(point.x,point.y))dropped={action:pressed};
       pressed='';cancel();
     }else if((m===0x200||m===0x202)&&drag){
       native.GetCursorPos(pointer);
       x=pointer[0]-drag[0];y=pointer[1]-drag[1];position();
       if(m===0x202||(msg.readUInt32LE(16)&1)===0){dropped={x,y};cancel()}
     }else native.DispatchMessageW(msg);
   }
   if(pressed&&native.GetCapture()!==hwnd)pressed='';
   if(drag&&native.GetCapture()!==hwnd){dropped={x,y};cancel()}
   return dropped;
 }
 function lock(edit){
   if(edit===unlocked)return;
   if(!edit){pressed='';cancel()}
   unlocked=edit;native.SetWindowLongW(hwnd,-20,STYLE|(edit?0:PASS));
   native.SetWindowPos(hwnd,-1,0,0,0,0,0x33);
 }
 function present(px,width,height,left,top,alpha,copy=true){
   if(drag)return;
   resize(width,height);
   if(copy)surface.set(px);
   x=left;y=top;
   const blend=Buffer.from([0,0,limit(Math.round(alpha*255),1,255),1]);
   check(native.UpdateLayeredWindow(hwnd,0,pair(x,y),pair(w,h),dc,zero,0,blend,2),'paint');
   if(!shown){
     check(native.SetWindowPos(hwnd,-1,0,0,0,0,0x53),'show');
     shown=true;
   }
 }
 function hide(){cancel();lock(false);if(shown)native.ShowWindow(hwnd,0);shown=false}
 function close(){
   hide();native.DestroyWindow(hwnd);release();
   if(oldDpi)native.SetThreadDpiAwarenessContext(oldDpi);
 }
 return {present,hide,close,lock,pump,cursor,get pressed(){return !!pressed},get dragging(){return !!drag},get hwnd(){return hwnd}};
}
// On a hook start, identify only the Codex host in our own parent chain.
// A shell running the hook is short-lived and MUST NOT count as the owner.
// Keep the process creation time with its PID to detect Windows PID reuse.
let hostApi;
function hostProcess(pid,ancestry=false){
 if(!Number.isInteger(pid)||pid<=0||pid>=0xffffffff)return;
 hostApi??={
   open:kernel.func('uintptr_t OpenProcess(uint32_t,int,uint32_t)'),
   times:kernel.func('int GetProcessTimes(uintptr_t,void*,void*,void*,void*)'),
   image:kernel.func('int QueryFullProcessImageNameW(uintptr_t,uint32_t,void*,void*)')
 };
 // Limited query + zero-time wait. No VM access or process control.
 const h=hostApi.open(0x101000,0,pid);
 if(!h)return native.GetLastError()===87?null:undefined;
 try{
   const wait=native.WaitForSingleObject(h,0);
   if(wait===0)return null;
   if(wait!==258)return;
   const t=Buffer.alloc(8);
   if(!hostApi.times(h,t,Buffer.alloc(8),Buffer.alloc(8),Buffer.alloc(8)))return;
   const born=t.readBigUInt64LE();
   if(!born)return;
   const result={born,key:pid+'-'+born.toString(16)};
   if(!ancestry)return result;
   const buf=Buffer.alloc(4096),size=new Uint32Array([buf.length/2]);
   if(!hostApi.image(h,0,buf,size))return;
   const exe=require('node:path').win32.basename(buf.toString('utf16le',0,size[0]*2)).toLowerCase();
   if(exe==='codex.exe')return {...result,host:true};
   if(!['cmd.exe','pwsh.exe','powershell.exe','node.exe','sh.exe','bash.exe'].includes(exe))return;
   // Windows x64 PROCESS_BASIC_INFORMATION.InheritedFromUniqueProcessId.
   hostApi.info??=ffi.load('ntdll.dll').func('int32_t NtQueryInformationProcess(uintptr_t,uint32_t,void*,uint32_t,void*)');
   const info=Buffer.alloc(48);
   if(hostApi.info(h,0,info,info.length,null)!==0)return;
   return {...result,parent:Number(info.readBigUInt64LE(40))};
 }finally{native.CloseHandle(h)}
}
function taskHost(){
 try{
   let pid=process.ppid,child=hostProcess(process.pid)?.born;
   if(!child)return;
   for(let depth=0;depth<5&&pid;depth++){
     const row=hostProcess(pid,true);
     if(!row||row.born>child)return;
     if(row.host)return row.key;
     child=row.born;pid=row.parent;
   }
 }catch{/* A missing or inaccessible parent is not proof of termination. */}
}
// True only on conclusive evidence. A denied query keeps the existing task.
function hostExited(key){
 if(!/^[1-9]\d{0,9}-[1-9a-f][0-9a-f]{0,15}$/.test(key))return false;
 try{
   const row=hostProcess(Number(key.split('-')[0]));
   return row===null||(!!row&&row.key!==key);
 }catch{return false}
}
module.exports={taskHost,hostExited,liveChannel,native,location,acquire,area,windowName,create,place,normalized};
