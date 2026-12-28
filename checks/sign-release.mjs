// Maintainer-only tool. Never shipped in the end-user plugin or executed by the updater.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {generateKeyPairSync,createPrivateKey,sign} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {assert,real,digest,treeHash,fileName,signedData,authentic,publicKey,compare} from '../plugins/status-icon/auth.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const plugin=path.join(root,'plugins','status-icon');
const [op,keyFolder,source,channel]=process.argv.slice(2);
assert(process.platform==='win32'&&keyFolder&&path.isAbsolute(keyFolder));
const folder=path.resolve(keyFolder);
const external=p=>!path.relative(root,p).startsWith('..'+path.sep)?false:/^[a-z]:\\/i.test(p);
assert(external(folder)&&real(path.dirname(folder))&&!/[\\/]node_modules[\\/]/i.test(folder));
const encrypted=path.join(folder,'publisher.dpapi');
const keyFile=path.join(plugin,'update-key.json');
function protect(data,operation){
 const system=process.env.SystemRoot;
 assert(/^[a-z]:\\Windows$/i.test(system));
 const pw=path.join(system,'System32','WindowsPowerShell','v1.0','powershell.exe');
 assert(real(pw)&&['Protect','Unprotect'].includes(operation));
 // Pipe the binary key directly to Windows. It is never a command argument or a text log.
 const code=[
  "$ErrorActionPreference='Stop'",
  "Add-Type -AssemblyName System.Security",
  "$m=New-Object System.IO.MemoryStream",
  "[Console]::OpenStandardInput().CopyTo($m)",
  "$bytes=$m.ToArray()",
  "$result=[Security.Cryptography.ProtectedData]::"+operation+"($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)",
  "[Console]::OpenStandardOutput().Write($result,0,$result.Length)"
 ].join(';');
 return execFileSync(pw,['-NoProfile','-NonInteractive','-Command',code],{input:data,windowsHide:true,
   env:{SystemRoot:system,WINDIR:system,PATH:path.join(system,'System32'),TEMP:process.env.TEMP,TMP:process.env.TMP},
   maxBuffer:16384,timeout:8000,stdio:['pipe','pipe','ignore']});
}
function unlock(blob){
 const raw=protect(blob,'Unprotect');
 try{return createPrivateKey({key:raw,type:'pkcs8',format:'der'})}finally{raw.fill(0)}
}
if(op==='init'){
 assert(!fs.existsSync(encrypted)&&!fs.existsSync(keyFile));
 if(!fs.existsSync(folder))fs.mkdirSync(folder);
 assert(real(folder)&&!fs.readdirSync(folder).length);
 const pair=generateKeyPairSync('ed25519');
 const secret=pair.privateKey.export({type:'pkcs8',format:'der'});
 let blob;
 try{blob=protect(secret,'Protect')}finally{secret.fill(0)}
 const check=unlock(blob);
 assert(pair.publicKey.equals((await import('node:crypto')).createPublicKey(check)));
 fs.writeFileSync(encrypted,blob,{flag:'wx',mode:0o600});
 const spki=pair.publicKey.export({type:'spki',format:'der'}).toString('base64');
 fs.writeFileSync(keyFile,JSON.stringify({spki})+'\n',{flag:'wx'});
 assert(publicKey().equals(pair.publicKey));
 console.log('Signing identity created and tested with Windows CurrentUser protection.');
}else if(op==='sign'){
 assert(real(encrypted)&&real(folder)&&real(source)&&external(channel)&&real(path.dirname(channel)));
 const v=JSON.parse(fs.readFileSync(path.join(plugin,'plugin.json'),'utf8')).version;
 assert(path.basename(source)===fileName(v));
 assert(path.resolve(channel)!==folder);
 if(!fs.existsSync(channel))fs.mkdirSync(channel);
 assert(real(channel));
 const pointer=path.join(channel,'latest.json');
 if(fs.existsSync(pointer)){
   assert(real(pointer));
   const before=JSON.parse(fs.readFileSync(pointer,'utf8'));
   assert(authentic(before)&&compare(v,before.v)>0);
 }
 const bytes=fs.readFileSync(source);
 const release={v,size:bytes.length,sha:digest(bytes),tree:treeHash(plugin)};
 release.proof=sign(null,signedData(release),unlock(fs.readFileSync(encrypted))).toString('base64');
 assert(authentic(release));
 const zip=path.join(channel,fileName(v));
 assert(!fs.existsSync(zip));
 fs.writeFileSync(zip,bytes,{flag:'wx'});
 assert(digest(fs.readFileSync(zip))===release.sha);
 const stage=path.join(channel,'latest-'+v+'.tmp');
 fs.writeFileSync(stage,JSON.stringify(release)+'\n',{flag:'wx'});
 fs.renameSync(stage,pointer);
 console.log('Verified signed local release',v);
}else throw Error('Use init or sign');
