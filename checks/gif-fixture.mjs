// Lossless three-color fixture with an alpha border and unequal frame delays.
// Literal LZW resets keep code size constant. The larger fixture spans multiple messages.
export function gifFixture(side=8,count=3){
 const data=Array.from(Buffer.from('GIF89a','ascii'));
 const word=n=>data.push(n&255,n>>8);
 word(side);word(side);data.push(129,0,0,0,0,0,255,0,0,0,0,255,0,255,0);
 data.push(33,254,4,116,101,115,116,0);
 for(let k=0;k<count;k++){
   data.push(33,249,4,9,[10,14,12][k%3],0,0,0,44,0,0,0,0);
   word(side);word(side);data.push(0,2);
   const packed=[];
   let val=0,bits=0;
   const code=n=>{val|=n<<bits;bits+=3;if(bits>=8){packed.push(val&255);val>>=8;bits-=8}}
   for(let y=0;y<side;y++)for(let x=0;x<side;x++){
     code(4);code(x<side/6||y<side/6?0:1+k%3);
   }
   code(5);if(bits)packed.push(val);
   for(let p=0;p<packed.length;p+=255){const part=packed.slice(p,p+255);data.push(part.length,...part)}
   data.push(0);
 }
 return Buffer.from([...data,59]);
}
