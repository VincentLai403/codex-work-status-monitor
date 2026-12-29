import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import * as fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {detailLink,reviewState} from '../plugins/status-icon/review.mjs';
import store from '../plugins/status-icon/store.cjs';
import {valid,read,update,nativeSettings} from '../plugins/status-icon/preferences.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const src=path.join(root,'plugins','status-icon');
const load=p=>JSON.parse(fs.readFileSync(path.join(src,p),'utf8'));
const fixture=t=>{
 const dir=fs.mkdtempSync(path.join(root,'.test-'));
 const prev=process.env.PLUGIN_DATA;
 process.env.PLUGIN_DATA=dir;
 t.after(()=>{
   if(prev===undefined)delete process.env.PLUGIN_DATA;
   else process.env.PLUGIN_DATA=prev;
   const data=path.join(dir,'state-v1');
   if(fs.existsSync(data)){
     for(const f of ['status.sqlite','status.sqlite-journal','status.sqlite-shm','status.sqlite-wal']){
       if(fs.existsSync(path.join(data,f))) fs.unlinkSync(path.join(data,f));
     }
     fs.rmdirSync(data);
   }
   fs.rmdirSync(dir);
 });
 return dir;
};
const event=(hook_event_name,session_id='sample',turn_id='turn1',agent_id)=>({hook_event_name,session_id,turn_id,agent_id});
test('local marketplace, manifests, assets and entry points',()=>{
 const m=load('../../.agents/plugins/marketplace.json');
 const product=load('plugin.json'),old=load('.codex-plugin/plugin.json');
 assert.equal(m.plugins[0].source.path,'./plugins/'+product.name);
 assert.equal(product.name,old.name);assert.equal(product.version,old.version);
 assert.deepEqual(product.extensions['com.openai'].interface,old.interface);
 assert.ok(Array.from(old.interface.shortDescription).length<=30);
 for(const name of ['logo','composerIcon','logoDark','composerIconDark'])assert.ok(fs.existsSync(path.join(src,old.interface[name])));
 assert.equal(load('mcp.json').mcpServers['status-icon'].type,'stdio');
 assert.equal(load('mcp.json').mcpServers['status-icon'].cwd,'${PLUGIN_DATA}');
 assert.equal(old.onboardingSkill,product.extensions['com.openai'].onboardingSkill);
 assert.equal(old.onboardingSkill,undefined);
 assert.ok(fs.existsSync(path.join(src,'skills/status-icon-setup/SKILL.md')));
 assert.equal(load('.mcp.json').mcpServers['status-icon'].command,'node');
 assert.deepEqual(Object.keys(load('hooks/hooks.json').hooks),store.EVENTS);
});

