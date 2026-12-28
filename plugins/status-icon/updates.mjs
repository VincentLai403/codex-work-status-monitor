// The sole release source is fixed in the signed distribution.
import {readRelease,readPackage} from './github.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomBytes} from 'node:crypto';
import {installation} from './review.mjs';
import {files,treeHash,authentic,publicKey,compare,assert,real,digest,tag} from './auth.mjs';
import store from './store.cjs';
const run=promisify(execFile),{join,resolve,dirname,basename}=path;
const current=dirname(fileURLToPath(import.meta.url)),plugin='status-icon',market='gpt-status-local',key=plugin+'@'+market;
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const version=json(join(current,'plugin.json')).version;
const home=resolve(current,'../../../../..');
export const installedCopy=process.platform==='win32'&&join(home,'plugins','cache',market,plugin,version)===current;
const cache=dirname(current);
const trustedKey=publicKey();
const marker=installedCopy?join(store.directory(),'running-release-v1.json'):null;
const sourcePaths=[ '.agents/plugins/marketplace.json','README.md','LICENSE','ARTWORK.md','CHANGELOG.md',
 'docs/USAGE.md','docs/DEVELOPMENT.md','docs/demo.gif',...files(current).map(f=>'plugins/status-icon/'+f)].sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const local=p=>typeof p==='string'&&/^[a-z]:\\/i.test(p)&&resolve(p)===p&&real(p);
