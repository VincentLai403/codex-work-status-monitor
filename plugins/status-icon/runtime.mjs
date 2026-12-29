import {checkUpdate,installUpdate,installedPanel,viewRevision} from './updates.mjs';
import {policy,compare,tag} from './auth.mjs';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {Script} from 'node:vm';
import dbio from './store.cjs';
import {getDesktop,startDesktop,stopDesktop,previewAppearance} from './desktop/manager.mjs';
import {openReview,readReview} from './review.mjs';
import {readImage,read,update,basic,properties,valid,nativeSettings,liveFields} from './preferences.mjs';
const getFile=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const {version,name}=JSON.parse(getFile('plugin.json'));
const title='工作状态监视';
const brand=getFile('assets/icon.svg');
const icon='data:image/svg+xml;base64,'+Buffer.from(brand).toString('base64');
const icons=[{src:icon,mimeType:'image/svg+xml',sizes:['any']}];
const mimeType='text/html;profile=mcp-app';
const views=['panel','compact'].map((key,i)=>({
  name:key,title:i?'工作状态':title,uri:'ui://status-icon/'+key+'-'+version+'.html',mimeType,icons
}));
const page=getFile('ui/panel.tpl').replaceAll('%%HOOK_COUNT%%',String(dbio.EVENTS.length)).replace('%%BRAND%%',()=>brand.replace('<svg ','<svg class="kr-brand" aria-hidden="true" '));
const viewConfig={policy,key:JSON.parse(getFile('update-key.json')).spki,revision:viewRevision,count:dbio.EVENTS.length};
const appCode='(()=>{\n'+getFile('ui/gif.js')+'\n'+getFile('ui/motion.js')+'\n'+getFile('ui/app.js')+
  "\nmountStatusPanel({version:'"+version+"',..."+JSON.stringify(viewConfig)+"});\n})();";
