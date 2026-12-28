// Build time only. Reuse the panel's actual SVG and animation, never a captured desktop.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { createRequire } from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.argv[2]+'/playwright');
const dir=new URL('../plugins/status-icon/',import.meta.url);
const file=name=>read(new URL(name,dir),'utf8');
const app=file('ui/app.js'), template=file('ui/panel.tpl');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--disable-component-update','--disable-default-apps']});
const parts=[],index={};let offset=0;
const size=256;
try{
 const page=await browser.newPage();
 await page.setContent(template.split('<script>')[0].replace('%%CSS%%',()=>file('ui/style.css')));
 const dog=app.slice(app.indexOf('function createShiba('),app.indexOf('const keyDog='));
 await page.addScriptTag({content:'const s={keyRate:3,sleepRate:3}, quiet={matches:false};'+dog+'; window.dog=createShiba(document.querySelector(".kr-keydog"))'});
 const groups={sleep:80,rise:14,type:30,rest:18,portrait:1,bolt:1,shield:1,star:1,paw:1,flower:1,lock:1,free:1,close:1};
 let time=0;
 for(const [name,n] of Object.entries(groups)){
   const entries=index[name]=[];
   for(let i=0;i<n;i++){
     time+=name==='sleep'?1000*2*Math.PI/2.38/n:name==='type'?1000*3/2.42/n:40;
     const enc=await page.evaluate(async({name,size,time})=>{
       const q=x=>document.querySelector(x),panel=q('.kr-keydog');
       let glyph=panel,svg='';
       if(name==='portrait')glyph=q('.kr-dog');
       else if(['sleep','type','rise','rest'].includes(name))window.dog.frame(time,name==='type'||name==='rise');
       else if(['pawn','paw','star','shield'].includes(name))svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1">'+q('#kr-marker-'+name).innerHTML+'</svg>';
       else if(name==='flower'){
         const pts=Array.from({length:160},(_,i)=>{const a=i*Math.PI/80,r=46.5+3.5*Math.cos(8*a);return [50+r*Math.cos(a),50+r*Math.sin(a)].join(',')});
         svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="'+pts.join(' ')+'"/></svg>';
       }else if(name==='bolt')glyph=q('.kr-bolt');
       else{
         glyph=q(name==='close'?'.kr-close svg':'.kr-lock svg').cloneNode(true);
         for(const [k,v] of Object.entries({stroke:'black','stroke-linecap':'round','stroke-linejoin':'round','stroke-width':2,fill:'none'}))glyph.setAttribute(k,v);
         if(name==='free')glyph.querySelector('.kr-latch').setAttribute('d','M7 10V7a5 5 0 0 1 10-2M12 15v2');
       }
       if(!svg){
         const clone=glyph.cloneNode(true);clone.removeAttribute('hidden');
         if(glyph===panel)for(const cls of ['ink','sleeping','keys']){
           const src=panel.querySelector('.'+cls);
           if(src)for(const node of clone.querySelectorAll('.'+cls)){
             const style=getComputedStyle(src);
             for(const k of ['stroke','stroke-width','stroke-linecap','stroke-linejoin'])node.style.setProperty(k,style.getPropertyValue(k));
             if(cls==='sleeping')node.style.fill='none'
           }
         }
         svg=new XMLSerializer().serializeToString(clone);
       }
       const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();
       const cv=document.createElement('canvas');cv.width=cv.height=size;
       const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,size,size);
       const data=ctx.getImageData(0,0,size,size).data;
       let raw='';for(let j=0;j<data.length;j+=8192)raw+=String.fromCharCode(...data.subarray(j,j+8192));
       return btoa(raw);
     },{name,size,time});
     const pixels=Buffer.from(enc,'base64');
     if(!pixels.some((a,j)=>j%4===3&&a>100))throw Error(name+' empty');
     for(let j=pixels.length-1;j>=4;j--)pixels[j]-=pixels[j-4];
     const data=deflateSync(pixels,{level:7});
     entries.push([offset,data.length]);offset+=data.length;parts.push(data);
   }
 }
 const header=Buffer.from(JSON.stringify({size,index})+'\n');
 write(new URL('assets/sprites.bin',dir),Buffer.concat([header,...parts]));
 console.log('Generated the status frames',offset,parts.length);
}finally{await browser.close()}