function receipt(file){
 assert(real(file)&&fs.statSync(file).isFile()&&fs.statSync(file).size<=1536);
 const r=json(file);assert(authentic(r,trustedKey));return r;
}
async function codex(c,...args){
 const {stdout}=await run(c.bin,['plugin',...args,'--json'],{cwd:home,env:c.env,timeout:12000,maxBuffer:524288,windowsHide:true,shell:false});
 return JSON.parse(stdout);
}
async function registered(c){
 const matches=(await codex(c,'marketplace','list')).marketplaces.filter(m=>m.name===market);
 assert(matches.length===1&&local(matches[0].root));
 return matches[0].root;
}
async function installed(c){
 const rows=(await codex(c,'list','-m',market)).installed.filter(p=>p.pluginId===key);
 assert(rows.length===1&&rows[0].enabled&&rows[0].installed&&tag.test(rows[0].version));
 return rows[0].version;
}
async function context(){
 const info=await installation();
 assert(installedCopy&&info&&info.root===home&&local(home));
 const env={...process.env,CODEX_HOME:home,STATUS_ICON_NO_WINDOW:'1'};
 const c={bin:info.exe,env};
 const source=await registered(c),parent=dirname(source);
 assert(source!==parent&&local(parent)&&source!==home&&!source.toLowerCase().includes('\\.git\\'));
 return {...c,source,parent};
}
function sameManifest(root,v){
 const spec=json(join(root,'.agents/plugins/marketplace.json'));
 assert(spec.name===market&&spec.plugins.length===1);
 const entry=spec.plugins[0];
 assert(entry.name===plugin&&entry.source.source==='local'&&entry.source.path==='./plugins/status-icon');
 for(const rel of ['plugin.json','.codex-plugin/plugin.json']){
   const manifest=json(join(root,'plugins',plugin,rel));
   assert(manifest.name===plugin&&manifest.version===v);
 }
}
function pristine(c){
 // Do not walk unknown repositories or replace an editable source tree.
 const parents=new Set(['.agents','.agents/plugins','plugins','docs','']);
 for(const part of parents){
   const dir=join(c.source,part);assert(real(dir));
   const allowed=[...new Set(sourcePaths.filter(p=>!part||p.startsWith(part+'/')).map(n=>n.slice(part.length+(part?1:0)).split('/')[0]))].sort();
   assert(same(fs.readdirSync(dir).sort(),allowed));
 }
 assert(same(files(c.source),sourcePaths));
 sameManifest(c.source,version);
 assert(treeHash(join(c.source,'plugins',plugin))===treeHash(current));
}
// Application code, UI and hook definitions travel in signed releases.
// Codex alone decides if the new hooks require approval.
export const panelFiles=['ui/panel.tpl','ui/style.css','ui/gif.js','ui/motion.js','ui/app.js','assets/icon.svg'];
export function panelRevision(rows){
 const entries=new Map(rows);
 return digest(JSON.stringify(panelFiles.map(n=>[n,entries.get(n)])));
}
export const viewRevision=panelRevision(panelFiles.map(n=>[n,digest(fs.readFileSync(join(current,n)))]));
// Fixed, app-only response. The client verifies the signed tree a second time
// before using any bytes. This never accepts a path, command or remote URL.
export function installedPanel(){
 assert(installedCopy&&local(current));
 const manifest=receipt(marker);
 assert(manifest.v===version);
 const assets={},rows=files(current).map(n=>{
   const data=fs.readFileSync(join(current,n));
   if(panelFiles.includes(n))assets[n]=data.toString('utf8');
   return [n,digest(data)];
 });
 assert(digest(JSON.stringify(rows))===manifest.tree&&panelRevision(rows)===viewRevision);
 return {manifest,rows,assets};
}
// Immutable entrypoint for the lifetime of this distribution. Signed code
// behind the entrypoint is loaded only after the local install and validation.
// Hook files are never run by the updater. Codex discovers and reviews them.
const hostFiles=['.mcp.json','mcp.json','server.mjs','update-key.json'];
function fingerprint(root){
 return digest(JSON.stringify(hostFiles.map(n=>[n,digest(fs.readFileSync(join(root,n)))])));
}
const contract=installedCopy?fingerprint(current):null;
function verifyTree(r){
 assert(authentic(r,trustedKey)&&compare(r.v,version)>0);
 const folder=join(cache,r.v);assert(local(folder)&&treeHash(folder)===r.tree);
 return folder;
}
let seen='';
export function pendingRuntime(){
 if(!marker)return null;
 const meta=fs.statSync(marker,{throwIfNoEntry:false});
 if(!meta)return null;
 const stamp=meta.mtimeMs+'-'+meta.size;
 if(stamp===seen)return null;
 const r=receipt(marker);
 if(compare(r.v,version)<=0){seen=stamp;return null}
 const folder=verifyTree(r);
 if(fingerprint(folder)!==contract){seen=stamp;return null}
 return {folder,stamp,version:r.v};
}
export function loaded(stamp){seen=stamp}
// A stale receipt from a previous upgrade must not undo a later manual rollback.
export async function confirmRuntime(update){
 const c=await context();
 if(await installed(c)!==update.version)return false;
 const r=receipt(marker);
 return r.v===update.version&&verifyTree(r)===update.folder;
}
// Extract only exact existing file names. Signed packages with unexpected files fail closed.
// Use the Windows archive reader and stream each regular entry to a new file without overwrite.
const extractScript=[
 "$ErrorActionPreference='Stop'",
 "Add-Type -AssemblyName System.IO.Compression.FileSystem",
 "$allowed=[IO.File]::ReadAllLines($env:STATUS_LIST)",
 "$out=[IO.Path]::GetFullPath($env:STATUS_STAGE)+'\\'",
 "$zip=[IO.Compression.ZipFile]::OpenRead($env:STATUS_ZIP)",
 "try {",
 " if ($zip.Entries.Count -ne $allowed.Count) {throw 'count'}",
 " $total=0L",
 " foreach ($e in $zip.Entries) {",
 "  if (($allowed -cnotcontains $e.FullName) -or ($e.FullName -cnotmatch '^[a-zA-Z0-9._/-]+$')) {throw 'name'}",
 "  if ($e.FullName.Split('/') -contains '..' -or $e.FullName.StartsWith('/')) { throw 'path' }",
 "  $kind=($e.ExternalAttributes -shr 16) -band 61440",
 "  if (($kind -ne 0 -and $kind -ne 32768) -or ($e.ExternalAttributes -band 1024)) {throw 'link'}",
 "  $total+=$e.Length",
 "  if ($total -gt 25165824 -or $e.Length -gt 8388608) {throw 'size'}",
 "  $dest=[IO.Path]::GetFullPath([IO.Path]::Combine($out,$e.FullName))",
 "  if (!$dest.StartsWith($out,[StringComparison]::OrdinalIgnoreCase)) {throw 'scope'}",
 "  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dest))",
 "  $inputStream=$e.Open()",
 "  try { $outputStream=[IO.File]::Open($dest,[IO.FileMode]::CreateNew); try {",
 "    $buf=New-Object byte[] 65536; $written=0L",
 "    while (($n=$inputStream.Read($buf,0,$buf.Length)) -gt 0){$written+=$n;if ($written -gt $e.Length){throw 'bytes'};$outputStream.Write($buf,0,$n)}",
 "    if ($written -ne $e.Length) {throw 'length'}",
 "  } finally {$outputStream.Dispose()} } finally {$inputStream.Dispose()}",
 " }",
 "} finally {$zip.Dispose()}"
].join('\n');
async function unpack(c,dir,bytes,v){
 const stage=join(dir,'stage'),list=join(dir,'list.txt'),zip=join(dir,'package.zip');
 const allowed=sourcePaths;

 fs.mkdirSync(stage);fs.writeFileSync(list,allowed.join('\n'),{flag:'wx'});fs.writeFileSync(zip,bytes,{flag:'wx'});
 const system=process.env.SystemRoot||process.env.WINDIR;
 assert(/^[a-z]:\\Windows$/i.test(system));
 const pw=join(system,'System32','WindowsPowerShell','v1.0','powershell.exe');
 assert(real(pw));
 await run(pw,['-NoLogo','-NoProfile','-NonInteractive','-Command',extractScript],{
   cwd:dir,timeout:9500,windowsHide:true,shell:false,maxBuffer:32768,
   env:{...c.env,STATUS_STAGE:stage,STATUS_LIST:list,STATUS_ZIP:zip,PATH:join(system,'System32'),PSModulePath:join(path.dirname(pw),'Modules')}
 });
 assert(JSON.stringify(files(stage))===JSON.stringify(allowed));sameManifest(stage,v);
 return stage;
}

