// The only destination is the installed local plugin's own Codex detail page.
// No caller-provided path, command, URL, trust flag or configuration write.
import fs from 'node:fs';
import path from 'node:path';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import store from './store.cjs';
const exec=promisify(execFile);
const market='gpt-status-local', name='status-icon';
const pluginDir=path.dirname(fileURLToPath(import.meta.url));
const norm=p=>path.resolve(p).toLowerCase();
const child=(base,file)=>path.dirname(norm(file))===norm(base);
const plain=p=>typeof p==='string'&&path.isAbsolute(p)&&!/^[/\\]{2}/.test(p)&&!p.includes('\0');
function fromSource(root){
 if(!plain(root))return null;
 try{
   const base=fs.realpathSync.native(root);
   if(!plain(base))return null;
   const location=path.join(base,'.agents','plugins','marketplace.json');
   if(norm(fs.realpathSync.native(location))!==norm(location)||fs.statSync(location).size>65536)return null;
   const data=JSON.parse(fs.readFileSync(location,'utf8'));
   if(data.name!==market||!Array.isArray(data.plugins))return null;
   const matches=data.plugins.filter(p=>p?.name===name);
   if(matches.length!==1||matches[0].source?.source!=='local'||matches[0].source?.path!=='./plugins/status-icon')return null;
   const manifest=path.join(base,'plugins',name,'plugin.json');
   if(norm(fs.realpathSync.native(manifest))!==norm(manifest)||fs.statSync(manifest).size>65536||JSON.parse(fs.readFileSync(manifest,'utf8')).name!==name)return null;
   return 'codex://plugins/status-icon?marketplacePath='+encodeURIComponent(location);
 }catch{return null}
}
export function detailLink(list){
 const matches=Array.isArray(list?.marketplaces)?list.marketplaces.filter(m=>m?.name===market):[];
 return matches.length===1?fromSource(matches[0].root):null;
}
// The desktop can launch a private copy of its CLI without putting WindowsApps on PATH.
// Resolve the registered package, never an arbitrary "codex" command from PATH.
function bundledFile(folder) {
 if(!/^[a-z]:\\Program Files\\WindowsApps\\OpenAI\.Codex_\d+(?:\.\d+){3}_(?:x64|arm64)__2p2nqsd0c76g0\\app\\resources\\?$/i.test(folder))return null;
 const file=path.join(folder,'codex.exe');
 try{return norm(fs.realpathSync.native(file))===norm(file)&&fs.statSync(file).isFile()?file:null}catch{return null}
}
function shellPath(){
 const system=process.env.SystemRoot||process.env.WINDIR;
 if(!system||!(/^[a-z]:\\Windows$/i.test(system)))return null;
 const file=path.join(system,'System32','WindowsPowerShell','v1.0','powershell.exe');
 try{return norm(fs.realpathSync.native(file))===norm(file)?{system,file}:null}catch{return null}
}
let finding=null,previousExe='';
async function registeredCli(){
 const shell=shellPath();
 if(!shell)return null;
 const {system,file}=shell;
 const script="$ErrorActionPreference='Stop';$pkg=@(Appx\\Get-AppxPackage -Name 'OpenAI.Codex' | Where-Object {$_.PackageFamilyName -eq 'OpenAI.Codex_2p2nqsd0c76g0'});if($pkg.Count -eq 1){[Console]::Out.Write($pkg[0].InstallLocation)}";
 try{
   const {stdout}=await exec(file,['-NoLogo','-NoProfile','-NonInteractive','-Command',script],{
     windowsHide:true,shell:false,timeout:1800,maxBuffer:8192,
     env:{SystemRoot:system,WINDIR:system,PATH:path.join(system,'System32'),PSModulePath:path.join(path.dirname(file),'Modules')}
   });
   const base=stdout.trim();
   if(!plain(base))return null;
   return bundledFile(path.join(base,'app','resources'));
 }catch{return null}
}
async function packagedCli(){
 if(previousExe&&bundledFile(path.dirname(previousExe))===previousExe)return previousExe;
 for(const folder of (process.env.PATH||'').split(path.delimiter)){
   const exact=bundledFile(folder);
   if(exact)return (previousExe=exact);
 }
 if(!finding)finding=registeredCli().then(value=>previousExe=value).finally(()=>{finding=null});
 return finding;
}
export async function installation(){
 if(process.platform!=='win32')return null;
 const root=path.resolve(pluginDir,'../../../../..');
 const cached=path.join(root,'plugins','cache',market,name);
 if(!child(cached,pluginDir))return null;
 const exe=await packagedCli();
 return exe?{root,exe}:null;
}
export async function installedLink(){
 const local=await installation();
 if(!local)return null;
 const {root,exe}=local;
 const {stdout}=await exec(exe,['plugin','marketplace','list','--json'],{
  shell:false,windowsHide:true,timeout:2400,maxBuffer:262144,env:{...process.env,CODEX_HOME:root}
 });
 return detailLink(JSON.parse(stdout));
}
const expected=new Set(store.EVENTS.map(event=>event[0].toLowerCase()+event.slice(1)));
const sourcePath=norm(path.join(pluginDir,'hooks','hooks.json'));
// Never infer trust from a successful task, or from an older cached release.
export function reviewState(result){
 const row=Array.isArray(result?.data)&&result.data.length===1?result.data[0]:null;
 if(!Array.isArray(row?.hooks)||!Array.isArray(row.errors)||row.errors.length)return 'unknown';
 const hooks=row.hooks.filter(h=>h?.pluginId===name+'@'+market&&h.source==='plugin'&&plain(h.sourcePath)&&norm(h.sourcePath)===sourcePath);
 if(!expected.size||hooks.length!==expected.size||new Set(hooks.map(h=>h.eventName)).size!==expected.size||hooks.some(h=>!expected.has(h.eventName)))return 'unknown';
 if(hooks.some(h=>h.trustStatus==='modified'||h.trustStatus==='untrusted'))return 'pending';
 if(hooks.some(h=>h.trustStatus!=='trusted'||typeof h.enabled!=='boolean'))return 'unknown';
 return hooks.every(h=>h.enabled)?'trusted':'disabled';
}
async function queryReview(){
 const local=await installation();
 if(!local)return 'unknown';
 return new Promise(resolve=>{
   const proc=spawn(local.exe,['app-server','--listen','stdio://'],{
     cwd:pluginDir,windowsHide:true,shell:false,stdio:['pipe','pipe','ignore'],
     env:{...process.env,CODEX_HOME:local.root,STATUS_ICON_NO_WINDOW:'1'}
   });
   let pending=true,buffer='',step=1,total=0;
   const stop=()=>{if(proc.exitCode===null&&!proc.killed)proc.kill()};
   process.once('exit',stop);
   const timer=setTimeout(()=>finish('unknown'),3400);
   function finish(state){
     if(!pending)return;
     pending=false;clearTimeout(timer);
     proc.stdin.end();
     proc.stdout.destroy();
     setTimeout(stop,250).unref();
     resolve(state);
   }
   const failed=()=>finish('unknown');
   proc.on('error',failed);
   proc.stdin.on('error',failed);
   proc.stdout.on('error',failed);
   proc.once('close',()=>{process.off('exit',stop);failed()});
   const send=msg=>proc.stdin.write(JSON.stringify(msg)+'\n');
   proc.stdout.setEncoding('utf8').on('data',chunk=>{
     if(!pending)return;
     total+=chunk.length;
     if(total>2097152)return failed();
     buffer+=chunk;
     try{
       let i;
       while((i=buffer.indexOf('\n'))>=0){
         const line=buffer.slice(0,i);buffer=buffer.slice(i+1);
         if(!line.trim())continue;
         const msg=JSON.parse(line);
         if(msg.method||msg.id!==step)continue;
         if(msg.error||!msg.result)return failed();
         if(step===2)return finish(reviewState(msg.result));
         step=2;
         send({method:'initialized'});
         send({method:'hooks/list',id:2,params:{cwds:[pluginDir]}});
       }
     }catch{failed()}
   });
   send({method:'initialize',id:1,params:{clientInfo:{name:'status_icon_read',version:'1'},capabilities:{experimentalApi:true}}});
 });
}
let inFlight;
export function readReview(){
 return inFlight??=queryReview().catch(()=>'unknown').then(state=>({state})).finally(()=>{inFlight=null});
}
let opening=false, lastAttempt=0;
export async function openReview(){
 if(opening||Date.now()-lastAttempt<2000)return {result:'busy'};
 opening=true;lastAttempt=Date.now();
 try{
   const url=await installedLink();
   const shell=shellPath();
   if(!url||!shell)return {result:'manual'};
   const {file:opener,system}=shell;
   // The command is constant. This private child receives the validated, encoded URI as data only.
   await exec(opener,['-NoLogo','-NoProfile','-NonInteractive','-WindowStyle','Hidden','-Command',
     'Start-Process -FilePath $env:STATUS_ICON_REVIEW_URI -ErrorAction Stop'],{
       shell:false,windowsHide:true,timeout:2000,maxBuffer:8192,
       env:{SystemRoot:system,WINDIR:system,PATH:path.join(system,'System32'),STATUS_ICON_REVIEW_URI:url}
   });
   return {result:'requested'};
 }catch{return {result:'manual'}}finally{opening=false}
}
