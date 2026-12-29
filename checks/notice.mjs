// Exercise the real Windows font and layered-window APIs without drawing on
// the desktop: all window submissions below are replaced with zero-alpha pixels.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const base=process.argv[3]||fileURLToPath(new URL('../plugins/status-icon/',import.meta.url))
const req=createRequire(resolve(base,'server.mjs'))
const {defaults}=await import(pathToFileURL(resolve(base,'preferences.mjs')))
const api=req('./desktop/window.cjs')
const {geometry,painter}=req('./desktop/composite.cjs')
const {renderNotice,createNotice}=req('./desktop/confirmation.cjs')
const v={...defaults,source:'keyboard',noticeText:'需要用户确认'}
const status={active:1,signal:{level:4},waiting:true}
const render=(patch={},n=100,state=status,phase)=>renderNotice({...v,...patch},state,n,0,phase)
const a=render(),b=render({},161)
assert.equal(a.height,32);assert.equal(b.height,52)
assert(Math.abs(a.width-127)<6&&Math.abs(a.width*1.61-b.width)<6)
assert.equal(a.bitmap[3],0)
assert(a.bitmap[4*(19+12*a.width)]<110)
assert(a.bitmap[4*(15+16*a.width)]>240)
// Match the default alert to the interface language, never translate custom text.
assert.deepEqual(render({language:'en'}),render({noticeText:'Input needed'}))
assert.notDeepEqual(render({language:'en'}),a)
assert.deepEqual(render({language:'en',noticeText:'轮到我了'}),render({noticeText:'轮到我了'}))
assert.deepEqual(render({language:'en',noticeText:'Update available'}),render({noticeText:'Update available'}))
const plain=render({noticeIcon:false})
assert.equal(plain.width,a.width-17)
let left=plain.width,right=0,letters=0
for(let y=5;y<27;y++)for(let x=0;x<plain.width;x++){
 const i=(y*plain.width+x)*4
 if(plain.bitmap[i]>210){left=Math.min(left,x);right=Math.max(right,x);letters++}
}
assert(letters>115);assert(Math.abs(left+right+1-plain.width)<4)
assert(render({noticeText:'请确认'}).width<plain.width)
assert(render({noticeText:'A & B'}).width>render({noticeText:'A'}).width)
assert.deepEqual(render({noticeAlpha:100}),a)
const frost=render({noticeAlpha:90,noticeMat:'frosted'})
assert(frost.bitmap[4*(6+16*frost.width)+3]<40)
assert.equal(frost.bitmap[4*(15+16*frost.width)+3],255)
assert.deepEqual(render({noticeSync:true}),render({noticeTone:4}))
assert.deepEqual(render({noticeSync:true},100,{signal:{displayLevel:4}}),render({noticeTone:4}))
assert.deepEqual(render({noticeSync:true},100,{}),a)
// Old fixed IDs 3 and 5 retain their colors even when the active level changes.
const purple=[255,131,179,255],orange=[72,163,255,255] // premultiplied BGRA
for(const [level,bar] of [[3,orange],[5,purple]]){
 for(const [tone,ink] of [[null,bar],[3,purple],[5,orange]]){
   const state={active:2,signal:{level}},sync=tone===null
   const config={...defaults,source:'gpt',bolt:'always',strength:0,iconSync:sync,markerSync:sync,noticeSync:sync,
     iconTone:tone??-1,markerTone:tone??-1,noticeTone:tone??-1}
   const g=geometry(config,2),draw=painter()
   draw(0,config,state,g)
   const {bitmap}=draw(700,config,state,g)
   const pixel=(frame,x,y)=>[...frame.bitmap.subarray(4*(y*frame.width+Math.round(x)),4*(y*frame.width+Math.round(x)+1))]
   const frame={bitmap,width:g.width}
   const i=bitmap.subarray(0,4*g.width*(g.y+g.n)).findIndex((n,k)=>k%4===3&&n===255)
   assert(i>=3)
   assert.deepEqual([...bitmap.subarray(i-3,i+1)],ink,'icon')
   assert.deepEqual(pixel(frame,g.center,g.barY),bar,'reasoning bar')
   assert.deepEqual(pixel(frame,g.center+g.chip/2+g.unit*.055+g.aux/2,g.barY),ink,'marker')
   assert.deepEqual(pixel(render(config,100,state),6,16),ink,'notice')
   assert.deepEqual(pixel(render(config,100,{signal:{displayLevel:level}}),6,16),ink,'notice fallback')
 }
}
console.log('PASS desktop xhigh orange, Ultra purple, synced and fixed icon, marker and notice')
const rainbow=render({noticeTone:6},100,status,.25)
assert(!rainbow.bitmap.equals(render({noticeTone:6},100,status,.5).bitmap))
assert.deepEqual(render({noticeSync:true},100,{signal:{level:6}},.25),rainbow)
const ffi=req('./desktop/vendor/koffi.node')
const processHandle=ffi.load('kernel32.dll').func('intptr_t GetCurrentProcess()')()
const objects=ffi.load('user32.dll').func('uint32_t GetGuiResources(intptr_t,uint32_t)')
const before=objects(processHandle,0)
for(let i=0;i<45;i++){
 const frame=render({noticeText:i===44?'提示提示提示提示提示提示提示提示':'测试 '+i,noticeMat:'frosted',noticeAlpha:i%3*50},i===44?600:25+3*i)
 assert(frame.width<=2100&&frame.height<=192)
 const px=frame.bitmap
 for(let j=0;j<px.length;j+=4)if(Math.max(px[j],px[j+1],px[j+2])>px[j+3])assert.fail('Invalid premultiplied pixels')
}
assert(objects(processHandle,0)<=before+1)
let last,frames=0
const title='Status notice test '+process.pid,full=title+' · 确认'
const safe={...api,create(name){
 assert.equal(name,full)
 const win=api.create(name),present=win.present
 win.present=(pixels,w,h,x,y,alpha)=>{
   frames++;last={pixels,w,h,x,y,alpha}
   present(Buffer.alloc(pixels.length),w,h,x,y,1,true)
 }
 return win
}}
const dpi=api.native.SetThreadDpiAwarenessContext(-4)
let animated=true
const alert=createNotice(safe,title,()=>animated)
try{
 const g=geometry(v,1)
 const rect=new Int32Array([0,0,100,100]),info=new Int32Array(10);info[0]=40
 assert(api.native.GetMonitorInfoW(api.native.MonitorFromRect(rect,1),info))
 const origin={x:info[1]+300,y:info[2]+190}
 const tick=(clock,params={})=>alert.update({v,status,g,origin,clock,hover:false,...params})
 tick(0,{status:{waiting:false}});assert.equal(frames,0)
 const off={status:{...status,waiting:false}}
 const sample=(clock,opts)=>{tick(clock,opts);return [last.y,last.alpha]}
 const up=[10,65,120,175,230].map(t=>sample(t))
 assert(up[0][1]===0&&up[4][1]===1)
 assert.equal(up[0][0]-up[4][0],last.h/4)
 for(let i=1;i<up.length;i++){
   assert(up[i][0]<up[i-1][0]&&up[i][1]>up[i-1][1])
 }
 assert.deepEqual([230,285,340,395].map(t=>sample(t,off)),up.slice(1).reverse())
 assert.deepEqual(sample(395),up[1])
 assert.deepEqual(sample(450),up[2])
 assert.deepEqual(sample(450,off),up[2])
 assert.deepEqual(sample(505,off),up[1])
 tick(560,off);assert(!api.location(full))
 tick(570);tick(790)
 assert(last.y+last.h<origin.y+g.y)
 assert(Math.abs(last.x+last.w/2-origin.x-g.center)<=1)
 const screen=api.location(full)
 assert(screen.pass&&screen.noActivate&&screen.tool&&screen.topmost)
 const count=frames;tick(850);assert.equal(frames,count)
 tick(900,{hover:true});assert(last.y+last.h<origin.y)
 tick(950,{origin:{x:info[1],y:info[2]}})
 assert.equal(last.x,info[1]);assert(last.y>info[2]+g.barY)
 tick(1000,{origin:{x:info[3]-g.width,y:info[4]-g.height}})
 assert.equal(last.x+last.w,info[3]);assert(last.y+last.h<=info[4]-g.height+g.y)
 tick(1050,{v:{...v,show:false}});assert(!api.location(full))
 tick(1100);assert(last.alpha<.1)
 tick(1350,{v:{...v,noticeIcon:false}});assert(last.w<screen.width)
 animated=false
 tick(1400,off);assert(!api.location(full))
 assert.deepEqual(sample(1450),up[4]);assert(api.location(full))
 alert.hide();assert(!api.location(full))
}finally{alert.close();if(dpi)api.native.SetThreadDpiAwarenessContext(dpi)}
assert(!api.native.FindWindowW('Static',full))
console.log('PASS notification: Windows glyphs, optional icon, DPI, alpha, sync, rainbow, GDI cleanup, transparent passive window, mirrored fade and reversal, reduced motion, hover, screen edges, reshow')
