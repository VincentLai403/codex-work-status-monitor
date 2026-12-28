// Run against synthetic rollouts only. No active profile, app server or UI required.
import assert from 'node:assert/strict'
import {appendFileSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {resolve,toNamespacedPath} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {fileURLToPath} from 'node:url'

const src=process.argv[3]||fileURLToPath(new URL('../plugins/status-icon/',import.meta.url))
const home=mkdtempSync(resolve(process.argv[2],'questions-'))
Object.assign(process.env,{PLUGIN_DATA:home,CODEX_HOME:home,PLUGIN_ROOT:src})
const {openStream,feed}=createRequire(resolve(src,'server.mjs'))('./questions.cjs')
const uuid=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0')
const sid=uuid(1),sessions=resolve(home,'sessions')
mkdirSync(sessions)
mkdirSync(resolve(home,'sessions-other'))
const file=resolve(sessions,'any-'+sid+'.jsonl')
const other=resolve(sessions,'any-'+uuid(2)+'.jsonl')
const outside=resolve(home,'sessions-other','any-'+uuid(3)+'.jsonl')
const extension=resolve(sessions,'any-'+uuid(4)+'.jsonl.txt')
const dbfile=resolve(home,'state_5.sqlite')
const db=new DatabaseSync(dbfile)
db.exec('CREATE TABLE threads(id TEXT PRIMARY KEY, rollout_path TEXT)')
const insert=db.prepare('INSERT INTO threads VALUES (?,?)')
for(const path of [file,other,outside,extension])writeFileSync(path,'')
insert.run(sid,file)
insert.run(uuid(2),toNamespacedPath(other))
insert.run(uuid(3),outside)
insert.run(uuid(4),extension)
insert.run(uuid(5),file)
insert.run(uuid(6),'sessions/any-'+uuid(6)+'.jsonl')
db.close()
const before=readFileSync(dbfile)
for(const id of [uuid(3),uuid(4),uuid(5),uuid(6),uuid(7),'invalid']){
  assert.equal(openStream(id,home),undefined,'reject unsafe or missing rollout '+id)
}
assert.equal(openStream(sid,'.'),undefined)
console.log('PASS isolated profile, path boundary, filename, extension and thread identity')

const a='call_abcde',b='call_abcde2',tool='request_user_input_async'
let ordinal=0
const line=payload=>JSON.stringify({timestamp:new Date().toISOString(),ordinal:++ordinal,type:'response_item',payload})+'\n'
const call=(call_id,name=tool)=>line({type:'function_call',name,call_id,arguments:'{}'})
const result=(call_id,accepted=true)=>line({type:'function_call_output',call_id,output:JSON.stringify({accepted})})
const message=(text,role='user')=>line({type:'message',role,content:[{type:'input_text',text}]})
const envelope=(ids,name=tool)=>'<send_user_message_question_reply>\n'+JSON.stringify(ids.map(id=>({
  questionItemId:JSON.stringify([name,id,0]),question:'x',answer:'yes'
})))+'\n</send_user_message_question_reply>'
const reply=(...ids)=>message(envelope(ids))
const state={keys:new Map()}
const feedLine=s=>feed(Buffer.from(s.trimEnd()),state)
feedLine(call(a))
assert.deepEqual([...state.keys],[[a,false]])
feedLine(result(a))
assert.deepEqual([...state.keys],[[a,true]])
feedLine(reply(a))
assert.equal(state.keys.size,0)

writeFileSync(file,call(a)+result(a))
const poll=openStream(sid,home),pollOther=openStream(uuid(2),home)
assert.equal(typeof poll,'function')
assert.equal(poll(),false,'historical requests must not replay')
const step=(data,expected,why)=>{
  appendFileSync(file,data)
  assert.equal(poll(),expected,why)
  assert.equal(poll(),expected,'unchanged state on repeated poll: '+why)
}
step(result(a)+call(b,'other_tool')+result(b),false,'orphan result and unrelated tool')
step(call(a),false,'call without acknowledgement')
step(result(a,false),false,'rejected request')
step(result(a),false,'no revival after rejection')
step(call(a)+result(a),true,'accepted output leaves question pending')
step(reply(b)+message(envelope([a]),'assistant')+message(envelope([a],'other_tool'))+message('quoted '+envelope([a])),true,'ignore unrelated replies and quoted text')
step(call(b)+result(b)+result(b),true,'second request and duplicate acceptance')
step(reply(a)+reply(a),true,'reply to one of two pending requests')
step(reply(b),false,'final matching response')
step(call(a)+result(a)+call(b)+result(b)+reply(a,b),false,'multiple replies in one message')
console.log('PASS no replay, accepted/rejected, unrelated messages, concurrent calls and matching replies')

const split=(line,offset,before,after)=>{
  const bytes=Buffer.from(line)
  step(bytes.subarray(0,offset),before,'partial record')
  step(bytes.subarray(offset,-1),before,'still missing newline')
  step(bytes.subarray(-1),after,'record complete')
}
split(call(a),39,false,false)
split(result(a),65,false,true)
split(reply(a),143,true,false)
step('invalid\n'+message('x'.repeat(270000))+call(b)+result(b),true,'resume after unrelated oversized line')
assert.equal(pollOther(),false)
appendFileSync(other,call(b)+result(b))
assert.equal(pollOther(),true)
step(reply(b),false,'first stream has its own reply')
assert.equal(pollOther(),true,'second thread remains pending with same call ID')
appendFileSync(other,reply(b))
assert.equal(pollOther(),false)
step(call(a)+result(a),true,'second request after stream clears')
writeFileSync(file,'')
assert.equal(poll(),false,'truncation discards stale pending questions')
assert.deepEqual(readFileSync(dbfile),before,'rollout locator database must be read only')
console.log('PASS partial lines, oversized records, truncation, thread isolation, unchanged state database')

const repeated=call(a)
step(repeated+result(a),true,'accepted question')
step(repeated,true,'duplicate call must not undo acceptance')
step(reply(a),false,'one reply clears duplicate call')
console.log('PASS repeated call does not interrupt pending state')

const local=createRequire(resolve(src,'server.mjs'))
const {decision}=local('./desktop/skip.cjs')
const hover={over:true,pressed:false},pressed={...hover,pressed:true}
const evaluate=events=>{
  const gate=decision()
  return events.map(ev=>gate.sample(...ev))
}
for(const events of [
 [[1,hover,0],[1,null,10],[1,null,180]],
 [[1,{...hover,focus:true},0],[1,null,75],[1,null,230]],
 [[1,hover,0],[1,{...hover,focus:true},50],[1,null,75],[1,null,230]],
 [[1,pressed,0],[1,undefined,80],[1,null,130],[1,null,290]],
 [[1,pressed,0],[2,null,60],[2,null,280]],
 [[1,pressed,0],[1,null,55],[1,hover,120],[1,null,160],[1,null,300]],
 [[1,pressed,0],[1,null,1000],[1,null,1260]]
])assert(!evaluate(events).some(Boolean))
assert.deepEqual(evaluate([[1,pressed,1],[1,null,40],[1,null,174],[1,null,355]]),[false,false,true,false])
console.log('PASS skip needs press and removal, not focus, hover, window change, provider error or replacement')

const {monitor}=local('./questions.cjs'),{createHash}=await import('node:crypto')
const active=new DatabaseSync(':memory:')
active.exec('CREATE TABLE tasks(session TEXT, actor TEXT, t INTEGER, turn TEXT)')
const stamp=Date.now()
active.prepare('INSERT INTO tasks VALUES (?,?,?,?)').run(createHash('sha256').update(sid).digest('hex').slice(0,32),'main',stamp,'turn')
let jobs=[[sid,stamp,'turn',readFileSync(file).length]],stopped=0
const box={latest:()=>jobs,pending:f=>{jobs=f(jobs)}},callbacks=[]
const begin=()=>monitor(active,box,60000,(done,exit)=>{callbacks.push({done,exit});return ()=>{stopped++}})
let read=begin()
const send=data=>appendFileSync(file,data)
send(call(a)+result(a));assert(read(stamp))
send(message('<realtime_delegation>'));assert(read(stamp+175));assert.equal(callbacks.length,1)
callbacks[0].done();assert(!read(stamp+350));assert.equal(stopped,1)
read.close();read=begin();assert(!read(stamp+550),'handover never replays a dismissed question')
send(call(b)+result(b));assert(read(stamp+700))
callbacks[0].done();assert(read(stamp+900),'old callback must not cancel the new request')
send(call(a)+result(a));assert(read(stamp+1000));assert.equal(stopped,2)
callbacks[1].done();assert(read(stamp+1200));assert.equal(callbacks.length,2)
send(reply(a));assert(read(stamp+1400));assert.equal(callbacks.length,3)
callbacks[2].exit();assert(read(stamp+1600));assert.equal(callbacks.length,3)
assert(read(stamp+4100));assert.equal(callbacks.length,4)
active.prepare("INSERT INTO tasks VALUES ('another','main',?,'turn')").run(stamp)
callbacks[3].done();assert(read(stamp+4300),'ambiguous main sessions must not dismiss')
active.exec("DELETE FROM tasks WHERE session='another'")
assert(read(stamp+4500))
send(reply(b));assert(!read(stamp+4700));read.close();active.close()
console.log('PASS refresh, click, handover, two questions, bounded recovery, parallel sessions and normal reply')
const {pickerLevel,samplePicker}=local('./desktop/skip.cjs')
for(const labels of [['低','中','高','极高','Max','Ultra','持续'],['Low','Medium','High','Extra High','Max','Ultra','Persistent']]){
 labels.forEach((s,i)=>assert.equal(pickerLevel('GPT-6.3 Astra \u00a0 '+s),i))
}
for(const name of ['', 'New Ultra', 'GPT-6.3 High Ultra','GPT-6.3 Ultra High','切换模型','GPT-6.3','Send','GPT-6.3 UltraFast'])assert.equal(pickerLevel(name),-1,name)
let foreground=1,shown=5,unique=true,discarded=0,scans=0
const selected=samplePicker({host:()=>foreground,readPicker(){scans++;return unique?{}:null},selected(){return shown},release(){discarded++},close(){}})
assert.equal(selected.read(0),5)
assert.equal(selected.read(500),5)
assert.equal(scans,1)
shown=6;unique=false
assert.equal(selected.read(1000),-1,'ambiguous controls cannot change the color')
shown=3;unique=true
assert.equal(selected.read(1500),3)
foreground=0;assert.equal(selected.read(2000),-1)
selected.close()
assert.equal(discarded,2)
console.log('PASS picker labels, stale buttons, ambiguity, focus and cache invalidation')

const {applyTurnLevel}=local('./store.cjs')
const io=local('./store.cjs')
const taskdb=io.connect()
const context=(turn_id,effort)=>JSON.stringify({timestamp:new Date().toISOString(),ordinal:++ordinal,type:'turn_context',payload:{turn_id,effort}})+'\n'
const run=(name,turn_id,now,extra={})=>io.record({hook_event_name:name,session_id:sid,turn_id,...extra},now)
writeFileSync(file,call(a)+result(a)+context('match','ultra')+context('unrelated','max'))
run('UserPromptSubmit','match',5000,{reasoning_effort:'persistent'})
const task=taskdb.prepare("SELECT t,turn,session FROM tasks WHERE actor='main'").get()
let stream=[[sid,task.t,task.turn,readFileSync(file).length]]
const observe=monitor(taskdb,{latest:()=>stream,pending:f=>{stream=f(stream)}},60000,null,applyTurnLevel)
assert(!observe(5000),'bounded header lookup must not replay old questions')
assert.equal(io.status(taskdb,5000).signal.level,5)
assert.equal(io.status(taskdb,5000).signal.levelSource,'turn')
send(context('unrelated','persistent')+context('match','invalid')+call(b)+result(b))
assert(observe(5200));assert.equal(io.status(taskdb,5200).signal.level,5)
send(context('match','xhigh')+reply(b))
assert(!observe(5400));assert.equal(io.status(taskdb,5400).signal.level,3)
run('UserPromptSubmit','new',5500,{reasoning_effort:'medium'})
applyTurnLevel(taskdb,task.session,task.t,task.turn,5,5600)
assert.equal(io.status(taskdb,5600).signal.level,1)
assert(!observe(5600))
observe.close()
const endMarker=(type,turn_id)=>JSON.stringify({timestamp:new Date().toISOString(),ordinal:++ordinal,type:'event_msg',payload:{type,turn_id}})+'\n'
const startMonitor=()=>{
 const {t,turn}=taskdb.prepare("SELECT t,turn FROM tasks WHERE actor='main'").get()
 let jobs=[[sid,t,turn,readFileSync(file).length]]
 return monitor(taskdb,{latest:()=>jobs,pending:f=>{jobs=f(jobs)}},60000,null,applyTurnLevel,io.finishTurn)
}
const recovery=startMonitor()
run('PermissionRequest','new',5601,{call_id:'perm'})
send(endMarker('task_complete','match')+message(endMarker('turn_aborted','new'))+call(a)+result(a))
assert(recovery(5850))
assert.equal(io.status(taskdb,5850).waiting,true)
run('SubagentStart','new',5860,{agent_id:'child'})
const fragment=endMarker('task_complete','new')
send(fragment.slice(0,-1));assert(recovery(5900))
assert.equal(io.status(taskdb,5900).active,2)
send('\n');assert(!recovery(6020))
assert.equal(io.status(taskdb,6020).active,1,'keep live subagent')
assert.equal(io.status(taskdb,6020).waiting,false)
run('SubagentStop','new',6100,{agent_id:'child'})
assert.equal(io.status(taskdb,6100).state,'idle')
run('UserPromptSubmit','aborted',6200)
const interrupted=startMonitor()
send(endMarker('turn_aborted','aborted'));interrupted(6270)
assert.equal(io.status(taskdb,6270).state,'idle')
run('UserPromptSubmit','next',6300)
assert(!io.finishTurn(taskdb,task.session,task.t,task.turn,6301))
assert.equal(io.status(taskdb,6301).active,1)
const huge=startMonitor()
const largeLine=endMarker('task_complete','next').trimEnd().slice(0,-2)+',"result":"'+'a'.repeat(1200000)+'"}}'
send(largeLine.slice(0,90));huge(6302)
send(largeLine.slice(90));huge(6303);huge(6304)
assert.equal(io.status(taskdb,6304).active,1)
send('\n');huge(6305)
assert.equal(io.status(taskdb,6305).state,'idle')
huge.close();recovery.close();interrupted.close();taskdb.close()
console.log('PASS chunked terminal record with oversized result')
console.log('PASS missed Stop, aborted turn, stale completion, pending permission and surviving child')
console.log('PASS matching turn header, later change, unrelated tasks and question isolation')
