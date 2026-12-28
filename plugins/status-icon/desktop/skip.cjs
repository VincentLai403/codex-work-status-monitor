'use strict';
// Local desktop only. No global input hooks or UI actions. Limit UI Automation
// to the foreground Codex window's Skip or composer controls. Run in a
// short-lived process so a slow accessibility provider cannot stall rendering.
// Read just the effort label on a visible Codex composer button. A label
// in transition (two levels), a menu item, or an unknown label is not a signal.
function pickerLevel(text){
  if(typeof text!=='string'||text.length>120)return -1;
  const s=text.replace(/[\s\u00a0\u200b\u200e\u200f]+/g,' ').trim().toLowerCase();
  const known=[['low','低','轻度'],['medium','中','中等'],['high','高'],['extra high','xhigh','极高','超高'],['max','最大'],['ultra'],['persistent','持续']];
  const matches=Array.from(s.matchAll(/(?:^|[ ·,，])((?:extra )?high|low|medium|xhigh|max|ultra|persistent|轻度|低|中等?|极高|超高|高|最大|持续)(?=$|[ ·,，])/g));
  if(matches.length!==1||!s.endsWith(matches[0][1]))return -1;
  if(matches[0].index>0&&!/^(?:gpt[- ]?\d|\d+(?:\.\d+)?\b|o\d\b|codex\b)/.test(s))return -1;
  return known.findIndex(group=>group.includes(matches[0][1]));
}
function openNative(picker=false){
  if(process.platform!=='win32'||process.arch!=='x64')throw Error('unsupported');
  require('./window.cjs'); // verify the bundled native bridge before use
  const k=require('./vendor/koffi.node');
  const dll=(name,signature)=>k.load(name+'.dll').func(signature);
  const co=s=>dll('ole32',s),ole=s=>dll('oleaut32',s);
  const init=co('int CoInitializeEx(void*,uint32_t)'),uninit=co('void CoUninitialize()');
  const guid=co('int CLSIDFromString(const char16_t*,void*)');
  const instance=co('int CoCreateInstance(void*,void*,uint32_t,void*,void*)');
  const alloc=ole('void* SysAllocString(const char16_t*)'),free=ole('void SysFreeString(void*)');
  const variant=k.struct({type:'uint16_t',r0:'uint16_t',r1:'uint16_t',r2:'uint16_t',value:'uintptr_t',extra:'uint64_t'});
  const sig=(...args)=>k.proto('int',['void*',...args]);
  const drop=sig(),unary=sig('void*'),join=sig('void*','void*','void*');
  const substring=sig('int',variant,'int','void*');
  const root=sig('uintptr_t','void*'),at=sig('int','void*'),prop=sig('int',variant,'void*'),find=sig('int','void*','void*');
  const check=hr=>{if(hr<0)throw Error('accessibility unavailable '+hr)};
  const id=s=>{const out=Buffer.alloc(16);check(guid('{'+s+'}',out));return out};
  const output=fn=>{const out=Buffer.alloc(8);check(fn(out));return k.decode(out,'void*')};
  function call(ptr,slot,signature,...args){
    if(!ptr)throw Error('missing interface');
    const table=k.decode(ptr,'void*'),method=k.decode(table,8*slot,'void*');
    return k.call(method,signature,ptr,...args);
  }
  const release=p=>{if(p)call(p,2,drop)};
  let api,filter;
  function close(){release(filter);filter=null;release(api);api=null;uninit()}
  check(init(null,0));
  try{
    api=output(out=>instance(id('FF48DBA4-60EF-4201-AA87-54103EEF594E'),null,1,id('30CBE57D-D9D0-452A-AB13-7AC5AC4825EE'),out));
    const keep=[];
    function condition(property,type,value){
      const c=output(out=>call(api,23,prop,property,{type,value},out));
      keep.push(c);return c;
    }
    function label(s){
      const b=alloc(s);if(!b)throw Error('missing label');
      try{return condition(30005,8,k.address(b))}finally{free(b)}
    }
    try{
      const button=condition(30003,3,50000);
      let kind;
      if(picker){
        const text=alloc('button-composer');if(!text)throw Error('no selector');
        try{kind=output(out=>call(api,24,substring,30012,{type:8,value:k.address(text)},2,out))}
        finally{free(text)}
      }else{
        const cn=label('跳过'),en=label('Skip');
        kind=output(out=>call(api,28,join,cn,en,out));
      }
      keep.push(kind);
      filter=output(out=>call(api,25,join,button,kind,out));
    }finally{for(const c of keep)release(c)}
  }catch(e){close();throw e}
  const user=s=>dll('user32',s),kernel=s=>dll('kernel32',s);
  const hwnd=user('uintptr_t GetForegroundWindow()');
  const owner=user('uint32_t GetWindowThreadProcessId(uintptr_t,void*)');
  const cls=user('int GetClassNameW(uintptr_t,void*,int)');
  const open=kernel('uintptr_t OpenProcess(uint32_t,int,uint32_t)');
  const image=kernel('int QueryFullProcessImageNameW(uintptr_t,uint32_t,void*,void*)');
  const dispose=kernel('int CloseHandle(uintptr_t)');
  const cursor=user('int GetCursorPos(void*)'),mouse=user('int16_t GetAsyncKeyState(int)');
  const metric=user('int GetSystemMetrics(int)');
  const oldDpi=require('./window.cjs').native.SetThreadDpiAwarenessContext(-4);
  function host(){
    const h=hwnd(),pid=new Uint32Array(1),buf=Buffer.alloc(1024);
    if(!h||!owner(h,pid))return 0;
    const n=cls(h,buf,512);
    if(!n||buf.toString('utf16le',0,n*2)!=='Chrome_WidgetWin_1')return 0;
    const p=open(0x1000,0,pid[0]);if(!p)return 0;
    try{
      const len=new Uint32Array([512]);
      if(!image(p,0,buf,len))return 0;
      const exe=buf.toString('utf16le',0,len[0]*2);
      return /^[A-Z]:\\Program Files\\WindowsApps\\OpenAI\.Codex_[\w.-]+\\app\\(?:ChatGPT|Codex)\.exe$/i.test(exe)?h:0;
    }finally{dispose(p)}
  }
  const sysLen=ole('uint32_t SysStringLen(void*)');
  const value=(p,slot)=>{
    const b=output(out=>call(p,slot,unary,out));
    if(!b)return '';
    try{
      const n=sysLen(b);
      return n&&n<=120?Buffer.from(k.view(b,n*2)).toString('utf16le'):'';
    }finally{free(b)}
  };
  function selected(el,h){
    const box=new Int32Array(4),flag=new Int32Array(1);
    check(call(el,38,unary,flag));if(flag[0])return -1;
    check(call(el,43,unary,box));const [x,y,r,b]=box;
    if(r<=x||b<=y||r-x>1600||b-y>320||hwnd()!==h)return -1;
    const level=pickerLevel(value(el,23));
    return hwnd()===h?level:-1;
  }
  function readPicker(h){
    let page,list;
    try{
      page=output(out=>call(api,6,root,h,out));
      list=output(out=>call(page,6,find,4,filter,out));
      const count=new Int32Array(1);check(call(list,3,unary,count));
      if(count[0]>32)return null;
      let chosen=null;
      try{
        for(let i=0;i<count[0];i++){
          let el=output(out=>call(list,4,at,i,out));
          try{
            const level=selected(el,h);
            if(level<0)continue;
            if(chosen)return null;
            chosen=el;el=null;
          }finally{release(el)}
        }
        const result=chosen;chosen=null;return result;
      }finally{release(chosen)}
    }finally{release(list);release(page)}
  }
  function lookup(h){
    let page,list;
    try{
      page=output(out=>call(api,6,root,h,out));
      list=output(out=>call(page,6,find,4,filter,out));
      const count=new Int32Array(1);check(call(list,3,unary,count));
      if(count[0]===0)return null;
      if(count[0]!==1)throw Error('ambiguous button');
      return output(out=>call(list,4,at,0,out));
    }finally{release(list);release(page)}
  }
  function info(el,h){
    const box=new Int32Array(4),flag=new Int32Array(1),point=new Int32Array(2);
    check(call(el,43,unary,box));
    check(call(el,38,unary,flag));
    const [x,y,r,b]=box;
    if(flag[0]||r<=x||b<=y||r-x>600||b-y>320||hwnd()!==h)return null;
    const over=cursor(point)&&point[0]>=x&&point[0]<r&&point[1]>=y&&point[1]<b;
    // Only ask whether the primary mouse button is down over this control.
    const pressed=!!over&&(mouse(metric(23)?2:1)&0x8000)!==0;
    return {over:!!over,pressed};
  }
  return {host,lookup,info,readPicker,selected,release,close(){
    if(oldDpi)require('./window.cjs').native.SetThreadDpiAwarenessContext(oldDpi);
    close()
  }};
}


