'use strict';
// Match only the host's envelope and opaque correlation ID. Never parse message
// bodies, tool arguments, choice labels, answers, or other tool output.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {threadId,levels}=require('./signals.cjs');
const {createHash}=require('node:crypto');
// Match only the fixed envelope at the front. Never parse the result text.
const terminal=/^\{"timestamp":"[^"]{10,45}",(?:"ordinal":\d+,)?"type":"event_msg","payload":\{"type":"(?:task_complete|turn_aborted)","turn_id":"([A-Za-z0-9_-]{1,160})"[,}]/;
function endsTurn(line,turn){
  const id=terminal.exec(line.toString('utf8',0,Math.min(370,line.length)))?.[1];
  return !!id&&createHash('sha256').update(id).digest('hex').slice(0,32)===turn;
}
const turnPrefix=/^\{"timestamp":"[^"]{10,45}",(?:"ordinal":\d+,)?"type":"turn_context","payload":\{/;
function turnLevel(line,turn){
  if(!turn||line.length>32768||!turnPrefix.test(line.toString('utf8',0,150)))return -1;
  try{
    const {turn_id,effort}=JSON.parse(line).payload;
    if(typeof turn_id==='string'&&turn_id.length<=512&&createHash('sha256').update(turn_id).digest('hex').slice(0,32)===turn)
      return levels.indexOf(effort);
  }catch{}
  return -1;
}
// The current turn header can precede UserPromptSubmit. Inspect only the
// bounded tail for a matching header. Never replay any question before offset.
function firstLevel(file,offset,turn){
  if(!turn||offset<=0)return -1;
  const size=Math.min(65536,offset),buf=Buffer.alloc(size);
  let fd;
  try{
    fd=fs.openSync(file,'r');
    const length=fs.readSync(fd,buf,0,size,offset-size);
    let end=buf.lastIndexOf(10,length-1);
    while(end>0){
      const at=buf.lastIndexOf(10,end-1)+1;
      const level=turnLevel(buf.subarray(at,end),turn);
      if(level>=0)return level;
      end=at-1;
    }
  }catch{}finally{buf.fill(0);if(fd!==undefined)fs.closeSync(fd)}
  return -1;
}

