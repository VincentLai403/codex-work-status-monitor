function iconAnimation(Path2D) {
const prefs={period:1800,fade:650,rebound:18};
const clamp=x=>Math.max(0,Math.min(1,x));
// Orbit and a four-point spark. Both renderers use the same center and strokes.
function draw(ctx,D,t,color){
 const scale=D/256;
 ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,256,256);
 ctx.strokeStyle=color;ctx.lineJoin='round';ctx.lineCap='round';
 const stroke=(x,y,r,a,b,w)=>{
   ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));
   ctx.arc(x,y,r,a,b);ctx.stroke()
 };
 const tau=2*Math.PI;
 stroke(128,128,102,-.37,tau-1.20,20);
 stroke(201,57,10.5,0,tau,20);
 ctx.lineWidth=17;
 ctx.beginPath();ctx.moveTo(128,65);
 ctx.quadraticCurveTo(138,118,191,128);
 ctx.quadraticCurveTo(138,138,128,191);
 ctx.quadraticCurveTo(118,138,65,128);
 ctx.quadraticCurveTo(118,118,128,65);
 ctx.closePath();ctx.stroke();
}

function motion(ms){
 if(ms<0)return [0,0];
 const t=ms%prefs.period;
 const press=(t,d,m)=>m*Math.sin(Math.PI*t/d)**2;
 const fly=u=>4*u*(1-u);
 if(t<82)return [0,press(t,82,.044)];
 if(t<682)return [fly((t-82)/600),0];
 if(t<765)return [0,press(t-682,83,.066)];
 const second=600*Math.sqrt(prefs.rebound/100);
 if(t<765+second)return [prefs.rebound/100*fly((t-765)/second),0];
 if(t<857+second)return [0,press(t-765-second,92,.022)];
 return [0,0]
}
function createPose(){
 let cyclePhase=0,lastBreath=0,working=false,hue=0,fadeFrom=0,epoch=0,up=0,squash=0,weight=1,prevPose=[0,0,1],rotation=0,prevTime=null,key='';
 function reset(now,on,clearAngle){
   working=on;epoch=now;prevTime=null;fadeFrom=hue;cyclePhase=0;lastBreath=0;
   if(clearAngle){rotation=0;up=squash=0;weight=1}
   prevPose=[up,squash,weight];
 }
 function frame(time,s,busy,restart=false){
   const next=s.custom?s.ownMode:s.gptMode;
   if(restart||key!==next||working!==busy)reset(time,busy,key!==next);
   key=next;
   const passed=Math.max(0,time-epoch);
 const f=clamp(passed/prefs.fade),e=f*f*(3-2*f),recover=1-clamp(passed/170);
 let shape=1,angle=0;
 hue=s.custom?0:fadeFrom+(Number(working)-fadeFrom)*e;
 up=0;squash=0;weight=1;
 if(working){
  const ms=Math.max(0,passed-(s.custom?0:(1-fadeFrom)*prefs.fade));
  const depth=clamp((s.strength??50)/100);

  if(key==='jump')[up,squash]=motion(ms);
  else if(key==='spin'){
   if(prevTime!==null)rotation=(rotation+Math.max(0,time-prevTime)*.36/s.spin)%360
   angle=rotation
  }else{
   const cycle=key==='turn'?(s.red||2):s[key]
   cyclePhase=(cyclePhase+Math.max(0,ms-lastBreath)/(cycle*1000))%1
   lastBreath=ms
   weight=1-depth*Math.sin(Math.PI*cyclePhase)**2;
   if(key==='turn'){
    if(prevTime!==null)rotation=(rotation+Math.max(0,time-prevTime)*.36*hue/s.turn)%360;
    angle=rotation
   }
  }
 }else{
  up=prevPose[0]*recover*recover;squash=prevPose[1]*recover;weight=1-(1-prevPose[2])*recover;
  if(key==='turn')angle=rotation
  if(key==='spin'){angle=rotation=0;up=squash=0;weight=1}
 }
 prevTime=time;
   return {shape,angle,hue,up,squash,weight,animate:working||passed<(s.custom?170:prefs.fade)};
 }
 return {frame,pause(){prevTime=null}};
}
return {createPose,draw,clamp};
}
if(typeof module!=='undefined'&&module.exports)module.exports=iconAnimation;