const baseCSS=getFile('ui/style.css');
const object=(properties={},required=[])=>({type:'object',properties,required,additionalProperties:false});
const patch=(fields)=>({...object(fields),minProperties:1});
const empty=object();
const app={ui:{visibility:['app']}};
const annotations=(readOnlyHint=true)=>({readOnlyHint,openWorldHint:false,destructiveHint:false,idempotentHint:true});
function entry(i,toolName,type) {
 const {uri,title}=views[i];
 return {name:toolName,title,description:i?'在当前对话的标签页内查看工作状态。':'打开 Codex 内的工作状态面板，预览或调整图标。',inputSchema:empty,annotations:annotations(),icons,
   _meta:{ui:{resourceUri:uri,visibility:i?['app']:['app','model']},'openai/ui':{entrypoints:[{type}]}}};
}
// The app bridge never needs a message larger than the original 192px still.
const PART=196608, MAX_IMAGE=22369628;
const chunkInfo=object({id:{type:'string',pattern:'^[0-9a-f]{24}$'},offset:{type:'integer',minimum:0,maximum:MAX_IMAGE},total:{type:'integer',minimum:PART+1,maximum:MAX_IMAGE}},['id','offset','total']);
const tools=[
  entry(0,'open_status_icon','global'),entry(1,'status_icon_tab','thread'),
  {name:'status_snapshot',title:'读取任务状态',description:'查看已接入的本机任务数量和图标设置。',inputSchema:object({includeImage:{type:'boolean'},imageOffset:{type:'integer',minimum:0,maximum:MAX_IMAGE}}),annotations:annotations(),_meta:app},
  {name:'save_appearance',title:'保存图标外观',description:'保存本插件的图标动效、显示和语言偏好。兼容旧面板协议，已停用的 bloom 选项用 0.4 表示中文、1.6 表示英文。',inputSchema:object({set:patch(properties),preview:{type:'boolean'},position:{type:'boolean'},part:chunkInfo,pixels:{anyOf:[{type:'string',minLength:1,maxLength:PART},{type:'null'}]},revision:{type:'integer',minimum:0}},['set','revision']),annotations:annotations(false),_meta:app},
  {name:'settings_read',title:'图标设置',description:'读取基础显示选项。',inputSchema:empty,outputSchema:object({schema:{type:'object'},values:{type:'object'},layout:{type:'array',items:{type:'object'}}},['schema','values']),annotations:annotations(),_meta:app},
  {name:'settings_update',title:'更新图标设置',description:'修改显示开关、大小或不透明度。',inputSchema:object({set:patch(basic)},['set']),outputSchema:object({values:{type:'object'}},['values']),annotations:annotations(false),_meta:app},
  {name:'open_hook_review',title:'打开本插件的钩子审核入口',description:'仅在用户点击时请求打开工作状态监视的 Codex 详情页。不会更改权限。',inputSchema:empty,annotations:{...annotations(false),idempotentHint:false},_meta:app},
  {name:'hook_review_status',title:'读取钩子审核状态',description:'只读核对当前安装版本 '+dbio.EVENTS.length+' 项钩子的信任和启用状态。',inputSchema:empty,annotations:annotations(),_meta:app}
];
tools.push(
  {name:'read_installed_panel',title:'刷新当前面板',description:'仅向本插件面板返回本机当前已签名版本的界面资料。',inputSchema:empty,annotations:annotations(),_meta:app},
  {name:'check_update',title:'检查更新',description:'从固定 GitHub 仓库读取最新公开版的签名清单。',inputSchema:empty,annotations:{...annotations(),openWorldHint:true},_meta:app},
  {name:'install_update',title:'立即更新',description:'仅在用户点击后从 GitHub 下载已展示的版本，验签、备份并安装。',inputSchema:object({id:{type:'string',pattern:'^[a-f0-9]{40}$'}},['id']),annotations:{readOnlyHint:false,destructiveHint:true,openWorldHint:true,idempotentHint:false},_meta:app}
);
const versions=['2026-07-28','2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
const serverInfo={name,version,title,icons};
const extensions={'openai/settings':{readTool:'settings_read',updateTool:'settings_update'}};
const capabilities={tools:{},resources:{},experimental:extensions};
const bad=(message='输入不符合插件要求')=>({content:[{type:'text',text:message}],isError:true});
const data=structuredContent=>({content:[],structuredContent});
let db,upload,download,uploadExpiry,downloadExpiry;
function imagePart(result,offset){
 const rev=result.structuredContent.imageRev;
 if(!download||download.rev!==rev){
   const value=readImage(db);
   if(rev!==Number(dbio.get(db,'imageRev')||0))return bad();
   download={rev,value};
 }
 clearTimeout(downloadExpiry);
 const {value}=download;
 if(offset>(value?.length||0))return bad();
 result._meta={pixels:value?.slice(offset,offset+PART)||null,imageLength:value?.length||0};
 if(offset+PART>=(value?.length||0))download=null;
 else downloadExpiry=setTimeout(()=>{download=null},30000).unref();
 return result;
}
// Each server holds at most one uncommitted upload. Only its final, valid part
// can change the saved image, settings or revision. An interrupted upload expires.
function appendPart(part,bytes,revision){
 const {id,total,offset}=part;
 if(typeof id!=='string'||!/^[0-9a-f]{24}$/.test(id)||!Number.isSafeInteger(total)||total<=PART||total>MAX_IMAGE||
    !Number.isSafeInteger(offset)||offset<0||offset>=total||typeof bytes!=='string'||bytes.length!==Math.min(PART,total-offset))throw Error('part');
 if(!offset){
   if(!bytes.startsWith('gif:'))throw Error('format');
   upload={id,total,revision,received:0,parts:[]};
 }
 if(!upload||upload.id!==id||upload.total!==total||upload.revision!==revision||upload.received!==offset)throw Error('order');
 clearTimeout(uploadExpiry);
 upload.parts.push(bytes);upload.received+=bytes.length;
 if(upload.received===total){
   const done=upload.parts.join('');
   upload=null;
   return done;
 }
 uploadExpiry=setTimeout(()=>{upload=null},30000).unref();
 return null;
}
function call(params,prepare) {
 const which=tools.findIndex(t=>t.name===params.name);
 if(which<0)return bad('此功能不可用');
 const args=params.arguments===undefined?{}:params.arguments;
 if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!Object.hasOwn(tools[which].inputSchema.properties,k)))return bad();
 if(which===0||which===1)return {content:[{type:'text',text:'在 Codex 内查看本机任务状态与图标设置。'}],_meta:{ui:{resourceUri:views[which].uri}}};
 try {
   if(params.name==='read_installed_panel')return {...data({version,revision:viewRevision}),_meta:{panel:installedPanel()}};
   if(params.name==='check_update')return checkUpdate().then(data);
   if(params.name==='install_update'){
     if(typeof args.id!=='string'||!/^[a-f0-9]{40}$/.test(args.id))return bad();
     return installUpdate(args.id,prepare).then(data);
   }
   if(which===6)return openReview().then(data);
   if(params.name==='hook_review_status')return readReview().then(data);
   db??=dbio.connect();
   if(which===2){
     if(args.includeImage!==undefined&&typeof args.includeImage!=='boolean')return bad();
     const result=data({runtime:runtimeInfo(),...dbio.status(db),...read(db),desktop:getDesktop(db),imageRev:Number(dbio.get(db,'imageRev')||0)});
     if(args.imageOffset!==undefined&&(!args.includeImage||!Number.isSafeInteger(args.imageOffset)||args.imageOffset<0||args.imageOffset>MAX_IMAGE))return bad();
     if(args.includeImage===true)return imagePart(result,args.imageOffset||0);
     return result;
   }
   if(which===3){
     if(!Number.isSafeInteger(args.revision)||args.revision<0||!valid(args.set,properties))return bad();
     if(args.preview!==undefined){
       if(args.preview!==true||args.part!==undefined||args.position!==undefined||args.pixels!==undefined||!valid(args.set,liveFields))return bad();
       const ok=previewAppearance(args.revision,args.set);
       return data({previewed:ok});
     }
     if(args.position!==undefined&&typeof args.position!=='boolean')return bad();
     if(args.pixels!==undefined&&args.pixels!==null&&args.set.custom!==true&&args.set.source!=='custom')return bad();
     let pixels=args.pixels;
     if(typeof pixels==='string'&&pixels.length>PART)return bad();
     if(args.part!==undefined){
       if(!args.part||args.position!==undefined||args.set.source!=='custom')return bad();
       pixels=appendPart(args.part,pixels,args.revision);
       if(!pixels)return data({received:upload.received});
     }
     // The 0.1.20 host pins its input schemas. Reuse the retired bloom control
     // on the panel-only wire, never its stored value. Preserve old motion edits.
     let patch=args.set;
     if((patch.bloom===0.4||patch.bloom===1.6)&&patch.gptMode!=='bloom'){
       const {bloom,...appearance}=patch;
       patch={...appearance,language:bloom===1.6?'en':'zh'};
     }
     const result=update(db,patch,args.revision,pixels,args.position);
     if(!result.conflict)previewAppearance(result.revision,null);
     return data(result);
   }
   if(which===4)return data(nativeSettings(db));
   if(!valid(args.set,basic))return bad();
   update(db,args.set);
   return data({values:nativeSettings(db).values});
 }catch{return bad('本地状态暂时不可用，请检查插件运行环境。');}
}
export function handle(method,params,prepare) {
 switch(method){
 case 'initialize':return {protocolVersion:versions.includes(params.protocolVersion)?params.protocolVersion:'2025-11-25',capabilities,serverInfo};
 // Use the negotiated initialize handshake, including on hosts probing newer discovery methods.
 case 'ping':return {};
 case 'tools/list':return {tools};
 case 'tools/call':return call(params,prepare);
 case 'resources/list':return {resources:views};
 case 'resources/templates/list':return {resourceTemplates:[]};
 case 'resources/read':{
    // Earlier messages retain their original resource URI across local upgrades.
    const previous=typeof params.uri==='string' && /^ui:\/\/status-icon\/(panel|compact)-([0-9.]{5,17})\.html$/.exec(params.uri);
    const legacy=previous&&tag.test(previous[2])&&compare(previous[2],version)<0?previous:null;
    const view=views.find(v=>v.uri===params.uri||(legacy&&legacy[1]===v.name));
    if(!view)throw {code:-32002,message:'Unknown resource'};
    const text=page.replace('%%UPDATES%%','true').replace('%%LEGACY%%',String(Boolean(legacy))).replace('%%VIEW%%',view.name).replace('%%CSS%%',()=>baseCSS).replace('%%SCRIPT%%',()=>appCode);
    return {contents:[{uri:params.uri,mimeType,text,_meta:{
       ui:{prefersBorder:false,csp:{connectDomains:[],resourceDomains:[]}},
       'openai/ui':{availableDisplayModes:['inline','fullscreen'],preferredDisplayMode:legacy?'inline':'fullscreen'}
    }}]};
 }
 default:throw {code:-32601,message:'Unknown method'};
 }
}