const prefix=/^\{"timestamp":"[^"]{10,45}",(?:"ordinal":\d+,)?"type":"response_item","payload":\{"type":"(function_call|function_call_output|message)"/;
const tag=Buffer.from('"name":"request_user_input_async"');
const reply=Buffer.from('<send_user_message_question_reply>');
function feed(chunk,state){
  const head=chunk.toString('utf8',0,Math.min(340,chunk.length));
  const match=prefix.exec(head);
  if(!match)return;
  if(match[1]==='message'){
    if(!state.keys.size||!head.includes('"role":"user"')||!/"text":"(?:\\n| )*<send_user_message_question_reply>/.test(head))return;
    const pos=chunk.indexOf(reply);
    if(pos<0)return;
    const q=Buffer.from(JSON.stringify('"questionItemId":"[\\"request_user_input_async\\",\\"').slice(1,-1));
    let at=pos;
    while((at=chunk.indexOf(q,at))!==-1){
      at+=q.length;
      const end=chunk.indexOf(92,at);
      if(end>at&&end-at<=160)state.keys.delete(chunk.toString('ascii',at,end));
    }
    return;
  }
  if(match[1]==='function_call'){
    if(!chunk.includes(tag))return;
    const token=Buffer.from('"call_id":"'),pos=chunk.indexOf(token);
    if(pos<0)return;
    const at=pos+token.length,end=chunk.indexOf(34,at);
    if(end-at<4||end-at>160)return;
    const key=chunk.toString('ascii',at,end);
    if(/^[A-Za-z0-9_-]+$/.test(key)&&!state.keys.has(key)&&state.keys.size<32)state.keys.set(key,false);
    return;
  }
  if(!state.keys.size)return;
  for(const key of state.keys.keys()){
    if(!chunk.includes('"call_id":"'+key+'"'))continue;
    if(chunk.includes('\\"accepted\\":true')||chunk.includes('\\"accepted\\": true'))state.keys.set(key,true);
    else state.keys.delete(key);
  }
}
function locate(sid,home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')){
  if(!threadId(sid)||!path.isAbsolute(home)||home.startsWith('\\\\'))return;
  const db=new DatabaseSync(path.join(home,'state_5.sqlite'),{readOnly:true});
  let file;
  try{
    db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF;PRAGMA busy_timeout=0;');
    file=db.prepare('SELECT rollout_path FROM threads WHERE id=?').get(sid)?.rollout_path;
  }finally{db.close()}
  if(process.platform==='win32'&&/^\\\\\?\\[a-z]:\\/i.test(file))file=file.slice(4);
  if(!file||!path.isAbsolute(file)||file.startsWith('\\\\'))return;
  const local=fs.realpathSync.native(home),sessions=path.join(local,'sessions'),resolved=fs.realpathSync.native(file);
  if(!resolved.startsWith(sessions+path.sep)||!path.basename(resolved).endsWith(sid+'.jsonl'))return;
  return resolved;
}
function startOffset(sid){
  try{const file=locate(sid);if(file)return fs.statSync(file).size}catch{}
  return null;
}
function openStream(sid,home,offset,turn){
  const resolved=locate(sid,home);
  if(!resolved)return;
  const state={keys:new Map()},max=256*1024;
  let cursor=fs.statSync(resolved).size,partial=Buffer.alloc(0),skip=false,largeEnd=false;
  if(Number.isSafeInteger(offset)&&offset>=0&&offset<=cursor&&cursor-offset<=4*1024*1024)cursor=offset;
  let measured=firstLevel(resolved,cursor,turn),finished=false;
  function read(){
    let fd;
    try{
      const size=fs.statSync(resolved).size;
      if(size<cursor){cursor=size;state.keys.clear();partial.fill(0);partial=Buffer.alloc(0);skip=largeEnd=false}
      if(size>cursor){
        if(fs.realpathSync.native(resolved)!==resolved)return false;
        fd=fs.openSync(resolved,'r');
        const buf=Buffer.alloc(Math.min(max*4,size-cursor));
        const length=fs.readSync(fd,buf,0,buf.length,cursor);
        cursor+=length;
        for(let i=0,e;i<length;i=e+1){
          e=buf.indexOf(10,i);const end=e<0?length:e;
          if(!skip&&end-i+partial.length>max){
            // A completion may include a very long final result. Retain just the
            // matched envelope until we see its newline, never the result body.
            const header=Buffer.concat([partial.subarray(0,370),buf.subarray(i,i+370)],370);
            largeEnd=!!turn&&endsTurn(header,turn);
            header.fill(0);skip=true;
          }
          if(!skip){
            const data=partial.length?Buffer.concat([partial,buf.subarray(i,end)]):buf.subarray(i,end);
            if(e<0){partial=Buffer.from(data);break}
            const value=turnLevel(data,turn);
            if(value>=0)measured=value;
            else if(turn&&endsTurn(data,turn))finished=true;
            else feed(data,state);
          }
          partial.fill(0);partial=Buffer.alloc(0);
          if(e<0)break;
          if(largeEnd)finished=true;
          skip=largeEnd=false;
        }
        buf.fill(0);
      }
    }finally{if(fd!==undefined)fs.closeSync(fd)}
    return [...state.keys.values()].some(Boolean);
  }
  read.finished=()=>finished;
  read.level=()=>measured;
  read.pending=()=>[...state.keys].filter(([,accepted])=>accepted).map(([id])=>id);
  read.skip=id=>{
    if(state.keys.get(id)!==true)return;
    state.keys.delete(id);
    // A new display owner may replay this job. Resume at the last whole
    // record, without swallowing any partial line or unacknowledged request.
    if(!state.keys.size&&!skip)return cursor-partial.length;
  };
  return read;
}
// One display owner polls only live main turns. A handover can replay
// from the offset captured at submission, never from the start of a chat.
function monitor(db,box,lease,watch,applyLevel,finishTurn){
  const isActive=db.prepare("SELECT 1 FROM tasks WHERE session=? AND actor='main' AND t=? AND turn=?");
  const activeCount=db.prepare("SELECT COUNT(*) AS n FROM tasks WHERE actor='main' AND t BETWEEN ? AND ?");
  const readers=new Map();
  let bound=null;
  function release(){
    const old=bound;bound=null;
    try{old?.stop?.()}catch{}
  }
  function poll(now){
    const jobs=box.latest();
    if(!Array.isArray(jobs)||!jobs.length){release();readers.clear();return false}
    const stale=new Set(),live=new Set();
    const pending=[];
    for(const job of jobs){
      const key=JSON.stringify(job);
      if(!Array.isArray(job)||!threadId(job[0])||!Number.isSafeInteger(job[1])||typeof job[2]!=='string'){stale.add(key);continue}
      const [sid,at,turn,offset]=job;
      const session=createHash('sha256').update(sid).digest('hex').slice(0,32);
      if(at<now-lease||at>now+10000||!isActive.get(session,at,turn)){stale.add(key);continue}
      live.add(key);
      let item=readers.get(key);
      if(!item){item={next:0,waiting:false};readers.set(key,item)}
      if(now>=item.next){
        try{
          item.read??=openStream(sid,undefined,offset,(applyLevel||finishTurn)?turn:null);
          if(item.read){item.waiting=item.read();item.next=0}
          else item.next=now+1000;
        }catch{item.next=now+1000}
      }
      const level=item.read?.level();
      if(applyLevel&&level>=0&&level!==item.applied){
        try{applyLevel(db,session,at,turn,level,now);item.applied=level}catch{}
      }
      if(finishTurn&&item.read?.finished()){
        try{
          finishTurn(db,session,at,turn,now);
          stale.add(key);live.delete(key);continue;
        }catch{/* Retry if the local activity store was temporarily busy. */}
      }
      if(item.waiting)for(const id of item.read.pending())pending.push({read:item.read,id,key});
    }
    for(const key of readers.keys())if(!live.has(key))readers.delete(key);
    if(stale.size)box.pending(q=>q.filter(job=>!stale.has(JSON.stringify(job))));
    // The native Skip action carries no request ID. Do not guess if
    // different requests are pending. Never touch permission waits.
    const only=pending.length===1&&live.size===1&&activeCount.get(now-lease,now+10000).n===1&&
        !readers.get(pending[0].key).next?pending[0]:null;
    if(bound&&(!only||bound.read!==only.read||bound.id!==only.id))release();
    if(only&&watch){
      if(!bound)bound={...only,attempts:0,retryAt:0};
      const current=bound;
      if(!current.stop&&!current.skipped&&now>=current.retryAt&&current.attempts<3){
        current.attempts++;
        current.retryAt=now+2500;
        try{
          current.stop=watch(
            ()=>{if(bound===current)current.skipped=true},
            ()=>{if(bound===current)current.stop=null}
          );
        }catch{}
      }
      if(current.skipped){
        const offset=only.read.skip(only.id);
        release();
        if(Number.isSafeInteger(offset)){
          box.pending(q=>q.map(job=>JSON.stringify(job)===only.key?[...job.slice(0,3),offset]:job));
        }
        return false;
      }
    }
    return pending.length>0;
  }
  poll.close=()=>{release();readers.clear()};
  return poll;
}
module.exports={openStream,feed,startOffset,monitor};