// Focus changes can be caused by a voice refresh; require a pointer press.
// Require its disappearance in the same foreground window. Switching windows,
// an unavailable provider, button replacement, hovering and time alone cannot
// dismiss a question. No input is sent and no conversation text is requested.
function decision(){
  let owner=0,pressedAt=-Infinity,missing=null;
  function clear(){owner=0;pressedAt=-Infinity;missing=null}
  function sample(h,button,now){
    if(!h||button===undefined){clear();return false}
    if(owner!==h){clear();owner=h}
    if(button){
      const {over,pressed}=button;
      if(pressed&&over)pressedAt=now;
      if(!over||missing!==null)pressedAt=-Infinity;
      missing=null;
      return false;
    }
    if(now-pressedAt>850){clear();return false}
    missing??=now;
    if(now-missing<115)return false;
    clear();return true;
  }
  return {sample,clear};
}

function observe(ui,complete){
  let button=null,h=0,timer,stopped=false;
  const track=decision();
  function drop(){if(button){ui.release(button);button=null}}
  function stop(){
    if(stopped)return;
    stopped=true;clearTimeout(timer);drop();ui.close();
  }
  function poll(){
    if(stopped)return;
    let delay=185;
    try{
      const active=ui.host();
      if(active!==h){drop();track.clear();h=active}
      if(h){
        // Cache the element instead of scanning the app's accessibility tree
        // in the render loop. Re-query before treating a stale element as gone.
        let sample;
        const cached=!!button;
        if(button){
          try{sample=ui.info(button,h)}catch{}
          if(!sample)drop();
        }
        if(!button){
          button=ui.lookup(h);
          if(button&&cached)track.clear();
          sample=button?(ui.info(button,h)||undefined):null;
        }
        if(track.sample(h,sample,performance.now())){
          stop();complete();return;
        }
        delay=sample?(sample.over?10:45):button?200:145;
      }
    }catch{drop();track.clear();delay=320}
    if(!stopped)timer=setTimeout(poll,delay);
  }
  poll();
  return stop;
}

