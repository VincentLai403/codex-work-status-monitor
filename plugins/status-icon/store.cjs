'use strict';
// Only identifiers transformed into short, local keys are used in the activity table.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const signals = require('./signals.cjs');
const EVENTS = ['UserPromptSubmit','Stop','Interrupt','SubagentStart','SubagentStop','SessionEnd','PermissionRequest','PreToolUse','PostToolUse'];
const lease = 120 * 60 * 1000;
const hash = id => createHash('sha256').update(id).digest('hex').slice(0,32);
const id = value => typeof value === 'string' && value.length > 0 && value.length <= 512;
function directory() {
  // Codex supplies the same per-plugin directory to the MCP process and plugin hooks.
  const fromHost = [process.env.PLUGIN_DATA,process.env.STATUS_ICON_DATA].find(
    dir => dir && path.isAbsolute(dir) && !dir.includes('$') && !dir.startsWith('\\\\'));
  if (fromHost) return path.join(fromHost, 'state-v1');
  const home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  if (!path.isAbsolute(home)) throw Error('Plugin storage unavailable');
  return path.join(home,'plugins','data','status-icon-gpt-status-local','state-v1');
}
function connect() {
  const { DatabaseSync } = require('node:sqlite');
  const root = directory();
  fs.mkdirSync(root,{recursive:true,mode:0o700});
  const db = new DatabaseSync(path.join(root,'status.sqlite'));
  db.exec('PRAGMA busy_timeout=1350; PRAGMA trusted_schema=OFF;');
  db.exec('CREATE TABLE IF NOT EXISTS tasks(session TEXT, actor TEXT, turn TEXT, t INTEGER, PRIMARY KEY(session,actor));'
    +'CREATE TABLE IF NOT EXISTS waits(session TEXT, actor TEXT, turn TEXT, op TEXT, kind TEXT, t INTEGER, PRIMARY KEY(session,actor,turn,op));'
    +'CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL);');
  return db;
}
function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const value=fn(); db.exec('COMMIT'); return value; }
  catch(e) {db.exec('ROLLBACK');throw e;}
}
function get(db,k) {return db.prepare('SELECT v FROM meta WHERE k=?').get(k)?.v;}
function put(db,k,v) {db.prepare('INSERT OR REPLACE INTO meta(k,v) VALUES(?,?)').run(k,String(v));}
// Only the runner for the current desktop should change the visible fallback.
function rememberActive(db,now){
  const row=signals.active(db,now,lease);
  if(!row)return;
  try{
    const level=JSON.parse(row.v).level;
    if(signals.valid(level)&&get(db,'lastKnownLevel')!==String(level)){
      put(db,'lastKnownLevel',level);
      put(db,'lastSignal',row.v);
    }
  }catch{}
}
// Share a pending lookup with the existing desktop host, never via the activity DB.
// A late or duplicate handoff cannot resurrect a completed turn.
function handoff(id,time,turn,kind){
  if(!signals.threadId(id)||process.platform!=='win32'||process.arch!=='x64')return;
  let box;
  try{
    const api=require('./desktop/window.cjs');
    const job=[id,time,turn];
    if(kind==='questions')job.push(require('./questions.cjs').startOffset(id));
    box=api.liveChannel(api.windowName(directory()),kind);
    box.pending(q=>[...q.filter(x=>x[0]!==id||x[1]>time).slice(-35),job]);
  }catch{/* A missing local display must not block a task. */}
  finally{box?.close()}
}
// PermissionRequest signals a request, not its decision. There is no separate
// resolution hook in this host. Keep pending work separate from task counts.
// Never persist arguments, tool results, permission contents or question text.
const inputTool=/^(?:request_user_input|RequestUserInput|AskUserQuestion)$/i;
const opKey=e=>[e.tool_use_id,e.call_id,e.tool_call_id].find(id);
function observe(db,e,name,session,turn,time){
  const tool=id(e.tool_name)?e.tool_name:'';
  const child=id(e.agent_id)?hash(e.agent_id):'main';
  const match=db.prepare("SELECT actor,turn FROM tasks WHERE session=? AND actor IN (?,'main') AND (turn=? OR turn='' OR ?='') AND t BETWEEN ? AND ? ORDER BY actor=? DESC LIMIT 1")
    .get(session,child,turn,turn,time-lease,time+10000,child);
  if(!match)return false;
  const actor=match.actor, taskTurn=match.turn, kind=tool?hash(tool):'';
  const ref=opKey(e),op=ref?hash(ref):'';
  if(name==='PostToolUse'){
    // Match the exact operation when possible. Only fall back by tool name
    // if a counterpart lacks a call ID. Never drain another turn or session.
    const removed=op&&db.prepare('DELETE FROM waits WHERE session=? AND actor=? AND turn=? AND op=?').run(session,actor,taskTurn,op).changes;
    if(!removed){
      const row=db.prepare("SELECT rowid FROM waits WHERE session=? AND actor=? AND turn=? AND (op LIKE 'anon:%' OR ?='') AND (kind=? OR kind='') ORDER BY kind=? DESC,t,rowid LIMIT 1")
        .get(session,actor,taskTurn,op,kind,kind);
      if(row)db.prepare('DELETE FROM waits WHERE rowid=?').run(row.rowid);
    }
  }else{
    // Some hosts omit the request ID on approvals. Count these independently.
    // A blocking input tool with the same ID is idempotent.
    const key=op||'anon:'+require('node:crypto').randomUUID();
    db.prepare('INSERT OR IGNORE INTO waits VALUES(?,?,?,?,?,?)').run(session,actor,taskTurn,key,kind,time);
  }
  return true;
}
// Cleanup stays inside the same write transaction as the matching event.
function reconcile(db,time){
  db.prepare('DELETE FROM tasks WHERE t<?').run(time-lease);
  db.exec("DELETE FROM meta WHERE k LIKE 'host:%' AND NOT EXISTS(SELECT 1 FROM tasks WHERE 'host:'||session||':'||actor=meta.k)");
  db.exec("DELETE FROM meta WHERE k LIKE 'signal:%' AND NOT EXISTS(SELECT 1 FROM tasks WHERE 'signal:'||session=meta.k)");
  db.exec("DELETE FROM waits WHERE NOT EXISTS(SELECT 1 FROM tasks t WHERE t.session=waits.session AND t.actor=waits.actor AND t.turn=waits.turn)");
  rememberActive(db,time);
}
// A missed Stop can be recovered from a matching local terminal event. A late
// notification must not end a follow-up turn or a still-working child.
function finishTurn(db,session,start,turn,now){
  if(!turn)return false;
  return transaction(db,()=>{
    const gone=db.prepare("DELETE FROM tasks WHERE session=? AND actor='main' AND t=? AND turn=?").run(session,start,turn);
    if(!gone.changes)return false;
    put(db,'last',now);
    reconcile(db,now);
    return true;
  });
}
// Track the exact Codex instance, not the transient shell or the display
// process. Never take process identifiers from hook input or the environment.
function taskHost(){
  if(process.platform==='win32'&&process.arch==='x64'){
    try{return require('./desktop/window.cjs').taskHost()}catch{}
  }
}
function bindHost(db,session,actor,owner){
  const k='host:'+session+':'+actor;
  if(owner)put(db,k,owner);
  else db.prepare('DELETE FROM meta WHERE k=?').run(k);
}
// Check on first observation and periodically thereafter. Probe outside the
// write lock, once per host, then compare the whole task AND owner again.
// A new prompt, subagent, or resumed voice turn may have arrived meanwhile.
function recovery(db,exited){
  let due=0;
  return function sweep(now){
    if(due>now&&due<=now+3000)return;
    due=now+3000;
    const rows=db.prepare("SELECT t.*,m.k,m.v FROM tasks t JOIN meta m ON m.k='host:'||t.session||':'||t.actor").all();
    const hosts=new Map(),stale=[];
    for(const row of rows){
      if(row.t<now-lease){stale.push(row);continue}
      if(!hosts.has(row.v)){
        try{hosts.set(row.v,exited(row.v)===true)}catch{hosts.set(row.v,false)}
      }
      if(hosts.get(row.v))stale.push(row);
    }
    if(!stale.length)return;
    transaction(db,()=>{
      const drop=db.prepare('DELETE FROM tasks WHERE session=? AND actor=? AND turn=? AND t=? AND EXISTS(SELECT 1 FROM meta WHERE k=? AND v=?)');
      let count=0;
      for(const r of stale)count+=drop.run(r.session,r.actor,r.turn,r.t,r.k,r.v).changes;
      if(count){
        put(db,'last',now);
        reconcile(db,now);
      }
    });
  };
}
function record(e, time=Date.now(),resolveHost=taskHost) {
  const name=e?.hook_event_name;
  if (!EVENTS.includes(name) || !id(e.session_id)) return false;
  if(name==='PreToolUse'&&!inputTool.test(e.tool_name))return false;
  const sub = name.startsWith('Subagent');
  if (sub && !id(e.agent_id)) return false;
  const actor = sub ? hash(e.agent_id) : 'main';
  const session=hash(e.session_id);
  const turn=id(e.turn_id)?hash(e.turn_id):'';
  const details=name==='UserPromptSubmit'?signals.sample(e):null;
  const start=name==='UserPromptSubmit'||name==='SubagentStart';
  let owner;
  if(start)try{owner=resolveHost()}catch{/* Still record the task if detection is unavailable. */}
  const db=connect();
  try {
    if(name==='PermissionRequest'||name==='PreToolUse'||name==='PostToolUse'){
      if(name==='PostToolUse'&&!db.prepare('SELECT 1 FROM waits WHERE session=? LIMIT 1').get(session))return true;
      return transaction(db,()=>observe(db,e,name,session,turn,time));
    }
    let continued=false;
    transaction(db,()=>{
      // Realtime follow-ups re-submit the same turn. Keep its original
      // question cursor, lookup job and permission waits intact.
      if(name==='UserPromptSubmit'&&turn&&db.prepare(
        "SELECT 1 FROM tasks WHERE session=? AND actor='main' AND turn=? AND t BETWEEN ? AND ?"
      ).get(session,turn,time-lease,time+10000)){
        bindHost(db,session,actor,owner);
        continued=true;
        return;
      }
      if(name==='SessionEnd') {
        db.prepare('DELETE FROM tasks WHERE session=?').run(session);
      } else if (start) {
        // A fresh submission supersedes any earlier request from this actor.
        db.prepare('DELETE FROM waits WHERE session=? AND actor=?').run(session,actor);
        db.prepare('INSERT OR REPLACE INTO tasks VALUES(?,?,?,?)').run(session,actor,turn,time);
        bindHost(db,session,actor,owner);
        if(details){
          const raw=JSON.stringify(details);
          if(details.level<0&&get(db,'lastKnownLevel')==null){
            // Carry over a valid pre-upgrade level even if the first new task is anonymous.
            try{const last=JSON.parse(get(db,'lastSignal'));if(Number.isInteger(last.level)&&last.level>=0&&last.level<signals.levels.length)put(db,'lastKnownLevel',last.level)}catch{}
          }
          put(db,'signal:'+session,raw);put(db,'lastSignal',raw);
        }
        put(db,'started',time);
      } else if(sub) {
        // Agent completion may belong to a later parent turn.
        db.prepare('DELETE FROM tasks WHERE session=? AND actor=?').run(session,actor);
      } else {
        // A late stop must not cancel a newer prompt or a still-running child.
        db.prepare("DELETE FROM tasks WHERE session=? AND actor=? AND (turn=? OR turn='' OR ?='')").run(session,actor,turn,turn);
      }
      put(db,'last',time);
      reconcile(db,time);
    });
    if(details&&!continued){
      handoff(e.session_id,time,turn,'questions');
      if(details.level<0)handoff(e.session_id,time,turn,'effort');
    }
    return true;
  } finally {db.close();}
}
// The one elected window owner retries every half second only for unresolved turns.
// No inference from the last color. Re-check the exact turn again under a write lock.
function effortRetry(db,box,lookup=signals.readLevel){
  const frame=db.prepare("SELECT m.v FROM tasks t JOIN meta m ON m.k='signal:'||t.session WHERE t.session=? AND t.actor='main' AND t.t=? AND t.turn=?");
  const deadlines=new Map();
  return function retry(now){
    const queue=box.latest();
    if(!Array.isArray(queue)||!queue.length){deadlines.clear();return Infinity}
    let next=Infinity;
    const done=new Set();
    for(const job of queue){
      const key=JSON.stringify(job);
      if(!Array.isArray(job)||!signals.threadId(job[0])||!Number.isSafeInteger(job[1])||typeof job[2]!=='string'){
        done.add(key);continue;
      }
      const [id,start,turn]=job,session=hash(id);
      const unresolved=()=>{
        if(start<now-lease||start>now+10000)return;
        const row=frame.get(session,start,turn);
        if(!row)return;
        const signal=JSON.parse(row.v);
        return signals.valid(signal.level)?undefined:signal;
      };
      if(!unresolved()){done.add(key);continue}
      const due=deadlines.get(key)??start+500;
      if(now<due){next=Math.min(next,due);continue}
      deadlines.set(key,now+500);
      const level=lookup(id);
      if(!signals.valid(level)){next=Math.min(next,now+500);continue}
      transaction(db,()=>{
        const signal=unresolved();
        if(!signal)return;
        const raw=JSON.stringify({...signal,level,levelSource:'thread'});
        put(db,'signal:'+session,raw);
        if(signals.active(db,now,lease)?.session===session){
          put(db,'lastKnownLevel',level);put(db,'lastSignal',raw);
        }
      });
      done.add(key);
    }
    if(done.size){
      for(const key of done)deadlines.delete(key);
      box.pending(q=>q.filter(job=>!done.has(JSON.stringify(job))));
    }
    return next;
  };
}
// A turn context is authoritative for this exact run. A composer selection
// alone can target the next run and must not recolor active work.
function applyTurnLevel(db,session,start,turn,level,now){
  if(!turn||!signals.valid(level)||start<now-lease||start>now+10000)return;
  return transaction(db,()=>{
    const row=db.prepare("SELECT m.v FROM tasks t JOIN meta m ON m.k='signal:'||t.session WHERE t.session=? AND t.actor='main' AND t.t=? AND t.turn=?").get(session,start,turn);
    if(!row)return;
    const signal=JSON.parse(row.v);
    if(signal.level===level&&signal.levelSource==='turn')return;
    const raw=JSON.stringify({...signal,level,levelSource:'turn'});
    put(db,'signal:'+session,raw);
    if(signals.active(db,now,lease)?.session===session){
      put(db,'lastKnownLevel',level);
      put(db,'lastSignal',raw);
    }
  });
}
// Only observe the foreground picker during idle time. Changes target the
// next turn. A late sample cannot overwrite a task already in progress.
function idleSelection(db,open,refresh=()=>{}){
  // An expired row may still be on disk when there has been no subsequent hook.
  // Do not let it block the picker. Also reject newer work during an async read.
  const live=db.prepare('SELECT 1 FROM tasks WHERE t>=? LIMIT 1');
  let due=0,reader=null,epoch=null;
  function pause(){
    const old=reader;reader=null;epoch=null;due=0;
    try{old?.close()}catch{}
  }
  function poll(now,visible){
    if(!visible||live.get(now-lease)){pause();return Infinity}
    const started=get(db,'started');
    if(reader&&epoch!==started)pause();
    if(due>now&&due<=now+5000)return due;
    due=now+500;
    try{
      if(!reader){reader=open();epoch=started}
      if(!reader){due=now+5000;return due}
      const source=reader;
      const ok=source.read(level=>{
        if(source!==reader||!signals.valid(level))return;
        try{
          const raw=JSON.stringify({level,fast:null,levelSource:'selection',fastSource:'unknown'});
          if(raw===get(db,'lastSignal')&&get(db,'lastKnownLevel')===String(level))return;
          const changed=transaction(db,()=>{
            if(live.get(now-lease)||started!==get(db,'started'))return false;
            put(db,'lastKnownLevel',level);
            put(db,'lastSignal',raw);
            return true;
          });
          if(changed)refresh();
        }catch{/* A busy store will be retried on the next tick. */}
      });
      if(!ok){pause();due=now+5000}
    }catch{pause();due=now+5000}
    return due;
  }
  poll.close=pause;
  return poll;
}
function status(db,now=Date.now()) {
  const {total,active}=db.prepare('SELECT COUNT(*) AS total,COUNT(CASE WHEN t<=? THEN 1 END) AS active FROM tasks WHERE t>=?').get(now+10000,now-lease);
  let state = active ? 'working' : (total ? 'unknown' : (get(db,'started') ? 'idle' : 'pending'));
  const last=Number(get(db,'last')||0);
  // The desktop checks throughout every turn, even after reading the effort.
  // Suppress instantly resolved prompts rather than flashing the notice.
  const waiting=active>0&&!!db.prepare('SELECT 1 FROM waits w JOIN tasks t USING(session,actor,turn) WHERE t.t BETWEEN ? AND ? AND w.t BETWEEN t.t AND ? LIMIT 1')
    .get(now-lease,now+10000,now-180);
  return {state,active,last,waiting,signal:signals.current(db,now,lease),started:Number(get(db,'started')||0)};
}
module.exports={recovery,finishTurn,applyTurnLevel,idleSelection,effortRetry,connect,transaction,get,put,status,record,EVENTS,directory,lease};
