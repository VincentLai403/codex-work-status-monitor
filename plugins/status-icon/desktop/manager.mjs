import {createRequire} from 'node:module';
import io from '../store.cjs';
import {watchReleases} from '../github.mjs';
import {installedCopy} from '../updates.mjs';
import {read,update,readImage,adjusted} from '../preferences.mjs';
const require=createRequire(import.meta.url);
const readStatusGif=require('../ui/gif.js');
const supported=process.platform==='win32'&&process.arch==='x64';
const enabled=supported&&process.env.STATUS_ICON_DESKTOP==='1'&&process.env.STATUS_ICON_NO_WINDOW!=='1';
let api,title,channel,inbox,questions,token,windowState,timer,done=false,failed=false;
export function previewAppearance(revision,set){
 if(!channel)return false;
 return channel.publish({time:Date.now(),revision,set});
}
export function getDesktop(db){
 const screen=api?.location(title);
 const config=read(db);
 return {available:enabled&&!failed,visible:!!screen,editing:!!screen&&!config.values.locked,until:0,hasPhoto:io.get(db,'hasImage')==='1'};
}
function run(){
 const win=api.create(title);
 let notice=null,phase=null,nextNotice=0,releases,updateNotice=false,lastUpdate=false;
 function hideNotice(){if(notice)try{notice.hide()}catch{disposeNotice()}}
 function disposeNotice(){try{notice?.close()}catch{}notice=null}
 const {painter,geometry,hit}=require('./composite.cjs'),paint=painter({reuseOutput:true});
 let db,retry,idle,readQuestions,recover,config,photo=null,imageRev=-1,status,signature='',g,origin,next=0;
 let lastFrame=null,live=null,seen=null,gif=null,gifStart=0;
 let dirty=true,animate=false,fade=0,hold=0,lastTime=0,hot='',nextFrame=0,reassert=0,shown=false,interval=40;
 function poll(now){
   const snap=read(db);
   if(snap.revision!==config?.revision){
     config=snap;dirty=true;
     const v=snap.values;
     // Keep the saved image on disk. Switching away releases its decoded frames.
     const ir=v.source==='custom'&&v.show?Number(io.get(db,'imageRev')||0):-1;
     if(ir!==imageRev){
       const raw=ir<0?null:readImage(db);
       photo=gif=null;
       if(raw?.startsWith('gif:')){
         try{
           gif=readStatusGif(Buffer.from(raw.slice(4),'base64'),{keepClean:false});
           gifStart=performance.now();photo=gif.frame(0).bytes;
         }catch{gif=null}
       }else if(raw&&[49152,196608].includes(raw.length))photo=Buffer.from(raw,'base64');
       imageRev=ir;
     }
   }
   // Reconcile before both the idle picker and the pending-question reader.
   try{recover(now)}catch{/* Retry after contention, without interrupting display. */}
   let due=Infinity;
   if(retry)try{due=retry(now)}catch{/* Keep the last color if the host database is temporarily busy. */}
   if(idle)try{
     const v=config.values;
     const visible=v.show&&v.opacity>0&&(v.reason==='always'||(v.marker==='always'&&v.markerSync));
     due=Math.min(due,idle(now,visible));
   }catch{/* Keep the last valid color if the selected thread cannot be read. */}
   let pendingQuestion=false;
   if(readQuestions)try{pendingQuestion=readQuestions(now)}catch{/* Preserve native hooks on an unavailable event stream. */}
   const current=io.status(db,now);
   if(pendingQuestion)current.waiting=true;
   // An update is informational. It never changes the real task/approval state.
   const opts=config.values;
   try{updateNotice=!!releases?.visible(opts.show&&opts.opacity>0&&!current.waiting&&!win.dragging)}catch{updateNotice=false}

   const key=JSON.stringify([current.active,current.signal,current.waiting]);
   if(signature!==key){signature=key;status=current;dirty=true}
   next=Math.min(now+165,due);
 }
 function tick(){
   const now=Date.now(),clock=performance.now();
   const delta=Math.max(0,Math.min(66,clock-lastTime));lastTime=clock;
   const drop=win.pump((x,y)=>{
     if(!g||!shown)return '';
     const event=hit(g,x,y);
     if(event==='drag')return config.values.locked?'':'drag';
     return fade>.20?event:'';
   });
   if(drop&&g){
     const patch=drop.action==='close'?{show:false}:drop.action==='lock'?{locked:!config.values.locked}:
        api.normalized(api.area(),g.n,drop.x+g.x,drop.y+g.y);
     update(db,patch);next=0;dirty=true;
   }
   const frame=channel?.latest();
   if(frame!==seen){
     seen=frame;
     if(Number.isSafeInteger(frame?.revision)&&frame.revision>config?.revision)next=0;
   }
   if(now>=next||now+1000<next){
     try{poll(now)}catch{
       if(!config||now-next>4000){hideNotice();win.hide();shown=false;dirty=true;next=0;return 460}
     }
   }
   // Ignore previews for old revisions. Lost pointer events or closed panels expire.
   const preview=frame?.revision===config.revision&&Number.isSafeInteger(frame.time)&&now>=frame.time-100&&now-frame.time<1800&&frame.set?frame:null;
   if(preview!==lastFrame){
     lastFrame=preview;live=null;dirty=true;
     if(preview)try{live=adjusted(config.values,preview.set)}catch{}
   }
   const v=live||config.values;
   if(!v.show||!v.opacity||(v.source==='custom'&&!photo)){
     hideNotice();if(shown){win.hide();paint.release?.()}
     shown=false;fade=hold=0;dirty=true;return live?12:v.show?35:175;
   }
   if(win.dragging){hideNotice();return 12;}
   const scale=Math.max(1,Math.min(3,(api.native.GetDpiForWindow(win.hwnd)||96)/96));
   if(!g||g.scale!==scale||dirty){
     g=geometry(v,scale);g.scale=scale;
     origin=api.place(api.area(),g.n,v.x,v.y,g.jump,g);
     dirty=true;
   }
   const point=win.cursor();
   const hover=shown?hit(g,point.x,point.y):'';
   if(hover==='drag'||(fade>0&&hover))hold=now+290;
   const wanted=now<hold||win.pressed;
   const opacity=Math.max(0,Math.min(1,fade+(wanted?delta/195:-delta/230)));
   const button=hover==='lock'||hover==='close';
   win.lock(win.pressed||button&&opacity>.20||!v.locked&&hover==='drag');
   if(opacity!==fade||hot!==hover){dirty=true;hot=hover;fade=opacity}
   if(now>=reassert||now+3600<reassert){
     if(shown)api.native.SetWindowPos(win.hwnd,-1,0,0,0,0,0x13);
     reassert=now+1800;dirty=true;
   }
   if(dirty||animate&&clock>=nextFrame){
     const moving=v.source==='custom'&&gif?.count>1?gif.frame(clock-gifStart):null;
     const f=paint(clock,v,status,g,moving?.bytes||photo,fade,hot);
     phase=f.phase;
     win.present(f.bitmap,g.width,g.height,origin.x,origin.y,1,true);
     shown=true;dirty=false;animate=f.animate||!!moving;
     interval=moving?Math.min(f.animate?f.delay:Infinity,Math.max(4,moving.delay)):f.delay;
     // On a coarse Windows clock a 16 ms timer can otherwise take two ticks.
     // Allow a short lead, without changing global timer resolution or busy waiting.
     const lead=moving?.delay<=interval ? .5 : f.transition?2:f.sleeping?3.5:.5;
     nextFrame=clock+interval-lead;
   }
   let noticeDelay=Infinity;
   if((status?.waiting||updateNotice||notice)&&clock>=nextNotice){
     try{
       notice??=require('./confirmation.cjs').createNotice(api,title);
       if(status.waiting)lastUpdate=false;
       else if(updateNotice)lastUpdate=true;
       const reminder=lastUpdate?{
         ...v,noticeIcon:false,noticeText:v.language==='en'?'Update available':'有新版，打开面板更新',noticeSync:false,
         noticeMat:'solid',noticeTone:-1,noticeColor:'#097967',noticeAlpha:100
       }:v;
       const display=updateNotice&&!status.waiting?{...status,waiting:true}:status;
       noticeDelay=notice.update({v:reminder,status:display,g,origin,clock,hover:wanted||fade>0,phase})??Infinity;
       if(!updateNotice&&noticeDelay===Infinity)lastUpdate=false;
     }catch{
       // A failed overlay must never interrupt task monitoring or hide the icon.
       disposeNotice();nextNotice=clock+2500;
     }
   }
   const interaction=live?12:wanted||fade>0||!v.locked?14:37;
   return Math.min(noticeDelay,animate?Math.max(1,Math.min(Math.ceil(nextFrame-performance.now()),interaction)):interaction);
 }
 function close(){releases?.close();paint.release?.();photo=gif=null;idle?.close();readQuestions?.close();disposeNotice();try{win.close()}finally{db?.close()}}
 try{db=io.connect();recover=io.recovery(db,api.hostExited);idle=io.idleSelection(db,require('./skip.cjs').picker,()=>{next=0});if(inbox)retry=io.effortRetry(db,inbox)}catch(e){close();throw e}
 if(installedCopy)try{releases=watchReleases(db)}catch{}
 if(questions)try{readQuestions=require('../questions.cjs').monitor(db,questions,io.lease,require('./skip.cjs').watch,io.applyTurnLevel,io.finishTurn)}catch{}
 function step(){
   const delay=tick();
   return next ? Math.max(1,Math.min(delay,next-Date.now())) : delay;
 }
 return {tick:step,close};
}
function schedule(){
 if(done)return;
 let delay=1600;
 try{
   if(!windowState&&token.claim())windowState=run();
   if(windowState)delay=windowState.tick();
   failed=false;
 }catch{
   failed=true;
   try{windowState?.close()}catch{}
   windowState=null;
   try{token?.close()}catch{}
   token=null;
   delay=5500;
 }
 if(!done)timer=setTimeout(token?schedule:startDesktop,delay).unref();
}
export function startDesktop(){
 if(!enabled||done||token)return;
 try{
   api=require('./window.cjs');title=api.windowName(io.directory());
   if(!channel)try{channel=api.liveChannel(title)}catch{}
   if(!inbox)try{inbox=api.liveChannel(title,'effort')}catch{}
   if(!questions)try{questions=api.liveChannel(title,'questions')}catch{}
   token=api.acquire(title);
   schedule();
 }catch{failed=true}
}
export function stopDesktop(){
 done=true;clearTimeout(timer);channel?.close();channel=null;inbox?.close();inbox=null;questions?.close();questions=null;
 try{windowState?.close()}finally{token?.close();token=null;windowState=null}
}
