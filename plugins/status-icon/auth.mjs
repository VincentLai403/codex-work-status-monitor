// Only the public verification key travels with the plugin.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,createPublicKey,verify} from 'node:crypto';
const {join,resolve}=path;
export const repository='VincentLai403/codex-work-status-monitor';
export const policy='status-icon/windows-x64/github/1/'+repository;
export const tag=/^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/;
export const digest=buf=>createHash('sha256').update(buf).digest('hex');
export const assert=ok=>{if(!ok)throw Error('update rejected')};
export const real=file=>fs.realpathSync.native(file).toLowerCase()===resolve(file).toLowerCase();
export function files(root,prefix='',paths=[]){
 assert(real(root));
 for(const x of fs.readdirSync(join(root,prefix),{withFileTypes:true})){
  const name=prefix+x.name;
  assert(!x.isSymbolicLink()&&real(join(root,name)));
  if(x.isDirectory())files(root,name+'/',paths);
  else{assert(x.isFile());paths.push(name)}
  assert(paths.length<=128);
 }
 return paths.sort();
}
export function treeHash(root){
 return digest(JSON.stringify(files(root).map(n=>[n,digest(fs.readFileSync(join(root,n)))])));
}
export function compare(a,b){
 assert(tag.test(a)&&tag.test(b));
 const x=a.split('.').map(Number),y=b.split('.').map(Number);
 return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];
}
export const fileName=v=>'codex-status-monitor-'+v+'-windows-x64.zip';
export function signedData(r){
 const {v,sha,tree,size}=r;
 assert(typeof v==='string'&&tag.test(v)&&typeof sha==='string'&&typeof tree==='string'&&
   [tree,sha].every(s=>/^[0-9a-f]{64}$/.test(s))&&Number.isSafeInteger(size)&&size>0&&size<=16*1024*1024);
 return Buffer.from([policy,v,fileName(v),size,sha,tree,''].join('\n'));
}
export function publicKey(){
 const data=JSON.parse(fs.readFileSync(new URL('update-key.json',import.meta.url),'utf8'));
 const key=createPublicKey({key:Buffer.from(data.spki,'base64'),format:'der',type:'spki'});
 assert(key.asymmetricKeyType==='ed25519');
 return key;
}
export function authentic(r,key=publicKey()){
 try{
  if(!r||Object.keys(r).sort().join(',')!=='proof,sha,size,tree,v'||typeof r.proof!=='string')return false;
  const sig=Buffer.from(r.proof,'base64');
  return sig.length===64&&sig.toString('base64')===r.proof&&verify(null,signedData(r),key,sig);
 }catch{return false}
}
