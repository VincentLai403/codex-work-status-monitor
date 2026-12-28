// Stable stdio entrypoint. In-app updates keep the same tools and permissions.
// Codex reads the registered hooks and retains sole control over their trust.
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createInterface} from 'node:readline';
import {installedCopy,pendingRuntime,loaded,confirmRuntime} from './updates.mjs';
import * as boot from './runtime.mjs';
let active=boot,started=false,closed=false,transition=null,inFlight=0,retired=[];
function release(){
 if(!inFlight)for(const old of retired.splice(0))old.dispose();
}
async function prepare(dir,v){
 if(active.version===v)return ()=>{};
 if(!active.canSwitch())throw Error('transfer pending');
 const next=await import(pathToFileURL(join(dir,'runtime.mjs')).href);
 if(closed||next.version!==v)throw Error('invalid release');
 const before=active.handle('tools/list',{}).tools,after=next.handle('tools/list',{}).tools;
 const traits=tools=>tools.map(({name,inputSchema,outputSchema,annotations,_meta})=>
   ({name,inputSchema,outputSchema,annotations,visibility:_meta?.ui?.visibility}));
 if(JSON.stringify(traits(before))!==JSON.stringify(traits(after)))throw Error('contract');
 next.selfCheck();
 if(!active.canSwitch())throw Error('transfer pending');
 return ()=>{
   const previous=active;
   active=next;
   previous.stop();
   if(started&&!closed)active.start();
   retired.push(previous);release();
 };
}
function follow(){
 if(!installedCopy||closed||inFlight||!active.canSwitch())return;
 if(transition)return transition;
 let update;
 try{update=pendingRuntime()}catch{return}
 if(!update)return;
 if(update.version===active.version){loaded(update.stamp);return}
 transition=confirmRuntime(update).then(async valid=>{
   if(!valid){loaded(update.stamp);return}
   if(closed||!active.canSwitch())return;
   const swap=await prepare(update.folder,update.version);
   if(!closed){swap();loaded(update.stamp)}
 }).catch(()=>{}).finally(()=>{transition=null});
 return transition;
}
if(installedCopy)setInterval(follow,1500).unref();
const send=message=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...message})+'\n');
const input=createInterface({input:process.stdin,crlfDelay:Infinity});
input.on('line',async line=>{
 let req;
 try{req=JSON.parse(line)}catch{return send({id:null,error:{code:-32700,message:'Parse error'}})}
 if(!req||req.jsonrpc!=='2.0'||typeof req.method!=='string')return send({id:req?.id??null,error:{code:-32600,message:'Invalid request'}});
 await follow();
 if(req.method==='notifications/initialized'){started=true;active.start()}
 if(!Object.hasOwn(req,'id'))return;
 const {id}=req;
 inFlight++;
 try{send({id,result:await active.handle(req.method,req.params??{},prepare)})}
 catch(e){send({id,error:Number.isInteger(e?.code)?e:{code:-32603,message:'Internal error'}})}
 finally{inFlight--;release()}
});
function end(){if(!closed){closed=true;active.stop();active.dispose();release()}}
input.on('close',end);
process.once('exit',end);