export {version};
export const canSwitch=()=>!upload&&!download;
export const stop=()=>{try{stopDesktop()}catch{}};
export const start=()=>{try{startDesktop()}catch{}};
export function dispose(){
 clearTimeout(uploadExpiry);clearTimeout(downloadExpiry);
 try{db?.close()}catch{}
 db=upload=download=null;
}
const renderer=createRequire(import.meta.url)('./desktop/colour.cjs');
function runtimeInfo(){
 return {version,viewRevision,hookCount:dbio.EVENTS.length,palette:renderer.palette};
}
export function selfCheck(){
 // Parse, but never execute, the browser bundle before accepting the switch.
 new Script(appCode);
 if(/<\/script/i.test(appCode)||!appCode.includes('function mountStatusPanel(')||
    !page.includes('<main id="knot-complete-study"')||!page.includes('data-status-sheet'))throw Error('panel contract');
 for(const view of views){
   const html=handle('resources/read',{uri:view.uri}).contents[0].text;
   if(!html.includes('release-status')||html.includes('%%'))throw Error('view');
 }
 if(!canSwitch()||!Array.isArray(renderer.palette)||renderer.palette.length!==7||
   !renderer.palette.every(c=>/^#[0-9a-f]{6}$/i.test(c)))throw Error('colors');
 const snap=call({name:'status_snapshot',arguments:{}});
 if(!snap?.structuredContent?.values)throw Error('storage');
 const {geometry,painter}=createRequire(import.meta.url)('./desktop/composite.cjs');
 const paint=painter({reuseOutput:true});
 const values={...snap.structuredContent.values,source:'keyboard',opacity:100,reason:'always',bolt:'auto',marker:'auto',material:'solid'};
 try{
   const g=geometry(values,1),f=paint(100,values,{active:1,signal:{current:true,level:5,fast:false},waiting:false},g,null);
   if(f.bitmap.length!==g.width*g.height*4||!f.bitmap.some(c=>c))throw Error('render');
 }finally{paint.release()}
}
