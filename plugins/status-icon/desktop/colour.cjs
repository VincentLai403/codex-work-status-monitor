'use strict';
// Same drifting field as the editor. One field per frame for all synchronized layers.
 const palette=['#60e0ae','#48d5fa','#548dff','#b383ff','#ff6fac','#ffa348','#ff5474'];
 const hues=[[255,105,173],[162,118,255],[74,190,255],[65,246,201],[255,232,129],[255,143,94]];
 const clouds=hues.map(()=>({})),tau=Math.PI*2;
 const W=112,H=24,rgba=new Uint8ClampedArray(W*H*4);
 function colourField(t){
  const theta=t*tau;
  for(let k=0;k<clouds.length;k++){
   const u=(t+k/clouds.length)%1, a=theta+k*2.21, b=2*theta-k*1.75;
   const c=clouds[k],p=hues[k],q=hues[(k+1)%hues.length];
   const hueMix=.12+.12*Math.sin(b+.6);
   c.x=2.62*u-.81+.054*Math.sin(a)+.046*Math.cos(b);
   c.y=.5+.57*Math.sin(b+.7*k);
   c.lean=.24*Math.sin(a+.35)+.08*Math.cos(b);
   c.bow=.18*Math.sin(b+1.2);
   c.spread=1/(.305+.064*Math.cos(a-.4)+.029*Math.sin(b));
   c.amp=(.87+.28*Math.sin(b-.8)+.14*Math.cos(a+.7))*Math.min(1,Math.sin(Math.PI*u)**2*7);
   c.r=p[0]+(q[0]-p[0])*hueMix;c.g=p[1]+(q[1]-p[1])*hueMix;c.b=p[2]+(q[2]-p[2])*hueMix;
  }
  const glossX=.5+.46*Math.sin(theta+.4),glossY=.5+.44*Math.cos(2*theta);
  let off=0;
  for(let y=0;y<H;y++){
   const ny=y/(H-1);
   for(const c of clouds){
    const dy=ny-c.y;
    c.cx=c.x+dy*c.lean+dy*dy*c.bow;
    c.alpha=c.amp/(1+1.45*dy*dy);
   }
   for(let x=0;x<W;x++){
    const nx=x/(W-1);
    let r=0,g=0,b=0,total=0;
    for(let j=0;j<clouds.length;j++){
     const c=clouds[j],dx=(nx-c.cx)*c.spread;
     const d=1+dx*dx*.32,amount=c.alpha/(d*d*d*d);
     total+=amount;r+=amount*c.r;g+=amount*c.g;b+=amount*c.b;
    }
    const light=.053+.15/(1+13*(nx-glossX)**2+2*(ny-glossY)**2);
    const tint=(1-light)/total;
    rgba[off++]=r*tint+255*light;rgba[off++]=g*tint+251*light;rgba[off++]=b*tint+255*light;rgba[off++]=255;
   }
  }

 }
 function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
 // Fixed choices retain their stored color IDs. Only the named levels change.
 const levelTones=[0,1,2,5,4,3,6];
 function color(v,who,level){
   const tone=who==='bar'||v[who+'Sync']?levelTones[level]:v[who+'Tone'];
   if(tone===6)return null;
   if(tone===-2)return [255,255,255];
   if(tone===-1&&who!=='bar'&&!v[who+'Sync'])return rgb(v[who+'Color']);
   return rgb(palette[tone]||'#ffffff');
 }
 module.exports={palette,color,field:colourField,rgba,W,H};
