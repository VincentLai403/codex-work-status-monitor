'use strict';
// Sample hook fields first. The live metadata reader can refine this fallback
// for the same turn. A model preference alone is not a measurement of speed.
const path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const levels=['low','medium','high','xhigh','max','ultra','persistent'];
const rank=x=>levels.indexOf(x);
function speed(x){
 if(x===true||x==='fast'||x==='priority')return true;
 if(x===false||x==='default'||x==='standard'||x==='flex')return false;
 return null;
}
const threadId=x=>typeof x==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x);
const valid=x=>Number.isInteger(x)&&x>=0&&x<levels.length;
function local(home,file,query,timeout=80){
 if(!path.isAbsolute(home)||home.startsWith('\\\\'))return;
 const f=path.join(home,file);
 if(!fs.existsSync(f))return;
 const {DatabaseSync}=require('node:sqlite');
 const db=new DatabaseSync(f,{readOnly:true});
 try{db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout='+timeout+'; PRAGMA trusted_schema=OFF;');return query(db)}
 finally{db.close()}
}
function sample(e){
 let level=rank(e.reasoning_effort??e.settings?.reasoning_effort),fast=speed(e.service_tier)??speed(e.fast_mode)??speed(e.settings?.service_tier)??speed(e.settings?.fast_mode);
 let levelSource=level>=0?'event':'unknown',fastSource=fast===null?'unknown':'event';
 const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex');
 if((level<0||fast===null)&&threadId(e.session_id)){
   try{
     const thread=local(home,'state_5.sqlite',d=>d.prepare('SELECT reasoning_effort,model FROM threads WHERE id=?').get(e.session_id));
     if(level<0&&rank(thread?.reasoning_effort)>=0){level=rank(thread.reasoning_effort);levelSource='thread'}
     if(fast===null&&typeof thread?.model==='string'){
       const rows=local(home,'.codex-global-state.sqlite',d=>d.prepare(
         "SELECT DISTINCT j.value AS tier FROM settings AS s,json_each(s.value) AS j WHERE s.key='composer-speed-by-model-v1' AND json_valid(j.key) AND json_extract(j.key,'$[#-1]')=? AND json_extract(j.key,'$[4]')='local' LIMIT 2"
       ).all(thread.model));
       if(rows?.length===1){fast=speed(rows[0].tier);if(fast!==null)fastSource='preference'}
     }
   }catch{/* Absent or changed host format never blocks the hook. */}
 }
 return {level,fast,levelSource,fastSource};
}
// Retrying must never read other conversations or slow down the desktop animation.
function readLevel(id){
 if(!threadId(id))return -1;
 try{
   const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex');
   return rank(local(home,'state_5.sqlite',d=>d.prepare(
     'SELECT reasoning_effort FROM threads WHERE id=?').get(id)?.reasoning_effort,0));
 }catch{return -1}
}
function active(db,now,lease){
 return db.prepare("SELECT t.session,m.v FROM tasks t JOIN meta m ON m.k='signal:'||t.session WHERE t.t BETWEEN ? AND ? ORDER BY (t.actor='main') DESC,t.t DESC,t.rowid DESC LIMIT 1").get(now-lease,now+10000);
}
function current(db,now,lease){
 const row=active(db,now,lease);
 const raw=row?.v||db.prepare("SELECT v FROM meta WHERE k='lastSignal'").get()?.v;
 let signal={level:-1,fast:null,levelSource:'unknown',fastSource:'unknown'};
 try{if(raw)signal=JSON.parse(raw)||signal}catch{}
 if(!row||!valid(signal.level)){
   const last=db.prepare("SELECT v FROM meta WHERE k='lastKnownLevel'").get()?.v;
   // Keep presentation distinct from measurement. Never inherit speed.
   if(!valid(signal.level)){signal.level=-1;signal.levelSource='unknown'}
   if(last && valid(+last)){
     if(row)signal.displayLevel=+last;
     else if(signal.level!==+last){signal.level=+last;signal.levelSource='lastKnown'}
   }
 }
 return {...signal,current:!!row};
}
module.exports={speed,sample,current,active,levels,readLevel,valid,threadId};
