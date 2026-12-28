// Cold load and timing checks in an isolated profile. No desktop cursor interaction.
import {createRequire} from 'node:module'
import {mkdtempSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const script=fileURLToPath(import.meta.url)
const [dir,plugin,phase]=process.argv.slice(2)
if(!phase){
 const home=mkdtempSync(resolve(dir,'cadence-'))
 for(const action of ['init','visible','hidden','restored']){
   const r=spawnSync(process.execPath,['--no-warnings',script,home,resolve(plugin),action],{windowsHide:true,encoding:'utf8',timeout:24000})
   if(r.stdout)process.stdout.write(r.stdout)
   if(r.status!==0)throw Error(r.error||r.stderr)
 }
 console.log('PASS saved visibility on/off and appearance after plugin process restart')
}else{
 process.env.PLUGIN_DATA=dir
 process.env.STATUS_ICON_DESKTOP='1';delete process.env.STATUS_ICON_NO_WINDOW
 const req=createRequire(resolve(plugin,'server.mjs'))
 const io=req('./store.cjs'),api=req('./desktop/window.cjs'),{update,read}=await import(pathToFileURL(resolve(plugin,'preferences.mjs')))
 const db=io.connect(),make=api.create
 const wait=n=>new Promise(r=>setTimeout(r,n))
 const {startDesktop,stopDesktop,getDesktop,previewAppearance}=await import(pathToFileURL(resolve(plugin,'desktop/manager.mjs')))
 let last=null,events=[],drawTimes=[]
 api.native.GetCursorPos=pos=>{pos[0]=pos[1]=-10000;return 1}
 api.create=t=>{
   const win=make(t),present=win.present
   win.present=(pixels,...args)=>{
     const elapsed=performance.now()
     drawTimes.push(elapsed)
     if(!last||!last.equals(pixels))events.push(elapsed)
     last=Buffer.from(pixels)
     return present(Buffer.alloc(pixels.length),...args)
   }
   return win
 }
 const save=patch=>{const state=update(db,patch);previewAppearance(state.revision,null)}
 try{
   if(phase==='init'){
     // Supply an actual previous level for the idle "always" transition.
     io.record({hook_event_name:'UserPromptSubmit',session_id:'timing',reasoning_effort:'max'})
     io.record({hook_event_name:'Stop',session_id:'timing'})
     save({show:true,source:'keyboard',x:.8,y:.25,opacity:89,vertical:64,signalSize:112,locked:false})
   }else{
     const {values:v}=read(db)
     assert.equal(v.show,phase!=='hidden')
     assert.deepEqual([v.source,v.x,v.y,v.opacity,v.vertical,v.signalSize,v.locked],['keyboard',.8,.25,89,64,112,false])
     startDesktop();await wait(680)
     assert.equal(getDesktop(db).visible,v.show)
     if(phase==='visible'){
       events=[];drawTimes=[]
       const since=performance.now()
       await wait(2900)
       const seconds=(performance.now()-since)/1000
       console.log('Sleep FPS, default speed, draws and distinct frames:',(drawTimes.length/seconds).toFixed(2),(events.length/seconds).toFixed(2))
       assert(events.length/seconds>21)
       for(const key of ['marker','reason','bolt']){
         for(const option of ['always','auto']){
           events=[];drawTimes=[]
           save({[key]:option})
           await wait(635)
           const count=drawTimes.filter(t=>t-drawTimes[0]<490).length
           console.log('Transition in 490ms',key,option,count)
           assert(count>16)
         }
       }
       save({show:false})
     }else if(phase==='hidden')save({show:true})
   }
 }finally{stopDesktop();db.close()}
}
