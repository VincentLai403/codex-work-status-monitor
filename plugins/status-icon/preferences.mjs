import dbio from './store.cjs';
import readStatusGif from './ui/gif.js';

// Keep 0.1.4 scalar fields readable by legacy clients. The stored revision is shared
// with desktop hover actions, other panels and the native settings editor.
export const defaults={
 language:'zh',source:'keyboard',custom:false,ownMode:'jump',gptMode:'turn',show:true,locked:false,
 size:44,regularSize:44,keyboardSize:44,opacity:100,jump:34,pulse:2,red:2,bloom:.8,
 turn:12,spin:12,keyRate:3,sleepRate:3,strength:66,x:null,y:null,
 marker:'auto',reason:'auto',bolt:'auto',vertical:50,signalSize:100,shape:'circle',
 iconColor:'#343844',iconTone:-1,iconSync:true,
 markerColor:'#343844',markerTone:-1,markerSync:true,
 noticeText:'需要用户确认',noticeIcon:true,noticeMat:'solid',noticeAlpha:25,
 noticeColor:'#e21d36',noticeSync:false,noticeTone:-1,
 coat:'solid',frosted:25,material:'solid',
 veil:25,pace:8.6,width:54,paceOn:true,widthOn:true
};
const num=(title,minimum,maximum,multipleOf=1)=>({type:multipleOf===1?'integer':'number',title,minimum,maximum,multipleOf});
const bool={type:'boolean'},one=(...values)=>({type:'string',enum:values});
const policy=one('always','auto','off'),coat=one('solid','frosted'),ink={type:'string',pattern:'^#[a-fA-F0-9]{6}$'};
const percent=num('透明度',0,100);
export const basic={
 show:{title:'显示图标',type:'boolean',description:'控制 Windows 桌面及面板上的图标。隐藏不影响任务。'},
 size:num('图标大小',20,120,2),opacity:num('不透明度（百分比）',0,100)
};
export const properties={
 ...basic,source:one('gpt','keyboard','dog','custom'),custom:bool,locked:bool,regularSize:basic.size,keyboardSize:basic.size,
 ownMode:one('jump','pulse','spin'),gptMode:one('turn','red','bloom'),
 jump:num('弹跳高度',10,68),pulse:num('自定义呼吸',1,5,.1),red:num('默认呼吸',1,5,.1),
 bloom:num('旧版展开用时',.4,1.6,.1),turn:num('旋转',5,36),spin:num('自定义旋转',5,36),
 keyRate:num('敲键速度',1,5),sleepRate:num('睡眠呼吸频率',1,5),strength:num('呼吸强度',0,100),
 x:{type:['number','null'],minimum:0,maximum:1},y:{type:['number','null'],minimum:0,maximum:1},
 marker:policy,reason:policy,bolt:policy,vertical:num('垂直位置',0,100),signalSize:num('整体大小',60,240),
 shape:one('circle','flower','capsule','shield','star','paw'),
 iconColor:ink,iconTone:num('图标颜色',-2,6),iconSync:bool,markerColor:ink,markerTone:num('并行颜色',-1,6),markerSync:bool,
 noticeText:{type:'string',minLength:1,maxLength:16},noticeIcon:bool,noticeMat:coat,noticeAlpha:percent,
 noticeColor:ink,noticeTone:num('提醒颜色',-1,6),noticeSync:bool,
 coat,frosted:percent,material:coat,
 veil:percent,pace:num('彩虹晕染周期',3,16,.1),width:num('推理相对宽度',35,75),paceOn:bool,widthOn:bool
};
const settings={...properties,language:one('zh','en')};
export function valid(obj,props=settings){
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||!Object.keys(obj).length)return false;
 return Object.entries(obj).every(([k,v])=>{
   if(!Object.hasOwn(props,k))return false;
   const spec=props[k];
   if(k==='noticeText')return typeof v==='string'&&v.length<=32&&Array.from(v).length<=16&&!!v.trim()&&!/[\p{Cc}\p{Cs}\u2028-\u202e\u2066-\u2069]/u.test(v);
   if(spec.enum)return spec.enum.includes(v);
   if(spec.pattern)return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
   if(spec.type==='boolean')return typeof v==='boolean';
   if(v===null)return Array.isArray(spec.type)&&spec.type.includes('null');
   if(!Number.isFinite(v)||v<spec.minimum||v>spec.maximum)return false;
   return !spec.multipleOf||Math.abs(v/spec.multipleOf-Math.round(v/spec.multipleOf))<1e-6;
 });
}
function merged(old,patch){
 const v={...old,...patch};
 if(!patch.source&&typeof patch.custom==='boolean')v.source=patch.custom?'custom':'gpt';
 v.custom=v.source==='custom';
 const key=v.source==='keyboard'?'keyboardSize':'regularSize';
 if(patch.size!==undefined)v[key]=patch.size;
 v.size=v[key];
 if(v.gptMode==='bloom')v.gptMode='red';
 return v;
}
// Live drag messages can change appearance only, never visibility, coordinates or task data.
const dragKeys='regularSize keyboardSize opacity strength jump pulse red turn spin sleepRate keyRate vertical signalSize frosted veil pace width iconColor markerColor iconTone markerTone iconSync markerSync noticeAlpha noticeColor noticeTone noticeSync'.split(' ');
export const liveFields=Object.fromEntries(dragKeys.map(k=>[k,properties[k]]));
export function adjusted(values,patch){
 if(!valid(patch,liveFields))throw Error('slider');
 return merged(values,patch);
}
export function read(db){
 const raw=dbio.get(db,'preferences');
 if(!raw)return {revision:0,values:{...defaults}};
 const result=JSON.parse(raw);
 // Older revisions kept separate alpha values for each translucent finish.
 // Use solid on read and keep each old alpha for a later switch to frosted. Never write on a snapshot request.
 const v=result.values;
 if(v&&typeof v==='object'){
   if(v.coat==='liquid'){v.coat='solid';v.frosted=v.liquid??v.frosted??10}
   if(v.material==='liquid'){v.material='solid';v.veil=v.glass??v.veil??18}
   delete v.lastCoat;delete v.lastVeil;delete v.liquid;delete v.glass;
 }
 if(!valid(result.values)||!Number.isSafeInteger(result.revision))throw Error('preferences');
 // Only a new installation starts unlocked. Legacy records without a lock field were click-through.
 const values=merged({...defaults,source:'gpt',locked:true},result.values);
 values.language=dbio.get(db,'language')==='en'?'en':'zh';
 return {revision:result.revision,values};
}
export const readImage=db=>dbio.get(db,'gif')||dbio.get(db,'pixels192')||dbio.get(db,'pixels96')||null;
export function update(db,patch,rev,pixels,position){
 if(!valid(patch))throw Error('settings');
 // Decode untrusted animation bytes before opening the write transaction.
 const gif=typeof pixels==='string'&&pixels.startsWith('gif:');
 if(gif){
   if(pixels.length>22369628)throw Error('Invalid GIF');
   const raw=Buffer.from(pixels.slice(4),'base64');
   if(raw.toString('base64')!==pixels.slice(4))throw Error('Invalid GIF');
   pixels='gif:'+Buffer.from(readStatusGif(raw,{validateOnly:true}).clean).toString('base64');
 }
 return dbio.transaction(db,()=>{
   const old=read(db);
   if(rev!==undefined&&rev!==old.revision)return {...old,conflict:true};
   const next={revision:old.revision+1,values:merged(old.values,patch)};
   if(pixels!==undefined){
     if(!gif&&pixels!==null&&!(typeof pixels==='string'&&[49152,196608].includes(pixels.length)&&/^[A-Za-z0-9+/]+$/.test(pixels)))throw Error('Invalid icon');
     db.exec("DELETE FROM meta WHERE k IN ('pixels96','pixels192','gif')");
     if(pixels)dbio.put(db,gif?'gif':pixels.length===49152?'pixels96':'pixels192',pixels);
     dbio.put(db,'hasImage',pixels?1:0);
     dbio.put(db,'imageRev',next.revision);
   }
   if(position!==undefined){
     next.values.locked=!position;
     dbio.put(db,'dragUntil',position&&next.values.show&&next.values.opacity?Date.now()+30000:0);
   }
   if(!next.values.show||!next.values.opacity||next.values.locked)dbio.put(db,'dragUntil',0);
   // Keep the old preferences record readable if the user rolls back to 0.1.20.
   // Both values and the revision are committed together.
   const {language,...values}=next.values;
   if(patch.language!==undefined)dbio.put(db,'language',language);
   dbio.put(db,'preferences',JSON.stringify({revision:next.revision,values}));
   return next;
 });
}
export function nativeSettings(db){
 const {values}=read(db);
 const en=values.language==='en';
 const fields=en?{
   show:{...basic.show,title:'Show icon',description:'Show the icon on the Windows desktop and in the panel. Hiding it does not stop tasks.'},
   size:{...basic.size,title:'Icon size'},opacity:{...basic.opacity,title:'Opacity (%)'}
 }:basic;
 return {schema:{type:'object',properties:fields},values:Object.fromEntries(Object.keys(basic).map(k=>[k,values[k]])),
   layout:[{kind:'group',title:en?'Status icon':'状态图标',items:[
     ...Object.keys(basic).map(property=>({kind:'property',property})),
     {kind:'tool',tool:'open_status_icon',description:en?'Change the image, drag the icon, and preview animations':'更换图片、拖动位置和预览动效'}
   ]}]};
}
