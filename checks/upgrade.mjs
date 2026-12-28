import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {defaults,read,update,valid,readImage} from '../plugins/status-icon/preferences.mjs'
import desktop from '../plugins/status-icon/desktop/composite.cjs'
import io from '../plugins/status-icon/store.cjs'
const base=process.env.TEMP||fileURLToPath(new URL('../',import.meta.url))
function isolated(t){
 const dir=mkdtempSync(join(base,'status-test-'))
 const old=[process.env.PLUGIN_DATA,process.env.CODEX_HOME]
 process.env.PLUGIN_DATA=process.env.CODEX_HOME=dir
 const db=io.connect()
 t.after(()=>{db.close();for(const [i,key] of ['PLUGIN_DATA','CODEX_HOME'].entries()){if(old[i])process.env[key]=old[i];else delete process.env[key]}})
 return {dir,db}
}
test('0.1.4 settings migrate, native size tracks current icon, no image or location is lost',t=>{
 const {db}=isolated(t)
 const prev={size:52,gptMode:'bloom',custom:true,x:.3,y:.8,opacity:76}
 io.put(db,'preferences',JSON.stringify({revision:9,values:prev}))
 const stored=read(db)
 assert.equal(stored.values.source,'custom');assert.equal(stored.values.size,52)
 assert.equal(stored.values.x,.3);assert.equal(stored.values.y,.8);assert.equal(stored.values.opacity,76)
 update(db,{source:'keyboard'},9)
 assert.equal(read(db).values.size,44)
 update(db,{size:118});assert.equal(read(db).values.keyboardSize,118)
 update(db,{source:'gpt'});assert.equal(read(db).values.size,52)
 assert(valid({size:120,signalSize:240,ownMode:'spin',spin:5,iconTone:-2}))
 for(const v of [{size:122},{shape:'bad'},{signalSize:241},{markerColor:'#00'},{iconSync:1},{reason:'abc'},{tone:2}])assert.equal(valid(v),false)
})
test('model preference is labeled, no transcript read, disagreement is unknown, latest active thread wins',t=>{
 const {dir,db}=isolated(t)
 const sid='01234567-0000-0000-0000-000000000000'
 const other='01234567-0000-0000-0000-000000000001'
 const tdb=new DatabaseSync(join(dir,'state_5.sqlite'))
 tdb.exec('create table threads(id,reasoning_effort,model)')
 tdb.prepare('insert into threads values(?,?,?)').run(sid,'persistent','demo');tdb.close()
 const speeds=new DatabaseSync(join(dir,'.codex-global-state.sqlite'))
 speeds.exec('create table settings(key,value)')
 const speed=x=>speeds.prepare('insert into settings values(?,?)').run('composer-speed-by-model-v1',JSON.stringify({[JSON.stringify(['test','fake',null,null,'local',null,'demo'])]:x}))
 speed('fast')
 const record=(session_id,event,data={},delta=0)=>io.record({hook_event_name:event,session_id,...data},Date.now()+delta)
 record(sid,'UserPromptSubmit')
 assert.deepEqual(io.status(db).signal,{current:true,fast:true,level:6,fastSource:'preference',levelSource:'thread'})
 record(other,'UserPromptSubmit',{service_tier:'default',reasoning_effort:'high'},100)
 assert.equal(io.status(db).active,2);assert.equal(io.status(db).signal.level,2)
 record(other,'Stop');assert.equal(io.status(db).signal.level,6)
 record(sid,'Stop');assert.equal(io.status(db).signal.current,false)
 speed('default');speeds.close();record(sid,'UserPromptSubmit')
 assert.equal(io.status(db).signal.fast,null)
 assert(!JSON.stringify(db.prepare("SELECT v FROM meta").all()).includes(sid))
})
test('all 27 policies respect activity including true idle, no dependence on simulation',()=>{
 for(const marker of ['auto','off','always'])for(const reason of ['auto','off','always'])for(const bolt of ['auto','off','always']){
   for(const active of [0,1,3])for(const fast of [false,true,null]){
      const seen=desktop.indicators({marker,reason,bolt},{active,signal:{current:active>0,fast}})
      const truth=[active>0&&fast===true,active>0,active>=2]
      assert.deepEqual(seen,[bolt,reason,marker].map((m,i)=>m==='always'||m==='auto'&&truth[i]))
   }
 }
})
test('native keyboard frames animate, tools and maximum sizes stay inside the real window',()=>{
 const p=desktop.painter()
 for(const source of ['gpt','keyboard','dog','custom']){
   const v={...defaults,source}
   assert.equal(desktop.actualSize(v),source==='keyboard'?100:55)
   const g=desktop.geometry({...v,size:120,signalSize:240,width:75,ownMode:'spin'},3)
   assert.equal(g.button,72)
   assert(g.width<2100&&g.height<1500);assert(g.center-g.widthOfStrip/2>0);assert(g.y>g.rotate+g.button)
   assert.equal(desktop.hit(g,g.controls[0]+3,4),'close')
   assert.equal(desktop.hit(g,g.controls[1]+3,4),'lock')
   assert.equal(desktop.hit(g,g.center,g.y+4),'drag')
 }
 const dog={...defaults,source:'keyboard'}
 const frames=new Set()
 for(let i=0;i<180;i++){
   const status={active:i>=55&&i<135?2:0,signal:{current:true,fast:true,level:6}}
   const f=p(i*40,dog,status,desktop.geometry(dog,1),null,0)
   const data=f.bitmap
   let sample=0
   for(let k=0;k<data.length;k+=4){
     assert.ok(data[k+3]>=Math.max(data[k],data[k+1],data[k+2]))
     sample+=data[k]
   }
   assert.ok(sample>0);frames.add(sample)
 }
 assert.ok(frames.size>80)
})
test('custom rotation stops upright, bounce keeps status pixels fixed, all shapes and finishes work',()=>{
 const px=Buffer.alloc(96*96*4,Buffer.from([34,143,113,255]))
 const v={...defaults,source:'custom',custom:true,ownMode:'spin',size:88,signalSize:170,spin:5,markerSync:true,bolt:'always',reason:'always',marker:'always'}
 const on={active:2,signal:{current:true,level:2,fast:true}}
 const p=desktop.painter()
 const draw=(t,active=on)=>p(t,v,active,desktop.geometry(v,1),px).bitmap
 const initial=draw(0);assert(!initial.equals(draw(425)));assert(initial.equals(draw(540,{...on,active:0})))
 v.ownMode='jump'
 const a=draw(620),b=draw(1002),g=desktop.geometry(v,1),row=4*g.width*(g.y+g.n)
 assert(!a.equals(b));assert(a.subarray(row).equals(b.subarray(row)))
 for(const coat of ['frosted','solid'])for(const shape of ['circle','flower','paw','shield','capsule','star']){
   const item={...v,shape,coat,material:coat}
   const frame=p(2900,item,on,g,px,1,'lock')
   assert(frame.bitmap.some(q=>q))
 }
})
test('a task with unknown effort cannot erase the last known idle color or fake an active effort',t=>{
 const {db}=isolated(t)
 const main={session_id:'main',reasoning_effort:'max',service_tier:'fast'}
 const temp={session_id:'no-metadata'}
 const event=(e,k)=>io.record({...e,hook_event_name:k})
 event(main,'UserPromptSubmit');event(temp,'UserPromptSubmit')
 assert.equal(io.status(db).signal.level,-1)
 event(temp,'Stop')
 assert.equal(io.status(db).signal.level,4)
 event(main,'Stop')
 const {signal}=io.status(db)
 assert.equal(signal.current,false);assert.equal(signal.level,4);assert.equal(signal.fast,null)
 const v={...defaults,material:'solid',reason:'always'},g=desktop.geometry(v,1.5)
 const p=desktop.painter(),buffer=p(20,v,io.status(db),g,null,0).bitmap
 const i=4*(g.barY*g.width+Math.round(g.center))
 assert.deepEqual([...buffer.subarray(i,i+4)],[172,111,255,255])
 event(temp,'UserPromptSubmit');event(temp,'Stop')
 assert.equal(io.status(db).signal.level,4)
 const after=io.connect();try{assert.equal(io.status(after).signal.level,4)}finally{after.close()}
})
test('pre-upgrade idle readings and a clean start',t=>{
 const {db}=isolated(t)
 const go=()=>{for(const hook_event_name of ['UserPromptSubmit','Interrupt'])io.record({session_id:'no-tier',hook_event_name})}
 go();assert.equal(io.status(db).signal.level,-1)
 io.put(db,'lastSignal',JSON.stringify({level:6,fast:true,fastSource:'event'}))
 go();assert.equal(io.status(db).signal.level,6);assert.equal(io.status(db).signal.fast,null)
})
test('vertical scale keeps the avatar still at every edge, restores the original offset and covers the full strip',()=>{
 assert.equal(defaults.vertical,50)
 assert(!valid({vertical:-1})&&!valid({vertical:101})&&!valid({vertical:1.5}))
 for(const source of ['keyboard','custom','gpt'])for(const size of [20,44,120])for(const signalSize of [60,100,240]){
   const v={...defaults,source,size,signalSize,ownMode:'spin',width:75}
   const [down,middle,up]=[0,50,100].map(vertical=>desktop.geometry({...v,vertical},3))
   assert(down.barY>middle.barY&&middle.barY>up.barY)
   for(const k of ['height','width','y','x','n'])assert(down[k]===middle[k]&&middle[k]===up[k])
   assert(down.height>down.barY+down.aux/2)
   assert(down.width*down.height<=2900000&&down.width<=2100&&down.height<=1500)
 }
})
import {gifFixture} from './gif-fixture.mjs'
import readStatusGif from '../plugins/status-icon/ui/gif.js'
test('GIF timing, transparency and sanitized local persistence',t=>{
 const {db}=isolated(t),bytes=gifFixture(),gif=readStatusGif(bytes)
 assert.equal(gif.count,3);assert.equal(gif.duration,360)
 assert(!Buffer.from(gif.clean).includes(Buffer.from('test')))
 const center=gif.size*gif.size*2+gif.size*2
 for(const [ms,index] of [[0,0],[99,0],[100,1],[239,1],[240,2],[359,2],[360,0]]){
   const f=gif.frame(ms)
   assert.equal(f.index,index);assert.equal(f.bytes[3],0)
   assert.equal(f.bytes[center+[0,2,1][index]],255);assert.equal(f.bytes[center+3],255)
 }
 const patch={source:'custom'}
 const result=update(db,patch,0,'gif:'+bytes.toString('base64'))
 assert.equal(result.revision,1)
 const saved=readImage(db)
 assert.equal(saved,'gif:'+Buffer.from(gif.clean).toString('base64'))
 for(const bad of [bytes.subarray(0,-1),Buffer.from('not a gif'),Buffer.from('474946383961ffffffff','hex')]){
   assert.throws(()=>update(db,patch,1,'gif:'+bad.toString('base64')))
   assert.equal(readImage(db),saved);assert.equal(read(db).revision,1)
 }
 update(db,{source:'dog'},1);assert.equal(readImage(db),saved)
 update(db,patch,2,'A'.repeat(49152));assert.equal(readImage(db),'A'.repeat(49152))
 update(db,patch,3,saved);update(db,{source:'gpt'},4,null)
 assert.equal(readImage(db),null)
})
test('GIF cache stays bounded, stops invalid frames and invalid base64',()=>{
 const f=readStatusGif(gifFixture(5,160))
 assert(f.size*f.size*4*f.count<=16*1024*1024)
 assert.throws(()=>readStatusGif(gifFixture(2,1501)))
 const short=gifFixture(4,1)
 assert.equal(readStatusGif(short).count,1)
 const over=Buffer.from(short);over[6]=over[7]=over[8]=over[9]=255
 assert.throws(()=>readStatusGif(over))
})
test('previously translucent materials become solid, with separate transparency and no forced write',t=>{
 const {db}=isolated(t)
 const old={revision:32,values:{material:'liquid',glass:63,veil:11,lastVeil:'glass',coat:'liquid',liquid:8,lastCoat:'liquid',frosted:77,x:.38,y:.78,size:72,regularSize:72}}
 io.put(db,'preferences',JSON.stringify(old))
 const {revision,values:v}=read(db)
 assert.equal(revision,32);assert.equal(v.coat,'solid');assert.equal(v.material,'solid')
 assert.equal(v.veil,63);assert.equal(v.frosted,8);assert.equal(v.x,.38);assert.equal(v.size,72)
 assert.equal(io.get(db,'preferences'),JSON.stringify(old))
 assert.equal(valid({material:'liquid'}),false)
 update(db,{opacity:70},revision)
 assert(!/liquid|lastCoat|lastVeil|glass/.test(io.get(db,'preferences')))
 const restored=read(db)
 assert.deepEqual(restored.values,{...v,opacity:70})
})
test('sleep keeps the same duration and has 80 unique samples. Transitions do not inherit the sleep cap',()=>{
 const dog={...defaults,source:'keyboard'},g=desktop.geometry(dog,1),p=desktop.painter()
 const sleep={active:0,signal:{current:false,level:4,fast:false}},duration=2000*Math.PI/2.38
 const images=new Set()
 for(let i=0;i<80;i++){
    const out=p(i*duration/80,dog,sleep,g,null)
    assert(out.delay<=1000/30)
    images.add(out.bitmap.toString('base64'))
 }
 assert.equal(images.size,80)
 assert(images.has(p(duration,dog,sleep,g,null).bitmap.toString('base64')))
 for(const key of ['bolt','reason','marker']){
   const paint=desktop.painter()
   paint(0,dog,sleep,g,null)
   const changed={...dog,[key]:'always'}
   for(const [t,v] of [[200,changed],[350,changed],[675,changed],[900,dog],[1290,dog]]){
     const f=paint(t,v,sleep,g,null)
     assert(f.transition&&f.delay<=1000/60)
   }
   assert.equal(paint(1410,dog,sleep,g,null).transition,false)
 }
})
test('hold exact previous color through unknown, recover during work, stop when resolved or ended',t=>{
 const {dir,db}=isolated(t)
 const start=70000, id='20202020-aaaa-0123-4567-000000000000'
 const host=new DatabaseSync(join(dir,'state_5.sqlite'))
 host.exec('create table threads(id,reasoning_effort,model)')
 t.after(()=>host.close())
 const event=(type,time,props={})=>io.record({hook_event_name:type,session_id:id,turn_id:'t',...props},time)
 const v={...defaults,material:'solid',reason:'always',bolt:'off',marker:'off'},g=desktop.geometry(v,1.5)
 const pixel=now=>{
   const bitmap=desktop.painter()(now,v,io.status(db,now),g,null,0).bitmap
   const i=4*(g.width*g.barY+Math.round(g.center))
   return [...bitmap.subarray(i,i+4)]
 }
 const job=at=>[[id,at,db.prepare('SELECT turn FROM tasks').get().turn]]
 let queue=[],reads=0
 const box={latest:()=>queue,pending:f=>{queue=f(queue)}}
 const read=id=>{reads++;return host.prepare('SELECT reasoning_effort FROM threads WHERE id=?').get(id)?.reasoning_effort==='high'?2:-1}
 const retry=io.effortRetry(db,box,read)
 event('UserPromptSubmit',1000)
 assert.equal(pixel(1000)[3],0,'no fake gray on first use')
 event('Stop',1400)
 event('UserPromptSubmit',2000,{reasoning_effort:'max',service_tier:'fast'})
 const pink=[172,111,255,255]
 assert.deepEqual(pixel(2200),pink)
 event('Stop',2400)
 event('UserPromptSubmit',start)
 queue=job(start)
 assert.deepEqual(pixel(start),pink)
 assert.equal(io.status(db,start).signal.level,-1)
 assert.equal(io.status(db,start).signal.displayLevel,4)
 assert.equal(io.status(db,start).signal.fast,null)
 assert.equal(retry(start+499),start+500);assert.equal(reads,0)
 assert.equal(retry(start+500),start+1000);assert.equal(reads,1)
 assert.deepEqual(pixel(start+600),pink)
 host.prepare('insert into threads values(?,?,?)').run(id,'high',null)
 retry(start+999);assert.equal(reads,1)
 assert.equal(retry(start+1000),Infinity);assert.equal(reads,2)
 assert.equal(io.status(db,start+1001).signal.level,2)
 assert.deepEqual(pixel(start+1001),[255,141,84,255])
 assert.equal(queue.length,0)
 host.exec('delete from threads')
 retry(start+2000);assert.equal(reads,2)
 assert.equal(io.status(db,start+2000).started,start)
 event('Stop',start+2500)
 assert.deepEqual(pixel(start+2600),[255,141,84,255])
 for(const stop of ['Stop','Interrupt','SessionEnd']){
   event('UserPromptSubmit',start+3000);queue=job(start+3000)
   event(stop,start+3190);retry(start+3500)
   assert.equal(queue.length,0);assert.equal(reads,2)
 }
 event('UserPromptSubmit',start+4000);queue=job(start+4000)
 event('UserPromptSubmit',start+4030,{turn_id:'replacement',reasoning_effort:'low'})
 retry(start+4500);assert.equal(reads,2);assert.equal(io.status(db,start+4500).signal.level,0)
 assert.deepEqual(pixel(start+4501),[174,224,96,255])
 assert(!JSON.stringify(db.prepare('SELECT * FROM meta').all()).includes(id))
})
test('older concurrent prompt resolving cannot overwrite a more recent foreground color',t=>{
 const {db}=isolated(t)
 const sid='10101010-aaaa-1111-3333-000000000000'
 io.record({session_id:sid,hook_event_name:'UserPromptSubmit'},2000)
 io.record({session_id:'other',hook_event_name:'UserPromptSubmit',reasoning_effort:'max'},2100)
 let queue=[[sid,2000,'']]
 io.effortRetry(db,{latest:()=>queue,pending:f=>{queue=f(queue)}},()=>6)(2500)
 assert.equal(io.status(db,2500).signal.level,4)
 assert.equal(io.get(db,'lastKnownLevel'),'4')
 io.record({session_id:'other',hook_event_name:'Stop'},2600)
 assert.equal(io.status(db,2600).signal.level,6)
 io.record({session_id:sid,hook_event_name:'Stop'},2700)
 assert.equal(io.status(db,2700).signal.level,6)
 io.record({session_id:'missing',hook_event_name:'UserPromptSubmit'},2900)
 assert.equal(io.status(db,2901).signal.displayLevel,6)
})
test('only clean desktops default to unlocked, reopening preserves explicit choices',t=>{
 const {db}=isolated(t)
 assert.equal(read(db).values.locked,false)
 for(const locked of [true,false]){
   update(db,{locked})
   const reopen=io.connect()
   try{assert.equal(read(reopen).values.locked,locked)}finally{reopen.close()}
 }
 io.put(db,'preferences',JSON.stringify({revision:7,values:{size:48}}))
 assert.equal(read(db).values.locked,true)
})
test('foreground-only effort samples preserve the last color and never clobber active work',t=>{
 const {db}=isolated(t)
 const replies=[]
 let closed=0,changed=0
 const watcher=io.idleSelection(db,()=>({
   read(cb){replies.push(cb);return true},close(){closed++}
 }),()=>changed++)
 const snap=()=>io.status(db,2500)
 assert.equal(watcher(100,false),Infinity)
 assert.equal(watcher(100,true),600)
 replies[0](0)
 assert.equal(snap().signal.level,0)
 assert.equal(snap().signal.levelSource,'selection')
 assert.equal(watcher(599,true),600)
 assert.equal(replies.length,1)
 watcher(600,true);replies[1](-1)
 watcher(1100,true);replies[2](0)
 assert.equal(snap().signal.level,0)
 assert.equal(changed,1)
 watcher(1600,true)
 io.record({hook_event_name:'UserPromptSubmit',session_id:'m',turn_id:'m',reasoning_effort:'high'},1750)
 replies[3](6)
 assert.equal(watcher(1800,true),Infinity)
 assert.equal(closed,1)
 assert.equal(snap().signal.level,2)
 io.record({hook_event_name:'Stop',session_id:'m',turn_id:'m'},2300)
 watcher(2400,true)
 replies[3](5);assert.equal(snap().signal.level,2)
 replies[4](3);assert.equal(snap().signal.level,3)
 assert.equal(snap().signal.current,false)
 assert.equal(snap().started,1750)
 watcher(2900,true);watcher.close();replies[5](6)
 assert.equal(snap().signal.level,3)
 assert.equal(closed,2)
})

