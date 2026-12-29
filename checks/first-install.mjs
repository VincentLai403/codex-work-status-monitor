// Run against a disposable Codex home. No live account, prompt, hook trust, or desktop restart.
import assert from 'node:assert/strict';
import {gifFixture} from './gif-fixture.mjs';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdtempSync,realpathSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const [bin,work,source,scenario='native']=process.argv.slice(2);
assert.ok(['native','cli-source','external'].includes(scenario));
assert.ok(bin&&work,'Pass the Codex executable and a local test directory');
const root=source?realpathSync(source):fileURLToPath(new URL('../',import.meta.url));
const dir=realpathSync(work),exe=realpathSync(bin);
const home=mkdtempSync(path.join(dir,'first-install-'));
const project=JSON.parse(readFileSync(path.join(root,'plugins/status-icon/plugin.json'),'utf8'));
const candidate=JSON.parse(readFileSync(new URL('../plugins/status-icon/plugin.json',import.meta.url),'utf8'));
assert.equal(project.version,candidate.version);
assert.match(project.version,/^0\.1\.(?:[1-9]\d{1,2})$/);
const patchNumber=Number(project.version.split('.')[2]);
assert.ok(patchNumber>=23);
const previousLinks=Array.from({length:patchNumber-14},(_,i)=>'0.1.'+(i+14));
assert.equal(JSON.parse(readFileSync(path.join(root,'plugins/status-icon/.codex-plugin/plugin.json'),'utf8')).version,project.version);
const env={STATUS_ICON_NO_WINDOW:'1',CODEX_HOME:home,TEMP:dir,TMP:dir};
const marketPath=path.join(root,'.agents/plugins/marketplace.json');
const key=project.name+'@'+JSON.parse(readFileSync(marketPath,'utf8')).name;
assert.equal(key,'status-icon@gpt-status-local');
for(const key of ['PATH','SystemRoot','WINDIR','PATHEXT','COMSPEC','USERPROFILE','HOME','LOCALAPPDATA','ProgramFiles','LANG','USERNAME']){
 if(process.env[key])env[key]=process.env[key];
}
const child=spawn(exe,['app-server','--listen','stdio://'],{cwd:dir,env,windowsHide:true});
const first=child.pid;
child.stderr.resume();
const pending=new Map();
const send=msg=>child.stdin.write(JSON.stringify(msg)+'\n');
const stop=e=>{for(const item of pending.values())item.reject(e);pending.clear()};
child.once('error',stop);
child.once('close',()=>stop(Error('App server stopped')));
createInterface({input:child.stdout}).on('line',l=>{
 const m=JSON.parse(l),item=pending.get(m.id);
 if(!item||m.method)return;
 pending.delete(m.id);
 if(m.error)item.reject(Error(m.error.message));else item.resolve(m.result);
});
let id=0;
function request(method,params={}){
 return new Promise((resolve,reject)=>{
   const n=++id;pending.set(n,{resolve,reject});send({id:n,method,params});
 });
}
const timer=setTimeout(()=>{stop(Error('Timed out'));child.stdin.end()},45000);
try{
 await request('initialize',{clientInfo:{name:'local_first_install',version:project.version},capabilities:{experimentalApi:true}});
 send({method:'initialized'});
 const {thread}=await request('thread/start',{ephemeral:true,cwd:dir});
 const {thread:panel}=await request('thread/start',{ephemeral:true,permissions:':read-only',threadSource:'mcp_extension_host'});
 assert.notEqual(thread.id,panel.id);
 const targets=[thread,panel].map(t=>({threadId:t.id,server:project.name}));
 const call=(target,tool,args={})=>request('mcpServer/tool/call',{...target,tool,arguments:args});
 const servers=async()=>(await request('mcpServerStatus/list',{detail:'full'})).data.filter(s=>s.name===project.name);
 assert.equal((await servers()).length,0);
 const info={marketplacePath:marketPath,pluginName:project.name};
 for(const target of targets)await assert.rejects(call(target,'settings_read'),/unknown MCP server/i);
 function cli(...args){
   const p=spawnSync(exe,['plugin',...args],{cwd:dir,env,windowsHide:true,encoding:'utf8',timeout:12000});
   assert.equal(p.status,0,p.stderr?.slice(0,300));
 }
 if(scenario==='native')await request('marketplace/add',{source:root});
 else cli('marketplace','add',root);
 if(scenario==='external'){
   cli('add',key);
   await request('config/mcpServer/reload');
   for(const [i,target] of targets.entries()){
     try{await call(target,'settings_read');console.log('External install already usable on view',i)}
     catch(e){assert.match(e.message,/unknown MCP server/i);console.log('Stale service list on view',i)}
   }
 }
 // The user-facing installation must be made by the same running host.
 // No connection to the real desktop, execution of hooks, or new user chat.
 await request('plugin/install',info);
 const pkg=(await request('plugin/read',info)).plugin;
 assert.ok(!pkg.onboardingSkill);
 const ui=pkg.summary?.interface||pkg.interface;
 assert.equal(ui?.developerName,'VinCL');
 assert(ui.logo && ui.composerIcon);
 console.log('Host resolves publisher, logo and composer icon',ui.developerName);
 async function verify(target){
   assert.equal(child.pid,first);
   for(const tool of ['open_status_icon','status_icon_tab']){
      const uri=(await call(target,tool))._meta.ui.resourceUri;
      assert.ok(uri.endsWith('-'+project.version+'.html'));
      const body=(await request('mcpServer/resource/read',{...target,uri})).contents[0].text;
      assert.ok(body.includes('去审核钩子')&&body.includes('刷新连接')&&body.includes('ui/initialize')&&!body.includes('%%'));
      assert.ok(body.includes('工作状态监视 · 9 项钩子'));
   }
   return (await call(target,'settings_read')).structuredContent.values;
 }
 for(const target of targets){
   const v=await verify(target);
   assert.equal(v.size,44);
   const defaults=(await call(target,'status_snapshot')).structuredContent.values;
   assert.equal(defaults.locked,false);assert.equal(defaults.source,'keyboard');
 }
 console.log('PASS first install starts unlocked in existing thread and panel');
 // On Store-installed Windows hosts the CLI may only be present in the app's local bin.
 if(process.platform==='win32'&&/WindowsApps[\\/]OpenAI[.]Codex_/i.test(exe)){
   const cached=path.join(home,'plugins','cache','gpt-status-local',project.name,project.version,'review.mjs');
   const localEnv={...env,PATH:path.join(env.SystemRoot,'System32')};
   const check=spawnSync(process.execPath,['--no-warnings','--input-type=module','-e',
     "import {pathToFileURL} from 'node:url';const api=await import(pathToFileURL(process.argv[1]));const [url,audit]=await Promise.all([api.installedLink(),api.readReview()]);console.log(JSON.stringify([url,audit.state]))",cached],
     {env:localEnv,cwd:dir,timeout:10000,windowsHide:true,encoding:'utf8'});
   assert.equal(check.status,0);
   assert.deepEqual(JSON.parse(check.stdout),['codex://plugins/status-icon?marketplacePath='+encodeURIComponent(marketPath),'pending']);
   assert.equal((await call(targets[1],'hook_review_status')).structuredContent.state,'pending');
   console.log('PASS registered Codex discovery and panel audit without changing trust');
 }
 for(const legacyVersion of previousLinks)for(const view of ['panel','compact']){
   const uri='ui://status-icon/'+view+'-'+legacyVersion+'.html';
   const legacy=(await request('mcpServer/resource/read',{...targets[0],uri})).contents[0];
   assert.equal(legacy.uri,uri);
   assert.ok(legacy.text.includes('data-strip="true"')&&legacy.text.includes('data-view="'+view+'"'));
 }
 console.log('PASS',previousLinks.join('/'),'panel and compact links still load inline');
 assert.ok(!(await call(targets[1],'settings_update',{set:{size:56}})).isError);
 await request('config/mcpServer/reload');
 if(scenario==='external')await request('plugin/install',info);
 for(const target of targets){
   assert.equal((await verify(target)).size,56);
   assert.equal((await call(target,'status_snapshot')).structuredContent.state,'pending');
 }
 // Send and fetch the animation via Codex itself, across the two existing hosts.
 const gif=gifFixture(176,9),encoded='gif:'+gif.toString('base64');
 const expected='gif:'+Buffer.concat([gif.subarray(0,25),gif.subarray(33)]).toString('base64');
 const partSize=196608;
 const before=(await call(targets[0],'status_snapshot')).structuredContent;
 for(let offset=0;offset<encoded.length;offset+=partSize){
   const part={id:'abcdef0123456789abcdef01',total:encoded.length,offset};
   const save=await call(targets[1],'save_appearance',{part,revision:before.revision,set:{source:'custom'},pixels:encoded.slice(offset,offset+partSize)});
   assert(!save.isError);
   if(offset+partSize>=encoded.length)assert.equal(save.structuredContent.revision,before.revision+1);
   else assert.equal(save.structuredContent.received,offset+partSize);
 }
 let value='';
 for(let offset=0;offset<expected.length;offset+=partSize){
   const res=await call(targets[0],'status_snapshot',{includeImage:true,imageOffset:offset});
   assert.equal(res._meta?.imageLength,expected.length);
   assert(res._meta.pixels.length>0);
   value+=res._meta.pixels;
 }
 assert(value===expected,'Multi-part GIF content mismatch');
 console.log('PASS: GIF round trip in local Codex across both existing hosts',value.length);
 const h=(await request('hooks/list',{cwds:[root]})).data[0].hooks.filter(h=>h.pluginId===key);
 assert.equal(h.length,9);assert.ok(h.every(h=>h.trustStatus==='untrusted'));
 assert.deepEqual(h.map(h=>h.eventName).sort(),['userPromptSubmit','stop','interrupt','subagentStart','subagentStop','sessionEnd','permissionRequest','preToolUse','postToolUse'].sort());
 assert.equal((await servers()).length,1);
 console.log('PASS:',scenario,'same process, original conversation and original panel host, both views, shared settings, 9 untrusted hooks.');
 for(const {threadId} of targets)await request('thread/unsubscribe',{threadId});
}finally{clearTimeout(timer);child.stdin.end()}
