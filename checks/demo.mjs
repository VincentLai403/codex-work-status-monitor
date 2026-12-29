// Optional README preview. Windows x64, Node.js 24 and local sharp + @napi-rs/canvas.
// Renders the actual desktop painter with synthetic states, no desktop or account access.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import {defaults} from '../plugins/status-icon/preferences.mjs'
import desktop from '../plugins/status-icon/desktop/composite.cjs'
import notice from '../plugins/status-icon/desktop/confirmation.cjs'

const require=createRequire(import.meta.url)
const load=id=>require(process.argv[2]?resolve(process.argv[2],id):id)
const {createCanvas}=load('@napi-rs/canvas'),sharp=load('sharp')
const W=900,H=324,N=66,scale=1.5
const canvas=createCanvas(W,H),c=canvas.getContext('2d')
const en=process.argv[4]==='en'
const v={...defaults,language:en?'en':'zh',shape:'paw'},g=desktop.geometry(v,scale)
const scenes=[
 {label:en?'Idle':'休息中',tone:'#7edbc4',active:0},
 {label:en?'Parallel tasks':'并行工作',tone:'#c2a4ff',active:2,signal:{level:5,current:true,fast:true}},
 {label:en?'Waiting for input':'等待确认',tone:'#ff8897',active:1,signal:{level:3,current:true},waiting:true}
]
const draw=scenes.map(()=>desktop.painter({reuseOutput:true}))
const bubble=notice.renderNotice(v,scenes[2],g.n,0)
c.fillStyle='#171b24';c.fillRect(0,0,W,H)
for(let i=0;i<3;i++){
 const x=i*300+150
 if(i){c.fillStyle='#303746';c.fillRect(x-150,35,1,H-70)}
 c.fillStyle='#202634'
 for(let y=20;y<266;y+=21)for(let p=x-126;p<x+127;p+=21)c.fillRect(p,y,2,2)
 c.font='bold 20px "Microsoft YaHei UI", "Microsoft YaHei", sans-serif'
 c.textBaseline='middle'
 const text=scenes[i].label,w=c.measureText(text).width
 c.fillStyle=scenes[i].tone;c.beginPath();c.arc(x-w/2-10,289,4,0,2*Math.PI);c.fill()
 c.fillStyle='#eef1f6';c.fillText(text,x-w/2+7,289)
}
const bg=Buffer.from(c.getImageData(0,0,W,H).data)
const frames=Buffer.alloc(W*H*4*N)
function blit(dest,px,w,h,cx,top){
 const left=Math.round(cx-w/2)
 for(let y=Math.max(0,-top);y<Math.min(h,H-top);y++)for(let x=0;x<w;x++){
   const j=(y*w+x)*4,a=px[j+3];if(!a)continue
   const k=4*((y+top)*W+x+left)
   for(let i=0;i<3;i++)dest[k+i]=Math.min(255,px[j+2-i]+Math.round(dest[k+i]*(1-a/255)))
 }
}
for(let i=0;i<N;i++){
 const dest=frames.subarray(i*bg.length,(i+1)*bg.length)
 bg.copy(dest)
 for(let j=0;j<3;j++){
   // Align two typing cycles with one breathing cycle for a seamless loop.
   const time=i/N*(j?6000/2.42:2000*Math.PI/2.38)
   const frame=draw[j](time,v,scenes[j],g)
   blit(dest,frame.bitmap,g.width,g.height,150+300*j,76-g.y)
 }
 blit(dest,bubble.bitmap,bubble.width,bubble.height,750,76-21-bubble.height)
}
const encoded=await sharp(frames,{raw:{width:W,height:H*N,channels:4,pageHeight:H}})
 .gif({loop:0,delay:40,effort:6,dither:0,interFrameMaxError:2}).toBuffer()
const meta=await sharp(encoded,{animated:true}).metadata()
if(meta.pages!==N||meta.pageHeight!==H)throw Error('Expected an animated GIF with all states')
writeFileSync(process.argv[3]||new URL('../docs/demo.gif',import.meta.url),encoded,{flag:'wx'})
console.log('Demo',meta.width,meta.pageHeight,meta.pages,encoded.length)