test('expired main and child records do not block idle picking, even after restart or missed Stop',t=>{
 const {db}=isolated(t)
 const t0=10000
 const record=(hook_event_name,now,extra={})=>io.record({hook_event_name,session_id:'lost',turn_id:'one',...extra},now)
 record('UserPromptSubmit',t0,{reasoning_effort:'xhigh'})
 record('PermissionRequest',t0+1,{call_id:'lost-wait'})
 record('SubagentStart',t0+20,{agent_id:'child'})
 const at=t0+io.lease
 let calls=[]
 const picker=io.idleSelection(db,()=>({read(cb){calls.push(cb);return true},close(){}}))
 assert.equal(picker(at+10,true),Infinity)
 assert.equal(io.status(db,at+10).active,1)
 assert.equal(io.status(db,at+10).waiting,false)
 assert.equal(picker(at+21,false),Infinity)
 assert.equal(picker(at+21,true),at+521)
 assert.equal(io.status(db,at+21).state,'idle')
 calls[0](-1)
 assert.equal(io.status(db,at+21).signal.level,3)
 picker(at+521,true);calls[1](5)
 assert.equal(io.status(db,at+522).signal.level,5)
 const late=t0+25*3600*1000
 picker(late,true)
 record('UserPromptSubmit',late+1,{session_id:'new',reasoning_effort:'medium'})
 calls[2](0)
 assert.equal(io.status(db,late+5).signal.level,1)
 assert.equal(picker(late+5,true),Infinity)
 assert.equal(db.prepare('SELECT count(*) n FROM waits').get().n,0)
 record('Stop',late+10,{session_id:'new'})
 assert.equal(picker(late+11,true),late+511)
 calls[3](4)
 assert.equal(io.status(db,late+11).signal.level,4)
 picker.close()
})

