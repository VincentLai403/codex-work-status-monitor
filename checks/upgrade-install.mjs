// Exercise the installed old and new plugins in one disposable, isolated Codex home.
// Arguments: Codex executable, test directory, old 0.1.14/15/16/17/18/19/20/21 marketplace, new marketplace.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const [exe,base,oldSource,newSource]=process.argv.slice(2);
const root=fs.mkdtempSync(path.join(base,'upgrade-'));
const home=path.join(root,'profile'), market=path.join(root,'本地 测试');
fs.mkdirSync(home);
process.env.CODEX_HOME=home;
process.env.PLUGIN_DATA=path.join(root,'data');
process.env.STATUS_ICON_NO_WINDOW='1';
function run(...args) {
 const r=spawnSync(exe,['plugin',...args],{cwd:root,env:process.env,encoding:'utf8',windowsHide:true,timeout:30000});
 if(r.status!==0)throw Error((r.error||r.stderr||r.stdout||'Codex command failed').toString().slice(0,450));
}
function install(source,version) {
 assert.equal(JSON.parse(fs.readFileSync(path.join(source,'plugins/status-icon/.codex-plugin/plugin.json'))).version,version);
 fs.cpSync(source,market,{recursive:true,force:true,filter:f=>!['.git','checks'].includes(path.basename(f))});
 if(source===oldSource)run('marketplace','add',market);
 run('add','status-icon@gpt-status-local','--json');
 const actual=path.join(home,'plugins/cache/gpt-status-local/status-icon',version);
 assert.equal(JSON.parse(fs.readFileSync(path.join(actual,'.codex-plugin/plugin.json'))).version,version);
 return actual;
}
const require=createRequire(import.meta.url);
const previous=JSON.parse(fs.readFileSync(path.join(oldSource,'plugins/status-icon/.codex-plugin/plugin.json'))).version;
assert.ok(['0.1.14','0.1.15','0.1.16','0.1.17','0.1.18','0.1.19','0.1.20','0.1.21'].includes(previous));
const first=install(oldSource,previous);
const initial=await import(pathToFileURL(path.join(first,'preferences.mjs')));
const oldStore=require(path.join(first,'store.cjs'));
const bytes=Buffer.alloc(96*96*4,145).toString('base64');
let db=oldStore.connect();
assert.ok(oldStore.directory().startsWith(root));
initial.update(db,{size:52,custom:true,locked:true,x:.31,y:.73,show:true,opacity:87},0,bytes);
db.close();
if(process.platform==='win32'&&process.arch==='x64'&&!process.env.UNLOCKED)require(path.join(first,'desktop/window.cjs'));
const second=install(newSource,'0.1.22');
assert.ok(fs.existsSync(path.join(second,'questions.cjs')));
const next=await import(pathToFileURL(path.join(second,'preferences.mjs')));
const newStore=require(path.join(second,'store.cjs'));
assert.equal(newStore.directory(),oldStore.directory());
db=newStore.connect();
let {revision,values}=next.read(db);
assert.equal(revision,1);
assert.equal(values.locked,true);
assert.equal(values.source,'custom');
assert.equal(values.coat,'solid');assert.equal(values.material,'solid');
assert.equal(values.frosted,25);assert.equal(values.veil,25);
assert.equal(next.readImage(db),bytes);
for(const [key,val]of Object.entries({size:52,opacity:87,x:.31,y:.73,show:true}))assert.equal(values[key],val);
next.update(db,{source:'keyboard',reason:'always',signalSize:240},revision);
next.update(db,{source:'custom'},revision+1);
assert.equal(next.read(db).values.size,52);
assert.equal(next.readImage(db),bytes);
db.close();
console.log('Installed '+previous+' and upgraded in place to 0.1.22. Photo, position, size, opacity, visibility and revision preserved.');
