// Run with a local Playwright module, without an account. No hook approvals or real changes.
import {createRequire} from 'node:module'
import {gifFixture} from './gif-fixture.mjs'
import {mkdtempSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createInterface} from 'node:readline'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {fileURLToPath,pathToFileURL} from 'node:url'
const modules=process.argv[2],space=mkdtempSync(resolve(process.argv[3],'ui-'))
const {chromium}=createRequire(import.meta.url)(modules+'/playwright')
const src=process.argv[4]||fileURLToPath(new URL('../plugins/status-icon',import.meta.url))
// Exercise the normal two-process path. Render into a transparent test HWND.
const nativeTest=process.platform==='win32'&&process.arch==='x64'
const desktopFrames=new Set()
let lastDraw=null,desktopOwner
if(nativeTest){
 process.env.PLUGIN_DATA=space;process.env.STATUS_ICON_DESKTOP='1';delete process.env.STATUS_ICON_NO_WINDOW
 const req=createRequire(resolve(src,'server.mjs'))
 const api=req('./desktop/window.cjs'),renderer=req('./desktop/composite.cjs')
 const make=api.create,paint=renderer.painter
 api.create=t=>{
   const win=make(t),present=win.present
   win.present=(buf,...args)=>present(Buffer.alloc(buf.length),...args)
   return win
 }
 api.native.GetCursorPos=v=>{v[0]=v[1]=-10000;return 1}
 renderer.painter=()=>{
   const original=paint()
   return (...args)=>{
     const result=original(...args)
     lastDraw={at:performance.now(),values:args[1],geometry:args[3]}
     if(args[1].source==='custom'){
       const g=args[3],i=4*((g.y+Math.floor(g.n/2))*g.width+Math.floor(g.center))
       const [b,green,r,a]=result.bitmap.subarray(i,i+4)
       if(a>0)desktopFrames.add([r,green,b].indexOf(Math.max(r,green,b)))
     }
     return result
   }
 }
 desktopOwner=await import(pathToFileURL(resolve(src,'desktop/manager.mjs')))
 desktopOwner.startDesktop()
 assert(lastDraw)
}
const proc=spawn(process.execPath,['server.mjs'],{cwd:src,windowsHide:true,env:{...process.env,PLUGIN_DATA:space,STATUS_ICON_NO_WINDOW:nativeTest?'0':'1'}})
const queue=new Map(),calls=[]
let counter=0
createInterface({input:proc.stdout}).on('line',line=>{const {id,result,error}=JSON.parse(line);queue.get(id)?.(result||{error});queue.delete(id)})
const rpc=(method,params={})=>new Promise(ok=>{const id=++counter;queue.set(id,ok);proc.stdin.write(JSON.stringify({id,method,params,jsonrpc:'2.0'})+'\n')})
const tool=(name,a={})=>rpc('tools/call',{name,arguments:a})
const read=async()=>(await tool('status_snapshot')).structuredContent
const br=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-default-apps']})
try{
 await rpc('initialize')
 if(nativeTest)proc.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n')
 const {resources}=await rpc('resources/list')
 const page=await br.newPage({viewport:{width:1096,height:852}})
 page.setDefaultTimeout(2400)
 const errors=[],previews=[]
 let auditReply='pending',audits=0
 console.log('UI directory',space)
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 const wait=n=>page.waitForTimeout(n)
 await page.exposeFunction('bridge',async(m,mode)=>{
   if(!m.id)return
   if(m.method==='ui/initialize')return {hostContext:{displayMode:mode,theme:'dark'}}
   if(m.method==='tools/call'&&m.params.name==='open_hook_review')return {structuredContent:{result:'manual'}}
   if(m.method==='tools/call'&&m.params.name==='hook_review_status'){
     audits++
     return auditReply?{structuredContent:{state:auditReply}}:{isError:true}
   }
   if(m.method==='tools/call')calls.push(m.params.name)
   if(m.params?.arguments?.preview)previews.push(m.params.arguments.set)
   return rpc(m.method,m.params)
 })
 async function open(which=0,mode='fullscreen',uri=resources[which].uri){
   const data=await rpc('resources/read',{uri})
   assert(data.contents?.[0]?.text)
   await page.goto('about:blank')
   await page.setContent('<style>body{margin:0}iframe{display:block;width:100%;height:100vh;border:0}</style><iframe></iframe>')
   await page.evaluate(({html,mode})=>{
     const f=document.querySelector('iframe')
     window.addEventListener('message',async({source,data:m})=>{
       if(source!==f.contentWindow||!m?.id)return
       const result=await window.bridge(m,mode)
       source.postMessage({id:m.id,jsonrpc:'2.0',result},'*')
     })
     f.srcdoc=html
   },{html:data.contents[0].text,mode})
   const frame=page.frameLocator('iframe')
   await frame.getByText(/^(等待任务事件|Waiting for task events)$/).waitFor({timeout:3800})
   return frame
 }
 let f=await open()
 const el=s=>f.locator(s),click=async s=>{await el(s).click();await wait(90)}
 const set=async (selector,n)=>{await el(selector).evaluate((x,n)=>{x.value=n;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))},n);await wait(105)}
 const values=async()=>(await read()).values
 const srcBtn=n=>'.kr-picture button:nth-child('+n+')'
 const logo=readFileSync(resolve(src,'assets/icon.svg'),'utf8')
 assert.equal(readFileSync(resolve(src,'assets/icon-dark.svg'),'utf8'),logo)
 assert.equal(Buffer.from(resources[0].icons[0].src.split(',')[1],'base64').toString(),logo)
 assert(await el('.kr-head .kr-brand').isVisible())
 assert.equal(await el('.kr-head .kr-brand').innerHTML(),await el('.kr-dog').innerHTML())
 assert.equal((await values()).size,44)
 async function imageActions(hasUpload){
   const buttons=el('.kr-choices button')
   assert.deepEqual(await buttons.allTextContents(),['内置柴犬',hasUpload?'更换图片':'上传图片','移除图片'])
   const boxes=await buttons.evaluateAll(btns=>btns.map(x=>[x.getBoundingClientRect().left,x.getBoundingClientRect().top,x.getBoundingClientRect().right,x.scrollWidth-x.clientWidth]))
   assert(boxes[0][2]<boxes[1][0]&&boxes[1][2]<boxes[2][0]&&boxes.every(r=>r[1]===boxes[0][1]&&r[3]<2),JSON.stringify(boxes))
   assert.equal(await el('.kr-stage .kr-delete').count(),0)
   const del=el('.kr-delete')
   assert(await del.isVisible())
   assert.equal(await del.isDisabled(),!hasUpload)
   assert.equal(await del.evaluate(x=>parseFloat(getComputedStyle(x).opacity)<.6),!hasUpload)
   if(!hasUpload){
     const old=(await read()).revision
     await del.evaluate(x=>x.click());await wait(50)
     assert.equal((await read()).revision,old)
   }
 }
 async function checkActions(){
   const [review,refresh]=await Promise.all(['.review','.reconnect'].map(async q=>{
     const button=el(q)
     const box=await button.boundingBox()
     assert(box.height>=32 && box.width>=90)
     assert(await button.locator('svg').isVisible())
     assert.notEqual(await button.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
     return box
   }))
   assert.equal(review.y,refresh.y);assert.equal(review.height,refresh.height)
   assert(review.x+review.width<refresh.x)
 }
 async function aligned(){
   await checkActions()
   const [a,b,stage,sim,foot]=await Promise.all(['.kr-view','.kr-controls','.kr-stage','.kr-mock','.kr-host'].map(q=>el(q).boundingBox()))
   const bottom=x=>x.y+x.height
   assert(Math.abs(a.y-b.y)<1&&Math.abs(bottom(a)-bottom(b))<1)
   assert(foot.y>=bottom(stage)-1&&bottom(foot)<=sim.y+1&&Math.abs(stage.y-b.y)<1,JSON.stringify({a,b,stage,sim,foot}))
   assert.equal(await el('.kr-view .kr-host').count(),1)
   assert.equal(await el('.kr-sheet > #hook-guide').count(),1)
   assert(bottom(b)<=page.viewportSize().height-85)
   assert(Math.abs(bottom(sim)-bottom(b))<1,JSON.stringify({a,b,sim,foot}))
 }
 await wait(850);await aligned()
 async function auditLabel(state,label){
   const btn=el('.review[data-audit="'+state+'"]')
   await btn.waitFor()
   assert.equal(await btn.textContent(),label)
   assert(await btn.isEnabled())
   await btn.evaluate(el=>Promise.all(el.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{}))))
   return await btn.evaluate(b=>getComputedStyle(b).backgroundColor)
 }
 // Language is an appearance preference. A switch must not change any other setting.
 const languageChoice=code=>'[data-language="'+code+'"]'
 assert.equal((await read()).revision,0)
 const languageBefore=await values()
 assert.equal(languageBefore.language,'zh')
 await click(languageChoice('en'))
 assert.deepEqual(await values(),{...languageBefore,language:'en'})
 assert.equal(await el('.kr-notice-text').innerText(),'Input needed')
 assert.equal(await el('#kr-notice-input').inputValue(),'Input needed')
 assert.equal(await el('.kr-notice-test').getAttribute('aria-label'),'Simulate a confirmation alert')
 assert.deepEqual(await el('.kr-level button').allTextContents(),['Low','Medium','High','Extra High','Max','Ultra','Persistent'])
 assert.deepEqual(await el('.kr-power button').allTextContents(),['Off','On'])
 assert.equal(await el('.kr-head h2').textContent(),'Codex Status Monitor')
 assert.equal(await el('.review').innerText(),'Review hooks')
 const oldSize=page.viewportSize()
 for(const width of [1192,981,850,764,680,540,400,360,320]){
   await page.setViewportSize({width,height:880});await wait(90)
   const [lang,power]=await Promise.all(['.kr-language','.kr-power'].map(s=>el(s).boundingBox()))
   assert(lang.x+lang.width<power.x&&power.x+power.width<=width&&Math.abs(lang.y-power.y)<=1,'Header at '+width)
   const overlap=await el('main').evaluate(r=>[...r.querySelectorAll('button,.kr-label,.kr-heading,.kr-live,.kr-sheet,.kr-level,.kr-policy,.kr-choices,.kr-test-switches,.kr-top-controls')].filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+2).map(x=>x.className+' '+x.textContent.trim().slice(0,32)))
   assert.deepEqual(overlap,[],'Overflow at '+width+' '+JSON.stringify(overlap))
 }
 await page.setViewportSize(oldSize)
 f=await open(1);await wait(350)
 assert.equal(await el('main').getAttribute('lang'),'en')
 assert.equal(await el('.kr-notice-text').textContent(),'Input needed')
 assert.equal(await el('.kr-language [aria-pressed=true]').innerText(),'English')
 const copy=await el('main').evaluate(r=>[...r.querySelectorAll('*')].flatMap(x=>[...[...x.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()),x.title,x.placeholder,x.getAttribute('aria-label'),x.getAttribute('aria-valuetext')]).filter(s=>s&&/[\u4e00-\u9fff]/.test(s)&&s!=='中文'))
 assert.deepEqual(copy,[])
 const customText='需要协助 🐾'
 await el('#kr-notice-input').fill(customText)
 await el('#kr-notice-input').press('Enter');await wait(140)
 assert.equal((await values()).noticeText,customText)
 await click(languageChoice('zh'))
 assert.equal(await el('.kr-notice-text').textContent(),customText)
 await el('#kr-notice-input').fill('')
 await el('#kr-notice-input').press('Enter');await wait(140)
 assert.deepEqual(await values(),languageBefore)
 f=await open();await wait(420)
 assert.equal(await el('main').getAttribute('lang'),'zh-CN')
 assert.equal(await el('.kr-notice-text').textContent(),'需要用户确认')
 console.log('PASS bilingual controls, 9 widths, translated labels, custom text, persisted choice in both views')
 const languageRev=(await read()).revision
 assert.equal(languageRev,4)
 const red=await auditLabel('pending','去审核钩子'),beforeAudit=audits
 await wait(1230);assert.equal(audits,beforeAudit)
 auditReply='trusted'
 await el('.review').evaluate(b=>b.ownerDocument.defaultView.dispatchEvent(new Event('focus')))
 const green=await auditLabel('trusted','已审核钩子')
 assert.notEqual(red,green)
 auditReply='disabled'
 await el('.review').evaluate(b=>b.ownerDocument.dispatchEvent(new Event('visibilitychange')))
 assert.equal(await auditLabel('disabled','钩子已停用'),red)
 auditReply=null;await click('.reconnect')
 const gray=await auditLabel('unknown','待核实')
 assert.notEqual(gray,red);assert.notEqual(gray,green)
 await click('.review')
 await el('.review-route').waitFor({state:'visible'})
 assert.match(await el('.review-route').textContent(),/插件 → 工作状态监视 → 钩子/)
 assert.equal(calls.filter(c=>c==='settings_update').length,0)
 await click('.guide-close');assert(await el('.review-route').isHidden())
 console.log('PASS unknown review status gives a visible local route, without changing settings')
 auditReply='trusted';await click('.reconnect');await auditLabel('trusted','已审核钩子')
 console.log('PASS audit on panel open, return, manual refresh and no timer polling')
 assert.equal((await values()).material,'solid')
 assert.equal((await values()).coat,'solid')
 for(const group of ['.kr-coat','.kr-surface'])assert.equal(await el(group+' button:first-child').getAttribute('aria-pressed'),'true')
 for(const slider of ['#kr-plate-trans','#kr-veil-track'])assert(await el(slider).isDisabled())
 const allSignals=async()=>{
   assert.equal(await el('[data-test-signal]:checked').count(),3)
   assert(await el('.kr-notice-test').isChecked());assert(await el('.kr-notice').isVisible())
   assert.deepEqual(await el('.kr-symbol').evaluate(s=>[s.dataset.fast,s.dataset.bar,s.dataset.multi]),['on','on','true'])
 }
 await allSignals()
 await page.screenshot({path:resolve(space,'default.png')})
 await click('[data-test-signal=bolt]')
 await click('.kr-count-mode button:last-child');await allSignals()
 await click('.kr-count-mode button:first-child')
 assert(!await el('[data-test-signal=bolt]').isChecked())
 await click('[data-test-signal=bolt]');await allSignals()
 assert.equal((await read()).revision,languageRev)
 await click('.kr-count-mode button:last-child')
 for(const k of ['bolt','reason','marker'])await click('[data-signal='+k+'] button:last-child')
 for(let m=0;m<8;m++){
    await f.locator('[data-test-signal]').evaluateAll((inputs,m)=>inputs.forEach((i,n)=>{if(i.checked!==!!(m&(1<<n)))i.click()}),m)
    const seen=await el('.kr-symbol').evaluate(s=>[s.dataset.fast==='on',s.dataset.bar==='on',s.dataset.multi==='true'])
    assert.deepEqual(seen,[1,2,4].map(k=>!!(m&k)))
 }
 assert.equal((await read()).revision,languageRev+3)
 assert.equal((await read()).active,0)
 const lag=[]
 async function live(selector,num,key,wanted=num) {
    const before=await read()
    const input=el(selector)
    assert(await input.isEnabled(),selector+' disabled')
    const t=performance.now()
    await input.evaluate((x,n)=>{x.value=n;x.dispatchEvent(new Event('input',{bubbles:true}))},num)
    while(performance.now()-t<1300&&(!previews.length||previews.at(-1)[key]!==wanted||nativeTest&&lastDraw?.values[key]!==wanted))await wait(12)
    assert.equal(previews.at(-1)?.[key],wanted,selector+' not sent')
    if(nativeTest){
      assert.equal(lastDraw.values[key],wanted,key+' not drawn while held')
      lag.push(Math.round(lastDraw.at-t))
    }
    assert.equal((await read()).revision,before.revision,'changed preferences during drag')
    await input.evaluate(x=>x.dispatchEvent(new Event('change',{bubbles:true})))
    await wait(95)
    const after=await read()
    assert.equal(after.revision,before.revision+1,key+' committed once')
    assert.equal(after.values[key],wanted)
 }
 const hintRev=(await read()).revision
 assert(await el('.kr-notice-test').isChecked())
 // Scrub the real compositor timeline. Reversing an in-flight transition must
 // preserve the same Y, opacity and avatar position, even within a single frame.
 await page.emulateMedia({reducedMotion:'no-preference'})
 await wait(100)
 const motion=await el('.kr-notice').evaluate(node=>{
   const toggle=document.querySelector('.kr-notice-test'),avatar=document.querySelector('.kr-symbol')
   toggle.click()
   const track=node.getAnimations().find(a=>a.effect.getKeyframes().some(k=>k.opacity!==undefined))
   track.pause()
   function frame(t){
     if(t!==undefined)track.currentTime=t
     const rect=node.getBoundingClientRect(),icon=avatar.getBoundingClientRect()
     return [rect.top,+getComputedStyle(node).opacity,rect.width,icon.top,icon.width]
   }
   const down=[220,165,110,55,0].map(frame)
   const first=frame(82),exiting=track.playbackRate
   toggle.click();const second=frame(),returning=track.playbackRate
   toggle.click();const third=frame()
   toggle.click();track.finish()
   return {down,first,second,third,exiting,returning}
 })
 assert.deepEqual(motion.first,motion.second);assert.deepEqual(motion.second,motion.third)
 assert.equal(motion.exiting,-1);assert.equal(motion.returning,1)
 for(let i=1;i<motion.down.length;i++){
   const [prev,cur]=motion.down.slice(i-1,i+1)
   assert(prev[0]<cur[0]&&prev[1]>cur[1]);assert.deepEqual(prev.slice(2),cur.slice(2))
 }
 await click('.kr-notice-test')
 await el('.kr-notice').waitFor({state:'hidden'})
 await page.emulateMedia({reducedMotion:'reduce'});await wait(90)
 await click('.kr-notice-test')
 assert.equal(await el('.kr-notice').evaluate(x=>getComputedStyle(x).opacity),'1')
 await click('.kr-notice-test')
 assert(await el('.kr-notice').isHidden());assert(await el('#kr-notice-alpha').isDisabled())
 await page.emulateMedia({reducedMotion:'no-preference'});await wait(90)
 await click('.kr-notice-test');await wait(275)
 console.log('PASS reminder timeline, reversible motion, stationary avatar and reduced motion')
 assert.equal((await read()).revision,hintRev)
 assert.equal((await read()).waiting,false)
 assert.equal(await el('.kr-notice-text').textContent(),'需要用户确认')
 assert(await el('.kr-notice').isVisible())
 assert(await el('.kr-notice-mark').isVisible())
 await click('#kr-notice-icon')
 assert.equal((await values()).noticeIcon,false)
 assert(await el('.kr-notice-mark').isHidden())
 const msg=el('#kr-notice-input')
 await msg.fill('<em>请确认</em>');await msg.press('Enter');await wait(160)
 assert.equal((await values()).noticeText,'<em>请确认</em>')
 assert.equal(await el('.kr-notice-text em').count(),0)
 await msg.fill('');await msg.press('Enter');await wait(150)
 assert.equal((await values()).noticeText,'需要用户确认')
 await click('.kr-notice-material button:last-child')
 await live('#kr-notice-alpha',58,'noticeAlpha')
 assert.equal((await values()).noticeMat,'frosted')
 await click('.kr-notice-colors .kr-sync')
 assert.equal((await values()).noticeSync,true)
 await click('.kr-notice-colors .kr-tones button:last-child')
 assert.equal((await values()).noticeTone,6)
 await set('.kr-notice-colors .kr-swatch','#136bdc')
 assert.equal((await values()).noticeColor,'#136bdc')
 await click('.kr-notice-red')
 assert.equal((await values()).noticeColor,'#e21d36')
 await click('.kr-notice-material button:first-child')
 assert(await el('#kr-notice-alpha').isDisabled())
 await click('#kr-notice-icon')
 await click(srcBtn(2));await wait(360)
 await el('.kr-controls').evaluate(e=>e.scrollTop=e.scrollHeight)
 await wait(390);await page.screenshot({path:resolve(space,'notice.png')})
 await click('.kr-notice-test');await click(srcBtn(1))
 console.log('PASS confirmation preview isolated, reversible text, icon, custom color, rainbow, real-time alpha and reset')
 await page.emulateMedia({reducedMotion:'reduce'})
 await click('.kr-notice-test')
 const palettes={icon:'.kr-tone-row-icon',marker:'.kr-color-row',notice:'.kr-notice-colors'}
 const tiers=[
   {name:'极高',level:3,tone:5,ink:'rgb(255, 163, 72)'},
   {name:'Ultra',level:5,tone:3,ink:'rgb(179, 131, 255)'}
 ]
 await click(palettes.notice+' .kr-sync')
 for(const fixed of [null,...tiers]){
   if(fixed)for(const row of Object.values(palettes)){
     const choice=row+' .kr-tones button[aria-label="'+fixed.name+'档颜色"]'
     await click(choice)
     assert.equal(await el(choice).getAttribute('aria-pressed'),'true')
     assert.equal(await el(choice+' .kr-tone').evaluate(x=>getComputedStyle(x).backgroundColor),fixed.ink)
   }
   const prefs=await values()
   for(const key of Object.keys(palettes)){
     assert.equal(prefs[key+'Sync'],!fixed)
     if(fixed)assert.equal(prefs[key+'Tone'],fixed.tone)
   }
   for(const tier of tiers){
     const button='.kr-level button:nth-child('+(tier.level+1)+')'
     assert.equal(await el(button).textContent(),tier.name)
     assert.equal(await el(button).evaluate(x=>getComputedStyle(x,'::before').backgroundColor),tier.ink)
     await click(button)
     const colors=await el('.kr-gpt').evaluate(async canvas=>{
       const chip=document.querySelector('.kr-chip')
       await Promise.all(chip.getAnimations().map(a=>a.finished.catch(()=>{})))
       const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
       const i=pixels.findIndex((v,k)=>k%4===3&&v===255)
       const icon='rgb('+[...pixels.slice(i-3,i)].join(', ')+')'
       return [icon,...['.kr-stamp','.kr-notice-fill','.kr-chip'].map(s=>getComputedStyle(document.querySelector(s)).backgroundColor)]
     })
     const ink=(fixed||tier).ink
     assert.deepEqual(colors,[ink,ink,ink,tier.ink],tier.name+' with '+(fixed?.name||'sync'))
   }
 }
 await click('.kr-level button:last-child')
 await click(palettes.icon+' .kr-sync');await click(palettes.marker+' .kr-sync')
 await click('.kr-notice-red');await click('.kr-notice-test')
 await page.emulateMedia({reducedMotion:'no-preference'})
 console.log('PASS panel xhigh orange, Ultra purple, synced and fixed icon, marker and notice')
 await live('#kr-main-size',68,'regularSize')
 await click('[data-reset=icon]')
 await live('[data-param=opacity]',71,'opacity')
 await live('[data-param=strength]',85,'strength')
 await live('[data-param=extra]',4,'turn',8)
 await click('[data-motion=red]');await live('[data-param=extra]',4,'red',1.4)
 for(const [group,slider] of [['.kr-coat','#kr-plate-trans'],['.kr-surface','#kr-veil-track']]){
   assert.deepEqual(await el(group+' button').allTextContents(),['实色','磨砂'])
   await click(group+' button:first-child');assert(await el(slider).isDisabled())
   await click(group+' button:last-child');assert(await el(slider).isEnabled())
 }
 await live('#kr-plate-trans',47,'frosted')
 await live('#kr-veil-track',42,'veil')
 await live('#kr-pace-track',2,'pace',12)
 await live('#kr-width-track',39,'width')
 await click(srcBtn(2));assert.equal((await values()).source,'keyboard')
 await live('[data-key-rate=keyRate]',5,'keyRate')
 await live('[data-key-rate=sleepRate]',2,'sleepRate')
 await live('[data-param=size]',62,'keyboardSize')
 await live('#kr-size-track',117,'signalSize')
 await live('#kr-vertical-track',84,'vertical')
 console.log('Live control paths',lag.length,'max observed ms',Math.max(...lag))
 await set('[data-param=opacity]',100)
 await set('[data-param=size]',120)
 await set('#kr-size-track',240)
 await set('[data-key-rate=sleepRate]',4)
 await click('[data-shape=paw]')
 for(const k of ['bolt','reason','marker'])await click('[data-signal='+k+'] button:nth-child(2)')
 await wait(550)
 assert.equal((await values()).size,120);assert.equal((await values()).signalSize,240)
 console.log('PASS real server writes, independent simulations, restored display rules')
 await el('.kr-stage').screenshot({path:resolve(space,'stage.png')})
 await set('#kr-vertical-track',100)
 const spot=()=>el('.kr-indicator').evaluate(e=>e.getBoundingClientRect().top)
 const top=await spot()
 await set('#kr-vertical-track',0);assert((await spot())>top+5)
 await click('[data-reset=vertical]');assert.equal((await values()).vertical,50)
 await click('[data-reset=size]');assert.equal((await values()).signalSize,100)
 await click('[data-reset=icon]');assert.equal((await values()).size,44)
 const l=await el('.kr-stage').boundingBox()
 await el('.kr-controls').evaluate(e=>e.scrollTop=e.scrollHeight)
 await wait(250)
 assert((await el('.kr-controls').evaluate(e=>e.scrollTop))>0)
 assert.deepEqual(await el('.kr-stage').boundingBox(),l)
 await aligned();await page.screenshot({path:resolve(space,'wide.png')})
 await click(srcBtn(1));assert.equal((await values()).size,44)
 await click('.kr-plain');assert.equal((await values()).iconTone,-2)
 await click(srcBtn(3));assert.equal((await values()).source,'gpt')
 assert(await el('.kr-dog').isVisible())
 assert.equal(await el('.kr-picture button').count(),3)
 assert.equal(await el('.kr-picker span').innerText(),'上传图片');await imageActions(false)
 await page.setViewportSize({width:764,height:768});await wait(330);await aligned();await page.screenshot({path:resolve(space,'mid.png')})
 await click('.kr-use-dog');assert.equal((await values()).source,'dog')
 const pixels=await page.evaluate(()=>{const cv=document.createElement('canvas');cv.width=64;cv.height=32;const c=cv.getContext('2d');c.fillStyle='#527fc0';c.fillRect(0,0,64,32);return cv.toDataURL().split(',')[1]})
 await el('.kr-file').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(pixels,'base64')})
 await wait(350);assert.equal((await values()).source,'custom');await imageActions(true)
 await click('.kr-use-dog');assert.equal((await values()).source,'dog')
 assert((await read()).desktop.hasPhoto);await imageActions(true);await click('.kr-use-dog');assert.equal((await values()).source,'custom')
 await click('[data-motion=spin]')
 await set('[data-param=extra]',5)
 await wait(240)
 assert.equal((await values()).spin,5)
 assert.notEqual(await el('.kr-art').evaluate(el=>el.style.transform),'rotate(0deg)')
 await click('.kr-count-mode button:first-child')
 assert.equal(await el('.kr-art').evaluate(el=>el.style.transform),'rotate(0deg)')
 assert(!(await read()).pixels)
 // Move the actual test window first, to a nondefault location. Preview-only
 // interactions must not even increment its stored revision.
 const origin=await read()
 await tool('save_appearance',{revision:origin.revision,set:{x:.31,y:.73,locked:true}})
 await click('.reconnect');await wait(350)
 const desktop=await read(),localWrites=calls.filter(c=>c==='save_appearance').length
 const mover=el('.kr-mover'),offset=()=>mover.evaluate(e=>[e.style.left,e.style.top])
 await mover.hover();await click('.kr-lock')
 assert.equal(await el('.kr-lock').getAttribute('aria-pressed'),'false')
 const center=await offset()
 const pos=await mover.boundingBox()
 await page.mouse.move(pos.x+pos.width/2,pos.y+pos.width/2)
 await page.mouse.down();await page.mouse.move(pos.x+pos.width/2+36,pos.y+pos.width/2+34,{steps:9})
 await page.mouse.up();await wait(110)
 const moved=await offset()
 assert.notDeepEqual(moved,center)
 await el('.kr-lock').press('ArrowLeft')
 assert.notDeepEqual(await offset(),moved)
 await click('.kr-home');assert.deepEqual(await offset(),center)
 await mover.hover();await click('.kr-close')
 assert(await el('.kr-reopen').isVisible());assert(!(await mover.isVisible()))
 await click('.kr-reopen');assert(await mover.isVisible())
 assert.equal(calls.filter(c=>c==='save_appearance').length,localWrites)
 assert.equal((await read()).revision,desktop.revision)
 assert.deepEqual(await values(),desktop.values)
 await click('[data-power=off]');assert.equal((await values()).show,false);await click('[data-power=on]')
 assert.equal((await values()).show,true)
 assert.deepEqual(await values(),desktop.values)
 console.log('PASS preview drag, keys, reset, lock and close do not change desktop data or revision')
 assert(await el('#hook-guide').isHidden())
 await click('.review');assert(await el('#hook-guide').isVisible())
 for(const [width,height] of [[1220,850],[1096,720],[764,768],[320,680]]){
   await page.setViewportSize({width,height});await wait(140)
   const guide=await el('#hook-guide').boundingBox(),columns=await el('.kr-layout').boundingBox()
   assert(guide.y>=columns.y+columns.height-1)
   assert(guide.y+guide.height<=height-85)
   assert(await el('body').evaluate(e=>e.scrollWidth)<=width)
   await imageActions(true)
   if(width===1220)await page.screenshot({path:resolve(space,'review.png')})
 }
 await page.setViewportSize({width:764,height:768})
 await click('.guide-close');assert(await el('#hook-guide').isHidden())
 console.log('PASS review card only at bottom with chat input clearance')
 f=await open(1)
 assert(await el('.kr-notice-test').isChecked());assert(await el('.kr-notice').isVisible())
 assert.equal((await read()).waiting,false)
 await click('.kr-notice-test')
 assert(await el('.kr-own').isVisible())
 assert.equal(await el('.kr-own').evaluate(x=>x.getContext('2d').getImageData(240,240,1,1).data[2]),192)
 const gif=gifFixture(176,9),before=await read()
 assert(gif.length>196608)
 assert.match(await el('.kr-file').getAttribute('accept'),/image\/gif/)
 const useGif=buffer=>el('.kr-file').setInputFiles({name:'color.GIF',mimeType:'image/gif',buffer})
 const animated=async()=>{
   const result=await el('.kr-own').evaluate(async x=>{
     const seen=new Set(),c=x.getContext('2d'),end=performance.now()+960
     while(performance.now()<end&&seen.size<3){
       const [r,g,b,a]=c.getImageData(240,240,1,1).data
       if(a===255)seen.add([r,g,b].indexOf(255))
       await new Promise(res=>setTimeout(res,23))
     }
     return [Array.from(seen).sort(),c.getImageData(2,2,1,1).data[3]]
   })
   assert.deepEqual(result,[[0,1,2],0])
 }
 const part={id:'0123456789abcdef01234567',offset:0,total:210000}
 const chunk={set:{source:'custom'},revision:before.revision,pixels:'gif:'+'A'.repeat(196604),part}
 assert.equal((await tool('save_appearance',chunk)).structuredContent.received,196608)
 assert.equal((await read()).revision,before.revision)
 const outOfOrder=await tool('save_appearance',{...chunk,part:{...part,offset:209996},pixels:'AAAA'})
 assert(outOfOrder.isError);assert.equal((await read()).revision,before.revision)
 await useGif(gif);await animated()
 await wait(150)
 const after=await read()
 assert.equal(after.revision,before.revision+1)
 const first=await tool('status_snapshot',{includeImage:true})
 assert(first._meta.pixels.startsWith('gif:'));assert(first._meta.imageLength>196608)
 assert(!JSON.stringify(first.structuredContent).includes('gif:'))
 await useGif(gif.subarray(0,45));await el('.kr-error').waitFor({state:'visible'})
 await animated();assert.equal((await read()).revision,after.revision)
 await page.goto('about:blank')
 desktopFrames.clear();await wait(950)
 if(nativeTest)assert.deepEqual([...desktopFrames].sort(),[0,1,2])
 f=await open(1);await animated()
 await click('.kr-use-dog');assert.equal((await values()).source,'dog')
 await imageActions(true);await click('.kr-use-dog');await animated()
 await click('.kr-count-mode button:last-child');await wait(200);await animated()
 assert.notEqual(await el('.kr-art').evaluate(e=>e.style.transform),'rotate(0deg)')
 await click('.kr-count-mode button:first-child')
 assert.equal(await el('.kr-art').evaluate(e=>e.style.transform),'rotate(0deg)')
 await animated()
 console.log('PASS multi-part GIF, transparency, interrupted upload, invalid replacement, screen colors after panel closed, restore after reopen, spin and idle')
 await click('.kr-delete');assert.equal((await read()).desktop.hasPhoto,false)
 assert.equal((await values()).source,'keyboard');await imageActions(false)
 assert(await el('.kr-dog').isVisible())
 await el('.kr-file').setInputFiles({name:'again.png',mimeType:'image/png',buffer:Buffer.from(pixels,'base64')})
 await wait(300);await imageActions(true)
 await click('.kr-use-dog');await imageActions(true)
 await click('.kr-delete');await imageActions(false)
 assert.equal((await values()).source,'dog');assert.equal((await read()).desktop.hasPhoto,false)
 console.log('PASS three buttons, safely disabled before upload, removal while in use and while switched to dog')
 await page.setViewportSize({width:320,height:1000});await wait(100)
 assert.equal(await el('body').evaluate(x=>x.scrollWidth),320)
 await click('.reconnect')
 await checkActions()
 await el('.kr-sheet').screenshot({path:resolve(space,'mobile.png')})
 await wait(180)
 const auditsBeforeInline=audits
 for(const uri of [resources[0].uri,'ui://status-icon/panel-0.1.4.html','ui://status-icon/panel-0.1.5.html','ui://status-icon/panel-0.1.6.html','ui://status-icon/panel-0.1.7.html','ui://status-icon/panel-0.1.8.html','ui://status-icon/panel-0.1.9.html','ui://status-icon/panel-0.1.10.html','ui://status-icon/panel-0.1.11.html']){
   f=await open(0,'inline',uri)
   assert((await el('main').boundingBox()).height<80)
   await wait(165);assert.equal(audits,auditsBeforeInline)
 }
 assert.deepEqual(errors,[])
 console.log('PASS upload, working-only rotation, visibility, lock, review, reload, mobile, compact and historical cards',space)
}finally{
 const exited=new Promise(resolve=>proc.once('close',resolve))
 proc.stdin.end()
 await exited
 desktopOwner?.stopDesktop()
 await br.close()
}
