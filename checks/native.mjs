// Native API integration without real pointer input: only this test's own transparent window.
import {createRequire} from 'node:module'
import {mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {fileURLToPath,pathToFileURL} from 'node:url'
const base=process.argv[3]||fileURLToPath(new URL('../plugins/status-icon/',import.meta.url))
const req=createRequire(resolve(base,'server.mjs'))
const api=req('./desktop/window.cjs'),io=req('./store.cjs')
const {update,read}=await import(pathToFileURL(resolve(base,'preferences.mjs')))
const wait=n=>new Promise(ok=>setTimeout(ok,n))
process.env.PLUGIN_DATA=mkdtempSync(resolve(process.argv[2],'desktop-'))
process.env.STATUS_ICON_DESKTOP='1';delete process.env.STATUS_ICON_NO_WINDOW
const db=io.connect(),screen=api.native
const {getDesktop,startDesktop,stopDesktop}=await import(pathToFileURL(resolve(base,'desktop/manager.mjs')))
const input=[],rawNative=screen.PeekMessageW,create=api.create
let last,mouse,handle,capture=0,frames=0
screen.PeekMessageW=(msg,...args)=>{
 if(!input.length)return rawNative(msg,...args)
 msg.fill(0);msg.writeUInt32LE(input.shift(),8);msg.writeUInt32LE(1,16);return 1
}
screen.GetCursorPos=out=>{out.set(mouse||[-100,-100]);return 1}
screen.SetCapture=h=>capture=h;screen.ReleaseCapture=()=>capture=0;screen.GetCapture=()=>capture
api.create=t=>{
 const w=create(t),present=w.present;handle=w.hwnd
 w.present=(pixels,width,height,x,y,a)=>{
   last={width,height,x,y,pixels};frames++
   present(Buffer.alloc(pixels.length),width,height,x,y,a,true)
 }
 return w
}
const title=api.windowName(io.directory())
const geom=()=>req('./desktop/composite.cjs').geometry(read(db).values,(screen.GetDpiForWindow(handle)||96)/96)
function at(x,y){mouse=[Math.round(last.x+x),Math.round(last.y+y)]}
function enter(){const g=geom();at(g.center,g.y+g.n/2)}
async function button(index){
 enter();await wait(330);const g=geom();at(g.controls[index]+g.button/2,2+g.button/2)
 await wait(120);assert.equal(api.location(title).pass,false)
 input.push(0x201,0x202);await wait(270)
}
try{
 assert.equal(read(db).revision,0);assert.equal(read(db).values.locked,false)
 update(db,{source:'keyboard',regularSize:44,keyboardSize:44,x:.55,y:.55})
 startDesktop();await wait(330)
 assert(getDesktop(db).visible)
 const a=api.location(title)
 assert(a.topmost&&a.pass&&a.noActivate&&a.tool)
 assert(last.pixels.some(x=>x))
 const idle=Buffer.from(last.pixels) // The desktop renderer reuses the next frame buffer.
 io.record({hook_event_name:'UserPromptSubmit',session_id:'local-test',reasoning_effort:'high',service_tier:'fast'})
 io.record({hook_event_name:'SubagentStart',session_id:'local-test',agent_id:'child'})
 await wait(960);assert(!idle.equals(last.pixels));assert(last.pixels.subarray(4*last.width*(geom().y+geom().n)).some(x=>x))
 assert(!read(db).values.locked);assert(getDesktop(db).editing)
 enter();await wait(155);assert.equal(api.location(title).pass,false)
 for(const n of [0,1]){
   input.push(0x201);await wait(80);mouse[0]+=25;mouse[1]-=20;input.push(0x200,0x202);await wait(200)
   assert(!read(db).values.locked)
 }
 assert(read(db).values.x>.55)
 await button(1);assert(read(db).values.locked)
 enter();await wait(120);assert(api.location(title).pass)
 await button(1);assert(!read(db).values.locked)
 await button(1);assert(read(db).values.locked)
 await button(0);assert(!read(db).values.show);assert(!getDesktop(db).visible)
 update(db,{show:true,source:'gpt',size:120,width:75,signalSize:240});await wait(480)
 assert(getDesktop(db).visible);assert.equal(last.width,geom().width)
 console.log('PASS transparent native window, nonactivation, mouse pass, drag without unlocking, two drags, lock, unlock, relock, close and reopen, max scale, rendered frames',frames)
}finally{stopDesktop();db.close()}
assert(!api.location(title))