async function activate(c,v,tree){
 assert(await registered(c)===c.source);
 const r=await codex(c,'add',key);
 assert(r.version===v&&r.pluginId===key&&await installed(c)===v&&treeHash(join(cache,v))===tree);
}
function move(c,tx,from,to){
 assert([from,to].every(p=>resolve(p)===p&&(p===c.source||dirname(p)===tx)));
 assert(real(c.parent)&&real(tx)&&dirname(tx)===c.parent&&real(from)&&!fs.existsSync(to));
 fs.renameSync(from,to);
}
async function deploy(c,tx,stage,r,prepare){
 assert(await registered(c)===c.source&&await installed(c)===version);
 pristine(c);
 const old=treeHash(current),backup=join(tx,'before');
 // Unsupported host transports are not valid in-app releases.
 if(!prepare||fingerprint(join(stage,'plugins',plugin))!==contract)return {state:'host',version:r.v};
 const markerTemp=marker+'.'+randomBytes(8).toString('hex')+'.tmp';
 move(c,tx,c.source,backup);
 try{
   move(c,tx,stage,c.source);
   await activate(c,r.v,r.tree);
   const folder=verifyTree(r);
   assert(fingerprint(folder)===contract);
   const apply=await prepare(folder,r.v);
   // No new permission or executable from the browser. Other instances independently
   // verify this signed receipt and the installed directory before switching.
   assert(real(dirname(marker)));
   fs.writeFileSync(markerTemp,JSON.stringify(r),{flag:'wx'});
   try{fs.renameSync(markerTemp,marker)}finally{try{fs.unlinkSync(markerTemp)}catch{}}
   apply();
   return {state:'updated',version:r.v};
 }catch{
   try{
     if(fs.existsSync(c.source))move(c,tx,c.source,join(tx,'failed'));
     move(c,tx,backup,c.source);
     await activate(c,version,old);
     return {state:'restored',version};
   }catch{return {state:'recovery',version}}
 }
}
let busy=false,offer=null;
export async function checkUpdate(){
 if(busy)return {state:'busy'};
 busy=true;
 try{
   if(!installedCopy)return {state:'unconfigured'};
   const c=await context();
   const active=await installed(c);
   if(active!==version)return {state:'switchPending',version:active};
   let r;
   try{r=await readRelease()}catch(e){offer=null;return {state:e.kind==='invalid'?'invalid':'offline'}}
   if(!r){offer=null;return {state:'unpublished'}}
   if(compare(r.v,version)<=0){offer=null;return {state:'current',version}}
   try{pristine(c)}catch{return {state:'manual'}}
   if(!offer||offer.proof!==r.proof||offer.expires<=Date.now()){
     offer={proof:r.proof,expires:Date.now()+12*3600000,id:randomBytes(20).toString('hex')};
   }
   return {state:'available',version:r.v,id:offer.id};
 }catch{offer=null;return {state:'offline'}}
 finally{busy=false}
}
export async function installUpdate(id,prepare){
 if(busy)return {state:'busy'};
 if(!offer||id!==offer.id||offer.expires<=Date.now())return {state:'stale'};
 const selected=offer;offer=null;busy=true;
 let lock,fd;
 try{
   const c=await context();lock=join(dirname(marker),'install.lock');
   assert(real(dirname(marker)));
   try{fd=fs.openSync(lock,'wx')}
   catch(e){
     if(e.code!=='EEXIST')return {state:'failed'};
     try{
       if(!real(lock)||!fs.statSync(lock).isFile()||fs.statSync(lock).size>12)return {state:'recovery'};
       const pid=Number(fs.readFileSync(lock,'utf8'));
       if(!Number.isSafeInteger(pid)||pid<=0)return {state:'busy'};
       process.kill(pid,0); // Liveness probe only. Never terminate another process.
       return {state:'busy'};
     }catch{return {state:'recovery'}}
   }
   fs.writeFileSync(fd,String(process.pid));
   if(await installed(c)!==version)return {state:'stale'};
   let r;
   try{r=await readRelease()}catch(e){return {state:e.kind==='invalid'?'invalid':'offline'}}
   if(!r||r.proof!==selected.proof||compare(r.v,version)<=0)return {state:'stale'};
   try{pristine(c)}catch{return {state:'manual'}}
   let bytes;
   try{bytes=await readPackage(r)}catch(e){return {state:e.kind==='invalid'?'invalid':e.kind==='missing'?'missing':'offline'}}
   const tx=fs.mkdtempSync(join(c.parent,'.status-icon-'+version+'-'));
   assert(local(tx)&&dirname(tx)===c.parent);
   let stage;
   try{
     stage=await unpack(c,tx,bytes,r.v);
     assert(treeHash(join(stage,'plugins',plugin))===r.tree);
   }catch{return {state:'invalid'}}
   finally{
     // Keep the original installation and all recovery folders, not a second copy of the archive.
     for(const name of ['list.txt','package.zip']){
       try{if(real(tx)&&dirname(tx)===c.parent)fs.unlinkSync(join(tx,name))}catch{}
     }
   }
   const result=await deploy(c,tx,stage,r,prepare);
   if(result.state==='host'){
     // This isolated transaction still contains only our extracted copy.
     try{
       if(dirname(tx)===c.parent&&local(tx)&&local(stage)&&dirname(stage)===tx&&
          basename(tx).startsWith('.status-icon-'+version+'-')&&same(files(stage),sourcePaths)){
         for(const file of sourcePaths)fs.unlinkSync(join(stage,file));
         const dirs=new Set();
         for(const file of sourcePaths){
           for(let dir=dirname(join(stage,file));dir!==stage;dir=dirname(dir))dirs.add(dir);
         }
         for(const dir of [...dirs].sort((a,b)=>b.length-a.length))fs.rmdirSync(dir);
         fs.rmdirSync(stage);fs.rmdirSync(tx);
       }
     }catch{} // Never remove anything outside the known files.
   }
   return result;
 }catch{return {state:'failed'}}
 finally{
   busy=false;
   if(fd!==undefined){try{fs.closeSync(fd);fs.unlinkSync(lock)}catch{}}
 }
}