function installed(){return /[\\/]plugins[\\/]cache[\\/][^\\/]+[\\/]status-icon[\\/][^\\/]+[\\/]desktop$/i.test(__dirname)}
function watch(onSkip,onExit){
  if(process.platform!=='win32'||process.arch!=='x64')return null;
  // Never observe real controls from test profiles or an unpacked preview.
  if(!installed())return null;
  const {fork}=require('node:child_process');
  const env={};
  for(const k of ['SystemRoot','WINDIR','TEMP','TMP','SystemDrive'])if(process.env[k])env[k]=process.env[k];
  const child=fork(__filename,[],{silent:true,windowsHide:true,execArgv:[],env,stdio:['ignore','ignore','ignore','ipc']});
  let stopped=false;
  child.on('error',()=>{});
  child.once('close',()=>{if(!stopped)onExit?.()});
  child.on('message',msg=>{if(!stopped&&msg==='skipped')onSkip()});
  child.unref();child.channel?.unref();
  return ()=>{
    if(stopped)return;
    stopped=true;
    if(child.connected)child.disconnect();
    const end=setTimeout(()=>{if(child.exitCode===null&&!child.killed)child.kill()},1100);
    end.unref();child.once('exit',()=>clearTimeout(end));
  };
}
if(require.main===module&&process.connected){
  let close;
  process.once('disconnect',()=>close?.());
  try{
    close=observe(openNative(),()=>{
      if(process.connected)process.send('skipped',()=>{if(process.connected)process.disconnect()});
    });
  }catch{if(process.connected)process.disconnect()}
}

// Keep accessibility calls off the animation thread. Only the elected
// desktop owner sends a sample request, and at most one is in flight.
function samplePicker(ui){
  let host=0,button=null,until=0,last=-1;
  function release(){if(button)ui.release(button);button=null;last=-1}
  function read(now){
    try{
      const h=ui.host();
      if(h!==host){release();host=h}
      if(!h)return -1;
      if(button&&now<until){
        const level=ui.selected(button,h);
        if(level===last&&level>=0)return level;
      }
      // Revalidate uniqueness before changing color, not just on a timer.
      release();button=ui.readPicker(h);until=now+5000;
      return last=button?ui.selected(button,h):-1;
    }catch{release();return -1}
  }
  return {read,close(){release();ui.close()}};
}
const threads=require('node:worker_threads');
if(!threads.isMainThread&&threads.workerData==='foreground-effort'&&require.main===module){
  const reader=samplePicker(openNative(true));
  threads.parentPort.on('message',msg=>{
    if(msg==='read')threads.parentPort.postMessage(reader.read(performance.now()));
    else if(msg==='close'){reader.close();threads.parentPort.close()}
  });
}
function startReader(){
  const worker=new threads.Worker(__filename,{workerData:'foreground-effort',execArgv:[]});
  let pending=null,ended=false;
  worker.on('message',level=>{
    const reply=pending;pending=null;
    if(!ended&&reply)reply(level);
  });
  worker.on('error',()=>{ended=true;pending=null});
  worker.on('exit',()=>{ended=true;pending=null});
  worker.unref();
  return {
    read(reply){
      if(ended)return false;
      if(!pending){pending=reply;worker.postMessage('read')}
      return true;
    },
    close(){if(!ended){ended=true;pending=null;worker.postMessage('close')}}
  };
}
function picker(){
  if(process.platform!=='win32'||process.arch!=='x64'||!installed())return null;
  return startReader();
}
module.exports={picker,startReader,samplePicker,pickerLevel,openNative,decision,observe,watch};
