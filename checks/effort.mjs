// Windows integration: real hook processes, one invisible desktop instance, synthetic local data.
import {mkdtempSync,mkdirSync,writeFileSync,appendFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const home=mkdtempSync(resolve(process.argv[2],'effort-')),src=resolve(process.argv[3])
process.env.PLUGIN_DATA=process.env.CODEX_HOME=home
process.env.STATUS_ICON_DESKTOP='1'
delete process.env.STATUS_ICON_NO_WINDOW
const req=createRequire(resolve(src,'server.mjs')),api=req('./desktop/window.cjs'),io=req('./store.cjs')
const signals=req('./signals.cjs'),render=req('./desktop/composite.cjs'),db=io.connect()
const {update}=await import(pathToFileURL(resolve(src,'preferences.mjs')))
const real=api.create, painter=render.painter, sample=signals.readLevel
const reads=[],idleReads=[],colors=[],lights=[]
let selectedLevel=5
req('./desktop/skip.cjs').picker=()=>({
 read(cb){idleReads.push(Date.now());cb(selectedLevel);return true},
 close(){}
})
const service=await import(pathToFileURL(resolve(src,'desktop/manager.mjs')))
api.native.GetCursorPos=v=>{v[0]=v[1]=-10000;return 1}
api.create=t=>{
  const win=real(t),present=win.present
  win.present=(buf,...args)=>present(Buffer.alloc(buf.length),...args)
  return win
}
signals.readLevel=id=>{reads.push(Date.now());return sample(id)}
render.painter=()=>{
 const original=painter()
 return (...a)=>{
    const lit=render.indicators(a[1],a[2])[0]
    if(lights.at(-1)!==lit)lights.push(lit)
    const result=original(...a),g=a[3],i=4*(g.barY*g.width+Math.round(g.center))
    const rgb=Array.from([2,1,0],n=>result.bitmap[i+n]).join(',')
    if(colors.at(-1)!==rgb)colors.push(rgb)
    return result
 }
}
const sid='11111111-2222-3333-abcd-000000000000'
const host=new DatabaseSync(resolve(home,'state_5.sqlite'))
host.exec('create table threads(id primary key,reasoning_effort,model)')
function hook(hook_event_name,turn_id,more={}){
 const input=JSON.stringify({session_id:sid,turn_id,hook_event_name,...more})
 const res=spawnSync(process.execPath,['--no-warnings',resolve(src,'hooks/record.cjs')],{cwd:home,input,encoding:'utf8',timeout:2800,windowsHide:true})
 assert.equal(res.status,0);assert.deepEqual(JSON.parse(res.stdout),{})
}
try{
 update(db,{show:true,reason:'always',source:'keyboard',material:'solid',marker:'off',bolt:'off',opacity:100})
 // A blank new chat can change the foreground selection before any task exists.
 service.startDesktop()
 await wait(780)
 assert.equal(io.status(db).state,'pending');assert.equal(reads.length,0)
 assert(idleReads.length>0);assert.equal(colors.at(-1),'179,131,255')
 selectedLevel=3
 await wait(620)
 assert.equal(colors.at(-1),'255,163,72');assert.equal(reads.length,0)
 selectedLevel=-1
 hook('UserPromptSubmit','last',{reasoning_effort:'max'})
 // The preceding idle color is valid until the desktop polls the first task.
 // Begin the unknown-level check only after observing the confirmed task color.
 await wait(320)
 assert.equal(colors.at(-1),'255,111,172')
 colors.splice(0,colors.length-1)
 hook('Stop','last');await wait(250)
 hook('UserPromptSubmit','new')
 const started=io.status(db).started
 const idleBefore=idleReads.length
 assert.equal(io.status(db).signal.displayLevel,4)
 await wait(1150)
 assert.equal(reads.length,2);assert.deepEqual(colors,['255,111,172'])
 host.prepare('insert into threads values(?,?,?)').run(sid,'high','stub')
 await wait(600)
 assert.equal(io.status(db).signal.level,2)
 assert.equal(io.status(db).signal.levelSource,'thread')
 assert.equal(io.status(db).active,1)
 assert.deepEqual(colors,['255,111,172','84,141,255'])
 assert.equal(io.status(db).started,started)
 const deltas=reads.map((x,i)=>x-(i?reads[i-1]:started))
 assert.equal(deltas.length,3);assert(deltas.every(x=>x>=490&&x<670),String(deltas))
 host.exec("update threads set reasoning_effort='low'")
 await wait(630)
 assert.equal(reads.length,3);assert.equal(io.status(db).signal.level,2)
 assert.equal(idleReads.length,idleBefore);assert.equal(colors.at(-1),'84,141,255')
 hook('Stop','new');host.exec("delete from threads")
 hook('UserPromptSubmit','interrupted');await wait(195);hook('Interrupt','interrupted')
 const stopped=Date.now(),first=idleReads.length
 await wait(660)
 assert.equal(reads.length,3);assert.equal(io.status(db).active,0)
 assert.equal(io.status(db).signal.level,2)
 assert(idleReads[first]-stopped<350,'first idle read should not wait for a full interval')
 assert.equal(colors.at(-1),'84,141,255')
 const change=host.prepare('insert or replace into threads values(?,?,?)')
 // Stale thread metadata must neither override the selector nor fill a missing selection.
 change.run(sid,'max','stub')
 for(const [choice,level,rgb] of [[5,5,'179,131,255'],[3,3,'255,163,72'],[-1,3,'255,163,72']]){
   const n=idleReads.length
   selectedLevel=choice
   await wait(620)
   assert(idleReads.length>n);assert.equal(reads.length,3)
   const snapshot=io.status(db)
   assert.equal(snapshot.state,'idle');assert.equal(snapshot.signal.current,false)
   assert.equal(snapshot.signal.level,level)
   assert.equal(colors.at(-1),rgb)
 }
 const gaps=idleReads.slice(first+1).map((time,i)=>time-idleReads[first+i])
 assert(gaps.length>=3&&gaps.every(gap=>gap>=490&&gap<670),String(gaps))
 update(db,{reason:'auto'})
 await wait(250)
 const paused=idleReads.length
 selectedLevel=0
 await wait(640)
 assert.equal(idleReads.length,paused);assert.equal(io.status(db).signal.level,3)
 assert.equal(colors.at(-1),'0,0,0')
 update(db,{reason:'always'})
 await wait(350)
 assert(idleReads.length>paused);assert.equal(io.status(db).signal.level,0)
 await wait(420) // The 490 ms visibility transition starts on the next desktop poll.
 assert.equal(colors.at(-1),'96,224,174')
 hook('UserPromptSubmit','known',{reasoning_effort:'high'})
 const during=idleReads.length
 selectedLevel=5
 await wait(650)
 assert.equal(idleReads.length,during);assert.equal(reads.length,3)
 assert.equal(io.status(db).signal.level,2);assert.equal(colors.at(-1),'84,141,255')
 hook('Stop','known');await wait(350)
 assert.equal(io.status(db).signal.level,5);assert.equal(colors.at(-1),'179,131,255')
 assert.equal(reads.length,3,'only unresolved working turns may read thread metadata')
 assert(!JSON.stringify(db.prepare('select * from meta').all()).includes(sid))
 assert(!JSON.stringify(db.prepare('select * from tasks').all()).includes(sid))
 // Real Windows hooks, display owner, model fallback and a per-thread override.
 host.exec("alter table threads add column rollout_path")
 const dir=resolve(home,'sessions'),file=resolve(dir,'demo-'+sid+'.jsonl')
 mkdirSync(dir)
 host.prepare("update threads set rollout_path=?,model='demo' where id=?").run(file,sid)
 const localDb=new DatabaseSync(resolve(home,'.codex-global-state.sqlite'))
 localDb.exec("create table settings(key,value)")
 localDb.prepare("insert into settings values(?,?)").run('composer-speed-by-model-v1',JSON.stringify({[JSON.stringify([0,0,0,0,'local',0,'demo'])]:'default'}))
 localDb.close()
 const line=(type,payload)=>JSON.stringify({timestamp:new Date().toISOString(),type,payload})+'\n'
 const setting=service_tier=>line('event_msg',{type:'thread_settings_applied',thread_id:sid,thread_settings:{service_tier}})
 const header=(turn_id,approvals_reviewer)=>line('turn_context',{turn_id,effort:'ultra',approvals_reviewer})
 const until=async fn=>{for(let i=0;i<50;i++){if(fn())return;await wait(35)}assert.ok(fn())}
 update(db,{bolt:'auto'})
 writeFileSync(file,setting('priority')+header('auto','auto_review'))
 hook('UserPromptSubmit','auto')
 hook('PermissionRequest','auto',{tool_name:'Bash'})
 await until(()=>io.status(db).signal.fastSource==='thread'&&lights.at(-1)===true)
 await wait(370)
 assert.equal(io.status(db).waiting,false)
 assert.equal(io.status(db).active,1)
 appendFileSync(file,setting('default'))
 await until(()=>io.status(db).signal.fast===false&&lights.at(-1)===false)
 appendFileSync(file,setting('priority'))
 await until(()=>io.status(db).signal.fast&&lights.at(-1)===true)
 hook('PreToolUse','auto',{tool_name:'request_user_input',tool_use_id:'question'})
 await until(()=>io.status(db).waiting)
 hook('PostToolUse','auto',{tool_name:'request_user_input',tool_use_id:'question'})
 await until(()=>!io.status(db).waiting)
 hook('Stop','auto')
 await until(()=>lights.at(-1)===false)
 appendFileSync(file,header('manual','user'))
 hook('UserPromptSubmit','manual')
 hook('PermissionRequest','manual',{tool_name:'Bash'})
 await until(()=>io.status(db).waiting)
 hook('PostToolUse','manual',{tool_name:'Bash',tool_use_id:'finished'})
 await until(()=>!io.status(db).waiting)
 hook('Stop','manual')
 assert.equal(io.status(db).active,0)
 console.log('PASS Windows hooks, automatic review, real user approvals and native indicator on/off/on/idle')
 const monitor=api.liveChannel(api.windowName(io.directory()),'effort')
 try{assert.deepEqual(monitor.latest(),[])}finally{monitor.close()}
 console.log('PASS working retries (ms)',deltas,'idle picker (ms)',gaps,'blank chat, turn isolation, missing selection and automatic hiding')
}finally{service.stopDesktop();db.close();host.close()}