test('reusable output matches a fresh canvas across transitions, resizing, and releases',()=>{
 const owned=desktop.painter(),shared=desktop.painter({reuseOutput:true})
 let last
 for(let i=0;i<125;i++){
   const v={...defaults,source:i<75||i>105?'keyboard':i<87?'dog':'gpt',opacity:i<51?100:63}
   const s={active:i>20&&i<58||i>=80&&i<115?2:0,signal:{current:true,level:5,fast:true}}
   const g=desktop.geometry(v,i<65?1:1.5)
   const args=[40*i,v,s,g,null,i===41?1:0]
   if([8,42,75,99].includes(i)){shared.release();last=null}
   const pixels=shared(...args).bitmap
   assert.deepEqual(pixels,owned(...args).bitmap)
   if(last&&last.length===pixels.length)assert.equal(last,pixels)
   last=pixels
 }
 shared.release()
})
test('GIF storage validates every frame while players can skip the compressed copy',()=>{
 const data=gifFixture(),full=readStatusGif(data)
 const check=readStatusGif(data,{validateOnly:true})
 assert.deepEqual(check.clean,full.clean)
 assert.equal(check.frame,undefined)
 const play=readStatusGif(check.clean,{keepClean:false})
 assert.equal(play.clean,undefined)
 assert.equal(play.count,full.count)
 for(let i=0;i<full.duration+100;i+=25)assert.deepEqual(play.frame(i),full.frame(i))
 assert.throws(()=>readStatusGif(data.subarray(0,data.length-4),{validateOnly:true}))
})
