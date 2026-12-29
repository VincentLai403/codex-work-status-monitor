// Run against a disposable Codex home. No live account, prompt, hook trust, or desktop restart.
import assert from 'node:assert/strict';

import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdtempSync,realpathSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {files,compare,treeHash} from '../plugins/status-icon/auth.mjs';
// actual: previous extracted market, modules, "actual", Python, candidate extracted market.
// Only the disposable transport fixture and public test key differ from the packages.
const [bin,work,source,modules,variant='hot',python='python',target]=process.argv.slice(2);
const actual=variant==='actual';
assert.equal(Boolean(target),actual,'Pass a candidate marketplace only for actual updates');
assert.ok(['hooks','panel','hot','transport','retry','chain','actual'].includes(variant));
assert.ok(bin&&work&&source&&modules,'Pass Codex, scratch folder, extracted Windows market and Playwright node_modules');
const original=realpathSync(source);
const exe=realpathSync(bin);
const entries=files(original);
assert.equal(entries.length,45);
assert(entries.includes('plugins/status-icon/update-key.json'));
const dir=mkdtempSync(path.join(realpathSync(work),'github-update-'));
const root=path.join(dir,'market'),publisher=path.join(dir,'test-publisher');
const home=path.join(dir,'codex-isolated');
fs.mkdirSync(home);
const pub='plugins/status-icon/update-key.json';
function copyMarket(from,to){
 for(const name of entries){
   if(name===pub)continue;
   const dest=path.join(to,name);
   fs.mkdirSync(path.dirname(dest),{recursive:true});
   fs.copyFileSync(path.join(from,name),dest,fs.constants.COPYFILE_EXCL);
 }
}
copyMarket(original,root);
const project=JSON.parse(readFileSync(path.join(root,'plugins/status-icon/plugin.json'),'utf8'));
const candidate=actual?realpathSync(target):original;
const releaseVersion=JSON.parse(readFileSync(new URL('../plugins/status-icon/plugin.json',import.meta.url),'utf8')).version;
assert.ok(compare(releaseVersion,'0.1.23')>=0);
if(actual){
 assert.deepEqual(files(candidate),entries);
 for(const rel of ['plugin.json','.codex-plugin/plugin.json']){
   assert.equal(JSON.parse(readFileSync(path.join(candidate,'plugins/status-icon',rel),'utf8')).version,releaseVersion);
 }
 assert.equal(treeHash(path.join(candidate,'plugins/status-icon')),treeHash(fileURLToPath(new URL('../plugins/status-icon',import.meta.url))));
 for(const rel of ['update-key.json','mcp.json','.mcp.json','server.mjs']){
   const name=path.join('plugins/status-icon',rel);
   assert(readFileSync(path.join(candidate,name)).equals(readFileSync(path.join(original,name))),rel);
 }
}else assert.ok([releaseVersion,'0.1.22','0.1.23'].includes(project.version));
assert.equal(JSON.parse(readFileSync(path.join(root,'plugins/status-icon/.codex-plugin/plugin.json'),'utf8')).version,project.version);
const env={STATUS_ICON_NO_WINDOW:'1',CODEX_HOME:home,TEMP:dir,TMP:dir};
const marketPath=path.join(root,'.agents/plugins/marketplace.json');
const key=project.name+'@'+JSON.parse(readFileSync(marketPath,'utf8')).name;
assert.equal(key,'status-icon@gpt-status-local');
for(const key of ['PATH','SystemRoot','WINDIR','PATHEXT','COMSPEC','USERPROFILE','HOME','LOCALAPPDATA','ProgramFiles','LANG','USERNAME']){
 if(process.env[key])env[key]=process.env[key];
}
const {chromium}=createRequire(import.meta.url)(path.join(realpathSync(modules),'playwright'));
const old=project.version;
const [major,minor,patch]=old.split('.').map(Number);
// A public release may skip internal versions. Use the exact candidate
// version when testing real files and keep the bad redirect distinct.
if(actual)assert.ok(compare(releaseVersion,old)>0,'Pass an older Windows marketplace');
let newer=actual?releaseVersion:[major,minor,patch+1].join('.');
const wrongTag=newer.replace(/\d+$/,n=>String(Number(n)+1));
const expectedColor=actual?'#b383ff':'#a481f7';
const feed=path.join(dir,'remote-fixture');
const pointer=path.join(feed,'latest.json');
let zip=path.join(feed,'codex-status-monitor-'+newer+'-windows-x64.zip');
const fixture=path.join(dir,path.basename(zip));
const keys=path.join(dir,'disposable-key');
const signer=path.join(publisher,'checks/sign-release.mjs');
function run(file,args){
 const p=spawnSync(file,args,{cwd:dir,env,windowsHide:true,timeout:18000,encoding:'utf8'});
 assert.equal(p.status,0,p.stderr?.slice(-400));
}
copyMarket(candidate,publisher);
fs.mkdirSync(path.dirname(signer));
fs.copyFileSync(fileURLToPath(new URL('sign-release.mjs',import.meta.url)),signer);
run(process.execPath,[signer,'init',keys]);
const plugin=path.join(publisher,'plugins/status-icon');
assert.notEqual(readFileSync(path.join(publisher,pub),'utf8'),readFileSync(path.join(original,pub),'utf8'));
fs.copyFileSync(path.join(publisher,pub),path.join(root,pub),fs.constants.COPYFILE_EXCL);
if(!actual)for(const name of ['plugin.json','.codex-plugin/plugin.json']){
 const file=path.join(plugin,name);
 const manifest=JSON.parse(readFileSync(file,'utf8'));
 manifest.version=newer;
 fs.writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');
}
const colors=path.join(plugin,'desktop/colour.cjs');
if(!actual)fs.writeFileSync(colors,readFileSync(colors,'utf8').replace('#b383ff',expectedColor));
const layout=['hooks','panel','retry','chain'].includes(variant);
const newView=layout||(actual&&['ui/panel.tpl','ui/style.css','ui/gif.js','ui/motion.js','ui/app.js','assets/icon.svg']
 .some(rel=>!readFileSync(path.join(plugin,rel)).equals(readFileSync(path.join(original,'plugins/status-icon',rel)))));
