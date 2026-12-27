const {PDFDocument,rgb}=require('pdf-lib'),{createCanvas}=require('@napi-rs/canvas'), fs=require('node:fs');
(async()=>{
 const c=createCanvas(1080,525),a=c.getContext('2d');
 a.fillStyle='white';a.fillRect(0,0,c.width,c.height);
 function line(coords,col='#242432',size=3){a.strokeStyle=col;a.lineWidth=size;a.beginPath();for(let pt of coords)a.lineTo(...pt);a.stroke()}
 line([[60,34],[60,457],[1042,457]]);
 a.font='22px Arial';a.fillStyle='#222231';a.fillText('t',1043,486);a.fillText('h',29,34);
 const pts=Array.from({length:941},(_,i)=>[70+i,438-365*(1-((i-470)/470)**2)]);
 line(pts,'#141419',7);fs.writeFileSync('examples/Trajectory.png',c.toBuffer('image/png'));
 const pdf=await PDFDocument.create(),intro=pdf.addPage([600,460]);
 intro.drawText('Waves and motion',{x:46,y:360,size:32});
 intro.drawText('Turn to page 2. Which crest is higher?',{x:46,y:308,size:18});
 const page=pdf.addPage([600,460]);
 page.drawText('How does the wave change over time?',{x:35,y:397,size:24});
 page.drawText('Trace the two peaks. Compare their heights.',{x:35,y:362,size:15});
 const point=(i)=>({x:50+i,y:196+Math.sin(i/160*Math.PI)*110*Math.exp(-i/520)});
 for(let i=0;i<480;i++)page.drawLine({start:point(i),end:point(i+1),thickness:4,color:rgb(.05,.40,.56),lineCap:1});
 for(const [x,y,u,v] of [[47,60,47,328],[47,196,561,196]])page.drawLine({start:{x,y},end:{x:u,y:v},thickness:1.6});
 page.drawText('Time',{x:510,y:163,size:13});page.drawText('Figure 1. Damped oscillation',{x:35,y:32,size:14});
 fs.writeFileSync('examples/Waves.pdf',await pdf.save())
})()