test('cold restart recovers a missing Stop even when the resumed turn has a different ID',t=>{
 let db;t.after(()=>db?.close());fixture(t);
 const now=Date.now(),old=()=> 'old';
 store.record(event('UserPromptSubmit','chat','A'),now,old);
 store.record({...event('PermissionRequest','chat','A'),tool_use_id:'pending'},now+1);
 store.record(event('Stop','chat','B'),now+500);
 db=store.connect();
 assert.equal(store.status(db,now+1000).waiting,true);
 store.put(db,'image','saved');store.put(db,'language','en');
 const recover=store.recovery(db,owner=>owner==='old');
 recover(now+1000);
 const state=store.status(db,now+1000);
 assert.equal(state.state,'idle');assert.equal(state.waiting,false);
 assert.equal(state.signal.current,false);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM waits').get().n,0);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM meta WHERE k LIKE 'host:%' OR k LIKE 'signal:%'").get().n,0);
 assert.equal(store.get(db,'image'),'saved');assert.equal(store.get(db,'language'),'en');
 let reads=0;
 const idle=store.idleSelection(db,()=>({read(){reads++;return true}}));
 idle(now+1001,true);assert.equal(reads,1);idle.close();
});
test('periodic recovery checks each owner once, preserves long tasks, children and unknown owners',t=>{
 let db;t.after(()=>db?.close());fixture(t);db=store.connect();
 const now=Date.now();
 for(const [sid,host] of [['one','gone'],['two','gone'],['long','alive'],['legacy',undefined],['denied','denied']]){
   store.record(event('UserPromptSubmit',sid),now,()=>host);
 }
 store.record(event('SubagentStart','one','turn1','child'),now,()=>'alive');
 const calls=[];let ended=false;
 const recover=store.recovery(db,key=>{
   calls.push(key);if(key==='denied')throw Error('no access');return ended&&key==='gone';
 });
 recover(now);assert.equal(calls.length,3);
 ended=true;recover(now+2500);assert.equal(calls.length,3);
 assert.equal(store.status(db,now+2500).active,6);
 recover(now+3100);assert.equal(calls.length,6);
 assert.equal(store.status(db,now+3100).active,4);
 recover(now+store.lease-1);assert.equal(store.status(db,now+store.lease-1).active,4);
 store.record(event('SubagentStop','one','later','child'),now+store.lease-1);
 assert.equal(store.status(db,now+store.lease-1).active,3);
 recover(now+store.lease+4000);
 assert.equal(store.status(db,now+store.lease+4000).state,'idle');
 assert.equal(db.prepare("SELECT count(*) n FROM meta WHERE k LIKE 'host:%'").get().n,0);
});
test('handoff race never clears a new prompt or the same voice turn taken over by another host',t=>{
 let db;t.after(()=>db?.close());fixture(t);db=store.connect();
 const now=Date.now(),start=event('UserPromptSubmit','same','A');
 store.record(start,now,()=>'old');
 store.record({...event('PermissionRequest','same','A'),tool_use_id:'wait'},now+1);
 store.record(event('UserPromptSubmit','different','A'),now,()=>'old');
 store.recovery(db,()=>{
   store.record(start,now+200,()=>'new');
   store.record(event('UserPromptSubmit','different','B'),now+200,()=>'new');
   return true;
 })(now+300);
 assert.equal(store.status(db,now+301).active,2);assert.equal(store.status(db,now+301).waiting,true);
 store.record(event('Stop','different','A'),now+400);
 assert.equal(store.status(db,now+401).active,2);
 store.record(event('Stop','same','A'),now+500);
 store.record(event('SessionEnd','different'),now+500);
 assert.equal(db.prepare("SELECT count(*) n FROM meta WHERE k LIKE 'host:%'").get().n,0);
});
test('a replacement task without host info cannot inherit the previous process',t=>{
 let db;t.after(()=>db?.close());fixture(t);db=store.connect();const now=Date.now();
 store.record(event('UserPromptSubmit','same','A'),now,()=>'old');
 store.record({...event('UserPromptSubmit','same','B'),host:'old',pid:12},now+10,()=>{throw Error('unknown')});
 store.recovery(db,()=>true)(now+1000);
 assert.equal(store.status(db,now+1000).active,1);
 assert.equal(db.prepare("SELECT count(*) n FROM meta WHERE k LIKE 'host:%'").get().n,0);
});