function revise(rel,old,value){
 const f=path.join(plugin,rel),data=readFileSync(f,'utf8');
 assert(data.includes(old),rel);
 fs.writeFileSync(f,data.replace(old,value));
}
if(variant==='hooks'){
  // Real configuration change. No test code grants a hook permission.
  revise('hooks/hooks.json','"timeout": 3','"timeout": 5');
  fs.appendFileSync(path.join(plugin,'hooks/record.cjs'),'\n// new hook revision\n');
}
if(variant==='transport')fs.appendFileSync(path.join(plugin,'server.mjs'),'\n// incompatible host change\n');
if(layout){
  revise('ui/panel.tpl','<h2>工作状态监视</h2>','<h2>工作状态监视<small id="release-probe">新版</small></h2>');
  fs.appendFileSync(path.join(plugin,'ui/style.css'),'\n#knot-complete-study #release-probe{color:rgb(16, 105, 74)}\n');
  revise('ui/app.js',"setNote(caption,ok?'已连接'","setNote(caption,ok?'新版已连接'");
}
// Only these disposable copies simulate GitHub over loopback. Production has no test endpoints.
const {createServer}=await import('node:http');
const {pathToFileURL}=await import('node:url');
const {repository}=await import('../plugins/status-icon/auth.mjs');
const base='/'+repository+'/releases/';
let published=base+'download/v'+newer+'/';
let packages=0,checks=0,mode='ok';
const remote=createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 const route=url.pathname;
 function redirect(destination){res.writeHead(302,{location:destination});res.end()}
 assert.equal(req.method,'GET');
 assert(!req.headers.authorization&&!req.headers.cookie);
 if(route==='/github.com'+base+'latest/download/latest.json'){
   checks++;
   if(mode==='foreign')return redirect('https://example.invalid/unsigned.json');
   if(mode==='offline'){res.writeHead(503);res.end();return}
   if(mode==='wrongTag')return redirect('https://github.com'+base+'download/v'+wrongTag+'/latest.json');
   return redirect('https://github.com'+published+'latest.json');
 }
 if(route==='/github.com'+published+path.basename(zip)){
   packages++;
   return redirect('https://release-assets.githubusercontent.com/hosted/package.zip?temporary=1');
 }
 if(route==='/github.com'+published+'latest.json'||route==='/github.com'+base+'download/v'+wrongTag+'/latest.json'){
   return redirect('https://release-assets.githubusercontent.com/hosted/latest.json?temporary=1');
 }
 if(route==='/release-assets.githubusercontent.com/hosted/latest.json'&&fs.existsSync(pointer)){
   res.end(readFileSync(pointer));return;
 }
 if(route==='/release-assets.githubusercontent.com/hosted/package.zip'&&fs.existsSync(zip)){
   res.end(readFileSync(zip));return;
 }
 res.writeHead(404);res.end();
});
remote.listen(0,'127.0.0.1');await once(remote,'listening');
remote.unref();
const shim=path.join(dir,'simulated-tls.mjs');
fs.writeFileSync(shim,[
 "import http from 'node:http';",
 "import https from 'node:https';",
 "import assert from 'node:assert/strict';",
 "https.get=(url,options,cb)=>{",
 " assert.equal(url.protocol,'https:');",
 " assert(['github.com','release-assets.githubusercontent.com'].includes(url.hostname));",
 " assert(options.rejectUnauthorized);",
 " return http.get('http://127.0.0.1:"+remote.address().port+"/'+url.hostname+url.pathname+url.search,{headers:options.headers,signal:options.signal,agent:false},cb);",
 "};"
].join('\n'),{flag:'wx'});
for(const copy of [root,publisher]){
  for(const rel of ['mcp.json','.mcp.json']){
    const f=path.join(copy,'plugins/status-icon',rel);
    const m=JSON.parse(readFileSync(f,'utf8'));
    m.mcpServers['status-icon'].args.unshift('--import',pathToFileURL(shim).href);
    fs.writeFileSync(f,JSON.stringify(m));
  }
}

