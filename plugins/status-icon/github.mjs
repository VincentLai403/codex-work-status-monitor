// Fixed, credential-free GitHub Release downloads. Only the signed release supplies the version.
import https from 'node:https';
import {readFileSync} from 'node:fs';
import {authentic,compare,digest,fileName,repository,tag} from './auth.mjs';
import storage from './store.cjs';
const version=JSON.parse(readFileSync(new URL('plugin.json',import.meta.url),'utf8')).version;
const path='/'+repository+'/releases/';
const github='https://github.com';
const distributionHosts=new Set(['release-assets.githubusercontent.com','objects.githubusercontent.com','github-releases.githubusercontent.com']);
function problem(kind){
 const error=new Error('Release check failed');
 error.kind=kind;
 return error;
}
const requireValid=pass=>{if(!pass)throw problem('invalid')};
function remotePath(v,name){
 requireValid(tag.test(v));
 return path+'download/v'+v+'/'+name;
}
async function request(url,limit,signal){
 return new Promise((resolve,reject)=>{
   const req=https.get(url,{
     agent:false,signal,rejectUnauthorized:true,
     headers:{'User-Agent':'Codex-Status-Monitor','Accept':'application/octet-stream','Accept-Encoding':'identity'}
   },res=>{
     res.once('error',reject);
     const status=res.statusCode,headers=res.headers;
     if(status!==200){
       res.destroy();
       if([301,302,303,307,308].includes(status)&&headers.location)return resolve({location:headers.location});
       return reject(problem(status===404?'missing':'offline'));
     }
     if(headers['content-length']!==undefined&&(!/^\d+$/.test(headers['content-length'])||Number(headers['content-length'])>limit)){
       res.destroy();return reject(problem('invalid'));
     }
     const parts=[];let length=0;
     res.on('data',chunk=>{
       length+=chunk.length;
       if(length>limit){res.destroy();reject(problem('invalid'));return}
       parts.push(chunk);
     });
     res.on('aborted',()=>reject(problem('offline')));
     res.on('end',()=>{
       if(!res.complete||!length)return reject(problem('invalid'));
       resolve({bytes:Buffer.concat(parts,length)});
     });
   });
   req.once('error',reject);
 });
}
async function download(name,v,limit,timeout){
 const signal=AbortSignal.timeout(timeout);
 const initial=v?remotePath(v,name):path+'latest/download/latest.json';
 let url=new URL(github+initial),resolved=v;
 for(let n=0;n<6;n++){
   const result=await request(url,limit,signal);
   if(result.bytes)return {bytes:result.bytes,resolved};
   let next;
   try{next=new URL(result.location,url)}catch{throw problem('invalid')}
   requireValid(next.protocol==='https:'&&!next.port&&!next.username&&!next.password&&!next.hash);
   if(next.origin===github){
     requireValid(url.origin===github&&!next.search);
     const match=/\/releases\/download\/v([0-9.]+)\//.exec(next.pathname);
     requireValid(match&&tag.test(match[1])&&(!resolved||resolved===match[1]));
     resolved=match[1];
     requireValid(next.pathname===remotePath(resolved,name));
   }else requireValid(distributionHosts.has(next.hostname));
   url=next;
 }
 throw problem('invalid');
}
let checking;
async function fetchRelease(){
 try{
   const {bytes,resolved}=await download('latest.json',null,1536,10500);
   let r;
   try{r=JSON.parse(bytes.toString('utf8'))}catch{throw problem('invalid')}
   requireValid(authentic(r)&&(!resolved||resolved===r.v));
   return r;
 }catch(error){
   if(error.kind==='missing')return null;
   throw error;
 }
}
export function readRelease(){
 return checking??=fetchRelease().finally(()=>{checking=null});
}
export async function readPackage(r){
 requireValid(authentic(r)&&compare(r.v,version)>0);
 const {bytes}=await download(fileName(r.v),r.v,r.size,45000);
 requireValid(bytes.length===r.size&&digest(bytes)===r.sha);
 return bytes;
}

// Only the process holding the desktop window lease starts this timer.
// No query on the drawing path, no separate service or scheduled task.
const hour=3600*1000,interval=6*hour;
export function watchReleases(db,clock=Date.now){
 const slot='github-check-v1',shown='github-notice-v1';
 let stopped=false,alarm,candidate='',until=0;
 const now=()=>clock();
 function schedule(delay){
   if(!stopped)alarm=setTimeout(check,delay).unref();
 }
 function accept(data){
   if(!data||!authentic(data)||compare(data.v,version)<=0){candidate='';return}
   candidate=data.v;
 }
 async function check(){
   let delay=interval;
   try{
     const data=await readRelease();
     if(stopped)return;
     accept(data);
     storage.put(db,slot,JSON.stringify({at:now(),data}));
   }catch{delay=hour}
   schedule(delay);
 }
 let wait=12000;
 try{
   const previous=JSON.parse(storage.get(db,slot)||'null');
   const age=now()-previous?.at;
   if(Number.isFinite(age)&&age>=0&&age<interval&&(!previous.data||authentic(previous.data))){
     accept(previous.data);wait=interval-age;
   }
 }catch{}
 schedule(wait);
 return {
   visible(ready){
     if(stopped||!candidate||!ready)return false;
     if(!until){
       try{
         if(storage.get(db,shown)===candidate){candidate='';return false}
         storage.put(db,shown,candidate);
       }catch{return false}
       until=now()+30000;
     }
     if(now()>=until){candidate='';until=0;return false}
     return true;
   },
   close(){stopped=true;clearTimeout(alarm)}
 };
}