test('one task stopping does not reset other threads or agents',t=>{
 fixture(t);const db=store.connect();
 const state=()=>store.status(db);
 assert.equal(state().state,'pending');
 store.record(event('UserPromptSubmit'));store.record(event('UserPromptSubmit'));
 store.record(event('UserPromptSubmit','second'));
 store.record(event('SubagentStart','sample','turn1','child'));
 assert.equal(state().active,3);
 store.record(event('Stop'));assert.equal(state().active,2);
 store.record(event('Interrupt','second'));assert.equal(state().active,1);
 store.record(event('SubagentStop','sample','turn2','child'));assert.equal(state().state,'idle');
 db.close();
});
test('late, interrupted, stale, invalid and end events',t=>{
 fixture(t);const db=store.connect();const now=Date.now();
 store.record(event('UserPromptSubmit','sample','new'),now);
 store.record(event('Stop','sample','old'),now);
 assert.equal(store.status(db).state,'working');
 assert.equal(store.status(db,now+store.lease).state,'working');
 assert.equal(store.status(db,now+store.lease+5).state,'idle');
 assert.equal(store.status(db,now-20000).state,'unknown','a future timestamp is not proof of idle');
 assert.equal(store.record(event('Other')),false);
 assert.equal(store.record(event('SubagentStart')),false);
 assert.equal(store.record(event('UserPromptSubmit','')),false);
 store.record(event('SessionEnd'));assert.equal(store.status(db).state,'idle');
 db.close();
});
test('only non-sensitive indicators persisted, no transcripts or raw identifiers',t=>{
 const dir=fixture(t);
 const r=spawnSync(process.execPath,['-e',"require(process.env.PLUGIN_ROOT + '/hooks/record.cjs')"],{
   env:{...process.env,PLUGIN_ROOT:src,PLUGIN_DATA:dir},encoding:'utf8',
   input:JSON.stringify({...event('UserPromptSubmit','private-session-marker','private-turn-marker'),prompt:'private-test-marker',transcript_path:'private-file-marker'})
 });
 assert.equal(r.status,0);assert.equal(r.stdout.trim(),'{}');
 const db=store.connect();assert.equal(store.status(db).active,1);db.close();
 assert.ok(!fs.readFileSync(path.join(dir,'state-v1','status.sqlite')).includes('private-'));
});
test('invalid settings, competing writes and restart',t=>{
 fixture(t);const db=store.connect();
 assert.equal(read(db).revision,0);
 for(const v of [{},{size:45},{jump:69},{turn:1},{opacity:101},{x:-1},{custom:4},{gptMode:'jump'},{image:'file'},{x:NaN},{constructor:true}])assert.equal(valid(v),false);
 assert.equal(update(db,{show:false,x:.2,y:null,opacity:70,pulse:1.1,size:48},0).revision,1);
 assert.ok(update(db,{opacity:45},0).conflict);db.close();
 const after=store.connect();assert.equal(read(after).values.opacity,70);assert.equal(read(after).values.show,false);after.close();
});
test('MCP transport, views, private tools and native settings',async t=>{
 const dir=fixture(t);
 const proc=spawn(process.execPath,['server.mjs'],{cwd:src,windowsHide:true,env:{...process.env,PLUGIN_DATA:dir}});
 const iter=createInterface({input:proc.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]();
 let id=0;
 async function rpc(method,params={}){
   proc.stdin.write(JSON.stringify({id:++id,jsonrpc:'2.0',method,params})+'\n');
   const item=JSON.parse((await iter.next()).value);assert.equal(item.id,id);
   return item;
 }
 const call=async(name,args={})=>(await rpc('tools/call',{name,arguments:args})).result;
 try{
   const init=(await rpc('initialize',{protocolVersion:'2025-11-25'})).result;
   assert.equal(init.capabilities.experimental['openai/settings'].readTool,'settings_read');
   const tools=(await rpc('tools/list')).result.tools;
   assert.equal(tools.length,11);
   const localView=tools.find(t=>t.name==='read_installed_panel');
   assert.deepEqual(localView._meta.ui.visibility,['app']);
   assert.equal(localView.annotations.readOnlyHint,true);
   assert.equal(localView.annotations.openWorldHint,false);
   assert.ok((await call(localView.name,{url:'https://example.invalid'})).isError);
   assert.ok((await call(localView.name,{})).isError);
   for(const id of ['check_update','install_update']){
     const update=tools.find(item=>item.name===id);
     assert.deepEqual(update._meta.ui.visibility,['app']);assert.equal(update.annotations.openWorldHint,true);
     assert.ok((await call(id,{url:'https://example.invalid'})).isError);
   }
   assert.equal((await call('check_update')).structuredContent.state,'unconfigured');
   assert.equal((await call('install_update',{id:'f'.repeat(40)})).structuredContent.state,'stale');
   const review=tools.find(t=>t.name==='hook_review_status');
   assert.deepEqual(review._meta.ui.visibility,['app']);
   assert.equal(review.annotations.readOnlyHint,true);
   assert.ok((await call('hook_review_status',{trust:true})).isError);
   assert.deepEqual((await call('hook_review_status')).structuredContent,{state:'unknown'});
   assert.deepEqual(tools.find(t=>t.name==='open_hook_review')._meta.ui.visibility,['app']);
   assert.ok((await call('open_hook_review',{url:'https://example.invalid'})).isError);
   assert.ok((await call('open_hook_review',{trust:true})).isError);
   assert.ok((await call('settings_update',{set:{trusted:true}})).isError);
   assert.equal(tools.filter(i=>i._meta.ui.visibility.includes('model')).length,1);
   for(const tool of tools.slice(0,2)){
     const entry=await call(tool.name);
     const uri=entry._meta.ui.resourceUri;
     const view=(await rpc('resources/read',{uri})).result.contents[0];
     assert.ok(view.text.includes('ui/initialize'));
     assert.ok(view.text.includes('class="reconnect"'));
     assert.ok(view.text.includes('去审核钩子'));
     assert.ok(view.text.includes('工作状态监视 · '+store.EVENTS.length+' 项钩子'));
     assert.ok(view.text.includes('跟随并检查'));
     assert.ok(view.text.includes("version:'"+init.serverInfo.version+"'"));
     assert.ok(!view.text.includes('%%'));assert.equal(view.mimeType,'text/html;profile=mcp-app');
   }
   for(const name of ['panel','compact'])for(const patch of [1,2,3]){
      const uri='ui://status-icon/'+name+'-0.1.'+patch+'.html';
      const item=(await rpc('resources/read',{uri})).result.contents[0];
      assert.equal(item.uri,uri);assert.ok(item.text.includes('data-strip="true"'));
      assert.ok(item.text.includes('ui/notifications/size-changed'));assert.ok(!item.text.includes('%%'));
   }
   assert.equal((await rpc('resources/read',{uri:'ui://status-icon/not-this-0.1.1.html'})).error.code,-32002);
   assert.equal((await rpc('resources/read',{uri:'file:///fake'})).error.code,-32002);
   assert.ok((await call('status_snapshot',{path:'bad'})).isError);
   assert.equal((await call('status_snapshot')).structuredContent.state,'pending');
   store.record(event('UserPromptSubmit'));assert.equal((await call('status_snapshot')).structuredContent.state,'working');
   assert.ok((await call('status_snapshot')).structuredContent.started>0);
   store.record(event('Stop'));assert.equal((await call('status_snapshot')).structuredContent.state,'idle');
   assert.ok((await call('save_appearance',{set:{size:0},revision:0})).isError);
   assert.equal((await call('save_appearance',{set:{size:50},revision:0})).structuredContent.values.size,50);
   assert.equal((await call('settings_read')).structuredContent.values.size,50);
   assert.ok((await call('settings_update',{set:{custom:true}})).isError);
   assert.equal((await call('settings_update',{set:{show:false}})).structuredContent.values.show,false);
   assert.equal((await call('status_snapshot')).structuredContent.values.show,false);
 }finally{proc.stdin.end();await new Promise(ok=>proc.once('close',ok))}
});
test('review verifies each local plugin hook and never reuses a previous release or another plugin',()=>{
 const sourcePath=path.join(src,'hooks','hooks.json');
 const hooks=Object.keys(load('hooks/hooks.json').hooks).map(event=>({
   sourcePath,eventName:event[0].toLowerCase()+event.slice(1),pluginId:'status-icon@gpt-status-local',source:'plugin',trustStatus:'trusted',enabled:true
 }));
 const audit=(hooks,errors=[])=>reviewState({data:[{hooks,errors}]});
 const change=fields=>[{...hooks[0],...fields},...hooks.slice(1)];
 assert.equal(audit(hooks),'trusted');
 for(const h of hooks){
   assert.equal(audit(hooks.filter(other=>other!==h)),'unknown');
   assert.equal(audit(hooks.map(other=>other===h?{...h,trustStatus:'modified'}:other)),'pending');
 }
 for(const trustStatus of ['untrusted','modified'])assert.equal(audit(change({trustStatus})),'pending');
 assert.equal(audit(change({enabled:false})),'disabled');
 for(const fields of [{trustStatus:'managed'},{enabled:undefined},{pluginId:'other'},{source:'user'},{sourcePath:sourcePath+'.old'},{eventName:'stop'}]){
   assert.equal(audit(change(fields)),'unknown');
 }
 assert.equal(audit([...hooks,{...hooks[0],pluginId:'other',trustStatus:'modified'}]),'trusted');
 assert.equal(audit(hooks.slice(1)),'unknown');
 assert.equal(audit([...hooks,hooks[0]]),'unknown');
 assert.equal(audit(hooks,['error']),'unknown');
 assert.equal(reviewState(null),'unknown');
});
test('review can only target this verified local marketplace, never a general settings or trust link',()=>{
 const selected={name:'gpt-status-local',root:path.resolve(root)};
 const result=detailLink({marketplaces:[selected]});
 const uri=new URL(result);
 assert.equal(uri.protocol,'codex:');assert.equal(uri.host,'plugins');assert.equal(uri.pathname,'/status-icon');
 assert.deepEqual([...uri.searchParams.keys()],['marketplacePath']);
 assert.equal(uri.searchParams.get('marketplacePath'),path.resolve(root,'.agents/plugins/marketplace.json'));
 for(const m of [[],[selected,selected],[{...selected,root:src}],[{...selected,name:'different'}],[{...selected,root:'https://example.invalid'}],[{...selected,root:'../'}]]){
    assert.equal(detailLink({marketplaces:m}),null);
 }
});
test('start time distinguishes previews and old activity from a fresh start, even for short tasks',t=>{
 fixture(t);const db=store.connect();const now=Date.now();
 assert.equal(store.status(db).started,0);
 store.record(event('Stop'),now-30);assert.equal(store.status(db).started,0);
 store.record(event('UserPromptSubmit'),now-20);store.record(event('Stop'),now-10);
 assert.equal(store.status(db).state,'idle');assert.equal(store.status(db).started,now-20);
 update(db,{gptMode:'red'},0);assert.equal(store.status(db).started,now-20);
 store.record(event('UserPromptSubmit'),now);assert.equal(store.status(db).started,now);db.close();
});
test('desktop image and temporary drag permission are scoped and revision-checked',t=>{
 fixture(t);
 const db=store.connect(),raw=Buffer.alloc(96*96*4,255).toString('base64');
 try{
   assert.throws(()=>update(db,{custom:true},0,'bad',true));
   assert.equal(read(db).revision,0);assert.equal(store.get(db,'pixels96'),undefined);
   update(db,{custom:true},0,raw,true);
   assert.equal(store.get(db,'pixels96'),raw);assert.ok(+store.get(db,'dragUntil')>Date.now());
   assert.ok(update(db,{custom:false},0,null).conflict);
   assert.equal(store.get(db,'pixels96'),raw);
   assert.ok(!JSON.stringify(read(db)).includes(raw));
   update(db,{custom:false,show:false},1,null);
   assert.equal(store.get(db,'pixels96'),undefined);
   assert.equal(+store.get(db,'dragUntil'),0);
 }finally{db.close()}
});
test('desktop uses the same color fade and real opacity breathing, active and idle',async()=>{
 const {painter}=(await import('../plugins/status-icon/desktop/raster.cjs')).default;
 const p=painter(),s={gptMode:'red',custom:false,opacity:80,red:2};
 const v=(t,on)=>p(t,s,on,64,null);
 const color=f=>{const k=f.bitmap.findIndex((a,i)=>i%4===3&&a===255);return [...f.bitmap.subarray(k-3,k+1)]};
 assert.deepEqual(color(v(0,false)),[255,255,255,255]);
 v(1,true);const mid=color(v(326,true));
 assert.ok(mid[0]>69&&mid[0]<255);
 const first=v(651,true),low=v(1651,true);
 assert.deepEqual(color(first),[69,56,255,255]);assert.equal(first.bitmap,low.bitmap);
 assert.equal(first.alpha,.8);assert.equal(low.alpha,.4);
 v(1750,false);const idle=v(2401,false);
 assert.deepEqual(color(idle),[255,255,255,255]);assert.equal(idle.animate,false);
});
test('custom desktop icon retains its original color and switches between bounce and pulse',async()=>{
 const {painter}=(await import('../plugins/status-icon/desktop/raster.cjs')).default;
 const n=48,p=painter(),px=Buffer.alloc(96*96*4,Buffer.from([34,143,113,255]));
 const s={custom:true,ownMode:'jump',jump:38,pulse:2,opacity:100};
 const get=t=>p(t,s,true,n,px);
 const color=f=>[...f.bitmap.subarray(4*24*49,4*24*49+4)];
 assert.deepEqual(color(get(0)),[113,143,34,255]);
 const peak=get(382);assert.ok(peak.lift>=18);assert.deepEqual(color(peak),[113,143,34,255]);
 s.ownMode='pulse';get(1100);const faded=get(2100);
 assert.equal(faded.lift,0);assert.equal(faded.alpha,.5);
 assert.deepEqual(color(faded),[113,143,34,255]);
});
test('animated desktop glyph maintains valid premultiplied pixels over the whole cycle',async()=>{
 const {painter}=(await import('../plugins/status-icon/desktop/raster.cjs')).default;
 const p=painter(),s={gptMode:'bloom',custom:false,opacity:100,bloom:.8,turn:12};
 for(const mode of ['bloom','turn']){
   s.gptMode=mode;
   for(let t=0;t<=10500;t+=90){
     const f=p(t+(mode==='turn'?11000:0),s,true,60,null);
     assert.ok(f.bitmap.some(x=>x!==0));
     for(let k=0;k<f.bitmap.length;k+=4){
       assert.ok(Math.max(f.bitmap[k],f.bitmap[k+1],f.bitmap[k+2])<=f.bitmap[k+3]);
     }
   }
 }
});

test('language persists without changing images, user text, host hooks or the rollback schema',t=>{
 fixture(t);
 const db=store.connect();
 try{
   assert.equal(read(db).values.language,'zh');
   assert(!valid({language:'fr'}));
   assert(!valid({language:null}));
   assert(!valid({language:'English'}));
   const bytes=Buffer.alloc(96*96*4,120).toString('base64');
   const first=update(db,{source:'custom',x:.2,y:.6,opacity:88,locked:true,noticeText:'留给我 🐾'},0,bytes);
   const legacy=store.get(db,'preferences');
   assert(!Object.hasOwn(JSON.parse(legacy).values,'language'));
   assert.equal(update(db,{language:'en'},0).conflict,true);
   assert.equal(read(db).values.language,'zh');
   const english=update(db,{language:'en'},first.revision);
   assert.deepEqual(english.values,{...first.values,language:'en'});
   assert.equal(nativeSettings(db).schema.properties.show.title,'Show icon');
   assert.deepEqual(JSON.parse(store.get(db,'preferences')).values,JSON.parse(legacy).values);
   assert.equal(store.get(db,'pixels96'),bytes);
   assert.throws(()=>update(db,{language:'zh'},english.revision,'invalid'));
   assert.equal(read(db).values.language,'en');
   assert.deepEqual(update(db,{language:'zh'},english.revision).values,first.values);
 }finally{db.close()}
});
