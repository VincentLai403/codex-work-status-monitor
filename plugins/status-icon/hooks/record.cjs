'use strict';
// A short-lived plugin hook. Do not log stdin, assistant text, tool arguments or file names.
const {record}=require('../store.cjs');
(async()=>{
  try {
    let size=0;
    const parts=[];
    for await(const chunk of process.stdin){
      size+=chunk.length;
      if(size<=8*1024*1024) parts.push(chunk);
    }
    if(size<=8*1024*1024) record(JSON.parse(Buffer.concat(parts).toString('utf8')));
  } catch {
    // Observation is advisory. A failed write must never veto a turn.
  }
  process.stdout.write('{}\n');
})();