const pack=[
 'import sys,zipfile,pathlib',
 'root=pathlib.Path(sys.argv[1])',
 'with zipfile.ZipFile(sys.argv[2],"x") as z:',
 ' for name in sys.argv[3:]:',
 '  item=zipfile.ZipInfo(name);item.create_system=3;item.external_attr=0o100644<<16',
 '  z.writestr(item,(root/name).read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)'
].join('\n');
run(python,['-B','-X','utf8','-c',pack,publisher,fixture,...entries]);
run(process.execPath,[signer,'sign',keys,fixture,feed]);
// The simulated release server and independent desktop consumer share no source directory.
if(variant==='hot'||actual){
 const {DatabaseSync}=await import('node:sqlite');
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE meta(k TEXT PRIMARY KEY,v TEXT)');
 const currentClock=Date.now();
 let virtual=currentClock;
 let nextCheck;
 const https=(await import('node:https')).default;
 const normalGet=https.get,normalTimer=globalThis.setTimeout;
 await import(pathToFileURL(shim).href);
 const client=await import(pathToFileURL(path.join(root,'plugins/status-icon/github.mjs')).href);
 const store=createRequire(import.meta.url)(path.join(root,'plugins/status-icon/store.cjs'));
 let watcher;
 try{
   globalThis.setTimeout=(cb,delay,...args)=>{
     if(cb.name==='check'){ nextCheck={cb,delay};return {unref(){return this}} }
     return normalTimer(cb,delay,...args);
   };
   watcher=client.watchReleases(db,()=>virtual);
   assert.equal(nextCheck.delay,12000);
   assert.equal(watcher.visible(true),false);
   await nextCheck.cb();
   assert.equal(nextCheck.delay,6*3600000);
   assert.equal(watcher.visible(false),false);
   assert.equal(store.get(db,'github-notice-v1'),undefined);
   assert.equal(watcher.visible(true),true);
   assert.equal(store.get(db,'github-notice-v1'),newer);
   assert.equal(watcher.visible(false),false);
   virtual+=30001;
   assert.equal(watcher.visible(true),false);
   watcher.close();
   watcher=client.watchReleases(db,()=>virtual);
   assert.equal(watcher.visible(true),false);
   await nextCheck.cb();
   assert.equal(watcher.visible(true),false);
   assert.equal(packages,0);
   mode='offline';await nextCheck.cb();
   assert.equal(nextCheck.delay,3600000);
   mode='ok';
   console.log('PASS no open panel, one notification per version, deferred for real requests, six-hour recheck, offline backoff, no archive transfer');
 }finally{watcher?.close();db.close();globalThis.setTimeout=normalTimer;https.get=normalGet}
}
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
let br;
const present=()=>{
 const result=spawnSync(exe,['plugin','list','-m','gpt-status-local','--json'],{env,cwd:dir,encoding:'utf8',windowsHide:true,timeout:10000});
 assert.equal(result.status,0);
 return JSON.parse(result.stdout).installed.find(p=>p.pluginId===key).version;
};
console.log('TEST isolated files',dir);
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
const timer=setTimeout(()=>{stop(Error('Timed out'));child.stdin.end()},110000);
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
 const hostVersion=async(target)=>(await call(target,'open_status_icon'))._meta.ui.resourceUri.split('-').at(-1).replace('.html','');
 await request('marketplace/add',{source:root});
 await request('plugin/install',info);
 assert.equal(await hostVersion(targets[1]),old);
 
 assert.equal(present(),old);
 const view=targets[1];
 const invoke=async(name,args={})=>(await call(view,name,args)).structuredContent;
 const allowedNow=await invoke('check_update');
 console.log('initial state',allowedNow?.state);
 assert.equal(allowedNow.state,'available');
 await invoke('settings_update',{set:{size:62}});
 const snap=await invoke('status_snapshot');
 await invoke('save_appearance',{revision:snap.revision,set:{locked:true}});
 assert.equal((await invoke('settings_read')).values.size,62);
 assert.equal((await invoke('status_snapshot')).values.locked,true);
 const settings=async()=>JSON.stringify((await invoke('status_snapshot')).values);
 const baseline=await settings();
 const fixtureState=()=>JSON.parse(readFileSync(path.join(root,'plugins/status-icon/plugin.json'),'utf8')).version;
 const originalTree=treeHash(path.join(root,'plugins/status-icon'));
 const verifyTree=(version,expected)=>{
   assert.equal(treeHash(path.join(root,'plugins/status-icon')),expected);
   assert.equal(treeHash(path.join(home,'plugins/cache/gpt-status-local/status-icon',version)),expected);
 };
 const unchanged=async()=>{
   assert.equal(present(),old);assert.equal(fixtureState(),old);assert.equal(await settings(),baseline);
   verifyTree(old,originalTree);
 };
 const upgrade=id=>invoke('install_update',{id});
 assert.equal((await upgrade('a'.repeat(40))).state,'stale');
 assert((await call(view,'install_update',{id:allowedNow.id,url:'https://example.invalid'})).isError);

 const raw=readFileSync(pointer,'utf8');
 fs.renameSync(pointer,pointer+'.hold');
 assert.equal((await invoke('check_update')).state,'unpublished');
 assert.equal((await upgrade(allowedNow.id)).state,'stale');
 fs.renameSync(pointer+'.hold',pointer);
 const bad=JSON.parse(raw);
 bad.tree='0'.repeat(64);
 fs.writeFileSync(pointer,JSON.stringify(bad));
 assert.equal((await invoke('check_update')).state,'invalid');
 delete bad.proof;
 fs.writeFileSync(pointer,JSON.stringify(bad));
 assert.equal((await invoke('check_update')).state,'invalid');
 fs.writeFileSync(pointer,raw);
 for(const [simulation,expected] of [['foreign','invalid'],['offline','offline'],['wrongTag','invalid']]){
   mode=simulation;
   assert.equal((await invoke('check_update')).state,expected);
 }
 mode='ok';
 assert.equal(packages,0);
 console.log('PASS 404, offline, foreign redirection, wrong tag, unsigned manifest, no package transfer');
 const extra=path.join(root,'local.txt');
 fs.writeFileSync(extra,'local',{flag:'wx'});
 assert.equal((await invoke('check_update')).state,'manual');
 fs.unlinkSync(extra);
 await unchanged();
 console.log('PASS missing or altered signature, arbitrary URL/ID, local extra file rejected.');
 function findDb(folder){
  for(const x of fs.readdirSync(folder,{withFileTypes:true})){
   const f=path.join(folder,x.name);if(x.name==='status.sqlite')return f;
   if(x.isDirectory()){const db=findDb(f);if(db)return db;}
  }
 }
 const db=findDb(path.join(home,'plugins/data'));
 assert.ok(db);
 const marker=path.join(path.dirname(db),'running-release-v1.json');
 assert(!fs.existsSync(marker));
  const errors=[];
 br=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-default-apps']});
 const page=await br.newPage({viewport:{width:1080,height:820}});
 page.on('pageerror',e=>errors.push(e.message));
 let installClicks=0,detailCalls=0,handshakes=0,refreshes=0,snapshots=0;
 let shouldCorrupt=variant==='retry';
 const firstUri=(await call(view,'open_status_icon'))._meta.ui.resourceUri;
 const cached=(await request('mcpServer/resource/read',{...view,uri:firstUri})).contents[0].text;
 page.setDefaultTimeout(17000);
 await page.exposeFunction('bridge',async msg=>{
   if(msg.method==='ui/initialize'){handshakes++;return {hostContext:{displayMode:'fullscreen',theme:'dark'}}}
   if(msg.method==='tools/call'){
     const {name,arguments:args}=msg.params;
     if(name==='install_update')installClicks++;
     if(name==='status_snapshot')snapshots++;
     if(name==='read_installed_panel'){
       refreshes++;
       const result=await call(view,name,args);
       if(shouldCorrupt){
          shouldCorrupt=false;
          result._meta.panel.assets['ui/app.js']+=';window.didRunTamperedView=true;';
       }
       return result;
     }
     if(name==='open_hook_review'){
       detailCalls++;return {structuredContent:{result:'manual'}};
     }
     return await call(view,name,args);
   }
   return {};
 });
 async function open(useCached=false){
   const uri=(await call(view,'open_status_icon'))._meta.ui.resourceUri;
   const html=useCached?cached:(await request('mcpServer/resource/read',{...view,uri})).contents[0].text;
   assert(html.includes('data-enabled="true"'));
   await page.route('https://panel.invalid/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
   await page.goto('https://panel.invalid/');
   await page.setContent('<style>body{margin:0;background:#17181b}iframe{display:block;width:100%;height:100vh;border:0}</style><iframe sandbox="allow-scripts"></iframe>');
   await page.evaluate(body=>{
     const frame=document.querySelector('iframe');
     window.addEventListener('message',async({source,data:m})=>{
       if(source!==frame.contentWindow||!m?.id)return;
       const result=await window.bridge(m);source.postMessage({id:m.id,jsonrpc:'2.0',result},'*');
     });frame.srcdoc=body;
   },html);
   return page.frameLocator('iframe');
 }
 let frame=await open();
 const state=async goal=>{
   try{
     const match=goal==='updated'?':is([data-state="updated"],[data-state="restored"],[data-state="switchPending"],[data-state="failed"])':'[data-state="'+goal+'"]';
     await frame.locator('.release-status'+match).waitFor({state:'visible',timeout:goal==='updated'||goal==='restored'?45000:17000});
     if(goal==='updated'&&await frame.locator('.release-status').getAttribute('data-state')!=='updated'){
       throw Error('release failed to activate');
     }
   }
   catch(e){console.log('actual panel:',await frame.locator('.release-status').getAttribute('data-state'),errors.slice(-1),{refreshes,handshakes},await frame.locator('body').evaluate(()=>[isSecureContext,!!crypto.subtle]));throw e}
 };
 const click=()=>frame.locator('.release-status button').click();
 await state('available');
 assert.equal(installClicks,0);assert.ok(checks>0);assert.equal(packages,0);
 assert.equal(await frame.locator('.release-status button').textContent(),'立即更新');
 for(const width of [360,764,1080]){
   await page.setViewportSize({width,height:820});await page.waitForTimeout(150);
   assert(await frame.locator('body').evaluate(el=>el.scrollWidth)<=width);
   const b=await frame.locator('.release-status button').boundingBox();assert(b&&b.x>=0&&b.x+b.width<=width&&b.y<120);
 }
 const shot=async name=>{
   const header=frame.locator('.kr-head');
   await header.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
 };
 const swatch=()=>frame.locator('.kr-level button').nth(5).evaluate(el=>el.style.getPropertyValue('--swatch'));
 const originalDocument=await frame.locator('#knot-complete-study').elementHandle();
 assert.equal(await swatch(),'#b383ff');
 const before=(await invoke('status_snapshot')).runtime;
 console.log('initial render',before.version,before.palette[3]);
 assert.equal(before.palette[3],'#b383ff');
 await shot('available');
 console.log('PASS real isolated Codex plugin and headless panel. Update offered, no installation before click');
 if(variant==='transport'){
   await click();await state('host');
   await unchanged();assert.equal(installClicks,1);assert.equal(detailCalls,0);
   assert.equal(fs.existsSync(marker),false);
   for(const session of targets)assert.equal(await hostVersion(session),old);
   assert.equal(await swatch(),'#b383ff');
   console.log('PASS mismatched transport rejected without replacing running plugin or opening Codex settings.');
 }else{
 const original=readFileSync(zip),erroneous=Buffer.from(original);erroneous[120]^=1;fs.writeFileSync(zip,erroneous);await click();await state('invalid');await unchanged();
 assert.equal(installClicks,1);assert.equal(packages,1);console.log('PASS damaged package rejected via panel');
 fs.writeFileSync(zip,original);await click();await state('available');
 // Block only the test receipt to force a fault after installation.
 assert(marker.startsWith(home+path.sep));
 fs.mkdirSync(marker);await click();await state('restored');
 assert.equal(installClicks,2);await unchanged();
 await shot('restored');
 fs.rmdirSync(marker);
 console.log('PASS after-install verification failure rolled back source, registered version, cache and settings');
 await click();await state('available');
 await click();await state('working');
 assert(await frame.locator('.release-status button').isDisabled());
 if(variant==='retry'){
    await state('refresh');
    assert.equal(await frame.locator('#release-probe').count(),0);
    assert.equal(await frame.locator('body').evaluate(()=>!!window.didRunTamperedView),false);
    assert.equal(await frame.locator('.release-status button').textContent(),'刷新面板');
    await click();
    console.log('PASS altered view refused, retry refreshes using local files');
 }
 await state('updated');await shot('installed');assert.equal(detailCalls,0);
 assert.equal(installClicks,3);assert.equal(packages,3);assert.equal(fixtureState(),newer);assert.equal(present(),newer);
 assert.equal(await settings(),baseline);assert.equal(errors.length,0);
 console.log('PASS one click, authenticated package, one install, verified local cache. Current hosts:',await Promise.all(targets.map(hostVersion)));
 await sleep(1800);
 assert.equal(child.pid,first);
 const stillSame=await originalDocument.evaluate(el=>el===document.getElementById('knot-complete-study')&&el.isConnected);
 assert.equal(stillSame,!newView);
 verifyTree(newer,treeHash(plugin));
 if(actual){
   assert.equal(refreshes,newView?1:0);
   console.log('PASS candidate',old,'to',newer,'with actual plugin files, original settings and verified cache.');
 }
 assert.equal(handshakes,1);
 assert.equal(await frame.locator('#knot-complete-study').getAttribute('data-runtime'),newer);
 if(layout){
   assert.equal(await frame.locator('#release-probe').textContent(),'新版');
   assert.equal(await frame.locator('#release-probe').evaluate(el=>getComputedStyle(el).color),'rgb(16, 105, 74)');
   assert.equal(refreshes,variant==='retry'?2:1);
   await frame.locator('.reconnect').click();
   await frame.locator('.reconnect span').filter({hasText:'新版已连接'}).waitFor({state:'visible',timeout:3000});
   assert.equal(packages,3);assert.equal(installClicks,3);assert.equal(handshakes,1);
   console.log('PASS verified new markup, style, click handler and release status in the original host frame.');
 }
 assert.equal(await swatch(),expectedColor);
 const after=(await invoke('status_snapshot')).runtime;
 assert.equal(packages,3);assert.equal(after.version,newer);assert.equal(after.palette[3],expectedColor);
 assert.equal(readFileSync(marker,'utf8').trim(),raw.trim());
 console.log('PASS original host frame and runtime palette',before.palette[3],'to',after.palette[3],'without host reload');
 for(const session of targets){
   const reading=(await call(session,'status_snapshot')).structuredContent.runtime;
   assert.equal(reading.version,newer);assert.equal(reading.palette[3],expectedColor);
 }
 for(const target of targets)assert.equal(await hostVersion(target),newer);
 assert.equal(await settings(),baseline);
 const hooks=(await request('hooks/list',{cwds:[dir]})).data[0].hooks.filter(h=>h.pluginId===key);
 assert.equal(hooks.length,9);assert(hooks.every(h=>h.trustStatus==='untrusted'));
 console.log('hook source versions in open host',Array.from(new Set(hooks.map(h=>path.basename(path.dirname(path.dirname(h.sourcePath)))))));
 assert(hooks.every(h=>h.sourcePath.includes(path.sep+newer+path.sep)));
 assert.equal((await invoke('hook_review_status')).state,'pending');
 await frame.locator('.review[data-audit="pending"]').waitFor({state:'visible',timeout:8000});
 assert.equal(await frame.locator('.review span').textContent(),'去审核钩子');
 assert.equal(detailCalls,0);
 assert(!/禁用再启用|重新启用/.test(await frame.locator('.release-status').innerText()));
 assert(!errors.length,errors[0]);
 await click();await state('current');
 if(layout&&variant!=='chain'){
   const count=snapshots;
   await sleep(2600);
   assert(snapshots-count<=6,'duplicate listeners');
   frame=await open(true);await state('updated');
   assert.equal(await frame.locator('#release-probe').textContent(),'新版');
   assert.equal(await swatch(),expectedColor);
   assert.equal(handshakes,2);assert.equal(installClicks,3);assert.equal(packages,3);
   console.log('PASS stale panel refreshed in place after a cold open. No additional install.');
 }
 if(variant!=='chain'){frame=await open();await state('current');assert.equal(await swatch(),expectedColor)}
 assert(!errors.length,errors[0]);

 console.log('PASS live switch refreshed both contexts, no extra install, all nine hooks untouched and untrusted');
 if(variant==='chain'){
   // Keep both original Codex sessions and the same pane for two consecutive installs.
   // Reloading cached initial markup is tested separately. A release can skip patches.
   const inits=handshakes;
   const previous=newer;
   newer=[major,minor+1,0].join('.');
   published=base+'download/v'+newer+'/';
   zip=path.join(feed,'codex-status-monitor-'+newer+'-windows-x64.zip');
   for(const rel of ['plugin.json','.codex-plugin/plugin.json'])revise(rel,previous,newer);
   revise('desktop/colour.cjs','#a481f7','#9d73ef');
   revise('hooks/hooks.json','"timeout": 3','"timeout": 6');
   revise('ui/panel.tpl','id="release-probe">新版','id="release-probe">再次升级');
   revise('ui/app.js','新版已连接','再次连接成功');
   const stage=path.join(dir,path.basename(zip));
   run(python,['-B','-X','utf8','-c',pack,publisher,stage,...entries]);
   run(process.execPath,[signer,'sign',keys,stage,feed]);
   await click();await state('available');
   assert.equal(packages,3);assert.equal(installClicks,3);
   await click();await state('working');
   await state('updated');assert.equal(installClicks,4);assert.equal(packages,4);
   assert.equal(await frame.locator('#release-probe').textContent(),'再次升级');
   assert.equal(await swatch(),'#9d73ef');
   await frame.locator('.reconnect').click();
   await frame.locator('.reconnect span').filter({hasText:'再次连接成功'}).waitFor({state:'visible',timeout:3500});
   assert.equal(handshakes,inits);
   assert.equal(detailCalls,0);
   assert.equal(present(),newer);assert.equal(fixtureState(),newer);
   for(const session of targets){
      assert.equal(await hostVersion(session),newer);
      const oldLink=(await request('mcpServer/resource/read',{...session,uri:firstUri})).contents[0].text;
      assert(oldLink.includes('再次升级')&&oldLink.includes("version:'"+newer+"'"));
   }
   const newHooks=(await request('hooks/list',{cwds:[dir]})).data[0].hooks.filter(h=>h.pluginId===key);
   assert.equal(newHooks.length,9);
   assert(newHooks.every(x=>x.trustStatus==='untrusted'&&x.sourcePath.includes(path.sep+newer+path.sep)));
   assert.equal(await settings(),baseline);
   assert.equal(child.pid,first);assert(!errors.length,errors[0]);
   console.log('PASS two successive updates across minor versions, latest hooks, original session, no reinitialization or permission grant.');
 }

 }
 for(const {threadId} of targets)await request('thread/unsubscribe',{threadId});
}finally{
 clearTimeout(timer);remote.closeAllConnections();remote.close();if(br)await br.close();child.stdin.end();
 if(child.exitCode===null)await Promise.race([once(child,'exit'),new Promise(ok=>setTimeout(ok,2200).unref())]);
 if(child.exitCode===null)child.kill();

}
