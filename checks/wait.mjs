// Feed real hook processes synthetic events in a disposable profile. Never
// grant permissions or publish any pixels to the user's desktop.
import {mkdtempSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const src=process.argv[3]||fileURLToPath(new URL('../plugins/status-icon/',import.meta.url))
const tmp=mkdtempSync(resolve(process.argv[2],'wait-'))
Object.assign(process.env,{PLUGIN_DATA:tmp,CODEX_HOME:tmp,PLUGIN_ROOT:src,STATUS_ICON_DESKTOP:'1',STATUS_ICON_NO_WINDOW:'0'})
const req=createRequire(resolve(src,'server.mjs'))
const io=req('./store.cjs'),db=io.connect()
const {valid,read,update}=await import(pathToFileURL(resolve(src,'preferences.mjs')))
const sid='private-session',tid='private-turn',tool='private-command'
const event=(hook_event_name,fields={})=>({session_id:sid,turn_id:tid,hook_event_name,tool_name:tool,...fields})
const fire=(name,fields)=>{
 const input=JSON.stringify({...event(name,fields),tool_input:{value:'private-input'},tool_response:'private-reply',prompt:'private-prompt'})
 const res=spawnSync(process.execPath,['--no-warnings',resolve(src,'hooks/record.cjs')],{env:process.env,input,encoding:'utf8',windowsHide:true,timeout:3000})
 assert.equal(res.status,0);assert.deepEqual(JSON.parse(res.stdout),{})
}
const v=read(db).values
assert.deepEqual([v.locked,v.noticeText,v.noticeColor,v.noticeIcon,v.noticeMat,v.noticeSync,v.noticeAlpha],[false,'需要用户确认','#e21d36',true,'solid',false,25])
for(const invalid of ['','  ','12345678901234567','\t','\u202e','\u0000',{},null,false,8])assert(!valid({noticeText:invalid}))
assert(valid({noticeText:'处理一下',noticeColor:'#AD54fa',noticeIcon:false,noticeMat:'frosted',noticeSync:true,noticeAlpha:99}))
const now=Date.now()
const put=(n,data,delta=0)=>io.record(event(n,data),now+delta)
const waiting=(delta=500)=>io.status(db,now+delta).waiting
put('PermissionRequest');assert(!waiting())
put('UserPromptSubmit',{reasoning_effort:'ultra'})
put('PreToolUse',{tool_name:'request_user_input_async'});assert(!waiting())
put('PermissionRequest',{turn_id:'earlier'});assert(!waiting())
const one={tool_use_id:'private-1'},two={tool_use_id:'private-2'}
put('PermissionRequest',one,10);assert(!waiting(100));assert(waiting(200))
put('UserPromptSubmit',{},12);assert(waiting(220),'follow-up must not resolve permission');
put('PermissionRequest',one,15);put('PermissionRequest',two,20)
put('PostToolUse',one,260);assert(waiting())
put('PostToolUse',{...two,session_id:'other'});assert(waiting())
put('PostToolUse',two,340);assert(!waiting())
put('PermissionRequest',{});put('PostToolUse',{tool_name:'unrelated'});assert(waiting())
put('PostToolUse',two);assert(!waiting())
put('PermissionRequest',one)
assert(!waiting(io.lease+100))
put('UserPromptSubmit',{turn_id:'other'});assert(!waiting())
put('PermissionRequest',{turn_id:'other'});put('Stop');assert(waiting())
put('SessionEnd');assert(!waiting())
put('UserPromptSubmit');put('SubagentStart',{agent_id:'private-agent'})
put('PermissionRequest',{agent_id:'private-agent'});put('Stop');assert(waiting())
put('SubagentStop',{agent_id:'private-agent'});assert(!waiting())
put('UserPromptSubmit');put('PermissionRequest',one)
put('UserPromptSubmit',{session_id:'other'});put('PermissionRequest',{session_id:'other'})
put('Interrupt');assert(waiting())
put('Stop',{session_id:'other'});assert(!waiting())
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM waits').get().n,0)
console.log('PASS per-turn isolation, duplicate ids, overlap, stale events, child, two conversations, interruption, expiry, no false async question')
if(process.platform==='win32'&&process.arch==='x64'){
 const api=req('./desktop/window.cjs'),native=api.create
 const title=api.windowName(io.directory()),pill=title+' · 确认'
 // Test the animated path independently of the machine-wide animation setting.
 // The native renderer test separately exercises the reduced motion path.
 const renderer=req('./desktop/confirmation.cjs'),makeNotice=renderer.createNotice
 renderer.createNotice=(a,t)=>makeNotice(a,t,()=>true)
 let samples=0,reads=[],peak=0
 const frames=[]
 const get=io.status
 io.status=(...a)=>{reads.push(performance.now());return get(...a)}
 api.native.GetCursorPos=v=>{v[0]=v[1]=-10000;return 1}
 api.create=name=>{
   const win=native(name),present=win.present
   win.present=(pixels,w,h,x,y,a)=>{
     if(name===pill){
       samples++;peak=Math.max(a,peak);assert(pixels.some(x=>x>0))
       frames.push({y,alpha:a})
     }
     present(Buffer.alloc(pixels.length),w,h,x,y,a,true)
   }
   return win
 }
 const owner=await import(pathToFileURL(resolve(src,'desktop/manager.mjs')))
 const pause=n=>new Promise(ok=>setTimeout(ok,n))
 const until=async expected=>{
   const start=performance.now()
   while(!!api.location(pill)!==expected&&performance.now()-start<1100)await pause(12)
   assert.equal(!!api.location(pill),expected)
   return Math.round(performance.now()-start)
 }
 try{
   update(db,{source:'keyboard',x:.46,y:.55})
   owner.startDesktop()
   fire('UserPromptSubmit',{reasoning_effort:'ultra'})
   await pause(450)
   assert(!api.location(pill))
   const original=api.location(title);assert(original)
   fire('PermissionRequest',one)
   const first=await until(true)
   await pause(280)
   assert(peak>.98&&samples>3)
   const before=api.location(pill)
   assert(before.pass&&before.noActivate&&before.topmost&&before.y<original.y)
   assert.deepEqual(api.location(title),original)
   update(db,{signalSize:240});await pause(250)
   assert.equal(api.location(pill).width,before.width)
   update(db,{size:88});await pause(350);assert(api.location(pill).width>before.width*1.45)
   update(db,{noticeText:'请处理',noticeIcon:false,noticeMat:'frosted',noticeAlpha:70})
   await pause(350);assert(api.location(pill).width<before.width*1.2)
   frames.length=0
   fire('PostToolUse',one);const hide=await until(false)
   assert(frames.length>=3&&frames.at(-1).alpha<.25)
   assert(frames.every((f,i)=>i===0||f.alpha<=frames[i-1].alpha&&f.y>=frames[i-1].y))
   fire('PreToolUse',{...two,tool_name:'request_user_input'})
   const next=await until(true)
   assert.equal(io.status(db).signal.level,5)
   fire('PostToolUse',{...two,tool_name:'request_user_input'})
   await until(false)
   fire('PermissionRequest');await until(true)
   await pause(300);frames.length=0
   update(db,{show:false});await until(false)
   assert.equal(frames.length,0,'Hiding the icon bypasses the confirmation exit')
   update(db,{show:true});await until(true)
   fire('Interrupt');await until(false)
   assert.equal(io.status(db).active,0)
   // Authoritative asynchronous input travels separately from Pre/PostToolUse.
   const {mkdirSync,writeFileSync,appendFileSync}=await import('node:fs')
   const {DatabaseSync}=await import('node:sqlite')
   const session_id=['00000000','0000','0000','0000','000000000001'].join('-')
   const sessionDir=resolve(tmp,'sessions')
   mkdirSync(sessionDir)
   const file=resolve(sessionDir,'current-'+session_id+'.jsonl')
   const record=payload=>JSON.stringify({timestamp:new Date().toISOString(),ordinal:1,type:'response_item',payload})+'\n'
   const call_id='call_private-test'
   const begin=record({type:'function_call',name:'request_user_input_async',call_id})+record({type:'function_call_output',call_id,output:JSON.stringify({accepted:true})})
   const end=record({type:'message',role:'user',content:[{type:'input_text',text:'<send_user_message_question_reply>\n'+JSON.stringify([{questionItemId:JSON.stringify(['request_user_input_async',call_id,0]),answer:'private-choice'}])+'\n</send_user_message_question_reply>'}]})
   writeFileSync(file,begin)
   const profile=new DatabaseSync(resolve(tmp,'state_5.sqlite'))
   profile.exec('CREATE TABLE threads(id TEXT PRIMARY KEY,rollout_path TEXT)')
   profile.prepare('INSERT INTO threads VALUES(?,?)').run(session_id,file)
   profile.close()
   const details={session_id,reasoning_effort:'ultra',fast_mode:true}
   fire('UserPromptSubmit',details)
   await pause(320);assert(!api.location(pill),'no old question on new turn')
   appendFileSync(file,begin)
   await until(true);fire('PostToolUse',{...details,tool_name:'request_user_input_async'})
   await pause(430);assert(api.location(pill),'acceptance is not an answer')
   const beforeFollowup=io.status(db).started
   fire('UserPromptSubmit',details)
   await pause(500)
   assert.equal(io.status(db).started,beforeFollowup)
   assert(api.location(pill),'same-turn voice input must preserve the pending notice')
   appendFileSync(file,end)
   await until(false)
   appendFileSync(file,begin);await until(true)
   fire('Stop',details);await until(false)
   fire('UserPromptSubmit',{...details,turn_id:'fresh'})
   appendFileSync(file,begin)
   await until(true)
   fire('SessionEnd',details);await until(false)
   console.log('PASS async question handoff to desktop during active turn, visible until reply, re-request, stop and immediate new question')
   const intervals=reads.slice(1).map((x,i)=>x-reads[i]).filter(x=>x>100).sort((x,y)=>x-y)
   const cadence=Math.round(intervals[Math.floor(intervals.length/2)])
   assert(cadence>=150&&cadence<250&&intervals.length>10)
   console.log('PASS real handler and invisible desktop, synthetic requests. Poll median, first, hidden, repeated (ms)',cadence,first,hide,next)
 }finally{owner.stopDesktop()}
 assert(!api.location(pill))
}
db.close()
assert(!readFileSync(resolve(io.directory(),'status.sqlite')).includes('private-'))
console.log('PASS only anonymized request metadata, no content written')
